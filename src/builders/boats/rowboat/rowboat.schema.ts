import { schema } from '../../../core/schema/schema';
import { BaseObjectPropertiesSchema } from '../../../core/schema/common';

export const RowboatBuilderInputSchema = schema.object(
  {
    seed: schema.field(
      'Seed',
      'Seed used for deterministic boat details.',
      schema.number({ description: 'Boat builder seed.', step: 1 }),
    ),
    length: schema.field(
      'Length',
      'Overall hull length in world units.',
      schema.number({ description: 'Boat length.', minimum: 2.5, maximum: 8, step: 0.1 }),
    ),
    width: schema.field(
      'Width',
      'Overall hull beam in world units.',
      schema.number({ description: 'Boat width.', minimum: 0.8, maximum: 2.5, step: 0.1 }),
    ),
    seatCount: schema.field(
      'Seats',
      'Number of cross benches installed in the boat.',
      schema.number({ description: 'Bench count.', minimum: 1, maximum: 5, step: 1 }),
    ),
    woodColor: schema.field(
      'Wood color',
      'Main rowboat finish color.',
      schema.string('Hexadecimal wood color.'),
    ),
  },
  'Parameters for building a standalone rowboat.',
);

export type RowboatBuilderInput = import('../../../core/schema/schema').Infer<
  typeof RowboatBuilderInputSchema
>;

export const RowboatPropertiesSchema = BaseObjectPropertiesSchema.extend(
  {
    length: schema.field('Length', 'Overall hull length.', schema.number({ description: 'Boat length.' })),
    width: schema.field('Width', 'Overall hull beam.', schema.number({ description: 'Boat width.' })),
    seatCount: schema.field(
      'Seats',
      'Installed cross benches.',
      schema.number({ description: 'Bench count.' }),
    ),
    woodColor: schema.field('Wood color', 'Main boat finish.', schema.string('Hexadecimal color.')),
  },
  'Inspectable rowboat properties.',
);

export const defaultRowboatInput: RowboatBuilderInput = {
  seed: 1,
  length: 4.2,
  width: 1.35,
  seatCount: 2,
  woodColor: '#9b6841',
};
