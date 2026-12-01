import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { CuboidCollider, CylinderCollider, RigidBody } from '@react-three/rapier';
import { buildVoxelGeometry, MATTE_VOXEL_MATERIAL, type VoxelBox } from '../engine/voxelBuilder';
import {
  BOWLING_CENTER,
  LANDMARKS,
  PIT_SWAP_COORDS,
  VOLLEYBALL_CENTER,
} from '../data/journeyData';
import { useWorldStore } from '../store/useWorldStore';
import { soundEngine } from '../engine/SoundEngine';

interface RoadRect {
  x1: number;
  x2: number;
  z1: number;
  z2: number;
}

// Active asphalt driving corridors (strictly separated from pull-off parking bays)
const ROAD_RECTS: RoadRect[] = [
  // Central Spine: Pulivendula [0,56] -> North Loop [-50]
  { x1: -4.2, x2: 4.2, z1: -50, z2: 61 },
  // South Loop
  { x1: -50.5, x2: 50.5, z1: 44, z2: 52 },
  // West Loop (clean single corridor)
  { x1: -50.5, x2: -41.5, z1: -50, z2: 52 },
  // East Loop (clean single corridor)
  { x1: 41.5, x2: 50.5, z1: -50, z2: 52 },
  // North Loop
  { x1: -50.5, x2: 50.5, z1: -50, z2: -43 },
  // Center-West Spur (x=0 -> West Loop)
  { x1: -46, x2: 0, z1: 8.5, z2: 15.5 },
  // Center-East Spur (x=0 -> East Loop)
  { x1: 0, x2: 46, z1: -9.5, z2: -2.5 },
];

// Dedicated paved pull-off bays & plazas (zero road dashes inside)
const STONE_BAYS: RoadRect[] = [
  // Central F1 Pit Apron (West Pit Swap [-9.5,6] + East F1 Strategy Bay [8.5,6])
  { x1: -14.2, x2: -4.2, z1: 1.5, z2: 10.5 },
  { x1: 4.2, x2: 12.8, z1: 1.5, z2: 10.5 },
  // Hospital Med-Lab bay ([-20, 4.8])
  { x1: -24.2, x2: -15.8, z1: 1.2, z2: 8.5 },
  // GenAI bay ([-54.5, -6])
  { x1: -58.5, x2: -50.5, z1: -10.5, z2: -1.5 },
  // YouTube Studio bay ([-54.5, -32])
  { x1: -58.5, x2: -50.5, z1: -36.5, z2: -27.5 },
  // Dhaba bay ([-54.5, 22])
  { x1: -58.5, x2: -50.5, z1: 17.5, z2: 26.5 },
  // Ionic Pulse bay ([54.5, -6])
  { x1: 50.5, x2: 58.5, z1: -10.5, z2: -1.5 },
  // Boutique bay ([54.5, -32])
  { x1: 50.5, x2: 58.5, z1: -36.5, z2: -27.5 },
  // Coffee bay ([54.5, 22])
  { x1: 50.5, x2: 58.5, z1: 17.5, z2: 26.5 },
  // Tiffin Skills bay ([-24, 55.8])
  { x1: -28.4, x2: -19.6, z1: 52.0, z2: 59.4 },
  // NIIT Neemrana Campus Stone Plaza & Volleyball entry
  { x1: -11.5, x2: 15.2, z1: -61.5, z2: -50 },
];

const STATIC_OBSTACLE_USER_DATA = { isStaticObstacle: true };

const STREETLIGHT_POSITIONS: [number, number, number][] = [
  [-5.2, 0, 52.8],
  [5.2, 0, 52.8],
  [-4.9, 0, 16.3],
  [5.2, 0, -10.5],
  [-40.5, 0, 42.8],
  [40.5, 0, 42.8],
  [-40.5, 0, -41.8],
  [40.5, 0, -41.8],
  [-40.5, 0, 16.8],
  [40.5, 0, 16.8],
  [-12.2, 0, -51.2],
  [12.2, 0, -51.2],
];

const MILE_MARKERS: [number, number][] = [
  [5.4, 34],
  [-5.4, -26],
  [-40.2, 30],
  [40.2, 8],
];

export function isOnClearDriveZone(x: number, z: number): boolean {
  for (const r of ROAD_RECTS) {
    if (x >= r.x1 - 3.2 && x <= r.x2 + 3.2 && z >= r.z1 - 3.2 && z <= r.z2 + 3.2) {
      return true;
    }
  }
  for (const b of STONE_BAYS) {
    if (x >= b.x1 - 2.4 && x <= b.x2 + 2.4 && z >= b.z1 - 2.4 && z <= b.z2 + 2.4) {
      return true;
    }
  }
  // Pulivendula Courtyard
  if (Math.abs(x) < 16 && z > 52 && z < 75) return true;
  // NIIT Arch & Volleyball Court
  if (x > -18 && x < 38 && z < -43 && z > -75) return true;
  // Speed Trap & VIJAY straight
  if (Math.abs(x) < 15 && z > 12 && z < 46) return true;
  // Bowling Alley ([24, 24])
  if (
    Math.abs(x - BOWLING_CENTER[0]) < 11 &&
    Math.abs(z - BOWLING_CENTER[1]) < 7.5
  ) {
    return true;
  }
  // Breakable hurdle zones
  if (Math.hypot(x - 22, z - 12) < 5) return true;
  if (Math.hypot(x + 22, z - 26) < 5) return true;
  if (Math.hypot(x - 22, z + 26) < 5) return true;

  // Landmark buildings, pads & billboards
  for (const lm of LANDMARKS) {
    const bx = lm.coords[0] + lm.buildingOffset[0];
    const bz = lm.coords[1] + lm.buildingOffset[1];
    const bbx = lm.coords[0] + lm.billboardOffset[0];
    const bbz = lm.coords[1] + lm.billboardOffset[1];
    if (Math.hypot(x - bx, z - bz) < 9.5) return true;
    if (Math.hypot(x - bbx, z - bbz) < 4.5) return true;
    if (Math.hypot(x - lm.coords[0], z - lm.coords[1]) < 6.5) return true;
  }
  // Streetlights & mileposts
  for (const sl of STREETLIGHT_POSITIONS) {
    if (Math.hypot(x - sl[0], z - sl[2]) < 3.0) return true;
  }
  for (const mm of MILE_MARKERS) {
    if (Math.hypot(x - mm[0], z - mm[1]) < 3.0) return true;
  }
  if (
    Math.abs(x - VOLLEYBALL_CENTER[0]) < 13 &&
    Math.abs(z - VOLLEYBALL_CENTER[1]) < 9.5
  ) {
    return true;
  }
  return false;
}

function createGrassTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#76C043';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle sunlit checkerboard lawn variation
    for (let gx = 0; gx < 8; gx++) {
      for (let gz = 0; gz < 8; gz++) {
        if ((gx + gz) % 2 === 0) {
          ctx.fillStyle = 'rgba(105, 178, 57, 0.35)';
          ctx.fillRect(gx * 64, gz * 64, 64, 64);
        }
      }
    }

    // Fine organic grain speckles
    let seed = 109283;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    for (let i = 0; i < 2400; i++) {
      const x = rand() * 512;
      const y = rand() * 512;
      const light = rand() > 0.5;
      ctx.fillStyle = light
        ? 'rgba(148, 214, 92, 0.24)'
        : 'rgba(84, 152, 46, 0.20)';
      ctx.fillRect(x, y, 3, 3);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  tex.anisotropy = 4;
  return tex;
}

function createAsphaltTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#383D47';
    ctx.fillRect(0, 0, 256, 256);

    let seed = 98765;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    for (let i = 0; i < 1600; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      ctx.fillStyle =
        rand() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(15,23,42,0.12)';
      ctx.fillRect(x, y, 2, 2);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 22);
  tex.anisotropy = 4;
  return tex;
}

function createStonePaverTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#525C6E';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.14)';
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

function createGroundSignTexture(
  line1: string,
  line2: string,
  arrow: string,
  accent: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#2B303A';
    ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 10;
    ctx.strokeRect(12, 12, 488, 232);
    ctx.fillStyle = accent;
    ctx.font = 'bold 42px "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(arrow, 256, 76);
    ctx.fillStyle = '#F8FAFC';
    ctx.font = 'bold 44px "Space Grotesk", system-ui, sans-serif';
    ctx.fillText(line1, 256, 145);
    ctx.fillStyle = '#CBD5E1';
    ctx.font = '600 26px "JetBrains Mono", monospace';
    ctx.fillText(line2, 256, 202);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createPadLabelTexture(label: string, accent: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#111622';
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, 500, 116);
    ctx.fillStyle = '#F8FAFC';
    ctx.font = 'bold 44px "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label.toUpperCase(), 256, 66);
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
    grad.addColorStop(0, 'rgba(10, 16, 28, 0.55)');
    grad.addColorStop(0.65, 'rgba(10, 16, 28, 0.25)');
    grad.addColorStop(1, 'rgba(10, 16, 28, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function IslandBase() {
  const timeOfDay = useWorldStore((s) => s.timeOfDay);
  const activePadId = useWorldStore((s) => s.activePadId);
  const padProgress = useWorldStore((s) => s.padProgress);
  const pitSwapProgress = useWorldStore((s) => s.pitSwapProgress);
  const discoveredIds = useWorldStore((s) => s.discoveredIds);
  const openDrawer = useWorldStore((s) => s.openDrawer);
  const toggleVehicleType = useWorldStore((s) => s.toggleVehicleType);

  const trunksRef = useRef<THREE.InstancedMesh>(null);
  const crownsRef = useRef<THREE.InstancedMesh>(null);
  const treeShadowsRef = useRef<THREE.InstancedMesh>(null);
  const rocksRef = useRef<THREE.InstancedMesh>(null);
  const dashesRef = useRef<THREE.InstancedMesh>(null);
  const tuftsRef = useRef<THREE.InstancedMesh>(null);
  const flowersRef = useRef<THREE.InstancedMesh>(null);
  const lampPolesRef = useRef<THREE.InstancedMesh>(null);
  const lampBulbsRef = useRef<THREE.InstancedMesh>(null);

  const { grassTex, asphaltTex, paverTex, shadowTex } = useMemo(
    () => ({
      grassTex: createGrassTexture(),
      asphaltTex: createAsphaltTexture(),
      paverTex: createStonePaverTexture(),
      shadowTex: createContactShadowTexture(),
    }),
    [],
  );

  // Island cliff slab, kerbs, curbs, crosswalks & mile markers
  const { cliffGeo, kerbGeo, curbGeo, markerGeo } = useMemo(() => {
    const cliffBoxes: VoxelBox[] = [
      // Base grass thickness edge (-0.5)
      { x: 0, y: -0.5, z: 0, w: 160, h: 1.0, d: 160, color: '#69B239' },
      // Terracotta cliff layer
      { x: 0, y: -3.2, z: 0, w: 156, h: 4.4, d: 156, color: '#C87D55' },
      // Sandstone deep layer
      { x: 0, y: -7.2, z: 0, w: 148, h: 3.6, d: 148, color: '#A55E3A' },
      // Stylized sea foam collar
      { x: 0, y: -8.9, z: 81.5, w: 164, h: 0.4, d: 3, color: '#8ED5E8' },
      { x: 0, y: -8.9, z: -81.5, w: 164, h: 0.4, d: 3, color: '#8ED5E8' },
      { x: 81.5, y: -8.9, z: 0, w: 3, h: 0.4, d: 160, color: '#8ED5E8' },
      { x: -81.5, y: -8.9, z: 0, w: 3, h: 0.4, d: 160, color: '#8ED5E8' },
    ];

    for (let i = -72; i <= 72; i += 16) {
      const h1 = 2.8 + ((Math.abs(i) * 7) % 3);
      cliffBoxes.push(
        { x: i, y: -2.2 - h1 * 0.3, z: 79.5, w: 9, h: h1, d: 3, color: '#C87D55' },
        { x: i, y: -2.2 - h1 * 0.3, z: -79.5, w: 9, h: h1, d: 3, color: '#C87D55' },
        { x: 79.5, y: -2.2 - h1 * 0.3, z: i, w: 3, h: h1, d: 9, color: '#B86E48' },
        { x: -79.5, y: -2.2 - h1 * 0.3, z: i, w: 3, h: h1, d: 9, color: '#B86E48' },
      );
    }

    // F1 Red/White Corner Kerbs (#E10600 / #FFFFFF)
    const kerbBoxes: VoxelBox[] = [];
    const addKerbStrip = (
      startX: number,
      startZ: number,
      dx: number,
      dz: number,
      count: number,
      w: number,
      d: number,
    ) => {
      for (let k = 0; k < count; k++) {
        kerbBoxes.push({
          x: startX + dx * k,
          y: 0.032,
          z: startZ + dz * k,
          w,
          h: 0.045,
          d,
          color: k % 2 === 0 ? '#E10600' : '#FFFFFF',
        });
      }
    };

    addKerbStrip(-50.9, 43.5, 0, 1.5, 6, 0.9, 1.5);
    addKerbStrip(50.9, 43.5, 0, 1.5, 6, 0.9, 1.5);
    addKerbStrip(-46.5, -50.6, 1.5, 0, 7, 1.5, 0.9);
    addKerbStrip(36.5, -50.6, 1.5, 0, 7, 1.5, 0.9);
    // Central F1 Chicane kerbs (left & right before pit bays)
    addKerbStrip(-4.6, -5.0, 0, 1.5, 5, 0.75, 1.5);
    addKerbStrip(4.6, -5.0, 0, 1.5, 5, 0.75, 1.5);

    // Concrete road curbs + crosswalk stripes
    const curbBoxes: VoxelBox[] = [
      // Outer South Loop curb segments (avoiding Tiffin bay [-28.4..-19.6])
      { x: -39.5, y: 0.04, z: 52.35, w: 21, h: 0.08, d: 0.6, color: '#CBD5E1' },
      { x: -12.0, y: 0.04, z: 52.35, w: 14.5, h: 0.08, d: 0.6, color: '#CBD5E1' },
      { x: 27.5, y: 0.04, z: 52.35, w: 46, h: 0.08, d: 0.6, color: '#CBD5E1' },
      // Central Spine curbs along speed straight (z=16..42)
      { x: -4.5, y: 0.04, z: 29, w: 0.55, h: 0.08, d: 26, color: '#CBD5E1' },
      { x: 4.5, y: 0.04, z: 29, w: 0.55, h: 0.08, d: 26, color: '#CBD5E1' },
      // Central Spine North curbs (z=-42..-12)
      { x: -4.5, y: 0.04, z: -27, w: 0.55, h: 0.08, d: 28, color: '#CBD5E1' },
      { x: 4.5, y: 0.04, z: -27, w: 0.55, h: 0.08, d: 28, color: '#CBD5E1' },
    ];

    // Crosswalk zebra stripes at key intersections
    const addCrosswalkX = (cx: number, cz: number) => {
      for (let i = -3; i <= 3; i += 1.2) {
        curbBoxes.push({
          x: cx + i,
          y: 0.029,
          z: cz,
          w: 0.65,
          h: 0.015,
          d: 2.2,
          color: '#E2E8F0',
        });
      }
    };
    const addCrosswalkZ = (cx: number, cz: number) => {
      for (let i = -2.4; i <= 2.4; i += 1.2) {
        curbBoxes.push({
          x: cx,
          y: 0.029,
          z: cz + i,
          w: 2.2,
          h: 0.015,
          d: 0.65,
          color: '#E2E8F0',
        });
      }
    };
    addCrosswalkX(0, 42.5);
    addCrosswalkX(0, -41.2);
    addCrosswalkZ(-40.2, 12);
    addCrosswalkZ(40.2, -6);

    // NH-44 Mile Markers
    const markerBoxes: VoxelBox[] = [];
    for (const [mx, mz] of MILE_MARKERS) {
      markerBoxes.push(
        { x: mx, y: 0.55, z: mz, w: 0.65, h: 1.1, d: 0.45, color: '#F5F5F0' },
        { x: mx, y: 1.18, z: mz, w: 0.74, h: 0.36, d: 0.5, color: '#F59E0B' },
      );
    }

    return {
      cliffGeo: buildVoxelGeometry(cliffBoxes),
      kerbGeo: buildVoxelGeometry(kerbBoxes),
      curbGeo: buildVoxelGeometry(curbBoxes),
      markerGeo: buildVoxelGeometry(markerBoxes),
    };
  }, []);

  // Instanced foliage, rocks, grass tufts, flowers, road dashes & streetlights
  const {
    trunkGeo,
    crownGeo,
    rockGeo,
    dashGeo,
    tuftGeo,
    flowerGeo,
    lampPoleGeo,
    lampBulbGeo,
    treeData,
    rockData,
    dashData,
    tuftData,
    flowerData,
  } = useMemo(() => {
    const tGeo = buildVoxelGeometry([
      { x: 0, y: 0.9, z: 0, w: 0.62, h: 1.8, d: 0.62, color: '#7C4D30' },
    ]);
    const cGeo = buildVoxelGeometry([
      { x: 0, y: 2.45, z: 0, w: 2.3, h: 1.5, d: 2.3, color: '#FFFFFF' },
      { x: 0, y: 3.5, z: 0, w: 1.5, h: 1.0, d: 1.5, color: '#FFFFFF' },
    ]);
    const rGeo = buildVoxelGeometry([
      { x: 0, y: 0.42, z: 0, w: 1.4, h: 0.85, d: 1.2, color: '#8E949E' },
      { x: 0.25, y: 0.76, z: -0.1, w: 0.75, h: 0.48, d: 0.75, color: '#A3A9B2' },
    ]);
    const dGeo = buildVoxelGeometry([
      { x: 0, y: 0.028, z: 0, w: 0.32, h: 0.014, d: 1.8, color: '#F5F5F0' },
    ]);
    const tfGeo = buildVoxelGeometry([
      { x: -0.1, y: 0.14, z: 0, w: 0.12, h: 0.28, d: 0.12, color: '#52A836' },
      { x: 0.1, y: 0.18, z: 0.06, w: 0.12, h: 0.36, d: 0.12, color: '#6AC549' },
    ]);
    const flGeo = buildVoxelGeometry([
      { x: 0, y: 0.12, z: 0, w: 0.1, h: 0.24, d: 0.1, color: '#4CA030' },
      { x: 0, y: 0.28, z: 0, w: 0.24, h: 0.12, d: 0.24, color: '#FFFFFF' },
    ]);
    const lpGeo = buildVoxelGeometry([
      { x: 0, y: 0.2, z: 0, w: 0.45, h: 0.4, d: 0.45, color: '#334155' },
      { x: 0, y: 2.2, z: 0, w: 0.24, h: 4.0, d: 0.24, color: '#1E293B' },
      { x: 0, y: 4.25, z: 0, w: 0.85, h: 0.2, d: 0.45, color: '#334155' },
    ]);
    const lbGeo = new THREE.BoxGeometry(0.55, 0.16, 0.36);

    const trees: { x: number; z: number; scale: number; rot: number; color: string }[] = [];
    const treeColors = ['#5BB53B', '#4CA030', '#6AC549', '#52A836'];
    let seed = 420802;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    let attempts = 0;
    while (trees.length < 52 && attempts < 1400) {
      attempts++;
      const x = (rand() - 0.5) * 144;
      const z = (rand() - 0.5) * 144;
      if (isOnClearDriveZone(x, z)) continue;
      if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < 5.8)) continue;
      trees.push({
        x,
        z,
        scale: 0.9 + rand() * 0.5,
        rot: rand() * Math.PI * 2,
        color: treeColors[trees.length % treeColors.length],
      });
    }

    const rocks: { x: number; z: number; scale: number; rot: number }[] = [];
    attempts = 0;
    while (rocks.length < 22 && attempts < 900) {
      attempts++;
      const x = (rand() - 0.5) * 144;
      const z = (rand() - 0.5) * 144;
      if (isOnClearDriveZone(x, z)) continue;
      if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < 3.8)) continue;
      if (rocks.some((r) => Math.hypot(r.x - x, r.z - z) < 4.5)) continue;
      rocks.push({
        x,
        z,
        scale: 0.8 + rand() * 0.65,
        rot: rand() * Math.PI * 2,
      });
    }

    // Scattered tiny lawn grass tufts & wildflowers (visual-only tiny detail)
    const tufts: { x: number; z: number; scale: number; rot: number }[] = [];
    attempts = 0;
    while (tufts.length < 130 && attempts < 1200) {
      attempts++;
      const x = (rand() - 0.5) * 148;
      const z = (rand() - 0.5) * 148;
      if (isOnClearDriveZone(x, z)) continue;
      tufts.push({
        x,
        z,
        scale: 0.75 + rand() * 0.6,
        rot: rand() * Math.PI * 2,
      });
    }

    const flowers: { x: number; z: number; color: string }[] = [];
    const flowerPalette = ['#FACC15', '#FB7185', '#F8FAFC', '#38BDF8'];
    attempts = 0;
    while (flowers.length < 85 && attempts < 1000) {
      attempts++;
      const x = (rand() - 0.5) * 148;
      const z = (rand() - 0.5) * 148;
      if (isOnClearDriveZone(x, z)) continue;
      flowers.push({
        x,
        z,
        color: flowerPalette[flowers.length % flowerPalette.length],
      });
    }

    // Dashed center lines ONLY along open asphalt lanes (never inside plazas/bays)
    const dashes: { x: number; z: number; rotY: number }[] = [];
    for (let z = -39; z <= 51; z += 4.2) {
      if (Math.abs(z - 6) < 4.5 || Math.abs(z - 40) < 3.2 || Math.abs(z - 18) < 2.6) continue;
      dashes.push({ x: 0, z, rotY: 0 });
    }
    for (let z = -42; z <= 42; z += 4.2) {
      dashes.push({ x: -46, z, rotY: 0 });
      dashes.push({ x: 46, z, rotY: 0 });
    }
    for (let x = -42; x <= 42; x += 4.2) {
      if (Math.abs(x) < 5.5) continue;
      dashes.push({ x, z: 48, rotY: Math.PI / 2 });
    }
    for (let x = -42; x <= 42; x += 4.2) {
      if (Math.abs(x) < 6) continue;
      dashes.push({ x, z: -46.5, rotY: Math.PI / 2 });
    }
    for (let x = -38; x <= -6; x += 4.2) {
      dashes.push({ x, z: 12, rotY: Math.PI / 2 });
    }
    for (let x = 6; x <= 38; x += 4.2) {
      dashes.push({ x, z: -6, rotY: Math.PI / 2 });
    }

    return {
      trunkGeo: tGeo,
      crownGeo: cGeo,
      rockGeo: rGeo,
      dashGeo: dGeo,
      tuftGeo: tfGeo,
      flowerGeo: flGeo,
      lampPoleGeo: lpGeo,
      lampBulbGeo: lbGeo,
      treeData: trees,
      rockData: rocks,
      dashData: dashes,
      tuftData: tufts,
      flowerData: flowers,
    };
  }, []);

  const groundSigns = useMemo(
    () => [
      {
        pos: [0, 0.032, 48] as [number, number, number],
        tex: createGroundSignTexture('NH-44 NORTH', 'F1 PIT & NIIT ARCH ↑', '↑  ↑  ↑', '#E10600'),
      },
      {
        pos: [-11, 0.032, 48] as [number, number, number],
        tex: createGroundSignTexture('TECH TIFFIN', 'WEST LOOP →', '←', '#F59E0B'),
      },
      {
        pos: [11, 0.032, 48] as [number, number, number],
        tex: createGroundSignTexture('EAST LOOP', 'BOWLING & COFFEE →', '→', '#3B82F6'),
      },
      {
        pos: [0, 0.032, -46.5] as [number, number, number],
        tex: createGroundSignTexture('NIIT NEEMRANA', 'ARCH & VOLLEYBALL ↑', '↑  ↑  ↑', '#22C55E'),
      },
    ],
    [],
  );

  const padTextures = useMemo(() => {
    const map = new Map<string, THREE.CanvasTexture>();
    for (const lm of LANDMARKS) {
      map.set(lm.id, createPadLabelTexture(lm.shortLabel, lm.accentColor));
    }
    map.set('__pitswap', createPadLabelTexture('PIT SWAP · DUCATI ↔ F1', '#D4AF37'));
    return map;
  }, []);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    if (trunksRef.current && crownsRef.current && treeShadowsRef.current) {
      treeData.forEach((t, idx) => {
        dummy.position.set(t.x, 0, t.z);
        dummy.rotation.set(0, t.rot, 0);
        dummy.scale.setScalar(t.scale);
        dummy.updateMatrix();
        trunksRef.current!.setMatrixAt(idx, dummy.matrix);
        crownsRef.current!.setMatrixAt(idx, dummy.matrix);
        color.set(t.color);
        crownsRef.current!.setColorAt(idx, color);

        dummy.position.set(t.x, 0.012, t.z);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.scale.setScalar(t.scale * 2.5);
        dummy.updateMatrix();
        treeShadowsRef.current!.setMatrixAt(idx, dummy.matrix);
      });
      trunksRef.current.instanceMatrix.needsUpdate = true;
      crownsRef.current.instanceMatrix.needsUpdate = true;
      treeShadowsRef.current.instanceMatrix.needsUpdate = true;
      if (crownsRef.current.instanceColor) {
        crownsRef.current.instanceColor.needsUpdate = true;
      }
    }

    if (rocksRef.current) {
      rockData.forEach((r, idx) => {
        dummy.position.set(r.x, 0, r.z);
        dummy.rotation.set(0, r.rot, 0);
        dummy.scale.setScalar(r.scale);
        dummy.updateMatrix();
        rocksRef.current!.setMatrixAt(idx, dummy.matrix);
      });
      rocksRef.current.instanceMatrix.needsUpdate = true;
    }

    if (dashesRef.current) {
      dashData.forEach((d, idx) => {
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
        dummy.position.set(tf.x, 0, tf.z);
        dummy.rotation.set(0, tf.rot, 0);
        dummy.scale.setScalar(tf.scale);
        dummy.updateMatrix();
        tuftsRef.current!.setMatrixAt(idx, dummy.matrix);
      });
      tuftsRef.current.instanceMatrix.needsUpdate = true;
    }

    if (flowersRef.current) {
      flowerData.forEach((fl, idx) => {
        dummy.position.set(fl.x, 0, fl.z);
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
        dummy.position.set(sl[0], sl[1], sl[2]);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        lampPolesRef.current!.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(sl[0], 4.12, sl[2]);
        dummy.updateMatrix();
        lampBulbsRef.current!.setMatrixAt(idx, dummy.matrix);
      });
      lampPolesRef.current.instanceMatrix.needsUpdate = true;
      lampBulbsRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [treeData, rockData, dashData, tuftData, flowerData]);

  useEffect(() => {
    return () => {
      cliffGeo.dispose();
      kerbGeo.dispose();
      curbGeo.dispose();
      markerGeo.dispose();
      trunkGeo.dispose();
      crownGeo.dispose();
      rockGeo.dispose();
      dashGeo.dispose();
      tuftGeo.dispose();
      flowerGeo.dispose();
      lampPoleGeo.dispose();
      lampBulbGeo.dispose();
      grassTex.dispose();
      asphaltTex.dispose();
      paverTex.dispose();
      shadowTex.dispose();
      groundSigns.forEach((s) => s.tex.dispose());
      padTextures.forEach((t) => t.dispose());
    };
  }, [
    cliffGeo,
    kerbGeo,
    curbGeo,
    markerGeo,
    trunkGeo,
    crownGeo,
    rockGeo,
    dashGeo,
    tuftGeo,
    flowerGeo,
    lampPoleGeo,
    lampBulbGeo,
    grassTex,
    asphaltTex,
    paverTex,
    shadowTex,
    groundSigns,
    padTextures,
  ]);

  const waterColor =
    timeOfDay === 'night'
      ? '#163850'
      : timeOfDay === 'sunset'
        ? '#3E82A8'
        : '#4FA8C5';

  const lampsLit = timeOfDay === 'night' || timeOfDay === 'sunset';

  return (
    <group>
      {/* Physics Ground Slab + Invisible Perimeter Safety Walls */}
      <RigidBody type="fixed" friction={0} restitution={0.1}>
        <CuboidCollider args={[80, 2, 80]} position={[0, -2, 0]} />
        <CuboidCollider args={[80, 3, 1]} position={[0, 3, 80.5]} />
        <CuboidCollider args={[80, 3, 1]} position={[0, 3, -80.5]} />
        <CuboidCollider args={[1, 3, 80]} position={[80.5, 3, 0]} />
        <CuboidCollider args={[1, 3, 80]} position={[-80.5, 3, 0]} />
      </RigidBody>

      {/* Solid Static Colliders for EVERY Tree, Boulder, Streetlight & Milepost */}
      <RigidBody
        type="fixed"
        colliders={false}
        userData={STATIC_OBSTACLE_USER_DATA}
      >
        {treeData.map((t, idx) => (
          <CylinderCollider
            key={`tc-${idx}`}
            args={[1.4 * t.scale, 0.38 * t.scale]}
            position={[t.x, 1.4 * t.scale, t.z]}
          />
        ))}
        {rockData.map((r, idx) => (
          <CuboidCollider
            key={`rc-${idx}`}
            args={[0.72 * r.scale, 0.55 * r.scale, 0.68 * r.scale]}
            position={[r.x, 0.45 * r.scale, r.z]}
          />
        ))}
        {STREETLIGHT_POSITIONS.map((sl, idx) => (
          <CylinderCollider
            key={`sc-${idx}`}
            args={[2.1, 0.28]}
            position={[sl[0], 2.1, sl[2]]}
          />
        ))}
        {MILE_MARKERS.map((mm, idx) => (
          <CuboidCollider
            key={`mc-${idx}`}
            args={[0.4, 0.7, 0.32]}
            position={[mm[0], 0.7, mm[1]]}
          />
        ))}
      </RigidBody>

      {/* Stylized Water Plane */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -9.05, 0]} receiveShadow>
        <planeGeometry args={[1200, 1200]} />
        <meshStandardMaterial color={waterColor} roughness={0.65} metalness={0.08} />
      </mesh>

      {/* Procedural Textured Grass Top Surface */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]} receiveShadow>
        <planeGeometry args={[160, 160]} />
        <meshStandardMaterial map={grassTex} roughness={0.9} metalness={0.02} />
      </mesh>

      {/* Island Terracotta/Sandstone Cliffs, Kerbs, Curbs & Mileposts */}
      <mesh geometry={cliffGeo} material={MATTE_VOXEL_MATERIAL} receiveShadow castShadow />
      <mesh geometry={kerbGeo} material={MATTE_VOXEL_MATERIAL} receiveShadow />
      <mesh geometry={curbGeo} material={MATTE_VOXEL_MATERIAL} receiveShadow />
      <mesh geometry={markerGeo} material={MATTE_VOXEL_MATERIAL} castShadow receiveShadow />

      {/* Textured Asphalt Road Segments */}
      {ROAD_RECTS.map((r, idx) => (
        <mesh
          key={`road-${idx}`}
          position={[(r.x1 + r.x2) / 2, 0.018, (r.z1 + r.z2) / 2]}
          rotation={[-Math.PI / 2, 0, 0]}
          receiveShadow
        >
          <planeGeometry args={[r.x2 - r.x1, r.z2 - r.z1]} />
          <meshStandardMaterial map={asphaltTex} roughness={0.88} metalness={0.04} />
        </mesh>
      ))}

      {/* Dedicated Paved Stone Pull-Off Parking Bays */}
      {STONE_BAYS.map((b, idx) => (
        <group key={`bay-${idx}`}>
          <mesh
            position={[(b.x1 + b.x2) / 2, 0.014, (b.z1 + b.z2) / 2]}
            rotation={[-Math.PI / 2, 0, 0]}
            receiveShadow
          >
            <planeGeometry args={[b.x2 - b.x1 + 0.5, b.z2 - b.z1 + 0.5]} />
            <meshStandardMaterial color="#94A3B8" roughness={0.85} />
          </mesh>
          <mesh
            position={[(b.x1 + b.x2) / 2, 0.02, (b.z1 + b.z2) / 2]}
            rotation={[-Math.PI / 2, 0, 0]}
            receiveShadow
          >
            <planeGeometry args={[b.x2 - b.x1, b.z2 - b.z1]} />
            <meshStandardMaterial map={paverTex} roughness={0.86} />
          </mesh>
        </group>
      ))}

      {/* Instanced Road Dashes, Trees, Contact Shadows, Rocks, Grass Tufts, Flowers & Streetlights */}
      <instancedMesh
        ref={dashesRef}
        args={[dashGeo, MATTE_VOXEL_MATERIAL, dashData.length]}
        receiveShadow
      />
      <instancedMesh
        ref={treeShadowsRef}
        args={[undefined, undefined, treeData.length]}
      >
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={shadowTex} transparent depthWrite={false} opacity={0.75} />
      </instancedMesh>
      <instancedMesh
        ref={trunksRef}
        args={[trunkGeo, MATTE_VOXEL_MATERIAL, treeData.length]}
        castShadow
        receiveShadow
      />
      <instancedMesh
        ref={crownsRef}
        args={[crownGeo, MATTE_VOXEL_MATERIAL, treeData.length]}
        castShadow
        receiveShadow
      />
      <instancedMesh
        ref={rocksRef}
        args={[rockGeo, MATTE_VOXEL_MATERIAL, rockData.length]}
        castShadow
        receiveShadow
      />
      <instancedMesh
        ref={tuftsRef}
        args={[tuftGeo, MATTE_VOXEL_MATERIAL, tuftData.length]}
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
          emissiveIntensity={lampsLit ? (timeOfDay === 'night' ? 3.2 : 1.6) : 0.15}
        />
      </instancedMesh>

      {/* Warm Ground Glow Pools under Streetlights in Sunset/Night */}
      {lampsLit &&
        STREETLIGHT_POSITIONS.map((sl, idx) => (
          <mesh
            key={`glow-${idx}`}
            position={[sl[0], 0.025, sl[2]]}
            rotation={[-Math.PI / 2, 0, 0]}
          >
            <circleGeometry args={[3.6, 20]} />
            <meshBasicMaterial
              color="#FDE047"
              transparent
              opacity={timeOfDay === 'night' ? 0.22 : 0.1}
              depthWrite={false}
            />
          </mesh>
        ))}

      {/* Diegetic Ground Directional Signs */}
      {groundSigns.map((sign, i) => (
        <mesh
          key={i}
          position={sign.pos}
          rotation={[-Math.PI / 2, 0, 0]}
          receiveShadow
        >
          <planeGeometry args={[5.4, 2.7]} />
          <meshStandardMaterial map={sign.tex} roughness={0.88} metalness={0.04} />
        </mesh>
      ))}

      {/* 10 Glowing Landmark Parking Trigger Pads (inside Pull-Off Bays) */}
      {LANDMARKS.map((lm) => {
        const isActive = activePadId === lm.id;
        const progress = isActive ? padProgress : 0;
        const isVisited = discoveredIds.includes(lm.id);
        const tex = padTextures.get(lm.id);

        return (
          <group
            key={lm.id}
            position={[lm.coords[0], 0.032, lm.coords[1]]}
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
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[2.5, 2.95, 32]} />
              <meshStandardMaterial
                color={lm.accentColor}
                emissive={lm.accentColor}
                emissiveIntensity={isActive ? 1.5 : isVisited ? 0.55 : 0.9}
                roughness={0.5}
              />
            </mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.004, 0]}>
              <circleGeometry args={[2.45, 32]} />
              <meshStandardMaterial
                color={lm.accentColor}
                transparent
                opacity={isActive ? 0.34 : 0.16}
                emissive={lm.accentColor}
                emissiveIntensity={isActive ? 0.8 : 0.25}
              />
            </mesh>
            {progress > 0.02 && (
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 0]}>
                <circleGeometry args={[2.4 * Math.min(1, progress), 32]} />
                <meshStandardMaterial
                  color="#FFFFFF"
                  emissive={lm.accentColor}
                  emissiveIntensity={1.6}
                  transparent
                  opacity={0.75}
                />
              </mesh>
            )}
            {tex && (
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, 2.1]}>
                <planeGeometry args={[4.2, 1.05]} />
                <meshStandardMaterial map={tex} roughness={0.85} />
              </mesh>
            )}
          </group>
        );
      })}

      {/* Dedicated Pit-Box Vehicle Swap Bay (Ducati <-> Scuderia F1 Car) */}
      <group
        position={[PIT_SWAP_COORDS[0], 0.032, PIT_SWAP_COORDS[1]]}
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
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[2.4, 2.85, 4]} />
          <meshStandardMaterial
            color="#D4AF37"
            emissive="#D4AF37"
            emissiveIntensity={pitSwapProgress > 0 ? 1.8 : 0.95}
          />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.003, 0]}>
          <circleGeometry args={[2.35, 4]} />
          <meshStandardMaterial
            color="#DC0000"
            emissive="#DC0000"
            emissiveIntensity={0.45}
            transparent
            opacity={0.28 + pitSwapProgress * 0.45}
          />
        </mesh>
        {pitSwapProgress > 0.02 && (
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 0]}>
            <circleGeometry args={[2.2 * Math.min(1, pitSwapProgress), 24]} />
            <meshStandardMaterial
              color="#FDE047"
              emissive="#FACC15"
              emissiveIntensity={1.6}
              transparent
              opacity={0.8}
            />
          </mesh>
        )}
        {padTextures.get('__pitswap') && (
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, 2.3]}>
            <planeGeometry args={[4.4, 1.1]} />
            <meshStandardMaterial map={padTextures.get('__pitswap')} roughness={0.85} />
          </mesh>
        )}
      </group>
    </group>
  );
}
