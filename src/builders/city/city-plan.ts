import {
  footprintHitsPoint,
  footprintHitsPolyline,
  footprintsOverlap,
  JUNCTION_CLEARANCE,
  pointKey,
  polylineLengths,
  roadHalfWidth,
  samplePolyline,
} from './city-geometry';

export type CityPoint = { readonly x: number; readonly z: number; readonly elevationOffset?: number; readonly boundary?: boolean };
export type CityRoadClass = 'highway' | 'boulevard' | 'avenue' | 'local';
export type CityDistrict = 'downtown' | 'commercial' | 'mixed-use' | 'residential' | 'industrial';

export type CityRoadRoute = {
  readonly id: string;
  readonly roadClass: CityRoadClass;
  readonly width: number;
  readonly laneCount: number;
  readonly points: readonly CityPoint[];
  readonly elevated?: boolean;
  readonly roundabout?: boolean;
};

export type CityPlan = {
  readonly seed: number;
  readonly footprint: number;
  readonly downtownRadius: number;
  readonly roads: readonly CityRoadRoute[];
  readonly junctions: readonly CityPoint[];
};

export type CityLot = {
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly width: number;
  readonly depth: number;
  readonly district: CityDistrict;
  readonly distanceToDowntown: number;
  /** Reserved dimensions include facade projections and a small foundation margin. */
  readonly envelopeWidth: number;
  readonly envelopeDepth: number;
};

export type CityPlanOptions = {
  readonly seed: number;
  readonly footprint: number;
  readonly roadComplexity: number;
  readonly buildingDensity: number;
  readonly rivers?: readonly RiverCorridor[];
};

function makeRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export type RiverCorridor = { readonly points: readonly CityPoint[]; readonly width: number };

/** A single warped grid gives every street a real junction and leaves usable blocks.
 * Both axes use the same smooth transform, so neighboring edges cannot cross off-node.
 */
export function createCityPlan(options: CityPlanOptions): CityPlan {
  const random = makeRandom(options.seed ^ 0x5f3759df);
  const footprint = Math.max(160, options.footprint);
  const half = footprint * 0.42;
  const complexity = Math.round(Math.max(1, Math.min(5, options.roadComplexity)));
  const cells = Math.max(3, Math.min(3 + complexity, Math.floor((half * 2) / 51)));
  const spacing = (half * 2) / cells;
  const coordinates = () =>
    Array.from(
      { length: cells + 1 },
      (_, i) => -half + i * spacing + (i === 0 || i === cells ? 0 : (random() - 0.5) * spacing * 0.17),
    );
  const xs = coordinates();
  const zs = coordinates();
  const phase = random() * Math.PI * 2;
  const phase2 = random() * Math.PI * 2;
  const warp = (x: number, z: number): CityPoint => ({
    x: x + spacing * 0.1 * Math.sin((z / spacing) * 0.9 + phase),
    z: z + spacing * 0.1 * Math.sin((x / spacing) * 0.85 + phase2),
  });
  const rivers = options.rivers ?? [];
  const nodes = zs.map((z) => xs.map((x) => warp(x, z)));
  // A junction must sit outside the carved channel, including its paved corner area.
  const available = nodes.map((row) =>
    row.map((p) => rivers.every((r) => distanceToPolyline(p, r.points) > r.width * 0.8 + JUNCTION_CLEARANCE)),
  );
  const roads: CityRoadRoute[] = [];
  const mid = Math.round(cells / 2);
  function addEdge(axis: 'east-west' | 'north-south', line: number, first: number, last: number): void {
    const horizontal = axis === 'east-west';
    const a = horizontal ? { x: xs[first]!, z: zs[line]! } : { x: xs[line]!, z: zs[first]! };
    const b = horizontal ? { x: xs[last]!, z: zs[line]! } : { x: xs[line]!, z: zs[last]! };
    const roadClass: CityRoadClass =
      line === mid
        ? 'boulevard'
        : line === 0 || line === cells || (complexity >= 4 && line % 3 === 0)
          ? 'avenue'
          : 'local';
    const width = roadClass === 'boulevard' ? 16 : roadClass === 'avenue' ? 11.6 : 6.6;
    const count = Math.max(2, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 2));
    const points = Array.from({ length: count + 1 }, (_, i) => {
      if (i === 0) return horizontal ? nodes[line]![first]! : nodes[first]![line]!;
      if (i === count) return horizontal ? nodes[line]![last]! : nodes[last]![line]!;
      return warp(a.x + ((b.x - a.x) * i) / count, a.z + ((b.z - a.z) * i) / count);
    });
    // Do not build an edge running lengthwise through a river valley. North/south
    // connectors can cross removed junction rows because the rivers run broadly east/west.
    if (
      horizontal &&
      rivers.some((r) => points.some((p) => distanceToPolyline(p, r.points) < r.width * 0.8 + width / 2 + 3))
    )
      return;
    roads.push({
      id: `${axis}-${line}-${first}-${last}`,
      roadClass,
      width,
      laneCount: roadClass === 'boulevard' ? 4 : roadClass === 'avenue' ? 4 : 2,
      points,
    });
  }
  for (let row = 0; row <= cells; row++) {
    for (let col = 1; col <= cells; col++)
      if (available[row]![col - 1] && available[row]![col]) addEdge('east-west', row, col - 1, col);
  }
  for (let col = 0; col <= cells; col++) {
    let previous = -1;
    for (let row = 0; row <= cells; row++) {
      if (!available[row]![col]) continue;
      if (previous >= 0) addEdge('north-south', col, previous, row);
      previous = row;
    }
  }
  // Select the largest connected component rather than rendering isolated street fragments.
  const adjacency = new Map<string, Set<string>>();
  for (const route of roads) {
    const a = pointKey(route.points[0]!);
    const b = pointKey(route.points.at(-1)!);
    if (!adjacency.has(a)) adjacency.set(a, new Set());
    if (!adjacency.has(b)) adjacency.set(b, new Set());
    adjacency.get(a)!.add(b);
    adjacency.get(b)!.add(a);
  }
  const seen = new Set<string>();
  let largest = new Set<string>();
  for (const key of adjacency.keys()) {
    if (seen.has(key)) continue;
    const component = new Set([key]);
    const queue = [key];
    seen.add(key);
    for (let i = 0; i < queue.length; i++) {
      for (const next of adjacency.get(queue[i]!) ?? []) {
        if (seen.has(next)) continue;
        seen.add(next);
        component.add(next);
        queue.push(next);
      }
    }
    if (component.size > largest.size) largest = component;
  }
  return {
    seed: options.seed,
    footprint,
    downtownRadius: footprint * 0.18,
    roads: roads.filter((route) => largest.has(pointKey(route.points[0]!))),
    junctions: nodes.flat().filter((p) => largest.has(pointKey(p))),
  };
}

/** Attach each district to its neighbors through canonical, dry edge ports.
 * Ports are not intersections: only the interior node owns a junction patch.
 */
export function connectCityDistrict(plan: CityPlan, width: number): CityPlan {
  if (!plan.junctions.length) return plan;
  const half = width / 2;
  const offset = width * 0.36;
  const roads = [...plan.roads];
  const junctions = [...plan.junctions];
  for (const axis of ['x', 'z'] as const) {
    const across = axis === 'x' ? 'z' : 'x';
    for (const side of [-1, 1]) {
      const outer = Math.max(...plan.junctions.map((p) => p[axis] * side));
      const candidates = plan.junctions.filter((p) => p[axis] * side >= outer - 20);
      const node = [...candidates].sort((a, b) => Math.abs(a[across] - offset) - Math.abs(b[across] - offset))[0]!;
      const gate: CityPoint = axis === 'x'
        ? { x: side * half, z: offset, boundary: true }
        : { x: offset, z: side * half, boundary: true };
      const approach: CityPoint = axis === 'x'
        ? { x: side * (half - 20), z: offset }
        : { x: offset, z: side * (half - 20) };
      // Leave the outer district along its outward axis before bending toward the gate.
      const departure: CityPoint = axis === 'x'
        ? { x: side * Math.min(half - 24, outer + 12), z: node.z }
        : { x: node.x, z: side * Math.min(half - 24, outer + 12) };
      roads.push({ id: 'district-port-' + axis + '-' + side, roadClass: 'avenue',
        width: 11.6, laneCount: 4, points: [node, departure, approach, gate] });
      junctions.push(gate);
    }
  }
  return { ...plan, footprint: width, roads, junctions };
}

export function distanceToPolyline(point: CityPoint, points: readonly CityPoint[]): number {
  let minimum = Number.POSITIVE_INFINITY;
  for (let index = 0; index < points.length - 1; index++) {
    const start = points[index]!;
    const end = points[index + 1]!;
    const dx = end.x - start.x;
    const dz = end.z - start.z;
    const lengthSquared = dx * dx + dz * dz;
    const t =
      lengthSquared === 0
        ? 0
        : Math.max(0, Math.min(1, ((point.x - start.x) * dx + (point.z - start.z) * dz) / lengthSquared));
    minimum = Math.min(minimum, Math.hypot(point.x - start.x - dx * t, point.z - start.z - dz * t));
  }
  return minimum;
}

export type RiverCrossing = {
  readonly riverIndex: number;
  readonly startIndex: number;
  readonly endIndex: number;
};

/** Merge wet runs across all rivers; even a single wet sample requires a crossing. */
export function findRiverCrossings(
  routePoints: readonly CityPoint[],
  rivers: readonly RiverCorridor[],
  roadWidth: number,
  clearance = 2.2,
): { readonly wetSamples: readonly boolean[]; readonly crossings: readonly RiverCrossing[] } {
  const owners = routePoints.map((p) =>
    rivers.findIndex((r) => distanceToPolyline(p, r.points) < r.width * 0.5 + roadWidth * 0.5 + clearance),
  );
  const wetSamples = owners.map((owner) => owner >= 0);
  // A one-sample island between two spans has no room for a separate approach.
  for (let i = 1; i + 1 < wetSamples.length; i++)
    if (wetSamples[i - 1] && wetSamples[i + 1]) wetSamples[i] = true;
  const crossings: RiverCrossing[] = [];
  for (let i = 0; i < wetSamples.length; i++) {
    if (!wetSamples[i]) continue;
    const startIndex = i;
    const riverIndex = owners[i]!;
    while (i + 1 < wetSamples.length && wetSamples[i + 1]) i++;
    crossings.push({ riverIndex, startIndex, endIndex: i });
  }
  return { wetSamples, crossings };
}

export function districtAtDistance(distance: number, downtownRadius: number): CityDistrict {
  if (distance <= downtownRadius) return 'downtown';
  if (distance <= downtownRadius * 1.55) return 'commercial';
  if (distance <= downtownRadius * 2.1) return 'mixed-use';
  if (distance <= downtownRadius * 2.65) return 'residential';
  return 'industrial';
}

export function buildingHeightForDistance(distance: number, plan: CityPlan): number {
  const falloff = Math.max(0, 1 - distance / (plan.footprint * 0.48));
  return 3 + Math.round(38 * falloff * falloff);
}

export function lotEnvelope(lot: CityLot) {
  return { x: lot.x, z: lot.z, yaw: lot.yaw, width: lot.envelopeWidth, depth: lot.envelopeDepth };
}

export function allocateCityLots(
  plan: CityPlan,
  options: { readonly density: number; readonly rivers: readonly RiverCorridor[] },
): CityLot[] {
  const lots: CityLot[] = [];
  const density = Math.max(0.15, Math.min(1, options.density));
  const random = makeRandom(plan.seed ^ 0x73b819);
  // Favor local and collector frontage; arterial lots use the same safety contract.
  const ordered = [...plan.roads].sort((a, b) => a.width - b.width);
  for (const route of ordered) {
    if (route.roadClass === 'highway' || route.elevated) continue;
    const lengths = polylineLengths(route.points);
    const length = lengths.at(-1) ?? 0;
    // Start with the middle of each block frontage instead of accidentally skipping short blocks.
    const step = 13 / Math.pow(density, 0.35);
    const distances = [length / 2];
    for (let offset = step; offset < length / 2 - 9; offset += step)
      distances.push(length / 2 - offset, length / 2 + offset);
    for (const along of distances) {
      const center = samplePolyline(route.points, lengths, along);
      for (const side of [-1, 1]) {
        const width = 9 + random() * 5;
        const depth = 9 + random() * 4;
        // Include podiums, balconies, entrance canopies, and foundation overhangs.
        const envelopeWidth = width * 1.15 + 1.2;
        const envelopeDepth = depth * 1.16 + 3.2;
        const setback = roadHalfWidth(route) + 2.2 + envelopeDepth / 2;
        const x = center.x - center.dz * side * setback;
        const z = center.z + center.dx * side * setback;
        const radialDistance = Math.hypot(x, z);
        if (
          Math.max(Math.abs(x), Math.abs(z)) + Math.hypot(envelopeWidth, envelopeDepth) / 2 >
          plan.footprint * 0.49
        )
          continue;
        // Local +Z faces the street; local X is parallel to the frontage.
        const yaw = Math.atan2(center.dz * side, -center.dx * side);
        const rect = { x, z, yaw, width: envelopeWidth, depth: envelopeDepth };
        if (plan.roads.some((r) => footprintHitsPolyline(rect, r.points, roadHalfWidth(r) + 0.8))) continue;
        if (plan.junctions.some((p) => footprintHitsPoint(rect, p, JUNCTION_CLEARANCE))) continue;
        if (options.rivers.some((r) => footprintHitsPolyline(rect, r.points, r.width * 0.84 + 2))) continue;
        if (lots.some((lot) => footprintsOverlap(rect, lotEnvelope(lot), 1.5))) continue;
        lots.push({
          x,
          z,
          yaw,
          width,
          depth,
          envelopeWidth,
          envelopeDepth,
          district: districtAtDistance(radialDistance, plan.downtownRadius),
          distanceToDowntown: radialDistance,
        });
      }
    }
  }
  return lots;
}
