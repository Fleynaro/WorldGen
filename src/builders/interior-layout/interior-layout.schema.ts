import { schema } from '../../core/schema/schema';
import { BuilderKind, ObjectKind } from '../../core/schema/common';
import { WorldObject } from '../../core/world/world-object';
import { TableBuilderInputSchema, defaultTableInput } from '../table/table.schema';
import { ChairBuilderInputSchema, defaultChairInput } from '../furniture/chair/chair.schema';
import { BedBuilderInputSchema, defaultBedInput } from '../furniture/bed/bed.schema';
import { CabinetBuilderInputSchema, defaultCabinetInput } from '../furniture/cabinet/cabinet.schema';

export const InteriorLayoutSettingsSchema = schema.object(
  {
    builderId: schema.field(
      'Layout builder',
      'Registered builder identifier used to furnish each house.',
      schema.builderReference({
        description: 'A registered furniture-layout builder identifier.',
        builderType: BuilderKind.Placement,
        outputType: ObjectKind.FurnitureLayout,
      }),
    ),
    tableCount: schema.field(
      'Table count',
      'Number of tables to place in the house.',
      schema.number({ description: 'Number of tables per house.', minimum: 0, maximum: 4, step: 1 }),
    ),
    tableBuilderId: schema.field(
      'Table builder',
      'Registered builder used for each table object.',
      schema.builderReference({
        description: 'A registered table builder identifier.',
        builderType: BuilderKind.Decoration,
        outputType: ObjectKind.Table,
      }),
    ),
    table: schema.field('Table settings', 'Nested table-builder configuration.', TableBuilderInputSchema),
    chairCount: schema.field(
      'Chair count',
      'Number of chairs placed around the dining area.',
      schema.number({ description: 'Number of chairs per house.', minimum: 0, maximum: 8, step: 1 }),
    ),
    chairBuilderId: schema.field(
      'Chair builder',
      'Registered builder used for each chair.',
      schema.builderReference({
        description: 'A registered chair builder identifier.',
        builderType: BuilderKind.Decoration,
        outputType: ObjectKind.Chair,
      }),
    ),
    chair: schema.field('Chair settings', 'Nested chair-builder configuration.', ChairBuilderInputSchema),
    bedCount: schema.field(
      'Bed count',
      'Number of beds placed against the back wall.',
      schema.number({ description: 'Number of beds per house.', minimum: 0, maximum: 3, step: 1 }),
    ),
    bedBuilderId: schema.field(
      'Bed builder',
      'Registered builder used for each bed.',
      schema.builderReference({
        description: 'A registered bed builder identifier.',
        builderType: BuilderKind.Decoration,
        outputType: ObjectKind.Bed,
      }),
    ),
    bed: schema.field('Bed settings', 'Nested bed-builder configuration.', BedBuilderInputSchema),
    cabinetCount: schema.field(
      'Cabinet count',
      'Number of storage cabinets placed inside the house.',
      schema.number({ description: 'Number of cabinets per house.', minimum: 0, maximum: 6, step: 1 }),
    ),
    cabinetBuilderId: schema.field(
      'Cabinet builder',
      'Registered builder used for each cabinet.',
      schema.builderReference({
        description: 'A registered cabinet builder identifier.',
        builderType: BuilderKind.Decoration,
        outputType: ObjectKind.Cabinet,
      }),
    ),
    cabinet: schema.field(
      'Cabinet settings',
      'Nested cabinet-builder configuration.',
      CabinetBuilderInputSchema,
    ),
  },
  'Nested builder selections and furniture settings for generated house interiors.',
);

export const InteriorLayoutBuilderInputSchema = schema.object(
  {
    house: schema.field(
      'House',
      'Existing house whose interior floor anchor will be used for placement.',
      schema.instance(WorldObject, 'A generated house object.'),
    ),
    seed: schema.field(
      'Seed',
      'Seed used to make furniture placement repeatable.',
      schema.number({ description: 'Furniture-layout seed.', step: 1 }),
    ),
    ...InteriorLayoutSettingsSchema.fields,
  },
  'Input for placing registered furniture builders using a house interior-floor anchor.',
);

export type InteriorLayoutSettings = import('../../core/schema/schema').Infer<
  typeof InteriorLayoutSettingsSchema
>;
export type InteriorLayoutBuilderInput = import('../../core/schema/schema').Infer<
  typeof InteriorLayoutBuilderInputSchema
>;
export const defaultInteriorLayout: InteriorLayoutSettings = {
  builderId: 'interior-layout.default',
  tableCount: 1,
  tableBuilderId: 'table.wooden',
  table: defaultTableInput,
  chairCount: 4,
  chairBuilderId: 'furniture.chair',
  chair: defaultChairInput,
  bedCount: 1,
  bedBuilderId: 'furniture.bed',
  bed: defaultBedInput,
  cabinetCount: 1,
  cabinetBuilderId: 'furniture.cabinet',
  cabinet: defaultCabinetInput,
};

export const defaultInteriorInput = { seed: 1, ...defaultInteriorLayout };
