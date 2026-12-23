import { smooth, type Material, type Scene } from './material';
import { gridGeometry, Mesh, Mode, type Look } from './renderer';

const STEP = 1 / 60;
const MAX_FRAMES = 300;

/** L'étoffe se décroche et tombe. Le mouvement est simulé une fois, enregistré, puis relu à l'envers. */
export class Soie implements Material {
  mesh!: Mesh;
  duration = Infinity;
  private index: number[] = [];
  private now = new Float32Array(0);
  private before = new Float32Array(0);
  private links: [number, number, number][] = [];
  private pins: number[] = [];
  private home = new Float32Array(0);
  private frames: Float32Array[] = [];

  build(gl: WebGL2RenderingContext, width: number, height: number): void {
    const cols = Math.min(60, Math.max(10, Math.round(width / 14))), rows = Math.min(40, Math.max(5, Math.round(height / 14)));
    const { uv, index } = gridGeometry(cols, rows);
    this.mesh = new Mesh(gl, uv, index);
    this.index = index;
    this.duration = Infinity;
    const n = uv.length / 2, row = cols + 1, dx = width / cols, dy = height / rows;
    this.now = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { this.now[i * 3] = (uv[i * 2]! - 0.5) * width; this.now[i * 3 + 1] = (uv[i * 2 + 1]! - 0.5) * height; }
    this.before = this.now.slice();
    this.home = this.now.slice();
    this.frames = [this.now.slice()];
    this.links = [];
    for (let y = 0; y <= rows; y++) {
      for (let x = 0; x < row; x++) {
        const i = y * row + x;
        if (x < cols) this.links.push([i, i + 1, dx]);
        if (y < rows) this.links.push([i, i + row, dy]);
        if (x < cols && y < rows) this.links.push([i, i + row + 1, Math.hypot(dx, dy)], [i + 1, i + row, Math.hypot(dx, dy)]);
      }
    }
    const count = Math.max(4, Math.round(width / 110));
    this.pins = Array.from({ length: count }, (_, i) => Math.round((i / (count - 1)) * cols));
  }

  private step(): void {
    const p = this.now, o = this.before, k = this.frames.length, w = k * STEP;
    if (k > 4 && k % 6 === 0) this.pins.shift();
    for (let a = 0; a < p.length; a += 3) {
      for (let j = 0; j < 3; j++) { const v = (p[a + j]! - o[a + j]!) * 0.985; o[a + j] = p[a + j]!; p[a + j]! += v; }
      p[a + 1]! += 0.34;
      p[a + 2]! += Math.sin(w * 4 + p[a]! * 0.02 + p[a + 1]! * 0.012) * 0.16;
      p[a]! += Math.sin(w * 3 + p[a + 1]! * 0.014) * 0.03;
    }
    for (let q = 0; q < 8; q++) {
      for (const [i, j, rest] of this.links) {
        const a = i * 3, b = j * 3;
        const x = p[b]! - p[a]!, y = p[b + 1]! - p[a + 1]!, z = p[b + 2]! - p[a + 2]!;
        const d = Math.sqrt(x * x + y * y + z * z) || 1, f = ((d - rest) / d) * 0.5;
        p[a]! += x * f; p[a + 1]! += y * f; p[a + 2]! += z * f;
        p[b]! -= x * f; p[b + 1]! -= y * f; p[b + 2]! -= z * f;
      }
      for (const i of this.pins) for (let j = 0; j < 3; j++) p[i * 3 + j] = this.home[i * 3 + j]!;
    }
    this.frames.push(p.slice());
  }

  pose(t: number, { y }: Scene): Look {
    while (this.duration === Infinity && this.frames.length <= t / STEP + 1) {
      this.step();
      let top = Infinity;
      for (let i = 1; i < this.now.length; i += 3) top = Math.min(top, this.now[i]!);
      if (top + y > innerHeight + 40 || this.frames.length > MAX_FRAMES) this.duration = (this.frames.length - 1) * STEP;
    }
    const { pos, extra } = this.mesh;
    pos.set(this.frames[Math.min(this.frames.length - 1, Math.round(t / STEP))]!);
    extra.fill(0);
    for (let i = 0; i < this.index.length; i += 3) {
      const a = this.index[i]! * 3, b = this.index[i + 1]! * 3, c = this.index[i + 2]! * 3;
      const ux = pos[b]! - pos[a]!, uy = pos[b + 1]! - pos[a + 1]!, uz = pos[b + 2]! - pos[a + 2]!;
      const vx = pos[c]! - pos[a]!, vy = pos[c + 1]! - pos[a + 1]!, vz = pos[c + 2]! - pos[a + 2]!;
      const x = uy * vz - uz * vy, ny = uz * vx - ux * vz, z = ux * vy - uy * vx;
      for (const k of [a, b, c]) { extra[k]! += x; extra[k + 1]! += ny; extra[k + 2]! += z; }
    }
    return { mode: Mode.Silk, lift: smooth(0, 0.3, t) };
  }

  dispose(): void { this.mesh.dispose(); this.frames = []; }
}
