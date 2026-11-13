import { CONFIG } from '../data/config';
import type { IslandDef } from '../data/islands';
import { SHIPS, UPGRADE_COST_MULT } from '../data/ships';
import type { ShipId, UpgradeId } from '../data/types';
import { UPGRADES } from '../data/upgrades';
import { reloadTime } from './combat';
import { DEG } from './mathx';
import type { PlayerState } from './player';

export interface ShipStats {
  maxHp: number;
  cannonsPerSide: number;
  damageMult: number;
  maxSpeed: number;
  /** rad/sn */
  turnRate: number;
  cargo: number;
  reloadSec: number;
  crew: number;
}

/** Gemi + geliştirmelerden etkin değerleri hesaplar. */
export function computeStats(shipId: ShipId, upgrades: Record<UpgradeId, number>): ShipStats {
  const s = SHIPS[shipId];
  const lv = (id: UpgradeId) => upgrades[id] ?? 0;
  return {
    maxHp: Math.round(s.hp * (1 + UPGRADES.hull.perLevel * lv('hull'))),
    cannonsPerSide: s.cannonsPerSide,
    damageMult: 1 + UPGRADES.cannons.perLevel * lv('cannons'),
    maxSpeed: s.maxSpeed * (1 + UPGRADES.sails.perLevel * lv('sails')),
    turnRate: s.turnRateDeg * DEG * (1 + UPGRADES.rudder.perLevel * lv('rudder')),
    cargo: Math.floor(s.cargo * (1 + UPGRADES.cargo.perLevel * lv('cargo'))),
    reloadSec: reloadTime(CONFIG.combat.reloadSec, lv('gunCrew')),
    crew: s.crew,
  };
}

/** Mevcut seviyeden bir sonrakine geçiş fiyatı: taban x 1.6^seviye. */
export function upgradeCost(id: UpgradeId, currentLevel: number, shipId: ShipId = 'sloop'): number {
  return Math.round(UPGRADES[id].basePrice * UPGRADE_COST_MULT[shipId] * Math.pow(CONFIG.upgrades.priceGrowth, currentLevel));
}

export type UpgradeBlock = 'max' | 'islandLimit' | 'noShipyard' | 'gold';
export type UpgradeCheck = { ok: true; cost: number } | { ok: false; reason: UpgradeBlock; cost: number };

export function checkUpgrade(player: PlayerState, id: UpgradeId, island: IslandDef): UpgradeCheck {
  const level = player.upgrades[id] ?? 0;
  const cost = upgradeCost(id, level, player.shipId);
  if (!island.services.shipyard) return { ok: false, reason: 'noShipyard', cost };
  if (level >= CONFIG.upgrades.maxLevel) return { ok: false, reason: 'max', cost: 0 };
  if (level >= island.maxUpgradeLevel) return { ok: false, reason: 'islandLimit', cost };
  if (player.gold < cost) return { ok: false, reason: 'gold', cost };
  return { ok: true, cost };
}

/** Geliştirmeyi satın alır. Gövde geliştirmesinde artan azami can kadar can da eklenir. */
export function buyUpgrade(player: PlayerState, id: UpgradeId, island: IslandDef): UpgradeCheck {
  const check = checkUpgrade(player, id, island);
  if (!check.ok) return check;
  const before = computeStats(player.shipId, player.upgrades).maxHp;
  player.gold -= check.cost;
  player.upgrades[id] = (player.upgrades[id] ?? 0) + 1;
  const after = computeStats(player.shipId, player.upgrades).maxHp;
  player.hp = Math.min(after, player.hp + (after - before));
  return check;
}

export function missingHp(player: PlayerState): number {
  return Math.max(0, Math.ceil(computeStats(player.shipId, player.upgrades).maxHp - player.hp));
}

/** Tam onarım ücreti: eksik can x ada ücreti (Yeşil Atol'da 1, diğerlerinde 2). */
export function repairCost(player: PlayerState, island: IslandDef): number {
  return missingHp(player) * island.repairCostPerHp;
}

/** Altının yettiği kadar onarır. */
export function repair(player: PlayerState, island: IslandDef): { repaired: number; cost: number } {
  if (!island.services.repair) return { repaired: 0, cost: 0 };
  const missing = missingHp(player);
  const affordable = Math.floor(player.gold / island.repairCostPerHp);
  const repaired = Math.min(missing, affordable);
  if (repaired <= 0) return { repaired: 0, cost: 0 };
  const cost = repaired * island.repairCostPerHp;
  const maxHp = computeStats(player.shipId, player.upgrades).maxHp;
  player.gold -= cost;
  player.hp = Math.min(maxHp, player.hp + repaired);
  return { repaired, cost };
}
