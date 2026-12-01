import { Suspense, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame } from '@react-three/fiber';
import { Physics } from '@react-three/rapier';
import { useWorldStore } from '../store/useWorldStore';
import { liveVehiclePose } from '../engine/inputState';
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

const DAY_PALETTE = {
  bg: new THREE.Color('#87CEEB'),
  fog: new THREE.Color('#FCEAD2'),
  sun: new THREE.Color('#FFF6E3'),
  hemiSky: new THREE.Color('#93D5F2'),
  hemiGround: new THREE.Color('#F7DFC2'),
  sunIntensity: 2.35,
  hemiIntensity: 1.0,
  ambientIntensity: 0.44,
  sunOffset: new THREE.Vector3(24, 34, 18),
};

const SUNSET_PALETTE = {
  bg: new THREE.Color('#FDBA74'),
  fog: new THREE.Color('#FED7AA'),
  sun: new THREE.Color('#FB923C'),
  hemiSky: new THREE.Color('#FDBA74'),
  hemiGround: new THREE.Color('#9A3412'),
  sunIntensity: 2.1,
  hemiIntensity: 0.82,
  ambientIntensity: 0.38,
  sunOffset: new THREE.Vector3(34, 16, 22),
};

const NIGHT_PALETTE = {
  bg: new THREE.Color('#0B1120'),
  fog: new THREE.Color('#111C33'),
  sun: new THREE.Color('#93C5FD'),
  hemiSky: new THREE.Color('#1E3A8A'),
  hemiGround: new THREE.Color('#0F172A'),
  sunIntensity: 0.98,
  hemiIntensity: 0.65,
  ambientIntensity: 0.36,
  sunOffset: new THREE.Vector3(-22, 30, 18),
};

function LightingRig() {
  const timeOfDay = useWorldStore((s) => s.timeOfDay);
  const dirLightRef = useRef<THREE.DirectionalLight>(null);
  const hemiLightRef = useRef<THREE.HemisphereLight>(null);
  const ambientRef = useRef<THREE.AmbientLight>(null);
  const bgColorRef = useRef<THREE.Color>(null);
  const fogRef = useRef<THREE.Fog>(null);

  const sunTarget = useMemo(() => new THREE.Object3D(), []);
  const currentSunOffset = useRef(new THREE.Vector3(24, 34, 18));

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
      <color ref={bgColorRef} attach="background" args={['#87CEEB']} />
      <fog ref={fogRef} attach="fog" args={['#FCEAD2', 64, 198]} />
      <primitive object={sunTarget} />
      <ambientLight ref={ambientRef} intensity={0.44} />
      <hemisphereLight
        ref={hemiLightRef}
        args={['#93D5F2', '#F7DFC2', 1.0]}
      />
      <directionalLight
        ref={dirLightRef}
        position={[24, 34, 74]}
        intensity={2.35}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0005}
        shadow-camera-near={4}
        shadow-camera-far={130}
        shadow-camera-left={-34}
        shadow-camera-right={34}
        shadow-camera-top={34}
        shadow-camera-bottom={-34}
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
          position: [20, 20, 76],
          near: 0.5,
          far: 450,
        }}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.04,
        }}
      >
        <LightingRig />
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
