import * as THREE from 'three';

/** Infinite backdrops are renderable but must not enlarge the framing bounds of finite models. */
export function presentationBounds(root: THREE.Object3D): THREE.Box3 {
  root.updateWorldMatrix(true, true);
  let hasBackdrop = false;
  root.traverse((node) => {
    if (node.userData.isSpaceBackdrop) hasBackdrop = true;
  });
  if (!hasBackdrop) return new THREE.Box3().setFromObject(root);
  const result = new THREE.Box3();
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh) || node.userData.isSpaceBackdrop) return;
    if (node instanceof THREE.InstancedMesh) {
      if (!node.boundingBox) node.computeBoundingBox();
      if (node.boundingBox) result.union(node.boundingBox.clone().applyMatrix4(node.matrixWorld));
    } else {
      if (!node.geometry.boundingBox) node.geometry.computeBoundingBox();
      if (node.geometry.boundingBox)
        result.union(node.geometry.boundingBox.clone().applyMatrix4(node.matrixWorld));
    }
  });
  if (result.isEmpty()) return new THREE.Box3().setFromObject(root);
  return result;
}
