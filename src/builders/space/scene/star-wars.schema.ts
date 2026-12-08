import { BaseBuilderMetadataSchema, BuilderKind, ObjectKind } from '../../../core/schema/common';
import { schema, type Infer } from '../../../core/schema/schema';
import { setting } from '../space-common';

export const StarWarsSpaceInputSchema = BaseBuilderMetadataSchema.extend(
  {
    endorRadius: setting(
      'Endor radius',
      'Forest moon radius in compressed cinematic scene units.',
      100,
      400,
      10,
      260,
    ),
    stationRadius: setting(
      'Station radius',
      'Death Star radius in compressed cinematic scene units.',
      50,
      150,
      5,
      110,
    ),
    shipLength: setting('Ship length', 'Imperial Star Destroyer length in scene units.', 30, 120, 5, 85),
    starfieldBuilderId: schema.optional(
      'Starfield builder',
      'Builder that creates the distant celestial background.',
      schema.builderReference({
        description: 'Deep-space environment builder.',
        builderType: BuilderKind.Environment,
        outputType: ObjectKind.Starfield,
      }),
      'space.starfield',
    ),
    planetBuilderId: schema.optional(
      'Planet builder',
      'Builder that creates the forest moon.',
      schema.builderReference({
        description: 'Planet builder.',
        builderType: BuilderKind.Environment,
        outputType: ObjectKind.Planet,
      }),
      'space.planet.endor',
    ),
    stationBuilderId: schema.optional(
      'Station builder',
      'Builder that creates the orbital battle station.',
      schema.builderReference({
        description: 'Space station builder.',
        builderType: BuilderKind.Structure,
        outputType: ObjectKind.SpaceStation,
      }),
      'space.station.death-star',
    ),
    shipBuilderId: schema.optional(
      'Spacecraft builder',
      'Builder that creates the Imperial capital ship.',
      schema.builderReference({
        description: 'Spacecraft builder.',
        builderType: BuilderKind.Structure,
        outputType: ObjectKind.Spacecraft,
      }),
      'space.ship.star-destroyer',
    ),
  },
  'Cinematic space composition with replaceable registered builders.',
);
export type StarWarsSpaceInput = Infer<typeof StarWarsSpaceInputSchema>;
export const defaultStarWarsSpaceInput: StarWarsSpaceInput = {
  seed: 1987,
  endorRadius: 260,
  stationRadius: 110,
  shipLength: 85,
  starfieldBuilderId: 'space.starfield',
  planetBuilderId: 'space.planet.endor',
  stationBuilderId: 'space.station.death-star',
  shipBuilderId: 'space.ship.star-destroyer',
};
