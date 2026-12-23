import { clamp, smooth, type Material } from './material';
import { Mesh, Mode, type Look } from './renderer';

interface Petal { cx: number; cy: number; start: number; size: number; turn: number; spin: number; sway: number; phase: number; fall: number; wind: number; tone: number; }

const RIM = 12;
/** Contour d'un pétale, de la base à la pointe et retour. */
const SHAPE = Array.from({ length: RIM }, (_, i) => {
  const a = (i / RIM) * Math.PI * 2 - Math.PI * 0.75;
  const r = 1 - 0.28 * Math.max(0, Math.cos(a - Math.PI / 2)) + 0.16 * Math.max(0, -Math.sin(a));
  return [Math.cos(a) * 0.82 * r, Math.sin(a) * 1.12 * r] as const;
});

/** La carte s'effeuille : chaque morceau devient un pétale de rose et tombe en tournoyant. */
export class Petales implements Material {
  mesh!: Mesh;
  readonly duration = 2.9;
  private petals: Petal[] = [];
  private rest = new Float32Array(0);

  build(gl: WebGL2RenderingContext, width: number, height: number, [ix, iy]: [number, number]): void {
    const step = Math.max(20, Math.sqrt((width * height) / 330));
    const cols = Math.max(2, Math.round(width / step)), rows = Math.max(2, Math.round(height / step));
    const knot = Array.from({ length: (cols + 1) * (rows + 1) }, (_, i): [number, number] => {
      const x = i % (cols + 1), y = Math.floor(i / (cols + 1));
      const jx = x > 0 && x < cols ? (Math.random() - 0.5) * 0.6 : 0, jy = y > 0 && y < rows ? (Math.random() - 0.5) * 0.6 : 0;
      return [((x + jx) / cols - 0.5) * width, ((y + jy) / rows - 0.5) * height];
    });
    const uv: number[] = [], index: number[] = [], rest: number[] = [];
    const reach = Math.hypot(width / 2 + Math.abs(ix), height / 2 + Math.abs(iy));
    this.petals = [];
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const a = y * (cols + 1) + x, corners = [knot[a]!, knot[a + 1]!, knot[a + cols + 2]!, knot[a + cols + 1]!];
        const cx = corners.reduce((s, p) => s + p[0], 0) / 4, cy = corners.reduce((s, p) => s + p[1], 0) / 4, first = rest.length / 2;
        const points: [number, number][] = [[cx, cy]];
        for (let k = 0; k < RIM; k++) {
          const from = corners[Math.floor(k / 3)]!, to = corners[(Math.floor(k / 3) + 1) % 4]!, m = (k % 3) / 3;
          points.push([from[0] + (to[0] - from[0]) * m, from[1] + (to[1] - from[1]) * m]);
        }
        for (const [px, py] of points) { rest.push(px, py); uv.push(px / width + 0.5, py / height + 0.5); }
        for (let k = 0; k < RIM; k++) index.push(first, first + 1 + k, first + 1 + ((k + 1) % RIM));
        this.petals.push({
          cx, cy, start: (Math.hypot(cx - ix, cy - iy) / reach) * 0.85 + Math.random() * 0.22, size: step * (0.5 + Math.random() * 0.22),
          turn: (Math.random() - 0.5) * 2, spin: 1.6 + Math.random() * 2.6, sway: 18 + Math.random() * 40, phase: Math.random() * 6.28,
          fall: 150 + Math.random() * 170, wind: 30 + Math.random() * 120, tone: Math.random(),
        });
      }
    }
    this.rest = new Float32Array(rest);
    this.mesh = new Mesh(gl, uv, index);
  }

  pose(t: number): Look {
    const { pos, extra } = this.mesh, rest = this.rest;
    this.petals.forEach((p, n) => {
      const s = Math.max(0, t - p.start), form = smooth(0, 0.45, s), go = s * s / (s + 0.35);
      const yaw = p.turn * form + s * p.spin * 0.35 * (p.turn > 0 ? 1 : -1), tilt = form * Math.sin(s * p.spin + p.phase) * 1.05, lean = form * Math.cos(s * p.spin * 0.8 + p.phase) * 0.7;
      const cy = Math.cos(yaw), sy = Math.sin(yaw), ct = Math.cos(tilt), st = Math.sin(tilt), cl = Math.cos(lean), sl = Math.sin(lean);
      const x = p.cx + go * p.wind + form * Math.sin(s * 2.4 + p.phase) * p.sway, y = p.cy + go * p.fall - form * 14 * Math.sin(clamp(s / 0.5) * Math.PI), z = form * (30 + p.tone * 90);
      for (let k = 0; k <= RIM; k++) {
        const i = n * (RIM + 1) + k, o = i * 3;
        const shape = k ? SHAPE[k - 1]! : ([0, 0] as const);
        const lx = (rest[i * 2]! - p.cx) * (1 - form) + shape[0] * p.size * form, ly = (rest[i * 2 + 1]! - p.cy) * (1 - form) + shape[1] * p.size * form;
        const lz = k ? form * p.size * 0.38 : 0; // le pétale se creuse
        const y1 = ly * ct - lz * st, z1 = ly * st + lz * ct, x2 = lx * cl + z1 * sl, z2 = z1 * cl - lx * sl;
        pos[o] = x + x2 * cy - y1 * sy; pos[o + 1] = y + x2 * sy + y1 * cy; pos[o + 2] = z + z2;
        extra[o] = smooth(0.02, 0.4, s); extra[o + 1] = p.tone; extra[o + 2] = k ? 0 : 1;
      }
    });
    return { mode: Mode.Petal, lift: smooth(0, 0.5, t) * 0.8, fade: 1 - smooth(2.45, 2.9, t) };
  }

  dispose(): void { this.mesh.dispose(); }
}
