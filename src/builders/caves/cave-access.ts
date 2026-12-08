import * as THREE from 'three';
import type { WorldObject } from '../../core/world/world-object';
import { landscapeHeightAt } from '../landscape/landscape.builder';
import { containsCavePoint, insideOpening, type CaveVolume } from './cave-plan';

export function getCaveVolumes(landscape: WorldObject): readonly CaveVolume[] {
  return (landscape.userData.caveVolumes as CaveVolume[] | undefined) ?? [];
}

export function nearCaveEntrance(landscape: WorldObject, x: number, z: number, margin: number): boolean {
  return getCaveVolumes(landscape).some((volume) => insideOpening(volume, x, z, -margin));
}

/** Preserve the terrain floor outside openings and prevent flight through underground rock.
 * Substeps prevent boosted flight from tunneling across thin walls.
 */
export function resolveCaveFlight(
  landscape: WorldObject,
  from: THREE.Vector3,
  to: THREE.Vector3,
): THREE.Vector3 {
  const volumes = getCaveVolumes(landscape);
  const count = Math.max(1, Math.ceil(from.distanceTo(to) / 0.35));
  const result = from.clone();
  const target = new THREE.Vector3();
  for (let i = 1; i <= count; i++) {
    target.copy(from).lerp(to, i / count);
    const surface = landscapeHeightAt(landscape, target.x, target.z);
    if (target.y >= surface + 2.5) {
      result.copy(target);
      continue;
    }
    const opening = volumes.some((v) => insideOpening(v, target.x, target.z, 0.48));
    if (opening && target.y >= surface) {
      result.copy(target);
      continue;
    }
    const underground = volumes.some((v) =>
      [
        [0, 0, 0],
        [-0.45, 0, 0],
        [0.45, 0, 0],
        [0, -0.45, 0],
        [0, 0.45, 0],
        [0, 0, -0.45],
        [0, 0, 0.45],
      ].every(([dx, dy, dz]) => {
        const x = target.x + dx!,
          y = target.y + dy!,
          z = target.z + dz!;
        const ground = landscapeHeightAt(landscape, x, z);
        return (y >= ground && insideOpening(v, x, z, 0.1)) || containsCavePoint(v, x, y, z, ground);
      }),
    );
    if (underground) {
      result.copy(target);
      continue;
    }
    const previousSurface = landscapeHeightAt(landscape, result.x, result.z);
    if (result.y >= previousSurface && !volumes.some((v) => insideOpening(v, result.x, result.z, 0.1))) {
      target.y = Math.max(target.y, surface + 2.5);
      result.copy(target);
      continue;
    }
    break;
  }
  return result;
}
