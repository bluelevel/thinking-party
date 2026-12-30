// WebGL 캐릭터. sprites.js의 그림을 표면 재료(색, 높이, 금속과 발광)로 구운 뒤, 매 순간 조명을 비춰 다시 그린다.
// 입체 조명, 금속 반사, 몸을 감싸는 기운, 빛의 날개, 손 위의 불, 얼음, 사라지는 연출이 모두 셰이더 안에 있다.
// 한 캔버스에서 모두 그린 뒤 캐릭터마다 놓인 작은 캔버스로 옮긴다. 켤 수 없으면 원래 그림(SVG)이 그대로 보인다.
window.Skin = (() => {
  const K = { on: false, face: () => '', flash() {}, ready: () => true };
  if (!GL.on) return K;
  const cv = document.createElement('canvas'), gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false }); if (!gl) return K;
  cv.width = 1024; cv.height = 1024; const PAD = 36, Q = 2.2, hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  // 캐릭터마다: 기운 색 둘, 등불 [x, y, 반지름, 색, 팔에 달렸나], 고유 연출 번호
  const SPEC = {
    kai: { a: ['#1f6cff', '#9fe4ff'], lamp: [126, 48, 46, '#4aa8ff', 1], fx: 1 }, rina: { a: ['#ffb44a', '#fff2c0'], lamp: [102, 9, 60, '#7dffd8', 1], fx: 2 },
    born: { a: ['#ff4a14', '#ffc04a'], lamp: [140, 46, 60, '#ff8a3a', 1], fx: 3 }, sera: { a: ['#7a2cff', '#e6a8ff'], lamp: [23, 52, 80, '#ff8a3c', 1], fx: 4 },
    wolf: { a: ['#3a4a9a', '#9ab0ff'], sf: 1 }, wolf2: { a: ['#7a1430', '#ff5a4a'], sf: 1 }, shaman: { a: ['#7a1cc0', '#ff7aff'], lamp: [17, 24, 60, '#d070ff', 1], fx: 8 }, goblin: { a: ['#4a7a1c', '#d8ff6a'] }, troll: { a: ['#2a7a5a', '#a0ffc0'], sf: 2 },
    toad: { a: ['#5a8a1c', '#d0ff5a'], sf: 3 }, mush: { a: ['#8a2c7a', '#ff9ae0'] }, bat: { a: ['#5a1c9a', '#d08aff'], sf: 1 }, golem: { a: ['#1c6ac0', '#8af4ff'], fx: 7, sf: 2, lamp: [85, 90, 70, '#6ae8ff'] }, ember: { a: ['#ff3a14', '#ffd04a'], lamp: [69, 86, 80, '#ff8a3a'], em: .5, fx: 5 }, dragon: { a: ['#ff2c14', '#ffb03a'], lamp: [4, 60, 90, '#ff7a2c'], em: .1, fx: 6, sf: 3 },
  };
  // 장면마다 주된 빛: [방향, 색, 위쪽 하늘빛, 아래쪽 반사광]
  const LIGHT = {
    title: [[.55, -.55, .62], '#ffd9a8', '#8a86d0', '#5a3a70'], forest: [[.55, -.5, .66], '#ffd0a0', '#a088c8', '#4a4a58'], swamp: [[-.4, -.6, .68], '#c8ffd0', '#5a8aa8', '#2a5a50'], bridge: [[.4, -.7, .58], '#e8d8ff', '#7a7ad0', '#4a3a78'],
    cave: [[.3, -.75, .58], '#c0ecff', '#5a78d0', '#3a4aa0'], peak: [[-.5, -.35, .78], '#ffb888', '#a05a80', '#a83a2c'], camp: [[.1, .55, .82], '#ffb468', '#4a4a90', '#a8562c'], dawn: [[.5, -.6, .62], '#fff0d0', '#a8b0f0', '#a87a88'],
  };
  const VS = '#version 300 es\nprecision highp float;in vec2 q;uniform vec4 box;out vec2 p;void main(){p=box.xy+vec2(q.x,1.-q.y)*box.zw;gl_Position=vec4(q*2.-1.,0,1);}';
  const FS = `#version 300 es
precision highp float;in vec2 p;out vec4 O;uniform sampler2D C0,N0,M0,C1,N1,M1;uniform vec4 tb,lamp,box;uniform mat3 A;uniform float t,arm,ar,power,fz,dis,fx,em,hot,elec,wing,surf;
uniform vec3 key,keyC,top,low,lampC,a1,a2,hit,poison;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return noise(p)*.55+noise(p*2.1+5.)*.29+noise(p*4.3+9.)*.16;}
vec2 uv(vec2 q){return (q-tb.xy)/tb.zw;}
float seg(vec2 q,vec2 a,vec2 b){vec2 d=b-a;return length(q-a-d*clamp(dot(q-a,d)/dot(d,d),0.,1.));}
vec3 flame(vec2 q,float s){q/=s;float y=-q.y;if(y<-.3||y>1.5||abs(q.x)>1.)return vec3(0);q.x+=(noise(vec2(y*2.2-t*3.4,3.))-.5)*.55*y;
float n=fbm(vec2(q.x*4.,y*2.6-t*2.8)),w=.36*pow(clamp(1.25-y,0.,1.),.8)*smoothstep(-.28,.12,y),h=clamp((w-abs(q.x))/.3+.22-n*.75*y,0.,1.);
return vec3(1.,.2,.03)*smoothstep(0.,.35,h)*1.1+vec3(.3,.55,.08)*smoothstep(.2,.55,h)+vec3(.1,.35,.75)*smoothstep(.5,.95,h);}
void main(){
vec2 pa=(A*vec3(p,1)).xy;vec4 n0=texture(N0,uv(p));float flow=n0.a;
vec2 q=p-flow*vec2(sin(t*2.1+p.y*.055)*5.+sin(t*3.7+p.x*.08)*1.6,sin(t*2.6+p.x*.06)*2.4);
vec4 c=texture(C0,uv(q)),m=texture(M0,uv(q));n0=texture(N0,uv(q));vec2 n=n0.xy*2.-1.;float W=n0.z,E=m.z;
if(arm>.5){vec4 c1=texture(C1,uv(pa)),n1=texture(N1,uv(pa)),m1=texture(M1,uv(pa));vec2 r=n1.xy*2.-1.;r=vec2(r.x*cos(ar)-r.y*sin(ar),r.x*sin(ar)+r.y*cos(ar));
n=mix(n,r,c1.a);m.xy=mix(m.xy,m1.xy,c1.a);c=c1+c*(1.-c1.a);W=max(W,n1.z);E=max(E,m1.z);}
float ca=c.a;vec3 alb=ca>.01?c.rgb/ca:vec3(0);alb*=alb;float metal=m.x,emi=m.y;
if(fz>0.){n+=(vec2(noise(p*.16),noise(p*.16+40.))-.5)*1.5*fz;float g=dot(alb,vec3(.3,.6,.1));alb=mix(alb,mix(vec3(.08,.3,.62),vec3(.75,.95,1.),smoothstep(.02,.5,g)),fz*.85);metal=max(metal,fz*.55);emi*=1.-fz;}
if(elec>1.5)alb=mix(alb,vec3(dot(alb,vec3(.33)))*.55,.7);
if(surf>0.&&ca>.5&&emi<.3){vec2 b=surf<1.5?vec2(noise(vec2(q.x*.85+q.y*.25,q.y*.17)),noise(vec2(q.x*.8-q.y*.2,q.y*.2)+30.))-.5:surf<2.5?vec2(fbm(q*.16),fbm(q*.16+50.))-.5:vec2(0);
if(surf>2.5){vec2 g=q*vec2(.19,.26);g.x+=.5*mod(floor(g.y),2.);vec2 e=fract(g)-.5;b=e*.62*smoothstep(.6,.2,length(e));alb*=.82+.36*smoothstep(.55,.1,length(e));}else alb*=surf<1.5?.88+.26*noise(q*vec2(.9,.2)):.8+.45*noise(q*.3);n+=b*(surf<1.5?.75:1.4);}
n*=.92;float l2=min(dot(n,n),.96),nz=sqrt(1.-l2);vec3 N=vec3(n,nz);
if(fx>6.5&&fx<7.5)alb*=.42;
float d=dot(N,key),dif=smoothstep(-.25,.95,d);vec3 sky=mix(low,top,.5-.5*N.y);
vec3 lit=sky*(.5+.35*nz)+keyC*dif*1.35;
vec3 dl=vec3(lamp.xy-p,16.);float at=lamp.w/(1.+dot(dl,dl)/(lamp.z*lamp.z*.18));vec3 ld=normalize(dl);lit+=lampC*at*max(dot(N,ld)*.8+.2,0.);
lit+=hit*max(dot(N,normalize(vec3(.2,-.7,.6))),0.)*1.6;
vec3 env=mix(low*.5+.06,keyC*1.25,smoothstep(-.35,.55,-N.y+N.x*key.x))+top*.5*smoothstep(.5,.9,abs(sin(N.y*4.+N.x*2.5)));
vec3 col=alb*lit*(1.-metal*.72)+alb*env*metal*1.25;
vec3 H=normalize(key+vec3(0,0,1)),H2=normalize(ld+vec3(0,0,1));
col+=keyC*(pow(max(dot(N,H),0.),mix(18.,70.,metal))*mix(.13,1.5,metal))+lampC*at*pow(max(dot(N,H2),0.),mix(14.,50.,metal))*mix(.15,1.6,metal);
float sw=fract((p.x-p.y*.5)/330.-t*.13);col+=metal*vec3(1,.95,.85)*smoothstep(.035,0.,abs(sw-.5))*.55;
float edge=pow(1.-nz,2.2);col+=(a2*a2*(.55+power*.9)*smoothstep(-.3,.9,dot(normalize(n+1e-4),normalize(vec2(-key.x,-.25))))+keyC*.45*smoothstep(0.,1.,d))*edge*1.25;
float beat=.8+.2*sin(t*3.)+power*.7;col+=alb*sqrt(alb)*emi*1.1*beat+alb*em*1.4;
if(fx>2.5&&fx<3.5){float v=smoothstep(.045,0.,abs(fbm(p*.085+3.)-.5))*metal;col=mix(col,vec3(1.,.3,.05)*(.8+power*2.),v*(.25+power*.75)*(.7+.3*sin(t*4.+p.y*.1)));}
if(fx>5.5&&fx<7.5&&fz<.5){float v=smoothstep(.05,0.,abs(fbm(q*.045+7.)-.5));col=mix(col,a2*a2*(1.2+power*1.6),v*(.4+power*.55)*(.65+.35*sin(t*2.6+p.y*.07)));}
if(fz>0.)col+=vec3(.5,.85,1.)*fz*(smoothstep(.04,0.,abs(fbm(p*.07)-.5))*.6+edge*.7);
col+=poison*edge;col+=vec3(1.)*hot;
col=col*1.12/(1.+col*.32);col=sqrt(max(col,0.));
// 몸 뒤: 기운, 날개, 고리
vec3 g=vec3(0),f=vec3(0);float nn=fbm(vec2(p.x*.055,p.y*.04+t*1.3));vec2 up=p+vec2((nn-.5)*20.,5.+nn*13.);
float w0=texture(N0,uv(up)).z;if(arm>.5)w0=max(w0,texture(N1,uv((A*vec3(up,1)).xy)).z*.8);
float fl=smoothstep(.1,.62,w0-nn*.42);float st=smoothstep(.32,.72,fbm(vec2(p.x*.13+nn*1.5,p.y*.035+t*2.1)));g+=mix(a1,a2,st*st*(.25+power*.6))*fl*(.1+power*.85)*(.4+.8*st)+a1*W*W*(.3+power*.5);
if(fx>1.5&&fx<2.5){vec2 s=vec2(abs(p.x-62.),82.-p.y);float an=atan(s.y,s.x)-sin(t*2.2)*.07*(1.+power),r=length(s),fe=abs(fract(an*4.2)-.5)*2.,L=wing*(38.+44.*smoothstep(-.7,.95,an))*(1.-.2*fe*fe);
float b=smoothstep(L,L-5.,r)*smoothstep(4.,22.,r)*smoothstep(-.85,-.6,an)*smoothstep(1.3,1.12,an);float ln=smoothstep(.75,1.,fe)+smoothstep(L*.62+2.,L*.62,r)*smoothstep(L*.62-6.,L*.62,r);
g+=mix(vec3(1.,.72,.32),vec3(1.,.97,.85),r/L)*b*(.34+.5*power+ln*.4+.5*smoothstep(L-9.,L-1.,r));
float ha=abs(length((p-vec2(60.,7.+sin(t*1.6)))/vec2(18.,5.))-1.);g+=vec3(1.,.86,.45)*(smoothstep(.22,.04,ha)+exp(-ha*4.)*.5)*(.8+power*.5);}
if(fx>4.5&&fx<5.5&&fz<.5){vec3 h=flame((p-vec2(69.,120.))*vec2(.7,1.),92.+power*14.);g+=h*vec3(1.1,.95,.45);}
float ring=0.;if(fx>3.5&&fx<4.5){vec2 e=(p-vec2(80.,100.+sin(t*1.4)*3.))/vec2(66.,15.);float l=length(e),a=atan(e.y,e.x)/6.2832+t*.05;ring=(smoothstep(.05,.0,abs(l-1.))+smoothstep(.04,0.,abs(l-.86))*step(.3,fract(a*24.))+smoothstep(.12,0.,abs(l-.93))*step(.55,hash(vec2(floor(a*30.),2.)))*.6)*(.45+power*.8);if(e.y<0.)g+=a2*ring;else f+=a2*ring*.8;}
// 몸 앞: 칼날의 빛, 불, 떠오르는 빛가루
f+=E*(1.-ca*.62)*mix(a2,sqrt(lampC),.7)*beat;
if(fx>.5&&fx<1.5){float s=seg(pa,vec2(113.,80.),vec2(143.,13.));float ws=fbm(vec2(pa.x*.09-pa.y*.03,pa.y*.07+t*2.4));f+=mix(a1,a2,exp(-s*.25))*(exp(-s*s/14.)*.35+exp(-s*.16)*smoothstep(.35,.75,ws)*.75)*(.6+power*1.1);
if(elec>.5&&elec<1.5){float s2=seg(p+vec2((ws-.5)*16.,ws*15.),(inverse(A)*vec3(113.,80.,1)).xy,(inverse(A)*vec3(143.,13.,1)).xy);float h=clamp(1.25-s2/13.-ws*.55,0.,1.);f+=vec3(1.,.2,.03)*smoothstep(0.,.4,h)*1.2+vec3(.3,.55,.1)*smoothstep(.3,.7,h)+vec3(.1,.3,.6)*smoothstep(.6,1.,h);}}
if(fx>2.5&&fx<3.5){vec2 c2=pa-vec2(141.,45.);float r=length(c2),h=fbm(vec2(pa.x*.08,pa.y*.06+t*1.8));f+=mix(a1,a2,exp(-r*.06))*exp(-r*.055)*smoothstep(.3,.7,h)*(.4+power);
if(elec>.5&&elec<1.5){float z=abs(fbm(pa*.075+t*2.)-.5);f+=vec3(.6,.75,1.)*exp(-r*.03)*(smoothstep(.035,0.,z)*2.+smoothstep(.12,0.,z)*.5);}}
if(fx>3.5&&fx<4.5&&fz<.5)f+=flame(p-vec2(lamp.x,lamp.y+18.),42.+power*14.);
if(fx>5.5&&fx<6.5&&fz<.5)f+=flame(vec2(p.y-61.-sin(t*2.)*2.,p.x-22.),20.+power*30.);
if(fx>7.5&&fz<.5){vec3 h=flame(p-vec2(lamp.x,lamp.y+24.),46.+power*14.);f+=vec3(h.r*.55+h.b*.4,h.b,h.r)*.75;}
for(float i=0.;i<9.;i++){float h=hash(vec2(i,fx+3.)),k=fract(t*(.12+h*.16)+h*7.);vec2 s=vec2(tb.x+tb.z*(.16+.68*hash(vec2(i,floor(t*(.12+h*.16)+h*7.)))),tb.y+tb.w*(.95-.8*k));s.x+=sin(t*2.+i)*4.;float r=length(p-s);f+=a2*(exp(-r*r*.55)*1.3+exp(-r*.55)*.35)*sin(k*3.14)*(.35+power);}
if(dis>0.){float dn=fbm(p*.075)*.8+(1.-uv(p).y)*.25,th=dis*1.25-.08;float k=smoothstep(th,th+.05,dn),b=smoothstep(th+.16,th+.03,dn)*k;col=mix(col,a2*1.5,b);ca*=k;g*=1.-dis;f=f*(1.-dis)+a2*b*c.a*.8;}
if(elec>1.5){g*=.0;f*=.0;}
vec2 bd=min(p-box.xy,box.xy+box.zw-p);float fade=smoothstep(0.,14.,min(bd.x,bd.y));g*=fade;f*=fade;
g=min(g,1.);float ga=max(max(g.r,max(g.g,g.b)),W*W*.55*(1.-dis)*fade);vec4 o=vec4(g,ga);o=vec4(col*ca,ca)+o*(1.-ca);f=min(f,1.);float fa=max(f.r,max(f.g,f.b));o=vec4(f+o.rgb*(1.-fa*.35),o.a+(1.-o.a)*fa);O=vec4(min(o.rgb,vec3(o.a)),o.a);}`;
  const sh = (k, s) => { const x = gl.createShader(k); gl.shaderSource(x, s); gl.compileShader(x); return x; };
  let pr, U, lost = false; const U_ = n => U[n] ??= gl.getUniformLocation(pr, n);
  function setup() {
    pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(pr) || gl.getShaderInfoLog(gl.getAttachedShaders(pr)[1])); U = {};
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); const a = gl.getAttribLocation(pr, 'q'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    gl.useProgram(pr); ['C0', 'N0', 'M0', 'C1', 'N1', 'M1'].forEach((n, i) => gl.uniform1i(U_(n), i));
  }
  const tex = (src, w, h) => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !w); if (w) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, src); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); return x; };

  // ---- 재료 굽기 ----
  const wide = (b, p = PAD) => [b[0] - p, b[1] - p, b[2] + p * 2, b[3] + p * 2], pause = () => new Promise(r => setTimeout(r));
  async function raster(k, id, mode, layer, mood, b, q) {
    const w = Math.round(b[2] * q), h = Math.round(b[3] * q), im = new Image(); im.src = 'data:image/svg+xml,' + encodeURIComponent(Sprites.sheet(k, id, mode, layer, mood, b, w, h)); await im.decode();
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: mode > 1 }); x.drawImage(im, 0, 0, w, h); return c;
  }
  // 상자 흐림을 두 번 (가로, 세로)
  function blur(a, w, h, r) {
    const o = new Float32Array(a.length), n = 1 / (r * 2 + 1);
    for (let k = 0; k < 2; k++) {
      for (let y = 0; y < h; y++) { let s = 0; const i = y * w; for (let x = -r; x <= r; x++) s += a[i + Math.min(Math.max(x, 0), w - 1)]; for (let x = 0; x < w; x++) { o[i + x] = s * n; s += a[i + Math.min(x + r + 1, w - 1)] - a[i + Math.max(x - r, 0)]; } }
      for (let x = 0; x < w; x++) { let s = 0; for (let y = -r; y <= r; y++) s += o[Math.min(Math.max(y, 0), h - 1) * w + x]; for (let y = 0; y < h; y++) { a[y * w + x] = s * n; s += o[Math.min(y + r + 1, h - 1) * w + x] - o[Math.max(y - r, 0) * w + x]; } }
    } return a;
  }
  const pix = c => c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  async function bakeLayer(k, id, layer, b, q) {
    const [c, hc, mc] = await Promise.all([1, 2, 3].map(m => raster(k, id, m, layer, 'norm', b, q))), w = c.width, h = c.height, N = w * h; await pause();
    const cp = pix(c), hp = pix(hc), mp = pix(mc), mk = f => { const a = new Float32Array(N); for (let i = 0; i < N; i++) a[i] = f(i * 4); return a; };
    const al = mk(i => cp[i + 3] / 255), body = blur(mk(i => al[i >> 2]), w, h, Math.round(4 * q)), H = blur(mk(i => hp[i] * hp[i + 3] / 65025), w, h, Math.max(1, Math.round(q * .7))); await pause();
    const fa = blur(mk(i => mp[i + 3] ? mp[i + 2] / 255 : 0), w, h, Math.round(3.5 * q)), fb = blur(mk(i => al[i >> 2]), w, h, Math.round(3.5 * q)), glow = blur(mk(i => mp[i + 1] / 255), w, h, Math.round(4 * q)); await pause();
    const nm = new Uint8Array(N * 4), mt = new Uint8Array(N * 4), g = q * 3.6;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, l = x ? i - 1 : i, r = x < w - 1 ? i + 1 : i, u = y ? i - w : i, d = y < h - 1 ? i + w : i;
      let nx = (H[l] - H[r]) * g + (body[l] - body[r]) * g * 2.6, ny = (H[u] - H[d]) * g + (body[u] - body[d]) * g * 2.6; const z = 1 / Math.sqrt(1 + nx * nx + ny * ny); nx *= z; ny *= z;
      nm[i * 4] = 127.5 + nx * 127; nm[i * 4 + 1] = 127.5 + ny * 127; nm[i * 4 + 2] = Math.min(255, body[i] * 255); nm[i * 4 + 3] = Math.min(255, fa[i] / Math.max(fb[i], .06) * 255);
      mt[i * 4] = mp[i * 4]; mt[i * 4 + 1] = mp[i * 4 + 1]; mt[i * 4 + 2] = Math.min(255, glow[i] * 420); mt[i * 4 + 3] = 255;
    }
    return { col: c, nm, mt, w, h };
  }
  const baked = new Map(), queue = []; let working = false;
  const name = (k, id) => k + '|' + (id || k);
  function want(k, id) { const n = name(k, id); let s = baked.get(n); if (!s) { s = { k, id: id || k, ok: false, moods: {}, spec: SPEC[id] || SPEC[k] || SPEC.wolf }; baked.set(n, s); queue.push(() => bake(s)); run(); } return s; }
  async function run() { if (working) return; working = true; while (queue.length) { try { await queue.shift()(); } catch (e) { console.warn('캐릭터 굽기 실패', e); off(); queue.length = 0; } await pause(); } working = false; }
  function upload(s) { for (const l of s.layers) l && (l.t = [tex(l.col), tex(l.nm, l.w, l.h), tex(l.mt, l.w, l.h)]); for (const m of Object.values(s.moods)) m.t = tex(m.col); }
  async function bake(s) {
    s.view = Sprites.box(s.k); s.box = wide(s.view); const q = Math.min(Q, 560 / s.box[2]); s.q = q; s.layers = [await bakeLayer(s.k, s.id, 'body', s.box, q), Sprites.hasArm(s.k, s.id) ? await bakeLayer(s.k, s.id, 'arm', s.box, q) : null];
    if (!lost) upload(s); /* 무기를 휘두르면 재료보다 넓은 자리가 든다 */ s.pad = s.layers[1] ? 48 : PAD; s.out = wide(s.view, s.pad); s.ok = true; if (Sprites.moods(s.k)) for (const m of ['act', 'hurt', 'joy', 'down']) queue.push(() => mood(s, m)); queue.push(() => portrait(s, 'norm'));
  }
  async function mood(s, m) { const col = await raster(s.k, s.id, 1, 'body', m, s.box, s.q); s.moods[m] = { col, t: lost ? null : tex(col) }; await portrait(s, m); }

  // ---- 그리기 ----
  const I3 = [1, 0, 0, 0, 1, 0, 0, 0, 1], v3 = (n, c) => gl.uniform3f(U_(n), c[0], c[1], c[2]), lin = c => hex(c).map(v => v * v);
  let now = 0, flash = { c: [0, 0, 0], k: 0 };
  function draw(s, o, x, y, w, h) {
    const L = LIGHT[o.scene] || LIGHT.forest, sp = s.spec, b = o.box || s.out; gl.viewport(x, cv.height - y - h, w, h); gl.scissor(x, cv.height - y - h, w, h);
    const [bl, al] = s.layers, m = s.moods[o.mood], T = [m ? m.t : bl.t[0], bl.t[1], bl.t[2], ...(al ? al.t : bl.t)]; T.forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); });
    gl.uniform4f(U_('box'), ...b); gl.uniform4f(U_('tb'), ...s.box); const A = o.A || I3, inv = o.inv || I3; gl.uniformMatrix3fv(U_('A'), false, inv); gl.uniform1f(U_('ar'), Math.atan2(A[1], A[0]));
    const f1 = (n, v) => gl.uniform1f(U_(n), v); f1('t', o.t); f1('arm', al && !o.noArm ? 1 : 0); f1('power', o.power || 0); f1('fz', o.fz || 0); f1('dis', o.dis || 0); f1('fx', o.noArm ? 0 : sp.fx || 0); f1('em', sp.em || 0); f1('surf', sp.sf || 0); f1('hot', o.hot || 0); f1('elec', o.elec || 0); f1('wing', o.wing ?? .8);
    const n = Math.hypot(...L[0]); v3('key', L[0].map(v => v / n)); v3('keyC', lin(L[1])); v3('top', lin(L[2])); v3('low', lin(L[3])); v3('a1', hex(sp.a[0])); v3('a2', hex(sp.a[1])); v3('hit', o.noArm ? [0, 0, 0] : flash.c.map(c => c * flash.k)); v3('poison', o.poison ? [.5, .1, .9] : o.rage ? [1.4, .1, .05] : [0, 0, 0]);
    const l = sp.lamp || [70, 60, 60, sp.a[1], 0], p = l[4] ? [A[0] * l[0] + A[3] * l[1] + A[6], A[1] * l[0] + A[4] * l[1] + A[7]] : l; gl.uniform4f(U_('lamp'), p[0], p[1], l[2], o.noArm ? .25 : sp.lamp ? (.9 + .16 * Math.sin(o.t * 11 + l[0]) + .1 * Math.sin(o.t * 23)) * (1 + (o.power || 0) * .9) : 0); v3('lampC', lin(l[3]));
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  const begin = () => { gl.enable(gl.SCISSOR_TEST); };
  // 얼굴 그림은 한 번만 그려 두고 쓴다
  const faces = new Map();
  async function portrait(s, m) {
    if (lost) return; const z = 192, p = Sprites.port(s.k), d = Math.max(p[2], p[3]), box = [p[0] - (d - p[2]) / 2, p[1] - (d - p[3]) / 2, d, d]; begin(); draw(s, { box, scene: 'title', mood: m, t: 1.2, noArm: true, power: m === 'act' ? .5 : .1 }, 0, 0, z, z);
    const c = document.createElement('canvas'); c.width = c.height = z; c.getContext('2d').drawImage(cv, 0, 0, z, z, 0, 0, z, z); const blob = await new Promise(r => c.toBlob(r)); const key = name(s.k, s.id) + '|' + m; faces.set(key, URL.createObjectURL(blob));
    document.querySelectorAll(`svg.face[data-f="${key}"]`).forEach(e => { e.outerHTML = K.face(s.k, s.id, m); });
  }
  K.face = (k, id, m = 'norm') => { if (!K.on) return ''; const s = want(k, id), u = faces.get(name(k, id) + '|' + (Sprites.moods(k) ? m : 'norm')); return u && s.ok ? `<img class="face f-${m}" src="${u}" alt="">` : ''; };
  K.flash = (c, k = .5) => { if (c[0] === '#' && c.length === 7) flash = { c: hex(c), k: Math.min(1.6, k * 2.4) }; };
  K.ready = () => !working && !queue.length;

  // ---- 화면의 캐릭터 ----
  const live = new WeakMap(), mats = (m, o) => { const e = o[0], f = o[1]; return [m.a, m.b, 0, m.c, m.d, 0, m.e + e - m.a * e - m.c * f, m.f + f - m.b * e - m.d * f, 1]; };
  function attach(e) { const pic = e.querySelector('.pic'), svg = pic && pic.querySelector('svg'); if (!svg) return null; const id = e.dataset.id, k = svg.dataset.k; const u = { e, pic, svg, s: want(k, svg.dataset.id), born: 0, power: 0, dis: 1, fz: 0, wing: .5, arm: svg.querySelector('.arm'), id }; live.set(e, u); return u; }
  function fit(u) {
    const w = u.pic.clientWidth, h = u.pic.clientHeight; if (!w || u.w === w && u.h === h && u.qq === quality()) return !!w; u.w = w; u.h = h; u.qq = quality(); const v = u.s.view, b = u.s.out, PAD = u.s.pad, k = Math.min(w / v[2], h / v[3]);
    if (!u.c) { u.c = document.createElement('canvas'); u.x = u.c.getContext('2d'); u.pic.append(u.c); } const r = Math.min(devicePixelRatio || 1, u.qq), W = b[2] * k, H = b[3] * k; u.c.width = Math.min(620, Math.round(W * r)); u.c.height = Math.min(620, Math.round(H * r));
    u.c.style.cssText = `width:${W}px;height:${H}px;left:${(w - v[2] * k) / 2 - PAD * k}px;top:${h - v[3] * k - PAD * k}px`; return true;
  }
  const quality = () => [1, 1.5, 2][GL.level] || 2, MOOD = [['down', 'down'], ['ouch', 'hurt'], ['acting', 'act'], ['glad', 'joy'], ['happy', 'joy'], ['low', 'hurt']];
  function step(u, dt) { // 화면의 상태를 셰이더 값으로 옮긴다
    const k = u.e.classList, ease = (n, to, v) => { u[n] += Math.sign(to - u[n]) * Math.min(Math.abs(to - u[n]), dt * v); }, foe = !!u.e.closest('#foes'), down = k.contains('down'), hot = k.contains('ablaze') || k.contains('charged');
    ease('power', down ? 0 : hot ? 1.1 : k.contains('acting') ? .85 : k.contains('raging') ? .7 : k.contains('oath') || k.contains('shielded') ? .4 : k.contains('low') ? .02 : .14, 3.2); ease('fz', k.contains('frozen') ? 1 : 0, 3); ease('dis', down && foe ? 1 : 0, down ? 1.5 : 1.1); ease('wing', k.contains('acting') || k.contains('happy') ? 1.02 : down ? 0 : .72, 1.6);
    u.o = { scene: document.body.dataset.scene, t: now + (u.id.charCodeAt(0) % 7) * 1.7, power: u.power, fz: u.fz, dis: u.dis, wing: u.wing, mood: (MOOD.find(m => k.contains(m[0])) || [])[1], elec: down && !foe ? 2 : hot ? 1 : 0, poison: k.contains('poisoned'), rage: k.contains('raging') };
    if (u.arm) { // 팔은 fx.js가 숨은 그림의 팔을 돌리는 각도를 그대로 따른다
      const st = getComputedStyle(u.arm), tr = st.transform; if (tr !== 'none') {
        if (!u.par) { const a = u.svg.getScreenCTM(), b = u.arm.parentNode.getScreenCTM(); u.par = a && b ? DOMMatrix.fromMatrix(a).inverse().multiply(DOMMatrix.fromMatrix(b)) : new DOMMatrix(); }
        const o = st.transformOrigin.split(' ').map(parseFloat), m = u.par.multiply(new DOMMatrix().translate(o[0], o[1]).multiply(new DOMMatrix(tr)).translate(-o[0], -o[1])).multiply(u.par.inverse()), i = m.inverse(), f = z => [z.a, z.b, 0, z.c, z.d, 0, z.e, z.f, 1]; u.o.A = f(m); u.o.inv = f(i); } }
  }
  let before = 0, tick = 0, cost = 0;
  function frame(ms) {
    requestAnimationFrame(frame); if (!K.on || lost || document.hidden) { before = ms; return; }
    if (++tick % (GL.level ? 2 : 3)) return; const dt = Math.min((ms - before) / 1000, .1); before = ms; now += dt * Math.min(GL.speed || 1, 2); flash.k = Math.max(0, flash.k - dt * 3.2);
    let us = [], x = 0, y = 0, row = 0; // 판이 차면 여기까지를 먼저 그려 옮긴다
    const flush = () => { if (!us.length) return; begin(); for (const u of us) draw(u.s, u.o, ...u.at, u.c.width, u.c.height); for (const u of us) { u.x.clearRect(0, 0, u.c.width, u.c.height); u.x.drawImage(cv, ...u.at, u.c.width, u.c.height, 0, 0, u.c.width, u.c.height); } us = []; x = y = row = 0; };
    try {
    for (const e of document.querySelectorAll('#allies .unit,#foes .unit')) {
      const u = live.get(e) || attach(e); if (!u || !u.s.ok || !fit(u)) continue; if (!u.up) { u.up = true; e.classList.add('skin'); }
      step(u, dt); if (u.dis >= 1 && e.classList.contains('down')) { if (!u.gone) u.x.clearRect(0, 0, u.c.width, u.c.height); u.gone = true; continue; } u.gone = false;
      const w = u.c.width, h = u.c.height; if (x + w > cv.width) { x = 0; y += row; row = 0; } if (y + h > cv.height) flush(); u.at = [x, y]; x += w; row = Math.max(row, h); us.push(u);
    }
    flush(); } catch (e) { console.warn('WebGL 캐릭터 끔', e); off(); }
  }
  function off() { K.on = false; document.body.classList.remove('lit'); document.querySelectorAll('.unit.skin').forEach(e => { e.classList.remove('skin'); const c = e.querySelector('.pic canvas'); c && c.remove(); }); }
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; });
  cv.addEventListener('webglcontextrestored', () => { try { setup(); for (const s of baked.values()) if (s.ok) upload(s); lost = false; } catch (e) { off(); } });
  try { setup(); K.on = true; document.body.classList.add('lit'); for (const k of ['kai', 'rina', 'born', 'sera']) want(k); requestAnimationFrame(frame); } catch (e) { console.warn('WebGL 캐릭터 없음', e); }
  // 다음 전투의 적을 미리 구워 둔다
  K.prepare = stage => { if (K.on && stage) for (const f of stage.foes) want(f.kind, f.id); };
  K.stop = off; return K;
})();
