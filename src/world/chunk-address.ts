/** Chunk coordinates refer to square tiles centered on integer multiples of the tile size. */
export type ChunkAddress = { readonly x: number; readonly z: number };

export function chunkAt(x: number, z: number, size: number): ChunkAddress {
  return { x: Math.floor(x / size + 0.5), z: Math.floor(z / size + 0.5) };
}

export function chunkKey(address: ChunkAddress): string {
  return `${address.x},${address.z}`;
}

/** A stable coordinate hash: generation never consumes a shared traversal-order RNG. */
export function chunkSeed(seed: number, address: ChunkAddress): number {
  let value = Math.imul(address.x ^ seed, 0x85ebca6b) ^ Math.imul(address.z, 0xc2b2ae35);
  value = Math.imul(value ^ (value >>> 16), 0x7feb352d);
  return (value ^ (value >>> 15)) >>> 0;
}

export function chunkNeighborhood(center: ChunkAddress, radius: number): ChunkAddress[] {
  const result: ChunkAddress[] = [];
  for (let z = -radius; z <= radius; z++)
    for (let x = -radius; x <= radius; x++) result.push({ x: center.x + x, z: center.z + z });
  return result.sort(
    (a, b) =>
      (a.x - center.x) ** 2 + (a.z - center.z) ** 2 -
      ((b.x - center.x) ** 2 + (b.z - center.z) ** 2),
  );
}
