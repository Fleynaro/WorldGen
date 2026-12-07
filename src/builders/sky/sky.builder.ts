import * as THREE from 'three';
import { BuilderKind, ObjectKind } from '../../core/schema/common';
import { stableId } from '../../core/builders/build-context';
import { defineBuilder } from '../../core/builders/builder-registry';
import { schema } from '../../core/schema/schema';
import { WorldObject } from '../../core/world/world-object';

const inputSchema = schema.object(
  {
    seed: schema.field(
      'Seed',
      'Deterministic seed recorded for the sky configuration.',
      schema.number({ description: 'Environment seed.', step: 1 }),
    ),
    topColor: schema.field(
      'Sky color',
      'Color used at the top of the atmospheric gradient.',
      schema.string('A CSS-compatible hexadecimal color.'),
    ),
    horizonColor: schema.field(
      'Horizon color',
      'Color used near the horizon.',
      schema.string('A CSS-compatible hexadecimal color.'),
    ),
  },
  'Parameters for a procedural atmospheric sky.',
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
      'Description of the generated sky.',
      schema.string('Object description.'),
    ),
    topColor: schema.field(
      'Sky color',
      'Color used at the top of the atmospheric gradient.',
      schema.string('Sky color.'),
    ),
    horizonColor: schema.field(
      'Horizon color',
      'Color used near the horizon.',
      schema.string('Horizon color.'),
    ),
  },
  'Inspectable sky properties.',
);

export const skyBuilder = defineBuilder({
  id: 'environment.sky',
  name: 'Atmospheric sky',
  description: 'Creates the procedural gradient sky dome and sun glow as an inspectable environment object.',
  builderType: BuilderKind.Environment,
  outputType: ObjectKind.Sky,
  inputSchema,
  build(rawInput, context) {
    const input = inputSchema.parse(rawInput, 'sky.input');
    const displayName = 'Atmospheric Sky';
    const object = new WorldObject({
      id: stableId(context, 'sky'),
      objectType: ObjectKind.Sky,
      displayName,
      description: 'Procedural atmospheric gradient with a soft solar glow.',
      builderId: 'environment.sky',
      seed: input.seed,
      propertySchema: propertiesSchema,
      properties: {
        displayName,
        description: 'Procedural atmospheric gradient with a soft solar glow.',
        topColor: input.topColor,
        horizonColor: input.horizonColor,
      },
    });
    const material = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(input.topColor) },
        horizonColor: { value: new THREE.Color(input.horizonColor) },
        sunColor: { value: new THREE.Color('#ffe9ba') },
        sunDirection: { value: new THREE.Vector3(-0.55, 0.48, -0.42).normalize() },
      },
      vertexShader:
        'varying vec3 vWorldDirection; void main(){ vec4 worldPosition = modelMatrix * vec4(position, 1.0); vWorldDirection = normalize(worldPosition.xyz - cameraPosition); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader:
        'uniform vec3 topColor; uniform vec3 horizonColor; uniform vec3 sunColor; uniform vec3 sunDirection; varying vec3 vWorldDirection; void main(){ float h = max(normalize(vWorldDirection).y, 0.0); float blend = pow(h, 0.62); vec3 sky = mix(horizonColor, topColor, blend); float sun = pow(max(dot(normalize(vWorldDirection), normalize(sunDirection)), 0.0), 180.0); float glow = pow(max(dot(normalize(vWorldDirection), normalize(sunDirection)), 0.0), 10.0) * 0.22; sky += sunColor * (sun * 0.9 + glow); gl_FragColor = vec4(sky, 1.0); }',
    });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1100, 32, 18), material);
    dome.name = 'world:sky-dome';
    object.add(dome);
    const sun = new THREE.Mesh(
      new THREE.CircleGeometry(7.5, 48),
      new THREE.MeshBasicMaterial({
        color: '#fff0cc',
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        fog: false,
      }),
    );
    sun.name = 'world:sun-disc';
    sun.position.set(-0.55, 0.48, -0.42).normalize().multiplyScalar(500);
    sun.lookAt(0, 0, 0);
    object.add(sun);
    context.logger.debug(
      {
        topColor: input.topColor,
        horizonColor: input.horizonColor,
        domeRadius: 1100,
        sunDistance: 500,
        components: ['atmospheric gradient dome', 'solar disc and shader glow'],
      },
      'Sky shader uniforms, dome, and sun created',
    );
    return object;
  },
});

export const defaultSkyInput = { seed: 1987, topColor: '#7eaaa9', horizonColor: '#e1d9bc' };
