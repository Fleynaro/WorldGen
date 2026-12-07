import { schema } from '../../../../core/schema/schema';

const RoadBridgePointSchema = schema.object(
  {
    x: schema.field('X', 'Road centerline coordinate.', schema.number({ description: 'Centerline X.' })),
    z: schema.field('Z', 'Road centerline coordinate.', schema.number({ description: 'Centerline Z.' })),
    elevation: schema.field(
      'Elevation',
      'Road deck elevation at this point.',
      schema.number({ description: 'Bridge deck elevation.' }),
    ),
  },
  'A sampled city bridge centerline point.',
);

export const CityRoadBridgeInputSchema = schema.object(
  {
    seed: schema.field(
      'Seed',
      'Seed used for bridge construction details.',
      schema.number({ description: 'Road bridge seed.', step: 1 }),
    ),
    points: schema.field(
      'Centerline',
      'Curved bridge path points, including both dry approaches.',
      schema.array(RoadBridgePointSchema, 'Ordered bridge samples.'),
    ),
    width: schema.field(
      'Road width',
      'Combined road, shoulder, and sidewalk crossing width.',
      schema.number({ description: 'Bridge deck width.', minimum: 8, maximum: 40, step: 0.5 }),
    ),
    laneCount: schema.field(
      'Lanes',
      'Number of traffic lanes painted on the bridge.',
      schema.number({ description: 'Bridge lane count.', minimum: 2, maximum: 10, step: 1 }),
    ),
  },
  'Input for a curved, multilane city road bridge.',
);

export type CityRoadBridgeInput = import('../../../../core/schema/schema').Infer<
  typeof CityRoadBridgeInputSchema
>;

export const defaultCityRoadBridgeInput: CityRoadBridgeInput = {
  seed: 1,
  points: [
    { x: -8, z: 0, elevation: 1 },
    { x: 0, z: 0.6, elevation: 2.4 },
    { x: 8, z: 0, elevation: 1 },
  ],
  width: 14,
  laneCount: 4,
};
