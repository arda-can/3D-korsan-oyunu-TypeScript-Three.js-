import * as THREE from 'three';
import { randRange, type Rng } from '../logic/rng';
import { GeoBuilder, type Vec3 } from '../render/geoBuilder';

/** Ada üstündeki küçük yapılar ve bitkiler. Hepsi tek mesh'e birleştirilir. */

const g = {
  trunk: new THREE.CylinderGeometry(0.4, 0.7, 1, 5),
  cone4: new THREE.ConeGeometry(1, 1, 4),
  cone5: new THREE.ConeGeometry(1, 1, 5),
  cone6: new THREE.ConeGeometry(1, 1, 6),
  cone8: new THREE.ConeGeometry(1, 1, 8),
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl6: new THREE.CylinderGeometry(1, 1, 1, 6),
  cyl8: new THREE.CylinderGeometry(1, 1, 1, 8),
  ico: new THREE.IcosahedronGeometry(1, 0),
  dodeca: new THREE.DodecahedronGeometry(1, 0),
  bowl: new THREE.SphereGeometry(1, 7, 4, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
  disc: new THREE.CylinderGeometry(1, 1, 1, 8),
};

export const COLORS = {
  wood: 0x8a6a3c,
  darkWood: 0x5c4326,
  plank: 0x9b7a4d,
  stone: 0xb9b4a8,
  darkStone: 0x77757a,
  gold: 0xf2c230,
  rope: 0x3a2d1e,
};

/** Hindistan cevizi palmiyesi: eğik gövde ve yelpaze gibi sarkan yapraklar. */
export function palm(b: GeoBuilder, rng: Rng, x: number, y: number, z: number, leaf: number, scale = 1): void {
  const h = randRange(rng, 9, 14) * scale;
  const lean = randRange(rng, -0.25, 0.25);
  const az = randRange(rng, 0, Math.PI * 2);
  const lx = Math.sin(az) * lean * h;
  const lz = Math.cos(az) * lean * h;
  // Üç parçalı hafif kıvrık gövde
  for (let i = 0; i < 3; i++) {
    const t0 = i / 3;
    const t1 = (i + 1) / 3;
    const a: Vec3 = [x + lx * t0 * t0, y + h * t0, z + lz * t0 * t0];
    const c: Vec3 = [x + lx * t1 * t1, y + h * t1, z + lz * t1 * t1];
    b.beam(a, c, 0.55 * scale * (1 - t0 * 0.4), i % 2 ? 0x7a5c36 : COLORS.wood, 5);
  }
  const cx = x + lx;
  const cz = z + lz;
  const cy = y + h;
  const n = 7;
  const rot = randRange(rng, 0, 6.28);
  for (let k = 0; k < n; k++) {
    const phi = rot + (k / n) * Math.PI * 2;
    const dir: Vec3 = [Math.sin(phi) * 0.95, -0.38, Math.cos(phi) * 0.95];
    const len = 6.2 * scale;
    b.putDir(
      g.cone4,
      k % 2 ? leaf : shade(leaf, 0.9),
      [cx + dir[0] * len * 0.5, cy + dir[1] * len * 0.5 + 0.4, cz + dir[2] * len * 0.5],
      dir,
      [1.0 * scale, len, 0.28 * scale],
    );
  }
  b.put(g.ico, 0x6b4a22, [cx, cy - 0.3, cz], [0, 0, 0], [0.7 * scale, 0.7 * scale, 0.7 * scale]);
}

export function shade(color: number, f: number): number {
  const r = Math.min(255, Math.round(((color >> 16) & 255) * f));
  const gr = Math.min(255, Math.round(((color >> 8) & 255) * f));
  const bl = Math.min(255, Math.round((color & 255) * f));
  return (r << 16) | (gr << 8) | bl;
}

/** Yuvarlak taçlı orman ağacı (alçak poli küreler). */
export function roundTree(b: GeoBuilder, rng: Rng, x: number, y: number, z: number, leaf: number, s = 1): void {
  const h = randRange(rng, 5, 8) * s;
  b.put(g.trunk, COLORS.darkWood, [x, y + h / 2, z], [0, 0, 0], [1.1 * s, h, 1.1 * s]);
  const r = randRange(rng, 3.2, 4.6) * s;
  b.put(g.ico, leaf, [x, y + h + r * 0.45, z], [rng(), rng(), 0], [r, r * 0.85, r]);
  b.put(g.ico, shade(leaf, 1.12), [x + r * 0.35, y + h + r * 0.95, z - r * 0.2], [rng(), rng(), 0], [r * 0.65, r * 0.6, r * 0.65]);
}

/** Çam: üst üste koniler. */
export function pine(b: GeoBuilder, rng: Rng, x: number, y: number, z: number, leaf: number, s = 1): void {
  const h = randRange(rng, 8, 13) * s;
  b.put(g.trunk, COLORS.darkWood, [x, y + h * 0.2, z], [0, 0, 0], [0.9 * s, h * 0.4, 0.9 * s]);
  for (let i = 0; i < 3; i++) {
    const f = 1 - i * 0.28;
    b.put(g.cone6, i % 2 ? shade(leaf, 1.1) : leaf, [x, y + h * (0.32 + i * 0.22) + 1.8 * s, z], [0, rng() * 3, 0], [3.6 * f * s, h * 0.5, 3.6 * f * s]);
  }
}

export function cactus(b: GeoBuilder, rng: Rng, x: number, y: number, z: number, s = 1): void {
  const h = randRange(rng, 4, 7) * s;
  const col = 0x4f8a3a;
  b.put(g.cyl6, col, [x, y + h / 2, z], [0, 0, 0], [0.7 * s, h, 0.7 * s]);
  b.put(g.cyl6, col, [x + 1.4 * s, y + h * 0.6, z], [0, 0, 0], [0.45 * s, h * 0.4, 0.45 * s]);
  b.put(g.cyl6, col, [x + 0.7 * s, y + h * 0.4, z], [0, 0, Math.PI / 2], [0.4 * s, 1.4 * s, 0.4 * s]);
  b.put(g.cyl6, col, [x - 1.3 * s, y + h * 0.5, z], [0, 0, 0], [0.45 * s, h * 0.35, 0.45 * s]);
  b.put(g.cyl6, col, [x - 0.65 * s, y + h * 0.33, z], [0, 0, Math.PI / 2], [0.4 * s, 1.3 * s, 0.4 * s]);
}

export function rock(b: GeoBuilder, rng: Rng, x: number, y: number, z: number, size: number, color: number): void {
  b.put(g.dodeca, color, [x, y + size * 0.25, z], [rng() * 3, rng() * 3, rng() * 3], [size, size * randRange(rng, 0.55, 0.9), size * randRange(rng, 0.8, 1.1)]);
  if (rng() < 0.55) {
    b.put(g.dodeca, shade(color, 0.88), [x + size * 0.9, y + size * 0.1, z + size * 0.3], [rng() * 3, rng() * 3, 0], [size * 0.5, size * 0.4, size * 0.5]);
  }
}

/** Sivri kaya kulesi. */
export function spire(b: GeoBuilder, rng: Rng, x: number, y: number, z: number, h: number, w: number, color: number): void {
  b.put(g.cone5, color, [x, y + h / 2, z], [0, rng() * 3, (rng() - 0.5) * 0.08], [w, h, w * randRange(rng, 0.8, 1.1)]);
  b.put(g.cone5, shade(color, 1.15), [x + w * 0.5, y + h * 0.3, z - w * 0.2], [0, rng() * 3, 0], [w * 0.55, h * 0.6, w * 0.5]);
}

export function house(b: GeoBuilder, rng: Rng, x: number, y: number, z: number, yaw: number, wall: number, roof: number, s = 1): void {
  const w = randRange(rng, 6, 8.5) * s;
  const d = randRange(rng, 5.5, 7.5) * s;
  const h = randRange(rng, 4, 5.8) * s;
  // Taş temel eğimli arazide havada kalmayı önler
  b.put(g.box, COLORS.darkStone, [x, y - 1.2, z], [0, yaw, 0], [w + 0.6, 3.2, d + 0.6]);
  b.put(g.box, wall, [x, y + h / 2 + 0.4, z], [0, yaw, 0], [w, h, d]);
  b.put(g.cone4, roof, [x, y + h + 0.4 + h * 0.3, z], [0, yaw + Math.PI / 4, 0], [Math.max(w, d) * 0.78, h * 0.6, Math.max(w, d) * 0.78]);
  const sx = Math.sin(yaw);
  const sz = Math.cos(yaw);
  // Kapı ve pencere
  b.put(g.box, 0x4a3420, [x + sx * (d / 2 + 0.05), y + 1.6, z + sz * (d / 2 + 0.05)], [0, yaw, 0], [1.4 * s, 2.4 * s, 0.2]);
  b.put(g.box, 0xffe9a8, [x + sx * (d / 2 + 0.05) + Math.cos(yaw) * 2.1 * s, y + 3 * s, z + sz * (d / 2 + 0.05) - Math.sin(yaw) * 2.1 * s], [0, yaw, 0], [1 * s, 1 * s, 0.2]);
  b.put(g.box, COLORS.darkStone, [x - Math.cos(yaw) * w * 0.3, y + h + h * 0.55, z + Math.sin(yaw) * w * 0.3], [0, yaw, 0], [0.9, 1.8, 0.9]);
}

/** Kazıklı kulübe. */
export function stiltHut(b: GeoBuilder, rng: Rng, x: number, y: number, z: number, yaw: number, wall: number, roof: number): void {
  const w = 6;
  const d = 5.5;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const px = x + (Math.cos(yaw) * sx * w * 0.4 + Math.sin(yaw) * sz * d * 0.4);
      const pz = z + (-Math.sin(yaw) * sx * w * 0.4 + Math.cos(yaw) * sz * d * 0.4);
      b.beam([px, y - 4, pz], [px, y + 1, pz], 0.35, COLORS.darkWood, 5);
    }
  }
  b.put(g.box, COLORS.plank, [x, y + 1.1, z], [0, yaw, 0], [w + 1.2, 0.5, d + 1.2]);
  b.put(g.box, wall, [x, y + 3.2, z], [0, yaw, 0], [w, 4, d]);
  b.put(g.cone4, roof, [x, y + 6.2, z], [0, yaw + Math.PI / 4, 0], [Math.max(w, d) * 0.8, 3, Math.max(w, d) * 0.8]);
  b.put(g.box, 0xffe9a8, [x + Math.sin(yaw) * (d / 2 + 0.05), y + 3.6, z + Math.cos(yaw) * (d / 2 + 0.05)], [0, yaw, 0], [1.1, 1.1, 0.2]);
  void rng;
}

export function tower(b: GeoBuilder, x: number, y: number, z: number, h: number, r: number, body: number, roof: number): void {
  b.put(g.cyl8, body, [x, y + h / 2 - 1, z], [0, 0, 0], [r, h + 2, r]);
  b.put(g.cyl8, shade(body, 0.82), [x, y + h + 0.5, z], [0, 0, 0], [r * 1.25, 1.2, r * 1.25]);
  b.put(g.cone8, roof, [x, y + h + 2.6, z], [0, 0, 0], [r * 1.35, 3.6, r * 1.35]);
  b.put(g.box, 0x22262e, [x + r * 0.9, y + h * 0.6, z], [0, 0, 0], [0.3, 1.6, 0.9]);
}

export function lighthouse(b: GeoBuilder, x: number, y: number, z: number, h: number): void {
  const stripes = 5;
  const bandH = h / stripes;
  for (let i = 0; i < stripes; i++) {
    const r0 = 3.6 - (i / stripes) * 1.2;
    b.put(g.cyl8, i % 2 ? 0xd63a2f : 0xf6f4ee, [x, y + bandH * (i + 0.5) - 1, z], [0, 0, 0], [r0, bandH + (i === 0 ? 2 : 0.05), r0]);
  }
  b.put(g.cyl8, 0x3a3f4a, [x, y + h + 0.2, z], [0, 0, 0], [3, 0.9, 3]);
  b.put(g.cyl8, 0xffe27a, [x, y + h + 1.9, z], [0, 0, 0], [2.1, 2.4, 2.1]);
  b.put(g.cone8, 0x2f3e55, [x, y + h + 4.6, z], [0, 0, 0], [3, 3.4, 3]);
  b.put(g.ico, 0xffffff, [x, y + h + 6.6, z], [0, 0, 0], [0.4, 0.4, 0.4]);
}

/** Küçük sandal (iskelede bağlı). */
export function boat(b: GeoBuilder, rng: Rng, x: number, y: number, z: number, yaw: number, hull = COLORS.wood, trim = 0xe8e2d0): void {
  b.put(g.bowl, hull, [x, y + 0.6, z], [0, yaw, 0], [1.6, 1.3, 4.4]);
  b.put(g.disc, 0xc9a36b, [x, y + 0.5, z], [0, yaw, 0], [1.25, 0.2, 3.7]);
  b.put(g.box, trim, [x, y + 1.2, z], [0, yaw, 0], [2.7, 0.25, 0.5]);
  void rng;
}

export function barrel(b: GeoBuilder, x: number, y: number, z: number, color = 0x8a5a2b): void {
  b.put(g.cyl8, color, [x, y + 0.7, z], [0, 0, 0], [0.7, 1.4, 0.7]);
  b.put(g.cyl8, 0x3a2d1e, [x, y + 0.45, z], [0, 0, 0], [0.74, 0.12, 0.74]);
  b.put(g.cyl8, 0x3a2d1e, [x, y + 1.0, z], [0, 0, 0], [0.74, 0.12, 0.74]);
}

export function crate(b: GeoBuilder, x: number, y: number, z: number, yaw: number, s = 1): void {
  b.put(g.box, 0xb07a3a, [x, y + 0.7 * s, z], [0, yaw, 0], [1.5 * s, 1.4 * s, 1.5 * s]);
  b.put(g.box, 0x7d5524, [x, y + 0.7 * s, z], [0, yaw, 0], [1.56 * s, 0.2 * s, 1.56 * s]);
}

/** Renkli çizgili pazar tezgâhı/çadırı. */
export function tent(b: GeoBuilder, x: number, y: number, z: number, yaw: number, a: number, c: number): void {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    b.beam([x + Math.cos(yaw) * sx * 2.4 + Math.sin(yaw) * sz * 2, y, z - Math.sin(yaw) * sx * 2.4 + Math.cos(yaw) * sz * 2], [x + Math.cos(yaw) * sx * 2.4 + Math.sin(yaw) * sz * 2, y + 3.4, z - Math.sin(yaw) * sx * 2.4 + Math.cos(yaw) * sz * 2], 0.2, COLORS.darkWood, 4);
  }
  for (let i = 0; i < 4; i++) {
    const off = (i - 1.5) * 1.25;
    b.put(g.box, i % 2 ? a : c, [x + Math.cos(yaw) * off, y + 3.5 - Math.abs(off) * 0.06, z - Math.sin(yaw) * off], [0, yaw, 0], [1.25, 0.25, 4.6]);
  }
  b.put(g.box, COLORS.plank, [x, y + 1.1, z], [0, yaw, 0], [5.2, 0.6, 1.6]);
}

/** Mercan kümesi: pembe/turuncu dalları. */
export function coral(b: GeoBuilder, rng: Rng, x: number, y: number, z: number, s = 1): void {
  const cols = [0xff7aa8, 0xff9a5c, 0xf4d6e6, 0xc77dff, 0xffd166];
  const col = cols[Math.floor(rng() * cols.length)];
  const n = 3 + Math.floor(rng() * 3);
  for (let i = 0; i < n; i++) {
    const a = rng() * 6.28;
    const h = randRange(rng, 1.4, 3.2) * s;
    b.putDir(g.cone5, col, [x + Math.sin(a) * 1.3 * s, y + h * 0.4, z + Math.cos(a) * 1.3 * s], [Math.sin(a) * 0.35, 1, Math.cos(a) * 0.35], [0.7 * s, h, 0.7 * s]);
  }
  b.put(g.ico, shade(col, 0.9), [x, y + 0.4 * s, z], [0, 0, 0], [1.3 * s, 0.8 * s, 1.3 * s]);
}

/** Taş sütun ve basamaklı yıkık (orman adası). */
export function ruin(b: GeoBuilder, rng: Rng, x: number, y: number, z: number): void {
  const col = 0xa9a493;
  for (let i = 0; i < 3; i++) {
    const w = 9 - i * 2.4;
    b.put(g.box, shade(col, 1 - i * 0.05), [x, y + 0.9 + i * 1.8, z], [0, 0.2, 0], [w, 1.8, w]);
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.6;
    const h = randRange(rng, 3, 6);
    b.put(g.cyl6, col, [x + Math.sin(a) * 8, y + h / 2, z + Math.cos(a) * 8], [0, 0, (rng() - 0.5) * 0.12], [0.8, h, 0.8]);
  }
}

/** Kale duvarı parçası (iki uç arası). */
export function wall(b: GeoBuilder, ax: number, az: number, bx: number, bz: number, y: number, h: number, color: number): void {
  const len = Math.hypot(bx - ax, bz - az);
  const yaw = Math.atan2(bx - ax, bz - az);
  b.put(g.box, color, [(ax + bx) / 2, y + h / 2, (az + bz) / 2], [0, yaw, 0], [2.4, h, len]);
  const n = Math.max(2, Math.floor(len / 3.4));
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    b.put(g.box, shade(color, 0.9), [ax + (bx - ax) * t, y + h + 0.6, az + (bz - az) * t], [0, yaw, 0], [2.6, 1.2, 1.4]);
  }
}

/** İskele: kıyıdan denize doğru uzanır, direkleri suya iner. */
export function dock(b: GeoBuilder, theta: number, r0: number, len: number): { endX: number; endZ: number } {
  const dx = Math.sin(theta);
  const dz = Math.cos(theta);
  const cx = dx * (r0 + len / 2);
  const cz = dz * (r0 + len / 2);
  b.put(g.box, COLORS.plank, [cx, 2.7, cz], [0, theta, 0], [6, 0.7, len]);
  // Tahta çizgileri
  for (let i = 0; i < len / 3; i++) {
    const t = r0 + 1.5 + i * 3;
    b.put(g.box, COLORS.darkWood, [dx * t, 3.08, dz * t], [0, theta, 0], [6.1, 0.08, 0.18]);
  }
  for (let i = 0; i <= Math.floor(len / 8); i++) {
    const t = r0 + 2 + i * 8;
    for (const side of [-1, 1]) {
      const px = dx * t + Math.cos(theta) * 3.2 * side;
      const pz = dz * t - Math.sin(theta) * 3.2 * side;
      b.beam([px, -3.5, pz], [px, 3.8, pz], 0.42, COLORS.darkWood, 5);
    }
  }
  const ex = dx * (r0 + len);
  const ez = dz * (r0 + len);
  // Fener direği
  b.beam([ex + Math.cos(theta) * 2.6, 3, ez - Math.sin(theta) * 2.6], [ex + Math.cos(theta) * 2.6, 8, ez - Math.sin(theta) * 2.6], 0.2, COLORS.darkWood, 4);
  b.put(g.box, 0xffd36b, [ex + Math.cos(theta) * 2.6, 8.4, ez - Math.sin(theta) * 2.6], [0, 0, 0], [0.8, 0.9, 0.8]);
  return { endX: ex, endZ: ez };
}

/** Bayrak direği. */
export function flagPole(b: GeoBuilder, x: number, y: number, z: number, h: number, color: number, yaw = 0): void {
  b.beam([x, y, z], [x, y + h, z], 0.16, 0xd9d2bf, 4);
  b.put(g.box, color, [x + Math.cos(yaw) * 1.4, y + h - 0.9, z - Math.sin(yaw) * 1.4], [0, yaw, 0], [2.6, 1.5, 0.12]);
}
