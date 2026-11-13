import { CONFIG, HALF_WORLD } from '../data/config';
import type { IslandDef } from '../data/islands';
import type { Enemy, Ship } from '../entities/ship';
import { SIDES, aimOffsetFor, isInBroadsideArc, leadPoint, type Side } from '../logic/combat';
import { DEG, angleDiff, bearing, clamp, dist, moveToward } from '../logic/mathx';
import { randRange, type Rng } from '../logic/rng';
import { nextState } from './enemyFsm';
import { pickWaypoint } from './spawnRules';

export interface AiWorld {
  player: Ship;
  playerAlive: boolean;
  windDir: number;
  dt: number;
  rng: Rng;
  islands: readonly IslandDef[];
  fire(e: Enemy, side: Side, aimOffset: number): void;
  onSurrender(e: Enemy): void;
}

/** Adalardan ve harita kenarından kaçınacak şekilde istenen yönü düzeltir. */
function avoidObstacles(e: Enemy, desired: number, islands: readonly IslandDef[]): number {
  const lim = HALF_WORLD - CONFIG.world.borderZone - 60;
  if (Math.abs(e.kin.x) > lim || Math.abs(e.kin.z) > lim) return bearing(e.kin.x, e.kin.z, 0, 0);

  for (const isl of islands) {
    const d = dist(e.kin.x, e.kin.z, isl.x, isl.z);
    const clear = isl.radius + 70;
    if (d > clear + 170) continue;
    const toIsl = bearing(e.kin.x, e.kin.z, isl.x, isl.z);
    const rel = angleDiff(toIsl, desired);
    if (Math.abs(rel) > Math.PI / 2) continue; // ada arkada kalıyor
    // Ada soldaysa sağdan, sağdaysa soldan teğet geç
    const side = rel >= 0 ? -1 : 1;
    const tangent = toIsl + side * (Math.PI / 2 + (d < clear ? 0.5 : 0));
    const urgency = clamp(1 - (d - clear) / 170, 0, 1);
    desired += angleDiff(tangent, desired) * urgency;
  }
  return desired;
}

/** Bir düşmanın bir fizik adımı: durum geçişi, dümen/yelken kararı ve ateş. */
export function updateEnemy(e: Enemy, w: AiWorld): void {
  const p = w.player.kin;
  const d = dist(e.kin.x, e.kin.z, p.x, p.z);

  const prev = e.ai;
  const next = nextState({
    state: prev,
    timeInState: e.aiTime,
    behavior: e.def.behavior,
    dist: d,
    hp: e.hp,
    maxHp: e.maxHp,
    crew: e.crew,
    maxCrew: e.maxCrew,
    provoked: e.provoked,
    playerAlive: w.playerAlive,
    detectRange: e.def.detectRange,
    loseRange: e.def.loseRange,
    alertTime: CONFIG.ai.alertTime,
  });
  if (next !== prev) {
    e.ai = next;
    e.aiTime = 0;
    if (next === 'surrendered') w.onSurrender(e);
    if (next === 'wander') {
      e.provoked = false;
      e.wp = pickWaypoint(w.rng, w.islands, e.kin.x, e.kin.z);
    }
  } else {
    e.aiTime += w.dt;
  }

  let desired = e.kin.heading;
  let sail = 1;

  switch (e.ai) {
    case 'wander':
    case 'released': {
      if (dist(e.kin.x, e.kin.z, e.wp.x, e.wp.z) < 90) e.wp = pickWaypoint(w.rng, w.islands, e.kin.x, e.kin.z);
      desired = bearing(e.kin.x, e.kin.z, e.wp.x, e.wp.z);
      sail = e.ai === 'released' ? 2 : 1;
      break;
    }
    case 'alert':
      sail = 1;
      break;
    case 'flee': {
      // Oyuncudan uzağa, mümkünse rüzgârı arkaya alarak
      const away = bearing(p.x, p.z, e.kin.x, e.kin.z);
      desired = away + clamp(angleDiff(w.windDir, away), -0.5, 0.5);
      sail = 2;
      // Silahlı tüccar kaçarken bordası oyuncuya denk gelirse karşılık verir
      if (e.provoked && e.damage > 0 && e.cannonsPerSide > 0 && d < CONFIG.combat.range * 0.85) {
        for (const side of SIDES) {
          if (e.reload[side] <= 0 && isInBroadsideArc(e.kin, side, p.x, p.z)) {
            const err = randRange(w.rng, -e.def.accuracyDeg, e.def.accuracyDeg) * DEG;
            w.fire(e, side, aimOffsetFor(e.kin, side, p.x, p.z) + err);
          }
        }
      }
      break;
    }
    case 'attack': {
      const aim = leadPoint(e.kin.x, e.kin.z, p.x, p.z, Math.sin(p.heading) * p.speed, Math.cos(p.heading) * p.speed);
      if (d > CONFIG.ai.broadsideDist) {
        desired = bearing(e.kin.x, e.kin.z, aim.x, aim.z);
        sail = 2;
      } else {
        // Bordayı oyuncuya çevir
        const toP = bearing(e.kin.x, e.kin.z, p.x, p.z);
        const a = toP + Math.PI / 2;
        const b = toP - Math.PI / 2;
        desired = Math.abs(angleDiff(a, e.kin.heading)) < Math.abs(angleDiff(b, e.kin.heading)) ? a : b;
        sail = 1;
      }
      if (d < CONFIG.combat.range * 0.95 && e.cannonsPerSide > 0 && e.damage > 0) {
        for (const side of SIDES) {
          if (e.reload[side] <= 0 && isInBroadsideArc(e.kin, side, aim.x, aim.z)) {
            const err = randRange(w.rng, -e.def.accuracyDeg, e.def.accuracyDeg) * DEG;
            w.fire(e, side, aimOffsetFor(e.kin, side, aim.x, aim.z) + err);
          }
        }
      }
      break;
    }
    case 'surrendered':
    case 'sinking':
      sail = 0;
      break;
  }

  const stopped = e.ai === 'surrendered' || e.ai === 'sinking';
  if (!stopped) desired = avoidObstacles(e, desired, w.islands);
  e.kin.sail = sail;
  const target = stopped ? 0 : clamp(angleDiff(desired, e.kin.heading) * 2.5, -1, 1);
  e.rudder = moveToward(e.rudder, target, CONFIG.sailing.rudderRate * w.dt);
}
