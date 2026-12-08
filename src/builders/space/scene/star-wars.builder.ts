import { BuilderKind, ObjectKind } from '../../../core/schema/common';
import { defineBuilder } from '../../../core/builders/builder-registry';
import { spaceObject } from '../space-common';
import { StarWarsSpaceInputSchema, type StarWarsSpaceInput } from './star-wars.schema';

export const starWarsSpaceBuilder = defineBuilder<
  StarWarsSpaceInput,
  import('../../../core/world/world-object').WorldObject
>({
  id: 'world.star-wars-space',
  name: 'Star Wars orbital scene',
  description: 'A cinematic flyable scene featuring Endor, the Death Star and an Imperial Star Destroyer.',
  builderType: BuilderKind.Environment,
  outputType: ObjectKind.SpaceScene,
  inputSchema: StarWarsSpaceInputSchema,
  preview: {
    mode: 'on-demand',
    reason: 'This scene creates several detailed procedural objects and high-resolution textures.',
  },
  build(raw, context) {
    const input = StarWarsSpaceInputSchema.parse(raw, 'star-wars.input');
    const registry = context.registry;
    if (!registry) throw new Error('The space scene requires a builder registry.');
    const planetRadius = input.endorRadius ?? 260;
    const stationRadius = input.stationRadius ?? 110;
    const shipLength = input.shipLength ?? 85;
    const scale = Math.max(planetRadius / 260, stationRadius / 110, shipLength / 85, 1);
    const world = spaceObject(
      context,
      input.seed,
      'world.star-wars-space',
      ObjectKind.SpaceScene,
      'Star Wars: Endor Orbit',
      'Cinematic orbital encounter, with intentionally compressed astronomical distances.',
      1400 * scale,
    );
    const background = registry
      .resolve({
        id: input.starfieldBuilderId,
        builderType: BuilderKind.Environment,
        outputType: ObjectKind.Starfield,
      })
      .build({ seed: input.seed + 101 }, context.child('starfield'));
    const planet = registry
      .resolve({
        id: input.planetBuilderId,
        builderType: BuilderKind.Environment,
        outputType: ObjectKind.Planet,
      })
      .build({ seed: input.seed + 202, radius: planetRadius }, context.child('endor'));
    const station = registry
      .resolve({
        id: input.stationBuilderId,
        builderType: BuilderKind.Structure,
        outputType: ObjectKind.SpaceStation,
      })
      .build({ seed: input.seed + 303, radius: stationRadius }, context.child('death-star'));
    const ship = registry
      .resolve({
        id: input.shipBuilderId,
        builderType: BuilderKind.Structure,
        outputType: ObjectKind.Spacecraft,
      })
      .build({ seed: input.seed + 404, length: shipLength }, context.child('star-destroyer'));
    // Place the capital ship in the foreground and keep the two celestial bodies well separated.
    planet.position.set(-330 * scale, 30 * scale, -830 * scale);
    planet.rotation.set(0.12, -0.7, 0.12);
    station.position.set(245 * scale, 105 * scale, -595 * scale);
    station.rotation.set(0.04, -0.12, -0.13);
    ship.position.set(18 * scale, -35 * scale, -170 * scale);
    ship.rotation.set(0.02, -1.02, -0.11);
    world.add(background, planet, station, ship);
    world.userData.presentationCamera = {
      position: [0, 10 * scale, 55 * scale],
      target: [0, 0, -600 * scale],
    };
    return world;
  },
});
