import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { BuilderKind, ObjectKind } from '../../../core/schema/common';
import { createRandom, stableId, type BuildContext } from '../../../core/builders/build-context';
import { defineBuilder } from '../../../core/builders/builder-registry';
import { WorldObject } from '../../../core/world/world-object';
import { AnchorKind } from '../../../core/world/anchor';
import { createChairMaterials } from './vector-chair.materials';
import { resolveChairProfile } from './vector-chair.high-profile';
import {
  CHAIR_VECTOR_VERSION,
  VectorChairInputSchema,
  VectorChairPropertiesSchema,
  chairProfileFromVector,
  type ChairProfile,
  type VectorChairInput,
} from './vector-chair.schema';

const lerp = THREE.MathUtils.lerp;
const clamp = THREE.MathUtils.clamp;
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
type Material = THREE.MeshStandardMaterial;

export const vectorChairBuilder = defineBuilder<VectorChairInput, WorldObject>({
  id: 'furniture.chair.vector',
  name: 'Vector chair',
  description:
    'An experimental chair generated from normalized geometry, construction and PBR finish coordinates.',
  builderType: BuilderKind.Decoration,
  outputType: ObjectKind.Chair,
  inputSchema: VectorChairInputSchema,
  inputEditor: {
    resolve(input) {
      const parsed = VectorChairInputSchema.parse(input);
      return { ...parsed, profile: resolveChairProfile(parsed) };
    },
    isReadOnly(input, path) {
      return path[0] === 'profile'
        ? input.useHighProfile === true
        : path[0] === 'highProfile'
          ? input.useHighProfile !== true
          : false;
    },
    initiallyExpanded: ['highProfile'],
  },
  build(rawInput, context) {
    const input = VectorChairInputSchema.parse(rawInput, 'vectorChair.input');
    return buildChairGeometry(input.seed, resolveChairProfile(input), context);
  },
});

// Geometry deliberately has no access to the semantic profile or its toggle.
function buildChairGeometry(seed: number, p: ChairProfile, context: BuildContext): WorldObject {
  const random = createRandom(seed);
  const displayName = 'Vector Chair';
  const description = 'A procedural chair built from a versioned normalized feature vector.';
  const chair = new WorldObject({
    id: stableId(context, 'vector-chair'),
    objectType: ObjectKind.Chair,
    displayName,
    description,
    builderId: 'furniture.chair.vector',
    seed,
    propertySchema: VectorChairPropertiesSchema,
    properties: { displayName, description, profile: p, vectorVersion: CHAIR_VECTOR_VERSION },
  });
  chair.userData.previewStudioEnvironment = true;
  const { frame, fabric, accent, glow } = createChairMaterials(p, seed);
  const used = new Set<Material>();
  const add = (
    name: string,
    geometry: THREE.BufferGeometry,
    material: Material,
    position: THREE.Vector3,
    parent: THREE.Object3D = chair,
  ) => {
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
  const box = (
    name: string,
    w: number,
    h: number,
    d: number,
    position: THREE.Vector3,
    material: Material = frame,
    amount = 0.4,
    parent: THREE.Object3D = chair,
  ) => add(name, rounded(w, h, d, amount), material, position, parent);
  const ball = (
    name: string,
    position: THREE.Vector3,
    radius: number,
    material: Material,
    scale: THREE.Vector3,
    parent: THREE.Object3D = chair,
  ) => {
    const mesh = add(name, new THREE.SphereGeometry(radius, 16, 12), material, position, parent);
    mesh.scale.copy(scale);
    return mesh;
  };
  const cylinder = (
    name: string,
    a: THREE.Vector3,
    b: THREE.Vector3,
    r1: number,
    r2: number,
    material: Material = frame,
    sides = 24,
    parent: THREE.Object3D = chair,
  ) => {
    const direction = b.clone().sub(a);
    const mesh = add(
      name,
      new THREE.CylinderGeometry(r2, r1, direction.length(), sides),
      material,
      a.clone().lerp(b, 0.5),
      parent,
    );
    mesh.quaternion.setFromUnitVectors(v(0, 1, 0), direction.normalize());
    return mesh;
  };
  const tube = (
    name: string,
    points: THREE.Vector3[],
    radius: number,
    material: Material = frame,
    parent: THREE.Object3D = chair,
  ) => {
    const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
    return add(
      name,
      new THREE.TubeGeometry(curve, Math.max(12, points.length * 6), radius, 10, false),
      material,
      v(0, 0, 0),
      parent,
    );
  };
  const deform = (
    geometry: THREE.BufferGeometry,
    transform: (x: number, y: number, z: number) => THREE.Vector3,
  ) => {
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

  // A subdivided volume preserves curvature across the broad faces, not just the bevel.
  const sculptedBox = (w: number, h: number, d: number, amount: number, axes: [number, number, number]) => {
    const geometry = new THREE.BoxGeometry(w, h, d, ...axes);
    const r = Math.min(w, h, d) * lerp(0.015, 0.42, amount);
    return deform(geometry, (x, y, z) => {
      const core = v(
        clamp(x, -w / 2 + r, w / 2 - r),
        clamp(y, -h / 2 + r, h / 2 - r),
        clamp(z, -d / 2 + r, d / 2 - r),
      );
      return core.clone().add(v(x, y, z).sub(core).normalize().multiplyScalar(r));
    });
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
  const footprint = (x: number, z: number, width: number, depth: number) => {
    const u = clamp(x / (width / 2), -1, 1);
    const t = clamp(z / (depth / 2), -1, 1);
    return v(
      x * Math.sqrt(1 - (p.seatOutline * t * t) / 2) * (1 - taper * t),
      0,
      z * Math.sqrt(1 - (p.seatOutline * u * u) / 2),
    );
  };
  const seatShape = (width: number, height: number, depth: number, roundness: number) =>
    deform(sculptedBox(width, height, depth, roundness, [20, 4, 20]), (x, y, z) => {
      const longitudinal = clamp(z / (depth / 2), -1, 1);
      const central = Math.max(0, 1 - (x / (width / 2)) ** 2) * Math.max(0, 1 - longitudinal ** 2);
      const point = footprint(x, z, width, depth);
      point.y = y - dish * central;
      return point;
    });
  if (p.seatSlats > 0.4 && pad === 0 && p.seatOutline < 0.5) {
    const count = Math.round(lerp(3, 8, p.seatSlats));
    for (let i = 0; i < count; i++) {
      const z = -d / 2 + ((i + 0.5) * d) / count;
      box(
        'seat-plank',
        w * (1 - (taper * z) / (d / 2)),
        thickness,
        (d / count) * 0.91,
        v(0, h - thickness / 2, z),
        frame,
        p.seatRoundness,
      );
    }
    for (const sx of [-1, 1])
      box('plank-support', w * 0.1, thickness * 0.7, d * 0.83, v(sx * w * 0.31, h - thickness * 1.2, 0));
  } else {
    add('seat-frame', seatShape(w, thickness, d, p.seatRoundness), frame, v(0, h - thickness / 2, 0));
  }
  if (pad > 0)
    add(
      'seat-cushion',
      seatShape(w * 0.95, pad, d * 0.95, p.seatRoundness),
      fabric,
      v(0, h + pad / 2 - 0.004, 0),
    );
  const topY = h + Math.max(0, pad - 0.004);
  const usableY = topY - (p.seatSlats > 0.4 && pad === 0 && p.seatOutline < 0.5 ? 0 : dish);
  const railX = w * lerp(0.37, 0.29, p.seatOutline);
  const railZ = d * lerp(0.36, 0.29, p.seatOutline);
  const feetX = railX * lerp(1, 1.38, p.legSplay);
  const feetZ = railZ * lerp(1, 1.38, p.legSplay);
  const base = Math.min(5, Math.floor(p.baseTopology * 6));
  const extension = Math.min(4, Math.floor(p.supportExtension * 5));
  const apronH = Math.min(supportY * 0.55, p.apron * 0.17);
  if (apronH > 0.02) {
    // A solid, tapered underside unites the supports with the seat.
    add(
      'seat-apron',
      seatShape(w * 0.83, apronH, d * 0.84, p.seatRoundness),
      frame,
      v(0, h - thickness - apronH / 2 + 0.006, 0),
    );
  }

  // The normalized topology selector chooses construction, not a historical style.
  if (extension === 1) {
    // Three radial legs: a distinctly different compact stool construction.
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3;
      const top = v(Math.cos(a) * railX, supportY, Math.sin(a) * railZ);
      const bottom = v(Math.cos(a) * feetX, 0, Math.sin(a) * feetZ);
      cylinder('tripod-leg', bottom, top, radius * 0.7, radius, frame, Math.round(4 + p.legRoundness * 20));
    }
  } else if (extension === 2) {
    // Rocker contact curves rise toward both ends; legs meet their actual rail heights.
    const r = radius * 0.68;
    const span = d * 0.75;
    const railY = (z: number) => r + Math.max(0.045, d * 0.14) * (z / span) ** 2;
    for (const sx of [-1, 1]) {
      const x = sx * feetX;
      const points = Array.from({ length: 13 }, (_, i) => {
        const z = lerp(-span, span, i / 12);
        return v(x, railY(z), z);
      });
      tube('rocker-rail', points, r);
      for (const sz of [-1, 1])
        cylinder(
          'rocker-leg',
          v(x, railY(sz * railZ), sz * railZ),
          v(sx * railX, supportY, sz * railZ),
          radius * 0.7,
          radius,
        );
    }
  } else if (extension === 3) {
    for (const sx of [-1, 1]) {
      const x = sx * railX;
      for (const sz of [-1, 1])
        cylinder('crossed-leg', v(x, 0, sz * feetZ), v(x, supportY, -sz * railZ), radius, radius, frame, 12);
      cylinder(
        'crossed-hinge',
        v(x - radius, supportY / 2, 0),
        v(x + radius, supportY / 2, 0),
        radius * 1.25,
        radius * 1.25,
        accent,
      );
    }
    cylinder(
      'crossed-brace',
      v(-railX, supportY / 2, 0),
      v(railX, supportY / 2, 0),
      radius * 0.6,
      radius * 0.6,
    );
  } else if (extension === 4) {
    for (const sx of [-1, 1]) {
      const x = sx * railX * 0.9;
      box('slab-support', radius * 2.4, supportY, d * 0.72, v(x, supportY / 2, 0), frame, p.legRoundness);
      if (p.footDetail > 0.1) box('slab-foot', radius * 3.2, 0.035, d * 0.83, v(x, 0.0175, 0), accent);
    }
  } else if (base === 0) {
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const jitter = p.handmade * 0.012;
        const bottom = v(
          sx * feetX + random.range(-jitter, jitter),
          0,
          sz * feetZ + random.range(-jitter, jitter),
        );
        const top = v(sx * railX * (1 - taper * sz), supportY, sz * railZ);
        const axis = top.clone().sub(bottom);
        const length = axis.length();
        const side = Math.round(4 + p.legRoundness * 20);
        const rings = [new THREE.Vector2(0, 0)];
        for (let i = 0; i <= 24; i++) {
          const t = i / 24;
          const tapered = lerp(1 - p.legTaper * 0.65, 1, t);
          const turned =
            1 + p.legTurning * (0.24 * Math.sin(t * Math.PI * 5) + 0.16 * Math.sin(t * Math.PI * 11));
          rings.push(new THREE.Vector2(radius * tapered * turned, length * t));
        }
        rings.push(new THREE.Vector2(0, length));
        const geometry = deform(new THREE.LatheGeometry(rings, side), (x, y, z) =>
          v(
            x + sx * Math.sin((Math.PI * y) / length) * p.legCurve * w * 0.11,
            y,
            z + sz * Math.sin((Math.PI * y) / length) * p.legCurve * d * 0.08,
          ),
        );
        const mesh = add('leg', geometry, frame, bottom);
        mesh.quaternion.setFromUnitVectors(v(0, 1, 0), axis.normalize());
        if (p.footDetail > 0.12)
          cylinder(
            'foot-shoe',
            v(bottom.x, 0, bottom.z),
            v(bottom.x, 0.012 + p.footDetail * 0.028, bottom.z),
            radius * 0.85,
            radius * 0.82,
            accent,
          );
      }
    if (p.braceStrength > 0.12) {
      const y = supportY * 0.38;
      const bx = lerp(feetX, railX, 0.38);
      const bz = lerp(feetZ, railZ, 0.38);
      for (const sx of [-1, 1])
        cylinder(
          'side-stretcher',
          v(sx * bx, y, -bz),
          v(sx * bx, y, bz),
          radius * p.braceStrength * 0.65,
          radius * p.braceStrength * 0.65,
        );
      cylinder(
        'rear-stretcher',
        v(-bx, y, -bz),
        v(bx, y, -bz),
        radius * p.braceStrength * 0.65,
        radius * p.braceStrength * 0.65,
      );
    }
  } else if (base === 1 || base === 2) {
    const r = radius * 0.67;
    for (const sx of [-1, 1]) {
      const x = sx * railX;
      const footX = sx * feetX;
      const bend = lerp(0.02, 0.11, p.legCurve);
      const points =
        base === 1
          ? [
              v(x, supportY, -railZ),
              v(x, supportY * 0.48, -feetZ),
              v(footX, r, -feetZ + bend),
              v(footX, r, feetZ - bend),
              v(x, supportY * 0.48, feetZ),
              v(x, supportY, railZ),
            ]
          : [
              v(x, supportY, -railZ),
              v(x, supportY, railZ),
              v(x, supportY * 0.48, feetZ),
              v(footX, r, feetZ - bend),
              v(footX, r, -feetZ),
            ];
      // Explicit straight sections prevent spline overshoot through the ground.
      for (let i = 1; i < points.length; i++) cylinder('tube-base', points[i - 1]!, points[i]!, r, r);
      for (const point of points) ball('tube-joint', point, r, frame, v(1, 1, 1));
    }
    cylinder('base-crossbar', v(-feetX, r, -feetZ + 0.025), v(feetX, r, -feetZ + 0.025), r, r);
  } else if (base === 3 || base === 4) {
    const span = Math.max(w, d) * lerp(0.43, 0.7, p.legSplay);
    const bottomY = base === 4 ? 0.07 : 0.045;
    cylinder('central-column', v(0, bottomY, 0), v(0, supportY, 0), radius * 2.2, radius * 1.5);
    cylinder(
      'column-collar',
      v(0, supportY - 0.05, 0),
      v(0, supportY, 0),
      radius * 2.4,
      radius * 2.4,
      accent,
    );
    if (base === 3) cylinder('pedestal', v(0, 0, 0), v(0, bottomY + 0.015, 0), span, span * 0.72);
    else {
      const wheel = 0.035;
      for (let i = 0; i < 5; i++) {
        const angle = (i * Math.PI * 2) / 5;
        const x = Math.cos(angle) * span;
        const z = Math.sin(angle) * span;
        cylinder('star-spoke', v(0, bottomY + 0.02, 0), v(x, bottomY, z), radius * 0.9, radius * 0.7);
        const direction = v(-Math.sin(angle), 0, Math.cos(angle)).multiplyScalar(0.021);
        cylinder('caster-stem', v(x, wheel, z), v(x, bottomY, z), wheel * 0.45, wheel * 0.45, accent);
        cylinder(
          'caster-wheel',
          v(x, wheel, z).sub(direction),
          v(x, wheel, z).add(direction),
          wheel,
          wheel,
          frame,
          24,
        );
      }
    }
  } else {
    box('plinth', w * 0.72, supportY, d * 0.72, v(0, supportY / 2, 0), frame, p.legRoundness);
    if (p.footDetail > 0.12) box('plinth-foot', w * 0.84, 0.035, d * 0.84, v(0, 0.0175, 0), accent);
  }

  if (p.footrest > 0.15) {
    const y = supportY * 0.32;
    cylinder(
      'footrest',
      v(-railX, y, railZ),
      v(railX, y, railZ),
      lerp(0.008, 0.028, p.footrest),
      lerp(0.008, 0.028, p.footrest),
      frame,
    );
    for (const sx of [-1, 1])
      cylinder(
        'footrest-mount',
        v(sx * railX, y, railZ),
        v(sx * railX, supportY, railZ * 0.75),
        radius * 0.45,
        radius * 0.45,
        frame,
      );
  }

  const backH = lerp(0.19, 1.16, p.backHeight);
  const backW = w * lerp(0.65, 1.12, p.backWidth);
  const backT = lerp(0.018, 0.12, p.backThickness);
  const back = new THREE.Group();
  back.position.set(0, h - thickness * 0.25, -d * 0.43);
  back.rotation.x = -lerp(0.015, 0.52, p.backLean);
  chair.add(back);
  const wrap = p.backWrap * Math.min(backW, d) * 0.23;
  const crown = p.backCrown * backH * 0.16;
  const widthAt = (t: number) =>
    backW *
    (1 + (p.backTaper - 0.5) * (t - 0.5) * 0.8) *
    (1 - p.backOutline * (0.36 * (1 - t) ** 4 + 0.48 * t ** 7));
  const backPoint = (u: number, t: number, offset = 0) =>
    v(
      (u * widthAt(t)) / 2,
      t * backH + crown * t ** 3 * (1 - u * u),
      wrap * u * u +
        p.backWing * Math.min(backW, d) * 0.34 * Math.abs(u) ** 3 * Math.sin(Math.PI * t * 0.8) +
        offset,
    );
  const backLine = (t: number, offset = 0) =>
    Array.from({ length: 9 }, (_, i) => backPoint(i / 4 - 1, t, offset));
  const backPanel = (
    name: string,
    widthScale: number,
    heightScale: number,
    depth: number,
    offset: number,
    material: Material,
    roundness: number,
    center = 0.5,
  ) => {
    const geometry = deform(
      sculptedBox(backW * widthScale, backH * heightScale, depth, roundness, [20, 24, 4]),
      (x, y, z) => {
        const u = x / (backW / 2);
        const t = clamp(y / backH + center, 0, 1);
        const point = backPoint(u, t, offset + z);
        return point;
      },
    );
    return add(name, geometry, material, v(0, 0, 0), back);
  };
  const backStyle = Math.min(3, Math.floor(p.backTopology * 4));
  if (p.backPresence >= 0.2) {
    const postR = Math.min(backW * 0.075, radius * 0.9);
    const segmented = (backStyle === 0 || backStyle === 3) && p.backSplit > 0.4;
    if (segmented) {
      const gap = lerp(0.025, 0.12, p.backSplit);
      backPanel('lumbar-shell', 0.95, 0.42 - gap, backT, 0, frame, 0.95, 0.23);
      backPanel('shoulder-shell', 1, 0.55 - gap, backT, 0, frame, 0.95, 0.73);
      tube(
        'back-spine',
        [backPoint(0, 0, -backT * 0.35), backPoint(0, 0.5, -backT * 0.35), backPoint(0, 0.98, -backT * 0.35)],
        Math.max(0.018, backT * 0.55),
        frame,
        back,
      );
    } else if (backStyle === 0 || backStyle === 3) {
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
        else
          tube(
            'vertical-spindle',
            [backPoint(2 * t - 1, 0.12), backPoint(2 * t - 1, 0.55), backPoint(2 * t - 1, 1)],
            postR * 0.48,
            frame,
            back,
          );
      }
    }
    const backPad = p.backPadding < 0.04 ? 0 : lerp(0.015, 0.12, p.backPadding);
    if (backPad > 0 && (backStyle === 0 || backStyle === 3)) {
      const offset = backT / 2 + backPad / 2 - 0.006;
      if (segmented) {
        const gap = lerp(0.025, 0.12, p.backSplit);
        backPanel('lumbar-cushion', 0.8, 0.36 - gap, backPad, offset, fabric, 0.95, 0.23);
        backPanel('shoulder-cushion', 0.85, 0.49 - gap, backPad, offset, fabric, 0.95, 0.73);
      } else backPanel('back-cushion', 0.85, 0.84, backPad, offset, fabric, 0.95);
      if (!segmented && p.tufting > 0.15) {
        const rows = Math.round(lerp(2, 6, p.tufting));
        const columns = Math.round(lerp(2, 5, p.tufting));
        for (let row = 0; row < rows; row++)
          for (let col = 0; col < columns; col++) {
            const u = lerp(-0.62, 0.62, (col + 0.5 * (row % 2) + 0.25) / columns);
            const t = lerp(0.23, 0.78, row / Math.max(1, rows - 1));
            const point = backPoint(u, t, backT / 2 + backPad - 0.006);
            ball('tuft-button', point, 0.008 + p.tufting * 0.005, accent, v(1, 1, 0.45), back);
          }
      }
    }
    if (p.crest > 0.12) {
      // A crest is a structural silhouette feature, not merely a material accent.
      const rise = backH * lerp(0.035, 0.22, p.crest);
      const span = widthAt(1) * 0.44;
      const peak = backPoint(0, 1);
      const r = lerp(0.008, 0.025, p.crest);
      const arch = Array.from({ length: 17 }, (_, i) => {
        const u = i / 8 - 1;
        const edge = backPoint(u * 0.88, 1);
        return edge.add(v(0, rise * (1 - u * u), backT * 0.15));
      });
      tube('crest-arch', arch, r, accent, back);
      ball(
        'crest-medallion',
        v(0, peak.y + rise * 0.46, peak.z + backT * 0.05),
        rise * 0.55,
        frame,
        v(0.75, 1, 0.28),
        back,
      );
      for (const sx of [-1, 1]) {
        const scroll = Array.from({ length: 25 }, (_, i) => {
          const t = i / 24;
          const a = t * Math.PI * 2.25;
          const rr = rise * 0.42 * (1 - t * 0.8);
          return v(
            sx * (span * 0.54 + Math.cos(a) * rr),
            peak.y + rise * 0.34 + Math.sin(a) * rr,
            peak.z + backT * 0.36,
          );
        });
        tube('crest-scroll', scroll, r * 0.42, accent, back);
      }
    }
    if (p.panelDetail > 0.25 && (backStyle === 0 || backStyle === 3)) {
      for (const sx of [-1, 1]) {
        const points = [
          backPoint(sx * 0.85, 0.53, -backT * 0.55),
          backPoint(sx * 0.88, 0.74, -backT * 0.55),
          backPoint(sx * 0.55, 0.93, -backT * 0.55),
        ];
        tube('shell-rear-rib', points, lerp(0.006, 0.022, p.panelDetail), accent, back);
        if (p.illumination > 0.2)
          tube(
            'shell-light',
            points.map((point) => point.clone().add(v(0, 0, -0.006))),
            0.003,
            glow,
            back,
          );
      }
    }
    if (p.trimAmount > 0.08 && !segmented) {
      const r = lerp(0.003, 0.013, p.trimAmount);
      const trimOffset = backStyle === 0 || backStyle === 3 ? backT / 2 : postR * 0.5;
      tube('crown-trim', backLine(0.97, trimOffset), r, accent, back);
      for (const sx of [-1, 1])
        tube(
          'back-edge-trim',
          [backPoint(sx, 0.12, trimOffset), backPoint(sx, 0.52, trimOffset), backPoint(sx, 0.97, trimOffset)],
          r,
          accent,
          back,
        );
    }
    if (p.ornamentation > 0.15) {
      const count = Math.round(lerp(3, 13, p.ornamentation));
      const r = lerp(0.009, 0.028, p.ornamentScale);
      for (let i = 0; i < count; i++) {
        const u = lerp(-0.84, 0.84, i / (count - 1));
        const point = backPoint(u, 0.985, backT / 2);
        ball('crown-relief', point, r, accent, v(0.65, 1.4, 0.55), back);
      }
      for (const sx of [-1, 1]) ball('finial', backPoint(sx, 1), r * 1.35, accent, v(0.8, 1.6, 0.8), back);
    }
  }
  if (p.armPresence > 0.25) {
    const armH = topY + lerp(0.1, 0.34, p.armHeight);
    const armR = lerp(0.013, 0.048, p.armWidth) * lerp(0.75, 1, p.armPresence);
    for (const sx of [-1, 1]) {
      const x = sx * (w / 2 - armR);
      const front = v(x, armH, d * 0.32);
      const rear = v(x, armH - p.armCurve * 0.045, -d * 0.34);
      const middle = v(x + sx * p.armCurve * 0.045, armH + p.armCurve * 0.028, 0);
      cylinder('arm-front-post', v(x * 0.92, h - thickness * 0.4, d * 0.3), front, armR * 0.55, armR * 0.55);
      cylinder('arm-rear-post', v(x * 0.92, h - thickness * 0.4, -d * 0.32), rear, armR * 0.55, armR * 0.55);
      if (p.armEnclosure > 0.25) {
        // Continuous side volumes transform a rail chair into an armchair or cockpit seat.
        const bottom = h - thickness * 0.6;
        const panelH = (armH - bottom) * lerp(0.6, 1, p.armEnclosure);
        const panelW = lerp(0.035, Math.min(0.15, w * 0.18), p.armEnclosure);
        const panelD = d * 0.69;
        const sideGeometry = deform(
          sculptedBox(panelW, panelH, panelD, p.seatRoundness, [4, 12, 16]),
          (px, py, pz) =>
            v(
              px + sx * p.armCurve * 0.035 * (1 - (pz / (panelD / 2)) ** 2),
              py + p.armCurve * 0.035 * (1 - (pz / (panelD / 2)) ** 2),
              pz,
            ),
        );
        add(
          'arm-side-panel',
          sideGeometry,
          p.armPadding > 0.4 ? fabric : frame,
          v(x, bottom + panelH / 2, 0),
        );
        if (p.panelDetail > 0.25) {
          box(
            'arm-armor',
            0.016 + p.panelDetail * 0.015,
            panelH * 0.52,
            panelD * 0.7,
            v(x + sx * (panelW / 2 + p.armCurve * 0.025), bottom + panelH * 0.53, 0),
            accent,
            0.65,
          );
          if (p.illumination > 0.2)
            box(
              'arm-light',
              0.015,
              0.009,
              panelD * 0.55,
              v(x + sx * (panelW / 2 + p.armCurve * 0.025 + 0.014), bottom + panelH * 0.6, 0),
              glow,
              0.8,
            );
        }
      }
      tube('armrest', [rear, middle, front], armR, frame);
      ball('arm-end', front, armR, frame, v(1, 1, 1));
      ball('arm-end', rear, armR, frame, v(1, 1, 1));
      if (p.armPadding > 0.1)
        tube(
          'arm-upholstery',
          [rear, middle, front].map((point) => point.clone().add(v(0, armR * 0.55, 0))),
          armR * lerp(0.65, 1.1, p.armPadding),
          fabric,
        );
    }
  }
  if (p.carving > 0.15 && apronH > 0.02) {
    const count = Math.round(lerp(2, 6, p.carving));
    const relief = Math.min(apronH * 0.34, w / (count * 3));
    for (let i = 0; i < count; i++) {
      const x = lerp(-w * 0.3, w * 0.3, (i + 0.5) / count);
      const z = footprint(x, d * 0.42, w * 0.83, d * 0.84).z + 0.003;
      const points = Array.from({ length: 29 }, (_, j) => {
        const t = j / 28;
        const angle = t * Math.PI * 2;
        return v(
          x + Math.sin(angle) * relief * (1 - t * 0.65),
          h - thickness - apronH / 2 + Math.cos(angle) * relief * (1 - t * 0.65),
          z,
        );
      });
      tube('apron-scroll', points, lerp(0.002, 0.007, p.carving), accent);
    }
  }
  // Follow the same footprint transform as the seat so round styles retain their trim.
  const perimeter = (y: number, inset: number) =>
    Array.from({ length: 49 }, (_, i) => {
      const a = (i * Math.PI * 2) / 48;
      const denominator = Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
      const point = footprint(
        (Math.cos(a) / denominator) * w * inset,
        (Math.sin(a) / denominator) * d * inset,
        w,
        d,
      );
      point.y = y;
      return point;
    });
  if (p.trimAmount > 0.08)
    tube('seat-trim', perimeter(h - thickness * 0.52, 0.49), lerp(0.002, 0.009, p.trimAmount), accent);
  if (pad > 0 && p.piping > 0.08)
    tube('cushion-piping', perimeter(h + pad * 0.47, 0.465), lerp(0.002, 0.007, p.piping), accent);
  if (p.illumination > 0.08)
    tube('emissive-inlay', perimeter(h - thickness * 0.8, 0.49), lerp(0.0015, 0.005, p.illumination), glow);
  if (p.hardware > 0.1) {
    const count = Math.round(lerp(2, 6, p.hardware));
    for (const side of [-1, 1])
      for (let i = 0; i < count; i++)
        ball(
          'frame-fastener',
          v(side * w * 0.48, h - thickness * 0.5, lerp(-d * 0.3, d * 0.3, i / (count - 1))),
          0.005 + p.hardware * 0.004,
          accent,
          v(0.4, 1, 1),
        );
  }
  // A conservative central placement surface remains usable with tapered or rounded seats.
  chair.addAnchor({
    id: chair.metadata.id + ':seat',
    name: 'Chair seat',
    type: AnchorKind.PlacementSurface,
    description: 'Central seating surface, in chair-local coordinates.',
    position: [0, usableY, 0],
    shape: {
      kind: 'surface',
      vertices: [
        [-w * 0.3, 0, -d * 0.3],
        [w * 0.3, 0, -d * 0.3],
        [w * 0.3, 0, d * 0.3],
        [-w * 0.3, 0, d * 0.3],
      ],
    },
    visible: false,
    tags: ['furniture', 'seat', 'placement'],
  });
  for (const material of [frame, fabric, accent, glow]) {
    if (used.has(material)) continue;
    material.map?.dispose();
    material.bumpMap?.dispose();
    material.roughnessMap?.dispose();
    material.dispose();
  }
  return chair;
}

// Numeric vectors and GUI profiles enter exactly the same schema-driven builder.
export function buildVectorChair(
  seed: number,
  vector: ArrayLike<number>,
  context: BuildContext,
): WorldObject {
  return vectorChairBuilder.build(
    { seed, useHighProfile: false, profile: chairProfileFromVector(vector) },
    context,
  );
}
