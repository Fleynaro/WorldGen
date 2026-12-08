import { schema } from '../../core/schema/schema';
import { BaseObjectPropertiesSchema, SeasonSchema } from '../../core/schema/common';

export const LandscapeInputSchema = schema.object(
  {
    streaming: schema.optional(
      'Streaming coordinates',
      'Internal world-space origin and seed for deterministic neighboring terrain.',
      schema.object(
        {
          originX: schema.field('Origin X', 'Chunk center in world space.', schema.number({ description: 'X coordinate.' })),
          originZ: schema.field('Origin Z', 'Chunk center in world space.', schema.number({ description: 'Z coordinate.' })),
          worldSeed: schema.field('World seed', 'Shared geography seed.', schema.number({ description: 'World seed.' })),
        },
        'Shared geography coordinates for a streamed landscape tile.',
      ),
    ),
    seed: schema.field(
      'Seed',
      'Seed used to produce repeatable terrain and biome placement.',
      schema.number({ description: 'The deterministic world seed.', step: 1 }),
    ),
    width: schema.field(
      'World width',
      'Width of the square terrain in world units.',
      schema.number({ description: 'Terrain width in world units.', minimum: 180, maximum: 900, step: 10 }),
    ),
    terrainResolution: schema.field(
      'Terrain resolution',
      'Number of terrain subdivisions per side.',
      schema.number({
        description: 'Higher values create more terrain detail and vertices.',
        minimum: 48,
        maximum: 220,
        step: 8,
      }),
    ),
    season: schema.field('Season', 'Seasonal palette and environment mood.', SeasonSchema),
    mountainHeight: schema.field(
      'Mountain height',
      'Maximum height added to generated mountain ranges.',
      schema.number({
        description: 'Maximum mountain elevation in world units.',
        minimum: 4,
        maximum: 48,
        step: 1,
      }),
    ),
    mountainCount: schema.field(
      'Mountain ranges',
      'Number of mountain regions generated around the world.',
      schema.number({ description: 'Count of mountain zones.', minimum: 1, maximum: 8, step: 1 }),
    ),
    clearingCount: schema.field(
      'Clearings',
      'Number of open, mostly flat regions available for buildings and gathering.',
      schema.number({ description: 'Count of clearing anchors.', minimum: 1, maximum: 10, step: 1 }),
    ),
    riverCount: schema.field(
      'Rivers',
      'Number of meandering water channels cut into the landscape.',
      schema.number({ description: 'Count of river paths.', minimum: 0, maximum: 4, step: 1 }),
    ),
    riverWidth: schema.field(
      'River width',
      'Approximate river width in world units.',
      schema.number({ description: 'River channel width.', minimum: 3, maximum: 22, step: 0.5 }),
    ),
    hillAmplitude: schema.field(
      'Rolling hills',
      'Strength of small-scale rolling terrain variation.',
      schema.number({ description: 'Hill amplitude in world units.', minimum: 0, maximum: 15, step: 0.5 }),
    ),
    detailAmplitude: schema.field(
      'Surface detail',
      'Strength of high-frequency ground variation.',
      schema.number({ description: 'Fine surface variation amplitude.', minimum: 0, maximum: 4, step: 0.1 }),
    ),
    snowLine: schema.field(
      'Snow line',
      'Elevation where the seasonal terrain palette begins showing snow.',
      schema.number({
        description: 'Snow transition elevation in world units.',
        minimum: 5,
        maximum: 60,
        step: 1,
      }),
    ),
  },
  'Parameters for generating a terrain-only landscape with rivers, mountains, and clearing anchors.',
);

export type LandscapeInput = import('../../core/schema/schema').Infer<typeof LandscapeInputSchema>;

export const LandscapePropertiesSchema = BaseObjectPropertiesSchema.extend(
  {
    seed: schema.field(
      'Seed',
      'Seed used to build this landscape.',
      schema.number({ description: 'The landscape seed.', step: 1 }),
    ),
    season: schema.field('Season', 'Active seasonal material palette.', SeasonSchema),
    width: schema.field(
      'World width',
      'Terrain width in world units.',
      schema.number({ description: 'Terrain width.' }),
    ),
    terrainResolution: schema.field(
      'Resolution',
      'Terrain subdivisions per side.',
      schema.number({ description: 'Terrain grid resolution.' }),
    ),
    mountainCount: schema.field(
      'Mountain regions',
      'Number of generated mountain regions.',
      schema.number({ description: 'Mountain region count.' }),
    ),
    clearingCount: schema.field(
      'Clearings',
      'Number of open clearing regions.',
      schema.number({ description: 'Clearing count.' }),
    ),
    riverCount: schema.field(
      'Rivers',
      'Number of river paths.',
      schema.number({ description: 'River count.' }),
    ),
    mountainHeight: schema.field(
      'Mountain height',
      'Maximum generated mountain elevation.',
      schema.number({ description: 'Mountain height.' }),
    ),
    hillAmplitude: schema.field(
      'Hill amplitude',
      'Strength of rolling terrain.',
      schema.number({ description: 'Rolling hill amplitude.' }),
    ),
    detailAmplitude: schema.field(
      'Surface detail',
      'Fine terrain displacement amplitude.',
      schema.number({ description: 'Surface detail amplitude.' }),
    ),
    snowLine: schema.field(
      'Snow line',
      'Elevation of the seasonal snow transition.',
      schema.number({ description: 'Snow line elevation.' }),
    ),
  },
  'Inspectable landscape properties.',
);

export const defaultLandscapeInput: LandscapeInput = {
  seed: 1987,
  width: 640,
  terrainResolution: 128,
  season: 'summer',
  mountainHeight: 24,
  mountainCount: 3,
  clearingCount: 4,
  riverCount: 1,
  riverWidth: 18,
  hillAmplitude: 5,
  detailAmplitude: 0.9,
  snowLine: 30,
};
