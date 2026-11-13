import type { IslandStyle } from '../data/islands';
import { angleDiff, clamp } from '../logic/mathx';
import { randRange, type Rng } from '../logic/rng';

/** Ada arazisi: Three.js'ten bağımsız yükseklik fonksiyonu. Su seviyesi y = 0. */
export interface Hill {
  /** Merkezden yön açısı (heading kuralı: 0 = +Z/güney, PI = kuzey). */
  a: number;
  /** Merkeze uzaklık (yarıçapın oranı). */
  d: number;
  /** Tepe yüksekliği. */
  h: number;
  /** Yayılma (yarıçapın oranı). */
  r: number;
}

export interface TerrainSpec {
  /** Kıyı çizgisinin yarıçapa oranı. */
  coast: number;
  /** Kıyının düzensizliği (oran). */
  coastNoise: number;
  /** Kıyıdan içeride düzlük yüksekliği. */
  baseH: number;
  hills: Hill[];
  /** Mesa gibi düz tepeler için üst sınır. */
  plateau?: number;
  /** Yüzey pürüzü. */
  ripple?: number;
  /** Halka (atol) ada: iç lagün, bir yerinde geçit. */
  lagoon?: { r: number; width: number; height: number; gap: number };
  /** Zemin renginde kum bu yüksekliğe kadar sürer (geniş plaj için artırılır). */
  sandTop?: number;
  /** Bu yüksekliğin üstü kaya rengi. */
  rockFrom?: number;
}

const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

const N = Math.PI;

export const TERRAIN_SPECS: Record<IslandStyle, TerrainSpec> = {
  port: {
    coast: 0.9, coastNoise: 0.05, baseH: 3.4, ripple: 0.6, rockFrom: 17,
    hills: [
      { a: N, d: 0.36, h: 38, r: 0.3 },
      { a: N + 0.9, d: 0.52, h: 22, r: 0.22 },
      { a: N - 1.0, d: 0.5, h: 16, r: 0.2 },
    ],
  },
  cliffs: {
    coast: 0.9, coastNoise: 0.06, baseH: 2.6, ripple: 0.5, rockFrom: 12,
    hills: [
      { a: N, d: 0.3, h: 40, r: 0.26 },
      { a: N + 1.2, d: 0.42, h: 30, r: 0.22 },
      { a: N - 1.1, d: 0.4, h: 24, r: 0.2 },
    ],
  },
  atoll: { coast: 0.9, coastNoise: 0.05, baseH: 0, lagoon: { r: 0.7, width: 0.16, height: 3.8, gap: 2.7 }, hills: [] },
  cape: {
    coast: 0.9, coastNoise: 0.07, baseH: 2.8, ripple: 0.7, rockFrom: 12,
    hills: [
      { a: N, d: 0.34, h: 46, r: 0.2 },
      { a: N + 0.8, d: 0.45, h: 32, r: 0.17 },
      { a: N - 0.7, d: 0.46, h: 28, r: 0.16 },
      { a: N + 2.1, d: 0.4, h: 18, r: 0.2 },
    ],
  },
  beach: {
    coast: 0.92, coastNoise: 0.04, baseH: 1.4, ripple: 0.35, sandTop: 3.4, rockFrom: 14,
    hills: [{ a: N, d: 0.3, h: 8, r: 0.3 }],
  },
  fortress: {
    coast: 0.9, coastNoise: 0.04, baseH: 3.0, ripple: 0.4, rockFrom: 18,
    hills: [{ a: 0, d: 0.1, h: 20, r: 0.4 }],
  },
  cove: {
    coast: 0.9, coastNoise: 0.08, baseH: 2.8, ripple: 0.6, rockFrom: 16,
    hills: [
      { a: N, d: 0.4, h: 22, r: 0.28 },
      { a: N + 1.3, d: 0.45, h: 18, r: 0.24 },
      { a: N - 1.3, d: 0.45, h: 18, r: 0.24 },
    ],
  },
  reef: {
    coast: 0.9, coastNoise: 0.06, baseH: 0, lagoon: { r: 0.62, width: 0.2, height: 3.2, gap: 1.0 }, hills: [],
  },
  rocky: {
    coast: 0.9, coastNoise: 0.1, baseH: 1.6, ripple: 1.1, rockFrom: 6,
    hills: [
      { a: N, d: 0.3, h: 26, r: 0.2 },
      { a: N + 1.5, d: 0.4, h: 20, r: 0.18 },
      { a: 0.9, d: 0.38, h: 22, r: 0.17 },
      { a: -0.6, d: 0.3, h: 14, r: 0.18 },
    ],
  },
  coral: {
    coast: 0.88, coastNoise: 0.07, baseH: 1.0, ripple: 0.3, sandTop: 3.2,
    hills: [{ a: N, d: 0.2, h: 4, r: 0.3 }],
  },
  spires: {
    coast: 0.86, coastNoise: 0.08, baseH: 0.9, ripple: 0.5, rockFrom: 4,
    hills: [
      { a: N, d: 0.2, h: 62, r: 0.085 },
      { a: N + 1.3, d: 0.4, h: 48, r: 0.075 },
      { a: N - 1.1, d: 0.36, h: 54, r: 0.08 },
      { a: 0.8, d: 0.3, h: 40, r: 0.07 },
      { a: -2.0, d: 0.44, h: 34, r: 0.07 },
      { a: 2.3, d: 0.18, h: 28, r: 0.06 },
    ],
  },
  mesa: {
    coast: 0.9, coastNoise: 0.06, baseH: 1.8, ripple: 0.5, plateau: 27, rockFrom: 6,
    hills: [{ a: N, d: 0.12, h: 40, r: 0.5 }],
  },
  village: {
    coast: 0.9, coastNoise: 0.04, baseH: 2.4, ripple: 0.4,
    hills: [{ a: N, d: 0.35, h: 9, r: 0.3 }],
  },
  lagoon: { coast: 0.9, coastNoise: 0.04, baseH: 0, lagoon: { r: 0.72, width: 0.15, height: 3.4, gap: -1.9 }, hills: [] },
  jungle: {
    coast: 0.9, coastNoise: 0.06, baseH: 3.2, ripple: 0.9, rockFrom: 22,
    hills: [
      { a: N, d: 0.3, h: 22, r: 0.28 },
      { a: 1.2, d: 0.42, h: 16, r: 0.22 },
      { a: -1.4, d: 0.4, h: 14, r: 0.22 },
    ],
  },
  lighthouse: {
    coast: 0.88, coastNoise: 0.08, baseH: 1.8, ripple: 0.8, rockFrom: 8,
    hills: [
      { a: 0.8, d: 0.12, h: 24, r: 0.34 },
      { a: N, d: 0.4, h: 12, r: 0.22 },
    ],
  },
};

export class Terrain {
  private readonly p: number[];

  constructor(
    readonly R: number,
    readonly spec: TerrainSpec,
    rng: Rng,
  ) {
    this.p = Array.from({ length: 8 }, () => randRange(rng, 0, Math.PI * 2));
  }

  /** Açıya bağlı, yaklaşık [-1, 1] aralığında düzgün gürültü. */
  private n(th: number): number {
    const p = this.p;
    return 0.5 * Math.sin(2 * th + p[0]) + 0.3 * Math.sin(3 * th + p[1]) + 0.2 * Math.sin(5 * th + p[2]);
  }

  /** Verilen yönde kıyı çizgisinin yarıçapı (dış kenar). */
  coastRadius(th: number): number {
    const s = this.spec;
    if (s.lagoon) return this.R * s.lagoon.r * (1 + s.coastNoise * this.n(th)) + s.lagoon.width * this.R * 0.9;
    // Kıyı hiçbir yönde çarpışma çevresine (0.95 R) yaklaşamaz
    return Math.min(this.R * 0.925, this.R * s.coast * (1 + s.coastNoise * this.n(th)));
  }

  private ripple(x: number, z: number): number {
    const p = this.p;
    return 0.5 * Math.sin(x * 0.09 + p[3]) * Math.sin(z * 0.08 + p[4]) + 0.5 * Math.sin(x * 0.17 + z * 0.13 + p[5]);
  }

  heightAt(x: number, z: number): number {
    const { R, spec } = this;
    const r = Math.hypot(x, z);
    const th = Math.atan2(x, z);

    if (spec.lagoon) {
      const l = spec.lagoon;
      const rr = R * l.r * (1 + spec.coastNoise * this.n(th));
      const w = l.width * R;
      const gap = 1 - 0.97 * Math.exp(-Math.pow(angleDiff(th, l.gap) / 0.2, 2));
      const ring = Math.exp(-Math.pow((r - rr) / w, 2)) * gap;
      const rip = ring * (spec.ripple ?? 0.5) * this.ripple(x, z);
      return -3.4 + ring * (l.height + 3.4) + rip;
    }

    const Rc = this.coastRadius(th);
    const d = (Rc - r) / R;
    const shelf = d < 0 ? d * 45 : Math.min(d * 14, 2.3);
    const land = smooth(0.1, 0.4, d);
    let t = spec.baseH;
    for (const hl of spec.hills) {
      const hx = Math.sin(hl.a) * hl.d * R;
      const hz = Math.cos(hl.a) * hl.d * R;
      const q = Math.hypot(x - hx, z - hz) / (hl.r * R);
      t += hl.h * Math.exp(-q * q * 1.6);
    }
    if (spec.plateau !== undefined) t = Math.min(t, spec.plateau);
    t += (spec.ripple ?? 0) * this.ripple(x, z) * Math.min(1, t / 3);
    return shelf + land * t;
  }

  /** Eğim: komşu örneklerle en büyük yükseklik farkı / mesafe. */
  slopeAt(x: number, z: number, step = 2): number {
    const h = this.heightAt(x, z);
    return Math.max(
      Math.abs(this.heightAt(x + step, z) - h),
      Math.abs(this.heightAt(x - step, z) - h),
      Math.abs(this.heightAt(x, z + step) - h),
      Math.abs(this.heightAt(x, z - step) - h),
    ) / step;
  }
}
