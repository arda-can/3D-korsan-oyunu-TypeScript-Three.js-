import * as THREE from 'three';
import { updateEnemy, type AiWorld } from './ai/enemyController';
import { desiredEnemyCount, navyChance, pickSpawnPoint, pickWaypoint } from './ai/spawnRules';
import { CONFIG } from './data/config';
import { ENEMIES, activeEnemies, type EnemyDef } from './data/enemies';
import { ISLAND_BY_ID, STARTING_ISLAND, activeIslands, solidRadius, type IslandDef } from './data/islands';
import { SHIPS } from './data/ships';
import type { EnemyTypeId, IslandId } from './data/types';
import { Cannonball, Crate } from './entities/projectiles';
import { Enemy, Ship } from './entities/ship';
import { Input } from './input';
import { applyDamage, broadsideShots, pointHitsShip, stepBall, type Side } from './logic/combat';
import { advanceMarket, cargoUsed, createMarket, type MarketState } from './logic/economy';
import { emptyLoot, generateLoot, sinkLoot, splitIntoCrates, takeLoot, type TakeResult } from './logic/loot';
import { DEG, dist, lerp, moveToward } from './logic/mathx';
import { createNewPlayer, type PlayerState } from './logic/player';
import { mulberry32, pickWeighted, randRange } from './logic/rng';
import { applyDeathPenalty, canDock, dayOf, inPortZone } from './logic/rules';
import { applyWorldBounds, changeSail, resolveCircleCollision, stepKinematics } from './logic/sailing';
import { clearSave, loadGame, saveGame, type StorageLike } from './logic/save';
import { computeStats, type ShipStats } from './logic/upgrades';
import { createWind, updateWind, windMultiplier, type WindState } from './logic/wind';
import { FixedLoop } from './loop';
import { FollowCamera } from './render/camera';
import { Effects } from './render/effects';
import { pixelRatioFor } from './render/quality';
import { buildBroadsideGuide, type BroadsideGuide } from './render/shipModel';
import { DebugPanel } from './ui/debug';
import { describeGoods, fmt } from './ui/dom';
import { TUTORIAL_STEPS, TutorialState, isTutorialDone, setTutorialDone } from './logic/tutorial';
import { TutorialPanel } from './ui/tutorialPanel';
import { Hud, Notifications } from './ui/hud';
import { ShipBars, type BarEntry } from './ui/shipBars';
import { BigMap, Minimap, type MapData } from './ui/maps';
import { Menus, loadSettings, type Settings } from './ui/menus';
import { PortMenu } from './ui/portMenu';
import { buildIsland } from './world/islands';
import { SKY_COLOR, SunRig } from './world/lighting';
import { Ocean, waveHeight } from './world/ocean';

export type Mode = 'menu' | 'playing' | 'paused' | 'port' | 'map' | 'dead';

const FOG_NEAR = 330;
const FOG_FAR = 1300;
/** Kameradan bu kadar uzaktaki gemiler çizilmez (sis zaten gizler). */
const DRAW_DIST = 1450;
/** Düşmanın can çubuğu bu mesafeden yakında görünür. */
const BAR_DIST = 650;

const memoryStorage = (): StorageLike => {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
};

function safeStorage(): StorageLike {
  try {
    const s = window.localStorage;
    s.getItem('karaBayrak.test');
    return s;
  } catch {
    return memoryStorage();
  }
}

export class Game {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly cam: FollowCamera;
  private readonly ocean: Ocean;
  private readonly sun: SunRig;
  private readonly effects: Effects;
  private readonly fog: THREE.Fog;
  private readonly input = new Input();
  private readonly loop: FixedLoop;
  private readonly storage = safeStorage();
  private readonly islands: IslandDef[] = activeIslands();
  private readonly rng = mulberry32((Date.now() ^ 0x9e3779b9) >>> 0);

  // Arayüz
  private readonly notes: Notifications;
  private readonly bars: ShipBars;
  private readonly dmgAcc = new Map<number, { ship: Ship; dmg: number; t: number; taken: boolean }>();
  private readonly hud: Hud;
  private readonly minimap: Minimap;
  private readonly bigMap: BigMap;
  private readonly portMenu: PortMenu;
  private readonly menus: Menus;
  private readonly debug: DebugPanel | null;
  private readonly tutorialPanel: TutorialPanel;
  readonly settings: Settings = loadSettings();

  // Oturum durumu
  mode: Mode = 'menu';
  ps: PlayerState = createNewPlayer();
  stats: ShipStats = computeStats(this.ps.shipId, this.ps.upgrades);
  market: MarketState = createMarket();
  wind: WindState = createWind(this.rng);
  timeSec = 0;
  player!: Ship;
  enemies: Enemy[] = [];
  balls: Cannonball[] = [];
  crates: Crate[] = [];
  god = false;

  private guide!: BroadsideGuide;
  private portLock: IslandId | null = null;
  private lastDay = 1;
  private waveTime = 0;
  private borderDepth = 0;
  private spawnTimer = 0;
  private fxTimer = 0;
  private hint = '';
  private boardTarget: Enemy | null = null;
  private reopenPort: IslandDef | null = null;
  private frameCount = 0;
  private tutorial: TutorialState | null = null;
  private shotsFired = 0;
  private portVisits = 0;
  private readonly debugEnabled: boolean;

  constructor(container: HTMLElement, ui: HTMLElement, opts: { debug?: boolean } = {}) {
    this.debugEnabled = opts.debug ?? false;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(pixelRatioFor(window.devicePixelRatio, window.innerWidth, window.innerHeight, this.settings.quality.resolution));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    container.appendChild(this.renderer.domElement);

    this.scene.background = new THREE.Color(SKY_COLOR);
    this.fog = new THREE.Fog(SKY_COLOR, FOG_NEAR, FOG_FAR);
    this.scene.fog = this.fog;

    this.cam = new FollowCamera(window.innerWidth / window.innerHeight);
    this.sun = new SunRig(this.scene);
    this.sun.sun.castShadow = this.settings.quality.shadows;
    this.ocean = new Ocean(this.islands);
    this.scene.add(this.ocean.mesh);
    for (const def of this.islands) this.scene.add(buildIsland(def));
    this.effects = new Effects(this.scene);

    this.bars = new ShipBars(ui);
    this.hud = new Hud(ui);
    this.minimap = new Minimap(this.hud.root);
    this.notes = new Notifications(ui);
    this.bigMap = new BigMap(ui);
    this.portMenu = new PortMenu(ui, {
      player: () => this.ps,
      market: () => this.market,
      day: () => dayOf(this.timeSec),
      changed: () => this.refreshPlayerStats(),
      closed: () => this.closePort(),
      notify: (t, k) => this.notes.push(t, k),
      shipChanged: () => {
        const k = this.player.kin;
        this.createPlayerShip(k.x, k.z, k.heading);
        this.cam.snapTo(k.x, k.z, k.heading);
      },
    });
    this.tutorialPanel = new TutorialPanel(ui, () => this.endTutorial());
    this.menus = new Menus(ui, {
      settings: this.settings,
      debug: this.debugEnabled,
      qualityChanged: () => this.applyQuality(),
      restartTutorial: () => {
        setTutorialDone(this.storage, false);
        this.notes.push('Öğretici bir sonraki oyunda / devamda yeniden başlayacak', 'info');
        this.pendingTutorial = true;
      },
      hasSave: () => loadGame(this.storage) !== null,
      newGame: () => this.newGame(),
      continueGame: () => this.continueGame(),
      resume: () => this.resume(),
      saveNow: () => {
        const ok = this.save();
        this.notes.push(ok ? 'Oyun kaydedildi' : 'Kayıt başarısız!', ok ? 'good' : 'bad');
      },
      toMainMenu: () => this.toMainMenu(),
    });
    this.debug = this.debugEnabled
      ? new DebugPanel(ui, {
          info: () => this.debugInfo(),
          addGold: (n) => {
            this.ps.gold += n;
            this.notes.push(`+${fmt(n)} altın (hata ayıklama)`, 'good');
          },
          toggleGod: () => (this.god = !this.god),
          spawn: (type) => this.debugSpawn(type),
          spawnTypes: () => activeEnemies().map((e) => ({ id: e.id, name: e.name })),
        })
      : null;

    window.addEventListener('resize', () => {
      this.applyQuality();
      this.cam.resize(window.innerWidth / window.innerHeight);
    });
    // Sekme arka plana alınınca veya pencere odağı kaybolunca oyun duraklar.
    // Geri dönünce kendiliğinden devam ETMEZ: oyuncu "Devam"a basar.
    const autoPause = () => {
      if (this.mode === 'playing') this.pause('Pencere arka plana alındı. Hazır olduğunda devam et.');
    };
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) autoPause();
    });
    window.addEventListener('blur', autoPause);
    window.addEventListener('beforeunload', () => {
      if (this.mode !== 'menu') this.save();
    });

    // Menü arkasında görünen başlangıç sahnesi
    this.startSession(createNewPlayer(), null, 0, createWind(this.rng), createMarket());
    this.mode = 'menu';
    this.hud.setVisible(false);
    this.menus.showMain();

    this.loop = new FixedLoop(
      (dt) => this.step(dt),
      (alpha, frameDt) => this.frame(alpha, frameDt),
    );
  }

  start(): void {
    this.loop.start();
  }

  /** Kalite ayarlarını (çözünürlük, gölge) ve pencere boyutunu çizime uygular. */
  applyQuality(): void {
    const q = this.settings.quality;
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setPixelRatio(pixelRatioFor(window.devicePixelRatio, w, h, q.resolution));
    this.renderer.setSize(w, h);
    this.sun.sun.castShadow = q.shadows;
  }

  // ---------------------------------------------------------------- oturum

  newGame(): void {
    clearSave(this.storage);
    this.startSession(createNewPlayer(), null, 0, createWind(this.rng), createMarket());
    this.enterPlay();
    this.notes.push('Kızıl Liman\'dan denize açıldın', 'info');
    this.save();
    if (!isTutorialDone(this.storage) || this.pendingTutorial) this.startTutorial();
  }

  continueGame(): void {
    const data = loadGame(this.storage);
    if (!data) {
      this.notes.push('Kayıt bulunamadı', 'bad');
      return;
    }
    // Kayıttaki ada bu fazda sahnede yoksa başlangıç limanına dön
    if (!this.islands.some((i) => i.id === data.player.lastPort)) data.player.lastPort = STARTING_ISLAND;
    this.startSession(data.player, data.pos, data.timeSec, data.wind, data.market);
    this.enterPlay();
    this.notes.push('Kaldığın yerden devam', 'info');
    if (this.pendingTutorial) this.startTutorial();
  }

  private enterPlay(): void {
    this.tutorial = null;
    this.tutorialPanel.hide();
    this.shotsFired = 0;
    this.portVisits = 0;
    this.mode = 'playing';
    this.menus.hide();
    this.bigMap.hide();
    this.hud.setVisible(true);
  }

  private portSpawn(id: IslandId): { x: number; z: number; heading: number } {
    const isl = ISLAND_BY_ID[this.islands.some((i) => i.id === id) ? id : STARTING_ISLAND];
    return { x: isl.x + 18, z: isl.z + isl.radius + 52, heading: 0 };
  }

  private startSession(
    ps: PlayerState,
    pos: { x: number; z: number; heading: number } | null,
    timeSec: number,
    wind: WindState,
    market: MarketState,
  ): void {
    this.clearEntities();
    this.notes.clear();
    this.ps = ps;
    this.market = market;
    this.wind = wind;
    this.timeSec = timeSec;
    this.lastDay = dayOf(timeSec);
    this.god = false;
    this.borderDepth = 0;
    this.spawnTimer = 0;
    const p = pos ?? this.portSpawn(ps.lastPort);
    this.createPlayerShip(p.x, p.z, p.heading);
    this.cam.snapTo(p.x, p.z, p.heading);
    this.portLock = this.islands.find((i) => inPortZone(i, p.x, p.z))?.id ?? null;
    // Dünyayı baştan doldur
    const want = desiredEnemyCount(ps.stats.plundered + ps.stats.sunk);
    // İlk yelken açışta da trafik görülsün; kalan gemiler dünya rotalarını doldurur.
    for (let i = 0; i < CONFIG.spawn.nearbyEnemies; i++) this.spawnRandomEnemy(420, 1300);
    for (let i = this.enemies.length; i < want; i++) this.spawnRandomEnemy();
  }

  private clearEntities(): void {
    for (const e of this.enemies) this.removeShip(e);
    for (const b of this.balls) this.scene.remove(b.mesh);
    for (const c of this.crates) this.scene.remove(c.mesh);
    this.enemies = [];
    this.balls = [];
    this.crates = [];
    this.effects.clear();
    this.bars.clear();
    this.dmgAcc.clear();
    this.boardTarget = null;
    this.reopenPort = null;
  }

  private removeShip(s: Ship): void {
    this.scene.remove(s.view.root);
    s.view.dispose();
  }

  private createPlayerShip(x: number, z: number, heading: number): void {
    if (this.player) this.removeShip(this.player);
    const def = SHIPS[this.ps.shipId];
    this.stats = computeStats(this.ps.shipId, this.ps.upgrades);
    this.player = new Ship({
      faction: 'player',
      spec: def,
      x,
      z,
      heading,
      maxSpeed: this.stats.maxSpeed,
      turnRate: this.stats.turnRate,
      hp: this.ps.hp,
      maxHp: this.stats.maxHp,
      crew: this.stats.crew,
      cannonsPerSide: this.stats.cannonsPerSide,
      damage: CONFIG.combat.baseDamage * this.stats.damageMult,
      reloadSec: this.stats.reloadSec,
    });
    this.guide = buildBroadsideGuide(CONFIG.combat.range, CONFIG.combat.fanDeg + CONFIG.combat.jitterDeg * 2, def.width);
    this.player.view.root.add(this.guide.group);
    this.scene.add(this.player.view.root);
    this.cam.setShipLength(def.length);
  }

  /** Geliştirme/onarım sonrası gemi değerlerini oyuncu durumundan tazeler. */
  private refreshPlayerStats(): void {
    this.stats = computeStats(this.ps.shipId, this.ps.upgrades);
    const pl = this.player;
    pl.handling.maxSpeed = this.stats.maxSpeed;
    pl.handling.turnRate = this.stats.turnRate;
    pl.maxHp = this.stats.maxHp;
    pl.hp = this.ps.hp;
    pl.damage = CONFIG.combat.baseDamage * this.stats.damageMult;
    pl.reloadSec = this.stats.reloadSec;
  }

  save(pos?: { x: number; z: number; heading: number }): boolean {
    const k = this.player.kin;
    return saveGame(this.storage, {
      player: this.ps,
      pos: pos ?? { x: k.x, z: k.z, heading: k.heading },
      timeSec: this.timeSec,
      wind: this.wind,
      market: this.market,
    });
  }

  private pause(note?: string): void {
    this.mode = 'paused';
    this.save();
    this.menus.showPause(note);
  }

  // ---------------------------------------------------------------- öğretici

  private pendingTutorial = false;

  private startTutorial(): void {
    this.pendingTutorial = false;
    this.tutorial = new TutorialState({ shots: this.shotsFired, plundered: this.ps.stats.plundered, ports: this.portVisits });
    this.showTutorialStep();
  }

  private showTutorialStep(): void {
    const t = this.tutorial;
    if (!t || !t.step) {
      this.tutorialPanel.hide();
      return;
    }
    this.tutorialPanel.show(t.step, t.index, TUTORIAL_STEPS.length);
  }

  private endTutorial(): void {
    this.tutorial?.skip();
    this.tutorial = null;
    this.tutorialPanel.hide();
    setTutorialDone(this.storage, true);
  }

  private resume(): void {
    this.menus.hide();
    this.mode = 'playing';
  }

  private toMainMenu(): void {
    this.save();
    this.mode = 'menu';
    this.hud.setVisible(false);
    this.menus.showMain();
  }

  // ---------------------------------------------------------------- düşmanlar

  private spawnEnemy(def: EnemyDef, x: number, z: number, heading: number): Enemy {
    const cls = SHIPS[def.shipClass];
    const e = new Enemy(
      def,
      {
        faction: def.faction,
        spec: { length: cls.length, width: cls.width, masts: cls.masts, cannonsPerSide: def.cannonsPerSide },
        x,
        z,
        heading,
        maxSpeed: def.maxSpeed,
        turnRate: def.turnRateDeg * DEG,
        hp: def.hp,
        maxHp: def.hp,
        crew: def.crew,
        cannonsPerSide: def.cannonsPerSide,
        damage: def.damage,
        reloadSec: def.reloadSec,
      },
      generateLoot(def, this.rng),
    );
    e.wp = pickWaypoint(this.rng, this.islands, x, z);
    e.kin.sail = 1;
    e.kin.speed = def.maxSpeed * 0.4;
    this.scene.add(e.view.root);
    this.enemies.push(e);
    return e;
  }

  private spawnRandomEnemy(minPlayerDist: number = CONFIG.spawn.minPlayerDist, maxPlayerDist = Infinity): Enemy | null {
    const pool = activeEnemies();
    const navy = pool.filter((d) => d.faction === 'navy');
    const others = pool.filter((d) => d.faction !== 'navy');
    const progress = this.ps.stats.plundered + this.ps.stats.sunk;
    const group = navy.length > 0 && (others.length === 0 || this.rng() < navyChance(progress)) ? navy : others;
    if (group.length === 0) return null;
    const def = pickWeighted(this.rng, group, (d) => d.spawnWeight);
    const sp = pickSpawnPoint(this.rng, this.islands, this.player.kin.x, this.player.kin.z, minPlayerDist, 160, {
      maxPlayerDist,
      occupied: this.enemies.filter((e) => !e.sinking).map((e) => e.kin),
    });
    return sp ? this.spawnEnemy(def, sp.x, sp.z, sp.heading) : null;
  }

  private debugSpawn(type: EnemyTypeId): void {
    const k = this.player.kin;
    const a = k.heading + randRange(this.rng, -0.6, 0.6);
    this.spawnEnemy(ENEMIES[type], k.x + Math.sin(a) * 200, k.z + Math.cos(a) * 200, k.heading);
    this.notes.push(`${ENEMIES[type].name} doğdu`, 'info');
  }

  private sinkEnemy(e: Enemy): void {
    e.ai = 'sinking';
    e.sinkT = 0;
    e.kin.sail = 0;
    this.ps.stats.sunk += 1;
    this.effects.splash(e.kin.x, e.kin.z, 2);
    let crates = 0;
    if (!e.plundered) {
      for (const loot of splitIntoCrates(sinkLoot(e.loot), CONFIG.loot.crateCount, this.rng)) {
        const c = new Crate(
          e.kin.x + randRange(this.rng, -14, 14),
          e.kin.z + randRange(this.rng, -14, 14),
          loot,
          CONFIG.loot.crateLifetimeSec,
        );
        this.scene.add(c.mesh);
        this.crates.push(c);
        crates++;
      }
    }
    e.loot = emptyLoot();
    this.notes.push(`${e.def.name} battı!${crates > 0 ? ' Sandıklar denizde, 30 saniyen var.' : ''}`, 'info');
  }

  // ---------------------------------------------------------------- savaş

  private fire(ship: Ship, side: Side, aimOffset: number, fromPlayer: boolean): void {
    if (ship.reload[side] > 0 || ship.cannonsPerSide <= 0) return;
    for (const shot of broadsideShots(ship.kin, ship, ship.cannonsPerSide, side, this.rng, aimOffset)) {
      const b = new Cannonball(shot, ship.damage, fromPlayer);
      this.scene.add(b.mesh);
      this.balls.push(b);
    }
    ship.reload[side] = ship.reloadSec;
    if (fromPlayer) {
      this.shotsFired++;
      this.cam.addShake(0.35 + Math.min(1.2, ship.cannonsPerSide * 0.08));
    }
  }

  /** Aynı gemiye kısa sürede inen hasarlar tek sayıda toplanıp gösterilir. */
  private noteDamage(ship: Ship, dmg: number, taken: boolean): void {
    const cur = this.dmgAcc.get(ship.id);
    if (cur) cur.dmg += dmg;
    else this.dmgAcc.set(ship.id, { ship, dmg, t: 0.3, taken });
  }

  private flushDamage(dt: number): void {
    for (const [id, e] of this.dmgAcc) {
      e.t -= dt;
      if (e.t > 0) continue;
      const p = e.ship.view.root.position;
      this.bars.pop(p.x, e.ship.length * 0.5 + 6, p.z, `-${Math.max(1, Math.round(e.dmg))}`, e.taken ? 'taken' : 'dealt');
      this.dmgAcc.delete(id);
    }
  }

  private describeTake(r: TakeResult): string {
    const parts: string[] = [];
    if (r.gold > 0) parts.push(`+${fmt(r.gold)} altın`);
    const goods = describeGoods(r.goods);
    if (goods) parts.push(goods);
    return parts.join(', ');
  }

  private collect(r: TakeResult, x: number, z: number): void {
    const text = this.describeTake(r);
    if (text) this.notes.push(text, 'good');
    if (r.leftBehind > 0) this.notes.push(`Ambar dolu: ${r.leftBehind} mal alınamadı`, 'bad');
    this.effects.sparkle(x, 4, z);
  }

  private board(e: Enemy): void {
    const r = takeLoot(this.ps, e.loot, this.stats.cargo);
    e.plundered = true;
    e.loot = emptyLoot();
    e.ai = 'released';
    e.aiTime = 0;
    e.wp = pickWaypoint(this.rng, this.islands, e.kin.x, e.kin.z);
    this.ps.stats.plundered += 1;
    this.notes.push(`${e.def.name} yağmalandı!`, 'good');
    this.collect(r, e.kin.x, e.kin.z);
  }

  private die(): void {
    this.mode = 'dead';
    const pl = this.player;
    pl.sinkT = 0;
    pl.kin.sail = 0;
    this.effects.splash(pl.kin.x, pl.kin.z, 2);
    // Ceza hemen uygulanır ve kaydedilir; sayfayı yenilemek cezadan kurtarmaz
    const pen = applyDeathPenalty(this.ps);
    this.save(this.portSpawn(this.ps.lastPort));
    this.notes.push('Gemin batıyor!', 'bad');
    this.notes.push(`Yükün tamamı (${pen.cargoLost} mal) ve ${fmt(pen.goldLost)} altın kayboldu`, 'bad');
  }

  private respawn(): void {
    const sp = this.portSpawn(this.ps.lastPort);
    this.createPlayerShip(sp.x, sp.z, sp.heading);
    this.cam.snapTo(sp.x, sp.z, sp.heading);
    const port = this.islands.find((i) => inPortZone(i, sp.x, sp.z));
    this.portLock = port?.id ?? null;
    for (const b of this.balls) b.dead = true;
    this.mode = 'playing';
    this.notes.push(`${port?.name ?? 'Liman'} limanında, yarı canla yeniden doğdun`, 'info');
    this.save();
  }

  // ---------------------------------------------------------------- liman

  private openPort(isl: IslandDef): void {
    this.mode = 'port';
    this.ps.lastPort = isl.id;
    this.ps.hp = this.player.hp;
    this.player.kin.speed = 0;
    this.player.kin.sail = 0;
    this.portLock = isl.id;
    this.portVisits++;
    this.save();
    this.portMenu.open(isl);
  }

  private closePort(): void {
    this.refreshPlayerStats();
    this.mode = 'playing';
    this.save();
  }

  // ---------------------------------------------------------------- fizik adımı (60 Hz)

  private step(dt: number): void {
    if (this.mode !== 'playing' && this.mode !== 'dead') return;
    const alive = this.mode === 'playing';
    const pl = this.player;

    this.timeSec += dt;
    const day = dayOf(this.timeSec);
    if (day !== this.lastDay) {
      this.lastDay = day;
      advanceMarket(this.market, day);
      this.notes.push(`Gün ${day} başladı: pazar fiyatları değişti`, 'info');
    }
    updateWind(this.wind, dt, this.rng);

    // Oyuncu
    pl.savePrev();
    if (alive) {
      const target = (this.input.isDown('KeyA') ? 1 : 0) - (this.input.isDown('KeyD') ? 1 : 0);
      pl.rudder = moveToward(pl.rudder, target, CONFIG.sailing.rudderRate * dt);
      stepKinematics(pl.kin, pl.rudder, pl.handling, this.wind.dir, dt);
      this.borderDepth = applyWorldBounds(pl.kin, dt);
      for (const isl of this.islands) {
        if (resolveCircleCollision(pl.kin, isl.x, isl.z, solidRadius(isl))) pl.kin.speed = Math.min(pl.kin.speed, 5);
      }
      pl.tickReload(dt);
      if (this.input.isDown('KeyQ')) this.fire(pl, 'port', 0, true);
      if (this.input.isDown('KeyE')) this.fire(pl, 'starboard', 0, true);
    } else {
      pl.sinkT += dt;
      pl.kin.speed *= 0.97;
      pl.kin.x += Math.sin(pl.kin.heading) * pl.kin.speed * dt;
      pl.kin.z += Math.cos(pl.kin.heading) * pl.kin.speed * dt;
      if (pl.sinkT >= CONFIG.death.sinkDuration + 0.8) {
        this.respawn();
        return;
      }
    }

    this.stepEnemies(dt, alive);
    this.stepBalls(dt, alive);
    this.stepCrates(dt, alive);
    if (alive) this.stepInteractions();
    this.stepSpawns(dt);
    this.stepAmbientFx(dt);
  }

  private stepEnemies(dt: number, alive: boolean): void {
    const pl = this.player;
    const world: AiWorld = {
      player: pl,
      playerAlive: alive,
      windDir: this.wind.dir,
      dt,
      rng: this.rng,
      islands: this.islands,
      fire: (e, side, off) => this.fire(e, side, off, false),
      onSurrender: (e) => {
        e.showWhiteFlag();
        this.notes.push(`${e.def.name} teslim oldu! Yanaş ve F ile borda et`, 'good');
      },
    };

    let removed = false;
    for (const e of this.enemies) {
      e.savePrev();
      if (e.sinking) {
        e.sinkT += dt;
        e.kin.speed *= 0.96;
        e.kin.x += Math.sin(e.kin.heading) * e.kin.speed * dt;
        e.kin.z += Math.cos(e.kin.heading) * e.kin.speed * dt;
        if (e.sinkT >= CONFIG.death.sinkDuration) removed = true;
        continue;
      }
      updateEnemy(e, world);
      stepKinematics(e.kin, e.rudder, e.handling, this.wind.dir, dt);
      applyWorldBounds(e.kin, dt);
      for (const isl of this.islands) resolveCircleCollision(e.kin, isl.x, isl.z, solidRadius(isl));
      e.tickReload(dt);

      // Oyuncuyla iç içe geçmeyi önle
      const d = dist(pl.kin.x, pl.kin.z, e.kin.x, e.kin.z);
      const min = (pl.length + e.length) * 0.3;
      if (alive && d < min && d > 1e-3) {
        const push = (min - d) / 2;
        const nx = (e.kin.x - pl.kin.x) / d;
        const nz = (e.kin.z - pl.kin.z) / d;
        e.kin.x += nx * push;
        e.kin.z += nz * push;
        pl.kin.x -= nx * push;
        pl.kin.z -= nz * push;
      }

      // İşi bitmiş, uzakta kalmış gemileri sessizce kaldır
      const done = e.ai === 'released' || e.ai === 'surrendered';
      e.idleFar = done && d > 750 ? e.idleFar + dt : 0;
      if (e.idleFar > 12) {
        e.sinkT = CONFIG.death.sinkDuration;
        removed = true;
      }
    }

    if (removed) {
      this.enemies = this.enemies.filter((e) => {
        if (e.sinkT < CONFIG.death.sinkDuration) return true;
        this.removeShip(e);
        if (this.boardTarget === e) this.boardTarget = null;
        return false;
      });
    }
  }

  private stepBalls(dt: number, alive: boolean): void {
    const pl = this.player;
    let anyDead = false;
    for (const b of this.balls) {
      if (b.dead) {
        anyDead = true;
        continue;
      }
      if (!b.fired) {
        b.delay -= dt;
        if (b.delay > 0) continue;
        b.fired = true;
        const sp = Math.hypot(b.vx, b.vz) || 1;
        this.effects.muzzle(b.x, b.y, b.z, b.vx / sp, b.vz / sp);
      }
      b.savePrev();
      stepBall(b, dt);
      b.trailT -= dt;
      if (b.trailT <= 0) {
        b.trailT = 0.045;
        this.effects.trail(b.x, b.y, b.z);
      }

      if (b.fromPlayer) {
        for (const e of this.enemies) {
          if (e.sinking || !pointHitsShip(b.x, b.y, b.z, e.box)) continue;
          e.hp = applyDamage(e.hp, b.damage);
          e.provoked = true;
          e.sinceHit = 0;
          this.noteDamage(e, b.damage, false);
          this.effects.hit(b.x, Math.max(2, b.y), b.z);
          b.dead = true;
          if (e.hp <= 0) this.sinkEnemy(e);
          break;
        }
      } else if (alive && pointHitsShip(b.x, b.y, b.z, pl.box)) {
        if (!this.god) {
          pl.hp = applyDamage(pl.hp, b.damage);
          this.ps.hp = pl.hp;
          this.noteDamage(pl, b.damage, true);
        }
        this.effects.hit(b.x, Math.max(2, b.y), b.z);
        this.cam.addShake(1.4);
        b.dead = true;
        if (pl.hp <= 0) this.die();
      }

      if (!b.dead) {
        for (const isl of this.islands) {
          if (dist(b.x, b.z, isl.x, isl.z) < isl.radius * CONFIG.world.islandShot && b.y < 14) {
            this.effects.smoke(b.x, Math.max(3, b.y), b.z, 0xcbb98a);
            b.dead = true;
            break;
          }
        }
      }
      if (!b.dead && b.y <= waveHeight(b.x, b.z, this.waveTime) * 0.7) {
        this.effects.splash(b.x, b.z);
        b.dead = true;
      }
      if (b.dead) anyDead = true;
    }
    if (anyDead) {
      this.balls = this.balls.filter((b) => {
        if (!b.dead) return true;
        this.scene.remove(b.mesh);
        return false;
      });
    }
  }

  private stepCrates(dt: number, alive: boolean): void {
    const pl = this.player.kin;
    let changed = false;
    for (const c of this.crates) {
      c.ttl -= dt;
      if (alive && c.ttl > 0 && dist(pl.x, pl.z, c.x, c.z) < CONFIG.loot.cratePickupRange) {
        this.collect(takeLoot(this.ps, c.loot, this.stats.cargo), c.x, c.z);
        c.ttl = 0;
      }
      if (c.ttl <= 0) changed = true;
    }
    if (changed) {
      this.crates = this.crates.filter((c) => {
        if (c.ttl > 0) return true;
        this.scene.remove(c.mesh);
        return false;
      });
    }
  }

  /** Borda hedefi, liman girişi, keşif ve ekran ipucu. */
  private stepInteractions(): void {
    const pl = this.player.kin;
    this.hint = '';
    this.reopenPort = null;

    // Keşif
    for (const isl of this.islands) {
      if (!this.ps.discovered.includes(isl.id) && dist(pl.x, pl.z, isl.x, isl.z) < isl.radius + CONFIG.world.discoverRange) {
        this.ps.discovered.push(isl.id);
        this.notes.push(`${isl.name} keşfedildi!`, 'good');
      }
    }

    // Borda edilebilecek en yakın teslim olmuş gemi
    this.boardTarget = null;
    let best = Infinity;
    let nearSurrendered = false;
    for (const e of this.enemies) {
      if (e.ai !== 'surrendered' || e.plundered) continue;
      const d = dist(pl.x, pl.z, e.kin.x, e.kin.z);
      if (d < 260) nearSurrendered = true;
      if (d < CONFIG.loot.boardRange + e.length * 0.3 && d < best) {
        best = d;
        this.boardTarget = e;
      }
    }

    // Liman
    const zone = this.islands.find((i) => inPortZone(i, pl.x, pl.z)) ?? null;
    if (this.portLock && !inPortZone(ISLAND_BY_ID[this.portLock], pl.x, pl.z, 25)) this.portLock = null;

    if (this.boardTarget) {
      this.hint = `F: ${this.boardTarget.def.name} — borda et ve ganimeti al`;
    } else if (zone && this.portLock !== zone.id) {
      if (canDock(zone, pl.x, pl.z, pl.speed)) {
        this.openPort(zone);
        return;
      }
      this.hint = `${zone.name}: limana girmek için yavaşla (S)`;
    } else if (zone && this.portLock === zone.id && Math.abs(pl.speed) <= CONFIG.port.maxDockSpeed) {
      this.reopenPort = zone;
      this.hint = `F: ${zone.name} liman menüsü`;
    } else if (this.borderDepth > 0.05) {
      this.hint = 'Açık deniz akıntısı seni geri itiyor';
    } else if (nearSurrendered) {
      this.hint = 'Teslim olan gemiye yanaş (F ile borda)';
    }
  }

  private stepSpawns(dt: number): void {
    this.spawnTimer -= dt;
    if (this.spawnTimer > 0) return;
    this.spawnTimer = 2.5;
    const active = this.enemies.filter((e) => !e.sinking);
    const p = this.player.kin;
    const nearby = active.filter((e) => e.ai !== 'released' && e.ai !== 'surrendered'
      && dist(p.x, p.z, e.kin.x, e.kin.z) < CONFIG.spawn.nearbyRange).length;
    const want = desiredEnemyCount(this.ps.stats.plundered + this.ps.stats.sunk);
    if (active.length < want) {
      this.spawnRandomEnemy(CONFIG.spawn.minPlayerDist, nearby < CONFIG.spawn.nearbyEnemies ? CONFIG.spawn.nearbyRange : Infinity);
    } else if (nearby < CONFIG.spawn.nearbyEnemies) {
      // Görüş ve mini harita dışındaki dokunulmamış trafiği yeni bölgeye dağıt.
      const far = active.filter((e) => e.ai === 'wander' && !e.provoked && e.hp === e.maxHp
        && dist(p.x, p.z, e.kin.x, e.kin.z) > CONFIG.spawn.recycleDist)
        .sort((a, b) => dist(p.x, p.z, b.kin.x, b.kin.z) - dist(p.x, p.z, a.kin.x, a.kin.z))[0];
      if (far && this.spawnRandomEnemy(CONFIG.spawn.minPlayerDist, CONFIG.spawn.nearbyRange)) {
        this.removeShip(far);
        this.enemies = this.enemies.filter((e) => e !== far);
      }
    }
  }

  /** Dümen suyu köpüğü ve hasarlı gemilerden duman. */
  private stepAmbientFx(dt: number): void {
    this.fxTimer -= dt;
    if (this.fxTimer > 0) return;
    this.fxTimer = 0.11;
    const fx = this.cam.focus.x;
    const fz = this.cam.focus.z;
    const each = (s: Ship) => {
      if (s.sinking || dist(fx, fz, s.kin.x, s.kin.z) > 600) return;
      const sx = Math.sin(s.kin.heading);
      const sz = Math.cos(s.kin.heading);
      if (s.kin.speed > 4) {
        const k = Math.min(1, s.kin.speed / 24);
        this.effects.wake(s.kin.x - sx * s.length * 0.5, s.kin.z - sz * s.length * 0.5, s.width * 0.13 * k);
        // Baştan iki yana açılan dalga köpüğü
        if (s.kin.speed > 12) {
          this.effects.wake(s.kin.x + sx * s.length * 0.42 + sz * s.width * 0.5, s.kin.z + sz * s.length * 0.42 - sx * s.width * 0.5, s.width * 0.1 * k);
          this.effects.wake(s.kin.x + sx * s.length * 0.42 - sz * s.width * 0.5, s.kin.z + sz * s.length * 0.42 + sx * s.width * 0.5, s.width * 0.1 * k);
        }
      }
      if (s.hp < s.maxHp * 0.5 && Math.random() < 0.45) this.effects.smoke(s.kin.x, 6, s.kin.z);
    };
    each(this.player);
    for (const e of this.enemies) each(e);
  }

  // ---------------------------------------------------------------- kare (çizim)

  private handleInput(): void {
    const inp = this.input;
    if (this.debug && inp.wasPressed('F1')) this.debug.toggle();
    const pl = this.player;

    switch (this.mode) {
      case 'playing':
        if (inp.wasPressed('Escape')) {
          this.pause();
          break;
        }
        if (inp.wasPressed('KeyM')) {
          this.mode = 'map';
          this.bigMap.show(this.mapData(true));
          break;
        }
        if (inp.wasPressed('KeyW')) pl.kin.sail = changeSail(pl.kin.sail, 1);
        if (inp.wasPressed('KeyS')) pl.kin.sail = changeSail(pl.kin.sail, -1);
        if (inp.wasPressed('KeyF')) {
          if (this.boardTarget) this.board(this.boardTarget);
          else if (this.reopenPort) this.openPort(this.reopenPort);
        }
        if (inp.wheel !== 0) this.cam.zoom(inp.wheel, this.settings.cameraSensitivity);
        break;
      case 'dead':
        if (inp.wheel !== 0) this.cam.zoom(inp.wheel, this.settings.cameraSensitivity);
        break;
      case 'paused':
        if (inp.wasPressed('Escape') && !this.menus.escape()) this.resume();
        break;
      case 'map':
        if (inp.wasPressed('Escape') || inp.wasPressed('KeyM')) {
          this.bigMap.hide();
          this.mode = 'playing';
        }
        break;
      case 'port':
        if (inp.wasPressed('Escape')) this.portMenu.close();
        break;
      case 'menu':
        if (inp.wasPressed('Escape')) this.menus.escape();
        break;
    }
  }

  private mapData(all: boolean): MapData {
    const k = this.player.kin;
    const range = all ? 900 : 800;
    return {
      islands: this.islands,
      discovered: this.ps.discovered,
      player: { x: k.x, z: k.z, heading: k.heading },
      enemies: this.enemies
        .filter((e) => !e.sinking && dist(k.x, k.z, e.kin.x, e.kin.z) < range)
        .map((e) => ({ x: e.kin.x, z: e.kin.z, faction: e.faction, surrendered: e.ai === 'surrendered' || e.ai === 'released' })),
      crates: this.crates.map((c) => ({ x: c.x, z: c.z })),
      windDir: this.wind.dir,
    };
  }

  private debugInfo(): string[] {
    const k = this.player.kin;
    const counts: Record<string, number> = {};
    for (const e of this.enemies) counts[e.ai] = (counts[e.ai] ?? 0) + 1;
    return [
      `Konum: ${k.x.toFixed(0)}, ${k.z.toFixed(0)}  yön ${((k.heading * 180) / Math.PI).toFixed(0)}°`,
      `Hız: ${k.speed.toFixed(1)} / ${this.stats.maxSpeed.toFixed(1)}  yelken ${k.sail}`,
      `Rüzgâr: ${((this.wind.dir * 180) / Math.PI).toFixed(0)}°  x${windMultiplier(k.heading, this.wind.dir).toFixed(2)}  (${this.wind.timer.toFixed(0)} sn)`,
      `Düşman: ${this.enemies.length}  ${Object.entries(counts).map(([s, n]) => `${s}:${n}`).join(' ')}`,
      `Gülle: ${this.balls.length}  Sandık: ${this.crates.length}  Mod: ${this.mode}`,
      `Yağma: ${this.ps.stats.plundered}  Batırılan: ${this.ps.stats.sunk}  Ölüm: ${this.ps.stats.deaths}`,
      `Çizim çağrısı: ${this.renderer.info.render.calls}  Üçgen: ${this.renderer.info.render.triangles}`,
    ];
  }

  /**
   * Savaş kadrajı: borda menzilindeki düşmanlar ekranın yanlarında kalıyor. Yakında
   * aktif bir düşman varsa kamera, onu ekranda tutacak kadar geri çekilir.
   */
  private battleFraming(): number {
    if (this.mode !== 'playing') return 0;
    const k = this.player.kin;
    const yaw = this.cam.yaw;
    const sy = Math.sin(yaw);
    const cy = Math.cos(yaw);
    let need = 0;
    for (const e of this.enemies) {
      if (e.sinking || e.ai === 'released' || e.ai === 'wander') continue;
      const dx = e.kin.x - k.x;
      const dz = e.kin.z - k.z;
      if (Math.hypot(dx, dz) > 330) continue;
      const fwd = dx * sy + dz * cy;
      const lat = dx * cy - dz * sy;
      // Geride kalan gemiler kameranın arkasında kalır; kadraja katılmaz
      if (fwd < -45) continue;
      need = Math.max(need, this.cam.needDist(lat, fwd));
    }
    return Math.min(need, this.cam.baseDist * 2.1);
  }

  private frame(alpha: number, frameDt: number): void {
    this.handleInput();
    this.frameCount++;

    const sim = this.mode === 'playing' || this.mode === 'dead';
    const animate = sim || this.mode === 'menu';
    const dt = animate ? frameDt : 0;
    const a = sim ? alpha : 1;
    if (animate) this.waveTime += frameDt;

    const pl = this.player;
    pl.syncView(a, this.waveTime, this.wind.dir, dt);
    // Kameradan uzaktaki gemiler çizilmez ve görünümleri güncellenmez
    const fx = this.cam.focus.x;
    const fz = this.cam.focus.z;
    for (const e of this.enemies) {
      e.sinceHit += frameDt;
      const near = dist(fx, fz, e.kin.x, e.kin.z) < DRAW_DIST;
      e.view.root.visible = near;
      if (near) e.syncView(a, this.waveTime, this.wind.dir, dt);
    }
    for (const b of this.balls) b.syncView(a);
    for (const c of this.crates) c.syncView(this.waveTime);
    if (animate) this.effects.update(frameDt);

    // Borda yelpazesi: dolu bordada belirgin, dolarken soluk
    this.guide.group.visible = this.mode !== 'menu' && !pl.sinking;
    this.guide.port.material.opacity = pl.reload.port <= 0 ? 0.075 : 0.02;
    this.guide.starboard.material.opacity = pl.reload.starboard <= 0 ? 0.075 : 0.02;

    // Kamera: menüde başlangıç adasının çevresinde döner; oyunda gemiyi kıç tarafından izler
    if (this.mode === 'menu') {
      const isl = ISLAND_BY_ID[STARTING_ISLAND];
      this.cam.update(isl.x, isl.z + 20, this.waveTime * 0.05, frameDt, { dist: 380, ahead: 0 });
    } else {
      this.cam.update(pl.view.root.position.x, pl.view.root.position.z, pl.view.root.rotation.y, frameDt, {
        minDist: this.battleFraming(),
      });
    }
    this.ocean.update(this.waveTime, this.cam.camera.position.x, this.cam.camera.position.z);
    this.sun.follow(this.cam.focus.x, this.cam.focus.z);

    // Harita kenarında sis yoğunlaşır
    const fogT = this.mode === 'menu' ? 0 : Math.min(1, this.borderDepth * 1.8);
    this.fog.near = lerp(this.fog.near, lerp(FOG_NEAR, 110, fogT), 0.05);
    this.fog.far = lerp(this.fog.far, lerp(FOG_FAR, 520, fogT), 0.05);

    if (this.mode !== 'menu') {
      this.hud.update({
        gold: this.ps.gold,
        hp: pl.hp,
        maxHp: pl.maxHp,
        cargoUsed: cargoUsed(this.ps.cargo),
        cargoCap: this.stats.cargo,
        sail: pl.kin.sail,
        day: dayOf(this.timeSec),
        windDir: this.wind.dir,
        heading: this.cam.yaw,
        windMult: windMultiplier(pl.kin.heading, this.wind.dir),
        reloadPort: 1 - pl.reload.port / pl.reloadSec,
        reloadStarboard: 1 - pl.reload.starboard / pl.reloadSec,
        hint: this.mode === 'playing' ? this.hint : '',
        god: this.god,
      });
      if (this.frameCount % 4 === 0) this.minimap.draw({ ...this.mapData(false), player: { x: pl.kin.x, z: pl.kin.z, heading: this.cam.yaw } });

      // Hasar almış veya teslim olmuş düşmanların can çubukları
      const entries: BarEntry[] = [];
      for (const e of this.enemies) {
        if (e.sinking || !e.view.root.visible) continue;
        const damaged = e.hp < e.maxHp - 0.01;
        if (!damaged && e.ai !== 'surrendered') continue;
        if (dist(fx, fz, e.kin.x, e.kin.z) > BAR_DIST) continue;
        const p = e.view.root.position;
        entries.push({
          id: e.id,
          name: e.def.name,
          x: p.x,
          y: e.length * 0.62,
          z: p.z,
          hp: e.hp,
          maxHp: e.maxHp,
          surrendered: e.ai === 'surrendered',
          faction: e.faction,
        });
      }
      this.bars.update(this.cam.camera, entries, frameDt);
      this.flushDamage(frameDt);
    }
    this.debug?.update(frameDt);

    // Öğretici yalnızca oyun akarken ilerler
    if (this.tutorial && this.mode === 'playing') {
      const k = pl.kin;
      const advanced = this.tutorial.update({
        dt: frameDt,
        sail: k.sail,
        heading: k.heading,
        speedFrac: pl.handling.maxSpeed > 0 ? k.speed / pl.handling.maxSpeed : 0,
        shotsFired: this.shotsFired,
        plundered: this.ps.stats.plundered,
        portVisits: this.portVisits,
      });
      if (this.tutorial.done) this.endTutorial();
      else if (advanced) this.showTutorialStep();
    }

    this.renderer.render(this.scene, this.cam.camera);
    this.input.endFrame();
  }
}
