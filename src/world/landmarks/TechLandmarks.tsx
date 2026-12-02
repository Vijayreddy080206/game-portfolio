import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { CuboidCollider, RigidBody } from '@react-three/rapier';
import {
  buildBeveledBoxGeo,
  mergeColoredGeometries,
  STYLIZED_LOWPOLY_MATERIAL,
  type ColoredGeometryPart,
} from '../../engine/voxelBuilder';
import { useWorldStore } from '../../store/useWorldStore';
import { soundEngine } from '../../engine/SoundEngine';

const STATIC_OBSTACLE_USER_DATA = { isStaticObstacle: true };

/**
 * V6 Asymmetric Stylized Low-Poly Project Landmarks aligned 1:1 with pull-off bays:
 * - Hospital Readmission Med-Lab ([52, -59.5])
 * - GenAI Knowledge Dome ([95.5, -49])
 * - YouTube Multi-Agent Studio ([78, -71.5])
 * - Ionic Pulse Wealth Tower ([96, -9])
 * - Hoshitha Boutique ([107.5, 17.5])
 */
export function TechLandmarks() {
  const timeOfDay = useWorldStore((s) => s.timeOfDay);
  const openDrawer = useWorldStore((s) => s.openDrawer);

  const medCrossRef = useRef<THREE.Mesh>(null);
  const dataOrbitRef = useRef<THREE.Group>(null);
  const ytDishRef = useRef<THREE.Mesh>(null);
  const wealthBarsRef = useRef<THREE.Group>(null);
  const boutiqueWindowRef = useRef<THREE.MeshStandardMaterial>(null);

  const {
    medLabGeo,
    medCrossGeo,
    domeGeo,
    orbitOrbGeo,
    studioGeo,
    dishGeo,
    towerGeo,
    boutiqueGeo,
  } = useMemo(() => {
    // 1. Hospital Readmission Med-Lab ([52, -59.5])
    const medParts: ColoredGeometryPart[] = [
      { geo: buildBeveledBoxGeo(9.4, 0.2, 7.4, 0.05, 1), color: '#CBD5E1', y: 0.1 },
      { geo: buildBeveledBoxGeo(3.6, 0.16, 1.0, 0.04, 1), color: '#94A3B8', y: 0.18, z: 3.8 },
      { geo: buildBeveledBoxGeo(7.8, 3.6, 5.8, 0.14, 2), color: '#F8FAFC', y: 2.0 },
      { geo: buildBeveledBoxGeo(3.6, 2.6, 4.8, 0.12, 2), color: '#E2E8F0', x: -2.4, y: 1.5, z: -0.4 },
      { geo: buildBeveledBoxGeo(8.4, 0.42, 6.4, 0.1, 2), color: '#14B8A6', y: 3.95 },
      { geo: buildBeveledBoxGeo(3.4, 0.3, 1.5, 0.06, 2), color: '#0D9488', y: 1.65, z: 3.4 },
      { geo: buildBeveledBoxGeo(2.0, 2.1, 0.18, 0.03, 1), color: '#0F172A', y: 1.05, z: 2.94 },
      { geo: buildBeveledBoxGeo(0.18, 0.65, 5.0, 0.03, 1), color: '#14B8A6', x: -3.95, y: 2.0 },
      { geo: buildBeveledBoxGeo(0.18, 0.65, 5.0, 0.03, 1), color: '#14B8A6', x: 3.95, y: 2.0 },
      { geo: new THREE.CylinderGeometry(0.75, 0.75, 0.6, 10), color: '#64748B', x: 2.0, y: 4.45, z: -1.4 },
    ];
    const mcGeo = mergeColoredGeometries([
      { geo: buildBeveledBoxGeo(1.9, 0.56, 0.56, 0.08, 2), color: '#EF4444' },
      { geo: buildBeveledBoxGeo(0.56, 1.9, 0.56, 0.08, 2), color: '#EF4444' },
    ]);

    // 2. GenAI Geodesic Knowledge Dome ([95.5, -49])
    const domeParts: ColoredGeometryPart[] = [
      { geo: buildBeveledBoxGeo(9.8, 0.24, 9.8, 0.06, 1), color: '#1E293B', y: 0.12 },
      { geo: buildBeveledBoxGeo(1.4, 0.2, 4.2, 0.04, 1), color: '#475569', x: 4.9, y: 0.15 },
      { geo: new THREE.CylinderGeometry(4.2, 4.7, 2.4, 8), color: '#312E81', y: 1.4, ry: Math.PI / 8 },
      { geo: new THREE.CylinderGeometry(2.9, 4.1, 1.35, 8), color: '#4338CA', y: 3.2, ry: Math.PI / 8 },
      { geo: new THREE.CylinderGeometry(1.5, 2.85, 1.0, 8), color: '#06B6D4', y: 4.35, ry: Math.PI / 8 },
      { geo: new THREE.IcosahedronGeometry(1.05, 1), color: '#67E8F9', y: 5.15 },
      { geo: buildBeveledBoxGeo(0.45, 2.4, 2.6, 0.06, 1), color: '#06B6D4', x: 4.1, y: 1.3 },
    ];
    const orbGeo = new THREE.OctahedronGeometry(0.48, 0);
    orbGeo.computeBoundingBox();
    orbGeo.computeBoundingSphere();

    // 3. YouTube Multi-Agent Broadcast Studio ([78, -71.5])
    const sParts: ColoredGeometryPart[] = [
      { geo: buildBeveledBoxGeo(9.4, 0.2, 8.2, 0.05, 1), color: '#18181B', y: 0.1 },
      { geo: buildBeveledBoxGeo(7.6, 4.2, 6.6, 0.14, 2), color: '#27272A', y: 2.3 },
      { geo: buildBeveledBoxGeo(0.28, 3.3, 5.6, 0.06, 2), color: '#DC2626', x: 3.86, y: 2.5 },
      { geo: new THREE.ConeGeometry(1.2, 0.45, 3), color: '#F8FAFC', x: 4.08, y: 2.5, z: 0, rx: Math.PI / 2, rz: -Math.PI / 2 },
      { geo: buildBeveledBoxGeo(8.2, 0.35, 7.2, 0.08, 2), color: '#EF4444', y: 4.55 },
      { geo: new THREE.CylinderGeometry(0.14, 0.18, 2.8, 8), color: '#64748B', x: 4.5, y: 1.4, z: 3.5 },
      { geo: new THREE.CylinderGeometry(0.12, 0.12, 1.6, 8), color: '#94A3B8', x: 4.8, y: 2.75, z: 2.9, rx: Math.PI / 2 },
    ];
    const dishParts: ColoredGeometryPart[] = [
      { geo: new THREE.CylinderGeometry(0.12, 0.15, 1.1, 8), color: '#CBD5E1', y: 0.55 },
      { geo: new THREE.ConeGeometry(0.95, 0.55, 12), color: '#F8FAFC', y: 1.25, z: 0.05, rx: Math.PI / 2 },
      { geo: new THREE.IcosahedronGeometry(0.22, 1), color: '#EF4444', y: 1.25, z: 0.28 },
    ];

    // 4. Ionic Pulse UHNI Wealth Tower ([96, -9])
    const tBoxes: ColoredGeometryPart[] = [
      { geo: buildBeveledBoxGeo(10.0, 0.24, 10.0, 0.06, 1), color: '#1E293B', y: 0.12 },
      { geo: buildBeveledBoxGeo(1.6, 0.2, 4.4, 0.04, 1), color: '#475569', x: -4.9, y: 0.14 },
      { geo: buildBeveledBoxGeo(7.0, 1.8, 7.0, 0.12, 2), color: '#1D4ED8', y: 1.1 },
      { geo: buildBeveledBoxGeo(6.4, 6.8, 6.4, 0.14, 2), color: '#0F172A', y: 5.4 },
      { geo: buildBeveledBoxGeo(5.2, 1.4, 5.2, 0.1, 2), color: '#1E3A8A', y: 9.5 },
      { geo: new THREE.CylinderGeometry(0.18, 0.28, 2.2, 8), color: '#FACC15', y: 11.2 },
    ];
    for (const [fx, fz] of [[-3.3, -3.3], [3.3, -3.3], [-3.3, 3.3], [3.3, 3.3]]) {
      tBoxes.push({
        geo: buildBeveledBoxGeo(0.55, 7.4, 0.55, 0.08, 1),
        color: '#3B82F6',
        x: fx,
        y: 5.2,
        z: fz,
      });
    }

    // 5. Hoshitha Boutique (Full-Stack MERN, [107.5, 17.5])
    const bBoxes: ColoredGeometryPart[] = [
      { geo: buildBeveledBoxGeo(9.2, 0.2, 8.2, 0.05, 1), color: '#F1F5F9', y: 0.1 },
      { geo: buildBeveledBoxGeo(1.2, 0.18, 4.0, 0.04, 1), color: '#F43F5E', x: -4.5, y: 0.14 },
      { geo: buildBeveledBoxGeo(7.4, 3.5, 6.4, 0.14, 2), color: '#FFF1F2', y: 1.95 },
      { geo: buildBeveledBoxGeo(7.8, 0.48, 6.8, 0.1, 2), color: '#F43F5E', y: 3.92 },
      { geo: buildBeveledBoxGeo(1.9, 0.45, 5.8, 0.06, 2), color: '#FB7185', x: -4.25, y: 2.35 },
      { geo: buildBeveledBoxGeo(0.35, 1.9, 5.0, 0.04, 1), color: '#0F172A', x: -3.72, y: 1.25 },
      { geo: buildBeveledBoxGeo(1.0, 1.1, 1.0, 0.08, 1), color: '#38BDF8', x: -4.2, y: 0.75, z: -2.0 },
      { geo: buildBeveledBoxGeo(1.0, 1.1, 1.0, 0.08, 1), color: '#FACC15', x: -4.2, y: 0.75, z: 2.0 },
    ];

    return {
      medLabGeo: mergeColoredGeometries(medParts),
      medCrossGeo: mcGeo,
      domeGeo: mergeColoredGeometries(domeParts),
      orbitOrbGeo: orbGeo,
      studioGeo: mergeColoredGeometries(sParts),
      dishGeo: mergeColoredGeometries(dishParts),
      towerGeo: mergeColoredGeometries(tBoxes),
      boutiqueGeo: mergeColoredGeometries(bBoxes),
    };
  }, []);

  useEffect(() => {
    return () => {
      medLabGeo.dispose();
      medCrossGeo.dispose();
      domeGeo.dispose();
      orbitOrbGeo.dispose();
      studioGeo.dispose();
      dishGeo.dispose();
      towerGeo.dispose();
      boutiqueGeo.dispose();
    };
  }, [
    medLabGeo,
    medCrossGeo,
    domeGeo,
    orbitOrbGeo,
    studioGeo,
    dishGeo,
    towerGeo,
    boutiqueGeo,
  ]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (medCrossRef.current) {
      medCrossRef.current.rotation.y = t * 1.4;
    }
    if (dataOrbitRef.current) {
      dataOrbitRef.current.rotation.y = t * 0.85;
      dataOrbitRef.current.position.y = 6.2 + Math.sin(t * 2.1) * 0.22;
    }
    if (ytDishRef.current) {
      ytDishRef.current.rotation.y = Math.sin(t * 0.9) * 0.85;
    }
    if (wealthBarsRef.current) {
      wealthBarsRef.current.children.forEach((bar, i) => {
        const s = 0.7 + 0.55 * (0.5 + 0.5 * Math.sin(t * 2.2 + i * 1.1));
        bar.scale.y = s;
        bar.position.y = s * 0.95;
      });
    }
    if (boutiqueWindowRef.current) {
      boutiqueWindowRef.current.emissiveIntensity =
        timeOfDay === 'night' ? 2.2 : timeOfDay === 'sunset' ? 1.2 : 0.45;
    }
  });

  const isLit = timeOfDay === 'night' || timeOfDay === 'sunset';
  const winGlow = timeOfDay === 'night' ? 2.1 : timeOfDay === 'sunset' ? 1.2 : 0.35;

  const clickBind = (id: string) => ({
    onClick: (e: { stopPropagation: () => void }) => {
      e.stopPropagation();
      soundEngine.playUiChime();
      openDrawer(id);
    },
    onPointerOver: () => {
      document.body.style.cursor = 'pointer';
    },
    onPointerOut: () => {
      document.body.style.cursor = 'auto';
    },
  });

  return (
    <group>
      {/* 1. Hospital Readmission Med-Lab ([52, 0, -59.5]) */}
      <group position={[52, 0, -59.5]} {...clickBind('hospital-ml')}>
        <RigidBody type="fixed" colliders={false} userData={STATIC_OBSTACLE_USER_DATA}>
          <CuboidCollider args={[4.2, 2.2, 3.2]} position={[0, 2.2, 0]} />
        </RigidBody>
        <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[10.4, 8.4]} />
          <meshBasicMaterial color="#0F172A" transparent opacity={0.26} depthWrite={false} />
        </mesh>
        <mesh geometry={medLabGeo} material={STYLIZED_LOWPOLY_MATERIAL} castShadow receiveShadow />
        <mesh
          ref={medCrossRef}
          geometry={medCrossGeo}
          material={STYLIZED_LOWPOLY_MATERIAL}
          position={[0, 5.15, 0]}
          castShadow
        />
        {[-2.2, 2.2].map((wx, i) => (
          <mesh key={i} position={[wx, 2.05, 2.93]}>
            <boxGeometry args={[1.35, 1.15, 0.1]} />
            <meshStandardMaterial color="#99F6E4" emissive="#2DD4BF" emissiveIntensity={winGlow} />
          </mesh>
        ))}
      </group>

      {/* 2. GenAI Geodesic Knowledge Dome ([95.5, 0, -49]) facing -X bay */}
      <group position={[95.5, 0, -49]} rotation={[0, Math.PI, 0]} {...clickBind('genai-rag')}>
        <RigidBody type="fixed" colliders={false} userData={STATIC_OBSTACLE_USER_DATA}>
          <CuboidCollider args={[4.4, 2.6, 4.4]} position={[0, 2.6, 0]} />
        </RigidBody>
        <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[10.8, 10.8]} />
          <meshBasicMaterial color="#0F172A" transparent opacity={0.28} depthWrite={false} />
        </mesh>
        <mesh geometry={domeGeo} material={STYLIZED_LOWPOLY_MATERIAL} castShadow receiveShadow />
        <group ref={dataOrbitRef} position={[0, 6.2, 0]}>
          {[0, 1, 2, 3].map((idx) => {
            const ang = (idx * Math.PI) / 2;
            return (
              <mesh
                key={idx}
                geometry={orbitOrbGeo}
                position={[Math.cos(ang) * 2.6, 0, Math.sin(ang) * 2.6]}
                castShadow
              >
                <meshStandardMaterial color="#22D3EE" emissive="#06B6D4" emissiveIntensity={0.85} />
              </mesh>
            );
          })}
        </group>
        <mesh position={[4.3, 1.3, 0]}>
          <boxGeometry args={[0.1, 2.1, 2.1]} />
          <meshStandardMaterial
            color="#67E8F9"
            emissive="#06B6D4"
            emissiveIntensity={isLit ? 2.4 : 0.85}
          />
        </mesh>
      </group>

      {/* 3. YouTube Multi-Agent Broadcast Studio ([78, 0, -71.5]) facing +Z bay */}
      <group position={[78, 0, -71.5]} rotation={[0, -Math.PI / 2, 0]} {...clickBind('youtube-agents')}>
        <RigidBody type="fixed" colliders={false} userData={STATIC_OBSTACLE_USER_DATA}>
          <CuboidCollider args={[4.2, 2.4, 3.6]} position={[0, 2.4, 0]} />
        </RigidBody>
        <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[10.2, 9.2]} />
          <meshBasicMaterial color="#0F172A" transparent opacity={0.28} depthWrite={false} />
        </mesh>
        <mesh geometry={studioGeo} material={STYLIZED_LOWPOLY_MATERIAL} castShadow receiveShadow />
        <mesh
          ref={ytDishRef}
          geometry={dishGeo}
          material={STYLIZED_LOWPOLY_MATERIAL}
          position={[0, 4.7, 0]}
          castShadow
        />
        <mesh position={[0, 2.2, 3.33]}>
          <boxGeometry args={[4.2, 1.1, 0.08]} />
          <meshStandardMaterial color="#FCA5A5" emissive="#EF4444" emissiveIntensity={winGlow} />
        </mesh>
        {isLit && (
          <pointLight position={[4.8, 2.5, 0]} color="#F87171" intensity={6} distance={14} />
        )}
      </group>

      {/* 4. Ionic Pulse UHNI Wealth Tower ([96, 0, -9]) facing -X bay */}
      <group position={[96, 0, -9]} {...clickBind('ionic-pulse')}>
        <RigidBody type="fixed" colliders={false} userData={STATIC_OBSTACLE_USER_DATA}>
          <CuboidCollider args={[3.7, 5.2, 3.7]} position={[0, 5.2, 0]} />
        </RigidBody>
        <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[11.2, 11.2]} />
          <meshBasicMaterial color="#0F172A" transparent opacity={0.3} depthWrite={false} />
        </mesh>
        <mesh geometry={towerGeo} material={STYLIZED_LOWPOLY_MATERIAL} castShadow receiveShadow />
        <mesh position={[-3.33, 5.1, 0]}>
          <boxGeometry args={[0.08, 6.8, 4.4]} />
          <meshStandardMaterial color="#60A5FA" emissive="#3B82F6" emissiveIntensity={winGlow} />
        </mesh>
        <mesh position={[0, 5.1, 3.33]}>
          <boxGeometry args={[4.4, 6.8, 0.08]} />
          <meshStandardMaterial color="#93C5FD" emissive="#3B82F6" emissiveIntensity={winGlow} />
        </mesh>
        <group ref={wealthBarsRef} position={[-4.5, 0.28, 0]}>
          {[
            { z: -2.1, c: '#38BDF8' },
            { z: -0.7, c: '#FACC15' },
            { z: 0.7, c: '#22C55E' },
            { z: 2.1, c: '#60A5FA' },
          ].map((b, i) => (
            <mesh key={i} position={[0, 0.95, b.z]} castShadow>
              <cylinderGeometry args={[0.42, 0.42, 1.9, 8]} />
              <meshStandardMaterial color={b.c} roughness={0.7} />
            </mesh>
          ))}
        </group>
      </group>

      {/* 5. Hoshitha Boutique ([107.5, 0, 17.5]) facing -X bay */}
      <group position={[107.5, 0, 17.5]} {...clickBind('hoshitha-boutique')}>
        <RigidBody type="fixed" colliders={false} userData={STATIC_OBSTACLE_USER_DATA}>
          <CuboidCollider args={[4.0, 2.2, 3.4]} position={[0, 2.2, 0]} />
        </RigidBody>
        <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[10.0, 9.0]} />
          <meshBasicMaterial color="#0F172A" transparent opacity={0.26} depthWrite={false} />
        </mesh>
        <mesh geometry={boutiqueGeo} material={STYLIZED_LOWPOLY_MATERIAL} castShadow receiveShadow />
        <mesh position={[-3.73, 1.25, 0]}>
          <boxGeometry args={[0.08, 1.7, 4.6]} />
          <meshStandardMaterial
            ref={boutiqueWindowRef}
            color="#FDE68A"
            emissive="#F59E0B"
            emissiveIntensity={0.45}
          />
        </mesh>
        <mesh position={[0, 2.1, 3.22]}>
          <boxGeometry args={[3.4, 1.2, 0.08]} />
          <meshStandardMaterial color="#FDE68A" emissive="#F59E0B" emissiveIntensity={winGlow} />
        </mesh>
      </group>
    </group>
  );
}
