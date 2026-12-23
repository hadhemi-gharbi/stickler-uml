import { clamp, smooth, type Material, type Scene } from './material';
import { gridGeometry, Mesh, Mode, type Look, type Vec3 } from './renderer';

interface Fold { n: Vec3; d: number; start: number; }

const FOLDS = 26;
const CRUMPLE_END = 1.25;
const FLIGHT = 0.72;

/** La feuille se froisse en boule et tombe dans la corbeille. */
export class Papier implements Material {
  mesh!: Mesh;
  readonly duration = CRUMPLE_END + FLIGHT;
  /** Profondeur des plis qui restent après une annulation. */
  worn = 0;
  private width = 0;
  private height = 0;
  private folds: Fold[] = [];
  private jitter: Vec3[] = [];
  private radius = 1;
  private crumpled = false;

  build(gl: WebGL2RenderingContext, width: number, height: number): void {
    const cell = Math.max(4, Math.sqrt((width * height) / 4000));
    const { uv, index } = gridGeometry(Math.ceil(width / cell), Math.ceil(height / cell));
    this.mesh = new Mesh(gl, uv, index);
    this.crumpled = false;
    if (width === this.width && height === this.height) return; // mêmes plis que la dernière fois
    this.width = width;
    this.height = height;
    this.plan();
  }

  /** Chaque pli est une symétrie par un plan : le papier ne s'étire donc jamais. */
  private plan(): void {
    const { uv } = this.mesh;
    const points: Vec3[] = [];
    for (let i = 0; i < uv.length; i += 2) points.push([(uv[i]! - 0.5) * this.width, (uv[i + 1]! - 0.5) * this.height, 0]);
    const minRadius = Math.sqrt(this.width * this.height) * 0.1;
    this.folds = [];
    for (let k = 0; k < FOLDS; k++) {
      let n: Vec3;
      if (k % 2) n = this.folds[k - 1]!.n.map((x) => -x) as Vec3;
      else {
        const a = Math.random() * Math.PI * 2, z = (Math.random() - 0.5) * 1.5, l = Math.hypot(1, z);
        n = [Math.cos(a) / l, Math.sin(a) / l, z / l];
      }
      const reach = points.reduce((m, p) => Math.max(m, p[0] * n[0] + p[1] * n[1] + p[2] * n[2]), 0);
      const d = Math.max(reach * (0.55 + Math.random() * 0.15), minRadius);
      this.folds.push({ n, d, start: k * 0.034 });
      for (const p of points) {
        const over = p[0] * n[0] + p[1] * n[1] + p[2] * n[2] - d;
        if (over > 0) { p[0] -= 2 * over * n[0]; p[1] -= 2 * over * n[1]; p[2] -= 2 * over * n[2]; }
      }
    }
    this.radius = points.reduce((m, p) => Math.max(m, Math.hypot(...p)), 1);
    this.jitter = points.map(() => [Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5]);
  }

  pose(t: number, { x, y, target }: Scene): Look {
    if (t > 0.5 && !this.crumpled) { this.crumpled = true; this.worn = Math.min(0.14, this.worn + 0.07); }
    const goalX = target ? target.left + target.width / 2 : x;
    const rim = target ? target.top + target.height * 0.27 : innerHeight + 80;
    const flight = clamp((t - CRUMPLE_END) / FLIGHT);
    const size = target ? Math.min(1, (target.width * 0.34) / this.radius) : 1;
    const dropY = rim + this.radius * size * 1.3 - y;
    const arc = Math.min(-160, dropY - 150) * 3.2;
    this.fold(t, flight * (goalX - x), dropY * flight * flight + arc * flight * (1 - flight), flight, 1 + (size - 1) * flight);
    return { mode: Mode.Paper, lift: smooth(0, 0.25, t) * (1 - smooth(0.2, 0.8, flight)), clipBelow: flight > 0.5 ? rim : undefined };
  }

  private fold(t: number, offsetX: number, offsetY: number, flight: number, scale: number): void {
    const { pos, extra, uv } = this.mesh;
    const crumple = smooth(0, 1.2, t);
    const flat = 1 - smooth(0, 0.25, t); // au départ et au retour, la feuille colle à la carte HTML
    const spin = flight * 7 + crumple * 0.5, c = Math.cos(spin), s = Math.sin(spin);
    const amount = this.folds.map((f) => Math.max(this.worn, 1 - (1 - clamp((t - f.start) / 0.42)) ** 3));
    for (let i = 0; i < uv.length / 2; i++) {
      const x0 = (uv[i * 2]! - 0.5) * this.width, y0 = (uv[i * 2 + 1]! - 0.5) * this.height;
      let x = x0, y = y0, z = 0;
      for (let k = 0; k < FOLDS; k++) {
        const { n, d } = this.folds[k]!;
        const over = x * n[0] + y * n[1] + z * n[2] - d;
        if (over > 0) { const q = 2 * over * amount[k]!; x -= q * n[0]; y -= q * n[1]; z -= q * n[2]; }
      }
      const j = this.jitter[i]!, w = crumple * 5;
      x += j[0] * w; y += j[1] * w; z += j[2] * w;
      const rx = (x * c - y * s) * scale, ry = (x * s + y * c) * scale, rz = z * scale;
      const o = i * 3;
      extra[o] = rx; extra[o + 1] = ry; extra[o + 2] = rz;
      pos[o] = rx + (x0 - rx) * flat + offsetX;
      pos[o + 1] = ry + (y0 - ry) * flat + offsetY;
      pos[o + 2] = rz * (1 - flat) + crumple * 40 * (1 - flight);
    }
  }

  dispose(): void { this.mesh.dispose(); }
}
