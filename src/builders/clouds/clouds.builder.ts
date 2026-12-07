import * as THREE from 'three';
import { BuilderKind, ObjectKind } from '../../core/schema/common';
import { createBuildContext, stableId } from '../../core/builders/build-context';
import { defineBuilder } from '../../core/builders/builder-registry';
import { schema } from '../../core/schema/schema';
import { WorldObject } from '../../core/world/world-object';

const inputSchema = schema.object(
  {
    seed: schema.field(
      'Seed',
      'Deterministic seed for cloud placement.',
      schema.number({ description: 'Cloud distribution seed.', step: 1 }),
    ),
    cloudCount: schema.field(
      'Cloud count',
      'Number of independently selectable cloud formations.',
      schema.number({ description: 'Cloud formation count.', minimum: 0, maximum: 80, step: 1 }),
    ),
    altitude: schema.field(
      'Altitude',
      'Base cloud altitude above sea level.',
      schema.number({ description: 'Cloud height in world units.', minimum: 30, maximum: 250, step: 1 }),
    ),
  },
  'Parameters for seeded low-poly cloud formations.',
);

const propertiesSchema = schema.object(
  {
    displayName: schema.field(
      'Display name',
      'Human-readable object name.',
      schema.string('Object display name.'),
    ),
    description: schema.field(
      'Description',
      'Description of the generated cloud layer.',
      schema.string('Object description.'),
    ),
    cloudCount: schema.field(
      'Cloud count',
      'Number of cloud formations.',
      schema.number({ description: 'Cloud count.' }),
    ),
    altitude: schema.field(
      'Altitude',
      'Base cloud altitude.',
      schema.number({ description: 'Cloud altitude.' }),
    ),
  },
  'Inspectable cloud-layer properties.',
);

export const cloudsBuilder = defineBuilder({
  id: 'environment.clouds',
  name: 'Low-poly cloud layer',
  description: 'Creates seeded, independently selectable drifting cloud formations.',
  builderType: BuilderKind.Environment,
  outputType: ObjectKind.Clouds,
  inputSchema,
  build(rawInput, context) {
    const input = inputSchema.parse(rawInput, 'clouds.input');
    const displayName = 'Cloud Layer';
    const clouds = new WorldObject({
      id: stableId(context, 'clouds'),
      objectType: ObjectKind.Clouds,
      displayName,
      description: `${input.cloudCount} seeded cloud formations drifting above the landscape.`,
      builderId: 'environment.clouds',
      seed: input.seed,
      propertySchema: propertiesSchema,
      properties: {
        displayName,
        description: `${input.cloudCount} seeded cloud formations drifting above the landscape.`,
        cloudCount: input.cloudCount,
        altitude: input.altitude,
      },
    });
    const random = createBuildContext(input.seed, context.namespace).random;
    let generatedPuffCount = 0;
    for (let cloudIndex = 0; cloudIndex < input.cloudCount; cloudIndex++) {
      const group = new THREE.Group();
      group.name = `cloud:formation:${cloudIndex + 1}`;
      const puffCount = 4 + Math.floor(random.next() * 5);
      generatedPuffCount += puffCount;
      for (let puffIndex = 0; puffIndex < puffCount; puffIndex++) {
        const puff = new THREE.Mesh(
          new THREE.SphereGeometry(1, 12, 8),
          new THREE.MeshStandardMaterial({ color: '#f1f1e8', roughness: 1, flatShading: true, fog: false }),
        );
        const scale = 2.7 + random.next() * 4.2;
        puff.position.set((puffIndex - puffCount / 2) * 4.2, random.next() * 2.2, (random.next() - 0.5) * 5);
        puff.scale.set(scale * 1.5, scale * 0.55, scale);
        puff.castShadow = false;
        group.add(puff);
      }
      group.position.set(
        random.range(-700, 700),
        input.altitude + random.range(0, 50),
        random.range(-600, 600),
      );
      group.userData.drift = random.range(1.2, 2.8);
      clouds.add(group);
    }
    context.logger.info(
      {
        requestedFormationCount: input.cloudCount,
        generatedFormationCount: clouds.children.length,
        generatedPuffCount,
        configuredBaseAltitude: input.altitude,
        altitudeRange: [input.altitude, input.altitude + 50],
      },
      'Cloud formations distributed and constructed',
    );
    return clouds;
  },
});

export const defaultCloudsInput = { seed: 2309, cloudCount: 18, altitude: 90 };
