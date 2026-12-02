import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import {
  CuboidCollider,
  CylinderCollider,
  RigidBody,
  TrimeshCollider,
} from '@react-three/rapier';
import {
  buildBeveledBoxGeo,
  buildStylizedFoliageCluster,
  buildVoxelGeometry,
  mergeColoredGeometries,
  STYLIZED_LOWPOLY_MATERIAL,
  type ColoredGeometryPart,
  type VoxelBox,
} from '../engine/voxelBuilder';
import {
  BOWLING_CENTER,
  CHAMPIONSHIP_TROPHIES,
  DOMINO_CENTER,
  DRIFT_SKIDPAD_CENTER,
  LANDMARKS,
  NEURAL_MATRIX_CENTER,
  PIT_SWAP_COORDS,
  SPAWN_COORDS,
  VOLLEYBALL_CENTER,
} from '../data/journeyData';
import {
  BOOST_STRIPS,
  BRIDGES,
  F1_OVERPASS,
  INNER_LAGOONS,
  PULL_OFF_BAYS,
  SAMPLED_NETWORK,
  STUNT_RAMPS,
  distanceToRoad,
  distanceToTrail,
  evalOverpassHeight,
  getTerrainHeight,
  isFlatPavedArea,
  isOnBridge,
  isPointInsideSilhouette,
  signedDistanceToWater,
} from './islandLayout';
import { buildTerrainMeshBundle } from './terrainBuilder';
import {
  buildBridgeMeshBundle,
  buildCurbsAndKerbs,
  buildOverpassMeshBundle,
  buildRibbonGeometry,
} from './roadBuilder';
import { WaterSystem } from './WaterSystem';
import { useWorldStore } from '../store/useWorldStore';
import { soundEngine } from '../engine/SoundEngine';
import { liveTelemetry } from '../store/liveTelemetry';

const STATIC_OBSTACLE_USER_DATA = { isStaticObstacle: true };

// Carefully curated shoulder lampposts for V6 Asymmetric 260x260 World (zero road blockage)
const STREETLIGHT_POSITIONS: [number, number, number][] = [
  [-5.2, 0, 62],
  [-22.8, 0, 62],
  [-5.2, 0, 12],
  [-22.8, 0, -10],
  [-47.5, 0, -48],
  [-64.5, 0, -48],
  [-92, 0, 22],
  [37.2, 0, 48],
  [37.2, 0, 18],
  [37.2, 0, -10],
  [83.5, 0, 48],
  [83.5, 0, -28],
  [60, 0, -70],
  [14, 0, -64],
  [8, 0, 88],
  [24, 0, 88],
];

const BENCH_POSITIONS: { pos: [number, number]; rotY: number }[] = [
  { pos: [-50, 50], rotY: 1.35 },
  { pos: [41, -18], rotY: -1.1 },
  { pos: [62, 42], rotY: 2.4 },
  { pos: [14, -78], rotY: 0.2 },
  { pos: [54, -64], rotY: -2.2 },
];

const MILE_MARKERS: { pos: [number, number]; label: string; km: string }[] = [
  { pos: [26.5, 68], label: 'PULIVENDULA', km: '0 KM' },
  { pos: [-96, 12], label: 'HYDERABAD', km: '420 KM' },
  { pos: [66, -12], label: 'NAGPUR', km: '960 KM' },
  { pos: [14, -56], label: 'NEEMRANA', km: '1850 KM' },
];

const ARAVALLI_CLIFFS: {
  x: number;
  y: number;
  z: number;
  rTop: number;
  rBot: number;
  h: number;
  color: string;
}[] = [
  { x: -24, y: 2.1, z: -98, rTop: 7.2, rBot: 10.5, h: 4.4, color: '#C98252' },
  { x: -25, y: 5.0, z: -99, rTop: 4.0, rBot: 6.4, h: 2.8, color: '#B46D42' },
  { x: 64, y: 2.1, z: -94, rTop: 7.5, rBot: 10.8, h: 4.4, color: '#C98252' },
  { x: 65, y: 5.0, z: -95, rTop: 4.2, rBot: 6.5, h: 2.8, color: '#B46D42' },
  { x: -96, y: 1.9, z: -88, rTop: 5.2, rBot: 8.2, h: 3.9, color: '#B8764A' },
];

function isOnObstacleExclusion(x: number, z: number): boolean {
  if (!isPointInsideSilhouette(x, z, 5.5)) return true;
  if (distanceToRoad(x, z) < 3.8) return true;
  if (distanceToTrail(x, z) < 2.4) return true;
  if (signedDistanceToWater(x, z) < 3.4) return true;
  if (isOnBridge(x, z)) return true;

  // F1 Overpass & Underpass apron buffer
  if (
    Math.abs(x - F1_OVERPASS.x) < F1_OVERPASS.length * 0.54 + 3.0 &&
    Math.abs(z - F1_OVERPASS.z) < F1_OVERPASS.width * 0.65 + 3.2
  ) {
    return true;
  }

  for (const b of PULL_OFF_BAYS) {
    if (
      Math.abs(x - b.x) < b.w * 0.5 + 3.4 &&
      Math.abs(z - b.z) < b.d * 0.5 + 3.4
    ) {
      return true;
    }
  }

  // Hero plazas & corridors clear zone
  if (Math.abs(x - SPAWN_COORDS[0]) < 12 && z > 60 && z < 90) return true;
  if (Math.abs(x + 14) < 13 && z > -28 && z < 78) return true;
  if (Math.abs(x - 30) < 10 && z > -18 && z < 56) return true;
  if (Math.hypot(x - DRIFT_SKIDPAD_CENTER[0], z - DRIFT_SKIDPAD_CENTER[1]) < 15.5) return true;
  if (Math.abs(x - VOLLEYBALL_CENTER[0]) < 13 && Math.abs(z - VOLLEYBALL_CENTER[1]) < 10) return true;
  if (Math.abs(x - BOWLING_CENTER[0]) < 12 && Math.abs(z - BOWLING_CENTER[1]) < 8.5) return true;
  if (Math.abs(x - DOMINO_CENTER[0]) < 12 && Math.abs(z - DOMINO_CENTER[1]) < 8.5) return true;
  if (Math.hypot(x - NEURAL_MATRIX_CENTER[0], z - NEURAL_MATRIX_CENTER[1]) < 12) return true;
  if (z < -88) return true;

  for (const r of STUNT_RAMPS) {
    if (Math.hypot(x - r.x, z - r.z) < 6.8) return true;
  }
  for (const bs of BOOST_STRIPS) {
    if (Math.hypot(x - bs.x, z - bs.z) < 5.0) return true;
  }
  for (const trp of CHAMPIONSHIP_TROPHIES) {
    if (Math.hypot(x - trp.x, z - trp.z) < 4.5) return true;
  }

  // Strict clear buffer around landmarks, buildings & billboards
  for (const lm of LANDMARKS) {
    const bx = lm.coords[0] + lm.buildingOffset[0];
    const bz = lm.coords[1] + lm.buildingOffset[1];
    const bbx = lm.coords[0] + lm.billboardOffset[0];
    const bbz = lm.coords[1] + lm.billboardOffset[1];
    if (Math.hypot(x - bx, z - bz) < 11.2) return true;
    if (Math.hypot(x - bbx, z - bbz) < 7.8) return true;
    if (Math.hypot(x - lm.coords[0], z - lm.coords[1]) < 8.0) return true;
  }

  for (const sl of STREETLIGHT_POSITIONS) {
    if (Math.hypot(x - sl[0], z - sl[2]) < 3.4) return true;
  }
  for (const bn of BENCH_POSITIONS) {
    if (Math.hypot(x - bn.pos[0], z - bn.pos[1]) < 3.2) return true;
  }
  for (const mm of MILE_MARKERS) {
    if (Math.hypot(x - mm.pos[0], z - mm.pos[1]) < 3.5) return true;
  }
  return false;
}

/**
 * Single curved, 3-segment tapered stylized low-poly grass blade BufferGeometry
 * with height normalized in uv.y [0..1] for GPU wind sway and vehicle wake push.
 */
function buildCurvedGrassBladeGeo(): THREE.BufferGeometry {
  // 4 cross sections from base y=0 to tip y=0.58
  const levels = [
    { y: 0.0, hw: 0.085, z: 0.0 },
    { y: 0.2, hw: 0.068, z: 0.02 },
    { y: 0.4, hw: 0.038, z: 0.065 },
    { y: 0.6, hw: 0.0, z: 0.14 },
  ];
  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const cBase = new THREE.Color('#4B8832');
  const cMid = new THREE.Color('#74B849');
  const cTip = new THREE.Color('#BCEE72');
  const _w = new THREE.Color();

  // Segment pairs (0-1, 1-2) as quads, (2-3) as pointed tip triangle
  for (let l = 0; l < 3; l++) {
    const lv = levels[l];
    const frac = l / 3;
    _w.copy(cBase).lerp(cMid, Math.min(1, frac * 1.5));
    positions.push(-lv.hw, lv.y, lv.z, lv.hw, lv.y, lv.z);
    uvs.push(0, frac, 1, frac);
    colors.push(_w.r, _w.g, _w.b, _w.r, _w.g, _w.b);
  }
  // Tip vertex idx 6
  positions.push(0, levels[3].y, levels[3].z);
  uvs.push(0.5, 1.0);
  colors.push(cTip.r, cTip.g, cTip.b);

  indices.push(0, 1, 2, 1, 3, 2);
  indices.push(2, 3, 4, 3, 5, 4);
  indices.push(4, 5, 6);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

/**
 * 6 Stylized Low-Poly Indian Tree Archetypes (ZERO cube blocks — tapered smooth cylinders +
 * faceted IcosahedronGeometry foliage clusters & curved arched coconut palm fronds).
 */
function buildTreeArchetypes(): {
  trunkGeo: THREE.BufferGeometry;
  crownGeo: THREE.BufferGeometry;
}[] {
  // 0: Gulmohar / Flame Tree (Warm terracotta-orange umbrella clusters)
  const a0Trunk = mergeColoredGeometries([
    { geo: new THREE.CylinderGeometry(0.18, 0.34, 2.0, 8), color: '#6E4229', y: 1.0 },
    { geo: new THREE.CylinderGeometry(0.11, 0.18, 1.15, 7), color: '#6E4229', x: 0.35, y: 2.15, z: 0.12, rz: -0.45, rx: 0.15 },
    { geo: new THREE.CylinderGeometry(0.1, 0.16, 1.0, 7), color: '#6E4229', x: -0.34, y: 2.05, z: -0.14, rz: 0.48, rx: -0.16 },
  ]);
  const a0Crown = buildStylizedFoliageCluster([
    { x: 0.08, y: 2.95, z: 0.06, r: 1.35, color: '#F06430', sx: 1.18, sy: 0.78, sz: 1.15 },
    { x: -0.92, y: 2.68, z: -0.42, r: 0.92, color: '#D94826', sy: 0.78 },
    { x: 0.95, y: 2.75, z: 0.52, r: 0.9, color: '#FB923C', sy: 0.78 },
    { x: 0.0, y: 3.65, z: -0.05, r: 0.98, color: '#FDBA74', sy: 0.76 },
  ]);

  // 1: Banyan / Sunlit Neem Emerald Canopy
  const a1Trunk = mergeColoredGeometries([
    { geo: new THREE.CylinderGeometry(0.22, 0.4, 2.15, 8), color: '#78482B', y: 1.05 },
    { geo: new THREE.CylinderGeometry(0.12, 0.2, 1.1, 7), color: '#78482B', x: -0.42, y: 2.15, z: 0.18, rz: 0.5 },
    { geo: new THREE.CylinderGeometry(0.12, 0.2, 1.1, 7), color: '#78482B', x: 0.42, y: 2.2, z: -0.2, rz: -0.48 },
  ]);
  const a1Crown = buildStylizedFoliageCluster([
    { x: 0, y: 3.05, z: 0, r: 1.48, color: '#4C9A42', sy: 0.85 },
    { x: -1.0, y: 2.75, z: 0.42, r: 0.95, color: '#397B30', sy: 0.84 },
    { x: 0.98, y: 2.8, z: -0.45, r: 0.94, color: '#6BB854', sy: 0.84 },
    { x: 0.08, y: 3.9, z: 0.08, r: 1.02, color: '#86CC5D', sy: 0.82 },
  ]);

  // 2: Golden Acacia / Amaltas
  const a2Trunk = mergeColoredGeometries([
    { geo: new THREE.CylinderGeometry(0.17, 0.32, 2.0, 8), color: '#7A4F32', y: 1.0 },
    { geo: new THREE.CylinderGeometry(0.11, 0.17, 0.95, 7), color: '#7A4F32', x: 0.28, y: 2.1, z: -0.18, rz: -0.4 },
  ]);
  const a2Crown = buildStylizedFoliageCluster([
    { x: 0, y: 2.9, z: 0, r: 1.28, color: '#E6A73C', sy: 0.82 },
    { x: 0.82, y: 2.65, z: -0.38, r: 0.88, color: '#D97706', sy: 0.82 },
    { x: -0.78, y: 2.72, z: 0.42, r: 0.86, color: '#F59E0B', sy: 0.82 },
    { x: 0.05, y: 3.72, z: -0.04, r: 0.88, color: '#FCD34D', sy: 0.8 },
  ]);

  // 3: Coastal Coconut Palm (Curved tapered cylinder segments + 7 arched tapered leaf fronds)
  const a3Trunk = mergeColoredGeometries([
    { geo: new THREE.CylinderGeometry(0.24, 0.32, 1.15, 7), color: '#8A5636', y: 0.55 },
    { geo: new THREE.CylinderGeometry(0.2, 0.24, 1.1, 7), color: '#96613F', x: 0.1, y: 1.58, z: 0.04, rz: -0.12 },
    { geo: new THREE.CylinderGeometry(0.16, 0.2, 1.1, 7), color: '#8A5636', x: 0.24, y: 2.6, z: 0.09, rz: -0.14 },
    { geo: new THREE.CylinderGeometry(0.13, 0.16, 1.0, 7), color: '#96613F', x: 0.38, y: 3.55, z: 0.14, rz: -0.12 },
  ]);
  const palmParts: ColoredGeometryPart[] = [
    { geo: new THREE.IcosahedronGeometry(0.24, 1), color: '#5C3A21', x: 0.34, y: 3.92, z: 0.06 },
    { geo: new THREE.IcosahedronGeometry(0.22, 1), color: '#4A2E1A', x: 0.48, y: 3.9, z: 0.22 },
  ];
  for (let i = 0; i < 7; i++) {
    const angle = (i / 7) * Math.PI * 2;
    const dx = Math.cos(angle);
    const dz = Math.sin(angle);
    // Tapered arched palm frond made from scaled 4-sided pyramid blade + downward tip
    palmParts.push({
      geo: new THREE.ConeGeometry(0.42, 1.45, 4),
      color: i % 2 === 0 ? '#6BB045' : '#82C655',
      x: 0.42 + dx * 1.15,
      y: 4.18,
      z: 0.14 + dz * 1.15,
      rx: Math.sin(angle) * 1.32,
      ry: -angle,
      rz: -Math.cos(angle) * 1.32,
      sx: 0.52,
      sy: 1.0,
      sz: 0.22,
    });
    palmParts.push({
      geo: new THREE.ConeGeometry(0.3, 1.15, 4),
      color: '#5C9B3A',
      x: 0.42 + dx * 1.98,
      y: 3.74,
      z: 0.14 + dz * 1.98,
      rx: Math.sin(angle) * 1.78,
      ry: -angle,
      rz: -Math.cos(angle) * 1.78,
      sx: 0.45,
      sy: 1.0,
      sz: 0.18,
    });
  }
  const a3Crown = mergeColoredGeometries(palmParts);

  // 4: Royal Bougainvillea Magenta/Rose Canopy
  const a4Trunk = mergeColoredGeometries([
    { geo: new THREE.CylinderGeometry(0.16, 0.3, 1.9, 8), color: '#6E4229', y: 0.95 },
    { geo: new THREE.CylinderGeometry(0.1, 0.16, 0.95, 7), color: '#6E4229', x: -0.26, y: 1.95, z: 0.16, rz: 0.42 },
  ]);
  const a4Crown = buildStylizedFoliageCluster([
    { x: 0, y: 2.65, z: 0, r: 1.18, color: '#4E9440', sy: 0.78 },
    { x: 0.78, y: 3.05, z: 0.45, r: 0.94, color: '#E35D94', sy: 0.85 },
    { x: -0.78, y: 2.95, z: -0.35, r: 0.9, color: '#C2185B', sy: 0.85 },
    { x: 0.06, y: 3.68, z: -0.06, r: 0.96, color: '#F472B6', sy: 0.84 },
  ]);

  // 5: Sunlit Olive / Eucalyptus Grove
  const a5Trunk = mergeColoredGeometries([
    { geo: new THREE.CylinderGeometry(0.18, 0.34, 1.85, 8), color: '#73533C', y: 0.92 },
  ]);
  const a5Crown = buildStylizedFoliageCluster([
    { x: 0, y: 2.58, z: 0, r: 1.15, color: '#639C44', sy: 0.86 },
    { x: 0.65, y: 3.08, z: 0.35, r: 0.82, color: '#8BB962', sy: 0.86 },
    { x: -0.58, y: 3.24, z: -0.3, r: 0.78, color: '#A3D977', sy: 0.86 },
  ]);

  return [
    { trunkGeo: a0Trunk, crownGeo: a0Crown },
    { trunkGeo: a1Trunk, crownGeo: a1Crown },
    { trunkGeo: a2Trunk, crownGeo: a2Crown },
    { trunkGeo: a3Trunk, crownGeo: a3Crown },
    { trunkGeo: a4Trunk, crownGeo: a4Crown },
    { trunkGeo: a5Trunk, crownGeo: a5Crown },
  ];
}

function createAsphaltTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#3B4250';
    ctx.fillRect(0, 0, 256, 256);
    let seed = 98765;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    for (let i = 0; i < 1600; i++) {
      ctx.fillStyle =
        rand() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(15,23,42,0.10)';
      ctx.fillRect(rand() * 256, rand() * 256, 2, 2);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

function createTrailTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#DCA266';
    ctx.fillRect(0, 0, 256, 256);
    let seed = 13579;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    for (let i = 0; i < 1400; i++) {
      ctx.fillStyle =
        rand() > 0.5 ? 'rgba(255,251,235,0.14)' : 'rgba(146,64,14,0.12)';
      ctx.fillRect(rand() * 256, rand() * 256, 3, 3);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createStonePaverTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#566173';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(241, 245, 249, 0.16)';
    ctx.lineWidth = 3;
    for (let y = 0; y < 256; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
      const offset = (y / 32) % 2 === 0 ? 0 : 32;
      for (let x = offset; x < 256; x += 64) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 32);
        ctx.stroke();
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

function createFloorTypographyTexture(
  line1: string,
  line2: string,
  accent: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 768, 256);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
    ctx.beginPath();
    ctx.roundRect(16, 24, 736, 208, 26);
    ctx.fill();

    ctx.strokeStyle = accent;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(16, 24, 736, 208, 26);
    ctx.stroke();

    ctx.fillStyle = '#FFFDF7';
    ctx.font = 'bold 58px "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(line1, 384, 102);

    ctx.fillStyle = accent;
    ctx.font = 'bold 30px "JetBrains Mono", monospace';
    ctx.fillText(line2, 384, 174);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createDriftSkidpadTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#333B49';
    ctx.beginPath();
    ctx.arc(256, 256, 246, 0, Math.PI * 2);
    ctx.fill();

    // Concentric drift rings & rubber tire arcs
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 5;
    ctx.setLineDash([18, 14]);
    ctx.beginPath();
    ctx.arc(256, 256, 198, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#E10600';
    ctx.lineWidth = 8;
    ctx.setLineDash([28, 12]);
    ctx.beginPath();
    ctx.arc(256, 256, 134, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#FACC15';
    ctx.setLineDash([]);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(256, 256, 62, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#F8FAFC';
    ctx.font = 'bold 28px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('DRIFT', 256, 244);
    ctx.fillStyle = '#FACC15';
    ctx.font = 'bold 20px "JetBrains Mono", monospace';
    ctx.fillText('[SPACE]', 256, 272);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHighwayGantryTexture(text: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 112;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#065F46';
    ctx.fillRect(0, 0, 512, 112);
    ctx.strokeStyle = '#ECFDF5';
    ctx.lineWidth = 6;
    ctx.strokeRect(5, 5, 502, 102);
    ctx.fillStyle = '#FFFFFF';
    let fontSize = 29;
    ctx.font = `bold ${fontSize}px "Space Grotesk", sans-serif`;
    while (ctx.measureText(text).width > 472 && fontSize > 16) {
      fontSize -= 2;
      ctx.font = `bold ${fontSize}px "Space Grotesk", sans-serif`;
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 58);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createMileMarkerTexture(place: string, km: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(0, 0, 256, 192);
    ctx.fillStyle = '#D97706';
    ctx.fillRect(0, 0, 256, 52);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 26px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('NH-44', 128, 35);
    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 26px "Space Grotesk", sans-serif';
    ctx.fillText(place, 128, 106);
    ctx.fillStyle = '#DC2626';
    ctx.font = 'bold 30px "JetBrains Mono", monospace';
    ctx.fillText(km, 128, 156);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createLightGridPadTexture(accent: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 256);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
    ctx.beginPath();
    ctx.roundRect(12, 12, 232, 232, 28);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 2;
    for (let g = 44; g <= 212; g += 28) {
      ctx.beginPath();
      ctx.moveTo(g, 26);
      ctx.lineTo(g, 230);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(26, g);
      ctx.lineTo(230, g);
      ctx.stroke();
    }

    ctx.strokeStyle = accent;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.roundRect(12, 12, 232, 232, 28);
    ctx.stroke();

    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(128, 86);
    ctx.lineTo(170, 128);
    ctx.lineTo(128, 170);
    ctx.lineTo(86, 128);
    ctx.closePath();
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPadLabelTexture(label: string, accent: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, 500, 116);
    ctx.fillStyle = '#F8FAFC';
    ctx.font = 'bold 40px "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label.toUpperCase(), 256, 66);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBoostChevronTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, 0, 256, 256);
    ctx.lineWidth = 14;
    for (const yOff of [68, 136, 204]) {
      ctx.strokeStyle = yOff === 136 ? '#FACC15' : '#22D3EE';
      ctx.beginPath();
      ctx.moveTo(46, yOff + 22);
      ctx.lineTo(128, yOff - 28);
      ctx.lineTo(210, yOff + 22);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
    grad.addColorStop(0, 'rgba(30, 24, 48, 0.36)');
    grad.addColorStop(0.65, 'rgba(30, 24, 48, 0.14)');
    grad.addColorStop(1, 'rgba(30, 24, 48, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface TreeInstance {
  x: number;
  y: number;
  z: number;
  scale: number;
  rot: number;
  tiltX: number;
  tiltZ: number;
  typeIdx: number;
}

export function IslandBase() {
  const activePadId = useWorldStore((s) => s.activePadId);
  const padProgress = useWorldStore((s) => s.padProgress);
  const pitSwapProgress = useWorldStore((s) => s.pitSwapProgress);
  const discoveredIds = useWorldStore((s) => s.discoveredIds);
  const openDrawer = useWorldStore((s) => s.openDrawer);
  const toggleVehicleType = useWorldStore((s) => s.toggleVehicleType);
  const timeOfDay = useWorldStore((s) => s.timeOfDay);

  const treeTrunkRefs = useRef<(THREE.InstancedMesh | null)[]>([
    null,
    null,
    null,
    null,
    null,
    null,
  ]);
  const treeCrownRefs = useRef<(THREE.InstancedMesh | null)[]>([
    null,
    null,
    null,
    null,
    null,
    null,
  ]);
  const treeShadowsRef = useRef<THREE.InstancedMesh>(null);
  const rocksRef = useRef<THREE.InstancedMesh>(null);
  const dashesRef = useRef<THREE.InstancedMesh>(null);
  const grassBladesRef = useRef<THREE.InstancedMesh>(null);
  const reedsRef = useRef<THREE.InstancedMesh>(null);
  const flowersRef = useRef<THREE.InstancedMesh>(null);
  const lampPolesRef = useRef<THREE.InstancedMesh>(null);
  const lampBulbsRef = useRef<THREE.InstancedMesh>(null);
  const bridgeLanternsRef = useRef<THREE.InstancedMesh>(null);
  const benchesRef = useRef<THREE.InstancedMesh>(null);
  const firefliesRef = useRef<THREE.InstancedMesh>(null);

  const terrainBundle = useMemo(() => buildTerrainMeshBundle(), []);

  // GPU Wind-Swaying + Interactive Vehicle-Wake Grass Blade Material
  const grassShaderUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uPlayerPos: { value: new THREE.Vector3(SPAWN_COORDS[0], 0, SPAWN_COORDS[2]) },
    }),
    [],
  );

  const grassMaterial = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.86,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = grassShaderUniforms.uTime;
      shader.uniforms.uPlayerPos = grassShaderUniforms.uPlayerPos;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform float uTime;
           uniform vec3 uPlayerPos;`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           #ifdef USE_INSTANCING
             vec4 bladeWorldPos = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
             float heightFactor = uv.y * uv.y;
             float windWave = sin(bladeWorldPos.x * 0.14 + uTime * 2.15 + cos(bladeWorldPos.z * 0.11 - uTime * 1.4)) * 0.22;
             float gustWave = cos(bladeWorldPos.z * 0.09 - uTime * 1.65) * 0.12;
             vec2 toBlade = bladeWorldPos.xz - uPlayerPos.xz;
             float distToPlayer = length(toBlade);
             vec2 pushDir = distToPlayer > 0.01 ? toBlade / distToPlayer : vec2(0.0, 1.0);
             float pushAmt = smoothstep(2.8, 0.35, distToPlayer) * 0.45;
             transformed.x += (windWave + pushDir.x * pushAmt) * heightFactor;
             transformed.z += (gustWave + pushDir.y * pushAmt) * heightFactor;
             transformed.y *= (1.0 - pushAmt * 0.25 * heightFactor);
           #endif`,
        );
    };
    return mat;
  }, [grassShaderUniforms]);

  const { asphaltTex, trailTex, paverTex, boostTex, shadowTex, skidpadTex } = useMemo(
    () => ({
      asphaltTex: createAsphaltTexture(),
      trailTex: createTrailTexture(),
      paverTex: createStonePaverTexture(),
      boostTex: createBoostChevronTexture(),
      shadowTex: createContactShadowTexture(),
      skidpadTex: createDriftSkidpadTexture(),
    }),
    [],
  );

  const {
    roadGeos,
    trailGeos,
    curbGeo,
    kerbGeo,
    dashes,
    bridgeBundles,
    overpassBundle,
    aravalliGeo,
    gantryGeo,
  } = useMemo(() => {
    const rGeos = SAMPLED_NETWORK.curves.map((c) =>
      buildRibbonGeometry(c.pts, c.width, 0.022, 0.08, true),
    );
    const tGeos = SAMPLED_NETWORK.trails.map((tr) =>
      buildRibbonGeometry(tr.pts, tr.width, 0.014, 0.14, true),
    );
    const { curbGeo: cGeo, kerbGeo: kGeo, dashes: dList } = buildCurbsAndKerbs();
    const bBundles = BRIDGES.map((b) => buildBridgeMeshBundle(b));
    const ovBundle = buildOverpassMeshBundle();

    const cliffParts: ColoredGeometryPart[] = ARAVALLI_CLIFFS.map((cl) => ({
      geo: new THREE.CylinderGeometry(cl.rTop, cl.rBot, cl.h, 7),
      color: cl.color,
      x: cl.x,
      y: cl.y,
      z: cl.z,
      ry: 0.3,
    }));

    const gnBoxes: VoxelBox[] = [
      { x: -5.4, y: 2.4, z: 0, w: 0.45, h: 4.8, d: 0.45, color: '#334155' },
      { x: 5.4, y: 2.4, z: 0, w: 0.45, h: 4.8, d: 0.45, color: '#334155' },
      { x: 0, y: 4.65, z: 0, w: 11.4, h: 0.45, d: 0.45, color: '#334155' },
      { x: 0, y: 4.65, z: 0, w: 7.6, h: 1.55, d: 0.55, color: '#064E3B' },
    ];

    return {
      roadGeos: rGeos,
      trailGeos: tGeos,
      curbGeo: cGeo,
      kerbGeo: kGeo,
      dashes: dList,
      bridgeBundles: bBundles,
      overpassBundle: ovBundle,
      aravalliGeo: mergeColoredGeometries(cliffParts),
      gantryGeo: buildVoxelGeometry(gnBoxes),
    };
  }, []);

  const bridgeLanternWorldPositions = useMemo(() => {
    const out: [number, number, number][] = [];
    bridgeBundles.forEach((bb) => {
      bb.lanternCoords.forEach(([lx, ly, lz]) => {
        out.push([bb.bridge.x + lx, ly, bb.bridge.z + lz]);
      });
    });
    overpassBundle.lanternCoords.forEach(([lx, ly, lz]) => {
      out.push([F1_OVERPASS.x + lx, ly, F1_OVERPASS.z + lz]);
    });
    return out;
  }, [bridgeBundles, overpassBundle]);

  const overpassRailColliders = useMemo(() => {
    const segs: { x: number; y: number; z: number; hy: number; hx: number }[] = [];
    const span = F1_OVERPASS.flatHalfSpan + F1_OVERPASS.rampSpan;
    const step = 4.2;
    for (let dx = -span + step * 0.5; dx <= span - step * 0.5; dx += step) {
      const yDeck = Math.max(0.25, evalOverpassHeight(dx));
      segs.push({
        x: dx,
        y: yDeck + 0.52,
        z: F1_OVERPASS.width * 0.5 + 0.08,
        hx: step * 0.52,
        hy: 0.48,
      });
    }
    return segs;
  }, []);

  // Stylized Low-Poly Trees, Boulders, 6,000 Curved Grass Blades, Reeds, Blossoms & Fireflies
  const {
    treeArchetypes,
    treesByType,
    allTrees,
    rockGeo,
    dashGeo,
    grassBladeGeo,
    reedGeo,
    flowerGeo,
    lampPoleGeo,
    lampBulbGeo,
    bridgeBulbGeo,
    benchGeo,
    fireflyGeo,
    rockData,
    grassData,
    reedData,
    flowerData,
    fireflySeeds,
  } = useMemo(() => {
    const archetypes = buildTreeArchetypes();

    const rGeo = mergeColoredGeometries([
      { geo: new THREE.DodecahedronGeometry(0.68, 0), color: '#94A3B8', y: 0.34, sx: 1.15, sy: 0.72, sz: 1.0 },
      { geo: new THREE.DodecahedronGeometry(0.45, 0), color: '#CBD5E1', x: 0.32, y: 0.52, z: -0.15, ry: 0.6 },
      { geo: new THREE.DodecahedronGeometry(0.35, 0), color: '#64748B', x: -0.35, y: 0.25, z: 0.25, ry: 1.2 },
    ]);

    const dGeo = buildVoxelGeometry([
      { x: 0, y: 0.032, z: 0, w: 0.34, h: 0.014, d: 1.85, color: '#F5F5F0' },
    ]);

    const gbGeo = buildCurvedGrassBladeGeo();

    const rdGeo = mergeColoredGeometries([
      { geo: new THREE.CylinderGeometry(0.035, 0.05, 0.9, 5), color: '#5A8B3C', x: -0.12, y: 0.45 },
      { geo: new THREE.CylinderGeometry(0.035, 0.05, 1.15, 5), color: '#72A84B', x: 0.1, y: 0.56, z: 0.06 },
      { geo: new THREE.CylinderGeometry(0.08, 0.08, 0.26, 6), color: '#7C3F1D', x: 0.1, y: 1.12, z: 0.06 },
      { geo: new THREE.CylinderGeometry(0.03, 0.045, 0.72, 5), color: '#86BE58', x: -0.02, y: 0.36, z: -0.12 },
    ]);

    const flGeo = mergeColoredGeometries([
      { geo: new THREE.CylinderGeometry(0.035, 0.04, 0.24, 5), color: '#6E9F45', y: 0.12 },
      { geo: new THREE.CylinderGeometry(0.18, 0.09, 0.12, 6), color: '#FFFFFF', y: 0.26 },
    ]);

    const lpGeo = mergeColoredGeometries([
      { geo: new THREE.CylinderGeometry(0.24, 0.32, 0.42, 8), color: '#334155', y: 0.21 },
      { geo: new THREE.CylinderGeometry(0.11, 0.14, 4.05, 8), color: '#1E293B', y: 2.22 },
      { geo: buildBeveledBoxGeo(0.86, 0.22, 0.46, 0.05, 1), color: '#334155', y: 4.28 },
    ]);

    const bnGeo = mergeColoredGeometries([
      { geo: new THREE.CylinderGeometry(0.07, 0.07, 0.48, 6), color: '#334155', x: -0.8, y: 0.24 },
      { geo: new THREE.CylinderGeometry(0.07, 0.07, 0.48, 6), color: '#334155', x: 0.8, y: 0.24 },
      { geo: buildBeveledBoxGeo(1.86, 0.13, 0.56, 0.04, 1), color: '#B45309', y: 0.48, z: 0.04 },
      { geo: buildBeveledBoxGeo(1.86, 0.38, 0.11, 0.03, 1), color: '#D97706', y: 0.82, z: -0.24 },
    ]);

    const lbGeo = new THREE.SphereGeometry(0.24, 8, 6);
    lbGeo.computeBoundingBox();
    lbGeo.computeBoundingSphere();

    const bbGeo = new THREE.OctahedronGeometry(0.26, 1);
    bbGeo.computeBoundingBox();
    bbGeo.computeBoundingSphere();

    const ffGeo = new THREE.OctahedronGeometry(0.12, 0);
    ffGeo.computeBoundingBox();
    ffGeo.computeBoundingSphere();

    const trees: TreeInstance[] = [];
    const byType: [
      TreeInstance[],
      TreeInstance[],
      TreeInstance[],
      TreeInstance[],
      TreeInstance[],
      TreeInstance[],
    ] = [[], [], [], [], [], []];

    let seed = 420802;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    let attempts = 0;
    while (trees.length < 138 && attempts < 5400) {
      attempts++;
      const x = (rand() - 0.5) * 238;
      const z = (rand() - 0.5) * 220;
      if (isOnObstacleExclusion(x, z)) continue;
      if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < 5.2)) continue;
      const y = getTerrainHeight(x, z);
      if (y < -0.05) continue;

      let typeIdx = 2;
      const r = rand();
      if (z > 42) {
        typeIdx = r > 0.46 ? 3 : r > 0.2 ? 0 : 1; // Coastal Palms + Gulmohar + Neem South
      } else if (z < -42) {
        typeIdx = r > 0.62 ? 4 : r > 0.38 ? 0 : r > 0.18 ? 1 : 5;
      } else {
        typeIdx = r < 0.2 ? 0 : r < 0.38 ? 1 : r < 0.62 ? 2 : r < 0.82 ? 4 : 5;
      }

      const inst: TreeInstance = {
        x,
        y,
        z,
        scale: 0.88 + rand() * 0.46,
        rot: rand() * Math.PI * 2,
        tiltX: (rand() - 0.5) * 0.08,
        tiltZ: (rand() - 0.5) * 0.08,
        typeIdx,
      };
      trees.push(inst);
      byType[typeIdx].push(inst);
    }

    const rocks: { x: number; y: number; z: number; scale: number; rot: number }[] = [];
    attempts = 0;
    while (rocks.length < 52 && attempts < 2600) {
      attempts++;
      const x = (rand() - 0.5) * 236;
      const z = (rand() - 0.5) * 218;
      if (isOnObstacleExclusion(x, z)) continue;
      const y = getTerrainHeight(x, z);
      if (y < -0.06) continue;
      if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < 3.6)) continue;
      if (rocks.some((r) => Math.hypot(r.x - x, r.z - z) < 4.5)) continue;
      rocks.push({
        x,
        y,
        z,
        scale: 0.8 + rand() * 0.68,
        rot: rand() * Math.PI * 2,
      });
    }

    // 6,000 Lush Animated GPU Grass Blades grouped naturally around trees & open meadows
    const blades: { x: number; y: number; z: number; scale: number; rot: number }[] = [];
    for (const tr of trees) {
      for (let k = 0; k < 14; k++) {
        const a = rand() * Math.PI * 2;
        const rad = 0.7 + rand() * 2.4;
        const gx = tr.x + Math.cos(a) * rad;
        const gz = tr.z + Math.sin(a) * rad;
        if (isFlatPavedArea(gx, gz) || signedDistanceToWater(gx, gz) < 0.25) continue;
        const gy = getTerrainHeight(gx, gz);
        if (gy < -0.1) continue;
        blades.push({
          x: gx,
          y: gy,
          z: gz,
          scale: 0.78 + rand() * 0.68,
          rot: rand() * Math.PI * 2,
        });
      }
    }
    attempts = 0;
    while (blades.length < 6000 && attempts < 22000) {
      attempts++;
      const x = (rand() - 0.5) * 240;
      const z = (rand() - 0.5) * 222;
      if (!isPointInsideSilhouette(x, z, 3.2)) continue;
      if (isFlatPavedArea(x, z) || distanceToTrail(x, z) < 1.25 || isOnBridge(x, z)) continue;
      if (signedDistanceToWater(x, z) < 0.45) continue;
      const y = getTerrainHeight(x, z);
      if (y < -0.1) continue;
      blades.push({
        x,
        y,
        z,
        scale: 0.7 + rand() * 0.75,
        rot: rand() * Math.PI * 2,
      });
    }

    const reeds: { x: number; y: number; z: number; scale: number; rot: number }[] = [];
    attempts = 0;
    while (reeds.length < 240 && attempts < 5200) {
      attempts++;
      const x = (rand() - 0.5) * 238;
      const z = (rand() - 0.5) * 220;
      if (!isPointInsideSilhouette(x, z, 2.5)) continue;
      if (isFlatPavedArea(x, z) || isOnBridge(x, z)) continue;
      const wd = signedDistanceToWater(x, z);
      if (wd < 0.1 || wd > 3.2) continue;
      const y = getTerrainHeight(x, z);
      if (y < -0.3 || y > 0.05) continue;
      reeds.push({
        x,
        y,
        z,
        scale: 0.78 + rand() * 0.55,
        rot: rand() * Math.PI * 2,
      });
    }

    const flowers: { x: number; y: number; z: number; color: string }[] = [];
    const flowerPalette = ['#F59E0B', '#EC4899', '#FFFBEB', '#38BDF8', '#FB923C'];
    attempts = 0;
    while (flowers.length < 240 && attempts < 3400) {
      attempts++;
      const x = (rand() - 0.5) * 234;
      const z = (rand() - 0.5) * 218;
      if (isOnObstacleExclusion(x, z)) continue;
      const y = getTerrainHeight(x, z);
      if (y < -0.08) continue;
      flowers.push({
        x,
        y,
        z,
        color: flowerPalette[flowers.length % flowerPalette.length],
      });
    }

    // 90 Bioluminescent Lagoon Fireflies glowing during Night Storm mode
    const ffSeeds = Array.from({ length: 90 }, (_, i) => {
      const lg = INNER_LAGOONS[i % INNER_LAGOONS.length];
      const ang = (i / 90) * Math.PI * 2 * 3;
      const rad = 3.0 + (i % 7) * 1.45;
      return {
        bx: lg.x + Math.cos(ang) * rad,
        bz: lg.z + Math.sin(ang) * rad,
        by: 0.8 + (i % 5) * 0.45,
        phase: i * 0.73,
      };
    });

    return {
      treeArchetypes: archetypes,
      treesByType: byType,
      allTrees: trees,
      rockGeo: rGeo,
      dashGeo: dGeo,
      grassBladeGeo: gbGeo,
      reedGeo: rdGeo,
      flowerGeo: flGeo,
      lampPoleGeo: lpGeo,
      lampBulbGeo: lbGeo,
      bridgeBulbGeo: bbGeo,
      benchGeo: bnGeo,
      fireflyGeo: ffGeo,
      rockData: rocks,
      grassData: blades,
      reedData: reeds,
      flowerData: flowers,
      fireflySeeds: ffSeeds,
    };
  }, []);

  const floorDecals = useMemo(
    () => [
      {
        pos: [16, 0.04, 62] as [number, number, number],
        size: [8.4, 2.5] as [number, number],
        tex: createFloorTypographyTexture('VIJAY REDDY', 'NH-44 START GRID  ·  WASD + SHIFT', '#FACC15'),
      },
      {
        pos: [-14, 0.04, 30] as [number, number, number],
        size: [8.4, 2.5] as [number, number],
        tex: createFloorTypographyTexture('NH-44 F1 PIT LANE', 'SWAP VEHICLE ←  |  SPEED TRAP ↓', '#E10600'),
      },
      {
        pos: [30, 0.04, 54] as [number, number, number],
        size: [8.6, 2.4] as [number, number],
        tex: createFloorTypographyTexture('JOURNEY TIMELINE', 'PULIVENDULA  →  NEEMRANA', '#38BDF8'),
      },
      {
        pos: [76, 0.04, 48] as [number, number, number],
        size: [8.4, 2.5] as [number, number],
        tex: createFloorTypographyTexture('SANCTUARY PLAZA', 'BOWLING · 18-DOMINOES · DHABA', '#FB7185'),
      },
      {
        pos: [30, 0.04, -58] as [number, number, number],
        size: [8.8, 2.5] as [number, number],
        tex: createFloorTypographyTexture('NIIT UNIVERSITY', 'NEEMRANA · CAMPUS FINALE', '#4ADE80'),
      },
      {
        pos: [88, 0.04, 2] as [number, number, number],
        size: [8.2, 2.4] as [number, number],
        tex: createFloorTypographyTexture('NEURAL MATRIX 5×5', 'INTERACTIVE TECH ISLAND', '#F59E0B'),
      },
    ],
    [],
  );

  const overheadSigns = useMemo(
    () => [
      {
        pos: [-14, 0, -4] as [number, number, number],
        tex: createHighwayGantryTexture('F1 OVERPASS ↑  ·  EXPLORER TIMELINE →'),
      },
      {
        pos: [30, 0, -48] as [number, number, number],
        tex: createHighwayGantryTexture('NIIT NEEMRANA ↑  ·  VOLLEYBALL ARENA →'),
      },
    ],
    [],
  );

  const mileTextures = useMemo(
    () => MILE_MARKERS.map((m) => createMileMarkerTexture(m.label, m.km)),
    [],
  );

  const padAssets = useMemo(() => {
    const map = new Map<
      string,
      { labelTex: THREE.CanvasTexture; gridTex: THREE.CanvasTexture }
    >();
    for (const lm of LANDMARKS) {
      map.set(lm.id, {
        labelTex: createPadLabelTexture(lm.shortLabel, lm.accentColor),
        gridTex: createLightGridPadTexture(lm.accentColor),
      });
    }
    map.set('__pitswap', {
      labelTex: createPadLabelTexture('PIT SWAP · DUCATI ↔ F1', '#D4AF37'),
      gridTex: createLightGridPadTexture('#D4AF37'),
    });
    return map;
  }, []);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    treesByType.forEach((group, typeIdx) => {
      const trunkMesh = treeTrunkRefs.current[typeIdx];
      const crownMesh = treeCrownRefs.current[typeIdx];
      if (!trunkMesh || !crownMesh) return;
      group.forEach((t, idx) => {
        dummy.position.set(t.x, t.y - 0.05, t.z);
        dummy.rotation.set(t.tiltX, t.rot, t.tiltZ);
        dummy.scale.setScalar(t.scale);
        dummy.updateMatrix();
        trunkMesh.setMatrixAt(idx, dummy.matrix);
        crownMesh.setMatrixAt(idx, dummy.matrix);
      });
      trunkMesh.instanceMatrix.needsUpdate = true;
      crownMesh.instanceMatrix.needsUpdate = true;
      trunkMesh.computeBoundingSphere();
      crownMesh.computeBoundingSphere();
    });

    if (treeShadowsRef.current) {
      treeShadowsRef.current.geometry.computeBoundingBox();
      treeShadowsRef.current.geometry.computeBoundingSphere();
      allTrees.forEach((t, idx) => {
        dummy.position.set(t.x, t.y + 0.02, t.z);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.scale.setScalar(t.scale * 3.0);
        dummy.updateMatrix();
        treeShadowsRef.current!.setMatrixAt(idx, dummy.matrix);
      });
      treeShadowsRef.current.instanceMatrix.needsUpdate = true;
      treeShadowsRef.current.computeBoundingSphere();
    }

    if (rocksRef.current) {
      rockData.forEach((r, idx) => {
        dummy.position.set(r.x, r.y - 0.04, r.z);
        dummy.rotation.set(0, r.rot, 0);
        dummy.scale.setScalar(r.scale);
        dummy.updateMatrix();
        rocksRef.current!.setMatrixAt(idx, dummy.matrix);
      });
      rocksRef.current.instanceMatrix.needsUpdate = true;
      rocksRef.current.computeBoundingSphere();
    }

    if (dashesRef.current) {
      dashes.forEach((d, idx) => {
        dummy.position.set(d.x, 0, d.z);
        dummy.rotation.set(0, d.rotY, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        dashesRef.current!.setMatrixAt(idx, dummy.matrix);
      });
      dashesRef.current.instanceMatrix.needsUpdate = true;
      dashesRef.current.computeBoundingSphere();
    }

    if (grassBladesRef.current) {
      grassData.forEach((gb, idx) => {
        dummy.position.set(gb.x, gb.y - 0.02, gb.z);
        dummy.rotation.set(0, gb.rot, 0);
        dummy.scale.set(gb.scale, gb.scale, gb.scale);
        dummy.updateMatrix();
        grassBladesRef.current!.setMatrixAt(idx, dummy.matrix);
      });
      grassBladesRef.current.instanceMatrix.needsUpdate = true;
      grassBladesRef.current.computeBoundingSphere();
    }

    if (reedsRef.current) {
      reedData.forEach((rd, idx) => {
        dummy.position.set(rd.x, rd.y - 0.03, rd.z);
        dummy.rotation.set(0, rd.rot, 0);
        dummy.scale.setScalar(rd.scale);
        dummy.updateMatrix();
        reedsRef.current!.setMatrixAt(idx, dummy.matrix);
      });
      reedsRef.current.instanceMatrix.needsUpdate = true;
      reedsRef.current.computeBoundingSphere();
    }

    if (flowersRef.current) {
      flowerData.forEach((fl, idx) => {
        dummy.position.set(fl.x, fl.y - 0.01, fl.z);
        dummy.rotation.set(0, idx * 0.7, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        flowersRef.current!.setMatrixAt(idx, dummy.matrix);
        color.set(fl.color);
        flowersRef.current!.setColorAt(idx, color);
      });
      flowersRef.current.instanceMatrix.needsUpdate = true;
      if (flowersRef.current.instanceColor) {
        flowersRef.current.instanceColor.needsUpdate = true;
      }
      flowersRef.current.computeBoundingSphere();
    }

    if (lampPolesRef.current && lampBulbsRef.current) {
      STREETLIGHT_POSITIONS.forEach((sl, idx) => {
        const y = getTerrainHeight(sl[0], sl[2]);
        dummy.position.set(sl[0], y, sl[2]);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        lampPolesRef.current!.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(sl[0], y + 4.12, sl[2]);
        dummy.updateMatrix();
        lampBulbsRef.current!.setMatrixAt(idx, dummy.matrix);
      });
      lampPolesRef.current.instanceMatrix.needsUpdate = true;
      lampBulbsRef.current.instanceMatrix.needsUpdate = true;
      lampPolesRef.current.computeBoundingSphere();
      lampBulbsRef.current.computeBoundingSphere();
    }

    if (benchesRef.current) {
      BENCH_POSITIONS.forEach((bn, idx) => {
        const y = getTerrainHeight(bn.pos[0], bn.pos[1]);
        dummy.position.set(bn.pos[0], y, bn.pos[1]);
        dummy.rotation.set(0, bn.rotY, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        benchesRef.current!.setMatrixAt(idx, dummy.matrix);
      });
      benchesRef.current.instanceMatrix.needsUpdate = true;
      benchesRef.current.computeBoundingSphere();
    }

    if (bridgeLanternsRef.current) {
      bridgeLanternWorldPositions.forEach(([lx, ly, lz], idx) => {
        dummy.position.set(lx, ly, lz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        bridgeLanternsRef.current!.setMatrixAt(idx, dummy.matrix);
      });
      bridgeLanternsRef.current.instanceMatrix.needsUpdate = true;
      bridgeLanternsRef.current.computeBoundingSphere();
    }
  }, [
    treesByType,
    allTrees,
    rockData,
    dashes,
    grassData,
    reedData,
    flowerData,
    bridgeLanternWorldPositions,
  ]);

  useEffect(() => {
    return () => {
      terrainBundle.geometry.dispose();
      terrainBundle.depthTexture.dispose();
      grassMaterial.dispose();
      asphaltTex.dispose();
      trailTex.dispose();
      paverTex.dispose();
      boostTex.dispose();
      shadowTex.dispose();
      skidpadTex.dispose();
      roadGeos.forEach((g) => g.dispose());
      trailGeos.forEach((g) => g.dispose());
      curbGeo.dispose();
      kerbGeo.dispose();
      bridgeBundles.forEach((bb) => {
        bb.deckVisualGeo.dispose();
        bb.structureGeo.dispose();
      });
      overpassBundle.deckVisualGeo.dispose();
      overpassBundle.structureGeo.dispose();
      aravalliGeo.dispose();
      gantryGeo.dispose();
      treeArchetypes.forEach((a) => {
        a.trunkGeo.dispose();
        a.crownGeo.dispose();
      });
      rockGeo.dispose();
      dashGeo.dispose();
      grassBladeGeo.dispose();
      reedGeo.dispose();
      flowerGeo.dispose();
      lampPoleGeo.dispose();
      lampBulbGeo.dispose();
      bridgeBulbGeo.dispose();
      benchGeo.dispose();
      fireflyGeo.dispose();
      floorDecals.forEach((d) => d.tex.dispose());
      overheadSigns.forEach((o) => o.tex.dispose());
      mileTextures.forEach((t) => t.dispose());
      padAssets.forEach((a) => {
        a.labelTex.dispose();
        a.gridTex.dispose();
      });
    };
  }, [
    terrainBundle,
    grassMaterial,
    asphaltTex,
    trailTex,
    paverTex,
    boostTex,
    shadowTex,
    skidpadTex,
    roadGeos,
    trailGeos,
    curbGeo,
    kerbGeo,
    bridgeBundles,
    overpassBundle,
    aravalliGeo,
    gantryGeo,
    treeArchetypes,
    rockGeo,
    dashGeo,
    grassBladeGeo,
    reedGeo,
    flowerGeo,
    lampPoleGeo,
    lampBulbGeo,
    bridgeBulbGeo,
    benchGeo,
    fireflyGeo,
    floorDecals,
    overheadSigns,
    mileTextures,
    padAssets,
  ]);

  const _ffDummy = useMemo(() => new THREE.Object3D(), []);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    grassShaderUniforms.uTime.value = t;
    grassShaderUniforms.uPlayerPos.value.set(
      liveTelemetry.x,
      liveTelemetry.y,
      liveTelemetry.z,
    );

    if (timeOfDay === 'night' && firefliesRef.current) {
      for (let i = 0; i < fireflySeeds.length; i++) {
        const f = fireflySeeds[i];
        _ffDummy.position.set(
          f.bx + Math.sin(t * 0.9 + f.phase) * 0.85,
          f.by + Math.sin(t * 1.6 + f.phase * 1.3) * 0.35,
          f.bz + Math.cos(t * 0.8 + f.phase) * 0.85,
        );
        const pulse = 0.65 + 0.45 * Math.sin(t * 4.2 + f.phase * 2.1);
        _ffDummy.scale.setScalar(pulse);
        _ffDummy.updateMatrix();
        firefliesRef.current.setMatrixAt(i, _ffDummy.matrix);
      }
      firefliesRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  const lampsLit = timeOfDay === 'night' || timeOfDay === 'sunset';

  return (
    <group>
      {/* 1. Continuous 260x260 Asymmetric Terrain Trimesh + Deep Sea Perimeter Safety */}
      <RigidBody type="fixed" colliders={false} friction={0} restitution={0.05}>
        <TrimeshCollider
          args={[terrainBundle.trimeshPositions, terrainBundle.trimeshIndices]}
          friction={0}
          restitution={0.05}
        />
        <CuboidCollider args={[170, 1, 170]} position={[0, -3.5, 0]} />
        <CuboidCollider args={[136, 4, 2]} position={[0, 1, 134]} />
        <CuboidCollider args={[136, 4, 2]} position={[0, 1, -134]} />
        <CuboidCollider args={[2, 4, 136]} position={[134, 1, 0]} />
        <CuboidCollider args={[2, 4, 136]} position={[-134, 1, 0]} />
      </RigidBody>

      {/* 2. Solid Static Colliders 1:1 with Visual Obstacles */}
      <RigidBody type="fixed" colliders={false} userData={STATIC_OBSTACLE_USER_DATA}>
        {allTrees.map((t, idx) => (
          <CylinderCollider
            key={`tc-${idx}`}
            args={[1.4 * t.scale, 0.35 * t.scale]}
            position={[t.x, t.y + 1.4 * t.scale, t.z]}
          />
        ))}
        {rockData.map((r, idx) => (
          <CuboidCollider
            key={`rc-${idx}`}
            args={[0.72 * r.scale, 0.55 * r.scale, 0.68 * r.scale]}
            position={[r.x, r.y + 0.42 * r.scale, r.z]}
          />
        ))}
        {STREETLIGHT_POSITIONS.map((sl, idx) => {
          const sy = getTerrainHeight(sl[0], sl[2]);
          return (
            <CylinderCollider
              key={`sc-${idx}`}
              args={[2.1, 0.28]}
              position={[sl[0], sy + 2.1, sl[2]]}
            />
          );
        })}
        {BENCH_POSITIONS.map((bn, idx) => (
          <CuboidCollider
            key={`bc-${idx}`}
            args={[0.92, 0.45, 0.32]}
            position={[bn.pos[0], getTerrainHeight(bn.pos[0], bn.pos[1]) + 0.45, bn.pos[1]]}
            rotation={[0, bn.rotY, 0]}
          />
        ))}
        {MILE_MARKERS.map((mm, idx) => (
          <CuboidCollider
            key={`mm-${idx}`}
            args={[0.55, 0.85, 0.4]}
            position={[mm.pos[0], getTerrainHeight(mm.pos[0], mm.pos[1]) + 0.85, mm.pos[1]]}
          />
        ))}
        {overheadSigns.map((os, idx) => (
          <group key={`os-${idx}`}>
            <CuboidCollider
              args={[0.35, 2.4, 0.35]}
              position={[os.pos[0] - 5.4, 2.4, os.pos[2]]}
            />
            <CuboidCollider
              args={[0.35, 2.4, 0.35]}
              position={[os.pos[0] + 5.4, 2.4, os.pos[2]]}
            />
          </group>
        ))}
        {ARAVALLI_CLIFFS.map((cl, idx) => (
          <CylinderCollider
            key={`am-${idx}`}
            args={[cl.h * 0.5, cl.rBot * 0.85]}
            position={[cl.x, cl.y, cl.z]}
          />
        ))}
        {overpassBundle.pillarColliders.map((pc, idx) => (
          <CuboidCollider
            key={`ovp-${idx}`}
            args={[pc.hx, pc.hy, pc.hz]}
            position={[pc.x, pc.y, pc.z]}
          />
        ))}
      </RigidBody>

      {/* 3. Painterly Stylized Low-Poly Terrain & Aravalli Cliffs */}
      <mesh geometry={terrainBundle.geometry} receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.92} metalness={0.02} />
      </mesh>
      <mesh geometry={aravalliGeo} material={STYLIZED_LOWPOLY_MATERIAL} castShadow receiveShadow />

      {/* 4. Translucent Stylized Depth-Graded Water System + Drifting Boat + Petals */}
      <WaterSystem depthTexture={terrainBundle.depthTexture} />

      {/* 5. Two Grand, Wide, Zero-Lip River Bridges */}
      {bridgeBundles.map((bb) => (
        <group
          key={bb.bridge.id}
          position={[bb.bridge.x, 0, bb.bridge.z]}
          rotation={[0, bb.bridge.rotY, 0]}
        >
          <RigidBody type="fixed" colliders={false} friction={0} restitution={0.05}>
            <TrimeshCollider
              args={[bb.trimeshPositions, bb.trimeshIndices]}
              friction={0}
              restitution={0.05}
            />
          </RigidBody>
          <RigidBody type="fixed" colliders={false} userData={STATIC_OBSTACLE_USER_DATA}>
            <CuboidCollider
              args={[0.28, 1.4, bb.bridge.rampSpan]}
              position={[-(bb.bridge.width * 0.5 + 0.08), 1.4, 0]}
            />
            <CuboidCollider
              args={[0.28, 1.4, bb.bridge.rampSpan]}
              position={[bb.bridge.width * 0.5 + 0.08, 1.4, 0]}
            />
          </RigidBody>
          <mesh geometry={bb.deckVisualGeo} receiveShadow>
            <meshStandardMaterial map={asphaltTex} roughness={0.86} metalness={0.04} />
          </mesh>
          <mesh
            geometry={bb.structureGeo}
            material={STYLIZED_LOWPOLY_MATERIAL}
            castShadow
            receiveShadow
          />
        </group>
      ))}

      {/* 5B. Figure-8 NH-44 Grand F1 Overpass Flyover [-56, -28] passing above Underpass */}
      <group position={[F1_OVERPASS.x, 0, F1_OVERPASS.z]}>
        <RigidBody type="fixed" colliders={false} friction={0} restitution={0.05}>
          <TrimeshCollider
            args={[overpassBundle.trimeshPositions, overpassBundle.trimeshIndices]}
            friction={0}
            restitution={0.05}
          />
        </RigidBody>
        <RigidBody type="fixed" colliders={false} userData={STATIC_OBSTACLE_USER_DATA}>
          {overpassRailColliders.map((rc, idx) => (
            <group key={`ov-r-${idx}`}>
              <CuboidCollider args={[rc.hx, rc.hy, 0.24]} position={[rc.x, rc.y, -rc.z]} />
              <CuboidCollider args={[rc.hx, rc.hy, 0.24]} position={[rc.x, rc.y, rc.z]} />
            </group>
          ))}
        </RigidBody>
        <mesh geometry={overpassBundle.deckVisualGeo} receiveShadow>
          <meshStandardMaterial map={asphaltTex} roughness={0.86} metalness={0.04} />
        </mesh>
        <mesh
          geometry={overpassBundle.structureGeo}
          material={STYLIZED_LOWPOLY_MATERIAL}
          castShadow
          receiveShadow
        />
      </group>

      {/* Glowing Warm Lanterns on Bridges & Overpass Crest */}
      <instancedMesh
        ref={bridgeLanternsRef}
        args={[bridgeBulbGeo, undefined, bridgeLanternWorldPositions.length]}
        frustumCulled={false}
      >
        <meshStandardMaterial
          color="#FEF08A"
          emissive="#FBBF24"
          emissiveIntensity={lampsLit ? 2.4 : 0.9}
        />
      </instancedMesh>

      {/* 6. Asphalt Roads, Ochre Sanctuary Trails, Curbs & Red/White Apex Kerbs */}
      {trailGeos.map((geo, idx) => (
        <mesh key={`trail-${idx}`} geometry={geo} receiveShadow>
          <meshStandardMaterial map={trailTex} roughness={0.92} metalness={0.02} />
        </mesh>
      ))}
      {roadGeos.map((geo, idx) => (
        <mesh key={`road-${idx}`} geometry={geo} receiveShadow>
          <meshStandardMaterial map={asphaltTex} roughness={0.88} metalness={0.04} />
        </mesh>
      ))}
      <mesh geometry={curbGeo} material={STYLIZED_LOWPOLY_MATERIAL} receiveShadow />
      <mesh geometry={kerbGeo} material={STYLIZED_LOWPOLY_MATERIAL} receiveShadow />

      {/* Circular F1 Drift Skidpad Decal at [-78, 18] */}
      <mesh
        position={[DRIFT_SKIDPAD_CENTER[0], 0.028, DRIFT_SKIDPAD_CENTER[1]]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <circleGeometry args={[14.5, 48]} />
        <meshStandardMaterial map={skidpadTex} roughness={0.85} />
      </mesh>

      {/* Dedicated Stone Pull-Off Bays */}
      {PULL_OFF_BAYS.map((b) => (
        <group key={b.id}>
          <mesh position={[b.x, 0.016, b.z]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[b.w + 0.5, b.d + 0.5]} />
            <meshStandardMaterial color="#CBD5E1" roughness={0.85} />
          </mesh>
          <mesh position={[b.x, 0.024, b.z]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[b.w, b.d]} />
            <meshStandardMaterial map={paverTex} roughness={0.86} />
          </mesh>
        </group>
      ))}

      {/* Speed Boost Strips (>>>) */}
      {BOOST_STRIPS.map((bs) => (
        <mesh
          key={bs.id}
          position={[bs.x, 0.036, bs.z]}
          rotation={[-Math.PI / 2, 0, bs.rotY]}
        >
          <planeGeometry args={[3.2, 4.4]} />
          <meshStandardMaterial
            map={boostTex}
            emissive="#22D3EE"
            emissiveMap={boostTex}
            emissiveIntensity={1.1}
            roughness={0.5}
          />
        </mesh>
      ))}

      {/* 7. Instanced World Props — EVERY InstancedMesh has frustumCulled={false} */}
      <instancedMesh
        ref={dashesRef}
        args={[dashGeo, STYLIZED_LOWPOLY_MATERIAL, dashes.length]}
        receiveShadow
        frustumCulled={false}
      />
      <instancedMesh
        ref={treeShadowsRef}
        args={[undefined, undefined, allTrees.length]}
        frustumCulled={false}
      >
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={shadowTex} transparent depthWrite={false} opacity={0.5} />
      </instancedMesh>

      {treeArchetypes.map((arch, typeIdx) => {
        const count = treesByType[typeIdx].length;
        if (count === 0) return null;
        return (
          <group key={`tree-arch-${typeIdx}`}>
            <instancedMesh
              ref={(el) => {
                treeTrunkRefs.current[typeIdx] = el;
              }}
              args={[arch.trunkGeo, STYLIZED_LOWPOLY_MATERIAL, count]}
              castShadow
              receiveShadow
              frustumCulled={false}
            />
            <instancedMesh
              ref={(el) => {
                treeCrownRefs.current[typeIdx] = el;
              }}
              args={[arch.crownGeo, STYLIZED_LOWPOLY_MATERIAL, count]}
              castShadow
              receiveShadow
              frustumCulled={false}
            />
          </group>
        );
      })}

      <instancedMesh
        ref={rocksRef}
        args={[rockGeo, STYLIZED_LOWPOLY_MATERIAL, rockData.length]}
        castShadow
        receiveShadow
        frustumCulled={false}
      />

      {/* 6,000+ GPU Vertex-Shader Swaying Grass Blades */}
      <instancedMesh
        ref={grassBladesRef}
        args={[grassBladeGeo, grassMaterial, grassData.length]}
        receiveShadow
        frustumCulled={false}
      />

      <instancedMesh
        ref={reedsRef}
        args={[reedGeo, STYLIZED_LOWPOLY_MATERIAL, reedData.length]}
        castShadow
        frustumCulled={false}
      />
      <instancedMesh
        ref={flowersRef}
        args={[flowerGeo, STYLIZED_LOWPOLY_MATERIAL, flowerData.length]}
        receiveShadow
        frustumCulled={false}
      />

      <instancedMesh
        ref={lampPolesRef}
        args={[lampPoleGeo, STYLIZED_LOWPOLY_MATERIAL, STREETLIGHT_POSITIONS.length]}
        castShadow
        frustumCulled={false}
      />
      <instancedMesh
        ref={lampBulbsRef}
        args={[lampBulbGeo, undefined, STREETLIGHT_POSITIONS.length]}
        frustumCulled={false}
      >
        <meshStandardMaterial
          color="#FEF08A"
          emissive="#FACC15"
          emissiveIntensity={lampsLit ? 2.5 : 0.22}
        />
      </instancedMesh>
      <instancedMesh
        ref={benchesRef}
        args={[benchGeo, STYLIZED_LOWPOLY_MATERIAL, BENCH_POSITIONS.length]}
        castShadow
        receiveShadow
        frustumCulled={false}
      />

      {/* Night Storm Lagoon Bioluminescent Fireflies */}
      {timeOfDay === 'night' && (
        <instancedMesh
          ref={firefliesRef}
          args={[fireflyGeo, undefined, fireflySeeds.length]}
          frustumCulled={false}
        >
          <meshBasicMaterial color="#FDE047" />
        </instancedMesh>
      )}

      {lampsLit &&
        STREETLIGHT_POSITIONS.map((sl, idx) => (
          <mesh
            key={`glow-${idx}`}
            position={[sl[0], getTerrainHeight(sl[0], sl[2]) + 0.032, sl[2]]}
            rotation={[-Math.PI / 2, 0, 0]}
          >
            <circleGeometry args={[3.9, 20]} />
            <meshBasicMaterial
              color="#FDE047"
              transparent
              opacity={timeOfDay === 'night' ? 0.25 : 0.12}
              depthWrite={false}
            />
          </mesh>
        ))}

      {/* Diegetic Ground Floor Typography Decals */}
      {floorDecals.map((dec, idx) => (
        <mesh key={`fdec-${idx}`} position={dec.pos} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={dec.size} />
          <meshStandardMaterial map={dec.tex} transparent roughness={0.85} depthWrite={false} />
        </mesh>
      ))}

      {/* Overhead Green Highway Gantry Signs */}
      {overheadSigns.map((os, idx) => (
        <group key={`osg-${idx}`} position={os.pos}>
          <mesh geometry={gantryGeo} material={STYLIZED_LOWPOLY_MATERIAL} castShadow />
          <mesh position={[0, 4.65, 0.3]}>
            <planeGeometry args={[7.2, 1.4]} />
            <meshStandardMaterial
              map={os.tex}
              emissive="#FFFFFF"
              emissiveMap={os.tex}
              emissiveIntensity={lampsLit ? 0.7 : 0.25}
            />
          </mesh>
          <mesh position={[0, 4.65, -0.3]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[7.2, 1.4]} />
            <meshStandardMaterial
              map={os.tex}
              emissive="#FFFFFF"
              emissiveMap={os.tex}
              emissiveIntensity={lampsLit ? 0.7 : 0.25}
            />
          </mesh>
        </group>
      ))}

      {/* NH-44 Highway Milestone Stones */}
      {MILE_MARKERS.map((mm, idx) => {
        const my = getTerrainHeight(mm.pos[0], mm.pos[1]);
        return (
          <group key={`mile-${idx}`} position={[mm.pos[0], my, mm.pos[1]]}>
            <mesh position={[0, 0.8, 0]} castShadow receiveShadow>
              <boxGeometry args={[1.05, 1.6, 0.48]} />
              <meshStandardMaterial color="#E2E8F0" roughness={0.85} />
            </mesh>
            <mesh position={[0, 0.85, 0.25]}>
              <planeGeometry args={[0.98, 1.35]} />
              <meshStandardMaterial map={mileTextures[idx]} roughness={0.75} />
            </mesh>
          </group>
        );
      })}

      {/* Glowing Geometric Light-Grid Trigger Pads (inside Pull-Off Bays) */}
      {LANDMARKS.map((lm) => {
        const isActive = activePadId === lm.id;
        const progress = isActive ? padProgress : 0;
        const isVisited = discoveredIds.includes(lm.id);
        const assets = padAssets.get(lm.id);

        return (
          <group
            key={lm.id}
            position={[lm.coords[0], 0.036, lm.coords[1]]}
            onClick={(e) => {
              e.stopPropagation();
              soundEngine.playUiChime();
              openDrawer(lm.id);
            }}
            onPointerOver={() => {
              document.body.style.cursor = 'pointer';
            }}
            onPointerOut={() => {
              document.body.style.cursor = 'auto';
            }}
          >
            {assets && (
              <mesh rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[5.1, 5.1]} />
                <meshStandardMaterial
                  map={assets.gridTex}
                  transparent
                  emissive={lm.accentColor}
                  emissiveMap={assets.gridTex}
                  emissiveIntensity={isActive ? 1.55 : isVisited ? 0.65 : 1.05}
                  roughness={0.45}
                />
              </mesh>
            )}
            {progress > 0.02 && (
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.006, 0]}>
                <ringGeometry args={[0.15, 2.35 * Math.min(1, progress), 4]} />
                <meshStandardMaterial
                  color="#FFFFFF"
                  emissive={lm.accentColor}
                  emissiveIntensity={1.8}
                  transparent
                  opacity={0.72}
                />
              </mesh>
            )}
            {assets && (
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, 2.25]}>
                <planeGeometry args={[4.2, 1.0]} />
                <meshStandardMaterial map={assets.labelTex} roughness={0.85} />
              </mesh>
            )}
          </group>
        );
      })}

      {/* Dedicated Pit-Box Vehicle Swap Light-Grid Bay */}
      <group
        position={[PIT_SWAP_COORDS[0], 0.036, PIT_SWAP_COORDS[1]]}
        onClick={(e) => {
          e.stopPropagation();
          soundEngine.playPitSwap();
          toggleVehicleType();
        }}
        onPointerOver={() => {
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'auto';
        }}
      >
        {padAssets.get('__pitswap') && (
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[5.2, 5.2]} />
            <meshStandardMaterial
              map={padAssets.get('__pitswap')!.gridTex}
              transparent
              emissive="#D4AF37"
              emissiveMap={padAssets.get('__pitswap')!.gridTex}
              emissiveIntensity={pitSwapProgress > 0 ? 1.7 : 1.05}
              roughness={0.45}
            />
          </mesh>
        )}
        {pitSwapProgress > 0.02 && (
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.006, 0]}>
            <circleGeometry args={[2.15 * Math.min(1, pitSwapProgress), 24]} />
            <meshStandardMaterial
              color="#FDE047"
              emissive="#FACC15"
              emissiveIntensity={1.6}
              transparent
              opacity={0.8}
            />
          </mesh>
        )}
        {padAssets.get('__pitswap') && (
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, 2.35]}>
            <planeGeometry args={[4.3, 1.05]} />
            <meshStandardMaterial
              map={padAssets.get('__pitswap')!.labelTex}
              roughness={0.85}
            />
          </mesh>
        )}
      </group>
    </group>
  );
}
