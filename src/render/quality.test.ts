import { describe, expect, it } from 'vitest';
import { DEFAULT_QUALITY, PIXEL_BUDGET, RESOLUTION_CHOICES, parseQuality, pixelRatioFor } from './quality';

const pixels = (dpr: number, w: number, h: number) => w * h * dpr * dpr;

describe('çözünürlük (piksel oranı)', () => {
  it('otomatik: normal ekranda cihaz oranı korunur', () => {
    expect(pixelRatioFor(1, 1600, 900, 'auto')).toBe(1);
    expect(pixelRatioFor(1, 1920, 1080, 'auto')).toBe(1);
    expect(pixelRatioFor(1.25, 1536, 864, 'auto')).toBeCloseTo(1.25);
  });

  it('otomatik: yüksek DPI ekranda çizilen piksel bütçeyi aşmaz', () => {
    for (const [dpr, w, h] of [[2, 1920, 1080], [2, 1440, 900], [2, 2560, 1440], [1, 3840, 2160], [2, 1728, 1117]] as const) {
      const r = pixelRatioFor(dpr, w, h, 'auto');
      expect(pixels(r, w, h)).toBeLessThanOrEqual(PIXEL_BUDGET * 1.001);
      expect(r).toBeLessThanOrEqual(Math.min(dpr, 2));
    }
  });

  it('otomatik: ölçülen kötü durum (1920x1080 @2) bütçeye indirilir; 1080p@1x ve referans dokunulmaz', () => {
    expect(pixelRatioFor(2, 1920, 1080, 'auto')).toBeCloseTo(1.12, 2);
    expect(pixelRatioFor(1, 1600, 900, 'auto')).toBe(1);
    expect(pixelRatioFor(1, 1920, 1080, 'auto')).toBe(1);
  });

  it('manuel seçenekler cihaz oranının yüzdesidir ve 0,5-2 aralığında kalır', () => {
    expect(pixelRatioFor(2, 1920, 1080, 100)).toBe(2);
    expect(pixelRatioFor(2, 1920, 1080, 75)).toBe(1.5);
    expect(pixelRatioFor(2, 1920, 1080, 50)).toBe(1);
    expect(pixelRatioFor(1, 1920, 1080, 50)).toBe(0.5);
    expect(pixelRatioFor(3, 800, 600, 100)).toBe(2); // 3x cihaz oranı 2'de kesilir
  });

  it('geçersiz girdiler çökertmez', () => {
    expect(pixelRatioFor(NaN, 1600, 900, 'auto')).toBe(1);
    expect(pixelRatioFor(0, 0, 0, 'auto')).toBeGreaterThanOrEqual(0.5);
    expect(pixelRatioFor(2, 1e6, 1e6, 'auto')).toBe(0.5);
  });

  it('kalite ayarı ayrıştırma: geçersiz değerler varsayılana döner', () => {
    expect(parseQuality(undefined)).toEqual(DEFAULT_QUALITY);
    expect(parseQuality({ resolution: 75, shadows: false })).toEqual({ resolution: 75, shadows: false });
    expect(parseQuality({ resolution: 33, shadows: 'evet' })).toEqual(DEFAULT_QUALITY);
    for (const r of RESOLUTION_CHOICES) expect(parseQuality({ resolution: r }).resolution).toBe(r);
  });
});
