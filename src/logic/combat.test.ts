import { describe, expect, it } from 'vitest';
import { CONFIG } from '../data/config';
import {
  aimOffsetFor,
  applyDamage,
  ballDamage,
  beamHeading,
  broadsideShots,
  isInBroadsideArc,
  launchVerticalSpeed,
  leadPoint,
  pointHitsShip,
  reloadTime,
  sideOfTarget,
  stepBall,
} from './combat';
import { DEG, angleDiff } from './mathx';
import { mulberry32 } from './rng';

const pose = { x: 0, z: 0, heading: 0 }; // +Z'ye bakıyor; iskele = +X, sancak = -X
const dims = { length: 22, width: 7.5 };

describe('borda geometrisi', () => {
  it('iskele sola (+X), sancak sağa (-X) bakar', () => {
    expect(Math.sin(beamHeading(0, 'port'))).toBeCloseTo(1);
    expect(Math.sin(beamHeading(0, 'starboard'))).toBeCloseTo(-1);
  });

  it('hedefin hangi bordada olduğunu bulur', () => {
    expect(sideOfTarget(pose, 100, 0)).toBe('port');
    expect(sideOfTarget(pose, -100, 0)).toBe('starboard');
    expect(sideOfTarget({ x: 0, z: 0, heading: Math.PI }, 100, 0)).toBe('starboard');
  });

  it('70 derecelik yay: bordaya ±35° içindeki hedefler', () => {
    expect(isInBroadsideArc(pose, 'port', 100, 0)).toBe(true);
    expect(isInBroadsideArc(pose, 'starboard', 100, 0)).toBe(false);
    const at = (deg: number) => [Math.cos(deg * DEG) * 100, Math.sin(deg * DEG) * 100] as const;
    expect(isInBroadsideArc(pose, 'port', ...at(34))).toBe(true);
    expect(isInBroadsideArc(pose, 'port', ...at(-34))).toBe(true);
    expect(isInBroadsideArc(pose, 'port', ...at(36))).toBe(false);
    // Tam baş ve kıç yay dışında
    expect(isInBroadsideArc(pose, 'port', 0, 100)).toBe(false);
    expect(isInBroadsideArc(pose, 'starboard', 0, -100)).toBe(false);
  });

  it('nişan sapması yay sınırına kırpılır', () => {
    expect(aimOffsetFor(pose, 'port', 100, 0)).toBeCloseTo(0);
    expect(Math.abs(aimOffsetFor(pose, 'port', 0, 100))).toBeCloseTo(35 * DEG);
    expect(Math.abs(aimOffsetFor(pose, 'port', 100, 20))).toBeLessThan(35 * DEG);
  });
});

describe('balistik', () => {
  it('gülle yaklaşık menzil kadar uzakta suya düşer', () => {
    const c = CONFIG.combat;
    const b = { x: 0, y: c.muzzleHeight, z: 0, vx: c.ballSpeed, vy: launchVerticalSpeed(), vz: 0 };
    let apex: number = b.y;
    let steps = 0;
    while (b.y > 0 && steps < 10000) {
      stepBall(b, 1 / 240);
      apex = Math.max(apex, b.y);
      steps++;
    }
    expect(b.x).toBeGreaterThan(c.range - 3);
    expect(b.x).toBeLessThan(c.range + 3);
    // "Hafif yay": tepe noktası isabet yüksekliğinin altında, namludan yüksek
    expect(apex).toBeGreaterThan(c.muzzleHeight);
    expect(apex).toBeLessThan(c.hitHeight);
  });

  it('yerçekimi dikey hızı azaltır', () => {
    const b = { x: 0, y: 5, z: 0, vx: 0, vy: 0, vz: 10 };
    stepBall(b, 0.5, 10);
    expect(b.vy).toBeCloseTo(-5);
    expect(b.z).toBeCloseTo(5);
    expect(b.y).toBeLessThan(5);
  });

  it('önden nişan: hedefin hızına göre ileri bir nokta verir', () => {
    const still = leadPoint(0, 0, 130, 0, 0, 0, 130);
    expect(still).toEqual({ x: 130, z: 0 });
    const moving = leadPoint(0, 0, 130, 0, 0, 20, 130); // 1 sn uçuş
    expect(moving.x).toBeCloseTo(130);
    expect(moving.z).toBeCloseTo(20);
  });
});

describe('borda salvosu', () => {
  it('top sayısı kadar gülle üretir', () => {
    for (const n of [1, 3, 6, 16]) {
      expect(broadsideShots(pose, dims, n, 'port', mulberry32(1))).toHaveLength(n);
    }
    expect(broadsideShots(pose, dims, 0, 'port', mulberry32(1))).toHaveLength(0);
  });

  it('gülleler doğru bordadan, yay içinde ve dışarı doğru çıkar', () => {
    const half = (CONFIG.combat.arcDeg / 2) * DEG;
    for (const side of ['port', 'starboard'] as const) {
      const sign = side === 'port' ? 1 : -1;
      for (const s of broadsideShots(pose, dims, 8, side, mulberry32(5))) {
        expect(Math.sign(s.vx)).toBe(sign);
        expect(Math.sign(s.x)).toBe(sign);
        const dir = Math.atan2(s.vx, s.vz);
        expect(Math.abs(angleDiff(dir, beamHeading(0, side)))).toBeLessThanOrEqual(half + 1e-9);
        expect(s.y).toBe(CONFIG.combat.muzzleHeight);
        expect(s.delay).toBeGreaterThanOrEqual(0);
        expect(s.delay).toBeLessThanOrEqual(CONFIG.combat.salvoStagger);
      }
    }
  });

  it('nişansız salvo dar bir yelpazede kalır', () => {
    const maxOff = (CONFIG.combat.fanDeg / 2 + CONFIG.combat.jitterDeg) * DEG;
    for (const s of broadsideShots(pose, dims, 6, 'port', mulberry32(9))) {
      const dir = Math.atan2(s.vx, s.vz);
      expect(Math.abs(angleDiff(dir, Math.PI / 2))).toBeLessThanOrEqual(maxOff + 1e-9);
    }
  });

  it('nişan sapması salvoyu döndürür ama yay dışına çıkarmaz', () => {
    const half = (CONFIG.combat.arcDeg / 2) * DEG;
    const shots = broadsideShots(pose, dims, 3, 'port', mulberry32(2), 5);
    for (const s of shots) {
      const off = angleDiff(Math.atan2(s.vx, s.vz), Math.PI / 2);
      expect(off).toBeCloseTo(half);
    }
  });

  it('toplar gövde boyunca dizilir', () => {
    const shots = broadsideShots(pose, dims, 3, 'port', mulberry32(2));
    const zs = shots.map((s) => s.z);
    expect(Math.max(...zs) - Math.min(...zs)).toBeCloseTo(dims.length * 0.6);
  });

  it('geminin yönüyle birlikte döner', () => {
    const east = { x: 0, z: 0, heading: Math.PI / 2 }; // +X'e bakıyor; iskele = -Z
    for (const s of broadsideShots(east, dims, 3, 'port', mulberry32(4))) {
      expect(s.vz).toBeLessThan(0);
    }
  });
});

describe('isabet', () => {
  const ship = { x: 100, z: 50, heading: 0, length: 22, width: 8 };

  it('gövde kutusunun içi isabet, dışı ıska', () => {
    expect(pointHitsShip(100, 2, 50, ship)).toBe(true);
    expect(pointHitsShip(103.9, 2, 60.9, ship)).toBe(true);
    expect(pointHitsShip(104.1, 2, 50, ship)).toBe(false);
    expect(pointHitsShip(100, 2, 61.1, ship)).toBe(false);
  });

  it('yüksekten geçen gülle isabet etmez', () => {
    expect(pointHitsShip(100, CONFIG.combat.hitHeight + 0.1, 50, ship)).toBe(false);
  });

  it('kutu geminin yönüyle döner', () => {
    const turned = { ...ship, heading: Math.PI / 2 }; // uzun eksen artık X
    expect(pointHitsShip(110, 2, 50, turned)).toBe(true);
    expect(pointHitsShip(100, 2, 60, turned)).toBe(false);
  });
});

describe('hasar ve dolma', () => {
  it('Toplar: seviye başına +%12 hasar', () => {
    expect(ballDamage(10, 0)).toBe(10);
    expect(ballDamage(10, 1)).toBeCloseTo(11.2);
    expect(ballDamage(10, 5)).toBeCloseTo(16);
  });

  it('Top Ekibi: seviye başına -%8 dolma süresi (4 sn taban)', () => {
    expect(reloadTime(4, 0)).toBe(4);
    expect(reloadTime(4, 1)).toBeCloseTo(3.68);
    expect(reloadTime(4, 5)).toBeCloseTo(2.4);
  });

  it('can sıfırın altına inmez, negatif hasar iyileştirmez', () => {
    expect(applyDamage(50, 20)).toBe(30);
    expect(applyDamage(10, 25)).toBe(0);
    expect(applyDamage(10, -5)).toBe(10);
  });
});
