import { schema } from '../../../core/schema/schema';
import { BuilderKind, ObjectKind } from '../../../core/schema/common';
import { WorldObject } from '../../../core/world/world-object';
import { RowboatBuilderInputSchema, defaultRowboatInput } from '../rowboat/rowboat.schema';

export const BoatPlacementSettingsSchema = schema.object(
  {
    enabled: schema.field(
      'Enabled',
      'Place rowboats on generated rivers.',
      schema.boolean('Whether boat placement is enabled.'),
    ),
    boatCount: schema.field(
      'Boat count',
      'Number of rowboats to create across the river network.',
      schema.number({ description: 'Number of rowboats.', minimum: 0, maximum: 12, step: 1 }),
    ),
    minimumSpacing: schema.field(
      'Minimum spacing',
      'Minimum distance between placed boats in world units.',
      schema.number({ description: 'Boat spacing.', minimum: 10, maximum: 160, step: 1 }),
    ),
    boatBuilderId: schema.field(
      'Boat builder',
      'Registered builder identifier used for each boat.',
      schema.builderReference({
        description: 'A registered boat builder identifier.',
        builderType: BuilderKind.Decoration,
        outputType: ObjectKind.Boat,
      }),
    ),
    boat: schema.field(
      'Boat settings',
      'Nested parameters passed into the selected boat builder.',
      RowboatBuilderInputSchema,
    ),
  },
  'Configuration for placing registered boat objects along generated river routes.',
);

export const BoatPlacementBuilderInputSchema = schema.object(
  {
    landscape: schema.field(
      'Landscape',
      'Generated landscape containing river routes.',
      schema.instance(WorldObject, 'A generated landscape object.'),
    ),
    seed: schema.field(
      'Seed',
      'Seed offset used to distribute boats along rivers.',
      schema.number({ description: 'Boat-placement seed.', step: 1 }),
    ),
    ...BoatPlacementSettingsSchema.fields,
  },
  'Input for distributing boats over river anchors.',
);

export type BoatPlacementSettings = import('../../../core/schema/schema').Infer<
  typeof BoatPlacementSettingsSchema
>;
export type BoatPlacementBuilderInput = import('../../../core/schema/schema').Infer<
  typeof BoatPlacementBuilderInputSchema
>;
export const defaultBoatPlacementSettings: BoatPlacementSettings = {
  enabled: true,
  boatCount: 3,
  minimumSpacing: 48,
  boatBuilderId: 'boat.rowboat',
  boat: defaultRowboatInput,
};
