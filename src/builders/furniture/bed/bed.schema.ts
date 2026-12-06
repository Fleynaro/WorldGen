import { schema } from '../../../core/schema/schema';
import { BaseObjectPropertiesSchema } from '../../../core/schema/common';

export const BedBuilderInputSchema = schema.object(
  {
    seed: schema.field(
      'Seed',
      'Seed recorded for this bed build.',
      schema.number({ description: 'Bed builder seed.', step: 1 }),
    ),
    width: schema.field(
      'Width',
      'Bed width across the sleeping surface.',
      schema.number({ description: 'Bed width.', minimum: 0.8, maximum: 3.2, step: 0.1 }),
    ),
    length: schema.field(
      'Length',
      'Bed length along the sleeping surface.',
      schema.number({ description: 'Bed length.', minimum: 1.6, maximum: 4.5, step: 0.1 }),
    ),
    height: schema.field(
      'Height',
      'Top of the mattress above the floor.',
      schema.number({ description: 'Bed height.', minimum: 0.25, maximum: 1.2, step: 0.05 }),
    ),
    woodColor: schema.field('Wood color', 'Bed frame finish.', schema.string('Hexadecimal wood color.')),
    linenColor: schema.field(
      'Linen color',
      'Mattress and linen finish.',
      schema.string('Hexadecimal fabric color.'),
    ),
  },
  'Parameters for building a standalone bed.',
);
export type BedBuilderInput = import('../../../core/schema/schema').Infer<typeof BedBuilderInputSchema>;
export const BedPropertiesSchema = BaseObjectPropertiesSchema.extend(
  {
    width: schema.field('Width', 'Sleeping-surface width.', schema.number({ description: 'Bed width.' })),
    length: schema.field('Length', 'Sleeping-surface length.', schema.number({ description: 'Bed length.' })),
    height: schema.field(
      'Height',
      'Mattress height above the floor.',
      schema.number({ description: 'Bed height.' }),
    ),
    woodColor: schema.field('Wood color', 'Frame finish.', schema.string('Hex color.')),
    linenColor: schema.field('Linen color', 'Mattress and bedding finish.', schema.string('Hex color.')),
  },
  'Inspectable bed properties.',
);
export const defaultBedInput: BedBuilderInput = {
  seed: 1,
  width: 2,
  length: 3.2,
  height: 0.55,
  woodColor: '#725138',
  linenColor: '#c8c2a7',
};
