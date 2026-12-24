// Above each drawn diagram: enlarge it, or save it as PNG or SVG. Everything happens in the browser.
const $ = (s) => document.querySelector(s);
const ICONS = {
  grow: '<path d="M10 2h4v4M6 14H2v-4M14 2 9.5 6.5M2 14l4.5-4.5"/>',
  down: '<path d="M8 2v8M4.5 7 8 10.5 11.5 7M2.5 14h11"/>',
};
const NS = 'http://www.w3.org/2000/svg';
let french = () => false;

function button(icon, en, fr, act) {
  const b = document.createElement('button');
  b.type = 'button';
  b.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true">${ICONS[icon]}</svg><span></span>`;
  Object.assign(b.dataset, { en, fr });
  b.addEventListener('click', act);
  return b;
}
/** Writes every label of the tools in the current language. */
export function labelTools() {
  const to = french() ? 'fr' : 'en';
  document.querySelectorAll('[data-en]').forEach((b) => {
    const text = b.querySelector(':scope>span');
    if (text) text.innerHTML = b.dataset[to]; else b.setAttribute('aria-label', b.dataset[to]);
  });
}

// ---- saving ----
const natural = (svg) => { const v = svg.viewBox.baseVal; return { w: v.width, h: v.height }; };
const EDGE = 16; // white margin around a saved diagram
let faces;
const asData = async (url) => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(url);
  const blob = await r.blob();
  return new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = no; f.readAsDataURL(blob); });
};
// The file carries its own letters, so the text keeps its width on any computer.
const fonts = () => (faces ??= Promise.all(['normal', 'italic'].map(async (s) =>
  `@font-face{font-family:Inter;font-style:${s};font-weight:100 900;src:url(${await asData(`fonts/inter-latin-wght-${s}.woff2`)}) format("woff2")}`)).then((x) => x.join(''))
  .catch(() => { faces = undefined; return ''; }));

async function toFile(svg) {
  const copy = svg.cloneNode(true);
  const v = svg.viewBox.baseVal;
  const [x, y, w, h] = [v.x - EDGE, v.y - EDGE, v.width + 2 * EDGE, v.height + 2 * EDGE];
  copy.setAttribute('viewBox', `${x} ${y} ${w} ${h}`);
  copy.setAttribute('xmlns', NS);
  copy.setAttribute('width', w);
  copy.setAttribute('height', h);
  copy.style.width = copy.style.height = '';
  copy.querySelectorAll('[pathLength]').forEach((e) => e.removeAttribute('pathLength')); // left by the drawing animation
  const style = document.createElementNS(NS, 'style');
  style.textContent = await fonts();
  const sheet = document.createElementNS(NS, 'rect');
  for (const [k, n] of Object.entries({ x, y, width: w, height: h, fill: '#fff' })) sheet.setAttribute(k, n);
  copy.prepend(style, sheet);
  return new Blob([new XMLSerializer().serializeToString(copy)], { type: 'image/svg+xml' });
}
async function toPng(svg) {
  const [w, h] = Object.values(natural(svg)).map((n) => n + 2 * EDGE);
  const k = Math.min(3, 8000 / Math.max(w, h), Math.sqrt(16e6 / (w * h))); // sharp, within what phones accept
  const url = URL.createObjectURL(await toFile(svg));
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = Math.round(w * k);
    c.height = Math.round(h * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return await new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('png'))), 'image/png'));
  } finally { URL.revokeObjectURL(url); }
}
async function save(b, svg, name, type) {
  if (b.disabled) return;
  b.disabled = true;
  try {
    const url = URL.createObjectURL(await (type === 'png' ? toPng(svg) : toFile(svg)));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${name}.${type}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  } catch {
    b.querySelector('span').textContent = french() ? 'Échec, réessaie' : 'Failed, try again';
    setTimeout(labelTools, 2500);
  } finally { b.disabled = false; }
}
const saves = (get) => [['png', '<i>Download </i>PNG', '<i>Télécharger en </i>PNG'], ['svg', '<i>Download </i>SVG', '<i>Télécharger en </i>SVG']].map(([type, en, fr]) => {
  const b = button('down', en, fr, () => { const { svg, name } = get(); save(b, svg, name, type); });
  return b;
});

/** File name taken from the diagram's title, or from its @startuml name. */
export function fileName(lines) {
  const text = lines.map((l) => l.match(/^\s*title\s+(.+)$/i)?.[1]).find(Boolean) ?? lines[0]?.match(/@startuml\s+(.+)/)?.[1] ?? '';
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 60).replace(/^-|-$/g, '') || 'diagram';
}

/** A drawn diagram with its tools. */
export function framed(svg, name) {
  const f = document.createElement('figure');
  f.className = 'shot';
  const tools = document.createElement('div');
  tools.className = 'tools';
  const open = () => enlarge(svg, name);
  tools.append(button('grow', 'Enlarge', 'Agrandir', open), ...saves(() => ({ svg, name })));
  svg.addEventListener('click', open);
  f.append(tools, svg);
  return f;
}

// ---- the large view ----
const box = $('#zoom');
const pane = $('#zoomPane');
let now; // { svg, name, w, h }
let scale = 1;
function zoomTo(k, x = pane.clientWidth / 2, y = pane.clientHeight / 2) { // the point under the pointer stays put
  const to = Math.min(5, Math.max(0.1, k));
  const at = now.svg.getBoundingClientRect();
  const p = pane.getBoundingClientRect();
  const fx = (p.left + x - at.left) / at.width;
  const fy = (p.top + y - at.top) / at.height;
  scale = to;
  now.svg.style.width = `${now.w * to}px`;
  now.svg.style.height = `${now.h * to}px`;
  const then = now.svg.getBoundingClientRect();
  pane.scrollLeft += then.left + fx * then.width - p.left - x;
  pane.scrollTop += then.top + fy * then.height - p.top - y;
  $('#zoomPct').textContent = `${Math.round(to * 100)}%`;
}
const fit = () => zoomTo(Math.min(2, (pane.clientWidth - 48) / now.w, (pane.clientHeight - 48) / now.h));
function enlarge(svg, name) {
  const copy = svg.cloneNode(true);
  now = { svg: copy, name, ...natural(svg) };
  pane.replaceChildren(copy);
  box.showModal();
  zoomTo(Math.max(1, Math.min(1.6, (pane.clientWidth - 48) / now.w))); // always readable: what is too big scrolls
  pane.scrollTop = pane.scrollLeft = 0;
}
export function viewer(isFrench) {
  french = isFrench;
  $('#zoomSaves').append(...saves(() => now));
  $('#zoomIn').addEventListener('click', () => zoomTo(scale * 1.25));
  $('#zoomOut').addEventListener('click', () => zoomTo(scale / 1.25));
  $('#zoomFit').addEventListener('click', fit);
  $('#zoomShut').addEventListener('click', () => box.close());
  box.addEventListener('close', () => pane.replaceChildren());
  box.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey) return;
    if (e.key === '+' || e.key === '=') zoomTo(scale * 1.25);
    else if (e.key === '-') zoomTo(scale / 1.25);
    else if (e.key === '0') fit();
  });
  pane.addEventListener('wheel', (e) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    const p = pane.getBoundingClientRect();
    zoomTo(scale * Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) / 200), e.clientX - p.left, e.clientY - p.top);
  }, { passive: false });
  let from;
  pane.addEventListener('pointerdown', (e) => { // a finger already scrolls
    if (e.pointerType !== 'mouse' || e.button || e.target === pane && (e.offsetX > pane.clientWidth || e.offsetY > pane.clientHeight)) return;
    e.preventDefault();
    pane.focus({ preventScroll: true });
    pane.setPointerCapture(e.pointerId);
    from = { x: e.clientX + pane.scrollLeft, y: e.clientY + pane.scrollTop };
  });
  pane.addEventListener('pointermove', (e) => { if (from) { pane.scrollLeft = from.x - e.clientX; pane.scrollTop = from.y - e.clientY; } });
  pane.addEventListener('lostpointercapture', () => { from = null; });
}
