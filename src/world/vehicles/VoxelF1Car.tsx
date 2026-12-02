import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import {
  buildBeveledBoxGeo,
  mergeColoredGeometries,
  STYLIZED_LOWPOLY_MATERIAL,
  type ColoredGeometryPart,
} from '../../engine/voxelBuilder';
import { useWorldStore } from '../../store/useWorldStore';
import { launchControlState } from '../../engine/inputState';

interface VehicleVisualProps {
  speedRef: React.MutableRefObject<number>;
  steerRef: React.MutableRefObject<number>;
  brakingRef: React.MutableRefObject<boolean>;
  boostingRef: React.MutableRefObject<boolean>;
}

export function VoxelF1Car({
  speedRef,
  steerRef,
  brakingRef,
  boostingRef,
}: VehicleVisualProps) {
  const timeOfDay = useWorldStore((s) => s.timeOfDay);
  const liveryMode = useWorldStore((s) => s.liveryMode);
  const isLotus = liveryMode === 'lotus';
  const flWheelRef = useRef<THREE.Group>(null);
  const frWheelRef = useRef<THREE.Group>(null);
  const rlWheelRef = useRef<THREE.Mesh>(null);
  const rrWheelRef = useRef<THREE.Mesh>(null);
  const drsFlapRef = useRef<THREE.Mesh>(null);
  const flameLeftRef = useRef<THREE.Mesh>(null);
  const flameRightRef = useRef<THREE.Mesh>(null);
  const rainLightRef = useRef<THREE.MeshStandardMaterial>(null);

  const { chassisGeo, drsFlapGeo, wheelGeo } = useMemo(() => {
    const primary = isLotus ? '#141418' : '#DC0000';
    const sidepod = isLotus ? '#1D1D24' : '#C40000';
    const accent = isLotus ? '#D4AF37' : '#F8FAFC';

    const cParts: ColoredGeometryPart[] = [
      // Carbon floor plank & Venturi diffuser
      { geo: buildBeveledBoxGeo(1.4, 0.08, 2.55, 0.03, 1), color: '#1E1E24', y: 0.16, z: 0.05 },
      // Multi-element sculpted front wing (-Z)
      { geo: buildBeveledBoxGeo(1.9, 0.09, 0.42, 0.03, 2), color: isLotus ? '#D4AF37' : primary, y: 0.18, z: -1.38 },
      { geo: buildBeveledBoxGeo(0.08, 0.24, 0.48, 0.02, 1), color: '#1E1E24', x: -0.92, y: 0.28, z: -1.36 },
      { geo: buildBeveledBoxGeo(0.08, 0.24, 0.48, 0.02, 1), color: '#1E1E24', x: 0.92, y: 0.28, z: -1.36 },
      // Tapered F1 nose cone + sculpted monocoque survival cell
      { geo: new THREE.CylinderGeometry(0.14, 0.24, 1.05, 8), color: primary, y: 0.34, z: -0.96, rx: Math.PI / 2, sy: 1, sx: 1.05, sz: 0.65 },
      { geo: buildBeveledBoxGeo(0.68, 0.34, 1.48, 0.09, 2), color: primary, y: 0.4, z: 0.04 },
      { geo: buildBeveledBoxGeo(0.24, 0.03, 0.58, 0.01, 1), color: accent, y: 0.58, z: -0.68 },
      // Sculpted aerodynamic sidepods & Lotus gold pinstripes
      { geo: buildBeveledBoxGeo(0.42, 0.28, 1.06, 0.08, 2), color: sidepod, x: -0.54, y: 0.36, z: 0.16 },
      { geo: buildBeveledBoxGeo(0.42, 0.28, 1.06, 0.08, 2), color: sidepod, x: 0.54, y: 0.36, z: 0.16 },
      { geo: buildBeveledBoxGeo(0.12, 0.03, 0.96, 0.01, 1), color: accent, x: -0.54, y: 0.51, z: 0.16 },
      { geo: buildBeveledBoxGeo(0.12, 0.03, 0.96, 0.01, 1), color: accent, x: 0.54, y: 0.51, z: 0.16 },
      // Airbox intake & shark fin
      { geo: buildBeveledBoxGeo(0.34, 0.38, 0.86, 0.08, 2), color: primary, y: 0.72, z: 0.36 },
      { geo: buildBeveledBoxGeo(0.07, 0.26, 0.64, 0.02, 1), color: isLotus ? '#D4AF37' : '#1E1E24', y: 0.86, z: 0.68 },
      // Curved titanium Halo safety ring & driver sphere helmet
      { geo: new THREE.CylinderGeometry(0.045, 0.045, 0.38, 8), color: isLotus ? '#D4AF37' : '#1E1E24', y: 0.68, z: -0.32, rx: 0.35 },
      { geo: new THREE.CylinderGeometry(0.04, 0.04, 0.5, 8), color: '#1E1E24', x: -0.24, y: 0.66, z: -0.06, rx: Math.PI / 2, rz: 0.14 },
      { geo: new THREE.CylinderGeometry(0.04, 0.04, 0.5, 8), color: '#1E1E24', x: 0.24, y: 0.66, z: -0.06, rx: Math.PI / 2, rz: -0.14 },
      { geo: new THREE.IcosahedronGeometry(0.18, 2), color: '#FACC15', y: 0.62, z: -0.06 },
      { geo: buildBeveledBoxGeo(0.24, 0.1, 0.08, 0.02, 1), color: '#0F172A', y: 0.64, z: -0.22 },
      // Rear wing endplates & main plane (+Z)
      { geo: buildBeveledBoxGeo(0.08, 0.72, 0.48, 0.02, 1), color: '#1E1E24', x: -0.66, y: 0.62, z: 1.18 },
      { geo: buildBeveledBoxGeo(0.08, 0.72, 0.48, 0.02, 1), color: '#1E1E24', x: 0.66, y: 0.62, z: 1.18 },
      { geo: buildBeveledBoxGeo(1.28, 0.09, 0.38, 0.03, 1), color: isLotus ? '#D4AF37' : primary, y: 0.76, z: 1.2 },
      // Carbon wishbone suspension struts
      { geo: new THREE.CylinderGeometry(0.045, 0.045, 1.36, 8), color: '#1E1E24', y: 0.28, z: -0.82, rz: Math.PI / 2 },
      { geo: new THREE.CylinderGeometry(0.045, 0.045, 1.36, 8), color: '#1E1E24', y: 0.28, z: 0.88, rz: Math.PI / 2 },
    ];

    const cGeo = mergeColoredGeometries(cParts);
    const dGeo = mergeColoredGeometries([
      { geo: buildBeveledBoxGeo(1.24, 0.07, 0.22, 0.02, 1), color: accent },
    ]);

    // Round wide Pirelli F1 slicks with colored sidewall ring
    const wGeo = mergeColoredGeometries([
      { geo: new THREE.CylinderGeometry(0.29, 0.29, 0.34, 16), color: '#16161B', rz: Math.PI / 2 },
      { geo: new THREE.CylinderGeometry(0.21, 0.21, 0.35, 14), color: isLotus ? '#D4AF37' : '#E10600', rz: Math.PI / 2 },
      { geo: new THREE.CylinderGeometry(0.14, 0.14, 0.36, 10), color: '#1E1E24', rz: Math.PI / 2 },
    ]);

    return { chassisGeo: cGeo, drsFlapGeo: dGeo, wheelGeo: wGeo };
  }, [isLotus]);

  useEffect(() => {
    return () => {
      chassisGeo.dispose();
      drsFlapGeo.dispose();
      wheelGeo.dispose();
    };
  }, [chassisGeo, drsFlapGeo, wheelGeo]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const spin = speedRef.current * dt * 1.55;
    const steer = steerRef.current * 0.42;

    if (flWheelRef.current) {
      flWheelRef.current.rotation.y = THREE.MathUtils.lerp(
        flWheelRef.current.rotation.y,
        steer,
        0.24,
      );
      const mesh = flWheelRef.current.children[0];
      if (mesh) mesh.rotation.x -= spin;
    }
    if (frWheelRef.current) {
      frWheelRef.current.rotation.y = THREE.MathUtils.lerp(
        frWheelRef.current.rotation.y,
        steer,
        0.24,
      );
      const mesh = frWheelRef.current.children[0];
      if (mesh) mesh.rotation.x -= spin;
    }
    if (rlWheelRef.current) rlWheelRef.current.rotation.x -= spin;
    if (rrWheelRef.current) rrWheelRef.current.rotation.x -= spin;

    const boost =
      boostingRef.current ||
      launchControlState.revLevel > 0.72 ||
      launchControlState.autoDriveTimer > 0;
    if (drsFlapRef.current) {
      drsFlapRef.current.rotation.x = THREE.MathUtils.lerp(
        drsFlapRef.current.rotation.x,
        boost ? -0.62 : 0,
        0.2,
      );
    }

    const flicker = 0.85 + Math.random() * 0.55;
    if (flameLeftRef.current) {
      flameLeftRef.current.visible = boost;
      flameLeftRef.current.scale.set(1, flicker * 1.65, 1);
    }
    if (flameRightRef.current) {
      flameRightRef.current.visible = boost;
      flameRightRef.current.scale.set(1, flicker * 1.65, 1);
    }

    if (rainLightRef.current) {
      rainLightRef.current.emissiveIntensity = brakingRef.current
        ? 3.2
        : 0.9 + Math.sin(performance.now() * 0.012) * 0.5;
    }
  });

  const isNight = timeOfDay === 'night';

  return (
    <group position={[0, -0.45, 0]}>
      <mesh geometry={chassisGeo} material={STYLIZED_LOWPOLY_MATERIAL} castShadow receiveShadow />

      <mesh
        ref={drsFlapRef}
        geometry={drsFlapGeo}
        material={STYLIZED_LOWPOLY_MATERIAL}
        position={[0, 0.91, 1.24]}
        castShadow
      />

      <group ref={flWheelRef} position={[-0.78, 0.29, -0.82]}>
        <mesh geometry={wheelGeo} material={STYLIZED_LOWPOLY_MATERIAL} castShadow receiveShadow />
      </group>
      <group ref={frWheelRef} position={[0.78, 0.29, -0.82]}>
        <mesh geometry={wheelGeo} material={STYLIZED_LOWPOLY_MATERIAL} castShadow receiveShadow />
      </group>
      <mesh
        ref={rlWheelRef}
        geometry={wheelGeo}
        material={STYLIZED_LOWPOLY_MATERIAL}
        position={[-0.78, 0.29, 0.88]}
        castShadow
        receiveShadow
      />
      <mesh
        ref={rrWheelRef}
        geometry={wheelGeo}
        material={STYLIZED_LOWPOLY_MATERIAL}
        position={[0.78, 0.29, 0.88]}
        castShadow
        receiveShadow
      />

      <mesh position={[0, 0.36, -1.42]}>
        <boxGeometry args={[0.22, 0.08, 0.06]} />
        <meshStandardMaterial
          color="#FFFBEB"
          emissive="#FEF08A"
          emissiveIntensity={isNight ? 3.2 : 0.7}
        />
      </mesh>
      {isNight && (
        <group position={[0, 0.42, -1.48]}>
          <pointLight color="#FEF08A" intensity={9} distance={20} decay={1.8} />
          <mesh position={[0, -0.15, -3.5]} rotation={[-Math.PI / 2 - 0.08, 0, 0]}>
            <coneGeometry args={[2.3, 6.8, 16, 1, true]} />
            <meshBasicMaterial
              color="#FEF08A"
              transparent
              opacity={0.14}
              depthWrite={false}
              side={THREE.DoubleSide}
            />
          </mesh>
        </group>
      )}

      <mesh position={[0, 0.32, 1.33]}>
        <boxGeometry args={[0.16, 0.14, 0.06]} />
        <meshStandardMaterial
          ref={rainLightRef}
          color="#FF1E1E"
          emissive="#FF0000"
          emissiveIntensity={1.2}
        />
      </mesh>

      <mesh
        ref={flameLeftRef}
        position={[-0.14, 0.32, 1.48]}
        rotation={[Math.PI / 2, 0, 0]}
        visible={false}
      >
        <coneGeometry args={[0.09, 0.5, 7]} />
        <meshBasicMaterial color={isLotus ? '#FACC15' : '#38BDF8'} />
      </mesh>
      <mesh
        ref={flameRightRef}
        position={[0.14, 0.32, 1.48]}
        rotation={[Math.PI / 2, 0, 0]}
        visible={false}
      >
        <coneGeometry args={[0.09, 0.5, 7]} />
        <meshBasicMaterial color={isLotus ? '#D4AF37' : '#FB923C'} />
      </mesh>
    </group>
  );
}
