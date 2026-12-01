import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { CuboidCollider, RigidBody, type RapierRigidBody } from '@react-three/rapier';
import {
  LANDMARKS,
  PIT_SWAP_COORDS,
  SPAWN_COORDS,
  SPEED_TRAP_COORDS,
} from '../data/journeyData';
import { useWorldStore } from '../store/useWorldStore';
import { clearDriveInput, driveInput, liveVehiclePose } from './inputState';
import { soundEngine } from './SoundEngine';
import { VoxelDucati } from '../world/vehicles/VoxelDucati';
import { VoxelF1Car } from '../world/vehicles/VoxelF1Car';

const _quat = new THREE.Quaternion();
const _axisY = new THREE.Vector3(0, 1, 0);
const _camTarget = new THREE.Vector3();
const _camLook = new THREE.Vector3();
const LOCKED_ROTATIONS: [boolean, boolean, boolean] = [false, false, false];

function getZoneLabel(x: number, z: number): string {
  if (z > 42 && Math.abs(x) < 16) return 'Pulivendula Spawn · AP 04';
  if (z < -42 && Math.abs(x) < 28) return 'NIIT University · Neemrana';
  if (Math.abs(x) < 16 && Math.abs(z - 4) < 12) return 'Scuderia F1 Pit Lane';
  if (Math.abs(x) < 10 && z >= 14 && z <= 42) return 'NH-44 Speed Straight';
  if (x < -16 && z > 16) return 'South-West Tiffin & Dhaba';
  if (x < -16 && z <= 16) return 'West GenAI & YT Sector';
  if (x > 16 && z > 14) return 'East-South Coffee Bend';
  if (x > 16 && z <= 14) return 'East Wealth & Boutique';
  return 'NH-44 Highway Loop';
}

export function VehicleController() {
  const { camera } = useThree();
  const bodyRef = useRef<RapierRigidBody>(null);
  const visualGroupRef = useRef<THREE.Group>(null);
  const burstGroupRef = useRef<THREE.Group>(null);

  const vehicleType = useWorldStore((s) => s.vehicleType);
  const viewMode = useWorldStore((s) => s.viewMode);
  const openDrawerId = useWorldStore((s) => s.openDrawerId);
  const swapBurstNonce = useWorldStore((s) => s.swapBurstNonce);
  const audioMuted = useWorldStore((s) => s.audioMuted);

  const vehicleUserData = useMemo(() => ({ isVehicle: true }), []);
  const colliderArgs = useMemo<[number, number, number]>(
    () => (vehicleType === 'f1' ? [0.85, 0.45, 1.4] : [0.5, 0.45, 1.05]),
    [vehicleType],
  );

  const yawRef = useRef(0);
  const speedScalarRef = useRef(0);
  const steerInputRef = useRef(0);
  const brakingRef = useRef(false);
  const boostingRef = useRef(false);
  const padProgressRef = useRef(0);
  const activePadRef = useRef<string | null>(null);
  const justClosedPadRef = useRef<string | null>(null);
  const pitProgressRef = useRef(0);
  const justSwappedOnPitRef = useRef(false);
  const speedTrapCooldownRef = useRef(0);
  const greetedLandmarksRef = useRef<Set<string>>(new Set());
  const telemetryAccumRef = useRef(0);
  const burstTimerRef = useRef(0);
  const prevSwapBurstNonceRef = useRef(swapBurstNonce);
  const prevResetNonceRef = useRef(useWorldStore.getState().resetNonce);

  const burstDirections = useMemo(
    () =>
      Array.from({ length: 14 }, (_, i) => {
        const angle = (i / 14) * Math.PI * 2;
        return {
          vx: Math.cos(angle) * (4.5 + (i % 3) * 1.4),
          vy: 4.5 + (i % 4) * 1.2,
          vz: Math.sin(angle) * (4.5 + (i % 3) * 1.4),
          color: i % 3 === 0 ? '#DC0000' : i % 3 === 1 ? '#D4AF37' : '#F8FAFC',
        };
      }),
    [],
  );

  // Sync audio mute state
  useEffect(() => {
    soundEngine.setMuted(audioMuted);
  }, [audioMuted]);

  // Clear stuck inputs when drawer opens or mode switches
  useEffect(() => {
    if (openDrawerId || viewMode === '2d') {
      clearDriveInput();
    }
  }, [openDrawerId, viewMode]);

  // Keyboard listener (WASD / Arrows / Shift / Space / R / Enter / Esc)
  useEffect(() => {
    const unlock = () => soundEngine.unlock();

    const onKeyDown = (e: KeyboardEvent) => {
      unlock();
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')
      ) {
        return;
      }

      const state = useWorldStore.getState();

      if (e.code === 'Escape') {
        if (state.openDrawerId) {
          state.closeDrawer();
          clearDriveInput();
        }
        return;
      }

      if (state.viewMode === '2d') return;

      if (e.code === 'KeyR') {
        e.preventDefault();
        state.triggerReset();
        return;
      }

      if (e.code === 'Enter') {
        if (!state.openDrawerId && state.activePadId) {
          e.preventDefault();
          soundEngine.playUiChime();
          justClosedPadRef.current = state.activePadId;
          state.openDrawer(state.activePadId);
        }
        return;
      }

      if (state.openDrawerId) return;

      switch (e.code) {
        case 'KeyW':
        case 'ArrowUp':
          driveInput.forward = true;
          state.markDriven();
          break;
        case 'KeyS':
        case 'ArrowDown':
          driveInput.backward = true;
          state.markDriven();
          break;
        case 'KeyA':
        case 'ArrowLeft':
          driveInput.left = true;
          state.markDriven();
          break;
        case 'KeyD':
        case 'ArrowRight':
          driveInput.right = true;
          state.markDriven();
          break;
        case 'ShiftLeft':
        case 'ShiftRight':
          driveInput.boost = true;
          break;
        case 'Space':
          e.preventDefault();
          driveInput.brake = true;
          break;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      switch (e.code) {
        case 'KeyW':
        case 'ArrowUp':
          driveInput.forward = false;
          break;
        case 'KeyS':
        case 'ArrowDown':
          driveInput.backward = false;
          break;
        case 'KeyA':
        case 'ArrowLeft':
          driveInput.left = false;
          break;
        case 'KeyD':
        case 'ArrowRight':
          driveInput.right = false;
          break;
        case 'ShiftLeft':
        case 'ShiftRight':
          driveInput.boost = false;
          break;
        case 'Space':
          driveInput.brake = false;
          break;
      }
    };

    const onBlur = () => clearDriveInput();

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  // Trigger particle burst when swapBurstNonce increments
  useEffect(() => {
    if (swapBurstNonce !== prevSwapBurstNonceRef.current) {
      prevSwapBurstNonceRef.current = swapBurstNonce;
      burstTimerRef.current = 0.75;
    }
  }, [swapBurstNonce]);

  useFrame((_, delta) => {
    const body = bodyRef.current;
    if (!body) return;

    const dt = Math.min(delta, 0.05);
    const store = useWorldStore.getState();

    // Atomic Reset to Spawn inside physics loop
    if (store.resetNonce !== prevResetNonceRef.current) {
      prevResetNonceRef.current = store.resetNonce;
      body.setTranslation(
        { x: SPAWN_COORDS[0], y: SPAWN_COORDS[1], z: SPAWN_COORDS[2] },
        true,
      );
      body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      yawRef.current = 0;
      _quat.setFromAxisAngle(_axisY, 0);
      body.setRotation(_quat, true);
      speedScalarRef.current = 0;
      padProgressRef.current = 0;
      justClosedPadRef.current = null;
      store.setPadState(null, 0);
      store.triggerGpRadio('GP: Reset to Pulivendula Courtyard (AP 04).');
    }

    // Atomic Teleport from Mini-map inside physics loop
    if (store.teleportTarget) {
      const [tx, ty, tz] = store.teleportTarget;
      body.setTranslation({ x: tx, y: ty, z: tz }, true);
      body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      yawRef.current = 0;
      _quat.setFromAxisAngle(_axisY, 0);
      body.setRotation(_quat, true);
      speedScalarRef.current = 0;
      justClosedPadRef.current = null;
      padProgressRef.current = 0;
      store.clearTeleport();
    }

    const isDrivingPaused = store.viewMode === '2d' || store.openDrawerId !== null;

    if (speedTrapCooldownRef.current > 0) speedTrapCooldownRef.current -= dt;

    // 1. Read & apply driving physics
    const linvel = body.linvel();
    const pos = body.translation();

    // Safety floor/ceiling clamp
    if (pos.y < 0.25 || pos.y > 6) {
      body.setTranslation({ x: pos.x, y: 0.55, z: pos.z }, true);
      body.setLinvel({ x: linvel.x, y: 0, z: linvel.z }, true);
    }

    const forwardInput = isDrivingPaused ? false : driveInput.forward;
    const backwardInput = isDrivingPaused ? false : driveInput.backward;
    const leftInput = isDrivingPaused ? false : driveInput.left;
    const rightInput = isDrivingPaused ? false : driveInput.right;
    const boostInput =
      !isDrivingPaused && driveInput.boost && (forwardInput || Math.abs(speedScalarRef.current) > 2);
    const brakeInput = isDrivingPaused ? true : driveInput.brake;

    if (boostInput && !boostingRef.current) {
      soundEngine.playBoostWhoosh();
    }
    boostingRef.current = boostInput;
    brakingRef.current = brakeInput || (backwardInput && speedScalarRef.current > 2);

    const steerRaw = (leftInput ? 1 : 0) - (rightInput ? 1 : 0);
    steerInputRef.current = steerRaw;

    const fwdX = -Math.sin(yawRef.current);
    const fwdZ = -Math.cos(yawRef.current);
    const rightX = Math.cos(yawRef.current);
    const rightZ = -Math.sin(yawRef.current);

    let fwdSpeed = linvel.x * fwdX + linvel.z * fwdZ;
    let latSpeed = linvel.x * rightX + linvel.z * rightZ;

    const baseMaxSpeed = store.vehicleType === 'f1' ? 27.5 : 24.0;
    const maxSpeed = boostInput ? baseMaxSpeed * 1.42 : baseMaxSpeed;
    const accelRate = (store.vehicleType === 'f1' ? 36 : 31) * (boostInput ? 1.45 : 1);
    const reverseMax = 12;

    if (forwardInput) {
      fwdSpeed += accelRate * dt;
    } else if (backwardInput) {
      fwdSpeed -= accelRate * 0.85 * dt;
    } else {
      // Natural rolling friction
      const drag = Math.exp(-2.8 * dt);
      fwdSpeed *= drag;
      if (Math.abs(fwdSpeed) < 0.08) fwdSpeed = 0;
    }

    if (brakeInput) {
      fwdSpeed *= Math.exp(-5.2 * dt);
    }

    fwdSpeed = THREE.MathUtils.clamp(fwdSpeed, -reverseMax, maxSpeed);

    // Steering: turn rate scales cleanly with forward/reverse motion (and allows gentle pivot at low speed)
    const speedMag = Math.abs(fwdSpeed);
    const speedFactor = THREE.MathUtils.clamp(speedMag / 5.5, 0.25, 1.0);
    const reverseFlip = fwdSpeed < -0.5 ? -1 : 1;
    const turnSpeed = (store.vehicleType === 'f1' ? 2.45 : 2.75) * (brakeInput ? 1.28 : 1.0);

    if (steerRaw !== 0 && (speedMag > 0.35 || forwardInput || backwardInput)) {
      yawRef.current += steerRaw * turnSpeed * speedFactor * reverseFlip * dt;
    }

    // Lateral tire grip (reduced during Space handbrake for satisfying arcade drift)
    const latGrip = brakeInput ? Math.exp(-3.2 * dt) : Math.exp(-12.5 * dt);
    latSpeed *= latGrip;

    const newFwdX = -Math.sin(yawRef.current);
    const newFwdZ = -Math.cos(yawRef.current);
    const newRightX = Math.cos(yawRef.current);
    const newRightZ = -Math.sin(yawRef.current);

    const outVx = newFwdX * fwdSpeed + newRightX * latSpeed;
    const outVz = newFwdZ * fwdSpeed + newRightZ * latSpeed;

    body.setLinvel(
      { x: outVx, y: Math.min(linvel.y, 0.2), z: outVz },
      true,
    );

    _quat.setFromAxisAngle(_axisY, yawRef.current);
    body.setRotation(_quat, true);

    speedScalarRef.current = fwdSpeed;
    const kmh = Math.hypot(outVx, outVz) * 3.4;

    // 2. Visual lean, wheelie & idle micro-bounce on inner mesh only
    if (visualGroupRef.current) {
      const targetRoll =
        steerRaw *
        (store.vehicleType === 'ducati' ? 0.32 : 0.06) *
        THREE.MathUtils.clamp(speedMag / 14, 0, 1);
      const targetPitch =
        store.vehicleType === 'ducati'
          ? boostInput
            ? 0.14
            : brakingRef.current && speedMag > 2
              ? -0.07
              : 0
          : boostInput
            ? 0.035
            : 0;

      visualGroupRef.current.rotation.z = THREE.MathUtils.lerp(
        visualGroupRef.current.rotation.z,
        targetRoll,
        0.16,
      );
      visualGroupRef.current.rotation.x = THREE.MathUtils.lerp(
        visualGroupRef.current.rotation.x,
        targetPitch,
        0.14,
      );
      visualGroupRef.current.position.y =
        speedMag > 1
          ? Math.sin(performance.now() * 0.025) * 0.018
          : 0;
    }

    // 3. Shared pose for Sun shadow frustum + SoundEngine
    liveVehiclePose.x = pos.x;
    liveVehiclePose.y = pos.y;
    liveVehiclePose.z = pos.z;
    liveVehiclePose.yaw = yawRef.current;
    liveVehiclePose.speedKmh = kmh;

    soundEngine.updateEngine(
      kmh,
      boostInput,
      store.vehicleType,
      store.viewMode === '3d',
    );

    // 4. Camera follow (Low-FOV 30° isometric diorama offset [x+20, y+20, z+20])
    if (store.viewMode === '3d') {
      const zoomScale = store.openDrawerId
        ? 0.78
        : boostInput
          ? 1.16
          : 1.0;
      const offset = 20 * zoomScale;
      const lookShiftX = store.openDrawerId ? 2.2 : 0;

      _camTarget.set(pos.x + offset, pos.y + offset, pos.z + offset);
      camera.position.lerp(_camTarget, 1 - Math.exp(-6.5 * dt));

      _camLook.set(pos.x + lookShiftX, pos.y + 0.7, pos.z);
      camera.lookAt(_camLook);
    }

    // 5. Speed Trap Detection at [0, 18]
    if (
      speedTrapCooldownRef.current <= 0 &&
      Math.abs(pos.x - SPEED_TRAP_COORDS[0]) < 5.2 &&
      Math.abs(pos.z - SPEED_TRAP_COORDS[1]) < 1.8 &&
      kmh > 10
    ) {
      speedTrapCooldownRef.current = 1.6;
      store.recordSpeedTrap(kmh);
      soundEngine.playUiChime();
    }

    // 6. Landmark Parking Pads & GP Radio Proximity
    let foundPad: string | null = null;
    for (const lm of LANDMARKS) {
      const dist = Math.hypot(pos.x - lm.coords[0], pos.z - lm.coords[1]);
      if (dist < 10.5 && !greetedLandmarksRef.current.has(lm.id)) {
        greetedLandmarksRef.current.add(lm.id);
        store.triggerGpRadio(lm.gpRadioLine);
      }
      if (dist < 4.0) {
        foundPad = lm.id;
        break;
      }
      if (justClosedPadRef.current === lm.id && dist > 4.9) {
        justClosedPadRef.current = null;
      }
    }

    if (foundPad && !store.openDrawerId) {
      if (activePadRef.current !== foundPad) {
        activePadRef.current = foundPad;
        padProgressRef.current = 0;
      }
      if (justClosedPadRef.current !== foundPad) {
        const fillRate = kmh < 14 ? dt / 0.65 : dt / 1.5;
        padProgressRef.current = Math.min(1, padProgressRef.current + fillRate);
        if (padProgressRef.current >= 1) {
          justClosedPadRef.current = foundPad;
          padProgressRef.current = 0;
          soundEngine.playUiChime();
          clearDriveInput();
          store.openDrawer(foundPad);
        }
      }
    } else {
      activePadRef.current = foundPad;
      padProgressRef.current = Math.max(0, padProgressRef.current - dt * 2.2);
    }

    // 7. Pit-Box Vehicle Swap Pad at [-10, 6]
    const pitDist = Math.hypot(
      pos.x - PIT_SWAP_COORDS[0],
      pos.z - PIT_SWAP_COORDS[1],
    );
    if (pitDist > 4.1) {
      justSwappedOnPitRef.current = false;
    }
    if (pitDist < 3.4 && !justSwappedOnPitRef.current && !store.openDrawerId) {
      pitProgressRef.current = Math.min(1, pitProgressRef.current + dt / 0.8);
      if (pitProgressRef.current >= 1) {
        pitProgressRef.current = 0;
        justSwappedOnPitRef.current = true;
        const nextVehicle = store.vehicleType === 'ducati' ? 'f1' : 'ducati';
        store.toggleVehicleType();
        soundEngine.playPitSwap();
        store.triggerGpRadio(
          nextVehicle === 'f1'
            ? 'GP: Pit stop complete! Scuderia F1 Car deployed — hit Shift for DRS!'
            : 'GP: Pit stop complete! Back on the Rosso Corsa Ducati AP 04 0802.',
        );
      }
    } else {
      pitProgressRef.current = Math.max(0, pitProgressRef.current - dt * 2.5);
    }

    // 8. Swap particle burst animation
    if (burstGroupRef.current) {
      if (burstTimerRef.current > 0) {
        burstTimerRef.current -= dt;
        const elapsed = 0.75 - burstTimerRef.current;
        const scale = Math.max(0.01, 1 - elapsed / 0.75);
        burstGroupRef.current.visible = true;
        burstGroupRef.current.children.forEach((child, idx) => {
          const dir = burstDirections[idx];
          child.position.set(
            dir.vx * elapsed,
            Math.max(0.1, dir.vy * elapsed - 4.9 * elapsed * elapsed),
            dir.vz * elapsed,
          );
          child.rotation.set(elapsed * 5, elapsed * 4, 0);
          child.scale.setScalar(scale);
        });
      } else {
        burstGroupRef.current.visible = false;
      }
    }

    // 9. Throttled HUD telemetry sync (~15 Hz)
    telemetryAccumRef.current += dt;
    if (telemetryAccumRef.current >= 0.066) {
      telemetryAccumRef.current = 0;
      store.setTelemetry({
        speedKmh: kmh,
        isBoosting: boostInput,
        x: pos.x,
        z: pos.z,
      });
      store.setActiveZone(getZoneLabel(pos.x, pos.z));
      store.setPadState(activePadRef.current, padProgressRef.current);
      store.setPitSwapProgress(pitProgressRef.current);
    }
  });

  return (
    <RigidBody
      ref={bodyRef}
      type="dynamic"
      position={SPAWN_COORDS}
      colliders={false}
      enabledRotations={LOCKED_ROTATIONS}
      mass={14}
      linearDamping={0.2}
      userData={vehicleUserData}
    >
      <CuboidCollider
        args={colliderArgs}
        mass={14}
        friction={0}
        restitution={0.15}
      />

      <group ref={visualGroupRef}>
        {vehicleType === 'ducati' ? (
          <VoxelDucati
            speedRef={speedScalarRef}
            steerRef={steerInputRef}
            brakingRef={brakingRef}
            boostingRef={boostingRef}
          />
        ) : (
          <VoxelF1Car
            speedRef={speedScalarRef}
            steerRef={steerInputRef}
            brakingRef={brakingRef}
            boostingRef={boostingRef}
          />
        )}
      </group>

      {/* Voxel Pit-Stop Swap Particle Burst */}
      <group ref={burstGroupRef} visible={false}>
        {burstDirections.map((b, i) => (
          <mesh key={i}>
            <boxGeometry args={[0.38, 0.38, 0.38]} />
            <meshStandardMaterial color={b.color} roughness={0.6} />
          </mesh>
        ))}
      </group>
    </RigidBody>
  );
}
