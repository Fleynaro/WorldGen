import * as THREE from 'three';
import { createRandom } from '../../../core/builders/build-context';
import type { ChairProfile } from './vector-chair.schema';

const clamp = THREE.MathUtils.clamp;

// CPU-generated, seed-stable surface maps work in Node as well as the browser.
// The color map is sRGB; height and roughness maps are linear data.
function surfaceMaps(
  seed: number,
  grain: number,
  weave: number,
  wear: number,
  scale: number,
  roughness: number,
) {
  const size = 128;
  const random = createRandom(seed);
  const albedo = new Uint8Array(size * size * 4);
  const height = new Uint8Array(albedo.length);
  const rough = new Uint8Array(albedo.length);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (2 * Math.PI * x) / size;
      const v = (2 * Math.PI * y) / size;
      const bands = Math.round(8 + scale * 24);
      const wood = Math.sin(bands * u + 1.7 * Math.sin(v * 2) + 0.7 * Math.sin(3 * u + v * 3));
      const fiber = Math.sin(32 * u) * Math.sin(32 * v);
      const weather = Math.sin(3 * u + 2 * v) * Math.cos(5 * v - u);
      const noise = random.next() - 0.5;
      const relief = grain * wood * 0.24 + weave * fiber * 0.2 + wear * (weather * 0.15 + noise * 0.3);
      const shade = clamp(1 - grain * 0.12 - weave * 0.08 - wear * 0.13 + relief * 0.55, 0.35, 1);
      const offset = (y * size + x) * 4;
      for (let channel = 0; channel < 3; channel++) {
        albedo[offset + channel] = Math.round(shade * 255);
        height[offset + channel] = Math.round(clamp(0.5 + relief, 0, 1) * 255);
        rough[offset + channel] = Math.round(clamp(roughness + wear * 0.24 + relief * 0.18, 0.05, 1) * 255);
      }
      albedo[offset + 3] = height[offset + 3] = rough[offset + 3] = 255;
    }
  }
  function texture(data: Uint8Array, color: boolean) {
    const map = new THREE.DataTexture(data, size, size);
    map.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.magFilter = THREE.LinearFilter;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    map.generateMipmaps = true;
    map.needsUpdate = true;
    return map;
  }
  return { map: texture(albedo, true), bumpMap: texture(height, false), roughnessMap: texture(rough, false) };
}

export function createChairMaterials(p: ChairProfile, seed: number) {
  const color = (h: number, s: number, l: number) => new THREE.Color().setHSL(h, s, l, THREE.SRGBColorSpace);
  const frameColor = color(p.frameHue, p.frameSaturation, p.frameLightness);
  const cushionColor = color(p.cushionHue, p.cushionSaturation, p.cushionLightness);
  const accentColor = color(p.accentHue, p.accentSaturation, p.accentLightness);
  // A roughness map already contains the requested roughness, so the scalar multiplier is one.
  const frame = new THREE.MeshPhysicalMaterial({
    ...surfaceMaps(seed, p.woodGrain, 0, p.wear, p.grainScale, p.frameRoughness),
    color: frameColor,
    metalness: p.frameMetalness,
    roughness: 1,
    clearcoat: p.frameCoat * (1 - p.wear * 0.7),
    clearcoatRoughness: 0.15 + p.wear * 0.65,
    bumpScale: 0.002 + p.woodGrain * 0.012 + p.wear * 0.005,
  });
  const fabric = new THREE.MeshPhysicalMaterial({
    ...surfaceMaps(seed ^ 0x19ac7, 0, p.fabricWeave, p.wear, p.grainScale, p.cushionRoughness),
    color: cushionColor,
    roughness: 1,
    metalness: 0,
    sheen: p.cushionSheen,
    sheenColor: cushionColor,
    sheenRoughness: 0.7,
    bumpScale: 0.001 + p.fabricWeave * 0.005,
  });
  const accent = new THREE.MeshPhysicalMaterial({
    color: accentColor,
    metalness: p.accentMetalness,
    roughness: clamp(p.accentRoughness + p.wear * 0.25, 0.06, 1),
  });
  const glow = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: p.illumination * 3,
    roughness: 0.35,
  });
  return { frame, fabric, accent, glow };
}
