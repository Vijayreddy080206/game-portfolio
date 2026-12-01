import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { driveInput, liveVehiclePose, shockwaveState } from './inputState';
import { useWorldStore } from '../store/useWorldStore';

const MAX_SKIDS = 260;
const MAX_PUFFS = 72;

interface PuffParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  size: number;
  color: THREE.Color;
}

const _dummy = new THREE.Object3D();
const _smokeColor = new THREE.Color('#E2E8F0');
const _grassDustColor = new THREE.Color('#A3BE6D');
const _boostOrange = new THREE.Color('#FB923C');
const _boostCyan = new THREE.Color('#38BDF8');

function isApproxOnGrass(x: number, z: number): boolean {
  // Check main asphalt & plaza bands quickly without allocations
  if (Math.abs(x) < 4.4 && z >= -62 && z <= 64) return false;
  if (Math.abs(z - 48) < 4.4 && Math.abs(x) <= 51) return false;
  if (Math.abs(z + 46.5) < 4.0 && Math.abs(x) <= 51) return false;
  if (Math.abs(x - 46) < 4.6 && Math.abs(z) <= 52) return false;
  if (Math.abs(x + 46) < 4.6 && Math.abs(z) <= 52) return false;
  if (Math.abs(z - 12) < 3.6 && x <= 0 && x >= -46) return false;
  if (Math.abs(z + 6) < 3.6 && x >= 0 && x <= 46) return false;
  if (Math.abs(z - 6) < 4.8 && Math.abs(x) <= 14) return false;
  return true;
}

export function DrivingEffects() {
  const vehicleType = useWorldStore((s) => s.vehicleType);

  const skidMeshRef = useRef<THREE.InstancedMesh>(null);
  const puffMeshRef = useRef<THREE.InstancedMesh>(null);
  const shockRingRef = useRef<THREE.Mesh>(null);

  const skidHeadRef = useRef(0);
  const lastSkidPosRef = useRef({ x: 0, z: 56 });
  const puffAccumRef = useRef(0);
  const puffHeadRef = useRef(0);
  const lastShockNonceRef = useRef(shockwaveState.nonce);
  const shockAnimRef = useRef(0);

  const puffs = useMemo<PuffParticle[]>(
    () =>
      Array.from({ length: MAX_PUFFS }, () => ({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 0,
        life: 0.45,
        size: 0.28,
        color: new THREE.Color('#E2E8F0'),
      })),
    [],
  );

  // Initialize pooled instances hidden below terrain
  useEffect(() => {
    if (skidMeshRef.current) {
      _dummy.position.set(0, -30, 0);
      _dummy.scale.set(0.001, 0.001, 0.001);
      _dummy.updateMatrix();
      for (let i = 0; i < MAX_SKIDS; i++) {
        skidMeshRef.current.setMatrixAt(i, _dummy.matrix);
      }
      skidMeshRef.current.instanceMatrix.needsUpdate = true;
    }
    if (puffMeshRef.current) {
      _dummy.position.set(0, -30, 0);
      _dummy.scale.set(0.001, 0.001, 0.001);
      _dummy.updateMatrix();
      for (let i = 0; i < MAX_PUFFS; i++) {
        puffMeshRef.current.setMatrixAt(i, _dummy.matrix);
        puffMeshRef.current.setColorAt(i, _smokeColor);
      }
      puffMeshRef.current.instanceMatrix.needsUpdate = true;
      if (puffMeshRef.current.instanceColor) {
        puffMeshRef.current.instanceColor.needsUpdate = true;
      }
    }
  }, []);

  const spawnPuff = (
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    color: THREE.Color,
    size = 0.28,
    life = 0.48,
  ) => {
    const p = puffs[puffHeadRef.current];
    puffHeadRef.current = (puffHeadRef.current + 1) % MAX_PUFFS;
    p.active = true;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.age = 0;
    p.life = life;
    p.size = size;
    p.color.copy(color);
  };

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const { x, y, z, yaw, speedKmh, isDrifting, isBoosting, isAirborne } =
      liveVehiclePose;

    const steeringActive = driveInput.left || driveInput.right;
    const hardTurn = steeringActive && speedKmh > 38;
    const onGrass = isApproxOnGrass(x, z);

    // 1. Tire Skidmarks Ring Buffer
    if (!isAirborne && (isDrifting || hardTurn || (isBoosting && speedKmh > 8 && speedKmh < 55))) {
      const dist = Math.hypot(
        x - lastSkidPosRef.current.x,
        z - lastSkidPosRef.current.z,
      );
      if (dist > 0.46 && skidMeshRef.current) {
        lastSkidPosRef.current.x = x;
        lastSkidPosRef.current.z = z;

        const backX = Math.sin(yaw) * 0.85;
        const backZ = Math.cos(yaw) * 0.85;
        const rightX = Math.cos(yaw);
        const rightZ = -Math.sin(yaw);
        const trackHalf = vehicleType === 'f1' ? 0.72 : 0.12;

        const offsets = vehicleType === 'f1' ? [-trackHalf, trackHalf] : [0];
        for (const off of offsets) {
          const idx = skidHeadRef.current;
          skidHeadRef.current = (skidHeadRef.current + 1) % MAX_SKIDS;
          _dummy.position.set(
            x + backX + rightX * off,
            0.036,
            z + backZ + rightZ * off,
          );
          _dummy.rotation.set(-Math.PI / 2, 0, yaw);
          _dummy.scale.set(
            vehicleType === 'f1' ? 0.34 : 0.24,
            Math.min(1.1, Math.max(0.55, dist * 1.15)),
            1,
          );
          _dummy.updateMatrix();
          skidMeshRef.current.setMatrixAt(idx, _dummy.matrix);
        }
        skidMeshRef.current.instanceMatrix.needsUpdate = true;
      }
    }

    // 2. Smoke, Grass Dust & Boost Exhaust Puffs
    puffAccumRef.current += dt;
    if (puffAccumRef.current >= 0.045) {
      puffAccumRef.current = 0;
      const backX = Math.sin(yaw) * 1.15;
      const backZ = Math.cos(yaw) * 1.15;

      if (!isAirborne && (isDrifting || hardTurn)) {
        spawnPuff(
          x + backX + (Math.random() - 0.5) * 0.6,
          0.22,
          z + backZ + (Math.random() - 0.5) * 0.6,
          (Math.random() - 0.5) * 1.4,
          0.9 + Math.random() * 0.8,
          (Math.random() - 0.5) * 1.4,
          _smokeColor,
          0.34,
          0.52,
        );
      } else if (!isAirborne && onGrass && speedKmh > 18) {
        spawnPuff(
          x + backX + (Math.random() - 0.5) * 0.5,
          0.18,
          z + backZ + (Math.random() - 0.5) * 0.5,
          (Math.random() - 0.5) * 1.1,
          0.8 + Math.random() * 0.6,
          (Math.random() - 0.5) * 1.1,
          _grassDustColor,
          0.26,
          0.42,
        );
      }

      if (isBoosting && speedKmh > 12) {
        spawnPuff(
          x + backX * 1.15 + (Math.random() - 0.5) * 0.25,
          Math.max(0.28, y - 0.1),
          z + backZ * 1.15 + (Math.random() - 0.5) * 0.25,
          Math.sin(yaw) * 3.2 + (Math.random() - 0.5),
          0.45,
          Math.cos(yaw) * 3.2 + (Math.random() - 0.5),
          Math.random() > 0.45 ? _boostOrange : _boostCyan,
          0.24,
          0.26,
        );
      }
    }

    // Update puff pool
    if (puffMeshRef.current) {
      let dirty = false;
      for (let i = 0; i < MAX_PUFFS; i++) {
        const p = puffs[i];
        if (!p.active) continue;
        dirty = true;
        p.age += dt;
        if (p.age >= p.life) {
          p.active = false;
          _dummy.position.set(0, -30, 0);
          _dummy.scale.set(0.001, 0.001, 0.001);
          _dummy.updateMatrix();
          puffMeshRef.current.setMatrixAt(i, _dummy.matrix);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        const progress = p.age / p.life;
        const s = p.size * (1 - progress * 0.75);
        _dummy.position.set(p.x, p.y, p.z);
        _dummy.rotation.set(p.age * 3, p.age * 2, 0);
        _dummy.scale.setScalar(Math.max(0.01, s));
        _dummy.updateMatrix();
        puffMeshRef.current.setMatrixAt(i, _dummy.matrix);
        puffMeshRef.current.setColorAt(i, p.color);
      }
      if (dirty) {
        puffMeshRef.current.instanceMatrix.needsUpdate = true;
        if (puffMeshRef.current.instanceColor) {
          puffMeshRef.current.instanceColor.needsUpdate = true;
        }
      }
    }

    // 3. Radial H-Horn Shockwave Visual Ring
    if (shockwaveState.nonce !== lastShockNonceRef.current) {
      lastShockNonceRef.current = shockwaveState.nonce;
      shockAnimRef.current = 0.52;
    }
    if (shockRingRef.current) {
      if (shockAnimRef.current > 0) {
        shockAnimRef.current -= dt;
        const prog = 1 - Math.max(0, shockAnimRef.current) / 0.52;
        shockRingRef.current.visible = true;
        shockRingRef.current.position.set(shockwaveState.x, 0.14, shockwaveState.z);
        shockRingRef.current.scale.setScalar(1.0 + prog * 8.2);
        const mat = shockRingRef.current.material as THREE.MeshBasicMaterial;
        mat.opacity = (1 - prog) * 0.75;
      } else {
        shockRingRef.current.visible = false;
      }
    }
  });

  return (
    <group>
      {/* Twin Tire Skidmarks */}
      <instancedMesh ref={skidMeshRef} args={[undefined, undefined, MAX_SKIDS]} frustumCulled={false}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial
          color="#111827"
          transparent
          opacity={0.42}
          depthWrite={false}
        />
      </instancedMesh>

      {/* Voxel Smoke / Dust / Exhaust Puffs */}
      <instancedMesh ref={puffMeshRef} args={[undefined, undefined, MAX_PUFFS]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.9} metalness={0.0} />
      </instancedMesh>

      {/* Expanding Radial Horn Shockwave Ring */}
      <mesh
        ref={shockRingRef}
        rotation={[-Math.PI / 2, 0, 0]}
        visible={false}
      >
        <ringGeometry args={[0.78, 1.0, 32]} />
        <meshBasicMaterial color="#FACC15" transparent opacity={0.7} depthWrite={false} />
      </mesh>
    </group>
  );
}
