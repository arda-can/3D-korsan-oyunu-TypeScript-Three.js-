import { button, el } from './dom';

export interface Settings {
  /** Ses seviyesi (0-1). Ses Faz 3'te eklenecek; ayar yeri hazır. */
  volume: number;
  /** Fare tekerleği yakınlaştırma hassasiyeti. */
  cameraSensitivity: number;
}

const SETTINGS_KEY = 'karaBayrak.settings';
export const DEFAULT_SETTINGS: Settings = { volume: 0.7, cameraSensitivity: 1 };

export function loadSettings(): Settings {
  try {
    const raw = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}');
    return {
      volume: typeof raw.volume === 'number' ? Math.min(1, Math.max(0, raw.volume)) : DEFAULT_SETTINGS.volume,
      cameraSensitivity:
        typeof raw.cameraSensitivity === 'number' ? Math.min(3, Math.max(0.2, raw.cameraSensitivity)) : DEFAULT_SETTINGS.cameraSensitivity,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(s: Settings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    /* yok say */
  }
}

export interface MenuApi {
  settings: Settings;
  hasSave(): boolean;
  newGame(): void;
  continueGame(): void;
  resume(): void;
  saveNow(): void;
  toMainMenu(): void;
}

type Screen = 'main' | 'pause' | 'settings' | 'confirmNew';

/** Ana menü, duraklat menüsü ve ayarlar. */
export class Menus {
  private readonly root: HTMLElement;
  private readonly panel: HTMLElement;
  private screen: Screen = 'main';
  private back: Screen = 'main';

  constructor(
    parent: HTMLElement,
    private readonly api: MenuApi,
  ) {
    this.root = el('div', 'overlay menu', undefined, parent);
    this.panel = el('div', 'menu-panel', undefined, this.root);
    this.root.hidden = true;
  }

  get isOpen(): boolean {
    return !this.root.hidden;
  }

  showMain(): void {
    this.show('main');
  }

  showPause(): void {
    this.show('pause');
  }

  hide(): void {
    this.root.hidden = true;
  }

  /** ESC: ayarlardan geri döner; duraklat menüsünde oyuna devam eder. true dönerse işlendi. */
  escape(): boolean {
    if (this.screen === 'settings' || this.screen === 'confirmNew') {
      this.show(this.back);
      return true;
    }
    return false;
  }

  private show(screen: Screen): void {
    this.screen = screen;
    this.root.hidden = false;
    this.root.classList.toggle('main', screen === 'main' || (screen !== 'pause' && this.back === 'main'));
    const p = this.panel;
    p.replaceChildren();

    if (screen === 'main') {
      this.back = 'main';
      el('div', 'flag-icon', undefined, p).innerHTML =
        '<svg viewBox="0 0 64 48" width="84" height="63" aria-hidden="true">' +
        '<rect x="5" y="2" width="3.5" height="45" rx="1.5" fill="#c9a36b"/>' +
        '<path d="M8.5 5 Q22 0 34 6 T60 6 V32 Q46 37 34 31 T8.5 32 Z" fill="#141418" stroke="#000" stroke-width="1"/>' +
        '<circle cx="33" cy="15" r="5.5" fill="#f3ead2"/><rect x="30" y="18" width="6" height="4" rx="1" fill="#f3ead2"/>' +
        '<circle cx="31" cy="14.5" r="1.3" fill="#141418"/><circle cx="35" cy="14.5" r="1.3" fill="#141418"/>' +
        '<path d="M24 22 L42 29 M42 22 L24 29" stroke="#f3ead2" stroke-width="2.4" stroke-linecap="round"/></svg>';
      el('h1', 'title', 'Kara Bayrak', p);
      el('div', 'subtitle', 'Şalupadan Korsan Krallığına', p);
      const cont = button('Devam Et', () => this.api.continueGame(), 'btn big', p);
      cont.disabled = !this.api.hasSave();
      button('Yeni Oyun', () => (this.api.hasSave() ? this.show('confirmNew') : this.api.newGame()), 'btn big primary', p);
      button('Ayarlar', () => this.show('settings'), 'btn big', p);
      el('div', 'controls', 'W/S yelken · A/D dümen · Q/E borda ateşi · F borda / liman · M harita · ESC duraklat · F1 hata ayıklama', p);
    } else if (screen === 'pause') {
      this.back = 'pause';
      el('h1', 'title small', 'Duraklatıldı', p);
      button('Devam', () => this.api.resume(), 'btn big primary', p);
      button('Kaydet', () => this.api.saveNow(), 'btn big', p);
      button('Ayarlar', () => this.show('settings'), 'btn big', p);
      button('Ana Menü', () => this.api.toMainMenu(), 'btn big', p);
      el('div', 'controls', 'W/S yelken · A/D dümen · Q/E borda ateşi · F borda / liman · M harita', p);
    } else if (screen === 'confirmNew') {
      el('h1', 'title small', 'Yeni Oyun', p);
      el('div', 'subtitle', 'Mevcut kayıt silinecek. Emin misin?', p);
      button('Evet, yeni oyun başlat', () => this.api.newGame(), 'btn big primary', p);
      button('Vazgeç', () => this.show(this.back), 'btn big', p);
    } else {
      const s = this.api.settings;
      el('h1', 'title small', 'Ayarlar', p);
      const slider = (label: string, min: number, max: number, step: number, value: number, set: (v: number) => void, show: (v: number) => string) => {
        const row = el('label', 'setting', undefined, p);
        el('span', undefined, label, row);
        const input = el('input', undefined, undefined, row);
        input.type = 'range';
        input.min = String(min);
        input.max = String(max);
        input.step = String(step);
        input.value = String(value);
        const out = el('span', 'setting-val', show(value), row);
        input.addEventListener('input', () => {
          const v = Number(input.value);
          set(v);
          out.textContent = show(v);
          saveSettings(s);
        });
      };
      slider('Ses seviyesi', 0, 1, 0.05, s.volume, (v) => (s.volume = v), (v) => `%${Math.round(v * 100)}`);
      el('div', 'dim center', 'Ses ve müzik ilerideki bir sürümde eklenecek.', p);
      slider('Kamera hassasiyeti', 0.2, 3, 0.1, s.cameraSensitivity, (v) => (s.cameraSensitivity = v), (v) => `x${v.toFixed(1)}`);
      button('Geri', () => this.show(this.back), 'btn big', p);
    }
  }
}
