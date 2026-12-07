import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { BuilderKind, ObjectKind } from '../../../core/schema/common';
import { createRandom, stableId, type BuildContext } from '../../../core/builders/build-context';
import { defineBuilder } from '../../../core/builders/builder-registry';
import { WorldObject } from '../../../core/world/world-object';
import { AnchorKind } from '../../../core/world/anchor';
import { createChairMaterials } from './vector-chair.materials';
import {
  CHAIR_VECTOR_VERSION, VectorChairInputSchema, VectorChairPropertiesSchema,
  chairProfileFromVector, defaultChairProfile, type VectorChairInput,
} from './vector-chair.schema';

const lerp = THREE.MathUtils.lerp;
const clamp = THREE.MathUtils.clamp;
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
type Material = THREE.MeshStandardMaterial;

export const vectorChairBuilder = defineBuilder<VectorChairInput, WorldObject>({
  id: 'furniture.chair.vector',
  name: 'Vector chair',
  description: 'An experimental chair generated from normalized geometry, construction and PBR finish coordinates.',
  builderType: BuilderKind.Decoration,
  outputType: ObjectKind.Chair,
  inputSchema: VectorChairInputSchema,
  build(rawInput, context) {
    const input = VectorChairInputSchema.parse(rawInput, 'vectorChair.input');
    const p = input.profile ?? defaultChairProfile;
    const random = createRandom(input.seed);
    const displayName = 'Vector Chair';
    const description = 'A procedural chair built from a versioned normalized feature vector.';
    const chair = new WorldObject({
      id: stableId(context, 'vector-chair'),
      objectType: ObjectKind.Chair, displayName, description,
      builderId: 'furniture.chair.vector', seed: input.seed,
      propertySchema: VectorChairPropertiesSchema,
      properties: { displayName, description, profile: p, vectorVersion: CHAIR_VECTOR_VERSION },
    });
    chair.userData.previewStudioEnvironment = true;
    const { frame, fabric, accent, glow } = createChairMaterials(p, input.seed);
    const used = new Set<Material>();
    const add = (name: string, geometry: THREE.BufferGeometry, material: Material,
      position: THREE.Vector3, parent: THREE.Object3D = chair) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = 'vector-chair:' + name;
      mesh.position.copy(position);
      mesh.castShadow = mesh.receiveShadow = true;
      parent.add(mesh);
      used.add(material);
      return mesh;
    };
    const rounded = (w: number, h: number, d: number, amount: number) =>
      new RoundedBoxGeometry(w, h, d, 3, Math.min(w, h, d) * lerp(0.025, 0.48, amount));
    const box = (name: string, w: number, h: number, d: number, position: THREE.Vector3,
      material: Material = frame, amount = 0.4, parent: THREE.Object3D = chair) =>
      add(name, rounded(w, h, d, amount), material, position, parent);
    const ball = (name: string, position: THREE.Vector3, radius: number, material: Material,
      scale: THREE.Vector3, parent: THREE.Object3D = chair) => {
      const mesh = add(name, new THREE.SphereGeometry(radius, 16, 12), material, position, parent);
      mesh.scale.copy(scale);
      return mesh;
    };
    const cylinder = (name: string, a: THREE.Vector3, b: THREE.Vector3, r1: number, r2: number,
      material: Material = frame, sides = 24, parent: THREE.Object3D = chair) => {
      const direction = b.clone().sub(a);
      const mesh = add(name, new THREE.CylinderGeometry(r2, r1, direction.length(), sides),
        material, a.clone().lerp(b, 0.5), parent);
      mesh.quaternion.setFromUnitVectors(v(0, 1, 0), direction.normalize());
      return mesh;
    };
    const tube = (name: string, points: THREE.Vector3[], radius: number, material: Material = frame,
      parent: THREE.Object3D = chair) => {
      const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
      return add(name, new THREE.TubeGeometry(curve, Math.max(12, points.length * 6), radius, 10, false),
        material, v(0, 0, 0), parent);
    };
    const deform = (geometry: THREE.BufferGeometry, transform: (x: number, y: number, z: number) => THREE.Vector3) => {
      const positions = geometry.getAttribute('position');
      for (let i = 0; i < positions.count; i++) {
        const point = transform(positions.getX(i), positions.getY(i), positions.getZ(i));
        positions.setXYZ(i, point.x, point.y, point.z);
      }
      positions.needsUpdate = true;
      geometry.computeVertexNormals();
      geometry.computeBoundingBox();
      return geometry;
    };

    const w = lerp(0.38, 0.94, p.seatWidth);
    const d = lerp(0.36, 0.85, p.seatDepth);
    const h = lerp(0.31, 0.86, p.seatHeight);
    const thickness = lerp(0.025, 0.14, p.seatThickness);
    const pad = p.seatPadding < 0.025 ? 0 : lerp(0.012, 0.13, p.seatPadding);
    const supportY = h - thickness * 0.75;
    const radius = Math.min(w, d) * lerp(0.022, 0.12, p.legThickness);
    const dish = p.seatDish * 0.025;
    const taper = (p.seatTaper - 0.5) * 0.34;
    const seatShape = (width: number, height: number, depth: number, roundness: number) =>
      deform(rounded(width, height, depth, roundness), (x, y, z) => {
        const longitudinal = clamp(z / (depth / 2), -1, 1);
        const central = Math.max(0, 1 - (x / (width / 2)) ** 2) * Math.max(0, 1 - longitudinal ** 2);
        return v(x * (1 - taper * longitudinal), y - dish * central, z);
      });
    add('seat-frame', seatShape(w, thickness, d, p.seatRoundness), frame, v(0, h - thickness / 2, 0));
    if (pad > 0)
      add('seat-cushion', seatShape(w * 0.95, pad, d * 0.95, p.seatRoundness), fabric, v(0, h + pad / 2 - 0.004, 0));
    const topY = h + Math.max(0, pad - 0.004);
    const usableY = topY - dish;
    const railX = w * 0.37;
    const railZ = d * 0.36;
    const feetX = railX * lerp(1, 1.38, p.legSplay);
    const feetZ = railZ * lerp(1, 1.38, p.legSplay);
    const base = Math.min(5, Math.floor(p.baseTopology * 6));

    // The normalized topology selector chooses construction, not a historical style.
    if (base === 0) {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const jitter = p.handmade * 0.012;
        const bottom = v(sx * feetX + random.range(-jitter, jitter), 0, sz * feetZ + random.range(-jitter, jitter));
        const top = v(sx * railX * (1 - taper * sz), supportY, sz * railZ);
        const axis = top.clone().sub(bottom);
        const length = axis.length();
        const side = Math.round(4 + p.legRoundness * 20);
        const rings = [new THREE.Vector2(0, 0)];
        for (let i = 0; i <= 24; i++) {
          const t = i / 24;
          const tapered = lerp(1 - p.legTaper * 0.65, 1, t);
          const turned = 1 + p.legTurning * (0.24 * Math.sin(t * Math.PI * 5) + 0.16 * Math.sin(t * Math.PI * 11));
          rings.push(new THREE.Vector2(radius * tapered * turned, length * t));
        }
        rings.push(new THREE.Vector2(0, length));
        const geometry = deform(new THREE.LatheGeometry(rings, side), (x, y, z) =>
          v(x + sx * Math.sin(Math.PI * y / length) * p.legCurve * w * 0.11,
            y, z + sz * Math.sin(Math.PI * y / length) * p.legCurve * d * 0.08));
        const mesh = add('leg', geometry, frame, bottom);
        mesh.quaternion.setFromUnitVectors(v(0, 1, 0), axis.normalize());
        if (p.footDetail > 0.12)
          cylinder('foot-shoe', v(bottom.x, 0, bottom.z), v(bottom.x, 0.012 + p.footDetail * 0.028, bottom.z),
            radius * 0.85, radius * 0.82, accent);
      }
      if (p.braceStrength > 0.12) {
        const y = supportY * 0.38;
        const bx = lerp(feetX, railX, 0.38);
        const bz = lerp(feetZ, railZ, 0.38);
        for (const sx of [-1, 1])
          cylinder('side-stretcher', v(sx * bx, y, -bz), v(sx * bx, y, bz), radius * p.braceStrength * 0.65, radius * p.braceStrength * 0.65);
        cylinder('rear-stretcher', v(-bx, y, -bz), v(bx, y, -bz), radius * p.braceStrength * 0.65, radius * p.braceStrength * 0.65);
      }
    } else if (base === 1 || base === 2) {
      const r = radius * 0.67;
      for (const sx of [-1, 1]) {
        const x = sx * railX;
        const footX = sx * feetX;
        const bend = lerp(0.02, 0.11, p.legCurve);
        const points = base === 1
          ? [v(x, supportY, -railZ), v(x, supportY * 0.48, -feetZ), v(footX, r, -feetZ + bend),
             v(footX, r, feetZ - bend), v(x, supportY * 0.48, feetZ), v(x, supportY, railZ)]
          : [v(x, supportY, -railZ), v(x, supportY, railZ), v(x, supportY * 0.48, feetZ),
             v(footX, r, feetZ - bend), v(footX, r, -feetZ)];
        // Explicit straight sections prevent spline overshoot through the ground.
        for (let i = 1; i < points.length; i++)
          cylinder('tube-base', points[i - 1]!, points[i]!, r, r);
        for (const point of points) ball('tube-joint', point, r, frame, v(1, 1, 1));
      }
      cylinder('base-crossbar', v(-feetX, r, -feetZ + 0.025), v(feetX, r, -feetZ + 0.025), r, r);
    } else if (base === 3 || base === 4) {
      const span = Math.max(w, d) * lerp(0.43, 0.7, p.legSplay);
      const bottomY = base === 4 ? 0.07 : 0.045;
      cylinder('central-column', v(0, bottomY, 0), v(0, supportY, 0), radius * 2.2, radius * 1.5);
      cylinder('column-collar', v(0, supportY - 0.05, 0), v(0, supportY, 0), radius * 2.4, radius * 2.4, accent);
      if (base === 3)
        cylinder('pedestal', v(0, 0, 0), v(0, bottomY + 0.015, 0), span, span * 0.72);
      else {
        const wheel = 0.035;
        for (let i = 0; i < 5; i++) {
          const angle = i * Math.PI * 2 / 5;
          const x = Math.cos(angle) * span;
          const z = Math.sin(angle) * span;
          cylinder('star-spoke', v(0, bottomY + 0.02, 0), v(x, bottomY, z), radius * 0.9, radius * 0.7);
          const direction = v(-Math.sin(angle), 0, Math.cos(angle)).multiplyScalar(0.021);
          cylinder('caster-stem', v(x, wheel, z), v(x, bottomY, z), wheel * 0.45, wheel * 0.45, accent);
          cylinder('caster-wheel', v(x, wheel, z).sub(direction), v(x, wheel, z).add(direction), wheel, wheel, frame, 24);
        }
      }
    } else {
      box('plinth', w * 0.72, supportY, d * 0.72, v(0, supportY / 2, 0), frame, p.legRoundness);
      if (p.footDetail > 0.12) box('plinth-foot', w * 0.84, 0.035, d * 0.84, v(0, 0.0175, 0), accent);
    }

    const backH = lerp(0.19, 0.96, p.backHeight);
    const backW = w * lerp(0.65, 1.12, p.backWidth);
    const backT = lerp(0.018, 0.12, p.backThickness);
    const back = new THREE.Group();
    back.position.set(0, h - thickness * 0.25, -d * 0.43);
    back.rotation.x = -lerp(0.015, 0.52, p.backLean);
    chair.add(back);
    const wrap = p.backWrap * Math.min(backW, d) * 0.23;
    const crown = p.backCrown * backH * 0.16;
    const widthAt = (t: number) => backW * (1 + (p.backTaper - 0.5) * (t - 0.5) * 0.8);
    const backPoint = (u: number, t: number, offset = 0) =>
      v(u * widthAt(t) / 2, t * backH + crown * t ** 3 * (1 - u * u), wrap * u * u + offset);
    const backLine = (t: number, offset = 0) =>
      Array.from({ length: 9 }, (_, i) => backPoint(i / 4 - 1, t, offset));
    const backPanel = (name: string, widthScale: number, heightScale: number, depth: number,
      offset: number, material: Material, roundness: number) => {
      const geometry = deform(rounded(backW * widthScale, backH * heightScale, depth, roundness), (x, y, z) => {
        const u = x / (backW / 2);
        const t = clamp(y / backH + 0.5, 0, 1);
        const point = backPoint(u, t, offset + z);
        return point;
      });
      return add(name, geometry, material, v(0, 0, 0), back);
    };
    const backStyle = Math.min(3, Math.floor(p.backTopology * 4));
    if (p.backPresence >= 0.2) {
      const postR = Math.min(backW * 0.075, radius * 0.9);
      if (backStyle === 0 || backStyle === 3) {
        backPanel('back-shell', 1, 1, backT, 0, frame, backStyle === 3 ? 0.95 : p.seatRoundness);
      } else {
        for (const sx of [-1, 1])
          tube('back-post', [backPoint(sx, 0), backPoint(sx, 0.5), backPoint(sx, 1)], postR, frame, back);
        tube('back-top-rail', backLine(1), postR, frame, back);
        tube('back-bottom-rail', backLine(0.12), postR, frame, back);
        const count = Math.round(lerp(3, 10, p.slatDensity));
        for (let i = 1; i <= count; i++) {
          const t = i / (count + 1);
          if (backStyle === 1) tube('horizontal-slat', backLine(0.12 + t * 0.8), postR * 0.65, frame, back);
          else tube('vertical-spindle', [backPoint(2 * t - 1, 0.12), backPoint(2 * t - 1, 0.55),
            backPoint(2 * t - 1, 1)], postR * 0.48, frame, back);
        }
      }
      const backPad = p.backPadding < 0.04 ? 0 : lerp(0.015, 0.12, p.backPadding);
      if (backPad > 0 && (backStyle === 0 || backStyle === 3)) {
        backPanel('back-cushion', 0.85, 0.84, backPad, backT / 2 + backPad / 2 - 0.006, fabric, 0.95);
        if (p.tufting > 0.15) {
          const rows = Math.round(lerp(2, 6, p.tufting));
          const columns = Math.round(lerp(2, 5, p.tufting));
          for (let row = 0; row < rows; row++) for (let col = 0; col < columns; col++) {
            const u = lerp(-0.62, 0.62, (col + 0.5 * (row % 2) + 0.25) / columns);
            const t = lerp(0.23, 0.78, row / Math.max(1, rows - 1));
            const point = backPoint(u, t, backT / 2 + backPad - 0.006);
            ball('tuft-button', point, 0.008 + p.tufting * 0.005, accent, v(1, 1, 0.45), back);
          }
        }
      }
      if (p.trimAmount > 0.08) {
        const r = lerp(0.003, 0.013, p.trimAmount);
        const trimOffset = backStyle === 0 || backStyle === 3 ? backT / 2 : postR * 0.5;
        tube('crown-trim', backLine(0.97, trimOffset), r, accent, back);
        for (const sx of [-1, 1])
          tube('back-edge-trim', [backPoint(sx, 0.12, trimOffset), backPoint(sx, 0.52, trimOffset),
            backPoint(sx, 0.97, trimOffset)], r, accent, back);
      }
      if (p.ornamentation > 0.15) {
        const count = Math.round(lerp(3, 13, p.ornamentation));
        const r = lerp(0.009, 0.028, p.ornamentScale);
        for (let i = 0; i < count; i++) {
          const u = lerp(-0.84, 0.84, i / (count - 1));
          const point = backPoint(u, 0.985, backT / 2);
          ball('crown-relief', point, r, accent, v(0.65, 1.4, 0.55), back);
        }
        for (const sx of [-1, 1])
          ball('finial', backPoint(sx, 1), r * 1.35, accent, v(0.8, 1.6, 0.8), back);
      }
    }
    if (p.armPresence > 0.25) {
      const armH = topY + lerp(0.10, 0.34, p.armHeight);
      const armR = lerp(0.013, 0.048, p.armWidth) * lerp(0.75, 1, p.armPresence);
      for (const sx of [-1, 1]) {
        const x = sx * (w / 2 - armR);
        const front = v(x, armH, d * 0.32);
        const rear = v(x, armH - p.armCurve * 0.045, -d * 0.34);
        const middle = v(x + sx * p.armCurve * 0.045, armH + p.armCurve * 0.028, 0);
        cylinder('arm-front-post', v(x * 0.92, h - thickness * 0.4, d * 0.3), front, armR * 0.55, armR * 0.55);
        cylinder('arm-rear-post', v(x * 0.92, h - thickness * 0.4, -d * 0.32), rear, armR * 0.55, armR * 0.55);
        tube('armrest', [rear, middle, front], armR, frame);
        ball('arm-end', front, armR, frame, v(1, 1, 1));
        ball('arm-end', rear, armR, frame, v(1, 1, 1));
        if (p.armPadding > 0.1)
          tube('arm-upholstery', [rear, middle, front].map(point => point.clone().add(v(0, armR * 0.55, 0))),
            armR * lerp(0.65, 1.1, p.armPadding), fabric);
      }
    }
    // Follow the rounded seat perimeter instead of placing a rectangular trim through its corners.
    const perimeter = (y: number, inset: number) => Array.from({ length: 49 }, (_, i) => {
      const a = i * Math.PI * 2 / 48;
      const exponent = lerp(0.22, 0.52, p.seatRoundness);
      const z = Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** exponent * d * inset;
      const x = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** exponent * w * inset * (1 - taper * z / (d / 2));
      return v(x, y, z);
    });
    if (p.trimAmount > 0.08)
      tube('seat-trim', perimeter(h - thickness * 0.52, 0.49), lerp(0.002, 0.009, p.trimAmount), accent);
    if (pad > 0 && p.piping > 0.08)
      tube('cushion-piping', perimeter(h + pad * 0.47, 0.465), lerp(0.002, 0.007, p.piping), accent);
    if (p.illumination > 0.08)
      tube('emissive-inlay', perimeter(h - thickness * 0.8, 0.49), lerp(0.0015, 0.005, p.illumination), glow);
    if (p.hardware > 0.1) {
      const count = Math.round(lerp(2, 6, p.hardware));
      for (const side of [-1, 1]) for (let i = 0; i < count; i++)
        ball('frame-fastener', v(side * w * 0.48, h - thickness * 0.5, lerp(-d * 0.3, d * 0.3, i / (count - 1))),
          0.005 + p.hardware * 0.004, accent, v(0.4, 1, 1));
    }
    // A conservative central placement surface remains usable with tapered or rounded seats.
    chair.addAnchor({
      id: chair.metadata.id + ':seat', name: 'Chair seat', type: AnchorKind.PlacementSurface,
      description: 'Central seating surface, in chair-local coordinates.',
      position: [0, usableY, 0],
      shape: { kind: 'surface', vertices: [
        [-w * 0.3, 0, -d * 0.3], [w * 0.3, 0, -d * 0.3],
        [w * 0.3, 0, d * 0.3], [-w * 0.3, 0, d * 0.3],
      ] },
      visible: false, tags: ['furniture', 'seat', 'placement'],
    });
    for (const material of [frame, fabric, accent, glow]) {
      if (used.has(material)) continue;
      material.map?.dispose();
      material.bumpMap?.dispose();
      material.roughnessMap?.dispose();
      material.dispose();
    }
    return chair;
  },
});

// Numeric vectors and GUI profiles enter exactly the same schema-driven builder.
export function buildVectorChair(seed: number, vector: ArrayLike<number>, context: BuildContext): WorldObject {
  return vectorChairBuilder.build({ seed, profile: chairProfileFromVector(vector) }, context);
}
