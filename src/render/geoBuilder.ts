import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _c = new THREE.Color();
const _up = new THREE.Vector3(0, 1, 0);
const _v = new THREE.Vector3();
const _one = new THREE.Vector3(1, 1, 1);

export type Vec3 = [number, number, number];

/**
 * Renkli basit geometrileri tek bir mesh'te birleştirir (köşe renkleriyle).
 * Bir ada veya gemi gövdesi böylece tek çizim çağrısı olur.
 */
export class GeoBuilder {
  private parts: THREE.BufferGeometry[] = [];

  add(geo: THREE.BufferGeometry, color: THREE.ColorRepresentation, matrix?: THREE.Matrix4): this {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (!g.attributes.normal) g.computeVertexNormals();
    for (const name of Object.keys(g.attributes)) {
      if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
    }
    g.clearGroups();
    if (matrix) g.applyMatrix4(matrix);
    _c.set(color);
    const n = g.attributes.position.count;
    const colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      colors[i * 3] = _c.r;
      colors[i * 3 + 1] = _c.g;
      colors[i * 3 + 2] = _c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.parts.push(g);
    return this;
  }

  /** Köşe renkleri hazır (position, normal, color) bir geometriyi olduğu gibi ekler. */
  addRaw(geo: THREE.BufferGeometry): this {
    this.parts.push(geo);
    return this;
  }

  /** Konum, Euler dönüşü ve ölçekle ekler. */
  put(
    geo: THREE.BufferGeometry,
    color: THREE.ColorRepresentation,
    pos: Vec3,
    rot: Vec3 = [0, 0, 0],
    scale: Vec3 = [1, 1, 1],
  ): this {
    _q.setFromEuler(_e.set(rot[0], rot[1], rot[2]));
    _m.compose(_v.set(pos[0], pos[1], pos[2]), _q, new THREE.Vector3(scale[0], scale[1], scale[2]));
    return this.add(geo, color, _m);
  }

  /** Geometrinin +Y ekseni `dir` yönüne bakacak şekilde yerleştirir. */
  putDir(geo: THREE.BufferGeometry, color: THREE.ColorRepresentation, pos: Vec3, dir: Vec3, scale: Vec3 = [1, 1, 1]): this {
    const d = new THREE.Vector3(dir[0], dir[1], dir[2]).normalize();
    _q.setFromUnitVectors(_up, d);
    _m.compose(new THREE.Vector3(pos[0], pos[1], pos[2]), _q, new THREE.Vector3(scale[0], scale[1], scale[2]));
    return this.add(geo, color, _m);
  }

  /** İki nokta arasında ince çubuk/halat. */
  beam(a: Vec3, b: Vec3, thick: number, color: THREE.ColorRepresentation, sides = 4): this {
    const dir = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const len = dir.length();
    if (len < 1e-4) return this;
    dir.divideScalar(len);
    _q.setFromUnitVectors(_up, dir);
    _m.compose(new THREE.Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), _q, _one);
    return this.add(new THREE.CylinderGeometry(thick, thick, len, sides, 1), color, _m);
  }

  /** Düz sayı dizisinden (x,y,z, x,y,z, ...) üçgenler; normaller düz hesaplanır. */
  tris(positions: number[], color: THREE.ColorRepresentation): this {
    if (positions.length < 9) return this;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.computeVertexNormals();
    return this.add(g, color);
  }

  get count(): number {
    return this.parts.length;
  }

  build(material?: THREE.Material): THREE.Mesh {
    const merged = mergeGeometries(this.parts, false);
    for (const p of this.parts) p.dispose();
    this.parts = [];
    merged.computeBoundingSphere();
    const mesh = new THREE.Mesh(
      merged,
      material ?? new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
    );
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }
}
