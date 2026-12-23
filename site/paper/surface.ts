import { smooth, type Material } from './material';
import { Mesh, Mode, type Look } from './renderer';

function quad(gl: WebGL2RenderingContext, width: number, height: number, margin: number): Mesh {
  const x = width / 2 + margin, y = height / 2 + margin, u = margin / width, v = margin / height;
  const mesh = new Mesh(gl, [-u, -v, 1 + u, -v, -u, 1 + v, 1 + u, 1 + v], [0, 1, 3, 0, 3, 2]);
  mesh.pos.set([-x, -y, 0, x, -y, 0, -x, y, 0, x, y, 0]);
  return mesh;
}

/** Le vin monte et recouvre la carte, puis redescend en l'emportant. */
export class Vin implements Material {
  mesh!: Mesh;
  readonly duration = 2.3;

  build(gl: WebGL2RenderingContext, width: number, height: number): void { this.mesh = quad(gl, width, height, 0); }

  pose(t: number): Look {
    const rise = smooth(0, 1.15, t), drain = smooth(1.3, 2.3, t);
    return { mode: Mode.Wine, time: t, progress: drain > 0 ? 1.15 - drain * 1.3 : rise * 1.3 - 0.15, tint: drain > 0 ? 1.01 : 0.78 + 0.22 * smooth(0.9, 1.3, t) };
  }

  dispose(): void { this.mesh.dispose(); }
}

/** Le papier brûle à partir de l'endroit touché. */
export class Flamme implements Material {
  mesh!: Mesh;
  readonly duration = 2.2;
  private origin: [number, number] = [0, 0];

  build(gl: WebGL2RenderingContext, width: number, height: number, impact: [number, number]): void {
    this.mesh = quad(gl, width, height, 96);
    this.origin = impact;
  }

  pose(t: number): Look { return { mode: Mode.Flame, time: t, progress: Math.min(1, t / 2.15), origin: this.origin }; }

  dispose(): void { this.mesh.dispose(); }
}

/** Une tache d'encre recouvre la carte, puis se résorbe en une goutte. */
export class Encre implements Material {
  mesh!: Mesh;
  readonly duration = 2.4;
  private origin: [number, number] = [0, 0];

  build(gl: WebGL2RenderingContext, width: number, height: number, impact: [number, number]): void {
    this.mesh = quad(gl, width, height, 0);
    this.origin = impact;
  }

  pose(t: number): Look { return { mode: Mode.Ink, progress: smooth(-0.15, 1.3, t), tint: smooth(1.4, 2.4, t), origin: this.origin }; }

  dispose(): void { this.mesh.dispose(); }
}

/** Le givre gagne la carte, puis elle fond de haut en bas. */
export class Givre implements Material {
  mesh!: Mesh;
  readonly duration = 2.8;
  private origin: [number, number] = [0, 0];

  build(gl: WebGL2RenderingContext, width: number, height: number, impact: [number, number]): void {
    this.mesh = quad(gl, width, height, 0);
    this.origin = impact;
  }

  pose(t: number): Look { return { mode: Mode.Frost, progress: smooth(-0.15, 1.35, t), tint: smooth(1.5, 2.8, t), origin: this.origin }; }

  dispose(): void { this.mesh.dispose(); }
}
