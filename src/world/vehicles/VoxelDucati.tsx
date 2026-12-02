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

function createPlateTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(0, 0, 256, 96);
    ctx.fillStyle = '#1D4ED8';
    ctx.fillRect(0, 0, 34, 96);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 18px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('IND', 17, 56);
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, 250, 90);
    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 34px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('AP 04 0802', 145, 50);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function VoxelDucati({
  speedRef,
  steerRef,
  brakingRef,
  boostingRef,
}: VehicleVisualProps) {
  const timeOfDay = useWorldStore((s) => s.timeOfDay);
  const liveryMode = useWorldStore((s) => s.liveryMode);
  const isLotus = liveryMode === 'lotus';
  const frontAssemblyRef = useRef<THREE.Group>(null);
  const frontWheelRef = useRef<THREE.Mesh>(null);
  const rearWheelRef = useRef<THREE.Mesh>(null);
  const flameLeftRef = useRef<THREE.Mesh>(null);
  const flameRightRef = useRef<THREE.Mesh>(null);
  const brakeMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const { chassisGeo, frontForkGeo, wheelGeo, riderGeo, plateTex } = useMemo(() => {
    const primary = isLotus ? '#141418' : '#DC0000';
    const secondary = isLotus ? '#D4AF37' : '#C40000';
    const stripe = isLotus ? '#FACC15' : '#F8FAFC';

    const cGeo = mergeColoredGeometries([
      // Engine casing & trellis frame
      { geo: buildBeveledBoxGeo(0.42, 0.42, 1.02, 0.06, 2), color: '#1E1E24', y: 0.48, z: 0.05 },
      { geo: buildBeveledBoxGeo(0.24, 0.14, 0.72, 0.04, 1), color: '#27272F', y: 0.34, z: 0.56 },
      // Twin cylindrical under-tail exhaust pipes
      { geo: new THREE.CylinderGeometry(0.065, 0.075, 0.72, 10), color: isLotus ? '#D4AF37' : '#64748B', x: -0.22, y: 0.44, z: 0.72, rx: Math.PI / 2 - 0.08 },
      { geo: new THREE.CylinderGeometry(0.065, 0.075, 0.72, 10), color: isLotus ? '#D4AF37' : '#64748B', x: 0.22, y: 0.44, z: 0.72, rx: Math.PI / 2 - 0.08 },
      // Sculpted aerodynamic tank & side fairings
      { geo: buildBeveledBoxGeo(0.56, 0.34, 0.76, 0.1, 2), color: primary, y: 0.82, z: -0.18 },
      { geo: buildBeveledBoxGeo(0.16, 0.04, 0.72, 0.015, 1), color: stripe, y: 0.995, z: -0.18 },
      { geo: buildBeveledBoxGeo(0.14, 0.34, 0.58, 0.04, 2), color: secondary, x: -0.26, y: 0.62, z: -0.24 },
      { geo: buildBeveledBoxGeo(0.14, 0.34, 0.58, 0.04, 2), color: secondary, x: 0.26, y: 0.62, z: -0.24 },
      // Tapered Alcantara seat & rear aero cowl
      { geo: buildBeveledBoxGeo(0.38, 0.14, 0.48, 0.05, 2), color: '#1E1E24', y: 0.76, z: 0.34 },
      { geo: buildBeveledBoxGeo(0.36, 0.18, 0.44, 0.06, 2), color: primary, y: 0.86, z: 0.72, rx: -0.12 },
      { geo: buildBeveledBoxGeo(0.16, 0.04, 0.38, 0.015, 1), color: stripe, y: 0.96, z: 0.72, rx: -0.12 },
      // Rear fender & license bracket
      { geo: buildBeveledBoxGeo(0.24, 0.18, 0.14, 0.03, 1), color: '#1E1E24', y: 0.64, z: 0.98 },
    ]);

    const fGeo = mergeColoredGeometries([
      // Inverted gold Ohlins USD cylindrical forks
      { geo: new THREE.CylinderGeometry(0.048, 0.042, 0.72, 8), color: '#D4AF37', x: -0.18, y: 0.58, z: 0, rx: 0.12 },
      { geo: new THREE.CylinderGeometry(0.048, 0.042, 0.72, 8), color: '#D4AF37', x: 0.18, y: 0.58, z: 0, rx: 0.12 },
      // Sculpted front nose cowl & tinted aero screen
      { geo: buildBeveledBoxGeo(0.48, 0.34, 0.44, 0.09, 2), color: primary, y: 0.86, z: -0.1, rx: -0.18 },
      { geo: buildBeveledBoxGeo(0.22, 0.16, 0.04, 0.015, 1), color: stripe, y: 0.88, z: -0.32, rx: -0.18 },
      { geo: buildBeveledBoxGeo(0.36, 0.18, 0.22, 0.04, 2), color: '#0F172A', y: 1.07, z: -0.02, rx: 0.38 },
      // Tapered clip-on handlebars & grips
      { geo: new THREE.CylinderGeometry(0.036, 0.036, 0.8, 8), color: '#1E1E24', y: 0.98, z: 0.1, rz: Math.PI / 2 },
      { geo: new THREE.CylinderGeometry(0.046, 0.046, 0.12, 8), color: secondary, x: -0.4, y: 0.98, z: 0.1, rz: Math.PI / 2 },
      { geo: new THREE.CylinderGeometry(0.046, 0.046, 0.12, 8), color: secondary, x: 0.4, y: 0.98, z: 0.1, rz: Math.PI / 2 },
      { geo: buildBeveledBoxGeo(0.26, 0.08, 0.34, 0.03, 1), color: primary, y: 0.48, z: -0.06 },
    ]);

    // Round radial motorcycle wheel with tire rubber, dark alloy hub & gold rim spoke bars
    const wGeo = mergeColoredGeometries([
      { geo: new THREE.CylinderGeometry(0.31, 0.31, 0.22, 16), color: '#17171C', rz: Math.PI / 2 },
      { geo: new THREE.CylinderGeometry(0.18, 0.18, 0.23, 12), color: '#2F333D', rz: Math.PI / 2 },
      { geo: buildBeveledBoxGeo(0.24, 0.07, 0.35, 0.015, 1), color: '#D4AF37' },
      { geo: buildBeveledBoxGeo(0.24, 0.35, 0.07, 0.015, 1), color: '#D4AF37' },
    ]);

    // Rider with sculpted racing leathers, aerodynamic arms & round low-poly helmet
    const rParts: ColoredGeometryPart[] = [
      { geo: new THREE.CylinderGeometry(0.08, 0.07, 0.44, 7), color: '#1E1E24', x: -0.22, y: 0.56, z: 0.16, rx: -0.22 },
      { geo: new THREE.CylinderGeometry(0.08, 0.07, 0.44, 7), color: '#1E1E24', x: 0.22, y: 0.56, z: 0.16, rx: -0.22 },
      { geo: buildBeveledBoxGeo(0.5, 0.52, 0.32, 0.09, 2), color: primary, y: 1.12, z: 0.14, rx: 0.18 },
      { geo: buildBeveledBoxGeo(0.16, 0.46, 0.34, 0.04, 1), color: stripe, y: 1.14, z: 0.16, rx: 0.18 },
      { geo: new THREE.CylinderGeometry(0.07, 0.06, 0.52, 7), color: '#1E1E24', x: -0.27, y: 1.06, z: -0.2, rx: 1.28 },
      { geo: new THREE.CylinderGeometry(0.07, 0.06, 0.52, 7), color: '#1E1E24', x: 0.27, y: 1.06, z: -0.2, rx: 1.28 },
      { geo: new THREE.IcosahedronGeometry(0.23, 2), color: primary, y: 1.56, z: -0.02 },
      { geo: buildBeveledBoxGeo(0.16, 0.05, 0.38, 0.02, 1), color: stripe, y: 1.77, z: -0.02 },
      { geo: buildBeveledBoxGeo(0.32, 0.15, 0.1, 0.03, 1), color: '#0F172A', y: 1.56, z: -0.21 },
    ];
    const rGeo = mergeColoredGeometries(rParts);

    return {
      chassisGeo: cGeo,
      frontForkGeo: fGeo,
      wheelGeo: wGeo,
      riderGeo: rGeo,
      plateTex: createPlateTexture(),
    };
  }, [isLotus]);

  useEffect(() => {
    return () => {
      chassisGeo.dispose();
      frontForkGeo.dispose();
      wheelGeo.dispose();
      riderGeo.dispose();
      plateTex.dispose();
    };
  }, [chassisGeo, frontForkGeo, wheelGeo, riderGeo, plateTex]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const spin = speedRef.current * dt * 1.45;
    if (frontWheelRef.current) frontWheelRef.current.rotation.x -= spin;
    if (rearWheelRef.current) rearWheelRef.current.rotation.x -= spin;
    if (frontAssemblyRef.current) {
      frontAssemblyRef.current.rotation.y = THREE.MathUtils.lerp(
        frontAssemblyRef.current.rotation.y,
        steerRef.current * 0.42,
        0.22,
      );
    }

    const boost =
      boostingRef.current ||
      launchControlState.revLevel > 0.72 ||
      launchControlState.autoDriveTimer > 0;
    const flicker = 0.85 + Math.random() * 0.5;
    if (flameLeftRef.current) {
      flameLeftRef.current.visible = boost;
      flameLeftRef.current.scale.set(1, flicker * 1.55, 1);
    }
    if (flameRightRef.current) {
      flameRightRef.current.visible = boost;
      flameRightRef.current.scale.set(1, flicker * 1.55, 1);
    }

    if (brakeMatRef.current) {
      brakeMatRef.current.emissiveIntensity = brakingRef.current ? 2.6 : 0.7;
    }
  });

  const isNight = timeOfDay === 'night';

  return (
    <group position={[0, -0.45, 0]}>
      <mesh geometry={chassisGeo} material={STYLIZED_LOWPOLY_MATERIAL} castShadow receiveShadow />
      <mesh geometry={riderGeo} material={STYLIZED_LOWPOLY_MATERIAL} castShadow receiveShadow />

      <mesh
        ref={rearWheelRef}
        geometry={wheelGeo}
        material={STYLIZED_LOWPOLY_MATERIAL}
        position={[0, 0.31, 0.82]}
        castShadow
        receiveShadow
      />

      <group ref={frontAssemblyRef} position={[0, 0, -0.74]}>
        <mesh geometry={frontForkGeo} material={STYLIZED_LOWPOLY_MATERIAL} castShadow receiveShadow />
        <mesh
          ref={frontWheelRef}
          geometry={wheelGeo}
          material={STYLIZED_LOWPOLY_MATERIAL}
          position={[0, 0.31, -0.08]}
          castShadow
          receiveShadow
        />
        <mesh position={[0, 0.84, -0.32]}>
          <boxGeometry args={[0.28, 0.13, 0.07]} />
          <meshStandardMaterial
            color="#FFFBEB"
            emissive="#FEF08A"
            emissiveIntensity={isNight ? 3.2 : 0.9}
          />
        </mesh>
        {isNight && (
          <group position={[0, 0.78, -0.42]}>
            <pointLight color="#FEF08A" intensity={8} distance={18} decay={1.8} />
            <mesh position={[0, -0.32, -3.2]} rotation={[-Math.PI / 2 - 0.12, 0, 0]}>
              <coneGeometry args={[2.1, 6.2, 16, 1, true]} />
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
      </group>

      <mesh position={[0, 0.64, 1.06]}>
        <planeGeometry args={[0.42, 0.16]} />
        <meshStandardMaterial map={plateTex} roughness={0.6} />
      </mesh>

      <mesh position={[0, 0.85, 0.95]}>
        <boxGeometry args={[0.26, 0.08, 0.06]} />
        <meshStandardMaterial
          ref={brakeMatRef}
          color="#FF1E1E"
          emissive="#FF0000"
          emissiveIntensity={0.7}
        />
      </mesh>

      <mesh
        ref={flameLeftRef}
        position={[-0.22, 0.44, 1.24]}
        rotation={[Math.PI / 2, 0, 0]}
        visible={false}
      >
        <coneGeometry args={[0.08, 0.45, 7]} />
        <meshBasicMaterial color={isLotus ? '#FACC15' : '#38BDF8'} />
      </mesh>
      <mesh
        ref={flameRightRef}
        position={[0.22, 0.44, 1.24]}
        rotation={[Math.PI / 2, 0, 0]}
        visible={false}
      >
        <coneGeometry args={[0.08, 0.45, 7]} />
        <meshBasicMaterial color={isLotus ? '#D4AF37' : '#FB923C'} />
      </mesh>
    </group>
  );
}
