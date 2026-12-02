import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import {
  RigidBody,
  RoundCuboidCollider,
  type RapierRigidBody,
} from '@react-three/rapier';
import {
  BOWLING_CENTER,
  LANDMARKS,
  PIT_SWAP_COORDS,
  SPAWN_COORDS,
  SPEED_TRAP_COORDS,
} from '../data/journeyData';
import {
  BOOST_STRIPS,
  INNER_LAGOONS,
  ROUNDABOUT_CENTER,
  STUNT_RAMPS,
  WATER_LEVEL,
  distanceToRoad,
  getBridgeDeckProfile,
  getTerrainHeight,
  signedDistanceToWater,
} from '../world/islandLayout';
import { useWorldStore } from '../store/useWorldStore';
import {
  cameraBumpState,
  clearDriveInput,
  driveInput,
  introCameraState,
  liveVehiclePose,
  shockwaveState,
  type DriveSurfaceType,
} from './inputState';
import { soundEngine } from './SoundEngine';
import { VoxelDucati } from '../world/vehicles/VoxelDucati';
import { VoxelF1Car } from '../world/vehicles/VoxelF1Car';

const _quat = new THREE.Quaternion();
const _axisY = new THREE.Vector3(0, 1, 0);
const _camTarget = new THREE.Vector3();
const _camLook = new THREE.Vector3();
const _introStartPos = new THREE.Vector3(46, 44, 112);
const _introStartLook = new THREE.Vector3(0, 3, 6);
const LOCKED_ROTATIONS: [boolean, boolean, boolean] = [false, false, false];

function getZoneLabel(x: number, z: number, surfaceType: DriveSurfaceType, bridgeName?: string): string {
  if (surfaceType === 'bridge' && bridgeName) return bridgeName;
  if (surfaceType === 'water') {
    for (const lg of INNER_LAGOONS) {
      if (Math.hypot(x - lg.x, z - lg.z) < 14) {
        if (lg.id === 'lagoon-sw') return 'South-West Emerald Lagoon';
        if (lg.id === 'lagoon-east') return 'East Lotus Cove Lagoon';
        return 'North-West Creek Pool';
      }
    }
    return 'Turquoise River Shallows';
  }
  if (z > 52 && Math.abs(x) < 18) return 'Pulivendula South · AP 04';
  if (z < -48 && Math.abs(x) < 30) return 'Aravalli Campus · NIIT';
  if (Math.hypot(x - ROUNDABOUT_CENTER[0], z - ROUNDABOUT_CENTER[1]) < 21) {
    return 'Scuderia F1 Roundabout';
  }
  if (Math.abs(x) < 12 && z >= 18 && z <= 50) return 'NH-44 Speed Straight';
  if (Math.hypot(x - BOWLING_CENTER[0], z - (BOWLING_CENTER[1] + 6)) < 16) {
    return 'Bowling & Dominoes Plaza';
  }
  if (x < -18 && z > 18) return 'South-West Tiffin & Dhaba';
  if (x < -18 && z <= 18) return 'West GenAI & YT Sector';
  if (x > 18 && z > 18) return 'East-South Coffee Bend';
  if (x > 18 && z <= 18) return 'East Wealth & Boutique';
  return 'NH-44 Scenic Circuit';
}

function createVehicleShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 12, 64, 64, 60);
    grad.addColorStop(0, 'rgba(8, 12, 20, 0.50)');
    grad.addColorStop(0.6, 'rgba(8, 12, 20, 0.22)');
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
  const isMapOpen = useWorldStore((s) => s.isMapOpen);
  const swapBurstNonce = useWorldStore((s) => s.swapBurstNonce);
  const audioMuted = useWorldStore((s) => s.audioMuted);
  const musicEnabled = useWorldStore((s) => s.musicEnabled);
  const sfxEnabled = useWorldStore((s) => s.sfxEnabled);
  const timeOfDay = useWorldStore((s) => s.timeOfDay);

  const vehicleUserData = useMemo(() => ({ isVehicle: true }), []);
  // Rounded cuboid collider (borderRadius = 0.24) glides effortlessly onto sloped bridges & riverbanks
  const colliderArgs = useMemo<[number, number, number, number]>(
    () =>
      vehicleType === 'f1'
        ? [0.74, 0.28, 1.38, 0.24]
        : [0.34, 0.28, 1.0, 0.24],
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
  const boostPadTimerRef = useRef(0);
  const boostPadCooldownRef = useRef(0);
  const padProgressRef = useRef(0);
  const activePadRef = useRef<string | null>(null);
  const justClosedPadRef = useRef<string | null>(null);
  const pitProgressRef = useRef(0);
  const justSwappedOnPitRef = useRef(false);
  const speedTrapCooldownRef = useRef(0);
  const rampCooldownRef = useRef(0);
  const wasAirborneRef = useRef(false);
  const wasInWaterRef = useRef(false);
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
    soundEngine.setMusicEnabled(musicEnabled);
  }, [musicEnabled]);

  useEffect(() => {
    soundEngine.setSfxEnabled(sfxEnabled);
  }, [sfxEnabled]);

  useEffect(() => {
    soundEngine.setTimeOfDay(timeOfDay);
  }, [timeOfDay]);

  useEffect(() => {
    if (openDrawerId || isMapOpen || viewMode === '2d') {
      clearDriveInput();
    }
  }, [openDrawerId, isMapOpen, viewMode]);

  useEffect(() => {
    const unlock = () => {
      soundEngine.unlock();
      introCameraState.active = false;
    };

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
        if (state.isMapOpen) {
          state.setMapOpen(false);
          clearDriveInput();
          return;
        }
        if (state.openDrawerId) {
          state.closeDrawer();
          clearDriveInput();
        }
        return;
      }

      if (state.viewMode === '2d') return;

      if (e.code === 'KeyM' && !e.repeat) {
        e.preventDefault();
        soundEngine.playUiChime();
        state.toggleMapOpen();
        return;
      }

      if (e.code === 'KeyR') {
        e.preventDefault();
        state.triggerReset();
        return;
      }

      if (e.code === 'Enter') {
        if (!state.openDrawerId && !state.isMapOpen && state.activePadId) {
          e.preventDefault();
          soundEngine.playUiChime();
          justClosedPadRef.current = state.activePadId;
          state.openDrawer(state.activePadId);
        }
        return;
      }

      if (state.openDrawerId || state.isMapOpen) return;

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

    // Atomic Reset to Spawn
    if (store.resetNonce !== prevResetNonceRef.current) {
      prevResetNonceRef.current = store.resetNonce;
      introCameraState.active = false;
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
      boostPadTimerRef.current = 0;
      padProgressRef.current = 0;
      justClosedPadRef.current = null;
      store.setPadState(null, 0);
      store.triggerGpRadio('GP: Reset to Pulivendula Courtyard (AP 04).');
    }

    // Atomic Teleport (from Map or Quick Jump)
    if (store.teleportTarget) {
      const [tx, ty, tz] = store.teleportTarget;
      introCameraState.active = false;
      const bp = getBridgeDeckProfile(tx, tz);
      const safeGroundY = bp ? Math.max(getTerrainHeight(tx, tz), bp.y) : getTerrainHeight(tx, tz);
      body.setTranslation(
        { x: tx, y: Math.max(ty, safeGroundY + 0.72), z: tz },
        true,
      );
      body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      yawRef.current = 0;
      _quat.setFromAxisAngle(_axisY, 0);
      body.setRotation(_quat, true);
      speedScalarRef.current = 0;
      prevFwdSpeedRef.current = 0;
      boostPadTimerRef.current = 0;
      justClosedPadRef.current = null;
      padProgressRef.current = 0;
      store.clearTeleport();
    }

    const isDrivingPaused =
      store.viewMode === '2d' ||
      store.openDrawerId !== null ||
      store.isMapOpen;

    if (speedTrapCooldownRef.current > 0) speedTrapCooldownRef.current -= dt;
    if (rampCooldownRef.current > 0) rampCooldownRef.current -= dt;
    if (boostPadTimerRef.current > 0) boostPadTimerRef.current -= dt;
    if (boostPadCooldownRef.current > 0) boostPadCooldownRef.current -= dt;

    const linvel = body.linvel();
    const pos = body.translation();

    // Only recover from extreme out-of-bounds falls; allow wading smoothly to y = -0.74 seabed!
    if (pos.y < -3.2 || pos.y > 18) {
      const recY = Math.max(0, getTerrainHeight(pos.x, pos.z)) + 0.72;
      body.setTranslation({ x: pos.x, y: recY, z: pos.z }, true);
      body.setLinvel({ x: linvel.x, y: 0, z: linvel.z }, true);
    }

    // Surface Detection: Grand Bridge Deck vs Terrain / Sloped Bank / Shallow Water
    const bridgeProfile = getBridgeDeckProfile(pos.x, pos.z);
    const terrainH = getTerrainHeight(pos.x, pos.z);
    const onBridgeTop =
      bridgeProfile !== null && pos.y >= bridgeProfile.y - 0.05 && terrainH < bridgeProfile.y + 0.15;

    const groundFloor = onBridgeTop && bridgeProfile ? bridgeProfile.y : terrainH;
    const waterDepth =
      !onBridgeTop && terrainH < WATER_LEVEL ? WATER_LEVEL - terrainH : 0;
    const inWater = waterDepth > 0.05 && pos.y < WATER_LEVEL + 0.56;
    const distToWater = Math.max(0, signedDistanceToWater(pos.x, pos.z));
    const surfaceType: DriveSurfaceType = onBridgeTop
      ? 'bridge'
      : inWater
        ? 'water'
        : distanceToRoad(pos.x, pos.z) <= 0.6
          ? 'asphalt'
          : 'grass';

    // Embedded Boost Strip detection
    if (!isDrivingPaused && boostPadCooldownRef.current <= 0) {
      for (const bs of BOOST_STRIPS) {
        if (Math.hypot(pos.x - bs.x, pos.z - bs.z) < 2.6) {
          boostPadCooldownRef.current = 1.8;
          boostPadTimerRef.current = 1.5;
          soundEngine.playBoostWhoosh();
          store.triggerGpRadio('GP: Turbo boost strip hit! Maximum speed engaged!');
          break;
        }
      }
    }

    const isBoostPadActive = !isDrivingPaused && boostPadTimerRef.current > 0;
    const forwardInput = isDrivingPaused ? false : driveInput.forward;
    const backwardInput = isDrivingPaused ? false : driveInput.backward;
    const leftInput = isDrivingPaused ? false : driveInput.left;
    const rightInput = isDrivingPaused ? false : driveInput.right;
    const boostInput =
      !isDrivingPaused &&
      (isBoostPadActive ||
        (driveInput.boost && (forwardInput || Math.abs(speedScalarRef.current) > 2)));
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

    // Tactile Water Drag when wading in rivers or lagoons (responsive, never trapped)
    const waterDragScale = inWater ? 1 - Math.min(0.28, waterDepth * 0.44) : 1.0;

    const baseMaxSpeed = (store.vehicleType === 'f1' ? 27.5 : 24.0) * waterDragScale;
    const maxSpeed = isBoostPadActive
      ? baseMaxSpeed * 1.52
      : boostInput
        ? baseMaxSpeed * 1.42
        : baseMaxSpeed;
    const accelRate =
      (store.vehicleType === 'f1' ? 36 : 31) *
      (isBoostPadActive ? 1.8 : boostInput ? 1.45 : 1) *
      (inWater ? 0.85 : 1);
    const reverseMax = 12 * waterDragScale;

    if (isBoostPadActive && fwdSpeed < maxSpeed * 0.92) {
      fwdSpeed = Math.max(fwdSpeed + accelRate * 1.4 * dt, baseMaxSpeed * 1.15);
    } else if (forwardInput) {
      fwdSpeed += accelRate * dt;
    } else if (backwardInput) {
      fwdSpeed -= accelRate * 0.85 * dt;
    } else {
      const coastRate = inWater ? 4.4 : 2.8;
      fwdSpeed *= Math.exp(-coastRate * dt);
      if (Math.abs(fwdSpeed) < 0.08) fwdSpeed = 0;
    }

    if (brakeInput) {
      fwdSpeed *= Math.exp(-5.2 * dt);
    }

    fwdSpeed = THREE.MathUtils.clamp(fwdSpeed, -reverseMax, maxSpeed);

    const speedMag = Math.abs(fwdSpeed);
    const speedFactor = THREE.MathUtils.clamp(speedMag / 5.5, 0.25, 1.0);
    const reverseFlip = fwdSpeed < -0.5 ? -1 : 1;
    const turnSpeed =
      (store.vehicleType === 'f1' ? 2.45 : 2.75) *
      (brakeInput ? 1.28 : 1.0) *
      (inWater ? 0.9 : 1.0);

    if (steerRaw !== 0 && (speedMag > 0.35 || forwardInput || backwardInput)) {
      yawRef.current += steerRaw * turnSpeed * speedFactor * reverseFlip * dt;
    }

    const latGrip = brakeInput
      ? Math.exp(-3.2 * dt)
      : inWater
        ? Math.exp(-8.5 * dt)
        : Math.exp(-12.5 * dt);
    latSpeed *= latGrip;

    const newFwdX = -Math.sin(yawRef.current);
    const newFwdZ = -Math.cos(yawRef.current);
    const newRightX = Math.cos(yawRef.current);
    const newRightZ = -Math.sin(yawRef.current);

    const outVx = newFwdX * fwdSpeed + newRightX * latSpeed;
    const outVz = newFwdZ * fwdSpeed + newRightZ * latSpeed;
    let outVy = linvel.y;

    if (rampCooldownRef.current <= 0 && speedMag > 10) {
      for (const ramp of STUNT_RAMPS) {
        if (Math.hypot(pos.x - ramp.x, pos.z - ramp.z) < 2.4 && pos.y > 0.72) {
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
    const isAirborne = !onBridgeTop && pos.y > groundFloor + 1.05;

    if (inWater && !wasInWaterRef.current && kmh > 10) {
      soundEngine.playWaterSplash(Math.min(1, kmh / 65));
    }
    wasInWaterRef.current = inWater;

    if (wasAirborneRef.current && !isAirborne && pos.y < groundFloor + 0.78) {
      squashYRef.current = 0.8;
      squashVelRef.current = 2.6;
      soundEngine.playObstacleThud(0.45);
    }
    wasAirborneRef.current = isAirborne;

    const springForce = (1 - squashYRef.current) * 85;
    squashVelRef.current = (squashVelRef.current + springForce * dt) * Math.exp(-10 * dt);
    squashYRef.current = THREE.MathUtils.clamp(
      squashYRef.current + squashVelRef.current * dt,
      0.74,
      1.18,
    );

    // 2. Visual suspension lean, terrain/bridge slope pitch & contact shadow
    if (visualGroupRef.current) {
      const targetRoll =
        steerRaw *
        (store.vehicleType === 'ducati' ? 0.34 : 0.08) *
        THREE.MathUtils.clamp(speedMag / 13, 0, 1);

      // Compute physical slope pitch along forward axis so bike/F1 nose tilts along bridge arches & riverbanks
      let terrainPitch = 0;
      if (!isAirborne) {
        if (onBridgeTop && bridgeProfile) {
          terrainPitch = Math.atan(bridgeProfile.slopeZ * newFwdZ);
        } else {
          const hAhead = getTerrainHeight(pos.x + newFwdX * 0.7, pos.z + newFwdZ * 0.7);
          const hBehind = getTerrainHeight(pos.x - newFwdX * 0.7, pos.z - newFwdZ * 0.7);
          terrainPitch = THREE.MathUtils.clamp(Math.atan2(hAhead - hBehind, 1.4), -0.25, 0.25);
        }
      }

      const accelPitch = THREE.MathUtils.clamp(accelDelta * 0.0032, -0.09, 0.11);
      const boostPitch = boostInput
        ? store.vehicleType === 'ducati'
          ? 0.13
          : 0.04
        : 0;
      const airPitch = isAirborne ? THREE.MathUtils.clamp(outVy * 0.035, -0.26, 0.32) : 0;
      const targetPitch = terrainPitch + accelPitch + boostPitch + airPitch;

      visualGroupRef.current.rotation.z = THREE.MathUtils.lerp(
        visualGroupRef.current.rotation.z,
        targetRoll,
        0.16,
      );
      visualGroupRef.current.rotation.x = THREE.MathUtils.lerp(
        visualGroupRef.current.rotation.x,
        targetPitch,
        0.18,
      );
      visualGroupRef.current.position.y =
        !isAirborne && speedMag > 1
          ? Math.sin(performance.now() * 0.025) * 0.018
          : 0;

      const invSq = 1 / Math.sqrt(squashYRef.current);
      visualGroupRef.current.scale.set(
        1.18 * invSq,
        1.18 * squashYRef.current,
        1.18 * invSq,
      );
    }

    if (contactShadowRef.current) {
      const heightAboveGround = Math.max(0, pos.y - groundFloor - 0.52);
      contactShadowRef.current.position.y = groundFloor + 0.036 - pos.y;
      const shadowScale = Math.max(0.55, 1 - heightAboveGround * 0.12);
      contactShadowRef.current.scale.set(
        (store.vehicleType === 'f1' ? 2.4 : 1.5) * shadowScale,
        (store.vehicleType === 'f1' ? 3.5 : 2.6) * shadowScale,
        1,
      );
      const mat = contactShadowRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity = inWater
        ? 0.25
        : Math.max(0.18, 0.58 - heightAboveGround * 0.12);
    }

    // 3. Live Pose & Layered Soundscape
    liveVehiclePose.x = pos.x;
    liveVehiclePose.y = pos.y;
    liveVehiclePose.z = pos.z;
    liveVehiclePose.yaw = yawRef.current;
    liveVehiclePose.speedKmh = kmh;
    liveVehiclePose.vx = outVx;
    liveVehiclePose.vz = outVz;
    liveVehiclePose.isDrifting = brakeInput && speedMag > 4 && !inWater;
    liveVehiclePose.isBoosting = boostInput;
    liveVehiclePose.isBoostPadActive = isBoostPadActive;
    liveVehiclePose.isAirborne = isAirborne;
    liveVehiclePose.inWater = inWater;
    liveVehiclePose.waterDepth = waterDepth;
    liveVehiclePose.distToWater = distToWater;
    liveVehiclePose.surfaceType = surfaceType;

    soundEngine.updateVehicleAudio({
      speedKmh: kmh,
      isBoosting: boostInput,
      vehicleType: store.vehicleType,
      surfaceType,
      distToWater,
      active: store.viewMode === '3d',
    });

    // 4. Camera Swoop Intro (2.2s) -> Smooth Chase Follow + Velocity Look-Ahead + Dynamic FOV
    if (store.viewMode === '3d') {
      if (introCameraState.active) {
        introCameraState.elapsed += dt;
        const rawT = Math.min(1, introCameraState.elapsed / 2.2);
        const ease = 1 - Math.pow(1 - rawT, 3);
        _camTarget.set(pos.x + 20, pos.y + 20, pos.z + 20);
        camera.position.lerpVectors(_introStartPos, _camTarget, ease);
        _camLook.lerpVectors(
          _introStartLook,
          new THREE.Vector3(pos.x, pos.y + 0.75, pos.z),
          ease,
        );
        camera.lookAt(_camLook);
        if (rawT >= 1) {
          introCameraState.active = false;
        }
      } else {
        const zoomScale = store.openDrawerId
          ? 0.78
          : isBoostPadActive
            ? 1.18
            : boostInput
              ? 1.12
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
          const targetFov = store.openDrawerId
            ? 28
            : isBoostPadActive
              ? 35
              : boostInput
                ? 33.5
                : 30;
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
    }

    // 5. Speed Trap Detection at [0, 22]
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

    // 6. Landmark Pull-Off Pads & GP Radio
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

    if (foundPad && !store.openDrawerId && !store.isMapOpen) {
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

    // 7. Pit-Box Swap Bay
    const pitDist = Math.hypot(
      pos.x - PIT_SWAP_COORDS[0],
      pos.z - PIT_SWAP_COORDS[1],
    );
    if (pitDist > 4.0) {
      justSwappedOnPitRef.current = false;
    }
    if (pitDist < 3.2 && !justSwappedOnPitRef.current && !store.openDrawerId && !store.isMapOpen) {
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
        isBoostPadActive,
        inWater,
        x: pos.x,
        z: pos.z,
        yaw: yawRef.current,
      });
      store.setActiveZone(
        getZoneLabel(pos.x, pos.z, surfaceType, bridgeProfile?.bridge.name),
      );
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
      linearDamping={0.18}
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
            0.24 * strength,
          );
        }
      }}
    >
      <RoundCuboidCollider
        args={colliderArgs}
        mass={14}
        friction={0}
        restitution={0.15}
      />

      <group name="player-vehicle-root">
        <mesh
          ref={contactShadowRef}
          position={[0, -0.48, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial
            map={shadowTex}
            transparent
            depthWrite={false}
            opacity={0.56}
          />
        </mesh>

        <group ref={visualGroupRef} position={[0, -0.52, 0]}>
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
              <boxGeometry args={[0.26, 0.26, 0.26]} />
              <meshStandardMaterial color={b.color} roughness={0.6} />
            </mesh>
          ))}
        </group>
      </group>
    </RigidBody>
  );
}
