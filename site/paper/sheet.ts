import { getFontEmbedCSS, toCanvas } from 'html-to-image';
import type { Material } from './material';
import { Or } from './or';
import { Origami } from './origami';
import { Papier } from './papier';
import { Petales } from './petales';
import { getRenderer, type Card, type Renderer, type Vec3 } from './renderer';
import { Soie } from './soie';
import { Encre, Flamme, Givre, Vin } from './surface';
import { Verre } from './verre';

const MATERIALS = { papier: Papier, soie: Soie, verre: Verre, or: Or, vin: Vin, flamme: Flamme, origami: Origami, petales: Petales, encre: Encre, givre: Givre } as const;
export type MatiereType = keyof typeof MATERIALS;

const REWIND_SPEED = 1.5;

let fontCss: Promise<string> | undefined;
/** Prépare le moteur et les polices une seule fois : le clic reste ainsi rapide. */
export const warmUp = (node: HTMLElement): Promise<string> => {
  getRenderer();
  return (fontCss ??= getFontEmbedCSS(node).catch(() => ''));
};

/** Une carte HTML qui devient une matière, dans les deux sens. */
export class Sheet {
  private t = 0;
  private dir: 1 | -1 = 1;
  private busy = false;
  private away = false;
  private alive = true;
  private type?: MatiereType;
  private material?: Material;
  private card?: Card;
  private impact: [number, number] = [0, 0];
  private target: () => Element | null = () => null;
  private done: (active: boolean) => void = () => {};
  private readonly box: HTMLElement;
  private readonly inner: HTMLElement;
  private readonly creases = document.createElement('canvas');

  constructor(box: HTMLElement, inner: HTMLElement) {
    this.box = box;
    this.inner = inner;
    Object.assign(this.creases.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', pointerEvents: 'none' });
    this.creases.setAttribute('aria-hidden', 'true');
    inner.addEventListener('pointerdown', this.touch, true);
  }

  /** Le verre se fend et le feu prend là où la carte a été touchée. */
  private readonly touch = (e: PointerEvent): void => {
    const r = this.inner.getBoundingClientRect();
    this.impact = [e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2];
  };

  play(active: boolean, type: MatiereType, back: Vec3, target: () => Element | null, done: (active: boolean) => void): void {
    this.dir = active ? 1 : -1;
    this.target = target;
    this.done = done;
    if (this.busy || active === this.away) return; // en mouvement, il repart dans l'autre sens ; sinon il y est déjà
    const renderer = getRenderer();
    if (!renderer || matchMedia('(prefers-reduced-motion: reduce)').matches) { this.fade(); return; }
    this.busy = true;
    if (this.t > 0) { renderer.start(this.tick); return; }
    if (type !== this.type || !this.material) { this.type = type; this.material = new MATERIALS[type](); }
    void this.capture(renderer, back).then(
      () => {
        if (!this.alive) return;
        this.inner.style.visibility = 'hidden';
        this.creases.remove();
        renderer.start(this.tick);
      },
      () => { this.busy = false; if (this.alive) this.fade(); }, // capture impossible (image protégée, par exemple)
    );
  }

  destroy(): void {
    this.alive = false;
    const renderer = getRenderer();
    renderer?.stop(this.tick);
    this.release(renderer);
    this.creases.remove();
    this.inner.removeEventListener('pointerdown', this.touch, true);
    this.inner.style.visibility = '';
    this.inner.style.opacity = '';
  }

  private release(renderer: Renderer | null): void {
    if (!this.card) return;
    this.material?.dispose();
    renderer?.gl.deleteTexture(this.card.texture);
    this.card = undefined;
  }

  private fade(): void {
    const active = this.dir > 0;
    this.away = active;
    this.inner.style.visibility = '';
    this.inner.style.transition = 'opacity 200ms ease-out';
    this.inner.style.opacity = active ? '0' : '1';
    setTimeout(() => { if (this.alive) this.done(active); }, 200);
  }

  private async capture(renderer: Renderer, back: Vec3): Promise<void> {
    const image = await toCanvas(this.inner, { pixelRatio: Math.min(2, devicePixelRatio || 1), fontEmbedCSS: await warmUp(this.inner) });
    if (!this.alive) return;
    const width = this.inner.offsetWidth, height = this.inner.offsetHeight;
    this.release(renderer);
    this.material!.build(renderer.gl, width, height, this.impact);
    this.card = { texture: renderer.texture(image), back, width, height };
  }

  private readonly tick = (dt: number): boolean => {
    const renderer = getRenderer()!, material = this.material!, card = this.card!;
    this.t += this.dir * dt * (this.dir < 0 ? REWIND_SPEED : 1);
    const home = this.box.getBoundingClientRect();
    const scene = { x: home.left + card.width / 2, y: home.top + card.height / 2, target: this.target()?.getBoundingClientRect() ?? null };

    if (this.dir < 0 && this.t <= 0) {
      this.t = 0;
      this.busy = this.away = false;
      if (material instanceof Papier && material.worn) {
        material.pose(0, scene);
        renderer.bake(material.mesh, card, this.creases);
        this.box.append(this.creases);
      }
      this.inner.style.visibility = '';
      this.release(renderer);
      this.done(false);
      return false;
    }
    const look = material.pose(this.t, scene);
    if (this.dir > 0 && this.t >= material.duration) {
      this.t = material.duration;
      this.busy = false;
      this.away = true;
      this.done(true);
      return false;
    }
    renderer.draw(material.mesh, card, scene.x, scene.y, look);
    return true;
  };
}
