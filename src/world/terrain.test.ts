import { describe, expect, it } from 'vitest';
import { CONFIG } from '../data/config';
import { ISLANDS } from '../data/islands';
import { hashString, mulberry32 } from '../logic/rng';
import { TERRAIN_SPECS, Terrain } from './terrain';

const make = (id: string, R: number, style: keyof typeof TERRAIN_SPECS) => new Terrain(R, TERRAIN_SPECS[style], mulberry32(hashString(id)));

describe('ada arazisi', () => {
  it('her ada için çarpışma çevresi suyun altında kalır (gemi karaya değil, sığlığa çarpar)', () => {
    for (const isl of ISLANDS) {
      const t = make(isl.id, isl.radius, isl.style);
      const solid = isl.radius * CONFIG.world.islandSolid;
      for (let k = 0; k < 90; k++) {
        const th = (k / 90) * Math.PI * 2;
        const h = t.heightAt(Math.sin(th) * solid, Math.cos(th) * solid);
        expect(h, `${isl.id} açı ${th.toFixed(2)}`).toBeLessThan(0.2);
      }
    }
  });

  it('kıyı çizgisi çarpışma çevresinin içinde, merkezde kara vardır', () => {
    for (const isl of ISLANDS) {
      const t = make(isl.id, isl.radius, isl.style);
      for (let k = 0; k < 90; k++) {
        const th = (k / 90) * Math.PI * 2;
        expect(t.coastRadius(th)).toBeLessThan(isl.radius * CONFIG.world.islandSolid);
        expect(t.coastRadius(th)).toBeGreaterThan(isl.radius * 0.6);
      }
      if (!TERRAIN_SPECS[isl.style].lagoon) expect(t.heightAt(0, 0)).toBeGreaterThan(1);
    }
  });

  it('aynı tohum aynı araziyi verir; farklı adalar farklıdır', () => {
    const a = make('x', 100, 'port');
    const b = make('x', 100, 'port');
    const c = make('y', 100, 'port');
    expect(a.heightAt(10, 20)).toBe(b.heightAt(10, 20));
    expect(a.coastRadius(1)).not.toBe(c.coastRadius(1));
  });

  it('atol ortasında lagün (su altında), halkada kara vardır', () => {
    const t = make('atol', 100, 'atoll');
    expect(t.heightAt(0, 0)).toBeLessThan(-1);
    let land = 0;
    for (let k = 0; k < 90; k++) {
      const th = (k / 90) * Math.PI * 2;
      if (t.heightAt(Math.sin(th) * 70, Math.cos(th) * 70) > 0) land++;
    }
    expect(land).toBeGreaterThan(60);
    expect(land).toBeLessThan(90); // geçit
  });

  it('mesa tepesi düz, dikilitaş ada yüksektir', () => {
    const m = make('mesa', 115, 'mesa');
    const top = [m.heightAt(0, -12), m.heightAt(8, -15), m.heightAt(-6, -10)];
    expect(Math.max(...top) - Math.min(...top)).toBeLessThan(3);
    const s = make('spire', 100, 'spires');
    let max = 0;
    for (let x = -80; x <= 80; x += 4) for (let z = -80; z <= 80; z += 4) max = Math.max(max, s.heightAt(x, z));
    expect(max).toBeGreaterThan(30);
  });

  it('eğim ve kıyı gürültüsü sonlu değerlerdir', () => {
    for (const isl of ISLANDS) {
      const t = make(isl.id, isl.radius, isl.style);
      for (let i = 0; i < 40; i++) {
        const x = (i - 20) * isl.radius * 0.05;
        const z = (20 - i) * isl.radius * 0.04;
        expect(Number.isFinite(t.heightAt(x, z))).toBe(true);
        expect(Number.isFinite(t.slopeAt(x, z))).toBe(true);
      }
    }
  });
});
