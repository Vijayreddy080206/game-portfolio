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

// V6 Asymmetric 260x260 World Geometry Constants
export const ISLAND_HALF = 130;
export const TERRAIN_SIZE = 320; // -160 .. +160 covering full 260x260 asymmetric island + shoals
export const TERRAIN_SEGMENTS = 176;
export const MAP_EXTENT = 132; // [-132, +132] orthographic capture covering full coastline
export const WATER_LEVEL = -0.18;
export const RIVERBED_DEPTH = -0.78;

// Hand-sculpted 22-point Asymmetric Peninsula Coastline (260x260 bounds: -120 .. +128)
const COAST_CONTROL_POINTS: [number, number][] = [
  [-76, -112], // NW F1 circuit cape
  [-34, -108], // North canyon stream mouth west
  [10, -108],  // Aravalli summit & NIIT headland
  [52, -104],  // NIIT / NE ridge cape
  [92, -92],   // NE Broadcast headland
  [120, -54],  // NE GenAI cliff
  [124, -12],  // East Tech Island headland
  [128, 18],   // Boutique peninsula
  [128, 36],   // Waterfall river delta east
  [122, 68],   // SE Filter Coffee peninsula
  [92, 98],    // SE Domino & Coconut cape
  [48, 108],   // Pulivendula Tiffin south bay
  [10, 108],   // Spawn South Courtyard beach
  [-36, 106],  // South Circuit approach cape
  [-80, 98],   // SW Circuit hairpin cape
  [-112, 70],  // SW coastal bluff
  [-118, 28],  // West Drift Skidpad & Stunt Canyon cape
  [-116, -12], // West Overpass headland
  [-116, -48], // West chicane bluff
  [-108, -86], // NW outer sweep
];

// Smooth organic closed coastline (150 sampled points)
export const ISLAND_SILHOUETTE: [number, number][] = (() => {
  const curve = new THREE.CatmullRomCurve3(
    COAST_CONTROL_POINTS.map(([x, z]) => new THREE.Vector3(x, 0, z)),
    true,
    'centripetal',
    0.5,
  );
  return curve.getPoints(150).map((p) => [p.x, p.z] as [number, number]);
})();

// Interconnected winding turquoise river sweeping across East Sanctuary & NIIT foothills
export const RIVER_POINTS: [number, number][] = [
  [0, -112],
  [2, -78],
  [6, -54],
  [18, -34],
  [30, -32], // Passes directly under Cable Bridge 1
  [46, -24],
  [56, -14],
  [56, 14],  // Passes through Central River Lagoon
  [68, 30],
  [76, 32],  // Passes directly under Timber Bridge 2
  [102, 34],
  [128, 34],
];

export const RIVER_HALF_WIDTH = 5.4;

// Three scenic shallow drivable turquoise lagoons (2 circuit infield + 1 sanctuary lake)
export const INNER_LAGOONS: LagoonDef[] = [
  { id: 'lagoon-nw-infield', x: -78, z: -56, rx: 10.6, rz: 8.8, rot: 0.25 },
  { id: 'lagoon-sw-infield', x: -40, z: 38, rx: 9.8, rz: 8.4, rot: -0.22 },
  { id: 'lagoon-central', x: 56, z: 14, rx: 9.8, rz: 8.2, rot: -0.3 },
];

// Figure-8 NH-44 Grand Circuit Overpass Flyover centered at [-56, -28]
// Smooth C1 raised-cosine ramp (~8.8 deg peak) spanning Pit Straight (x=-14) to West Loop (x=-98)
export const F1_OVERPASS: OverpassDef = {
  id: 'overpass-f1',
  name: 'NH-44 Grand F1 Overpass Flyover',
  x: -56,
  z: -28,
  length: 86,
  width: 12.6,
  crestHeight: 3.45,
  flatHalfSpan: 9.0,
  rampSpan: 34.0,
};

// Two Grand Zero-Lip Bridges (>= 11.6m wide, <= 7.8 deg ramps) across the winding East river
export const BRIDGES: BridgeDef[] = [
  {
    id: 'bridge-cable',
    name: 'NH-44 Scuderia Cable-Stayed Bridge',
    style: 'cable',
    x: 30,
    z: -32,
    rotY: 0,
    length: 28.0,
    width: 12.4,
    archHeight: 1.42,
    rampSpan: 12.2,
  },
  {
    id: 'bridge-timber',
    name: 'Aravalli Timber Arch Bridge',
    style: 'timber',
    x: 76,
    z: 32,
    rotY: 0,
    length: 27.0,
    width: 11.6,
    archHeight: 1.38,
    rampSpan: 11.6,
  },
];

// V6 Asymmetric Road Network:
// LEFT HALF (x: -115 .. +5): NH-44 Grand Prix Circuit (14.5m wide high-speed racing circuit)
// RIGHT HALF (x: +10 .. +115): The Vijay Explorer Sanctuary (Boulevards + Bridges + Playgrounds)
export const ROAD_SPINES: {
  id: string;
  points: [number, number][];
  width: number;
  isF1Circuit?: boolean;
}[] = [
  // 1. F1 Pit Straight (x = -14, z = +72 .. -28 -> seamlessly meets Overpass East Approach)
  {
    id: 'f1-pit-straight',
    width: 14.5,
    isF1Circuit: true,
    points: [
      [-14, 74],
      [-14, 46], // Start / Finish Gantry
      [-14, 24], // F1 Strategy Pit Wall & Pit Swap Bay
      [-14, 14], // Speed Trap Gantry
      [-14, -14],
      [-14, -28], // East Overpass Ramp Mouth
    ],
  },
  // 2. F1 Figure-8 West Circuit Loop (West Overpass Descent -> NW Chicane -> Underpass [-56, -28] -> Skidpad -> SW Sweeper)
  {
    id: 'f1-west-loop',
    width: 14.0,
    isF1Circuit: true,
    points: [
      [-98, -28], // West Overpass Ramp Exit
      [-104, -46],
      [-98, -76],
      [-70, -94],
      [-56, -80],
      [-56, -54],
      [-56, -28], // Drives straight UNDER F1 Overpass along ground y=0!
      [-56, 0],
      [-78, 18],  // Drift Skidpad Apron
      [-96, 38],  // Stunt Canyon Straight
      [-86, 68],
      [-52, 86],
      [-14, 74],
    ],
  },
  // 3. F1 Infield Cross Link & Skidpad Cut-Through (Pit Straight <-> Underpass Straight <-> Skidpad)
  {
    id: 'f1-infield-link',
    width: 9.2,
    isF1Circuit: true,
    points: [
      [-14, 0],
      [-36, 0],
      [-56, 0],
    ],
  },
  // 4. Pulivendula Spawn Courtyard & Tiffin Boulevard (Spawn [16, 82] <-> F1 Straight <-> Tiffin [40, 84] <-> SE Plaza)
  {
    id: 'sanctuary-spawn-boulevard',
    width: 10.6,
    points: [
      [-14, 76],
      [16, 80],
      [40, 78],
      [68, 74],
      [82, 62],
    ],
  },
  // 5. Explorer Luminous Timeline Boulevard (Spawn [16, 82] -> [30, 54..-14] -> Cable Bridge [30,-32] -> NIIT [22,-74] -> Volleyball [44,-82])
  {
    id: 'explorer-timeline',
    width: 11.4,
    points: [
      [16, 78],
      [16, 62],
      [30, 52],
      [30, 20],
      [30, -14],
      [30, -32], // Straight onto Cable-Stayed Bridge 1!
      [30, -52],
      [26, -72], // Beside NIIT Arch [22, -74]
      [44, -82], // Volleyball Court Plaza
    ],
  },
  // 6. East Explorer Sanctuary Peninsula Loop (SE Plaza [76, 60] -> Timber Bridge [76, 32] -> Tech Island [78, 0] -> NE Ridge -> NIIT)
  {
    id: 'explorer-east-loop',
    width: 9.8,
    points: [
      [76, 64],
      [76, 48],
      [76, 32], // Straight onto Timber Arch Bridge 2!
      [76, 12],
      [78, -6], // Between Central Lagoon [56, 14] & Ionic [86, -4] / Boutique [98, 22]
      [76, -34],
      [72, -52], // Heart of NE Innovation Ridge (Med-Lab [58,-50], YT [72,-62], GenAI [86,-44])
      [58, -74],
      [44, -82],
    ],
  },
  // 7. Central Cross-Island Bridge-Free Connector (Pit Straight [-14, 24] <-> Timeline [30, 24])
  {
    id: 'cross-island-connector',
    width: 8.6,
    points: [
      [-14, 24],
      [8, 24],
      [30, 24],
    ],
  },
];

// Warm sandstone & ochre park trails around lagoons and East Tech Island
export const TRAIL_SPINES: { id: string; points: [number, number][]; width: number }[] = [
  {
    id: 'trail-sw-lagoon',
    points: [
      [-14, 42],
      [-28, 38],
      [-40, 50],
      [-52, 42],
    ],
    width: 3.4,
  },
  {
    id: 'trail-central-lagoon',
    points: [
      [30, 8],
      [42, 12],
      [58, 24],
      [76, 16],
    ],
    width: 3.4,
  },
  {
    id: 'trail-boutique-spur',
    points: [
      [76, 12],
      [88, 16],
      [98, 20],
    ],
    width: 4.0,
  },
];

// Speed Boost Strips (>>>) placed cleanly on flat high-speed straights
export const BOOST_STRIPS: BoostStripDef[] = [
  { id: 'boost-pit-straight', x: -14, z: 32, rotY: 0 },
  { id: 'boost-underpass-north', x: -56, z: -48, rotY: 0 },
  { id: 'boost-timeline-south', x: 30, z: 34, rotY: 0 },
  { id: 'boost-east-ridge', x: 76, z: -22, rotY: 0 },
];

// Stunt Ramps
export const STUNT_RAMPS: StuntRampDef[] = [
  { id: 'ramp-west-canyon', x: -82, z: 38, rotY: Math.PI },
  { id: 'ramp-east-island', x: 88, z: -22, rotY: 0 },
  { id: 'ramp-north-bluff', x: 52, z: -84, rotY: -0.78 },
];

// Dedicated stone pull-off parking bays (cleanly off active lanes, 1:1 with V6 Landmark coords)
export const PULL_OFF_BAYS: PullOffBay[] = [
  { id: 'bay-pitswap', x: -24, z: 24, w: 7.4, d: 8.8 },
  { id: 'bay-f1', x: -4, z: 24, w: 7.4, d: 8.8 },
  { id: 'bay-medlab', x: 58, z: -50, w: 8.2, d: 7.8 },
  { id: 'bay-genai', x: 86, z: -44, w: 8.2, d: 7.8 },
  { id: 'bay-yt', x: 72, z: -62, w: 8.2, d: 7.8 },
  { id: 'bay-ionic', x: 86, z: -4, w: 7.8, d: 8.4 },
  { id: 'bay-boutique', x: 98, z: 22, w: 7.8, d: 8.4 },
  { id: 'bay-tiffin', x: 40, z: 84, w: 8.4, d: 7.6 },
  { id: 'bay-dhaba', x: 62, z: 56, w: 8.0, d: 8.0 },
  { id: 'bay-coffee', x: 92, z: 56, w: 8.0, d: 8.0 },
  { id: 'bay-niit', x: 22, z: -74, w: 8.6, d: 8.0 },
];

export function sampleRoadNetwork() {
  const curves: {
    id: string;
    width: number;
    isF1Circuit: boolean;
    pts: [number, number][];
  }[] = [];
  const trails: { id: string; width: number; pts: [number, number][] }[] = [];
  const allPoints: { x: number; z: number; width: number }[] = [];
  const allTrailPoints: { x: number; z: number; width: number }[] = [];

  for (const spine of ROAD_SPINES) {
    const v3 = spine.points.map(([x, z]) => new THREE.Vector3(x, 0, z));
    const curve = new THREE.CatmullRomCurve3(v3, false, 'centripetal', 0.45);
    const divisions = Math.max(28, spine.points.length * 12);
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
    const sampled = curve.getPoints(26);
    const pts: [number, number][] = sampled.map((p) => [p.x, p.z]);
    trails.push({ id: tr.id, width: tr.width, pts });
    pts.forEach(([x, z]) => allTrailPoints.push({ x, z, width: tr.width }));
  }

  const riverV3 = RIVER_POINTS.map(([x, z]) => new THREE.Vector3(x, 0, z));
  const riverCurve = new THREE.CatmullRomCurve3(riverV3, false, 'centripetal', 0.5);
  const riverPts: [number, number][] = riverCurve
    .getPoints(128)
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
  // Include F1 Overpass footprint on map distance check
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
    if (Math.abs(x - b.x) < b.w * 0.5 + 2.6 && Math.abs(z - b.z) < b.d * 0.5 + 2.6) {
      return true;
    }
  }
  // Flat plazas: Spawn Courtyard & VIJAY, Drift Skidpad, SE Bowling/Dominoes, NIIT + Volleyball, East Neural Matrix
  if (Math.abs(x - 16) < 12 && z > 60 && z < 88) return true; // Spawn & VIJAY courtyard
  if (Math.abs(x + 78) < 15 && Math.abs(z - 18) < 14) return true; // F1 Drift Skidpad
  if (Math.abs(x - 76) < 16 && z > 50 && z < 84) return true; // SE Bowling & Dominoes plaza
  if (x > 14 && x < 58 && z < -64 && z > -94) return true; // NIIT & Volleyball Summit
  if (Math.abs(x - 88) < 13 && Math.abs(z - 14) < 13) return true; // 5x5 Neural Floor
  if (Math.abs(x - 30) < 9 && z > -16 && z < 56) return true; // 3-Lane Luminous Timeline Boulevard
  return false;
}

/**
 * Unified V6 260x260 Asymmetric Heightfield:
 * - Sculpted coastline sloping softly into emerald-teal ocean shoals
 * - Winding river & 3 drivable shallow lagoons with smooth sandy banks
 * - Underpass straight strictly y=0 while F1 Overpass Flyover sweeps overhead at y=3.45m
 * - Scenic Aravalli hills & outer foothills framing the horizon
 */
export function getTerrainHeight(x: number, z: number): number {
  const coastSigned = signedCoastDistance(x, z);
  const waterSigned = signedDistanceToWater(x, z);

  let height = 0.0;
  if (coastSigned > -5.5) {
    const tCoast = smoothstep(-5.5, 9.0, coastSigned);
    height = -2.0 * tCoast;
  }

  if (!isFlatPavedArea(x, z) || isUnderBridgeChannel(x, z)) {
    if (waterSigned < 5.6) {
      const bankSlope = 1 - smoothstep(-1.6, 5.6, waterSigned);
      const riverY = RIVERBED_DEPTH * bankSlope;
      height = Math.min(height, riverY);
    }
  }

  // Rolling Aravalli hills north & west-northwest of circuit (clear of roads/plazas/water)
  if (
    !isFlatPavedArea(x, z) &&
    coastSigned < -9 &&
    waterSigned > 6 &&
    z < -86 &&
    Math.abs(x - 30) > 22
  ) {
    const hillFactor = smoothstep(-86, -100, z);
    height += hillFactor * 0.95;
  }

  return height;
}

export function getWaterDepthAt(x: number, z: number): number {
  if (isOnBridge(x, z)) return 0;
  const h = getTerrainHeight(x, z);
  return h < WATER_LEVEL ? WATER_LEVEL - h : 0;
}
