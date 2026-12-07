import * as THREE from 'three';
import { BuilderKind, ObjectKind } from '../../core/schema/common';
import { createBuildContext, stableId } from '../../core/builders/build-context';
import { defineBuilder } from '../../core/builders/builder-registry';
import { WorldObject } from '../../core/world/world-object';
import { AnchorKind, meshSurface } from '../../core/world/anchor';
import { schema } from '../../core/schema/schema';
import { landscapeHeightAt, getTerrainData, landscapeWaterLevel } from '../landscape/landscape.builder';
import { createTrailTexture } from './trail-material';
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
      map: createTrailTexture(input.seed, input.material),
      roughness: 0.98,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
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
      // Sample by distance, not spline parameter, so narrow rivers and terrain cells cannot be skipped.
      const sampleCount = Math.max(input.segments * 2, 24, Math.ceil(curve.getLength() / 0.75));
      const leftEdge: (readonly [number, number, number])[] = [];
      const rightEdge: (readonly [number, number, number])[] = [];
      const surfaceOffset = 0.09;
      const sampled = Array.from({ length: sampleCount + 1 }, (_, index) => {
        const point = curve.getPointAt(index / sampleCount);
        return { x: point.x, z: point.z, y: landscapeHeightAt(landscape, point.x, point.z) + surfaceOffset };
      });
      const crossingSamples = sampled.map((point) =>
        terrain.rivers.some(
          (river) =>
            nearestRiverPoint(point.x, point.z, river.points).distance <=
            river.width * 0.58 + input.width * 0.5 + 0.9,
        ),
      );
      // Merge adjacent wet runs with no usable dry approach between them.
      for (let index = 1; index < sampleCount; index++) {
        if (crossingSamples[index - 1] && (crossingSamples[index + 1] || crossingSamples[index + 2]))
          crossingSamples[index] = true;
      }
      const seams = new Map<number, { dx: number; dz: number; width: number; y: number }>();
      for (let index = 0; index <= sampleCount; index++) {
        if (!crossingSamples[index]) continue;
        const first = index;
        while (index < sampleCount && crossingSamples[index + 1]) index++;
        const last = index;
        if (first === 0 || last === sampleCount || !context.registry) {
          context.logger.warn(
            { route, first, last },
            'Crossing has no complete dry approaches or bridge registry',
          );
          continue;
        }
        const startIndex = first - 1;
        const endIndex = last + 1;
        const startBank = sampled[startIndex]!;
        const endBank = sampled[endIndex]!;
        const length = Math.hypot(endBank.x - startBank.x, endBank.z - startBank.z);
        if (length < 2) {
          context.logger.warn({ route, length }, 'Crossing is too short for the bridge contract');
          continue;
        }
        const dx = (endBank.x - startBank.x) / length;
        const dz = (endBank.z - startBank.z) / length;
        const width = Math.max(1.5, input.width);
        const bankHeight = (bank: { x: number; z: number }): number => {
          let y = -Infinity;
          for (let column = 0; column <= 8; column++) {
            const offset = (column / 8 - 0.5) * width;
            y = Math.max(y, landscapeHeightAt(landscape, bank.x - dz * offset, bank.z + dx * offset));
          }
          return y + surfaceOffset;
        };
        const startHeight = bankHeight(startBank);
        const endHeight = bankHeight(endBank);
        const centerHeight = Math.max((startHeight + endHeight) / 2, landscapeWaterLevel(landscape) + 0.75);
        const definition = context.registry.resolve({
          id: input.bridgeBuilderId,
          builderType: BuilderKind.Structure,
          outputType: ObjectKind.Bridge,
        });
        const bridge = definition.build(
          {
            seed: input.seed + route * 101 + first,
            length,
            width,
            centerHeight,
            startBankHeight: startHeight,
            endBankHeight: endHeight,
            deckThickness: 0.24,
            railHeight: 0.78,
            boardSpacing: 0.04,
            woodColor: '#795335',
          },
          context.child(`bridge-${route + 1}-${first}`),
        );
        // The bridge's local +/- Z endpoints are exactly the two dry trail cross-sections.
        bridge.position.set((startBank.x + endBank.x) / 2, 0, (startBank.z + endBank.z) / 2);
        bridge.rotation.y = Math.atan2(dx, dz);
        bridge.name = `trail:bridge:${route + 1}:${first}`;
        paths.add(bridge);
        seams.set(startIndex, { dx, dz, width, y: startHeight });
        seams.set(endIndex, { dx, dz, width, y: endHeight });
        // Keep the semantic path and vegetation exclusion corridor on the actual bridge chord.
        for (let i = first; i <= last; i++) {
          const t = (i - startIndex) / (endIndex - startIndex);
          sampled[i] = {
            x: THREE.MathUtils.lerp(startBank.x, endBank.x, t),
            z: THREE.MathUtils.lerp(startBank.z, endBank.z, t),
            y:
              THREE.MathUtils.lerp(startHeight, endHeight, t) +
              4 * t * (1 - t) * (centerHeight - (startHeight + endHeight) / 2),
          };
        }
        context.logger.info(
          { route, length, width, startHeight, endHeight, centerHeight },
          'Trail crossing fitted to bank endpoints',
        );
      }

      // Each cross-section follows the ground independently across the trail width.
      // The last rows blend to a level cross-section at the bridge entrance.
      const columns = 8;
      const rows: { positions: number[]; uv: number[]; colors: number[] }[] = [];
      for (let index = 0; index <= sampleCount; index++) {
        const point = sampled[index]!;
        const before = sampled[Math.max(0, index - 1)]!;
        const after = sampled[Math.min(sampleCount, index + 1)]!;
        const tangent = new THREE.Vector2(after.x - before.x, after.z - before.z).normalize();
        let dx = tangent.x;
        let dz = tangent.y;
        let width = input.width;
        let nearestSeam: { dx: number; dz: number; width: number; y: number } | undefined;
        let blend = 0;
        for (const [seamIndex, seam] of seams) {
          const distance = Math.hypot(point.x - sampled[seamIndex]!.x, point.z - sampled[seamIndex]!.z);
          const weight = 1 - THREE.MathUtils.smoothstep(distance, 0, Math.max(3, input.width));
          if (weight > blend && Math.abs(index - seamIndex) <= Math.ceil(Math.max(3, input.width) / 0.3)) {
            blend = weight;
            nearestSeam = seam;
          }
        }
        if (nearestSeam) {
          dx = THREE.MathUtils.lerp(dx, nearestSeam.dx, blend);
          dz = THREE.MathUtils.lerp(dz, nearestSeam.dz, blend);
          const magnitude = Math.hypot(dx, dz) || 1;
          dx /= magnitude;
          dz /= magnitude;
          width = THREE.MathUtils.lerp(width, nearestSeam.width, blend);
        }
        const row = { positions: [] as number[], uv: [] as number[], colors: [] as number[] };
        for (let column = 0; column <= columns; column++) {
          const across = (column / columns) * 2 - 1;
          const ragged =
            1 +
            (1 - blend) *
              Math.abs(across) *
              (0.06 * Math.sin(index * 0.39 + route) + 0.04 * Math.sin(index * 1.17 + column));
          const offset = across * width * 0.5 * ragged;
          const x = point.x - dz * offset;
          const z = point.z + dx * offset;
          const ground = landscapeHeightAt(landscape, x, z) + surfaceOffset;
          // Never blend an approach below the terrain on a rising bank.
          const y = nearestSeam
            ? Math.max(ground, THREE.MathUtils.lerp(ground, nearestSeam.y, blend))
            : ground;
          row.positions.push(x, y, z);
          row.uv.push(x / 3.5, z / 3.5);
          const shade = 0.88 + 0.12 * Math.cos(across * Math.PI * 0.5);
          const opacity = THREE.MathUtils.lerp(
            1 - THREE.MathUtils.smoothstep(Math.abs(across), 0.66, 1),
            1,
            blend,
          );
          row.colors.push(shade, shade, shade, opacity);
          if (
            index === 0 ||
            index === sampleCount ||
            index % Math.ceil(sampleCount / 24) === 0 ||
            seams.has(index)
          ) {
            if (column === 0) leftEdge.push([x, y, z]);
            if (column === columns) rightEdge.push([x, y, z]);
          }
        }
        rows.push(row);
      }

      let dryStart = -1;
      const addDryRun = (startIndex: number, endIndex: number): void => {
        if (endIndex - startIndex < 1) return;
        const positions: number[] = [];
        const uv: number[] = [];
        const colors: number[] = [];
        const indices: number[] = [];
        for (let index = startIndex; index <= endIndex; index++) {
          const row = rows[index]!;
          positions.push(...row.positions);
          uv.push(...row.uv);
          colors.push(...row.colors);
          if (index < endIndex) {
            for (let column = 0; column < columns; column++) {
              const a = (index - startIndex) * (columns + 1) + column;
              const b = a + columns + 1;
              indices.push(a, a + 1, b, a + 1, b + 1, b);
            }
          }
        }
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
        geometry.setIndex(indices);
        geometry.computeVertexNormals();
        const mesh = new THREE.Mesh(geometry, palette);
        mesh.name = `trail:route:${route + 1}:dry:${startIndex}-${endIndex}`;
        mesh.receiveShadow = true;
        paths.add(mesh);
        // Use actual indexed dry geometry and its center row, excluding bridges and wet gaps.
        const centerline = rows.slice(startIndex, endIndex + 1).map((row) => {
          const i = (columns / 2) * 3;
          return [row.positions[i]!, row.positions[i + 1]!, row.positions[i + 2]!] as const;
        });
        paths.addAnchor({
          id: `${paths.metadata.id}:surface-${route + 1}-${startIndex}`,
          name: `Trail ${route + 1} dry surface ${startIndex}`,
          type: AnchorKind.Trail,
          description: 'Indexed dry trail surface with a longitudinal centerline for placement.',
          position: [0, 0, 0],
          shape: meshSurface(mesh, centerline, input.width * 0.84),
          visible: true,
          tags: ['trail', 'dry', 'walkable', 'placement-surface'],
        });
      };
      crossingSamples.forEach((isOverRiver, index) => {
        if (!isOverRiver && dryStart < 0) dryStart = index;
        if (isOverRiver && dryStart >= 0) {
          addDryRun(dryStart, index - 1);
          dryStart = -1;
        }
      });
      if (dryStart >= 0) addDryRun(dryStart, sampled.length - 1);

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
