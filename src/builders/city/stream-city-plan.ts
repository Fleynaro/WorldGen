import type { CityPlan, CityPoint, CityRoadRoute } from './city-plan';

/** Connect each local street graph to identical ports in its neighboring chunks.
 * Port positions, cross sections and boundary deck elevations are independent of local RNG.
 */
export function connectCityChunk(plan: CityPlan, width: number): CityPlan {
  if (!plan.junctions.length) return plan;
  const half = width / 2;
  const roads = [...plan.roads];
  const junctions = [...plan.junctions];
  const ports: CityPoint[] = [
    { x: -half, z: -width * 0.32, streamBoundary: true },
    { x: half, z: -width * 0.32, streamBoundary: true },
    { x: 0, z: -half, streamBoundary: true },
    { x: 0, z: half, streamBoundary: true },
  ];
  for (const [index, port] of ports.entries()) {
    const horizontal = index < 2;
    const sign = index % 2 ? 1 : -1;
    const axis = (p: CityPoint) => sign * (horizontal ? p.x : p.z);
    const across = (p: CityPoint) => horizontal ? p.z : p.x;
    const outer = Math.max(...plan.junctions.map(axis));
    const candidates = plan.junctions.filter((p) => axis(p) >= outer - 0.001);
    const node = candidates.reduce((a, b) => Math.abs(across(a) - across(port)) <= Math.abs(across(b) - across(port)) ? a : b);
    const mid: CityPoint = horizontal
      ? { x: port.x - sign * 30, z: port.z }
      : { x: port.x, z: port.z - sign * 30 };
    const route: CityRoadRoute = {
      id: 'stream-port-' + index,
      roadClass: 'avenue',
      width: 11.6,
      laneCount: 4,
      points: [node, mid, port],
    };
    roads.push(route);
    junctions.push(port);
  }
  return { ...plan, footprint: width, roads, junctions };
}
