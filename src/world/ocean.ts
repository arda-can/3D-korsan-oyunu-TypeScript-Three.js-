import * as THREE from 'three';
import type { IslandDef } from '../data/islands';

/**
 * Dalga tanımları hem shader'da hem de gemilerin yalpalaması için CPU tarafında
 * kullanılır; ikisi aynı tablodan üretildiği için her zaman uyumludur.
 */
export const WAVES = [
  { dx: 0.8, dz: 0.6, len: 95, amp: 0.85, speed: 1.1 },
  { dx: -0.45, dz: 0.893, len: 150, amp: 0.6, speed: 0.75 },
  { dx: 0.3, dz: -0.954, len: 62, amp: 0.32, speed: 1.6 },
] as const;

const TAU = Math.PI * 2;

export function waveHeight(x: number, z: number, t: number): number {
  let h = 0;
  for (const w of WAVES) h += w.amp * Math.sin((TAU / w.len) * (w.dx * x + w.dz * z) + w.speed * t);
  return h;
}

const f = (n: number) => n.toFixed(5);
const WAVE_GLSL = `
float waveH(vec2 p) {
  float h = 0.0;
${WAVES.map(
  (w) => `  h += ${f(w.amp)} * sin(${f(TAU / w.len)} * (${f(w.dx)} * p.x + ${f(w.dz)} * p.y) + ${f(w.speed)} * uTime);`,
).join('\n')}
  return h;
}`;

/** Yalnızca okyanus parçasına yakın kıyıları shader'a gönder; dünya büyüse de maliyet sabit kalsın. */
const MAX_ISLANDS = 16;
const SIZE = 3300;
const SEGMENTS = 260;
const CELL = SIZE / SEGMENTS;

export class Ocean {
  readonly mesh: THREE.Mesh;
  private readonly islands: readonly IslandDef[];
  private shoreX = Infinity;
  private shoreZ = Infinity;
  private readonly uniforms = {
    uTime: { value: 0 },
    uIslands: { value: [] as THREE.Vector3[] },
    uDeep: { value: new THREE.Color(0x0f5c9a) },
    uShallow: { value: new THREE.Color(0x3fd6c6) },
  };

  constructor(islands: readonly IslandDef[]) {
    this.islands = islands;
    for (let i = 0; i < MAX_ISLANDS; i++) {
      this.uniforms.uIslands.value.push(new THREE.Vector3(0, 0, -1e6));
    }

    const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEGMENTS, SEGMENTS);
    geo.rotateX(-Math.PI / 2);

    const mat = new THREE.MeshPhongMaterial({
      color: 0xffffff,
      flatShading: true,
      shininess: 70,
      specular: new THREE.Color(0x4a6a80),
    });
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
uniform float uTime;
varying vec2 vWorldXZ;
varying float vWaveH;
${WAVE_GLSL}`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
vec4 oceanWorld = modelMatrix * vec4(position, 1.0);
vWorldXZ = oceanWorld.xz;
vWaveH = waveH(oceanWorld.xz);
transformed.y += vWaveH;`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
uniform float uTime;
uniform vec3 uIslands[${MAX_ISLANDS}];
uniform vec3 uDeep;
uniform vec3 uShallow;
varying vec2 vWorldXZ;
varying float vWaveH;`,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
float shore = 1.0e6;
for (int i = 0; i < ${MAX_ISLANDS}; i++) {
  shore = min(shore, distance(vWorldXZ, uIslands[i].xy) - uIslands[i].z);
}
// Derinliğe göre renk: kıyıda turkuaz sığlık, açıkta koyu mavi
float shallow = 1.0 - smoothstep(-8.0, 100.0, shore);
vec3 waterCol = mix(uDeep, uShallow, shallow * (0.35 + 0.65 * shallow));
// Dalga tepeleri daha açık
float crest = smoothstep(0.35, 1.6, vWaveH);
waterCol = mix(waterCol, waterCol * 1.22 + vec3(0.015, 0.035, 0.05), crest);
// Kıyıya vuran köpük şeritleri
// Yalnızca kıyıya yakın tek bir köpük kuşağı; dalga gibi içe-dışa nefes alır
float edge = shore + 2.0 * sin(uTime * 0.9 + shore * 0.35);
float foam = smoothstep(-14.0, -2.0, -abs(edge - 8.0)) * (1.0 - smoothstep(10.0, 18.0, shore));
foam += (1.0 - smoothstep(-6.0, 3.0, shore)) * 0.6;
waterCol = mix(waterCol, vec3(0.92, 0.98, 1.0), clamp(foam, 0.0, 1.0) * 0.55);
diffuseColor.rgb = waterCol;`,
        );
    };

    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
  }

  /** Okyanus ızgarası kamerayı takip eder; hücreye yuvarlandığı için dalgalar dünyada sabit kalır. */
  update(time: number, cx: number, cz: number): void {
    this.uniforms.uTime.value = time;
    this.mesh.position.set(Math.round(cx / CELL) * CELL, 0, Math.round(cz / CELL) * CELL);
    // Kamera takip eden su ızgarasında uzak adalar kıyı rengine katkı yapmaz.
    if (Math.hypot(cx - this.shoreX, cz - this.shoreZ) < 200) return;
    this.shoreX = cx;
    this.shoreZ = cz;
    const nearby = [...this.islands].sort(
      (a, b) => Math.hypot(a.x - cx, a.z - cz) - a.radius - (Math.hypot(b.x - cx, b.z - cz) - b.radius),
    );
    for (let i = 0; i < MAX_ISLANDS; i++) {
      const isl = nearby[i];
      this.uniforms.uIslands.value[i].set(isl?.x ?? 0, isl?.z ?? 0, isl?.radius ?? -1e6);
    }
  }
}
