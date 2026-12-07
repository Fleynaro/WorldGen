import * as THREE from 'three';
import { BuilderKind, ObjectKind } from '../../core/schema/common';
import { createBuildContext, stableId } from '../../core/builders/build-context';
import { defineBuilder } from '../../core/builders/builder-registry';
import { WorldObject } from '../../core/world/world-object';
import { AnchorKind } from '../../core/world/anchor';
import { schema } from '../../core/schema/schema';
import { landscapeHeightAt, getTerrainData } from '../landscape/landscape.builder';
import { TrailBuilderInputSchema, type TrailBuilderInput } from './trail.schema';
import { BaseObjectPropertiesSchema } from '../../core/schema/common';

const TrailPropertiesSchema = BaseObjectPropertiesSchema.extend(
  {
    trailCount: schema.field(
      'Trail count',
      'Number of routes generated.',
      schema.number({ description: 'Route count.' }),
    ),
    width: schema.field(
      'Trail width',
      'Configured trail width.',
      schema.number({ description: 'Trail width.' }),
    ),
    material: schema.field(
      'Trail material',
      'Selected ground surface treatment.',
      schema.string('Trail material identifier.'),
    ),
  },
  'Inspectable trail properties.',
);

const materials = {
  'packed-earth': '#a48d6d',
  stone: '#9b9e8d',
  woodland: '#8d8868',
} as const;

export const trailBuilder = defineBuilder<TrailBuilderInput, WorldObject>({
  id: 'trail.network',
  name: 'Trail network',
  description: 'Connects landscape clearings with walkable paths and path-exclusion anchors.',
  builderType: BuilderKind.Trail,
  outputType: ObjectKind.Trail,
  inputSchema: TrailBuilderInputSchema,
  build(rawInput, context) {
    const input = TrailBuilderInputSchema.parse(rawInput, 'trail.input');
    const landscape = input.landscape;
    const terrain = getTerrainData(landscape);
    const contextRandom = createBuildContext(input.seed, context.namespace).random;
    const paths = new WorldObject({
      id: stableId(context, 'trail-network'),
      objectType: ObjectKind.Trail,
      displayName: 'Trail Network',
      description: `${input.trailCount} walkable route${input.trailCount === 1 ? '' : 's'} connect open landscape regions.`,
      builderId: 'trail.network',
      seed: input.seed,
      propertySchema: TrailPropertiesSchema,
      properties: {
        displayName: 'Trail Network',
        description: 'Generated walkable routes and their placement-clearance zones.',
        trailCount: input.trailCount,
        width: input.width,
        material: input.material,
      },
    });
    const palette = new THREE.MeshStandardMaterial({
      color: materials[input.material],
      roughness: 0.98,
      emissive: '#3b3422',
      emissiveIntensity: 0.08,
    });
    const clearings = terrain.clearings;
    const trailRoutes: { x: number; z: number }[][] = [];
    for (let route = 0; route < input.trailCount; route++) {
      const start = clearings[route % clearings.length]!;
      const end = clearings[(route + 1) % clearings.length]!;
      const routeDirection = new THREE.Vector2(end.x - start.x, end.z - start.z).normalize();
      const startInset = Math.min(start.radius * 0.92, 24);
      const endInset = Math.min(end.radius * 0.92, 24);
      const routeStart = {
        x: start.x + routeDirection.x * startInset,
        z: start.z + routeDirection.y * startInset,
      };
      const routeEnd = { x: end.x - routeDirection.x * endInset, z: end.z - routeDirection.y * endInset };
      const controls: THREE.Vector3[] = [];
      for (let point = 0; point < 5; point++) {
        const t = point / 4;
        const bend = point === 0 || point === 4 ? 0 : contextRandom.range(-28, 28);
        controls.push(
          new THREE.Vector3(
            routeStart.x + (routeEnd.x - routeStart.x) * t + bend,
            0,
            routeStart.z + (routeEnd.z - routeStart.z) * t - bend * 0.6,
          ),
        );
      }
      const curve = new THREE.CatmullRomCurve3(controls);
      const sampleCount = Math.max(input.segments * 2, 24);
      const positions: number[] = [];
      const triangles: number[] = [];
      const leftEdge: (readonly [number, number, number])[] = [];
      const rightEdge: (readonly [number, number, number])[] = [];
      const sampled: { x: number; z: number; y: number }[] = [];
      for (let index = 0; index <= sampleCount; index++) {
        const point = curve.getPoint(index / sampleCount);
        const tangent = curve.getTangent(index / sampleCount);
        const halfWidth = input.width * 0.5;
        const px = -tangent.z * halfWidth;
        const pz = tangent.x * halfWidth;
        const y = landscapeHeightAt(landscape, point.x, point.z) + 1.05;
        positions.push(point.x + px, y, point.z + pz, point.x - px, y, point.z - pz);
        sampled.push({ x: point.x, z: point.z, y });
        if (index === 0 || index === sampleCount || index % Math.ceil(sampleCount / 7) === 0) {
          leftEdge.push([point.x + px, y, point.z + pz]);
          rightEdge.push([point.x - px, y, point.z - pz]);
        }
        if (index < sampleCount) {
          const offset = index * 2;
          triangles.push(offset, offset + 2, offset + 1, offset + 1, offset + 2, offset + 3);
        }
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geometry.setIndex(triangles);
      geometry.computeVertexNormals();
      const mesh = new THREE.Mesh(geometry, palette);
      mesh.name = `trail:route:${route + 1}`;
      mesh.receiveShadow = true;
      paths.add(mesh);
      const center = sampled[Math.floor(sampled.length / 2)]!;
      const routeLength = sampled.slice(1).reduce((total, point, index) => {
        const previous = sampled[index]!;
        return total + Math.hypot(point.x - previous.x, point.z - previous.z);
      }, 0);
      context.logger.debug(
        {
          routeIndex: route + 1,
          startClearing: route % clearings.length,
          endClearing: (route + 1) % clearings.length,
          insetStart: startInset,
          insetEnd: endInset,
          routeLength: Number(routeLength.toFixed(2)),
          surfaceWidth: input.width,
          sampleCount: sampled.length,
          minimumSurfaceElevation: Math.min(...sampled.map(({ y }) => y)),
          maximumSurfaceElevation: Math.max(...sampled.map(({ y }) => y)),
        },
        'Trail route generated',
      );
      trailRoutes.push(sampled.map(({ x, z }) => ({ x, z })));
      const outline = [...leftEdge, ...rightEdge.reverse()].map(
        ([x, y, z]) => [x - center.x, y - center.y, z - center.z] as const,
      );
      const anchorId = `${paths.metadata.id}:path:${route}`;
      const anchor = {
        id: anchorId,
        name: `Trail ${route + 1}`,
        type: AnchorKind.Trail,
        description: 'Walkable path corridor excluded from tree and grass placement.',
        position: [center.x, center.y, center.z] as const,
        shape: { kind: 'polygon' as const, vertices: outline },
        visible: false,
        tags: ['walkable', 'avoid-vegetation', 'trail'],
      };
      paths.addAnchor(anchor);
      landscape.addAnchor(anchor);
    }
    landscape.userData.trailRoutes = [
      ...((landscape.userData.trailRoutes as { x: number; z: number }[][] | undefined) ?? []),
      ...trailRoutes,
    ];
    landscape.add(paths);
    return paths;
  },
});
