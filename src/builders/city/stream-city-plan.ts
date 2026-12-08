import { chunkSeed, type ChunkAddress } from '../../world/chunk-address';
import { JUNCTION_CLEARANCE, pointKey } from './city-geometry';
import { distanceToPolyline, type CityPlan, type CityPlanOptions, type CityPoint, type CityRoadRoute } from './city-plan';

/** Generate a window of a common urban lattice, not a closed town per chunk.
 * Ports on a shared edge have the same coordinates, lane class, and tangent.
 * Only interior junctions are warped. River exclusions use the shared planning halo.
 */
export function createStreamingCityPlan(
  options: CityPlanOptions,
  width: number,
  address: ChunkAddress,
  worldSeed: number,
): CityPlan {
  const half = width / 2;
  const complexity = Math.round(Math.max(1, Math.min(5, options.roadComplexity)));
  const cells = Math.max(3, Math.min(3 + complexity, Math.floor(width / 54)));
  const spacing = width / cells;
  const lanes = Array.from({ length: cells }, (_, i) => -half + (i + 0.5) * spacing);
  const origin = { x: address.x * width, z: address.z * width };
  const phase = (worldSeed % 1024) / 1024 * Math.PI * 2;
  const warp = (x: number, z: number): CityPoint => ({
    x: x + spacing * 0.045 * Math.sin((origin.z + z) / 41 + phase),
    z: z + spacing * 0.045 * Math.sin((origin.x + x) / 47 + phase + 1.5),
  });
  const nodes = lanes.map((z) => lanes.map((x) => warp(x, z)));
  const rivers = options.rivers ?? [];
  const available = (p: CityPoint) =>
    rivers.every((r) => distanceToPolyline(p, r.points) > r.width * 0.8 + JUNCTION_CLEARANCE);
  // A seam port must lead to an actual street on both sides. Restrict east/west
  // through-lanes to corridors outside the full river envelope, including the
  // interior junction warp. A locally dry endpoint alone can otherwise be orphaned.
  const throughLane = (z: number) => rivers.every((r) => {
    if (!r.streamBounds) return false;
    const margin = r.width * 0.8 + JUNCTION_CLEARANCE + spacing * 0.045;
    return z < r.streamBounds.minZ - margin || z > r.streamBounds.maxZ + margin;
  });
  const roads: CityRoadRoute[] = [];
  const junctions = new Map<string, CityPoint>();
  const roadClassAt = (line: number) =>
    line === Math.floor(cells / 2) ? 'boulevard' as const :
    line === 0 || line === cells - 1 ? 'avenue' as const : 'local' as const;

  function addRoute(horizontal: boolean, line: number, a: CityPoint, b: CityPoint): void {
    const roadClass = roadClassAt(line);
    const roadWidth = roadClass === 'boulevard' ? 16 : roadClass === 'avenue' ? 11.6 : 6.6;
    const points: CityPoint[] = [a];
    // Preserve an exactly perpendicular tangent at each port. The two independently
    // generated road strips therefore meet across the whole carriageway and sidewalks.
    if (a.streamBoundary)
      points.push(horizontal ? { x: a.x + 8, z: a.z } : { x: a.x, z: a.z + 8 });
    if (b.streamBoundary)
      points.push(horizontal ? { x: b.x - 8, z: b.z } : { x: b.x, z: b.z - 8 });
    points.push(b);
    if (horizontal && !a.streamBoundary && !b.streamBoundary) {
      // Omit roads running along the riverbed, but keep cross-river north/south links.
      const count = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 4);
      for (let i = 0; i <= count; i++) {
        const t = i / count;
        const p = { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
        if (rivers.some((r) => distanceToPolyline(p, r.points) < r.width * 0.8 + roadWidth / 2 + 3)) return;
      }
    }
    roads.push({
      id: (horizontal ? 'east-west-' : 'north-south-') + line + '-' + roads.length,
      roadClass,
      width: roadWidth,
      laneCount: roadClass === 'local' ? 2 : 4,
      points,
    });
    junctions.set(pointKey(a), a);
    junctions.set(pointKey(b), b);
  }

  for (let line = 0; line < cells; line++) {
    for (const horizontal of [true, false]) {
      const lane = lanes[line]!;
      const port = (side: number): CityPoint => horizontal
        ? { x: side * half, z: lane, streamBoundary: true }
        : { x: lane, z: side * half, streamBoundary: true };
      const interior = nodes.map((row, index) => horizontal ? nodes[line]![index]! : row[line]!);
      const start = port(-1), end = port(1);
      const ports = !horizontal || throughLane(lane);
      const ordered = (ports ? [start, ...interior, end] : interior).filter(available);
      for (let i = 1; i < ordered.length; i++) addRoute(horizontal, line, ordered[i - 1]!, ordered[i]!);
    }
  }
  return {
    seed: chunkSeed(options.seed, address),
    footprint: width,
    downtownRadius: options.footprint * 0.32,
    districtPeriod: width * 2,
    districtOrigin: origin,
    roads,
    junctions: [...junctions.values()],
  };
}
