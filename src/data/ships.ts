import type { IslandId, ShipId } from './types';

export interface ShipDef {
  id: ShipId;
  name: string;
  hp: number;
  cannonsPerSide: number;
  /** Tam yelken, rüzgâr arkadan: birim/sn. */
  maxSpeed: number;
  /** Derece/sn. */
  turnRateDeg: number;
  cargo: number;
  crew: number;
  price: number;
  /** Satıldığı ada (Faz 2). null = satın alınamaz (başlangıç gemisi). */
  soldAt: IslandId | null;
  /** Model ve isabet kutusu ölçüleri. */
  length: number;
  width: number;
  masts: number;
}

// Hız: çok hızlı 30, hızlı 26, orta 22, yavaş 17
// Dönüş: çok iyi 50, iyi 40, orta 30, kötü 20
export const SHIPS: Record<ShipId, ShipDef> = {
  sloop: {
    id: 'sloop',
    name: 'Şalupa',
    hp: 100,
    cannonsPerSide: 3,
    maxSpeed: 30,
    turnRateDeg: 50,
    cargo: 20,
    crew: 12,
    price: 0,
    soldAt: null,
    length: 22,
    width: 7.5,
    masts: 1,
  },
  brigantine: {
    id: 'brigantine',
    name: 'Brigantin',
    hp: 220,
    cannonsPerSide: 6,
    maxSpeed: 26,
    turnRateDeg: 40,
    cargo: 45,
    crew: 30,
    price: 2500,
    soldAt: 'kizilLiman',
    length: 30,
    width: 9.5,
    masts: 2,
  },
  frigate: {
    id: 'frigate',
    name: 'Fırkateyn',
    hp: 450,
    cannonsPerSide: 11,
    maxSpeed: 22,
    turnRateDeg: 30,
    cargo: 80,
    crew: 60,
    price: 9000,
    soldAt: 'firtinaBurnu',
    length: 38,
    width: 11.5,
    masts: 3,
  },
  galleon: {
    id: 'galleon',
    name: 'Kalyon',
    hp: 800,
    cannonsPerSide: 16,
    maxSpeed: 17,
    turnRateDeg: 20,
    cargo: 150,
    crew: 100,
    price: 25000,
    soldAt: 'kraliyetKalesi',
    length: 46,
    width: 14,
    masts: 3,
  },
};

export const STARTING_SHIP: ShipId = 'sloop';
/** Yeni gemi alınca eski geminin iade oranı (Faz 2). */
export const SHIP_TRADE_IN_FRAC = 0.5;
