import * as THREE from 'three';

export interface BoostStripDef {
  id: string;
  x: number;
  z: number;
  rotY: number;
}

export interface BridgeDef {
  id: string;
  name: string;
  style: 'cable' | 'timber';
  x: number;
  z: number;
  rotY: number;
  length: number;
  width: number;
  archHeight: number;
  rampSpan: number;
}

export interface OverpassDef {
  id: string;
  name: string;
  x: number;
  z: number;
  length: number;
  width: number;
  crestHeight: number;
  flatHalfSpan: number;
  rampSpan: number;
}

export interface StuntRampDef {
  id: string;
  x: number;
  z: number;
  rotY: number;
}

export interface PullOffBay {
  id: string;
  x: number;
  z: number;
  w: number;
  d: number;
}

export interface LagoonDef {
  id: string;
  x: number;
  z: number;
  rx: number;
  rz: number;
  rot: number;
}

export const ISLAND_HALF = 120;
export const TERRAIN_SIZE = 280; // -140 .. +140 covering full 240x240 island + coastal shoals
export const TERRAIN_SEGMENTS = 176;
export const MAP_EXTENT = 118; // [-118, +118] top-down orthographic render capturing full coastline + ocean rim
export const WATER_LEVEL = -0.18;
export const RIVERBED_DEPTH = -0.74;

// Hand-sculpted 26-point multi-peninsula organic landmass (240x240 bounds: -108 .. +108)
const COAST_CONTROL_POINTS: [number, number][] = [
  [-82, -96], // NW Studio cape
  [-48, -104], // NW chicane coast
  [-12, -102], // North canyon stream mouth
  [18, -102], // NIIT Neemrana headland
  [54, -96],  // NE plateau cape
  [84, -84],  // Boutique headland
  [104, -52], // East financial cliffs
  [98, -22],
  [106, 6],   // Waterfall cove east
  [102, 42],  // Filter Coffee peninsula
  [88, 76],
  [54, 96],   // SE Coconut bay
  [22, 102],  // Pulivendula South cape
  [-20, 100],
  [-60, 96],  // SW racing bay
  [-92, 76],
  [-108, 42], // West Dhaba bluff
  [-102, 10], // West inlet cove
  [-106, -26],
  [-104, -62],
];

// Smooth organic closed coastline (140 sampled points)
export const ISLAND_SILHOUETTE: [number, number][] = (() => {
  const curve = new THREE.CatmullRomCurve3(
    COAST_CONTROL_POINTS.map(([x, z]) => new THREE.Vector3(x, 0, z)),
    true,
    'centripetal',
    0.5,
  );
  return curve.getPoints(140).map((p) => [p.x, p.z] as [number, number]);
})();

// Interconnected winding turquoise river sweeping across East/North-Center explorer sanctuary
export const RIVER_POINTS: [number, number][] = [
  [-10, -108],
  [6, -80],
  [10, -52],
  [26, -24],
  [46, -12],
  [70, -4],
  [92, 3],
  [112, 8],
];

export const RIVER_HALF_WIDTH = 5.4;

// Three interconnected / scenic shallow drivable turquoise lagoons
export const INNER_LAGOONS: LagoonDef[] = [
  { id: 'lagoon-sw', x: -64, z: 48, rx: 9.4, rz: 8.0, rot: 0.25 },
  { id: 'lagoon-center', x: 46, z: -12, rx: 8.6, rz: 7.4, rot: -0.35 },
  { id: 'lagoon-se', x: 52, z: 54, rx: 7.8, rz: 6.6, rot: 0.4 },
];

// Grand Elevated F1 Overpass Flyover (East-West along z = -34 passing over Underpass at x = -44)
export const F1_OVERPASS: OverpassDef = {
  id: 'overpass-f1',
  name: 'NH-44 Grand F1 Overpass Flyover',
  x: -44,
  z: -34,
  length: 84,
  width: 9.8,
  crestHeight: 4.35,
  flatHalfSpan: 9.5,
  rampSpan: 31.5,
};

// Two Grand Wide Zero-Lip Bridges across the winding East river
export const BRIDGES: BridgeDef[] = [
  {
    id: 'bridge-cable',
    name: 'NH-44 Scuderia Cable-Stayed Bridge',
    style: 'cable',
    x: 26,
    z: -24,
    rotY: 0,
    length: 26.0,
    width: 12.2,
    archHeight: 1.38,
    rampSpan: 11.8,
  },
  {
    id: 'bridge-timber',
    name: 'Aravalli Timber Arch Bridge',
    style: 'timber',
    x: 70,
    z: -4,
    rotY: 0,
    length: 25.0,
    width: 11.4,
    archHeight: 1.32,
    rampSpan: 11.4,
  },
];

// Dual-Character Road Network:
// West/NW = Sweeping Grand NH-44 x F1 Race Circuit with Underpass + Overpass
// East/South = Indian Explorer Sanctuary Boulevards & Sandstone Park Trails
export const ROAD_SPINES: { id: string; points: [number, number][]; width: number; isF1Circuit?: boolean }[] = [
  // 1. F1 Home Straight + East Approach to Overpass
  {
    id: 'f1-home',
    width: 9.6,
    isF1Circuit: true,
    points: [
      [2, 82],
      [2, 58],
      [2, 24],
      [2, -16],
      [-1, -29],
      [-5, -34],
    ],
  },
  // 2. F1 West Overpass Descent -> North-West S-Chicane -> Underpass Straight -> SW Hairpin -> Home Straight
  {
    id: 'f1-west-loop',
    width: 9.2,
    isF1Circuit: true,
    points: [
      [-82, -34],
      [-90, -44],
      [-88, -68],
      [-64, -86],
      [-44, -76],
      [-44, -52],
      [-44, -34], // Drives cleanly UNDER F1 Overpass at ground y=0!
      [-44, -6],
      [-50, 14],
      [-78, 24],
      [-86, 52],
      [-64, 78],
      [-24, 82],
      [2, 78],
    ],
  },
  // 3. Central F1 Cross Connector (connects Home Straight <-> Med-Lab <-> Underpass Straight <-> GenAI Spur)
  {
    id: 'f1-cross-west',
    width: 7.4,
    points: [
      [2, -4],
      [-16, -4],
      [-44, -4],
      [-64, -10],
    ],
  },
  // 4. Explorer Journey Timeline Boulevard (Pulivendula South -> Timeline [34, 54..-2] -> Cable Bridge -> NIIT Campus)
  {
    id: 'explorer-timeline',
    width: 8.6,
    points: [
      [2, 74],
      [18, 72],
      [34, 62],
      [34, 30],
      [34, -2],
      [26, -10],
      [26, -24], // Straight onto Cable Bridge!
      [26, -38],
      [20, -56],
      [20, -70],
      [44, -76],
    ],
  },
  // 5. East Explorer Sanctuary Peninsula Loop (Coffee -> Playground -> Timber Bridge -> Ionic -> Boutique -> NIIT)
  {
    id: 'explorer-east-loop',
    width: 8.4,
    points: [
      [34, 66],
      [62, 66],
      [80, 48],
      [74, 24],
      [70, 10],
      [70, -4], // Straight onto Timber Arch Bridge!
      [70, -18],
      [76, -36],
      [64, -62],
      [44, -76],
    ],
  },
  // 6. Central Connector (Home Straight / F1 Pit Garage <-> Timeline Boulevard)
  {
    id: 'explorer-mid-link',
    width: 7.6,
    points: [
      [2, 16],
      [16, 16],
      [34, 16],
    ],
  },
];

// Organic warm sandstone/terracotta curved explorer trails around lagoons & playgrounds
export const TRAIL_SPINES: { id: string; points: [number, number][]; width: number }[] = [
  {
    id: 'trail-sw-oasis',
    points: [
      [-48, 22],
      [-54, 34],
      [-74, 48],
      [-66, 64],
    ],
    width: 3.2,
  },
  {
    id: 'trail-se-coconut',
    points: [
      [34, 42],
      [48, 38],
      [62, 48],
      [58, 62],
    ],
    width: 3.2,
  },
  {
    id: 'trail-center-lagoon',
    points: [
      [34, -6],
      [44, 0],
      [56, -2],
      [66, 6],
    ],
    width: 3.0,
  },
];

// Speed Boost Strips (>>>) placed cleanly on flat high-speed straights
export const BOOST_STRIPS: BoostStripDef[] = [
  { id: 'boost-f1-home', x: 2, z: 38, rotY: 0 },
  { id: 'boost-underpass-south', x: -44, z: -20, rotY: Math.PI },
  { id: 'boost-timeline-north', x: 26, z: -42, rotY: 0 },
  { id: 'boost-east-coast', x: 74, z: -38, rotY: 0 },
];

// Smooth Stunt Ramps
export const STUNT_RAMPS: StuntRampDef[] = [
  { id: 'ramp-west-straight', x: -84, z: 22, rotY: Math.PI },
  { id: 'ramp-east-plaza', x: 46, z: 24, rotY: -Math.PI / 2 },
  { id: 'ramp-north-hill', x: 56, z: -74, rotY: -0.75 },
];

// Dedicated stone pull-off parking bays (cleanly off active lanes)
export const PULL_OFF_BAYS: PullOffBay[] = [
  { id: 'bay-pitswap', x: 11, z: 34, w: 6.8, d: 8.6 },
  { id: 'bay-f1', x: 12, z: 20, w: 7.2, d: 8.4 },
  { id: 'bay-medlab', x: -16, z: -4, w: 8.4, d: 7.2 },
  { id: 'bay-genai', x: -64, z: -10, w: 8.4, d: 7.8 },
  { id: 'bay-yt', x: -62, z: -56, w: 8.2, d: 7.6 },
  { id: 'bay-dhaba', x: -94, z: 42, w: 7.6, d: 8.4 },
  { id: 'bay-tiffin', x: 14, z: 84, w: 8.4, d: 7.4 },
  { id: 'bay-ionic', x: 82, z: -26, w: 7.6, d: 8.2 },
  { id: 'bay-boutique', x: 72, z: -62, w: 7.6, d: 8.2 },
  { id: 'bay-coffee', x: 86, z: 46, w: 7.6, d: 8.2 },
  { id: 'bay-niit', x: 16, z: -70, w: 8.4, d: 7.8 },
];

export function sampleRoadNetwork() {
  const curves: { id: string; width: number; isF1Circuit: boolean; pts: [number, number][] }[] = [];
  const trails: { id: string; width: number; pts: [number, number][] }[] = [];
  const allPoints: { x: number; z: number; width: number }[] = [];
  const allTrailPoints: { x: number; z: number; width: number }[] = [];

  for (const spine of ROAD_SPINES) {
    const v3 = spine.points.map(([x, z]) => new THREE.Vector3(x, 0, z));
    const curve = new THREE.CatmullRomCurve3(v3, false, 'centripetal', 0.45);
    const divisions = Math.max(24, spine.points.length * 10);
    const sampled = curve.getPoints(divisions);
    const pts: [number, number][] = sampled.map((p) => [p.x, p.z]);
    curves.push({
      id: spine.id,
      width: spine.width,
      isF1Circuit: Boolean(spine.isF1Circuit),
      pts,
    });
    pts.forEach(([x, z]) => allPoints.push({ x, z, width: spine.width }));
  }

  for (const tr of TRAIL_SPINES) {
    const v3 = tr.points.map(([x, z]) => new THREE.Vector3(x, 0, z));
    const curve = new THREE.CatmullRomCurve3(v3, false, 'centripetal', 0.45);
    const sampled = curve.getPoints(24);
    const pts: [number, number][] = sampled.map((p) => [p.x, p.z]);
    trails.push({ id: tr.id, width: tr.width, pts });
    pts.forEach(([x, z]) => allTrailPoints.push({ x, z, width: tr.width }));
  }

  const riverV3 = RIVER_POINTS.map(([x, z]) => new THREE.Vector3(x, 0, z));
  const riverCurve = new THREE.CatmullRomCurve3(riverV3, false, 'centripetal', 0.5);
  const riverPts: [number, number][] = riverCurve
    .getPoints(110)
    .map((p) => [p.x, p.z]);

  return { curves, trails, allPoints, allTrailPoints, riverPts };
}

export const SAMPLED_NETWORK = sampleRoadNetwork();

function distanceToPolyline(x: number, z: number, pts: [number, number][]): number {
  let minDistSq = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const ax = pts[i][0];
    const az = pts[i][1];
    const bx = pts[i + 1][0];
    const bz = pts[i + 1][1];
    const abx = bx - ax;
    const abz = bz - az;
    const lenSq = abx * abx + abz * abz;
    const t =
      lenSq > 1e-6
        ? Math.max(0, Math.min(1, ((x - ax) * abx + (z - az) * abz) / lenSq))
        : 0;
    const px = ax + t * abx;
    const pz = az + t * abz;
    const dSq = (x - px) * (x - px) + (z - pz) * (z - pz);
    if (dSq < minDistSq) minDistSq = dSq;
  }
  return Math.sqrt(minDistSq);
}

export function distanceToRiver(x: number, z: number): number {
  return distanceToPolyline(x, z, SAMPLED_NETWORK.riverPts);
}

export function signedDistanceToWater(x: number, z: number): number {
  let minEdge = distanceToRiver(x, z) - RIVER_HALF_WIDTH;

  for (const lg of INNER_LAGOONS) {
    const dx = x - lg.x;
    const dz = z - lg.z;
    const cos = Math.cos(lg.rot);
    const sin = Math.sin(lg.rot);
    const lx = dx * cos - dz * sin;
    const lz = dx * sin + dz * cos;
    const theta = Math.atan2(lz, lx);
    const wobble = 1 + 0.14 * Math.sin(theta * 3 + lg.x) + 0.08 * Math.cos(theta * 2);
    const normR = Math.hypot(lx / (lg.rx * wobble), lz / (lg.rz * wobble));
    const avgRad = (lg.rx + lg.rz) * 0.5 * wobble;
    const edge = (normR - 1) * avgRad;
    if (edge < minEdge) minEdge = edge;
  }

  return minEdge;
}

export function isOnBridge(x: number, z: number): boolean {
  for (const b of BRIDGES) {
    if (
      Math.abs(x - b.x) < b.width * 0.56 &&
      Math.abs(z - b.z) < b.length * 0.54
    ) {
      return true;
    }
  }
  return false;
}

export function isUnderBridgeChannel(x: number, z: number): boolean {
  for (const b of BRIDGES) {
    if (
      Math.abs(x - b.x) < b.width * 0.68 &&
      Math.abs(z - b.z) < b.length * 0.36
    ) {
      return true;
    }
  }
  return false;
}

export function getBridgeDeckProfile(
  x: number,
  z: number,
): { bridge: BridgeDef; y: number; slopeZ: number } | null {
  for (const b of BRIDGES) {
    const dx = x - b.x;
    const dz = z - b.z;
    if (Math.abs(dx) <= b.width * 0.5 && Math.abs(dz) <= b.length * 0.54) {
      const u = Math.min(b.rampSpan, Math.abs(dz));
      const t = u / b.rampSpan;
      const y = b.archHeight * 0.5 * (1 + Math.cos(Math.PI * t));
      const dYdAbs =
        Math.abs(dz) < b.rampSpan
          ? (-b.archHeight * Math.PI * 0.5 * Math.sin(Math.PI * t)) / b.rampSpan
          : 0;
      const slopeZ = dz >= 0 ? dYdAbs : -dYdAbs;
      return { bridge: b, y, slopeZ };
    }
  }
  return null;
}

/** Smooth C1 raised-cosine deck height & slopeX along the East-West F1 Overpass Flyover */
export function evalOverpassHeight(dx: number): number {
  const absDx = Math.abs(dx);
  const ov = F1_OVERPASS;
  if (absDx <= ov.flatHalfSpan) return ov.crestHeight;
  if (absDx <= ov.flatHalfSpan + ov.rampSpan) {
    const t = (absDx - ov.flatHalfSpan) / ov.rampSpan;
    return ov.crestHeight * 0.5 * (1 + Math.cos(Math.PI * t));
  }
  return -0.05 * (absDx - (ov.flatHalfSpan + ov.rampSpan));
}

export function getOverpassProfile(
  x: number,
  z: number,
): { y: number; slopeX: number } | null {
  const ov = F1_OVERPASS;
  const dx = x - ov.x;
  const dz = z - ov.z;
  const totalHalf = ov.length * 0.5;
  if (Math.abs(dz) <= ov.width * 0.52 && Math.abs(dx) <= totalHalf) {
    const absDx = Math.abs(dx);
    const y = evalOverpassHeight(dx);
    let slopeX = 0;
    if (absDx > ov.flatHalfSpan && absDx <= ov.flatHalfSpan + ov.rampSpan) {
      const t = (absDx - ov.flatHalfSpan) / ov.rampSpan;
      const dYdAbs = (-ov.crestHeight * Math.PI * 0.5 * Math.sin(Math.PI * t)) / ov.rampSpan;
      slopeX = dx >= 0 ? dYdAbs : -dYdAbs;
    }
    return { y, slopeX };
  }
  return null;
}

export function distanceToRoad(x: number, z: number): number {
  let minD = Infinity;
  // Also include F1 Overpass footprint on map distance check
  const ovDx = Math.abs(x - F1_OVERPASS.x) - F1_OVERPASS.length * 0.5;
  const ovDz = Math.abs(z - F1_OVERPASS.z) - F1_OVERPASS.width * 0.5;
  if (ovDx <= 0 && ovDz <= 0) {
    minD = Math.min(minD, Math.max(ovDx, ovDz));
  } else {
    minD = Math.min(minD, Math.hypot(Math.max(0, ovDx), Math.max(0, ovDz)));
  }

  for (const pt of SAMPLED_NETWORK.allPoints) {
    const d = Math.hypot(x - pt.x, z - pt.z) - pt.width * 0.5;
    if (d < minD) minD = d;
  }
  return minD;
}

export function distanceToTrail(x: number, z: number): number {
  let minD = Infinity;
  for (const pt of SAMPLED_NETWORK.allTrailPoints) {
    const d = Math.hypot(x - pt.x, z - pt.z) - pt.width * 0.5;
    if (d < minD) minD = d;
  }
  return minD;
}

export function signedCoastDistance(x: number, z: number): number {
  const poly = ISLAND_SILHOUETTE;
  let inside = false;
  let minEdgeDistSq = Infinity;

  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const zi = poly[i][1];
    const xj = poly[j][0];
    const zj = poly[j][1];

    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-9) + xi) {
      inside = !inside;
    }

    const abx = xi - xj;
    const abz = zi - zj;
    const lenSq = abx * abx + abz * abz;
    const t =
      lenSq > 1e-6
        ? Math.max(0, Math.min(1, ((x - xj) * abx + (z - zj) * abz) / lenSq))
        : 0;
    const px = xj + t * abx;
    const pz = zj + t * abz;
    const dSq = (x - px) * (x - px) + (z - pz) * (z - pz);
    if (dSq < minEdgeDistSq) minEdgeDistSq = dSq;
  }

  const dist = Math.sqrt(minEdgeDistSq);
  return inside ? -dist : dist;
}

export function isPointInsideSilhouette(x: number, z: number, margin = 0): boolean {
  return signedCoastDistance(x, z) <= -margin;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function isFlatPavedArea(x: number, z: number): boolean {
  if (isUnderBridgeChannel(x, z)) return false;
  if (distanceToRoad(x, z) < 1.8) return true;
  for (const b of PULL_OFF_BAYS) {
    if (Math.abs(x - b.x) < b.w * 0.5 + 2.4 && Math.abs(z - b.z) < b.d * 0.5 + 2.4) {
      return true;
    }
  }
  // Flat plazas: Start/VIJAY/SpeedTrap, Bowling/Dominoes, NIIT + Volleyball, GenAI Neural Floor
  if (Math.abs(x - 2) < 12 && z > 18 && z < 84) return true;
  if (Math.abs(x - 56) < 12 && z > 22 && z < 48) return true;
  if (x > 6 && x < 58 && z < -54 && z > -88) return true;
  if (Math.abs(x + 64) < 11 && Math.abs(z + 2) < 12) return true;
  if (Math.abs(x - 34) < 6 && z > -6 && z < 60) return true; // Journey Timeline Boulevard
  return false;
}

/**
 * Unified 240x240 heightfield:
 * - Organic peninsula beaches sloping softly down to ocean seabed
 * - Winding river & 3 drivable shallow lagoons with smooth ~5.5 deg sandy banks
 * - Underpass at [-44, -34] strictly y=0 while Overpass sweeps overhead up to y=3.42
 * - Scenic Aravalli hills framing northern horizon
 */
export function getTerrainHeight(x: number, z: number): number {
  const coastSigned = signedCoastDistance(x, z);
  const waterSigned = signedDistanceToWater(x, z);

  let height = 0.0;
  if (coastSigned > -5.2) {
    const tCoast = smoothstep(-5.2, 8.2, coastSigned);
    height = -1.9 * tCoast;
  }

  if (!isFlatPavedArea(x, z) || isUnderBridgeChannel(x, z)) {
    if (waterSigned < 5.4) {
      const bankSlope = 1 - smoothstep(-1.5, 5.4, waterSigned);
      const riverY = RIVERBED_DEPTH * bankSlope;
      height = Math.min(height, riverY);
    }
  }

  // Rolling Aravalli hills north of campus (clear of roads/plazas/water)
  if (!isFlatPavedArea(x, z) && coastSigned < -8 && waterSigned > 6 && z < -82 && Math.abs(x - 24) > 22) {
    const hillFactor = smoothstep(-82, -96, z);
    height += hillFactor * 0.85;
  }

  return height;
}

export function getWaterDepthAt(x: number, z: number): number {
  if (isOnBridge(x, z)) return 0;
  const h = getTerrainHeight(x, z);
  return h < WATER_LEVEL ? WATER_LEVEL - h : 0;
}
