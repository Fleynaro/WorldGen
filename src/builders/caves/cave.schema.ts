import { BaseObjectPropertiesSchema, BuilderKind, ObjectKind } from '../../core/schema/common';
import { schema, type Infer } from '../../core/schema/schema';
import { WorldObject } from '../../core/world/world-object';

const integer = (description: string, minimum: number, maximum: number) =>
  schema.number({ description, minimum, maximum, step: 1 });

export const CaveSettingsSchema = schema.object(
  {
    enabled: schema.field('Enabled', 'Generate underground cave systems.', schema.boolean('Enable caves.')),
    count: schema.field(
      'Cave systems',
      'Maximum number of separate underground networks.',
      integer('Network count.', 1, 3),
    ),
    mazeSize: schema.field(
      'Maze size',
      'Number of chambers along each side of the underground graph.',
      integer('Graph width.', 3, 7),
    ),
    spacing: schema.field(
      'Chamber spacing',
      'Distance between adjacent chamber centers.',
      integer('World units.', 12, 18),
    ),
    depth: schema.field(
      'Depth',
      'Minimum depth of chambers beneath the local rock ceiling.',
      integer('World units.', 12, 30),
    ),
    loopDensity: schema.field(
      'Loop density',
      'Probability of adding a shortcut to the connected maze.',
      schema.number({ description: 'Shortcut probability.', minimum: 0, maximum: 0.65, step: 0.05 }),
    ),
    dungeonBuilderId: schema.field(
      'Dungeon builder',
      'Registered builder used for the rooms of an optional dungeon district.',
      schema.builderReference({
        description: 'An underground dungeon interior builder.',
        builderType: BuilderKind.Structure,
        outputType: ObjectKind.Dungeon,
      }),
    ),
    dungeon: schema.field(
      'Dungeon ruins',
      'Add a connected constructed district inside each cave network.',
      schema.boolean('Enable dungeon ruins.'),
    ),
  },
  'Seeded underground generation settings.',
);

export const CaveInputSchema = CaveSettingsSchema.extend(
  {
    landscape: schema.field(
      'Landscape',
      'Existing landscape whose terrain receives the cave openings.',
      schema.instance(WorldObject, 'A generated landscape object.'),
    ),
    seed: schema.field(
      'Seed',
      'Seed for the cave topology and geometry.',
      schema.number({ description: 'Integer seed.', step: 1 }),
    ),
  },
  'Cave generation on an existing landscape.',
);

export type CaveSettings = Infer<typeof CaveSettingsSchema>;
export type CaveInput = Infer<typeof CaveInputSchema>;

export const defaultCaveSettings: CaveSettings = {
  enabled: true,
  count: 2,
  mazeSize: 5,
  spacing: 14,
  depth: 12,
  loopDensity: 0.22,
  dungeonBuilderId: 'caves.dungeon',
  dungeon: true,
};

export const CavePropertiesSchema = BaseObjectPropertiesSchema.extend(
  {
    systemCount: schema.field(
      'Systems',
      'Number of placed cave systems.',
      schema.number({ description: 'Actual number of networks.' }),
    ),
    chamberCount: schema.field(
      'Chambers',
      'Total number of connected chamber nodes.',
      schema.number({ description: 'Chamber count.' }),
    ),
    passageCount: schema.field(
      'Passages',
      'Total number of graph edges.',
      schema.number({ description: 'Passage count.' }),
    ),
  },
  'Inspectable underground topology.',
);

export const DungeonInputSchema = schema.object(
  {
    seed: schema.field(
      'Seed',
      'Seed for masonry and relic details.',
      schema.number({ description: 'Integer seed.', step: 1 }),
    ),
    size: schema.field(
      'Size',
      'Width of the ruin within the cave chamber.',
      schema.number({ description: 'World units.', minimum: 3, maximum: 7, step: 0.25 }),
    ),
    variant: schema.optional(
      'Room type',
      'Architectural purpose of the underground room.',
      schema.enum(['shrine', 'hall', 'crypt'] as const, 'Dungeon room function.'),
      'shrine',
    ),
  },
  'A compact constructed ruin intended for a large cave chamber.',
);
export type DungeonInput = Infer<typeof DungeonInputSchema>;
export const defaultDungeonInput: DungeonInput = { seed: 1987, size: 5, variant: 'shrine' };
