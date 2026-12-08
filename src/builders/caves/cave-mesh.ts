import * as THREE from 'three';
import { cellKey, decodeCell, shaftWorldY, volumeCells, SHAFT_STRETCH, type CaveVolume } from './cave-plan';

type GridPoint = readonly [number, number, number];
const faces: { direction: GridPoint; corners: readonly GridPoint[] }[] = [
  {
    direction: [-1, 0, 0],
    corners: [
      [0, 0, 0],
      [0, 0, 1],
      [0, 1, 1],
      [0, 1, 0],
    ],
  },
  {
    direction: [1, 0, 0],
    corners: [
      [1, 0, 1],
      [1, 0, 0],
      [1, 1, 0],
      [1, 1, 1],
    ],
  },
  {
    direction: [0, -1, 0],
    corners: [
      [0, 0, 1],
      [0, 0, 0],
      [1, 0, 0],
      [1, 0, 1],
    ],
  },
  {
    direction: [0, 1, 0],
    corners: [
      [0, 1, 0],
      [0, 1, 1],
      [1, 1, 1],
      [1, 1, 0],
    ],
  },
  {
    direction: [0, 0, -1],
    corners: [
      [1, 0, 0],
      [0, 0, 0],
      [0, 1, 0],
      [1, 1, 0],
    ],
  },
  {
    direction: [0, 0, 1],
    corners: [
      [0, 0, 1],
      [1, 0, 1],
      [1, 1, 1],
      [0, 1, 1],
    ],
  },
];

/** Extract the union boundary, never the intersecting walls of independent tubes. */
export function createCaveGeometry(
  volume: CaveVolume,
  heightAt: (x: number, z: number) => number,
): THREE.BufferGeometry {
  const cells = volumeCells(volume);
  const masonry = new Set(volume.masonryCells);
  const masonryVertices: boolean[] = [];
  const vertices: THREE.Vector3[] = [];
  const gridVertices: GridPoint[] = [];
  const indices: number[] = [];
  const vertexIds = new Map<string, number>();
  const adjacency: Set<number>[] = [];
  function vertex(x: number, y: number, z: number): number {
    const key = cellKey(x, y, z);
    const known = vertexIds.get(key);
    if (known !== undefined) return known;
    const id = vertices.length;
    const px = volume.originX + x * volume.step;
    const pz = volume.originZ + z * volume.step;
    const py = y >= -SHAFT_STRETCH ? shaftWorldY(volume, y, heightAt(px, pz)) : volume.top + y * volume.step;
    vertices.push(new THREE.Vector3(px, py, pz));
    gridVertices.push([x, y, z]);
    let constructed = false;
    for (const dx of [-1, 0])
      for (const dy of [-1, 0])
        for (const dz of [-1, 0]) if (masonry.has(cellKey(x + dx, y + dy, z + dz))) constructed = true;
    masonryVertices.push(constructed);
    adjacency.push(new Set());
    vertexIds.set(key, id);
    return id;
  }
  for (const key of cells) {
    const [x, y, z] = decodeCell(key);
    for (const {
      direction: [dx, dy, dz],
      corners,
    } of faces) {
      if (cells.has(cellKey(x + dx, y + dy, z + dz))) continue;
      if (y === -1 && dy === 1) continue; // Leave the surface shaft genuinely open.
      const quad = corners.map(([a, b, c]) => vertex(x + a, y + b, z + c));
      const [a, b, c, d] = quad as [number, number, number, number];
      // Face winding is toward the empty cave, so lights illuminate the interior.
      indices.push(a, c, b, a, d, c);
      for (let i = 0; i < 4; i++) {
        const u = quad[i]!,
          v = quad[(i + 1) % 4]!;
        adjacency[u]!.add(v);
        adjacency[v]!.add(u);
      }
    }
  }
  // Smooth the voxel boundary without moving the exact terrain seam or narrowing a passage excessively.
  const original = vertices.map((v) => v.clone());
  for (let pass = 0; pass < 2; pass++) {
    const updated = vertices.map((v, i) => {
      if (masonryVertices[i] || gridVertices[i]![1] >= -SHAFT_STRETCH || !adjacency[i]!.size)
        return v.clone();
      const average = new THREE.Vector3();
      for (const neighbor of adjacency[i]!) average.add(vertices[neighbor]!);
      average.multiplyScalar(1 / adjacency[i]!.size);
      const result = v.clone().lerp(average, 0.62);
      const displacement = result.clone().sub(original[i]!);
      if (displacement.length() > volume.step * 0.42)
        result.copy(original[i]!).add(displacement.setLength(volume.step * 0.42));
      return result;
    });
    for (let i = 0; i < updated.length; i++) vertices[i] = updated[i]!;
  }
  const colors: number[] = [];
  const stone = new THREE.Color();
  const lighterStone = new THREE.Color('#90816b');
  const dressedStone = new THREE.Color('#827d72');
  for (let i = 0; i < vertices.length; i++) {
    const v = vertices[i]!;
    const layer = Math.sin(v.y * 1.6 + Math.sin(v.x * 0.19) * 1.3);
    const grit = Math.sin(v.x * 2.1 + v.z * 1.7) * Math.cos(v.y * 2.9 - v.z);
    stone.set('#625d52').lerp(lighterStone, 0.34 + layer * 0.18 + grit * 0.12);
    if (masonryVertices[i]) {
      // Alternating courses distinguish constructed rooms from the organic rock shell.
      const course = Math.floor(v.y / 0.85);
      const block = Math.floor((v.x + v.z + (course % 2) * 0.7) / 1.4);
      stone.copy(dressedStone).multiplyScalar(0.83 + 0.15 * Math.sin(course * 13.2 + block * 7.8));
    }
    colors.push(stone.r, stone.g, stone.b);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      vertices.flatMap((v) => [v.x, v.y, v.z]),
      3,
    ),
  );
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}
