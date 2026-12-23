import { clamp, smooth, type Material, type Scene } from './material';
import { gridGeometry, Mesh, Mode, type Look } from './renderer';

const FLIGHT_START = 1.25;
/** Hauteur de la quille, en part de la carte. */
const KEEL = 0.17;
/** Longueur du coin replié : à 45°, les deux bords se rejoignent au milieu. */
const cutOf = (w: number, h: number) => Math.min(h * 0.5, w * 0.45);

/** La carte se plie en avion, puis s'envole. De vrais plis : aucune longueur ne change. */
export class Origami implements Material {
  mesh!: Mesh;
  readonly duration = 2.35;
  private width = 0;
  private height = 0;

  build(gl: WebGL2RenderingContext, width: number, height: number): void {
    const cell = Math.max(3.5, Math.sqrt((width * height) / 7000));
    const cols = Math.ceil(width / cell), half = Math.ceil(height / cell / 2);
    const { uv, index } = gridGeometry(cols, half * 2);
    // Les sommets suivent les plis : sans cela, leurs bords seraient dentelés.
    const flap = Math.ceil(cols * 0.35), keel = Math.round(half * KEEL * 2), cut = cutOf(width, height) / width;
    for (let i = 0; i < uv.length / 2; i++) {
      const c = i % (cols + 1), r = Math.floor(i / (cols + 1)) - half, n = Math.abs(r);
      const v = n <= keel ? (n / keel) * KEEL * 2 : KEEL * 2 + ((n - keel) / (half - keel)) * (1 - KEEL * 2);
      const crease = 1 - cut * v, body = cols - flap;
      uv[i * 2] = c <= body ? (c / body) * crease : crease + ((c - body) / flap) * (1 - crease);
      uv[i * 2 + 1] = 0.5 + (Math.sign(r) * v) / 2;
    }
    this.mesh = new Mesh(gl, uv, index);
    this.width = width;
    this.height = height;
  }

  pose(t: number, scene: Scene): Look {
    const { pos, extra, uv } = this.mesh;
    const w = this.width, h = this.height;
    const corner = smooth(0, 0.6, t) * Math.PI, body = smooth(0.5, 1.05, t), keel = body * 1.35, b = h * KEEL;
    // Le nez est au milieu du bord droit ; les deux coins s'y replient.
    const cut = cutOf(w, h), len = Math.hypot(cut, h / 2), nx = h / 2 / len, ny = cut / len;
    const cosC = Math.cos(corner), sinC = Math.sin(corner);
    const roll = body * 0.95, cosR = Math.cos(roll), sinR = Math.sin(roll), cosK = Math.cos(keel), sinK = Math.sin(keel);
    const scale = 1 + (Math.min(1, 230 / w) - 1) * smooth(0.7, 1.3, t);

    const f = clamp((t - FLIGHT_START) / (this.duration - FLIGHT_START)), away = f * f * (1.15 - 0.15 * f);
    const reachX = innerWidth - scene.x + 260, reachY = scene.y + 220;
    const x = away * reachX - Math.sin(Math.PI * Math.min(1, f * 2.2)) * 46;
    const y = -(away ** 1.35) * reachY + Math.sin(Math.PI * Math.min(1, f * 2)) * 26;
    const heading = -smooth(0.95, 1.6, t) * 0.42 - f * 0.25, cosH = Math.cos(heading), sinH = Math.sin(heading);

    for (let i = 0; i < uv.length / 2; i++) {
      let px = (uv[i * 2]! - 0.5) * w, z = 0;
      const py = (uv[i * 2 + 1]! - 0.5) * h, side = py < 0 ? -1 : 1;
      let ay = Math.abs(py);
      const out = (px - w / 2) * nx + ay * ny; // distance au pli du coin
      if (out > 0) { const d = out * (cosC - 1); px += d * nx; ay += d * ny; z = out * sinC + smooth(2.6, 3.14, corner) * 1.5; }
      const sy = ay < 0 ? -side : side;
      ay = Math.abs(ay);
      let qy = ay, qz = z;
      if (ay < b) { qy = ay * cosK + z * 0.2 * sinK; qz = z * cosK - (b - ay) * sinK; }
      else { qy = b * cosK + (ay - b) * (1 - 0.05 * body); qz = z + (ay - b) * 0.16 * body; }
      qy *= sy;
      const ry = qy * cosR - qz * sinR, rz = qy * sinR + qz * cosR;
      const X = px * scale, Y = ry * scale, o = i * 3;
      pos[o] = X * cosH - Y * sinH + x;
      pos[o + 1] = X * sinH + Y * cosH + y;
      pos[o + 2] = rz * scale + body * 60;
      extra[o] = pos[o]!; extra[o + 1] = pos[o + 1]!; extra[o + 2] = pos[o + 2]!;
    }
    return { mode: Mode.Paper, lift: smooth(0, 0.3, t) * (1 - 0.6 * f) };
  }

  dispose(): void { this.mesh.dispose(); }
}
