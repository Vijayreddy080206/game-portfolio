import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { CuboidCollider, RigidBody } from '@react-three/rapier';
import { buildVoxelGeometry, MATTE_VOXEL_MATERIAL, type VoxelBox } from '../../engine/voxelBuilder';
import { useWorldStore } from '../../store/useWorldStore';
import { soundEngine } from '../../engine/SoundEngine';

const STATIC_OBSTACLE_USER_DATA = { isStaticObstacle: true };

/**
 * Upgraded V2 Project Landmarks (aligned with dedicated pull-off parking bays):
 * - Hospital Readmission Med-Lab ([-20, -3])
 * - GenAI Knowledge Dome ([-63, -6])
 * - YouTube Multi-Agent Studio ([-63, -32])
 * - Ionic Pulse Wealth Tower ([63, -6])
 * - Hoshitha Boutique ([63, -32])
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
    orbitCubeGeo,
    studioGeo,
    dishGeo,
    towerGeo,
    boutiqueGeo,
  } = useMemo(() => {
    // 1. Hospital Readmission Med-Lab ([-20, -3])
    const mBoxes: VoxelBox[] = [
      { x: 0, y: 0.1, z: 0, w: 9.4, h: 0.2, d: 7.4, color: '#CBD5E1' },
      // Entrance steps facing +Z toward [-20, 4.8] bay
      { x: 0, y: 0.18, z: 3.8, w: 3.6, h: 0.16, d: 1.0, color: '#94A3B8' },
      // Main stepped clinic block + side wing
      { x: 0, y: 2.0, z: 0, w: 7.8, h: 3.6, d: 5.8, color: '#F8FAFC' },
      { x: -2.4, y: 1.5, z: -0.4, w: 3.6, h: 2.6, d: 4.8, color: '#E2E8F0' },
      { x: 0, y: 3.95, z: 0, w: 8.4, h: 0.4, d: 6.4, color: '#14B8A6' },
      // Ambulance bay awning & glass doors
      { x: 0, y: 1.65, z: 3.4, w: 3.4, h: 0.3, d: 1.5, color: '#0D9488' },
      { x: 0, y: 1.05, z: 2.94, w: 2.0, h: 2.1, d: 0.18, color: '#0F172A' },
      // Teal accent fins & rooftop HVAC
      { x: -3.95, y: 2.0, z: 0, w: 0.18, h: 0.65, d: 5.0, color: '#14B8A6' },
      { x: 3.95, y: 2.0, z: 0, w: 0.18, h: 0.65, d: 5.0, color: '#14B8A6' },
      { x: 2.0, y: 4.45, z: -1.4, w: 1.6, h: 0.6, d: 1.4, color: '#64748B' },
    ];
    const mcBoxes: VoxelBox[] = [
      { x: 0, y: 0, z: 0, w: 1.9, h: 0.58, d: 0.58, color: '#EF4444' },
      { x: 0, y: 0, z: 0, w: 0.58, h: 1.9, d: 0.58, color: '#EF4444' },
    ];

    // 2. GenAI Knowledge Dome ([-63, -6])
    const dBoxes: VoxelBox[] = [
      { x: 0, y: 0.12, z: 0, w: 9.8, h: 0.24, d: 9.8, color: '#1E293B' },
      { x: 4.9, y: 0.15, z: 0, w: 1.4, h: 0.2, d: 4.2, color: '#475569' },
      { x: 0, y: 1.45, z: 0, w: 8.0, h: 2.5, d: 8.0, color: '#312E81' },
      { x: 0, y: 3.2, z: 0, w: 6.4, h: 1.3, d: 6.4, color: '#4338CA' },
      { x: 0, y: 4.25, z: 0, w: 4.5, h: 0.95, d: 4.5, color: '#06B6D4' },
      { x: 0, y: 5.05, z: 0, w: 2.4, h: 0.65, d: 2.4, color: '#67E8F9' },
      // Architectural buttresses
      { x: -4.1, y: 1.4, z: -4.1, w: 0.6, h: 2.6, d: 0.6, color: '#06B6D4' },
      { x: 4.1, y: 1.4, z: -4.1, w: 0.6, h: 2.6, d: 0.6, color: '#06B6D4' },
      { x: -4.1, y: 1.4, z: 4.1, w: 0.6, h: 2.6, d: 0.6, color: '#06B6D4' },
      { x: 4.1, y: 1.4, z: 4.1, w: 0.6, h: 2.6, d: 0.6, color: '#06B6D4' },
      // Cyan portal facing +X toward [-54.5, -6]
      { x: 4.05, y: 1.3, z: 0, w: 0.35, h: 2.4, d: 2.6, color: '#06B6D4' },
    ];
    const ocBoxes: VoxelBox[] = [
      { x: 0, y: 0, z: 0, w: 0.78, h: 0.78, d: 0.78, color: '#22D3EE' },
    ];

    // 3. YouTube Multi-Agent Studio ([-63, -32])
    const sBoxes: VoxelBox[] = [
      { x: 0, y: 0.1, z: 0, w: 9.4, h: 0.2, d: 8.2, color: '#18181B' },
      { x: 0, y: 2.3, z: 0, w: 7.6, h: 4.2, d: 6.6, color: '#27272A' },
      // Crimson studio facade facing +X toward [-54.5, -32]
      { x: 3.85, y: 2.5, z: 0, w: 0.26, h: 3.3, d: 5.6, color: '#DC2626' },
      // Giant stepped voxel Play Button emblem
      { x: 4.02, y: 2.5, z: -0.75, w: 0.3, h: 1.9, d: 0.55, color: '#F8FAFC' },
      { x: 4.02, y: 2.5, z: -0.15, w: 0.3, h: 1.3, d: 0.55, color: '#F8FAFC' },
      { x: 4.02, y: 2.5, z: 0.45, w: 0.3, h: 0.7, d: 0.55, color: '#F8FAFC' },
      // Rooftop trim & studio crane prop
      { x: 0, y: 4.55, z: 0, w: 8.2, h: 0.35, d: 7.2, color: '#EF4444' },
      { x: 4.5, y: 1.4, z: 3.5, w: 0.3, h: 2.8, d: 0.3, color: '#64748B' },
      { x: 4.8, y: 2.75, z: 2.9, w: 0.25, h: 0.25, d: 1.6, color: '#94A3B8' },
    ];
    const dishBoxes: VoxelBox[] = [
      { x: 0, y: 0.55, z: 0, w: 0.24, h: 1.1, d: 0.24, color: '#CBD5E1' },
      { x: 0, y: 1.25, z: 0, w: 1.6, h: 0.95, d: 0.22, color: '#F8FAFC' },
      { x: 0, y: 1.25, z: 0.28, w: 0.38, h: 0.38, d: 0.42, color: '#EF4444' },
    ];

    // 4. Ionic Pulse Wealth Tower ([63, -6])
    const tBoxes: VoxelBox[] = [
      { x: 0, y: 0.14, z: 0, w: 10.2, h: 0.28, d: 10.2, color: '#1E293B' },
      // Stepped glass-and-gold financial skyscraper
      { x: 0, y: 4.4, z: 0, w: 6.6, h: 8.6, d: 6.6, color: '#1D4ED8' },
      { x: 0, y: 9.4, z: 0, w: 5.0, h: 1.5, d: 5.0, color: '#2563EB' },
      { x: 0, y: 10.5, z: 0, w: 3.4, h: 0.8, d: 3.4, color: '#1E40AF' },
      // Gold corner architectural columns
      { x: -3.35, y: 4.4, z: -3.35, w: 0.4, h: 8.8, d: 0.4, color: '#D4AF37' },
      { x: 3.35, y: 4.4, z: -3.35, w: 0.4, h: 8.8, d: 0.4, color: '#D4AF37' },
      { x: -3.35, y: 4.4, z: 3.35, w: 0.4, h: 8.8, d: 0.4, color: '#D4AF37' },
      { x: 3.35, y: 4.4, z: 3.35, w: 0.4, h: 8.8, d: 0.4, color: '#D4AF37' },
      // Gold crown spire
      { x: 0, y: 11.6, z: 0, w: 0.45, h: 1.8, d: 0.45, color: '#FACC15' },
      // Entrance canopy facing -X toward [54.5, -6]
      { x: -3.9, y: 1.75, z: 0, w: 1.6, h: 0.35, d: 3.4, color: '#D4AF37' },
    ];

    // 5. Hoshitha Boutique ([63, -32])
    const bBoxes: VoxelBox[] = [
      { x: 0, y: 0.1, z: 0, w: 9.2, h: 0.2, d: 8.0, color: '#E2E8F0' },
      { x: 0, y: 2.0, z: 0, w: 7.4, h: 3.8, d: 6.4, color: '#FFF1F2' },
      { x: 0, y: 4.1, z: 0, w: 7.9, h: 0.45, d: 6.9, color: '#F43F5E' },
      // Striped rose/gold awning facing -X toward [54.5, -32]
      { x: -4.1, y: 2.45, z: -2.0, w: 1.5, h: 0.34, d: 1.0, color: '#F43F5E' },
      { x: -4.1, y: 2.45, z: -1.0, w: 1.5, h: 0.34, d: 1.0, color: '#FDE047' },
      { x: -4.1, y: 2.45, z: 0.0, w: 1.5, h: 0.34, d: 1.0, color: '#F43F5E' },
      { x: -4.1, y: 2.45, z: 1.0, w: 1.5, h: 0.34, d: 1.0, color: '#FDE047' },
      { x: -4.1, y: 2.45, z: 2.0, w: 1.5, h: 0.34, d: 1.0, color: '#F43F5E' },
      { x: -3.75, y: 3.35, z: 0, w: 0.28, h: 0.72, d: 4.5, color: '#D4AF37' },
      // Potted entrance planters
      { x: -4.2, y: 0.45, z: -2.7, w: 0.75, h: 0.7, d: 0.75, color: '#A55E3A' },
      { x: -4.2, y: 1.05, z: -2.7, w: 0.65, h: 0.65, d: 0.65, color: '#4CA030' },
      { x: -4.2, y: 0.45, z: 2.7, w: 0.75, h: 0.7, d: 0.75, color: '#A55E3A' },
      { x: -4.2, y: 1.05, z: 2.7, w: 0.65, h: 0.65, d: 0.65, color: '#4CA030' },
    ];

    return {
      medLabGeo: buildVoxelGeometry(mBoxes),
      medCrossGeo: buildVoxelGeometry(mcBoxes),
      domeGeo: buildVoxelGeometry(dBoxes),
      orbitCubeGeo: buildVoxelGeometry(ocBoxes),
      studioGeo: buildVoxelGeometry(sBoxes),
      dishGeo: buildVoxelGeometry(dishBoxes),
      towerGeo: buildVoxelGeometry(tBoxes),
      boutiqueGeo: buildVoxelGeometry(bBoxes),
    };
  }, []);

  useEffect(() => {
    return () => {
      medLabGeo.dispose();
      medCrossGeo.dispose();
      domeGeo.dispose();
      orbitCubeGeo.dispose();
      studioGeo.dispose();
      dishGeo.dispose();
      towerGeo.dispose();
      boutiqueGeo.dispose();
    };
  }, [
    medLabGeo,
    medCrossGeo,
    domeGeo,
    orbitCubeGeo,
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
      dataOrbitRef.current.position.y = 6.1 + Math.sin(t * 2.1) * 0.22;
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
      {/* 1. Hospital Readmission Med-Lab ([-16, -13]) */}
      <group position={[-16, 0, -13]} {...clickBind('hospital-ml')}>
        <RigidBody type="fixed" colliders={false} userData={STATIC_OBSTACLE_USER_DATA}>
          <CuboidCollider args={[4.2, 2.2, 3.2]} position={[0, 2.2, 0]} />
        </RigidBody>
        <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[10.4, 8.4]} />
          <meshBasicMaterial color="#0F172A" transparent opacity={0.26} depthWrite={false} />
        </mesh>
        <mesh geometry={medLabGeo} material={MATTE_VOXEL_MATERIAL} castShadow receiveShadow />
        <mesh
          ref={medCrossRef}
          geometry={medCrossGeo}
          material={MATTE_VOXEL_MATERIAL}
          position={[0, 5.15, 0]}
          castShadow
        />
        {/* Recessed Glowing Windows */}
        {[-2.2, 2.2].map((wx, i) => (
          <mesh key={i} position={[wx, 2.05, 2.93]}>
            <boxGeometry args={[1.35, 1.15, 0.1]} />
            <meshStandardMaterial
              color="#99F6E4"
              emissive="#2DD4BF"
              emissiveIntensity={winGlow}
            />
          </mesh>
        ))}
      </group>

      {/* 2. GenAI Knowledge Dome ([-64, -19.5]) */}
      <group position={[-64, 0, -19.5]} rotation={[0, -Math.PI / 2, 0]} {...clickBind('genai-rag')}>
        <RigidBody type="fixed" colliders={false} userData={STATIC_OBSTACLE_USER_DATA}>
          <CuboidCollider args={[4.4, 2.6, 4.4]} position={[0, 2.6, 0]} />
        </RigidBody>
        <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[10.8, 10.8]} />
          <meshBasicMaterial color="#0F172A" transparent opacity={0.28} depthWrite={false} />
        </mesh>
        <mesh geometry={domeGeo} material={MATTE_VOXEL_MATERIAL} castShadow receiveShadow />
        <group ref={dataOrbitRef} position={[0, 6.1, 0]}>
          {[0, 1, 2, 3].map((idx) => {
            const ang = (idx * Math.PI) / 2;
            return (
              <mesh
                key={idx}
                geometry={orbitCubeGeo}
                material={MATTE_VOXEL_MATERIAL}
                position={[Math.cos(ang) * 2.6, 0, Math.sin(ang) * 2.6]}
                rotation={[ang, ang, 0]}
                castShadow
              />
            );
          })}
        </group>
        {/* Glowing Dome Portal & Recessed Glass Ribbon */}
        <mesh position={[4.2, 1.3, 0]}>
          <boxGeometry args={[0.1, 2.1, 2.1]} />
          <meshStandardMaterial
            color="#67E8F9"
            emissive="#06B6D4"
            emissiveIntensity={isLit ? 2.4 : 0.85}
          />
        </mesh>
        <mesh position={[0, 3.2, 3.22]}>
          <boxGeometry args={[4.6, 0.55, 0.08]} />
          <meshStandardMaterial
            color="#67E8F9"
            emissive="#22D3EE"
            emissiveIntensity={winGlow}
          />
        </mesh>
      </group>

      {/* 3. YouTube Multi-Agent Studio ([-66, -65]) */}
      <group position={[-66, 0, -65]} {...clickBind('youtube-agents')}>
        <RigidBody type="fixed" colliders={false} userData={STATIC_OBSTACLE_USER_DATA}>
          <CuboidCollider args={[4.2, 2.4, 3.6]} position={[0, 2.4, 0]} />
        </RigidBody>
        <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[10.2, 9.2]} />
          <meshBasicMaterial color="#0F172A" transparent opacity={0.28} depthWrite={false} />
        </mesh>
        <mesh geometry={studioGeo} material={MATTE_VOXEL_MATERIAL} castShadow receiveShadow />
        <mesh
          ref={ytDishRef}
          geometry={dishGeo}
          material={MATTE_VOXEL_MATERIAL}
          position={[0, 4.7, 0]}
          castShadow
        />
        {/* Edit-suite side windows */}
        <mesh position={[0, 2.2, 3.33]}>
          <boxGeometry args={[4.2, 1.1, 0.08]} />
          <meshStandardMaterial
            color="#FCA5A5"
            emissive="#EF4444"
            emissiveIntensity={winGlow}
          />
        </mesh>
        {isLit && (
          <pointLight position={[4.8, 2.5, 0]} color="#F87171" intensity={6} distance={14} />
        )}
      </group>

      {/* 4. Ionic Pulse Wealth Tower ([91.5, -32.5]) */}
      <group position={[91.5, 0, -32.5]} {...clickBind('ionic-pulse')}>
        <RigidBody type="fixed" colliders={false} userData={STATIC_OBSTACLE_USER_DATA}>
          <CuboidCollider args={[3.7, 5.2, 3.7]} position={[0, 5.2, 0]} />
        </RigidBody>
        <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[11.2, 11.2]} />
          <meshBasicMaterial color="#0F172A" transparent opacity={0.3} depthWrite={false} />
        </mesh>
        <mesh geometry={towerGeo} material={MATTE_VOXEL_MATERIAL} castShadow receiveShadow />
        {/* Illuminated multi-floor glass strips on West & South facades */}
        <mesh position={[-3.33, 5.1, 0]}>
          <boxGeometry args={[0.08, 6.8, 4.4]} />
          <meshStandardMaterial
            color="#60A5FA"
            emissive="#3B82F6"
            emissiveIntensity={winGlow}
          />
        </mesh>
        <mesh position={[0, 5.1, 3.33]}>
          <boxGeometry args={[4.4, 6.8, 0.08]} />
          <meshStandardMaterial
            color="#93C5FD"
            emissive="#3B82F6"
            emissiveIntensity={winGlow}
          />
        </mesh>
        {/* Animated Financial Bar-Chart Pillars */}
        <group ref={wealthBarsRef} position={[-4.5, 0.28, 0]}>
          <mesh position={[0, 0.95, -2.1]} castShadow>
            <boxGeometry args={[0.75, 1.9, 0.75]} />
            <meshStandardMaterial color="#38BDF8" roughness={0.75} />
          </mesh>
          <mesh position={[0, 0.95, -0.7]} castShadow>
            <boxGeometry args={[0.75, 1.9, 0.75]} />
            <meshStandardMaterial color="#FACC15" roughness={0.75} />
          </mesh>
          <mesh position={[0, 0.95, 0.7]} castShadow>
            <boxGeometry args={[0.75, 1.9, 0.75]} />
            <meshStandardMaterial color="#22C55E" roughness={0.75} />
          </mesh>
          <mesh position={[0, 0.95, 2.1]} castShadow>
            <boxGeometry args={[0.75, 1.9, 0.75]} />
            <meshStandardMaterial color="#60A5FA" roughness={0.75} />
          </mesh>
        </group>
      </group>

      {/* 5. Hoshitha Boutique ([81, -68]) */}
      <group position={[81, 0, -68]} {...clickBind('hoshitha-boutique')}>
        <RigidBody type="fixed" colliders={false} userData={STATIC_OBSTACLE_USER_DATA}>
          <CuboidCollider args={[4.0, 2.2, 3.4]} position={[0, 2.2, 0]} />
        </RigidBody>
        <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[10.0, 9.0]} />
          <meshBasicMaterial color="#0F172A" transparent opacity={0.26} depthWrite={false} />
        </mesh>
        <mesh geometry={boutiqueGeo} material={MATTE_VOXEL_MATERIAL} castShadow receiveShadow />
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
          <meshStandardMaterial
            color="#FDE68A"
            emissive="#F59E0B"
            emissiveIntensity={winGlow}
          />
        </mesh>
      </group>
    </group>
  );
}
