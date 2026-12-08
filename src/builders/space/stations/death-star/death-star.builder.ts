import * as THREE from 'three';
import { BuilderKind, ObjectKind } from '../../../../core/schema/common';
import { defineBuilder } from '../../../../core/builders/builder-registry';
import { createRandom } from '../../../../core/builders/build-context';
import { instancedBoxes, pointAnchor, spaceObject, texture } from '../../space-common';
import { DeathStarInputSchema, type DeathStarInput } from './death-star.schema';

const up = new THREE.Vector3(0, 1, 0);
const dishAxis = new THREE.Vector3(0.15, 0.53, 0.835).normalize();

/** A concave dish and equatorial canyon are part of the actual hull, not painted circles. */
export function deathStarSurfaceRadius(
  direction: THREE.Vector3,
  radius: number,
  aperture: number,
  trenchWidth: number,
): number {
  const angle = Math.acos(THREE.MathUtils.clamp(direction.dot(dishAxis), -1, 1));
  const dish = 1 - THREE.MathUtils.smoothstep(angle, aperture * 0.1, aperture);
  const trench = 1 - THREE.MathUtils.smoothstep(Math.abs(direction.y), trenchWidth * 0.72, trenchWidth);
  return radius * (1 - 0.12 * dish - 0.022 * trench);
}

function panelTexture(seed: number): { color: THREE.DataTexture; bump: THREE.DataTexture } {
  const w = 2048,
    h = 1024;
  const pixels = new Uint8Array(w * h * 4);
  const bumps = new Uint8Array(pixels.length);
  const random = createRandom(seed);
  const rows = 104;
  // Variable panel heights and staggered seams convey city-sized mechanical decks.
  const rowEnds: number[] = [];
  const panels: number[][] = [];
  let rowEnd = 0;
  for (let row = 0; row < rows; row++) {
    rowEnd += random.range(0.65, 1.5);
    rowEnds.push(rowEnd);
    panels.push(Array.from({ length: 160 }, () => random.range(87, 162)));
  }
  let row = 0;
  for (let y = 0; y < h; y++) {
    const v = (y / h) * rowEnd;
    while (row < rows - 1 && v >= rowEnds[row]!) row++;
    const bottom = row === 0 ? 0 : rowEnds[row - 1]!;
    const t = (v - bottom) / (rowEnds[row]! - bottom);
    const latitude = (bottom + rowEnds[row]!) / (2 * rowEnd);
    const columns = Math.max(8, Math.round(160 * Math.sin(Math.PI * latitude)));
    for (let x = 0; x < w; x++) {
      const u = (x / w) * columns + (row % 2) * 0.5;
      const cell = Math.floor(u) % columns;
      const f = u - Math.floor(u);
      const seam = Math.min(f, 1 - f) < 0.055 || Math.min(t, 1 - t) < 0.09;
      const inner = Math.min(Math.abs(f - 0.33), Math.abs(f - 0.72)) < 0.018 && t > 0.22 && t < 0.78;
      const value = panels[row]![cell]! * (seam ? 0.43 : inner ? 0.74 : 1) + random.range(-7, 7);
      const i = (y * w + x) * 4;
      pixels[i] = value;
      pixels[i + 1] = value * 1.025;
      pixels[i + 2] = value * 1.06;
      pixels[i + 3] = 255;
      const bump = seam ? 30 : inner ? 100 : 180;
      bumps[i] = bumps[i + 1] = bumps[i + 2] = bump;
      bumps[i + 3] = 255;
    }
  }
  return { color: texture(pixels, w, h), bump: texture(bumps, w, h, false) };
}

export const deathStarBuilder = defineBuilder<
  DeathStarInput,
  import('../../../../core/world/world-object').WorldObject
>({
  id: 'space.station.death-star',
  name: 'Death Star battle station',
  description:
    'A mechanically detailed spherical station with a recessed dish, equatorial trench, and illuminated hull.',
  builderType: BuilderKind.Structure,
  outputType: ObjectKind.SpaceStation,
  inputSchema: DeathStarInputSchema,
  build(raw, context) {
    const input = DeathStarInputSchema.parse(raw, 'death-star.input');
    const r = input.radius ?? 110,
      aperture = input.dishAngle ?? 0.29,
      trench = input.trenchWidth ?? 0.035;
    const world = spaceObject(
      context,
      input.seed,
      'space.station.death-star',
      ObjectKind.SpaceStation,
      'Death Star',
      'Orbital battle station with armored decks and a recessed superlaser array.',
      r * 2,
    );
    const random = createRandom(input.seed);
    const geometry = new THREE.SphereGeometry(r, 256, 192);
    const positions = geometry.getAttribute('position');
    const colors = new Float32Array(positions.count * 3);
    const direction = new THREE.Vector3();
    const tint = new THREE.Color();
    for (let i = 0; i < positions.count; i++) {
      direction.fromBufferAttribute(positions, i).normalize();
      const radius = deathStarSurfaceRadius(direction, r, aperture, trench);
      positions.setXYZ(i, direction.x * radius, direction.y * radius, direction.z * radius);
      const inTrench = Math.abs(direction.y) < trench * 0.74;
      const inDish = direction.dot(dishAxis) > Math.cos(aperture * 0.96);
      tint.set(inTrench ? '#6b737a' : inDish ? '#9ca3a8' : '#ffffff');
      colors.set([tint.r, tint.g, tint.b], i * 3);
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.computeVertexNormals();
    const maps = panelTexture(input.seed);
    const hull = new THREE.Mesh(
      geometry,
      new THREE.MeshStandardMaterial({
        map: maps.color,
        bumpMap: maps.bump,
        bumpScale: r * 0.0025,
        vertexColors: true,
        roughness: 0.77,
        metalness: 0.26,
      }),
    );
    hull.name = 'death-star:armored-hull';
    world.add(hull);
    const plateMaterial = new THREE.MeshStandardMaterial({
      color: '#c5cbd1',
      roughness: 0.7,
      metalness: 0.28,
    });
    const darkMaterial = new THREE.MeshStandardMaterial({
      color: '#484f5b',
      roughness: 0.82,
      metalness: 0.18,
    });
    const lightsMaterial = new THREE.MeshBasicMaterial({ color: '#c7e5ff', toneMapped: false });
    const plates: THREE.Matrix4[] = [],
      plateColors: THREE.Color[] = [],
      lights: THREE.Matrix4[] = [];
    const scale = new THREE.Vector3(),
      rotation = new THREE.Quaternion(),
      position = new THREE.Vector3();
    const detail = input.detail ?? 0.85;
    for (let i = 0; i < Math.round(7000 * detail); i++) {
      const y = random.range(-1, 1),
        angle = random.range(0, Math.PI * 2),
        horizontal = Math.sqrt(1 - y * y);
      direction.set(Math.cos(angle) * horizontal, y, Math.sin(angle) * horizontal);
      if (direction.dot(dishAxis) > Math.cos(aperture + 0.025)) continue;
      const localRadius = deathStarSurfaceRadius(direction, r, aperture, trench);
      rotation.setFromUnitVectors(up, direction);
      const thickness = r * random.range(0.0012, 0.0048);
      position.copy(direction).multiplyScalar(localRadius + thickness * 0.3);
      scale.set(r * random.range(0.006, 0.035), thickness, r * random.range(0.004, 0.018));
      plates.push(new THREE.Matrix4().compose(position, rotation, scale));
      plateColors.push(new THREE.Color().setScalar(random.range(0.34, 0.88)));
      if (random.next() < (input.lights ?? 0.65) * 0.5) {
        position.addScaledVector(direction, thickness);
        scale.set(r * 0.004, r * 0.001, r * 0.0016);
        lights.push(new THREE.Matrix4().compose(position, rotation, scale));
      }
    }
    instancedBoxes(world, 'death-star:raised-armor', plates, plateMaterial, plateColors);
    instancedBoxes(world, 'death-star:illuminated-ports', lights, lightsMaterial);
    // Continuous recessed trench infrastructure at the equator.
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 0.979, r * 0.003, 8, 256), darkMaterial);
    ring.rotation.x = Math.PI / 2;
    ring.name = 'death-star:trench-core';
    world.add(ring);
    const dish = new THREE.Group();
    dish.name = 'death-star:superlaser-array';
    dish.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dishAxis);
    const dishRadius = r * Math.sin(aperture);
    for (const ratio of [0.32, 0.62, 0.94]) {
      const angle = Math.asin(Math.sin(aperture) * ratio);
      const radial = deathStarSurfaceRadius(
        new THREE.Vector3()
          .copy(dishAxis)
          .multiplyScalar(Math.cos(angle))
          .addScaledVector(new THREE.Vector3().crossVectors(dishAxis, up).normalize(), Math.sin(angle)),
        r,
        aperture,
        trench,
      );
      const lip = new THREE.Mesh(
        new THREE.TorusGeometry(radial * Math.sin(angle), r * 0.003, 8, 96),
        ratio > 0.9 ? plateMaterial : darkMaterial,
      );
      lip.position.z = radial * Math.cos(angle) + r * 0.002;
      dish.add(lip);
    }
    const emitter = new THREE.Mesh(
      new THREE.CylinderGeometry(dishRadius * 0.09, dishRadius * 0.13, r * 0.016, 24),
      darkMaterial,
    );
    emitter.rotation.x = Math.PI / 2;
    emitter.position.z = r * 0.885;
    dish.add(emitter);
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(r * 0.009, 16, 12),
      new THREE.MeshBasicMaterial({ color: '#78b7a3' }),
    );
    core.position.z = r * 0.898;
    dish.add(core);
    world.add(dish);
    pointAnchor(
      world,
      'center',
      'Station center',
      'Reference origin of the orbital station.',
      [0, 0, 0],
      ['space', 'orbit'],
    );
    pointAnchor(
      world,
      'dish',
      'Superlaser focus',
      'Center of the recessed superlaser assembly.',
      [dishAxis.x * r * 0.9, dishAxis.y * r * 0.9, dishAxis.z * r * 0.9],
      ['space', 'superlaser'],
    );
    pointAnchor(
      world,
      'trench',
      'Equatorial trench',
      'Reference position in the recessed equatorial service corridor.',
      [0, 0, r * 0.978],
      ['space', 'trench'],
    );
    return world;
  },
});
