import { schema } from '../../../core/schema/schema';
import { BaseObjectPropertiesSchema } from '../../../core/schema/common';

export const CabinetBuilderInputSchema = schema.object(
  {
    seed: schema.field(
      'Seed',
      'Seed recorded for this cabinet build.',
      schema.number({ description: 'Cabinet builder seed.', step: 1 }),
    ),
    width: schema.field(
      'Width',
      'Cabinet width along its front face.',
      schema.number({ description: 'Cabinet width.', minimum: 0.6, maximum: 3.2, step: 0.1 }),
    ),
    depth: schema.field(
      'Depth',
      'Cabinet depth from front to back.',
      schema.number({ description: 'Cabinet depth.', minimum: 0.35, maximum: 1.5, step: 0.05 }),
    ),
    height: schema.field(
      'Height',
      'Cabinet body height.',
      schema.number({ description: 'Cabinet height.', minimum: 0.7, maximum: 2.8, step: 0.1 }),
    ),
    doorCount: schema.field(
      'Doors',
      'Number of front doors.',
      schema.number({ description: 'Cabinet door count.', minimum: 1, maximum: 4, step: 1 }),
    ),
    woodColor: schema.field(
      'Wood color',
      'Cabinet body and door finish.',
      schema.string('Hexadecimal wood color.'),
    ),
  },
  'Parameters for building a standalone storage cabinet.',
);
export type CabinetBuilderInput = import('../../../core/schema/schema').Infer<
  typeof CabinetBuilderInputSchema
>;
export const CabinetPropertiesSchema = BaseObjectPropertiesSchema.extend(
  {
    width: schema.field('Width', 'Cabinet width.', schema.number({ description: 'Cabinet width.' })),
    depth: schema.field('Depth', 'Cabinet depth.', schema.number({ description: 'Cabinet depth.' })),
    height: schema.field('Height', 'Cabinet height.', schema.number({ description: 'Cabinet height.' })),
    doorCount: schema.field('Doors', 'Front door count.', schema.number({ description: 'Door count.' })),
    woodColor: schema.field('Wood color', 'Cabinet finish.', schema.string('Hex color.')),
  },
  'Inspectable cabinet properties.',
);
export const defaultCabinetInput: CabinetBuilderInput = {
  seed: 1,
  width: 1.3,
  depth: 0.65,
  height: 1.8,
  doorCount: 2,
  woodColor: '#755338',
};
