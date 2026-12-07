import * as THREE from 'three';
import { createRandom } from '../../core/builders/build-context';
import type { TrailSettings } from './trail.schema';

/** Seeded, seamless ground detail shared by all segments of a trail network. */
export function createTrailTexture(seed: number, material: TrailSettings['material']): THREE.DataTexture {
  const size = 128;
  const pixels = new Uint8Array(size * size * 4);
  const random = createRandom(seed);
  const stones = material === 'stone' ? 0.14 : material === 'woodland' ? 0.065 : 0.045;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 2;
      const v = (y / size) * Math.PI * 2;
      const mottling = 15 * Math.sin(u * 4 + Math.cos(v * 3)) + 9 * Math.cos(v * 7 - u * 3);
      const gravel = random.next() < stones ? random.range(15, 42) : 0;
      const value = THREE.MathUtils.clamp(190 + mottling + random.range(-22, 22) + gravel, 75, 255);
      const i = (y * size + x) * 4;
      pixels[i] = value;
      pixels[i + 1] = value * 0.96;
      pixels[i + 2] = value * 0.91;
      pixels[i + 3] = 255;
    }
  }
  const texture = new THREE.DataTexture(pixels, size, size);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}
