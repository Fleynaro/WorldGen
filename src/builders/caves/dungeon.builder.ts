import * as THREE from 'three';
import { createRandom, stableId } from '../../core/builders/build-context';
import { defineBuilder } from '../../core/builders/builder-registry';
import { BaseObjectPropertiesSchema, BuilderKind, ObjectKind } from '../../core/schema/common';
import { AnchorKind } from '../../core/world/anchor';
import { WorldObject } from '../../core/world/world-object';
import { DungeonInputSchema, type DungeonInput } from './cave.schema';

export const dungeonBuilder = defineBuilder<DungeonInput, WorldObject>({
  id: 'caves.dungeon',
  name: 'Underground dungeon ruin',
  description:
    'Builds a weathered masonry shrine with broken pillars, an altar and glowing mineral fragments.',
  builderType: BuilderKind.Structure,
  outputType: ObjectKind.Dungeon,
  inputSchema: DungeonInputSchema,
  build(rawInput, context) {
    const input = DungeonInputSchema.parse(rawInput, 'dungeon.input');
    const random = createRandom(input.seed);
    const name =
      input.variant === 'shrine'
        ? 'Buried stone shrine'
        : input.variant === 'crypt'
          ? 'Ancient crypt'
          : 'Ruined dungeon hall';
    const ruin = new WorldObject({
      id: stableId(context, 'dungeon'),
      objectType: ObjectKind.Dungeon,
      displayName: name,
      description: 'A constructed masonry room inside an underground dungeon.',
      builderId: 'caves.dungeon',
      seed: input.seed,
      propertySchema: BaseObjectPropertiesSchema,
      properties: { displayName: name, description: 'Weathered stone architecture and a relic altar.' },
    });
    const masonry = Array.from(
      { length: 4 },
      () =>
        new THREE.MeshStandardMaterial({
          color: new THREE.Color('#77746a').multiplyScalar(random.range(0.72, 1.15)),
          roughness: 0.95,
        }),
    );
    const box = (w: number, h: number, d: number, x: number, y: number, z: number) => {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, d),
        masonry[random.integer(0, masonry.length - 1)]!,
      );
      mesh.position.set(x, y, z);
      ruin.add(mesh);
      return mesh;
    };
    const size = input.size;
    for (let z = 0; z < 4; z++)
      for (let x = 0; x < 4; x++) {
        const tile = box(
          size / 4 - 0.035,
          0.22,
          size / 4 - 0.035,
          ((x - 1.5) * size) / 4,
          0.11,
          ((z - 1.5) * size) / 4,
        );
        tile.rotation.y = random.range(-0.025, 0.025);
      }
    for (const x of [-size * 0.36, size * 0.36])
      for (const z of [-size * 0.36, size * 0.36]) {
        box(0.85, 0.25, 0.85, x, 0.34, z);
        const levels = random.integer(2, 5);
        for (let i = 0; i < levels; i++) {
          const block = box(0.59, 0.42, 0.59, x, 0.68 + i * 0.42, z);
          block.rotation.y = random.range(-0.07, 0.07);
        }
      }
    if (input.variant === 'hall') {
      // An open central aisle keeps all possible graph connections traversable.
      for (const x of [-size * 0.31, size * 0.31]) {
        box(0.7, 0.4, 1.6, x, 0.42, 0);
        box(0.85, 0.14, 1.75, x, 0.68, 0);
      }
      return ruin;
    }
    if (input.variant === 'crypt') {
      for (const x of [-size * 0.25, size * 0.25]) {
        box(0.85, 0.52, 1.8, x, 0.48, -size * 0.15);
        box(0.98, 0.16, 1.94, x, 0.82, -size * 0.15);
      }
      return ruin;
    }
    box(1.65, 0.57, 0.85, 0, 0.5, -size * 0.18);
    box(1.9, 0.18, 1.03, 0, 0.87, -size * 0.18);
    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.3),
      new THREE.MeshStandardMaterial({
        color: '#6bd0ba',
        emissive: '#308e85',
        emissiveIntensity: 1.5,
        roughness: 0.24,
      }),
    );
    gem.position.set(0, 1.22, -size * 0.18);
    gem.scale.y = 1.5;
    ruin.add(gem);
    ruin.addAnchor({
      id: ruin.metadata.id + ':altar',
      name: 'Relic altar',
      type: AnchorKind.PlacementSurface,
      description: 'Flat stone altar for a treasure or story object.',
      position: [0, 0.96, -size * 0.18],
      shape: {
        kind: 'polygon',
        vertices: [
          [-0.95, 0, -0.515],
          [0.95, 0, -0.515],
          [0.95, 0, 0.515],
          [-0.95, 0, 0.515],
        ],
      },
      visible: true,
      tags: ['dungeon', 'treasure', 'altar'],
    });
    return ruin;
  },
});
