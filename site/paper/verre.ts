import { smooth, type Material } from './material';
import { Mesh, Mode, type Look } from './renderer';

type Point = [number, number];
interface Shard { c: Point; distance: number; vx: number; vy: number; vz: number; ax: number; ay: number; tilt: number; spin: number; fall: number; }

const SPOKES = 17;

/** La carte se fend à l'endroit touché, puis tombe en éclats. */
export class Verre implements Material {
  mesh!: Mesh;
  readonly duration = 1.7;
  private shards: Shard[] = [];
  private corners: { p: Point; shard: number }[] = [];

  build(gl: WebGL2RenderingContext, width: number, height: number, [ix, iy]: [number, number]): void {
    const reach = Math.hypot(width / 2 + Math.abs(ix), height / 2 + Math.abs(iy)) * 1.25;
    const base = Math.min(width, height);
    const radii = [0, 0.12, 0.3, 0.6, 1].map((r) => r * base);
    while (radii.at(-1)! < reach) radii.push(radii.at(-1)! * 1.42);
    const angles = Array.from({ length: SPOKES }, (_, i) => ((i + Math.random() * 0.75) / SPOKES) * Math.PI * 2);
    const wobble = radii.map(() => angles.map(() => 0.84 + Math.random() * 0.32));
    const at = (r: number, s: number): Point => {
      const k = radii[r]! * wobble[r]![s % SPOKES]!, a = angles[s % SPOKES]!;
      return [ix + Math.cos(a) * k, iy + Math.sin(a) * k];
    };
    const uv: number[] = [], index: number[] = [];
    this.shards = [];
    this.corners = [];
    for (let r = 0; r < radii.length - 1; r++) {
      for (let s = 0; s < SPOKES; s++) {
        let shape: Point[] = r ? [at(r, s), at(r + 1, s), at(r + 1, s + 1), at(r, s + 1)] : [[ix, iy], at(1, s), at(1, s + 1)];
        for (const [axis, sign, limit] of [[0, 1, width / 2], [0, -1, width / 2], [1, 1, height / 2], [1, -1, height / 2]] as const) shape = cut(shape, axis, sign, limit);
        if (shape.length < 3) continue;
        const area = shape.reduce((sum, a, i) => { const b = shape[(i + 1) % shape.length]!; return sum + a[0] * b[1] - a[1] * b[0]; }, 0);
        if (Math.abs(area) < 6) continue;
        if (area < 0) shape.reverse();
        const c: Point = [shape.reduce((q, p) => q + p[0], 0) / shape.length, shape.reduce((q, p) => q + p[1], 0) / shape.length];
        const distance = Math.hypot(c[0] - ix, c[1] - iy), away = Math.atan2(c[1] - iy, c[0] - ix), turn = Math.random() * Math.PI * 2;
        const speed = 230 * Math.exp(-distance / 150) + 30, first = this.corners.length;
        this.shards.push({
          c, distance, ax: Math.cos(turn), ay: Math.sin(turn),
          vx: Math.cos(away) * speed + (Math.random() - 0.5) * 50, vy: Math.sin(away) * speed - 60 * Math.random(), vz: 60 + Math.random() * 260,
          tilt: 0.03 + Math.random() * 0.07, spin: (Math.random() - 0.5) * 11, fall: 0.36 + distance / 1300 + Math.random() * 0.2,
        });
        for (const p of shape) { uv.push(p[0] / width + 0.5, p[1] / height + 0.5); this.corners.push({ p, shard: this.shards.length - 1 }); }
        for (let i = 1; i < shape.length - 1; i++) index.push(first, first + i, first + i + 1);
      }
    }
    this.mesh = new Mesh(gl, uv, index);
  }

  pose(t: number): Look {
    const { pos } = this.mesh;
    const now = this.shards.map((s) => {
      const crack = smooth(0, 0.06, t - s.distance / 1800), f = Math.max(0, t - s.fall), a = s.tilt * crack + s.spin * f;
      return { f, cos: Math.cos(a), sin: Math.sin(a), size: 1 - crack * 0.02 };
    });
    this.corners.forEach(({ p, shard }, i) => {
      const s = this.shards[shard]!, n = now[shard]!;
      const x = (p[0] - s.c[0]) * n.size, y = (p[1] - s.c[1]) * n.size, along = (x * s.ax + y * s.ay) * (1 - n.cos);
      pos[i * 3] = s.c[0] + x * n.cos + s.ax * along + s.vx * n.f;
      pos[i * 3 + 1] = s.c[1] + y * n.cos + s.ay * along + s.vy * n.f + 1300 * n.f * n.f;
      pos[i * 3 + 2] = (s.ax * y - s.ay * x) * n.sin + s.vz * n.f;
    });
    return { mode: Mode.Glass, lift: smooth(0, 0.2, t), fade: 1 - smooth(1.45, 1.7, t) };
  }

  dispose(): void { this.mesh.dispose(); }
}

/** Garde la partie d'un polygone située d'un côté d'une droite. */
function cut(shape: Point[], axis: 0 | 1, sign: 1 | -1, limit: number): Point[] {
  const out: Point[] = [];
  shape.forEach((a, i) => {
    const b = shape[(i + 1) % shape.length]!, da = limit - a[axis] * sign, db = limit - b[axis] * sign;
    if (da >= 0) out.push(a);
    if (da * db < 0) { const t = da / (da - db); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  });
  return out;
}
