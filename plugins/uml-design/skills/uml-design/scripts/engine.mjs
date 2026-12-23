// Runs the official PlantUML engine (@plantuml/core, JavaScript build) in plain Node.
// The engine expects a browser, so this file supplies the few browser features it uses:
// an XML DOM and text measurement. No Java, no browser, no remote rendering server.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const here = import.meta.dirname;

// Dependencies go to a cache folder, never into the user's project or the skill folder
// (which may be read-only).
function ensureDeps() {
  const pkg = fs.readFileSync(path.join(here, 'package.json'), 'utf8');
  const hash = createHash('sha256').update(pkg).digest('hex').slice(0, 10);
  const root = process.env.UML_DESIGN_CACHE || path.join(os.homedir(), '.cache', 'uml-design');
  const dir = path.join(root, hash);
  const done = path.join(dir, '.installed');
  if (!fs.existsSync(done)) {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'package.json'), pkg);
    console.error('First run: installing the drawing engine (once)...');
    const win = process.platform === 'win32';
    try {
      execFileSync(win ? 'npm.cmd' : 'npm',
        ['install', '--omit=dev', '--ignore-scripts', '--no-audit', '--no-fund', '--loglevel=error'],
        { cwd: dir, stdio: ['ignore', 'ignore', 'inherit'], shell: win });
    } catch {
      console.error('Could not install the engine from npm. The .puml files are still valid: ' +
        'any PlantUML tool can draw them.');
      process.exit(3);
    }
    fs.writeFileSync(done, '');
  }
  return dir;
}

const deps = ensureDeps();
const require = createRequire(path.join(deps, 'index.js'));
const { createCanvas, GlobalFonts } = require('@napi-rs/canvas');
const { DOMImplementation, DOMParser, XMLSerializer } = require('@xmldom/xmldom');
const { Resvg } = require('@resvg/resvg-js');

const fontRoot = path.join(deps, 'node_modules', '@expo-google-fonts', 'inter');
const fontFiles = ['400Regular', '400Regular_Italic', '600SemiBold', '700Bold', '700Bold_Italic']
  .map((n) => path.join(fontRoot, n, `Inter_${n}.ttf`));
for (const f of fontFiles) GlobalFonts.registerFromPath(f, 'Inter');

const ctx = createCanvas(8, 8).getContext('2d');
const doc = new DOMImplementation().createDocument('http://www.w3.org/1999/xhtml', 'html', null);
const body = doc.createElement('body');
doc.documentElement.appendChild(body);
const proto = Object.getPrototypeOf(body);
Object.defineProperty(proto, 'style', { get() { return (this._style ??= {}); } });
// Line height comes from the font size, not from the ink of each string: otherwise "no" and
// "Type" get different heights and the lines of a box are unevenly spaced.
const ASCENT = 0.97;
const DESCENT = 0.24;
const sizeOf = (font) => parseFloat(/([\d.]+)px/.exec(font)?.[1] ?? '12');
proto.getBBox = function () {
  const a = (n) => this.getAttribute(n) || '';
  const size = parseFloat(a('font-size')) || 12;
  ctx.font = `${a('font-style')} ${a('font-weight')} ${size}px ${a('font-family') || 'sans-serif'}`.trim();
  return { x: 0, y: -ASCENT * size, width: ctx.measureText(this.textContent || '').width, height: (ASCENT + DESCENT) * size };
};
const measuringCanvas = {
  getContext: () => ({
    set font(f) { ctx.font = f; this.size = sizeOf(f); },
    measureText(t) {
      return {
        width: ctx.measureText(t).width,
        actualBoundingBoxAscent: ASCENT * this.size, actualBoundingBoxDescent: DESCENT * this.size,
      };
    },
  }),
};
const createElement = doc.createElement.bind(doc);
doc.createElement = (t) => (t === 'canvas' ? measuringCanvas : createElement(t));
Object.defineProperty(doc, 'body', { value: body });
Object.defineProperty(doc, 'head', { value: body });

const core = path.join(deps, 'node_modules', '@plantuml', 'core');
const vizFile = path.join(core, 'viz-global.js');
const viz = { exports: {} };
new Function('module', 'exports', 'require', '__filename', fs.readFileSync(vizFile, 'utf8'))(
  viz, viz.exports, require, vizFile);
Object.assign(globalThis, { DOMParser, XMLSerializer, PLANTUML_VIZ: viz.exports, document: doc, window: globalThis });

// !include: local files only, and only below the folder the command was started from.
let includeBase = process.cwd();
const root = fs.realpathSync(process.cwd());
globalThis.PLANTUML_FILE_LOADER = (p, from, ok, err) => {
  try {
    const f = fs.realpathSync(path.resolve(from === null ? includeBase : path.dirname(from), p));
    if (path.relative(root, f).startsWith('..') || path.isAbsolute(path.relative(root, f))) {
      return err(`!include outside the working folder: ${p}`);
    }
    ok(f, fs.readFileSync(f, 'utf8'));
  } catch (e) { err(`!include not readable: ${p} (${e.code || e.message})`); }
};

const { renderToString } = await import(pathToFileURL(path.join(core, 'plantuml.js')).href);

export function toSvg(source, baseDir) {
  includeBase = baseDir;
  return new Promise((res, rej) =>
    renderToString(source.split('\n'), res, (e) => rej(new Error(String(e))), { maxSvgSize: 0 }));
}

export function toPng(svg, scale) {
  return new Resvg(svg, {
    fitTo: { mode: 'zoom', value: scale },
    background: 'white',
    font: { fontFiles, loadSystemFonts: true, defaultFontFamily: 'Inter' },
  }).render().asPng();
}
