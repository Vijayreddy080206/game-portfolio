import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import {
  CuboidCollider,
  CylinderCollider,
  RigidBody,
  TrimeshCollider,
} from '@react-three/rapier';
import {
  buildVoxelGeometry,
  MATTE_VOXEL_MATERIAL,
  type VoxelBox,
} from '../engine/voxelBuilder';
import {
  BOWLING_CENTER,
  CHAMPIONSHIP_TROPHIES,
  DOMINO_CENTER,
  LANDMARKS,
  NEURAL_MATRIX_CENTER,
  PIT_SWAP_COORDS,
  VOLLEYBALL_CENTER,
} from '../data/journeyData';
import {
  BOOST_STRIPS,
  BRIDGES,
  F1_OVERPASS,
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

const STATIC_OBSTACLE_USER_DATA = { isStaticObstacle: true };

const STREETLIGHT_POSITIONS: [number, number, number][] = [
  [-4.2, 0, 70],
  [8.2, 0, 70],
  [-4.2, 0, 36],
  [8.2, 0, 6],
  [-38, 0, 10],
  [-50, 0, -56],
  [-38, 0, -56],
  [-74, 0, 34],
  [39.8, 0, 52],
  [39.8, 0, 24],
  [39.8, 0, 2],
  [85.5, 0, 38],
  [80.5, 0, -34],
  [60.5, 0, -68],
  [12, 0, -64],
  [-24, 0, -9.8],
];

const BENCH_POSITIONS: { pos: [number, number]; rotY: number }[] = [
  { pos: [-51, 47], rotY: 1.35 },
  { pos: [39, -15], rotY: -1.1 },
  { pos: [60, 44], rotY: 2.4 },
  { pos: [14, -74], rotY: 0.2 },
  { pos: [55, -62], rotY: -2.2 },
];

const MILE_MARKERS: { pos: [number, number]; label: string; km: string }[] = [
  { pos: [8.5, 68], label: 'PULIVENDULA', km: '0 KM' },
  { pos: [-92, 16], label: 'HYDERABAD', km: '420 KM' },
  { pos: [86, -12], label: 'NAGPUR', km: '960 KM' },
  { pos: [16, -54], label: 'NEEMRANA', km: '1850 KM' },
];

const ARAVALLI_MESAS: { x: number; y: number; z: number; w: number; h: number; d: number; color: string }[] = [
  { x: -24, y: 2.2, z: -91, w: 20, h: 4.4, d: 7.5, color: '#C98252' },
  { x: -24, y: 5.1, z: -92, w: 12, h: 2.8, d: 5.0, color: '#B46D42' },
  { x: 38, y: 2.2, z: -90, w: 26, h: 4.4, d: 7.5, color: '#C98252' },
  { x: 40, y: 5.2, z: -91, w: 15, h: 3.0, d: 5.0, color: '#B46D42' },
  { x: 41, y: 7.3, z: -91.5, w: 7, h: 2.0, d: 3.6, color: '#D69868' },
];

function isOnObstacleExclusion(x: number, z: number): boolean {
  if (!isPointInsideSilhouette(x, z, 5.4)) return true;
  if (distanceToRoad(x, z) < 3.6) return true;
  if (distanceToTrail(x, z) < 2.2) return true;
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
      Math.abs(x - b.x) < b.w * 0.5 + 3.2 &&
      Math.abs(z - b.z) < b.d * 0.5 + 3.2
    ) {
      return true;
    }
  }

  // Hero corridors & plazas
  if (Math.abs(x - 2) < 13 && z > 18 && z < 84) return true;
  if (Math.abs(x - 34) < 7.2 && z > -6 && z < 56) return true;
  if (x > 6 && x < 58 && z < -54 && z > -88) return true;
  if (Math.abs(x - VOLLEYBALL_CENTER[0]) < 13 && Math.abs(z - VOLLEYBALL_CENTER[1]) < 10) {
    return true;
  }
  if (Math.abs(x - BOWLING_CENTER[0]) < 11.5 && Math.abs(z - BOWLING_CENTER[1]) < 8.5) {
    return true;
  }
  if (Math.abs(x - DOMINO_CENTER[0]) < 11.5 && Math.abs(z - DOMINO_CENTER[1]) < 8.5) {
    return true;
  }
  if (Math.hypot(x - NEURAL_MATRIX_CENTER[0], z - NEURAL_MATRIX_CENTER[1]) < 11.5) {
    return true;
  }
  if (z < -85) return true;

  for (const r of STUNT_RAMPS) {
    if (Math.hypot(x - r.x, z - r.z) < 6.5) return true;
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
    if (Math.hypot(x - bx, z - bz) < 10.5) return true;
    if (Math.hypot(x - bbx, z - bbz) < 7.8) return true;
    if (Math.hypot(x - lm.coords[0], z - lm.coords[1]) < 7.8) return true;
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

/** Multi-blade tapered grass tuft BufferGeometry */
function buildTaperedGrassTuftGeo(): THREE.BufferGeometry {
  const blades = [
    { ox: 0, oz: 0, rot: 0.1, h: 0.46, tiltX: 0.12, tiltZ: 0.05 },
    { ox: -0.14, oz: 0.08, rot: 1.2, h: 0.38, tiltX: -0.14, tiltZ: 0.12 },
    { ox: 0.15, oz: -0.06, rot: 2.3, h: 0.4, tiltX: 0.1, tiltZ: -0.14 },
    { ox: -0.05, oz: -0.14, rot: 3.4, h: 0.34, tiltX: -0.1, tiltZ: -0.12 },
  ];
  const pos: number[] = [];
  const col: number[] = [];
  const cBase = new THREE.Color('#5A8E39');
  const cTip = new THREE.Color('#ACE06B');

  for (const b of blades) {
    const hw = 0.095;
    const cos = Math.cos(b.rot);
    const sin = Math.sin(b.rot);
    const p1x = b.ox - cos * hw;
    const p1z = b.oz - sin * hw;
    const p2x = b.ox + cos * hw;
    const p2z = b.oz + sin * hw;
    const tx = b.ox + b.tiltX;
    const tz = b.oz + b.tiltZ;

    pos.push(p1x, 0, p1z, p2x, 0, p2z, tx, b.h, tz);
    pos.push(p2x, 0, p2z, p1x, 0, p1z, tx, b.h, tz);
    col.push(
      cBase.r, cBase.g, cBase.b, cBase.r, cBase.g, cBase.b, cTip.r, cTip.g, cTip.b,
      cBase.r, cBase.g, cBase.b, cBase.r, cBase.g, cBase.b, cTip.r, cTip.g, cTip.b,
    );
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

/** 6 Lush Stylized Indian Foliage Tree Archetypes */
function buildTreeArchetypes(): {
  trunkGeo: THREE.BufferGeometry;
  crownGeo: THREE.BufferGeometry;
}[] {
  // 0: Gulmohar / Flame-of-the-Forest (Vivid terracotta-orange layered umbrella crown)
  const a0Trunk = buildVoxelGeometry([
    { x: 0, y: 0.9, z: 0, w: 0.52, h: 1.8, d: 0.52, color: '#6E4229' },
    { x: 0.25, y: 2.0, z: 0.1, w: 0.34, h: 0.95, d: 0.34, color: '#6E4229' },
    { x: -0.35, y: 1.8, z: -0.15, w: 0.3, h: 0.75, d: 0.3, color: '#6E4229' },
  ]);
  const a0Crown = buildVoxelGeometry([
    { x: 0.1, y: 2.85, z: 0.05, w: 2.5, h: 1.2, d: 2.4, color: '#EE6330' },
    { x: -0.85, y: 2.55, z: -0.45, w: 1.6, h: 1.0, d: 1.55, color: '#D94826' },
    { x: 0.85, y: 2.65, z: 0.55, w: 1.5, h: 0.95, d: 1.5, color: '#FB923C' },
    { x: 0.05, y: 3.7, z: -0.1, w: 1.65, h: 0.92, d: 1.6, color: '#FDBA74' },
    { x: -0.2, y: 4.25, z: 0.15, w: 0.95, h: 0.6, d: 0.95, color: '#FED7AA' },
  ]);

  // 1: Sunlit Neem / Banyan Emerald Canopy
  const a1Trunk = buildVoxelGeometry([
    { x: 0, y: 1.0, z: 0, w: 0.58, h: 2.0, d: 0.58, color: '#78482B' },
    { x: -0.42, y: 2.0, z: 0.2, w: 0.32, h: 0.85, d: 0.32, color: '#78482B' },
    { x: 0.4, y: 2.05, z: -0.25, w: 0.32, h: 0.85, d: 0.32, color: '#78482B' },
  ]);
  const a1Crown = buildVoxelGeometry([
    { x: 0, y: 2.85, z: 0, w: 2.75, h: 1.25, d: 2.65, color: '#539A40' },
    { x: -0.95, y: 2.55, z: 0.45, w: 1.55, h: 1.0, d: 1.55, color: '#3F8033' },
    { x: 0.9, y: 2.6, z: -0.5, w: 1.5, h: 1.0, d: 1.5, color: '#74BD52' },
    { x: 0.1, y: 3.75, z: 0.1, w: 1.8, h: 0.95, d: 1.8, color: '#86CC5D' },
    { x: -0.15, y: 4.4, z: -0.1, w: 1.05, h: 0.62, d: 1.05, color: '#A3D977' },
  ]);

  // 2: Aravalli Golden Amaltas (warm saffron-gold blossoms)
  const a2Trunk = buildVoxelGeometry([
    { x: 0, y: 0.95, z: 0, w: 0.5, h: 1.9, d: 0.5, color: '#7A4F32' },
    { x: 0.25, y: 1.95, z: -0.2, w: 0.3, h: 0.8, d: 0.3, color: '#7A4F32' },
  ]);
  const a2Crown = buildVoxelGeometry([
    { x: 0, y: 2.75, z: 0, w: 2.35, h: 1.15, d: 2.35, color: '#E6A73C' },
    { x: 0.78, y: 2.45, z: -0.4, w: 1.45, h: 0.9, d: 1.45, color: '#D68832' },
    { x: -0.75, y: 2.6, z: 0.45, w: 1.4, h: 0.9, d: 1.4, color: '#F59E0B' },
    { x: 0.05, y: 3.6, z: -0.05, w: 1.45, h: 0.88, d: 1.45, color: '#FCD34D' },
  ]);

  // 3: Pulivendula Tall Coconut Palm (graceful stepped leaning trunk + 6 fronds + coconuts)
  const a3Trunk = buildVoxelGeometry([
    { x: 0, y: 0.55, z: 0, w: 0.48, h: 1.1, d: 0.48, color: '#8A5636' },
    { x: 0.1, y: 1.55, z: 0.05, w: 0.4, h: 1.0, d: 0.4, color: '#96613F' },
    { x: 0.22, y: 2.5, z: 0.1, w: 0.34, h: 1.0, d: 0.34, color: '#8A5636' },
    { x: 0.32, y: 3.4, z: 0.14, w: 0.28, h: 0.9, d: 0.28, color: '#96613F' },
  ]);
  const palmBoxes: VoxelBox[] = [
    { x: 0.28, y: 3.82, z: 0.02, w: 0.42, h: 0.32, d: 0.42, color: '#5C3A21' },
  ];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const dx = Math.cos(a);
    const dz = Math.sin(a);
    palmBoxes.push(
      {
        x: 0.34 + dx * 0.85,
        y: 4.05,
        z: 0.14 + dz * 0.85,
        w: Math.abs(dx) > 0.5 ? 1.1 : 0.55,
        h: 0.22,
        d: Math.abs(dz) > 0.5 ? 1.1 : 0.55,
        color: '#6BB045',
      },
      {
        x: 0.34 + dx * 1.6,
        y: 3.72,
        z: 0.14 + dz * 1.6,
        w: Math.abs(dx) > 0.5 ? 0.95 : 0.45,
        h: 0.2,
        d: Math.abs(dz) > 0.5 ? 0.95 : 0.45,
        color: '#82C655',
      },
    );
  }
  const a3Crown = buildVoxelGeometry(palmBoxes);

  // 4: Royal Bougainvillea Pink/Magenta Flowering Tree
  const a4Trunk = buildVoxelGeometry([
    { x: 0, y: 0.85, z: 0, w: 0.46, h: 1.7, d: 0.46, color: '#6E4229' },
    { x: -0.26, y: 1.8, z: 0.18, w: 0.28, h: 0.85, d: 0.28, color: '#6E4229' },
  ]);
  const a4Crown = buildVoxelGeometry([
    { x: 0, y: 2.55, z: 0, w: 2.25, h: 1.15, d: 2.15, color: '#5D9B45' },
    { x: 0.72, y: 2.85, z: 0.45, w: 1.45, h: 1.0, d: 1.45, color: '#DB2777' },
    { x: -0.75, y: 2.75, z: -0.35, w: 1.38, h: 0.95, d: 1.35, color: '#EC4899' },
    { x: 0.05, y: 3.55, z: -0.08, w: 1.45, h: 0.92, d: 1.45, color: '#F472B6' },
  ]);

  // 5: Sunlit Silvery-Olive Explorer Grove Tree
  const a5Trunk = buildVoxelGeometry([
    { x: 0, y: 0.85, z: 0, w: 0.52, h: 1.7, d: 0.52, color: '#73533C' },
  ]);
  const a5Crown = buildVoxelGeometry([
    { x: 0, y: 2.35, z: 0, w: 2.1, h: 1.1, d: 2.05, color: '#6E9C4B' },
    { x: 0.65, y: 2.9, z: 0.35, w: 1.25, h: 0.95, d: 1.25, color: '#8BB962' },
    { x: -0.55, y: 3.1, z: -0.3, w: 1.15, h: 0.9, d: 1.15, color: '#9CC774' },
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
    ctx.fillStyle = '#DFC496';
    ctx.fillRect(0, 0, 256, 256);
    let seed = 13579;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    for (let i = 0; i < 1400; i++) {
      ctx.fillStyle =
        rand() > 0.5 ? 'rgba(255,251,235,0.14)' : 'rgba(146,64,14,0.11)';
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
    ctx.fillStyle = 'rgba(15, 23, 42, 0.30)';
    ctx.beginPath();
    ctx.roundRect(16, 24, 736, 208, 26);
    ctx.fill();

    ctx.strokeStyle = accent;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(16, 24, 736, 208, 26);
    ctx.stroke();

    ctx.fillStyle = '#FFFDF7';
    ctx.font = 'bold 60px "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(line1, 384, 102);

    ctx.fillStyle = accent;
    ctx.font = 'bold 31px "JetBrains Mono", monospace';
    ctx.fillText(line2, 384, 174);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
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
    let fontSize = 30;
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
    grad.addColorStop(0, 'rgba(30, 24, 48, 0.38)');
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
  const timeOfDay = useWorldStore((s) => s.timeOfDay);
  const activePadId = useWorldStore((s) => s.activePadId);
  const padProgress = useWorldStore((s) => s.padProgress);
  const pitSwapProgress = useWorldStore((s) => s.pitSwapProgress);
  const discoveredIds = useWorldStore((s) => s.discoveredIds);
  const openDrawer = useWorldStore((s) => s.openDrawer);
  const toggleVehicleType = useWorldStore((s) => s.toggleVehicleType);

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
  const tuftsRef = useRef<THREE.InstancedMesh>(null);
  const reedsRef = useRef<THREE.InstancedMesh>(null);
  const flowersRef = useRef<THREE.InstancedMesh>(null);
  const lampPolesRef = useRef<THREE.InstancedMesh>(null);
  const lampBulbsRef = useRef<THREE.InstancedMesh>(null);
  const bridgeLanternsRef = useRef<THREE.InstancedMesh>(null);
  const benchesRef = useRef<THREE.InstancedMesh>(null);

  const terrainBundle = useMemo(() => buildTerrainMeshBundle(), []);

  const { asphaltTex, trailTex, paverTex, boostTex, shadowTex } = useMemo(
    () => ({
      asphaltTex: createAsphaltTexture(),
      trailTex: createTrailTexture(),
      paverTex: createStonePaverTexture(),
      boostTex: createBoostChevronTexture(),
      shadowTex: createContactShadowTexture(),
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
      aravalliGeo: buildVoxelGeometry(ARAVALLI_MESAS),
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

  // Stepped rail barrier segments for F1 Overpass (positioned strictly ABOVE ground underpass headroom!)
  const overpassRailColliders = useMemo(() => {
    const segs: { x: number; y: number; z: number; hy: number; hx: number }[] = [];
    const span = F1_OVERPASS.flatHalfSpan + F1_OVERPASS.rampSpan;
    const step = 4.0;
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

  // Multi-archetype Trees, Boulders, Tapered Grass Tufts, Reeds, Wildflowers & Benches
  const {
    treeArchetypes,
    treesByType,
    allTrees,
    rockGeo,
    dashGeo,
    tuftGeo,
    reedGeo,
    flowerGeo,
    lampPoleGeo,
    lampBulbGeo,
    bridgeBulbGeo,
    benchGeo,
    rockData,
    tuftData,
    reedData,
    flowerData,
  } = useMemo(() => {
    const archetypes = buildTreeArchetypes();
    const rGeo = buildVoxelGeometry([
      { x: 0, y: 0.36, z: 0, w: 1.45, h: 0.78, d: 1.25, color: '#94A3B8' },
      { x: 0.25, y: 0.68, z: -0.1, w: 0.78, h: 0.45, d: 0.78, color: '#CBD5E1' },
    ]);
    const dGeo = buildVoxelGeometry([
      { x: 0, y: 0.032, z: 0, w: 0.34, h: 0.014, d: 1.85, color: '#F5F5F0' },
    ]);
    const tfGeo = buildTaperedGrassTuftGeo();
    const rdGeo = buildVoxelGeometry([
      { x: -0.12, y: 0.45, z: 0, w: 0.09, h: 0.9, d: 0.09, color: '#5A8B3C' },
      { x: 0.1, y: 0.56, z: 0.06, w: 0.09, h: 1.12, d: 0.09, color: '#72A84B' },
      { x: 0.1, y: 1.12, z: 0.06, w: 0.16, h: 0.28, d: 0.16, color: '#7C3F1D' },
      { x: -0.02, y: 0.35, z: -0.12, w: 0.08, h: 0.7, d: 0.08, color: '#86BE58' },
    ]);
    const flGeo = buildVoxelGeometry([
      { x: 0, y: 0.12, z: 0, w: 0.09, h: 0.24, d: 0.09, color: '#6E9F45' },
      { x: 0, y: 0.28, z: 0, w: 0.28, h: 0.14, d: 0.28, color: '#FFFFFF' },
    ]);
    const lpGeo = buildVoxelGeometry([
      { x: 0, y: 0.2, z: 0, w: 0.45, h: 0.4, d: 0.45, color: '#334155' },
      { x: 0, y: 2.2, z: 0, w: 0.24, h: 4.0, d: 0.24, color: '#1E293B' },
      { x: 0, y: 4.25, z: 0, w: 0.85, h: 0.2, d: 0.45, color: '#334155' },
    ]);
    const bnGeo = buildVoxelGeometry([
      { x: -0.82, y: 0.24, z: 0, w: 0.14, h: 0.48, d: 0.56, color: '#334155' },
      { x: 0.82, y: 0.24, z: 0, w: 0.14, h: 0.48, d: 0.56, color: '#334155' },
      { x: 0, y: 0.48, z: 0.04, w: 1.85, h: 0.12, d: 0.56, color: '#B45309' },
      { x: 0, y: 0.82, z: -0.24, w: 1.85, h: 0.36, d: 0.1, color: '#D97706' },
    ]);
    const lbGeo = new THREE.BoxGeometry(0.55, 0.16, 0.36);
    lbGeo.computeBoundingBox();
    lbGeo.computeBoundingSphere();
    const bbGeo = new THREE.BoxGeometry(0.38, 0.34, 0.38);
    bbGeo.computeBoundingBox();
    bbGeo.computeBoundingSphere();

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
    while (trees.length < 126 && attempts < 4500) {
      attempts++;
      const x = (rand() - 0.5) * 212;
      const z = (rand() - 0.5) * 204;
      if (isOnObstacleExclusion(x, z)) continue;
      if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < 5.0)) continue;
      const y = getTerrainHeight(x, z);
      if (y < -0.05) continue;

      let typeIdx = 2;
      const r = rand();
      if (z > 38) {
        typeIdx = r > 0.48 ? 4 : r > 0.2 ? 0 : 1; // Palms + Gulmohar + Bougainvillea south
      } else if (z < -34) {
        typeIdx = r > 0.62 ? 3 : r > 0.38 ? 0 : r > 0.18 ? 1 : 5;
      } else {
        typeIdx = r < 0.2 ? 0 : r < 0.38 ? 1 : r < 0.64 ? 2 : r < 0.84 ? 3 : 5;
      }

      const inst: TreeInstance = {
        x,
        y,
        z,
        scale: 0.85 + rand() * 0.45,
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
    while (rocks.length < 46 && attempts < 2200) {
      attempts++;
      const x = (rand() - 0.5) * 210;
      const z = (rand() - 0.5) * 202;
      if (isOnObstacleExclusion(x, z)) continue;
      const y = getTerrainHeight(x, z);
      if (y < -0.06) continue;
      if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < 3.6)) continue;
      if (rocks.some((r) => Math.hypot(r.x - x, r.z - z) < 4.5)) continue;
      rocks.push({
        x,
        y,
        z,
        scale: 0.78 + rand() * 0.65,
        rot: rand() * Math.PI * 2,
      });
    }

    const tufts: { x: number; y: number; z: number; scale: number; rot: number }[] = [];
    for (const tr of trees) {
      for (let k = 0; k < 5; k++) {
        const a = rand() * Math.PI * 2;
        const rad = 0.8 + rand() * 2.1;
        const gx = tr.x + Math.cos(a) * rad;
        const gz = tr.z + Math.sin(a) * rad;
        if (isFlatPavedArea(gx, gz) || signedDistanceToWater(gx, gz) < 0.2) continue;
        const gy = getTerrainHeight(gx, gz);
        if (gy < -0.14) continue;
        tufts.push({
          x: gx,
          y: gy,
          z: gz,
          scale: 0.8 + rand() * 0.65,
          rot: rand() * Math.PI * 2,
        });
      }
    }
    attempts = 0;
    while (tufts.length < 1350 && attempts < 5600) {
      attempts++;
      const x = (rand() - 0.5) * 214;
      const z = (rand() - 0.5) * 206;
      if (!isPointInsideSilhouette(x, z, 3.0)) continue;
      if (isFlatPavedArea(x, z) || distanceToTrail(x, z) < 1.2 || isOnBridge(x, z)) continue;
      if (signedDistanceToWater(x, z) < 0.4) continue;
      const y = getTerrainHeight(x, z);
      if (y < -0.14) continue;
      tufts.push({
        x,
        y,
        z,
        scale: 0.72 + rand() * 0.72,
        rot: rand() * Math.PI * 2,
      });
    }

    const reeds: { x: number; y: number; z: number; scale: number; rot: number }[] = [];
    attempts = 0;
    while (reeds.length < 220 && attempts < 4500) {
      attempts++;
      const x = (rand() - 0.5) * 212;
      const z = (rand() - 0.5) * 206;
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
    while (flowers.length < 220 && attempts < 2800) {
      attempts++;
      const x = (rand() - 0.5) * 210;
      const z = (rand() - 0.5) * 202;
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

    return {
      treeArchetypes: archetypes,
      treesByType: byType,
      allTrees: trees,
      rockGeo: rGeo,
      dashGeo: dGeo,
      tuftGeo: tfGeo,
      reedGeo: rdGeo,
      flowerGeo: flGeo,
      lampPoleGeo: lpGeo,
      lampBulbGeo: lbGeo,
      bridgeBulbGeo: bbGeo,
      benchGeo: bnGeo,
      rockData: rocks,
      tuftData: tufts,
      reedData: reeds,
      flowerData: flowers,
    };
  }, []);

  const floorDecals = useMemo(
    () => [
      {
        pos: [2, 0.04, 65.5] as [number, number, number],
        size: [7.8, 2.5] as [number, number],
        tex: createFloorTypographyTexture('VIJAY REDDY', 'NH-44 GRAND CIRCUIT  ·  WASD + SHIFT', '#FACC15'),
      },
      {
        pos: [2, 0.04, 33] as [number, number, number],
        size: [7.2, 2.4] as [number, number],
        tex: createFloorTypographyTexture('F1 PIT LANE', 'SWAP VEHICLE  →  |  SPEED TRAP ↑', '#E10600'),
      },
      {
        pos: [56, 0.04, 24] as [number, number, number],
        size: [8.4, 2.5] as [number, number],
        tex: createFloorTypographyTexture('BOWLING & DOMINOES', 'SANCTUARY PLAYGROUND', '#FB7185'),
      },
      {
        pos: [34, 0.04, -5.5] as [number, number, number],
        size: [8.4, 2.4] as [number, number],
        tex: createFloorTypographyTexture('JOURNEY TIMELINE', 'PULIVENDULA  →  NEEMRANA', '#38BDF8'),
      },
      {
        pos: [24, 0.04, -58] as [number, number, number],
        size: [8.6, 2.5] as [number, number],
        tex: createFloorTypographyTexture('NIIT UNIVERSITY', 'NEEMRANA · CAMPUS FINALE', '#4ADE80'),
      },
      {
        pos: [-64, 0.04, -14.5] as [number, number, number],
        size: [8.0, 2.4] as [number, number],
        tex: createFloorTypographyTexture('NEURAL PULSE', 'INTERACTIVE GENAI MATRIX', '#F59E0B'),
      },
    ],
    [],
  );

  const overheadSigns = useMemo(
    () => [
      {
        pos: [2, 0, 12] as [number, number, number],
        tex: createHighwayGantryTexture('F1 OVERPASS ↖ · TIMELINE BLVD ↗'),
      },
      {
        pos: [20, 0, -48] as [number, number, number],
        tex: createHighwayGantryTexture('NIIT NEEMRANA ↑ · VOLLEYBALL ARENA →'),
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
        dummy.scale.setScalar(t.scale * 2.8);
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

    if (tuftsRef.current) {
      tuftData.forEach((tf, idx) => {
        dummy.position.set(tf.x, tf.y - 0.02, tf.z);
        dummy.rotation.set(0, tf.rot, 0);
        dummy.scale.setScalar(tf.scale);
        dummy.updateMatrix();
        tuftsRef.current!.setMatrixAt(idx, dummy.matrix);
      });
      tuftsRef.current.instanceMatrix.needsUpdate = true;
      tuftsRef.current.computeBoundingSphere();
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
    tuftData,
    reedData,
    flowerData,
    bridgeLanternWorldPositions,
  ]);

  useEffect(() => {
    return () => {
      terrainBundle.geometry.dispose();
      terrainBundle.depthTexture.dispose();
      roadGeos.forEach((g) => g.dispose());
      trailGeos.forEach((g) => g.dispose());
      curbGeo.dispose();
      kerbGeo.dispose();
      bridgeBundles.forEach((b) => {
        b.deckVisualGeo.dispose();
        b.structureGeo.dispose();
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
      tuftGeo.dispose();
      reedGeo.dispose();
      flowerGeo.dispose();
      lampPoleGeo.dispose();
      lampBulbGeo.dispose();
      bridgeBulbGeo.dispose();
      benchGeo.dispose();
      asphaltTex.dispose();
      trailTex.dispose();
      paverTex.dispose();
      boostTex.dispose();
      shadowTex.dispose();
      floorDecals.forEach((d) => d.tex.dispose());
      overheadSigns.forEach((o) => o.tex.dispose());
      mileTextures.forEach((m) => m.dispose());
      padAssets.forEach((p) => {
        p.labelTex.dispose();
        p.gridTex.dispose();
      });
    };
  }, [
    terrainBundle,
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
    tuftGeo,
    reedGeo,
    flowerGeo,
    lampPoleGeo,
    lampBulbGeo,
    bridgeBulbGeo,
    benchGeo,
    asphaltTex,
    trailTex,
    paverTex,
    boostTex,
    shadowTex,
    floorDecals,
    overheadSigns,
    mileTextures,
    padAssets,
  ]);

  const lampsLit = timeOfDay === 'night' || timeOfDay === 'sunset';

  return (
    <group>
      {/* 1. Continuous 240x240 Multi-Biome Terrain Trimesh + Deep Outer Sea Safety Boundary */}
      <RigidBody type="fixed" colliders={false} friction={0} restitution={0.05}>
        <TrimeshCollider
          args={[terrainBundle.trimeshPositions, terrainBundle.trimeshIndices]}
          friction={0}
          restitution={0.05}
        />
        <CuboidCollider args={[150, 1, 150]} position={[0, -3.5, 0]} />
        <CuboidCollider args={[124, 4, 2]} position={[0, 1, 118]} />
        <CuboidCollider args={[124, 4, 2]} position={[0, 1, -118]} />
        <CuboidCollider args={[2, 4, 124]} position={[118, 1, 0]} />
        <CuboidCollider args={[2, 4, 124]} position={[-118, 1, 0]} />
      </RigidBody>

      {/* 2. Solid Static Colliders 1:1 with Visual Obstacles */}
      <RigidBody type="fixed" colliders={false} userData={STATIC_OBSTACLE_USER_DATA}>
        {allTrees.map((t, idx) => (
          <CylinderCollider
            key={`tc-${idx}`}
            args={[1.4 * t.scale, 0.36 * t.scale]}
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
        {ARAVALLI_MESAS.map((am, idx) => (
          <CuboidCollider
            key={`am-${idx}`}
            args={[am.w * 0.5, am.h * 0.5, am.d * 0.5]}
            position={[am.x, am.y, am.z]}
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

      {/* 3. Sculpted Multi-Biome Organic Terrain Mesh & Aravalli Mesas */}
      <mesh geometry={terrainBundle.geometry} receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.94} metalness={0.02} />
      </mesh>
      <mesh geometry={aravalliGeo} material={MATTE_VOXEL_MATERIAL} castShadow receiveShadow />

      {/* 4. Translucent Stylized Depth-Graded Water System + Drifting Boat + Leaves */}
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
            material={MATTE_VOXEL_MATERIAL}
            castShadow
            receiveShadow
          />
        </group>
      ))}

      {/* 5B. Grand Elevated F1 Overpass Flyover [-44, -34] passing above Underpass */}
      <group position={[F1_OVERPASS.x, 0, F1_OVERPASS.z]}>
        <RigidBody type="fixed" colliders={false} friction={0} restitution={0.05}>
          <TrimeshCollider
            args={[overpassBundle.trimeshPositions, overpassBundle.trimeshIndices]}
            friction={0}
            restitution={0.05}
          />
        </RigidBody>
        {/* Guardrails placed strictly along elevated deck margins leaving clear 3.2m headroom below */}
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
          material={MATTE_VOXEL_MATERIAL}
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

      {/* 6. Asphalt Road Ribbons, Sandstone Park Trails, Curbs & Red/White Apex Kerbs */}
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
      <mesh geometry={curbGeo} material={MATTE_VOXEL_MATERIAL} receiveShadow />
      <mesh geometry={kerbGeo} material={MATTE_VOXEL_MATERIAL} receiveShadow />

      {/* Dedicated Stone Pull-Off Bays */}
      {PULL_OFF_BAYS.map((b) => (
        <group key={b.id}>
          <mesh
            position={[b.x, 0.016, b.z]}
            rotation={[-Math.PI / 2, 0, 0]}
            receiveShadow
          >
            <planeGeometry args={[b.w + 0.5, b.d + 0.5]} />
            <meshStandardMaterial color="#CBD5E1" roughness={0.85} />
          </mesh>
          <mesh
            position={[b.x, 0.024, b.z]}
            rotation={[-Math.PI / 2, 0, 0]}
            receiveShadow
          >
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
        args={[dashGeo, MATTE_VOXEL_MATERIAL, dashes.length]}
        receiveShadow
        frustumCulled={false}
      />
      <instancedMesh
        ref={treeShadowsRef}
        args={[undefined, undefined, allTrees.length]}
        frustumCulled={false}
      >
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={shadowTex} transparent depthWrite={false} opacity={0.54} />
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
              args={[arch.trunkGeo, MATTE_VOXEL_MATERIAL, count]}
              castShadow
              receiveShadow
              frustumCulled={false}
            />
            <instancedMesh
              ref={(el) => {
                treeCrownRefs.current[typeIdx] = el;
              }}
              args={[arch.crownGeo, MATTE_VOXEL_MATERIAL, count]}
              castShadow
              receiveShadow
              frustumCulled={false}
            />
          </group>
        );
      })}

      <instancedMesh
        ref={rocksRef}
        args={[rockGeo, MATTE_VOXEL_MATERIAL, rockData.length]}
        castShadow
        receiveShadow
        frustumCulled={false}
      />
      <instancedMesh
        ref={tuftsRef}
        args={[tuftGeo, undefined, tuftData.length]}
        receiveShadow
        frustumCulled={false}
      >
        <meshStandardMaterial vertexColors roughness={0.88} metalness={0.02} side={THREE.DoubleSide} />
      </instancedMesh>
      <instancedMesh
        ref={reedsRef}
        args={[reedGeo, MATTE_VOXEL_MATERIAL, reedData.length]}
        castShadow
        frustumCulled={false}
      />
      <instancedMesh
        ref={flowersRef}
        args={[flowerGeo, MATTE_VOXEL_MATERIAL, flowerData.length]}
        receiveShadow
        frustumCulled={false}
      />
      <instancedMesh
        ref={lampPolesRef}
        args={[lampPoleGeo, MATTE_VOXEL_MATERIAL, STREETLIGHT_POSITIONS.length]}
        castShadow
        receiveShadow
        frustumCulled={false}
      />
      <instancedMesh
        ref={lampBulbsRef}
        args={[lampBulbGeo, undefined, STREETLIGHT_POSITIONS.length]}
        frustumCulled={false}
      >
        <meshStandardMaterial
          color="#FEF08A"
          emissive="#FBBF24"
          emissiveIntensity={lampsLit ? (timeOfDay === 'night' ? 3.0 : 1.7) : 0.45}
        />
      </instancedMesh>
      <instancedMesh
        ref={benchesRef}
        args={[benchGeo, MATTE_VOXEL_MATERIAL, BENCH_POSITIONS.length]}
        castShadow
        receiveShadow
        frustumCulled={false}
      />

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
              opacity={timeOfDay === 'night' ? 0.24 : 0.12}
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
          <mesh geometry={gantryGeo} material={MATTE_VOXEL_MATERIAL} castShadow />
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
