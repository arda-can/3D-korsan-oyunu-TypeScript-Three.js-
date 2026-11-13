/** Klavye ve fare tekerleği durumu. "pressed" tuşlar kare başına bir kez okunur. */
export class Input {
  private readonly down = new Set<string>();
  private readonly pressed = new Set<string>();
  wheel = 0;

  constructor(target: Window = window) {
    target.addEventListener('keydown', (e) => {
      if (e.code === 'F1' || e.code === 'Tab') e.preventDefault();
      if ((e.target as HTMLElement | null)?.tagName === 'INPUT' && e.code !== 'Escape' && e.code !== 'F1') return;
      if (!e.repeat) this.pressed.add(e.code);
      this.down.add(e.code);
    });
    target.addEventListener('keyup', (e) => this.down.delete(e.code));
    target.addEventListener('blur', () => this.down.clear());
    target.addEventListener(
      'wheel',
      (e) => {
        this.wheel += e.deltaY;
      },
      { passive: true },
    );
  }

  isDown(code: string): boolean {
    return this.down.has(code);
  }

  wasPressed(code: string): boolean {
    return this.pressed.has(code);
  }

  endFrame(): void {
    this.pressed.clear();
    this.wheel = 0;
  }
}
