import { schema } from '../../core/schema/schema';
import { BuilderKind, ObjectKind } from '../../core/schema/common';
import { WorldObject } from '../../core/world/world-object';
import { HouseBuilderInputSchema, defaultHouseInput } from '../house/house.schema';

export const HousePlacementConfigurationSchema = schema.object(
  {
    enabled: schema.field(
      'Enabled',
      'Place houses in suitable landscape clearings.',
      schema.boolean('Whether house placement is enabled.'),
    ),
    houseCount: schema.field(
      'House count',
      'Number of standalone houses to build on the landscape.',
      schema.number({ description: 'Number of houses.', minimum: 0, maximum: 12, step: 1 }),
    ),
    minimumSpacing: schema.field(
      'House spacing',
      'Minimum distance between houses and existing trails.',
      schema.number({ description: 'Minimum placement clearance.', minimum: 8, maximum: 90, step: 1 }),
    ),
    maximumSlope: schema.field(
      'Maximum slope',
      'Maximum allowable terrain slope at a building site.',
      schema.number({ description: 'Terrain slope limit.', minimum: 0.05, maximum: 0.7, step: 0.025 }),
    ),
    houseBuilderId: schema.field(
      'House builder',
      'Registered builder identifier used to create each house.',
      schema.builderReference({
        description: 'A registered house builder identifier.',
        builderType: BuilderKind.Structure,
        outputType: ObjectKind.House,
      }),
    ),
    house: schema.field(
      'House settings',
      'Nested parameters passed into the selected house builder.',
      HouseBuilderInputSchema,
    ),
  },
  'Input for locating building sites and composing registered house builders.',
);

export const HousePlacementBuilderInputSchema = schema.object(
  {
    landscape: schema.field(
      'Landscape',
      'Landscape object whose building-site anchors determine house placement.',
      schema.instance(WorldObject, 'A generated landscape object.'),
    ),
    seed: schema.field(
      'Seed',
      'Seed offset used when choosing building sites.',
      schema.number({ description: 'House placement seed.', step: 1 }),
    ),
    ...HousePlacementConfigurationSchema.fields,
  },
  'Input for locating building sites and composing registered house builders.',
);

export type HousePlacementBuilderInput = import('../../core/schema/schema').Infer<
  typeof HousePlacementBuilderInputSchema
>;
export const defaultHousePlacementSettings = {
  enabled: true,
  houseCount: 2,
  minimumSpacing: 33,
  maximumSlope: 0.3,
  houseBuilderId: 'house.cabin',
  house: defaultHouseInput,
};
