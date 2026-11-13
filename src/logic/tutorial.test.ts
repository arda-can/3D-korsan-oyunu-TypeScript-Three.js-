import { describe, expect, it } from 'vitest';
import {
  MIN_STEP_TIME,
  TUTORIAL_STEPS,
  TURN_GOAL,
  WIND_STEP_TIMEOUT,
  TutorialState,
  isTutorialDone,
  setTutorialDone,
  type TutorialProgress,
} from './tutorial';

const prog = (over: Partial<TutorialProgress> = {}): TutorialProgress => ({
  dt: 0.5,
  sail: 0,
  heading: 0,
  speedFrac: 0,
  shotsFired: 0,
  plundered: 0,
  portVisits: 0,
  ...over,
});
const base = { shots: 0, plundered: 0, ports: 0 };

/** Aynı girdiyle belirli süre ilerlet. */
function run(t: TutorialState, seconds: number, over: Partial<TutorialProgress> = {}): void {
  for (let s = 0; s < seconds; s += 0.5) t.update(prog(over));
}

describe('öğretici', () => {
  it('6 adım var ve her adımın başlığı ve metni dolu', () => {
    expect(TUTORIAL_STEPS).toHaveLength(6);
    for (const s of TUTORIAL_STEPS) {
      expect(s.title.length).toBeGreaterThan(2);
      expect(s.text.length).toBeGreaterThan(20);
      expect(/faz|sürüm/i.test(s.text)).toBe(false);
    }
  });

  it('ilk adım yelken açılınca ilerler; hemen değil, en az MIN_STEP_TIME sonra', () => {
    const t = new TutorialState(base);
    expect(t.step?.id).toBe('sail');
    expect(t.update(prog({ sail: 2, dt: 0.5 }))).toBe(false); // yelken zaten açık ama adım daha yeni
    expect(t.index).toBe(0);
    run(t, MIN_STEP_TIME, { sail: 2 });
    expect(t.step?.id).toBe('steer');
  });

  it('dümen adımı yeterli dönüş birikince geçer, ileri-geri titremek sayılmaz', () => {
    const t = new TutorialState(base);
    run(t, 2, { sail: 1 });
    expect(t.step?.id).toBe('steer');
    // Sabit yön: ilerlemez
    run(t, 5, { sail: 1, heading: 0 });
    expect(t.step?.id).toBe('steer');
    // Büyük dönüş: ilerler (birikimli mutlak dönüş)
    for (let i = 0; i < 4; i++) t.update(prog({ sail: 1, heading: (i + 1) * (TURN_GOAL / 3) }));
    run(t, MIN_STEP_TIME, { sail: 1, heading: TURN_GOAL * 1.4 });
    expect(t.step?.id).toBe('wind');
  });

  it('rüzgâr adımı hız yeterince artınca ya da süre dolunca geçer', () => {
    const a = new TutorialState(base);
    run(a, 2, { sail: 1 });
    for (let i = 0; i < 4; i++) a.update(prog({ sail: 1, heading: (i + 1) * 0.3 }));
    run(a, 2, { sail: 1, heading: 1.2 });
    expect(a.step?.id).toBe('wind');
    run(a, 3, { sail: 1, heading: 1.2, speedFrac: 0.3 });
    expect(a.step?.id).toBe('wind');
    run(a, 2, { sail: 1, heading: 1.2, speedFrac: 0.9 });
    expect(a.step?.id).toBe('fire');

    const b = new TutorialState(base);
    b.index = 2; // doğrudan rüzgâr adımı
    run(b, WIND_STEP_TIMEOUT - 1, { speedFrac: 0.2 });
    expect(b.step?.id).toBe('wind');
    run(b, 2, { speedFrac: 0.2 });
    expect(b.step?.id).toBe('fire');
  });

  it('ateş, yağma ve liman adımları yalnızca başlangıçtan sonraki artışla ilerler', () => {
    const t = new TutorialState({ shots: 3, plundered: 2, ports: 1 });
    t.index = 3;
    run(t, 3, { shotsFired: 3 });
    expect(t.step?.id).toBe('fire');
    run(t, 2, { shotsFired: 4 });
    expect(t.step?.id).toBe('plunder');
    run(t, 3, { plundered: 2 });
    expect(t.step?.id).toBe('plunder');
    run(t, 2, { plundered: 3 });
    expect(t.step?.id).toBe('port');
    run(t, 3, { portVisits: 1 });
    expect(t.done).toBe(false);
    run(t, 2, { portVisits: 2 });
    expect(t.done).toBe(true);
    expect(t.step).toBeNull();
  });

  it('atlanınca biter ve bir daha ilerlemez', () => {
    const t = new TutorialState(base);
    t.skip();
    expect(t.done).toBe(true);
    expect(t.update(prog({ sail: 2 }))).toBe(false);
  });

  it('tamamlanma bilgisi depolamadan okunur/yazılır; depolama hatası çökertmez', () => {
    const m = new Map<string, string>();
    const store = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
    expect(isTutorialDone(store)).toBe(false);
    setTutorialDone(store, true);
    expect(isTutorialDone(store)).toBe(true);
    setTutorialDone(store, false);
    expect(isTutorialDone(store)).toBe(false);
    const broken = { getItem: () => { throw new Error('x'); }, setItem: () => { throw new Error('x'); }, removeItem: () => { throw new Error('x'); } };
    expect(isTutorialDone(broken)).toBe(false);
    expect(() => setTutorialDone(broken, true)).not.toThrow();
    expect(isTutorialDone(null)).toBe(false);
  });
});
