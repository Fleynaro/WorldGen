import { BuilderKind, ObjectKind } from '../../../core/schema/common';
import { schema } from '../../../core/schema/schema';
import { WorldObject } from '../../../core/world/world-object';

export const CityRoadSettingsSchema = schema.object(
  {
    roadComplexity: schema.field(
      'Road complexity',
      'Controls the size of the downtown grid, ring roads, and connector ramps.',
      schema.number({ description: 'Street plan complexity.', minimum: 1, maximum: 5, step: 1 }),
    ),
    footprint: schema.field(
      'City footprint',
      'Outer diameter used to scale the road hierarchy.',
      schema.number({ description: 'City footprint diameter.', minimum: 220, maximum: 480, step: 20 }),
    ),
    bridgeBuilderId: schema.field(
      'Road bridge builder',
      'Registered city bridge builder used at river crossings.',
      schema.builderReference({
        description: 'A road-width city bridge builder.',
        builderType: BuilderKind.City,
        outputType: ObjectKind.Bridge,
      }),
    ),
  },
  'Street graph scale and road bridge implementation.',
);

export const CityRoadNetworkInputSchema = schema.object(
  {
    landscape: schema.field(
      'Landscape',
      'Terrain that receives the generated roads.',
      schema.instance(WorldObject, 'A generated landscape object.'),
    ),
    seed: schema.field(
      'Seed',
      'Seed used for route bends and road details.',
      schema.number({ description: 'Road network seed.', step: 1 }),
    ),
    ...CityRoadSettingsSchema.fields,
  },
  'Input for a hierarchical city street network.',
);

export type CityRoadNetworkInput = import('../../../core/schema/schema').Infer<
  typeof CityRoadNetworkInputSchema
>;

export const defaultCityRoadSettings: import('../../../core/schema/schema').Infer<
  typeof CityRoadSettingsSchema
> = {
  roadComplexity: 4,
  footprint: 400,
  bridgeBuilderId: 'city.road-bridge',
};
