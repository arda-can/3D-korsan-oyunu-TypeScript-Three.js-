import { CONFIG } from './config';
import type { GoodId, IslandId, Phase, ShipId } from './types';

export type IslandStyle =
  | 'port'
  | 'cliffs'
  | 'atoll'
  | 'cape'
  | 'beach'
  | 'fortress'
  | 'cove'
  | 'reef'
  | 'rocky'
  | 'coral'
  | 'spires'
  | 'mesa'
  | 'village'
  | 'lagoon'
  | 'jungle'
  | 'lighthouse';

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

const BASIC = { shipyard: false, market: true, tavern: false, repair: true } as const;

// Harita 8000x8000, merkez (0,0). Kuzey = -Z. Eski rotalar merkezde, yeni adalar dış sularda.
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
    x: -1050,
    z: -830,
    radius: 105,
    phase: 1,
    hidden: false,
    safeHarbor: false,
    style: 'cliffs',
    description: 'Şeker ucuz, baharat pahalı.',
    services: { ...BASIC },
    maxUpgradeLevel: 0,
    repairCostPerHp: 2,
    prices: { rum: 33, sugar: 12, spice: 84, silk: 96, powder: 50 },
  },
  {
    id: 'yesilAtol',
    name: 'Yeşil Atol',
    x: 1120,
    z: -720,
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
    x: 420,
    z: 1480,
    radius: 120,
    phase: 1,
    hidden: false,
    safeHarbor: false,
    style: 'cape',
    description: 'Usta tersane: 4. ve 5. seviye geliştirmeler burada.',
    services: { shipyard: true, market: true, tavern: false, repair: true, shipSales: ['frigate', 'galleon', 'manowar', 'flagship'] },
    maxUpgradeLevel: 5,
    repairCostPerHp: 2,
    prices: { rum: 36, sugar: 27, spice: 54, silk: 80, powder: 35 },
  },
  {
    id: 'altinKumsal',
    name: 'Altın Kumsal',
    x: -2280,
    z: 1700,
    radius: 125,
    phase: 1,
    hidden: false,
    safeHarbor: false,
    style: 'beach',
    description: 'Uzak ve zengin pazar: ipek ve baharat çok pahalı satılır.',
    services: { shipyard: false, market: true, tavern: true, repair: true },
    maxUpgradeLevel: 0,
    repairCostPerHp: 2,
    prices: { rum: 34, sugar: 24, spice: 102, silk: 155, powder: 55 },
  },
  {
    id: 'kraliyetKalesi',
    name: 'Kraliyet Kalesi',
    x: 2050,
    z: 980,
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
    x: -2150,
    z: -1950,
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
    x: 2200,
    z: -2250,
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

  // --- Yeni adalar (Faz 1'de sahnede) ---
  {
    id: 'karabatakAdasi',
    name: 'Karabatak Adası',
    x: -1950,
    z: 120,
    radius: 100,
    phase: 1,
    hidden: false,
    safeHarbor: false,
    style: 'rocky',
    description: 'Kuşların yuva yaptığı kayalık ada. Barut ucuz.',
    services: { ...BASIC },
    maxUpgradeLevel: 0,
    repairCostPerHp: 2,
    prices: { rum: 30, sugar: 24, spice: 66, silk: 94, powder: 30 },
  },
  {
    id: 'mercanBurnu',
    name: 'Mercan Burnu',
    x: 1050,
    z: 2350,
    radius: 110,
    phase: 1,
    hidden: false,
    safeHarbor: false,
    style: 'coral',
    description: 'Mercan kayalıklarıyla çevrili alçak ada. Şeker ucuz.',
    services: { shipyard: false, market: true, tavern: true, repair: true },
    maxUpgradeLevel: 0,
    repairCostPerHp: 2,
    prices: { rum: 34, sugar: 15, spice: 70, silk: 88, powder: 48 },
  },
  {
    id: 'ejderDisi',
    name: 'Ejder Dişi',
    x: -650,
    z: 2330,
    radius: 100,
    phase: 1,
    hidden: false,
    safeHarbor: false,
    style: 'spires',
    description: 'Gökyüzüne uzanan sivri kayalar. Rom ucuz.',
    services: { ...BASIC },
    maxUpgradeLevel: 0,
    repairCostPerHp: 2,
    prices: { rum: 22, sugar: 26, spice: 58, silk: 100, powder: 46 },
  },
  {
    id: 'sakinKoyu',
    name: 'Sakin Koyu',
    x: 2300,
    z: -250,
    radius: 105,
    phase: 1,
    hidden: false,
    safeHarbor: false,
    style: 'village',
    description: 'İskeleleri ve tekneleriyle balıkçı köyü.',
    services: { shipyard: false, market: true, tavern: true, repair: true },
    maxUpgradeLevel: 0,
    repairCostPerHp: 2,
    prices: { rum: 27, sugar: 21, spice: 57, silk: 86, powder: 44 },
  },
  {
    id: 'bakirTepe',
    name: 'Bakır Tepe',
    x: -250,
    z: -1950,
    radius: 115,
    phase: 1,
    hidden: false,
    safeHarbor: false,
    style: 'mesa',
    description: 'Düz tepeli, bakır renkli kayalık.',
    services: { ...BASIC },
    maxUpgradeLevel: 0,
    repairCostPerHp: 2,
    prices: { rum: 38, sugar: 28, spice: 52, silk: 82, powder: 40 },
  },
  {
    id: 'yildizAtolu',
    name: 'Yıldız Atolu',
    x: 1450,
    z: -1700,
    radius: 105,
    phase: 1,
    hidden: false,
    safeHarbor: false,
    style: 'lagoon',
    description: 'Halka şeklinde atol. İpek ve baharat pahalı satılır.',
    services: { shipyard: false, market: true, tavern: true, repair: true },
    maxUpgradeLevel: 0,
    repairCostPerHp: 2,
    prices: { rum: 32, sugar: 18, spice: 90, silk: 120, powder: 52 },
  },
  {
    id: 'cingirakAdasi',
    name: 'Çıngırak Adası',
    x: -1250,
    z: 1080,
    radius: 105,
    phase: 1,
    hidden: false,
    safeHarbor: false,
    style: 'jungle',
    description: 'Yoğun ormanlı ada. Baharat ucuz.',
    services: { ...BASIC },
    maxUpgradeLevel: 0,
    repairCostPerHp: 2,
    prices: { rum: 25, sugar: 14, spice: 48, silk: 92, powder: 50 },
  },
  {
    id: 'fenerAdasi',
    name: 'Fener Adası',
    x: 2300,
    z: 2300,
    radius: 90,
    phase: 1,
    hidden: false,
    safeHarbor: false,
    style: 'lighthouse',
    description: 'Yüksek bir fenerin bekçisi küçük kayalık ada.',
    services: { ...BASIC },
    maxUpgradeLevel: 0,
    repairCostPerHp: 2,
    prices: { rum: 35, sugar: 26, spice: 64, silk: 84, powder: 33 },
  },
  // Dış sular: eski limanların ve kayıtlı oyuncu konumlarının yerini değiştirmez.
  {
    id: 'kuzeyFeneri',
    name: 'Kuzey Feneri',
    x: -1400,
    z: -3300,
    radius: 105,
    phase: 1,
    hidden: false,
    safeHarbor: false,
    style: 'lighthouse',
    description: 'Kuzey ticaret yolunu aydınlatan uzak fener. Barut ucuz.',
    services: { ...BASIC },
    maxUpgradeLevel: 0,
    repairCostPerHp: 2,
    prices: { rum: 35, sugar: 25, spice: 72, silk: 105, powder: 31 },
  },
  {
    id: 'inciLagunu',
    name: 'İnci Lagünü',
    x: 3250,
    z: -1850,
    radius: 120,
    phase: 1,
    hidden: false,
    safeHarbor: false,
    style: 'lagoon',
    description: 'Doğu sularında sakin bir lagün. İpek ucuz, şeker değerli.',
    services: { shipyard: false, market: true, tavern: false, repair: true },
    maxUpgradeLevel: 0,
    repairCostPerHp: 1,
    prices: { rum: 32, sugar: 30, spice: 65, silk: 72, powder: 49 },
  },
  {
    id: 'romIskelesi',
    name: 'Rom İskelesi',
    x: -3350,
    z: 650,
    radius: 115,
    phase: 1,
    hidden: false,
    safeHarbor: false,
    style: 'village',
    description: 'Batıdaki rom tüccarlarının uğrak yeri.',
    services: { shipyard: false, market: true, tavern: true, repair: true },
    maxUpgradeLevel: 0,
    repairCostPerHp: 2,
    prices: { rum: 20, sugar: 18, spice: 76, silk: 110, powder: 47 },
  },
  {
    id: 'kizilKayaliklar',
    name: 'Kızıl Kayalıklar',
    x: 550,
    z: 3350,
    radius: 125,
    phase: 1,
    hidden: false,
    safeHarbor: false,
    style: 'mesa',
    description: 'Güney rotasının kızıl tepeleri. Baharat ucuz.',
    services: { ...BASIC },
    maxUpgradeLevel: 0,
    repairCostPerHp: 2,
    prices: { rum: 37, sugar: 26, spice: 46, silk: 98, powder: 38 },
  },
];

export const ISLAND_BY_ID = Object.fromEntries(ISLANDS.map((i) => [i.id, i])) as Record<IslandId, IslandDef>;

export const STARTING_ISLAND: IslandId = 'kizilLiman';

/** Etkin fazda sahnede bulunan adalar. */
export function activeIslands(phase: Phase = CONFIG.phase): IslandDef[] {
  return ISLANDS.filter((i) => i.phase <= phase);
}

/** Gemilerin çarptığı çevrenin yarıçapı. */
export function solidRadius(isl: IslandDef): number {
  return isl.radius * CONFIG.world.islandSolid;
}
