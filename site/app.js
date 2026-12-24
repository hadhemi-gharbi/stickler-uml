import { lint } from './lib/lint-core.js';
import { splitBlocks, withTheme, findError } from './lib/shared.js';
import theme from './lib/theme.js';
import FR from './fr.js';
import { backToTop, calm, correct, deal, drawDiagram, flags, holdPlace, inkButtons, labelTop, play, rollLabel, sectionNav, slider, writeCode, onceSeen, rope, run, stickman, walker, whileVisible } from './motion.js';
import { fileName, framed, labelTools, viewer } from './viewer.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
let lang = 'en';
const glue = (s) => s.replace(/ ([?!:;»])/g, '\u00a0$1').replace(/« /g, '«\u00a0'); // French marks never start a line
const L = (en, fr) => (lang === 'fr' ? glue(fr) : en);

// ---- the two diagrams that disagree ----
const stage = $('#stage');
const ops = ['#op1', '#op2', '#op3'].map($);
const call = $('#call');
const name = (i) => i.value.trim().replace(/[^\p{L}\p{N}_]/gu, '');
const man = stickman($('#man'));
const line = rope($('#thread path'));
const plug = $('#plug');

// The paper engine (Crumple) loads once the page is ready. Until then, the note simply fades.
let paper;
const loadPaper = () => (paper ??= import('./paper.js').catch(() => { paper = undefined; return null; }));
const BACK = [0.93, 0.85, 0.7];
let noteSheet;
if (document.readyState === 'complete') setTimeout(prepare, 1600); else addEventListener('load', () => setTimeout(prepare, 1600));
async function prepare() {
  const m = await loadPaper();
  if (!m || noteSheet) return;
  noteSheet = new m.Sheet($('#box'), $('#note'));
  void m.warmUp($('#note'));
  if (stage.classList.contains('ok')) { $('#note').style.visibility = ''; noteSheet.play(true, 'papier', BACK, () => $('#bin'), () => {}); }
}
function toss(away) {
  $('#note').inert = away;
  $('.fine').inert = !away;
  if (noteSheet) noteSheet.play(away, 'papier', BACK, () => $('#bin'), () => {});
  else $('#note').style.visibility = away ? 'hidden' : '';
}

let was = null;
function hero() {
  const wanted = name(call);
  const puml = `@startuml\nclass Order {\n${ops.map(name).filter(Boolean).map((n) => `+${n}()`).join('\n')}\n}\n@enduml\n` +
    `@startuml\nparticipant ":Order" as o\nparticipant "Checkout" as c\nc -> o : ${wanted}()\n@enduml`;
  const ok = !!wanted && !lint([{ file: 'x', text: puml }]).findings.length;
  stage.classList.toggle('ok', ok);
  if (ok) $('#fine').textContent = L(`${wanted}() exists on both sides. Now you agree with yourself.`, `${wanted}() existe des deux côtés. Te voilà d’accord avec toi-même.`);
  else {
    $('#say').textContent = wanted ? L(`The checkout asks Order to ${wanted}(), but Order has no operation ${wanted}().`, `Checkout demande ${wanted}() à Order, mais Order n’a pas d’opération ${wanted}().`)
      : L('The call has no name yet. What should Order do?', 'L’appel n’a pas encore de nom. Que doit faire Order ?');
    $('#fix').hidden = !wanted;
    $('#fix').textContent = L(`Add ${wanted}() to Order`, `Ajouter ${wanted}() à Order`);
  }
  $('#again').textContent = L('Break it again', 'Recasser');
  ops.forEach((o) => o.closest('.op').classList.toggle('hit', ok && name(o) === wanted));
  if (ok !== was) {
    if (was !== null) { toss(ok); $('#live').textContent = $(ok ? '#fine' : '#say').textContent; }
    man.pose(ok ? 'happy' : 'cross');
    if (ok) { man.jump(); line.kick(0, 14); } else if (was !== null) line.kick(6, -6);
    was = ok;
  }
  if (calm.matches) thread();
}

// The thread runs from the call to the hand that caught it, to the pointer, or to the operation.
let drag = null;
let end = null;
function thread() {
  const box = stage.getBoundingClientRect();
  const m = $('#man').getBoundingClientRect();
  const ask = $('#ask').getBoundingClientRect();
  const hit = $('.op.hit')?.getBoundingClientRect();
  const stacked = innerWidth <= 860;
  const from = [(stacked ? ask.right + 2 : ask.left) - box.left, ask.bottom - box.top - 1];
  const k = m.width / 220;
  const hand = man.hand();
  const goal = hit ? [hit.right - box.left, hit.top - box.top + hit.height / 2] : drag ?? [m.left - box.left + hand[0] * k, m.top - box.top + hand[1] * k];
  if (!end || calm.matches || drag) end = [...goal]; else { end[0] += (goal[0] - end[0]) * 0.24; end[1] += (goal[1] - end[1]) * 0.24; }
  plug.style.transform = `translate(${end[0]}px,${end[1]}px)`;
  if (calm.matches) $('#thread path').setAttribute('d', name(call) ? `M${from}L${end}` : '');
  else line.step(from, end, hit ? (stacked ? 1.03 : 1.015) : 1.16);
  $('#thread').style.visibility = name(call) ? '' : 'hidden';
}
if (!calm.matches) whileVisible(stage, thread);
new ResizeObserver(() => { if (calm.matches) thread(); }).observe(stage);

// Grab the loose end and plug it into the class.
plug.addEventListener('pointerdown', (e) => { if (drag) return; plug.setPointerCapture(e.pointerId); stage.classList.add('drag'); move(e); e.preventDefault(); });
function move(e) {
  const box = stage.getBoundingClientRect();
  const m = $('#man').getBoundingClientRect();
  const k = m.width / 220;
  drag = [e.clientX - box.left, e.clientY - box.top];
  const x = (e.clientX - m.left) / k;
  const y = (e.clientY - m.top) / k;
  const far = Math.hypot(x - 110, y - 122); // he reaches as far as his arm allows
  const reach = Math.min(1, 118 / (far || 1));
  man.hold([110 + (x - 110) * reach, 122 + (y - 122) * reach]);
  if (calm.matches) thread();
}
plug.addEventListener('pointermove', (e) => { if (drag) move(e); });
function release(e) {
  if (!drag) return;
  drag = null;
  man.hold(null);
  stage.classList.remove('drag');
  const c = $('.cls').getBoundingClientRect();
  if (e.type === 'pointerup' && e.clientX > c.left - 20 && e.clientX < c.right + 40 && e.clientY > c.top - 20 && e.clientY < c.bottom + 20) {
    const near = ops.map((o) => { const r = o.getBoundingClientRect(); return Math.abs(e.clientY - r.top - r.height / 2); });
    const i = near.indexOf(Math.min(...near));
    ops[near[i] < 60 ? i : 2].value = name(call);
  }
  hero();
  if (calm.matches) thread();
}
plug.addEventListener('pointerup', release);
plug.addEventListener('pointercancel', release);

[...ops, call].forEach((i) => i.addEventListener('input', () => { i.size = Math.max(3, i.value.length); hero(); }));
const fit = () => [...ops, call].forEach((i) => { i.size = Math.max(3, i.value.length); });
$('#fix').addEventListener('click', () => { ops[2].value = name(call); fit(); hero(); setTimeout(() => { if (stage.classList.contains('ok') && document.activeElement === document.body) $('#again').focus({ preventScroll: true }); }, 1300); });
$('#again').addEventListener('click', () => {
  ['pay', 'cancel', 'ship'].forEach((v, i) => { if (name(ops[i]) === name(call)) ops[i].value = v; });
  if (ops.some((o) => name(o) === name(call))) call.value = 'refund';
  fit(); hero(); $('#fix').focus({ preventScroll: true });
});

// ---- seven questions ----
const Q = [
  ['class', 'What do we store, and how is it linked?', 'Que retient-on, et avec quels liens ?', 'Class', 'Classes'],
  ['sequence', 'Who calls whom, and in what order?', 'Qui appelle qui, et dans quel ordre ?', 'Sequence', 'Séquence'],
  ['usecase', 'Who uses it, and what for?', 'Qui l’utilise, et pour quoi faire ?', 'Use case', 'Cas d’utilisation'],
  ['state', 'What can happen to an order?', 'Que peut-il arriver à une commande ?', 'State', 'États'],
  ['activity', 'Who does what, step by step?', 'Qui fait quoi, étape par étape ?', 'Activity', 'Activité'],
  ['component', 'Which parts talk to each other?', 'Quelles parties se parlent ?', 'Component', 'Composants'],
  ['deployment', 'What runs on which machine?', 'Qu’est-ce qui tourne sur quelle machine ?', 'Deployment', 'Déploiement'],
];
let shown = 0;
const markQ = slider($('#qs'), '[aria-selected=true]');
function gallery(labels) {
  if (!labels) $$('#qs button').forEach((b, i) => { b.setAttribute('aria-selected', i === shown); b.tabIndex = i === shown ? 0 : -1; });
  else $('#qs').innerHTML = Q.map((q, i) => `<button type="button" role="tab" id="q-${q[0]}" aria-controls="show" aria-selected="${i === shown}" tabindex="${i === shown ? 0 : -1}"><span>${L(q[1], q[2])}</span><span>${L(q[3], q[4])}</span></button>`).join('');
  $$('#show>div').forEach((d) => { d.hidden = d.dataset.d !== Q[shown][0]; });
  $('#show').setAttribute('aria-labelledby', `q-${Q[shown][0]}`);
  markQ(!labels);
}
const select = (i, keys) => { shown = (i + Q.length) % Q.length; gallery(); $$('#qs button')[shown].focus({ preventScroll: true }); if (!keys) drawDiagram($('#show>div:not([hidden]) svg')); };
$('#qs').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) select($$('#qs button').indexOf(b)); });
$('#qs').addEventListener('keydown', (e) => {
  const to = { ArrowDown: shown + 1, ArrowUp: shown - 1, Home: 0, End: Q.length - 1 }[e.key];
  if (to !== undefined) { e.preventDefault(); select(to, true); }
});

// ---- rules: [English, French, wrong, right] ----
const R = [
  ['Between two diagrams', 'Entre deux diagrammes', [
    ['A call to an operation the class does not have', 'Un appel à une opération que la classe n’a pas', 'ui -> order : refund()', '+ refund() in Order'],
    ['An object whose class exists nowhere', 'Un objet dont la classe n’existe nulle part', 'participant ":Ghost"', 'class Ghost']]],
  ['Classes', 'Classes', [
    ['A link with no multiplicity', 'Un lien sans multiplicité', 'Customer -- Order', 'Customer "1" -- "0..*" Order'],
    ['A part that belongs to several wholes', 'Une partie qui appartient à plusieurs touts', 'Order "2" *-- "1..*" Line', 'Order "1" *-- "1..*" Line'],
    ['A class linked to nothing', 'Une classe reliée à rien'],
    ['More than 15 classes on one page', 'Plus de 15 classes sur une page']]],
  ['Use cases', 'Cas d’utilisation', [
    ['A solid arrow for include or extend', 'Une flèche pleine pour include ou extend', 'A --> B : <<include>>', 'A ..> B : <<include>>'],
    ['An arrow that shows no direction', 'Une flèche sans direction', 'A .. B : <<extend>>', 'A ..> B : <<extend>>'],
    ['A keyword with a final s', 'Un mot-clé avec un s final', '<<includes>>', '<<include>>'],
    ['A use case nobody uses', 'Un cas que personne n’utilise']]],
  ['States', 'États', [
    ['A life with no beginning', 'Une vie sans début', '', '[*] --> Draft'],
    ['A state nothing leads to', 'Un état où rien ne mène']]],
  ['Activities', 'Activités', [
    ['No starting point', 'Pas de point de départ', '', 'start'],
    ['No end', 'Pas de fin', '', 'stop'],
    ['A decision whose branch says nothing', 'Une décision dont la branche ne dit rien', 'if (Paid?) then', 'if (Paid?) then (yes)']]],
];
const NO = '<svg viewBox="0 0 14 14" role="img" aria-label="no"><path d="M2 2l10 10M12 2L2 12"/></svg>';
const YES = '<svg viewBox="0 0 14 14" role="img" aria-label="yes"><path d="M1.5 7.5l4 4 7-9"/></svg>';
const seenRules = new Set();
const rules = () => {
  $('#sets').innerHTML = R.map(([en, fr, list], i) => `<div${i ? '' : ' class="main"'}><h3>${L(en, fr)}</h3><ul>${list.map(([a, b, bad, good]) =>
    `<li>${L(a, b)}${good ? `<code>${bad ? `<s>${NO}${esc(bad)}</s><br>` : ''}<b>${YES}${esc(good)}</b></code>` : ''}</li>`).join('')}</ul></div>`).join('');
  $$('#sets>div').forEach((c, i) => { if (!seenRules.has(i)) onceSeen(c, () => { seenRules.add(i); correct(c); }); });
};

// ---- workshop ----
const S = {
  shop: `@startuml
title Shop
class Customer {
  - name : String
}
class Order {
  - status : String
  + pay() : void
  + cancel() : void
}
class Voucher {
  - code : String
}
Customer "1" -- "0..*" Order : places >
@enduml

@startuml
title Get a refund
actor Customer as c
participant ":Checkout" as ui
participant ":Order" as o
c -> ui : ask for a refund
ui -> o : refund()
o --> ui : done
ui --> c : confirmation
@enduml
`,
  loan: `@startuml
title Life of a loan
hide empty description
[*] --> Requested
Requested --> Lent : pick up
Requested --> Cancelled : [3 days later]
Lent --> Returned : bring back
Late --> Returned : bring back / fine
Returned --> [*]
Cancelled --> [*]
@enduml
`,
  uses: `@startuml
title Library
left to right direction
actor Reader as r
actor Librarian as l
rectangle Library {
  usecase "Borrow a book" as borrow
  usecase "Sign in" as signin
  usecase "Extend a loan" as extend
  usecase "Buy new books" as buy
}
r -- borrow
r -- extend
borrow --> signin : <<includes>>
l -- signin
@enduml
`,
};
const src = $('#src');
const board = $('#board');
function check() {
  const { diagrams, findings } = lint([{ file: '', text: src.value }]);
  slips.forEach((s) => s.sheet?.destroy());
  slips = [];
  const list = findings.filter((f) => !kept.has(f.msg));
  count = { none: !diagrams.length, n: list.length };
  $('#undo').hidden = true;
  let fresh = 0;
  title();
  $('#vL').replaceChildren(...list.map((f) => {
    const li = document.createElement('li');
    li.innerHTML = '<div class="wrap"><div style="position:relative"><div class="slip"><button type="button" class="at"><span class="mono"></span><span></span></button><button type="button" class="keep"></button></div></div></div>';
    const [at, keep] = li.querySelectorAll('button');
    at.children[0].textContent = L(`line ${f.line}`, `ligne ${f.line}`);
    at.children[1].textContent = f.msg.replace(/ \(:(\d+)\)$/, ' (see line $1)');
    keep.textContent = L('Keep mine', 'Je garde');
    keep.setAttribute('aria-label', `${keep.textContent}, ${at.children[0].textContent}`);
    at.addEventListener('click', () => {
      const lines = src.value.split('\n');
      const start = lines.slice(0, f.line - 1).reduce((a, l) => a + l.length + 1, 0);
      src.focus();
      src.setSelectionRange(start, start + lines[f.line - 1].length);
      src.scrollTop = Math.max(0, (f.line - 6) * 24);
    });
    keep.addEventListener('click', () => throwAway(li, f));
    if (!known.has(f.msg)) play(li, { transform: ['translateX(-34px) rotate(-1.2deg)', 'none'], opacity: [0, 1] }, { duration: 420, delay: 70 * fresh++ }); // only what is new moves
    return li;
  }));
  known = new Set(list.map((f) => f.msg));
}
// "Keep mine" throws the objection in the bin; Undo brings back the last one.
const kept = new Set();
let slips = [];
let count = { none: true, n: 0 };
let shownCount = -1;
let known = new Set();
function title() {
  const n = count.n;
  $('#vH').textContent = count.none ? L('Nothing to check yet. A diagram goes between @startuml and @enduml.', 'Rien à vérifier. Un diagramme s’écrit entre @startuml et @enduml.')
    : !n ? L('No objection. He is almost disappointed.', 'Rien à redire. Il est presque déçu.') : `${n} objection${n > 1 ? 's' : ''}`;
  if (count.n !== shownCount) { shownCount = count.n; play($('#vH'), { transform: ['translateY(-9px)', 'none'], opacity: [0.2, 1] }, { duration: 320 }); }
  $('#undo').textContent = L('Undo', 'Annuler');
}
async function throwAway(li, f) {
  const inner = li.querySelector('.slip');
  if (inner.inert) return;
  inner.inert = true;
  kept.add(f.msg);
  count.n -= 1;
  title();
  $('#undo').hidden = false;
  $('#undo').focus({ preventScroll: true });
  const m = await loadPaper();
  const slip = { li, f, inner, sheet: m && new m.Sheet(inner.parentElement, inner) };
  slips.push(slip);
  if (slip.sheet) slip.sheet.play(true, 'papier', [0.96, 0.9, 0.9], () => $('#bin2'), (gone) => li.classList.toggle('gone', gone));
  else li.classList.add('gone');
}
$('#undo').addEventListener('click', () => {
  const slip = slips.pop();
  if (!slip) return;
  kept.delete(slip.f.msg);
  count.n += 1;
  title();
  slip.li.classList.remove('gone');
  slip.inner.inert = false;
  slip.sheet?.play(false, 'papier', [0.96, 0.9, 0.9], () => $('#bin2'), () => slip.sheet.destroy());
  $('#undo').hidden = !slips.length;
  if (!slips.length) slip.inner.querySelector('.keep').focus({ preventScroll: true });
});
let engine;
const load = () => (engine ??= (async () => {
  await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'vendor/viz-global.js'; s.onload = ok; s.onerror = () => no(new Error('viz')); document.head.append(s); });
  await Promise.all(['400 13px Inter', '700 13px Inter', 'italic 400 13px Inter'].map((f) => document.fonts.load(f))).catch(() => {});
  return import('./vendor/plantuml.js');
})().catch((e) => { engine = undefined; throw e; }));
const say = (t) => { const p = document.createElement('p'); p.textContent = t; return p; };
function safe(svg) { // only shapes and text: no script, no link, no handler
  const el = new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement;
  el.querySelectorAll('script,foreignObject').forEach((x) => x.remove());
  [el, ...el.querySelectorAll('*')].forEach((x) => [...x.attributes].forEach((a) => { if (/^on|href$/i.test(a.name)) x.removeAttributeNode(a); }));
  return document.importNode(el, true);
}
viewer(() => lang === 'fr');
let turn = 0;
let live = false;
async function draw(e) {
  const mine = ++turn;
  const { blocks, open } = splitBlocks(src.value);
  if (!live) board.replaceChildren(say(L('Loading the engine…', 'Chargement du moteur…')));
  try {
    const { renderToString } = await load();
    live = true;
    const toSvg = (t) => new Promise((ok, no) => renderToString(t.split('\n'), ok, (e) => no(new Error(e))));
    const out = [];
    for (const b of blocks) {
      const raw = b.lines.join('\n');
      let svg = await toSvg(withTheme(raw, theme));
      if (findError(svg)) {
        const e = findError(await toSvg(raw)) ?? { line: 1 };
        out.push(say(L(`Line ${b.start + e.line} is not valid PlantUML${e.source ? `: ${e.source}` : ''}`, `La ligne ${b.start + e.line} n’est pas du PlantUML valide${e.source ? ` : ${e.source}` : ''}`)));
      } else out.push(framed(safe(svg), fileName(b.lines)));
    }
    if (mine !== turn) return;
    if (!blocks.length || open) out.push(say(L('A diagram goes between @startuml and @enduml.', 'Un diagramme s’écrit entre @startuml et @enduml.')));
    board.replaceChildren(...out);
    labelTools();
    if (e) board.querySelectorAll('.shot>svg').forEach((s) => drawDiagram(s, 900));
  } catch {
    if (mine === turn) board.replaceChildren(say(L('The drawing engine could not load. Check your connection and press “Draw it” again. The checker still works.', 'Le moteur de dessin n’a pas pu se charger. Vérifie ta connexion et appuie encore sur « Dessiner ». Le vérificateur, lui, marche toujours.')));
  }
}
let wait;
src.addEventListener('input', () => { check(); clearTimeout(wait); if (live) wait = setTimeout(() => draw(), 450); $$('#samples [data-s]').forEach((x) => x.setAttribute('aria-pressed', 'false')); markS(); });
const markS = slider($('#samples'), '[aria-pressed=true]');
$('#draw').addEventListener('click', draw);
$('#samples').addEventListener('click', (e) => {
  const b = e.target.closest('[data-s]');
  if (!b) return;
  $$('#samples [data-s]').forEach((x) => x.setAttribute('aria-pressed', x === b));
  markS();
  src.value = S[b.dataset.s];
  src.scrollTop = 0;
  kept.clear();
  check();
  if (live) draw(e);
});
src.value = S.shop;

// ---- copy ----
const back = new Map();
document.addEventListener('click', async (e) => {
  const b = e.target.closest('.copy');
  if (!b) return;
  const code = b.parentElement.querySelector('code');
  try { await navigator.clipboard.writeText(code.textContent); rollLabel(b, L('Copied', 'Copié'), true); } catch {
    getSelection().selectAllChildren(code);
    rollLabel(b, L('Selected', 'Sélectionné'));
  }
  clearTimeout(back.get(b));
  back.set(b, setTimeout(() => rollLabel(b, L('Copy', 'Copier')), 1800));
});

// ---- language ----
const write = writeCode($('.duo pre code'));
const markNav = sectionNav($('header nav'));
flags($('.lang'));
const EN = Object.fromEntries($$('[data-i]').map((e) => [e.dataset.i, e.innerHTML]));
function words() { // each word of the title rises in turn
  const h = $('h1');
  h.innerHTML = h.textContent.split(' ').map((w, i) => `<span class="w" style="--n:${i}"><span>${esc(w)}</span></span>`).join(' ');
}
function speak(to) {
  lang = to;
  document.documentElement.lang = to;
  $$('[data-i]').forEach((e) => { e.innerHTML = to === 'fr' && FR[e.dataset.i] ? glue(FR[e.dataset.i]) : EN[e.dataset.i]; });
  $$('[data-lang]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.lang === to));
  words();
  labelTop($('#totop'), to);
  labelTools();
  gallery(true); rules(); check(); was = null; hero(); markS(false); markNav();
}
$$('[data-lang]').forEach((b) => b.addEventListener('click', () => { holdPlace(() => speak(b.dataset.lang)); try { localStorage.setItem('stickler-lang', b.dataset.lang); } catch { /* private window */ } }));
let saved = null;
try { saved = localStorage.getItem('stickler-lang'); } catch { /* private window */ }
const asked = new URLSearchParams(location.search).get('lang'); // a link can choose: ?lang=fr
speak((asked ?? saved) === 'fr' ? 'fr' : 'en'); // English unless the visitor chose French
onceSeen($('#show'), () => drawDiagram($('#show>div:not([hidden]) svg')));
onceSeen($('.duo'), () => { write(); drawDiagram($('.duo figure svg'), 1500); });
onceSeen($('.ways'), () => deal($$('.way')));
inkButtons();

// He thinks beside the questions, and greets whoever opens one.
const sage = stickman($('#sage'), 'think');
let greet;
$$('#answers details').forEach((d) => d.addEventListener('toggle', () => { if (!d.open || !heard) return; sage.pose('hello'); clearTimeout(greet); greet = setTimeout(() => sage.pose('think'), 1700); }));
let heard = false;
setTimeout(() => { heard = true; }, 600);
$('#sage').addEventListener('click', () => sage.jump());
walker($('#walker'), $('.hero'));
backToTop($('#totop'));
