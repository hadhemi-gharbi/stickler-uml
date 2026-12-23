import { backToTop, drawDiagram, flags, holdPlace, inkButtons, rollLabel, sectionNav, slider, labelTop, onceSeen, stickman } from './motion.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
let lang = 'en';
const L = (en, fr) => (lang === 'fr' ? fr : en);

// [token, text token, English name, French name, use, usage, large]
const C = [
  ['rose', 'ink', 'Powder rose', 'Rose poudré', 'Main ground', 'Fond principal', 1],
  ['ink', 'paper', 'Aubergine', 'Aubergine', 'Text, lines, workshop', 'Texte, traits, atelier', 1],
  ['champagne', 'ink', 'Champagne', 'Champagne', 'Notes, second ground', 'Notes, second fond', 1],
  ['green', 'paper', 'Emerald', 'Émeraude', 'It matches; focus', 'Ça concorde ; focus'],
  ['red', 'paper', 'Objection', 'Objection', 'It contradicts', 'Ça se contredit'],
  ['red-deep', 'rose', 'Deep red', 'Rouge profond', 'Red text on rose', 'Texte rouge sur rose'],
  ['gold', 'ink', 'Gold', 'Or', 'Actions on dark', 'Actions sur fond foncé'],
  ['soft', 'paper', 'Plum', 'Prune', 'Secondary text', 'Texte secondaire'],
  ['paper', 'ink', 'Paper', 'Papier', 'Sheets', 'Feuilles'],
];
const css = getComputedStyle(document.documentElement);
const hex = (t) => { const v = css.getPropertyValue(`--${t}`).trim(); return v.length === 4 ? `#${[...v.slice(1)].map((c) => c + c).join('')}` : v; };
const lum = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((a, c, i) => a + c * [0.2126, 0.7152, 0.0722][i], 0);
const ratio = (a, b) => { const [x, y] = [lum(hex(a)), lum(hex(b))].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

const EN = new Map($$('[data-fr]').map((e) => [e, e.textContent]));
function speak(to) {
  lang = to;
  document.documentElement.lang = to;
  labelTop($('#totop'), to);
  EN.forEach((en, e) => { e.textContent = to === 'fr' ? e.dataset.fr : en; });
  $$('[data-lang]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.lang === to));
  $('#sw').innerHTML = C.map(([t, on, en, fr, a, b, big]) => `<div${big ? ' class="big"' : ''} style="background:var(--${t});color:var(--${on})"><b>${L(en, fr)}</b><span class="mono">${hex(t)}</span><span>${L(a, b)}</span><span>${L('Contrast', 'Contraste')} ${ratio(t, on).toFixed(1).replace('.', L('.', ','))}</span></div>`).join('');
}
$$('[data-lang]').forEach((b) => b.addEventListener('click', () => { holdPlace(() => speak(b.dataset.lang)); try { localStorage.setItem('stickler-lang', b.dataset.lang); } catch { /* private window */ } }));
const markC = slider($('#choice'), '[aria-pressed=true]');
const markNav = sectionNav($('header nav'));
flags($('.lang'));
inkButtons();
$('#choice').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { $$('#choice button').forEach((x) => x.setAttribute('aria-pressed', x === b)); markC(); } });
$('#cp').addEventListener('click', async () => {
  const code = $('#cp').previousElementSibling;
  try { await navigator.clipboard.writeText(code.textContent); rollLabel($('#cp'), L('Copied', 'Copié'), true); } catch { getSelection().selectAllChildren(code); rollLabel($('#cp'), L('Selected', 'Sélectionné')); }
  setTimeout(() => rollLabel($('#cp'), L('Copy', 'Copier')), 1800);
});
let saved = null;
try { saved = localStorage.getItem('stickler-lang'); } catch { /* private window */ }
const asked = new URLSearchParams(location.search).get('lang'); // a link can choose: ?lang=fr
speak((asked ?? saved) === 'fr' ? 'fr' : 'en'); // English unless the visitor chose French

$$('[data-mood]').forEach((svg) => {
  const man = stickman(svg, svg.dataset.mood);
  man.pose(svg.dataset.mood);
  svg.style.cursor = 'pointer';
  svg.addEventListener('click', () => man.jump());
});
const sample = $('#motion svg');
$('#trace').addEventListener('click', () => drawDiagram(sample));
onceSeen(sample, () => drawDiagram(sample));
backToTop($('#totop'));
markNav(); markC(false);
