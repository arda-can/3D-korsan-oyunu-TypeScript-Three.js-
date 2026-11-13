import { CONFIG } from '../data/config';
import { angleDiff, lerp, moveToward, wrapAngle } from './mathx';
import { randRange, type Rng } from './rng';

/** dir: rüzgârın ESTİĞİ yön (gemi yönüyle aynı açı kuralı). */
export interface WindState {
  dir: number;
  target: number;
  /** Bir sonraki yön değişimine kalan süre (sn). */
  timer: number;
}

export function createWind(rng: Rng): WindState {
  const dir = wrapAngle(randRange(rng, -Math.PI, Math.PI));
  return { dir, target: dir, timer: randRange(rng, CONFIG.wind.changeMinSec, CONFIG.wind.changeMaxSec) };
}

/**
 * Rüzgâr hız çarpanı: arkadan 1.0, yandan 0.75, karşıdan 0.35;
 * aradaki açılarda doğrusal geçiş.
 */
export function windMultiplier(heading: number, windDir: number): number {
  const a = Math.abs(angleDiff(heading, windDir)); // 0 = rüzgâr tam arkadan
  const { tail, beam, head } = CONFIG.wind;
  const half = Math.PI / 2;
  if (a <= half) return lerp(tail, beam, a / half);
  return lerp(beam, head, Math.min(1, (a - half) / half));
}

export function updateWind(w: WindState, dt: number, rng: Rng): void {
  w.timer -= dt;
  if (w.timer <= 0) {
    w.target = w.dir + randRange(rng, -CONFIG.wind.maxShift, CONFIG.wind.maxShift);
    w.timer = randRange(rng, CONFIG.wind.changeMinSec, CONFIG.wind.changeMaxSec);
  }
  const diff = angleDiff(w.target, w.dir);
  const step = moveToward(0, diff, CONFIG.wind.turnRate * dt);
  w.dir = wrapAngle(w.dir + step);
}
