import * as THREE from 'three';
import { BuilderKind, ObjectKind } from '../../core/schema/common';
import { stableId } from '../../core/builders/build-context';
import { defineBuilder } from '../../core/builders/builder-registry';
import { WorldObject } from '../../core/world/world-object';
import { AnchorKind } from '../../core/world/anchor';
import { TableBuilderInputSchema, TablePropertiesSchema, type TableBuilderInput } from './table.schema';

const finishColors: Record<TableBuilderInput['material'], string> = {
  oak: '#9a714c',
  walnut: '#60493d',
  pine: '#c49a65',
};

export const tableBuilder = defineBuilder<TableBuilderInput, WorldObject>({
  id: 'table.wooden',
  name: 'Wooden table',
  description: 'Builds a parameterized timber table with a polygonal tabletop placement surface.',
  builderType: BuilderKind.Decoration,
  outputType: ObjectKind.Table,
  inputSchema: TableBuilderInputSchema,
  build(rawInput, context) {
    const input = TableBuilderInputSchema.parse(rawInput, 'table.input');
    const displayName = `${input.material[0]!.toUpperCase()}${input.material.slice(1)} Table`;
    const table = new WorldObject({
      id: stableId(context, 'table'),
      objectType: ObjectKind.Table,
      displayName,
      description: `${input.width.toFixed(1)} by ${input.depth.toFixed(1)} unit table with a reusable placement anchor.`,
      builderId: 'table.wooden',
      seed: input.seed,
      propertySchema: TablePropertiesSchema,
      properties: {
        displayName,
        description: 'Wooden table with a flat item-placement surface.',
        width: input.width,
        depth: input.depth,
        height: input.height,
        material: input.material,
      },
    });
    const wood = new THREE.MeshStandardMaterial({ color: finishColors[input.material], roughness: 0.84 });
    const top = new THREE.Mesh(new THREE.BoxGeometry(input.width, input.topThickness, input.depth), wood);
    top.position.y = input.height - input.topThickness / 2;
    top.name = 'table:tabletop';
    top.castShadow = true;
    top.receiveShadow = true;
    table.add(top);
    const legGeometry = new THREE.BoxGeometry(
      input.legThickness,
      input.height - input.topThickness,
      input.legThickness,
    );
    for (const xSign of [-1, 1])
      for (const zSign of [-1, 1]) {
        const leg = new THREE.Mesh(legGeometry, wood);
        leg.position.set(
          xSign * (input.width / 2 - input.legThickness),
          (input.height - input.topThickness) / 2,
          zSign * (input.depth / 2 - input.legThickness),
        );
        leg.name = 'table:leg';
        leg.castShadow = true;
        leg.receiveShadow = true;
        table.add(leg);
      }
    const topY = input.height;
    table.addAnchor({
      id: `${table.metadata.id}:surface`,
      name: 'Tabletop surface',
      type: AnchorKind.PlacementSurface,
      description: 'Flat surface for placing small objects such as cups, books, and decorations.',
      position: [0, topY, 0],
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
      tags: ['surface', 'placement', 'horizontal'],
    });
    context.logger.debug(
      {
        material: input.material,
        dimensions: { width: input.width, depth: input.depth, height: input.height },
        components: { tabletop: 1, legs: 4 },
        placementSurface: { visible: false, y: topY, width: input.width, depth: input.depth },
      },
      'Tabletop, legs, and placement-surface anchor created',
    );
    return table;
  },
});
