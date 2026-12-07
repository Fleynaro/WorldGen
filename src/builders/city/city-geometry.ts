import type { CityPoint, CityRoadRoute } from './city-plan';

export const SIDEWALK_WIDTH = 2.4;
export const JUNCTION_TRIM = 13;
export const JUNCTION_CLEARANCE = 17;

export type OrientedFootprint = {
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly width: number;
  readonly depth: number;
};

export function pointKey(point: CityPoint): string {
  return `${point.x},${point.z}`;
}

export function roadHalfWidth(route: CityRoadRoute): number {
  return route.width / 2 + SIDEWALK_WIDTH;
}

export function footprintLocal(rect: OrientedFootprint, point: CityPoint): CityPoint {
  const x = point.x - rect.x;
  const z = point.z - rect.z;
  const c = Math.cos(rect.yaw);
  const s = Math.sin(rect.yaw);
  return { x: x * c - z * s, z: x * s + z * c };
}

/** Separating-axis test for two oriented rectangles, including a requested clearance. */
export function footprintsOverlap(a: OrientedFootprint, b: OrientedFootprint, clearance = 0): boolean {
  const axes = (r: OrientedFootprint) => [
    { x: Math.cos(r.yaw), z: -Math.sin(r.yaw) },
    { x: Math.sin(r.yaw), z: Math.cos(r.yaw) },
  ];
  const aa = axes(a);
  const bb = axes(b);
  const dot = (u: CityPoint, v: CityPoint) => u.x * v.x + u.z * v.z;
  const delta = { x: b.x - a.x, z: b.z - a.z };
  for (const axis of [...aa, ...bb]) {
    const ar = (Math.abs(dot(axis, aa[0]!)) * a.width + Math.abs(dot(axis, aa[1]!)) * a.depth) / 2;
    const br = (Math.abs(dot(axis, bb[0]!)) * b.width + Math.abs(dot(axis, bb[1]!)) * b.depth) / 2;
    if (Math.abs(dot(delta, axis)) >= ar + br + clearance) return false;
  }
  return true;
}

/** Slab intersection against an expanded rectangle in its local frame.
 * The square expansion conservatively contains the circular road/river corridor.
 */
export function footprintHitsPolyline(
  rect: OrientedFootprint,
  points: readonly CityPoint[],
  radius: number,
): boolean {
  const hx = rect.width / 2 + radius;
  const hz = rect.depth / 2 + radius;
  for (let i = 1; i < points.length; i++) {
    const a = footprintLocal(rect, points[i - 1]!);
    const b = footprintLocal(rect, points[i]!);
    let enter = 0;
    let leave = 1;
    let valid = true;
    for (const [start, delta, half] of [
      [a.x, b.x - a.x, hx],
      [a.z, b.z - a.z, hz],
    ]) {
      if (Math.abs(delta!) < 1e-9) {
        if (Math.abs(start!) > half!) valid = false;
      } else {
        const t1 = (-half! - start!) / delta!;
        const t2 = (half! - start!) / delta!;
        enter = Math.max(enter, Math.min(t1, t2));
        leave = Math.min(leave, Math.max(t1, t2));
      }
    }
    if (valid && enter <= leave) return true;
  }
  return false;
}

export function footprintHitsPoint(rect: OrientedFootprint, point: CityPoint, radius: number): boolean {
  const p = footprintLocal(rect, point);
  return (
    Math.hypot(Math.max(0, Math.abs(p.x) - rect.width / 2), Math.max(0, Math.abs(p.z) - rect.depth / 2)) <
    radius
  );
}

export function polylineLengths(points: readonly CityPoint[]): number[] {
  const lengths = [0];
  for (let i = 1; i < points.length; i++)
    lengths.push(
      lengths[i - 1]! + Math.hypot(points[i]!.x - points[i - 1]!.x, points[i]!.z - points[i - 1]!.z),
    );
  return lengths;
}

export function samplePolyline(points: readonly CityPoint[], lengths: readonly number[], distance: number) {
  const clamped = Math.max(0, Math.min(lengths.at(-1) ?? 0, distance));
  const index = Math.max(
    1,
    lengths.findIndex((value) => value >= clamped),
  );
  const a = points[index - 1]!;
  const b = points[index]!;
  const span = Math.max(1e-9, lengths[index]! - lengths[index - 1]!);
  const t = (clamped - lengths[index - 1]!) / span;
  return {
    x: a.x + (b.x - a.x) * t,
    z: a.z + (b.z - a.z) * t,
    dx: (b.x - a.x) / span,
    dz: (b.z - a.z) / span,
  };
}
