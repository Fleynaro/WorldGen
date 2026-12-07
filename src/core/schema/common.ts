import { schema } from './schema';

export const ObjectKind = {
  Landscape: 'landscape',
  Tree: 'tree',
  Forest: 'forest',
  Trail: 'trail',
  Grass: 'grass',
  House: 'house',
  Table: 'table',
  Chair: 'chair',
  Bed: 'bed',
  Cabinet: 'cabinet',
  FurnitureLayout: 'furniture-layout',
  Boat: 'boat',
  BoatFleet: 'boat-fleet',
  Cart: 'cart',
  CartFleet: 'cart-fleet',
  Bridge: 'bridge',
  City: 'city',
  CityRoads: 'city-roads',
  CityBuilding: 'city-building',
  CityBuildings: 'city-buildings',
  CityInfrastructure: 'city-infrastructure',
  Cave: 'cave',
  Dungeon: 'dungeon',
  Rock: 'rock',
  Sky: 'sky',
  Clouds: 'clouds',
  Starfield: 'starfield',
  Planet: 'planet',
  SpaceStation: 'space-station',
  Spacecraft: 'spacecraft',
  SpaceScene: 'space-scene',
  Custom: 'custom',
} as const;
export type ObjectKind = (typeof ObjectKind)[keyof typeof ObjectKind];
export const ObjectKindSchema = schema.enum(
  [
    'landscape',
    'tree',
    'forest',
    'trail',
    'grass',
    'house',
    'table',
    'chair',
    'bed',
    'cabinet',
    'furniture-layout',
    'boat',
    'boat-fleet',
    'cart',
    'cart-fleet',
    'bridge',
    'city',
    'city-roads',
    'city-building',
    'city-buildings',
    'city-infrastructure',
    'cave',
    'dungeon',
    'rock',
    'sky',
    'clouds',
    'starfield',
    'planet',
    'space-station',
    'spacecraft',
    'space-scene',
    'custom',
  ] as const,
  'Known generated world object types.',
);

export const BuilderKind = {
  Landscape: 'landscape',
  Trail: 'trail',
  Vegetation: 'vegetation',
  Structure: 'structure',
  Placement: 'placement',
  Decoration: 'decoration',
  Environment: 'environment',
  City: 'city',
} as const;
export type BuilderKind = (typeof BuilderKind)[keyof typeof BuilderKind];
export const BuilderKindSchema = schema.enum(
  [
    'landscape',
    'trail',
    'vegetation',
    'structure',
    'placement',
    'decoration',
    'environment',
    'city',
  ] as const,
  'Known builder categories.',
);

export const SeasonSchema = schema.enum(
  ['spring', 'summer', 'autumn', 'winter'] as const,
  'The seasonal palette applied to terrain materials.',
);
export type Season = (typeof SeasonSchema.values)[number];

export const BaseObjectPropertiesSchema = schema.object(
  {
    displayName: schema.field(
      'Display name',
      'Human-readable name shown in the object inspector.',
      schema.string('The object display name.'),
    ),
    description: schema.field(
      'Description',
      'English description of the generated object.',
      schema.string('The object description.'),
    ),
  },
  'Common properties shared by generated world objects.',
);

export const BaseBuilderMetadataSchema = schema.object(
  {
    seed: schema.field(
      'Seed',
      'Deterministic seed used by this builder invocation.',
      schema.number({ description: 'A deterministic integer seed.', step: 1 }),
    ),
  },
  'Common deterministic builder metadata.',
);
