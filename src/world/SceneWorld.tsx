import { Suspense, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame } from '@react-three/fiber';
import { Physics } from '@react-three/rapier';
import { useWorldStore } from '../store/useWorldStore';
import { liveVehiclePose } from '../engine/inputState';
import { liveTelemetry } from '../store/liveTelemetry';
import {
  mergeColoredGeometries,
  STYLIZED_LOWPOLY_MATERIAL,
} from '../engine/voxelBuilder';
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

// 4-Phase Studio Lighting Palettes (Dawn / Afternoon / Sunset / Night Storm)
const DAWN_PALETTE = {
  bg: new THREE.Color('#F3B4A8'),
  fog: new THREE.Color('#FAD7C4'),
  sun: new THREE.Color('#FFD2B8'),
  hemiSky: new THREE.Color('#FFEAE0'),
  hemiGround: new THREE.Color('#8075B2'),
  sunIntensity: 1.9,
  hemiIntensity: 1.08,
  ambientIntensity: 0.24,
  sunOffset: new THREE.Vector3(38, 18, -14),
};

const AFTERNOON_PALETTE = {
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
  hemiIntensity: 0.78,
  ambientIntensity: 0.28,
  sunOffset: new THREE.Vector3(-22, 30, 18),
};

function StylizedClouds() {
  const timeOfDay = useWorldStore((s) => s.timeOfDay);
  const cloudsRef = useRef<THREE.Group>(null);

  const cloudSeeds = useMemo(
    () => [
      { x: -85, y: 34, z: -60, scale: 1.2, speed: 0.65 },
      { x: -24, y: 37, z: -78, scale: 1.0, speed: 0.5 },
      { x: 48, y: 35, z: -52, scale: 1.25, speed: 0.72 },
      { x: -72, y: 36, z: 14, scale: 1.05, speed: 0.58 },
      { x: 14, y: 38, z: 10, scale: 1.15, speed: 0.48 },
      { x: 82, y: 34, z: 26, scale: 0.95, speed: 0.62 },
      { x: -48, y: 35, z: 68, scale: 1.25, speed: 0.54 },
      { x: 38, y: 37, z: 76, scale: 1.0, speed: 0.66 },
      { x: 92, y: 36, z: -14, scale: 1.15, speed: 0.52 },
    ],
    [],
  );

  // Soft low-poly icosahedron clouds instead of blocky slabs
  const cloudGeo = useMemo(
    () =>
      mergeColoredGeometries([
        { geo: new THREE.IcosahedronGeometry(2.3, 1), color: '#FFFFFF', x: 0, y: 0, z: 0, sx: 1.45, sy: 0.62, sz: 0.95 },
        { geo: new THREE.IcosahedronGeometry(1.75, 1), color: '#FFFDF9', x: -1.9, y: 0.5, z: 0.2, sx: 1.1, sy: 0.7, sz: 0.9 },
        { geo: new THREE.IcosahedronGeometry(1.55, 1), color: '#F8FAFC', x: 1.8, y: 0.35, z: -0.2, sx: 1.05, sy: 0.68, sz: 0.88 },
      ]),
    [],
  );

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
      if (c.position.x > 145) c.position.x = -145;
    });
  });

  if (timeOfDay === 'night') return null;

  return (
    <group ref={cloudsRef} name="voxel-clouds">
      {cloudSeeds.map((c, idx) => (
        <mesh
          key={idx}
          geometry={cloudGeo}
          material={STYLIZED_LOWPOLY_MATERIAL}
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
    return Array.from({ length: 82 }, (_, i) => ({
      x: ((i * 73) % 230) - 115,
      y: 1.8 + (i % 7) * 1.1,
      z: ((i * 137) % 220) - 110,
      speedY: 0.14 + (i % 5) * 0.05,
      phase: i * 0.7,
      size: 0.1 + (i % 3) * 0.045,
      color: colors[i % colors.length],
    }));
  }, []);

  useEffect(() => {
    if (!meshRef.current) return;
    motes.forEach((m, i) => {
      _moteColor.set(timeOfDay === 'night' ? '#BAE6FD' : m.color);
      meshRef.current!.setColorAt(i, _moteColor);
    });
    if (meshRef.current.instanceColor) {
      meshRef.current.instanceColor.needsUpdate = true;
    }
    meshRef.current.computeBoundingSphere();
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
      <octahedronGeometry args={[1, 0]} />
      <meshBasicMaterial
        transparent
        opacity={timeOfDay === 'night' ? 0.5 : 0.65}
        depthWrite={false}
      />
    </instancedMesh>
  );
}

const _flashSky = new THREE.Color('#D8ECFF');
const _flashSun = new THREE.Color('#FFFFFF');

function LightingRig() {
  const timeOfDay = useWorldStore((s) => s.timeOfDay);
  const dirLightRef = useRef<THREE.DirectionalLight>(null);
  const hemiLightRef = useRef<THREE.HemisphereLight>(null);
  const ambientRef = useRef<THREE.AmbientLight>(null);
  const bgColorRef = useRef<THREE.Color>(null);
  const fogRef = useRef<THREE.Fog>(null);

  const sunTarget = useMemo(() => new THREE.Object3D(), []);
  const currentSunOffset = useRef(new THREE.Vector3(26, 36, 20));
  const nextLightningMsRef = useRef<number>(performance.now() + 6500);
  const flashDecayRef = useRef<number>(0);

  useEffect(() => {
    if (dirLightRef.current) {
      dirLightRef.current.target = sunTarget;
    }
  }, [sunTarget]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const lerpAlpha = 1 - Math.exp(-3.5 * dt);
    const targetPalette =
      timeOfDay === 'dawn'
        ? DAWN_PALETTE
        : timeOfDay === 'sunset'
          ? SUNSET_PALETTE
          : timeOfDay === 'night'
            ? NIGHT_PALETTE
            : AFTERNOON_PALETTE;

    // Periodic 180ms subtle sky lightning flash during Night Storm mode
    const now = performance.now();
    if (timeOfDay === 'night') {
      if (now >= nextLightningMsRef.current) {
        flashDecayRef.current = 1.0;
        nextLightningMsRef.current = now + 11000 + Math.random() * 8000;
      }
      flashDecayRef.current = Math.max(0, flashDecayRef.current - dt * 5.6);
    } else {
      flashDecayRef.current = 0;
    }
    const flash = flashDecayRef.current;
    liveTelemetry.lightningFlash = flash;

    if (bgColorRef.current) {
      bgColorRef.current.lerp(targetPalette.bg, lerpAlpha);
      if (flash > 0.02) bgColorRef.current.lerp(_flashSky, flash * 0.55);
    }
    if (fogRef.current) {
      fogRef.current.color.lerp(targetPalette.fog, lerpAlpha);
      if (flash > 0.02) fogRef.current.color.lerp(_flashSky, flash * 0.4);
    }
    if (hemiLightRef.current) {
      hemiLightRef.current.color.lerp(targetPalette.hemiSky, lerpAlpha);
      hemiLightRef.current.groundColor.lerp(targetPalette.hemiGround, lerpAlpha);
      hemiLightRef.current.intensity = THREE.MathUtils.lerp(
        hemiLightRef.current.intensity,
        targetPalette.hemiIntensity + flash * 1.4,
        lerpAlpha * 2,
      );
    }
    if (ambientRef.current) {
      ambientRef.current.intensity = THREE.MathUtils.lerp(
        ambientRef.current.intensity,
        targetPalette.ambientIntensity + flash * 0.35,
        lerpAlpha,
      );
    }

    currentSunOffset.current.lerp(targetPalette.sunOffset, lerpAlpha);

    sunTarget.position.set(liveVehiclePose.x, 0, liveVehiclePose.z);
    sunTarget.updateMatrixWorld();

    if (dirLightRef.current) {
      dirLightRef.current.color.lerp(flash > 0.05 ? _flashSun : targetPalette.sun, lerpAlpha * 1.8);
      dirLightRef.current.intensity = THREE.MathUtils.lerp(
        dirLightRef.current.intensity,
        targetPalette.sunIntensity + flash * 2.2,
        lerpAlpha * 2,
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
      <fog ref={fogRef} attach="fog" args={['#FCE8CE', 105, 320]} />
      <primitive object={sunTarget} />
      <ambientLight ref={ambientRef} intensity={0.24} />
      <hemisphereLight ref={hemiLightRef} args={['#FFF6E8', '#7B6FA8', 1.18]} />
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
          position: [56, 48, 130],
          near: 0.5,
          far: 600,
        }}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.06,
        }}
      >
        <LightingRig />
        <StylizedClouds />
        <FloatingMotes />
        <Suspense fallback={null}>
          <Physics gravity={[0, -24, 0]} interpolate>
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
