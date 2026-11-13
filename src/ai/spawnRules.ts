import { CONFIG, HALF_WORLD } from '../data/config';
import type { IslandDef } from '../data/islands';
import { clamp, dist, lerp } from '../logic/mathx';
import { randRange, type Rng } from '../logic/rng';

/** Büyüyen dünyadaki hedef gemi sayısı; oyuncu ilerledikçe üst sınıra çıkar. */
export function desiredEnemyCount(plundered: number): number {
  const s = CONFIG.spawn;
  return clamp(s.minEnemies + Math.floor(plundered / s.plunderPerExtraEnemy), s.minEnemies, s.maxEnemies);
}

/** Donanma gemisi doğma olasılığı: ilerledikçe yavaşça artar. */
export function navyChance(plundered: number): number {
  const s = CONFIG.spawn;
  return Math.min(s.navyChanceMax, s.navyChanceBase + plundered * s.navyChancePerPlunder);
}

export function isClearOfIslands(islands: readonly IslandDef[], x: number, z: number, margin: number): boolean {
  return islands.every((i) => dist(i.x, i.z, x, z) > i.radius + margin);
}

export interface SpawnPoint {
  x: number;
  z: number;
  heading: number;
}

export interface SpawnOptions {
  maxPlayerDist?: number;
  occupied?: readonly { x: number; z: number }[];
}

/**
 * Ticaret rotası (iki ada arası) üzerinde, oyuncudan uzak ve adalardan açık bir
 * doğma noktası seçer. Uygun nokta bulunamazsa null.
 */
export function pickSpawnPoint(
  rng: Rng,
  islands: readonly IslandDef[],
  px: number,
  pz: number,
  minPlayerDist: number = CONFIG.spawn.minPlayerDist,
  tries = 40,
  options: SpawnOptions = {},
): SpawnPoint | null {
  if (islands.length < 2) return null;
  const limit = HALF_WORLD - CONFIG.world.borderZone;
  for (let n = 0; n < tries; n++) {
    const a = islands[Math.floor(rng() * islands.length) % islands.length];
    let b = islands[Math.floor(rng() * islands.length) % islands.length];
    if (a === b) b = islands[(islands.indexOf(a) + 1) % islands.length];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz) || 1;
    const off = randRange(rng, -140, 140);
    let lo = 0.2;
    let hi = 0.8;
    if (Number.isFinite(options.maxPlayerDist)) {
      // Rotanın yerel menzil çemberi içinde kalan kısmını örnekle.
      // Özellikle dış adalarda bütün dünya üstünde körlemesine arama yapma.
      const rx = px - (a.x + (-dz / len) * off);
      const rz = pz - (a.z + (dx / len) * off);
      const along = (rx * dx + rz * dz) / len;
      const across = (rx * dz - rz * dx) / len;
      const radius = options.maxPlayerDist!;
      if (Math.abs(across) >= radius) continue;
      const reach = Math.sqrt(radius * radius - across * across);
      lo = Math.max(lo, (along - reach) / len);
      hi = Math.min(hi, (along + reach) / len);
      if (lo >= hi) continue;
    }
    const t = randRange(rng, lo, hi);
    const x = lerp(a.x, b.x, t) + (-dz / len) * off;
    const z = lerp(a.z, b.z, t) + (dx / len) * off;
    if (Math.abs(x) > limit || Math.abs(z) > limit) continue;
    const playerDist = dist(px, pz, x, z);
    if (playerDist < minPlayerDist || playerDist > (options.maxPlayerDist ?? Infinity)) continue;
    if (options.occupied?.some((p) => dist(p.x, p.z, x, z) < CONFIG.spawn.shipSpacing)) continue;
    if (!isClearOfIslands(islands, x, z, 70)) continue;
    const toward = rng() < 0.5 ? 1 : -1;
    return { x, z, heading: Math.atan2(dx * toward, dz * toward) };
  }
  return null;
}

/** Dolaşan gemi için bir sonraki hedef: rastgele bir adanın açıklarında bir nokta. */
export function pickWaypoint(rng: Rng, islands: readonly IslandDef[], x: number, z: number): { x: number; z: number } {
  // Zaten yanında olduğu adayı seçme
  const far = islands.filter((i) => dist(i.x, i.z, x, z) > i.radius + 320);
  const pool = far.length > 0 ? far : islands;
  const isl = pool[Math.floor(rng() * pool.length) % pool.length];
  const ang = randRange(rng, -Math.PI, Math.PI);
  const r = isl.radius + randRange(rng, 130, 220);
  return { x: isl.x + Math.sin(ang) * r, z: isl.z + Math.cos(ang) * r };
}
