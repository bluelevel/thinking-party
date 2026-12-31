// WebGL 캐릭터. art 폴더의 그림에서 표면 재료(색, 높이, 발광과 흔들림)를 만든 뒤, 매 순간 조명을 비춰 다시 그린다.
// 그림에 이미 명암이 있으므로 색은 되도록 그대로 두고 장면의 빛과 테두리 빛만 더한다. 망토와 머리카락의 흔들림, 몸을 감싸는 기운, 빛의 날개, 손 위의 불, 얼음, 사라지는 연출이 모두 셰이더 안에 있다.
// 한 캔버스에서 모두 그린 뒤 캐릭터마다 놓인 작은 캔버스로 옮긴다. 켤 수 없으면 원래 그림(SVG)이 그대로 보인다.
window.Skin = (() => {
  const K = { on: false, flash() {}, ready: () => true };
  if (!GL.on) return K;
  const cv = document.createElement('canvas'), gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false }); if (!gl) return K;
  cv.width = 1024; cv.height = 1024; const PAD = 36, Q = 2.2, hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  // 캐릭터마다: a 기운 색 둘, lamp 등불 [x, y, 반지름, 색, 무기에 달렸나], fx 고유 연출 번호, at 연출이 놓이는 자리, sway 흔들리는 천과 털 [x, y, 가로, 세로, 세기], key 스스로 빛나는 색 [빨강, 초록, 파랑, 범위]
  // 좌표는 sprites.js의 ART와 같은 단위다
  const SPEC = {
    kai: { a: ['#1f6cff', '#9fe4ff'], lamp: [111.2, 35.3, 50.0, '#4aa8ff', 1], fx: 1, at: [105.8, 61.4, 115.6, -2.7], sway: [[35.1, 112.5, 26.1, 30.4, 1], [109.1, 108.2, 17.4, 23.9, 0.7]] },
    rina: { a: ['#ffb44a', '#fff2c0'], lamp: [100.6, 54.3, 52.2, '#7dffd8', 1], fx: 2, at: [69.3, 100.3, 68.4, 29.9], sway: [[44.0, 100.3, 10.4, 27.8, 0.5], [91.0, 96.9, 8.7, 26.1, 0.4], [39.7, 121.2, 10.4, 13.9, 0.9], [94.5, 117.7, 7.8, 15.7, 0.8], [69.3, 149.0, 33.0, 7.8, 0.3]] },
    born: { a: ['#ff4a14', '#ffc04a'], lamp: [110.14, 46.63, 58, '#ff8a3a', 1], fx: 3, at: [110.14, 46.63, 0, 0], sway: [[23.1, 121.3, 13.1, 14.3, 0.9], [107.8, 130.9, 7.2, 8.4, 0.6], [70.8, 110.6, 10.7, 10.7, 0.35]] },
    sera: { a: ['#7a2cff', '#e6a8ff'], lamp: [103.1, 62.4, 69.3, '#ff8a3c', 1], fx: 4, at: [72.7, 117.9, 0, 0], sway: [[49.3, 97.1, 7.8, 27.7, 0.5], [90.1, 95.3, 6.9, 24.3, 0.4], [38.9, 117.9, 12.1, 15.6, 1], [101.3, 114.4, 10.4, 17.3, 0.9], [72.7, 147.3, 29.5, 6.9, 0.25], [78.8, 31.2, 10.4, 7.8, 0.5]] },
    wolf: { a: ['#3a4a9a', '#9ab0ff'], sway: [[136, 108, 24, 22, .9], [46, 14, 14, 9, .3]], key: [225, 245, 30, 90] }, wolf2: { a: ['#7a1430', '#ff5a4a'], sway: [[138, 100, 24, 24, .9], [46, 16, 14, 9, .3]], key: [255, 40, 60, 90] },
    shaman: { a: ['#7a1cc0', '#ff7aff'], lamp: [28, 38, 60, '#d070ff'], fx: 8, sway: [[72, 20, 32, 16, .3], [19, 72, 6, 26, .8]] }, goblin: { a: ['#4a7a1c', '#d8ff6a'], sway: [[60, 30, 12, 10, .4]] }, troll: { a: ['#2a7a5a', '#a0ffc0'], sway: [[92, 20, 20, 20, .6], [90, 152, 40, 16, .4]] },
    toad: { a: ['#5a8a1c', '#d0ff5a'] }, mush: { a: ['#8a2c7a', '#ff9ae0'] }, mush2: { a: ['#2c4ac0', '#8ad8ff'], key: [140, 240, 245, 70] }, bat: { a: ['#5a1c9a', '#d08aff'], sway: [[18, 82, 26, 34, 1], [126, 82, 26, 34, 1]], key: [235, 235, 20, 80] }, bat2: { a: ['#1c4a9a', '#8ae0ff'], sway: [[18, 82, 26, 34, 1], [126, 82, 26, 34, 1]], key: [50, 230, 235, 80] },
    golem: { a: ['#1c6ac0', '#8af4ff'], fx: 7, lamp: [100, 125, 70, '#6ae8ff'], key: [60, 225, 230, 110] }, ember: { a: ['#ff3a14', '#ffd04a'], lamp: [69, 96, 80, '#ff8a3a'], fx: 5, at: [70, 112, 0, 0], sway: [[72, 34, 44, 44, 1.2]], key: [255, 170, 30, 130] }, dragon: { a: ['#ff2c14', '#ffb03a'], lamp: [16, 108, 90, '#ff7a2c'], fx: 6, at: [22, 108, 0, 0], sway: [[176, 52, 50, 34, .7], [210, 108, 12, 18, 1.2]], key: [255, 225, 60, 80] },
  };
  // 장면마다 주된 빛: [방향, 색, 위쪽 하늘빛, 아래쪽 반사광]
  const LIGHT = {
    title: [[.55, -.55, .62], '#ffd9a8', '#8a86d0', '#5a3a70'], forest: [[.55, -.5, .66], '#ffd0a0', '#a088c8', '#4a4a58'], swamp: [[-.4, -.6, .68], '#c8ffd0', '#5a8aa8', '#2a5a50'], bridge: [[.4, -.7, .58], '#e8d8ff', '#7a7ad0', '#4a3a78'],
    cave: [[.3, -.75, .58], '#c0ecff', '#5a78d0', '#3a4aa0'], peak: [[-.5, -.35, .78], '#ffb888', '#a05a80', '#a83a2c'], camp: [[.1, .55, .82], '#ffb468', '#4a4a90', '#a8562c'], dawn: [[.5, -.6, .62], '#fff0d0', '#a8b0f0', '#a87a88'],
  };
  const VS = '#version 300 es\nprecision highp float;in vec2 q;uniform vec4 box;out vec2 p;void main(){p=box.xy+vec2(q.x,1.-q.y)*box.zw;gl_Position=vec4(q*2.-1.,0,1);}';
  const FS = `#version 300 es
precision highp float;in vec2 p;out vec4 O;uniform sampler2D C0,N0,M0,C1,N1,M1;uniform vec4 tb,lamp,box,at;uniform mat3 A;uniform float t,arm,ar,power,fz,dis,fx,hot,elec,wing;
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
float ca=c.a;vec3 pic=ca>.01?c.rgb/ca:vec3(0),alb=pic*pic;float emi=m.y,arms=m.x;
if(fz>0.){n+=(vec2(noise(p*.16),noise(p*.16+40.))-.5)*1.5*fz;float g=dot(alb,vec3(.3,.6,.1));alb=mix(alb,mix(vec3(.08,.3,.62),vec3(.6,.88,1.),smoothstep(.0,.9,g)),fz*.82);emi*=1.-fz;}
if(elec>1.5)alb=mix(alb,vec3(dot(alb,vec3(.33)))*.55,.7);
n*=.92;float l2=min(dot(n,n),.96),nz=sqrt(1.-l2);vec3 N=vec3(n,nz);
// 그림의 색을 살리고, 장면의 빛깔과 방향은 옅게 얹는다
float d=dot(N,key);vec3 warm=sqrt(keyC),sky=sqrt(mix(low,top,.5-.5*N.y));vec3 base=sqrt(alb);
vec3 col=base*mix(vec3(1.),warm*.55+sky*.75,.34)*(.93+.2*smoothstep(-.5,.9,d));
vec3 dl=vec3(lamp.xy-p,16.);float at2=lamp.w/(1.+dot(dl,dl)/(lamp.z*lamp.z*.18));vec3 ld=normalize(dl);col+=base*sqrt(lampC)*at2*max(dot(N,ld)*.75+.25,0.)*.5;
col+=(base*.8+.12)*hit*(.35+.65*max(dot(N,normalize(vec3(.2,-.7,.6))),0.));
float edge=pow(1.-nz,2.2);col+=(a2*(.34+power*.6)*smoothstep(-.3,.9,dot(normalize(n+1e-4),normalize(vec2(-key.x,-.25))))+warm*.4*smoothstep(0.,1.,d))*edge;
float beat=.8+.2*sin(t*3.)+power*.7;col+=base*emi*.34*beat;
float sw=fract((p.x-p.y*.5)/330.-t*.13);col+=arms*vec3(1,.95,.85)*smoothstep(.03,0.,abs(sw-.5))*.4;
if(fx>5.5&&fx<7.5&&fz<.5){float v=smoothstep(.05,0.,abs(fbm(q*.045+7.)-.5));col+=a2*v*max(power-.2,0.)*(.65+.35*sin(t*2.6+p.y*.07));}
if(fz>0.)col+=vec3(.5,.85,1.)*fz*(smoothstep(.04,0.,abs(fbm(p*.07)-.5))*.32+edge*.6);
col+=poison*edge;col+=vec3(1.)*hot;
col=clamp(col,0.,1.);
// 몸 뒤: 기운, 날개, 고리
vec3 g=vec3(0),f=vec3(0);float nn=fbm(vec2(p.x*.055,p.y*.04+t*1.3));vec2 up=p+vec2((nn-.5)*20.,5.+nn*13.);
float w0=texture(N0,uv(up)).z;if(arm>.5)w0=max(w0,texture(N1,uv((A*vec3(up,1)).xy)).z*.8);
float fl=smoothstep(.1,.62,w0-nn*.42);float st=smoothstep(.32,.72,fbm(vec2(p.x*.13+nn*1.5,p.y*.035+t*2.1)));g+=mix(a1,a2,st*st*(.25+power*.6))*fl*(.1+power*.85)*(.4+.8*st)+a1*W*W*(.3+power*.5);
if(fx>1.5&&fx<2.5){vec2 s=vec2(abs(p.x-at.x),at.y-p.y);float an=atan(s.y,s.x)-sin(t*2.2)*.07*(1.+power),r=length(s),fe=abs(fract(an*4.2)-.5)*2.,L=wing*(38.+44.*smoothstep(-.7,.95,an))*(1.-.2*fe*fe);
float b=smoothstep(L,L-5.,r)*smoothstep(4.,22.,r)*smoothstep(-.85,-.6,an)*smoothstep(1.3,1.12,an);float ln=smoothstep(.75,1.,fe)+smoothstep(L*.62+2.,L*.62,r)*smoothstep(L*.62-6.,L*.62,r);
g+=mix(vec3(1.,.72,.32),vec3(1.,.97,.85),r/L)*b*(.34+.5*power+ln*.4+.5*smoothstep(L-9.,L-1.,r));
float ha=abs(length((p-at.zw-vec2(0.,sin(t*1.6)))/vec2(18.,5.))-1.);g+=vec3(1.,.86,.45)*(smoothstep(.22,.04,ha)+exp(-ha*4.)*.5)*(.8+power*.5);}
if(fx>4.5&&fx<5.5&&fz<.5){vec3 h=flame((p-at.xy)*vec2(.62,1.),70.+power*18.);g+=h*vec3(.75,.6,.3);}
float ring=0.;if(fx>3.5&&fx<4.5){vec2 e=(p-at.xy-vec2(0.,sin(t*1.4)*3.))/vec2(58.,13.);float l=length(e),a=atan(e.y,e.x)/6.2832+t*.05;ring=(smoothstep(.05,.0,abs(l-1.))+smoothstep(.04,0.,abs(l-.86))*step(.3,fract(a*24.))+smoothstep(.12,0.,abs(l-.93))*step(.55,hash(vec2(floor(a*30.),2.)))*.6)*(.45+power*.8);if(e.y<0.)g+=a2*ring;else f+=a2*ring*.8;}
// 몸 앞: 칼날의 빛, 불, 떠오르는 빛가루
f+=E*(1.-ca*.62)*mix(a2,sqrt(lampC),.7)*beat;
if(fx>.5&&fx<1.5){float s=seg(pa,at.xy,at.zw);float ws=fbm(vec2(pa.x*.09-pa.y*.03,pa.y*.07+t*2.4));f+=mix(a1,a2,exp(-s*.25))*(exp(-s*s/14.)*.2+exp(-s*.16)*smoothstep(.35,.75,ws)*.6)*(.4+power*1.3);
if(elec>.5&&elec<1.5){float s2=seg(p+vec2((ws-.5)*16.,ws*15.),(inverse(A)*vec3(at.xy,1)).xy,(inverse(A)*vec3(at.zw,1)).xy);float h=clamp(1.25-s2/13.-ws*.55,0.,1.);f+=vec3(1.,.2,.03)*smoothstep(0.,.4,h)*1.2+vec3(.3,.55,.1)*smoothstep(.3,.7,h)+vec3(.1,.3,.6)*smoothstep(.6,1.,h);}}
if(fx>2.5&&fx<3.5){vec2 c2=pa-at.xy;float r=length(c2),h=fbm(vec2(pa.x*.08,pa.y*.06+t*1.8));f+=mix(a1,a2,exp(-r*.06))*exp(-r*.055)*smoothstep(.3,.7,h)*(.4+power);
if(elec>.5&&elec<1.5){float z=abs(fbm(pa*.075+t*2.)-.5);f+=vec3(.6,.75,1.)*exp(-r*.03)*(smoothstep(.035,0.,z)*2.+smoothstep(.12,0.,z)*.5);}}
if(fx>3.5&&fx<4.5&&fz<.5)f+=flame(p-vec2(lamp.x,lamp.y+10.),34.+power*18.)*.8;
if(fx>5.5&&fx<6.5&&fz<.5)f+=flame(vec2(p.y-at.y-sin(t*2.)*2.,p.x-at.x),20.+power*30.);
if(fx>7.5&&fz<.5){vec3 h=flame(p-vec2(lamp.x,lamp.y+14.),40.+power*14.);f+=vec3(h.r*.55+h.b*.4,h.b,h.r)*.75;}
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
  // art 폴더의 그림은 한 번만 받아 둔다
  const files = new Map(), load = n => { if (!files.has(n)) { const im = new Image(); im.src = Sprites.file(n); files.set(n, im.decode().then(() => im)); } return files.get(n); };
  // 한 층(몸이나 무기)을 재료 크기로 옮긴다. 몸에는 표정 조각을 얹는다
  async function raster(s, layer, mood) {
    const b = s.box, q = s.q, a = Sprites.get(s.k, s.id), c = document.createElement('canvas'); c.width = Math.round(b[2] * q); c.height = Math.round(b[3] * q); const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.setTransform(q, 0, 0, q, -b[0] * q, -b[1] * q);
    x.drawImage(await load(layer === 'arm' ? s.k + '_arm' : a.row >= 0 || !a.cell ? s.k : s.id), ...(layer === 'arm' ? a.arm : a.at)); const i = Sprites.MOODS.indexOf(mood) - 1; if (i >= 0) { const m = await load('moods'), z = m.width / 4; x.drawImage(m, i * z, a.row * z, z, z, a.face[0], a.face[1], a.face[2], a.face[2]); } return c;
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
  async function bakeLayer(s, layer) {
    const c = await raster(s, layer), q = s.q, b = s.box, w = c.width, h = c.height, N = w * h, cp = pix(c), mk = f => { const a = new Float32Array(N); for (let i = 0; i < N; i++) a[i] = f(i * 4); return a; }, arm = layer === 'arm'; await pause();
    const al = mk(i => cp[i + 3] / 255), body = blur(al.slice(), w, h, Math.round(4 * q)), H = blur(mk(i => (cp[i] * .3 + cp[i + 1] * .5 + cp[i + 2] * .2) / 255 * al[i >> 2]), w, h, Math.max(1, Math.round(q * 1.2))); await pause();
    const K = s.spec.key, em = mk(i => K && !arm && al[i >> 2] > .5 ? Math.max(0, 1 - Math.hypot(cp[i] - K[0], cp[i + 1] - K[1], cp[i + 2] - K[2]) / K[3]) : 0), glow = blur(em.slice(), w, h, Math.round(4 * q)); await pause();
    const nm = new Uint8Array(N * 4), mt = new Uint8Array(N * 4), g = q * .9, sway = arm ? [] : s.spec.sway || [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, l = x ? i - 1 : i, r = x < w - 1 ? i + 1 : i, u = y ? i - w : i, d = y < h - 1 ? i + w : i;
      let nx = (H[l] - H[r]) * g + (body[l] - body[r]) * q * 9, ny = (H[u] - H[d]) * g + (body[u] - body[d]) * q * 9; const z = 1 / Math.sqrt(1 + nx * nx + ny * ny); nx *= z; ny *= z;
      let f = 0; for (const [sx, sy, rx, ry, k] of sway) { const e = 1 - Math.hypot((x / q + b[0] - sx) / rx, (y / q + b[1] - sy) / ry) / 1.5; if (e > 0) f = Math.max(f, e * e * (3 - 2 * e) * k); }
      nm[i * 4] = 127.5 + nx * 127; nm[i * 4 + 1] = 127.5 + ny * 127; nm[i * 4 + 2] = Math.min(255, body[i] * 255); nm[i * 4 + 3] = Math.min(255, f * 255);
      mt[i * 4] = arm ? 255 : 0; mt[i * 4 + 1] = Math.min(255, em[i] * 420); mt[i * 4 + 2] = Math.min(255, glow[i] * 300); mt[i * 4 + 3] = 255;
    }
    return { col: c, nm, mt, w, h };
  }
  const baked = new Map(), queue = []; let working = false;
  const name = (k, id) => k + '|' + (id || k);
  function want(k, id) { const n = name(k, id); let s = baked.get(n); if (!s) { s = { k, id: id || k, ok: false, moods: {}, spec: SPEC[id] || SPEC[k] || SPEC.wolf }; baked.set(n, s); queue.push(() => bake(s)); run(); } return s; }
  async function run() { if (working) return; working = true; while (queue.length) { try { await queue.shift()(); } catch (e) { console.warn('캐릭터 굽기 실패', e); off(); queue.length = 0; } await pause(); } working = false; }
  function upload(s) { for (const l of s.layers) l && (l.t = [tex(l.col), tex(l.nm, l.w, l.h), tex(l.mt, l.w, l.h)]); for (const m of Object.values(s.moods)) m.t = tex(m.col); }
  async function bake(s) {
    s.view = Sprites.box(s.k); s.box = wide(s.view); s.q = Math.min(Q, 560 / s.box[2]); s.layers = [await bakeLayer(s, 'body'), Sprites.get(s.k, s.id).arm ? await bakeLayer(s, 'arm') : null];
    if (!lost) upload(s); /* 무기를 휘두르면 재료보다 넓은 자리가 든다 */ s.pad = s.layers[1] ? 48 : PAD; s.out = wide(s.view, s.pad); s.ok = true; if (Sprites.moods(s.k)) for (const m of ['act', 'hurt', 'joy', 'down']) queue.push(() => mood(s, m));
  }
  async function mood(s, m) { const col = await raster(s, 'body', m); s.moods[m] = { col, t: lost ? null : tex(col) }; }

  // ---- 그리기 ----
  const I3 = [1, 0, 0, 0, 1, 0, 0, 0, 1], v3 = (n, c) => gl.uniform3f(U_(n), c[0], c[1], c[2]), lin = c => hex(c).map(v => v * v);
  let now = 0, flash = { c: [0, 0, 0], k: 0 };
  function draw(s, o, x, y, w, h) {
    const L = LIGHT[o.scene] || LIGHT.forest, sp = s.spec, b = o.box || s.out; gl.viewport(x, cv.height - y - h, w, h); gl.scissor(x, cv.height - y - h, w, h);
    const [bl, al] = s.layers, m = s.moods[o.mood], T = [m ? m.t : bl.t[0], bl.t[1], bl.t[2], ...(al ? al.t : bl.t)]; T.forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); });
    gl.uniform4f(U_('box'), ...b); gl.uniform4f(U_('tb'), ...s.box); const A = o.A || I3, inv = o.inv || I3; gl.uniformMatrix3fv(U_('A'), false, inv); gl.uniform1f(U_('ar'), Math.atan2(A[1], A[0]));
    const f1 = (n, v) => gl.uniform1f(U_(n), v); f1('t', o.t); f1('arm', al ? 1 : 0); f1('power', o.power || 0); f1('fz', o.fz || 0); f1('dis', o.dis || 0); f1('fx', sp.fx || 0); gl.uniform4f(U_('at'), ...(sp.at || [0, 0, 0, 0])); f1('hot', o.hot || 0); f1('elec', o.elec || 0); f1('wing', o.wing ?? .8);
    const n = Math.hypot(...L[0]); v3('key', L[0].map(v => v / n)); v3('keyC', lin(L[1])); v3('top', lin(L[2])); v3('low', lin(L[3])); v3('a1', hex(sp.a[0])); v3('a2', hex(sp.a[1])); v3('hit', flash.c.map(c => c * flash.k)); v3('poison', o.poison ? [.5, .1, .9] : o.rage ? [1.4, .1, .05] : [0, 0, 0]);
    const l = sp.lamp || [70, 60, 60, sp.a[1], 0], p = l[4] ? [A[0] * l[0] + A[3] * l[1] + A[6], A[1] * l[0] + A[4] * l[1] + A[7]] : l; gl.uniform4f(U_('lamp'), p[0], p[1], l[2], sp.lamp ? (.9 + .16 * Math.sin(o.t * 11 + l[0]) + .1 * Math.sin(o.t * 23)) * (1 + (o.power || 0) * .9) * (1 - (o.fz || 0)) : 0); v3('lampC', lin(l[3]));
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  const begin = () => { gl.enable(gl.SCISSOR_TEST); };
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
