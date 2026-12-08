import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { BuilderKind, ObjectKind } from '../../../../core/schema/common';
import { createRandom, stableId, type BuildContext } from '../../../../core/builders/build-context';
import { defineBuilder } from '../../../../core/builders/builder-registry';
import { WorldObject } from '../../../../core/world/world-object';
import { AnchorKind } from '../../../../core/world/anchor';
import { resolveShipProfile } from './vector-ship.high-profile';
import {
  SHIP_VECTOR_VERSION,
  VectorShipInputSchema,
  VectorShipPropertiesSchema,
  shipProfileFromVector,
  type ShipProfile,
  type VectorShipInput,
} from './vector-ship.schema';

const lerp = THREE.MathUtils.lerp;
const clamp = THREE.MathUtils.clamp;
const tau = Math.PI * 2;
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const up = v(0, 1, 0);
type Material = THREE.MeshStandardMaterial;
type Surface = (t: number, angle: number) => THREE.Vector3;
type Hull = { surface: Surface; x: number; width: number; height: number };

export const vectorShipBuilder = defineBuilder<VectorShipInput, WorldObject>({
  id: 'space.ship.vector',
  name: 'Vector starship',
  description:
    'Semantic and normalized procedural spacecraft with variable hull families, drive systems, cargo, habitat and fictional weapon props.',
  builderType: BuilderKind.Structure,
  outputType: ObjectKind.Spacecraft,
  inputSchema: VectorShipInputSchema,
  inputEditor: {
    resolve(input) {
      const parsed = VectorShipInputSchema.parse(input);
      return { ...parsed, profile: resolveShipProfile(parsed) };
    },
    isReadOnly(input, path) {
      return path[0] === 'profile'
        ? input.useHighProfile !== false
        : path[0] === 'highProfile'
          ? input.useHighProfile === false
          : false;
    },
    initiallyExpanded: ['highProfile'],
  },
  build(raw, context) {
    const input = VectorShipInputSchema.parse(raw, 'vectorShip.input');
    return buildShipGeometry(input.seed, resolveShipProfile(input), context);
  },
});

// Both the semantic editor and raw vector API call this same geometry pipeline.
// Bow is -Z, stern is +Z, dorsal is +Y; all anchors are owner-local.
function buildShipGeometry(seed: number, p: ShipProfile, context: BuildContext): WorldObject {
  const l = 8 * Math.pow(62.5, p.length);
  const family = Math.min(5, Math.floor(p.hullShape * 6));
  const beam = l * lerp(0.12, 0.95, p.beam) * (family === 3 ? 1.25 : 1);
  const height = l * lerp(0.045, 0.36, p.thickness) * (family === 3 ? 0.65 : 1);
  const random = createRandom(seed);
  const root = new WorldObject({
    id: stableId(context, 'vector-ship'),
    objectType: ObjectKind.Spacecraft,
    displayName: 'Vector Starship',
    description: 'Procedural spacecraft with a versioned feature profile.',
    builderId: 'space.ship.vector',
    seed,
    propertySchema: VectorShipPropertiesSchema,
    properties: {
      displayName: 'Vector Starship',
      description: 'Procedural spacecraft with a versioned feature profile.',
      profile: p,
      vectorVersion: SHIP_VECTOR_VERSION,
      length: l,
    },
  });
  root.userData.previewStudioEnvironment = true;
  const paint = new THREE.Color().setHSL(p.hullHue, p.hullSaturation, p.hullLightness, THREE.SRGBColorSpace);
  const secondary = new THREE.Color().setHSL(
    p.accentHue,
    p.accentSaturation,
    p.accentLightness,
    THREE.SRGBColorSpace,
  );
  const driveColor = new THREE.Color().setHSL(p.engineHue, 0.85, 0.63, THREE.SRGBColorSpace);
  const lightColor = new THREE.Color().setHSL(p.lightHue, 0.55, 0.75, THREE.SRGBColorSpace);
  // Seeded tileable paint variation and roughness; linear data stays out of sRGB.
  const size = 64;
  const pixels = new Uint8Array(size * size * 4);
  const roughness = new Uint8Array(pixels.length);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const noise = random.next();
      const mottling = (Math.sin((x / size) * tau * 3) * Math.cos((y / size) * tau * 2) + 1) / 2;
      const i = (y * size + x) * 4;
      const shade = Math.round(255 * (1 - p.wear * (0.12 + mottling * 0.23 + noise * 0.16)));
      const rough = Math.round(
        255 * clamp(p.hullRoughness + p.wear * (mottling * 0.2 + noise * 0.1), 0.04, 1),
      );
      pixels[i] = pixels[i + 1] = pixels[i + 2] = shade;
      roughness[i] = roughness[i + 1] = roughness[i + 2] = rough;
      pixels[i + 3] = roughness[i + 3] = 255;
    }
  function texture(data: Uint8Array, color: boolean) {
    const t = new THREE.DataTexture(data, size, size);
    t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.needsUpdate = true;
    return t;
  }
  const armor = new THREE.MeshPhysicalMaterial({
    color: paint,
    metalness: p.hullMetalness,
    roughness: 1,
    map: texture(pixels, true),
    roughnessMap: texture(roughness, false),
    clearcoat: p.hullCoat * (1 - p.wear * 0.6),
    clearcoatRoughness: 0.2 + p.wear * 0.5,
  });
  const plate = new THREE.MeshStandardMaterial({
    color: paint.clone().lerp(new THREE.Color(0xffffff), 0.15),
    metalness: p.hullMetalness,
    roughness: clamp(p.hullRoughness + 0.1, 0.08, 1),
  });
  const dark = new THREE.MeshStandardMaterial({ color: '#151c27', metalness: 0.55, roughness: 0.65 });
  const machinery = new THREE.MeshStandardMaterial({ color: '#536275', metalness: 0.65, roughness: 0.57 });
  const accent = new THREE.MeshPhysicalMaterial({
    color: secondary,
    metalness: p.hullMetalness,
    roughness: clamp(p.hullRoughness, 0.08, 1),
    clearcoat: p.hullCoat,
  });
  const glass = new THREE.MeshPhysicalMaterial({
    color: '#18364c',
    metalness: 0.35,
    roughness: 0.12,
    clearcoat: 1,
  });
  const lights = new THREE.MeshStandardMaterial({
    color: lightColor,
    emissive: lightColor,
    emissiveIntensity: 2.4,
    roughness: 0.4,
  });
  const drive = new THREE.MeshStandardMaterial({
    color: driveColor,
    emissive: driveColor,
    emissiveIntensity: p.engineGlow * 4,
    roughness: 0.35,
  });
  const plume = new THREE.MeshBasicMaterial({
    color: driveColor,
    transparent: true,
    opacity: p.enginePlume * p.engineGlow * 0.23,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const materials: THREE.Material[] = [armor, plate, dark, machinery, accent, glass, lights, drive, plume];
  const used = new Set<THREE.Material>();
  const mesh = (name: string, g: THREE.BufferGeometry, mat: THREE.Material, pos = v(0, 0, 0)) => {
    const m = new THREE.Mesh(g, mat);
    m.name = 'vector-ship:' + name;
    m.position.copy(pos);
    m.castShadow = m.receiveShadow = true;
    root.add(m);
    used.add(mat);
    return m;
  };
  const box = (
    name: string,
    pos: THREE.Vector3,
    w: number,
    h: number,
    d: number,
    mat: Material = armor,
    bevel = 0.2,
  ) => mesh(name, new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * bevel), mat, pos);
  const rod = (
    name: string,
    a: THREE.Vector3,
    b: THREE.Vector3,
    r1: number,
    r2: number,
    mat: Material = machinery,
    segments = 16,
  ) => {
    const axis = b.clone().sub(a);
    const m = mesh(
      name,
      new THREE.CylinderGeometry(r2, r1, axis.length(), segments),
      mat,
      a.clone().lerp(b, 0.5),
    );
    m.quaternion.setFromUnitVectors(up, axis.normalize());
    return m;
  };
  const sphere = (
    name: string,
    pos: THREE.Vector3,
    x: number,
    y: number,
    z: number,
    mat: Material = armor,
  ) => {
    const m = mesh(name, new THREE.SphereGeometry(1, 24, 12), mat, pos);
    m.scale.set(x, y, z);
    return m;
  };
  const torus = (name: string, pos: THREE.Vector3, r: number, tube: number, mat: Material = armor) =>
    mesh(name, new THREE.TorusGeometry(r, tube, 12, 64), mat, pos);
  const anchor = (name: string, pos: THREE.Vector3, tags: string[], description: string) =>
    root.addAnchor({
      id: root.metadata.id + ':' + name,
      name,
      type: AnchorKind.SpaceReference,
      description,
      position: [pos.x, pos.y, pos.z],
      shape: { kind: 'point' },
      visible: false,
      tags,
    });

  // A common loft constructs each silhouette from cross sections along the longitudinal axis.
  // The hull functions also provide exact positions for surface-mounted components.
  function radii(t: number): [number, number] {
    const tip = lerp(0.33, 0.045, p.bowSharpness);
    const stern = lerp(0.28, 0.97, p.sternWidth);
    const shoulder = lerp(0.28, 0.9, p.shoulderPosition);
    const ramp = t < shoulder ? lerp(tip, 1, t / shoulder) : lerp(1, stern, (t - shoulder) / (1 - shoulder));
    const oval = Math.sqrt(Math.max(0, 1 - (t * 2 - 1) ** 2));
    switch (family) {
      case 0:
        return [ramp, lerp(0.42, 1, Math.sin(Math.PI * t * 0.8))];
      case 1:
        return [Math.max(tip, Math.min(1, ramp * 1.35) * (0.68 + oval * 0.32)), Math.max(0.38, oval)];
      case 2:
        return [
          Math.min(1, lerp(tip, 1, Math.min(1, t * 5)), lerp(stern, 1, Math.min(1, (1 - t) * 6))),
          Math.min(1, 0.6 + oval * 0.55),
        ];
      case 3:
        return [Math.max(tip * 0.7, oval), Math.max(0.24, oval)];
      case 4:
        return [Math.max(tip, ramp * (0.63 + 0.37 * Math.cos(t * Math.PI * 2) ** 2)), 0.48 + oval * 0.52];
      default:
        return [
          t < 0.24 ? lerp(tip, 1, t / 0.24) : lerp(1, stern, (t - 0.24) / 0.76),
          t < 0.24 ? lerp(tip, 1, t / 0.24) : lerp(1, stern, (t - 0.24) / 0.76),
        ];
    }
  }
  function surface(xCenter: number, w: number, h: number, len: number, zCenter = 0, yCenter = 0): Surface {
    const exponent = lerp(1, 0.24, p.crossSection) + p.chine * 0.55;
    return (t, a) => {
      const [rx, ry] = radii(clamp(t, 0, 1));
      const c = Math.cos(a),
        s = Math.sin(a);
      return v(
        xCenter + (Math.sign(c) * Math.pow(Math.abs(c), exponent) * w * rx) / 2,
        yCenter + (Math.sign(s) * Math.pow(Math.abs(s), exponent) * h * ry) / 2,
        zCenter + (t - 0.5) * len,
      );
    };
  }
  function loft(name: string, fn: Surface, mat: Material, rows: number, sides: number) {
    const vertices: number[] = [],
      uv: number[] = [],
      indices: number[] = [];
    for (let i = 0; i <= rows; i++)
      for (let j = 0; j <= sides; j++) {
        vertices.push(...fn(i / rows, (j / sides) * tau).toArray());
        uv.push((j / sides) * 3, (i / rows) * 6);
      }
    const stride = sides + 1;
    for (let i = 0; i < rows; i++)
      for (let j = 0; j < sides; j++) {
        const a = i * stride + j,
          b = a + 1,
          c = a + stride,
          d = c + 1;
        indices.push(a, b, c, b, d, c);
      }
    for (const end of [0, 1]) {
      const center = fn(end, 0).add(fn(end, Math.PI)).multiplyScalar(0.5);
      const k = vertices.length / 3;
      vertices.push(...center.toArray());
      uv.push(0.5, 0.5);
      const start = end * rows * stride;
      for (let j = 0; j < sides; j++)
        if (end === 0) indices.push(k, start + j + 1, start + j);
        else indices.push(k, start + j, start + j + 1);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    if (p.hullFaceting < 0.28) {
      const flat = geo.toNonIndexed();
      flat.computeVertexNormals();
      geo.dispose();
      return mesh(name, flat, mat);
    }
    return mesh(name, geo, mat);
  }
  const sides = Math.round(lerp(8, 48, p.hullFaceting));
  const rows = Math.round(lerp(12, 44, p.hullFaceting));
  const twin = p.twinHull > 0.35;
  const offset = beam * lerp(0.32, 0.75, p.hullSeparation);
  const hulls: Hull[] = (twin ? [-offset, offset] : [0]).map((x) => {
    const width = beam * (twin ? 0.58 : 1);
    const fn = surface(x, width, height, l);
    loft('primary-hull', fn, armor, rows, sides);
    return { x, width, height, surface: fn };
  });
  if (twin)
    for (const t of [0.26, 0.65, 0.82])
      box('hull-crossbeam', v(0, 0, (t - 0.5) * l), offset * 2, height * 0.55, l * 0.1, machinery);
  function normal(fn: Surface, t: number, a: number) {
    const tangent = fn(t, a + 0.001).sub(fn(t, a - 0.001));
    const along = fn(Math.min(1, t + 0.001), a).sub(fn(Math.max(0, t - 0.001), a));
    return tangent.cross(along).normalize();
  }
  function batch(name: string, transforms: THREE.Matrix4[], mat: Material) {
    if (!transforms.length) return;
    const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, transforms.length);
    m.name = 'vector-ship:' + name;
    transforms.forEach((matrix, i) => m.setMatrixAt(i, matrix));
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingBox();
    m.computeBoundingSphere();
    root.add(m);
    used.add(mat);
  }
  const panels: THREE.Matrix4[] = [],
    fittings: THREE.Matrix4[] = [],
    windows: THREE.Matrix4[] = [],
    stripes: THREE.Matrix4[] = [];
  const placed = (fn: Surface, t: number, a: number, sx: number, sy: number, sz: number) => {
    const n = normal(fn, t, a);
    return new THREE.Matrix4().compose(
      fn(t, a).addScaledVector(n, sy * 0.2),
      new THREE.Quaternion().setFromUnitVectors(up, n),
      v(sx, sy, sz),
    );
  };
  for (const hull of hulls) {
    const fn = hull.surface;
    if (p.armor > 0.12) {
      const steps = 1 + Math.round(p.armorSteps * 3);
      for (let i = 0; i < steps; i++) {
        const f = 1 - i * 0.17;
        const armorHeight = height * p.armor * 0.24;
        loft(
          'armor-deck',
          surface(
            hull.x,
            hull.width * f * 0.8,
            armorHeight,
            l * f * 0.75,
            l * (0.05 + i * 0.035),
            height * 0.4 + armorHeight * (0.25 + i * 0.62),
          ),
          i % 2 ? plate : armor,
          rows,
          sides,
        );
      }
    }
    if (p.keel > 0.1)
      loft(
        'ventral-keel',
        surface(hull.x, hull.width * 0.33, height * p.keel * 0.6, l * 0.72, l * 0.07, -height * 0.43),
        armor,
        rows,
        sides,
      );
    if (p.panelDensity > 0.03) {
      const count = Math.round(lerp(20, 48, p.panelDensity));
      const around = Math.round(lerp(6, 18, p.panelDensity));
      for (let i = 1; i < count; i++)
        for (let j = 0; j < around; j++) {
          if (random.next() > p.panelDensity) continue;
          const t = i / count,
            a = ((j + 0.5) / around) * tau;
          panels.push(
            placed(
              fn,
              t,
              a,
              ((hull.width * radii(t)[0]) / around) * random.range(0.8, 1.25),
              l * lerp(0.0005, 0.005, p.panelDepth),
              (l / count) * random.range(0.55, 0.91),
            ),
          );
        }
    }
    if (p.greebleDensity > 0.04)
      for (let i = 0; i < Math.round(p.greebleDensity * 180); i++) {
        const t = random.range(0.17, 0.9);
        const a = random.next() < 0.5 ? random.range(-0.25, 0.25) : Math.PI + random.range(-0.25, 0.25);
        fittings.push(
          placed(
            fn,
            t,
            a,
            l * random.range(0.005, 0.018),
            l * random.range(0.003, 0.012),
            l * random.range(0.008, 0.023),
          ),
        );
      }
    if (p.windowDensity > 0.04) {
      const count = Math.round(lerp(6, 44, p.windowDensity));
      for (const a of [0.22, Math.PI - 0.22])
        for (let i = 0; i < count; i++)
          windows.push(placed(fn, lerp(0.14, 0.87, (i + 0.5) / count), a, l * 0.003, l * 0.002, l * 0.006));
    }
    if (p.stripeWidth > 0.08)
      for (const a of [0.8, Math.PI - 0.8])
        for (let i = 0; i < 18; i++)
          stripes.push(
            placed(
              fn,
              lerp(0.2, 0.82, (i + 0.5) / 18),
              a,
              l * lerp(0.004, 0.023, p.stripeWidth),
              l * 0.002,
              l * 0.035,
            ),
          );
  }
  batch('surface-plates', panels, plate);
  batch('mechanical-fittings', fittings, machinery);
  batch('hull-windows', windows, lights);
  batch('livery-stripes', stripes, accent);
  const main = hulls[0]!;
  const outer = hulls[hulls.length - 1]!;
  const mountX = Math.abs(outer.x) + outer.width * 0.36;

  if (p.wingSpan > 0.12)
    for (const sign of [-1, 1]) {
      const span = l * lerp(0.08, 0.65, p.wingSpan);
      const chord = l * lerp(0.13, 0.55, p.wingChord);
      const sweep = l * (p.wingSweep - 0.5) * 0.65;
      const wingHull = sign === 1 ? outer : main;
      const x0 = wingHull.surface(0.5, sign === 1 ? 0 : Math.PI).x * 0.88 + wingHull.x * 0.12;
      const x1 = x0 + sign * span;
      const shape = new THREE.Shape();
      shape.moveTo(x0, -chord * 0.5);
      shape.lineTo(x1, sweep - chord * 0.13);
      shape.lineTo(x1, sweep + chord * 0.23);
      shape.lineTo(x0, chord * 0.5);
      shape.closePath();
      const thick = l * lerp(0.007, 0.065, p.wingThickness);
      const geometry = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false });
      geometry.rotateX(Math.PI / 2);
      const pos = geometry.getAttribute('position');
      for (let i = 0; i < pos.count; i++)
        pos.setY(i, pos.getY(i) + thick / 2 + Math.abs(pos.getX(i) - x0) * (p.wingDihedral - 0.5) * 0.55);
      geometry.computeVertexNormals();
      mesh('swept-wing', geometry, armor);
      const tip = v(x1, span * (p.wingDihedral - 0.5) * 0.55, sweep + chord * 0.05);
      if (p.accentLights > 0.1) sphere('wing-navigation-light', tip, l * 0.009, l * 0.005, l * 0.009, lights);
    }
  if (p.fins > 0.12)
    for (const h of hulls)
      for (const sign of [-1, 1]) {
        const shape = new THREE.Shape();
        shape.moveTo(-l * 0.16, 0);
        shape.lineTo(l * 0.12, l * p.fins * 0.14);
        shape.lineTo(l * 0.17, 0);
        shape.closePath();
        const geo = new THREE.ExtrudeGeometry(shape, { depth: l * 0.009, bevelEnabled: false });
        geo.rotateY(-Math.PI / 2);
        mesh('stabilizer-fin', geo, armor, v(h.x + sign * h.width * 0.22, height * 0.38, l * 0.3));
      }

  const bridgeT = lerp(0.16, 0.84, p.bridgePosition);
  const bridgeMount = main.surface(bridgeT, Math.PI / 2);
  const bridgeW = main.width * lerp(0.16, 0.68, p.bridgeWidth) * lerp(0.55, 1, p.bridgeSize);
  const bridgeD = l * lerp(0.035, 0.18, p.bridgeSize);
  const towerH = l * lerp(0.008, 0.14, p.bridgeHeight);
  const bridgeY = bridgeMount.y + towerH + height * p.armor * 0.3;
  box(
    'command-pedestal',
    v(bridgeMount.x, bridgeMount.y + (bridgeY - bridgeMount.y) / 2, bridgeMount.z),
    bridgeW * 0.6,
    bridgeY - bridgeMount.y + l * 0.005,
    bridgeD * 0.74,
    armor,
  );
  box('command-deck', v(bridgeMount.x, bridgeY, bridgeMount.z), bridgeW, l * 0.03, bridgeD, plate);
  if (p.canopy > 0.5)
    sphere(
      'cockpit-canopy',
      v(bridgeMount.x, bridgeY + l * 0.014, bridgeMount.z - bridgeD * 0.06),
      bridgeW * 0.44,
      l * lerp(0.018, 0.045, p.canopy),
      bridgeD * 0.45,
      glass,
    );
  else
    box(
      'bridge-window-band',
      v(bridgeMount.x, bridgeY, bridgeMount.z - bridgeD * 0.5),
      bridgeW * 0.85,
      l * 0.007,
      l * 0.003,
      lights,
    );
  anchor(
    'bridge',
    v(bridgeMount.x, bridgeY, bridgeMount.z),
    ['spacecraft', 'bridge'],
    'Command bridge center.',
  );

  // Engine dimensions are constrained by the available rear mounting area.
  // High power expands the drive deck as well as increasing nozzle size and count.
  const engineCount = 1 + Math.round(p.engineCount * 11);
  const engineLength = l * lerp(0.035, 0.18, p.engineLength);
  const sternT = 1;
  let engineIndex = 0;
  function engine(x: number, y: number, z: number, r: number, len: number, mount: boolean) {
    if (mount) box('engine-mount', v(x, y, z - len * 0.2), r * 2.15, r * 2.15, len * 0.6, machinery);
    rod('engine-housing', v(x, y, z - len * 0.2), v(x, y, z + len * 0.63), r * 0.88, r, machinery, 24);
    for (const f of [0.08, 0.38, 0.6]) torus('engine-rib', v(x, y, z + len * f), r * 0.96, r * 0.075, plate);
    const end = z + len;
    const bell = r * lerp(0.85, 1.25, p.engineBell);
    rod('engine-bell', v(x, y, z + len * 0.61), v(x, y, end), r * 0.87, bell, dark, 32);
    rod('engine-exhaust', v(x, y, end), v(x, y, end + l * 0.001), bell * 0.82, bell * 0.82, drive, 32);
    torus('engine-nozzle-rim', v(x, y, end), bell * 0.95, bell * 0.08, plate);
    if (p.enginePlume > 0.1 && p.engineGlow > 0.05) {
      const extent = len * p.enginePlume * 0.9;
      const m = mesh(
        'engine-plume',
        new THREE.ConeGeometry(bell * 0.7, extent, 24, 1, true),
        plume,
        v(x, y, end + extent / 2),
      );
      m.rotation.x = Math.PI / 2;
    }
    anchor(
      'engine-' + engineIndex++,
      v(x, y, end),
      ['spacecraft', 'engine', 'exhaust'],
      'Main engine exhaust center; exhaust points toward positive Z.',
    );
  }
  for (const h of hulls) {
    const count = twin
      ? Math.max(1, h === main ? Math.ceil(engineCount / 2) : Math.floor(engineCount / 2))
      : engineCount;
    const columns = Math.ceil(Math.sqrt(count * Math.max(1, h.width / height)));
    const actualColumns = Math.min(count, columns);
    const engineRows = Math.ceil(count / actualColumns);
    const availableW =
      Math.max(h.width * radii(sternT)[0], l * 0.1) *
      lerp(0.85, 1.5, p.engineSpread) *
      lerp(0.8, 1.35, p.engineSize);
    const availableH = Math.max(height * radii(sternT)[1], l * 0.075) * lerp(0.85, 1.75, p.engineSize);
    const cellW = availableW / actualColumns,
      cellH = availableH / engineRows;
    const r = Math.min(cellW, cellH) * lerp(0.18, 0.37, p.engineSize);
    // A rear deck connects the full array even when the parent hull has a narrow stern.
    box('drive-deck', v(h.x, 0, l * 0.48), availableW, availableH, l * 0.055, armor);
    for (let i = 0; i < count; i++) {
      const row = Math.floor(i / actualColumns),
        col = i % actualColumns;
      const rowCount = Math.min(actualColumns, count - row * actualColumns);
      engine(
        h.x + (col - (rowCount - 1) / 2) * cellW,
        (row - (engineRows - 1) / 2) * cellH,
        l * 0.5,
        r,
        engineLength,
        true,
      );
    }
  }
  if (p.nacelles > 0.14)
    for (const sign of [-1, 1]) {
      const h = sign === 1 ? outer : main;
      const attachX = h.surface(0.65, sign === 1 ? 0 : Math.PI).x;
      const x = sign * (mountX + l * lerp(0.06, 0.36, p.nacelleSpacing));
      const r = l * lerp(0.018, 0.075, p.nacelles);
      const z = l * 0.15;
      box('nacelle-pylon', v((attachX + x) / 2, 0, z), Math.abs(x - attachX) + r, r * 0.65, l * 0.12, armor);
      rod('nacelle-body', v(x, 0, z - l * 0.19), v(x, 0, z + l * 0.19), r * 0.68, r, armor, 32);
      engine(x, 0, z + l * 0.19, r * 0.85, engineLength * 0.7, false);
    }
  if (p.ring > 0.18) {
    const ringRadius = Math.max(mountX, height / 2) + l * lerp(0.05, 0.28, p.ring);
    const r = l * lerp(0.009, 0.05, p.ringThickness);
    torus('annular-structure', v(0, 0, l * 0.06), ringRadius, r, armor);
    if (p.accentLights > 0.15)
      torus('ring-light', v(0, 0, l * 0.06 - r * 0.75), ringRadius, r * 0.16, lights);
    for (const sign of [-1, 1])
      box('ring-support', v(sign * ringRadius * 0.5, 0, l * 0.06), ringRadius, r * 1.6, r * 2.8, machinery);
  }
  if (p.maneuveringThrusters > 0.1)
    for (const h of hulls)
      for (const sign of [-1, 1]) {
        const count = 1 + Math.round(p.maneuveringThrusters * 3);
        for (let i = 0; i < count; i++) {
          const q = h.surface(lerp(0.24, 0.76, (i + 0.5) / count), sign === 1 ? 0 : Math.PI);
          rod('side-thruster', q, q.clone().add(v(sign * l * 0.018, 0, 0)), l * 0.013, l * 0.01, machinery);
          rod(
            'side-thruster-core',
            q.clone().add(v(sign * l * 0.018, 0, 0)),
            q.clone().add(v(sign * l * 0.02, 0, 0)),
            l * 0.007,
            l * 0.007,
            drive,
          );
        }
      }

  // Fictional weapon geometry is decorative and has no firing or simulation logic.
  if (p.turretDensity > 0.02)
    for (const h of hulls) {
      const count = 1 + Math.round(p.turretDensity * 10);
      for (const sign of [-1, 1])
        for (let i = 0; i < count; i++) {
          const t = lerp(0.2, 0.82, (i + 0.5) / count);
          const a = sign === 1 ? 0.4 : Math.PI - 0.4;
          const point = h.surface(t, a);
          const r = l * lerp(0.008, 0.023, p.turretSize);
          const n = normal(h.surface, t, a);
          rod('turret-mount', point, point.clone().addScaledVector(n, r * 0.6), r, r * 0.8, machinery, 12);
          const center = point.clone().addScaledVector(n, r * 0.8);
          box('turret-body', center, r * 1.6, r * 0.8, r * 1.4, plate);
          const barrels = 1 + Math.round(p.turretBarrels * 3);
          for (let j = 0; j < barrels; j++) {
            const start = center.clone().add(v((j - (barrels - 1) / 2) * r * 0.38, 0, -r * 0.4));
            rod(
              'turret-barrel-prop',
              start,
              start.clone().add(v(0, 0, -r * 1.9)),
              r * 0.12,
              r * 0.09,
              dark,
              10,
            );
          }
        }
    }
  if (p.weaponPods > 0.14)
    for (const sign of [-1, 1]) {
      const h = sign === 1 ? outer : main;
      const q = h.surface(0.38, sign === 1 ? 0 : Math.PI);
      const r = l * lerp(0.015, 0.035, p.weaponPods);
      box('weapon-pod-housing', q, r * 2, r * 2, r * 5, armor);
      for (const side of [-1, 1])
        rod(
          'weapon-pod-prop',
          q.clone().add(v(0, side * r * 0.45, -r)),
          q.clone().add(v(0, side * r * 0.45, -r * 3.1)),
          r * 0.26,
          r * 0.2,
          dark,
        );
    }
  if (p.spinalEmitter > 0.2) {
    const q = v(main.x, 0, -l * 0.5);
    const r = l * lerp(0.008, 0.026, p.spinalEmitter);
    rod('forward-emitter-housing', q, q.clone().add(v(0, 0, -l * 0.045)), r, r * 0.65, machinery);
    const end = q.clone().add(v(0, 0, -l * 0.045));
    torus('forward-emitter-ring', end, r * 0.65, r * 0.16, drive);
  }

  if (p.cargo > 0.12) {
    const count = 2 + Math.round(p.cargoCount * 6);
    for (let i = 0; i < count; i++) {
      const t = lerp(0.22, 0.76, (i + 0.5) / count);
      for (const h of hulls) {
        const q = h.surface(t, -Math.PI / 2);
        const w = h.width * lerp(0.4, 0.9, p.cargo);
        const depth = (l * 0.5) / count;
        const hgt = height * lerp(0.3, 1.1, p.cargo);
        box('cargo-container', q.clone().add(v(0, -hgt * 0.4, 0)), w, hgt, depth, i % 2 ? accent : plate);
        for (const side of [-1, 1])
          box(
            'cargo-lock',
            q.clone().add(v(side * w * 0.48, -hgt * 0.42, 0)),
            l * 0.007,
            hgt * 0.75,
            depth * 0.9,
            machinery,
          );
      }
    }
  }
  if (p.hangar > 0.12) {
    const q = main.surface(0.64, -Math.PI / 2);
    const w = main.width * lerp(0.25, 0.82, p.hangar),
      hh = height * lerp(0.15, 0.65, p.hangar),
      d = l * lerp(0.1, 0.35, p.hangar);
    const center = q.clone().add(v(0, -hh * 0.7, 0));
    // Open-sided bay frame, not a black rectangle buried in a solid hull.
    box('hangar-ceiling', center.clone().add(v(0, hh * 0.47, 0)), w, hh * 0.13, d, armor);
    box('hangar-floor', center.clone().add(v(0, -hh * 0.47, 0)), w, hh * 0.13, d, machinery);
    box('hangar-back', center.clone().add(v(0, 0, d * 0.46)), w, hh, d * 0.09, dark);
    for (const sign of [-1, 1]) {
      box('hangar-side', center.clone().add(v(sign * w * 0.46, 0, 0)), w * 0.09, hh, d, armor);
      box(
        'hangar-guide-light',
        center.clone().add(v(sign * w * 0.36, -hh * 0.38, 0)),
        w * 0.025,
        hh * 0.025,
        d * 0.84,
        lights,
      );
    }
    anchor(
      'hangar-entrance',
      center.clone().add(v(0, 0, -d * 0.5)),
      ['spacecraft', 'hangar', 'docking'],
      'External hangar opening facing the bow.',
    );
  }
  if (p.habitat > 0.12)
    for (const h of hulls) {
      const q = h.surface(0.45, Math.PI / 2);
      const w = h.width * 0.6,
        hh = height * lerp(0.15, 0.55, p.habitat);
      box('habitat-deck', q.clone().add(v(0, hh * 0.4, 0)), w, hh, l * 0.36, plate);
      for (const sign of [-1, 1])
        for (let i = 0; i < Math.round(4 + p.habitat * 14); i++)
          box(
            'habitat-window',
            q
              .clone()
              .add(v(sign * w * 0.5, hh * 0.5, l * (-0.16 + (i / Math.round(4 + p.habitat * 14)) * 0.32))),
            l * 0.002,
            hh * 0.16,
            l * 0.008,
            lights,
          );
    }
  for (const sign of [-1, 1]) {
    if (p.solarPanels > 0.12 || p.radiators > 0.12) {
      for (const [name, amount, t, mat] of [
        ['solar-array', p.solarPanels, 0.25, glass],
        ['radiator', p.radiators, 0.75, machinery],
      ] as const) {
        if (amount <= 0.12) continue;
        const h = sign === 1 ? outer : main;
        const start = h.surface(t, sign === 1 ? 0 : Math.PI);
        const span = l * lerp(0.05, 0.36, amount);
        const chord = l * lerp(0.06, 0.18, amount);
        const end = start.clone().add(v(sign * span, 0, 0));
        rod(name + '-spar', start, end, l * 0.009, l * 0.006, machinery);
        for (let i = 0; i < 5; i++) {
          const q = start.clone().lerp(end, (i + 0.5) / 5);
          box(name, q, (span / 5) * 0.94, l * 0.006, chord, mat);
          box(name + '-frame', q.clone().add(v(0, -l * 0.004, 0)), span / 5, l * 0.005, chord * 1.04, armor);
        }
      }
    }
    if (p.pipes > 0.12) {
      const h = sign === 1 ? outer : main;
      for (let i = 0; i < Math.round(2 + p.pipes * 5); i++) {
        const a = sign === 1 ? -0.2 - i * 0.08 : Math.PI + 0.2 + i * 0.08;
        const points = Array.from({ length: 12 }, (_, j) => {
          const t = lerp(0.22, 0.84, j / 11);
          return h.surface(t, a).addScaledVector(normal(h.surface, t, a), l * 0.006);
        });
        mesh(
          'external-conduit',
          new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 36, l * 0.0035, 8, false),
          machinery,
        );
      }
    }
  }
  if (p.sensors > 0.1) {
    const q = main.surface(0.77, Math.PI / 2).add(v(0, height * p.armor * 0.5, 0));
    const r = l * lerp(0.013, 0.05, p.sensors);
    rod('sensor-mast', q, q.clone().add(v(0, r * 1.6, 0)), r * 0.2, r * 0.15, machinery);
    const dish = mesh(
      'sensor-dish',
      new THREE.SphereGeometry(r, 32, 12, 0, tau, 0, Math.PI * 0.43),
      plate,
      q.clone().add(v(0, r * 1.7, 0)),
    );
    dish.rotation.x = Math.PI;
    sphere('sensor-feed', q.clone().add(v(0, r * 2, 0)), r * 0.17, r * 0.17, r * 0.17, dark);
  }
  if (p.antennae > 0.1)
    for (let i = 0; i < Math.round(p.antennae * 6); i++) {
      const q = main.surface(lerp(0.3, 0.8, (i + 0.5) / 6), Math.PI / 2);
      q.y += height * p.armor * 0.2;
      rod(
        'communications-antenna',
        q,
        q.clone().add(v(0, l * lerp(0.025, 0.09, p.antennae), 0)),
        l * 0.003,
        l * 0.0015,
        machinery,
      );
    }
  if (p.accentLights > 0.1)
    for (const h of hulls)
      for (const a of [0.18, Math.PI - 0.18]) {
        const points = Array.from({ length: 16 }, (_, i) => {
          const t = lerp(0.18, 0.83, i / 15);
          return h.surface(t, a).addScaledVector(normal(h.surface, t, a), l * 0.003);
        });
        mesh(
          'accent-light-strip',
          new THREE.TubeGeometry(
            new THREE.CatmullRomCurve3(points),
            48,
            l * lerp(0.001, 0.004, p.accentLights),
            8,
            false,
          ),
          lights,
        );
      }
  anchor('bow', v(0, 0, -l / 2), ['spacecraft', 'bow'], 'Nominal forward hull reference.');
  anchor('stern', v(0, 0, l / 2), ['spacecraft', 'stern'], 'Nominal aft hull reference.');
  anchor(
    'center',
    v(0, 0, 0),
    ['spacecraft', 'center'],
    'Construction origin, not a calculated center of mass.',
  );
  for (const mat of materials) if (!used.has(mat)) mat.dispose();
  return root;
}

export function buildVectorShip(seed: number, vector: ArrayLike<number>, context: BuildContext): WorldObject {
  return vectorShipBuilder.build(
    { seed, useHighProfile: false, profile: shipProfileFromVector(vector) },
    context,
  );
}
