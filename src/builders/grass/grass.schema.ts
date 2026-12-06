import { schema } from '../../core/schema/schema';
import { WorldObject } from '../../core/world/world-object';

export const GrassSettingsSchema = schema.object(
  {
    enabled: schema.field(
      'Enabled',
      'Scatter grass after forest, trail, and building placement.',
      schema.boolean('Whether grass is generated.'),
    ),
    density: schema.field(
      'Grass density',
      'Number of grass clusters per eligible area.',
      schema.number({ description: 'Grass instance density.', minimum: 0, maximum: 1, step: 0.05 }),
    ),
    bladeHeight: schema.field(
      'Blade height',
      'Average height of the grass blades.',
      schema.number({
        description: 'Grass blade height in world units.',
        minimum: 0.15,
        maximum: 2.5,
        step: 0.05,
      }),
    ),
    clumpSize: schema.field(
      'Clump size',
      'Radius of each small grass cluster.',
      schema.number({ description: 'Grass clump radius.', minimum: 0.25, maximum: 3, step: 0.1 }),
    ),
    meadowColor: schema.field(
      'Meadow color',
      'Base color of grass in open areas.',
      schema.string('A CSS-compatible hexadecimal color.'),
    ),
    forestColor: schema.field(
      'Forest color',
      'Base color of grass under forest canopies.',
      schema.string('A CSS-compatible hexadecimal color.'),
    ),
    flowerDensity: schema.field(
      'Wildflowers',
      'Chance that a grass clump includes a small flower accent.',
      schema.number({ description: 'Wildflower chance per clump.', minimum: 0, maximum: 1, step: 0.05 }),
    ),
    keepClearOfPaths: schema.field(
      'Keep paths clear',
      'Avoid placing grass over trail and river anchors.',
      schema.boolean('Whether anchor exclusion is applied.'),
    ),
  },
  'Configuration for biome-aware meadow and forest-floor grass.',
);

export const GrassBuilderInputSchema = schema.object(
  {
    landscape: schema.field(
      'Landscape',
      'Composed landscape inspected for terrain and exclusion anchors.',
      schema.instance(WorldObject, 'A generated landscape object.'),
    ),
    seed: schema.field(
      'Seed',
      'Seed offset used for grass placement.',
      schema.number({ description: 'Grass distribution seed.', step: 1 }),
    ),
    ...GrassSettingsSchema.fields,
  },
  'Input for distributing grass across eligible landscape regions.',
);

export type GrassSettings = import('../../core/schema/schema').Infer<typeof GrassSettingsSchema>;
export type GrassBuilderInput = import('../../core/schema/schema').Infer<typeof GrassBuilderInputSchema>;
export const defaultGrassSettings: GrassSettings = {
  enabled: true,
  density: 0.9,
  bladeHeight: 0.9,
  clumpSize: 0.95,
  meadowColor: '#9da96a',
  forestColor: '#637f54',
  flowerDensity: 0.04,
  keepClearOfPaths: true,
};
