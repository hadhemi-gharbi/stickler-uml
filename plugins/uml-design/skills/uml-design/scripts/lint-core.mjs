// The model checker itself: no file access, so the command line and the website run the same code.
// lint([{ file, text }]) -> { diagrams: [{ file, line, kind }], findings: [{ file, line, msg }] }
export function lint(sources) {
  const findings = [];
  const add = (d, line, msg) => findings.push({ file: d.file, line, msg: restore(msg) });
  const unquote = (s) => (s ?? '').trim().replace(/^"(.*)"$/, '$1');
  const bare = (s) => unquote(s).replace(/<.*>$/, '').trim();

  // Accents are removed while analysing, so that names like Réservation are read whole,
  // and put back in the messages.
  const original = new Map();
  const plain = (s) => s.replace(/[\p{L}\p{M}\p{N}_]+/gu, (w) => {
    const p = w.normalize('NFD').replace(/\p{M}/gu, '');
    if (p !== w) original.set(p, w);
    return p;
  });
  const restore = (s) => s.replace(/[\p{L}\p{N}_]+/gu, (w) => original.get(w) ?? w);

  // ---------- reading ----------
  const diagrams = [];
  for (const { file, text } of sources) {
    let cur = null;
    let skip = null;
    text.split(/\r?\n/).forEach((rawLine, i) => {
      const l = plain(rawLine.trim());
      if (/^@startuml/.test(l)) { cur = { file, line: i + 1, lines: [] }; return; }
      if (/^@enduml/.test(l)) { if (cur) diagrams.push(cur); cur = null; skip = null; return; }
      if (!cur) return;
      if (skip) { if (skip.test(l)) skip = null; return; }
      if (l.startsWith("/'")) { if (!l.includes("'/")) skip = /'\//; return; }
      if (/^<style>/.test(l)) { skip = /<\/style>/; return; }
      if (/^(note|legend)\b/.test(l) && !/^note\b.*:/.test(l) && !/^note\s+"/.test(l)) { skip = /^end\s*(note|legend)/; return; }
      if (!l || l.startsWith("'") || /^(note|title|skinparam|hide|show|caption|header|footer)\b/.test(l)) return;
      cur.lines.push({ n: i + 1, t: l });
    });
  }

  const CLASS = /^(?:abstract\s+class|abstract|class|interface|enum|entity)\s+("[^"]+"|[\w.$]+(?:<[^>]*>)?)(?:\s+as\s+("[^"]+"|[\w.$]+))?/;
  const PART = /^(create\s+)?(participant|actor|boundary|control|entity|database|collections|queue)\s+("[^"]+"|\S+)(?:\s+as\s+("[^"]+"|\S+))?/;
  const NAME = '("[^"]+"|\\([^)]*\\)|:[^:]+:|\\[\\*\\]|\\[[^\\]]+\\]|[\\w.$]+)';
  const REL = new RegExp(`^${NAME}\\s*("[^"]*")?\\s*([<|*o#x+^}{.\\-\\[\\]\\w,=]*?[-.=]{1,}[>|*o#x+^}{.\\-\\[\\]\\w,=]*?)\\s*("[^"]*")?\\s*${NAME}\\s*(?::\\s*(.*))?$`);
  const MSG = /^("[^"]+"|[\w.$]+)\s*([<>ox\\/-]*-+(?:\[[^\]]*\])?[<>ox\\/-]*)\s*("[^"]+"|[\w.$]+)\s*(?:\+\+|--|\*\*|!!)*\s*(?::\s*(.*))?$/;

  function kind(d) {
    const has = (re) => d.lines.some((x) => re.test(x.t));
    if (has(/^(start|stop)$/) || has(/^:.*[;|]$/)) return 'activity';
    if (has(/^usecase\b/) || (has(/^\(.+\)/) || has(/[-.]>?\s*\(.+\)/)) && has(/^actor\b|^:[^:]+:/)) return 'usecase';
    if (has(/^(node|component|artifact|cloud)\b|^\[[^*\]]+\]/)) return 'component';
    if (has(/^\[\*\]|\[\*\]\s*(:|$)/) || has(/^state\s/)) return 'state';
    if (has(/^(participant|boundary|control|autonumber|activate)\b/) || (has(/^actor\b/) && has(MSG))) return 'sequence';
    if (has(CLASS)) return 'class';
    if (has(MSG) && !has(/<\|--|\*--|o--/)) return 'sequence';
    return 'other';
  }

  const classes = new Map(); // name -> { ops, parents, where, kind }
  for (const d of diagrams) {
    d.kind = kind(d);
    if (d.kind !== 'class') continue;
    d.names = new Map(); // alias or name -> name
    d.rels = [];
    let open = null;
    const member = (name, t) => {
      const m = t.replace(/\{[^}]*\}/g, '').match(/^[+\-#~]?\s*(?:[\w.<>[\]]+\s+)?([\w$]+)\s*\(/);
      if (m) classes.get(name).ops.add(m[1]);
    };
    const declare = (name, n, type) => {
      if (!classes.has(name)) classes.set(name, { ops: new Set(), parents: new Set(), where: `${d.file}:${n}`, file: d.file, line: n, type });
      else if (type) classes.get(name).type ??= type;
    };
    for (const { n, t } of d.lines) {
      if (open) { if (t === '}') open = null; else member(open, t); continue; }
      const c = t.match(CLASS);
      if (c) {
        const label = bare(c[1]);
        // "Long name" as Alias  /  Alias as "Long name": the word without spaces is the class name.
        const alias = c[2] ? bare(c[2]) : label;
        const name = /^"/.test(c[2] ?? '') ? label : (/\s/.test(label) ? alias : label);
        d.names.set(label, name);
        d.names.set(alias, name);
        declare(name, n, t.match(/^(abstract\s+class|\w+)/)[1]);
        const ext = t.match(/\bextends\s+([\w.$]+)/);
        if (ext) { classes.get(name).parents.add(bare(ext[1])); d.rels.push({ n, a: name, b: bare(ext[1]), arrow: '--|>' }); }
        if (/\{\s*$/.test(t)) open = name;
        else { const one = t.match(/\{(.*)\}\s*$/); if (one) member(name, one[1].trim()); }
        continue;
      }
      const r = t.match(REL);
      if (r) {
        const rel = { n, a: bare(r[1]), ma: r[2], arrow: r[3], mb: r[4], b: bare(r[5]) };
        d.rels.push(rel);
        continue;
      }
      const inline = t.match(/^([\w.$]+)\s*:\s*(.+)$/);
      if (inline) { declare(inline[1], n); d.names.set(inline[1], inline[1]); member(inline[1], inline[2]); }
    }
    for (const r of d.rels) {
      r.a = d.names.get(r.a) ?? r.a;
      r.b = d.names.get(r.b) ?? r.b;
      if (/^</.test(r.arrow) && r.arrow.includes('|')) { declare(r.b, r.n); classes.get(r.b).parents.add(r.a); }
      else if (/\|>$/.test(r.arrow)) { declare(r.a, r.n); classes.get(r.a).parents.add(r.b); }
    }
  }

  function ops(name, seen = new Set()) { // operations, inherited ones included
    if (seen.has(name) || !classes.has(name)) return new Set();
    seen.add(name);
    const c = classes.get(name);
    return new Set([...c.ops, ...[...c.parents].flatMap((p) => [...ops(p, seen)])]);
  }

  // ---------- rules inside one diagram ----------
  for (const d of diagrams) {
    const T = d.lines;
    if (d.kind === 'class') {
      const used = new Set(d.rels.flatMap((r) => [r.a, r.b]));
      for (const r of d.rels) {
        const structural = !r.arrow.includes('|') && !r.arrow.includes('.');
        if (!structural || r.a.startsWith('(') || r.b.startsWith('(')) continue;
        if (!r.ma || !r.mb) add(d, r.n, `association ${r.a} - ${r.b} has no multiplicity on ${!r.ma && !r.mb ? 'either end' : `the ${r.ma ? r.b : r.a} end`}`);
        const whole = r.arrow.startsWith('*') ? r.ma : /\*$/.test(r.arrow) ? r.mb : null;
        if (whole && !/^(1|0\.\.1)$/.test(unquote(whole).trim())) add(d, r.n, `composition ${r.a} - ${r.b}: a part belongs to one whole at most, so the diamond end must be 1 or 0..1`);
      }
      const names = new Set(d.names.values());
      if (names.size > 1) for (const c of names) if (!used.has(c)) add(d, classes.get(c)?.file === d.file ? classes.get(c).line : d.line, `class ${c} has no relation to anything`);
      if (names.size > 15) add(d, d.line, `${names.size} classes in one diagram: split it by package or by use case`);
    }
    if (d.kind === 'usecase') {
      const cases = new Map();
      const linked = new Set();
      for (const { n, t } of T) {
        const u = t.match(/^usecase\s+("[^"]+"|\([^)]*\)|\S+)(?:\s+as\s+(\S+))?/) ?? t.match(/^(\([^)]*\))(?:\s+as\s+(\S+))?$/);
        if (u) { cases.set(bare(u[2] ?? u[1]), { n, label: unquote(u[1]).replace(/^\((.*)\)$/, '$1') }); continue; }
        const r = t.match(REL);
        if (!r) continue;
        linked.add(bare(r[1])); linked.add(bare(r[5]));
        const st = (r[6] ?? '').match(/<<\s*(includes?|extends?)\s*>>/i)?.[1];
        if (st && !r[3].includes('.')) add(d, n, `<<${st}>> needs a dashed arrow (..>)`);
        if (st && /s$/.test(st)) add(d, n, `write <<${st.slice(0, -1)}>>, the UML keyword has no final s`);
        if (st && !/[<>]/.test(r[3])) add(d, n, `<<${st}>> needs an arrow head to show its direction`);
      }
      for (const [k, c] of cases) if (!linked.has(k)) add(d, c.n, `use case "${c.label}" is linked to no actor and no other use case`);
    }
    if (d.kind === 'state') {
      if (!T.some((x) => /^\[\*\]\s*-/.test(x.t))) add(d, d.line, 'no initial state ([*] --> ...)');
      const incoming = new Set();
      const seen = new Map();
      for (const { n, t } of T) {
        const s = t.match(/^state\s+(?:"[^"]+"\s+as\s+)?([\w.]+)(?:\s+as\s+([\w.]+))?/);
        if (s) seen.set(s[2] ?? s[1], seen.get(s[2] ?? s[1]) ?? n);
        const r = t.match(/^(\[\*\]|[\w.]+(?:\[H\*?\])?)\s*(-[-\w[\],#]*>)\s*(\[\*\]|[\w.]+(?:\[H\*?\])?)/);
        if (!r) continue;
        for (const x of [r[1], r[3]]) if (/^\w/.test(x) && !seen.has(x)) seen.set(x, n);
        if (r[1] !== r[3]) incoming.add(r[3]);
      }
      for (const [s, n] of seen) if (!incoming.has(s)) add(d, n, `state ${s} can never be reached (no transition leads to it)`);
    }
    if (d.kind === 'activity') {
      if (!T.some((x) => x.t === 'start')) add(d, d.line, 'no start node');
      if (!T.some((x) => /^(stop|end|kill|detach)$/.test(x.t))) add(d, d.line, 'no final node (stop or end)');
      for (const { n, t } of T) if (/^if\s*\(.*\)\s*then\s*$/.test(t)) add(d, n, 'the outgoing branch has no guard: write then (condition)');
    }
  }

  // ---------- agreement between diagrams ----------
  if (classes.size) {
    for (const d of diagrams.filter((x) => x.kind === 'sequence')) {
      const parts = new Map(); // alias -> class
      for (const { n, t } of d.lines) {
        const p = t.match(PART);
        if (p) {
          const label = /^"/.test(p[4] ?? '') ? unquote(p[4]) : unquote(p[3]);
          const alias = /^"/.test(p[4] ?? '') ? unquote(p[3]) : unquote(p[4] ?? p[3]);
          const typed = label.match(/^[\w ]*:\s*([\w.$]+)$/)?.[1]; // "o:Order" or ":Order"
          const cls = typed ?? (classes.has(label) ? label : null);
          parts.set(alias, cls);
          if (typed && !classes.has(typed)) add(d, n, `lifeline "${label}": class ${typed} is in no class diagram`);
          continue;
        }
        const m = t.match(MSG);
        if (!m || !m[4]) continue;
        const back = m[2].includes('<') && !m[2].includes('>');
        if (/--/.test(m[2].replace(/\[[^\]]*\]/, ''))) continue; // dashed = return
        const target = unquote(back ? m[1] : m[3]);
        const cls = parts.has(target) ? parts.get(target) : (classes.has(target) ? target : null);
        const op = m[4].match(/^(?:[\w.$ ]+=\s*)?([\w$]+)\s*\(/)?.[1];
        if (!cls || !classes.has(cls) || !op) continue;
        if (!ops(cls).has(op)) add(d, n, `message ${op}() is sent to ${cls}, but ${cls} has no operation ${op}() (${classes.get(cls).where})`);
      }
    }
  }

  return { diagrams: diagrams.map(({ file, line, kind }) => ({ file, line, kind })), findings };
}
