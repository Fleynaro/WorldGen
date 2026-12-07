import * as THREE from 'three';
import { BuilderKind, ObjectKind, BaseObjectPropertiesSchema } from '../../../core/schema/common';
import { stableId, createRandom } from '../../../core/builders/build-context';
import { defineBuilder } from '../../../core/builders/builder-registry';
import { AnchorKind } from '../../../core/world/anchor';
import { WorldObject } from '../../../core/world/world-object';
import { schema } from '../../../core/schema/schema';
import { getTerrainData, landscapeHeightAt } from '../../landscape/landscape.builder';
import { allocateCityLots, distanceToPolyline, lotEnvelope, type CityPlan, type CityLot } from '../city-plan';
import {
  footprintHitsPoint,
  footprintHitsPolyline,
  footprintsOverlap,
  JUNCTION_CLEARANCE,
  pointKey,
  polylineLengths,
  roadHalfWidth,
  SIDEWALK_WIDTH,
  type OrientedFootprint,
} from '../city-geometry';
import { crossPoint, type RoadProfile } from '../roads/road-surface';
import { CityStreetscapeInputSchema, type CityStreetscapeInput } from './streetscape.schema';

const StreetscapePropertiesSchema = BaseObjectPropertiesSchema.extend(
  {
    lampCount: schema.field(
      'Streetlights',
      'Number of streetlights placed beside walkways.',
      schema.number({ description: 'Streetlight count.' }),
    ),
    signCount: schema.field(
      'Traffic signs',
      'Number of visible major traffic signs.',
      schema.number({ description: 'Traffic sign count.' }),
    ),
    plantedCount: schema.field(
      'Planting',
      'Number of planted medians and street planters.',
      schema.number({ description: 'Planting feature count.' }),
    ),
  },
  'City street detail counts.',
);

/** A tiny procedural bitmap keeps sign lettering independent of browser fonts and external assets. */
function stopTexture(): THREE.DataTexture {
  const glyphs = [
    ['111', '100', '111', '001', '111'],
    ['111', '010', '010', '010', '010'],
    ['111', '101', '101', '101', '111'],
    ['110', '101', '110', '100', '100'],
  ];
  const width = 15;
  const height = 5;
  const data = new Uint8Array(width * height * 4);
  glyphs.forEach((glyph, letter) =>
    glyph.forEach((row, y) =>
      [...row].forEach((pixel, x) => {
        if (pixel !== '1') return;
        const index = ((height - 1 - y) * width + letter * 4 + x) * 4;
        data.set([255, 255, 255, 255], index);
      }),
    ),
  );
  const texture = new THREE.DataTexture(data, width, height);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.needsUpdate = true;
  return texture;
}

export const cityStreetscapeBuilder = defineBuilder<CityStreetscapeInput, WorldObject>({
  preview: { mode: 'on-demand', reason: 'Builds pedestrian details over the generated road network.' },
  id: 'city.streetscape',
  name: 'City streetscape details',
  description:
    'Places streetlights and traffic signs on real dry sidewalks and pocket parks in unoccupied urban land.',
  builderType: BuilderKind.City,
  outputType: ObjectKind.CityInfrastructure,
  inputSchema: CityStreetscapeInputSchema,
  build(rawInput, context) {
    const input = CityStreetscapeInputSchema.parse(rawInput, 'city-streetscape.input');
    const plan = input.roads.userData.cityRoadPlan as CityPlan | undefined;
    const profiles = input.roads.userData.cityRoadProfiles as RoadProfile[] | undefined;
    if (!plan || !profiles) throw new TypeError('Streetscape placement requires generated street profiles.');
    const cityPlan = plan;
    const result = new WorldObject({
      id: stableId(context, 'city-streetscape'),
      objectType: ObjectKind.CityInfrastructure,
      displayName: 'City Streetscape',
      description: 'Street furniture and urban greenery outside carriageways.',
      builderId: 'city.streetscape',
      seed: input.seed,
      propertySchema: StreetscapePropertiesSchema,
      properties: {
        displayName: 'City Streetscape',
        description: 'Lamps, traffic signs and pocket parks.',
        lampCount: 0,
        signCount: 0,
        plantedCount: 0,
      },
    });
    const poleMaterial = new THREE.MeshStandardMaterial({
      color: '#465254',
      roughness: 0.58,
      metalness: 0.4,
    });
    const headMaterial = new THREE.MeshStandardMaterial({
      color: '#e5d8b7',
      emissive: '#d6c685',
      emissiveIntensity: 0.27,
    });
    const poleGeometry = new THREE.CylinderGeometry(0.1, 0.15, 5.6, 8);
    const headGeometry = new THREE.BoxGeometry(0.9, 0.18, 0.38);
    const lampSites: THREE.Vector3[] = [];
    const signSites: THREE.Vector3[] = [];
    const rivers = getTerrainData(input.landscape).rivers;
    const degree = new Map<string, number>();
    for (const route of cityPlan.roads)
      for (const p of [route.points[0]!, route.points.at(-1)!])
        degree.set(pointKey(p), (degree.get(pointKey(p)) ?? 0) + 1);
    const spacing = 30 / Math.sqrt(input.density);
    const signs = new THREE.Group();
    signs.name = 'streetscape:traffic-signs';
    const red = new THREE.MeshStandardMaterial({ color: '#b93631', roughness: 0.75 });
    const border = new THREE.MeshStandardMaterial({ color: '#f1eae2', roughness: 0.75 });
    const letters = new THREE.MeshBasicMaterial({ map: stopTexture(), transparent: true, depthWrite: false });
    const signGeometry = new THREE.CylinderGeometry(0.64, 0.64, 0.08, 8);
    const borderGeometry = new THREE.CylinderGeometry(0.69, 0.69, 0.075, 8);
    const signPostGeometry = new THREE.CylinderGeometry(0.055, 0.075, 2.55, 8);
    const textGeometry = new THREE.PlaneGeometry(0.92, 0.31);

    for (const profile of profiles) {
      const { route, samples, crossings } = profile;
      const distances = polylineLengths(samples);
      const length = distances.at(-1)!;
      const isBridge = (index: number) =>
        crossings.some(
          (c) =>
            index >= Math.max(0, c.startIndex - 2) && index <= Math.min(samples.length - 1, c.endIndex + 2),
        );
      function sidewalkSite(index: number, side: number): THREE.Vector3 | undefined {
        if (index <= 0 || index >= samples.length - 1 || isBridge(index)) return undefined;
        const row = samples[index]!;
        const point = crossPoint(row, side * (route.width / 2 + SIDEWALK_WIDTH * 0.62), row.sidewalkOffset);
        // Protect live traffic lanes, including other arms of a nearby intersection.
        if (cityPlan.roads.some((other) => distanceToPolyline(point, other.points) < other.width / 2 + 0.45))
          return undefined;
        if (rivers.some((river) => distanceToPolyline(point, river.points) < river.width * 0.78))
          return undefined;
        if (
          lampSites.some((p) => p.distanceTo(point) < 3) ||
          signSites.some((p) => p.distanceTo(point) < 2.5)
        )
          return undefined;
        return point;
      }
      let lastLamp = -spacing;
      for (let i = 1; i < samples.length - 1; i++) {
        const distance = distances[i]!;
        if (distance < 5 || length - distance < 5 || distance - lastLamp < spacing) continue;
        const side = (lampSites.length + route.id.length) % 2 ? 1 : -1;
        const point = sidewalkSite(i, side) ?? sidewalkSite(i, -side);
        if (!point) continue;
        lastLamp = distance;
        const lamp = new THREE.Mesh(poleGeometry, poleMaterial);
        lamp.position.copy(point).y += 2.8;
        lamp.castShadow = true;
        lamp.name = 'streetscape:lamp';
        result.add(lamp);
        const row = samples[i]!;
        const inward = Math.sign((point.x - row.x) * row.normalX + (point.z - row.z) * row.normalZ);
        const head = new THREE.Mesh(headGeometry, headMaterial);
        head.position.set(
          point.x - row.normalX * inward * 0.25,
          point.y + 5.55,
          point.z - row.normalZ * inward * 0.25,
        );
        head.rotation.y = Math.atan2(-row.normalZ, row.normalX);
        head.name = 'streetscape:lamp-head';
        result.add(head);
        lampSites.push(point);
      }
      // Minor streets receive stop signs at actual multi-arm junctions; major through lanes stay clear.
      if (route.roadClass !== 'local') continue;
      for (const end of [0, 1]) {
        const node = end === 0 ? route.points[0]! : route.points.at(-1)!;
        if ((degree.get(pointKey(node)) ?? 0) < 3 || length < 7) continue;
        const index =
          end === 0 ? distances.findIndex((d) => d >= 2.5) : distances.findIndex((d) => d >= length - 4);
        const site = sidewalkSite(index, end === 0 ? -1 : 1);
        if (!site) continue;
        const row = samples[index]!;
        const group = new THREE.Group();
        group.name = 'streetscape:stop-sign';
        group.position.copy(site);
        const heading = Math.atan2(row.normalZ, -row.normalX);
        group.rotation.y = heading + (end === 0 ? Math.PI : 0);
        const post = new THREE.Mesh(signPostGeometry, poleMaterial);
        post.position.y = 1.275;
        group.add(post);
        for (const [geometry, material, offset] of [
          [borderGeometry, border, 0],
          [signGeometry, red, 0.025],
        ] as const) {
          const plate = new THREE.Mesh(geometry, material);
          plate.rotation.x = Math.PI / 2;
          plate.position.set(0, 2.58, offset);
          group.add(plate);
        }
        const lettering = new THREE.Mesh(textGeometry, letters);
        lettering.position.set(0, 2.58, 0.071);
        group.add(lettering);
        signs.add(group);
        signSites.push(site);
      }
    }
    result.add(signs);
    if (signSites.length === 0) {
      signGeometry.dispose();
      borderGeometry.dispose();
      signPostGeometry.dispose();
      textGeometry.dispose();
      red.dispose();
      border.dispose();
      letters.map?.dispose();
      letters.dispose();
    }

    const lots =
      (input.buildings?.userData.occupiedLots as CityLot[] | undefined) ??
      allocateCityLots(cityPlan, { density: input.density, rivers });
    const reserved: OrientedFootprint[] = lots.map(lotEnvelope);
    const parks: OrientedFootprint[] = [];
    const random = createRandom(input.seed ^ 0x1f6723);
    const grass = new THREE.MeshStandardMaterial({ color: '#78935d', roughness: 1 });
    const foliage = new THREE.MeshStandardMaterial({ color: '#526f47', roughness: 1, flatShading: true });
    const bark = new THREE.MeshStandardMaterial({ color: '#70543b', roughness: 1 });
    const parkHalf = cityPlan.footprint * 0.4;
    // Empty blocks can become pocket parks, never arbitrary medians across traffic lanes.
    for (let z = -parkHalf + 9; z <= parkHalf - 9; z += 18) {
      for (let x = -parkHalf + 9; x <= parkHalf - 9; x += 18) {
        if (parks.length >= Math.max(3, Math.round(cityPlan.footprint / 28))) break;
        const rect = { x: x + random.range(-2, 2), z: z + random.range(-2, 2), yaw: 0, width: 11, depth: 11 };
        if (cityPlan.roads.every((r) => distanceToPolyline(rect, r.points) > 34)) continue;
        if (cityPlan.roads.some((r) => footprintHitsPolyline(rect, r.points, roadHalfWidth(r) + 1))) continue;
        if (cityPlan.junctions.some((p) => footprintHitsPoint(rect, p, JUNCTION_CLEARANCE))) continue;
        if (rivers.some((r) => footprintHitsPolyline(rect, r.points, r.width * 0.84 + 2))) continue;
        if (reserved.some((r) => footprintsOverlap(rect, r, 1.5))) continue;
        const geometry = new THREE.PlaneGeometry(rect.width, rect.depth, 8, 8);
        geometry.rotateX(-Math.PI / 2);
        const vertices = geometry.getAttribute('position');
        for (let i = 0; i < vertices.count; i++)
          vertices.setY(
            i,
            landscapeHeightAt(input.landscape, rect.x + vertices.getX(i), rect.z + vertices.getZ(i)) + 0.045,
          );
        geometry.computeVertexNormals();
        const lawn = new THREE.Mesh(geometry, grass);
        lawn.position.set(rect.x, 0, rect.z);
        lawn.name = 'streetscape:pocket-park';
        lawn.receiveShadow = true;
        result.add(lawn);
        for (const offset of [-2.6, 2.6]) {
          const px = rect.x + offset;
          const pz = rect.z - offset * 0.45;
          const y = landscapeHeightAt(input.landscape, px, pz);
          const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.25, 2.6, 8), bark);
          trunk.position.set(px, y + 1.3, pz);
          const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(1.9, 1), foliage);
          crown.position.set(px, y + 3.3, pz);
          crown.scale.y = 1.2;
          trunk.castShadow = crown.castShadow = true;
          result.add(trunk, crown);
        }
        parks.push(rect);
        reserved.push(rect);
        result.addAnchor({
          id: result.metadata.id + ':park-' + parks.length,
          name: 'Pocket park ' + parks.length,
          type: AnchorKind.Meadow,
          description: 'Reserved green space between occupied lots and streets.',
          position: [rect.x, landscapeHeightAt(input.landscape, rect.x, rect.z), rect.z],
          shape: { kind: 'box', size: [rect.width, 0.4, rect.depth] },
          visible: false,
          tags: ['city', 'park', 'green-space'],
        });
      }
    }
    result.setProperty('lampCount', lampSites.length);
    result.setProperty('signCount', signSites.length);
    result.setProperty('plantedCount', parks.length);
    result.userData.streetFurnitureSites = [...lampSites, ...signSites].map((p) => ({
      x: p.x,
      y: p.y,
      z: p.z,
    }));
    result.userData.parkFootprints = parks;
    context.logger.info(
      { lampCount: lampSites.length, signCount: signSites.length, parkCount: parks.length },
      'Safe pedestrian streetscape generated',
    );
    return result;
  },
});
