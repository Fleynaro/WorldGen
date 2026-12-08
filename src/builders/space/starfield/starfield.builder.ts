import * as THREE from 'three';
import { BuilderKind, ObjectKind } from '../../../core/schema/common';
import { defineBuilder } from '../../../core/builders/builder-registry';
import { createRandom } from '../../../core/builders/build-context';
import { fbm, spaceObject, sphereDirection, texture } from '../space-common';
import { StarfieldInputSchema, type StarfieldInput } from './starfield.schema';

export const starfieldBuilder = defineBuilder<
  StarfieldInput,
  import('../../../core/world/world-object').WorldObject
>({
  id: 'space.starfield',
  name: 'Deep-space starfield',
  description: 'A seamless celestial sphere of seeded stars and subtle interstellar dust.',
  builderType: BuilderKind.Environment,
  outputType: ObjectKind.Starfield,
  inputSchema: StarfieldInputSchema,
  build(raw, context) {
    const input = StarfieldInputSchema.parse(raw, 'starfield.input');
    const world = spaceObject(
      context,
      input.seed,
      'space.starfield',
      ObjectKind.Starfield,
      'Deep Space',
      'Distant star clusters and faint nebulae.',
      0,
    );
    const width = 2048,
      height = 1024;
    const pixels = new Uint8Array(width * height * 4);
    const direction = new THREE.Vector3();
    const random = createRandom(input.seed);
    const intensity = input.nebulaIntensity ?? 0.35;
    const density = input.density ?? 0.75;
    // Sample a smaller continuous dust map; fine stellar details are drawn at full resolution.
    const dustWidth = 512,
      dustHeight = 256;
    const dust = new Float32Array(dustWidth * dustHeight);
    for (let y = 0; y < dustHeight; y++)
      for (let x = 0; x < dustWidth; x++) {
        sphereDirection(x / dustWidth, y / (dustHeight - 1), direction);
        const n = fbm(direction.x * 5, direction.y * 5, direction.z * 5, input.seed, 4);
        const band = Math.exp(-Math.pow((direction.y + direction.x * 0.4 + direction.z * 0.15) * 3.5, 2));
        dust[y * dustWidth + x] = Math.pow(Math.max(0, n - 0.24) * 1.5, 2.6) * band;
      }
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        const dx = (x / width) * dustWidth,
          dy = (y / (height - 1)) * (dustHeight - 1);
        const a = Math.floor(dx),
          b = Math.floor(dy),
          c = Math.min(dustHeight - 1, b + 1);
        const next = (a + 1) % dustWidth;
        const n =
          THREE.MathUtils.lerp(
            THREE.MathUtils.lerp(dust[b * dustWidth + a]!, dust[b * dustWidth + next]!, dx - a),
            THREE.MathUtils.lerp(dust[c * dustWidth + a]!, dust[c * dustWidth + next]!, dx - a),
            dy - b,
          ) * intensity;
        const i = (y * width + x) * 4;
        pixels[i] = 2 + n * 53;
        pixels[i + 1] = 3 + n * 65;
        pixels[i + 2] = 7 + n * 105;
        pixels[i + 3] = 255;
      }
    for (let index = 0; index < Math.round(19000 * density); index++) {
      const x = random.integer(0, width - 1);
      // Uniform solid-angle sampling prevents an unnatural concentration at the poles.
      const y = Math.round((1 - Math.acos(random.range(-1, 1)) / Math.PI) * (height - 1));
      const brightness = 38 + Math.pow(random.next(), 2.8) * 217;
      const tint = random.range(-0.14, 0.14);
      const radius = brightness > 225 ? 2 : brightness > 155 ? 1 : 0;
      for (let oy = -radius; oy <= radius; oy++)
        for (let ox = -radius; ox <= radius; ox++) {
          const row = y + oy;
          if (row < 0 || row >= height) continue;
          const i = (row * width + ((x + ox + width) % width)) * 4;
          const glow = brightness * Math.exp(-(ox * ox + oy * oy) * 1.9);
          pixels[i] = Math.max(pixels[i]!, Math.min(255, glow * (1 + tint)));
          pixels[i + 1] = Math.max(pixels[i + 1]!, glow);
          pixels[i + 2] = Math.max(pixels[i + 2]!, Math.min(255, glow * (1 - tint)));
        }
    }
    // Render at infinity in every viewport, independent of camera position or scene scale.
    const material = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: false,
      toneMapped: false,
      uniforms: { starMap: { value: texture(pixels, width, height) } },
      vertexShader: `varying vec2 vUv;
        void main() { vUv = uv; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
        p.z = p.w * 0.99999; gl_Position = p; }`,
      fragmentShader: `uniform sampler2D starMap; varying vec2 vUv;
        void main() { gl_FragColor = texture2D(starMap, vUv);
        #include <colorspace_fragment>
        }`,
    });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(100, 64, 32), material);
    dome.name = 'space:celestial-sphere';
    dome.frustumCulled = false;
    dome.renderOrder = -1000;
    dome.userData.isSpaceBackdrop = true;
    world.add(dome);
    return world;
  },
});
