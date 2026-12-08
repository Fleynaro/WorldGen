import type { RandomSource } from '../../core/builders/build-context';

export type Point = readonly [number, number, number];
export type Chamber = { center: Point; radius: number; dungeon: boolean };
export type Passage = readonly [number, number];
export type CavePlan = { chambers: Chamber[]; passages: Passage[]; entrance: number };

export const cellKey = (x: number, y: number, z: number) => x + ',' + y + ',' + z;
export const decodeCell = (key: string): [number, number, number] => {
  const parts = key.split(',').map(Number);
  return [parts[0]!, parts[1]!, parts[2]!];
};

/** First construct a spanning tree, then add optional loops. No room is isolated. */
export function createCavePlan(
  random: RandomSource,
  size: number,
  spacing: number,
  depth: number,
  top: number,
  x: number,
  z: number,
  loopDensity: number,
  includeDungeon = true,
): CavePlan {
  size = Math.round(size);
  const middle = Math.floor(size / 2);
  const entrance = middle * size + middle;
  const chambers: Chamber[] = Array.from({ length: size * size }, (_, i) => ({
    center: [
      x + ((i % size) - middle) * spacing + (i === entrance ? 0 : random.range(-1.1, 1.1)),
      top - depth - random.range(0, 5),
      z + (Math.floor(i / size) - middle) * spacing + (i === entrance ? 0 : random.range(-1.1, 1.1)),
    ],
    radius: random.range(3.15, 4.5),
    dungeon: false,
  }));
  const neighbors = (i: number): number[] => [
    ...(i % size > 0 ? [i - 1] : []),
    ...(i % size < size - 1 ? [i + 1] : []),
    ...(i >= size ? [i - size] : []),
    ...(i < size * (size - 1) ? [i + size] : []),
  ];
  const passages: Passage[] = [];
  const visited = new Set([entrance]);
  const edges = new Set<string>();
  const add = (a: number, b: number) => {
    const key = Math.min(a, b) + ':' + Math.max(a, b);
    if (edges.has(key)) return;
    edges.add(key);
    passages.push([a, b]);
  };
  const stack = [entrance];
  while (stack.length) {
    const a = stack[stack.length - 1]!;
    const next = neighbors(a).filter((b) => !visited.has(b));
    if (!next.length) {
      stack.pop();
      continue;
    }
    const b = next[random.integer(0, next.length - 1)]!;
    add(a, b);
    visited.add(b);
    stack.push(b);
  }
  for (let a = 0; a < chambers.length; a++)
    for (const b of neighbors(a)) if (a < b && random.next() < loopDensity) add(a, b);
  if (includeDungeon) {
    // Select a connected group at the end of a long route, not isolated decorative rooms.
    const links = Array.from({ length: chambers.length }, () => [] as number[]);
    for (const [a, b] of passages) {
      links[a]!.push(b);
      links[b]!.push(a);
    }
    const parent = new Map<number, number>();
    const queue = [entrance];
    parent.set(entrance, entrance);
    for (let i = 0; i < queue.length; i++) {
      for (const next of links[queue[i]!]!) {
        if (parent.has(next)) continue;
        parent.set(next, queue[i]!);
        queue.push(next);
      }
    }
    const district: number[] = [];
    let current = queue[queue.length - 1]!;
    while (current !== entrance && district.length < 4) {
      district.push(current);
      current = parent.get(current)!;
    }
    const level = Math.min(...district.map((i) => chambers[i]!.center[1]));
    for (const i of district) {
      const chamber = chambers[i]!;
      chamber.center = [chamber.center[0], level, chamber.center[2]];
      chamber.radius = 5;
      chamber.dungeon = true;
    }
  }
  return { chambers, passages, entrance };
}

export type CaveVolume = {
  originX: number;
  originZ: number;
  top: number;
  step: number;
  shaftCells: number;
  cells: string[];
  masonryCells: string[];
};

export const SHAFT_STRETCH = 3;
const cellCache = new WeakMap<CaveVolume, Set<string>>();
export function volumeCells(volume: CaveVolume): Set<string> {
  let result = cellCache.get(volume);
  if (!result) {
    result = new Set(volume.cells);
    cellCache.set(volume, result);
  }
  return result;
}

/** Rasterize only the bounding boxes of rooms and passages, not the entire world. */
export function rasterizeCave(
  plan: CavePlan,
  originX: number,
  originZ: number,
  top: number,
  step: number,
  shaftCells: number,
): CaveVolume {
  const cells = new Set<string>();
  const masonryCells = new Set<string>();
  function capsule(a: Point, b: Point, radius: number, room = false, masonry = false): void {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const dz = b[2] - a[2];
    const length2 = dx * dx + dy * dy + dz * dz;
    const minX = Math.floor((Math.min(a[0], b[0]) - radius - originX) / step);
    const maxX = Math.ceil((Math.max(a[0], b[0]) + radius - originX) / step);
    const minY = Math.floor((Math.min(a[1], b[1]) - radius - top) / step);
    const maxY = Math.min(-SHAFT_STRETCH - 1, Math.ceil((Math.max(a[1], b[1]) + radius - top) / step));
    const minZ = Math.floor((Math.min(a[2], b[2]) - radius - originZ) / step);
    const maxZ = Math.ceil((Math.max(a[2], b[2]) + radius - originZ) / step);
    for (let z = minZ; z <= maxZ; z++)
      for (let y = minY; y <= maxY; y++)
        for (let x = minX; x <= maxX; x++) {
          const px = originX + (x + 0.5) * step;
          const py = top + (y + 0.5) * step;
          const pz = originZ + (z + 0.5) * step;
          const t = length2
            ? Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy + (pz - a[2]) * dz) / length2))
            : 0;
          const distance = Math.hypot(px - a[0] - dx * t, py - a[1] - dy * t, pz - a[2] - dz * t);
          // The small continuous perturbation preserves a generous connected core.
          const noise = 0.28 * Math.sin(px * 0.81 + py * 0.48) * Math.cos(pz * 0.73 - py * 0.31);
          const horizontalDistance = room
            ? Math.max(Math.abs(px - a[0]), Math.abs(pz - a[2]))
            : Math.hypot(px - a[0] - dx * t, pz - a[2] - dz * t);
          const inside = masonry
            ? horizontalDistance < radius * 0.78 && py >= a[1] - 2.8 && py <= a[1] + 3
            : distance < radius + noise && (!room || py > a[1] - radius * 0.72);
          if (inside) {
            const key = cellKey(x, y, z);
            cells.add(key);
            if (masonry) masonryCells.add(key);
          }
        }
  }
  for (const chamber of plan.chambers)
    capsule(chamber.center, chamber.center, chamber.radius, true, chamber.dungeon);
  for (const [a, b] of plan.passages) {
    const start = plan.chambers[a]!.center;
    const end = plan.chambers[b]!.center;
    if (plan.chambers[a]!.dungeon && plan.chambers[b]!.dungeon) {
      capsule(start, end, 3.15, false, true);
      continue;
    }
    // Bend the tunnel halfway between rooms rather than extruding a straight corridor.
    const middle: Point = [
      (start[0] + end[0]) / 2 + (end[2] - start[2]) * 0.12,
      (start[1] + end[1]) / 2 - 0.65,
      (start[2] + end[2]) / 2 - (end[0] - start[0]) * 0.12,
    ];
    capsule(start, middle, 2.55);
    capsule(middle, end, 2.55);
  }
  const entranceY = plan.chambers[plan.entrance]!.center[1];
  const bottom = Math.floor((entranceY - top) / step);
  // The opening is an exact rectangle on the existing terrain grid.
  for (let y = bottom; y < 0; y++)
    for (let z = 0; z < shaftCells; z++) for (let x = 0; x < shaftCells; x++) cells.add(cellKey(x, y, z));
  const volume = {
    originX,
    originZ,
    top,
    step,
    shaftCells,
    cells: [...cells],
    masonryCells: [...masonryCells],
  };
  cellCache.set(volume, cells);
  return volume;
}

export function insideOpening(volume: CaveVolume, x: number, z: number, margin = 0): boolean {
  const width = volume.shaftCells * volume.step;
  return (
    x >= volume.originX + margin &&
    x <= volume.originX + width - margin &&
    z >= volume.originZ + margin &&
    z <= volume.originZ + width - margin
  );
}

/** The upper shaft is stretched to the original terrain rim, including its slope. */
export function shaftWorldY(volume: CaveVolume, gridY: number, surface: number): number {
  const base = volume.top - SHAFT_STRETCH * volume.step;
  if (gridY < -SHAFT_STRETCH) return volume.top + gridY * volume.step;
  return base + ((surface - base) * (gridY + SHAFT_STRETCH)) / SHAFT_STRETCH;
}

export function containsCavePoint(
  volume: CaveVolume,
  x: number,
  y: number,
  z: number,
  surface: number,
): boolean {
  const base = volume.top - SHAFT_STRETCH * volume.step;
  const gridY =
    y < base
      ? (y - volume.top) / volume.step
      : -SHAFT_STRETCH + ((y - base) * SHAFT_STRETCH) / (surface - base);
  return volumeCells(volume).has(
    cellKey(
      Math.floor((x - volume.originX) / volume.step),
      Math.floor(gridY),
      Math.floor((z - volume.originZ) / volume.step),
    ),
  );
}
