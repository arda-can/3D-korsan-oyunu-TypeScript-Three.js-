import { CONFIG } from './config';
import type { GoodId, IslandId, Phase, ShipId } from './types';

export type IslandStyle = 'port' | 'cliffs' | 'atoll' | 'cape' | 'beach' | 'fortress' | 'cove' | 'reef';

export interface IslandDef {
  id: IslandId;
  name: string;
  x: number;
  z: number;
  radius: number;
  /** Sahneye eklendiği faz. */
  phase: Phase;
  /** Haritada gizli (Kemik Resifi: hazine haritasıyla açılır). */
  hidden: boolean;
  safeHarbor: boolean;
  style: IslandStyle;
  description: string;
  services: {
    shipyard: boolean;
    market: boolean;
    tavern: boolean;
    repair: boolean;
    blackMarket?: boolean;
    bribe?: boolean;
    shipSales?: ShipId[];
  };
  /** Tersanenin yapabildiği en yüksek geliştirme seviyesi (tersane yoksa 0). */
  maxUpgradeLevel: number;
  /** Eksik can başına onarım ücreti. */
  repairCostPerHp: number;
  /** Mal taban fiyatları. Pazar yoksa null. */
  prices: Record<GoodId, number> | null;
  /** Ün bu değer ve üstündeyken limana girilemez (Faz 2). */
  closedAtReputation?: number;
}

// Harita 4000x4000, merkez (0,0). Kuzey = -Z.
export const ISLANDS: IslandDef[] = [
  {
    id: 'kizilLiman',
    name: 'Kızıl Liman',
    x: 0,
    z: 0,
    radius: 130,
    phase: 1,
    hidden: false,
    safeHarbor: true,
    style: 'port',
    description: 'Korsanların güvenli limanı.',
    services: { shipyard: true, market: true, tavern: true, repair: true, shipSales: ['brigantine'] },
    maxUpgradeLevel: 3,
    repairCostPerHp: 2,
    prices: { rum: 28, sugar: 22, spice: 60, silk: 90, powder: 42 },
  },
  {
    id: 'martiAdasi',
    name: 'Martı Adası',
    x: -780,
    z: -640,
    radius: 105,
    phase: 1,
    hidden: false,
    safeHarbor: false,
    style: 'cliffs',
    description: 'Şeker ucuz, baharat pahalı.',
    services: { shipyard: false, market: true, tavern: false, repair: true },
    maxUpgradeLevel: 0,
    repairCostPerHp: 2,
    prices: { rum: 33, sugar: 12, spice: 84, silk: 96, powder: 50 },
  },
  {
    id: 'yesilAtol',
    name: 'Yeşil Atol',
    x: 860,
    z: -520,
    radius: 95,
    phase: 1,
    hidden: false,
    safeHarbor: false,
    style: 'atoll',
    description: 'Ucuz onarım ve tatlı su. Pazar yok.',
    services: { shipyard: false, market: false, tavern: false, repair: true },
    maxUpgradeLevel: 0,
    repairCostPerHp: 1,
    prices: null,
  },
  {
    id: 'firtinaBurnu',
    name: 'Fırtına Burnu',
    x: 320,
    z: 1150,
    radius: 120,
    phase: 1,
    hidden: false,
    safeHarbor: false,
    style: 'cape',
    description: 'Usta tersane: 4. ve 5. seviye geliştirmeler burada.',
    services: { shipyard: true, market: true, tavern: false, repair: true, shipSales: ['frigate'] },
    maxUpgradeLevel: 5,
    repairCostPerHp: 2,
    prices: { rum: 36, sugar: 27, spice: 54, silk: 80, powder: 35 },
  },
  {
    id: 'altinKumsal',
    name: 'Altın Kumsal',
    x: -1500,
    z: 1350,
    radius: 125,
    phase: 2,
    hidden: false,
    safeHarbor: false,
    style: 'beach',
    description: 'Zengin pazar: ipek ve baharat çok pahalı satılır.',
    services: { shipyard: false, market: true, tavern: true, repair: true },
    maxUpgradeLevel: 0,
    repairCostPerHp: 2,
    prices: { rum: 34, sugar: 24, spice: 102, silk: 155, powder: 55 },
  },
  {
    id: 'kraliyetKalesi',
    name: 'Kraliyet Kalesi',
    x: 1550,
    z: 800,
    radius: 135,
    phase: 2,
    hidden: false,
    safeHarbor: false,
    style: 'fortress',
    description: 'Donanma üssü. Ünün yüksekse toplar seni karşılar.',
    services: { shipyard: false, market: false, tavern: false, repair: true, shipSales: ['galleon'] },
    maxUpgradeLevel: 0,
    repairCostPerHp: 2,
    prices: null,
    closedAtReputation: 3,
  },
  {
    id: 'kacakciKoyu',
    name: 'Kaçakçı Koyu',
    x: -1450,
    z: -1400,
    radius: 100,
    phase: 2,
    hidden: false,
    safeHarbor: true,
    style: 'cove',
    description: 'Kara pazar ve rüşvet.',
    services: { shipyard: false, market: true, tavern: true, repair: true, blackMarket: true, bribe: true },
    maxUpgradeLevel: 0,
    repairCostPerHp: 2,
    prices: { rum: 22, sugar: 20, spice: 66, silk: 100, powder: 60 },
  },
  {
    id: 'kemikResifi',
    name: 'Kemik Resifi',
    x: 1500,
    z: -1500,
    radius: 90,
    phase: 3,
    hidden: true,
    safeHarbor: false,
    style: 'reef',
    description: 'Üç harita parçasıyla açılan gizli hazine.',
    services: { shipyard: false, market: false, tavern: false, repair: false },
    maxUpgradeLevel: 0,
    repairCostPerHp: 2,
    prices: null,
  },
];

export const ISLAND_BY_ID = Object.fromEntries(ISLANDS.map((i) => [i.id, i])) as Record<IslandId, IslandDef>;

export const STARTING_ISLAND: IslandId = 'kizilLiman';

/** Etkin fazda sahnede bulunan adalar. */
export function activeIslands(phase: Phase = CONFIG.phase): IslandDef[] {
  return ISLANDS.filter((i) => i.phase <= phase);
}
