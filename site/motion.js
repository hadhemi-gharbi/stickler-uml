// Everything that moves. Springs carry their speed, so any gesture can interrupt any other.
export const calm = matchMedia('(prefers-reduced-motion: reduce)');
const NS = 'http://www.w3.org/2000/svg';
const make = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); parent?.append(e); return e; };

// One loop for the page. A task returns false when it has settled and has nothing left to do.
const tasks = new Set();
let last = 0;
let frame = 0;
function loop(now) {
  const dt = Math.min(0.032, (now - last) / 1000 || 0.016);
  last = now;
  for (const t of [...tasks]) if (t(dt, now / 1000) === false) tasks.delete(t);
  frame = tasks.size ? requestAnimationFrame(loop) : 0;
}
export const run = (task) => { tasks.add(task); if (!frame) { last = performance.now(); frame = requestAnimationFrame(loop); } };
export const stop = (task) => tasks.delete(task);

// Runs a task only while its element is on screen.
export function whileVisible(el, task) {
  const seen = new IntersectionObserver(([e]) => (e.isIntersecting ? run(task) : stop(task)));
  seen.observe(el);
  return seen;
}

// ---- the stick figure ----
// Two arms (elbow, hand) and two legs (knee, foot), in a 220 x 300 frame. brow: tilt; mouth: smile or frown; eye: open or closed.
const STAND = { hx: 110, hy: 52, lx: 84, ly: 252, lfx: 60, lfy: 300, rx: 136, ry: 252, rfx: 160, rfy: 300, hip: 200 };
export const POSES = {
  cross: { ...STAND, ex: 48, ey: 150, ax: 92, ay: 182, fx: 166, fy: 146, bx: 200, by: 108, brow: 1, mouth: -9, eye: 1, hy: 54 },
  happy: { ...STAND, ex: 58, ey: 84, ax: 34, ay: 34, fx: 162, fy: 84, bx: 186, by: 34, brow: -0.35, mouth: 13, eye: 0 },
  think: { ...STAND, ex: 62, ey: 158, ax: 116, ay: 172, fx: 168, fy: 156, bx: 132, by: 100, brow: 0.35, mouth: -2, eye: 1, hx: 114 },
  hello: { ...STAND, ex: 74, ey: 160, ax: 62, ay: 204, fx: 164, fy: 96, bx: 184, by: 44, brow: -0.2, mouth: 10, eye: 1 },
};
export function stickman(svg, start = 'cross') {
  svg.replaceChildren();
  svg.setAttribute('viewBox', '0 0 220 300');
  const g = make('g', {}, svg);
  const limbs = ['legL', 'legR', 'body', 'armL', 'armR'].map(() => make('path', { class: 'limb' }, g));
  const head = make('g', {}, g);
  make('circle', { r: 42, class: 'face' }, head);
  const look = make('g', {}, head);
  const brows = [make('path', { class: 'trait' }, look), make('path', { class: 'trait' }, look)];
  const eyes = [make('ellipse', { rx: 5, class: 'eye' }, look), make('ellipse', { rx: 5, class: 'eye' }, look)];
  const smiles = [make('path', { class: 'trait' }, look), make('path', { class: 'trait' }, look)];
  const mouth = make('path', { class: 'trait' }, look);
  const now = { ...POSES[start], y: 0, gx: 0, gy: 0 };
  const goal = { ...now };
  const speed = Object.fromEntries(Object.keys(now).map((k) => [k, 0]));
  let blink = 2;
  let wave = false;
  let grab = null; // a point the right hand must follow
  let rect = null;
  const r1 = (n) => Math.round(n * 10) / 10;
  function draw() {
    const s = now;
    const y = Math.min(s.y, 0); // above the ground
    const squash = Math.max(s.y, 0);
    const down = squash * 0.6;
    const neck = [s.hx, s.hy + 44 + down];
    const chest = [110, 122 + down];
    const hip = [110, s.hip + squash];
    const pts = [[hip, [s.lx - squash, s.ly + squash * 0.5], [s.lfx, s.lfy]], [hip, [s.rx + squash, s.ry + squash * 0.5], [s.rfx, s.rfy]], [neck, chest, hip],
      [chest, [s.ex, s.ey + down], [s.ax, s.ay + down]], [chest, [s.fx, s.fy + down], [s.bx, s.by + (grab ? 0 : down)]]];
    pts.forEach((p, i) => limbs[i].setAttribute('d', `M${p.map((q) => q.map(r1).join(' ')).join('L')}`));
    g.setAttribute('transform', `translate(0 ${r1(y)})`);
    head.setAttribute('transform', `translate(${r1(s.hx)} ${r1(s.hy + down)})`);
    look.setAttribute('transform', `translate(${r1(s.gx)} ${r1(s.gy)})`);
    const t = s.brow * 7;
    brows[0].setAttribute('d', `M-25 ${r1(-15 - t * 0.6)}L-7 ${r1(-14 + t * 0.6)}`);
    brows[1].setAttribute('d', `M25 ${r1(-15 - t * 0.6)}L7 ${r1(-14 + t * 0.6)}`);
    const open = Math.max(0, Math.min(1, s.eye)) * (blink < 0.12 && blink > 0 ? 0.1 : 1);
    eyes.forEach((e, i) => { e.setAttribute('cx', i ? 13 : -13); e.setAttribute('ry', r1(5.5 * Math.max(open, 0.08))); e.style.opacity = s.eye > 0.35 ? 1 : 0; });
    smiles.forEach((e, i) => { const x = i ? 6 : -20; e.setAttribute('d', `M${x} 0q7 -9 14 0`); e.style.opacity = s.eye > 0.35 ? 0 : 1; });
    mouth.setAttribute('d', `M-15 ${r1(20 - s.mouth * 0.35)}Q0 ${r1(20 + s.mouth)} 15 ${r1(20 - s.mouth * 0.35)}`);
  }
  function step(dt, time) {
    blink -= dt;
    if (blink < 0) blink = 2.4 + Math.random() * 3;
    const target = { ...goal };
    if (wave) target.bx += Math.sin(time * 9) * 16;
    target.hy += Math.sin(time * 1.9) * 1.4; // breathing
    if (grab) { target.bx = grab[0]; target.by = grab[1]; target.fx = (110 + grab[0]) / 2 + 8; target.fy = (122 + grab[1]) / 2 + 22; }
    for (const k in now) {
      const stiff = k === 'y' ? 260 : k === 'gx' || k === 'gy' ? 130 : grab && (k === 'bx' || k === 'by') ? 900 : 190;
      const damp = k === 'y' ? 13 : k === 'gx' || k === 'gy' ? 18 : grab && (k === 'bx' || k === 'by') ? 50 : 15;
      speed[k] += ((target[k] - now[k]) * stiff - speed[k] * damp) * dt;
      now[k] += speed[k] * dt;
    }
    draw();
  }
  draw();
  if (!calm.matches) whileVisible(svg, step);
  const man = {
    pose(name) { wave = name === 'hello'; Object.assign(goal, POSES[name]); if (calm.matches) { Object.assign(now, goal); draw(); } },
    jump(v = 620) { if (!calm.matches) speed.y = -v; },
    look(x, y) { // eyes follow a point of the window
      rect = svg.getBoundingClientRect();
      const dx = x - rect.left - rect.width / 2;
      const dy = y - rect.top - rect.height * 0.17;
      const d = Math.hypot(dx, dy) || 1;
      const far = Math.min(1, d / 160);
      goal.gx = (dx / d) * 8 * far;
      goal.gy = (dy / d) * 6 * far;
    },
    hold(p) { grab = p; },
    hand: () => [now.bx, now.by + Math.min(now.y, 0)],
  };
  if (matchMedia('(pointer: fine)').matches && !calm.matches) addEventListener('pointermove', (e) => man.look(e.clientX, e.clientY), { passive: true });
  return man;
}

// ---- the thread: a chain of points held at both ends ----
export function rope(path, count = 18) {
  let p = null;
  const lay = (a, b) => { p = Array.from({ length: count }, (_, i) => { const t = i / (count - 1); const x = a[0] + (b[0] - a[0]) * t; const y = a[1] + (b[1] - a[1]) * t + Math.sin(t * Math.PI) * 30; return { x, y, ox: x, oy: y }; }); };
  return {
    step(a, b, slack) {
      if (!p) lay(a, b);
      const len = (Math.hypot(b[0] - a[0], b[1] - a[1]) * slack) / (count - 1);
      for (const q of p) { const vx = (q.x - q.ox) * 0.965; const vy = (q.y - q.oy) * 0.965; q.ox = q.x; q.oy = q.y; q.x += vx; q.y += vy + 0.42; }
      for (let n = 0; n < 14; n++) {
        [p[0].x, p[0].y] = a; [p[count - 1].x, p[count - 1].y] = b;
        for (let i = 0; i < count - 1; i++) { const u = p[i]; const v = p[i + 1]; const dx = v.x - u.x; const dy = v.y - u.y; const d = Math.hypot(dx, dy) || 1; const f = ((d - len) / d) / 2; u.x += dx * f; u.y += dy * f; v.x -= dx * f; v.y -= dy * f; }
      }
      [p[0].x, p[0].y] = a; [p[count - 1].x, p[count - 1].y] = b;
      let d = `M${p[0].x.toFixed(1)} ${p[0].y.toFixed(1)}`;
      for (let i = 1; i < count - 1; i++) d += `Q${p[i].x.toFixed(1)} ${p[i].y.toFixed(1)} ${((p[i].x + p[i + 1].x) / 2).toFixed(1)} ${((p[i].y + p[i + 1].y) / 2).toFixed(1)}`;
      path.setAttribute('d', `${d}L${b[0].toFixed(1)} ${b[1].toFixed(1)}`);
    },
    kick(vx, vy) { p?.forEach((q, i) => { const w = Math.sin((i / (count - 1)) * Math.PI); q.ox -= vx * w; q.oy -= vy * w; }); },
  };
}

// ---- a diagram that draws itself, top to bottom ----
export function drawDiagram(svg, total = 1100) {
  if (!svg || calm.matches) return;
  const box = svg.getBoundingClientRect();
  if (!box.height) return;
  const parts = [...svg.querySelectorAll('path,line,polygon,polyline,rect,ellipse,circle,text')].map((e) => [e, e.getBoundingClientRect().top]); // read first, write after
  const EASE = 'cubic-bezier(.77,0,.175,1)';
  for (const [e, top] of parts) {
    e.getAnimations().forEach((a) => a.cancel());
    const delay = Math.max(0, ((top - box.top) / box.height) * total);
    const dashed = /dasharray/.test(e.getAttribute('style') || '') || e.hasAttribute('stroke-dasharray');
    if (e.tagName === 'text') e.animate({ opacity: [0, 1], transform: ['translateY(5px)', 'none'] }, { duration: 320, delay: delay + 180, easing: 'cubic-bezier(.23,1,.32,1)', fill: 'backwards' });
    else if (dashed) e.animate({ opacity: [0, 1] }, { duration: 360, delay: delay + 120, fill: 'backwards' });
    else {
      e.setAttribute('pathLength', 1);
      e.animate({ strokeDasharray: ['1 1', '1 1'], strokeDashoffset: [1, 0] }, { duration: 560, delay, easing: EASE, fill: 'backwards' });
      e.animate({ fillOpacity: [0, 1] }, { duration: 300, delay: delay + 260, fill: 'backwards' });
    }
  }
}
export function onceSeen(el, fn) {
  if (calm.matches) return;
  const seen = new IntersectionObserver(([e]) => { if (e.isIntersecting) { seen.disconnect(); fn(); } }, { rootMargin: '0px 0px -12% 0px' });
  seen.observe(el);
}

// ---- the little walker: his place on the line is how far you have read ----
export function walker(svg, hero) {
  if (calm.matches) return;
  const back = make('g', { class: 'halo' }, svg);
  const front = make('g', {}, svg);
  const sets = [back, front].map((g) => ({ head: make('circle', { cx: 20, cy: 9, r: 6.5 }, g), p: make('path', {}, g) }));
  let x = 0;
  let prev = 0;
  let phase = 0;
  let stride = 0;
  let face = 1;
  let max = 1;
  let away = true;
  const size = new ResizeObserver(() => { max = document.documentElement.scrollHeight - innerHeight; run(step); });
  size.observe(document.body);
  new IntersectionObserver(([e]) => { away = e.isIntersecting; svg.classList.toggle('on', !away); run(step); }, { threshold: 0.25 }).observe(hero);
  function step(dt) {
    const w = innerWidth - 32;
    const goal = Math.min(1, Math.max(0, scrollY / (max || 1))) * w;
    x += (goal - x) * Math.min(1, dt * 7);
    const v = x - prev;
    prev = x;
    if (Math.abs(v) > 0.05) face = v > 0 ? 1 : -1;
    phase += Math.abs(v) * 0.2;
    stride += (Math.min(1, Math.abs(v) * 1.1) - stride) * Math.min(1, dt * 9);
    const home = goal > w * 0.985 && stride < 0.15;
    const s = Math.sin(phase) * stride;
    const c = Math.cos(phase) * stride;
    const bob = Math.abs(c) * 2.2;
    const leg = (k, l) => `M20 35L${20 + k * 7 + 2 * stride} ${43 - Math.max(0, l) * 4}L${20 + k * 12 - (stride < 0.1 ? 0 : 1)} ${53 - Math.max(0, l) * 6}`;
    const still = 1 - stride;
    const arms = home ? 'M20 22L9 15L7 4M20 22L31 15L33 4' : `M20 22L${20 - s * 9 - still * 6} 29L${20 - s * 12 - still * 3 + 3 * stride} 36M20 22L${20 + s * 9 + still * 6} 29L${20 + s * 12 + still * 3 + 3 * stride} 36`;
    const d = `M20 15.5V35${leg(s - still * 0.55, c)}${leg(-s + still * 0.55, -c)}${arms}`;
    sets.forEach((o) => { o.p.setAttribute('d', d); });
    svg.style.transform = `translate3d(${x.toFixed(1)}px,${(-bob).toFixed(1)}px,0) scaleX(${face})`;
    return Math.abs(goal - x) > 0.2 || stride > 0.01;
  }
  addEventListener('scroll', () => run(step), { passive: true });
}

// ---- back to top ----
export function backToTop(button) {
  const show = () => button.classList.toggle('on', scrollY > innerHeight * 0.8);
  addEventListener('scroll', show, { passive: true });
  show();
  button.addEventListener('click', () => {
    play(button.querySelector('svg'), { transform: ['none', 'translateY(-44px)', 'translateY(44px)', 'none'], offset: [0, 0.45, 0.46, 1] }, { duration: 460 });
    scrollTo({ top: 0, behavior: calm.matches ? 'auto' : 'smooth' });
    document.querySelector('.logo').focus({ preventScroll: true }); // the button is about to hide
  });
}
export function labelTop(button, lang) {
  button.ariaLabel = button.title = lang === 'fr' ? 'Remonter en haut' : 'Back to top';
}

// ---- components ----
const OUT = 'cubic-bezier(.23,1,.32,1)';
export const play = (el, frames, options, pseudo) => (el && !calm.matches ? el.animate(frames, { easing: OUT, fill: 'backwards', ...options, ...(pseudo && { pseudoElement: pseudo }) }) : null);

// The hover colour of a button spreads from where the pointer came in, and drains to where it leaves.
export function inkButtons() {
  const at = (e) => {
    const b = e.target.closest?.('.btn');
    if (!b || b.contains(e.relatedTarget)) return;
    const r = b.getBoundingClientRect();
    b.style.setProperty('--x', `${e.clientX - r.left}px`);
    b.style.setProperty('--y', `${e.clientY - r.top}px`);
  };
  document.addEventListener('pointerover', at, { passive: true });
  document.addEventListener('pointerout', at, { passive: true });
}

// One marker that slides to the chosen item, instead of one highlight per item.
export function slider(box, chosen, { pad = 0, line = false } = {}) {
  const mark = document.createElement('span');
  mark.className = 'mark';
  mark.setAttribute('aria-hidden', 'true');
  let placed = false;
  const place = (glide = true) => {
    const item = box.querySelector(chosen);
    if (mark.parentNode !== box) box.prepend(mark);
    if (!item) { mark.style.opacity = 0; placed = false; return; }
    const o = box.getBoundingClientRect();
    const old = mark.getBoundingClientRect();
    const r = item.getBoundingClientRect();
    const rect = (q) => ({ transform: `translate(${q.left - o.left - box.clientLeft + box.scrollLeft}px,${q.top - o.top - box.clientTop}px)`, width: `${q.width}px`, height: `${q.height}px` });
    const to = rect(line ? { left: r.left, top: r.bottom - 8, width: r.width, height: 3 } : { left: r.left - pad, top: r.top - pad, width: r.width + pad * 2, height: r.height + pad * 2 });
    const from = rect(old);
    mark.getAnimations().forEach((a) => a.cancel());
    Object.assign(mark.style, to, { opacity: 1 });
    if (glide && placed) play(mark, [from, to], { duration: 420, easing: 'cubic-bezier(.3,1.25,.4,1)' });
    placed = true;
  };
  new ResizeObserver(() => place(false)).observe(box);
  return place;
}

// "Copy" rolls away, a tick is drawn, then the word comes back.
export function rollLabel(button, text, tick) {
  button.style.minWidth = `${button.offsetWidth}px`;
  const s = document.createElement('span');
  s.textContent = text;
  if (tick) {
    s.insertAdjacentHTML('afterbegin', '<svg viewBox="0 0 14 14" aria-hidden="true"><path pathLength="1" d="M1.5 7.5l4 4 7-9"/></svg>');
    play(s.querySelector('path'), { strokeDasharray: ['1 1', '1 1'], strokeDashoffset: [1, 0] }, { duration: 320, delay: 120 });
    play(button.closest('.cmd'), { backgroundPosition: ['100% 0', '0% 0'] }, { duration: 700 });
  }
  button.replaceChildren(s);
  play(s, { transform: [`translateY(${tick ? 130 : -130}%)`, 'none'] }, { duration: 320 });
}

export function wave(flag) {
  play(flag, { transform: ['none', 'perspective(90px) rotateY(-26deg) skewY(5deg)', 'perspective(90px) rotateY(20deg) skewY(-4deg)', 'perspective(90px) rotateY(-10deg) skewY(2deg)', 'none'] }, { duration: 900, easing: 'ease-in-out' });
}
export function flags(box) {
  const place = slider(box, '[aria-pressed=true] svg', { pad: 5 });
  box.querySelectorAll('button').forEach((b) => {
    b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') wave(b.querySelector('svg')); });
    b.addEventListener('click', () => { requestAnimationFrame(() => place()); wave(b.querySelector('svg')); }); // once the choice is recorded
  });
  return place;
}

// Changing the language changes the length of the page: keep what is being read where it is.
export function holdPlace(change) {
  const zone = [...document.querySelectorAll('section')].find((s) => s.getBoundingClientRect().bottom > 120);
  const inside = zone && ([...zone.querySelectorAll('h2,h3,summary,li,.cmd,textarea')].find((e) => e.getBoundingClientRect().top > 80) ?? zone);
  const id = inside && [...zone.querySelectorAll(inside.tagName)].indexOf(inside);
  const before = inside?.getBoundingClientRect().top;
  change();
  if (!scrollY || !inside) return;
  const now = inside === zone ? zone : zone.querySelectorAll(inside.tagName)[id]; // lists may have been written again
  if (now) scrollBy({ top: now.getBoundingClientRect().top - before, behavior: 'instant' });
}

// The menu underlines the section being read.
export function sectionNav(nav) {
  const links = [...nav.querySelectorAll('a[href^="#"]')];
  const place = slider(nav, '[aria-current]', { line: true });
  const zones = links.map((a) => document.querySelector(a.getAttribute('href')));
  let now = -1;
  const look = () => {
    let i = -1;
    zones.forEach((z, k) => { const r = z.getBoundingClientRect(); if (r.top < innerHeight * 0.4 && r.bottom > innerHeight * 0.25) i = k; });
    if (i === now) return;
    now = i;
    links.forEach((a, k) => (k === i ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
    place();
  };
  addEventListener('scroll', look, { passive: true });
  look();
  return () => place(false);
}

// A rule: the line is drawn, the mistake is underlined in red pencil, the correction is ticked.
export function correct(card) {
  card.querySelectorAll('li').forEach((li, i) => {
    const t = i * 130;
    play(li, { transform: ['scaleX(0)', 'none'] }, { duration: 500, delay: t }, '::before');
    play(li.querySelector('s'), { clipPath: ['inset(0 100% 0 0)', 'inset(0)'] }, { duration: 420, delay: t + 260, easing: 'ease-in-out' }, '::after');
    const b = li.querySelector('b');
    play(b, { opacity: [0, 1], transform: ['translateX(-10px)', 'none'] }, { duration: 320, delay: t + 560 });
    li.querySelectorAll('path').forEach((p) => { p.setAttribute('pathLength', 1); play(p, { strokeDasharray: ['1 1', '1 1'], strokeDashoffset: [1, 0] }, { duration: 300, delay: t + (b?.contains(p) ? 680 : 200) }); });
  });
}

// Cards are dealt like sheets of paper.
export const deal = (cards) => cards.forEach((c, i) => play(c, { transform: [`translateY(70px) rotate(${i % 2 ? 4 : -4}deg)`, 'none'] }, { duration: 750, delay: i * 110 }));

// Code is written line by line.
export function writeCode(code) {
  code.innerHTML = code.innerHTML.split('\n').map((l) => `<span class="ln">${l || ' '}</span>`).join('\n');
  return () => code.querySelectorAll('.ln').forEach((l, i) => play(l, { clipPath: ['inset(0 100% 0 0)', 'inset(0 -5% 0 0)'] }, { duration: 380, delay: i * 60, easing: `steps(${Math.max(4, Math.min(24, l.textContent.trim().length))})` }));
}
