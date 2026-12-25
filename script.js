{
const $ = id => document.getElementById(id);
document.documentElement.classList.add('js');
const root = document.documentElement, K = window.Keyboard;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const load = k => { try { return localStorage.getItem(k); } catch {} };
const save = (k, v) => { try { localStorage.setItem(k, v); } catch {} };

/* ---------- Light and dark ---------- */
const setTheme = t => { root.dataset.theme = t; $('theme').textContent = t === 'dark' ? 'Light' : 'Dark'; $('theme').setAttribute('aria-label', `Switch to ${t === 'dark' ? 'light' : 'dark'} mode`); };
setTheme(load('mode') === 'light' ? 'light' : 'dark');
const flip = () => { setTheme(root.dataset.theme === 'dark' ? 'light' : 'dark'); save('mode', root.dataset.theme); };
$('theme').onclick = () => { K.press('theme'); click(.8); flip(); };

/* ---------- Key sound: a short noise burst over a low thump ---------- */
let audio = null, loud = load('sound') !== 'off';
const showSound = () => { $('sound').textContent = loud ? 'Sound on' : 'Sound off'; $('sound').setAttribute('aria-pressed', loud); };
showSound();
$('sound').onclick = () => { loud = !loud; save('sound', loud ? 'on' : 'off'); showSound(); click(1); };
function click(pitch = 1) {
  if (!loud) return;
  try {
    audio ||= new AudioContext(); audio.resume();
    const t = audio.currentTime, len = Math.floor(audio.sampleRate * .05), buf = audio.createBuffer(1, len, audio.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 6;
    const n = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain();
    n.buffer = buf; f.type = 'bandpass'; f.frequency.value = 1900 * pitch; f.Q.value = .8; g.gain.value = .35;
    n.connect(f).connect(g).connect(audio.destination); n.start(t);
    const o = audio.createOscillator(), v = audio.createGain();
    o.frequency.setValueAtTime(190 * pitch, t); o.frequency.exponentialRampToValueAtTime(70, t + .07);
    v.gain.setValueAtTime(.22, t); v.gain.exponentialRampToValueAtTime(.001, t + .09);
    o.connect(v).connect(audio.destination); o.start(t); o.stop(t + .1);
  } catch {}
}

/* ---------- What each key does ---------- */
const go = id => $(id).scrollIntoView({ behavior: calm ? 'auto' : 'smooth' });
const pitchOf = { P: 1, I: 1.12, H: 1.26, U: 1.5, enter: .7, theme: .8 };
const labels = { P: 'P', I: 'I', H: 'H', U: 'U', sharex: 'ShareX', kairos: 'Kairos', more: 'More work', about: 'About', contact: 'Contact', theme: 'Light or dark', enter: 'View work', photo: "That's me. Click!" };
K.handlers.any = n => { click(pitchOf[n] || 1); if (n.length === 1) remember(n); };
K.handlers.enter = () => go('sharex');
K.handlers.theme = flip;
K.handlers.photo = () => { for (let i = 0; i < 9; i++) setTimeout(() => click(.9 + Math.random() * .8), i * 70 + i * i * 9); };
for (const n of ['sharex', 'kairos', 'more', 'about', 'contact']) K.handlers[n] = () => go(n);
addEventListener('keydown', e => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || !(e.target === document.body || e.target === root)) return;
  if (/^[a-z]$/i.test(e.key)) remember(e.key);
  const n = e.key === 'Enter' ? 'enter' : e.key.toUpperCase();
  if (n !== 'enter' && !'PIHU'.includes(n)) return;
  K.press(n); click(pitchOf[n]);
  if (n === 'enter') go('sharex');
});

/* Two hidden words: finish my name, or type "hire" */
let recent = '', hush = 0;
function remember(letter) {
  recent = (recent + letter.toUpperCase()).slice(-4);
  const say = { PIHU: "That's me. Nice to meet you.", HIRE: "I'd love that. Let's talk." }[recent];
  if (!say) return;
  recent = ''; K.celebrate(); $('note').textContent = say; $('note').classList.add('on');
  [0, 90, 180, 270, 360].forEach((t, i) => setTimeout(() => click(1 + i * .14), t));
  clearTimeout(hush); hush = setTimeout(() => $('note').classList.remove('on'), 4200);
}

/* Label chasing the pointer */
const tag = $('tag'); let mx = 0, my = 0, tx = 0, ty = 0;
K.onHover = n => { tag.classList.toggle('on', !!n); if (n) tag.textContent = labels[n]; };
addEventListener('pointermove', e => { mx = e.clientX; my = e.clientY; }, { passive: true });

/* ---------- Scroll drives the camera ---------- */
const stops = [...document.querySelectorAll('[data-pose]')];
let current = 0;
const words = $('say').textContent.trim().split(/\s+/);
$('say').innerHTML = words.map(w => `<span>${w}</span>`).join(' ');
const lines = [...$('say').children];
const onScroll = () => {
  const h = innerHeight; let g = 0;
  // Fly from one stop to the next while the boundary between them crosses the screen.
  for (let i = 1; i < stops.length; i++) { const t = Math.min(1, Math.max(0, 1 - stops[i].getBoundingClientRect().top / h)); g += t * t * (3 - 2 * t); }
  if (scrollY + h >= root.scrollHeight - 4) g = stops.length - 1;
  K.setGoal(g);
  const n = Math.round(g);
  if (n !== current) { current = n; const k = stops[n].dataset.press; if (k) K.press(k); }
  const r = $('say').getBoundingClientRect(), done = (h * .82 - r.top) / (r.height + h * .25) * lines.length;
  lines.forEach((l, i) => l.classList.toggle('lit', i < done));
};
addEventListener('scroll', onScroll, { passive: true });
addEventListener('resize', onScroll); onScroll();

/* ---------- Sections reveal once, as they arrive ---------- */
const reveal = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); reveal.unobserve(e.target); } }), { rootMargin: '0px 0px -28% 0px' });
document.querySelectorAll('.body').forEach(b => {
  [...b.children].forEach((c, i) => c.style.setProperty('--n', i));
  b.querySelectorAll('li, dl div').forEach((c, i) => c.style.setProperty('--n', i + 2));
  reveal.observe(b);
});

/* ---------- The name rises letter by letter ---------- */
let count = 0;
document.querySelectorAll('.split').forEach(s => { s.innerHTML = [...s.textContent].map(c => `<i style="--n:${count++}">${c}</i>`).join(''); });

/* ---------- Project screens: click to see the next, or wait ---------- */
for (const fan of document.querySelectorAll('.fan')) {
  const shots = [...fan.children]; let idle = null, near = false;
  const stack = () => shots.forEach((s, i) => { s.style.setProperty('--i', i); s.style.zIndex = 3 - i; });
  const next = () => {
    const s = shots[0]; if (s.classList.contains('out')) return;
    s.classList.add('out');
    setTimeout(() => { shots.push(shots.shift()); s.style.transition = 'none'; s.classList.remove('out'); stack(); s.style.opacity = 0; s.offsetWidth; s.style.transition = ''; s.style.opacity = ''; }, calm ? 0 : 480);
  };
  const wait = () => { clearInterval(idle); if (near && !calm) idle = setInterval(next, 5200); };
  stack();
  Object.assign(fan, { tabIndex: 0 }); fan.setAttribute('role', 'button'); fan.setAttribute('aria-label', 'Show the next screenshot');
  fan.onclick = () => { click(1.1); next(); wait(); };
  fan.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fan.onclick(); } };
  fan.onpointermove = e => {
    if (e.pointerType === 'touch') return;
    const b = fan.getBoundingClientRect();
    fan.style.setProperty('--ry', ((e.clientX - b.left) / b.width - .5) * 14 + 'deg'); fan.style.setProperty('--rx', (.5 - (e.clientY - b.top) / b.height) * 9 + 'deg');
  };
  fan.onpointerenter = e => { if (e.pointerType !== 'touch') { tag.textContent = 'Next screen'; tag.classList.add('on'); } };
  fan.onpointerleave = () => { fan.style.removeProperty('--ry'); fan.style.removeProperty('--rx'); tag.classList.remove('on'); };
  fan.watch = new IntersectionObserver(e => { near = e[0].isIntersecting; wait(); }, { threshold: .5 }); fan.watch.observe(fan);
}

/* ---------- ShareX case study ---------- */
const story = $('story'), HASH = '#sharex-story';
const openStory = () => { if (!story.open) { story.showModal(); story.scrollTop = 0; root.style.overflowY = 'hidden'; } };
$('open-story').onclick = e => { e.preventDefault(); openStory(); };
$('close-story').onclick = () => story.close();
story.addEventListener('close', () => { root.style.overflowY = ''; $('open-story').focus({ preventScroll: true }); });
if (location.hash === HASH) openStory();
addEventListener('hashchange', () => { if (location.hash === HASH) openStory(); });

/* The email hint from ShareX: 2024 ug cs 001 is year, level, branch, serial */
const LEVEL = { ug: 'Undergraduate', pg: 'Postgraduate', rs: 'Research scholar' };
const BRANCH = { cs: 'Computer Science', ec: 'Electronics', ee: 'Electrical', me: 'Mechanical', ce: 'Civil', mt: 'Metallurgical', pi: 'Production' };
const readRoll = () => {
  const v = $('roll').value.trim().toLowerCase(), m = v.match(/^(\d{4})(ug|pg|rs)([a-z]{2})(\d+)@nitjsr\.ac\.in$/);
  $('roll-out').textContent = m && BRANCH[m[3]] ? `Recognised: ${LEVEL[m[2]]}, ${BRANCH[m[3]]}, joined ${m[1]}` : v.endsWith('@nitjsr.ac.in') ? 'Recognised: faculty or staff' : 'Use an address ending in @nitjsr.ac.in';
};
$('roll').addEventListener('input', readRoll); readRoll();

let last = 0;
const tick = ms => {
  requestAnimationFrame(tick);
  const dt = Math.min(.05, (ms - last) / 1000); last = ms;
  tx += (mx + 18 - tx) * Math.min(1, dt * 11); ty += (my + 22 - ty) * Math.min(1, dt * 11);
  tag.style.transform = `translate(${Math.min(tx, innerWidth - 170)}px, ${ty}px)`;
};
requestAnimationFrame(tick);
}
