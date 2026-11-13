import * as THREE from 'three';
import { DEG, clamp, lerp } from '../logic/mathx';

/** Gemiyi ~55 derece açıyla, yumuşak takip eden kamera. Kuzey (-Z) ekranın üstüdür. */
export class FollowCamera {
  readonly camera: THREE.PerspectiveCamera;
  readonly focus = new THREE.Vector3();
  readonly minDist = 130;
  readonly maxDist = 430;
  private dist = 270;
  private targetDist = 270;
  private readonly pitch = 55 * DEG;
  private shake = 0;

  constructor(aspect: number) {
    this.camera = new THREE.PerspectiveCamera(42, aspect, 2, 3000);
  }

  resize(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  zoom(wheelDelta: number, sensitivity: number): void {
    this.targetDist = clamp(this.targetDist + wheelDelta * 0.22 * sensitivity, this.minDist, this.maxDist);
  }

  addShake(amount: number): void {
    this.shake = Math.min(4, this.shake + amount);
  }

  snapTo(x: number, z: number): void {
    this.focus.set(x, 0, z);
  }

  update(tx: number, tz: number, dt: number): void {
    const k = 1 - Math.exp(-5 * dt);
    this.focus.x = lerp(this.focus.x, tx, k);
    this.focus.z = lerp(this.focus.z, tz, k);
    this.dist = lerp(this.dist, this.targetDist, 1 - Math.exp(-8 * dt));
    this.shake *= Math.exp(-6 * dt);

    const sx = (Math.random() - 0.5) * this.shake;
    const sz = (Math.random() - 0.5) * this.shake;
    this.camera.position.set(
      this.focus.x + sx,
      this.dist * Math.sin(this.pitch),
      this.focus.z + this.dist * Math.cos(this.pitch) + sz,
    );
    this.camera.lookAt(this.focus.x + sx, 0, this.focus.z + sz);
  }
}
