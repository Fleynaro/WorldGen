import * as THREE from 'three';
import { BuilderKind, ObjectKind } from '../../../core/schema/common';
import { stableId } from '../../../core/builders/build-context';
import { defineBuilder } from '../../../core/builders/builder-registry';
import { WorldObject } from '../../../core/world/world-object';
import { AnchorKind } from '../../../core/world/anchor';
import {
  CabinetBuilderInputSchema,
  CabinetPropertiesSchema,
  type CabinetBuilderInput,
} from './cabinet.schema';

export const cabinetBuilder = defineBuilder<CabinetBuilderInput, WorldObject>({
  id: 'furniture.cabinet',
  name: 'Storage cabinet',
  description: 'Builds a storage cabinet with doors and a top placement surface.',
  builderType: BuilderKind.Decoration,
  outputType: ObjectKind.Cabinet,
  inputSchema: CabinetBuilderInputSchema,
  build(rawInput, context) {
    const input = CabinetBuilderInputSchema.parse(rawInput, 'cabinet.input');
    const displayName = 'Storage Cabinet';
    const cabinet = new WorldObject({
      id: stableId(context, 'cabinet'),
      objectType: ObjectKind.Cabinet,
      displayName,
      description: `${input.width.toFixed(1)} by ${input.depth.toFixed(1)} unit storage cabinet with ${input.doorCount} doors.`,
      builderId: 'furniture.cabinet',
      seed: input.seed,
      propertySchema: CabinetPropertiesSchema,
      properties: {
        displayName,
        description: 'Storage cabinet with inspectable top-surface anchor.',
        width: input.width,
        depth: input.depth,
        height: input.height,
        doorCount: input.doorCount,
        woodColor: input.woodColor,
      },
    });
    const wood = new THREE.MeshStandardMaterial({ color: input.woodColor, roughness: 0.86 });
    const dark = new THREE.MeshStandardMaterial({ color: '#493627', roughness: 0.92 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(input.width, input.height, input.depth), wood);
    body.position.y = input.height / 2;
    body.name = 'cabinet:body';
    body.castShadow = true;
    cabinet.add(body);
    const doorWidth = input.width / input.doorCount;
    for (let index = 0; index < input.doorCount; index++) {
      const door = new THREE.Mesh(
        new THREE.BoxGeometry(doorWidth - 0.035, input.height * 0.86, 0.055),
        wood.clone(),
      );
      door.position.set(
        -input.width / 2 + doorWidth * (index + 0.5),
        input.height * 0.5,
        input.depth / 2 + 0.035,
      );
      door.name = `cabinet:door:${index + 1}`;
      door.castShadow = true;
      cabinet.add(door);
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), dark);
      knob.position.set(
        door.position.x + (index < input.doorCount / 2 ? doorWidth * 0.34 : -doorWidth * 0.34),
        input.height * 0.5,
        input.depth / 2 + 0.09,
      );
      knob.name = `cabinet:knob:${index + 1}`;
      cabinet.add(knob);
    }
    cabinet.addAnchor({
      id: `${cabinet.metadata.id}:top-surface`,
      name: 'Cabinet top',
      type: AnchorKind.PlacementSurface,
      description: 'Horizontal cabinet top surface for small household objects.',
      position: [0, input.height, 0],
      shape: {
        kind: 'surface',
        vertices: [
          [-input.width / 2, 0, -input.depth / 2],
          [input.width / 2, 0, -input.depth / 2],
          [input.width / 2, 0, input.depth / 2],
          [-input.width / 2, 0, input.depth / 2],
        ],
      },
      visible: true,
      tags: ['furniture', 'storage', 'placement'],
    });
    context.logger.debug(
      {
        dimensions: { width: input.width, depth: input.depth, height: input.height },
        doorCount: input.doorCount,
        generatedKnobCount: input.doorCount,
        topSurfaceAnchor: { visible: true, height: input.height },
      },
      'Cabinet body, doors, hardware, and top-surface anchor created',
    );
    return cabinet;
  },
});
