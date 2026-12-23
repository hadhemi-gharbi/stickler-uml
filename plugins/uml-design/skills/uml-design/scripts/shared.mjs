// Used by the command line and by the website.

// A file may hold several @startuml blocks. `open` is true when the last one is never closed.
export function splitBlocks(src) {
  const all = src.split('\n');
  const blocks = [];
  let start = -1;
  all.forEach((l, i) => {
    if (/^\s*@start\w+/.test(l)) start = i;
    if (/^\s*@end\w+/.test(l) && start >= 0) { blocks.push({ start, lines: all.slice(start, i + 1) }); start = -1; }
  });
  return { blocks, open: start >= 0 };
}

// The house style goes first, so that whatever the diagram sets itself wins.
export function withTheme(raw, theme) {
  const [first, ...rest] = raw.split('\n');
  if (!/^\s*@startuml/.test(first) || /^\s*!theme\b/m.test(raw)) return raw;
  return [first, theme, ...rest].join('\n');
}

// PlantUML draws its errors as an image: read the line and the message back from it.
const text = (s) => s.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
export function findError(svg) {
  const lines = [...svg.matchAll(/<text\b[^>]*>[\s\S]*?<\/text>/g)].map((m) => m[0]);
  const all = lines.map(text);
  const where = all.join('\n').match(/\[From [^\]]*\(line (\d+)\)/);
  const crash = all.find((l) => /An error has occured|PlantUML .* has crashed|Diagram not supported/i.test(l));
  if (!where && !crash) return null;
  const bad = lines.find((l) => l.includes('wavy underline'));
  const msg = lines.filter((l) => /fill="#FF0000"/i.test(l)).map(text).join(' ').trim();
  return { line: where ? Number(where[1]) : null, source: bad ? text(bad).trim() : '', msg: msg || crash || 'syntax error' };
}
