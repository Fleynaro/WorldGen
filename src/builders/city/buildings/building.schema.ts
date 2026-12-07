import { BaseObjectPropertiesSchema } from '../../../core/schema/common';
import { schema } from '../../../core/schema/schema';

export const CityBuildingInputSchema = schema.object(
  {
    seed: schema.field(
      'Seed',
      'Seed used to vary architectural details.',
      schema.number({ description: 'Building seed.', step: 1 }),
    ),
    width: schema.field(
      'Width',
      'Building frontage width in world units.',
      schema.number({ description: 'Building footprint width.', minimum: 6, maximum: 50, step: 1 }),
    ),
    depth: schema.field(
      'Depth',
      'Building footprint depth in world units.',
      schema.number({ description: 'Building footprint depth.', minimum: 6, maximum: 44, step: 1 }),
    ),
    foundationDepth: schema.optional(
      'Foundation depth',
      'Depth of the foundation below local ground zero, provided by terrain-aware placement.',
      schema.number({ description: 'Buried support depth.', minimum: 0.2, maximum: 100, step: 0.05 }),
      0.2,
    ),
    floorCount: schema.field(
      'Floors',
      'Number of visible floors above the street.',
      schema.number({ description: 'Architectural story count.', minimum: 1, maximum: 60, step: 1 }),
    ),
    facadeColor: schema.field(
      'Facade color',
      'Main color of exterior wall and cladding materials.',
      schema.string('Hexadecimal facade color.'),
    ),
    accentColor: schema.field(
      'Accent color',
      'Secondary finish used for rooflines, portals, and architectural bands.',
      schema.string('Hexadecimal accent color.'),
    ),
  },
  'Common dimensions and material settings for a city building archetype.',
);

export type CityBuildingInput = import('../../../core/schema/schema').Infer<typeof CityBuildingInputSchema>;

export const CityBuildingPropertiesSchema = BaseObjectPropertiesSchema.extend(
  {
    architecturalType: schema.field(
      'Architectural type',
      'Building archetype used to construct the facade.',
      schema.string('Stable architectural style identifier.'),
    ),
    width: schema.field(
      'Width',
      'Building frontage width.',
      schema.number({ description: 'Building width.' }),
    ),
    depth: schema.field(
      'Depth',
      'Building footprint depth.',
      schema.number({ description: 'Building depth.' }),
    ),
    foundationDepth: schema.field(
      'Foundation depth',
      'Buried foundation depth.',
      schema.number({ description: 'Support depth.' }),
    ),
    floorCount: schema.field('Floors', 'Number of stories.', schema.number({ description: 'Story count.' })),
    height: schema.field(
      'Height',
      'Approximate total building height.',
      schema.number({ description: 'Building height.' }),
    ),
    facadeColor: schema.field('Facade color', 'Main exterior finish.', schema.string('Facade color.')),
  },
  'Inspectable dimensions and architectural identity.',
);

export const defaultCityBuildingInput: CityBuildingInput = {
  seed: 1,
  width: 18,
  depth: 16,
  floorCount: 8,
  facadeColor: '#b1b4ad',
  accentColor: '#465b63',
};
