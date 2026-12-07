import * as THREE from 'three';
import { BuilderKind, ObjectKind } from '../../../core/schema/common';
import { stableId } from '../../../core/builders/build-context';
import { defineBuilder } from '../../../core/builders/builder-registry';
import { WorldObject } from '../../../core/world/world-object';
import { AnchorKind } from '../../../core/world/anchor';
import { BedBuilderInputSchema, BedPropertiesSchema, type BedBuilderInput } from './bed.schema';

export const bedBuilder = defineBuilder<BedBuilderInput, WorldObject>({
  id: 'furniture.bed',
  name: 'Timber bed',
  description: 'Builds a framed bed with mattress, pillow, headboard, and a sleeping-surface anchor.',
  builderType: BuilderKind.Decoration,
  outputType: ObjectKind.Bed,
  inputSchema: BedBuilderInputSchema,
  build(rawInput, context) {
    const input = BedBuilderInputSchema.parse(rawInput, 'bed.input');
    const displayName = 'Timber Bed';
    const bed = new WorldObject({
      id: stableId(context, 'bed'),
      objectType: ObjectKind.Bed,
      displayName,
      description: `${input.width.toFixed(1)} by ${input.length.toFixed(1)} unit bed with a mattress and headboard.`,
      builderId: 'furniture.bed',
      seed: input.seed,
      propertySchema: BedPropertiesSchema,
      properties: {
        displayName,
        description: 'Bed with a walkable sleeping surface anchor.',
        width: input.width,
        length: input.length,
        height: input.height,
        woodColor: input.woodColor,
        linenColor: input.linenColor,
      },
    });
    const wood = new THREE.MeshStandardMaterial({ color: input.woodColor, roughness: 0.88 });
    const linen = new THREE.MeshStandardMaterial({ color: input.linenColor, roughness: 0.98 });
    const frame = new THREE.Mesh(new THREE.BoxGeometry(input.width, input.height * 0.52, input.length), wood);
    frame.position.y = input.height * 0.26;
    frame.name = 'bed:frame';
    frame.castShadow = true;
    bed.add(frame);
    const mattress = new THREE.Mesh(
      new THREE.BoxGeometry(input.width * 0.94, input.height * 0.46, input.length * 0.92),
      linen,
    );
    mattress.position.y = input.height * 0.73;
    mattress.name = 'bed:mattress';
    mattress.castShadow = true;
    bed.add(mattress);
    const headboard = new THREE.Mesh(new THREE.BoxGeometry(input.width, input.height * 1.15, 0.14), wood);
    headboard.position.set(0, input.height * 0.7, -input.length / 2 + 0.03);
    headboard.name = 'bed:headboard';
    bed.add(headboard);
    const pillow = new THREE.Mesh(
      new THREE.BoxGeometry(input.width * 0.58, input.height * 0.19, input.length * 0.17),
      new THREE.MeshStandardMaterial({ color: '#e6deca', roughness: 1 }),
    );
    pillow.position.set(0, input.height * 1.03, -input.length * 0.31);
    pillow.name = 'bed:pillow';
    bed.add(pillow);
    bed.addAnchor({
      id: `${bed.metadata.id}:sleeping-surface`,
      name: 'Sleeping surface',
      type: AnchorKind.PlacementSurface,
      description: 'Mattress area reserved for a sleeping character or bedding objects.',
      position: [0, input.height * 0.98, 0.05],
      shape: {
        kind: 'surface',
        vertices: [
          [-input.width * 0.45, 0, -input.length * 0.44],
          [input.width * 0.45, 0, -input.length * 0.44],
          [input.width * 0.45, 0, input.length * 0.44],
          [-input.width * 0.45, 0, input.length * 0.44],
        ],
      },
      visible: true,
      tags: ['furniture', 'bed', 'sleeping-surface'],
    });
    context.logger.debug(
      {
        dimensions: { width: input.width, length: input.length, height: input.height },
        components: ['frame', 'mattress', 'headboard', 'pillow'],
        anchorName: 'Sleeping surface',
        anchorPosition: [0, input.height * 0.98, 0.05],
      },
      'Bed frame and sleeping-surface anchor created',
    );
    return bed;
  },
});
