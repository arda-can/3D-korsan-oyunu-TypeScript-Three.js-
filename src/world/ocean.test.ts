import { describe, expect, it } from 'vitest';
import type { MeshPhongMaterial, Vector3 } from 'three';
import { ISLANDS } from '../data/islands';
import { Ocean } from './ocean';

describe('büyüyen dünyada kıyı suyu', () => {
  it('16 ada sınırından sonraki adalara da kıyı rengi taşınır; shader maliyeti sabit kalır', () => {
    const ocean = new Ocean(ISLANDS);
    const mat = ocean.mesh.material as MeshPhongMaterial;
    const shader = { uniforms: {}, vertexShader: '', fragmentShader: '' } as Parameters<typeof mat.onBeforeCompile>[0];
    mat.onBeforeCompile(shader, {} as Parameters<typeof mat.onBeforeCompile>[1]);
    const shores = shader.uniforms.uIslands.value as Vector3[];
    expect(shores).toHaveLength(16);
    for (const island of ISLANDS.slice(16)) {
      ocean.update(0, island.x, island.z);
      expect(shores.some((v) => v.x === island.x && v.y === island.z && v.z === island.radius), island.id).toBe(true);
      expect(shores).toHaveLength(16);
    }
    ocean.mesh.geometry.dispose();
    mat.dispose();
  });
});
