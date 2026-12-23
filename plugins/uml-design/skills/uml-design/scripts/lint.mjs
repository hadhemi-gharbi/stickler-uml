#!/usr/bin/env node
// Usage: node lint.mjs <file.puml | folder>...
// Checks the model, not the syntax: rules inside each diagram, then agreement between diagrams.
// Give it all the diagrams of one system together. No dependency. Exit code 1 if there are findings.
import fs from 'node:fs';
import path from 'node:path';
import { lint } from './lint-core.mjs';

const files = process.argv.slice(2).flatMap((p) => {
  if (!fs.existsSync(p)) { console.error(`Not found: ${p}`); process.exit(2); }
  return fs.statSync(p).isDirectory()
    ? fs.readdirSync(p).filter((f) => /\.(puml|plantuml)$/.test(f) && !f.startsWith('_')).sort().map((f) => path.join(p, f))
    : [p];
});
if (!files.length) { console.error('Usage: lint.mjs <file.puml | folder>...'); process.exit(2); }

const { diagrams, findings } = lint(files.map((file) => ({ file, text: fs.readFileSync(file, 'utf8') })));
const count = {};
for (const d of diagrams) count[d.kind] = (count[d.kind] ?? 0) + 1;
console.log(`Read ${diagrams.length} diagram(s): ${Object.entries(count).map(([k, v]) => `${v} ${k}`).join(', ')}`);
if (!findings.length) console.log('No finding.');
else console.log(findings.map((f) => `${f.file}:${f.line}: ${f.msg}`).join('\n') + `\n${findings.length} finding(s)`);
process.exit(findings.length ? 1 : 0);
