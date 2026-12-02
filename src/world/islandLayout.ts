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
  bankWidth: number;
}

export const ISLAND_HALF = 100;
export const TERRAIN_SIZE = 232; // -116 .. +116 covering island + coastal shoals
export const TERRAIN_SEGMENTS = 160;
export const MAP_EXTENT = 96; // [-96, +96] top-down ortho capture & UI coordinate extent
export const WATER_LEVEL = -0.18;
export const RIVERBED_DEPTH = -0.74;

// Control polygon for sculpted multi-peninsula India island silhouette (sampled smoothly below)
const COAST_CONTROL_POINTS: [number, number][] = [
  [-68, -82], // NW Studio headland
  [-36, -86],
  [0, -88],   // Aravalli North crest
  [36, -85],  // NE waterfall cove
  [54, -76],  // Lookout bay notch
  [80, -72],  // NE peninsula tip
  [88, -44],
  [84, -18],  // East Boutique cove
  [88, 12],   // East Financial headland
  [84, 44],   // SE Coffee cape
  [70, 74],
  [34, 86],   // SE Beach
  [0, 88],    // South Pulivendula bay
  [-38, 85],
  [-74, 74],  // SW Tiffin peninsula
  [-86, 44],
  [-82, 16],  // West cove inlet
  [-88, -14], // River mouth delta
  [-84, -46],
];

// Smooth organic closed coastline (~114 points)
export const ISLAND_SILHOUETTE: [number, number][] = (() => {
  const curve = new THREE.CatmullRomCurve3(
    COAST_CONTROL_POINTS.map(([x, z]) => new THREE.Vector3(x, 0, z)),
    true,
    'centripetal',
    0.5,
  );
  return curve.getPoints(114).map((p) => [p.x, p.z] as [number, number]);
})();

// Winding turquoise river centerline (flows seamlessly beneath BOTH grand bridges!)
export const RIVER_POINTS: [number, number][] = [
  [-98, -17],
  [-74, -20],
  [-48, -22],
  [-24, -25.5],
  [0, -24.5],
  [21, -26],
  [34, -44],
  [37, -68],
  [41, -96],
];

export const RIVER_HALF_WIDTH = 5.2;

// Scenic drivable shallow lagoons nestled in interior meadow pockets (clear of all roads & pads)
export const INNER_LAGOONS: LagoonDef[] = [
  { id: 'lagoon-sw', x: -30, z: 33, rx: 7.4, rz: 6.2, rot: 0.35, bankWidth: 4.8 },
  { id: 'lagoon-east', x: 33, z: -15, rx: 6.8, rz: 5.8, rot: -0.4, bankWidth: 4.6 },
  { id: 'lagoon-nw', x: -24, z: -41, rx: 6.6, rz: 5.4, rot: 0.2, bankWidth: 4.6 },
];

// Two Grand, Wide, Zero-Lip Bridges spanning the main river crossings
// Both bridges share a smooth C1 raised-cosine deck height profile (max slope <= 9.8 deg)
export const BRIDGES: BridgeDef[] = [
  {
    id: 'bridge-west',
    name: 'Aravalli Timber Arch Bridge',
    style: 'timber',
    x: -48,
    z: -22,
    rotY: 0,
    length: 25.0,
    width: 11.4,
    archHeight: 1.28,
    rampSpan: 11.4,
  },
  {
    id: 'bridge-center',
    name: 'NH-44 Scuderia Cable-Stayed Bridge',
    style: 'cable',
    x: 0,
    z: -24.5,
    rotY: 0,
    length: 25.6,
    width: 12.2,
    archHeight: 1.32,
    rampSpan: 11.8,
  },
];

// Smooth sweeping NH-44 F1-meets-highway road splines
export const ROAD_SPINES: { id: string; points: [number, number][]; width: number }[] = [
  // 1. Main North-South NH-44 Spine
  {
    id: 'spine-south',
    points: [
      [0, 70],
      [0, 44],
      [0, 17],
    ],
    width: 8.8,
  },
  {
    id: 'spine-north',
    points: [
      [0, -9.2],
      [0, -24.5],
      [0, -42],
      [0, -58],
    ],
    width: 8.8,
  },
  // 2. Sweeping West Outer Circuit (passes West Lagoon, crosses Aravalli Timber Bridge)
  {
    id: 'west-loop',
    points: [
      [0, 54],
      [-24, 52],
      [-48, 44],
      [-52, 24],
      [-52, -2],
      [-48, -22],
      [-48, -44],
      [-28, -54],
      [0, -56],
    ],
    width: 8.2,
  },
  // 3. Sweeping East Peninsula Circuit
  {
    id: 'east-loop',
    points: [
      [0, 54],
      [28, 52],
      [50, 40],
      [52, 24],
      [52, 0],
      [52, -20],
      [54, -38],
      [64, -56],
      [74, -62],
    ],
    width: 8.0,
  },
  // 4. Center Cross-Boulevard
  {
    id: 'cross-west',
    points: [
      [-52, 14],
      [-26, 14],
      [-13, 4],
    ],
    width: 7.4,
  },
  {
    id: 'cross-east',
    points: [
      [13, 4],
      [34, 2],
      [52, 0],
    ],
    width: 7.4,
  },
  // 5. NIIT Plaza to Volleyball East Driveway
  {
    id: 'niit-east',
    points: [
      [0, -58],
      [14, -62],
    ],
    width: 7.4,
  },
];

// Secondary warm beige sandstone scenic trails weaving around lagoons & playground
export const TRAIL_SPINES: { id: string; points: [number, number][]; width: number }[] = [
  {
    id: 'trail-sw-lagoon',
    points: [
      [-12, 48],
      [-17, 36],
      [-21, 22],
      [-24, 15],
    ],
    width: 3.4,
  },
  {
    id: 'trail-se-plaza',
    points: [
      [11, 20],
      [22, 26],
      [36, 32],
      [48, 28],
    ],
    width: 3.4,
  },
  {
    id: 'trail-east-lagoon',
    points: [
      [36, 1],
      [44, -12],
      [42, -26],
      [52, -28],
    ],
    width: 3.2,
  },
];

export const ROUNDABOUT_CENTER: [number, number] = [0, 4];
export const ROUNDABOUT_INNER_R = 5.4;
export const ROUNDABOUT_OUTER_R = 13.6;

// Embedded glowing Speed Boost Strips (clean of bridge slopes!)
export const BOOST_STRIPS: BoostStripDef[] = [
  { id: 'boost-north-exit', x: 0, z: -40.5, rotY: 0 },
  { id: 'boost-east-combo', x: 20, z: 3.1, rotY: -Math.PI / 2 },
  { id: 'boost-west-north', x: -48, z: -38.5, rotY: 0 },
  { id: 'boost-south-east', x: 26, z: 51.8, rotY: -Math.PI / 2 },
];

// 3 Smooth Stunt Ramps
export const STUNT_RAMPS: StuntRampDef[] = [
  { id: 'ramp-east', x: 30, z: 2.3, rotY: -Math.PI / 2 },
  { id: 'ramp-west', x: -52, z: 35, rotY: 0 },
  { id: 'ramp-lookout', x: 64, z: -56, rotY: -0.65 },
];

// Dedicated stone pull-off bays (all cleanly off active asphalt lanes)
export const PULL_OFF_BAYS: PullOffBay[] = [
  { id: 'bay-pitswap', x: -16.8, z: 4, w: 6.8, d: 8.6 },
  { id: 'bay-f1', x: 16.8, z: 4, w: 6.8, d: 8.6 },
  { id: 'bay-medlab', x: -25, z: 6.5, w: 8.4, d: 6.8 },
  { id: 'bay-genai', x: -59.5, z: -4, w: 7.6, d: 8.2 },
  { id: 'bay-yt', x: -56.5, z: -44, w: 7.6, d: 8.2 },
  { id: 'bay-dhaba', x: -59.5, z: 26, w: 7.6, d: 8.2 },
  { id: 'bay-tiffin', x: -25, z: 59.5, w: 8.6, d: 7.4 },
  { id: 'bay-ionic', x: 59.5, z: 0, w: 7.6, d: 8.2 },
  { id: 'bay-boutique', x: 61.5, z: -34, w: 7.6, d: 8.2 },
  { id: 'bay-coffee', x: 59.5, z: 26, w: 7.6, d: 8.2 },
  { id: 'bay-niit', x: -9.5, z: -59, w: 8.2, d: 7.6 },
];

export function sampleRoadNetwork() {
  const curves: { id: string; width: number; pts: [number, number][] }[] = [];
  const trails: { id: string; width: number; pts: [number, number][] }[] = [];
  const allPoints: { x: number; z: number; width: number }[] = [];
  const allTrailPoints: { x: number; z: number; width: number }[] = [];

  for (const spine of ROAD_SPINES) {
    const v3 = spine.points.map(([x, z]) => new THREE.Vector3(x, 0, z));
    const curve = new THREE.CatmullRomCurve3(v3, false, 'centripetal', 0.45);
    const divisions = Math.max(20, spine.points.length * 10);
    const sampled = curve.getPoints(divisions);
    const pts: [number, number][] = sampled.map((p) => [p.x, p.z]);
    curves.push({ id: spine.id, width: spine.width, pts });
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
    .getPoints(96)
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

/** Distance from center of main river spine (always >= 0) */
export function distanceToRiver(x: number, z: number): number {
  return distanceToPolyline(x, z, SAMPLED_NETWORK.riverPts);
}

/** Signed distance to ANY inner waterway (negative inside water channel / lagoon) */
export function signedDistanceToWater(x: number, z: number): number {
  const riverEdge = distanceToRiver(x, z) - RIVER_HALF_WIDTH;
  let minEdge = riverEdge;

  for (const lg of INNER_LAGOONS) {
    const dx = x - lg.x;
    const dz = z - lg.z;
    const cos = Math.cos(lg.rot);
    const sin = Math.sin(lg.rot);
    const lx = dx * cos - dz * sin;
    const lz = dx * sin + dz * cos;
    // Slight organic trefoil lobe perturbation so lagoons look natural, never ovals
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
      Math.abs(x - b.x) < b.width * 0.65 &&
      Math.abs(z - b.z) < b.length * 0.34
    ) {
      return true;
    }
  }
  return false;
}

/** Smooth C1 raised-cosine bridge deck elevation (0 -> 1.32 -> 0) and surface slope dz */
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

export function distanceToRoad(x: number, z: number): number {
  let minD = Infinity;
  const rDist = Math.hypot(x - ROUNDABOUT_CENTER[0], z - ROUNDABOUT_CENTER[1]);
  if (rDist <= ROUNDABOUT_OUTER_R + 1.5 && rDist >= ROUNDABOUT_INNER_R - 1.5) {
    minD = Math.min(minD, 0);
  } else {
    minD = Math.min(
      minD,
      Math.abs(rDist - (ROUNDABOUT_INNER_R + ROUNDABOUT_OUTER_R) * 0.5) - 4.1,
    );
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

/** Signed distance to island coast: negative = inside island, positive = outside coastline */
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

/** Checks if point lies inside a flat paved plaza/bay/road apron (outside bridge spans!) */
export function isFlatPavedArea(x: number, z: number): boolean {
  if (isUnderBridgeChannel(x, z)) return false;
  if (distanceToRoad(x, z) < 1.6) return true;
  if (Math.hypot(x - ROUNDABOUT_CENTER[0], z - ROUNDABOUT_CENTER[1]) < 16.5) return true;
  for (const b of PULL_OFF_BAYS) {
    if (Math.abs(x - b.x) < b.w * 0.5 + 2.2 && Math.abs(z - b.z) < b.d * 0.5 + 2.2) {
      return true;
    }
  }
  // Plazas: Spawn/Speed Trap, Bowling/Dominoes, NIIT + Volleyball
  if (Math.abs(x) < 12 && z > 15 && z < 75) return true;
  if (Math.abs(x - 26) < 11 && z > 20 && z < 46) return true;
  if (x > -18 && x < 31 && z < -50 && z > -76) return true;
  return false;
}

/**
 * Shared single-source-of-truth terrain heightfield:
 * - Bridges stay arched ABOVE the river while the riverbed beneath dips to y = -0.74
 * - Sloping sandy banks (~5.5 deg) let vehicles drive effortlessly into & out of water
 * - Organic island coastline slopes down into shallow beaches -> ocean seabed
 */
export function getTerrainHeight(x: number, z: number): number {
  const coastSigned = signedCoastDistance(x, z); // negative = inland, 0 = shoreline edge, positive = ocean
  const waterSigned = signedDistanceToWater(x, z); // negative = waterway center, positive = dry land

  // Coastal slope down from +4.5 inward (0.0) across shoreline (0) to outer seabed (-1.85)
  let height = 0.0;
  if (coastSigned > -4.8) {
    const tCoast = smoothstep(-4.8, 7.5, coastSigned);
    height = -1.85 * tCoast;
  }

  // Smooth river & inner lagoons channel carving (skipped ONLY on non-water paved flats)
  if (!isFlatPavedArea(x, z) || isUnderBridgeChannel(x, z)) {
    if (waterSigned < 5.2) {
      const bankSlope = 1 - smoothstep(-1.4, 5.2, waterSigned);
      const riverY = RIVERBED_DEPTH * bankSlope;
      height = Math.min(height, riverY);
    }
  }

  // Subtle decorative hill swell near northern Aravalli backdrop (clean of roads/campus)
  if (!isFlatPavedArea(x, z) && coastSigned < -8 && waterSigned > 6 && z < -70 && Math.abs(x) > 22) {
    const hillFactor = smoothstep(-70, -82, z) * smoothstep(22, 36, Math.abs(x));
    height += hillFactor * 0.65;
  }

  return height;
}

export function getWaterDepthAt(x: number, z: number): number {
  if (isOnBridge(x, z)) return 0;
  const h = getTerrainHeight(x, z);
  return h < WATER_LEVEL ? WATER_LEVEL - h : 0;
}

export function isVehicleInWater(x: number, z: number, y: number): boolean {
  if (isOnBridge(x, z)) return false;
  return y < 0.45 && getWaterDepthAt(x, z) > 0.04;
}
