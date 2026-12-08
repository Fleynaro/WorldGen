import * as THREE from 'three';
import { BuilderKind, ObjectKind } from '../../../../core/schema/common';
import { defineBuilder } from '../../../../core/builders/builder-registry';
import { fbm, noise, pointAnchor, spaceObject, sphereDirection, texture } from '../../space-common';
import { EndorInputSchema, type EndorInput } from './endor.schema';

export const endorBuilder = defineBuilder<
  EndorInput,
  import('../../../../core/world/world-object').WorldObject
>({
  id: 'space.planet.endor',
  name: 'Endor forest moon',
  description: 'A forested moon with continental terrain, cloud systems, oceans and a thin atmosphere.',
  builderType: BuilderKind.Environment,
  outputType: ObjectKind.Planet,
  inputSchema: EndorInputSchema,
  build(raw, context) {
    const input = EndorInputSchema.parse(raw, 'endor.input');
    const r = input.radius ?? 260;
    const world = spaceObject(
      context,
      input.seed,
      'space.planet.endor',
      ObjectKind.Planet,
      'Endor',
      'The forest moon of Endor, seen from orbit.',
      r * 2,
    );
    const width = 1024,
      height = 512;
    const albedo = new Uint8Array(width * height * 4);
    const relief = new Uint8Array(albedo.length);
    const clouds = new Uint8Array(albedo.length);
    const direction = new THREE.Vector3();
    const color = new THREE.Color();
    // Colors are authored in linear RGB and encoded into the sRGB texture.
    const ocean = new THREE.Color('#163a46'),
      shallow = new THREE.Color('#477b70');
    const forest = new THREE.Color('#284924'),
      grass = new THREE.Color('#71834c');
    const rock = new THREE.Color('#898576'),
      snow = new THREE.Color('#d3dfdd');
    const coverage = input.forestCoverage ?? 0.84;
    const cloudCoverage = input.cloudCoverage ?? 0.46;
    const smooth = THREE.MathUtils.smoothstep;
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        sphereDirection(x / width, y / (height - 1), direction);
        const a = direction.x,
          b = direction.y,
          c = direction.z;
        const warp = noise(a * 6, b * 6, c * 6, input.seed + 51) - 0.5;
        const continent = fbm(a * 3.5 + warp, b * 3.5 - warp, c * 3.5 + warp, input.seed);
        const detail = fbm(a * 25, b * 25, c * 25, input.seed + 17, 4);
        const altitude = continent + (detail - 0.5) * 0.15;
        const coast = 0.36;
        if (altitude < coast) color.copy(ocean).lerp(shallow, smooth(altitude, coast - 0.07, coast));
        else {
          color.copy(forest).lerp(grass, smooth(detail, coverage * 0.48, coverage * 0.48 + 0.34));
          color.lerp(rock, smooth(altitude, 0.63, 0.79));
          color.lerp(
            snow,
            Math.max(smooth(Math.abs(b) + detail * 0.12, 0.9, 1.04), smooth(altitude, 0.75, 0.86)),
          );
          color.multiplyScalar(0.72 + detail * 0.65);
        }
        color.convertLinearToSRGB();
        const i = (y * width + x) * 4;
        albedo[i] = Math.min(255, color.r * 255);
        albedo[i + 1] = Math.min(255, color.g * 255);
        albedo[i + 2] = Math.min(255, color.b * 255);
        albedo[i + 3] = 255;
        const elevation = Math.min(255, Math.max(0, (altitude - coast) * 550));
        relief[i] = relief[i + 1] = relief[i + 2] = elevation;
        relief[i + 3] = 255;
        const wind = fbm(a * 8 + warp * 2, b * 13, c * 8 - warp * 2, input.seed + 812, 5);
        const opacity = smooth(wind, 0.72 - cloudCoverage * 0.45, 0.94 - cloudCoverage * 0.45);
        clouds[i] = 230;
        clouds[i + 1] = 240;
        clouds[i + 2] = 245;
        clouds[i + 3] = cloudCoverage > 0 ? Math.round(opacity * 215) : 0;
      }
    const ground = new THREE.Mesh(
      new THREE.SphereGeometry(r, 128, 96),
      new THREE.MeshStandardMaterial({
        map: texture(albedo, width, height),
        bumpMap: texture(relief, width, height, false),
        bumpScale: r * 0.014,
        roughness: 0.93,
        metalness: 0,
      }),
    );
    ground.name = 'endor:continental-surface';
    world.add(ground);
    const cloudShell = new THREE.Mesh(
      new THREE.SphereGeometry(r * 1.009, 96, 64),
      new THREE.MeshStandardMaterial({
        map: texture(clouds, width, height),
        transparent: true,
        depthWrite: false,
        roughness: 1,
      }),
    );
    cloudShell.name = 'endor:cloud-systems';
    cloudShell.renderOrder = 2;
    world.add(cloudShell);
    // A thin Fresnel limb is visible at grazing angles; the sun-facing side is brighter.
    const atmosphere = new THREE.Mesh(
      new THREE.SphereGeometry(r * 1.035, 96, 64),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.FrontSide,
        uniforms: { strength: { value: input.atmosphere ?? 0.7 } },
        vertexShader: `varying vec3 n; varying vec3 v; void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.0); n = normalize(normalMatrix * normal);
        v = -p.xyz; gl_Position = projectionMatrix * p; }`,
        fragmentShader: `uniform float strength; varying vec3 n; varying vec3 v;
        void main() { float rim = pow(1.0-max(0.0,dot(normalize(n),normalize(v))),4.0);
        gl_FragColor=vec4(0.22,0.48,0.85,rim*strength*0.7);
        #include <colorspace_fragment>
        }`,
      }),
    );
    atmosphere.name = 'endor:atmospheric-limb';
    atmosphere.renderOrder = 3;
    world.add(atmosphere);
    pointAnchor(
      world,
      'orbit-center',
      'Orbital center',
      'Local center used to place satellites or orbital trajectories.',
      [0, 0, 0],
      ['space', 'orbit'],
    );
    pointAnchor(
      world,
      'north-pole',
      'North pole',
      'Reference point on the northern planetary surface.',
      [0, r, 0],
      ['space', 'surface'],
    );
    return world;
  },
});
