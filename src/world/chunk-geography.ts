/** Coordinates are centered on each tile; negative positions use floor, not truncation. */
export type ChunkCoordinate = { readonly x: number; readonly z: number };
export type StreamCoordinates = { readonly originX: number; readonly originZ: number; readonly worldSeed: number };

export function chunkAt(x: number, z: number, size: number): ChunkCoordinate {
  return { x: Math.floor(x / size + 0.5), z: Math.floor(z / size + 0.5) };
}

export function chunkKey(chunk: ChunkCoordinate): string {
  return chunk.x + ':' + chunk.z;
}

export function chunkSeed(seed: number, chunk: ChunkCoordinate): number {
  if (chunk.x === 0 && chunk.z === 0) return seed;
  let hash = Math.imul(seed ^ chunk.x, 0x45d9f3b) ^ Math.imul(chunk.z, 0x119de1f3);
  hash = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b);
  return (hash ^ (hash >>> 16)) >>> 0;
}

export type MountainCenter = { x: number; z: number; strength: number; radius: number };

/** Generate compact mountain features from their owning coordinates, not a render request.
 * The one-tile halo is sufficient because support is limited to three radii (<= 0.51 tiles).
 */
export function streamedMountainCenters(
  width: number, coordinates: StreamCoordinates, count: number, height: number,
): { local: MountainCenter[]; halo: MountainCenter[] } {
  const origin = chunkAt(coordinates.originX, coordinates.originZ, width);
  const local: MountainCenter[] = [];
  const halo: MountainCenter[] = [];
  for (let dz = -1; dz <= 1; dz++) {
    for (let dx = -1; dx <= 1; dx++) {
      const owner = { x: origin.x + dx, z: origin.z + dz };
      let state = chunkSeed(coordinates.worldSeed, owner) >>> 0;
      const next = () => {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        return state / 4294967296;
      };
      for (let i = 0; i < count; i++) {
        const x = (next() - 0.5) * width * 0.86;
        const z = (next() - 0.5) * width * 0.86;
        const mountain = {
          x: owner.x * width + x - coordinates.originX,
          z: owner.z * width + z - coordinates.originZ,
          strength: height * (0.58 + next() * 0.42),
          radius: width * (0.07 + next() * 0.10),
        };
        halo.push(mountain);
        if (!dx && !dz) local.push(mountain);
      }
    }
  }
  return { local, halo };
}

/** Local clearing contributions vanish with zero derivative at the seam. */
export function streamLocalWeight(x: number, z: number, width: number): number {
  const t = Math.max(0, Math.min(1, (width / 2 - Math.max(Math.abs(x), Math.abs(z)) - width / 64) / (width * 0.14)));
  return t * t * (3 - 2 * t);
}

/** Each chunk row owns a set of continuous east/west rivers, sampled on one global lattice.
 * Halo samples are used for terrain carving and seam tangents, never for rendered water.
 */
export function streamedRiverPoints(
  width: number, coordinates: StreamCoordinates, index: number, count: number, riverWidth: number,
): { x: number; z: number }[] {
  const segments = 128;
  const step = width / segments;
  const halo = Math.ceil((riverWidth * 2) / step) + 2;
  const phase = (coordinates.worldSeed % 997) * 0.043 + coordinates.originZ * 0.013 + index * 1.7;
  const lane = ((index + 0.5) / count - 0.5) * width * 0.44;
  return Array.from({ length: segments + 1 + halo * 2 }, (_, i) => {
    const x = -width / 2 + (i - halo) * step;
    const gx = coordinates.originX + x;
    return { x, z: lane + width * (0.055 * Math.sin(gx * 0.009 + phase) + 0.018 * Math.sin(gx * 0.023 + phase * 2)) };
  });
}

/** Nearest chunk centers first, with stable coordinate tie-breaking. */
export function wantedChunks(x: number, z: number, size: number, radius: number): ChunkCoordinate[] {
  const center = chunkAt(x, z, size);
  const result: ChunkCoordinate[] = [];
  for (let dz = -radius; dz <= radius; dz++)
    for (let dx = -radius; dx <= radius; dx++) result.push({ x: center.x + dx, z: center.z + dz });
  return result.sort((a, b) =>
    Math.hypot(a.x * size - x, a.z * size - z) - Math.hypot(b.x * size - x, b.z * size - z) ||
    a.x - b.x || a.z - b.z);
}
