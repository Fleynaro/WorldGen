import * as THREE from 'three';
import { BuilderKind, ObjectKind } from '../../core/schema/common';
import { stableId } from '../../core/builders/build-context';
import { defineBuilder } from '../../core/builders/builder-registry';
import { WorldObject } from '../../core/world/world-object';
import { AnchorKind } from '../../core/world/anchor';
import { InteriorLayoutBuilderInputSchema, type InteriorLayoutBuilderInput } from './interior-layout.schema';
import { schema } from '../../core/schema/schema';
import type { BuilderDefinition } from '../../core/builders/builder-registry';
import type { TableBuilderInput } from '../table/table.schema';
import type { ChairBuilderInput } from '../furniture/chair/chair.schema';
import type { BedBuilderInput } from '../furniture/bed/bed.schema';
import type { CabinetBuilderInput } from '../furniture/cabinet/cabinet.schema';

const LayoutPropertiesSchema = schema.object(
  {
    displayName: schema.field(
      'Display name',
      'Human-readable name for the furniture layout.',
      schema.string('The layout name.'),
    ),
    description: schema.field(
      'Description',
      'Description of the generated furniture layout.',
      schema.string('The layout description.'),
    ),
    tableCount: schema.field(
      'Table count',
      'Number of tables placed in this interior.',
      schema.number({ description: 'Table count.' }),
    ),
    chairCount: schema.field(
      'Chair count',
      'Number of chairs placed in this interior.',
      schema.number({ description: 'Chair count.' }),
    ),
    bedCount: schema.field(
      'Bed count',
      'Number of beds placed in this interior.',
      schema.number({ description: 'Bed count.' }),
    ),
    cabinetCount: schema.field(
      'Cabinet count',
      'Number of cabinets placed in this interior.',
      schema.number({ description: 'Cabinet count.' }),
    ),
  },
  'Inspectable furniture-layout properties.',
);

export const interiorLayoutBuilder = defineBuilder<InteriorLayoutBuilderInput, WorldObject>({
  id: 'interior-layout.default',
  name: 'Complete house furniture layout',
  description:
    'Builds and arranges registered tables, chairs, beds, and cabinets using the house interior-floor anchor.',
  builderType: BuilderKind.Placement,
  outputType: ObjectKind.FurnitureLayout,
  inputSchema: InteriorLayoutBuilderInputSchema,
  build(rawInput, context) {
    const input = InteriorLayoutBuilderInputSchema.parse(rawInput, 'interior-layout.input');
    const house = input.house;
    const displayName = `${house.metadata.displayName} Furniture`;
    const layout = new WorldObject({
      id: stableId(context, 'furniture-layout'),
      objectType: ObjectKind.FurnitureLayout,
      displayName,
      description: `Furniture layout with ${input.tableCount} tables, ${input.chairCount} chairs, ${input.bedCount} beds, and ${input.cabinetCount} cabinets.`,
      builderId: 'interior-layout.default',
      seed: input.seed,
      propertySchema: LayoutPropertiesSchema,
      properties: {
        displayName,
        description: 'Furniture generated from the house interior placement anchor.',
        tableCount: input.tableCount,
        chairCount: input.chairCount,
        bedCount: input.bedCount,
        cabinetCount: input.cabinetCount,
      },
    });
    const floorAnchor = house.anchors.find(
      (anchor) => anchor.type === AnchorKind.InteriorFloor && anchor.name === 'Interior floor',
    );
    if (!floorAnchor)
      throw new RangeError(`House "${house.metadata.displayName}" has no interior-floor anchor.`);
    if (floorAnchor.shape.kind !== 'surface')
      throw new RangeError('The interior-floor anchor must expose a surface shape.');
    const roomWidth = Math.abs(floorAnchor.shape.vertices[1]![0] - floorAnchor.shape.vertices[0]![0]);
    const roomDepth = Math.abs(floorAnchor.shape.vertices[2]![2] - floorAnchor.shape.vertices[1]![2]);
    const floorY = floorAnchor.position[1];
    const registry = context.registry;

    const place = <T extends object>(
      builderId: string,
      outputType: ObjectKind,
      inputValue: T,
      index: number,
      position: THREE.Vector3,
      rotation = 0,
    ): void => {
      const builder = registry?.resolve({ id: builderId, outputType });
      if (!builder) throw new RangeError(`Furniture builder "${builderId}" is not registered.`);
      const item = (builder as BuilderDefinition<T, WorldObject>).build(
        inputValue,
        context.child(`${builderId}-${index + 1}`),
      );
      item.position.copy(position);
      item.rotation.y = rotation;
      layout.add(item);
      context.logger.debug(
        {
          furnitureBuilderId: builderId,
          furnitureObjectId: item.metadata.id,
          furnitureType: item.metadata.objectType,
          displayName: item.metadata.displayName,
          position: { x: position.x, y: position.y, z: position.z },
          rotationY: rotation,
        },
        'Furniture item placed in house layout',
      );
      item.anchors.forEach((anchor) =>
        layout.addAnchor({
          ...structuredClone(anchor),
          id: `${layout.metadata.id}:${anchor.id}`,
          name: `${item.metadata.displayName}: ${anchor.name}`,
          position: [
            item.position.x + anchor.position[0],
            item.position.y + anchor.position[1],
            item.position.z + anchor.position[2],
          ],
        }),
      );
    };
    for (let index = 0; index < input.tableCount; index++) {
      const columns = Math.max(1, Math.ceil(Math.sqrt(input.tableCount)));
      const rowCount = Math.ceil(input.tableCount / columns);
      const stepX = input.table.width + 2;
      const stepZ = input.table.depth + 2;
      const x = ((index % columns) - (columns - 1) / 2) * stepX;
      const z = (Math.floor(index / columns) - (rowCount - 1) / 2) * stepZ;
      place<TableBuilderInput>(
        input.tableBuilderId,
        ObjectKind.Table,
        { ...input.table, seed: input.seed + index },
        index,
        new THREE.Vector3(
          THREE.MathUtils.clamp(x, -roomWidth * 0.22, roomWidth * 0.22),
          floorY,
          THREE.MathUtils.clamp(z, -roomDepth * 0.15, roomDepth * 0.15),
        ),
      );
    }
    for (let index = 0; index < input.chairCount; index++) {
      const angle = (index / Math.max(1, input.chairCount)) * Math.PI * 2;
      const x = Math.cos(angle) * Math.min(1.65, roomWidth * 0.22);
      const z = Math.sin(angle) * Math.min(1.35, roomDepth * 0.19);
      const facing = Math.atan2(-x, -z);
      place<ChairBuilderInput>(
        input.chairBuilderId,
        ObjectKind.Chair,
        { ...input.chair, seed: input.seed + 100 + index },
        index,
        new THREE.Vector3(x, floorY, z),
        facing,
      );
    }
    for (let index = 0; index < input.bedCount; index++) {
      const columns = Math.max(1, Math.ceil(Math.sqrt(input.bedCount)));
      const x = -roomWidth * 0.29 + (index % columns) * Math.min(input.bed.width + 0.7, roomWidth * 0.28);
      const z =
        -roomDepth * 0.28 + Math.floor(index / columns) * Math.min(input.bed.length + 0.5, roomDepth * 0.35);
      place<BedBuilderInput>(
        input.bedBuilderId,
        ObjectKind.Bed,
        { ...input.bed, seed: input.seed + 200 + index },
        index,
        new THREE.Vector3(
          THREE.MathUtils.clamp(x, -roomWidth * 0.33, roomWidth * 0.33),
          floorY,
          THREE.MathUtils.clamp(z, -roomDepth * 0.32, roomDepth * 0.25),
        ),
      );
    }
    for (let index = 0; index < input.cabinetCount; index++) {
      const x = roomWidth * 0.32;
      const z = -roomDepth * 0.3 + index * 0.9;
      place<CabinetBuilderInput>(
        input.cabinetBuilderId,
        ObjectKind.Cabinet,
        { ...input.cabinet, seed: input.seed + 300 + index },
        index,
        new THREE.Vector3(x, floorY, THREE.MathUtils.clamp(z, -roomDepth * 0.32, roomDepth * 0.32)),
        -Math.PI / 2,
      );
    }
    house.add(layout);
    return layout;
  },
});
