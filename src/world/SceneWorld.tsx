import { Suspense, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame } from '@react-three/fiber';
import { Physics } from '@react-three/rapier';
import { useWorldStore } from '../store/useWorldStore';
import { liveVehiclePose } from '../engine/inputState';
import { buildVoxelGeometry, MATTE_VOXEL_MATERIAL, type VoxelBox } from '../engine/voxelBuilder';
import { IslandBase } from './IslandBase';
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

// Warm Golden-Hour Studio Lighting with cool-lavender/blue shadow fill (never muddy black)
const DAY_PALETTE = {
  bg: new THREE.Color('#95D6F0'),
  fog: new THREE.Color('#FCECD6'),
  sun: new THREE.Color('#FFF0D4'),
  hemiSky: new THREE.Color('#FFF5E4'),
  hemiGround: new THREE.Color('#6C7AA1'),
  sunIntensity: 2.1,
  hemiIntensity: 1.15,
  ambientIntensity: 0.24,
  sunOffset: new THREE.Vector3(26, 36, 20),
};

const SUNSET_PALETTE = {
  bg: new THREE.Color('#E07A5F'),
  fog: new THREE.Color('#F4A261'),
  sun: new THREE.Color('#FB923C'),
  hemiSky: new THREE.Color('#FDBA74'),
  hemiGround: new THREE.Color('#5B3E6B'),
  sunIntensity: 1.95,
  hemiIntensity: 0.92,
  ambientIntensity: 0.22,
  sunOffset: new THREE.Vector3(36, 16, 22),
};

const NIGHT_PALETTE = {
  bg: new THREE.Color('#080E1E'),
  fog: new THREE.Color('#0E1730'),
  sun: new THREE.Color('#93C5FD'),
  hemiSky: new THREE.Color('#28407A'),
  hemiGround: new THREE.Color('#16213E'),
  sunIntensity: 0.95,
  hemiIntensity: 0.72,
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
      if (c.position.x > 115) c.position.x = -115;
    });
  });

  if (timeOfDay === 'night') return null;

  return (
    <group ref={cloudsRef}>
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
      <fog ref={fogRef} attach="fog" args={['#FCECD6', 72, 225]} />
      <primitive object={sunTarget} />
      <ambientLight ref={ambientRef} intensity={0.24} />
      <hemisphereLight
        ref={hemiLightRef}
        args={['#FFF5E4', '#6C7AA1', 1.15]}
      />
      <directionalLight
        ref={dirLightRef}
        position={[26, 36, 84]}
        intensity={2.1}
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
          position: [46, 44, 112],
          near: 0.5,
          far: 480,
        }}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.05,
        }}
      >
        <LightingRig />
        <VoxelClouds />
        <Suspense fallback={null}>
          <Physics gravity={[0, -24, 0]}>
            <IslandBase />
            <VehicleController />
            <DrivingEffects />
            <SmashableToys />
            <PlaygroundToys />
            <PulivendulaSpawn />
            <F1StrategyGarage />
            <TechLandmarks />
            <FoodPitStops />
            <NiitVolleyballArena />
            <ProjectBillboards />
          </Physics>
        </Suspense>
      </Canvas>
    </div>
  );
}
