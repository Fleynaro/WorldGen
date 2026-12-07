import { schema } from '../../../core/schema/schema';
import { WorldObject } from '../../../core/world/world-object';

export const CityBuildingsInputSchema = schema.object(
  {
    landscape: schema.field(
      'Landscape',
      'Low-relief terrain used to position buildings and reject steep or wet sites.',
      schema.instance(WorldObject, 'A generated landscape object.'),
    ),
    roads: schema.field(
      'Road network',
      'Generated road object that contains the street graph and junction data.',
      schema.instance(WorldObject, 'A city-roads object with the generated street graph.'),
    ),
    seed: schema.field(
      'Seed',
      'Seed used to distribute buildings and choose architecture.',
      schema.number({ description: 'Building placement seed.', step: 1 }),
    ),
    density: schema.field(
      'Building density',
      'Frontage occupancy from sparse blocks to dense urban lots.',
      schema.number({ description: 'Building density.', minimum: 0.2, maximum: 1, step: 0.05 }),
    ),
    urbanScale: schema.field(
      'Urban scale',
      'Whether to use town-scale or metropolitan architecture.',
      schema.enum(['town', 'city'] as const, 'Building scale profile.'),
    ),
  },
  'Input for locating and constructing city buildings along road frontages.',
);

export type CityBuildingsInput = import('../../../core/schema/schema').Infer<typeof CityBuildingsInputSchema>;

export const CityBuildingsPropertiesSchema = schema.object(
  {
    displayName: schema.field(
      'Display name',
      'Human-readable generated building collection name.',
      schema.string('Object display name.'),
    ),
    description: schema.field(
      'Description',
      'Summary of generated lots and architecture mix.',
      schema.string('Object description.'),
    ),
    acceptedLots: schema.field(
      'Accepted lots',
      'Frontage sites that passed spacing, terrain, and river checks.',
      schema.number({ description: 'Accepted city lot count.' }),
    ),
    rejectedLots: schema.field(
      'Rejected lots',
      'Candidate frontage sites discarded for overlap or terrain clearance.',
      schema.number({ description: 'Rejected city lot count.' }),
    ),
  },
  'Generated city building distribution metrics.',
);

export const defaultCityBuildingSettings: Pick<CityBuildingsInput, 'density' | 'urbanScale'> = {
  density: 0.72,
  urbanScale: 'city',
};
