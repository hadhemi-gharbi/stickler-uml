// Builds the website and the install files into dist/.
// `--preview` leaves out what only works on the final address (downloads, marketplace).
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { buildSync } from 'esbuild';
import { strToU8, zipSync } from 'fflate';

const SITE = (process.env.SITE_URL ?? 'https://stickler-uml.froisse.workers.dev').replace(/\/$/, '');
const PREVIEW = process.argv.includes('--preview');
const NAME = 'uml-design';
const plugin = `plugins/${NAME}`;
const skill = `${plugin}/skills/${NAME}`;
const out = PREVIEW ? 'preview' : 'dist';
const read = (f) => readFileSync(f, 'utf8');
const json = (d) => `${JSON.stringify(d, null, 2)}\n`;
const sha256 = (d) => createHash('sha256').update(d).digest('hex');

rmSync(out, { recursive: true, force: true });
mkdirSync(`${out}/lib`, { recursive: true });
mkdirSync(`${out}/vendor`, { recursive: true });

// The site runs the same checker, theme and engine as the skill.
for (const f of ['lint-core.mjs', 'shared.mjs']) cpSync(`${skill}/scripts/${f}`, `${out}/lib/${f.replace('.mjs', '.js')}`);
writeFileSync(`${out}/lib/theme.js`, `export default ${JSON.stringify(read(`${skill}/assets/theme.puml`).trim())};\n`);
for (const f of ['plantuml.js', 'viz-global.js', 'LICENSE']) cpSync(`node_modules/@plantuml/core/${f}`, `${out}/vendor/${f === 'LICENSE' ? 'LICENSE.txt' : f}`);
for (const f of ['style.css', 'app.js', 'motion.js', 'viewer.js', 'fr.js', 'favicon.svg', 'design.js']) cpSync(`site/${f}`, `${out}/${f}`);

mkdirSync(`${out}/fonts`);
for (const [d, styles] of [['gabarito', ['normal']], ['hanken-grotesk', ['normal']], ['red-hat-mono', ['normal']], ['inter', ['normal', 'italic']]]) {
  for (const st of styles) cpSync(`node_modules/@fontsource-variable/${d}/files/${d}-latin-wght-${st}.woff2`, `${out}/fonts/${d}-latin-wght-${st}.woff2`);
}

// The paper animation (Crumple), loaded only when it is needed.
buildSync({ entryPoints: ['site/paper/index.ts'], bundle: true, minify: true, format: 'esm', target: 'es2022', outfile: `${out}/paper.js`, logLevel: 'warning' });

// The page
const svg = (n) => {
  const s = read(`site/diagrams/${n}.svg`).replace(/<\?plantuml-src[^?]*\?>/g, '');
  return s.replace('<svg ', `<svg role="img" aria-label="${n} diagram" `).replace(/id="/g, `id="${n}-`).replace(/url\(#/g, `url(#${n}-`);
};
const kinds = ['class', 'sequence', 'usecase', 'state', 'activity', 'component', 'deployment'];
const zipLine = PREVIEW
  ? '<span data-i="zipPreview">Download <strong>uml-design.zip</strong> (available once the site is online).</span>'
  : '<span data-i="zip">Download <a href="uml-design.zip" download>uml-design.zip</a>.</span>';
const head = PREVIEW ? '' : `<link rel="canonical" href="${SITE}/">
<meta property="og:type" content="website"><meta property="og:url" content="${SITE}/"><meta property="og:title" content="Stickler UML">
<meta property="og:description" content="A free skill for Claude that draws your UML diagrams and checks that they agree with each other.">
<meta property="og:image" content="${SITE}/og.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">`;
writeFileSync(`${out}/index.html`, read('site/index.html')
  .replace('<!--head-->', head)
  .replace('<!--diagrams-->', kinds.map((k, i) => `<div data-d="${k}"${i ? ' hidden' : ''}>${svg(k)}</div>`).join('\n'))
  .replace('<!--svg:django-->', svg('django'))
  .replace('<!--zip-->', zipLine)
  .replaceAll('{{SITE}}', SITE));

writeFileSync(`${out}/design.html`, read('site/design.html').replace('<!--svg:usecase-->', svg('usecase')));

if (!PREVIEW) {
  const mtime = new Date('2026-01-01T12:00:00'); // fixed date: same content, same fingerprint
  const files = readdirSync(skill, { recursive: true, withFileTypes: true }).filter((f) => f.isFile())
    .map((f) => `${f.parentPath}/${f.name}`.replaceAll('\\', '/')).sort()
    .map((p) => [p.slice(skill.length + 1), new Uint8Array(readFileSync(p))]);
  const under = (d) => files.map(([p, c]) => [`${d}/${p}`, c]);
  const zip = (entries) => zipSync(Object.fromEntries(entries), { mtime });
  const manifest = JSON.parse(read(`${plugin}/.claude-plugin/plugin.json`));

  writeFileSync(`${out}/${NAME}.zip`, zip(under(NAME))); // Claude app
  const archive = zip([['.claude-plugin/plugin.json', strToU8(json(manifest))], ...under(`skills/${NAME}`)]);
  writeFileSync(`${out}/plugin.zip`, archive); // Claude Code
  writeFileSync(`${out}/marketplace.json`, json({
    name: 'stickler-uml', owner: manifest.author, metadata: { description: manifest.description },
    plugins: [{ name: NAME, description: manifest.description, version: manifest.version, author: manifest.author, source: { source: 'archive', url: `${SITE}/plugin.zip`, sha256: sha256(archive) } }],
  }));
  const open = zip(files); // other agents
  mkdirSync(`${out}/.well-known/agent-skills`, { recursive: true });
  writeFileSync(`${out}/.well-known/agent-skills/${NAME}.zip`, open);
  writeFileSync(`${out}/.well-known/agent-skills/index.json`, json({
    $schema: 'https://schemas.agentskills.io/discovery/0.2.0/schema.json',
    skills: [{ name: NAME, type: 'archive', description: read(`${skill}/SKILL.md`).match(/^description: (.+)$/m)[1], url: `/.well-known/agent-skills/${NAME}.zip`, digest: `sha256:${sha256(open)}` }],
  }));
  for (const f of ['404.html', 'og.png']) cpSync(`site/${f}`, `${out}/${f}`);
  writeFileSync(`${out}/robots.txt`, `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
  writeFileSync(`${out}/sitemap.xml`, `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${SITE}/</loc></url><url><loc>${SITE}/design</loc></url></urlset>\n`);
  writeFileSync(`${out}/_headers`, `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Content-Security-Policy: default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; connect-src 'self' data: blob:; frame-ancestors 'none'; base-uri 'self'; form-action 'none'
/vendor/*
  Cache-Control: public, max-age=86400
/fonts/*
  Cache-Control: public, max-age=31536000, immutable
`);
}
console.log(`${out}/ is ready for ${SITE}`);
