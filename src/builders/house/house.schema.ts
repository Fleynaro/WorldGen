import { schema } from '../../core/schema/schema';
import { BaseObjectPropertiesSchema } from '../../core/schema/common';
import {
  InteriorLayoutSettingsSchema,
  defaultInteriorLayout,
} from '../interior-layout/interior-layout.schema';

export const HouseBuilderInputSchema = schema.object(
  {
    seed: schema.field(
      'Seed',
      'Seed for repeatable structural details and material variation.',
      schema.number({ description: 'The house builder seed.', step: 1 }),
    ),
    width: schema.field(
      'Building width',
      'Exterior width of the house shell.',
      schema.number({ description: 'House width in world units.', minimum: 6, maximum: 24, step: 0.5 }),
    ),
    depth: schema.field(
      'Building depth',
      'Exterior depth of the house shell.',
      schema.number({ description: 'House depth in world units.', minimum: 6, maximum: 22, step: 0.5 }),
    ),
    foundationDepth: schema.optional(
      'Foundation depth',
      'Vertical extension below the house datum. Placement builders can increase it to reach sloping ground.',
      schema.number({
        description: 'Foundation depth below local zero.',
        minimum: 0.17,
        maximum: 100,
        step: 0.05,
      }),
      0.17,
    ),
    wallHeight: schema.field(
      'Wall height',
      'Height from floor to the roof eaves.',
      schema.number({ description: 'Wall height in world units.', minimum: 2.5, maximum: 8, step: 0.25 }),
    ),
    wallThickness: schema.field(
      'Wall thickness',
      'Thickness of the structural wall surfaces.',
      schema.number({ description: 'Wall thickness.', minimum: 0.12, maximum: 0.65, step: 0.02 }),
    ),
    roofRise: schema.field(
      'Roof rise',
      'Vertical rise from the eaves to the roof ridge.',
      schema.number({ description: 'Gable roof rise.', minimum: 1, maximum: 7, step: 0.25 }),
    ),
    roofOverhang: schema.field(
      'Roof overhang',
      'Horizontal extension of the roof beyond the exterior walls.',
      schema.number({ description: 'Roof overhang.', minimum: 0.1, maximum: 1.5, step: 0.05 }),
    ),
    doorWidth: schema.field(
      'Door width',
      'Width of the animated front door.',
      schema.number({ description: 'Door width.', minimum: 0.7, maximum: 2, step: 0.05 }),
    ),
    doorHeight: schema.field(
      'Door height',
      'Height of the animated front door.',
      schema.number({ description: 'Door height.', minimum: 1.7, maximum: 3.2, step: 0.05 }),
    ),
    windowCount: schema.field(
      'Window count',
      'Number of windows distributed across the long walls.',
      schema.number({ description: 'Number of windows per long wall.', minimum: 1, maximum: 6, step: 1 }),
    ),
    windowWidth: schema.field(
      'Window width',
      'Width of each framed window opening.',
      schema.number({ description: 'Window width.', minimum: 0.6, maximum: 2.5, step: 0.05 }),
    ),
    windowHeight: schema.field(
      'Window height',
      'Height of each framed window opening.',
      schema.number({ description: 'Window height.', minimum: 0.6, maximum: 2.5, step: 0.05 }),
    ),
    wallColor: schema.field(
      'Wall color',
      'Primary exterior wall color.',
      schema.string('Hexadecimal wall color.'),
    ),
    roofColor: schema.field(
      'Roof color',
      'Primary roof material color.',
      schema.string('Hexadecimal roof color.'),
    ),
    floorColor: schema.field(
      'Floor color',
      'Interior floor material color.',
      schema.string('Hexadecimal floor color.'),
    ),
    interiorLayout: schema.optional(
      'Interior layout',
      'Optional replacement for the default furniture layout builder.',
      InteriorLayoutSettingsSchema,
      defaultInteriorLayout,
    ),
  },
  'Parameters for a standalone house structure with interior, wall, window, door, and portal anchors.',
);

export type HouseBuilderInput = import('../../core/schema/schema').Infer<typeof HouseBuilderInputSchema>;

export const HousePropertiesSchema = BaseObjectPropertiesSchema.extend(
  {
    width: schema.field('Width', 'Exterior house width.', schema.number({ description: 'House width.' })),
    depth: schema.field('Depth', 'Exterior house depth.', schema.number({ description: 'House depth.' })),
    foundationDepth: schema.field(
      'Foundation depth',
      'Depth of the foundation below the house datum.',
      schema.number({ description: 'Foundation depth in world units.' }),
    ),
    wallHeight: schema.field(
      'Wall height',
      'Wall height below the roof eaves.',
      schema.number({ description: 'Wall height.' }),
    ),
    doorOpen: schema.field(
      'Door opening',
      'Normalized front-door opening amount from closed (0) to open (1).',
      schema.number({ description: 'Normalized door opening.', minimum: 0, maximum: 1, step: 0.01 }),
    ),
    windowCount: schema.field(
      'Windows',
      'Generated windows on each long wall.',
      schema.number({ description: 'Window count per side.' }),
    ),
    wallColor: schema.field(
      'Wall color',
      'Exterior wall material color.',
      schema.string('Hexadecimal wall color.'),
    ),
    roofColor: schema.field('Roof color', 'Roof material color.', schema.string('Hexadecimal roof color.')),
  },
  'Inspectable house properties.',
);

export const defaultHouseInput: HouseBuilderInput = {
  seed: 1,
  width: 12,
  depth: 10,
  foundationDepth: 0.17,
  wallHeight: 4,
  wallThickness: 0.3,
  roofRise: 3.2,
  roofOverhang: 0.65,
  doorWidth: 1.2,
  doorHeight: 2.4,
  windowCount: 2,
  windowWidth: 1.35,
  windowHeight: 1.4,
  wallColor: '#a87952',
  roofColor: '#535d58',
  floorColor: '#ab8e69',
  interiorLayout: defaultInteriorLayout,
};
