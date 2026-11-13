import type { EnemyTypeId } from '../data/types';
import { button, el } from './dom';

export interface DebugApi {
  info(): string[];
  addGold(amount: number): void;
  toggleGod(): boolean;
  spawn(type: EnemyTypeId): void;
  spawnTypes(): { id: EnemyTypeId; name: string }[];
}

/** F1 ile açılan hata ayıklama paneli. */
export class DebugPanel {
  private readonly root: HTMLElement;
  private readonly text: HTMLElement;
  private readonly godBtn: HTMLButtonElement;
  private frames = 0;
  private acc = 0;
  private fps = 0;

  constructor(
    parent: HTMLElement,
    private readonly api: DebugApi,
  ) {
    this.root = el('div', 'debug panel', undefined, parent);
    this.root.hidden = true;
    el('div', 'debug-title', 'Hata Ayıklama (F1)', this.root);
    this.text = el('pre', 'debug-text', '', this.root);
    const row = el('div', 'debug-row', undefined, this.root);
    button('+1000 altın', () => this.api.addGold(1000), 'btn small', row);
    this.godBtn = button('Ölümsüzlük: kapalı', () => {
      this.godBtn.textContent = `Ölümsüzlük: ${this.api.toggleGod() ? 'açık' : 'kapalı'}`;
    }, 'btn small', row);
    const row2 = el('div', 'debug-row', undefined, this.root);
    for (const t of this.api.spawnTypes()) {
      button(`Doğur: ${t.name}`, () => this.api.spawn(t.id), 'btn small', row2);
    }
  }

  get visible(): boolean {
    return !this.root.hidden;
  }

  toggle(): void {
    this.root.hidden = !this.root.hidden;
  }

  update(frameDt: number): void {
    this.frames++;
    this.acc += frameDt;
    if (this.acc >= 0.5) {
      this.fps = this.frames / this.acc;
      this.frames = 0;
      this.acc = 0;
      if (this.visible) this.text.textContent = [`FPS: ${this.fps.toFixed(0)}`, ...this.api.info()].join('\n');
    }
  }
}
