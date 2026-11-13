import * as THREE from 'three';
import type { IslandDef, IslandStyle } from '../data/islands';
import { hashString, mulberry32, randRange, type Rng } from '../logic/rng';
import { GeoBuilder } from '../render/geoBuilder';

interface Palette {
  sand: number;
  ground: number;
  rock: number;
  roof: number;
  wall: number;
  leaf: number;
}

const PALETTES: Record<IslandStyle, Palette> = {
  port: { sand: 0xf0d9a0, ground: 0x7fb24f, rock: 0xa8523f, roof: 0xc0392b, wall: 0xf3e6c8, leaf: 0x3f9b3a },
  cliffs: { sand: 0xf4ead0, ground: 0xa9c77a, rock: 0xe6e4dc, roof: 0x4f86c6, wall: 0xffffff, leaf: 0x5aa84a },
  atoll: { sand: 0xfbeab5, ground: 0x4fb04a, rock: 0x9c9a8c, roof: 0xb98b4e, wall: 0xd9b77a, leaf: 0x2f9a3c },
  cape: { sand: 0xbfb49a, ground: 0x5f7f58, rock: 0x4c5560, roof: 0x2f3e55, wall: 0xcfd3d6, leaf: 0x3f7a44 },
  beach: { sand: 0xffe08a, ground: 0x8fc45a, rock: 0xc9a66b, roof: 0xe0a030, wall: 0xfff3d0, leaf: 0x45a040 },
  fortress: { sand: 0xd8cfae, ground: 0x7d9a5e, rock: 0x8d9099, roof: 0x1d4ed8, wall: 0xb8bcc4, leaf: 0x3f8a3f },
  cove: { sand: 0xcbb98a, ground: 0x4f7a45, rock: 0x5b4a3a, roof: 0x3b2f2a, wall: 0x9a8468, leaf: 0x2f6f35 },
  reef: { sand: 0xe8e2d0, ground: 0xbdb7a4, rock: 0xf2efe6, roof: 0x444444, wall: 0x777777, leaf: 0x55705a },
};

/** Silindir/koninin yanal köşelerini gürültüyle oynatır (düzensiz kıyı ve kayalar). */
function wobble(geo: THREE.BufferGeometry, rng: Rng, amount: number, yAmount = 0): THREE.BufferGeometry {
  const pos = geo.attributes.position;
  const cache = new Map<string, [number, number]>();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (Math.abs(x) < 1e-4 && Math.abs(z) < 1e-4) continue;
    const key = `${x.toFixed(2)},${y.toFixed(2)},${z.toFixed(2)}`;
    let o = cache.get(key);
    if (!o) {
      o = [1 + randRange(rng, -amount, amount), randRange(rng, -yAmount, yAmount)];
      cache.set(key, o);
    }
    pos.setXYZ(i, x * o[0], y + o[1], z * o[0]);
  }
  return geo;
}

function addPalm(b: GeoBuilder, rng: Rng, x: number, y: number, z: number, pal: Palette): void {
  const h = randRange(rng, 9, 14);
  const yaw = randRange(rng, 0, Math.PI * 2);
  b.put(new THREE.CylinderGeometry(0.45, 0.8, h, 5), 0x8a6a3c, [x, y + h / 2, z]);
  b.put(new THREE.ConeGeometry(4.6, 2.6, 6), pal.leaf, [x, y + h + 0.6, z], [0, yaw, 0]);
  b.put(new THREE.ConeGeometry(3, 2.4, 5), pal.leaf, [x, y + h + 2.2, z], [0, yaw + 0.6, 0]);
}

function addHouse(b: GeoBuilder, rng: Rng, x: number, y: number, z: number, pal: Palette, s = 1): void {
  const w = randRange(rng, 6, 9) * s;
  const d = randRange(rng, 6, 8) * s;
  const h = randRange(rng, 4.5, 7) * s;
  const yaw = randRange(rng, 0, Math.PI);
  b.put(new THREE.BoxGeometry(w, h, d), pal.wall, [x, y + h / 2, z], [0, yaw, 0]);
  b.put(new THREE.ConeGeometry(Math.max(w, d) * 0.78, h * 0.7, 4), pal.roof, [x, y + h + h * 0.35, z], [0, yaw + Math.PI / 4, 0]);
}

function addRock(b: GeoBuilder, rng: Rng, x: number, y: number, z: number, size: number, color: number): void {
  const geo = wobble(new THREE.DodecahedronGeometry(size, 0), rng, 0.25, size * 0.15);
  b.put(geo, color, [x, y, z], [randRange(rng, 0, 3), randRange(rng, 0, 3), 0], [1, randRange(rng, 0.6, 1.1), 1]);
}

function addDock(b: GeoBuilder, R: number, angle: number): void {
  const len = 46;
  const r = R * 0.93 + len / 2 - 6;
  const x = Math.sin(angle) * r;
  const z = Math.cos(angle) * r;
  b.put(new THREE.BoxGeometry(7, 0.8, len), 0x9b7a4d, [x, 2.6, z], [0, angle, 0]);
  for (const t of [-0.4, 0, 0.4]) {
    for (const side of [-1, 1]) {
      const px = x + Math.sin(angle) * len * t + Math.cos(angle) * 3.4 * side;
      const pz = z + Math.cos(angle) * len * t - Math.sin(angle) * 3.4 * side;
      b.put(new THREE.CylinderGeometry(0.5, 0.5, 7, 5), 0x6b4f2e, [px, 0.5, pz]);
    }
  }
}

/** Ada üzerinde, merkeze göre oransal uzaklıkta rastgele bir nokta. */
function spot(rng: Rng, R: number, min: number, max: number): [number, number] {
  const a = randRange(rng, 0, Math.PI * 2);
  const r = R * randRange(rng, min, max);
  return [Math.sin(a) * r, Math.cos(a) * r];
}

export function buildIsland(def: IslandDef): THREE.Group {
  const rng = mulberry32(hashString(def.id));
  const pal = PALETTES[def.style];
  const R = def.radius;
  const b = new GeoBuilder();
  const SAND_TOP = 2.4;
  const LAND_TOP = 5.5;

  // Kumsal ve üstündeki toprak katmanı
  b.put(wobble(new THREE.CylinderGeometry(R * 0.9, R * 1.02, 9, 20, 1), rng, 0.07), pal.sand, [0, SAND_TOP - 4.5, 0]);
  const landR = def.style === 'atoll' ? 0.72 : 0.68;
  b.put(
    wobble(new THREE.CylinderGeometry(R * landR, R * (landR + 0.1), LAND_TOP - SAND_TOP, 14, 1), rng, 0.1),
    pal.ground,
    [0, (LAND_TOP + SAND_TOP) / 2, 0],
  );

  // Kıyı kayaları
  for (let i = 0; i < 9; i++) {
    const [x, z] = spot(rng, R, 0.82, 1.0);
    addRock(b, rng, x, SAND_TOP, z, randRange(rng, 2.5, 6), pal.rock);
  }

  const dockAngle = 0.25; // güneye (kameraya) bakan iskele
  const houses: [number, number][] = [];
  const placeHouses = (n: number, minR: number, maxR: number, scale = 1) => {
    for (let i = 0; i < n; i++) {
      const [x, z] = spot(rng, R, minR, maxR);
      houses.push([x, z]);
      addHouse(b, rng, x, LAND_TOP, z, pal, scale);
    }
  };
  const placePalms = (n: number, minR: number, maxR: number) => {
    for (let i = 0; i < n; i++) {
      const [x, z] = spot(rng, R, minR, maxR);
      if (houses.some(([hx, hz]) => Math.hypot(hx - x, hz - z) < 7)) continue;
      addPalm(b, rng, x, Math.hypot(x, z) > R * landR ? SAND_TOP : LAND_TOP, z, pal);
    }
  };

  switch (def.style) {
    case 'port': {
      // Kızıl kayalık tepe, kırmızı çatılı kasaba, gözetleme kulesi
      b.put(wobble(new THREE.ConeGeometry(R * 0.34, 46, 7), rng, 0.2, 2), pal.rock, [-R * 0.22, LAND_TOP + 22, -R * 0.2]);
      b.put(wobble(new THREE.ConeGeometry(R * 0.22, 30, 6), rng, 0.2, 2), 0x8f4636, [R * 0.12, LAND_TOP + 14, -R * 0.36]);
      placeHouses(11, 0.12, 0.58);
      b.put(new THREE.CylinderGeometry(3.2, 4, 18, 8), pal.wall, [R * 0.4, LAND_TOP + 9, R * 0.25]);
      b.put(new THREE.ConeGeometry(4.6, 6, 8), pal.roof, [R * 0.4, LAND_TOP + 21, R * 0.25]);
      placePalms(12, 0.3, 0.86);
      addDock(b, R, dockAngle);
      addDock(b, R, dockAngle + 0.5);
      break;
    }
    case 'cliffs': {
      // Beyaz yalıyarlar
      for (let i = 0; i < 6; i++) {
        const [x, z] = spot(rng, R, 0.1, 0.5);
        const h = randRange(rng, 22, 52);
        b.put(wobble(new THREE.CylinderGeometry(R * 0.1, R * 0.2, h, 6, 1), rng, 0.22, 2), pal.rock, [x, LAND_TOP + h / 2 - 1, z]);
      }
      placeHouses(5, 0.45, 0.62, 0.9);
      placePalms(6, 0.5, 0.86);
      addDock(b, R, dockAngle);
      break;
    }
    case 'atoll': {
      // Alçak, palmiyelerle kaplı; ortada turkuaz tatlı su gölü
      b.put(new THREE.CylinderGeometry(R * 0.3, R * 0.3, 0.6, 14), 0x5fe0d0, [0, LAND_TOP + 0.1, 0]);
      b.put(new THREE.TorusGeometry(R * 0.32, 2.2, 5, 14), pal.sand, [0, LAND_TOP + 0.2, 0], [Math.PI / 2, 0, 0]);
      placeHouses(3, 0.45, 0.6, 0.8);
      placePalms(34, 0.38, 0.9);
      addDock(b, R, dockAngle);
      break;
    }
    case 'cape': {
      // Koyu sivri kayalar, deniz feneri, tersane kızağı
      for (let i = 0; i < 8; i++) {
        const [x, z] = spot(rng, R, 0.05, 0.5);
        if (z > R * 0.15) continue;
        const h = randRange(rng, 26, 64);
        b.put(wobble(new THREE.ConeGeometry(R * randRange(rng, 0.12, 0.2), h, 5), rng, 0.25, 3), pal.rock, [x, LAND_TOP + h / 2 - 1, z]);
      }
      const lx = R * 0.45;
      const lz = R * 0.3;
      b.put(new THREE.CylinderGeometry(2.6, 3.6, 12, 8), 0xf4f4f4, [lx, LAND_TOP + 6, lz]);
      b.put(new THREE.CylinderGeometry(2.3, 2.6, 6, 8), 0xd63a2f, [lx, LAND_TOP + 15, lz]);
      b.put(new THREE.CylinderGeometry(2, 2.3, 6, 8), 0xf4f4f4, [lx, LAND_TOP + 21, lz]);
      b.put(new THREE.CylinderGeometry(2.6, 2.6, 2.4, 8), 0xffe27a, [lx, LAND_TOP + 25.2, lz]);
      b.put(new THREE.ConeGeometry(3.2, 3.5, 8), 0x2f3e55, [lx, LAND_TOP + 28.2, lz]);
      // Tersane: kızakta gövde iskeleti
      const sx = -R * 0.3;
      const sz = R * 0.52;
      b.put(new THREE.BoxGeometry(12, 1, 30), 0x8a6a3c, [sx, LAND_TOP + 0.5, sz], [0, 0.3, 0]);
      for (let i = -2; i <= 2; i++) {
        b.put(new THREE.BoxGeometry(11, 5, 0.8), 0xb08a55, [sx + Math.sin(0.3) * i * 5, LAND_TOP + 3.5, sz + Math.cos(0.3) * i * 5], [0, 0.3, 0]);
      }
      placeHouses(6, 0.3, 0.6);
      placePalms(5, 0.55, 0.86);
      addDock(b, R, dockAngle);
      addDock(b, R, dockAngle - 0.55);
      break;
    }
    default: {
      // Faz 2-3 adaları için genel görünüm
      b.put(wobble(new THREE.ConeGeometry(R * 0.3, 36, 7), rng, 0.2, 2), pal.rock, [0, LAND_TOP + 17, -R * 0.15]);
      placeHouses(def.services.market ? 7 : 2, 0.2, 0.6);
      placePalms(12, 0.35, 0.88);
      addDock(b, R, dockAngle);
    }
  }

  const group = new THREE.Group();
  group.name = def.id;
  group.position.set(def.x, 0, def.z);
  group.add(b.build());
  return group;
}
