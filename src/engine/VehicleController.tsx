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
import {
  cameraBumpState,
  clearDriveInput,
  driveInput,
  liveVehiclePose,
  shockwaveState,
} from './inputState';
import { soundEngine } from './SoundEngine';
import { VoxelDucati } from '../world/vehicles/VoxelDucati';
import { VoxelF1Car } from '../world/vehicles/VoxelF1Car';
import { STUNT_RAMPS } from '../world/interactive/PlaygroundToys';

const _quat = new THREE.Quaternion();
const _axisY = new THREE.Vector3(0, 1, 0);
const _camTarget = new THREE.Vector3();
const _camLook = new THREE.Vector3();
const LOCKED_ROTATIONS: [boolean, boolean, boolean] = [false, false, false];

function getZoneLabel(x: number, z: number): string {
  if (z > 42 && Math.abs(x) < 16) return 'Pulivendula Spawn · AP 04';
  if (z < -42 && Math.abs(x) < 28) return 'NIIT University · Neemrana';
  if (Math.abs(x) < 16 && Math.abs(z - 6) < 11) return 'Scuderia F1 Pit Lane';
  if (Math.abs(x) < 10 && z >= 14 && z <= 42) return 'NH-44 Speed Straight';
  if (x > 14 && x < 35 && z > 16 && z < 32) return 'East-South Bowling Lawn';
  if (x < -16 && z > 16) return 'South-West Tiffin & Dhaba';
  if (x < -16 && z <= 16) return 'West GenAI & YT Sector';
  if (x > 16 && z > 14) return 'East-South Coffee Bend';
  if (x > 16 && z <= 14) return 'East Wealth & Boutique';
  return 'NH-44 Highway Loop';
}

function createVehicleShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 12, 64, 64, 60);
    grad.addColorStop(0, 'rgba(8, 12, 20, 0.58)');
    grad.addColorStop(0.6, 'rgba(8, 12, 20, 0.28)');
    grad.addColorStop(1, 'rgba(8, 12, 20, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function VehicleController() {
  const { camera } = useThree();
  const bodyRef = useRef<RapierRigidBody>(null);
  const visualGroupRef = useRef<THREE.Group>(null);
  const burstGroupRef = useRef<THREE.Group>(null);
  const contactShadowRef = useRef<THREE.Mesh>(null);

  const vehicleType = useWorldStore((s) => s.vehicleType);
  const viewMode = useWorldStore((s) => s.viewMode);
  const openDrawerId = useWorldStore((s) => s.openDrawerId);
  const swapBurstNonce = useWorldStore((s) => s.swapBurstNonce);
  const audioMuted = useWorldStore((s) => s.audioMuted);

  const vehicleUserData = useMemo(() => ({ isVehicle: true }), []);
  const colliderArgs = useMemo<[number, number, number]>(
    () => (vehicleType === 'f1' ? [0.98, 0.52, 1.62] : [0.58, 0.52, 1.24]),
    [vehicleType],
  );
  const shadowTex = useMemo(() => createVehicleShadowTexture(), []);

  useEffect(() => {
    return () => {
      shadowTex.dispose();
    };
  }, [shadowTex]);

  const yawRef = useRef(0);
  const speedScalarRef = useRef(0);
  const prevFwdSpeedRef = useRef(0);
  const steerInputRef = useRef(0);
  const brakingRef = useRef(false);
  const boostingRef = useRef(false);
  const padProgressRef = useRef(0);
  const activePadRef = useRef<string | null>(null);
  const justClosedPadRef = useRef<string | null>(null);
  const pitProgressRef = useRef(0);
  const justSwappedOnPitRef = useRef(false);
  const speedTrapCooldownRef = useRef(0);
  const rampCooldownRef = useRef(0);
  const wasAirborneRef = useRef(false);
  const squashYRef = useRef(1);
  const squashVelRef = useRef(0);
  const lookAheadRef = useRef(new THREE.Vector3());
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

  useEffect(() => {
    soundEngine.setMuted(audioMuted);
  }, [audioMuted]);

  useEffect(() => {
    if (openDrawerId || viewMode === '2d') {
      clearDriveInput();
    }
  }, [openDrawerId, viewMode]);

  // Keyboard listener (WASD / Arrows / Shift / Space / H / R / Enter / Esc)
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

      if (e.code === 'KeyH' && !e.repeat) {
        soundEngine.playHorn(state.vehicleType);
        shockwaveState.nonce += 1;
        shockwaveState.x = liveVehiclePose.x;
        shockwaveState.z = liveVehiclePose.z;
        shockwaveState.time = performance.now();
        cameraBumpState.intensity = Math.max(cameraBumpState.intensity, 0.25);
        return;
      }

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
      prevFwdSpeedRef.current = 0;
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
      prevFwdSpeedRef.current = 0;
      justClosedPadRef.current = null;
      padProgressRef.current = 0;
      store.clearTeleport();
    }

    const isDrivingPaused = store.viewMode === '2d' || store.openDrawerId !== null;

    if (speedTrapCooldownRef.current > 0) speedTrapCooldownRef.current -= dt;
    if (rampCooldownRef.current > 0) rampCooldownRef.current -= dt;

    // 1. Read & apply driving physics
    const linvel = body.linvel();
    const pos = body.translation();

    // Safety floor/ceiling clamp (allows high stunt ramp jumps up to y = 12!)
    if (pos.y < 0.25 || pos.y > 14) {
      body.setTranslation({ x: pos.x, y: 0.65, z: pos.z }, true);
      body.setLinvel({ x: linvel.x, y: 0, z: linvel.z }, true);
    }

    const forwardInput = isDrivingPaused ? false : driveInput.forward;
    const backwardInput = isDrivingPaused ? false : driveInput.backward;
    const leftInput = isDrivingPaused ? false : driveInput.left;
    const rightInput = isDrivingPaused ? false : driveInput.right;
    const boostInput =
      !isDrivingPaused &&
      driveInput.boost &&
      (forwardInput || Math.abs(speedScalarRef.current) > 2);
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
      const drag = Math.exp(-2.8 * dt);
      fwdSpeed *= drag;
      if (Math.abs(fwdSpeed) < 0.08) fwdSpeed = 0;
    }

    if (brakeInput) {
      fwdSpeed *= Math.exp(-5.2 * dt);
    }

    fwdSpeed = THREE.MathUtils.clamp(fwdSpeed, -reverseMax, maxSpeed);

    const speedMag = Math.abs(fwdSpeed);
    const speedFactor = THREE.MathUtils.clamp(speedMag / 5.5, 0.25, 1.0);
    const reverseFlip = fwdSpeed < -0.5 ? -1 : 1;
    const turnSpeed = (store.vehicleType === 'f1' ? 2.45 : 2.75) * (brakeInput ? 1.28 : 1.0);

    if (steerRaw !== 0 && (speedMag > 0.35 || forwardInput || backwardInput)) {
      yawRef.current += steerRaw * turnSpeed * speedFactor * reverseFlip * dt;
    }

    const latGrip = brakeInput ? Math.exp(-3.2 * dt) : Math.exp(-12.5 * dt);
    latSpeed *= latGrip;

    const newFwdX = -Math.sin(yawRef.current);
    const newFwdZ = -Math.cos(yawRef.current);
    const newRightX = Math.cos(yawRef.current);
    const newRightZ = -Math.sin(yawRef.current);

    const outVx = newFwdX * fwdSpeed + newRightX * latSpeed;
    const outVz = newFwdZ * fwdSpeed + newRightZ * latSpeed;
    let outVy = linvel.y;

    // Stunt ramp launch assist when cresting a ramp at speed
    if (rampCooldownRef.current <= 0 && speedMag > 10) {
      for (const ramp of STUNT_RAMPS) {
        if (Math.hypot(pos.x - ramp.x, pos.z - ramp.z) < 2.3 && pos.y > 0.72) {
          rampCooldownRef.current = 0.75;
          outVy = Math.max(outVy, 8.8 + speedMag * 0.22);
          soundEngine.playRampJump();
          break;
        }
      }
    }

    body.setLinvel({ x: outVx, y: outVy, z: outVz }, true);

    _quat.setFromAxisAngle(_axisY, yawRef.current);
    body.setRotation(_quat, true);

    const accelDelta = (fwdSpeed - prevFwdSpeedRef.current) / Math.max(dt, 0.008);
    prevFwdSpeedRef.current = fwdSpeed;

    speedScalarRef.current = fwdSpeed;
    const kmh = Math.hypot(outVx, outVz) * 3.4;
    const isAirborne = pos.y > 0.9;

    // Detect landing from a ramp jump -> squash & stretch bounce
    if (wasAirborneRef.current && !isAirborne && pos.y < 0.78) {
      squashYRef.current = 0.8;
      squashVelRef.current = 2.6;
      soundEngine.playObstacleThud(0.45);
    }
    wasAirborneRef.current = isAirborne;

    // Spring-damper for squash-and-stretch
    const springForce = (1 - squashYRef.current) * 85;
    squashVelRef.current = (squashVelRef.current + springForce * dt) * Math.exp(-10 * dt);
    squashYRef.current = THREE.MathUtils.clamp(
      squashYRef.current + squashVelRef.current * dt,
      0.74,
      1.18,
    );

    // 2. Visual suspension lean, pitch, airborne nose angle & contact shadow
    if (visualGroupRef.current) {
      const targetRoll =
        steerRaw *
        (store.vehicleType === 'ducati' ? 0.34 : 0.08) *
        THREE.MathUtils.clamp(speedMag / 13, 0, 1);

      const accelPitch = THREE.MathUtils.clamp(accelDelta * 0.0032, -0.09, 0.11);
      const boostPitch = boostInput
        ? store.vehicleType === 'ducati'
          ? 0.13
          : 0.04
        : 0;
      const airPitch = isAirborne ? THREE.MathUtils.clamp(outVy * 0.035, -0.26, 0.32) : 0;
      const targetPitch = accelPitch + boostPitch + airPitch;

      visualGroupRef.current.rotation.z = THREE.MathUtils.lerp(
        visualGroupRef.current.rotation.z,
        targetRoll,
        0.16,
      );
      visualGroupRef.current.rotation.x = THREE.MathUtils.lerp(
        visualGroupRef.current.rotation.x,
        targetPitch,
        0.16,
      );
      visualGroupRef.current.position.y =
        !isAirborne && speedMag > 1
          ? Math.sin(performance.now() * 0.025) * 0.02
          : 0;

      const invSq = 1 / Math.sqrt(squashYRef.current);
      visualGroupRef.current.scale.set(
        1.18 * invSq,
        1.18 * squashYRef.current,
        1.18 * invSq,
      );
    }

    if (contactShadowRef.current) {
      const heightAboveGround = Math.max(0, pos.y - 0.54);
      contactShadowRef.current.position.y = 0.032 - pos.y;
      const shadowScale = Math.max(0.55, 1 - heightAboveGround * 0.12);
      contactShadowRef.current.scale.set(
        (store.vehicleType === 'f1' ? 2.4 : 1.5) * shadowScale,
        (store.vehicleType === 'f1' ? 3.5 : 2.6) * shadowScale,
        1,
      );
      const mat = contactShadowRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.max(0.18, 0.65 - heightAboveGround * 0.12);
    }

    // 3. Shared live pose + sound
    liveVehiclePose.x = pos.x;
    liveVehiclePose.y = pos.y;
    liveVehiclePose.z = pos.z;
    liveVehiclePose.yaw = yawRef.current;
    liveVehiclePose.speedKmh = kmh;
    liveVehiclePose.vx = outVx;
    liveVehiclePose.vz = outVz;
    liveVehiclePose.isDrifting = brakeInput && speedMag > 4;
    liveVehiclePose.isBoosting = boostInput;
    liveVehiclePose.isAirborne = isAirborne;

    soundEngine.updateEngine(
      kmh,
      boostInput,
      store.vehicleType,
      store.viewMode === '3d',
    );

    // 4. Camera follow with velocity look-ahead, dynamic FOV & bump shake
    if (store.viewMode === '3d') {
      const zoomScale = store.openDrawerId
        ? 0.78
        : boostInput
          ? 1.14
          : 1.0;
      const offset = 20 * zoomScale;
      const lookShiftX = store.openDrawerId ? 2.2 : 0;

      const targetLeadX = THREE.MathUtils.clamp(outVx * 0.16, -4.2, 4.2);
      const targetLeadZ = THREE.MathUtils.clamp(outVz * 0.16, -4.2, 4.2);
      lookAheadRef.current.lerp(
        _camLook.set(targetLeadX, 0, targetLeadZ),
        1 - Math.exp(-5.0 * dt),
      );

      let shakeX = 0;
      let shakeY = 0;
      if (cameraBumpState.intensity > 0.005) {
        shakeX = (Math.random() - 0.5) * cameraBumpState.intensity;
        shakeY = (Math.random() - 0.5) * cameraBumpState.intensity;
        cameraBumpState.intensity *= Math.exp(-14 * dt);
      } else {
        cameraBumpState.intensity = 0;
      }

      _camTarget.set(
        pos.x + lookAheadRef.current.x + offset + shakeX,
        pos.y + offset + shakeY,
        pos.z + lookAheadRef.current.z + offset,
      );
      camera.position.lerp(_camTarget, 1 - Math.exp(-6.5 * dt));

      _camLook.set(
        pos.x + lookAheadRef.current.x + lookShiftX,
        pos.y + 0.75,
        pos.z + lookAheadRef.current.z,
      );
      camera.lookAt(_camLook);

      if (camera instanceof THREE.PerspectiveCamera) {
        const targetFov = store.openDrawerId ? 28 : boostInput ? 34 : 30;
        if (Math.abs(camera.fov - targetFov) > 0.03) {
          camera.fov = THREE.MathUtils.lerp(
            camera.fov,
            targetFov,
            1 - Math.exp(-6 * dt),
          );
          camera.updateProjectionMatrix();
        }
      }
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

    // 6. Landmark Pull-Off Pads & GP Radio Proximity
    let foundPad: string | null = null;
    for (const lm of LANDMARKS) {
      const dist = Math.hypot(pos.x - lm.coords[0], pos.z - lm.coords[1]);
      if (dist < 9.5 && !greetedLandmarksRef.current.has(lm.id)) {
        greetedLandmarksRef.current.add(lm.id);
        store.triggerGpRadio(lm.gpRadioLine);
      }
      if (dist < 3.6) {
        foundPad = lm.id;
        break;
      }
      if (justClosedPadRef.current === lm.id && dist > 4.4) {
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

    // 7. Pit-Box Vehicle Swap Bay at [-9.5, 6]
    const pitDist = Math.hypot(
      pos.x - PIT_SWAP_COORDS[0],
      pos.z - PIT_SWAP_COORDS[1],
    );
    if (pitDist > 4.0) {
      justSwappedOnPitRef.current = false;
    }
    if (pitDist < 3.2 && !justSwappedOnPitRef.current && !store.openDrawerId) {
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
      onCollisionEnter={(payload) => {
        const other = payload.other.rigidBody;
        const isStaticObstacle =
          (other?.userData as { isStaticObstacle?: boolean } | undefined)
            ?.isStaticObstacle === true;
        if (isStaticObstacle && liveVehiclePose.speedKmh > 12) {
          const strength = Math.min(1, liveVehiclePose.speedKmh / 85);
          soundEngine.playObstacleThud(strength);
          cameraBumpState.intensity = Math.max(
            cameraBumpState.intensity,
            0.22 * strength,
          );
        }
      }}
    >
      <CuboidCollider
        args={colliderArgs}
        mass={14}
        friction={0}
        restitution={0.2}
      />

      {/* Soft ground contact shadow directly beneath vehicle */}
      <mesh
        ref={contactShadowRef}
        position={[0, -0.48, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial
          map={shadowTex}
          transparent
          opacity={0.6}
          depthWrite={false}
        />
      </mesh>

      <group ref={visualGroupRef} scale={1.18}>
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
