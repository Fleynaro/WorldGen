import * as THREE from 'three';
import type { CityPoint, CityRoadRoute, RiverCrossing } from '../city-plan';
import { SIDEWALK_WIDTH } from '../city-geometry';

export type RoadSample = CityPoint & {
  elevation: number;
  readonly normalX: number;
  readonly normalZ: number;
  readonly groundElevation: number;
  readonly sidewalkOffset: number;
};
export type RoadProfile = {
  readonly route: CityRoadRoute;
  readonly samples: RoadSample[];
  readonly wet: readonly boolean[];
  readonly crossings: readonly RiverCrossing[];
};

export const ROAD_SURFACE_OFFSET = 0.10;
export const SIDEWALK_RISE = 0.13;

export function roadMaterials() {
  return {
    asphalt: new THREE.MeshStandardMaterial({ color: '#464a4c', roughness: 0.94 }),
    sidewalk: new THREE.MeshStandardMaterial({ color: '#b5b2a8', roughness: 0.91 }),
    junctionPaving: new THREE.MeshStandardMaterial({ color: '#b5b2a8', roughness: 0.91, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }),
    concrete: new THREE.MeshStandardMaterial({ color: '#8f918b', roughness: 0.88 }),
    white: new THREE.MeshStandardMaterial({ color: '#e8e6d9', roughness: 0.82 }),
    yellow: new THREE.MeshStandardMaterial({ color: '#d9ba55', roughness: 0.82 }),
    rail: new THREE.MeshStandardMaterial({ color: '#697478', roughness: 0.65, metalness: 0.35 }),
  };
}
export type RoadMaterials = ReturnType<typeof roadMaterials>;

export function crossPoint(sample: RoadSample, offset: number, rise = 0): THREE.Vector3 {
  return new THREE.Vector3(sample.x + sample.normalX * offset, sample.elevation + rise, sample.z + sample.normalZ * offset);
}

export function makeMesh(name: string, positions: number[], indices: number[], material: THREE.Material): THREE.Mesh {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.receiveShadow = true;
  return mesh;
}

/** Positive offset is left of the direction of travel. Both consumers use the same rows. */
export function makeStrip(
  samples: readonly RoadSample[], left: number, right: number,
  rise: (sample: RoadSample) => number, material: THREE.Material, name: string,
): THREE.Mesh {
  const positions: number[] = [];
  const indices: number[] = [];
  samples.forEach((sample, i) => {
    positions.push(...crossPoint(sample, left, rise(sample)).toArray(), ...crossPoint(sample, right, rise(sample)).toArray());
    if (i + 1 < samples.length) {
      const a = i * 2;
      indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  });
  return makeMesh(name, positions, indices, material);
}

export function addRoadSurface(
  root: THREE.Object3D, samples: readonly RoadSample[], width: number, name: string, materials: RoadMaterials,
): THREE.Mesh {
  const half = width / 2;
  const road = makeStrip(samples, half, -half, () => 0, materials.asphalt, name + ':asphalt');
  root.add(road);
  root.add(makeStrip(samples, half + SIDEWALK_WIDTH, half, (s) => s.sidewalkOffset, materials.sidewalk, name + ':sidewalk-left'));
  root.add(makeStrip(samples, -half, -half - SIDEWALK_WIDTH, (s) => s.sidewalkOffset, materials.sidewalk, name + ':sidewalk-right'));
  // Narrow vertical curb faces close the gap between the sidewalk and carriageway.
  for (const side of [-1, 1]) {
    const positions: number[] = [];
    const indices: number[] = [];
    samples.forEach((sample, i) => {
      positions.push(...crossPoint(sample, side * half).toArray(), ...crossPoint(sample, side * half, sample.sidewalkOffset).toArray());
      if (i + 1 < samples.length) {
        const a = i * 2;
        if (side > 0) indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        else indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    });
    root.add(makeMesh(name + ':curb:' + side, positions, indices, materials.concrete));
  }
  return road;
}

/** Emit lane paint as conforming strips, not flat boxes cutting across slopes. */
export function addLaneMarkings(
  root: THREE.Object3D, samples: readonly RoadSample[], width: number, lanes: number,
  materials: RoadMaterials, name: string, distanceOffset = 0,
): number {
  let distance = distanceOffset;
  let count = 0;
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1]!;
    const b = samples[i]!;
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    if (length < 1e-6) continue;
    const intervals: [number, number][] = [];
    // Global dash phase is independent of mesh segmentation and bridge seams.
    for (let dash = Math.floor(distance / 7) * 7; dash < distance + length; dash += 7) {
      const start = Math.max(0, dash - distance);
      const end = Math.min(length, dash + 3 - distance);
      if (end - start > 0.02) intervals.push([start, end]);
    }
    const interpolate = (t: number): RoadSample => {
      const nx = THREE.MathUtils.lerp(a.normalX, b.normalX, t);
      const nz = THREE.MathUtils.lerp(a.normalZ, b.normalZ, t);
      const norm = Math.hypot(nx, nz) || 1;
      return {
        x: THREE.MathUtils.lerp(a.x, b.x, t), z: THREE.MathUtils.lerp(a.z, b.z, t),
        elevation: THREE.MathUtils.lerp(a.elevation, b.elevation, t),
        normalX: nx / norm, normalZ: nz / norm,
        groundElevation: 0, sidewalkOffset: 0,
      };
    };
    for (const [from, to] of intervals) {
      const rows = [interpolate(from / length), interpolate(to / length)];
      for (let lane = 1; lane < lanes; lane++) {
        const offset = width * (lane / lanes - 0.5);
        root.add(makeStrip(rows, offset + 0.07, offset - 0.07, () => 0.017,
          lane * 2 === lanes ? materials.yellow : materials.white, name + ':mark:' + count++));
      }
    }
    distance += length;
  }
  return count;
}
