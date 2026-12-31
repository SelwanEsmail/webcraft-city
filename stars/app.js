'use strict';
const $ = id => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const { start } = CONFIG;
const two = n => String(n).padStart(2, '0');
const CODE = `${start.day}${start.month}${start.year}`;
const wait = ms => new Promise(r => setTimeout(r, calm ? 0 : ms));
const rnd = (a = 1, b = 0) => b + Math.random() * (a - b);

document.querySelectorAll('[data-t]').forEach(e => { e.textContent = CONFIG[e.dataset.t]; });

/* ───── المجرّة (WebGL) ───── */
let W = 0, H = 0, DPR = 1;
const view = { x: .5, y: .3, r: .7, a: 1 };      // الموضع الحالي (نسبة من الشاشة)
let stage = 'wait';

const galaxy = (() => {
  const cv = $('galaxy');
  const gl = cv.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: true });
  if (!gl) {                                       // بديل بسيط لو WebGL غير مدعوم
    cv.style.background = 'radial-gradient(circle at 50% 60%,#c08a4a66,#3a201c44 25%,transparent 55%)';
    return { resize() {}, draw() {} };
  }
  const VS = `
    attribute vec4 p; attribute vec4 c;            // p: نصف القطر، الزاوية، الحجم، بذرة عشوائية
    uniform vec2 res, mid; uniform float rad, t, dpr, bg, alpha, shift;
    varying vec4 v;
    void main(){
      float tw = .72 + .28*sin(t*(.6+p.w*2.)+p.w*40.);
      if(bg > .5){
        vec2 q = vec2(p.x, mod(p.y + shift*(.05+p.w*.12), 2.));
        gl_Position = vec4(q.x, q.y-1., 0., 1.);
        gl_PointSize = p.z*dpr; v = vec4(c.rgb, c.a*tw);
      } else {
        float a = p.y + t*(.03+.05/(p.x+.35));
        vec2 q = mid + vec2(cos(a), sin(a)*.94)*p.x*rad;
        gl_Position = vec4(q/res*2.-1., 0., 1.); gl_Position.y *= -1.;
        gl_PointSize = p.z > 8. ? p.z*rad/300. : p.z*dpr;
        v = vec4(c.rgb, c.a*alpha*(p.z > 8. ? 1. : tw));
      }
    }`;
  const FS = `precision mediump float; varying vec4 v;
    void main(){ float d = length(gl_PointCoord-.5)*2.; float a = max(0., 1.-d); a *= a*v.a; gl_FragColor = vec4(v.rgb*a, a*.6); }`;
  const prog = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s);
  }
  const gauss = () => (rnd() + rnd() + rnd() + rnd() - 2) / 2;
  const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
  const gold = [1, .36, .32], rust = [.62, .14, .17], blue = [.62, .42, .5];
  const G = [], B = [];
  for (let i = 0; i < 260; i++) {                  // غبار ناعم
    const r = Math.abs(gauss()) * 1.35, k = Math.min(1, r / .5);
    G.push(r, rnd(6.283), rnd(150, 60), rnd(), ...mix([.66, .15, .15], [.38, .1, .14], k), k < .35 ? .036 : .046);
  }
  for (let i = 0; i < 4200; i++) {                 // القلب الذهبي
    const r = Math.pow(rnd(), 1.15) * .5 * rnd(1, .35);
    G.push(r, rnd(6.283), rnd(3.4, 1.5), rnd(), ...mix([1, .72, .66], [.98, .32, .3], r * 2.5), rnd(.8, .2) * (1 - r * 1.35));
  }
  for (let i = 0; i < 7000; i++) {                 // الأذرع والحلقات
    const r = .14 + Math.pow(rnd(), .8) * 1.05, arm = i % 3 * 2.094;
    const a = arm + Math.log(r + .1) * 3.1 + gauss() * (1.1 + r * .5);
    G.push(r, a, rnd(2.9, 1.2), rnd(), ...mix(r < .5 ? mix(gold, rust, r * 1.8) : rust, blue, Math.max(0, r - .4) * 1.7), rnd(.62, .1) * (1.2 - r * .8));
  }
  for (let i = 0; i < 170; i++) B.push(rnd(1, -1), rnd(2), rnd(3.4, 1.6), rnd(), .95, .87, .77, rnd(.6, .12));
  const load = d => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.STATIC_DRAW); return b; };
  gl.bindAttribLocation(prog, 0, 'p'); gl.bindAttribLocation(prog, 1, 'c'); gl.linkProgram(prog); gl.useProgram(prog);
  const gb = load(G), bb = load(B), u = {};
  for (const n of ['res', 'mid', 'rad', 't', 'dpr', 'bg', 'alpha', 'shift']) u[n] = gl.getUniformLocation(prog, n);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
  gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1);
  const run = (buf, n) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16);
    gl.drawArrays(gl.POINTS, 0, n);
  };
  cv.addEventListener('webglcontextlost', () => { galaxy.draw = () => {}; });
  return {
    resize() { cv.width = W * DPR; cv.height = H * DPR; gl.viewport(0, 0, cv.width, cv.height); },
    draw(t) {
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(u.res, W * DPR, H * DPR); gl.uniform1f(u.t, t); gl.uniform1f(u.dpr, DPR);
      gl.uniform1f(u.bg, 1); gl.uniform1f(u.shift, scrollY / H * 2); run(bb, B.length / 8);
      gl.uniform1f(u.bg, 0); gl.uniform1f(u.alpha, view.a);
      gl.uniform2f(u.mid, view.x * W * DPR, view.y * H * DPR);
      gl.uniform1f(u.rad, view.r * DPR * Math.min(W * 1.25, 640)); run(gb, G.length / 8);
    },
  };
})();

const anchor = el => { const b = el.getBoundingClientRect(); return { x: (b.left + b.width / 2) / W, y: (b.top + b.height / 2) / H }; };
const stages = {
  wait: () => ({ x: .5, y: .3, r: .7, a: 1 }),
  lock: () => ({ x: .5, y: .13, r: .5, a: .9 }),
  hero: () => ({ x: .5, y: .76 - scrollY / H * .35, r: .74, a: 1 }),
  counter: () => ({ ...anchor($('orbit')), r: .72, a: 1 }),
  letter: () => ({ x: .02, y: .5, r: .62, a: .8 }),
  stars: () => ({ ...anchor($('heart')), r: .56, a: 1 }),
  song: () => ({ ...anchor($('disc')), r: 1.05, a: .55 }),
};

/* ───── الألعاب النارية ───── */
const sx = $('sparks').getContext('2d');
let rockets = [], sparks = [], text = null;
const palette = ['255,205,198', '255,96,88', '232,48,56', '255,238,234'];
function burst(x, y, n, power, fade = 1) {
  for (let i = 0; i < n; i++) {
    const a = rnd(6.283), v = power * Math.sqrt(rnd(1, .25));
    sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rnd(1.5, .8) * fade, age: 0, c: palette[i % 4] });
  }
}
function launch(x, y, onTop, dur = 1.1) { rockets.push({ x, y0: H + 10, y, age: 0, dur, onTop }); sfx('rise', dur); }

function textPoints(el) {                           // تحويل نص التاريخ إلى نقاط
  const box = el.getBoundingClientRect(), st = getComputedStyle(el), c = document.createElement('canvas');
  const s = 2, pad = 20; c.width = (box.width + pad * 2) * s; c.height = (box.height + pad * 2) * s;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.scale(s, s); g.font = `${st.fontWeight} ${st.fontSize} Ruqaa, serif`; g.textAlign = 'center'; g.fillStyle = '#fff'; g.direction = 'ltr';
  const m = g.measureText(el.textContent), up = m.fontBoundingBoxAscent, down = m.fontBoundingBoxDescent;
  g.fillText(el.textContent, box.width / 2 + pad, pad + (box.height - up - down) / 2 + up);
  const d = g.getImageData(0, 0, c.width, c.height).data, pts = [];
  for (let y = 0; y < c.height; y += 2) for (let x = 0; x < c.width; x += 2)
    if (d[(y * c.width + x) * 4 + 3] > 120) pts.push([box.left - pad + x / s, box.top - pad + y / s]);
  for (let i = pts.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [pts[i], pts[j]] = [pts[j], pts[i]]; }
  return pts.slice(0, 1500);
}
function formText(el, x, y) {
  const R = Math.min(W * .37, 210);
  text = { age: 0, x, y, p: textPoints(el).map(([tx, ty], i) => {
    const a = rnd(6.283), r = R * Math.sqrt(rnd(1, .06));
    return { tx, ty, ex: x + Math.cos(a) * r, ey: y + Math.sin(a) * r, px: x, py: y, d: rnd(.35), c: palette[i % 4], w: rnd(12, -12) };
  }) };
}
const out = k => 1 - (1 - k) ** 3, io = k => k < .5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2, cl = k => Math.max(0, Math.min(1, k));

function drawSparks(dt, real) {
  sx.clearRect(0, 0, W, H);
  if (!rockets.length && !sparks.length && !text) return;
  sx.globalCompositeOperation = 'lighter'; sx.lineCap = 'round';
  rockets = rockets.filter(r => {
    r.age += dt; const k = out(cl(r.age / r.dur)), y = r.y0 + (r.y - r.y0) * k, len = 70 * (1 - k) + 8;
    const g = sx.createLinearGradient(0, y, 0, y + len); g.addColorStop(0, 'rgba(255,232,226,.95)'); g.addColorStop(1, 'rgba(255,80,70,0)');
    sx.strokeStyle = g; sx.lineWidth = 1.6; sx.beginPath(); sx.moveTo(r.x, y); sx.lineTo(r.x, y + len); sx.stroke();
    if (r.age < r.dur) return true;
    r.onTop(); return false;
  });
  sparks = sparks.filter(s => {
    s.age += dt; if (s.age > s.life) return false;
    const drag = Math.exp(-1.9 * dt); s.vx *= drag; s.vy = s.vy * drag + 34 * dt; s.x += s.vx * dt; s.y += s.vy * dt;
    sx.strokeStyle = `rgba(${s.c},${(1 - s.age / s.life) ** 1.3})`; sx.lineWidth = 1.2;
    sx.beginPath(); sx.moveTo(s.x, s.y); sx.lineTo(s.x - s.vx * .06, s.y - s.vy * .06 - .5); sx.stroke();
    return true;
  });
  if (text && scrollY > H * .08) text = null;         // لا تبقى الشرارات فوق المشاهد التالية
  if (text) {
    text.age += real; const T = text.age, fade = 1 - cl((T - 3.1) / .9);
    for (const p of text.p) {
      const a = out(cl(T / 1)), k = io(cl((T - .75 - p.d) / 1.35)), bend = Math.sin(k * 3.1416) * p.w * 3;
      const x0 = text.x + (p.ex - text.x) * a, y0 = text.y + (p.ey - text.y) * a + 10 * a * (1 - k);
      const x = x0 + (p.tx - x0) * k + bend, y = y0 + (p.ty - y0) * k + bend * .5;
      const q = Math.min(3.5, .05 / dt), dx = (x - p.px) * q, dy = (y - p.py) * q;
      sx.strokeStyle = `rgba(${p.c},${fade * (k === 1 ? .55 + .45 * Math.random() : .8)})`; sx.lineWidth = 1.15;
      sx.beginPath(); sx.moveTo(x, y); sx.lineTo(x - dx, y - dy - .4); sx.stroke();
      p.px = x; p.py = y;
    }
    if (fade <= 0) text = null;
  }
  sx.globalCompositeOperation = 'source-over';
}

/* ───── الصوت: أجواء هادئة + ألعاب نارية ───── */
let ac, master, pad, muted = false, noise;
function startAudio() {
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC || ac) return;
  ac = new AC(); ac.resume();
  master = ac.createGain(); master.connect(ac.destination);
  pad = ac.createGain(); pad.gain.value = 0; pad.connect(master); pad.gain.linearRampToValueAtTime(.09, ac.currentTime + 5);
  const low = ac.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 700; low.connect(pad);
  [110, 164.81, 220, 277.18, 329.63].forEach((f, i) => {
    const o = ac.createOscillator(), g = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain();
    o.type = i % 2 ? 'sine' : 'triangle'; o.frequency.value = f; o.detune.value = rnd(6, -6); g.gain.value = .2;
    l.frequency.value = .05 + i * .023; lg.gain.value = .13; l.connect(lg).connect(g.gain); o.connect(g).connect(low); o.start(); l.start();
  });
  noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = rnd(1, -1);
}
function sfx(kind, dur = 1, vol = 1) {
  if (!ac || muted || player?.playing) return;
  const t = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noise; s.connect(f).connect(g).connect(master);
  if (kind === 'rise') { f.type = 'bandpass'; f.Q.value = 9; f.frequency.setValueAtTime(500, t); f.frequency.exponentialRampToValueAtTime(2100, t + dur); g.gain.setValueAtTime(.001, t); g.gain.linearRampToValueAtTime(.05, t + dur * .7); g.gain.linearRampToValueAtTime(0, t + dur); }
  else { f.type = 'lowpass'; f.frequency.setValueAtTime(1500, t); f.frequency.exponentialRampToValueAtTime(90, t + .9); g.gain.setValueAtTime(.32 * vol, t); g.gain.exponentialRampToValueAtTime(.001, t + 1.3); dur = 1.4; }
  s.start(t); s.stop(t + dur);
}
function chime(i) {
  if (!ac || muted || player?.playing) return;
  const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
  o.frequency.value = 440 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19, 21][i % 10] / 12); g.gain.setValueAtTime(.09, t); g.gain.exponentialRampToValueAtTime(.001, t + 1.6);
  o.connect(g).connect(master); o.start(t); o.stop(t + 1.7);
}
const padTo = v => pad?.gain.setTargetAtTime(v, ac.currentTime, .5);
$('sound').onclick = () => {
  muted = !muted; $('sound').setAttribute('aria-pressed', muted);
  $('sound').setAttribute('aria-label', muted ? 'تشغيل الصوت' : 'كتم الصوت');
  master?.gain.setTargetAtTime(muted ? 0 : 1, ac.currentTime, .1); player?.mute(muted);
};
document.addEventListener('visibilitychange', () => { if (document.hidden) ac?.suspend(); else ac?.resume(); });

/* ───── العدّ التنازلي: الموقع مقفول لين يوصل الموعد ───── */
{
  const skip = new URLSearchParams(location.search).get('try') === CONFIG.tryKey;   // رابط التجربة يتجاوز العدّاد
  let target = skip ? 0 : CONFIG.testSeconds ? Date.now() + CONFIG.testSeconds * 1000 : Date.parse(CONFIG.openAt), off = 0, synced = false;
  const show = left => {
    const s = Math.max(0, Math.ceil(left / 1000)), d = Math.floor(s / 86400);
    $('wdBox').hidden = !d; $('wd').textContent = d;
    $('wh').textContent = two(Math.floor(s / 3600) % 24); $('wm').textContent = two(Math.floor(s / 60) % 60); $('ws').textContent = two(s % 60);
  };
  const tick = () => {
    const left = target - (Date.now() + off);
    if (left > 0 || !synced) { show(left); if (left > 0) $('wait').classList.add('on'); setTimeout(tick, left > 0 ? Math.min(250, left + 5) : 50); return; }
    const live = $('wait').classList.contains('on'), reveal = () => { $('wait').hidden = true; $('lock').hidden = false; stage = 'lock'; };
    show(0);
    if (!live) { reveal(); return; }                 // فتح الموقع بعد الموعد
    $('wait').classList.add('gone');
    if (!calm) for (const [x, y, n] of [[.5, .3, 220], [.2, .22, 90], [.8, .2, 90]]) burst(W * x, H * y, n, 420);
    setTimeout(reveal, calm ? 0 : 1100);
  };
  // ساعة السيرفر، باش ما يفتحش بدري لو ساعة الهاتف غلط
  const sync = skip || CONFIG.testSeconds ? Promise.resolve() : Promise.race([
    fetch(`${location.pathname}?t=${Date.now()}`, { method: 'HEAD', cache: 'no-store' }).then(r => {
      const d = Date.parse(r.headers.get('date')); if (d && Math.abs(d - Date.now()) > 5000) off = d - Date.now();
    }).catch(() => {}),
    new Promise(r => setTimeout(r, 2500)),
  ]);
  sync.then(() => { synced = true; });
  setTimeout(tick);
}

/* ───── القفل ───── */
let typed = '', busy = false;
$('slots').innerHTML = '<i>·</i>'.repeat(CODE.length);
for (const n of [`${start.day}`.length, `${start.day}${start.month}`.length]) $('slots').children[n - 1].classList.add('gap');  // فراغ بعد اليوم وبعد الشهر
const paint = () => [...$('slots').children].forEach((e, i) => { e.textContent = typed[i] ?? '·'; e.classList.toggle('on', i < typed.length); });
async function press(k) {
  if (busy) return;
  if (k === 'del') typed = typed.slice(0, -1); else typed += k;
  paint();
  if (typed.length < CODE.length) return;
  busy = true;
  if (typed === CODE) { startAudio(); open(); return; }
  $('slots').classList.add('bad'); $('lockHint').textContent = CONFIG.lockWrong;
  await new Promise(r => setTimeout(r, 650));
  typed = ''; paint(); $('slots').classList.remove('bad'); busy = false;
}
for (const k of ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del']) {
  const b = document.createElement(k ? 'button' : 'span');
  if (k === 'del') { b.setAttribute('aria-label', 'مسح'); b.innerHTML = '<svg viewBox="0 0 24 24"><path d="M9 6h11v12H9l-6-6zm4 4 4 4m0-4-4 4"/></svg>'; } else b.textContent = k;
  if (k) b.onclick = () => press(k);
  $('keys').append(b);
}
addEventListener('keydown', e => { if (stage !== 'lock' || $('lock').hidden) return; if (/^[0-9]$/.test(e.key)) press(e.key); else if (e.key === 'Backspace') press('del'); });

/* ───── مشهد الافتتاح ───── */
async function open() {
  await wait(350);
  $('lock').classList.add('open'); $('sound').hidden = false;
  document.querySelector('main').hidden = false; scrollTo(0, 0);
  loadSong();
  await wait(900); $('lock').hidden = true; stage = 'hero';
  await Promise.all([document.fonts.load('400 60px Ruqaa', '01 Jan'), wait(2000)]);
  if (!calm) {
    const b = $('date').getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2;
    await new Promise(r => launch(x, y, r, 1.5));
    sfx('boom'); formText($('date'), x, y); burst(x, y, 90, 420);
    await wait(3000);
  }
  $('hero').classList.add('shown');
  await wait(1700);
  $('hero').classList.add('ready'); document.body.classList.remove('locked');
  observe(); if (!calm) setTimeout(ambientShow, 1500);
}
function ambientShow() {                            // ألعاب نارية خفيفة في الخلفية
  if (!document.hidden && (stage === 'hero' || stage === 'counter')) {
    const x = W * (Math.random() < .5 ? rnd(.25, .1) : rnd(.92, .75)), y = H * rnd(.3, .12);
    launch(x, y, () => { burst(x, y, 70, rnd(190, 120)); sfx('boom', 1, .3); });
  }
  setTimeout(ambientShow, rnd(4200, 2200));
}
function observe() {
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -12% 0px' });
  document.querySelectorAll('.reveal').forEach(e => io.observe(e));
}

/* ───── العداد ───── */
const plural = (n, one, dual, few, many) => n === 1 ? one : n === 2 ? dual : n <= 10 ? `${n} ${few}` : `${n} ${many}`;
$('since').textContent = `${start.day}-${start.month}-${start.year}`; $('since').dir = 'ltr';
function count() {
  const now = new Date(), from = new Date(start.year, start.month - 1, start.day);
  // الأيام من التقويم حتى لا يؤثر التوقيت الصيفي
  const days = Math.max(0, Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(start.year, start.month - 1, start.day)) / 864e5));
  $('cd').textContent = days; $('cdl').textContent = days >= 3 && days <= 10 ? 'أيام' : 'يوم';
  $('ch').textContent = now.getHours(); $('cm').textContent = now.getMinutes(); $('cs').textContent = now.getSeconds();
  let m = (now.getFullYear() - start.year) * 12 + now.getMonth() - from.getMonth(), d = now.getDate() - start.day;
  if (d < 0) { m--; d += new Date(now.getFullYear(), now.getMonth(), 0).getDate(); }
  const y = Math.floor(m / 12); m %= 12;
  $('total').textContent = [y > 0 && plural(y, 'سنة', 'سنتين', 'سنوات', 'سنة'), m > 0 && plural(m, 'شهر', 'شهرين', 'شهور', 'شهر'), d > 0 && plural(d, 'يوم', 'يومين', 'أيام', 'يوم')].filter(Boolean).join(' و');
  setTimeout(count, 1000 - now.getMilliseconds() + 5);
}
count();

/* ───── الرسالة ───── */
for (const [cls, s] of [['lead', CONFIG.letterLead], ...CONFIG.letter.map(s => ['', s]), ['end', CONFIG.letterEnd]]) {
  if (!s) continue; const p = document.createElement('p'); p.className = `${cls} reveal`; p.textContent = s; $('paper').append(p);
}

/* ───── قلب النجوم ───── */
{
  const P = [[0, -44], [38, -78], [78, -70], [99, -32], [81, 14], [0, 90], [-81, 14], [-99, -32], [-78, -70], [-38, -78]];
  const box = $('heart'), NS = 'http://www.w3.org/2000/svg';
  let next = 0, turn = 0;
  $('fill').setAttribute('d', 'M' + P.join('L') + 'Z');
  const line = (a, b) => {
    const l = document.createElementNS(NS, 'line'), len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    [['x1', a[0]], ['y1', a[1]], ['x2', b[0]], ['y2', b[1]]].forEach(([k, v]) => l.setAttribute(k, v));
    l.style.strokeDasharray = len; l.style.strokeDashoffset = len; $('lines').append(l); l.getBoundingClientRect(); l.style.strokeDashoffset = 0;
  };
  const say = s => { const id = ++turn; $('phrase').classList.add('out'); setTimeout(() => { if (id === turn) { $('phrase').textContent = s; $('phrase').classList.remove('out'); } }, 300); };
  const els = P.map(([x, y], i) => {
    const b = document.createElement('button'); b.className = 'star'; b.setAttribute('aria-label', `نجمة ${i + 1}`); b.disabled = i > 0;
    b.style.left = (x + 110) / 2.2 + '%'; b.style.top = (y + 92) / 1.92 + '%';
    b.innerHTML = '<svg viewBox="-10 -10 20 20"><path d="M0-10Q1.2-1.2 10 0 1.2 1.2 0 10-1.2 1.2-10 0-1.2-1.2 0-10"/></svg>';
    b.onclick = () => tap(i); box.append(b); return b;
  });
  els[0].classList.add('next');
  function tap(i) {
    if (i > next) return;
    const r = els[i].getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    els.forEach(e => e.classList.remove('now')); els[i].classList.add('now', 'lit'); els[i].classList.remove('next');
    if (!calm) burst(x, y, 26, 110, .6);
    chime(i); say(CONFIG.stars[i] ?? '');
    if (i !== next) return;
    if (i) line(P[i - 1], P[i]);
    next++;
    if (next < P.length) { els[next].disabled = false; els[next].classList.add('next'); return; }
    setTimeout(() => {
      line(P[9], P[0]); box.classList.add('done'); $('starsHint').textContent = CONFIG.starsDone;
      const c = box.getBoundingClientRect();
      if (!calm) { burst(c.left + c.width / 2, c.top + c.height * .48, 170, 330); } sfx('boom', 1, .7);
    }, 700);
  }
}

/* ───── القمر ───── */
{
  const c = $('moon'), g = c.getContext('2d'), N = c.width, im = g.createImageData(N, N), h = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  const sm = k => k * k * (3 - 2 * k);
  const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = sm(x - i), v = sm(y - j); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; };
  const fbm = (x, y, o) => { let s = 0, a = .5; for (let k = 0; k < o; k++) { s += vn(x, y) * a; x = x * 2.03 + 7.3; y = y * 2.03 + 3.1; a *= .5; } return s; };
  const holes = Array.from({ length: 46 }, (_, i) => { const a = h(i, 1) * 6.283, r = Math.sqrt(h(i, 2)) * .92; return [Math.cos(a) * r, Math.sin(a) * r, .02 + h(i, 3) ** 3 * .1]; });
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N * 2 - 1, v = y / N * 2 - 1, d = u * u + v * v; if (d > 1) continue;
    const z = Math.sqrt(1 - d), sea = sm(cl((fbm(u * 1.9 + 5.2, v * 1.9 + 1.7, 5) - .36) * 4.2));
    let L = .5 + sea * .45 + (fbm(u * 9, v * 9, 3) - .44) * .3;
    for (const [a, b, r] of holes) { const e = Math.hypot(u - a, v - b) / r; if (e < 1.25) L += e < .85 ? -.06 + (u - a + v - b) / r * .07 : .07 * (1 - Math.abs(e - 1) * 4); }
    L *= .5 + .5 * Math.min(1, z * 1.35);
    const i = (y * N + x) * 4; im.data[i] = 240 * L; im.data[i + 1] = 176 * L; im.data[i + 2] = 168 * L; im.data[i + 3] = 255;
  }
  g.putImageData(im, 0, 0);
}

/* ───── الأغنية ───── */
let player = null, dragging = false, poke = 0;
const clock = s => { s = Math.floor(s || 0); return `${Math.floor(s / 60)}:${two(s % 60)}`; };
const link = `https://youtu.be/${CONFIG.youtubeId}`;
$('ytlink').href = link; $('songName').textContent = CONFIG.songName;
function setPlaying(on) {
  player.playing = on; $('song').classList.toggle('playing', on); $('play').setAttribute('aria-label', on ? 'إيقاف مؤقت' : 'تشغيل');
  if (on) { clearTimeout(poke); $('songHint').textContent = ''; } else $('songHint').textContent = CONFIG.songHint;
  padTo(on ? 0 : .09);
}
function songFailed() {                             // لو يوتيوب محجوب أو التضمين ممنوع
  clearTimeout(poke); if (player) setPlaying(false); player = null;
  $('video').hidden = true; $('ytlink').hidden = false; $('songHint').textContent = 'الأغنية ما اشتغلتش هنا، تقدر تفتحها من الزر';
}
function loadSong() {
  if (CONFIG.songFile) {
    $('video').hidden = true; const a = new Audio(CONFIG.songFile); a.preload = 'metadata';
    player = { play: () => a.play().catch(() => setPlaying(false)), pause: () => a.pause(), seek: s => { a.currentTime = s; }, time: () => a.currentTime, total: () => a.duration || 0, mute: m => { a.muted = m; } };
    a.onplay = () => setPlaying(true); a.onpause = a.onended = () => setPlaying(false); a.onerror = songFailed; return;
  }
  const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.onerror = songFailed; document.head.append(s);
  window.onYouTubeIframeAPIReady = () => {
    const y = new YT.Player('yt', {
      width: '100%', height: '100%', videoId: CONFIG.youtubeId, playerVars: { playsinline: 1, rel: 0, origin: location.origin },
      events: {
        onReady: () => {
          player = { play: () => y.playVideo(), pause: () => y.pauseVideo(), seek: n => y.seekTo(n, true), time: () => y.getCurrentTime(), total: () => y.getDuration(), mute: m => m ? y.mute() : y.unMute() };
          if (muted) player.mute(true);
          if (!CONFIG.songName) $('songName').textContent = y.getVideoData?.().title ?? '';
        },
        onStateChange: e => { if (!player) return; if (e.data === 1) setPlaying(true); else if (e.data === 2 || e.data === 0) setPlaying(false); },
        onError: songFailed,
      },
    });
  };
}
$('play').onclick = () => {
  if (!player) { if ($('ytlink').hidden) $('songHint').textContent = 'لحظة، الأغنية تتحمّل'; else $('ytlink').click(); return; }
  if (player.playing) { player.pause(); return; }
  player.play();
  clearTimeout(poke); poke = setTimeout(() => { if (!player?.playing) $('songHint').textContent = 'المس الفيديو تحت لتشغيلها'; }, 3000);
};
$('seek').oninput = () => { dragging = true; $('seek').style.setProperty('--p', $('seek').value / 10 + '%'); if (player) $('cur').textContent = clock($('seek').value / 1000 * player.total()); };
$('seek').onchange = () => { dragging = false; player?.seek($('seek').value / 1000 * player.total()); };
setInterval(() => {
  if (!player || dragging) return; const n = player.total(), t = player.time();
  $('cur').textContent = clock(t); $('dur').textContent = clock(n);
  if (n) { $('seek').value = t / n * 1000; $('seek').style.setProperty('--p', t / n * 100 + '%'); }
}, 250);

/* ───── الحلقة الرئيسية ───── */
function resize() {
  const b = $('galaxy').getBoundingClientRect(); if (b.width === W && b.height === H) return;
  W = b.width; H = b.height; DPR = Math.min(devicePixelRatio || 1, 2);
  $('sparks').width = W * DPR; $('sparks').height = H * DPR; sx.setTransform(DPR, 0, 0, DPR, 0, 0); galaxy.resize();
}
addEventListener('resize', resize); resize();
const sections = [...document.querySelectorAll('section')];
let last = performance.now(), sy = 0;
function frame(now) {
  const real = Math.max(.001, (now - last) / 1000), dt = Math.min(.05, real); last = now;
  if (!document.body.classList.contains('locked')) for (const s of sections) { const b = s.getBoundingClientRect(); if (b.top < innerHeight * .6 && b.bottom > innerHeight * .6) stage = s.id; }
  const dy = scrollY - sy; sy = scrollY;
  if (stage === 'counter' || stage === 'stars' || stage === 'song') view.y -= dy / H;   // تلتصق بالعنصر أثناء التمرير
  const to = stages[stage](), k = calm ? 1 : 1 - Math.exp(-dt * 2.6);
  for (const n in view) view[n] += (to[n] - view[n]) * k;
  const a = new Date(), sec = a.getSeconds() + a.getMilliseconds() / 1000; $('hand').setAttribute('transform', `rotate(${sec * 6})`);
  galaxy.draw(calm ? 20 : now / 1000); drawSparks(dt, Math.min(.25, real));
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
