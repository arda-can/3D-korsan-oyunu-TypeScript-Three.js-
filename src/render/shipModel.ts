import * as THREE from 'three';
import type { Faction } from '../data/types';
import { GeoBuilder } from './geoBuilder';

export interface ShipModelSpec {
  length: number;
  width: number;
  masts: number;
  cannonsPerSide: number;
}

interface FactionLook {
  hull: number;
  trim: number;
  sail: number;
  flag: number;
}

// Oyuncu kara bayraklı, ticaret beyaz-sarı, donanma mavi
export const FACTION_LOOKS: Record<Faction, FactionLook> = {
  player: { hull: 0x3a2a22, trim: 0x15151a, sail: 0xe9dfc6, flag: 0x101014 },
  merchant: { hull: 0x9a6a38, trim: 0xf2c230, sail: 0xffffff, flag: 0xf2c230 },
  navy: { hull: 0x23406f, trim: 0xf4f6fb, sail: 0xf0f4ff, flag: 0x1d4ed8 },
  pirate: { hull: 0x2b2b2b, trim: 0x8b1e1e, sail: 0x8b1e1e, flag: 0x8b1e1e },
  ghost: { hull: 0x2f4f4f, trim: 0x7fffd4, sail: 0xa8e6cf, flag: 0x7fffd4 },
};

export const WHITE_FLAG = 0xffffff;

export interface ShipView {
  /** Dünya konumu ve yönü. */
  root: THREE.Group;
  /** Yalpa ve baş-kıç eğimi. */
  tilt: THREE.Group;
  sails: THREE.Mesh[];
  sailPivots: THREE.Group[];
  flagPivot: THREE.Group;
  flagMat: THREE.MeshLambertMaterial;
  deckY: number;
  dispose(): void;
}

function hullShape(W: number, L: number): THREE.Shape {
  const hw = W / 2;
  const hl = L / 2;
  const s = new THREE.Shape();
  s.moveTo(-hw * 0.72, -hl);
  s.lineTo(hw * 0.72, -hl);
  s.lineTo(hw, -hl * 0.35);
  s.lineTo(hw * 0.9, hl * 0.35);
  s.lineTo(hw * 0.45, hl * 0.8);
  s.lineTo(0, hl);
  s.lineTo(-hw * 0.45, hl * 0.8);
  s.lineTo(-hw * 0.9, hl * 0.35);
  s.lineTo(-hw, -hl * 0.35);
  s.closePath();
  return s;
}

/** Şekli XZ düzlemine yatırıp aşağı doğru kalınlık verir; üst yüzü y = top olur. */
function slab(W: number, L: number, depth: number, top: number): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(hullShape(W, L), { depth, bevelEnabled: false });
  g.rotateX(Math.PI / 2);
  g.translate(0, top, 0);
  return g;
}

function sailGeometry(w: number, h: number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(w, h, 4, 4);
  g.translate(0, -h / 2, 0); // üst kenar (seren) y=0'da; aşağı sarkar
  const pos = g.attributes.position;
  const bulge = w * 0.22;
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) / (w / 2);
    const v = -pos.getY(i) / h;
    pos.setZ(i, bulge * (1 - u * u) * (0.3 + 0.7 * Math.sin(Math.PI * v)));
  }
  g.computeVertexNormals();
  return g;
}

/** Gemi modelini kodla, basit geometrilerden kurar. Baş +Z yönündedir. */
export function buildShipModel(spec: ShipModelSpec, faction: Faction): ShipView {
  const look = FACTION_LOOKS[faction];
  const L = spec.length;
  const W = spec.width;
  const s = L / 22;
  const H = L * 0.2;
  const deckY = H * 0.6;
  const WOOD = 0x6b4f2e;

  const b = new GeoBuilder();

  // Gövde: altı daralan tekne
  const hull = slab(W, L, H, deckY);
  const hp = hull.attributes.position;
  for (let i = 0; i < hp.count; i++) {
    if (hp.getY(i) < deckY - H * 0.5) {
      hp.setX(i, hp.getX(i) * 0.5);
      hp.setZ(i, hp.getZ(i) * 0.9);
    }
  }
  b.add(hull, look.hull);
  // Küpeşte şeridi (taraf rengi) ve güverte
  b.add(slab(W * 1.05, L * 1.01, 0.9 * s, deckY + 0.05), look.trim);
  b.add(slab(W * 0.88, L * 0.94, 0.4 * s, deckY + 0.35 * s), 0xc9a36b);

  // Kıç kasarası (büyük gemilerde)
  if (spec.masts >= 2) {
    const ch = H * 0.55;
    b.put(new THREE.BoxGeometry(W * 0.62, ch, L * 0.2), look.hull, [0, deckY + ch / 2 + 0.3 * s, -L * 0.37]);
    b.put(new THREE.BoxGeometry(W * 0.68, 0.4 * s, L * 0.22), look.trim, [0, deckY + ch + 0.5 * s, -L * 0.37]);
  }

  // Cıvadra
  b.put(new THREE.CylinderGeometry(0.18 * s, 0.26 * s, L * 0.3, 5), WOOD, [0, deckY + 1.6 * s, L * 0.55], [1.25, 0, 0]);

  // Toplar
  for (let i = 0; i < spec.cannonsPerSide; i++) {
    const t = spec.cannonsPerSide === 1 ? 0 : i / (spec.cannonsPerSide - 1) - 0.5;
    for (const side of [-1, 1]) {
      b.put(new THREE.BoxGeometry(1.7 * s, 0.55 * s, 0.55 * s), 0x22252b, [side * (W * 0.46), deckY + 0.75 * s, t * L * 0.6]);
    }
  }

  // Direkler, serenler ve yelkenler
  const mastZ = spec.masts === 1 ? [L * 0.06] : spec.masts === 2 ? [L * 0.2, -L * 0.17] : [L * 0.27, 0, -L * 0.26];
  const mainIndex = spec.masts === 3 ? 1 : 0;
  const mastHeights = mastZ.map((_, i) => L * (i === mainIndex ? 0.92 : 0.76));

  // Hafif emissive: yelkenler güneşe ters dönünce de kirli gri görünmesin
  const sailMat = new THREE.MeshLambertMaterial({
    color: look.sail,
    emissive: look.sail,
    emissiveIntensity: 0.3,
    side: THREE.DoubleSide,
    flatShading: true,
  });
  const yardMat = new THREE.MeshLambertMaterial({ color: WOOD });
  const sails: THREE.Mesh[] = [];
  const sailPivots: THREE.Group[] = [];
  const tilt = new THREE.Group();

  mastZ.forEach((z, i) => {
    const mh = mastHeights[i];
    b.put(new THREE.CylinderGeometry(0.24 * s, 0.4 * s, mh, 6), WOOD, [0, deckY + mh / 2, z]);
    const pivot = new THREE.Group();
    pivot.position.set(0, deckY, z);
    const layout = [
      { top: mh * 0.6, w: W * 1.75, h: mh * 0.4 },
      { top: mh * 0.94, w: W * 1.3, h: mh * 0.28 },
    ];
    for (const sl of layout) {
      const yard = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * s, 0.16 * s, sl.w * 1.04, 5), yardMat);
      yard.rotation.z = Math.PI / 2;
      yard.position.y = sl.top;
      yard.castShadow = true;
      pivot.add(yard);
      const sail = new THREE.Mesh(sailGeometry(sl.w, sl.h), sailMat);
      sail.position.set(0, sl.top, 0.3 * s);
      sail.castShadow = true;
      pivot.add(sail);
      sails.push(sail);
    }
    tilt.add(pivot);
    sailPivots.push(pivot);
  });

  // Bayrak: ana direğin tepesinde, rüzgâr yönüne savrulur
  const flagMat = new THREE.MeshLambertMaterial({ color: look.flag, emissive: look.flag, emissiveIntensity: 0.25, side: THREE.DoubleSide });
  const fl = L * 0.2;
  const fh = L * 0.12;
  const flagGeo = new THREE.PlaneGeometry(fl, fh, 3, 1);
  flagGeo.rotateY(-Math.PI / 2);
  flagGeo.translate(0, 0, fl / 2);
  const flag = new THREE.Mesh(flagGeo, flagMat);
  const flagPivot = new THREE.Group();
  flagPivot.position.set(0, deckY + mastHeights[mainIndex] + fh * 0.2, mastZ[mainIndex]);
  flagPivot.add(flag);
  tilt.add(flagPivot);

  tilt.add(b.build());

  const root = new THREE.Group();
  root.add(tilt);

  return {
    root,
    tilt,
    sails,
    sailPivots,
    flagPivot,
    flagMat,
    deckY,
    dispose() {
      root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          m.geometry.dispose();
          for (const mat of Array.isArray(m.material) ? m.material : [m.material]) mat.dispose();
        }
      });
    },
  };
}

export interface BroadsideGuide {
  group: THREE.Group;
  port: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  starboard: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
}

/** Oyuncu gemisinin iki yanında borda menzilini gösteren soluk yelpaze. */
export function buildBroadsideGuide(range: number, fanDeg: number, width: number): BroadsideGuide {
  const fan = (fanDeg * Math.PI) / 180;
  const make = (center: number) => {
    const geo = new THREE.RingGeometry(width * 0.5 + 6, range, 12, 1, center - fan / 2, fan);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.1,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    });
    const m = new THREE.Mesh(geo, mat);
    m.position.y = 2.4;
    m.renderOrder = 2;
    return m;
  };
  // Düzleme yatırınca halka açısı φ → (cos φ, 0, -sin φ). İskele = +X (φ=0), sancak = -X (φ=π)
  const port = make(0);
  const starboard = make(Math.PI);
  const group = new THREE.Group();
  group.add(port, starboard);
  return { group, port, starboard };
}
