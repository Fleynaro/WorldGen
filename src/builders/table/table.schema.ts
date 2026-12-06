import { schema } from '../../core/schema/schema';
import { BaseObjectPropertiesSchema } from '../../core/schema/common';

export const TableBuilderInputSchema = schema.object(
  {
    seed: schema.field(
      'Seed',
      'Seed for small material variation.',
      schema.number({ description: 'The table builder seed.', step: 1 }),
    ),
    width: schema.field(
      'Width',
      'Tabletop width in world units.',
      schema.number({ description: 'Table width.', minimum: 0.7, maximum: 5, step: 0.1 }),
    ),
    depth: schema.field(
      'Depth',
      'Tabletop depth in world units.',
      schema.number({ description: 'Table depth.', minimum: 0.5, maximum: 4, step: 0.1 }),
    ),
    height: schema.field(
      'Height',
      'Finished table height in world units.',
      schema.number({ description: 'Table height.', minimum: 0.5, maximum: 2, step: 0.05 }),
    ),
    topThickness: schema.field(
      'Top thickness',
      'Thickness of the tabletop slab.',
      schema.number({ description: 'Tabletop thickness.', minimum: 0.04, maximum: 0.4, step: 0.01 }),
    ),
    legThickness: schema.field(
      'Leg thickness',
      'Width and depth of each table leg.',
      schema.number({ description: 'Table leg thickness.', minimum: 0.04, maximum: 0.3, step: 0.01 }),
    ),
    material: schema.field(
      'Wood finish',
      'Finish used for the tabletop and legs.',
      schema.enum(['oak', 'walnut', 'pine'] as const, 'The table wood species.'),
    ),
  },
  'Parameters for a standalone wooden table with a tabletop placement anchor.',
);

export type TableBuilderInput = import('../../core/schema/schema').Infer<typeof TableBuilderInputSchema>;

export const TablePropertiesSchema = BaseObjectPropertiesSchema.extend(
  {
    width: schema.field('Width', 'Tabletop width.', schema.number({ description: 'Table width.' })),
    depth: schema.field('Depth', 'Tabletop depth.', schema.number({ description: 'Table depth.' })),
    height: schema.field('Height', 'Finished table height.', schema.number({ description: 'Table height.' })),
    material: schema.field(
      'Wood finish',
      'Selected wood finish.',
      schema.string('The wood finish identifier.'),
    ),
  },
  'Inspectable table properties.',
);

export const defaultTableInput: TableBuilderInput = {
  seed: 1,
  width: 1.8,
  depth: 1.1,
  height: 0.78,
  topThickness: 0.12,
  legThickness: 0.09,
  material: 'oak',
};
