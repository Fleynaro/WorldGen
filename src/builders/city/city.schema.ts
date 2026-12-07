import { BuilderKind, ObjectKind } from '../../core/schema/common';
import { schema } from '../../core/schema/schema';
import { WorldObject } from '../../core/world/world-object';

export const CitySettingsSchema = schema.object(
  {
    footprint: schema.field(
      'City footprint',
      'Outer diameter of the road and building layout in world units.',
      schema.number({ description: 'City footprint diameter.', minimum: 220, maximum: 480, step: 20 }),
    ),
    buildingDensity: schema.field(
      'Building density',
      'Target frontage lot density across the urban area.',
      schema.number({ description: 'Building frontage density.', minimum: 0.2, maximum: 1, step: 0.05 }),
    ),
    roadComplexity: schema.field(
      'Road complexity',
      'Controls block spacing and arterial hierarchy while retaining room for buildings.',
      schema.number({ description: 'Street plan complexity.', minimum: 1, maximum: 5, step: 1 }),
    ),
    urbanScale: schema.field(
      'Urban scale',
      'Select a low-rise small-town skyline or a high-rise metropolitan skyline.',
      schema.enum(['town', 'city'] as const, 'Building scale profile.'),
    ),
    roadsBuilderId: schema.field(
      'Road network builder',
      'Registered builder that creates streets, lane markings, sidewalks, and river crossings.',
      schema.builderReference({
        description: 'A city road network builder.',
        builderType: BuilderKind.City,
        outputType: ObjectKind.CityRoads,
      }),
    ),
    roadBridgeBuilderId: schema.field(
      'Road bridge builder',
      'Registered builder used by city roads to construct elevated river crossings.',
      schema.builderReference({
        description: 'A city road bridge builder.',
        builderType: BuilderKind.City,
        outputType: ObjectKind.Bridge,
      }),
    ),
    buildingsBuilderId: schema.field(
      'Building placement builder',
      'Registered builder that chooses frontage lots and places city architecture.',
      schema.builderReference({
        description: 'A city building placement builder.',
        builderType: BuilderKind.Placement,
        outputType: ObjectKind.CityBuildings,
      }),
    ),
    streetscapeBuilderId: schema.field(
      'Streetscape builder',
      'Registered builder that places lamps, signs, planting, and street trees.',
      schema.builderReference({
        description: 'A city streetscape builder.',
        builderType: BuilderKind.City,
        outputType: ObjectKind.CityInfrastructure,
      }),
    ),
  },
  'Layered city generation settings and dynamically selected sub-builders.',
);

export const CityBuilderInputSchema = schema.object(
  {
    landscape: schema.field(
      'Landscape',
      'Generated low-relief terrain that receives the city.',
      schema.instance(WorldObject, 'A landscape object with generated terrain and river data.'),
    ),
    seed: schema.field(
      'Seed',
      'Seed offset used for the city plan and architectural variety.',
      schema.number({ description: 'City generation seed.', step: 1 }),
    ),
    ...CitySettingsSchema.fields,
  },
  'Input for composing a complete city onto an existing landscape.',
);

export type CitySettings = import('../../core/schema/schema').Infer<typeof CitySettingsSchema>;
export type CityBuilderInput = import('../../core/schema/schema').Infer<typeof CityBuilderInputSchema>;

export const defaultCitySettings: CitySettings = {
  footprint: 400,
  buildingDensity: 0.65,
  roadComplexity: 3,
  urbanScale: 'city',
  roadsBuilderId: 'city.roads',
  roadBridgeBuilderId: 'city.road-bridge',
  buildingsBuilderId: 'city.buildings',
  streetscapeBuilderId: 'city.streetscape',
};
