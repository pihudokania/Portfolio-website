/* The 3D keyboard. Plain WebGL2, no library.
   window.Keyboard = { press(name), celebrate(), setGoal(position), hovered, handlers, onHover } */
{
const canvas = document.getElementById('scene');
const gl = canvas.getContext('webgl2', { antialias: true, powerPreference: 'high-performance' });
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const root = document.documentElement;

/* ---------- The keys ---------- */
const hex = h => [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);
const raw = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const IVORY = '#e6e0d6', GRAPHITE = '#2c2d34', LAVENDER = '#9385b8';
// Each section has its own muted jewel tone; style.css repeats them as text accents.
const keys = [
  { name: 'P', x: -1.5, z: -1, cap: IVORY, ink: '#2a2a31', cell: [0, 0, 1] },
  { name: 'I', x: -.5, z: -1, cap: IVORY, ink: '#2a2a31', cell: [1, 0, 1] },
  { name: 'H', x: .5, z: -1, cap: IVORY, ink: '#2a2a31', cell: [2, 0, 1] },
  { name: 'U', x: 1.5, z: -1, cap: IVORY, ink: '#2a2a31', cell: [3, 0, 1] },
  { name: 'sharex', x: -1.5, z: 0, cap: '#47685b', ink: '#efeae0', cell: [0, 1, 1] },
  { name: 'kairos', x: -.5, z: 0, cap: '#a8776a', ink: '#efeae0', cell: [1, 1, 1] },
  { name: 'more', x: .5, z: 0, cap: '#a18a5f', ink: '#efeae0', cell: [2, 1, 1] },
  { name: 'about', x: 1.5, z: 0, cap: '#667690', ink: '#efeae0', cell: [3, 1, 1] },
  { name: 'theme', x: -1.5, z: 1, cap: GRAPHITE, ink: '#efeae0', cell: [0, 2, 1] },
  { name: 'enter', x: 0, z: 1, w: 2, cap: LAVENDER, ink: '#f7f4ee', cell: [1, 2, 2] },
  { name: 'contact', x: 1.5, z: 1, cap: '#a06c7e', ink: '#efeae0', cell: [3, 2, 1] }
];
keys.forEach((k, i) => Object.assign(k, { w: k.w || 1, y: calm ? 0 : 3.2, v: 0, wait: calm ? 0 : .5 + (i % 4) * .09 + Math.floor(i / 4) * .16, down: 0, lift: 0, up: 0, C: hex(k.cap), D: hex(k.tone || k.cap), T: hex(k.ink), G: hex(k.name.length > 1 && k.cap !== GRAPHITE ? k.cap : '#b9acd6') }));

/* ---------- Camera and colour for each section ---------- */
const poses = [
  { t: [0, 0, .1], yaw: -.42, pitch: .82, d: 13.4, sx: .46, sy: -.02, dark: '#121317', light: '#eae6df' },
  { t: [-1.5, 1.35, 0], yaw: -.5, pitch: .5, d: 8.8, sx: .54, sy: .08, dark: '#101513', light: '#e3e6de', key: 'sharex', glow: '#6fa58f' },
  { t: [-.5, 1.35, 0], yaw: 1.32, pitch: .52, d: 10.8, sx: -.76, sy: .08, dark: '#171312', light: '#ece2dc', key: 'kairos', glow: '#d09a88' },
  { t: [.5, 1.35, 0], yaw: -1.32, pitch: .52, d: 10.8, sx: .74, sy: .08, dark: '#151412', light: '#ebe6db', key: 'more', glow: '#cdb37e' },
  { t: [0, 1.1, 0], yaw: 0, pitch: .5, d: 12.9, sx: -.5, sy: -.23, dark: '#111419', light: '#e2e5ea', key: 'about', glow: '#8fa4c8' },
  { t: [1.5, 1.35, 1], yaw: 1.15, pitch: .5, d: 9.4, sx: .54, sy: .08, dark: '#15131b', light: '#e6e1ea', key: 'contact', glow: '#cf93a6' }
];
const phone = {
  0: { d: 25, sx: 0, sy: -.46, yaw: -.3 }, 1: { d: 13, sx: 0, sy: .6 }, 2: { d: 13, sx: 0, sy: .6 }, 3: { d: 13, sx: 0, sy: .6 },
  4: { d: 20.5, sx: 0, sy: .15 }, 5: { d: 13, sx: 0, sy: .6 }
};

const api = window.Keyboard = { goal: 0, hovered: null, handlers: {}, onHover: () => {}, press, celebrate, setGoal(g) { api.goal = g; } };
const ripples = [];
let clock = 0, spin = 0, spinV = 0;

function press(name) {
  const k = keys.find(k => k.name === name);
  if (!k || k.wait > 0) return;
  k.down = .13;
  ripples.push({ x: k.x, z: k.z, t: clock, c: k.G });
  if (ripples.length > 6) ripples.shift();
}
// A wave of leaping keys, each lighting the board in its own colour.
let party = -99;
function celebrate() {
  if (calm) return;
  party = clock;
  keys.forEach(k => { k.hop = clock + .1 + (k.x + 1.5) * .17 + (k.z + 1) * .1; });
}
if (!gl) root.classList.add("flat");
else start();

function start() {
/* ---------- Small matrix helpers (column-major) ---------- */
const sub = (a, b) => a.map((v, i) => v - b[i]);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const look = (e, t, u) => { const z = unit(sub(e, t)), x = unit(cross(u, z)), y = cross(z, x); return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]; };
const lens = (fov, asp, n, f, sx = 0, sy = 0) => { const k = 1 / Math.tan(fov / 2); return [k / asp, 0, 0, 0, 0, k, 0, 0, -sx, -sy, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]; };

/* ---------- Shapes: stack rounded rectangles into a smooth solid ---------- */
const loft = rings => {
  const n = 12, per = 4 * (n + 1), P = [], idx = [];
  for (const [hx, hz, r, y] of rings)
    for (let q = 0; q < 4; q++) for (let i = 0; i <= n; i++) {
      const a = (q + i / n) * Math.PI / 2, sx = q === 0 || q === 3 ? 1 : -1, sz = q < 2 ? 1 : -1;
      P.push([sx * (hx - r) + r * Math.cos(a), y, sz * (hz - r) + r * Math.sin(a)]);
    }
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < per; i++) {
    const a = j * per + i, b = j * per + (i + 1) % per;
    idx.push(a, a + per, b, b, a + per, b + per);
  }
  const N = P.map(() => [0, 0, 0]);
  for (let i = 0; i < idx.length; i += 3) {
    const [a, b, c] = [idx[i], idx[i + 1], idx[i + 2]], m = cross(sub(P[b], P[a]), sub(P[c], P[a]));
    for (const v of [a, b, c]) for (let k = 0; k < 3; k++) N[v][k] += m[k];
  }
  // The four duplicated corner joins share a normal.
  const data = new Float32Array(P.length * 6);
  P.forEach((p, i) => data.set([...p, ...unit(N[i])], i * 6));
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
  return { vao, n: idx.length };
};
const capShape = w => {
  const R = [], h = w / 2, at = (inset, r, y) => R.push([h - inset, .5 - inset, r, y]);
  for (let i = 0; i <= 8; i++) { const t = i / 8; at(.035 + .1 * t ** 1.3, .1 + .05 * t, .43 * t); }
  for (let i = 1; i <= 8; i++) { const a = i / 8 * Math.PI / 2; at(.135 + .06 * (1 - Math.cos(a)), .15, .43 + .06 * Math.sin(a)); }
  for (let i = 1; i <= 12; i++) { const s = 1 - i / 12; R.push([(h - .195) * s, .305 * s, .15 * s, .49 - .055 * (1 - s * s)]); }
  return loft(R);
};
const caps = { 1: capShape(1), 2: capShape(2) };
const caseShape = (() => {
  const R = [], at = (o, r, y) => R.push([2 + o, 1.5 + o, r, y]);
  at(.1, .2, -.42);
  for (let i = 0; i <= 5; i++) { const a = i / 5 * Math.PI / 2; at(.14 + .08 * Math.sin(a), .26, -.42 + .08 * (1 - Math.cos(a))); }
  for (let i = 0; i <= 6; i++) { const a = i / 6 * Math.PI / 2; at(.16 + .06 * Math.cos(a), .26, .12 + .06 * Math.sin(a)); }
  at(.07, .14, .18); at(.05, .12, .165); at(.045, .12, .14); at(.045, .12, 0); at(.03, .1, -.005); at(-1.5, 0, -.005);
  return loft(R);
})();
const floor = (() => { const s = 40, y = -.42; return loft([[s, s, 0, y], [0, 0, 0, y]]); })();

/* ---------- Key legends, drawn on a 2D canvas ---------- */
const sheet = document.createElement('canvas'); sheet.width = sheet.height = 1024;
const legends = gl.createTexture();
const drawLegends = () => {
  const c = sheet.getContext('2d'); c.clearRect(0, 0, 1024, 1024);
  c.fillStyle = c.strokeStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.lineCap = c.lineJoin = 'round';
  c.font = '500 158px "Newsreader", Georgia, serif';
  [...'PIHU'].forEach((l, i) => c.fillText(l, 128 + i * 256, 180));
  c.lineWidth = 9;
  const icon = (i, j, f) => { c.save(); c.translate(128 + i * 256, 128 + j * 256); f(); c.restore(); };
  icon(0, 1, () => { c.beginPath(); c.arc(-26, 0, 44, 0, 7); c.stroke(); c.beginPath(); c.arc(26, 0, 44, 0, 7); c.stroke(); });
  icon(1, 1, () => { c.beginPath(); c.arc(0, 0, 56, 0, 7); c.stroke(); c.beginPath(); c.moveTo(0, -34); c.lineTo(0, 0); c.lineTo(24, 15); c.stroke(); });
  icon(2, 1, () => { c.beginPath(); for (const y of [-34, 0, 34]) { c.moveTo(-50, y); c.lineTo(50, y); } c.stroke(); });
  icon(3, 1, () => { c.beginPath(); c.arc(0, -26, 27, 0, 7); c.stroke(); c.beginPath(); c.arc(0, 62, 52, Math.PI * 1.08, Math.PI * 1.92); c.stroke(); });
  icon(3, 2, () => { c.beginPath(); c.roundRect(-58, -40, 116, 80, 8); c.stroke(); c.beginPath(); c.moveTo(-54, -34); c.lineTo(0, 8); c.lineTo(54, -34); c.stroke(); });
  icon(0, 2, () => { c.beginPath(); c.arc(0, 0, 48, 0, 7); c.stroke(); c.beginPath(); c.arc(0, 0, 48, -Math.PI / 2, Math.PI / 2); c.fill(); });
  c.save(); c.translate(512, 640); c.scale(.86, 1); c.font = 'italic 400 112px "Newsreader", Georgia, serif'; c.fillText('Enter', 0, 34); c.restore();
  gl.bindTexture(gl.TEXTURE_2D, legends);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8);
};
drawLegends();
Promise.all(['500 40px "Newsreader"', 'italic 400 40px "Newsreader"'].map(f => document.fonts.load(f))).then(drawLegends, () => {});

/* ---------- The photo, printed on a card with a caption ---------- */
const print = gl.createTexture(), photo = new Image();
let printed = false;
const drawPrint = () => {
  const s = document.createElement('canvas'); s.width = 1050; s.height = 1360;
  const c = s.getContext('2d'); c.fillStyle = '#f0ece3'; c.fillRect(0, 0, 1050, 1360);
  c.drawImage(photo, 0, 0, photo.width, photo.height, 55, 55, 940, 1175);
  c.fillStyle = '#3a3a42'; c.font = 'italic 400 58px Newsreader, Georgia, serif'; c.textAlign = 'center'; c.fillText('Pihu, Jamshedpur', 525, 1313);
  try {
    gl.bindTexture(gl.TEXTURE_2D, print);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, s);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    printed = true;
  } catch { root.classList.add('no-card'); } // the plain image in the page shows instead
};
photo.onload = () => { drawPrint(); document.fonts?.load('italic 400 40px Newsreader').then(drawPrint, () => {}); };
photo.onerror = () => root.classList.add('no-card');
photo.src = 'img/pihu.jpg';

/* ---------- Shaders ---------- */
const program = (v, f) => {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
    const o = gl.createShader(t); gl.shaderSource(o, '#version 300 es\nprecision highp float;\n' + s); gl.compileShader(o);
    if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o));
    gl.attachShader(p, o);
  }
  gl.linkProgram(p);
  return new Proxy({ p }, { get: (o, k) => k in o ? o[k] : (o[k] = gl.getUniformLocation(p, k)) });
};
const VERT = `layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor;
uniform mat4 uView, uLight; uniform vec3 uMove; uniform mat3 uTurn; out vec3 vPos, vNor, vLoc; out vec4 vSh;
void main(){ vLoc=aPos; vPos=uTurn*aPos+uMove; vNor=uTurn*aNor; vSh=uLight*vec4(vPos+vNor*.02,1.); gl_Position=uView*vec4(vPos,1.); }`;
const FRAG = `precision highp sampler2DShadow;
in vec3 vPos, vNor, vLoc; in vec4 vSh; out vec4 o;
uniform vec3 uEye, uLamp, uCap, uInk, uBg, uGlow, uKeyGlow; uniform vec4 uCell; uniform vec2 uTop; uniform int uKind; uniform float uHover, uDay, uOn;
uniform vec4 uRip[6]; uniform vec3 uRipC[6];
uniform sampler2D uLeg; uniform sampler2DShadow uShadow;
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
float shade(){
  vec3 s=vSh.xyz/vSh.w*.5+.5; if(s.z>1.) return 1.;
  float a=ign(gl_FragCoord.xy)*6.283, r=0.;
  float far=uKind==0?.0125:.0055;
  for(int i=0;i<16;i++){ float k=sqrt((float(i)+.5)/16.)*far, t=a+float(i)*2.39996; r+=texture(uShadow,vec3(s.xy+k*vec2(cos(t),sin(t)),s.z-.0006)); }
  return r/16.;
}
float box(vec2 p,vec2 b,float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
vec3 room(vec3 d,float s){
  vec3 c=mix(vec3(.02,.015,.03),vec3(.16,.14,.2),smoothstep(-.3,1.,d.y));
  vec2 q=d.xz/max(d.y,.05);
  float a=smoothstep(s,-s,box(q-vec2(-.75,-.9),vec2(.62,.3),.1));
  float b=smoothstep(s,-s,box(q-vec2(1.6,.1),vec2(.22,1.),.1));
  c+=step(0.,d.y)*(a*vec3(3.1,2.85,2.6)+b*vec3(1.5,1.45,1.7));
  return c*mix(1.,1.35,uDay)+uDay*.12;
}
vec3 under(vec2 p){
  vec3 g=uGlow*.1;
  for(int i=0;i<6;i++){ float t=uRip[i].z; if(t<0.) continue; float d=length(p-uRip[i].xy); float w=d-t*4.2; g+=uRipC[i]*(exp(-w*w*2.2)*1.5+exp(-d*d*2.)*1.2*exp(-t*5.))*exp(-t*1.3); }
  return g;
}
vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
void main(){
  vec3 N=normalize(vNor), V=normalize(uEye-vPos); if(dot(N,V)<0.&&uKind==0) N=-N;
  vec3 L=normalize(uLamp-vPos), H=normalize(L+V); float nl=max(dot(N,L),0.), nh=max(dot(N,H),0.), fr=pow(1.-max(dot(N,V),0.),5.);
  float sh=nl>0.?shade():0.; vec3 g=under(vPos.xz);
  vec3 lampC=vec3(1.,.93,.84)*mix(2.9,3.3,uDay); vec3 col;
  float sky=.5+.5*N.y;
  if(uKind==0){
    vec3 base=pow(uBg,vec3(2.2)); float d=box(vPos.xz,vec2(2.22,1.72),.26);
    float ao=1.-.75*exp(-max(d,0.)*2.6);
    float pool=exp(-dot(vPos.xz-uLamp.xz*.25,vPos.xz-uLamp.xz*.25)*.018);
    float lit=mix(.42,1.,sh)*ao;
    vec3 c=uBg*mix(1.,mix(1.55,1.06,uDay),pool)*mix(mix(.45,.62,uDay),1.,lit);
    c+=pow(g,vec3(.6))*exp(-max(d,0.)*1.7)*mix(.3,.2,uDay);
    float away=smoothstep(4.5,12.,length(vPos.xz)); c=mix(c,uBg,away);
    c=mix(uBg,c,uOn); c+=(ign(gl_FragCoord.xy+7.)-.5)/160.; o=vec4(c,1.); return;
  }
  if(uKind==1){
    vec3 alb=mix(vec3(.03,.03,.034),vec3(.5,.47,.43),uDay); float well=smoothstep(.1,.02,vLoc.y)*step(box(vLoc.xz,vec2(2.05,1.55),.12),.002);
    float spec=pow(nh,90.)*5.;
    col=alb*(sky*.5+lampC*nl*sh*.55)+spec*sh*nl*.5+room(reflect(-V,N),.22)*(.1+.7*fr);
    col=mix(col,alb*.16+g*1.1,well);
    col+=g*.12*smoothstep(-.1,-.42,vLoc.y);
  } else {
    vec3 alb=uCap; vec2 uv=vLoc.xz/uTop*.5+.5; float ink=0.;
    if(vLoc.y>.42&&all(greaterThan(uv,vec2(0.)))&&all(lessThan(uv,vec2(1.)))) ink=texture(uLeg,uCell.xy+uv*uCell.zw).a;
    alb=mix(alb,uInk,ink);
    float ao=mix(.28,1.,smoothstep(0.,.42,vLoc.y));
    float wrap=max((dot(N,L)+.25)/1.25,0.);
    float rough=pow(nh,26.)*.55;
    col=alb*(mix(.2,.5,uDay)*sky*vec3(1.,.97,1.08)+lampC*.5*mix(wrap*.35,wrap,sh))*ao;
    col+=rough*sh*nl*.6+room(reflect(-V,N),.7)*(.013+.3*fr)*ao;
    col+=g*alb*1.6*smoothstep(.36,0.,vLoc.y)+g*.12*smoothstep(.25,0.,vLoc.y);
    col+=uHover*(uCap*.08+uKeyGlow*.03);
  }
  col=pow(aces(col*1.02*uOn),vec3(1./2.2)); col+=(ign(gl_FragCoord.xy)-.5)/200.; o=vec4(col,1.);
}`;
const main = program(VERT, FRAG);
/* The photo is a mosaic of small tiles. Each one flies in showing its coloured back,
   flips over and locks into place. `uT` runs from 0 (scattered) to 1 (assembled). */
const COLS = 30, ROWS = 39;
const mosaic = program(`layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor;
uniform mat4 uView; uniform mat3 uTurn; uniform vec3 uMove; uniform float uT, uTime, uPoke; uniform vec2 uPoint;
out vec3 vPos, vNor; out vec2 vUv, vCell; flat out float vFace; flat out int vTint; out float vLift;
float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
mat3 spin(vec3 a,float t){ float c=cos(t),s=sin(t),k=1.-c; return mat3(c+a.x*a.x*k,a.y*a.x*k+a.z*s,a.z*a.x*k-a.y*s,a.x*a.y*k-a.z*s,c+a.y*a.y*k,a.z*a.y*k+a.x*s,a.x*a.z*k+a.y*s,a.y*a.z*k-a.x*s,c+a.z*a.z*k); }
void main(){
  vec2 grid=vec2(${COLS}.,${ROWS}.), size=vec2(2.1,2.72), cell=vec2(float(gl_InstanceID%${COLS}),float(gl_InstanceID/${COLS}));
  vec2 mid=((cell+.5)/grid-.5)*size, unit=size/grid; float a=hash(cell), b=hash(cell+7.3), c=hash(cell+19.1);
  float wait=.3*(1.-cell.y/grid.y)+.12*cell.x/grid.x+.16*a, raw=clamp((uT-wait)/.42,0.,1.), p=1.-pow(1.-raw,3.);
  float away=1.-p, swirl=away*away*4.;
  vec3 at=vec3(mid.x,0.,mid.y)+away*vec3((a-.3)*4.6,.6+b*3.4,(c-.2)*3.6);
  at.xz=mat2(cos(swirl),sin(swirl),-sin(swirl),cos(swirl))*(at.xz-mid)*away+mix(at.xz,mid,p)*1.;
  float d=distance(mid,uPoint), near=exp(-d*d*7.)*uPoke;
  at.y+=near*.24+sin(d*13.-uTime*5.)*exp(-d*2.2)*.012*uPoke;
  vec2 dir=(mid-uPoint)/max(d,.001);
  mat3 R=spin(normalize(vec3(a-.5,.15,b-.5)),away*(3.1416+c*5.))*spin(vec3(dir.y,0.,-dir.x),near*.3*min(d*5.,1.));
  float grow=smoothstep(0.,.18,raw)*mix(.8,1.,p)*(1.+near*.09);
  vec3 local=aPos*vec3(unit.x,.045,unit.y)*grow;
  vPos=uTurn*(at+R*local)+uMove; vNor=uTurn*(R*aNor); vFace=aNor.y; vCell=aPos.xz; vTint=int(a*5.99); vLift=near+away;
  vUv=(mid+aPos.xz*unit)/size+.5; gl_Position=uView*vec4(vPos,1.);
}`,`in vec3 vPos, vNor; in vec2 vUv, vCell; flat in float vFace; flat in int vTint; in float vLift; out vec4 o;
uniform sampler2D uPrint; uniform vec3 uEye, uLamp, uBg, uTints[6]; uniform float uOn, uDay;
void main(){
  vec3 N=normalize(vNor), V=normalize(uEye-vPos), F=normalize(mix(uEye,uLamp,.42)-vPos), R=normalize(F+V);
  vec3 c=vFace>.5?texture(uPrint,vUv).rgb:uTints[vTint];
  float edge=max(abs(vCell.x),abs(vCell.y)); if(vFace>.5) c*=1.-.22*smoothstep(.4,.5,edge)*clamp(vLift*2.5,0.,1.);
  c*=mix(.52,.55,uDay)+.44*max(dot(N,F),0.); c+=pow(max(dot(N,R),0.),50.)*.05;
  o=vec4(mix(uBg,c,uOn),1.);
}`);
const tile = (() => { // a unit box, normals facing out
  const D = [];
  for (const [n, u, v] of [[[0, 1, 0], [1, 0, 0], [0, 0, 1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 1, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [1, 0, 0], [0, 1, 0]]])
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) D.push(...n.map((k, i) => (k + u[i] * a + v[i] * b) / 2), ...n);
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(D), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
  return vao;
})();
const TINTS = new Float32Array(['#5d8a77', '#c08c7c', '#bda472', '#8093b5', '#bb8496', '#a496c8'].flatMap(raw));
const cast = program('layout(location=0) in vec3 aPos; uniform mat4 uLight; uniform vec3 uMove; uniform mat3 uTurn; void main(){ gl_Position=uLight*vec4(uTurn*aPos+uMove,1.); }', 'void main(){}');

/* ---------- Shadow map ---------- */
const SIZE = 1536, depth = gl.createTexture(), fbo = gl.createFramebuffer();
gl.bindTexture(gl.TEXTURE_2D, depth);
gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SIZE, SIZE);
for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
gl.enable(gl.DEPTH_TEST);

/* ---------- Pointer: light, hover, press, spin ---------- */
const mouse = { x: .1, y: -.2, px: -1, py: -1, seen: false }, lamp = [0, 0];
let drag = null, view = null, eye = null;
const free = e => !e.target.closest?.('a,button,input,.solid,dialog');
const pick = () => {
  if (!view || !mouse.seen) return null;
  const nx = mouse.px / innerWidth * 2 - 1, ny = 1 - mouse.py / innerHeight * 2;
  let best = null, near = 1e9;
  for (const k of keys) { // project the four top corners and test the pointer against them
    const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => {
      const p = [k.x + a * (k.w / 2 - .12), .47 + k.up * (k.name === 'about' ? .72 : 1.35), k.z + b * .38], v = [0, 1, 3].map(r => view[r] * p[0] + view[4 + r] * p[1] + view[8 + r] * p[2] + view[12 + r]);
      return [v[0] / v[2], v[1] / v[2], v[2]];
    });
    const inside = pts.every((a, i) => { const b = pts[(i + 1) % 4]; return ((b[0] - a[0]) * (ny - a[1]) - (b[1] - a[1]) * (nx - a[0])) * turn(pts) >= 0; });
    if (inside && pts[0][2] < near) { near = pts[0][2]; best = k; }
  }
  return best;
};
const turn = p => Math.sign((p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[1][1] - p[0][1]) * (p[2][0] - p[0][0]));
addEventListener('pointermove', e => {
  Object.assign(mouse, { px: e.clientX, py: e.clientY, x: e.clientX / innerWidth * 2 - 1, y: e.clientY / innerHeight * 2 - 1, seen: free(e) });
  if (drag) { const dx = e.clientX - drag.x; drag.moved += Math.abs(dx); drag.x = e.clientX; if (drag.moved > 6 && api.goal < .4) spinV = dx * .09; }
}, { passive: true });
addEventListener('pointerdown', e => { if (e.button || !free(e)) return; Object.assign(mouse, { px: e.clientX, py: e.clientY, seen: true }); drag = { x: e.clientX, moved: 0, key: pick() }; });
addEventListener('pointerup', () => {
  if (drag && drag.moved < 8 && drag.key) { press(drag.key.name); api.handlers.any?.(drag.key.name); api.handlers[drag.key.name]?.(); }
  if (drag && drag.moved < 8 && !drag.key && card.over) { card.t = 0; api.handlers.photo?.(); }
  drag = null;
});
addEventListener('pointercancel', () => drag = null);

/* ---------- Draw ---------- */
const mix = (a, b, t) => Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * t) : a + (b - a) * t;
const night = () => root.dataset.theme !== 'light';
const poseAt = g => {
  const small = innerWidth < 900, get = i => ({ ...poses[i], ...(small ? phone[i] : {}) });
  const i = Math.min(poses.length - 1, Math.floor(g)), j = Math.min(poses.length - 1, i + 1), t = g - i, A = get(i), B = get(j), o = {};
  for (const k of ['t', 'yaw', 'pitch', 'd', 'sx', 'sy']) o[k] = mix(A[k], B[k], t);
  o.d += Math.sin(t * Math.PI) * 2.6; // pull back while travelling
  const tone = night() ? 'dark' : 'light';
  o.bg = mix(raw(A[tone]), raw(B[tone]), t); o.glow = mix(hex(A.glow || '#8b7fae'), hex(B.glow || '#8b7fae'), t);
  return o;
};
const partyGlow = () => { const G = poses.map(p => hex(p.glow || '#b9acd6')), i = Math.max(0, (clock - party) * 1.6) % G.length, a = Math.floor(i); return mix(G[a], G[(a + 1) % G.length], i - a).map(v => v * 1.5); };
const card = { t: 0, poke: 0, x: 0, z: 0, over: false };
let now = null, last = 0, scale = Math.min(devicePixelRatio || 1, 1.5), slow = 0, day = night() ? 0 : 1;
const frame = ms => {
  requestAnimationFrame(frame);
  if (document.hidden) { last = ms; return; }
  const took = ms - last, dt = Math.min(.033, took / 1000 || .016); last = ms; clock += dt;
  // Drop resolution on slow machines so it stays smooth.
  slow = took > 26 && took < 200 ? slow + 1 : Math.max(0, slow - .5);
  if (slow > 40 && scale > .7) { scale *= .8; slow = 0; }
  const W = Math.round(innerWidth * scale), H = Math.round(innerHeight * scale);
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }

  const want = poseAt(api.goal), ease = calm || !now ? 1 : 1 - Math.exp(-dt * 3.6);
  if (!now) now = { ...want, d: calm ? want.d : want.d * 1.3, yaw: want.yaw - (calm ? 0 : .9), pitch: want.pitch + (calm ? 0 : .35) };
  for (const k in want) now[k] = mix(now[k], want[k], k === 'd' || k === 'yaw' ? ease * .8 : ease);
  day = mix(day, night() ? 0 : 1, ease);
  root.style.setProperty('--bg', `rgb(${now.bg.map(v => Math.round(v * 255))})`);

  const idle = calm ? 0 : Math.sin(clock * .5) * .035;
  spin += spinV * dt; spinV *= Math.exp(-dt * 3); if (!drag) spin *= Math.exp(-dt * 1.2);
  const hoverless = matchMedia('(hover: none)').matches;
  const mx = hoverless ? Math.sin(clock * .6) * .7 : mouse.x, my = hoverless ? Math.cos(clock * .45) * .5 : mouse.y;
  const slide = calm ? 1 : 1 - Math.exp(-dt * 5);
  lamp[0] = mix(lamp[0], mx, slide); lamp[1] = mix(lamp[1], my, slide);

  const yaw = now.yaw + idle + spin + lamp[0] * .07, pitch = now.pitch + lamp[1] * .04, c = Math.cos(pitch);
  eye = [now.t[0] + now.d * Math.sin(yaw) * c, now.t[1] + now.d * Math.sin(pitch), now.t[2] + now.d * Math.cos(yaw) * c];
  view = mul(lens(.46, W / H, 1, 90, now.sx, now.sy), look(eye, now.t, [0, 1, 0]));
  // The light sits above the board and follows the pointer.
  const rx = Math.cos(yaw), rz = -Math.sin(yaw), fx = Math.sin(yaw), fz = Math.cos(yaw), a = lamp[0] * 4.6 - 1, b = lamp[1] * 3.2 - 2.6;
  const L = [rx * a + fx * b, 5.6, rz * a + fz * b];
  const light = mul(lens(1, 1, 1.5, 22), look(L, [0, 0, 0], [0, 0, -1]));

  /* Springs */
  const hot = pick();
  if (hot !== api.hovered) { api.hovered = hot; canvas.dataset.hot = hot ? hot.name : ''; root.style.cursor = hot ? 'pointer' : ''; api.onHover(hot?.name || null); }
  for (const k of keys) {
    if ((k.wait -= dt) > 0) continue;
    k.down -= dt;
    if (k.hop && clock > k.hop) { k.hop = 0; k.v = 11; ripples.push({ x: k.x, z: k.z, t: clock, c: k.G }); if (ripples.length > 6) ripples.shift(); }
    const w = (clock - 3.2) % 9 - (k.x + k.z * .6 + 3) * .13, wave = calm || clock < 3.2 || w < 0 || w > .5 ? 0 : -.085 * Math.sin(w / .5 * Math.PI);
    const goal = k.down > 0 || (drag?.key === k && drag.moved < 8) ? -.24 : k === hot ? .05 : wave;
    for (let s = 0; s < 3; s++) { const h = dt / 3; k.v += ((goal - k.y) * (k.y > .4 ? 42 : 520) - k.v * (k.y > .4 ? 8 : 27)) * h; k.y += k.v * h; if (k.y < -.26) { k.y = -.26; k.v *= -.2; } }
    if (calm) k.y = goal;
    const i = poses.findIndex(p => p.key === k.name), t = i < 0 ? 0 : Math.max(0, 1 - 2.2 * Math.abs(api.goal - i));
    k.up += (t * t * (3 - 2 * t) - k.up) * (calm ? 1 : Math.min(1, dt * 5));
    k.lift += ((k === hot ? 1 : 0) - k.lift) * Math.min(1, dt * 12);
  }

  /* The photo assembles behind the board in the About section */
  const here = printed && Math.abs(api.goal - 4) < .42;
  card.t = calm ? +here : Math.max(0, Math.min(1, card.t + dt * (here ? 1 / 2.8 : -1 / 1.1)));
  const lean = 1.17 + lamp[1] * .05, cy2 = now.yaw + lamp[0] * .12;
  const cA = Math.cos(cy2), sA = Math.sin(cy2), cB = Math.cos(lean), sB = Math.sin(lean);
  const M = [cA, 0, -sA, sA * sB, cB, cA * sB, sA * cB, -sB, cA * cB].map(v => v * 1.2), at = [0, 2 + (calm ? 0 : Math.sin(clock * .8) * .05), -2.4];
  const corners = [[-1.05, -1.36], [1.05, -1.36], [1.05, 1.36], [-1.05, 1.36]].map(([a, b]) => {
    const p = [0, 1, 2].map(i => M[i] * a + M[6 + i] * b + at[i]), v = [0, 1, 3].map(r => view[r] * p[0] + view[4 + r] * p[1] + view[8 + r] * p[2] + view[12 + r]);
    return [v[0] / v[2], v[1] / v[2]];
  });
  const px = mouse.px / innerWidth * 2 - 1, py = 1 - mouse.py / innerHeight * 2;
  const over = card.t > .9 && mouse.seen && !hot && corners.every((a, i) => { const b = corners[(i + 1) % 4]; return ((b[0] - a[0]) * (py - a[1]) - (b[1] - a[1]) * (px - a[0])) * turn(corners) >= 0; });
  if (over !== card.over) { card.over = over; if (!hot) api.onHover(over ? 'photo' : null); }
  card.poke += ((over && !calm ? 1 : 0) - card.poke) * Math.min(1, dt * 6);
  if (over) { // where the pointer touches the photo, in its own coordinates
    const [o, e] = [corners[0], corners[1]], f = corners[3], ax = e[0] - o[0], ay = e[1] - o[1], bx = f[0] - o[0], by = f[1] - o[1], k = ax * by - ay * bx;
    card.x = ((((px - o[0]) * by - (py - o[1]) * bx) / k) - .5) * 2.1; card.z = (((ax * (py - o[1]) - ay * (px - o[0])) / k) - .5) * 2.72;
  }

  const drawKeys = (P, full) => {
    for (const k of keys) {
      const u = k.up, ry = Math.sin(clock * .7) * .28 * u, rx = (.34 + Math.sin(clock * .9) * .07) * u;
      const cy = Math.cos(now.yaw * u + ry), sy = Math.sin(now.yaw * u + ry), cx = Math.cos(rx), sx = Math.sin(rx);
      gl.uniformMatrix3fv(P.uTurn, false, [cy, 0, -sy, sy * sx, cx, cy * sx, sy * cx, -sx, cy * cx]);
      gl.uniform3f(P.uMove, k.x, k.y + .06 + u * ((k.name === 'about' ? .72 : 1.35) + Math.sin(clock * 1.1) * .06), k.z);
      if (full) {
        gl.uniform3fv(P.uCap, mix(k.C, k.D, k.up)); gl.uniform3fv(P.uInk, k.T); gl.uniform3fv(P.uKeyGlow, k.G); gl.uniform1f(P.uHover, k.lift);
        gl.uniform4f(P.uCell, k.cell[0] / 4, k.cell[1] / 4, k.cell[2] / 4, .25); gl.uniform2f(P.uTop, k.w / 2 - .17, .33);
      }
      const m = caps[k.w]; gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0);
    }
  };
  const drawOne = (P, m, kind) => { gl.uniform3f(P.uMove, 0, 0, 0); gl.uniformMatrix3fv(P.uTurn, false, [1, 0, 0, 0, 1, 0, 0, 0, 1]); if (kind !== undefined) gl.uniform1i(P.uKind, kind); gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0); };

  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, SIZE, SIZE); gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.useProgram(cast.p); gl.uniformMatrix4fv(cast.uLight, false, light);
  drawOne(cast, caseShape); drawKeys(cast);

  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.clearColor(...now.bg, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.useProgram(main.p);
  gl.uniformMatrix4fv(main.uView, false, view); gl.uniformMatrix4fv(main.uLight, false, light);
  gl.uniform3fv(main.uEye, eye); gl.uniform3fv(main.uLamp, L); gl.uniform3fv(main.uBg, now.bg); gl.uniform3fv(main.uGlow, mix(now.glow, partyGlow(), Math.max(0, 1 - (clock - party) / 4))); gl.uniform1f(main.uDay, day); const on = calm ? 1 : Math.min(1, Math.max(0, (clock - .35) / 2.2)); gl.uniform1f(main.uOn, on * on * (3 - 2 * on));
  const rip = new Float32Array(24).fill(-1), rc = new Float32Array(18);
  ripples.forEach((r, i) => { const t = clock - r.t; if (t < 4) { rip.set([r.x, r.z, t, 0], i * 4); rc.set(r.c, i * 3); } });
  gl.uniform4fv(gl.getUniformLocation(main.p, 'uRip'), rip); gl.uniform3fv(gl.getUniformLocation(main.p, 'uRipC'), rc);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, legends); gl.uniform1i(main.uLeg, 0);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, depth); gl.uniform1i(main.uShadow, 1); gl.activeTexture(gl.TEXTURE0);
  drawOne(main, floor, 0); drawOne(main, caseShape, 1); gl.uniform1i(main.uKind, 2); drawKeys(main, true);
  if (card.t > 0) {
    const P = mosaic; gl.useProgram(P.p);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, print); gl.uniform1i(P.uPrint, 2); gl.activeTexture(gl.TEXTURE0);
    gl.uniformMatrix4fv(P.uView, false, view); gl.uniformMatrix3fv(P.uTurn, false, M); gl.uniform3fv(P.uMove, at);
    gl.uniform1f(P.uT, card.t); gl.uniform1f(P.uTime, clock); gl.uniform1f(P.uPoke, card.poke); gl.uniform2f(P.uPoint, card.x, card.z);
    gl.uniform3fv(P.uEye, eye); gl.uniform3fv(P.uLamp, L); gl.uniform3fv(P.uBg, now.bg); gl.uniform3fv(P.uTints, TINTS); gl.uniform1f(P.uOn, on); gl.uniform1f(P.uDay, day);
    gl.bindVertexArray(tile); gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, COLS * ROWS);
  }
};
requestAnimationFrame(frame);
}
}
