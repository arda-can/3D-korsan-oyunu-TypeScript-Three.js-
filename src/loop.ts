export const FIXED_DT = 1 / 60;
const MAX_STEPS = 5;

/**
 * Sabit zaman adımlı döngü: fizik 60 Hz'de adımlanır, çizim ekran hızında yapılır.
 * render'a verilen alpha, son iki fizik adımı arasındaki ara değerleme oranıdır.
 */
export class FixedLoop {
  private acc = 0;
  private last = 0;
  private running = false;

  constructor(
    private readonly step: (dt: number) => void,
    private readonly render: (alpha: number, frameDt: number) => void,
  ) {}

  start(): void {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    requestAnimationFrame(this.tick);
  }

  private tick = (now: number): void => {
    if (!this.running) return;
    const frameDt = Math.min(0.25, (now - this.last) / 1000);
    this.last = now;
    this.acc += frameDt;
    let steps = 0;
    while (this.acc >= FIXED_DT && steps < MAX_STEPS) {
      this.step(FIXED_DT);
      this.acc -= FIXED_DT;
      steps++;
    }
    if (steps === MAX_STEPS) this.acc = 0; // geride kaldıysak birikmeyi at
    this.render(this.acc / FIXED_DT, frameDt);
    requestAnimationFrame(this.tick);
  };
}
