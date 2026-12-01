import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { CuboidCollider, RigidBody } from '@react-three/rapier';
import { buildVoxelGeometry, MATTE_VOXEL_MATERIAL, type VoxelBox } from '../engine/voxelBuilder';
import { LANDMARKS, PIT_SWAP_COORDS, VOLLEYBALL_CENTER } from '../data/journeyData';
import { useWorldStore } from '../store/useWorldStore';
import { soundEngine } from '../engine/SoundEngine';

interface RoadRect {
  x1: number;
  x2: number;
  z1: number;
  z2: number;
}

// Closed-loop NH-44 road footprint rectangles (world XZ)
const ROAD_RECTS: RoadRect[] = [
  // Central Spine: Pulivendula [0,56] -> Central Pit -> NIIT [0,-56]
  { x1: -4.2, x2: 4.2, z1: -59, z2: 61 },
  // Central Pit Lane Apron (f1-strategy & Pit-Box Swap)
  { x1: -14, x2: 7, z1: 1, z2: 11 },
  // South Loop (Pulivendula -> Tiffin Skills [-24,48] -> West/East corners)
  { x1: -49, x2: 49, z1: 44, z2: 52 },
  // West Loop (South [-46,48] -> Dhaba [-46,22] -> GenAI [-48,-6] -> YT [-42,-32])
  { x1: -50.5, x2: -41.5, z1: -36, z2: 52 },
  // West-North connector to NIIT Plaza
  { x1: -46, x2: -38, z1: -50, z2: -28 },
  { x1: -46, x2: 4, z1: -50, z2: -43 },
  // Center-West Spur (x=0 -> Hospital ML [-20,12] -> West Loop)
  { x1: -46, x2: 0, z1: 8.5, z2: 15.5 },
  // East Loop (South [46,48] -> Coffee [46,22] -> Ionic [48,-6] -> Boutique [42,-32])
  { x1: 41.5, x2: 50.5, z1: -36, z2: 52 },
  // East-North connector to NIIT Plaza
  { x1: 38, x2: 46, z1: -50, z2: -28 },
  { x1: -4, x2: 46, z1: -50, z2: -43 },
  // Center-East Spur (x=0 -> East Loop at z=-6)
  { x1: 0, x2: 48, z1: -9.5, z2: -2.5 },
  // North NIIT Neemrana Plaza & Volleyball entry apron
  { x1: -10, x2: 15, z1: -61, z2: -51 },
];

function isOnRoadOrLandmark(x: number, z: number): boolean {
  for (const r of ROAD_RECTS) {
    if (x >= r.x1 - 3.5 && x <= r.x2 + 3.5 && z >= r.z1 - 3.5 && z <= r.z2 + 3.5) {
      return true;
    }
  }
  // Keep Pulivendula Courtyard clear
  if (Math.abs(x) < 15 && z > 52 && z < 74) return true;
  // Keep NIIT Arch + Volleyball Court clear
  if (x > -18 && x < 38 && z < -43 && z > -72) return true;
  // Keep Speed Trap & VIJAY clear
  if (Math.abs(x) < 15 && z > 12 && z < 46) return true;
  // Keep landmark buildings clear
  for (const lm of LANDMARKS) {
    const bx = lm.coords[0] + lm.buildingOffset[0];
    const bz = lm.coords[1] + lm.buildingOffset[1];
    if (Math.hypot(x - bx, z - bz) < 11) return true;
    if (Math.hypot(x - lm.coords[0], z - lm.coords[1]) < 7) return true;
  }
  // Keep volleyball court clear
  if (
    Math.abs(x - VOLLEYBALL_CENTER[0]) < 14 &&
    Math.abs(z - VOLLEYBALL_CENTER[1]) < 10
  ) {
    return true;
  }
  return false;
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
    ctx.font = 'bold 46px "Space Grotesk", system-ui, sans-serif';
    ctx.fillText(line1, 256, 145);

    ctx.fillStyle = '#CBD5E1';
    ctx.font = '600 28px "JetBrains Mono", monospace';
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
    ctx.fillStyle = '#141820';
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, 500, 116);
    ctx.fillStyle = '#F8FAFC';
    ctx.font = 'bold 46px "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label.toUpperCase(), 256, 66);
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
  const rocksRef = useRef<THREE.InstancedMesh>(null);
  const dashesRef = useRef<THREE.InstancedMesh>(null);

  // Island terrain, cliffs, water foam, and road tarmac merged cleanly
  const { terrainGeo, roadGeo, kerbGeo, markerGeo } = useMemo(() => {
    const terrainBoxes: VoxelBox[] = [
      // Main 160x160 top grass slab (top at y = 0)
      { x: 0, y: -0.5, z: 0, w: 160, h: 1.0, d: 160, color: '#76C043' },
      // Layered terracotta cliff core
      { x: 0, y: -3.2, z: 0, w: 156, h: 4.4, d: 156, color: '#C87D55' },
      // Deeper sandstone slab
      { x: 0, y: -7.2, z: 0, w: 148, h: 3.6, d: 148, color: '#A55E3A' },
      // Sea-level foam collar blocks
      { x: 0, y: -8.9, z: 81.5, w: 164, h: 0.4, d: 3, color: '#8ED5E8' },
      { x: 0, y: -8.9, z: -81.5, w: 164, h: 0.4, d: 3, color: '#8ED5E8' },
      { x: 81.5, y: -8.9, z: 0, w: 3, h: 0.4, d: 160, color: '#8ED5E8' },
      { x: -81.5, y: -8.9, z: 0, w: 3, h: 0.4, d: 160, color: '#8ED5E8' },
    ];

    // Stepped grass patches (#69B239) outside roads for subtle diorama texture
    const patchCoords: [number, number, number, number][] = [
      [-62, 60, 18, 14],
      [62, 60, 18, 14],
      [-64, 34, 16, 16],
      [64, 34, 16, 16],
      [-24, 30, 16, 14],
      [24, 30, 18, 16],
      [24, 12, 16, 14],
      [-24, -18, 18, 18],
      [22, -20, 18, 16],
      [-64, -64, 18, 14],
      [64, -64, 18, 14],
      [-24, -66, 14, 12],
    ];
    for (const [px, pz, pw, pd] of patchCoords) {
      terrainBoxes.push({
        x: px,
        y: 0.015,
        z: pz,
        w: pw,
        h: 0.03,
        d: pd,
        color: '#69B239',
      });
    }

    // Stepped voxel cliff outcrops around perimeter for sculptural silhouette
    for (let i = -72; i <= 72; i += 16) {
      const h1 = 2.8 + ((Math.abs(i) * 7) % 3);
      terrainBoxes.push(
        { x: i, y: -2.2 - h1 * 0.3, z: 79.5, w: 9, h: h1, d: 3, color: '#C87D55' },
        { x: i, y: -2.2 - h1 * 0.3, z: -79.5, w: 9, h: h1, d: 3, color: '#C87D55' },
        { x: 79.5, y: -2.2 - h1 * 0.3, z: i, w: 3, h: h1, d: 9, color: '#B86E48' },
        { x: -79.5, y: -2.2 - h1 * 0.3, z: i, w: 3, h: h1, d: 9, color: '#B86E48' },
      );
    }

    // Road tarmac strips (slight y = 0.015 to avoid any z-fighting with grass at y = 0)
    const roadBoxes: VoxelBox[] = ROAD_RECTS.map((r) => ({
      x: (r.x1 + r.x2) / 2,
      y: 0.01,
      z: (r.z1 + r.z2) / 2,
      w: r.x2 - r.x1,
      h: 0.02,
      d: r.z2 - r.z1,
      color: '#383D47',
    }));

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
          y: 0.028,
          z: startZ + dz * k,
          w,
          h: 0.04,
          d,
          color: k % 2 === 0 ? '#E10600' : '#FFFFFF',
        });
      }
    };

    // Corners around the island circuit + central chicane
    addKerbStrip(-50.8, 43.5, 0, 1.5, 6, 0.9, 1.5);
    addKerbStrip(50.8, 43.5, 0, 1.5, 6, 0.9, 1.5);
    addKerbStrip(-46.5, -50.5, 1.5, 0, 7, 1.5, 0.9);
    addKerbStrip(36.5, -50.5, 1.5, 0, 7, 1.5, 0.9);
    // Central F1 Chicane kerbs
    addKerbStrip(-4.8, -5, 0, 1.5, 8, 0.8, 1.5);
    addKerbStrip(4.8, -5, 0, 1.5, 8, 0.8, 1.5);

    // NH-44 Mile Markers
    const markerBoxes: VoxelBox[] = [];
    const markerSpots: [number, number][] = [
      [5.4, 34],
      [-5.4, -26],
      [-52, 36],
      [52, 10],
    ];
    for (const [mx, mz] of markerSpots) {
      markerBoxes.push(
        { x: mx, y: 0.5, z: mz, w: 0.6, h: 1.0, d: 0.4, color: '#F5F5F0' },
        { x: mx, y: 1.05, z: mz, w: 0.7, h: 0.35, d: 0.46, color: '#F59E0B' },
      );
    }

    return {
      terrainGeo: buildVoxelGeometry(terrainBoxes),
      roadGeo: buildVoxelGeometry(roadBoxes),
      kerbGeo: buildVoxelGeometry(kerbBoxes),
      markerGeo: buildVoxelGeometry(markerBoxes),
    };
  }, []);

  // Instanced foliage + rocks + road dashes geometry
  const { trunkGeo, crownGeo, rockGeo, dashGeo, treeData, rockData, dashData } =
    useMemo(() => {
      const tGeo = buildVoxelGeometry([
        { x: 0, y: 0.85, z: 0, w: 0.55, h: 1.7, d: 0.55, color: '#7C4D30' },
      ]);
      const cGeo = buildVoxelGeometry([
        { x: 0, y: 2.3, z: 0, w: 2.1, h: 1.4, d: 2.1, color: '#FFFFFF' },
        { x: 0, y: 3.3, z: 0, w: 1.4, h: 1.0, d: 1.4, color: '#FFFFFF' },
      ]);
      const rGeo = buildVoxelGeometry([
        { x: 0, y: 0.4, z: 0, w: 1.3, h: 0.8, d: 1.1, color: '#8E949E' },
        { x: 0.25, y: 0.7, z: -0.1, w: 0.7, h: 0.45, d: 0.7, color: '#A3A9B2' },
      ]);
      const dGeo = buildVoxelGeometry([
        { x: 0, y: 0.025, z: 0, w: 0.32, h: 0.015, d: 1.8, color: '#F5F5F0' },
      ]);

      // Deterministic pseudo-random scatter for ~56 trees and ~22 rocks
      const trees: { x: number; z: number; scale: number; rot: number; color: string }[] = [];
      const treeColors = ['#5BB53B', '#4CA030', '#6AC549', '#52A836'];
      let seed = 420802;
      const rand = () => {
        seed = (seed * 1664525 + 1013904223) % 4294967296;
        return seed / 4294967296;
      };

      let attempts = 0;
      while (trees.length < 56 && attempts < 1000) {
        attempts++;
        const x = (rand() - 0.5) * 144;
        const z = (rand() - 0.5) * 144;
        if (isOnRoadOrLandmark(x, z)) continue;
        // Avoid clustering directly on top of another tree
        if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < 5.5)) continue;
        trees.push({
          x,
          z,
          scale: 0.85 + rand() * 0.55,
          rot: rand() * Math.PI * 2,
          color: treeColors[trees.length % treeColors.length],
        });
      }

      const rocks: { x: number; z: number; scale: number; rot: number }[] = [];
      attempts = 0;
      while (rocks.length < 22 && attempts < 600) {
        attempts++;
        const x = (rand() - 0.5) * 146;
        const z = (rand() - 0.5) * 146;
        if (isOnRoadOrLandmark(x, z)) continue;
        if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < 3.5)) continue;
        rocks.push({
          x,
          z,
          scale: 0.7 + rand() * 0.7,
          rot: rand() * Math.PI * 2,
        });
      }

      // Dashed center lines across NH-44 straight segments
      const dashes: { x: number; z: number; rotY: number }[] = [];
      for (let z = -54; z <= 52; z += 4.2) {
        if (Math.abs(z - 6) < 4) continue;
        dashes.push({ x: 0, z, rotY: 0 });
      }
      for (let z = -32; z <= 44; z += 4.2) {
        dashes.push({ x: -46, z, rotY: 0 });
        dashes.push({ x: 46, z, rotY: 0 });
      }
      for (let x = -42; x <= 42; x += 4.2) {
        if (Math.abs(x) < 4.5) continue;
        dashes.push({ x, z: 48, rotY: Math.PI / 2 });
      }
      for (let x = -38; x <= 38; x += 4.2) {
        if (Math.abs(x) < 6) continue;
        dashes.push({ x, z: -46.5, rotY: Math.PI / 2 });
      }
      for (let x = -40; x <= -6; x += 4.2) {
        dashes.push({ x, z: 12, rotY: Math.PI / 2 });
      }
      for (let x = 6; x <= 42; x += 4.2) {
        dashes.push({ x, z: -6, rotY: Math.PI / 2 });
      }

      return {
        trunkGeo: tGeo,
        crownGeo: cGeo,
        rockGeo: rGeo,
        dashGeo: dGeo,
        treeData: trees,
        rockData: rocks,
        dashData: dashes,
      };
    }, []);

  // Diegetic ground stencil decals + pad labels
  const groundSigns = useMemo(
    () => [
      {
        pos: [0, 0.025, 48] as [number, number, number],
        tex: createGroundSignTexture('NH-44 NORTH', 'F1 PIT & NIIT ARCH ↑', '↑  ↑  ↑', '#E10600'),
      },
      {
        pos: [-11, 0.025, 48] as [number, number, number],
        tex: createGroundSignTexture('TECH TIFFIN', 'WEST LOOP →', '←', '#F59E0B'),
      },
      {
        pos: [11, 0.025, 48] as [number, number, number],
        tex: createGroundSignTexture('EAST LOOP', 'COFFEE & WEALTH →', '→', '#3B82F6'),
      },
      {
        pos: [0, 0.025, -42] as [number, number, number],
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

    if (trunksRef.current && crownsRef.current) {
      treeData.forEach((t, idx) => {
        dummy.position.set(t.x, 0, t.z);
        dummy.rotation.set(0, t.rot, 0);
        dummy.scale.setScalar(t.scale);
        dummy.updateMatrix();
        trunksRef.current!.setMatrixAt(idx, dummy.matrix);
        crownsRef.current!.setMatrixAt(idx, dummy.matrix);
        color.set(t.color);
        crownsRef.current!.setColorAt(idx, color);
      });
      trunksRef.current.instanceMatrix.needsUpdate = true;
      crownsRef.current.instanceMatrix.needsUpdate = true;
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
  }, [treeData, rockData, dashData]);

  useEffect(() => {
    return () => {
      terrainGeo.dispose();
      roadGeo.dispose();
      kerbGeo.dispose();
      markerGeo.dispose();
      trunkGeo.dispose();
      crownGeo.dispose();
      rockGeo.dispose();
      dashGeo.dispose();
      groundSigns.forEach((s) => s.tex.dispose());
      padTextures.forEach((t) => t.dispose());
    };
  }, [
    terrainGeo,
    roadGeo,
    kerbGeo,
    markerGeo,
    trunkGeo,
    crownGeo,
    rockGeo,
    dashGeo,
    groundSigns,
    padTextures,
  ]);

  const waterColor =
    timeOfDay === 'night'
      ? '#163850'
      : timeOfDay === 'sunset'
        ? '#3E82A8'
        : '#4FA8C5';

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

      {/* Stylized Water Plane */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -9.05, 0]} receiveShadow>
        <planeGeometry args={[1200, 1200]} />
        <meshStandardMaterial color={waterColor} roughness={0.65} metalness={0.08} />
      </mesh>

      {/* Island Terrain, Terracotta Cliff & Roads */}
      <mesh geometry={terrainGeo} material={MATTE_VOXEL_MATERIAL} receiveShadow castShadow />
      <mesh geometry={roadGeo} material={MATTE_VOXEL_MATERIAL} receiveShadow />
      <mesh geometry={kerbGeo} material={MATTE_VOXEL_MATERIAL} receiveShadow />
      <mesh geometry={markerGeo} material={MATTE_VOXEL_MATERIAL} castShadow receiveShadow />

      {/* Instanced Road Dashes, Trees, and Rocks */}
      <instancedMesh
        ref={dashesRef}
        args={[dashGeo, MATTE_VOXEL_MATERIAL, dashData.length]}
        receiveShadow
      />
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

      {/* 10 Glowing Landmark Parking Trigger Pads */}
      {LANDMARKS.map((lm) => {
        const isActive = activePadId === lm.id;
        const progress = isActive ? padProgress : 0;
        const isVisited = discoveredIds.includes(lm.id);
        const tex = padTextures.get(lm.id);

        return (
          <group
            key={lm.id}
            position={[lm.coords[0], 0.03, lm.coords[1]]}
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
            {/* Outer glowing ring */}
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[2.9, 3.35, 32]} />
              <meshStandardMaterial
                color={lm.accentColor}
                emissive={lm.accentColor}
                emissiveIntensity={isActive ? 1.5 : isVisited ? 0.55 : 0.9}
                roughness={0.5}
              />
            </mesh>
            {/* Inner translucent pad */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.004, 0]}>
              <circleGeometry args={[2.85, 32]} />
              <meshStandardMaterial
                color={lm.accentColor}
                transparent
                opacity={isActive ? 0.34 : 0.14}
                emissive={lm.accentColor}
                emissiveIntensity={isActive ? 0.8 : 0.25}
              />
            </mesh>
            {/* Animated progress fill disc */}
            {progress > 0.02 && (
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 0]}>
                <circleGeometry args={[2.8 * Math.min(1, progress), 32]} />
                <meshStandardMaterial
                  color="#FFFFFF"
                  emissive={lm.accentColor}
                  emissiveIntensity={1.6}
                  transparent
                  opacity={0.75}
                />
              </mesh>
            )}
            {/* Pad label stencil */}
            {tex && (
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, 2.2]}>
                <planeGeometry args={[4.4, 1.1]} />
                <meshStandardMaterial map={tex} roughness={0.85} />
              </mesh>
            )}
          </group>
        );
      })}

      {/* Pit-Box Vehicle Swap Pad (Ducati <-> Scuderia F1 Car) */}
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
          <ringGeometry args={[2.5, 2.95, 4]} />
          <meshStandardMaterial
            color="#D4AF37"
            emissive="#D4AF37"
            emissiveIntensity={pitSwapProgress > 0 ? 1.8 : 0.95}
          />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.003, 0]}>
          <circleGeometry args={[2.45, 4]} />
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
            <circleGeometry args={[2.3 * Math.min(1, pitSwapProgress), 24]} />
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
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, 2.5]}>
            <planeGeometry args={[4.8, 1.2]} />
            <meshStandardMaterial map={padTextures.get('__pitswap')} roughness={0.85} />
          </mesh>
        )}
      </group>
    </group>
  );
}
