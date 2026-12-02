import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import {
  confettiBurstState,
  driveInput,
  liveVehiclePose,
  shockwaveState,
} from './inputState';
import { WATER_LEVEL, getTerrainHeight } from '../world/islandLayout';
import { useWorldStore } from '../store/useWorldStore';

const MAX_SKIDS = 260;
const MAX_PUFFS = 96;
const MAX_RIPPLES = 48;
const MAX_CONFETTI = 160;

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
  gravity: number;
  color: THREE.Color;
}

interface ConfettiParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  vrx: number;
  vry: number;
  age: number;
  life: number;
  color: THREE.Color;
}

interface WaterRipple {
  active: boolean;
  x: number;
  z: number;
  age: number;
  life: number;
  maxScale: number;
}

const _dummy = new THREE.Object3D();
const _smokeColor = new THREE.Color('#E2E8F0');
const _grassDustColor = new THREE.Color('#C5A374');
const _boostOrange = new THREE.Color('#FB923C');
const _boostCyan = new THREE.Color('#22D3EE');
const _lotusGold = new THREE.Color('#FACC15');
const _lotusAmber = new THREE.Color('#D4AF37');
const _splashWhite = new THREE.Color('#ECFEFF');
const _splashAqua = new THREE.Color('#7DD3FC');
const _skidDark = new THREE.Color('#111827');
const _skidGold = new THREE.Color('#D4AF37');

const CONFETTI_PALETTE = [
  '#E10600',
  '#FACC15',
  '#22D3EE',
  '#4ADE80',
  '#EC4899',
  '#FFFFFF',
];

export function DrivingEffects() {
  const vehicleType = useWorldStore((s) => s.vehicleType);
  const liveryMode = useWorldStore((s) => s.liveryMode);

  const skidMeshRef = useRef<THREE.InstancedMesh>(null);
  const puffMeshRef = useRef<THREE.InstancedMesh>(null);
  const rippleMeshRef = useRef<THREE.InstancedMesh>(null);
  const confettiMeshRef = useRef<THREE.InstancedMesh>(null);
  const shockRingRef = useRef<THREE.Mesh>(null);

  const skidHeadRef = useRef(0);
  const lastSkidPosRef = useRef({ x: 2, z: 70 });
  const puffAccumRef = useRef(0);
  const puffHeadRef = useRef(0);
  const rippleAccumRef = useRef(0);
  const rippleHeadRef = useRef(0);
  const lastShockNonceRef = useRef(shockwaveState.nonce);
  const lastConfettiNonceRef = useRef(confettiBurstState.nonce);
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
        gravity: 0,
        color: new THREE.Color('#E2E8F0'),
      })),
    [],
  );

  const confetti = useMemo<ConfettiParticle[]>(
    () =>
      Array.from({ length: MAX_CONFETTI }, (_, i) => ({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        vrx: 5,
        vry: 6,
        age: 0,
        life: 2.2,
        color: new THREE.Color(CONFETTI_PALETTE[i % CONFETTI_PALETTE.length]),
      })),
    [],
  );

  const ripples = useMemo<WaterRipple[]>(
    () =>
      Array.from({ length: MAX_RIPPLES }, () => ({
        active: false,
        x: 0,
        z: 0,
        age: 0,
        life: 0.9,
        maxScale: 3.2,
      })),
    [],
  );

  useEffect(() => {
    if (skidMeshRef.current) {
      skidMeshRef.current.geometry.computeBoundingSphere();
      _dummy.position.set(0, -30, 0);
      _dummy.scale.set(0.001, 0.001, 0.001);
      _dummy.updateMatrix();
      for (let i = 0; i < MAX_SKIDS; i++) {
        skidMeshRef.current.setMatrixAt(i, _dummy.matrix);
        skidMeshRef.current.setColorAt(i, _skidDark);
      }
      skidMeshRef.current.instanceMatrix.needsUpdate = true;
      if (skidMeshRef.current.instanceColor) {
        skidMeshRef.current.instanceColor.needsUpdate = true;
      }
    }
    if (puffMeshRef.current) {
      puffMeshRef.current.geometry.computeBoundingSphere();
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
    if (rippleMeshRef.current) {
      rippleMeshRef.current.geometry.computeBoundingSphere();
      _dummy.position.set(0, -30, 0);
      _dummy.scale.set(0.001, 0.001, 0.001);
      _dummy.updateMatrix();
      for (let i = 0; i < MAX_RIPPLES; i++) {
        rippleMeshRef.current.setMatrixAt(i, _dummy.matrix);
      }
      rippleMeshRef.current.instanceMatrix.needsUpdate = true;
    }
    if (confettiMeshRef.current) {
      confettiMeshRef.current.geometry.computeBoundingSphere();
      _dummy.position.set(0, -30, 0);
      _dummy.scale.set(0.001, 0.001, 0.001);
      _dummy.updateMatrix();
      for (let i = 0; i < MAX_CONFETTI; i++) {
        confettiMeshRef.current.setMatrixAt(i, _dummy.matrix);
        confettiMeshRef.current.setColorAt(i, confetti[i].color);
      }
      confettiMeshRef.current.instanceMatrix.needsUpdate = true;
      if (confettiMeshRef.current.instanceColor) {
        confettiMeshRef.current.instanceColor.needsUpdate = true;
      }
    }
  }, [confetti]);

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
    gravity = 0,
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
    p.gravity = gravity;
    p.color.copy(color);
  };

  const spawnRipple = (x: number, z: number, maxScale = 3.1, life = 0.95) => {
    const r = ripples[rippleHeadRef.current];
    rippleHeadRef.current = (rippleHeadRef.current + 1) % MAX_RIPPLES;
    r.active = true;
    r.x = x;
    r.z = z;
    r.age = 0;
    r.life = life;
    r.maxScale = maxScale;
  };

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const {
      x,
      y,
      z,
      yaw,
      speedKmh,
      isDrifting,
      isBoosting,
      isBoostPadActive,
      isAirborne,
      onOverpass,
      inWater,
      surfaceType,
    } = liveVehiclePose;

    const isLotus = liveryMode === 'lotus';
    const steeringActive = driveInput.left || driveInput.right;
    const hardTurn = steeringActive && speedKmh > 38;
    const onOffroad = surfaceType === 'grass';
    const onBridge = surfaceType === 'bridge' || onOverpass;

    // 1. Twin Tire Skidmarks / Championship Gold Trail Ring Buffer
    if (
      !isAirborne &&
      !onBridge &&
      !inWater &&
      (isDrifting || hardTurn || ((isBoosting || isLotus) && speedKmh > 12))
    ) {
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
        const groundY = getTerrainHeight(x, z);

        const offsets = vehicleType === 'f1' ? [-trackHalf, trackHalf] : [0];
        for (const off of offsets) {
          const idx = skidHeadRef.current;
          skidHeadRef.current = (skidHeadRef.current + 1) % MAX_SKIDS;
          _dummy.position.set(
            x + backX + rightX * off,
            groundY + 0.036,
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
          skidMeshRef.current.setColorAt(idx, isLotus ? _skidGold : _skidDark);
        }
        skidMeshRef.current.instanceMatrix.needsUpdate = true;
        if (skidMeshRef.current.instanceColor) {
          skidMeshRef.current.instanceColor.needsUpdate = true;
        }
      }
    }

    // 2. Smoke, Offroad Dust, Boost/Lotus Gold Exhaust & Water Splash Spray
    puffAccumRef.current += dt;
    if (puffAccumRef.current >= 0.042) {
      puffAccumRef.current = 0;
      const backX = Math.sin(yaw) * 1.15;
      const backZ = Math.cos(yaw) * 1.15;
      const rightX = Math.cos(yaw);
      const rightZ = -Math.sin(yaw);

      if (inWater && !isAirborne && speedKmh > 4) {
        const sprayCount = speedKmh > 35 ? 2 : 1;
        for (let k = 0; k < sprayCount; k++) {
          const sideSign = k === 0 ? -1 : 1;
          const latSpread = vehicleType === 'f1' ? 0.78 * sideSign : (Math.random() - 0.5) * 0.6;
          spawnPuff(
            x + backX * 0.7 + rightX * latSpread,
            WATER_LEVEL + 0.08,
            z + backZ * 0.7 + rightZ * latSpread,
            rightX * sideSign * (1.2 + Math.random() * 1.6) + Math.sin(yaw) * 1.2,
            1.8 + Math.min(2.4, speedKmh * 0.032) + Math.random() * 0.8,
            rightZ * sideSign * (1.2 + Math.random() * 1.6) + Math.cos(yaw) * 1.2,
            Math.random() > 0.35 ? _splashWhite : _splashAqua,
            0.22 + Math.random() * 0.14,
            0.46,
            9.5,
          );
        }
      } else if (!isAirborne && !inWater && (isDrifting || hardTurn)) {
        spawnPuff(
          x + backX + (Math.random() - 0.5) * 0.6,
          y - 0.32,
          z + backZ + (Math.random() - 0.5) * 0.6,
          (Math.random() - 0.5) * 1.4,
          0.9 + Math.random() * 0.8,
          (Math.random() - 0.5) * 1.4,
          isLotus ? _lotusGold : _smokeColor,
          0.34,
          0.52,
        );
      } else if (!isAirborne && onOffroad && speedKmh > 18) {
        spawnPuff(
          x + backX + (Math.random() - 0.5) * 0.5,
          y - 0.34,
          z + backZ + (Math.random() - 0.5) * 0.5,
          (Math.random() - 0.5) * 1.1,
          0.8 + Math.random() * 0.6,
          (Math.random() - 0.5) * 1.1,
          _grassDustColor,
          0.26,
          0.42,
        );
      }

      if ((isBoosting || isBoostPadActive) && speedKmh > 10) {
        spawnPuff(
          x + backX * 1.15 + (Math.random() - 0.5) * 0.25,
          Math.max(y - 0.08, WATER_LEVEL + 0.12),
          z + backZ * 1.15 + (Math.random() - 0.5) * 0.25,
          Math.sin(yaw) * 3.4 + (Math.random() - 0.5),
          0.45,
          Math.cos(yaw) * 3.4 + (Math.random() - 0.5),
          isLotus
            ? Math.random() > 0.45
              ? _lotusGold
              : _lotusAmber
            : isBoostPadActive || Math.random() > 0.45
              ? _boostCyan
              : _boostOrange,
          isBoostPadActive ? 0.32 : 0.25,
          0.28,
        );
      }
    }

    // 3. Expanding White Water Ripple Rings when inside river or lagoon
    if (inWater && !isAirborne) {
      rippleAccumRef.current += dt;
      const rippleRate = speedKmh > 10 ? 0.14 : 0.42;
      if (rippleAccumRef.current >= rippleRate) {
        rippleAccumRef.current = 0;
        spawnRipple(
          x + (Math.random() - 0.5) * 0.5,
          z + (Math.random() - 0.5) * 0.5,
          speedKmh > 20 ? 3.8 : 2.6,
          0.95,
        );
      }
    }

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
        p.vy -= p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        const progress = p.age / p.life;
        const s = p.size * (1 - progress * 0.72);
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

    if (rippleMeshRef.current) {
      let rDirty = false;
      for (let i = 0; i < MAX_RIPPLES; i++) {
        const r = ripples[i];
        if (!r.active) continue;
        rDirty = true;
        r.age += dt;
        if (r.age >= r.life) {
          r.active = false;
          _dummy.position.set(0, -30, 0);
          _dummy.scale.set(0.001, 0.001, 0.001);
          _dummy.updateMatrix();
          rippleMeshRef.current.setMatrixAt(i, _dummy.matrix);
          continue;
        }
        const prog = r.age / r.life;
        const scale = 0.65 + prog * r.maxScale;
        const ringThin = Math.max(0.05, 1 - prog);
        _dummy.position.set(r.x, WATER_LEVEL + 0.025, r.z);
        _dummy.rotation.set(-Math.PI / 2, 0, 0);
        _dummy.scale.set(scale, scale, ringThin);
        _dummy.updateMatrix();
        rippleMeshRef.current.setMatrixAt(i, _dummy.matrix);
      }
      if (rDirty) {
        rippleMeshRef.current.instanceMatrix.needsUpdate = true;
      }
    }

    // 4. Celebratory Confetti Explosion (Launch & P1 Best Lap)
    if (confettiBurstState.nonce !== lastConfettiNonceRef.current) {
      lastConfettiNonceRef.current = confettiBurstState.nonce;
      for (let i = 0; i < MAX_CONFETTI; i++) {
        const c = confetti[i];
        const angle = Math.random() * Math.PI * 2;
        const horiz = 3.2 + Math.random() * 9.5;
        c.active = true;
        c.x = confettiBurstState.x + (Math.random() - 0.5) * 2.5;
        c.y = confettiBurstState.y + 1.2 + Math.random() * 2.0;
        c.z = confettiBurstState.z + (Math.random() - 0.5) * 2.5;
        c.vx = Math.cos(angle) * horiz;
        c.vy = 6.5 + Math.random() * 7.5;
        c.vz = Math.sin(angle) * horiz;
        c.rx = Math.random() * 6;
        c.ry = Math.random() * 6;
        c.vrx = (Math.random() - 0.5) * 14;
        c.vry = (Math.random() - 0.5) * 14;
        c.age = 0;
        c.life = 1.7 + Math.random() * 0.9;
      }
    }

    if (confettiMeshRef.current) {
      let cDirty = false;
      for (let i = 0; i < MAX_CONFETTI; i++) {
        const c = confetti[i];
        if (!c.active) continue;
        cDirty = true;
        c.age += dt;
        if (c.age >= c.life || c.y < WATER_LEVEL - 0.3) {
          c.active = false;
          _dummy.position.set(0, -30, 0);
          _dummy.scale.set(0.001, 0.001, 0.001);
          _dummy.updateMatrix();
          confettiMeshRef.current.setMatrixAt(i, _dummy.matrix);
          continue;
        }
        c.vy -= 7.4 * dt;
        c.vx *= 1 - 0.65 * dt;
        c.vz *= 1 - 0.65 * dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.z += c.vz * dt;
        c.rx += c.vrx * dt;
        c.ry += c.vry * dt;
        const fade = Math.min(1, (1 - c.age / c.life) * 2.4);
        _dummy.position.set(c.x, c.y, c.z);
        _dummy.rotation.set(c.rx, c.ry, 0);
        _dummy.scale.set(0.22 * fade, 0.06 * fade, 0.34 * fade);
        _dummy.updateMatrix();
        confettiMeshRef.current.setMatrixAt(i, _dummy.matrix);
      }
      if (cDirty) {
        confettiMeshRef.current.instanceMatrix.needsUpdate = true;
      }
    }

    if (shockwaveState.nonce !== lastShockNonceRef.current) {
      lastShockNonceRef.current = shockwaveState.nonce;
      shockAnimRef.current = 0.52;
    }
    if (shockRingRef.current) {
      if (shockAnimRef.current > 0) {
        shockAnimRef.current -= dt;
        const prog = 1 - Math.max(0, shockAnimRef.current) / 0.52;
        const sy = Math.max(WATER_LEVEL, getTerrainHeight(shockwaveState.x, shockwaveState.z));
        shockRingRef.current.visible = true;
        shockRingRef.current.position.set(shockwaveState.x, sy + 0.14, shockwaveState.z);
        shockRingRef.current.scale.setScalar(1.0 + prog * 8.2);
        const mat = shockRingRef.current.material as THREE.MeshBasicMaterial;
        mat.opacity = (1 - prog) * 0.75;
      } else {
        shockRingRef.current.visible = false;
      }
    }
  });

  return (
    <group name="driving-effects">
      <instancedMesh ref={skidMeshRef} args={[undefined, undefined, MAX_SKIDS]} frustumCulled={false}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial color="#FFFFFF" transparent opacity={0.44} depthWrite={false} />
      </instancedMesh>

      <instancedMesh ref={puffMeshRef} args={[undefined, undefined, MAX_PUFFS]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.85} metalness={0.0} />
      </instancedMesh>

      <instancedMesh
        ref={rippleMeshRef}
        args={[undefined, undefined, MAX_RIPPLES]}
        frustumCulled={false}
        renderOrder={3}
      >
        <ringGeometry args={[0.84, 1.0, 28]} />
        <meshBasicMaterial color="#FFFFFF" transparent opacity={0.72} depthWrite={false} />
      </instancedMesh>

      <instancedMesh
        name="confetti-burst"
        ref={confettiMeshRef}
        args={[undefined, undefined, MAX_CONFETTI]}
        frustumCulled={false}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.55} metalness={0.1} />
      </instancedMesh>

      <mesh ref={shockRingRef} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[0.78, 1.0, 32]} />
        <meshBasicMaterial color="#FACC15" transparent opacity={0.7} depthWrite={false} />
      </mesh>
    </group>
  );
}
