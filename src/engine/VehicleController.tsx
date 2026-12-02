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
  CHAMPIONSHIP_TROPHIES,
  LANDMARKS,
  NEURAL_MATRIX_CENTER,
  PIT_SWAP_COORDS,
  SPAWN_COORDS,
  SPEED_TRAP_COORDS,
  START_FINISH_COORDS,
  TIMELINE_MILESTONES,
} from '../data/journeyData';
import { SECTOR_GATES } from '../world/interactive/ExperienceZones';
import {
  BOOST_STRIPS,
  F1_OVERPASS,
  INNER_LAGOONS,
  STUNT_RAMPS,
  WATER_LEVEL,
  distanceToRoad,
  getBridgeDeckProfile,
  getOverpassProfile,
  getTerrainHeight,
  signedDistanceToWater,
} from '../world/islandLayout';
import { useWorldStore } from '../store/useWorldStore';
import {
  cameraBumpState,
  clearDriveInput,
  confettiBurstState,
  driveInput,
  introCameraState,
  launchControlState,
  liveVehiclePose,
  shockwaveState,
  type DriveSurfaceType,
} from './inputState';
import { computeGearboxTelemetry, soundEngine } from './SoundEngine';
import { VoxelDucati } from '../world/vehicles/VoxelDucati';
import { VoxelF1Car } from '../world/vehicles/VoxelF1Car';

const _quat = new THREE.Quaternion();
const _axisY = new THREE.Vector3(0, 1, 0);
const _camTarget = new THREE.Vector3();
const _camLook = new THREE.Vector3();
const _introStartPos = new THREE.Vector3(56, 48, 126);
const _introStartLook = new THREE.Vector3(0, 3, 12);
const LOCKED_ROTATIONS: [boolean, boolean, boolean] = [false, false, false];

function getZoneLabel(
  x: number,
  z: number,
  surfaceType: DriveSurfaceType,
  bridgeName?: string,
): string {
  if (surfaceType === 'overpass') return F1_OVERPASS.name;
  if (surfaceType === 'bridge' && bridgeName) return bridgeName;
  if (surfaceType === 'water') {
    for (const lg of INNER_LAGOONS) {
      if (Math.hypot(x - lg.x, z - lg.z) < 14) {
        if (lg.id === 'lagoon-sw') return 'SW Emerald Oasis Lagoon';
        if (lg.id === 'lagoon-center') return 'Central Explorer Lagoon';
        return 'SE Coconut Cove Lagoon';
      }
    }
    return 'Turquoise River Shallows';
  }
  if (Math.abs(x - F1_OVERPASS.x) < 8 && Math.abs(z - F1_OVERPASS.z) < 8) {
    return 'F1 Overpass Underpass Tunnel';
  }
  if (Math.abs(x - 34) < 7.5 && z >= -5 && z <= 55) {
    return 'Journey Timeline Boulevard';
  }
  if (Math.hypot(x - NEURAL_MATRIX_CENTER[0], z - NEURAL_MATRIX_CENTER[1]) < 12) {
    return 'West GenAI & Neural Matrix';
  }
  if (z > 60 && Math.abs(x - 2) < 18) return 'Pulivendula Grid · AP 04';
  if (x > 4 && x < 64 && z < -54) return 'Aravalli Campus · NIIT';
  if (Math.abs(x - 2) < 14 && z >= 14 && z <= 62) return 'NH-44 F1 Home Straight';
  if (Math.hypot(x - BOWLING_CENTER[0], z - (BOWLING_CENTER[1] + 6)) < 18) {
    return 'Sanctuary Playground Plaza';
  }
  if (x < -20 && z > 18) return 'SW Tiffin & Highway Dhaba';
  if (x < -20 && z <= 18) return 'NW F1 Chicane & Studio';
  if (x > 20 && z > 18) return 'SE Filter Coffee Peninsula';
  if (x > 20 && z <= 18) return 'East Wealth & Boutique';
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
  const { camera, gl } = useThree();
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
  // Rounded cuboid collider (borderRadius = 0.24) glides seamlessly onto bridges & overpass ramps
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
  const finishLineCooldownRef = useRef(0);
  const timelineIdxRef = useRef<number | null>(null);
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
  const prevGamePhaseRef = useRef(useWorldStore.getState().gamePhase);

  // Orbit Photo Cam state
  const orbitYawRef = useRef(0.72);
  const orbitPitchRef = useRef(0.46);
  const orbitDraggingRef = useRef(false);
  const lastPointerRef = useRef({ x: 0, y: 0 });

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

  // 360 Orbit Photo Cam pointer drag listener
  useEffect(() => {
    const dom = gl.domElement;
    const onDown = (e: PointerEvent) => {
      if (useWorldStore.getState().cameraMode !== 'orbit') return;
      orbitDraggingRef.current = true;
      lastPointerRef.current = { x: e.clientX, y: e.clientY };
    };
    const onMove = (e: PointerEvent) => {
      if (!orbitDraggingRef.current) return;
      const dx = e.clientX - lastPointerRef.current.x;
      const dy = e.clientY - lastPointerRef.current.y;
      lastPointerRef.current = { x: e.clientX, y: e.clientY };
      orbitYawRef.current -= dx * 0.008;
      orbitPitchRef.current = THREE.MathUtils.clamp(
        orbitPitchRef.current + dy * 0.006,
        0.16,
        1.25,
      );
    };
    const onUp = () => {
      orbitDraggingRef.current = false;
    };
    dom.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [gl]);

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

      // Preloader Controls: Hold W / Space to Rev Engine, Enter to Launch!
      if (state.gamePhase === 'preloader') {
        if (e.code === 'KeyW' || e.code === 'ArrowUp' || e.code === 'Space') {
          if (e.code === 'Space') e.preventDefault();
          launchControlState.revHeld = true;
          return;
        }
        if (e.code === 'Enter' && state.worldReady) {
          e.preventDefault();
          state.triggerLaunchSequence();
          return;
        }
        return;
      }

      if (e.code === 'KeyC' && !e.repeat) {
        e.preventDefault();
        soundEngine.playUiChime();
        state.cycleCameraMode();
        const nextMode = useWorldStore.getState().cameraMode;
        const label =
          nextMode === 'chase'
            ? 'F1 Chase Cam (Dynamic Wing Follow)'
            : nextMode === 'orbit'
              ? '360° Photo Orbit Cam (Drag Mouse to Inspect)'
              : 'Diorama Isometric Cam';
        state.triggerGpRadio(`GP: Camera switched to ${label}.`);
        return;
      }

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
      if (useWorldStore.getState().gamePhase === 'preloader') {
        if (e.code === 'KeyW' || e.code === 'ArrowUp' || e.code === 'Space') {
          launchControlState.revHeld = false;
        }
      }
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

    const onBlur = () => {
      clearDriveInput();
      launchControlState.revHeld = false;
      orbitDraggingRef.current = false;
    };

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

    // Detect transition Preloader -> Launching ("LIGHTS OUT AND AWAY WE GO!")
    if (prevGamePhaseRef.current === 'preloader' && store.gamePhase === 'launching') {
      launchControlState.revHeld = false;
      launchControlState.autoDriveTimer = 1.95;
      yawRef.current = 0;
      _quat.setFromAxisAngle(_axisY, 0);
      body.setRotation(_quat, true);
      body.setLinvel({ x: 0, y: 0, z: -18 }, true);
      speedScalarRef.current = 18;
      confettiBurstState.nonce += 1;
      confettiBurstState.x = 2;
      confettiBurstState.y = 1.4;
      confettiBurstState.z = 60;
      shockwaveState.nonce += 1;
      shockwaveState.x = 2;
      shockwaveState.z = 68;
      soundEngine.unlock();
      soundEngine.playLightsOutGo();
      store.markDriven();
    }
    prevGamePhaseRef.current = store.gamePhase;

    // Atomic Reset to Spawn
    if (store.resetNonce !== prevResetNonceRef.current) {
      prevResetNonceRef.current = store.resetNonce;
      introCameraState.active = false;
      launchControlState.autoDriveTimer = 0;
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

    // Atomic Teleport (from Satellite Map or Quick Jump)
    if (store.teleportTarget) {
      const [tx, ty, tz] = store.teleportTarget;
      introCameraState.active = false;
      launchControlState.autoDriveTimer = 0;
      const bp = getBridgeDeckProfile(tx, tz);
      const ov = getOverpassProfile(tx, tz);
      let safeGroundY = getTerrainHeight(tx, tz);
      if (bp) safeGroundY = Math.max(safeGroundY, bp.y);
      if (ov && ty > 2.2) safeGroundY = Math.max(safeGroundY, ov.y);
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

    // Preloader Rev Mode: Stationary engine revving & close-up dramatic grid angle
    if (store.gamePhase === 'preloader') {
      const targetRev = launchControlState.revHeld ? 1.0 : 0.0;
      launchControlState.revLevel = THREE.MathUtils.lerp(
        launchControlState.revLevel,
        targetRev,
        launchControlState.revHeld ? 1 - Math.exp(-3.6 * dt) : 1 - Math.exp(-4.2 * dt),
      );
      body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      soundEngine.updatePreloaderRev(launchControlState.revLevel, store.vehicleType);

      if (visualGroupRef.current) {
        const vib = launchControlState.revLevel * 0.022;
        visualGroupRef.current.position.y = Math.sin(performance.now() * 0.14) * vib;
        visualGroupRef.current.rotation.x = launchControlState.revLevel * 0.035;
      }

      if (store.viewMode === '3d') {
        const pos = body.translation();
        _camTarget.set(pos.x + 3.8, pos.y + 3.2, pos.z + 7.6);
        camera.position.lerp(_camTarget, 1 - Math.exp(-4 * dt));
        _camLook.set(pos.x, pos.y + 1.8, pos.z - 6.5);
        camera.lookAt(_camLook);
      }
      return;
    }

    if (store.gamePhase === 'launching') {
      launchControlState.autoDriveTimer -= dt;
      if (
        launchControlState.autoDriveTimer <= 0 ||
        driveInput.left ||
        driveInput.right ||
        driveInput.backward
      ) {
        launchControlState.autoDriveTimer = 0;
        store.completeLaunchSequence();
      }
    }

    const isAutoLaunching = store.gamePhase === 'launching' && launchControlState.autoDriveTimer > 0;

    const isDrivingPaused =
      !isAutoLaunching &&
      (store.viewMode === '2d' ||
        store.openDrawerId !== null ||
        store.isMapOpen);

    if (speedTrapCooldownRef.current > 0) speedTrapCooldownRef.current -= dt;
    if (finishLineCooldownRef.current > 0) finishLineCooldownRef.current -= dt;
    if (rampCooldownRef.current > 0) rampCooldownRef.current -= dt;
    if (boostPadTimerRef.current > 0) boostPadTimerRef.current -= dt;
    if (boostPadCooldownRef.current > 0) boostPadCooldownRef.current -= dt;

    const linvel = body.linvel();
    const pos = body.translation();

    // Recover only from extreme falls
    if (pos.y < -3.2 || pos.y > 20) {
      const recY = Math.max(0, getTerrainHeight(pos.x, pos.z)) + 0.72;
      body.setTranslation({ x: pos.x, y: recY, z: pos.z }, true);
      body.setLinvel({ x: linvel.x, y: 0, z: linvel.z }, true);
    }

    // Surface Detection: Bridge Deck vs F1 Overpass Flyover vs Ground / Sloped Bank / Shallow Water
    const bridgeProfile = getBridgeDeckProfile(pos.x, pos.z);
    const overpassProfile = getOverpassProfile(pos.x, pos.z);
    const terrainH = getTerrainHeight(pos.x, pos.z);

    const onBridgeTop =
      bridgeProfile !== null &&
      pos.y >= bridgeProfile.y - 0.05 &&
      terrainH < bridgeProfile.y + 0.15;

    // Crucial Underpass check: Overpass ONLY captures vehicles riding on top of its elevated ramps/deck!
    const onOverpass =
      !onBridgeTop &&
      overpassProfile !== null &&
      pos.y >= overpassProfile.y - 0.92 &&
      overpassProfile.y >= -0.02;

    const groundFloor = onBridgeTop && bridgeProfile
      ? bridgeProfile.y
      : onOverpass && overpassProfile
        ? overpassProfile.y
        : terrainH;

    const waterDepth =
      !onBridgeTop && !onOverpass && terrainH < WATER_LEVEL
        ? WATER_LEVEL - terrainH
        : 0;
    const inWater = waterDepth > 0.05 && pos.y < WATER_LEVEL + 0.56;
    const distToWater = Math.max(0, signedDistanceToWater(pos.x, pos.z));
    const surfaceType: DriveSurfaceType = onOverpass
      ? 'overpass'
      : onBridgeTop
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
    const forwardInput = isAutoLaunching ? true : isDrivingPaused ? false : driveInput.forward;
    const backwardInput = isDrivingPaused ? false : driveInput.backward;
    const leftInput = isAutoLaunching ? false : isDrivingPaused ? false : driveInput.left;
    const rightInput = isAutoLaunching ? false : isDrivingPaused ? false : driveInput.right;
    const boostInput = isAutoLaunching
      ? true
      : !isDrivingPaused &&
        (isBoostPadActive ||
          (driveInput.boost && (forwardInput || Math.abs(speedScalarRef.current) > 2)));
    const brakeInput = isAutoLaunching ? false : isDrivingPaused ? true : driveInput.brake;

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

    const waterDragScale = inWater ? 1 - Math.min(0.28, waterDepth * 0.44) : 1.0;

    const baseMaxSpeed = (store.vehicleType === 'f1' ? 28.0 : 24.5) * waterDragScale;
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
    const isAirborne = !onBridgeTop && !onOverpass && pos.y > groundFloor + 1.05;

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

    // 2. Visual suspension lean, terrain/bridge/overpass slope pitch & contact shadow
    if (visualGroupRef.current) {
      const targetRoll =
        steerRaw *
        (store.vehicleType === 'ducati' ? 0.34 : 0.08) *
        THREE.MathUtils.clamp(speedMag / 13, 0, 1);

      let terrainPitch = 0;
      if (!isAirborne) {
        if (onBridgeTop && bridgeProfile) {
          terrainPitch = Math.atan(bridgeProfile.slopeZ * newFwdZ);
        } else if (onOverpass && overpassProfile) {
          terrainPitch = Math.atan(overpassProfile.slopeX * newFwdX);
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

    // 3. Simulated Gearbox RPM + Live Pose + Layered Soundscape
    const gearbox = computeGearboxTelemetry(kmh, store.vehicleType, boostInput);

    liveVehiclePose.x = pos.x;
    liveVehiclePose.y = pos.y;
    liveVehiclePose.z = pos.z;
    liveVehiclePose.yaw = yawRef.current;
    liveVehiclePose.speedKmh = kmh;
    liveVehiclePose.vx = outVx;
    liveVehiclePose.vz = outVz;
    liveVehiclePose.rpm = gearbox.rpm;
    liveVehiclePose.gear = gearbox.gear;
    liveVehiclePose.isDrifting = brakeInput && speedMag > 4 && !inWater;
    liveVehiclePose.isBoosting = boostInput;
    liveVehiclePose.isBoostPadActive = isBoostPadActive;
    liveVehiclePose.isAirborne = isAirborne;
    liveVehiclePose.onOverpass = onOverpass;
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
      rpm: gearbox.rpm,
      gear: gearbox.gear,
      throttle: forwardInput || backwardInput,
      braking: brakingRef.current,
    });

    // 4. Multi-Camera Modes (Diorama Isometric / F1 Chase Cam / 360 Orbit Photo Cam)
    if (store.viewMode === '3d') {
      let shakeX = 0;
      let shakeY = 0;
      if (cameraBumpState.intensity > 0.005) {
        shakeX = (Math.random() - 0.5) * cameraBumpState.intensity;
        shakeY = (Math.random() - 0.5) * cameraBumpState.intensity;
        cameraBumpState.intensity *= Math.exp(-14 * dt);
      } else {
        cameraBumpState.intensity = 0;
      }

      if (introCameraState.active) {
        introCameraState.elapsed += dt;
        const rawT = Math.min(1, introCameraState.elapsed / 2.2);
        const ease = 1 - Math.pow(1 - rawT, 3);
        _camTarget.set(pos.x + 21, pos.y + 21, pos.z + 21);
        camera.position.lerpVectors(_introStartPos, _camTarget, ease);
        _camLook.lerpVectors(
          _introStartLook,
          new THREE.Vector3(pos.x, pos.y + 0.75, pos.z),
          ease,
        );
        camera.lookAt(_camLook);
        if (rawT >= 1) introCameraState.active = false;
      } else if (store.cameraMode === 'chase') {
        const chaseDist = boostInput || isBoostPadActive ? 10.6 : 9.2;
        const chaseHeight = 3.85;
        _camTarget.set(
          pos.x - newFwdX * chaseDist + shakeX,
          pos.y + chaseHeight + shakeY,
          pos.z - newFwdZ * chaseDist,
        );
        camera.position.lerp(_camTarget, 1 - Math.exp(-7.5 * dt));
        _camLook.set(
          pos.x + newFwdX * 7.5,
          pos.y + 1.3,
          pos.z + newFwdZ * 7.5,
        );
        camera.lookAt(_camLook);

        if (camera instanceof THREE.PerspectiveCamera) {
          const targetFov = 48 + Math.min(10, (kmh / 120) * 8) + (boostInput ? 4 : 0);
          if (Math.abs(camera.fov - targetFov) > 0.04) {
            camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, 1 - Math.exp(-6 * dt));
            camera.updateProjectionMatrix();
          }
        }
      } else if (store.cameraMode === 'orbit') {
        const radius = 12.5;
        const horiz = Math.cos(orbitPitchRef.current) * radius;
        const vert = Math.sin(orbitPitchRef.current) * radius;
        _camTarget.set(
          pos.x + Math.sin(orbitYawRef.current) * horiz + shakeX,
          pos.y + 1.2 + vert + shakeY,
          pos.z + Math.cos(orbitYawRef.current) * horiz,
        );
        camera.position.lerp(_camTarget, 1 - Math.exp(-8 * dt));
        _camLook.set(pos.x, pos.y + 0.9, pos.z);
        camera.lookAt(_camLook);

        if (camera instanceof THREE.PerspectiveCamera && Math.abs(camera.fov - 38) > 0.04) {
          camera.fov = THREE.MathUtils.lerp(camera.fov, 38, 1 - Math.exp(-6 * dt));
          camera.updateProjectionMatrix();
        }
      } else {
        // Diorama 30-deg isometric view
        const zoomScale = store.openDrawerId
          ? 0.78
          : isBoostPadActive
            ? 1.18
            : boostInput
              ? 1.12
              : 1.0;
        const offset = 21 * zoomScale;
        const lookShiftX = store.openDrawerId ? 2.2 : 0;

        const targetLeadX = THREE.MathUtils.clamp(outVx * 0.16, -4.2, 4.2);
        const targetLeadZ = THREE.MathUtils.clamp(outVz * 0.16, -4.2, 4.2);
        lookAheadRef.current.lerp(
          _camLook.set(targetLeadX, 0, targetLeadZ),
          1 - Math.exp(-5.0 * dt),
        );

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
            camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, 1 - Math.exp(-6 * dt));
            camera.updateProjectionMatrix();
          }
        }
      }
    }

    // 5. Speed Trap Detection at [2, 24]
    if (
      speedTrapCooldownRef.current <= 0 &&
      Math.abs(pos.x - SPEED_TRAP_COORDS[0]) < 5.2 &&
      Math.abs(pos.z - SPEED_TRAP_COORDS[1]) < 2.0 &&
      kmh > 10
    ) {
      speedTrapCooldownRef.current = 1.6;
      store.recordSpeedTrap(kmh);
      soundEngine.playUiChime();
    }

    // 5B. Live F1 Time-Trial Start/Finish & Sector Splits
    const nowMs = performance.now();
    if (
      finishLineCooldownRef.current <= 0 &&
      Math.abs(pos.x - START_FINISH_COORDS[0]) < 5.2 &&
      Math.abs(pos.z - START_FINISH_COORDS[1]) < 2.2 &&
      kmh > 8
    ) {
      finishLineCooldownRef.current = 2.6;
      const wasActive = store.lapActive;
      const wasSector3 = wasActive && store.currentSector === 3;
      const isNewBest = store.startOrCrossFinishLine(nowMs);
      if (wasSector3) {
        soundEngine.playLapRecord(isNewBest);
        if (isNewBest) {
          confettiBurstState.nonce += 1;
          confettiBurstState.x = pos.x;
          confettiBurstState.y = pos.y + 1.2;
          confettiBurstState.z = pos.z;
        }
      } else if (!wasActive) {
        soundEngine.playUiChime();
      }
    }

    if (store.lapActive) {
      for (const sg of SECTOR_GATES) {
        if (
          sg.sector === store.currentSector + 1 &&
          Math.hypot(pos.x - sg.x, pos.z - sg.z) < 5.6
        ) {
          store.recordSectorCrossing(sg.sector, nowMs);
          const status = useWorldStore.getState().lastSplitToast?.status ?? 'green';
          soundEngine.playSectorSplit(status);
          break;
        }
      }
    }

    // 5C. Championship Collectibles Pickup Detection (8 Golden Cups -> Lotus Livery Unlock)
    for (const trp of CHAMPIONSHIP_TROPHIES) {
      if (store.collectedTrophies.includes(trp.id)) continue;
      const ty = trp.hintY ?? Math.max(WATER_LEVEL, getTerrainHeight(trp.x, trp.z));
      if (
        Math.hypot(pos.x - trp.x, pos.z - trp.z) < 2.9 &&
        Math.abs(pos.y - (ty + 0.65)) < 2.4
      ) {
        const nextCount = store.collectedTrophies.length + 1;
        store.collectTrophy(trp.id);
        soundEngine.playTrophyCollect(nextCount);
        shockwaveState.nonce += 1;
        shockwaveState.x = trp.x;
        shockwaveState.z = trp.z;
        if (nextCount >= 8) {
          confettiBurstState.nonce += 1;
          confettiBurstState.x = pos.x;
          confettiBurstState.y = pos.y + 1.4;
          confettiBurstState.z = pos.z;
        }
        break;
      }
    }

    // 5D. Glowing Journey Timeline Boulevard Proximity Detection
    let activeTlIdx: number | null = null;
    for (let i = 0; i < TIMELINE_MILESTONES.length; i++) {
      const m = TIMELINE_MILESTONES[i];
      if (Math.hypot(pos.x - m.x, pos.z - m.z) < 4.5) {
        activeTlIdx = i;
        break;
      }
    }
    if (activeTlIdx !== timelineIdxRef.current) {
      timelineIdxRef.current = activeTlIdx;
      store.setActiveTimelineNode(activeTlIdx);
      if (activeTlIdx !== null) {
        soundEngine.playUiChime();
      }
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
            ? 'GP: Pit stop complete! F1 Car deployed — hit Shift for DRS!'
            : 'GP: Pit stop complete! Back on the Ducati AP 04 0802.',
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
        rpm: gearbox.rpm,
        gear: gearbox.gear,
        isBoosting: boostInput,
        isBoostPadActive,
        inWater,
        x: pos.x,
        z: pos.z,
        yaw: yawRef.current,
        nowMs,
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
