import { Suspense, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame } from '@react-three/fiber';
import { Physics } from '@react-three/rapier';
import { useWorldStore } from '../store/useWorldStore';
import { liveVehiclePose } from '../engine/inputState';
import { buildVoxelGeometry, MATTE_VOXEL_MATERIAL, type VoxelBox } from '../engine/voxelBuilder';
import { IslandBase } from './IslandBase';
import { MapSnapshotRenderer } from './MapSnapshotRenderer';
import { VehicleController } from '../engine/VehicleController';
import { DrivingEffects } from '../engine/DrivingEffects';
import { SmashableToys } from './interactive/SmashableToys';
import { PlaygroundToys } from './interactive/PlaygroundToys';
import { PulivendulaSpawn } from './landmarks/PulivendulaSpawn';
import { F1StrategyGarage } from './landmarks/F1StrategyGarage';
import { TechLandmarks } from './landmarks/TechLandmarks';
import { FoodPitStops } from './landmarks/FoodPitStops';
import { NiitVolleyballArena } from './landmarks/NiitVolleyballArena';
import { ProjectBillboards } from './landmarks/ProjectBillboards';
import { ExperienceZones } from './interactive/ExperienceZones';

// Warm Golden-Afternoon Studio Lighting with rich violet-indigo bounce (never muddy grey/black)
const DAY_PALETTE = {
  bg: new THREE.Color('#95D6F0'),
  fog: new THREE.Color('#FCE8CE'),
  sun: new THREE.Color('#FFE6BE'),
  hemiSky: new THREE.Color('#FFF6E8'),
  hemiGround: new THREE.Color('#7B6FA8'),
  sunIntensity: 2.15,
  hemiIntensity: 1.18,
  ambientIntensity: 0.24,
  sunOffset: new THREE.Vector3(26, 36, 20),
};

const SUNSET_PALETTE = {
  bg: new THREE.Color('#E07A5F'),
  fog: new THREE.Color('#F4A261'),
  sun: new THREE.Color('#FB923C'),
  hemiSky: new THREE.Color('#FDBA74'),
  hemiGround: new THREE.Color('#65437A'),
  sunIntensity: 2.0,
  hemiIntensity: 0.95,
  ambientIntensity: 0.22,
  sunOffset: new THREE.Vector3(36, 16, 22),
};

const NIGHT_PALETTE = {
  bg: new THREE.Color('#080E1E'),
  fog: new THREE.Color('#0E1730'),
  sun: new THREE.Color('#93C5FD'),
  hemiSky: new THREE.Color('#28407A'),
  hemiGround: new THREE.Color('#1B2648'),
  sunIntensity: 1.0,
  hemiIntensity: 0.76,
  ambientIntensity: 0.28,
  sunOffset: new THREE.Vector3(-22, 30, 18),
};

function VoxelClouds() {
  const timeOfDay = useWorldStore((s) => s.timeOfDay);
  const cloudsRef = useRef<THREE.Group>(null);

  const cloudSeeds = useMemo(
    () => [
      { x: -75, y: 33, z: -55, scale: 1.15, speed: 0.65 },
      { x: -20, y: 36, z: -70, scale: 0.95, speed: 0.5 },
      { x: 45, y: 34, z: -48, scale: 1.25, speed: 0.72 },
      { x: -68, y: 35, z: 12, scale: 1.0, speed: 0.58 },
      { x: 12, y: 37, z: 8, scale: 1.1, speed: 0.48 },
      { x: 74, y: 33, z: 24, scale: 0.9, speed: 0.62 },
      { x: -45, y: 34, z: 62, scale: 1.2, speed: 0.54 },
      { x: 35, y: 36, z: 72, scale: 1.0, speed: 0.66 },
      { x: 85, y: 35, z: -12, scale: 1.15, speed: 0.52 },
    ],
    [],
  );

  const cloudGeo = useMemo(() => {
    const boxes: VoxelBox[] = [
      { x: 0, y: 0, z: 0, w: 6.4, h: 1.6, d: 3.4, color: '#FFFFFF' },
      { x: -1.6, y: 1.1, z: 0.2, w: 3.2, h: 1.4, d: 2.6, color: '#FFFDF9' },
      { x: 1.4, y: 0.9, z: -0.2, w: 2.8, h: 1.1, d: 2.4, color: '#F8FAFC' },
    ];
    return buildVoxelGeometry(boxes);
  }, []);

  useEffect(() => {
    return () => {
      cloudGeo.dispose();
    };
  }, [cloudGeo]);

  useFrame((_, delta) => {
    if (!cloudsRef.current) return;
    const dt = Math.min(delta, 0.05);
    cloudsRef.current.children.forEach((c, idx) => {
      c.position.x += cloudSeeds[idx].speed * dt;
      if (c.position.x > 130) c.position.x = -130;
    });
  });

  if (timeOfDay === 'night') return null;

  return (
    <group ref={cloudsRef} name="voxel-clouds">
      {cloudSeeds.map((c, idx) => (
        <mesh
          key={idx}
          geometry={cloudGeo}
          material={MATTE_VOXEL_MATERIAL}
          position={[c.x, c.y, c.z]}
          scale={c.scale}
        />
      ))}
    </group>
  );
}

const _moteDummy = new THREE.Object3D();
const _moteColor = new THREE.Color();

function FloatingMotes() {
  const timeOfDay = useWorldStore((s) => s.timeOfDay);
  const meshRef = useRef<THREE.InstancedMesh>(null);

  const motes = useMemo(() => {
    const colors = ['#FFF3C4', '#F29F74', '#E87A64', '#EC4899', '#FDE047'];
    return Array.from({ length: 78 }, (_, i) => ({
      x: (((i * 73) % 210) - 105),
      y: 1.8 + (i % 7) * 1.1,
      z: (((i * 137) % 210) - 105),
      speedY: 0.14 + (i % 5) * 0.05,
      driftX: 0.28 + (i % 4) * 0.12,
      phase: i * 0.7,
      size: 0.12 + (i % 3) * 0.05,
      color: colors[i % colors.length],
    }));
  }, []);

  useEffect(() => {
    if (!meshRef.current) return;
    motes.forEach((m, i) => {
      _moteColor.set(timeOfDay === 'night' ? '#FDE047' : m.color);
      meshRef.current!.setColorAt(i, _moteColor);
    });
    if (meshRef.current.instanceColor) {
      meshRef.current.instanceColor.needsUpdate = true;
    }
  }, [motes, timeOfDay]);

  useFrame(({ clock }) => {
    if (!meshRef.current) return;
    const t = clock.getElapsedTime();
    for (let i = 0; i < motes.length; i++) {
      const m = motes[i];
      const yCycle = m.y - ((t * m.speedY + m.phase) % 5.5);
      const y = yCycle < 0.3 ? yCycle + 6.5 : yCycle;
      const x = m.x + Math.sin(t * 0.4 + m.phase) * 2.2;
      const z = m.z + Math.cos(t * 0.35 + m.phase) * 2.2;

      _moteDummy.position.set(x, y, z);
      _moteDummy.rotation.set(t * 0.7 + m.phase, t * 0.5, 0);
      _moteDummy.scale.setScalar(m.size);
      _moteDummy.updateMatrix();
      meshRef.current.setMatrixAt(i, _moteDummy.matrix);
    }
    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={meshRef}
      name="ambient-motes"
      args={[undefined, undefined, motes.length]}
      frustumCulled={false}
    >
      <boxGeometry args={[1, 0.4, 1]} />
      <meshBasicMaterial
        transparent
        opacity={timeOfDay === 'night' ? 0.8 : 0.65}
        depthWrite={false}
      />
    </instancedMesh>
  );
}

function LightingRig() {
  const timeOfDay = useWorldStore((s) => s.timeOfDay);
  const dirLightRef = useRef<THREE.DirectionalLight>(null);
  const hemiLightRef = useRef<THREE.HemisphereLight>(null);
  const ambientRef = useRef<THREE.AmbientLight>(null);
  const bgColorRef = useRef<THREE.Color>(null);
  const fogRef = useRef<THREE.Fog>(null);

  const sunTarget = useMemo(() => new THREE.Object3D(), []);
  const currentSunOffset = useRef(new THREE.Vector3(26, 36, 20));

  useEffect(() => {
    if (dirLightRef.current) {
      dirLightRef.current.target = sunTarget;
    }
  }, [sunTarget]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const lerpAlpha = 1 - Math.exp(-3.5 * dt);
    const targetPalette =
      timeOfDay === 'day'
        ? DAY_PALETTE
        : timeOfDay === 'sunset'
          ? SUNSET_PALETTE
          : NIGHT_PALETTE;

    if (bgColorRef.current) {
      bgColorRef.current.lerp(targetPalette.bg, lerpAlpha);
    }
    if (fogRef.current) {
      fogRef.current.color.lerp(targetPalette.fog, lerpAlpha);
    }
    if (hemiLightRef.current) {
      hemiLightRef.current.color.lerp(targetPalette.hemiSky, lerpAlpha);
      hemiLightRef.current.groundColor.lerp(targetPalette.hemiGround, lerpAlpha);
      hemiLightRef.current.intensity = THREE.MathUtils.lerp(
        hemiLightRef.current.intensity,
        targetPalette.hemiIntensity,
        lerpAlpha,
      );
    }
    if (ambientRef.current) {
      ambientRef.current.intensity = THREE.MathUtils.lerp(
        ambientRef.current.intensity,
        targetPalette.ambientIntensity,
        lerpAlpha,
      );
    }

    currentSunOffset.current.lerp(targetPalette.sunOffset, lerpAlpha);

    sunTarget.position.set(liveVehiclePose.x, 0, liveVehiclePose.z);
    sunTarget.updateMatrixWorld();

    if (dirLightRef.current) {
      dirLightRef.current.color.lerp(targetPalette.sun, lerpAlpha);
      dirLightRef.current.intensity = THREE.MathUtils.lerp(
        dirLightRef.current.intensity,
        targetPalette.sunIntensity,
        lerpAlpha,
      );
      dirLightRef.current.position.set(
        liveVehiclePose.x + currentSunOffset.current.x,
        currentSunOffset.current.y,
        liveVehiclePose.z + currentSunOffset.current.z,
      );
    }
  });

  return (
    <>
      <color ref={bgColorRef} attach="background" args={['#95D6F0']} />
      <fog ref={fogRef} attach="fog" args={['#FCE8CE', 95, 290]} />
      <primitive object={sunTarget} />
      <ambientLight ref={ambientRef} intensity={0.24} />
      <hemisphereLight
        ref={hemiLightRef}
        args={['#FFF6E8', '#7B6FA8', 1.18]}
      />
      <directionalLight
        ref={dirLightRef}
        position={[26, 36, 84]}
        intensity={2.15}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0004}
        shadow-camera-near={4}
        shadow-camera-far={140}
        shadow-camera-left={-38}
        shadow-camera-right={38}
        shadow-camera-top={38}
        shadow-camera-bottom={-38}
      />
    </>
  );
}

export function SceneWorld() {
  return (
    <div className="fixed inset-0 w-full h-full">
      <Canvas
        shadows
        dpr={[1, 1.5]}
        camera={{
          fov: 30,
          position: [56, 48, 126],
          near: 0.5,
          far: 560,
        }}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.06,
        }}
      >
        <LightingRig />
        <VoxelClouds />
        <FloatingMotes />
        <Suspense fallback={null}>
          <Physics gravity={[0, -24, 0]}>
            <IslandBase />
            <VehicleController />
            <DrivingEffects />
            <ExperienceZones />
            <SmashableToys />
            <PlaygroundToys />
            <PulivendulaSpawn />
            <F1StrategyGarage />
            <TechLandmarks />
            <FoodPitStops />
            <NiitVolleyballArena />
            <ProjectBillboards />
          </Physics>
          <MapSnapshotRenderer />
        </Suspense>
      </Canvas>
    </div>
  );
}
