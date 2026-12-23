import { clamp, smooth, type Material } from './material';
import { Mesh, Mode, type Look } from './renderer';

interface Grain { x: number; y: number; start: number; a: number; b: number; c: number; }

/** La carte s'effrite en poudre d'or, emportée par le vent. Chaque grain garde son morceau d'image. */
export class Or implements Material {
  mesh!: Mesh;
  readonly duration = 2.1;
  private grains: Grain[] = [];
  private cell: [number, number] = [0, 0];
  private size = 3;

  build(gl: WebGL2RenderingContext, width: number, height: number): void {
    const step = Math.max(2.4, Math.sqrt((width * height) / 11000));
    const cols = Math.ceil(width / step), rows = Math.ceil(height / step), uv: number[] = [];
    this.cell = [1 / cols, 1 / rows];
    this.size = Math.max(width / cols, height / rows) + 0.6;
    this.grains = [];
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const u = (x + 0.5) / cols, v = (y + 0.5) / rows;
        uv.push(u, v);
        this.grains.push({ x: (u - 0.5) * width, y: (v - 0.5) * height, start: (1 - u) * 0.75 + Math.random() * 0.25 + v * 0.1, a: Math.random(), b: Math.random(), c: Math.random() });
      }
    }
    this.mesh = new Mesh(gl, uv);
  }

  pose(t: number): Look {
    const { pos, extra } = this.mesh;
    this.grains.forEach((g, i) => {
      const q = clamp((t - g.start) / 1), e = q * q * (1.6 - 0.6 * q), o = i * 3;
      const swirl = Math.sin(g.x * 0.012 + t * 2.1) * 2 + Math.cos(g.y * 0.016 - t * 1.7) * 2;
      pos[o] = g.x + e * (170 + g.a * 330 + Math.cos(swirl) * 90);
      pos[o + 1] = g.y + e * (-150 + (g.b - 0.5) * 230 + Math.sin(swirl) * 90);
      pos[o + 2] = e * (g.c * 300 - 40);
      extra[o] = q; extra[o + 1] = g.c;
    });
    return { mode: Mode.Gold, lift: smooth(0, 0.4, t) * 0.7, grain: this.size, cell: this.cell };
  }

  dispose(): void { this.mesh.dispose(); }
}
