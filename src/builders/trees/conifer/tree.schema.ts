import { schema } from '../../../core/schema/schema';
import { BaseObjectPropertiesSchema } from '../../../core/schema/common';

export const TreeBuilderInputSchema = schema.object(
  {
    seed: schema.field(
      'Seed',
      'Seed for deterministic branch and color variation.',
      schema.number({ description: 'The tree builder seed.', step: 1 }),
    ),
    species: schema.field(
      'Species',
      'Tree species profile used for geometry and foliage color.',
      schema.enum(['pine', 'spruce', 'birch'] as const, 'Tree species profile.'),
    ),
    height: schema.field(
      'Height',
      'Overall tree height in world units.',
      schema.number({ description: 'Tree height.', minimum: 3, maximum: 32, step: 0.25 }),
    ),
    trunkThickness: schema.field(
      'Trunk thickness',
      'Radius of the trunk at its base.',
      schema.number({ description: 'Base trunk radius.', minimum: 0.08, maximum: 1.5, step: 0.02 }),
    ),
    canopyDensity: schema.field(
      'Canopy density',
      'Multiplier controlling how full the tree canopy appears.',
      schema.number({ description: 'Canopy fullness.', minimum: 0.1, maximum: 2.5, step: 0.05 }),
    ),
    branchDensity: schema.field(
      'Branch density',
      'Number of layered branch tiers along the trunk.',
      schema.number({ description: 'Branch tier count.', minimum: 2, maximum: 12, step: 1 }),
    ),
    branchSpread: schema.field(
      'Branch spread',
      'Maximum branch radius as a fraction of tree height.',
      schema.number({ description: 'Normalized crown width.', minimum: 0.12, maximum: 0.55, step: 0.01 }),
    ),
    foliageColor: schema.field(
      'Foliage color',
      'Base foliage color for the tree.',
      schema.string('Hexadecimal foliage color.'),
    ),
    barkColor: schema.field(
      'Bark color',
      'Base color of the tree bark.',
      schema.string('Hexadecimal bark color.'),
    ),
  },
  'Parameters for a reusable, procedural tree object.',
);

export type TreeBuilderInput = import('../../../core/schema/schema').Infer<typeof TreeBuilderInputSchema>;

export const TreePropertiesSchema = BaseObjectPropertiesSchema.extend(
  {
    species: schema.field('Species', 'Tree species profile.', schema.string('The species identifier.')),
    height: schema.field('Height', 'Overall tree height.', schema.number({ description: 'Tree height.' })),
    trunkThickness: schema.field(
      'Trunk thickness',
      'Base trunk radius.',
      schema.number({ description: 'Trunk radius.' }),
    ),
    canopyDensity: schema.field(
      'Canopy density',
      'Canopy fullness multiplier.',
      schema.number({ description: 'Canopy density.' }),
    ),
    branchDensity: schema.field(
      'Branch density',
      'Number of branch tiers.',
      schema.number({ description: 'Branch tier count.' }),
    ),
    branchSpread: schema.field(
      'Branch spread',
      'Maximum crown radius as a fraction of tree height.',
      schema.number({ description: 'Normalized crown width.' }),
    ),
    foliageColor: schema.field(
      'Foliage color',
      'Base foliage color.',
      schema.string('Hexadecimal foliage color.'),
    ),
    barkColor: schema.field('Bark color', 'Base bark color.', schema.string('Hexadecimal bark color.')),
  },
  'Inspectable tree properties.',
);

export const defaultTreeInput: TreeBuilderInput = {
  seed: 1,
  species: 'pine',
  height: 11,
  trunkThickness: 0.38,
  canopyDensity: 1,
  branchDensity: 5,
  branchSpread: 0.31,
  foliageColor: '#597b55',
  barkColor: '#77583d',
};
