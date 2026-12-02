import * as THREE from 'three';

export interface BoostStripDef {
  id: string;
  x: number;
  z: number;
  rotY: number;
}

export interface BridgeDef {
  id: string;
  x: number;
  z: number;
  rotY: number;
  length: number;
  width: number;
  archHeight: number;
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

export const ISLAND_HALF = 90;

// Sculpted outer island footprint polygon (XZ coordinates, clockwise)
export const ISLAND_SILHOUETTE: [number, number][] = [
  [-74, -84],
  [-18, -88],
  [26, -86],
  [46, -82],
  [78, -74],
  [88, -32],
  [86, 26],
  [76, 76],
  [24, 86],
  [-26, 86],
  [-76, 74],
  [-88, 22],
  [-86, -34],
];

// Winding turquoise river centerline (enters West [-92,-18], passes West Bridge [-48,-22],
// Central NH-44 Bridge [0,-24], curves North-East past NIIT Volleyball & exits waterfall [41,-92])
export const RIVER_POINTS: [number, number][] = [
  [-92, -18],
  [-70, -20],
  [-48, -22],
  [-24, -26],
  [0, -24],
  [22, -26],
  [35, -44],
  [38, -68],
  [40, -92],
];

export const RIVER_WIDTH = 7.4;

// Two drivable arched bridges across the river
export const BRIDGES: BridgeDef[] = [
  { id: 'bridge-west', x: -48, z: -22, rotY: 0, length: 13.0, width: 8.4, archHeight: 1.35 },
  { id: 'bridge-center', x: 0, z: -24, rotY: 0, length: 13.0, width: 9.0, archHeight: 1.45 },
];

// Smooth sweeping NH-44 road splines
export const ROAD_SPINES: { id: string; points: [number, number][]; width: number }[] = [
  // 1. Main North-South NH-44 Spine (Pulivendula Spawn [0,68] -> Roundabout -> Central Bridge -> NIIT Plaza [0,-58])
  {
    id: 'spine-south',
    points: [
      [0, 68],
      [0, 44],
      [0, 17],
    ],
    width: 8.4,
  },
  {
    id: 'spine-north',
    points: [
      [0, -9],
      [0, -24],
      [0, -44],
      [0, -58],
    ],
    width: 8.4,
  },
  // 2. Sweeping West Outer Circuit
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
    width: 7.8,
  },
  // 3. Sweeping East Peninsula Circuit (South -> Coffee -> Ionic Pulse -> Hoshitha -> Lookout)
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
    width: 7.6,
  },
  // 4. Scenic Center Cross-Boulevard (West Loop -> Med-Lab -> Roundabout -> East Loop)
  {
    id: 'cross-west',
    points: [
      [-52, 14],
      [-26, 14],
      [-13, 4],
    ],
    width: 7.2,
  },
  {
    id: 'cross-east',
    points: [
      [13, 4],
      [34, 2],
      [52, 0],
    ],
    width: 7.2,
  },
  // 5. NIIT Plaza to Volleyball East Driveway
  {
    id: 'niit-east',
    points: [
      [0, -58],
      [14, -62],
    ],
    width: 7.2,
  },
];

export const ROUNDABOUT_CENTER: [number, number] = [0, 4];
export const ROUNDABOUT_INNER_R = 5.4;
export const ROUNDABOUT_OUTER_R = 13.6;

// Embedded glowing Speed Boost Strips (>>>)
export const BOOST_STRIPS: BoostStripDef[] = [
  { id: 'boost-north-exit', x: 0, z: -13, rotY: 0 },
  { id: 'boost-east-combo', x: 20, z: 3.1, rotY: -Math.PI / 2 },
  { id: 'boost-west-north', x: -48, z: -34, rotY: 0 },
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
  const allPoints: { x: number; z: number; width: number }[] = [];

  for (const spine of ROAD_SPINES) {
    const v3 = spine.points.map(([x, z]) => new THREE.Vector3(x, 0, z));
    const curve = new THREE.CatmullRomCurve3(v3, false, 'centripetal', 0.45);
    const divisions = Math.max(16, spine.points.length * 8);
    const sampled = curve.getPoints(divisions);
    const pts: [number, number][] = sampled.map((p) => [p.x, p.z]);
    curves.push({ id: spine.id, width: spine.width, pts });
    pts.forEach(([x, z]) => allPoints.push({ x, z, width: spine.width }));
  }

  const riverV3 = RIVER_POINTS.map(([x, z]) => new THREE.Vector3(x, 0, z));
  const riverCurve = new THREE.CatmullRomCurve3(riverV3, false, 'centripetal', 0.5);
  const riverPts: [number, number][] = riverCurve
    .getPoints(64)
    .map((p) => [p.x, p.z]);

  return { curves, allPoints, riverPts };
}

export const SAMPLED_NETWORK = sampleRoadNetwork();

export function distanceToRiver(x: number, z: number): number {
  let minD = Infinity;
  const pts = SAMPLED_NETWORK.riverPts;
  for (let i = 0; i < pts.length; i++) {
    const d = Math.hypot(x - pts[i][0], z - pts[i][1]);
    if (d < minD) minD = d;
  }
  return minD;
}

export function isOnBridge(x: number, z: number): boolean {
  for (const b of BRIDGES) {
    if (
      Math.abs(x - b.x) < b.width * 0.72 &&
      Math.abs(z - b.z) < b.length * 0.62
    ) {
      return true;
    }
  }
  return false;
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

export function isPointInsideSilhouette(x: number, z: number, margin = 0): boolean {
  // Ray-casting point-in-polygon with optional inset margin check
  let inside = false;
  const poly = ISLAND_SILHOUETTE;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const zi = poly[i][1];
    const xj = poly[j][0];
    const zj = poly[j][1];
    const intersect =
      zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  if (!inside) return false;
  if (margin <= 0) return true;
  // Also enforce margin distance from edges
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const ax = poly[j][0];
    const az = poly[j][1];
    const bx = poly[i][0];
    const bz = poly[i][1];
    const abx = bx - ax;
    const abz = bz - az;
    const lenSq = abx * abx + abz * abz;
    const t = Math.max(0, Math.min(1, ((x - ax) * abx + (z - az) * abz) / lenSq));
    const px = ax + t * abx;
    const pz = az + t * abz;
    if (Math.hypot(x - px, z - pz) < margin) return false;
  }
  return true;
}
