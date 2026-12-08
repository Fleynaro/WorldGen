import { createRandom } from '../../core/builders/build-context';
import { chunkSeed, type ChunkAddress } from '../../world/chunk-address';
import type { LandscapeInput } from './landscape.schema';

type Mountain = { x: number; z: number; strength: number; radius: number };
type River = { points: { x: number; z: number }[]; width: number; streamBounds: { minZ: number; maxZ: number } };

// The halo is a planning input, not a rendered neighbor. It makes the same mountain
// contribute to either side of a seam without generating the neighboring chunk.
export function streamMountains(input: LandscapeInput, address: ChunkAddress): Mountain[] {
  const mountains: Mountain[] = [];
  for (let dz = -1; dz <= 1; dz++) {
    for (let dx = -1; dx <= 1; dx++) {
      const random = createRandom(chunkSeed(input.seed ^ 0x31ab, { x: address.x + dx, z: address.z + dz }));
      for (let i = 0; i < input.mountainCount; i++) {
        mountains.push({
          x: dx * input.width + random.range(-0.5, 0.5) * input.width,
          z: dz * input.width + random.range(-0.5, 0.5) * input.width,
          strength: input.mountainHeight * random.range(0.58, 1),
          radius: input.width * random.range(0.12, 0.27),
        });
      }
    }
  }
  return mountains;
}

export const RIVER_STEPS = 128;
export const RIVER_HALO = 32;

// Each row has stable east/west river corridors. The centerline is evaluated in
// world X; no endpoint, width, or water datum is chosen independently per chunk.
export function streamRivers(input: LandscapeInput, address: ChunkAddress): River[] {
  const random = createRandom(chunkSeed(input.seed ^ 0x54a7, { x: 0, z: address.z }));
  const result: River[] = [];
  for (let index = 0; index < input.riverCount; index++) {
    const phase = random.range(0, Math.PI * 2);
    const phase2 = random.range(0, Math.PI * 2);
    const lane = ((index + 0.5) / input.riverCount - 0.5) * input.width * 0.64;
    const amplitude = Math.min(input.width * 0.075, input.width * 0.19 / input.riverCount);
    const points = [];
    for (let i = -RIVER_HALO; i <= RIVER_STEPS + RIVER_HALO; i++) {
      const x = (i / RIVER_STEPS - 0.5) * input.width;
      const worldX = address.x * input.width + x;
      points.push({
        x,
        z: lane + amplitude * (Math.sin(worldX / 105 + phase) + 0.24 * Math.sin(worldX / 43 + phase2)),
      });
    }
    result.push({
      points,
      width: input.riverWidth,
      // The entire infinite meander fits this envelope, not just its current sample window.
      streamBounds: { minZ: lane - amplitude * 1.24, maxZ: lane + amplitude * 1.24 },
    });
  }
  return result;
}

export function streamMountainHeight(mountains: readonly Mountain[], x: number, z: number): number {
  let height = 0;
  for (const mountain of mountains) {
    const r2 = ((x - mountain.x) ** 2 + (z - mountain.z) ** 2) / mountain.radius ** 2;
    // Compact support prevents omitted distant mountain centers affecting seams.
    if (r2 < 1) height += mountain.strength * (1 - r2) ** 2;
  }
  return height;
}
