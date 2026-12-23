import type { Look, Mesh } from './renderer';

/** Où se trouve la carte à l'écran, à cette image. */
export interface Scene {
  /** Centre de la carte. */
  x: number;
  y: number;
  /** La corbeille, si la matière en utilise une. */
  target: DOMRect | null;
}

/** Une matière : une façon de quitter l'écran, qu'on peut lire dans les deux sens. */
export interface Material {
  readonly mesh: Mesh;
  /** En secondes. Infinity tant que la fin n'est pas connue. */
  readonly duration: number;
  /** Prépare la géométrie pour une carte de cette taille. impact : dernier endroit touché, depuis le centre. */
  build(gl: WebGL2RenderingContext, width: number, height: number, impact: [number, number]): void;
  /** Place les points pour l'instant t. À t = 0, la matière doit recouvrir exactement la carte HTML. */
  pose(t: number, scene: Scene): Look;
  dispose(): void;
}

export const clamp = (x: number, a = 0, b = 1): number => Math.min(b, Math.max(a, x));
export const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
