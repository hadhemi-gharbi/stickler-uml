/** Un seul canvas WebGL, partagé par toutes les cartes et posé au-dessus de la page. */
import { FLAME_GLSL } from './flame.glsl';
import { FLUIDES_GLSL } from './fluides.glsl';

export const Mode = { Paper: 0, Silk: 1, Glass: 2, Gold: 3, Wine: 4, Flame: 5, Petal: 6, Ink: 7, Frost: 8 } as const;
export type Mode = (typeof Mode)[keyof typeof Mode];

const VERTEX = `#version 300 es
layout(location=0) in vec3 pos;    // position affichée
layout(location=1) in vec2 uv;
layout(location=2) in vec3 extra;  // papier : position plissée ; soie : normale ; or, pétales : avancée et teinte
uniform vec2 res, center, offset;
uniform float shadow, lift, bake, grain;
out vec2 vUv; out vec3 vPos; out vec3 vExtra;
void main() {
  vUv = uv; vPos = pos; vExtra = extra;
  if (bake > 0.) { gl_Position = vec4(uv.x * 2. - 1., 1. - uv.y * 2., 0., 1.); return; }
  vec3 w = pos;
  if (shadow > 0.) { w.xy += offset * (max(w.z, -20.) + 34.) * .55 * lift; w.z = 0.; }
  float f = 1500. / max(200., 1500. - w.z);
  vec2 s = center + w.xy * f;
  gl_Position = vec4(s.x / res.x * 2. - 1., 1. - s.y / res.y * 2., clamp(-w.z / 3000., -.99, .99), 1.);
  gl_PointSize = grain * f * (1. - smoothstep(.55, 1., extra.x));
}`;

const FRAGMENT = `#version 300 es
precision highp float;
in vec2 vUv; in vec3 vPos; in vec3 vExtra; out vec4 color;
uniform sampler2D card;
uniform float shadow, bake, mode, fade, progress, time, tint;
uniform vec2 cell, size, origin; uniform vec3 back;
${FLAME_GLSL}
${FLUIDES_GLSL}
void main() {
  vec2 u = vUv;
  if (mode == 3.) u += (gl_PointCoord - .5) * cell;
  vec4 c = texture(card, clamp(u, 0., 1.));
  if (mode == 4.) {
    float amp = smoothstep(0., .12, progress) * 1.;
    float wave = (sin(u.x * size.x * .017 + time * 5.) * 5. + sin(u.x * size.x * .043 - time * 7.5) * 2.5) * amp;
    float depth = u.y * size.y - (size.y * (1. - progress) + wave);
    bool draining = tint > 1.;
    if (depth > 0.) {
      vec4 under = texture(card, clamp(u + vec2(sin(u.y * 22. + time * 4.) * .004, 0.), 0., 1.));
      vec3 wine = mix(vec3(.60, .06, .18), vec3(.25, .01, .06), clamp(depth / size.y, 0., 1.));
      c = vec4(mix(under.rgb, wine * under.a, min(tint, 1.)), under.a);
      c.rgb += c.a * .55 * smoothstep(3.5, 0., depth);
    } else if (draining) c = vec4(0.);
  }
  if (mode == 5.) c = flame(c, vPos.xy, size, origin, progress, time, shadow <= 0.);
  if (mode == 7.) c = ink(c, vPos.xy, size, origin, progress, tint);
  if (mode == 8.) c = frost(c, vPos.xy, size, origin, progress, tint);
  if (mode == 6.) c.rgb = mix(c.rgb, mix(vec3(.93, .55, .63), vec3(.62, .07, .19), vExtra.y * .75 + vExtra.z * .35) * c.a, vExtra.x);
  c *= fade;
  if (c.a < .03) discard;
  if (shadow > 0.) { color = vec4(0., 0., 0., shadow * c.a); return; }
  if (mode < 3. || mode == 6.) {
    vec3 surface = mode == 0. ? vExtra : vPos;
    vec3 n = mode == 1. ? normalize(vExtra) : normalize(cross(dFdx(surface), dFdy(surface)));
    if (n.z < 0.) n = -n;
    vec3 light = normalize(vec3(-.45, -.6, .85));
    float k = mix(mode == 0. ? .42 : .38, 1., max(dot(n, light), 0.) / light.z);
    if (bake > 0.) { color = k < 1. ? vec4(0., 0., 0., (1. - k) * c.a) : vec4(vec3(min(.5, k - 1.) * c.a), min(.5, k - 1.) * c.a); return; }
    if (gl_FrontFacing && mode < 3.) c = vec4(back, 1.) * c.a;
    float shine = pow(max(reflect(-light, n).z, 0.), mode == 2. ? 26. : 14.) * smoothstep(.9995, .985, n.z);
    c.rgb = c.rgb * min(k, 1.22) + c.a * shine * (mode == 2. ? .7 : mode == 1. ? .32 : 0.);
  }
  if (mode == 3.) c.rgb = mix(c.rgb, vec3(.89, .72, .38) * (.72 + .5 * vExtra.y) * c.a, smoothstep(0., .3, vExtra.x));
  color = vec4(min(c.rgb, vec3(c.a)), c.a);
}`;

const UNIFORMS = [
  'res', 'center', 'offset', 'shadow', 'lift', 'bake', 'grain', 'mode', 'fade', 'progress', 'time', 'tint', 'cell', 'size', 'origin', 'back',
] as const;

export type Vec3 = [number, number, number];

/** Ce qu'une matière demande de dessiner à un instant donné. */
export interface Look {
  mode: Mode;
  /** 0 = posée à plat, 1 = en l'air */
  lift?: number;
  fade?: number;
  /** Niveau du vin ou avancée du feu, de 0 à 1. */
  progress?: number;
  time?: number;
  tint?: number;
  /** Taille d'un grain, en pixels, et en part de la carte. */
  grain?: number;
  cell?: [number, number];
  origin?: [number, number];
  /** Rien n'est dessiné sous cette ligne : la boule disparaît derrière le bord de la corbeille. */
  clipBelow?: number;
}

export interface Card {
  texture: WebGLTexture;
  back: Vec3;
  width: number;
  height: number;
}

export function gridGeometry(cols: number, rows: number): { uv: number[]; index: number[] } {
  const uv: number[] = [];
  const index: number[] = [];
  for (let y = 0; y <= rows; y++) for (let x = 0; x <= cols; x++) uv.push(x / cols, y / rows);
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const a = y * (cols + 1) + x, b = a + 1, c = a + cols + 1, d = c + 1;
      if ((x + y) % 2) index.push(a, b, c, b, d, c);
      else index.push(a, b, d, a, d, c);
    }
  }
  return { uv, index };
}

/** Un maillage de triangles, ou un nuage de points s'il n'a pas d'index. */
export class Mesh {
  readonly pos: Float32Array;
  readonly extra: Float32Array;
  readonly uv: Float32Array;
  private readonly gl: WebGL2RenderingContext;
  private readonly vao: WebGLVertexArrayObject;
  private readonly buffers: WebGLBuffer[];
  private readonly count: number;
  private readonly points: boolean;

  constructor(gl: WebGL2RenderingContext, uv: number[], index?: number[]) {
    this.gl = gl;
    this.uv = new Float32Array(uv);
    this.pos = new Float32Array((uv.length / 2) * 3);
    this.extra = new Float32Array(this.pos.length);
    this.points = !index;
    this.count = index ? index.length : uv.length / 2;
    this.vao = gl.createVertexArray()!;
    gl.bindVertexArray(this.vao);
    this.buffers = [this.pos, this.uv, this.extra].map((data, i) => {
      const buffer = gl.createBuffer()!;
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, data as BufferSource, i === 1 ? gl.STATIC_DRAW : gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, i === 1 ? 2 : 3, gl.FLOAT, false, 0, 0);
      return buffer;
    });
    if (index) {
      const elements = gl.createBuffer()!;
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, elements);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(index), gl.STATIC_DRAW);
      this.buffers.push(elements);
    }
    gl.bindVertexArray(null);
  }

  upload(): void {
    const { gl } = this;
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers[0]!);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.pos as BufferSource);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers[2]!);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.extra as BufferSource);
  }

  draw(): void {
    if (this.points) this.gl.drawArrays(this.gl.POINTS, 0, this.count);
    else this.gl.drawElements(this.gl.TRIANGLES, this.count, this.gl.UNSIGNED_SHORT, 0);
  }

  dispose(): void {
    this.buffers.forEach((b) => this.gl.deleteBuffer(b));
    this.gl.deleteVertexArray(this.vao);
  }
}

type Tick = (dt: number) => boolean; // false = terminé

export class Renderer {
  readonly gl: WebGL2RenderingContext;
  private readonly canvas = document.createElement('canvas');
  private readonly u = {} as Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>;
  private readonly ticks = new Set<Tick>();
  private last = 0;
  private dpr = 1;

  /** Les vraies cartes passent au-dessus de tout ; une scène dans la page peut choisir plus bas. */
  constructor(zIndex = 2147483000) {
    const gl = this.canvas.getContext('webgl2', { alpha: true, antialias: true, stencil: true });
    if (!gl) throw new Error('WebGL 2 indisponible');
    this.gl = gl;
    Object.assign(this.canvas.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', zIndex: String(zIndex), pointerEvents: 'none', display: 'none' });
    this.canvas.setAttribute('aria-hidden', 'true');
    document.body.append(this.canvas);

    const program = gl.createProgram()!;
    for (const [kind, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
      const shader = gl.createShader(kind)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? 'shader');
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    gl.useProgram(program);
    for (const name of UNIFORMS) this.u[name] = gl.getUniformLocation(program, name);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthFunc(gl.LEQUAL);
  }

  texture(image: HTMLCanvasElement): WebGLTexture {
    const { gl } = this;
    const texture = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return texture;
  }

  /** La boucle ne tourne que lorsqu'une carte bouge. */
  start(tick: Tick): void {
    this.ticks.add(tick);
    if (this.ticks.size > 1) return;
    this.last = performance.now();
    this.canvas.style.display = 'block';
    requestAnimationFrame(this.frame);
  }

  stop(tick: Tick): void { this.ticks.delete(tick); }

  /** Efface le canvas et dessine une seule image. null : le cache. */
  paint(draw: (() => void) | null): void {
    this.canvas.style.display = draw ? 'block' : 'none';
    if (!draw) return;
    this.clear();
    draw();
  }

  private clear(): void {
    const { gl, canvas } = this;
    this.dpr = Math.min(2, devicePixelRatio || 1);
    const w = Math.round(innerWidth * this.dpr), h = Math.round(innerHeight * this.dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }

  private readonly frame = (now: number): void => {
    const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    this.clear();
    for (const tick of [...this.ticks]) if (!tick(dt)) this.ticks.delete(tick);
    if (this.ticks.size) requestAnimationFrame(this.frame);
    else this.canvas.style.display = 'none';
  };

  private prepare(mesh: Mesh, card: Card, look: Look): void {
    const { gl, u } = this;
    mesh.upload();
    gl.bindTexture(gl.TEXTURE_2D, card.texture);
    gl.uniform3fv(u.back, card.back);
    gl.uniform2f(u.size, card.width, card.height);
    gl.uniform1f(u.mode, look.mode);
    gl.uniform1f(u.fade, look.fade ?? 1);
    gl.uniform1f(u.progress, look.progress ?? 0);
    gl.uniform1f(u.time, look.time ?? 0);
    gl.uniform1f(u.tint, look.tint ?? 0);
    gl.uniform1f(u.grain, (look.grain ?? 1) * this.dpr);
    gl.uniform2f(u.cell, ...(look.cell ?? [0, 0]));
    gl.uniform2f(u.origin, ...(look.origin ?? [0, 0]));
  }

  draw(mesh: Mesh, card: Card, x: number, y: number, look: Look): void {
    const { gl, u } = this;
    const lift = look.lift ?? 0;
    this.prepare(mesh, card, look);
    gl.uniform2f(u.res, innerWidth, innerHeight);
    gl.uniform2f(u.center, x, y);
    gl.uniform1f(u.bake, 0);
    gl.uniform1f(u.lift, lift);
    if (look.clipBelow !== undefined) {
      const bottom = Math.round((innerHeight - look.clipBelow) * this.dpr);
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(0, bottom, this.canvas.width, Math.max(0, this.canvas.height - bottom));
    }
    if (lift > 0.01) {
      // Ombre douce : plusieurs passes légères et décalées, le stencil évite les superpositions.
      const passes = look.mode === Mode.Gold ? 3 : 9;
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.STENCIL_TEST);
      gl.stencilFunc(gl.EQUAL, 0, 255);
      gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR);
      gl.uniform1f(u.shadow, (0.32 * lift) / passes);
      for (let i = 0; i < passes; i++) {
        const r = Math.sqrt(i / passes) * 0.42;
        gl.clear(gl.STENCIL_BUFFER_BIT);
        gl.uniform2f(u.offset, 0.55 + Math.cos(i * 2.4) * r, 0.85 + Math.sin(i * 2.4) * r);
        mesh.draw();
      }
      gl.disable(gl.STENCIL_TEST);
    }
    gl.enable(gl.DEPTH_TEST);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.uniform1f(u.shadow, 0);
    mesh.draw();
    gl.disable(gl.SCISSOR_TEST);
  }

  /** Dessine seulement la lumière des plis, pour la reposer sur la vraie carte HTML. */
  bake(mesh: Mesh, card: Card, into: HTMLCanvasElement): void {
    const { gl, u } = this;
    const dpr = Math.min(2, devicePixelRatio || 1);
    const w = Math.min(this.canvas.width, Math.round(card.width * dpr)), h = Math.min(this.canvas.height, Math.round(card.height * dpr));
    this.prepare(mesh, card, { mode: Mode.Paper });
    gl.disable(gl.DEPTH_TEST);
    gl.viewport(0, 0, w, h);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0, 0, w, h);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(u.shadow, 0);
    gl.uniform1f(u.bake, 1);
    mesh.draw();
    into.width = w;
    into.height = h;
    into.getContext('2d')!.drawImage(this.canvas, 0, this.canvas.height - h, w, h, 0, 0, w, h);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.disable(gl.SCISSOR_TEST);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
  }
}

let shared: Renderer | null | undefined;
/** null si le navigateur n'a pas WebGL 2. */
export function getRenderer(): Renderer | null {
  if (shared === undefined) {
    try { shared = new Renderer(); } catch { shared = null; }
  }
  return shared;
}
