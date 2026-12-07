export type CityPoint = { readonly x: number; readonly z: number; readonly elevationOffset?: number };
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
};

export type CityPlanOptions = {
  readonly seed: number;
  readonly footprint: number;
  readonly roadComplexity: number;
  readonly buildingDensity: number;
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

function curvedLine(start: CityPoint, end: CityPoint, bend: number, samples = 20): CityPoint[] {
  const dx = end.x - start.x;
  const dz = end.z - start.z;
  const length = Math.hypot(dx, dz) || 1;
  const normalX = -dz / length;
  const normalZ = dx / length;
  return Array.from({ length: samples + 1 }, (_, index) => {
    const t = index / samples;
    const curve = Math.sin(Math.PI * t) * bend;
    return { x: start.x + dx * t + normalX * curve, z: start.z + dz * t + normalZ * curve };
  });
}

export function createCityPlan(options: CityPlanOptions): CityPlan {
  const random = makeRandom(options.seed ^ 0x5f3759df);
  const footprint = Math.max(160, options.footprint);
  const outerRadius = footprint * 0.46;
  const complexity = Math.round(Math.max(1, Math.min(5, options.roadComplexity)));
  const angleOffset = random() * Math.PI * 2;
  const roads: CityRoadRoute[] = [];
  const junctions: CityPoint[] = [{ x: 0, z: 0 }];

  const radialCount = 4 + complexity * 2;
  for (let index = 0; index < radialCount; index++) {
    const angle = angleOffset + (index / radialCount) * Math.PI * 2;
    const direction = { x: Math.cos(angle), z: Math.sin(angle) };
    const startRadius = footprint * 0.045;
    const endRadius = outerRadius;
    const start = { x: direction.x * startRadius, z: direction.z * startRadius };
    const end = { x: direction.x * endRadius, z: direction.z * endRadius };
    const roadClass: CityRoadClass = index % 3 === 0 ? 'boulevard' : 'avenue';
    const elevated = index % 4 === 0;
    roads.push({
      id: `radial-${index}`,
      roadClass,
      width: roadClass === 'boulevard' ? 17 : 11,
      laneCount: roadClass === 'boulevard' ? 6 : 4,
      points: curvedLine(start, end, (random() - 0.5) * footprint * 0.1, 32),
      ...(elevated ? { elevated: true } : {}),
    });
    junctions.push({ x: direction.x * footprint * 0.2, z: direction.z * footprint * 0.2 });
    junctions.push({ x: direction.x * footprint * 0.35, z: direction.z * footprint * 0.35 });
  }

  for (const fraction of [0.18, 0.34, 0.46]) {
    const radius = footprint * fraction;
    const points = Array.from({ length: 49 }, (_, index) => {
      const angle = angleOffset + (index / 48) * Math.PI * 2;
      return { x: Math.cos(angle) * radius, z: Math.sin(angle) * radius };
    });
    roads.push({
      id: `ring-${fraction.toFixed(2)}`,
      roadClass: fraction > 0.4 ? 'boulevard' : 'avenue',
      width: fraction > 0.4 ? 15 : 10,
      laneCount: fraction > 0.4 ? 6 : 4,
      points,
      roundabout: fraction === 0.18,
    });
  }

  const gridHalfSize = footprint * 0.19;
  const gridCount = 2 + complexity;
  const gridSpacing = (gridHalfSize * 2) / (gridCount * 2 + 1);
  for (let row = -gridCount; row <= gridCount; row++) {
    const offset = row * gridSpacing;
    const wobble = (random() - 0.5) * gridSpacing * 0.28;
    roads.push({
      id: `downtown-east-west-${row + gridCount}`,
      roadClass: Math.abs(row) <= 1 ? 'avenue' : 'local',
      width: Math.abs(row) <= 1 ? 9 : 6.5,
      laneCount: Math.abs(row) <= 1 ? 4 : 2,
      points: Array.from({ length: 19 }, (_, index) => {
        const t = index / 18;
        return {
          x: -gridHalfSize + t * gridHalfSize * 2,
          z: offset + Math.sin(t * Math.PI * 2) * wobble,
        };
      }),
    });
    roads.push({
      id: `downtown-north-south-${row + gridCount}`,
      roadClass: Math.abs(row) <= 1 ? 'avenue' : 'local',
      width: Math.abs(row) <= 1 ? 9 : 6.5,
      laneCount: Math.abs(row) <= 1 ? 4 : 2,
      points: Array.from({ length: 19 }, (_, index) => {
        const t = index / 18;
        return {
          x: offset + Math.sin(t * Math.PI * 2) * wobble,
          z: -gridHalfSize + t * gridHalfSize * 2,
        };
      }),
    });
  }

  const rampCount = 2 + Math.floor(complexity / 2);
  for (let index = 0; index < rampCount; index++) {
    const angle = angleOffset + (index / rampCount) * Math.PI * 2 + Math.PI / radialCount;
    const radial = { x: Math.cos(angle), z: Math.sin(angle) };
    const normal = { x: -radial.z, z: radial.x };
    const start = { x: radial.x * footprint * 0.13, z: radial.z * footprint * 0.13 };
    const end = { x: radial.x * footprint * 0.38, z: radial.z * footprint * 0.38 };
    const rampPoints = curvedLine(start, end, footprint * 0.035, 24).map((point, pointIndex, points) => {
      const t = pointIndex / (points.length - 1);
      const arch = Math.sin(Math.PI * t) * 6;
      return {
        x: point.x + normal.x * Math.sin(Math.PI * t) * footprint * 0.035,
        z: point.z + normal.z * Math.sin(Math.PI * t) * footprint * 0.035,
        elevationOffset: arch,
      };
    });
    roads.push({
      id: `elevated-ramp-${index}`,
      roadClass: 'highway',
      width: 14,
      laneCount: 4,
      points: rampPoints,
      elevated: true,
    });
  }

  for (const direction of [0, 1, 2, 3]) {
    const angle = angleOffset + direction * Math.PI * 0.5;
    junctions.push({ x: Math.cos(angle) * footprint * 0.18, z: Math.sin(angle) * footprint * 0.18 });
  }

  return {
    seed: options.seed,
    footprint,
    downtownRadius: footprint * 0.18,
    roads,
    junctions,
  };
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

export function findRiverCrossings(
  routePoints: readonly CityPoint[],
  rivers: readonly { readonly points: readonly CityPoint[]; readonly width: number }[],
  roadWidth: number,
  clearance = 2.2,
): { readonly wetSamples: readonly boolean[]; readonly crossings: readonly RiverCrossing[] } {
  const wetSamples = new Array<boolean>(routePoints.length).fill(false);
  const crossings: RiverCrossing[] = [];
  rivers.forEach((river, riverIndex) => {
    let crossingStart = -1;
    for (let index = 0; index <= routePoints.length; index++) {
      const point = routePoints[index];
      const isWet =
        point !== undefined &&
        distanceToPolyline(point, river.points) < river.width * 0.5 + roadWidth * 0.5 + clearance;
      if (isWet) {
        wetSamples[index] = true;
        if (crossingStart < 0) crossingStart = index;
      } else if (crossingStart >= 0) {
        if (index - crossingStart > 1)
          crossings.push({ riverIndex, startIndex: crossingStart, endIndex: index - 1 });
        crossingStart = -1;
      }
    }
  });
  return { wetSamples, crossings };
}

export function districtAtDistance(distance: number, downtownRadius: number): CityDistrict {
  if (distance <= downtownRadius) return 'downtown';
  if (distance <= downtownRadius * 1.8) return 'commercial';
  if (distance <= downtownRadius * 2.7) return 'mixed-use';
  if (distance <= downtownRadius * 3.4) return 'residential';
  return 'industrial';
}

export function buildingHeightForDistance(distance: number, plan: CityPlan): number {
  const falloff = Math.max(0, 1 - distance / (plan.footprint * 0.48));
  return 3 + Math.round(38 * falloff * falloff);
}

export function allocateCityLots(
  plan: CityPlan,
  options: {
    readonly density: number;
    readonly rivers: readonly { points: readonly CityPoint[]; width: number }[];
  },
): CityLot[] {
  const lots: CityLot[] = [];
  const density = Math.max(0.15, Math.min(1, options.density));
  const spacing = 24 / density;
  const maximum = Math.round(420 * density);
  for (const route of plan.roads) {
    if (route.roadClass === 'highway' || route.roadClass === 'boulevard') continue;
    const cumulative = [0];
    for (let index = 1; index < route.points.length; index++) {
      const previous = route.points[index - 1]!;
      const current = route.points[index]!;
      cumulative.push(cumulative[index - 1]! + Math.hypot(current.x - previous.x, current.z - previous.z));
    }
    const routeLength = cumulative.at(-1) ?? 0;
    for (
      let distanceAlong = spacing * 0.55;
      distanceAlong < routeLength - spacing * 0.45;
      distanceAlong += spacing
    ) {
      const segment = Math.max(0, cumulative.findIndex((distance) => distance >= distanceAlong) - 1);
      const from = route.points[segment]!;
      const to = route.points[Math.min(segment + 1, route.points.length - 1)]!;
      const segmentLength = cumulative[segment + 1]! - cumulative[segment]! || 1;
      const t = (distanceAlong - cumulative[segment]!) / segmentLength;
      const tangentX = (to.x - from.x) / segmentLength;
      const tangentZ = (to.z - from.z) / segmentLength;
      const center = { x: from.x + (to.x - from.x) * t, z: from.z + (to.z - from.z) * t };
      for (const side of [-1, 1]) {
        const width = 10 + (Math.floor(distanceAlong / spacing) % 3) * 2.5;
        const depth = 15 + (Math.floor((distanceAlong + plan.seed) / spacing) % 4) * 2;
        const setback = route.width * 0.5 + 5 + depth * 0.5;
        const x = center.x - tangentZ * side * setback;
        const z = center.z + tangentX * side * setback;
        const radialDistance = Math.hypot(x, z);
        if (radialDistance > plan.footprint * 0.46 - depth * 0.3) continue;
        if (
          options.rivers.some(
            (river) => distanceToPolyline({ x, z }, river.points) < river.width * 0.5 + depth * 0.55,
          )
        )
          continue;
        if (lots.some((lot) => Math.hypot(lot.x - x, lot.z - z) < Math.max(lot.width, width) * 0.82))
          continue;
        const district = districtAtDistance(radialDistance, plan.downtownRadius);
        lots.push({
          x,
          z,
          yaw: Math.atan2(tangentX, tangentZ),
          width,
          depth,
          district,
          distanceToDowntown: radialDistance,
        });
        if (lots.length >= maximum) return lots;
      }
    }
  }
  return lots;
}
