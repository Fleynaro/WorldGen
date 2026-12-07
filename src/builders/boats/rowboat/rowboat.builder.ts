import * as THREE from 'three';
import { BuilderKind, ObjectKind } from '../../../core/schema/common';
import { stableId } from '../../../core/builders/build-context';
import { defineBuilder } from '../../../core/builders/builder-registry';
import { WorldObject } from '../../../core/world/world-object';
import { AnchorKind } from '../../../core/world/anchor';
import {
  RowboatBuilderInputSchema,
  RowboatPropertiesSchema,
  type RowboatBuilderInput,
} from './rowboat.schema';

export const rowboatBuilder = defineBuilder<RowboatBuilderInput, WorldObject>({
  id: 'boat.rowboat',
  name: 'Wooden rowboat',
  description:
    'Builds a selectable wooden rowboat with a hull, cross benches, rowing seats, and a passenger anchor.',
  builderType: BuilderKind.Decoration,
  outputType: ObjectKind.Boat,
  inputSchema: RowboatBuilderInputSchema,
  build(rawInput, context) {
    const input = RowboatBuilderInputSchema.parse(rawInput, 'rowboat.input');
    const displayName = 'Wooden Rowboat';
    const boat = new WorldObject({
      id: stableId(context, 'rowboat'),
      objectType: ObjectKind.Boat,
      displayName,
      description: `${input.length.toFixed(1)} unit wooden rowboat with ${input.seatCount} benches.`,
      builderId: 'boat.rowboat',
      seed: input.seed,
      propertySchema: RowboatPropertiesSchema,
      properties: {
        displayName,
        description: 'Standalone rowboat with passenger and waterline anchors.',
        length: input.length,
        width: input.width,
        seatCount: input.seatCount,
        woodColor: input.woodColor,
      },
    });
    const wood = new THREE.MeshStandardMaterial({ color: input.woodColor, roughness: 0.82 });
    const inner = new THREE.MeshStandardMaterial({ color: '#b88655', roughness: 0.86 });
    const hullGeometry = new THREE.BufferGeometry();
    const halfWidth = input.width / 2;
    const halfLength = input.length / 2;
    const vertices = [
      -halfWidth * 0.5,
      0.08,
      -halfLength,
      halfWidth * 0.5,
      0.08,
      -halfLength,
      -halfWidth,
      0.42,
      -halfLength * 0.35,
      halfWidth,
      0.42,
      -halfLength * 0.35,
      -halfWidth,
      0.42,
      halfLength * 0.35,
      halfWidth,
      0.42,
      halfLength * 0.35,
      -halfWidth * 0.35,
      0.1,
      halfLength,
      halfWidth * 0.35,
      0.1,
      halfLength,
    ];
    hullGeometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    hullGeometry.setIndex([
      0, 2, 1, 1, 2, 3, 2, 4, 3, 3, 4, 5, 4, 6, 5, 5, 6, 7, 0, 1, 7, 1, 6, 7, 0, 7, 6, 0, 6, 4, 0, 4, 2, 1, 3,
      5, 1, 5, 7,
    ]);
    hullGeometry.computeVertexNormals();
    const hull = new THREE.Mesh(hullGeometry, wood);
    hull.name = 'boat:hull';
    hull.castShadow = true;
    hull.receiveShadow = true;
    boat.add(hull);
    const railGeometry = new THREE.BoxGeometry(input.width * 0.11, 0.2, input.length * 0.75);
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(railGeometry, inner);
      rail.position.set(side * input.width * 0.43, 0.48, 0);
      rail.name = `boat:gunwale:${side}`;
      boat.add(rail);
      const oar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, input.length * 0.7), wood);
      oar.position.set(side * (input.width * 0.8), 0.68, 0);
      oar.rotation.y = side * 0.18;
      oar.name = `boat:oar:${side}`;
      boat.add(oar);
    }
    const benchGeometry = new THREE.BoxGeometry(input.width * 0.78, 0.13, 0.22);
    for (let index = 0; index < input.seatCount; index++) {
      const bench = new THREE.Mesh(benchGeometry, inner);
      const z = -halfLength * 0.25 + index * ((halfLength * 0.5) / Math.max(1, input.seatCount - 1));
      bench.position.set(0, 0.64, z);
      bench.name = `boat:bench:${index + 1}`;
      bench.castShadow = true;
      boat.add(bench);
    }
    boat.addAnchor({
      id: `${boat.metadata.id}:passenger-space`,
      name: 'Passenger space',
      type: AnchorKind.PlacementSurface,
      description: 'Interior boat surface for passenger placement.',
      position: [0, 0.58, 0],
      shape: {
        kind: 'surface',
        vertices: [
          [-halfWidth * 0.32, 0, -halfLength * 0.38],
          [halfWidth * 0.32, 0, -halfLength * 0.38],
          [halfWidth * 0.32, 0, halfLength * 0.38],
          [-halfWidth * 0.32, 0, halfLength * 0.38],
        ],
      },
      visible: false,
      tags: ['boat', 'passenger', 'placement'],
    });
    boat.addAnchor({
      id: `${boat.metadata.id}:waterline`,
      name: 'Waterline',
      type: AnchorKind.River,
      description: 'Approximate hull contact plane used when placing this boat on a river.',
      position: [0, 0.3, 0],
      shape: { kind: 'box', size: [input.width, 0.35, input.length] },
      visible: false,
      tags: ['boat', 'waterline', 'river'],
    });
    context.logger.debug(
      {
        length: input.length,
        width: input.width,
        seatCount: input.seatCount,
        visibleParts: ['hull', 'gunwales', 'oars', 'benches'],
        anchorNames: ['Passenger space', 'Waterline'],
        waterlineHeight: 0.3,
      },
      'Rowboat hull, seating, and placement anchors created',
    );
    return boat;
  },
});
