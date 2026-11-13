import * as THREE from 'three';

export const SKY_COLOR = 0xa9d8f2;

/** Yönlü güneş + gökyüzü ışığı. Gölge kamerası oyuncuyu takip eder. */
export class SunRig {
  readonly sun: THREE.DirectionalLight;
  readonly hemi: THREE.HemisphereLight;
  // Güneş batıdan, hafifçe kameranın arkasından vurur: kameraya bakan yüzler aydınlık,
  // dalga yüzeyleri yandan ışık alıp belirginleşir, gölgeler sağa-yukarı düşer
  private readonly offset = new THREE.Vector3(-230, 300, 70);

  constructor(scene: THREE.Scene) {
    this.hemi = new THREE.HemisphereLight(0xd8efff, 0x2f6f8f, 1.25);
    scene.add(this.hemi);

    this.sun = new THREE.DirectionalLight(0xfff1d0, 2.4);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const cam = this.sun.shadow.camera;
    const half = 340;
    cam.left = -half;
    cam.right = half;
    cam.top = half;
    cam.bottom = -half;
    cam.near = 10;
    cam.far = 900;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.6;
    scene.add(this.sun);
    scene.add(this.sun.target);
    this.follow(0, 0);
  }

  follow(x: number, z: number): void {
    // Gölge titremesini azaltmak için kabaca ızgaraya oturt
    const sx = Math.round(x / 4) * 4;
    const sz = Math.round(z / 4) * 4;
    this.sun.target.position.set(sx, 0, sz);
    this.sun.position.set(sx + this.offset.x, this.offset.y, sz + this.offset.z);
    this.sun.target.updateMatrixWorld();
  }
}
