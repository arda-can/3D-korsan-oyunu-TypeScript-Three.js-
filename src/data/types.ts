export type GoodId = 'rum' | 'sugar' | 'spice' | 'silk' | 'powder';
export type ShipId = 'sloop' | 'brigantine' | 'frigate' | 'galleon' | 'manowar' | 'flagship';
export type UpgradeId = 'hull' | 'cannons' | 'sails' | 'rudder' | 'cargo' | 'gunCrew';
export type IslandId =
  | 'kizilLiman'
  | 'martiAdasi'
  | 'yesilAtol'
  | 'firtinaBurnu'
  | 'altinKumsal'
  | 'kraliyetKalesi'
  | 'kacakciKoyu'
  | 'kemikResifi'
  | 'karabatakAdasi'
  | 'mercanBurnu'
  | 'ejderDisi'
  | 'sakinKoyu'
  | 'bakirTepe'
  | 'yildizAtolu'
  | 'cingirakAdasi'
  | 'fenerAdasi'
  | 'kuzeyFeneri'
  | 'inciLagunu'
  | 'romIskelesi'
  | 'kizilKayaliklar';
export type EnemyTypeId =
  | 'merchantSloop'
  | 'merchantGalleon'
  | 'navyPatrol'
  | 'navyFrigate'
  | 'rivalPirate'
  | 'ghostGalleon';
/** Mermi tipleri. Faz 1'de yalnızca 'ball' (Gülle) kullanılır. */
export type AmmoId = 'ball' | 'chain' | 'grape';
export type Faction = 'player' | 'merchant' | 'navy' | 'pirate' | 'ghost';
export type Phase = 1 | 2 | 3;
