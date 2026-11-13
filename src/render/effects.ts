import * as THREE from 'three';

interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  /** Ömür boyunca boyut çarpanı 1 → grow. */
  grow: number;
  gravity: number;
  drag: number;
  color: number;
  rot: number;
  /** Dikey ölçek (suya yatık parçacıklar için küçük). */
  flat: number;
}

const MAX = 1400;
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

/**
 * Tek InstancedMesh üzerinde çalışan basit parçacık sistemi:
 * tahta kıymıkları, duman, su sıçraması, namlu alevi, dümen suyu.
 */
export class Effects {
  readonly mesh: THREE.InstancedMesh;
  private ps: Particle[] = [];
  private readonly dummy = new THREE.Object3D();
  private readonly color = new THREE.Color();

  constructor(scene: THREE.Scene) {
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.mesh = new THREE.InstancedMesh(geo, mat, MAX);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.setColorAt(0, this.color.set(0xffffff));
    scene.add(this.mesh);
  }

  clear(): void {
    this.ps.length = 0;
    this.mesh.count = 0;
  }

  private emit(p: Partial<Particle> & { x: number; y: number; z: number }): void {
    if (this.ps.length >= MAX) this.ps.shift();
    const life = p.life ?? 1;
    this.ps.push({
      vx: 0,
      vy: 0,
      vz: 0,
      size: 1,
      grow: 1,
      gravity: 0,
      drag: 0,
      color: 0xffffff,
      rot: Math.random() * 6.28,
      flat: 1,
      ...p,
      life,
      maxLife: life,
    });
  }

  /** İsabet: tahta parçacıkları ve duman. */
  hit(x: number, y: number, z: number): void {
    for (let i = 0; i < 12; i++) {
      this.emit({
        x, y, z,
        vx: rnd(-14, 14), vy: rnd(6, 20), vz: rnd(-14, 14),
        life: rnd(0.5, 1.0), size: rnd(0.5, 1.3), gravity: 34, color: Math.random() < 0.5 ? 0x8a6a3c : 0x5c4326,
      });
    }
    for (let i = 0; i < 6; i++) {
      this.emit({
        x: x + rnd(-1, 1), y: y + rnd(0, 2), z: z + rnd(-1, 1),
        vx: rnd(-3, 3), vy: rnd(3, 8), vz: rnd(-3, 3),
        life: rnd(0.8, 1.5), size: rnd(1.6, 2.6), grow: 2.2, drag: 1.2, color: 0x55585f,
      });
    }
  }

  /** Iska: su sıçraması. */
  splash(x: number, z: number, scale = 1): void {
    for (let i = 0; i < 12 * scale; i++) {
      this.emit({
        x: x + rnd(-1, 1) * scale, y: 0.5, z: z + rnd(-1, 1) * scale,
        vx: rnd(-5, 5) * scale, vy: rnd(9, 22) * Math.sqrt(scale), vz: rnd(-5, 5) * scale,
        life: rnd(0.5, 0.95), size: rnd(0.6, 1.4) * scale, gravity: 36,
        color: Math.random() < 0.6 ? 0xffffff : 0xbfe9ff,
      });
    }
  }

  /** Namlu alevi ve dumanı. */
  muzzle(x: number, y: number, z: number, dx: number, dz: number): void {
    for (let i = 0; i < 3; i++) {
      this.emit({
        x, y, z,
        vx: dx * rnd(12, 26) + rnd(-3, 3), vy: rnd(-1, 3), vz: dz * rnd(12, 26) + rnd(-3, 3),
        life: rnd(0.08, 0.2), size: rnd(0.9, 1.6), color: Math.random() < 0.5 ? 0xffc23d : 0xff7a1a,
      });
    }
    for (let i = 0; i < 4; i++) {
      this.emit({
        x, y, z,
        vx: dx * rnd(4, 10) + rnd(-2, 2), vy: rnd(1, 4), vz: dz * rnd(4, 10) + rnd(-2, 2),
        life: rnd(0.7, 1.3), size: rnd(1.2, 2), grow: 2.4, drag: 1.6, color: 0xd9dadd,
      });
    }
  }

  smoke(x: number, y: number, z: number, color = 0x45484f): void {
    this.emit({
      x: x + rnd(-1.5, 1.5), y, z: z + rnd(-1.5, 1.5),
      vx: rnd(-1.5, 1.5), vy: rnd(4, 8), vz: rnd(-1.5, 1.5),
      life: rnd(1, 1.8), size: rnd(1.4, 2.4), grow: 2.4, drag: 0.6, color,
    });
  }

  /** Dümen suyu köpüğü: suya yatık küçük beyaz diskler. */
  wake(x: number, z: number, size: number): void {
    this.emit({ x: x + rnd(-0.8, 0.8), y: 0.7, z: z + rnd(-0.8, 0.8), life: rnd(1.2, 1.9), size: size * 1.6, grow: 2.2, flat: 0.12, color: 0xe6f7ff });
  }

  trail(x: number, y: number, z: number): void {
    this.emit({ x, y, z, life: 0.35, size: 0.6, grow: 1.6, color: 0xc9ccd2 });
  }

  /** Sandık toplama parıltısı. */
  sparkle(x: number, y: number, z: number): void {
    for (let i = 0; i < 14; i++) {
      this.emit({
        x, y, z,
        vx: rnd(-7, 7), vy: rnd(8, 18), vz: rnd(-7, 7),
        life: rnd(0.5, 0.9), size: rnd(0.5, 1), gravity: 22, color: Math.random() < 0.7 ? 0xffd23f : 0xfff2b0,
      });
    }
  }

  update(dt: number): void {
    const ps = this.ps;
    let n = 0;
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i];
      p.life -= dt;
      if (p.life <= 0) continue;
      p.vy -= p.gravity * dt;
      if (p.drag > 0) {
        const d = Math.exp(-p.drag * dt);
        p.vx *= d;
        p.vz *= d;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.gravity > 0 && p.y < 0) continue; // suya düştü
      ps[n] = p;

      const t = 1 - p.life / p.maxLife;
      const fade = Math.min(1, p.life / (p.maxLife * 0.35));
      const s = p.size * (1 + (p.grow - 1) * t) * fade;
      this.dummy.position.set(p.x, p.y, p.z);
      this.dummy.rotation.set(p.flat < 1 ? 0 : p.rot, p.rot * 1.7, 0);
      const sc = Math.max(0.001, s);
      this.dummy.scale.set(sc, Math.max(0.001, sc * p.flat), sc);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(n, this.dummy.matrix);
      this.mesh.setColorAt(n, this.color.set(p.color));
      n++;
    }
    ps.length = n;
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}
