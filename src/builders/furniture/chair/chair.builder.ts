import * as THREE from 'three';
import { BuilderKind, ObjectKind } from '../../../core/schema/common';
import { stableId } from '../../../core/builders/build-context';
import { defineBuilder } from '../../../core/builders/builder-registry';
import { WorldObject } from '../../../core/world/world-object';
import { AnchorKind } from '../../../core/world/anchor';
import { ChairBuilderInputSchema, ChairPropertiesSchema, type ChairBuilderInput } from './chair.schema';

export const chairBuilder = defineBuilder<ChairBuilderInput, WorldObject>({
  id: 'furniture.chair',
  name: 'Wooden chair',
  description: 'Builds a reusable chair with a cushioned seat and a seat-placement anchor.',
  builderType: BuilderKind.Decoration,
  outputType: ObjectKind.Chair,
  inputSchema: ChairBuilderInputSchema,
  build(rawInput, context) {
    const input = ChairBuilderInputSchema.parse(rawInput, 'chair.input');
    const displayName = 'Wooden Chair';
    const chair = new WorldObject({
      id: stableId(context, 'chair'),
      objectType: ObjectKind.Chair,
      displayName,
      description: 'A wooden chair with a padded seat.',
      builderId: 'furniture.chair',
      seed: input.seed,
      propertySchema: ChairPropertiesSchema,
      properties: {
        displayName,
        description: 'A wooden chair with a padded seat.',
        width: input.width,
        depth: input.depth,
        height: input.height,
        woodColor: input.woodColor,
        cushionColor: input.cushionColor,
      },
    });
    const wood = new THREE.MeshStandardMaterial({ color: input.woodColor, roughness: 0.88 });
    const cushion = new THREE.MeshStandardMaterial({ color: input.cushionColor, roughness: 0.95 });
    const legHeight = input.height * 0.46;
    const legGeometry = new THREE.BoxGeometry(0.09, legHeight, 0.09);
    for (const x of [-1, 1])
      for (const z of [-1, 1]) {
        const leg = new THREE.Mesh(legGeometry, wood);
        leg.position.set(x * (input.width / 2 - 0.07), legHeight / 2, z * (input.depth / 2 - 0.07));
        leg.name = 'chair:leg';
        leg.castShadow = true;
        chair.add(leg);
      }
    const seat = new THREE.Mesh(new THREE.BoxGeometry(input.width, 0.13, input.depth), cushion);
    seat.position.y = legHeight + 0.02;
    seat.name = 'chair:seat';
    seat.castShadow = true;
    chair.add(seat);
    const back = new THREE.Mesh(
      new THREE.BoxGeometry(input.width, input.height - legHeight - 0.1, 0.1),
      wood,
    );
    back.position.set(0, legHeight + (input.height - legHeight) / 2, -input.depth / 2 + 0.04);
    back.name = 'chair:back';
    back.castShadow = true;
    chair.add(back);
    chair.addAnchor({
      id: `${chair.metadata.id}:seat`,
      name: 'Chair seat',
      type: AnchorKind.PlacementSurface,
      description: 'Seat surface for a character or small object.',
      position: [0, legHeight + 0.1, 0],
      shape: {
        kind: 'surface',
        vertices: [
          [-input.width / 2, 0, -input.depth / 2],
          [input.width / 2, 0, -input.depth / 2],
          [input.width / 2, 0, input.depth / 2],
          [-input.width / 2, 0, input.depth / 2],
        ],
      },
      visible: false,
      tags: ['furniture', 'seat', 'placement'],
    });
    context.logger.debug(
      {
        dimensions: { width: input.width, depth: input.depth, height: input.height },
        components: { legs: 4, seat: 1, back: 1 },
        seatAnchorVisible: false,
        seatAnchorHeight: legHeight + 0.1,
      },
      'Chair frame and hidden seat-placement anchor created',
    );
    return chair;
  },
});
