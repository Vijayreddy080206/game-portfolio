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
  buildVoxelGeometry,
  MATTE_VOXEL_MATERIAL,
  type VoxelBox,
} from '../engine/voxelBuilder';
import {
  BOWLING_CENTER,
  DOMINO_CENTER,
  LANDMARKS,
  PIT_SWAP_COORDS,
  VOLLEYBALL_CENTER,
} from '../data/journeyData';
import {
  BOOST_STRIPS,
  BRIDGES,
  PULL_OFF_BAYS,
  ROUNDABOUT_CENTER,
  ROUNDABOUT_INNER_R,
  ROUNDABOUT_OUTER_R,
  SAMPLED_NETWORK,
  STUNT_RAMPS,
  distanceToRoad,
  distanceToTrail,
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
  buildRibbonGeometry,
} from './roadBuilder';
import { WaterSystem } from './WaterSystem';
import { useWorldStore } from '../store/useWorldStore';
import { soundEngine } from '../engine/SoundEngine';

const STATIC_OBSTACLE_USER_DATA = { isStaticObstacle: true };

const STREETLIGHT_POSITIONS: [number, number, number][] = [
  [-5.4, 0, 56],
  [5.4, 0, 56],
  [-5.6, 0, 17],
  [5.6, 0, -10.5],
  [-45, 0, 49],
  [44, 0, 46],
  [-42, 0, -49],
  [47, 0, -39],
  [-45, 0, 19],
  [45, 0, 18],
  [-5.6, 0, -49],
  [5.6, 0, -49],
];

const MILE_MARKERS: { pos: [number, number]; label: string; km: string }[] = [
  { pos: [5.6, 61], label: 'PULIVENDULA', km: '0 KM' },
  { pos: [-57.5, 10], label: 'HYDERABAD', km: '380 KM' },
  { pos: [57.5, -18], label: 'NAGPUR', km: '880 KM' },
  { pos: [6.0, -47], label: 'NEEMRANA', km: '1850 KM' },
];

function isOnObstacleExclusion(x: number, z: number): boolean {
  if (!isPointInsideSilhouette(x, z, 5.2)) return true;
  if (distanceToRoad(x, z) < 3.4) return true;
  if (distanceToTrail(x, z) < 2.2) return true;
  if (signedDistanceToWater(x, z) < 3.4) return true;
  if (isOnBridge(x, z)) return true;

  for (const b of PULL_OFF_BAYS) {
    if (
      Math.abs(x - b.x) < b.w * 0.5 + 3.2 &&
      Math.abs(z - b.z) < b.d * 0.5 + 3.2
    ) {
      return true;
    }
  }

  if (Math.hypot(x - ROUNDABOUT_CENTER[0], z - ROUNDABOUT_CENTER[1]) < 15.5) return true;
  if (Math.abs(x) < 16 && z > 52 && z < 78) return true;
  if (Math.abs(x) < 14 && z > 15 && z < 50) return true;
  if (x > -20 && x < 34 && z < -46 && z > -86) return true;
  if (Math.abs(x - VOLLEYBALL_CENTER[0]) < 13 && Math.abs(z - VOLLEYBALL_CENTER[1]) < 10) {
    return true;
  }
  if (z < -71) return true;
  if (Math.abs(x - BOWLING_CENTER[0]) < 12 && Math.abs(z - BOWLING_CENTER[1]) < 8.5) {
    return true;
  }
  if (Math.abs(x - DOMINO_CENTER[0]) < 12 && Math.abs(z - DOMINO_CENTER[1]) < 8.0) {
    return true;
  }

  for (const r of STUNT_RAMPS) {
    if (Math.hypot(x - r.x, z - r.z) < 6.5) return true;
  }
  for (const bs of BOOST_STRIPS) {
    if (Math.hypot(x - bs.x, z - bs.z) < 5.0) return true;
  }

  // Strict 7.8u clear buffer around billboards, buildings & trigger bays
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
  for (const mm of MILE_MARKERS) {
    if (Math.hypot(x - mm.pos[0], z - mm.pos[1]) < 3.5) return true;
  }
  return false;
}

/** Multi-blade tapered grass tuft BufferGeometry (crisp triangular clusters) */
function buildTaperedGrassTuftGeo(): THREE.BufferGeometry {
  const blades = [
    { ox: 0, oz: 0, rot: 0.1, h: 0.44, tiltX: 0.12, tiltZ: 0.05 },
    { ox: -0.14, oz: 0.08, rot: 1.2, h: 0.36, tiltX: -0.14, tiltZ: 0.12 },
    { ox: 0.15, oz: -0.06, rot: 2.3, h: 0.38, tiltX: 0.1, tiltZ: -0.14 },
    { ox: -0.05, oz: -0.14, rot: 3.4, h: 0.32, tiltX: -0.1, tiltZ: -0.12 },
  ];
  const pos: number[] = [];
  const col: number[] = [];
  const cBase = new THREE.Color('#5C8D3A');
  const cTip = new THREE.Color('#A7D76B');

  for (const b of blades) {
    const hw = 0.09;
    const cos = Math.cos(b.rot);
    const sin = Math.sin(b.rot);
    // Two crossed quads tapered to sharp tip (triangles)
    const p1x = b.ox - cos * hw;
    const p1z = b.oz - sin * hw;
    const p2x = b.ox + cos * hw;
    const p2z = b.oz + sin * hw;
    const tx = b.ox + b.tiltX;
    const tz = b.oz + b.tiltZ;

    // Front + Back faces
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
  return geo;
}

/** Lush multi-cluster stylized trees (4 Indian biome archetypes, no basic 2-cube trees!) */
function buildTreeArchetypes(): {
  trunkGeo: THREE.BufferGeometry;
  crownGeo: THREE.BufferGeometry;
}[] {
  // 0: Deccan Flame-of-the-Forest (Coral/Terracotta layered canopy + angled limbs)
  const a0Trunk = buildVoxelGeometry([
    { x: 0, y: 0.9, z: 0, w: 0.52, h: 1.8, d: 0.52, color: '#6E4229' },
    { x: 0.25, y: 2.0, z: 0.1, w: 0.34, h: 0.95, d: 0.34, color: '#6E4229' },
    { x: -0.35, y: 1.8, z: -0.15, w: 0.3, h: 0.75, d: 0.3, color: '#6E4229' },
  ]);
  const a0Crown = buildVoxelGeometry([
    { x: 0.1, y: 2.85, z: 0.05, w: 2.4, h: 1.25, d: 2.3, color: '#E87A64' },
    { x: -0.85, y: 2.55, z: -0.45, w: 1.55, h: 1.05, d: 1.5, color: '#D95F4B' },
    { x: 0.85, y: 2.65, z: 0.55, w: 1.45, h: 0.95, d: 1.45, color: '#F29F74' },
    { x: 0.05, y: 3.7, z: -0.1, w: 1.6, h: 0.95, d: 1.55, color: '#F7B28B' },
    { x: -0.2, y: 4.3, z: 0.15, w: 0.95, h: 0.65, d: 0.95, color: '#FFC6A3' },
  ]);

  // 1: Sunlit Neem / Sage Meadow Canopy (broad layered green dome)
  const a1Trunk = buildVoxelGeometry([
    { x: 0, y: 1.0, z: 0, w: 0.58, h: 2.0, d: 0.58, color: '#78482B' },
    { x: -0.42, y: 2.0, z: 0.2, w: 0.32, h: 0.85, d: 0.32, color: '#78482B' },
    { x: 0.4, y: 2.05, z: -0.25, w: 0.32, h: 0.85, d: 0.32, color: '#78482B' },
  ]);
  const a1Crown = buildVoxelGeometry([
    { x: 0, y: 2.8, z: 0, w: 2.6, h: 1.25, d: 2.5, color: '#74AE4F' },
    { x: -0.95, y: 2.55, z: 0.45, w: 1.55, h: 1.0, d: 1.55, color: '#5F9942' },
    { x: 0.9, y: 2.6, z: -0.5, w: 1.5, h: 1.0, d: 1.5, color: '#8CC45B' },
    { x: 0.1, y: 3.7, z: 0.1, w: 1.75, h: 0.95, d: 1.75, color: '#8CC45B' },
    { x: -0.15, y: 4.35, z: -0.1, w: 1.05, h: 0.62, d: 1.05, color: '#A3D977' },
  ]);

  // 2: Aravalli Golden Amaltas (warm saffron-gold blossoms)
  const a2Trunk = buildVoxelGeometry([
    { x: 0, y: 0.95, z: 0, w: 0.5, h: 1.9, d: 0.5, color: '#7A4F32' },
    { x: 0.25, y: 1.95, z: -0.2, w: 0.3, h: 0.8, d: 0.3, color: '#7A4F32' },
  ]);
  const a2Crown = buildVoxelGeometry([
    { x: 0, y: 2.75, z: 0, w: 2.35, h: 1.15, d: 2.35, color: '#E6A73C' },
    { x: 0.78, y: 2.45, z: -0.4, w: 1.45, h: 0.9, d: 1.45, color: '#D68832' },
    { x: -0.75, y: 2.6, z: 0.45, w: 1.4, h: 0.9, d: 1.4, color: '#F2C15A' },
    { x: 0.05, y: 3.6, z: -0.05, w: 1.45, h: 0.88, d: 1.45, color: '#F7D070' },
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

  return [
    { trunkGeo: a0Trunk, crownGeo: a0Crown },
    { trunkGeo: a1Trunk, crownGeo: a1Crown },
    { trunkGeo: a2Trunk, crownGeo: a2Crown },
    { trunkGeo: a3Trunk, crownGeo: a3Crown },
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
    ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
    ctx.beginPath();
    ctx.roundRect(16, 24, 736, 208, 26);
    ctx.fill();

    ctx.strokeStyle = accent;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(16, 24, 736, 208, 26);
    ctx.stroke();

    ctx.fillStyle = '#FFFDF7';
    ctx.font = 'bold 64px "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(line1, 384, 102);

    ctx.fillStyle = accent;
    ctx.font = 'bold 34px "JetBrains Mono", monospace';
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
    let fontSize = 32;
    ctx.font = `bold ${fontSize}px "Space Grotesk", sans-serif`;
    while (ctx.measureText(text).width > 472 && fontSize > 18) {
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

    // Fine glowing geometric floor grid inside pad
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

    // Center diamond reticle + bright outer border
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
    grad.addColorStop(0, 'rgba(30, 24, 48, 0.40)');
    grad.addColorStop(0.65, 'rgba(30, 24, 48, 0.16)');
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

  const treeTrunkRefs = useRef<(THREE.InstancedMesh | null)[]>([null, null, null, null]);
  const treeCrownRefs = useRef<(THREE.InstancedMesh | null)[]>([null, null, null, null]);
  const treeShadowsRef = useRef<THREE.InstancedMesh>(null);
  const rocksRef = useRef<THREE.InstancedMesh>(null);
  const dashesRef = useRef<THREE.InstancedMesh>(null);
  const tuftsRef = useRef<THREE.InstancedMesh>(null);
  const reedsRef = useRef<THREE.InstancedMesh>(null);
  const flowersRef = useRef<THREE.InstancedMesh>(null);
  const lampPolesRef = useRef<THREE.InstancedMesh>(null);
  const lampBulbsRef = useRef<THREE.InstancedMesh>(null);
  const bridgeLanternsRef = useRef<THREE.InstancedMesh>(null);
  const flagsRef = useRef<THREE.Group>(null);

  const terrainBundle = useMemo(() => buildTerrainMeshBundle(), []);

  const { asphaltTex, paverTex, boostTex, shadowTex } = useMemo(
    () => ({
      asphaltTex: createAsphaltTexture(),
      paverTex: createStonePaverTexture(),
      boostTex: createBoostChevronTexture(),
      shadowTex: createContactShadowTexture(),
    }),
    [],
  );

  const {
    roadGeos,
    curbGeo,
    kerbGeo,
    dashes,
    bridgeBundles,
    aravalliGeo,
    roundaboutCenterGeo,
    gantryGeo,
  } = useMemo(() => {
    const rGeos = SAMPLED_NETWORK.curves.map((c) =>
      buildRibbonGeometry(c.pts, c.width, 0.022, 0.08, true),
    );
    const { curbGeo: cGeo, kerbGeo: kGeo, dashes: dList } = buildCurbsAndKerbs();
    const bBundles = BRIDGES.map((b) => buildBridgeMeshBundle(b));

    const arBoxes: VoxelBox[] = [
      { x: -58, y: 2.2, z: -77, w: 28, h: 4.4, d: 9, color: '#C98252' },
      { x: -58, y: 5.2, z: -79, w: 18, h: 3.2, d: 6, color: '#B46D42' },
      { x: -58, y: 7.4, z: -80, w: 9, h: 2.2, d: 4.5, color: '#D69868' },
      { x: -32, y: 1.8, z: -79, w: 22, h: 3.6, d: 8, color: '#C98252' },
      { x: -32, y: 4.2, z: -80, w: 12, h: 2.6, d: 5, color: '#B46D42' },
      { x: 58, y: 2.2, z: -77, w: 26, h: 4.4, d: 9, color: '#C98252' },
      { x: 60, y: 5.2, z: -79, w: 16, h: 3.2, d: 6, color: '#B46D42' },
      { x: 62, y: 7.5, z: -80, w: 8, h: 2.4, d: 4.5, color: '#D69868' },
    ];

    const rbBoxes: VoxelBox[] = [
      { x: 0, y: 0.15, z: 0, w: 7.4, h: 0.3, d: 7.4, color: '#7EAC50' },
      { x: 0, y: 0.45, z: 0, w: 4.2, h: 0.45, d: 4.2, color: '#D8DCE3' },
      { x: 0, y: 0.9, z: 0, w: 2.2, h: 0.6, d: 2.2, color: '#DC0000' },
    ];

    const gnBoxes: VoxelBox[] = [
      { x: -5.2, y: 2.4, z: 0, w: 0.45, h: 4.8, d: 0.45, color: '#334155' },
      { x: 5.2, y: 2.4, z: 0, w: 0.45, h: 4.8, d: 0.45, color: '#334155' },
      { x: 0, y: 4.65, z: 0, w: 11.0, h: 0.45, d: 0.45, color: '#334155' },
      { x: 0, y: 4.65, z: 0, w: 7.6, h: 1.55, d: 0.55, color: '#064E3B' },
    ];

    return {
      roadGeos: rGeos,
      curbGeo: cGeo,
      kerbGeo: kGeo,
      dashes: dList,
      bridgeBundles: bBundles,
      aravalliGeo: buildVoxelGeometry(arBoxes),
      roundaboutCenterGeo: buildVoxelGeometry(rbBoxes),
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
    return out;
  }, [bridgeBundles]);

  // Multi-archetype Trees, Boulders, Tapered Grass Tufts, Reeds & Wildflowers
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
      { x: 0, y: 0.28, z: 0, w: 0.26, h: 0.12, d: 0.26, color: '#FFFFFF' },
    ]);
    const lpGeo = buildVoxelGeometry([
      { x: 0, y: 0.2, z: 0, w: 0.45, h: 0.4, d: 0.45, color: '#334155' },
      { x: 0, y: 2.2, z: 0, w: 0.24, h: 4.0, d: 0.24, color: '#1E293B' },
      { x: 0, y: 4.25, z: 0, w: 0.85, h: 0.2, d: 0.45, color: '#334155' },
    ]);
    const lbGeo = new THREE.BoxGeometry(0.55, 0.16, 0.36);
    const bbGeo = new THREE.BoxGeometry(0.38, 0.34, 0.38);

    const trees: TreeInstance[] = [];
    const byType: [TreeInstance[], TreeInstance[], TreeInstance[], TreeInstance[]] = [
      [],
      [],
      [],
      [],
    ];

    let seed = 420802;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    let attempts = 0;
    while (trees.length < 76 && attempts < 2600) {
      attempts++;
      const x = (rand() - 0.5) * 168;
      const z = (rand() - 0.5) * 168;
      if (isOnObstacleExclusion(x, z)) continue;
      if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < 5.2)) continue;
      const y = getTerrainHeight(x, z);
      if (y < -0.05) continue;

      let typeIdx = 1;
      if (z > 34) {
        typeIdx = rand() > 0.38 ? 3 : 0; // Palms + Flame trees in Pulivendula South
      } else if (z < -30) {
        typeIdx = rand() > 0.55 ? 2 : rand() > 0.35 ? 0 : 1; // Golden Aravalli + Coral + Sage
      } else {
        const r = rand();
        typeIdx = r < 0.32 ? 0 : r < 0.72 ? 1 : 2;
      }

      const inst: TreeInstance = {
        x,
        y,
        z,
        scale: 0.85 + rand() * 0.44,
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
    while (rocks.length < 30 && attempts < 1400) {
      attempts++;
      const x = (rand() - 0.5) * 168;
      const z = (rand() - 0.5) * 168;
      if (isOnObstacleExclusion(x, z)) continue;
      const y = getTerrainHeight(x, z);
      if (y < -0.06) continue;
      if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < 3.5)) continue;
      if (rocks.some((r) => Math.hypot(r.x - x, r.z - z) < 4.4)) continue;
      rocks.push({
        x,
        y,
        z,
        scale: 0.78 + rand() * 0.65,
        rot: rand() * Math.PI * 2,
      });
    }

    // Lush Grass Blade Tufts anchored across terrain heightfield (concentrated on banks/meadows/trees)
    const tufts: { x: number; y: number; z: number; scale: number; rot: number }[] = [];
    // Cluster grass tufts around tree bases first!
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
    while (tufts.length < 850 && attempts < 3600) {
      attempts++;
      const x = (rand() - 0.5) * 172;
      const z = (rand() - 0.5) * 172;
      if (!isPointInsideSilhouette(x, z, 3.0)) continue;
      if (isFlatPavedArea(x, z) || distanceToTrail(x, z) < 1.2 || isOnBridge(x, z)) continue;
      if (signedDistanceToWater(x, z) < 0.4) continue;
      const y = getTerrainHeight(x, z);
      if (y < -0.14) continue;
      tufts.push({
        x,
        y,
        z,
        scale: 0.72 + rand() * 0.7,
        rot: rand() * Math.PI * 2,
      });
    }

    // Riverbank & Lagoon Cattail Reeds hugging waterlines cleanly (visual ambiance, drive-through soft foliage!)
    const reeds: { x: number; y: number; z: number; scale: number; rot: number }[] = [];
    attempts = 0;
    while (reeds.length < 150 && attempts < 3000) {
      attempts++;
      const x = (rand() - 0.5) * 172;
      const z = (rand() - 0.5) * 172;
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

    // Wildflowers across meadows & around trails/trees
    const flowers: { x: number; y: number; z: number; color: string }[] = [];
    const flowerPalette = ['#FDE047', '#FB7185', '#FFFBEB', '#60A5FA', '#FB923C'];
    attempts = 0;
    while (flowers.length < 130 && attempts < 1800) {
      attempts++;
      const x = (rand() - 0.5) * 168;
      const z = (rand() - 0.5) * 168;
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
      rockData: rocks,
      tuftData: tufts,
      reedData: reeds,
      flowerData: flowers,
    };
  }, []);

  const floorDecals = useMemo(
    () => [
      {
        pos: [0, 0.04, 60.5] as [number, number, number],
        size: [7.6, 2.55] as [number, number],
        tex: createFloorTypographyTexture('VIJAY REDDY', 'DRIVE TO EXPLORE ↑  ·  WASD + SHIFT', '#FACC15'),
      },
      {
        pos: [0, 0.04, 28.5] as [number, number, number],
        size: [7.2, 2.4] as [number, number],
        tex: createFloorTypographyTexture('F1 PIT LANE', 'PROJECTS LOOP  →', '#E10600'),
      },
      {
        pos: [26, 0.04, 32.5] as [number, number, number],
        size: [8.4, 2.6] as [number, number],
        tex: createFloorTypographyTexture('BOWLING & DOMINOES', 'PLAYGROUND PLAZA', '#FB7185'),
      },
      {
        pos: [0, 0.04, -52.5] as [number, number, number],
        size: [8.8, 2.5] as [number, number],
        tex: createFloorTypographyTexture('NIIT UNIVERSITY', 'NEEMRANA · CAMPUS FINALE', '#4ADE80'),
      },
    ],
    [],
  );

  const overheadSigns = useMemo(
    () => [
      {
        pos: [0, 0, 35] as [number, number, number],
        tex: createHighwayGantryTexture('NH-44 NORTH ↑ · GRAND CABLE BRIDGE'),
      },
      {
        pos: [0, 0, -45.5] as [number, number, number],
        tex: createHighwayGantryTexture('NIIT NEEMRANA ↑ · VOLLEYBALL →'),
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

    // Populate the 4 rich stylized tree archetypes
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
    });

    if (treeShadowsRef.current) {
      allTrees.forEach((t, idx) => {
        dummy.position.set(t.x, t.y + 0.02, t.z);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.scale.setScalar(t.scale * 2.8);
        dummy.updateMatrix();
        treeShadowsRef.current!.setMatrixAt(idx, dummy.matrix);
      });
      treeShadowsRef.current.instanceMatrix.needsUpdate = true;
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
      curbGeo.dispose();
      kerbGeo.dispose();
      bridgeBundles.forEach((b) => {
        b.deckVisualGeo.dispose();
        b.structureGeo.dispose();
      });
      aravalliGeo.dispose();
      roundaboutCenterGeo.dispose();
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
      asphaltTex.dispose();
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
    curbGeo,
    kerbGeo,
    bridgeBundles,
    aravalliGeo,
    roundaboutCenterGeo,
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
    asphaltTex,
    paverTex,
    boostTex,
    shadowTex,
    floorDecals,
    overheadSigns,
    mileTextures,
    padAssets,
  ]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (flagsRef.current) {
      flagsRef.current.children.forEach((f, idx) => {
        f.rotation.y = Math.sin(t * 3.4 + idx) * 0.18;
      });
    }
  });

  const lampsLit = timeOfDay === 'night' || timeOfDay === 'sunset';

  return (
    <group>
      {/* 1. Continuous Displaced Multi-Biome Terrain Trimesh + Deep Outer Sea Safety Boundary */}
      <RigidBody type="fixed" colliders={false} friction={0} restitution={0.05}>
        <TrimeshCollider
          args={[terrainBundle.trimeshPositions, terrainBundle.trimeshIndices]}
          friction={0}
          restitution={0.05}
        />
        {/* Deep safety catch below ocean seabed */}
        <CuboidCollider args={[130, 1, 130]} position={[0, -3.5, 0]} />
        {/* Gentle outer deep-water perimeter so players can even splash off beaches without leaving the map */}
        <CuboidCollider args={[112, 4, 2]} position={[0, 1, 108]} />
        <CuboidCollider args={[112, 4, 2]} position={[0, 1, -108]} />
        <CuboidCollider args={[2, 4, 112]} position={[108, 1, 0]} />
        <CuboidCollider args={[2, 4, 112]} position={[-108, 1, 0]} />
      </RigidBody>

      {/* 2. Solid Static Colliders ONLY for True Solid Obstacles (ZERO walls blocking rivers or bridge mouths!) */}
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
        <CylinderCollider
          args={[1.1, 3.8]}
          position={[ROUNDABOUT_CENTER[0], 1.1, ROUNDABOUT_CENTER[1]]}
        />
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
              position={[os.pos[0] - 5.2, 2.4, os.pos[2]]}
            />
            <CuboidCollider
              args={[0.35, 2.4, 0.35]}
              position={[os.pos[0] + 5.2, 2.4, os.pos[2]]}
            />
          </group>
        ))}
        <CuboidCollider args={[14, 2.5, 4.5]} position={[-58, 2.5, -77]} />
        <CuboidCollider args={[11, 2.0, 4.0]} position={[-32, 2.0, -79]} />
        <CuboidCollider args={[13, 2.5, 4.5]} position={[58, 2.5, -77]} />
      </RigidBody>

      {/* 3. Sculpted Multi-Biome Organic Terrain Mesh & Aravalli Hills */}
      <mesh geometry={terrainBundle.geometry} receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.94} metalness={0.02} />
      </mesh>
      <mesh geometry={aravalliGeo} material={MATTE_VOXEL_MATERIAL} castShadow receiveShadow />

      {/* 4. Translucent Stylized Depth-Graded Water System + Drifting Boat + Leaves */}
      <WaterSystem depthTexture={terrainBundle.depthTexture} />

      {/* 5. Two Grand, Wide, Zero-Lip Arched & Cable-Stayed Bridges (colliders ONLY on outer rails!) */}
      {bridgeBundles.map((bb) => (
        <group
          key={bb.bridge.id}
          position={[bb.bridge.x, 0, bb.bridge.z]}
          rotation={[0, bb.bridge.rotY, 0]}
        >
          {/* Smooth Trimesh roadway matching visual cosine deck 1:1 */}
          <RigidBody type="fixed" colliders={false} friction={0} restitution={0.05}>
            <TrimeshCollider
              args={[bb.trimeshPositions, bb.trimeshIndices]}
              friction={0}
              restitution={0.05}
            />
          </RigidBody>
          {/* Outer left/right parapet barrier colliders cleanly outside driving lane */}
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

      {/* Glowing Warm Lanterns mounted on Grand Bridge Decks */}
      <instancedMesh
        ref={bridgeLanternsRef}
        args={[bridgeBulbGeo, undefined, bridgeLanternWorldPositions.length]}
      >
        <meshStandardMaterial
          color="#FEF08A"
          emissive="#FBBF24"
          emissiveIntensity={lampsLit ? 2.4 : 0.9}
        />
      </instancedMesh>

      {/* 6. Curved NH-44 Asphalt Road Ribbons & Roundabout Ring */}
      {roadGeos.map((geo, idx) => (
        <mesh key={`road-${idx}`} geometry={geo} receiveShadow>
          <meshStandardMaterial map={asphaltTex} roughness={0.88} metalness={0.04} />
        </mesh>
      ))}
      <mesh
        position={[ROUNDABOUT_CENTER[0], 0.025, ROUNDABOUT_CENTER[1]]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <ringGeometry args={[ROUNDABOUT_INNER_R, ROUNDABOUT_OUTER_R, 40]} />
        <meshStandardMaterial map={asphaltTex} roughness={0.88} metalness={0.04} />
      </mesh>

      {/* Roundabout Monument & Flags */}
      <group position={[ROUNDABOUT_CENTER[0], 0, ROUNDABOUT_CENTER[1]]}>
        <mesh
          geometry={roundaboutCenterGeo}
          material={MATTE_VOXEL_MATERIAL}
          castShadow
          receiveShadow
        />
        <group ref={flagsRef}>
          {[
            [-1.6, -1.6],
            [1.6, 1.6],
          ].map(([fx, fz], i) => (
            <group key={i} position={[fx, 0.3, fz]}>
              <mesh position={[0, 1.4, 0]} castShadow>
                <boxGeometry args={[0.14, 2.8, 0.14]} />
                <meshStandardMaterial color="#F8FAFC" />
              </mesh>
              <mesh position={[0.55, 2.45, 0]}>
                <boxGeometry args={[1.0, 0.55, 0.08]} />
                <meshStandardMaterial color={i === 0 ? '#E10600' : '#111827'} />
              </mesh>
            </group>
          ))}
        </group>
      </group>

      {/* Concrete Curbs & Red/White Apex Kerbs */}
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

      {/* 7. Instanced Road Dashes, Multi-Cluster Trees, Grass Tufts, Reeds, Boulders & Lamps */}
      <instancedMesh
        ref={dashesRef}
        args={[dashGeo, MATTE_VOXEL_MATERIAL, dashes.length]}
        receiveShadow
      />
      <instancedMesh
        ref={treeShadowsRef}
        args={[undefined, undefined, allTrees.length]}
      >
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={shadowTex} transparent depthWrite={false} opacity={0.58} />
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
            />
            <instancedMesh
              ref={(el) => {
                treeCrownRefs.current[typeIdx] = el;
              }}
              args={[arch.crownGeo, MATTE_VOXEL_MATERIAL, count]}
              castShadow
              receiveShadow
            />
          </group>
        );
      })}

      <instancedMesh
        ref={rocksRef}
        args={[rockGeo, MATTE_VOXEL_MATERIAL, rockData.length]}
        castShadow
        receiveShadow
      />
      <instancedMesh
        ref={tuftsRef}
        args={[tuftGeo, undefined, tuftData.length]}
        receiveShadow
      >
        <meshStandardMaterial vertexColors roughness={0.88} metalness={0.02} side={THREE.DoubleSide} />
      </instancedMesh>
      <instancedMesh
        ref={reedsRef}
        args={[reedGeo, MATTE_VOXEL_MATERIAL, reedData.length]}
        castShadow
        receiveShadow
      />
      <instancedMesh
        ref={flowersRef}
        args={[flowerGeo, MATTE_VOXEL_MATERIAL, flowerData.length]}
        receiveShadow
      />
      <instancedMesh
        ref={lampPolesRef}
        args={[lampPoleGeo, MATTE_VOXEL_MATERIAL, STREETLIGHT_POSITIONS.length]}
        castShadow
        receiveShadow
      />
      <instancedMesh
        ref={lampBulbsRef}
        args={[lampBulbGeo, undefined, STREETLIGHT_POSITIONS.length]}
      >
        <meshStandardMaterial
          color="#FEF08A"
          emissive="#FBBF24"
          emissiveIntensity={lampsLit ? (timeOfDay === 'night' ? 3.0 : 1.7) : 0.45}
        />
      </instancedMesh>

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
