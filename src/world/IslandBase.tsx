import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { CuboidCollider, CylinderCollider, RigidBody } from '@react-three/rapier';
import { buildVoxelGeometry, MATTE_VOXEL_MATERIAL, type VoxelBox } from '../engine/voxelBuilder';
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
  ISLAND_HALF,
  ISLAND_SILHOUETTE,
  PULL_OFF_BAYS,
  RIVER_WIDTH,
  ROUNDABOUT_CENTER,
  ROUNDABOUT_INNER_R,
  ROUNDABOUT_OUTER_R,
  SAMPLED_NETWORK,
  STUNT_RAMPS,
  distanceToRiver,
  distanceToRoad,
  isOnBridge,
  isPointInsideSilhouette,
} from './islandLayout';
import { buildCurbsAndKerbs, buildRibbonGeometry } from './roadBuilder';
import { useWorldStore } from '../store/useWorldStore';
import { soundEngine } from '../engine/SoundEngine';

const STATIC_OBSTACLE_USER_DATA = { isStaticObstacle: true };

// 12 Streetlights placed cleanly near key intersections & plazas (away from billboards!)
const STREETLIGHT_POSITIONS: [number, number, number][] = [
  [-5.4, 0, 56],
  [5.4, 0, 56],
  [-5.6, 0, 17],
  [5.6, 0, -14],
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
  { pos: [5.4, 52], label: 'PULIVENDULA', km: '0 KM' },
  { pos: [-57.5, 10], label: 'HYDERABAD', km: '380 KM' },
  { pos: [57.5, -18], label: 'NAGPUR', km: '880 KM' },
  { pos: [6.0, -44], label: 'NEEMRANA', km: '1850 KM' },
];

function isOnExclusionZone(x: number, z: number): boolean {
  if (!isPointInsideSilhouette(x, z, 5.5)) return true;
  if (distanceToRoad(x, z) < 3.6) return true;
  if (distanceToRiver(x, z) < RIVER_WIDTH * 0.5 + 3.8) return true;

  // Pull-off bays
  for (const b of PULL_OFF_BAYS) {
    if (
      Math.abs(x - b.x) < b.w * 0.5 + 3.2 &&
      Math.abs(z - b.z) < b.d * 0.5 + 3.2
    ) {
      return true;
    }
  }

  // Roundabout inner island & Speed Trap / VIJAY / Spawn
  if (Math.hypot(x - ROUNDABOUT_CENTER[0], z - ROUNDABOUT_CENTER[1]) < 15.5) return true;
  if (Math.abs(x) < 16 && z > 52 && z < 78) return true;
  if (Math.abs(x) < 14 && z > 15 && z < 50) return true;

  // NIIT Campus Plaza + Volleyball + Aravalli Skyline
  if (x > -20 && x < 34 && z < -46 && z > -86) return true;
  if (Math.abs(x - VOLLEYBALL_CENTER[0]) < 13 && Math.abs(z - VOLLEYBALL_CENTER[1]) < 10) {
    return true;
  }
  if (z < -72) return true; // Keep Aravalli Hills terrace strip clear

  // South-East Bowling & Dominoes Playground
  if (Math.abs(x - BOWLING_CENTER[0]) < 12 && Math.abs(z - BOWLING_CENTER[1]) < 8.5) {
    return true;
  }
  if (Math.abs(x - DOMINO_CENTER[0]) < 12 && Math.abs(z - DOMINO_CENTER[1]) < 8.0) {
    return true;
  }

  // Ramps & Boost Strips
  for (const r of STUNT_RAMPS) {
    if (Math.hypot(x - r.x, z - r.z) < 6.5) return true;
  }
  for (const bs of BOOST_STRIPS) {
    if (Math.hypot(x - bs.x, z - bs.z) < 5.0) return true;
  }

  // STRICT 7.5-unit tree/rock exclusion radius around EVERY 3D billboard, pad & building!
  for (const lm of LANDMARKS) {
    const bx = lm.coords[0] + lm.buildingOffset[0];
    const bz = lm.coords[1] + lm.buildingOffset[1];
    const bbx = lm.coords[0] + lm.billboardOffset[0];
    const bbz = lm.coords[1] + lm.billboardOffset[1];
    if (Math.hypot(x - bx, z - bz) < 10.5) return true;
    if (Math.hypot(x - bbx, z - bbz) < 7.6) return true;
    if (Math.hypot(x - lm.coords[0], z - lm.coords[1]) < 7.6) return true;
  }

  for (const sl of STREETLIGHT_POSITIONS) {
    if (Math.hypot(x - sl[0], z - sl[2]) < 3.4) return true;
  }
  for (const mm of MILE_MARKERS) {
    if (Math.hypot(x - mm.pos[0], z - mm.pos[1]) < 3.5) return true;
  }
  return false;
}

/**
 * Generates a high-resolution 1024x1024 warm multi-biome terrain texture across the entire
 * 180x180 island: South Pulivendula terracotta -> Center warm sage-olive -> North Aravalli sandstone
 * + sunken pebble riverbanks along the exact river spline (ZERO neon lime checkerboard!).
 */
function createBiomeTerrainTexture(): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const toPx = (worldVal: number) => ((worldVal + ISLAND_HALF) / (ISLAND_HALF * 2)) * size;

    // 1. Multi-biome smooth gradient base (North Aravalli -> Center Warm Sage -> South Terracotta)
    const grad = ctx.createLinearGradient(0, 0, 0, size);
    grad.addColorStop(0.0, '#C98252'); // North Aravalli sandstone
    grad.addColorStop(0.22, '#B69D5E'); // Campus transition
    grad.addColorStop(0.36, '#88B959'); // Center warm sage-olive meadow
    grad.addColorStop(0.68, '#88B959');
    grad.addColorStop(0.80, '#C8A164'); // South transition
    grad.addColorStop(1.0, '#E29D6B'); // South Pulivendula warm terracotta
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // 2. Soft organic radial color variation blobs (gentle studio clay warmth, zero grid)
    let seed = 771122;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    for (let i = 0; i < 240; i++) {
      const px = rand() * size;
      const py = rand() * size;
      const rad = 28 + rand() * 55;
      const wz = (py / size) * 180 - 90;
      const tint =
        wz > 34
          ? 'rgba(214, 140, 89, 0.14)'
          : wz < -36
            ? 'rgba(180, 109, 66, 0.14)'
            : rand() > 0.5
              ? 'rgba(148, 196, 94, 0.13)'
              : 'rgba(116, 168, 72, 0.13)';
      const rg = ctx.createRadialGradient(px, py, 2, px, py, rad);
      rg.addColorStop(0, tint);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(px, py, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Subtle organic micro-grain
    for (let i = 0; i < 6500; i++) {
      const px = rand() * size;
      const py = rand() * size;
      ctx.fillStyle =
        rand() > 0.5 ? 'rgba(255, 248, 232, 0.08)' : 'rgba(60, 50, 35, 0.06)';
      ctx.fillRect(px, py, 2.5, 2.5);
    }

    // 4. NIIT Campus green quad around [0, -68] & Volleyball lawn
    ctx.fillStyle = 'rgba(120, 180, 82, 0.72)';
    ctx.beginPath();
    ctx.roundRect(toPx(-22), toPx(-78), toPx(32) - toPx(-22), toPx(-50) - toPx(-78), 24);
    ctx.fill();

    // 5. Sandy/Rocky Riverbanks & Sunken Channel Bed along exact RIVER_POINTS
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const riverPx = SAMPLED_NETWORK.riverPts.map(([rx, rz]) => [toPx(rx), toPx(rz)]);

    // Outer pebble sandbank rim
    ctx.strokeStyle = '#C9B288';
    ctx.lineWidth = ((RIVER_WIDTH + 5.2) / 180) * size;
    ctx.beginPath();
    riverPx.forEach(([x, y], idx) => (idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.stroke();

    // Deep riverbank shadow channel
    ctx.strokeStyle = '#2C6F84';
    ctx.lineWidth = ((RIVER_WIDTH + 0.8) / 180) * size;
    ctx.beginPath();
    riverPx.forEach(([x, y], idx) => (idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createAsphaltTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#3E4552';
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
    ctx.fillStyle = '#586375';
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

function createPadLabelTexture(label: string, accent: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#111827';
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, 500, 116);
    ctx.fillStyle = '#F8FAFC';
    ctx.font = 'bold 42px "Space Grotesk", system-ui, sans-serif';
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
    ctx.strokeStyle = '#22D3EE';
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
    grad.addColorStop(0, 'rgba(15, 23, 42, 0.42)');
    grad.addColorStop(0.65, 'rgba(15, 23, 42, 0.18)');
    grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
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
  const flagsRef = useRef<THREE.Group>(null);
  const riverBoatRef = useRef<THREE.Group>(null);
  const foamGroupRef = useRef<THREE.Group>(null);

  const { biomeTex, asphaltTex, paverTex, boostTex, shadowTex } = useMemo(
    () => ({
      biomeTex: createBiomeTerrainTexture(),
      asphaltTex: createAsphaltTexture(),
      paverTex: createStonePaverTexture(),
      boostTex: createBoostChevronTexture(),
      shadowTex: createContactShadowTexture(),
    }),
    [],
  );

  // Sculpted island top + layered cliffs + curved roads + river + bridges + Aravalli Hills
  const {
    islandTopGeo,
    cliffWallGeo,
    roadGeos,
    riverGeo,
    curbGeo,
    kerbGeo,
    dashes,
    bridgeGeo,
    aravalliGeo,
    roundaboutCenterGeo,
    boatGeo,
    gantryGeo,
  } = useMemo(() => {
    // Sculpted 2D Shape -> Extrude & planar UV mapping for world XZ
    const shape = new THREE.Shape();
    ISLAND_SILHOUETTE.forEach(([x, z], idx) => {
      if (idx === 0) shape.moveTo(x, -z);
      else shape.lineTo(x, -z);
    });
    shape.closePath();

    const topGeo = new THREE.ShapeGeometry(shape, 1);
    topGeo.rotateX(-Math.PI / 2);
    // Remap planar UVs to [0, 1] across [-90, 90]
    const posAttr = topGeo.getAttribute('position');
    const uvArr = new Float32Array(posAttr.count * 2);
    for (let i = 0; i < posAttr.count; i++) {
      const px = posAttr.getX(i);
      const pz = posAttr.getZ(i);
      uvArr[i * 2] = (px + ISLAND_HALF) / (ISLAND_HALF * 2);
      uvArr[i * 2 + 1] = 1 - (pz + ISLAND_HALF) / (ISLAND_HALF * 2);
    }
    topGeo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));

    // Layered terracotta/sandstone cliff walls & coastal outcrops
    const cliffBoxes: VoxelBox[] = [];
    for (let i = 0; i < ISLAND_SILHOUETTE.length; i++) {
      const [x1, z1] = ISLAND_SILHOUETTE[i];
      const [x2, z2] = ISLAND_SILHOUETTE[(i + 1) % ISLAND_SILHOUETTE.length];
      const steps = 6;
      for (let s = 0; s < steps; s++) {
        const t = (s + 0.5) / steps;
        const cx = x1 + (x2 - x1) * t;
        const cz = z1 + (z2 - z1) * t;
        const h1 = 4.6 + ((i + s) % 3) * 0.9;
        cliffBoxes.push(
          { x: cx, y: -2.4, z: cz, w: 14, h: h1, d: 14, color: cz > 25 ? '#D68C59' : '#C87D55' },
          { x: cx * 0.96, y: -6.8, z: cz * 0.96, w: 14, h: 4.4, d: 14, color: '#A55E3A' },
          { x: cx * 1.03, y: -9.0, z: cz * 1.03, w: 14, h: 0.45, d: 14, color: '#9CE3F2' },
        );
      }
    }
    // Deep center island core block so no hollow undersides appear
    cliffBoxes.push(
      { x: 0, y: -3.2, z: 0, w: 146, h: 6.0, d: 146, color: '#C87D55' },
      { x: 0, y: -7.2, z: 0, w: 138, h: 3.6, d: 138, color: '#A55E3A' },
    );

    const rGeos = SAMPLED_NETWORK.curves.map((c) =>
      buildRibbonGeometry(c.pts, c.width, 0.022, 0.08),
    );
    const rvGeo = buildRibbonGeometry(SAMPLED_NETWORK.riverPts, RIVER_WIDTH, 0.012, 0.06);
    const { curbGeo: cGeo, kerbGeo: kGeo, dashes: dList } = buildCurbsAndKerbs();

    // Arched Voxel Bridge geometry (local space, length 13 along Z, width 8.4 along X)
    const bBoxes: VoxelBox[] = [
      // Entry ramp deck
      { x: 0, y: 0.35, z: 4.5, w: 8.2, h: 0.35, d: 4.4, color: '#525C6E' },
      // Center arch deck
      { x: 0, y: 0.92, z: 0, w: 8.2, h: 0.45, d: 5.2, color: '#5E687B' },
      // Exit ramp deck
      { x: 0, y: 0.35, z: -4.5, w: 8.2, h: 0.35, d: 4.4, color: '#525C6E' },
      // Sandstone bridge arch piers & underside
      { x: -3.8, y: 0.1, z: 3.8, w: 0.9, h: 1.8, d: 1.2, color: '#C98252' },
      { x: 3.8, y: 0.1, z: 3.8, w: 0.9, h: 1.8, d: 1.2, color: '#C98252' },
      { x: -3.8, y: 0.1, z: -3.8, w: 0.9, h: 1.8, d: 1.2, color: '#C98252' },
      { x: 3.8, y: 0.1, z: -3.8, w: 0.9, h: 1.8, d: 1.2, color: '#C98252' },
      // Guardrail parapets (left & right)
      { x: -4.15, y: 1.25, z: 0, w: 0.45, h: 0.72, d: 12.6, color: '#D8DCE3' },
      { x: 4.15, y: 1.25, z: 0, w: 0.45, h: 0.72, d: 12.6, color: '#D8DCE3' },
      { x: -4.15, y: 1.68, z: 0, w: 0.55, h: 0.18, d: 12.8, color: '#E10600' },
      { x: 4.15, y: 1.68, z: 0, w: 0.55, h: 0.18, d: 12.8, color: '#E10600' },
    ];

    // North Biome Aravalli Terraced Sandstone Hills skyline
    const arBoxes: VoxelBox[] = [
      // North-West Aravalli ridge
      { x: -58, y: 2.2, z: -77, w: 28, h: 4.4, d: 9, color: '#C98252' },
      { x: -58, y: 5.2, z: -79, w: 18, h: 3.2, d: 6, color: '#B46D42' },
      { x: -58, y: 7.4, z: -80, w: 9, h: 2.2, d: 4.5, color: '#D69868' },
      { x: -32, y: 1.8, z: -79, w: 22, h: 3.6, d: 8, color: '#C98252' },
      { x: -32, y: 4.2, z: -80, w: 12, h: 2.6, d: 5, color: '#B46D42' },
      // North-East Aravalli ridge + lookout peak
      { x: 58, y: 2.2, z: -77, w: 26, h: 4.4, d: 9, color: '#C98252' },
      { x: 60, y: 5.2, z: -79, w: 16, h: 3.2, d: 6, color: '#B46D42' },
      { x: 62, y: 7.5, z: -80, w: 8, h: 2.4, d: 4.5, color: '#D69868' },
    ];

    // Roundabout central garden island + checkered monument
    const rbBoxes: VoxelBox[] = [
      { x: 0, y: 0.15, z: 0, w: 7.4, h: 0.3, d: 7.4, color: '#7EAC50' },
      { x: 0, y: 0.45, z: 0, w: 4.2, h: 0.45, d: 4.2, color: '#D8DCE3' },
      { x: 0, y: 0.9, z: 0, w: 2.2, h: 0.6, d: 2.2, color: '#DC0000' },
    ];

    // Tiny bobbing voxel river boat
    const btBoxes: VoxelBox[] = [
      { x: 0, y: 0.25, z: 0, w: 1.5, h: 0.45, d: 3.0, color: '#A55E3A' },
      { x: 0, y: 0.55, z: 0, w: 1.15, h: 0.22, d: 2.2, color: '#F8FAFC' },
      { x: 0, y: 1.25, z: 0.1, w: 0.14, h: 1.4, d: 0.14, color: '#78350F' },
      { x: 0.38, y: 1.45, z: 0.1, w: 0.72, h: 0.65, d: 0.1, color: '#EF4444' },
    ];

    // Overhead Green Highway Gantry Frame
    const gnBoxes: VoxelBox[] = [
      { x: -5.0, y: 2.4, z: 0, w: 0.45, h: 4.8, d: 0.45, color: '#334155' },
      { x: 5.0, y: 2.4, z: 0, w: 0.45, h: 4.8, d: 0.45, color: '#334155' },
      { x: 0, y: 4.65, z: 0, w: 10.6, h: 0.45, d: 0.45, color: '#334155' },
      { x: 0, y: 4.65, z: 0, w: 7.4, h: 1.55, d: 0.55, color: '#064E3B' },
    ];

    return {
      islandTopGeo: topGeo,
      cliffWallGeo: buildVoxelGeometry(cliffBoxes),
      roadGeos: rGeos,
      riverGeo: rvGeo,
      curbGeo: cGeo,
      kerbGeo: kGeo,
      dashes: dList,
      bridgeGeo: buildVoxelGeometry(bBoxes),
      aravalliGeo: buildVoxelGeometry(arBoxes),
      roundaboutCenterGeo: buildVoxelGeometry(rbBoxes),
      boatGeo: buildVoxelGeometry(btBoxes),
      gantryGeo: buildVoxelGeometry(gnBoxes),
    };
  }, []);

  // Instanced foliage (with biome colors!), boulders, grass tufts, flowers, dashes & streetlights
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
    tuftData,
    flowerData,
  } = useMemo(() => {
    const tGeo = buildVoxelGeometry([
      { x: 0, y: 0.95, z: 0, w: 0.62, h: 1.9, d: 0.62, color: '#7C4D30' },
    ]);
    const cGeo = buildVoxelGeometry([
      { x: 0, y: 2.55, z: 0, w: 2.3, h: 1.5, d: 2.3, color: '#FFFFFF' },
      { x: 0, y: 3.6, z: 0, w: 1.5, h: 1.0, d: 1.5, color: '#FFFFFF' },
    ]);
    const rGeo = buildVoxelGeometry([
      { x: 0, y: 0.42, z: 0, w: 1.4, h: 0.85, d: 1.2, color: '#94A3B8' },
      { x: 0.25, y: 0.76, z: -0.1, w: 0.75, h: 0.48, d: 0.75, color: '#CBD5E1' },
    ]);
    const dGeo = buildVoxelGeometry([
      { x: 0, y: 0.032, z: 0, w: 0.34, h: 0.014, d: 1.85, color: '#F5F5F0' },
    ]);
    const tfGeo = buildVoxelGeometry([
      { x: -0.1, y: 0.14, z: 0, w: 0.12, h: 0.28, d: 0.12, color: '#6E9F45' },
      { x: 0.1, y: 0.18, z: 0.06, w: 0.12, h: 0.36, d: 0.12, color: '#84B655' },
    ]);
    const flGeo = buildVoxelGeometry([
      { x: 0, y: 0.12, z: 0, w: 0.1, h: 0.24, d: 0.1, color: '#6E9F45' },
      { x: 0, y: 0.28, z: 0, w: 0.24, h: 0.12, d: 0.24, color: '#FFFFFF' },
    ]);
    const lpGeo = buildVoxelGeometry([
      { x: 0, y: 0.2, z: 0, w: 0.45, h: 0.4, d: 0.45, color: '#334155' },
      { x: 0, y: 2.2, z: 0, w: 0.24, h: 4.0, d: 0.24, color: '#1E293B' },
      { x: 0, y: 4.25, z: 0, w: 0.85, h: 0.2, d: 0.45, color: '#334155' },
    ]);
    const lbGeo = new THREE.BoxGeometry(0.55, 0.16, 0.36);

    const trees: { x: number; z: number; scale: number; rot: number; color: string }[] = [];
    let seed = 420802;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    let attempts = 0;
    while (trees.length < 56 && attempts < 2000) {
      attempts++;
      const x = (rand() - 0.5) * 162;
      const z = (rand() - 0.5) * 162;
      if (isOnExclusionZone(x, z)) continue;
      if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < 6.2)) continue;
      const biomeColor =
        z > 32
          ? rand() > 0.5
            ? '#72A843'
            : '#88B452' // South warm palm/neem green
          : z < -32
            ? '#6D9E49' // North Aravalli olive pine
            : rand() > 0.5
              ? '#6AA544'
              : '#7BB652'; // Center warm meadow
      trees.push({
        x,
        z,
        scale: 0.88 + rand() * 0.48,
        rot: rand() * Math.PI * 2,
        color: biomeColor,
      });
    }

    const rocks: { x: number; z: number; scale: number; rot: number }[] = [];
    attempts = 0;
    while (rocks.length < 24 && attempts < 1000) {
      attempts++;
      const x = (rand() - 0.5) * 162;
      const z = (rand() - 0.5) * 162;
      if (isOnExclusionZone(x, z)) continue;
      if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < 4.0)) continue;
      if (rocks.some((r) => Math.hypot(r.x - x, r.z - z) < 4.8)) continue;
      rocks.push({
        x,
        z,
        scale: 0.78 + rand() * 0.62,
        rot: rand() * Math.PI * 2,
      });
    }

    const tufts: { x: number; z: number; scale: number; rot: number }[] = [];
    attempts = 0;
    while (tufts.length < 150 && attempts < 1400) {
      attempts++;
      const x = (rand() - 0.5) * 162;
      const z = (rand() - 0.5) * 162;
      if (isOnExclusionZone(x, z)) continue;
      tufts.push({
        x,
        z,
        scale: 0.75 + rand() * 0.6,
        rot: rand() * Math.PI * 2,
      });
    }

    const flowers: { x: number; z: number; color: string }[] = [];
    const flowerPalette = ['#FACC15', '#FB7185', '#FFFBEB', '#60A5FA'];
    attempts = 0;
    while (flowers.length < 95 && attempts < 1200) {
      attempts++;
      const x = (rand() - 0.5) * 162;
      const z = (rand() - 0.5) * 162;
      if (isOnExclusionZone(x, z)) continue;
      flowers.push({
        x,
        z,
        color: flowerPalette[flowers.length % flowerPalette.length],
      });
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
      tuftData: tufts,
      flowerData: flowers,
    };
  }, []);

  // Riverbank safety invisible colliders (leaving bridges open!)
  const riverBankColliders = useMemo(() => {
    const segs: { x: number; z: number }[] = [];
    const pts = SAMPLED_NETWORK.riverPts;
    for (let i = 0; i < pts.length; i += 2) {
      const [rx, rz] = pts[i];
      if (isOnBridge(rx, rz)) continue;
      segs.push({ x: rx, z: rz });
    }
    return segs;
  }, []);

  // Diegetic ground floor typography decals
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
        tex: createHighwayGantryTexture('NH-44 NORTH ↑ · F1 PIT LANE'),
      },
      {
        pos: [0, 0, -39] as [number, number, number],
        tex: createHighwayGantryTexture('NIIT NEEMRANA ↑ · VOLLEYBALL →'),
      },
    ],
    [],
  );

  const mileTextures = useMemo(
    () => MILE_MARKERS.map((m) => createMileMarkerTexture(m.label, m.km)),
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

        dummy.position.set(t.x, 0.015, t.z);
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
  }, [treeData, rockData, dashes, tuftData, flowerData]);

  useEffect(() => {
    return () => {
      islandTopGeo.dispose();
      cliffWallGeo.dispose();
      roadGeos.forEach((g) => g.dispose());
      riverGeo.dispose();
      curbGeo.dispose();
      kerbGeo.dispose();
      bridgeGeo.dispose();
      aravalliGeo.dispose();
      roundaboutCenterGeo.dispose();
      boatGeo.dispose();
      gantryGeo.dispose();
      trunkGeo.dispose();
      crownGeo.dispose();
      rockGeo.dispose();
      dashGeo.dispose();
      tuftGeo.dispose();
      flowerGeo.dispose();
      lampPoleGeo.dispose();
      lampBulbGeo.dispose();
      biomeTex.dispose();
      asphaltTex.dispose();
      paverTex.dispose();
      boostTex.dispose();
      shadowTex.dispose();
      floorDecals.forEach((d) => d.tex.dispose());
      overheadSigns.forEach((o) => o.tex.dispose());
      mileTextures.forEach((m) => m.dispose());
      padTextures.forEach((p) => p.dispose());
    };
  }, [
    islandTopGeo,
    cliffWallGeo,
    roadGeos,
    riverGeo,
    curbGeo,
    kerbGeo,
    bridgeGeo,
    aravalliGeo,
    roundaboutCenterGeo,
    boatGeo,
    gantryGeo,
    trunkGeo,
    crownGeo,
    rockGeo,
    dashGeo,
    tuftGeo,
    flowerGeo,
    lampPoleGeo,
    lampBulbGeo,
    biomeTex,
    asphaltTex,
    paverTex,
    boostTex,
    shadowTex,
    floorDecals,
    overheadSigns,
    mileTextures,
    padTextures,
  ]);

  // Animate bobbing river boat, waterfall foam voxels, and waving F1 roundabout flags
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (riverBoatRef.current) {
      riverBoatRef.current.position.y = 0.08 + Math.sin(t * 2.2) * 0.1;
      riverBoatRef.current.rotation.z = Math.sin(t * 1.8) * 0.07;
      riverBoatRef.current.rotation.x = Math.cos(t * 1.4) * 0.04;
      riverBoatRef.current.position.x = -23 + Math.sin(t * 0.35) * 4.5;
    }
    if (foamGroupRef.current) {
      foamGroupRef.current.children.forEach((c, idx) => {
        const phase = (t * 0.8 + idx * 0.25) % 1;
        c.position.y = -0.3 - phase * 6.8;
        c.scale.setScalar(1 - phase * 0.45);
      });
    }
    if (flagsRef.current) {
      flagsRef.current.children.forEach((f, idx) => {
        f.rotation.y = Math.sin(t * 3.4 + idx) * 0.18;
      });
    }
  });

  const waterColor =
    timeOfDay === 'night'
      ? '#143852'
      : timeOfDay === 'sunset'
        ? '#397B9D'
        : '#4EC3E0';

  const lampsLit = timeOfDay === 'night' || timeOfDay === 'sunset';

  return (
    <group>
      {/* Physics Ground Slab + Outer Island Safety Walls */}
      <RigidBody type="fixed" friction={0} restitution={0.1}>
        <CuboidCollider args={[90, 2, 90]} position={[0, -2, 0]} />
        <CuboidCollider args={[90, 3, 1]} position={[0, 3, 87]} />
        <CuboidCollider args={[90, 3, 1]} position={[0, 3, -87]} />
        <CuboidCollider args={[1, 3, 90]} position={[87, 3, 0]} />
        <CuboidCollider args={[1, 3, 90]} position={[-87, 3, 0]} />
      </RigidBody>

      {/* Non-Bridge Riverbank Guard Colliders so vehicle drives over bridges cleanly */}
      <RigidBody type="fixed" colliders={false} userData={STATIC_OBSTACLE_USER_DATA}>
        {riverBankColliders.map((seg, idx) => (
          <CylinderCollider
            key={`rb-${idx}`}
            args={[0.9, 2.3]}
            position={[seg.x, 0.9, seg.z]}
          />
        ))}
      </RigidBody>

      {/* Solid Static Colliders for Trees, Boulders, Streetlights, Roundabout Center, Mileposts & Aravalli Hills */}
      <RigidBody type="fixed" colliders={false} userData={STATIC_OBSTACLE_USER_DATA}>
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
        <CylinderCollider
          args={[1.1, 3.8]}
          position={[ROUNDABOUT_CENTER[0], 1.1, ROUNDABOUT_CENTER[1]]}
        />
        {MILE_MARKERS.map((mm, idx) => (
          <CuboidCollider
            key={`mm-${idx}`}
            args={[0.55, 0.85, 0.4]}
            position={[mm.pos[0], 0.85, mm.pos[1]]}
          />
        ))}
        {overheadSigns.map((os, idx) => (
          <group key={`os-${idx}`}>
            <CuboidCollider
              args={[0.35, 2.4, 0.35]}
              position={[os.pos[0] - 5.0, 2.4, os.pos[2]]}
            />
            <CuboidCollider
              args={[0.35, 2.4, 0.35]}
              position={[os.pos[0] + 5.0, 2.4, os.pos[2]]}
            />
          </group>
        ))}
        {/* Aravalli Hills North Skyline Colliders */}
        <CuboidCollider args={[14, 2.5, 4.5]} position={[-58, 2.5, -77]} />
        <CuboidCollider args={[11, 2.0, 4.0]} position={[-32, 2.0, -79]} />
        <CuboidCollider args={[13, 2.5, 4.5]} position={[58, 2.5, -77]} />
      </RigidBody>

      {/* Ocean Water Plane */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -9.05, 0]} receiveShadow>
        <planeGeometry args={[1400, 1400]} />
        <meshStandardMaterial color={waterColor} roughness={0.62} metalness={0.08} />
      </mesh>

      {/* Sculpted Multi-Biome Island Top & Cliffs */}
      <mesh geometry={islandTopGeo} receiveShadow>
        <meshStandardMaterial map={biomeTex} roughness={0.92} metalness={0.02} />
      </mesh>
      <mesh geometry={cliffWallGeo} material={MATTE_VOXEL_MATERIAL} castShadow receiveShadow />
      <mesh geometry={aravalliGeo} material={MATTE_VOXEL_MATERIAL} castShadow receiveShadow />

      {/* Winding Turquoise River Ribbon */}
      <mesh geometry={riverGeo} receiveShadow>
        <meshStandardMaterial
          color="#4EC3E0"
          roughness={0.32}
          metalness={0.12}
        />
      </mesh>

      {/* Animated Waterfall Cascade at North-East River Exit [40, -86] */}
      <group ref={foamGroupRef} position={[40, 0, -86]}>
        {[-1.8, -0.6, 0.6, 1.8].map((xOff, idx) => (
          <mesh key={idx} position={[xOff, -2, 0]}>
            <boxGeometry args={[0.9, 1.4, 0.9]} />
            <meshStandardMaterial color="#E0F7FA" roughness={0.5} />
          </mesh>
        ))}
      </group>

      {/* Tiny Bobbing Voxel River Boat */}
      <group ref={riverBoatRef} position={[-23, 0.1, -25]} rotation={[0, 0.25, 0]}>
        <mesh geometry={boatGeo} material={MATTE_VOXEL_MATERIAL} castShadow />
      </group>

      {/* 2 Drivable Arched Voxel Bridges */}
      {BRIDGES.map((b) => (
        <group key={b.id} position={[b.x, 0, b.z]} rotation={[0, b.rotY, 0]}>
          <RigidBody type="fixed" colliders={false} friction={0}>
            {/* Smooth continuous entry/crest/exit deck colliders */}
            <CuboidCollider
              args={[4.1, 0.18, 2.4]}
              position={[0, 0.35, 4.4]}
              rotation={[-0.17, 0, 0]}
              friction={0}
            />
            <CuboidCollider
              args={[4.1, 0.22, 2.7]}
              position={[0, 0.92, 0]}
              friction={0}
            />
            <CuboidCollider
              args={[4.1, 0.18, 2.4]}
              position={[0, 0.35, -4.4]}
              rotation={[0.17, 0, 0]}
              friction={0}
            />
          </RigidBody>
          <RigidBody type="fixed" colliders={false} userData={STATIC_OBSTACLE_USER_DATA}>
            <CuboidCollider args={[0.25, 0.95, 6.4]} position={[-4.15, 1.25, 0]} />
            <CuboidCollider args={[0.25, 0.95, 6.4]} position={[4.15, 1.25, 0]} />
          </RigidBody>
          <mesh geometry={bridgeGeo} material={MATTE_VOXEL_MATERIAL} castShadow receiveShadow />
        </group>
      ))}

      {/* Curved NH-44 Asphalt Road Ribbons + Roundabout Ring */}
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

      {/* Roundabout Center Monument & Waving Checkered Flags */}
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

      {/* Raised Concrete Curbs & Red/White Apex Kerbs */}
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

      {/* Glowing Embedded Road Speed Boost Strips (>>>) */}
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

      {/* Instanced Road Dashes, Trees, Contact Shadows, Rocks, Grass Tufts, Flowers & Streetlights */}
      <instancedMesh
        ref={dashesRef}
        args={[dashGeo, MATTE_VOXEL_MATERIAL, dashes.length]}
        receiveShadow
      />
      <instancedMesh
        ref={treeShadowsRef}
        args={[undefined, undefined, treeData.length]}
      >
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={shadowTex} transparent depthWrite={false} opacity={0.68} />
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
          emissiveIntensity={lampsLit ? (timeOfDay === 'night' ? 3.0 : 1.6) : 0.15}
        />
      </instancedMesh>

      {/* Warm Ground Glow Pools under Streetlights in Sunset/Night */}
      {lampsLit &&
        STREETLIGHT_POSITIONS.map((sl, idx) => (
          <mesh
            key={`glow-${idx}`}
            position={[sl[0], 0.032, sl[2]]}
            rotation={[-Math.PI / 2, 0, 0]}
          >
            <circleGeometry args={[3.8, 20]} />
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
        <mesh
          key={`fdec-${idx}`}
          position={dec.pos}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <planeGeometry args={dec.size} />
          <meshStandardMaterial
            map={dec.tex}
            transparent
            roughness={0.85}
            depthWrite={false}
          />
        </mesh>
      ))}

      {/* Overhead Green Highway Gantry Signs */}
      {overheadSigns.map((os, idx) => (
        <group key={`osg-${idx}`} position={os.pos}>
          <mesh geometry={gantryGeo} material={MATTE_VOXEL_MATERIAL} castShadow />
          <mesh position={[0, 4.65, 0.3]}>
            <planeGeometry args={[7.1, 1.4]} />
            <meshStandardMaterial
              map={os.tex}
              emissive="#FFFFFF"
              emissiveMap={os.tex}
              emissiveIntensity={lampsLit ? 0.7 : 0.25}
            />
          </mesh>
          <mesh position={[0, 4.65, -0.3]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[7.1, 1.4]} />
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
      {MILE_MARKERS.map((mm, idx) => (
        <group key={`mile-${idx}`} position={[mm.pos[0], 0, mm.pos[1]]}>
          <mesh position={[0, 0.8, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.05, 1.6, 0.48]} />
            <meshStandardMaterial color="#E2E8F0" roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.85, 0.25]}>
            <planeGeometry args={[0.98, 1.35]} />
            <meshStandardMaterial map={mileTextures[idx]} roughness={0.75} />
          </mesh>
        </group>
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
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[2.35, 2.8, 32]} />
              <meshStandardMaterial
                color={lm.accentColor}
                emissive={lm.accentColor}
                emissiveIntensity={isActive ? 1.5 : isVisited ? 0.55 : 0.95}
                roughness={0.5}
              />
            </mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.004, 0]}>
              <circleGeometry args={[2.32, 32]} />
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
                <circleGeometry args={[2.3 * Math.min(1, progress), 32]} />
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
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, 2.05]}>
                <planeGeometry args={[4.1, 1.0]} />
                <meshStandardMaterial map={tex} roughness={0.85} />
              </mesh>
            )}
          </group>
        );
      })}

      {/* Dedicated Pit-Box Vehicle Swap Bay (Ducati <-> Scuderia F1 Car) */}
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
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[2.3, 2.75, 4]} />
          <meshStandardMaterial
            color="#D4AF37"
            emissive="#D4AF37"
            emissiveIntensity={pitSwapProgress > 0 ? 1.8 : 0.95}
          />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.003, 0]}>
          <circleGeometry args={[2.25, 4]} />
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
        {padTextures.get('__pitswap') && (
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, 2.25]}>
            <planeGeometry args={[4.2, 1.05]} />
            <meshStandardMaterial map={padTextures.get('__pitswap')} roughness={0.85} />
          </mesh>
        )}
      </group>
    </group>
  );
}
