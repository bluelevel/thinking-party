// WebGL 그래픽. 뒤쪽 캔버스(#back)는 배경 그림에 조명, 안개, 바람, 일렁임을 입히고,
// 앞쪽 캔버스(#front)는 불, 번개, 마법진, 입자를 그린 뒤 빛 번짐을 더한다.
// WebGL이 없거나 폰이 버거우면 꺼지고, scenery.js의 그림과 fx.js의 SVG 효과가 그대로 보인다.
window.GL = (() => {
  const query = new URLSearchParams(location.search), $ = id => document.getElementById(id);
  const G = { on: false, back: false, level: 2, speed: 1 };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || query.has('fast') && !query.has('gl') || query.get('gl') === '0') return G;
  const world = $('world'), stage = $('stage'), PAD = 14; // 배경은 흔들려도 틈이 없게 사방으로 14px 더 넓다
  // 단계마다 [뒤 해상도, 앞 해상도, 입자 비율, 빛 번짐]
  const LEVELS = [[1, .75, .45, false], [1.4, 1, .75, true], [2, 1.5, 1, true]];
  const rgb = {}, hex = h => rgb[h] ||= [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  const rnd = (a = 0, b = 1) => a + Math.random() * (b - a), TAU = Math.PI * 2;

  // ---- 셰이더 ----
  const HEAD = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return noise(p)*.53+noise(p*2.03+7.1)*.29+noise(p*4.1+3.7)*.18;}
`;
  const FULL = 'attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x,1.-p.y);gl_Position=vec4(p*2.-1.,0,1);}';
  const BACK = HEAD + `varying vec2 v;uniform sampler2D T,O;uniform vec2 R;uniform float t,fade,dim,grey,glow,heat,wind;
uniform vec4 L[6];uniform vec3 C[6];uniform vec4 W[3];uniform vec4 fog;uniform float fogY;uniform vec2 ray;uniform vec4 rayC;
void main(){vec2 p=v*R,o=vec2(0);
for(int i=0;i<3;i++){vec2 q=p-W[i].xy;q.y*=1.5;float d=length(q),k=(d-W[i].z)/24.;o-=q/(d+1.)*exp(-k*k)*W[i].w;}
o.x+=sin(p.y*.11-t*3.2+noise(p*.02)*6.)*heat*smoothstep(.15,.45,v.y);
float edge=smoothstep(.2,.5,abs(v.x-.5))*(1.-smoothstep(.15,.5,v.y));
o+=vec2(sin(t*1.3+p.y*.03+p.x*.02),cos(t*1.1+p.x*.04)*.5)*wind*edge;
vec2 u=clamp((p+o)/R,0.,1.);vec3 b=texture2D(T,u).rgb;
if(fade<1.){float n=fbm(v*5.);b=mix(texture2D(O,u).rgb,b,smoothstep(0.,.25,fade*1.25-n));}
float hi=max(b.r,max(b.g,b.b)),lo=min(b.r,min(b.g,b.b)),hot=smoothstep(.5,.95,hi)*smoothstep(.15,.6,hi-lo);
b+=b*hot*glow*(noise(vec2(p.x*.03,p.y*.03-t*.9))+.35*sin(t*1.7)-.25);
vec2 q=p-ray;float a=atan(q.x,abs(q.y)+1.),s=noise(vec2(a*7.+t*.07,1.))*noise(vec2(a*17.-t*.11,5.));
b+=rayC.rgb*rayC.a*s*exp(-length(q)/(R.y*.55));
float f=fbm(vec2(p.x*.007+t*.035,p.y*.017-t*.012))*exp(-pow((v.y-fogY)*4.2,2.));
b=mix(b,fog.rgb,clamp(f*fog.a*1.5,0.,.8));
vec3 lit=vec3(0);for(int i=0;i<6;i++){vec2 e=p-L[i].xy;e.y*=1.45;lit+=C[i]*L[i].w*exp(-dot(e,e)/(L[i].z*L[i].z));}
lit/=max(1.,max(lit.r,max(lit.g,lit.b))/1.15);vec3 c=b*(1.-dim*vec3(.8,.76,.62));c+=b*lit*1.25+lit*.09;
c=mix(c,vec3(dot(c,vec3(.3,.6,.1)))*.6,grey);
c*=1.-.32*pow(length((v-.5)*vec2(.9,1.)),2.4)*2.;
gl_FragColor=vec4(c,1);}`;
  const DOT_V = `attribute vec2 p;attribute vec3 q;attribute vec4 c;uniform vec2 R;varying vec3 u;varying vec4 k;void main(){u=q;k=c;gl_Position=vec4(p.x/R.x*2.-1.,1.-p.y/R.y*2.,0,1);}`;
  // 입자 모양: 0 빛 1 불꽃 줄기 2 별빛 3 연기 4 잎 5 얼음 조각 6 번개 줄기 7 물방울
  const DOT_F = HEAD + `uniform float ex;varying vec3 u;varying vec4 k;void main(){vec2 p=u.xy;float d=length(p),z=u.z,s=0.,al=0.;vec3 c=k.rgb;
if(z<.5){s=exp(-d*d*4.5)-.011;c+=vec3(.8)*exp(-d*d*26.);}
else if(z<1.5){s=exp(-p.y*p.y*14.)*smoothstep(1.,.1,abs(p.x));c+=vec3(.7)*exp(-p.y*p.y*60.);}
else if(z<2.5){s=exp(-abs(p.x)*26.)*(1.-abs(p.y))+exp(-abs(p.y)*26.)*(1.-abs(p.x))+exp(-d*d*22.);s*=smoothstep(1.,.5,d);c+=.5;}
else if(z<3.5){s=smoothstep(1.,.1,d+noise(p*2.4+k.a*3.)*.5);al=s*.75;}
else if(z<4.5){float w=(1.-p.x*p.x)*.55;s=smoothstep(.06,-.06,abs(p.y)-w);al=s;c*=p.y<0.?1.1:.78;}
else if(z<5.5){float e=abs(p.x)*.9+abs(p.y);s=smoothstep(1.,.92,e);al=s*.8;c=mix(c,vec3(1),p.x+p.y*.3<-.1?.65:.05);}
else if(z<6.5){float y=p.y*p.y;s=exp(-y*7.)*.55+exp(-y*90.)*1.3;c=mix(c,vec3(1),exp(-y*70.));}
else{s=smoothstep(1.,.85,d)*(.25+.75*smoothstep(.45,.95,d));al=s*.5;c+=vec3(.9)*smoothstep(.3,.1,length(p+.4));}
s=max(s,0.)*k.a;gl_FragColor=vec4(c*s*ex,al*k.a);}`;
  // 큰 효과는 네모 한 장에 그린다. p는 -1~1(아래가 +), t는 진행 0~1, s는 매번 다른 값, a와 b는 색
  const BIG_V = 'attribute vec2 p;uniform vec2 R,at,size;uniform float rot;varying vec2 v;void main(){v=p*2.-1.;vec2 q=v*size;q=vec2(q.x*cos(rot)-q.y*sin(rot),q.x*sin(rot)+q.y*cos(rot))+at;gl_Position=vec4(q.x/R.x*2.-1.,1.-q.y/R.y*2.,0,1);}';
  const BIG_H = HEAD + `varying vec2 v;uniform float t,s;uniform vec3 a,b;
vec3 ramp(float h){return mix(a*.6,a,smoothstep(0.,.4,h))+(b-a)*smoothstep(.35,.75,h)+vec3(1)*smoothstep(.72,1.15,h);}
float ln(float d,float w){d=abs(d);return smoothstep(w,0.,d)+.22*exp(-d/w*.35);}
`;
  const BIG = {
    boom: `void main(){float d=length(v),q=1.-t,R=mix(.2,.86,1.-q*q*q);float n=fbm(v*2.7-v/(d+.05)*t*1.5+s);
float f=smoothstep(R,R-.42,d+(n-.5)*.6)*smoothstep(t*1.3-.3,t*1.3+.08,n+.3*(1.-d));float h=f*(.35+n*1.1-t*.75)+exp(-d*d*9.)*q*q*q*.7;
f*=smoothstep(1.,.85,d);gl_FragColor=vec4(ramp(h)*f*(1.-t*.55)*.95+b*exp(-d*d*6.)*q*q*q*.5*smoothstep(1.,.7,d),f*smoothstep(.15,.7,t)*q*.7);}`,
    beam: `void main(){float e=pow(sin(3.1416*min(t*1.15,1.)),.6),w=.34+.5*e;float n=noise(vec2(v.x*7.+s,v.y*1.6+t*5.)),m=noise(vec2(v.x*17.-s,v.y*3.+t*9.));
float c=exp(-v.x*v.x/(w*w)*4.)*(.45+.8*n*m*2.)+exp(-v.x*v.x*50.)*.35;c*=smoothstep(1.,-.1,v.y)*.55+.45;c*=smoothstep(-1.,-.25,v.y)*smoothstep(1.,.86,v.y)*e*smoothstep(1.,.8,abs(v.x));
gl_FragColor=vec4(mix(a,b,c*.8)*c*.8,0);}`,
    circle: `float tri(vec2 p){return max(p.y,max(-p.y*.5+p.x*.866,-p.y*.5-p.x*.866));}
vec2 turn(vec2 p,float r){return vec2(p.x*cos(r)-p.y*sin(r),p.x*sin(r)+p.y*cos(r));}
void main(){float r=length(v),g=atan(v.y,v.x),o=smoothstep(0.,.18,t)*smoothstep(1.,.72,t),k=.018;vec2 p=turn(v,t*2.+s);float q=atan(p.y,p.x);
float c=ln(r-.93,k)+ln(r-.76,k*.7)+ln(r-.26,k*.8)+(ln(tri(p)-.37,k)+ln(tri(-p)-.37,k))*step(r,.78);
float i=floor((q+3.1416)*24./6.2832),j=floor((r-.79)/.04);c+=step(.45,hash(vec2(i,j+s)))*step(.79,r)*step(r,.9)*step(.2,fract((q+3.1416)*24./6.2832))*.9;
c+=ln(length(turn(v,-t*3.)-vec2(.52,0))-.1,k)+ln(length(turn(v,-t*3.)+vec2(.52,0))-.1,k);
c*=step((g+3.1416)/6.2832,t*5.);c=c*step(r,1.)+exp(-r*r*5.)*.35;
gl_FragColor=vec4(mix(a,b,min(c*.5,1.))*c*o*smoothstep(1.,.95,r),0);}`,
    slash: `void main(){vec2 p=v-vec2(0,1.);float r=length(p),g=atan(p.x,-p.y),q=1.-pow(1.-min(t*1.9,1.),2.),hd=mix(-1.1,1.12,q);
float th=.46*pow(max(cos(g*1.5),0.),.7),x=(r-1.12)/max(th,.01);float bd=smoothstep(-1.,-.05,x)*smoothstep(.09,0.,x);
float tr=smoothstep(hd-2.3*(1.-t*.5),hd,g)*step(g,hd);float st=.45+.75*noise(vec2(r*34.,g*2.5+s));float f=bd*tr*smoothstep(1.,.45,t);
float eg=exp(-pow(x*7.,2.));gl_FragColor=vec4((mix(a,b,smoothstep(-.45,.02,x))*st*1.15+vec3(.9)*eg)*f*1.2,f*.25);}`,
    ring: `void main(){float r=length(v),q=1.-t,R=(1.-q*q*q)*.9,g=atan(v.y,v.x);float n=noise(vec2(g*5.+s,r*5.-t*4.));float k=(r-R)/(.035+.09*t);
float f=(exp(-k*k)+.4*exp(-max(R-r,0.)*7.)*step(r,R))*(.45+n)*q*smoothstep(1.,.93,r);gl_FragColor=vec4(mix(a,b,f)*f*1.2,0);}`,
    ice: `void main(){float gr=1.-pow(1.-min(t*5.,1.),3.),out_=smoothstep(1.,.78,t);vec3 c=vec3(0);float A=0.;
for(int i=0;i<7;i++){float k=float(i),x=(k-3.)*.23,h=(1.55-abs(k-3.)*.3+hash(vec2(k,s))*.3)*gr,an=(k-3.)*.17+(hash(vec2(s,k))-.5)*.2;vec2 q=v-vec2(x*.75,.93);q=vec2(q.x*cos(an)+q.y*sin(an),q.x*sin(an)-q.y*cos(an));
float y=q.y/max(h,.01),w=.17*min((1.-y)*2.2,1.);if(y>0.&&y<1.&&abs(q.x)<w){float e=q.x/w;vec3 m=e<-.25?mix(b,vec3(1),.55):e<.35?mix(a,b,.75):a;m+=smoothstep(.8,1.,abs(e))*.6+.25*noise(q*14.+k);if(A<.5||k==3.){c=m*(.75+.35*y);A=.6+.25*abs(e);}}}
A*=out_;float gl=exp(-dot(v*vec2(1.1,.8),v*vec2(1.1,.8))*3.)*.4*out_;gl_FragColor=vec4(c*A+b*gl*(1.+2.*smoothstep(.12,0.,t)),A);}`,
    dome: `void main(){float r=length(v);if(r>1.){gl_FragColor=vec4(0);return;}float z=sqrt(1.-r*r);vec2 p=v/(z*.6+.6)*4.2;vec2 h=vec2(1.,1.732);vec2 q=mod(p,h)-h*.5,w=mod(p+h*.5,h)-h*.5;q=dot(q,q)<dot(w,w)?q:w;q=abs(q);float d=.5-max(dot(q,h*.5),q.x);
float e=pow(r,5.)*1.1+smoothstep(.07,0.,d)*(.2+.8*exp(-pow((v.y+1.-t*2.6)*3.,2.)))+.03;e+=exp(-pow((length(v-vec2(.35,-.42)))*6.,2.))*.8;
e*=smoothstep(0.,.12,t)*smoothstep(1.,.6,t)*smoothstep(1.,.97,r);gl_FragColor=vec4(mix(a,b,e*.6)*e,0);}`,
    crack: `void main(){float r=length(v),g=atan(v.y,v.x),R=min(t*9.,1.);float c=0.;for(int i=0;i<8;i++){float k=float(i),A=(k+hash(vec2(k,s))*.7)*.785-3.1416+(noise(vec2(r*5.+k*9.,s))-.5)*1.1*r;float d=abs(sin((g-A)*.5))*2.*r;float ed=(.55+.45*hash(vec2(s,k)))*R;c=max(c,smoothstep(.05*(1.-r/ed)+.004,.0,d)*step(r,ed));}
c=max(c,smoothstep(.17,.08,r+noise(v*9.)*.08)*R);float hot=pow(1.-t,2.);gl_FragColor=vec4((a*.9+b*hot)*c*hot*1.5,c*.8*smoothstep(1.,.6,t));}`,
    jet: `void main(){float x=(v.x+1.)*.5,w=mix(.16,.8,pow(x,.7));float n=fbm(vec2(x*3.4-t*10.+s,v.y*2./w)),e=smoothstep(0.,.18,t)*smoothstep(1.,.65,t);
float f=smoothstep(1.,.15,abs(v.y)/w+(n-.45)*1.1)*smoothstep(min(t*5.,1.2),min(t*5.,1.2)-.25,x)*smoothstep(1.,.82,x)*smoothstep(0.,.05,x);
float h=f*(1.15-x*.45)*(.55+n);gl_FragColor=vec4(ramp(h)*f*e,f*e*.25);}`,
  };
  const DOWN = 'precision mediump float;varying vec2 v;uniform sampler2D T;uniform vec2 d;void main(){vec4 c=texture2D(T,v+d)+texture2D(T,v-d)+texture2D(T,v+vec2(d.x,-d.y))+texture2D(T,v+vec2(-d.x,d.y));gl_FragColor=vec4(max(c.rgb*.25-.05,0.),1);}';
  const BLUR = 'precision mediump float;varying vec2 v;uniform sampler2D T;uniform vec2 d;void main(){vec3 c=texture2D(T,v).rgb*.227;c+=(texture2D(T,v+d*1.385).rgb+texture2D(T,v-d*1.385).rgb)*.316;c+=(texture2D(T,v+d*3.23).rgb+texture2D(T,v-d*3.23).rgb)*.07;gl_FragColor=vec4(c,1);}';
  // 캔버스 규칙(색 <= 투명도)을 지켜야 사파리에서도 같은 색이 나온다
  const LAST = 'precision mediump float;varying vec2 v;uniform sampler2D T,B;uniform float k;void main(){vec4 c=texture2D(T,v);vec3 x=(c.rgb+texture2D(B,v).rgb*k)*2.;float m=max(x.r,max(x.g,x.b));x=x/max(m,1.)+max(m-1.,0.)*vec3(.3);x=min(x,1.);gl_FragColor=vec4(x,clamp(max(c.a,max(x.r,max(x.g,x.b))),0.,1.));}';

  // ---- 캔버스 하나와 그 안의 도구 ----
  function screen(id, opaque) {
    const cv = $(id), gl = cv.getContext('webgl', { alpha: !opaque, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    if (!gl) return null;
    const c = { cv, gl, W: 1, H: 1 };
    c.make = (vs, fs) => {
      const pr = gl.createProgram();
      for (const [k, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(k); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(pr, s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s)); }
      gl.bindAttribLocation(pr, 0, 'p'); gl.linkProgram(pr); const loc = {};
      return { pr, u: n => n in loc ? loc[n] : loc[n] = gl.getUniformLocation(pr, n) };
    };
    c.init = () => {
      c.quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, c.quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
      c.dots = c.make(DOT_V, DOT_F); c.data = new Float32Array(MAX * 36); c.vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, c.vb); gl.bufferData(gl.ARRAY_BUFFER, c.data.byteLength, gl.DYNAMIC_DRAW);
      const ix = new Uint16Array(MAX * 6); for (let i = 0; i < MAX; i++) ix.set([0, 1, 2, 2, 1, 3].map(k => k + i * 4), i * 6);
      c.ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, c.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW);
      c.aq = gl.getAttribLocation(c.dots.pr, 'q'); c.ac = gl.getAttribLocation(c.dots.pr, 'c');
    };
    c.full = () => { gl.bindBuffer(gl.ARRAY_BUFFER, c.quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
    c.tex = (w, h) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); if (w) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
    c.target = (w, h) => { const t = c.tex(w, h), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h }; };
    c.bind = (unit, t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); };
    // 입자 목록을 한 번에 그린다. ox, oy는 화면 좌표 보정
    c.drawDots = (list, ox, oy, ex) => {
      const d = c.data; let n = 0, i = 0;
      for (const p of list) {
        if (p.age < 0 || n >= MAX) continue;
        const q = p.age / p.life, al = p.a * (p.fade === 'in' ? Math.sin(q * Math.PI) : 1 - q * q), sz = p.size * (1 + p.grow * q); if (al <= .003) continue;
        let w = sz, h = sz, r = p.rot;
        if (p.k === 1) { const v = Math.hypot(p.vx, p.vy); w = sz * .7 + v * .035 * p.long; h = sz * .42; r = Math.atan2(p.vy, p.vx); } else if (p.w) { w = p.w; h = sz; }
        const cs = Math.cos(r), sn = Math.sin(r);
        for (let k = 0; k < 4; k++) { const u = k & 1 ? 1 : -1, v = k & 2 ? 1 : -1, x = u * w, y = v * h; d[i++] = p.x + ox + x * cs - y * sn; d[i++] = p.y + oy + x * sn + y * cs; d[i++] = u; d[i++] = v; d[i++] = p.k; d[i++] = p.c[0]; d[i++] = p.c[1]; d[i++] = p.c[2]; d[i++] = al; }
        n++;
      }
      if (!n) return;
      gl.useProgram(c.dots.pr); gl.uniform2f(c.dots.u('R'), c.W, c.H); gl.uniform1f(c.dots.u('ex'), ex); gl.bindBuffer(gl.ARRAY_BUFFER, c.vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d.subarray(0, i));
      gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(c.aq); gl.enableVertexAttribArray(c.ac);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 36, 0); gl.vertexAttribPointer(c.aq, 3, gl.FLOAT, false, 36, 8); gl.vertexAttribPointer(c.ac, 4, gl.FLOAT, false, 36, 20);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, c.ib); gl.drawElements(gl.TRIANGLES, n * 6, gl.UNSIGNED_SHORT, 0); gl.disableVertexAttribArray(c.aq); gl.disableVertexAttribArray(c.ac);
    };
    // 폰은 앱을 오가면 그래픽 메모리를 뺏는다. 돌아오면 다시 만든다
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); if (opaque) hideBack(); else G.on = false; c.lost = true; });
    cv.addEventListener('webglcontextrestored', () => { c.lost = false; try { c.setup(); if (opaque) paint(); else { G.on = true; c.W = 0; } } catch { G.on = false; } });
    return c;
  }
  const MAX = 1400;
  let back, front, dots = [], air = [], bigs = [], tasks = [], lights = [], waves = [], dims = [], clock = 0, busy = false;

  // ---- 장면마다 다른 공기. 좌표는 배경 그림(400x600) 기준 ----
  const AIR = {
    forest: { ray: [216, 200], rayC: ['#ffc080', .34], fog: ['#ff9a78', .34], fogY: 300, wind: 3, glow: .15, mote: 'gold' },
    swamp: { ray: [248, 150], rayC: ['#c8ffb0', .3], fog: ['#8affc0', .5], fogY: 300, wind: 2.6, glow: .25, mote: 'fly' },
    bridge: { ray: [125, 240], rayC: ['#ffb0c0', .3], fog: ['#e08ab8', .3], fogY: 285, wind: 2, glow: .1, mote: 'violet' },
    cave: { ray: [212, -30], rayC: ['#a0c8ff', .8], fog: ['#6a8aff', .32], fogY: 320, wind: 0, glow: .75, mote: 'crystal' },
    peak: { ray: [200, 110], rayC: ['#ff7a3c', .55], fog: ['#ff5a2c', .28], fogY: 300, wind: 0, glow: 1, heat: 1.7, mote: 'ash' },
    camp: { ray: [292, 110], rayC: ['#b0c8ff', .35], fog: ['#5a7ad0', .24], fogY: 290, wind: 2.4, glow: .1, mote: 'camp' },
    dawn: { ray: [125, 240], rayC: ['#fff0c0', .16], fog: ['#ffffff', .14], fogY: 285, wind: 2, glow: .05, mote: 'petal' },
  };
  let key = '', size = '', fadeAt = -9, now = 0, pending = 0, tick = 0, shown = 0, slow = 0, auto = true;
  const sceneXY = (x, y) => { const k = Math.max(back.W / 400, back.H / 600); return [back.W / 2 + (x - 200) * k, back.H / 2 + (y - 300) * k]; };
  const hideBack = () => { G.back = false; world.classList.remove('gl'); };
  G.scene = k => { key = k; tasks = []; if (back && !back.lost && auto !== 'off') paint(); };
  // 배경 SVG를 그림 한 장으로 구워 그래픽 메모리에 올린다
  function paint() {
    const r = stage.getBoundingClientRect(); if (!key || !r.width) return;
    const w = r.width + PAD * 2, h = r.height + PAD * 2, q = Math.min(devicePixelRatio || 1, LEVELS[G.level][0]), my = ++pending, same = size === w + 'x' + h; size = w + 'x' + h; if (!same) hideBack();
    const img = new Image(), pw = Math.round(w * q), ph = Math.round(h * q), k = key;
    img.onload = () => {
      if (my !== pending || back.lost) return; const c = document.createElement('canvas'); c.width = pw; c.height = ph; c.getContext('2d').drawImage(img, 0, 0, pw, ph);
      const gl = back.gl, t = back.tex(); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, c);
      if (back.old) gl.deleteTexture(back.old); back.old = back.now; back.now = t; back.W = w; back.H = h; back.cv.width = pw; back.cv.height = ph; c.width = 0;
      fadeAt = same && G.back && k !== back.key ? now : -9; if (k !== back.key) air = []; back.key = k; if (!G.back) { G.back = true; drawBack(.016); world.classList.add('gl'); }
    };
    img.src = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 600" preserveAspectRatio="xMidYMid slice" width="${pw}" height="${ph}">${$('scene').innerHTML}</svg>`);
  }
  const MOTES = {
    gold: [16, () => ({ x: rnd(0, 1), y: rnd(.35, 1), vx: rnd(-6, 10), vy: rnd(-14, -4), size: rnd(4, 9), c: '#ffd070', k: 0 })],
    fly: [22, () => ({ x: rnd(0, 1), y: rnd(.4, 1), vx: rnd(-14, 14), vy: rnd(-10, 6), size: rnd(6, 12), c: '#c8ff5a', k: 0 })],
    violet: [16, () => ({ x: rnd(0, 1), y: rnd(.35, 1), vx: rnd(-5, 14), vy: rnd(-14, -3), size: rnd(4, 8), c: '#dcaaff', k: 0 })],
    crystal: [22, () => ({ x: rnd(0, 1), y: rnd(.1, 1), vx: rnd(-3, 3), vy: rnd(-10, 4), size: rnd(5, 13), c: Math.random() < .3 ? '#ff9af0' : '#8ae0ff', k: 2 })],
    ash: [40, () => ({ x: rnd(0, 1), y: rnd(.5, 1.05), vx: rnd(-10, 26), vy: rnd(-70, -28), size: rnd(3, 7), c: Math.random() < .5 ? '#ff8a3c' : '#ffc05a', k: 0 })],
    camp: [26, () => ({ x: .5 + rnd(-.05, .05), y: rnd(.74, .84), vx: rnd(-14, 14), vy: rnd(-90, -40), size: rnd(3, 6), c: '#ff9a4a', k: 0 })],
    petal: [20, () => ({ x: rnd(-.1, 1), y: rnd(-.1, .7), vx: rnd(10, 34), vy: rnd(16, 38), size: rnd(5, 9), c: Math.random() < .5 ? '#ffb8cc' : '#ffe0e8', k: 4, vr: rnd(-2, 2) })],
  };
  function drawBack(dt) {
    const { gl } = back, a = AIR[key] || AIR.forest, p = back.prog, u = p.u, k = Math.max(back.W / 400, back.H / 600);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, back.cv.width, back.cv.height); gl.disable(gl.BLEND); gl.useProgram(p.pr);
    back.bind(0, back.now); back.bind(1, back.old || back.now); gl.uniform1i(u('T'), 0); gl.uniform1i(u('O'), 1);
    gl.uniform2f(u('R'), back.W, back.H); gl.uniform1f(u('t'), now % 900); gl.uniform1f(u('fade'), Math.min((now - fadeAt) / .8, 1));
    gl.uniform1f(u('dim'), dims.reduce((m, d) => Math.max(m, d.k * Math.min(1, d.age / .18, (d.life - d.age) / .3)), 0)); gl.uniform1f(u('grey'), document.body.classList.contains('lost') ? .85 : 0);
    gl.uniform1f(u('glow'), a.glow); gl.uniform1f(u('heat'), a.heat || 0); gl.uniform1f(u('wind'), a.wind);
    gl.uniform4f(u('fog'), ...hex(a.fog[0]), a.fog[1]); gl.uniform1f(u('fogY'), sceneXY(0, a.fogY)[1] / back.H); gl.uniform2f(u('ray'), ...sceneXY(...a.ray)); gl.uniform4f(u('rayC'), ...hex(a.rayC[0]), a.rayC[1]);
    const L = new Float32Array(24), C = new Float32Array(18), W = new Float32Array(12); let n = 0;
    if (key === 'camp') { L.set([back.W / 2, back.H * .84, back.W * .55, .5 + .1 * Math.sin(now * 9) + .08 * Math.sin(now * 23)]); C.set(hex('#ff9a4a')); n = 1; }
    for (const l of lights.slice(n - 6)) { const q = l.age / l.life; L.set([l.x + PAD, l.y + PAD, l.r, l.k * Math.min(1, q * 9) * (1 - q)], n * 4); C.set(l.c, n * 3); n++; }
    waves.slice(-3).forEach((w, i) => { const q = w.age / w.life; W.set([w.x + PAD, w.y + PAD, w.r * (1 - (1 - q) ** 2), w.k * (1 - q)], i * 4); });
    gl.uniform4fv(u('L'), L); gl.uniform3fv(u('C'), C); gl.uniform4fv(u('W'), W); back.full();
    const [many, born] = MOTES[a.mote], cap = Math.round(many * LEVELS[G.level][2]); // 떠다니는 빛
    while (air.length < cap) { const m = born(), life = rnd(3, 8) * (a.mote === 'camp' ? .3 : a.mote === 'ash' ? .7 : 1); air.push({ grow: 0, rot: rnd(0, 6), vr: 0, a: a.mote === 'petal' ? .9 : .8, fade: 'in', long: 1, ...m, c: hex(m.c), x: m.x * back.W, y: m.y * back.H, life, age: rnd(0, life * .9), ph: rnd(0, 6) }); }
    for (const m of air) { m.age += dt; m.x += (m.vx + Math.sin(now * 1.3 + m.ph) * 12) * dt; m.y += (m.vy + Math.cos(now * 1.7 + m.ph) * 6) * dt; m.rot += m.vr * dt; }
    air = air.filter(m => m.age < m.life); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); back.drawDots(air, 0, 0, 1);
  }
  function fitFront() {
    const w = stage.clientWidth, h = stage.clientHeight, q = Math.min(devicePixelRatio || 1, LEVELS[G.level][1]), c = front; if (c.W === w && c.H === h && c.q === q || !w) return;
    const { gl } = c; c.W = w; c.H = h; c.q = q; c.cv.width = Math.round(w * q); c.cv.height = Math.round(h * q);
    for (const t of [c.a, c.b, c.d]) if (t) { gl.deleteFramebuffer(t.f); gl.deleteTexture(t.t); }
    const bw = Math.max(2, c.cv.width >> 2), bh = Math.max(2, c.cv.height >> 2); c.a = c.target(c.cv.width, c.cv.height); c.b = c.target(bw, bh); c.d = c.target(bw, bh);
  }
  function drawFront() {
    const { gl } = front, bloom = LEVELS[G.level][3], pass = (p, to, tex, ...d) => { gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.f : null); gl.viewport(0, 0, to ? to.w : front.cv.width, to ? to.h : front.cv.height); gl.useProgram(p.pr); front.bind(0, tex); gl.uniform1i(p.u('T'), 0); if (d.length) gl.uniform2f(p.u('d'), ...d); front.full(); };
    gl.bindFramebuffer(gl.FRAMEBUFFER, front.a.f); gl.viewport(0, 0, front.a.w, front.a.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    for (const b of bigs) if (b.age >= 0) { const p = big(b.kind); gl.useProgram(p.pr); gl.uniform2f(p.u('R'), front.W, front.H); gl.uniform2f(p.u('at'), b.x, b.y); gl.uniform2f(p.u('size'), b.w, b.h); gl.uniform1f(p.u('rot'), b.rot); gl.uniform1f(p.u('t'), b.age / b.life); gl.uniform1f(p.u('s'), b.seed); gl.uniform3f(p.u('a'), ...b.a); gl.uniform3f(p.u('b'), ...b.b); front.full(); }
    front.drawDots(dots, 0, 0, .5); gl.disable(gl.BLEND);
    // 그림은 위아래가 뒤집혀 저장되므로 FULL의 v를 한 번 더 뒤집는 셰이더(FLIP)를 쓴다
    if (bloom) { pass(front.down, front.b, front.a.t, 1 / front.a.w, 1 / front.a.h); for (let i = 0; i < 2; i++) { pass(front.blur, front.d, front.b.t, (1 + i) / front.b.w, 0); pass(front.blur, front.b, front.d.t, 0, (1 + i) / front.b.h); } }
    gl.useProgram(front.last.pr); front.bind(1, front.b.t); gl.uniform1i(front.last.u('B'), 1); gl.uniform1f(front.last.u('k'), bloom ? .7 : 0); pass(front.last, null, front.a.t);
  }
  const big = k => front.bigs[k] ||= front.make(BIG_V, BIG_H + BIG[k].replace(/}$/, 'gl_FragColor.rgb*=.5;}'));
  const FLIP = FULL.replace('1.-p.y', 'p.y');

  // ---- 한 장면씩 ----
  let before = 0;
  function frame(ms) {
    requestAnimationFrame(frame); const real = Math.min((ms - before) / 1000, .1); before = ms; now += real; const dt = real * G.speed; tick++;
    const live = l => { for (const o of l) o.age += dt; return l.filter(o => o.age < o.life); };
    lights = live(lights); waves = live(waves); dims = live(dims); bigs = live(bigs);
    for (const k of tasks) if ((k.age += dt) >= 0) { const q = Math.min(k.age / k.life, 1); k.run(q, dt); if (q === 1) k.done = true; } tasks = tasks.filter(k => !k.done);
    if (G.on && (clock -= dt) <= 0) { clock = .12; aura(); }
    for (const p of dots) { p.age += dt; if (p.age < 0) continue; const f = Math.exp(-p.drag * dt); p.vx *= f; p.vy = p.vy * f + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; } dots = dots.filter(p => p.age < p.life);
    const act = bigs.length + dots.length > 0;
    try {
      if (G.on && !front.lost && (act || busy)) { fitFront(); drawFront(); } busy = act;
      if (G.back && !back.lost && (tick % 2 || lights.length || waves.length)) { drawBack(shown); shown = 0; } shown += real;
    } catch (e) { console.warn('WebGL 끔', e); G.on = false; hideBack(); auto = 'off'; }
    // 느리면 한 단계씩 낮춘다. 가장 낮은 단계에서도 느리면 배경을 그림으로 되돌린다
    if (auto === true && real > 0 && real < .1) { slow = slow * .96 + real * .04; if (now - G.eased > 1.2 && slow > .027) { G.eased = now; if (G.level > 0) { G.level--; slow = .016; paint(); } else if (G.back && slow > .042) { hideBack(); auto = 'off'; Skin.stop?.(); } } }
  }
  G.eased = 2; // 처음 몇 초는 불러오느라 느린 것이라 재지 않는다
  // 메뉴의 그래픽 설정: auto 자동, high 높음, low 낮음
  G.quality = q => { if (!back) return; auto = q === 'auto'; G.level = q === 'low' ? 0 : 2; G.eased = now + 1; slow = .016; paint(); };

  // ---- 재료 ----
  const many = n => Math.max(1, Math.round(n * LEVELS[G.level][2]));
  const dot = o => { if (dots.length < MAX) dots.push({ vx: 0, vy: 0, g: 0, drag: 0, life: .6, size: 8, grow: 0, rot: 0, vr: 0, a: 1, k: 0, long: 1, ...o, c: hex(o.c), age: -(o.wait || 0) }); };
  const huge = (kind, x, y, w, h, life, a, b, o = {}) => bigs.push({ kind, x, y, w, h, life, a: hex(a), b: hex(b), rot: 0, seed: rnd(0, 50), ...o, age: -(o.wait || 0) });
  G.light = (x, y, c, r, k = 1, life = .6) => lights.push({ x, y, c: hex(c), r, k, life, age: 0 });
  G.wave = (x, y, k = 12, r = 260, life = .7) => waves.push({ x, y, k, r, life, age: 0 });
  G.dim = (k, life) => dims.push({ k, life: life * G.speed, age: 0 });
  // 어느 쪽으로든 튀는 입자
  function spray(x, y, n, o) { for (let i = many(n); i--;) { const a = rnd(0, TAU), v = rnd(o.v[0], o.v[1]); dot({ ...o, x: x + Math.cos(a) * (o.from || 0), y: y + Math.sin(a) * (o.from || 0), vx: Math.cos(a) * v, vy: Math.sin(a) * v * (o.flat || 1) - (o.up || 0), life: rnd(o.life * .5, o.life), size: rnd(o.size * .5, o.size * 1.2), rot: rnd(0, 6), vr: rnd(-6, 6), c: Array.isArray(o.c) ? o.c[Math.floor(rnd(0, o.c.length))] : o.c }); } }
  const FIRE = ['#ff5a1c', '#ff8a2c', '#ffc04a'], ARC = ['#a88aff', '#8ab8ff', '#e0d0ff'], GOLD = ['#ffd24a', '#ffe9a0', '#ffb43c'], ICE = ['#a8ecff', '#d8f8ff', '#7ac8ff'], LEAF = ['#8affc0', '#c8ffd8', '#5ae09a'];
  const DOTS = {
    ember: (c, n, s, up) => { spray(c.x, c.y, n * 2.4, { v: [60, 330], up: 60 + up * 2, g: 260, drag: 1.4, life: .9, size: s * .42, c: FIRE, k: 1 }); spray(c.x, c.y, n * .6, { v: [10, 60], up: 70, drag: .8, life: 1.1, size: s * 1.2, grow: 1.4, c: '#3a2030', k: 3, a: .5 }); },
    orb: (c, n, s) => { spray(c.x, c.y, n * 2, { v: [50, 260], drag: 2.4, life: .7, size: s * .5, c: ARC, k: 1 }); spray(c.x, c.y, n * .8, { v: [10, 90], drag: 1.5, life: .8, size: s, c: ARC, k: 2 }); },
    glow: (c, n, s) => { spray(c.x, c.y, n * 1.6, { v: [40, 240], drag: 2.5, life: .7, size: s * .5, c: GOLD, k: 1 }); spray(c.x, c.y, n, { v: [10, 110], drag: 1.6, life: .9, size: s * 1.2, c: GOLD, k: 2 }); },
    gold: (c, n, s) => { DOTS.glow(c, n * 1.3, s); },
    ice: (c, n, s) => { spray(c.x, c.y, n * 1.3, { v: [60, 260], up: 60, g: 520, drag: 1, life: .9, size: s * .5, c: ICE, k: 5 }); spray(c.x, c.y, n * .6, { v: [10, 70], drag: 1, life: 1.2, size: s * 2, grow: 1, c: '#bfeaff', k: 0, a: .22 }); },
    leaf: (c, n, s, up) => { for (let i = many(n * 1.6); i--;) dot({ x: c.x + rnd(-.5, .5) * c.w, y: c.y + rnd(0, .5) * c.w, vx: rnd(-16, 16), vy: -rnd(30, 60 + up * 2), life: rnd(.7, 1.3), size: rnd(s * .5, s * 1.1), rot: rnd(0, 6), vr: rnd(-3, 3), c: LEAF[i % 3], k: i % 3 ? 2 : 4, fade: 'in' }); },
    dust: (c, n, s) => { spray(c.x, c.y + c.w * .42, n, { v: [50, 190], flat: .3, up: 26, drag: 2.6, life: .8, size: s, grow: 1.3, c: '#8a6a62', k: 3, a: .55 }); spray(c.x, c.y + c.w * .4, n, { v: [60, 240], flat: .6, up: 150, g: 700, drag: .5, life: .7, size: 5, c: '#7a5a5a', k: 5 }); },
    spark: (c, n, s) => spray(c.x, c.y, n * 1.6, { v: [90, 380], g: 300, drag: 2.6, life: .45, size: s * .45, c: ['#fff0b0', '#ffc86a', '#ffffff'], k: 1 }),
  };
  G.burst = (c, cls, n, s, up) => (DOTS[cls] || DOTS.spark)(c, n, s, up || 0);
  G.ring = (c, cls) => { const p = { mp: ['#4a8aff', '#c0e4ff'], gold: ['#ffb43c', '#fff0b0'], red: ['#ff3a3a', '#ffb090'] }[cls] || ['#ffffff', '#ffffff']; if (cls === 'red') { huge('ring', c.x, c.y + c.w * .4, c.w * 1.5, c.w * .55, .7, ...p); huge('ring', c.x, c.y + c.w * .4, c.w * 1.5, c.w * .55, .7, ...p, { wait: .16 }); G.wave(c.x, c.y, 8, 200); } else huge('dome', c.x, c.y, c.w * .56, c.w * .72, .95, ...p); G.light(c.x, c.y + c.w * .3, p[0], c.w * 1.3, .8, .8); };
  G.circle = (c, col) => { huge('circle', c.x, c.y + c.w * .42, c.w * .85, c.w * .32, 1.05, col, '#ffffff'); G.light(c.x, c.y + c.w * .4, col, c.w * 1.4, .75, 1.05); for (let i = many(12); i--;) { const a = rnd(0, TAU); dot({ x: c.x + Math.cos(a) * c.w * .7, y: c.y + c.w * .42 + Math.sin(a) * c.w * .26, vy: -rnd(40, 130), life: rnd(.4, .9), size: rnd(3, 7), c: col, wait: rnd(0, .4), fade: 'in' }); } };
  G.pillar = (c, gold) => { const [a, b] = gold ? ['#ffb83c', '#fff4c8'] : ['#3ce08a', '#e0fff0']; huge('beam', c.x, c.y - c.w * .45, c.w * .62, c.w * 1.05, .95, a, b); huge('ring', c.x, c.y + c.w * .42, c.w * .8, c.w * .3, .7, a, b); G.light(c.x, c.y + c.w * .3, a, c.w * 1.5, .9, .95); };
  G.blast = (c, k = 1) => { const z = c.w * k; huge('boom', c.x, c.y, z * 1.25, z * 1.25, .75, '#ff4a14', '#ffc24a'); huge('ring', c.x, c.y + c.w * .4, z * 1.7, z * .6, .55, '#ff6a2c', '#ffe0a0'); G.light(c.x, c.y + c.w * .2, '#ff8a3c', z * 2.2, 1.1, .8); G.wave(c.x, c.y, 16 * k, c.w * 2.6); };
  G.hit = (c, a, b) => { huge('boom', c.x, c.y, c.w * .52, c.w * .52, .36, a, b); dot({ x: c.x, y: c.y, size: c.w * .55, life: .2, c: b, k: 2 }); G.light(c.x, c.y + c.w * .2, a, c.w * 1.4, .9, .45); };
  G.slash = (c, wide, col, foe) => { // foe: 맞는 쪽이 적이면 왼쪽에서 오른쪽으로 벤다
    const z = c.w * (wide ? 1.05 : .8); huge('slash', c.x, c.y, foe ? z : -z, z, wide ? .5 : .36, col, '#ffffff', { rot: foe ? rnd(.35, .6) : -rnd(.35, .6) });
    dot({ x: c.x, y: c.y, size: c.w * (wide ? .7 : .5), life: .2, wait: .05, c: col, k: 2 }); dot({ x: c.x, y: c.y, size: c.w * .6, life: .25, c: col, a: .4 });
    const dir = foe ? 1 : -1; for (let i = many(wide ? 26 : 13); i--;) { const a = rnd(-.9, .7), v = rnd(140, wide ? 560 : 400); dot({ x: c.x, y: c.y, vx: Math.cos(a) * v * dir, vy: Math.sin(a) * v, g: 420, drag: 2.6, life: rnd(.25, .6), size: rnd(3, 6), c: i % 3 ? '#fff0c0' : col, k: 1, long: 1.3 }); }
    G.light(c.x, c.y + c.w * .2, col, c.w * (wide ? 2 : 1.3), wide ? 1.2 : .7, .4); if (wide) G.wave(c.x, c.y, 14, 240); };
  G.crack = (c, hot = '#ff8a3c') => { huge('crack', c.x, c.y + c.w * .45, c.w * 1.15, c.w * .4, 1.3, hot, '#fff0c0'); huge('ring', c.x, c.y + c.w * .45, c.w * 1.2, c.w * .4, .5, '#a87a5a', '#ffe0b0'); };
  G.ice = c => { huge('ice', c.x, c.y - c.w * .08, c.w * .72, c.w * .72, .95, '#4a9ae8', '#c8f4ff'); huge('ring', c.x, c.y + c.w * .42, c.w * 1.3, c.w * .45, .6, '#6ac0ff', '#ffffff'); G.light(c.x, c.y + c.w * .2, '#7ad0ff', c.w * 1.9, 1.1, .9); G.wave(c.x, c.y, 8, 200); };
  // 번개: 두 점 사이를 꺾어 가며 잇고 가지를 친다
  function bolt(x1, y1, x2, y2, wide, col, o = {}) {
    let pts = [[x1, y1], [x2, y2]], off = Math.hypot(x2 - x1, y2 - y1) * (o.rough || .16);
    for (let k = 0; k < 5; k++, off *= .55) pts = pts.flatMap((p, i) => i ? [[(pts[i - 1][0] + p[0]) / 2 + rnd(-off, off), (pts[i - 1][1] + p[1]) / 2 + rnd(-off, off) * .5], p] : [p]);
    for (let i = 1; i < pts.length; i++) {
      const [a, b] = pts[i - 1], [x, y] = pts[i], l = Math.hypot(x - a, y - b); dot({ x: (a + x) / 2, y: (b + y) / 2, w: l * .62, size: wide, rot: Math.atan2(y - b, x - a), life: o.life || .2, wait: o.wait || 0, c: col, k: 6 });
      if (o.fork && Math.random() < .16) { const an = rnd(.5, 2.6), n = rnd(24, 70); bolt(x, y, x + Math.cos(an) * n, y + Math.sin(an) * n, wide * .5, col, { life: o.life, wait: o.wait }); }
    }
  }
  G.strike = c => {
    const x = c.x + rnd(-40, 40); for (const w of [0, .09, .2]) bolt(x + rnd(-14, 14), -20, c.x, c.y + c.w * .3, w ? 9 : 13, w === .09 ? '#8ab8ff' : '#a88aff', { fork: true, wait: w, life: w ? .16 : .24, rough: .11 });
    huge('boom', c.x, c.y + c.w * .2, c.w * .55, c.w * .55, .4, '#6a4aff', '#a8c0ff'); huge('ring', c.x, c.y + c.w * .42, c.w * 1.05, c.w * .36, .55, '#7a6aff', '#e0f0ff'); dot({ x: c.x, y: c.y + c.w * .2, size: c.w * .8, life: .24, c: '#b0a0ff', k: 2 });
    G.light(c.x, c.y + c.w * .2, '#8a94ff', c.w * 1.7, .8, .5); G.wave(c.x, c.y + c.w * .3, 11, 230); for (let i = 0; i < 4; i++) { const a = rnd(0, TAU); bolt(c.x, c.y + c.w * .3, c.x + Math.cos(a) * c.w * .9, c.y + c.w * .35 + Math.sin(a) * c.w * .3, 4, '#9ac0ff', { wait: .12 + i * .06, life: .14 }); } };
  // 날아가는 마법: 꼬리를 남기며 휘어 간다
  G.shoot = (a, b, cls, sz, ms) => {
    const T = { flame: ['#ff8a2c', '#ffd070'], orb: ['#9a6aff', '#e0d0ff'], glow: ['#ffc83c', '#fff4c0'], ice: ['#7ad0ff', '#e8fbff'] }[cls] || ['#ffffff', '#ffffff']; let px = a.x, py = a.y, acc = 0; const bend = rnd(20, 56);
    tasks.push({ age: 0, life: ms / 1000, run: (q, dt) => {
      const x = a.x + (b.x - a.x) * q, y = a.y + (b.y - a.y) * q - bend * Math.sin(q * Math.PI); acc += dt * 150 * LEVELS[G.level][2];
      const one = dt * 1.5; dot({ x, y, size: sz * 1.05, life: one, c: T[0], a: 1.3 }); dot({ x, y, size: sz * .55, life: one, c: T[1], a: 1.2 }); lights.push({ x, y: y + 20, c: hex(T[0]), r: 100, k: 1.6, life: dt * 2.2, age: dt * .3 });
      for (; acc > 1; acc--) { const m = Math.random(), ox = px + (x - px) * m, oy = py + (y - py) * m;
        if (cls === 'flame') dot({ x: ox + rnd(-6, 6), y: oy + rnd(-6, 6), vx: rnd(-26, 26), vy: rnd(-60, 10), life: rnd(.2, .5), size: rnd(6, sz * .55), grow: -.5, c: FIRE[Math.floor(rnd(0, 3))] });
        else if (cls === 'ice') dot({ x: ox, y: oy, vx: rnd(-40, 40), vy: rnd(-30, 60), g: 200, life: rnd(.3, .6), size: rnd(3, 7), rot: rnd(0, 6), vr: 5, c: ICE[Math.floor(rnd(0, 3))], k: Math.random() < .5 ? 5 : 2 });
        else dot({ x: ox, y: oy, vx: rnd(-24, 24), vy: rnd(-24, 24), life: rnd(.25, .5), size: rnd(4, 10), c: T[Math.random() < .5 ? 0 : 1], k: Math.random() < .4 ? 2 : 0 }); }
      if (cls === 'orb' && Math.random() < .5) bolt(x, y, x + rnd(-26, 26), y + rnd(-26, 26), 3, '#c0a8ff', { life: .08 });
      px = x; py = y; } });
  };
  // 용의 불숨: 입에서 상대까지 이어지는 불기둥
  G.jet = (a, b, life = .8) => { const l = Math.hypot(b.x - a.x, b.y - a.y); huge('jet', (a.x + b.x) / 2, (a.y + b.y) / 2, l * .62, l * .34, life, '#ff4a14', '#ffc83c', { rot: Math.atan2(b.y - a.y, b.x - a.x) }); G.light(b.x, b.y, '#ff7a2c', 170, 1, life); };
  // 기를 모은다: 빛이 몸으로 빨려 든다
  G.gather = (c, col, life = .6) => { for (let i = many(34); i--;) { const a = rnd(0, TAU), r = c.w * rnd(.7, 1.3), l = rnd(.25, .5); dot({ x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r, vx: -Math.cos(a) * r / l, vy: -Math.sin(a) * r / l, life: l, wait: rnd(0, life - .2), size: rnd(3, 6), c: col, k: 1, fade: 'in' }); } G.light(c.x, c.y, col, c.w * 1.6, 1, life + .3); };
  G.soul = c => { spray(c.x, c.y, 26, { v: [10, 90], up: 70, drag: .8, life: 1.3, size: 9, c: ['#c8a0ff', '#8a6ae0', '#ffffff'] }); spray(c.x, c.y, 14, { v: [20, 80], up: 30, drag: 1.4, life: 1.1, size: 22, grow: 1.4, c: '#2a1840', k: 3, a: .6 }); huge('ring', c.x, c.y + c.w * .42, c.w * 1.2, c.w * .4, .7, '#8a5ae0', '#ffffff'); };
  G.party = () => { for (let i = 0; i < 7; i++) { const x = rnd(.12, .88) * stage.clientWidth, y = rnd(.14, .42) * stage.clientHeight, c = ['#ffd24a', '#ff8ab0', '#8ae0ff', '#a8ff9a', '#d0a0ff'][i % 5]; tasks.push({ age: -i * .42, life: .01, run: () => { spray(x, y, 46, { v: [60, 230], g: 120, drag: 1.7, life: 1.4, size: 6, c: [c, '#ffffff', c], k: 1 }); dot({ x, y, size: 90, life: .35, c, k: 2 }); G.light(x, y, c, 160, .6, .7); } }); } };
  // 덩치 큰 적에게 써도 화면을 다 덮지 않게 크기에 상한을 둔다
  for (const k of ['ring', 'circle', 'pillar', 'blast', 'hit', 'slash', 'crack', 'ice', 'strike', 'gather', 'soul']) { const f = G[k]; G[k] = (c, ...a) => f({ ...c, w: Math.min(c.w, 138) }, ...a); }
  // 상태 이상이 걸린 동안 몸 둘레에서 계속 나오는 것
  function aura() {
    for (const e of world.querySelectorAll('.poisoned,.frozen,.raging,.ablaze,.charged')) {
      if (e.classList.contains('down')) continue; const s = stage.getBoundingClientRect(), r = e.querySelector('svg').getBoundingClientRect(), x = r.left - s.left + r.width / 2, y = r.top - s.top + r.height / 2, w = r.width * .32, h = r.height * .4, k = e.classList;
      if (k.contains('poisoned')) dot({ x: x + rnd(-w, w), y: y + rnd(0, h), vy: -rnd(16, 40), life: rnd(.8, 1.4), size: rnd(3, 7), c: Math.random() < .5 ? '#b85aff' : '#8ae04a', k: 7, fade: 'in' });
      if (k.contains('frozen')) dot({ x: x + rnd(-w, w), y: y + rnd(-h, h), life: .8, size: rnd(6, 13), c: '#d8f8ff', k: 2, fade: 'in' });
      if (k.contains('raging')) for (let i = 2; i--;) dot({ x: x + rnd(-w, w) * 1.2, y: y + rnd(-h * .4, h), vy: -rnd(50, 110), life: rnd(.4, .8), size: rnd(8, 18), grow: -.6, c: '#ff3a2c', a: .7 });
      if (k.contains('ablaze') || k.contains('charged')) { const m = e.querySelector('.arm').getBoundingClientRect(), ax = m.left - s.left, ay = m.top - s.top; for (let i = 6; i--;) if (k.contains('ablaze')) dot({ x: ax + rnd(.1, .9) * m.width, y: ay + rnd(0, .8) * m.height, vx: rnd(-14, 14), vy: -rnd(50, 130), life: rnd(.3, .6), size: rnd(7, 17), grow: -.7, c: FIRE[i % 3] }); else if (i % 2) bolt(ax + rnd(0, m.width), ay + rnd(0, m.height), ax + rnd(0, m.width), ay + rnd(0, m.height), 4, '#a0c0ff', { life: .13 }); }
    }
  }

  // ---- 시작 ----
  try {
    back = screen('back', true); front = screen('front', false); if (!back || !front) { back = null; return G; }
    back.setup = () => { back.init(); back.prog = back.make(FULL, BACK); back.now = back.old = null; };
    front.setup = () => { front.init(); front.bigs = {}; front.a = front.b = front.d = null; front.down = front.make(FLIP, DOWN); front.blur = front.make(FLIP, BLUR); front.last = front.make(FLIP, LAST); };
    back.setup(); front.setup(); G.on = true;
    // 큰 효과의 셰이더는 한가할 때 하나씩 미리 준비해 첫 사용 때 끊기지 않게 한다
    const rest = Object.keys(BIG), warm = () => { if (!rest.length || front.lost) return; try { big(rest.pop()); } catch (e) { console.warn(e); G.on = false; return; } setTimeout(warm, 60); }; setTimeout(warm, 500);
    let wait = 0; new ResizeObserver(() => { const r = stage.getBoundingClientRect(); if (size && size !== r.width + PAD * 2 + 'x' + (r.height + PAD * 2) && auto !== 'off') { hideBack(); clearTimeout(wait); wait = setTimeout(paint, 60); } }).observe(stage);
    requestAnimationFrame(frame);
  } catch (e) { console.warn('WebGL 없음', e); G.on = false; back = null; }
  return G;
})();
