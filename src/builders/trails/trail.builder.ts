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
      const leftEdge: (readonly [number, number, number])[] = [];
      const rightEdge: (readonly [number, number, number])[] = [];
      const sampled: { x: number; z: number; y: number }[] = [];
      for (let index = 0; index <= sampleCount; index++) {
        const point = curve.getPoint(index / sampleCount);
        const y = landscapeHeightAt(landscape, point.x, point.z) + 1.05;
        sampled.push({ x: point.x, z: point.z, y });
      }
      const crossingSamples = new Array<boolean>(sampled.length).fill(false);
      const crossings: { riverIndex: number; startIndex: number; endIndex: number }[] = [];
      terrain.rivers.forEach((river, riverIndex) => {
        let startIndex = -1;
        for (let index = 0; index <= sampled.length; index++) {
          const point = sampled[index];
          const touchesRiver =
            point !== undefined &&
            nearestRiverPoint(point.x, point.z, river.points).distance <=
              river.width * 0.5 + input.width * 0.5 + 0.9;
          if (touchesRiver) {
            crossingSamples[index] = true;
            if (startIndex < 0) startIndex = index;
          } else if (startIndex >= 0) {
            if (index - startIndex >= 2) crossings.push({ riverIndex, startIndex, endIndex: index - 1 });
            startIndex = -1;
          }
        }
      });

      const allLeft: (readonly [number, number, number])[] = [];
      const allRight: (readonly [number, number, number])[] = [];
      sampled.forEach((point, index) => {
        const tangent = curve.getTangent(index / sampleCount);
        const halfWidth = input.width * 0.5;
        const px = -tangent.z * halfWidth;
        const pz = tangent.x * halfWidth;
        const left = [point.x + px, point.y, point.z + pz] as const;
        const right = [point.x - px, point.y, point.z - pz] as const;
        allLeft.push(left);
        allRight.push(right);
        if (index === 0 || index === sampleCount || index % Math.ceil(sampleCount / 7) === 0) {
          leftEdge.push(left);
          rightEdge.push(right);
        }
      });

      let dryStart = -1;
      const addDryRun = (startIndex: number, endIndex: number): void => {
        if (endIndex - startIndex < 1) return;
        const positions: number[] = [];
        const indices: number[] = [];
        for (let index = startIndex; index <= endIndex; index++) {
          positions.push(...allLeft[index]!, ...allRight[index]!);
          if (index < endIndex) {
            const offset = (index - startIndex) * 2;
            indices.push(offset, offset + 2, offset + 1, offset + 1, offset + 2, offset + 3);
          }
        }
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geometry.setIndex(indices);
        geometry.computeVertexNormals();
        const mesh = new THREE.Mesh(geometry, palette);
        mesh.name = `trail:route:${route + 1}:dry:${startIndex}-${endIndex}`;
        mesh.receiveShadow = true;
        paths.add(mesh);
      };
      crossingSamples.forEach((isOverRiver, index) => {
        if (!isOverRiver && dryStart < 0) dryStart = index;
        if (isOverRiver && dryStart >= 0) {
          addDryRun(dryStart, index - 1);
          dryStart = -1;
        }
      });
      if (dryStart >= 0) addDryRun(dryStart, sampled.length - 1);

      const routeStep =
        sampled.slice(1).reduce((total, point, index) => {
          const previous = sampled[index]!;
          return total + Math.hypot(point.x - previous.x, point.z - previous.z);
        }, 0) / Math.max(1, sampled.length - 1);
      crossings.forEach(({ riverIndex, startIndex, endIndex }, crossingIndex) => {
        const river = terrain.rivers[riverIndex]!;
        const first = sampled[startIndex]!;
        const last = sampled[endIndex]!;
        const startBank = sampled[Math.max(0, startIndex - 1)]!;
        const endBank = sampled[Math.min(sampled.length - 1, endIndex + 1)]!;
        const midpointIndex = Math.floor((startIndex + endIndex) / 2);
        const center = sampled[midpointIndex]!;
        const nearest = nearestRiverPoint(center.x, center.z, river.points);
        const waterElevation = landscapeHeightAt(landscape, nearest.x, nearest.z) + 5.5;
        const bridgeLength = Math.max(
          input.width * 1.8,
          Math.hypot(last.x - first.x, last.z - first.z) + routeStep * 2.2,
        );
        if (!context.registry) {
          context.logger.warn(
            { routeIndex: route + 1, riverIndex: riverIndex + 1 },
            'River crossing skipped because no builder registry is available',
          );
          return;
        }
        const bridgeDefinition = context.registry.resolve({
          id: input.bridgeBuilderId,
          builderType: BuilderKind.Structure,
          outputType: ObjectKind.Bridge,
        });
        const bridge = bridgeDefinition.build(
          {
            seed: input.seed + route * 101 + crossingIndex,
            length: bridgeLength,
            width: input.width + 0.8,
            centerHeight: waterElevation + 0.42,
            startBankHeight: startBank.y,
            endBankHeight: endBank.y,
            deckThickness: 0.24,
            railHeight: 0.78,
            boardSpacing: 0.12,
            woodColor: '#795335',
          },
          context.child(`bridge-${route + 1}-${crossingIndex + 1}`),
        );
        const tangent = curve.getTangent(midpointIndex / sampleCount);
        bridge.position.set(center.x, 0, center.z);
        bridge.rotation.y = Math.atan2(tangent.x, tangent.z);
        bridge.name = `trail:bridge:${route + 1}:${crossingIndex + 1}`;
        paths.add(bridge);
        context.logger.info(
          {
            routeIndex: route + 1,
            riverIndex: riverIndex + 1,
            firstSample: startIndex,
            lastSample: endIndex,
            bridgeLength: Number(bridgeLength.toFixed(2)),
            bridgeWidth: input.width + 0.8,
            waterElevation: Number(waterElevation.toFixed(2)),
            startBankElevation: Number(startBank.y.toFixed(2)),
            endBankElevation: Number(endBank.y.toFixed(2)),
            bridgeBuilderId: input.bridgeBuilderId,
          },
          'Trail and river crossing bridged',
        );
      });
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

function nearestRiverPoint(
  x: number,
  z: number,
  points: readonly { x: number; z: number }[],
): { readonly x: number; readonly z: number; readonly distance: number } {
  let nearest = { x: 0, z: 0, distance: Number.POSITIVE_INFINITY };
  for (let index = 0; index < points.length - 1; index++) {
    const start = points[index]!;
    const end = points[index + 1]!;
    const dx = end.x - start.x;
    const dz = end.z - start.z;
    const lengthSquared = dx * dx + dz * dz;
    const t =
      lengthSquared === 0
        ? 0
        : THREE.MathUtils.clamp(((x - start.x) * dx + (z - start.z) * dz) / lengthSquared, 0, 1);
    const candidateX = start.x + dx * t;
    const candidateZ = start.z + dz * t;
    const distance = Math.hypot(x - candidateX, z - candidateZ);
    if (distance < nearest.distance) nearest = { x: candidateX, z: candidateZ, distance };
  }
  return nearest;
}
