import { schema } from '../../../core/schema/schema';
import { BaseObjectPropertiesSchema } from '../../../core/schema/common';

export const ChairBuilderInputSchema = schema.object(
  {
    seed: schema.field(
      'Seed',
      'Seed recorded for this chair build.',
      schema.number({ description: 'Chair builder seed.', step: 1 }),
    ),
    width: schema.field(
      'Width',
      'Chair width at the seat.',
      schema.number({ description: 'Seat width.', minimum: 0.45, maximum: 1.4, step: 0.05 }),
    ),
    depth: schema.field(
      'Depth',
      'Chair depth at the seat.',
      schema.number({ description: 'Seat depth.', minimum: 0.45, maximum: 1.4, step: 0.05 }),
    ),
    height: schema.field(
      'Height',
      'Total chair height including the back.',
      schema.number({ description: 'Chair height.', minimum: 0.7, maximum: 1.8, step: 0.05 }),
    ),
    woodColor: schema.field('Wood color', 'Chair frame finish.', schema.string('Hexadecimal wood color.')),
    cushionColor: schema.field(
      'Cushion color',
      'Chair seat cushion finish.',
      schema.string('Hexadecimal fabric color.'),
    ),
  },
  'Parameters for building a standalone chair.',
);
export type ChairBuilderInput = import('../../../core/schema/schema').Infer<typeof ChairBuilderInputSchema>;
export const ChairPropertiesSchema = BaseObjectPropertiesSchema.extend(
  {
    width: schema.field('Width', 'Seat width.', schema.number({ description: 'Seat width.' })),
    depth: schema.field('Depth', 'Seat depth.', schema.number({ description: 'Seat depth.' })),
    height: schema.field('Height', 'Total chair height.', schema.number({ description: 'Chair height.' })),
    woodColor: schema.field('Wood color', 'Chair frame color.', schema.string('Hex color.')),
    cushionColor: schema.field('Cushion color', 'Seat cushion color.', schema.string('Hex color.')),
  },
  'Inspectable chair properties.',
);
export const defaultChairInput: ChairBuilderInput = {
  seed: 1,
  width: 0.65,
  depth: 0.68,
  height: 1.05,
  woodColor: '#77583d',
  cushionColor: '#9b7655',
};
