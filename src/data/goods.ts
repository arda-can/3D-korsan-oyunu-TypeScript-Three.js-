import type { GoodId } from './types';

export interface GoodDef {
  id: GoodId;
  name: string;
  /** Referans fiyat (ganimet değeri sıralaması ve bilgi için). Ada fiyatları islands.ts'te. */
  basePrice: number;
  color: string;
}

export const GOODS: Record<GoodId, GoodDef> = {
  rum: { id: 'rum', name: 'Rom', basePrice: 30, color: '#b5651d' },
  sugar: { id: 'sugar', name: 'Şeker', basePrice: 20, color: '#f5f0e1' },
  spice: { id: 'spice', name: 'Baharat', basePrice: 60, color: '#d9480f' },
  silk: { id: 'silk', name: 'İpek', basePrice: 90, color: '#c77dff' },
  powder: { id: 'powder', name: 'Barut', basePrice: 45, color: '#555b6e' },
};

export const GOOD_IDS = Object.keys(GOODS) as GoodId[];
