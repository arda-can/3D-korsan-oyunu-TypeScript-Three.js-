import { CONFIG } from '../data/config';
import type { EnemyDef } from '../data/enemies';
import { GOODS, GOOD_IDS } from '../data/goods';
import type { GoodId } from '../data/types';
import { cargoUsed } from './economy';
import type { PlayerState } from './player';
import { randInt, type Rng } from './rng';

export interface Loot {
  gold: number;
  goods: Partial<Record<GoodId, number>>;
}

export function emptyLoot(): Loot {
  return { gold: 0, goods: {} };
}

export function lootUnits(loot: Loot): number {
  let n = 0;
  for (const g of GOOD_IDS) n += loot.goods[g] ?? 0;
  return n;
}

export function isLootEmpty(loot: Loot): boolean {
  return loot.gold <= 0 && lootUnits(loot) <= 0;
}

/** Düşman tipinin ganimet tablosundan rastgele ganimet üretir. */
export function generateLoot(def: EnemyDef, rng: Rng): Loot {
  const loot: Loot = { gold: randInt(rng, def.loot.gold[0], def.loot.gold[1]), goods: {} };
  for (const e of def.loot.goods) {
    if (rng() < e.chance) {
      const n = randInt(rng, e.min, e.max);
      if (n > 0) loot.goods[e.good] = (loot.goods[e.good] ?? 0) + n;
    }
  }
  return loot;
}

export interface TakeResult {
  gold: number;
  goods: Partial<Record<GoodId, number>>;
  units: number;
  /** Ambar dolduğu için alınamayan mal sayısı. */
  leftBehind: number;
}

/**
 * Ganimeti oyuncuya ekler. Altının tamamı alınır; mallar ambar kapasitesine
 * kadar, en değerliden başlayarak alınır. Fazlası alınamaz.
 */
export function takeLoot(player: PlayerState, loot: Loot, capacity: number): TakeResult {
  const res: TakeResult = { gold: Math.max(0, loot.gold), goods: {}, units: 0, leftBehind: 0 };
  player.gold += res.gold;
  let free = Math.max(0, capacity - cargoUsed(player.cargo));
  const order = [...GOOD_IDS].sort((a, b) => GOODS[b].basePrice - GOODS[a].basePrice);
  for (const g of order) {
    const have = loot.goods[g] ?? 0;
    if (have <= 0) continue;
    const take = Math.min(have, free);
    if (take > 0) {
      player.cargo[g] += take;
      res.goods[g] = take;
      res.units += take;
      free -= take;
    }
    res.leftBehind += have - take;
  }
  return res;
}

/** Batırılan gemiden geriye kalan ganimet (yarısı, aşağı yuvarlanır). */
export function sinkLoot(loot: Loot, frac: number = CONFIG.loot.sinkFrac): Loot {
  const out: Loot = { gold: Math.floor(loot.gold * frac), goods: {} };
  for (const g of GOOD_IDS) {
    const n = Math.floor((loot.goods[g] ?? 0) * frac);
    if (n > 0) out.goods[g] = n;
  }
  return out;
}

/** Ganimeti en fazla `count` sandığa böler; boş sandık üretmez, toplam korunur. */
export function splitIntoCrates(loot: Loot, count: number, rng: Rng): Loot[] {
  const n = Math.max(1, Math.floor(count));
  const crates: Loot[] = Array.from({ length: n }, emptyLoot);
  const baseGold = Math.floor(loot.gold / n);
  crates.forEach((c, i) => (c.gold = baseGold + (i < loot.gold - baseGold * n ? 1 : 0)));
  for (const g of GOOD_IDS) {
    const units = loot.goods[g] ?? 0;
    for (let i = 0; i < units; i++) {
      const c = crates[Math.min(n - 1, Math.floor(rng() * n))];
      c.goods[g] = (c.goods[g] ?? 0) + 1;
    }
  }
  return crates.filter((c) => !isLootEmpty(c));
}
