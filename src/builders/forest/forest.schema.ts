import { schema } from '../../core/schema/schema';
import { WorldObject } from '../../core/world/world-object';

export const ForestSettingsSchema = schema.object(
  {
    enabled: schema.field(
      'Enabled',
      'Add a forest after trails have been placed.',
      schema.boolean('Whether forest generation is enabled.'),
    ),
    treeCount: schema.field(
      'Tree count',
      'Target number of trees distributed throughout suitable forest zones.',
      schema.number({ description: 'Maximum number of forest trees.', minimum: 20, maximum: 1200, step: 20 }),
    ),
    species: schema.field(
      'Species mix',
      'Primary tree style used by the forest.',
      schema.enum(['pine', 'mixed', 'birch'] as const, 'The forest species palette.'),
    ),
    treeHeight: schema.field(
      'Tree height',
      'Average tree height in world units.',
      schema.number({ description: 'Average generated tree height.', minimum: 4, maximum: 24, step: 0.5 }),
    ),
    heightVariation: schema.field(
      'Height variation',
      'Variation around the average tree height.',
      schema.number({ description: 'Randomized tree height spread.', minimum: 0, maximum: 0.65, step: 0.05 }),
    ),
    trunkThickness: schema.field(
      'Trunk thickness',
      'Base trunk radius in world units.',
      schema.number({ description: 'Radius of tree trunks.', minimum: 0.12, maximum: 1.25, step: 0.05 }),
    ),
    canopyDensity: schema.field(
      'Canopy density',
      'Amount of foliage volume on each tree.',
      schema.number({ description: 'Canopy fullness multiplier.', minimum: 0.2, maximum: 2, step: 0.05 }),
    ),
    branchDensity: schema.field(
      'Branch density',
      'Number of branch tiers represented in each tree crown.',
      schema.number({ description: 'Branch tier density.', minimum: 2, maximum: 10, step: 1 }),
    ),
    minimumSpacing: schema.field(
      'Tree spacing',
      'Minimum center-to-center distance between trees.',
      schema.number({ description: 'Minimum tree spacing.', minimum: 2, maximum: 20, step: 0.5 }),
    ),
    clearingRadius: schema.field(
      'Clearing distance',
      'Minimum distance from paths, rivers, and clearing centers.',
      schema.number({ description: 'Exclusion radius near open areas.', minimum: 1, maximum: 22, step: 0.5 }),
    ),
    maximumSlope: schema.field(
      'Maximum slope',
      'Steepest terrain slope that can support trees.',
      schema.number({
        description: 'Slope limit measured as a normalized gradient.',
        minimum: 0.1,
        maximum: 1.8,
        step: 0.05,
      }),
    ),
  },
  'Configuration for a forest builder that reads terrain elevation and placement anchors.',
);

export const ForestBuilderInputSchema = schema.object(
  {
    landscape: schema.field(
      'Landscape',
      'Existing terrain object that receives the forest.',
      schema.instance(WorldObject, 'A generated landscape object.'),
    ),
    seed: schema.field(
      'Seed',
      'Seed offset used to select repeatable tree positions.',
      schema.number({ description: 'Forest distribution seed.', step: 1 }),
    ),
    ...ForestSettingsSchema.fields,
  },
  'Input for placing a forest onto an existing landscape.',
);

export type ForestSettings = import('../../core/schema/schema').Infer<typeof ForestSettingsSchema>;
export type ForestBuilderInput = import('../../core/schema/schema').Infer<typeof ForestBuilderInputSchema>;
export const defaultForestSettings: ForestSettings = {
  enabled: true,
  treeCount: 430,
  species: 'mixed',
  treeHeight: 11,
  heightVariation: 0.32,
  trunkThickness: 0.38,
  canopyDensity: 1,
  branchDensity: 5,
  minimumSpacing: 7,
  clearingRadius: 9,
  maximumSlope: 1.15,
};
