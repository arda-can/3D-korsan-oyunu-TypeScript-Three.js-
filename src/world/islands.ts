import * as THREE from 'three';
import type { IslandDef, IslandStyle } from '../data/islands';
import { clamp } from '../logic/mathx';
import { hashString, mulberry32, randRange, type Rng } from '../logic/rng';
import { GeoBuilder } from '../render/geoBuilder';
import * as D from './decor';
import { TERRAIN_SPECS, Terrain } from './terrain';

interface Palette {
  sand: number;
  ground: number;
  rock: number;
  roof: number;
  wall: number;
  leaf: number;
}

const pal = (sand: number, ground: number, rock: number, roof: number, wall: number, leaf: number): Palette => ({
  sand, ground, rock, roof, wall, leaf,
});

const PALETTES: Record<IslandStyle, Palette> = {
  port: pal(0xf0d9a0, 0x7fb24f, 0xa8523f, 0xc0392b, 0xf3e6c8, 0x3f9b3a),
  cliffs: pal(0xf4ead0, 0xa9c77a, 0xe6e4dc, 0x4f86c6, 0xffffff, 0x5aa84a),
  atoll: pal(0xfbeab5, 0x4fb04a, 0x9c9a8c, 0xb98b4e, 0xd9b77a, 0x2f9a3c),
  cape: pal(0xbfb49a, 0x5f7f58, 0x4c5560, 0x2f3e55, 0xcfd3d6, 0x3f7a44),
  beach: pal(0xffe08a, 0x8fc45a, 0xc9a66b, 0xe0a030, 0xfff3d0, 0x45a040),
  fortress: pal(0xd8cfae, 0x7d9a5e, 0x8d9099, 0x1d4ed8, 0xb8bcc4, 0x3f8a3f),
  cove: pal(0xcbb98a, 0x4f7a45, 0x5b4a3a, 0x3b2f2a, 0x9a8468, 0x2f6f35),
  reef: pal(0xe8e2d0, 0xbdb7a4, 0xf2efe6, 0x444444, 0x777777, 0x55705a),
  rocky: pal(0xd6cdb4, 0x7d9a62, 0x8b8f96, 0x6b4f2e, 0xbfae8a, 0x4f7a45),
  coral: pal(0xfff0d6, 0x9fd36a, 0xf0c8c0, 0xff8fa3, 0xfff5e6, 0x45b06a),
  spires: pal(0xcfc6b0, 0x7a8a62, 0xb9b2a4, 0x6b4f2e, 0xbfae8a, 0x6f8f4f),
  mesa: pal(0xe8c48a, 0xc97b4a, 0xb5532e, 0x8a3b24, 0xe0b98a, 0x5f9a3f),
  village: pal(0xf0dcae, 0x86bb55, 0x9a9486, 0x3a7bd5, 0xf6e7c1, 0x3f9b3a),
  lagoon: pal(0xfff1c9, 0x5fc05a, 0x9c9a8c, 0xd9a441, 0xf0dcae, 0x35a64a),
  jungle: pal(0xcdbf93, 0x2f7a3a, 0x6a6f64, 0x6b4f2e, 0xbba67a, 0x1f6b34),
  lighthouse: pal(0xd9d0b8, 0x6f9a5a, 0x7a7f88, 0xc0392b, 0xf3e6c8, 0x4a8a4a),
};

const tmpColor = new THREE.Color();

/** Kutupsal ızgara üstünde düz gölgeli (low-poly) arazi mesh'i; yüzey rengi yüksekliğe ve eğime göre. */
function terrainGeometry(t: Terrain, p: Palette, rng: Rng): THREE.BufferGeometry {
  const rings = 32;
  const segs = 60;
  const outer = t.R * 1.05;
  const spec = t.spec;
  const sandTop = spec.sandTop ?? 2.9;
  const rockFrom = spec.rockFrom ?? 30;
  const grass2 = D.shade(p.ground, 1.08);
  const rock2 = D.shade(p.rock, 1.15);
  const wet = D.shade(p.sand, 0.8);

  const hs: number[][] = [];
  const pts: [number, number, number][][] = [];
  for (let i = 0; i <= rings; i++) {
    const r = (outer * i) / rings;
    hs.push([]);
    pts.push([]);
    for (let j = 0; j < segs; j++) {
      const th = (j / segs) * Math.PI * 2;
      const x = Math.sin(th) * r;
      const z = Math.cos(th) * r;
      // Düzensizlik: kıyıda köşeleri hafifçe kaydır
      const jitter = i > 0 && i < rings ? randRange(rng, -0.6, 0.6) : 0;
      const hgt = t.heightAt(x, z);
      pts[i].push([x + jitter, hgt, z - jitter]);
      hs[i].push(hgt);
    }
  }

  const pos: number[] = [];
  const nor: number[] = [];
  const col: number[] = [];
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const n = new THREE.Vector3();

  const tri = (p0: number[], p1: number[], p2: number[], havg: number) => {
    a.set(p0[0], p0[1], p0[2]);
    b.set(p1[0], p1[1], p1[2]);
    c.set(p2[0], p2[1], p2[2]);
    n.crossVectors(b.clone().sub(a), c.clone().sub(a));
    const len = n.length();
    if (len < 1e-4) return;
    n.divideScalar(len);
    let q1 = p1;
    let q2 = p2;
    if (n.y < 0) {
      q1 = p2;
      q2 = p1;
      n.negate();
    }
    let hex: number;
    const jit = 0.965 + rng() * 0.07;
    if (havg < 0.35) hex = wet;
    else if (havg < sandTop) hex = p.sand;
    else if (n.y < 0.74 || havg > rockFrom) hex = havg > rockFrom * 1.5 ? rock2 : p.rock;
    else hex = rng() < 0.5 ? p.ground : grass2;
    tmpColor.set(hex).multiplyScalar(jit);
    for (const q of [p0, q1, q2]) {
      pos.push(q[0], q[1], q[2]);
      nor.push(n.x, n.y, n.z);
      col.push(tmpColor.r, tmpColor.g, tmpColor.b);
    }
  };

  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < segs; j++) {
      const j2 = (j + 1) % segs;
      const A = pts[i][j];
      const B = pts[i][j2];
      const C = pts[i + 1][j];
      const Dd = pts[i + 1][j2];
      tri(A, C, B, (hs[i][j] + hs[i + 1][j] + hs[i][j2]) / 3);
      tri(B, C, Dd, (hs[i][j2] + hs[i + 1][j] + hs[i + 1][j2]) / 3);
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

interface Ctx {
  b: GeoBuilder;
  rng: Rng;
  R: number;
  p: Palette;
  t: Terrain;
  placed: { x: number; z: number; r: number }[];
}

interface SpotOpts {
  minH?: number;
  maxH?: number;
  r0?: number;
  r1?: number;
  slope?: number;
  clear?: number;
  near?: { x: number; z: number; rad: number };
  /** Heading açısı aralığı [a0, a1]; 0 = güney (kameraya bakan taraf), PI = kuzey. */
  sector?: [number, number];
}

interface Spot {
  x: number;
  y: number;
  z: number;
}

/** Arazide uygun (yükseklik, eğim, boşluk) bir nokta bulur ve rezerve eder. */
function spot(c: Ctx, o: SpotOpts = {}): Spot | null {
  const { minH = 2.4, maxH = 99, slope = 0.5, clear = 5 } = o;
  for (let n = 0; n < 70; n++) {
    let x: number;
    let z: number;
    if (o.near) {
      const a = c.rng() * Math.PI * 2;
      const r = Math.sqrt(c.rng()) * o.near.rad;
      x = o.near.x + Math.sin(a) * r;
      z = o.near.z + Math.cos(a) * r;
    } else {
      const sec = o.sector ?? [-Math.PI, Math.PI];
      const a = randRange(c.rng, sec[0], sec[1]);
      const r = c.R * randRange(c.rng, o.r0 ?? 0.05, o.r1 ?? 0.9);
      x = Math.sin(a) * r;
      z = Math.cos(a) * r;
    }
    const h = c.t.heightAt(x, z);
    if (h < minH || h > maxH) continue;
    if (c.t.slopeAt(x, z) > slope) continue;
    if (c.placed.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + clear)) continue;
    c.placed.push({ x, z, r: clear });
    return { x, y: h, z };
  }
  return null;
}

const palms = (c: Ctx, n: number, o: SpotOpts = {}) => {
  for (let i = 0; i < n; i++) {
    const s = spot(c, { minH: 1.0, maxH: 7, slope: 0.7, clear: 5, ...o });
    if (s) D.palm(c.b, c.rng, s.x, s.y - 0.3, s.z, c.p.leaf, randRange(c.rng, 0.85, 1.15));
  }
};

const trees = (c: Ctx, n: number, o: SpotOpts = {}) => {
  for (let i = 0; i < n; i++) {
    const s = spot(c, { minH: 3, slope: 0.9, clear: 5, ...o });
    if (s) D.roundTree(c.b, c.rng, s.x, s.y - 0.3, s.z, c.rng() < 0.5 ? c.p.leaf : D.shade(c.p.leaf, 1.15), randRange(c.rng, 0.9, 1.3));
  }
};

const pines = (c: Ctx, n: number, o: SpotOpts = {}) => {
  for (let i = 0; i < n; i++) {
    const s = spot(c, { minH: 3, slope: 1.1, clear: 5, ...o });
    if (s) D.pine(c.b, c.rng, s.x, s.y - 0.4, s.z, c.p.leaf, randRange(c.rng, 0.9, 1.3));
  }
};

const shoreRocks = (c: Ctx, n: number, min = 2, max = 5, color = c.p.rock) => {
  for (let i = 0; i < n; i++) {
    const s = spot(c, { minH: -0.8, maxH: 2.2, r0: 0.6, r1: 1.0, slope: 3, clear: 4 });
    if (s) D.rock(c.b, c.rng, s.x, Math.max(-0.4, s.y), s.z, randRange(c.rng, min, max), color);
  }
};

const inlandRocks = (c: Ctx, n: number, min = 2, max = 5, color = c.p.rock, o: SpotOpts = {}) => {
  for (let i = 0; i < n; i++) {
    const s = spot(c, { minH: 2, slope: 3, clear: 4, ...o });
    if (s) D.rock(c.b, c.rng, s.x, s.y - 0.5, s.z, randRange(c.rng, min, max), color);
  }
};

/** Düz bir merkez seçip etrafına evler dizer; evler merkeze bakar. */
function village(c: Ctx, count: number, o: { sector?: [number, number]; roof?: number; wall?: number; scale?: number; r0?: number; r1?: number } = {}): Spot | null {
  const center = spot(c, { minH: 3, maxH: 8, slope: 0.28, r0: o.r0 ?? 0.05, r1: o.r1 ?? 0.6, clear: 0, sector: o.sector });
  if (!center) return null;
  c.placed.push({ x: center.x, z: center.z, r: 6 });
  D.flagPole(c.b, center.x, center.y, center.z, 11, c.p.roof, 0.6);
  for (let i = 0; i < count; i++) {
    const s = spot(c, { near: { x: center.x, z: center.z, rad: 18 + count * 2.2 }, minH: 2.8, maxH: 9, slope: 0.42, clear: 10 });
    if (!s) continue;
    const yaw = Math.atan2(center.x - s.x, center.z - s.z) + randRange(c.rng, -0.35, 0.35);
    D.house(c.b, c.rng, s.x, s.y, s.z, yaw, o.wall ?? c.p.wall, o.roof ?? c.p.roof, o.scale ?? 1);
  }
  return center;
}

function docks(c: Ctx, thetas: number[], opts: { boats?: boolean; len?: number } = {}): void {
  const len = opts.len ?? 46;
  for (const th of thetas) {
    const r0 = c.t.coastRadius(th) - 5;
    const end = D.dock(c.b, th, r0, len);
    const side = (k: number) => [Math.cos(th) * k, -Math.sin(th) * k] as const;
    D.barrel(c.b, Math.sin(th) * (r0 + 5) + side(2)[0], 3.05, Math.cos(th) * (r0 + 5) + side(2)[1]);
    D.crate(c.b, Math.sin(th) * (r0 + 8) - side(2)[0], 3.05, Math.cos(th) * (r0 + 8) - side(2)[1], th, 1);
    if (opts.boats !== false) {
      const bx = end.endX + side(7)[0] - Math.sin(th) * 12;
      const bz = end.endZ + side(7)[1] - Math.cos(th) * 12;
      D.boat(c.b, c.rng, bx, -0.4, bz, th + randRange(c.rng, -0.15, 0.15), c.rng() < 0.5 ? D.COLORS.wood : 0x4a78a8);
    }
  }
}

type Decorator = (c: Ctx) => void;

const DECOR: Record<IslandStyle, Decorator> = {
  port: (c) => {
    village(c, 13, { sector: [-1.5, 1.5], r0: 0.12, r1: 0.55 });
    const tw = spot(c, { minH: 3, maxH: 9, slope: 0.3, sector: [0.5, 1.7], r0: 0.35, r1: 0.6, clear: 6 });
    if (tw) D.tower(c.b, tw.x, tw.y, tw.z, 15, 3.4, c.p.wall, c.p.roof);
    palms(c, 14);
    shoreRocks(c, 6);
    inlandRocks(c, 6, 2, 5, c.p.rock, { minH: 10 });
    docks(c, [0.55, -0.5]);
  },
  cliffs: (c) => {
    village(c, 6, { sector: [-1.5, 1.5], r0: 0.2, r1: 0.6, scale: 0.9 });
    palms(c, 8);
    shoreRocks(c, 9, 2, 5, 0xf2f0e8);
    docks(c, [0.5]);
  },
  atoll: (c) => {
    palms(c, 30, { minH: 1.2, r0: 0.55, r1: 0.9 });
    for (let i = 0; i < 3; i++) {
      const s = spot(c, { minH: 1.8, maxH: 6, slope: 0.6, clear: 9, r0: 0.55, r1: 0.9 });
      if (s) D.stiltHut(c.b, c.rng, s.x, s.y + 0.4, s.z, c.rng() * 6.28, c.p.wall, c.p.roof);
    }
    shoreRocks(c, 4);
    docks(c, [0.5]);
  },
  cape: (c) => {
    const lh = spot(c, { minH: 3, maxH: 12, slope: 0.5, sector: [0.4, 1.4], r0: 0.3, r1: 0.55, clear: 8 });
    if (lh) D.lighthouse(c.b, lh.x, lh.y, lh.z, 20);
    // Tersane kızağı: kızakta yarım gövde iskeleti
    const sl = spot(c, { minH: 2.6, maxH: 8, slope: 0.3, sector: [-1.3, -0.3], r0: 0.3, r1: 0.65, clear: 14 });
    if (sl) {
      c.b.put(new THREE.BoxGeometry(12, 1, 30), D.COLORS.wood, [sl.x, sl.y + 0.5, sl.z], [0, 0.3, 0]);
      for (let i = -2; i <= 2; i++) {
        c.b.put(new THREE.BoxGeometry(11, 5, 0.8), 0xb08a55, [sl.x + Math.sin(0.3) * i * 5, sl.y + 3.3, sl.z + Math.cos(0.3) * i * 5], [0, 0.3, 0]);
      }
    }
    village(c, 6, { sector: [-1.4, 1.2], r0: 0.2, r1: 0.6 });
    pines(c, 14, { minH: 4 });
    palms(c, 4);
    shoreRocks(c, 8, 2, 6);
    docks(c, [0.5, -0.6]);
  },
  beach: (c) => {
    const ctr = village(c, 3, { sector: [-1.4, 1.4], r0: 0.1, r1: 0.4, roof: 0xe0a030, wall: 0xfff3d0 });
    if (ctr) {
      for (let i = 0; i < 6; i++) {
        const s = spot(c, { near: { x: ctr.x, z: ctr.z, rad: 36 }, minH: 1.4, maxH: 6, slope: 0.4, clear: 8 });
        if (s) D.tent(c.b, s.x, s.y, s.z, c.rng() * 3.1, i % 2 ? 0xe74c3c : 0xf2c230, i % 2 ? 0xffffff : 0x3498db);
      }
    }
    palms(c, 14, { minH: 1 });
    shoreRocks(c, 5, 2, 4);
    docks(c, [0.5, -0.5]);
  },
  rocky: (c) => {
    inlandRocks(c, 16, 3, 7, c.p.rock, { minH: 1.8, maxH: 30 });
    shoreRocks(c, 10, 2, 5);
    for (let i = 0; i < 6; i++) {
      const s = spot(c, { minH: 2, maxH: 30, slope: 3, clear: 5 });
      if (s) D.spire(c.b, c.rng, s.x, s.y - 1, s.z, randRange(c.rng, 9, 20), randRange(c.rng, 2.5, 4.5), c.p.rock);
    }
    const hut = spot(c, { minH: 2.6, maxH: 8, slope: 0.35, sector: [-1.4, 1.4], clear: 8 });
    if (hut) D.house(c.b, c.rng, hut.x, hut.y, hut.z, 0.4, c.p.wall, c.p.roof, 0.9);
    palms(c, 3);
    docks(c, [0.5], { len: 38 });
  },
  coral: (c) => {
    // Sığlıktaki mercan kümeleri (su yüzeyine yakın)
    for (let i = 0; i < 34; i++) {
      const a = c.rng() * Math.PI * 2;
      const r = c.R * randRange(c.rng, 0.78, 1.06);
      D.coral(c.b, c.rng, Math.sin(a) * r, -1.2 + c.rng() * 0.9, Math.cos(a) * r, randRange(c.rng, 0.8, 1.5));
    }
    for (let i = 0; i < 3; i++) {
      const s = spot(c, { minH: 1.6, maxH: 6, slope: 0.5, clear: 9 });
      if (s) D.stiltHut(c.b, c.rng, s.x, s.y + 0.4, s.z, c.rng() * 6.28, c.p.wall, c.p.roof);
    }
    palms(c, 8, { minH: 1.2 });
    shoreRocks(c, 4, 2, 3.5);
    docks(c, [0.5, -0.4]);
  },
  spires: (c) => {
    for (let i = 0; i < 14; i++) {
      const s = spot(c, { minH: 1, slope: 6, clear: 4, r0: 0.05, r1: 0.95 });
      if (s) D.spire(c.b, c.rng, s.x, s.y - 1, s.z, randRange(c.rng, 10, 38), randRange(c.rng, 2.4, 6), c.rng() < 0.5 ? c.p.rock : D.shade(c.p.rock, 0.82));
    }
    inlandRocks(c, 8, 2, 5, c.p.rock, { minH: 1.5, maxH: 30 });
    shoreRocks(c, 8, 2, 5);
    trees(c, 4, { minH: 1.8, maxH: 6 });
    docks(c, [0.5], { len: 38 });
  },
  mesa: (c) => {
    for (let i = 0; i < 12; i++) {
      const s = spot(c, { minH: 1.6, maxH: 6, slope: 0.5, clear: 6, r0: 0.4, r1: 0.9 });
      if (s) D.cactus(c.b, c.rng, s.x, s.y - 0.2, s.z, randRange(c.rng, 0.9, 1.3));
    }
    inlandRocks(c, 8, 2, 5, 0xc96a3d, { minH: 1.5, maxH: 8 });
    shoreRocks(c, 6, 2, 4, 0xb5532e);
    for (let i = 0; i < 2; i++) {
      const s = spot(c, { minH: 1.8, maxH: 6, slope: 0.35, sector: [-1.5, 1.5], clear: 9, r0: 0.45, r1: 0.8 });
      if (s) D.house(c.b, c.rng, s.x, s.y, s.z, c.rng() * 3, c.p.wall, c.p.roof, 0.9);
    }
    docks(c, [0.5], { len: 40 });
  },
  village: (c) => {
    village(c, 8, { sector: [-1.5, 1.5], r0: 0.1, r1: 0.55 });
    for (let i = 0; i < 6; i++) {
      const a = randRange(c.rng, -1.5, 1.5);
      const r = c.t.coastRadius(a) - 1;
      const x = Math.sin(a) * (r + 8);
      const z = Math.cos(a) * (r + 8);
      if (c.placed.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + 9)) continue;
      c.placed.push({ x, z, r: 9 });
      D.stiltHut(c.b, c.rng, x, 2.4, z, a + Math.PI, c.p.wall, c.p.roof);
    }
    palms(c, 10);
    shoreRocks(c, 4);
    docks(c, [0.35, 0.95, -0.6]);
    for (let i = 0; i < 4; i++) {
      const a = randRange(c.rng, -1.6, 1.6);
      D.boat(c.b, c.rng, Math.sin(a) * (c.R * 0.98 + 6), -0.4, Math.cos(a) * (c.R * 0.98 + 6), a + 1.2, 0x4a78a8);
    }
  },
  lagoon: (c) => {
    palms(c, 24, { minH: 1.2, r0: 0.5, r1: 0.9 });
    for (let i = 0; i < 2; i++) {
      const s = spot(c, { minH: 1.8, maxH: 6, slope: 0.6, clear: 9, r0: 0.55, r1: 0.9 });
      if (s) D.stiltHut(c.b, c.rng, s.x, s.y + 0.4, s.z, c.rng() * 6.28, c.p.wall, c.p.roof);
    }
    shoreRocks(c, 4, 2, 3.5);
    docks(c, [0.5]);
  },
  jungle: (c) => {
    trees(c, 38, { minH: 2.6, r0: 0.1, r1: 0.88, clear: 6.5 });
    palms(c, 8, { minH: 1.2 });
    const ru = spot(c, { minH: 3, maxH: 14, slope: 0.35, sector: [0.2, 2.2], r0: 0.25, r1: 0.5, clear: 14 });
    if (ru) D.ruin(c.b, c.rng, ru.x, ru.y, ru.z);
    inlandRocks(c, 5, 2, 5, c.p.rock, { minH: 4 });
    shoreRocks(c, 6);
    docks(c, [0.5], { len: 40 });
  },
  lighthouse: (c) => {
    const top = c.t.heightAt(Math.sin(0.8) * 0.12 * c.R, Math.cos(0.8) * 0.12 * c.R);
    const lx = Math.sin(0.8) * 0.12 * c.R;
    const lz = Math.cos(0.8) * 0.12 * c.R;
    c.placed.push({ x: lx, z: lz, r: 10 });
    D.lighthouse(c.b, lx, top, lz, 34);
    const hut = spot(c, { minH: 3, maxH: 14, slope: 0.4, near: { x: lx, z: lz, rad: 30 }, clear: 9 });
    if (hut) D.house(c.b, c.rng, hut.x, hut.y, hut.z, 0.6, c.p.wall, c.p.roof, 0.9);
    shoreRocks(c, 12, 2.5, 6);
    inlandRocks(c, 5, 2, 4, c.p.rock, { minH: 3 });
    palms(c, 4);
    docks(c, [0.5], { len: 36 });
  },
  fortress: (c) => {
    const y0 = c.t.heightAt(0, 0.1 * c.R) - 1;
    const e = c.R * 0.34;
    const corners: [number, number][] = [[-e, -e * 0.6], [e, -e * 0.6], [e, e * 1.2], [-e, e * 1.2]];
    corners.forEach(([x, z], i) => {
      const [nx, nz] = corners[(i + 1) % 4];
      D.wall(c.b, x, z, nx, nz, y0, 6, c.p.wall);
      D.tower(c.b, x, y0, z, 11, 4, c.p.wall, c.p.roof);
    });
    D.tower(c.b, 0, y0, c.R * 0.1, 18, 5, D.shade(c.p.wall, 1.05), c.p.roof);
    village(c, 4, { sector: [-1.3, 1.3], r0: 0.55, r1: 0.8 });
    palms(c, 6);
    shoreRocks(c, 6);
    docks(c, [0.5]);
  },
  cove: (c) => {
    village(c, 7, { sector: [2.0, 4.2], r0: 0.2, r1: 0.6, scale: 0.9 });
    shoreRocks(c, 10, 2, 5);
    palms(c, 6);
    docks(c, [0.5]);
  },
  reef: (c) => {
    shoreRocks(c, 14, 2, 5, 0xf2efe6);
    for (let i = 0; i < 8; i++) {
      const a = c.rng() * Math.PI * 2;
      const r = c.R * randRange(c.rng, 0.5, 0.85);
      D.spire(c.b, c.rng, Math.sin(a) * r, 0, Math.cos(a) * r, randRange(c.rng, 6, 14), 2.4, 0xf2efe6);
    }
  },
};

export function buildIsland(def: IslandDef): THREE.Group {
  const rng = mulberry32(hashString(def.id));
  const R = def.radius;
  const p = PALETTES[def.style];
  const t = new Terrain(R, TERRAIN_SPECS[def.style], rng);
  const b = new GeoBuilder();
  b.addRaw(terrainGeometry(t, p, rng));
  DECOR[def.style]({ b, rng, R, p, t, placed: [] });

  const group = new THREE.Group();
  group.name = def.id;
  group.position.set(def.x, 0, def.z);
  group.add(b.build());
  return group;
}

/** Test ve araçlar için dışarı açık: bir adanın arazisi. */
export function terrainOf(def: IslandDef): Terrain {
  return new Terrain(def.radius, TERRAIN_SPECS[def.style], mulberry32(hashString(def.id)));
}

void clamp;
