import { describe, expect, it } from 'vitest';
import { ISLAND_BY_ID } from '../data/islands';
import { SHIPS, SHIP_ORDER, UPGRADE_COST_MULT } from '../data/ships';
import { createNewPlayer } from './player';
import { buyShip, shipOffers, tradeInValue } from './shipyard';
import { buyUpgrade, computeStats, upgradeCost } from './upgrades';

const kizil = ISLAND_BY_ID.kizilLiman;
const firtina = ISLAND_BY_ID.firtinaBurnu;

describe('gemiler ve satın alma', () => {
  it('6 gemi var; büyüdükçe can, top, ambar, mürettebat artar, hız ve dönüş azalır', () => {
    expect(SHIP_ORDER).toHaveLength(6);
    for (let i = 1; i < SHIP_ORDER.length; i++) {
      const a = SHIPS[SHIP_ORDER[i - 1]];
      const b = SHIPS[SHIP_ORDER[i]];
      expect(b.hp).toBeGreaterThan(a.hp);
      expect(b.cannonsPerSide).toBeGreaterThan(a.cannonsPerSide);
      expect(b.cargo).toBeGreaterThan(a.cargo);
      expect(b.crew).toBeGreaterThan(a.crew);
      expect(b.price).toBeGreaterThan(a.price);
      expect(b.length).toBeGreaterThan(a.length);
      expect(b.maxSpeed).toBeLessThan(a.maxSpeed);
      expect(b.turnRateDeg).toBeLessThan(a.turnRateDeg);
      expect(UPGRADE_COST_MULT[SHIP_ORDER[i]]).toBeGreaterThan(UPGRADE_COST_MULT[SHIP_ORDER[i - 1]]);
    }
  });

  it('iade: eski geminin fiyatının yarısı; şalupa 0', () => {
    expect(tradeInValue('sloop')).toBe(0);
    expect(tradeInValue('brigantine')).toBe(1250);
    expect(tradeInValue('galleon')).toBe(12500);
  });

  it('Kızıl Liman Brigantin, Fırtına Burnu büyük gemileri satar; yalnızca daha büyük gemi teklif edilir', () => {
    const p = createNewPlayer();
    p.gold = 1e6;
    expect(shipOffers(p, kizil).map((o) => o.id)).toEqual(['brigantine']);
    expect(shipOffers(p, firtina).map((o) => o.id)).toEqual(['frigate', 'galleon', 'manowar', 'flagship']);
    p.shipId = 'galleon';
    const offers = shipOffers(p, firtina);
    expect(offers.find((o) => o.id === 'frigate')).toMatchObject({ ok: false, reason: 'notLarger' });
    expect(offers.find((o) => o.id === 'flagship')).toMatchObject({ ok: true, tradeIn: 12500, net: 140000 - 12500 });
  });

  it('satın alma: altın net tutar kadar düşer, gemi değişir, geliştirmeler sıfırlanır, tam can', () => {
    const p = createNewPlayer();
    p.gold = 5000;
    p.upgrades.hull = 2;
    const r = buyShip(p, 'brigantine', kizil);
    expect(r.ok).toBe(true);
    expect(p.gold).toBe(2500);
    expect(p.shipId).toBe('brigantine');
    expect(Object.values(p.upgrades).every((v) => v === 0)).toBe(true);
    expect(p.hp).toBe(220);
    expect(p.crew).toBe(30);
  });

  it('ikinci alışta eski gemi %50 iadeyle gider', () => {
    const p = createNewPlayer();
    p.gold = 2500;
    buyShip(p, 'brigantine', kizil);
    p.gold = 9000 - 1250;
    expect(buyShip(p, 'frigate', firtina).ok).toBe(true);
    expect(p.gold).toBe(0);
  });

  it('altın yetmezse, adada satılmıyorsa ya da küçük/aynı gemiyse alınamaz; hiçbir şey değişmez', () => {
    const p = createNewPlayer();
    p.gold = 100;
    expect(buyShip(p, 'brigantine', kizil)).toMatchObject({ ok: false, reason: 'gold' });
    expect(buyShip(p, 'frigate', kizil)).toMatchObject({ ok: false, reason: 'notSold' });
    p.gold = 1e6;
    p.shipId = 'galleon';
    expect(buyShip(p, 'galleon', firtina)).toMatchObject({ ok: false, reason: 'notLarger' });
    expect(buyShip(p, 'brigantine', kizil)).toMatchObject({ ok: false });
    expect(p.gold).toBe(1e6);
    expect(p.shipId).toBe('galleon');
  });

  it('geliştirme ücreti gemiyle ölçeklenir', () => {
    expect(upgradeCost('hull', 0)).toBe(300);
    expect(upgradeCost('hull', 0, 'galleon')).toBe(1200);
    expect(upgradeCost('hull', 2, 'flagship')).toBe(Math.round(300 * 9 * 1.6 ** 2));
    const p = createNewPlayer();
    p.gold = 1e6;
    p.shipId = 'flagship';
    const before = p.gold;
    buyUpgrade(p, 'hull', firtina);
    expect(before - p.gold).toBe(2700);
  });

  it('geliştirmeler büyük gemide de oranla uygulanır', () => {
    const s = computeStats('flagship', { hull: 5, cannons: 0, sails: 0, rudder: 0, cargo: 5, gunCrew: 0 });
    expect(s.maxHp).toBe(Math.round(2400 * 1.75));
    expect(s.cargo).toBe(Math.floor(320 * 1.75));
    expect(s.cannonsPerSide).toBe(30);
  });
});
