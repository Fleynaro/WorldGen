import { schema } from '../../../core/schema/schema';
import { WorldObject } from '../../../core/world/world-object';

export const CityStreetscapeInputSchema = schema.object(
  {
    landscape: schema.field(
      'Landscape',
      'Terrain used to ground lamps, signs, trees, and planters.',
      schema.instance(WorldObject, 'A generated landscape object.'),
    ),
    roads: schema.field(
      'Road network',
      'Road graph that defines safe sidewalks and streetscape alignments.',
      schema.instance(WorldObject, 'A city-roads object with the generated street graph.'),
    ),
    buildings: schema.optional(
      'Buildings',
      'Optional occupied city building collection; parks avoid its actual reserved lots.',
      schema.instance(WorldObject, 'A generated city-buildings object.'),
    ),
    seed: schema.field(
      'Seed',
      'Seed used to vary street furniture and planting.',
      schema.number({ description: 'Streetscape seed.', step: 1 }),
    ),
    density: schema.field(
      'Detail density',
      'Controls the spacing of streetlights and landscape details.',
      schema.number({ description: 'Streetscape density.', minimum: 0.2, maximum: 1, step: 0.05 }),
    ),
  },
  'Input for pedestrian-scale city lighting, signs, and planted streets.',
);

export type CityStreetscapeInput = import('../../../core/schema/schema').Infer<
  typeof CityStreetscapeInputSchema
>;

export const defaultCityStreetscapeInput: Omit<CityStreetscapeInput, 'landscape' | 'roads'> = {
  seed: 1,
  density: 0.75,
};
