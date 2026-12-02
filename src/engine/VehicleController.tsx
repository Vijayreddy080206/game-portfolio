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
  DRIFT_SKIDPAD_CENTER,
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
import { liveTelemetry } from '../store/liveTelemetry';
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
import { soundEngine, stepGearbox, type GearboxStepState } from './SoundEngine';
import { VoxelDucati } from '../world/vehicles/VoxelDucati';
import { VoxelF1Car } from '../world/vehicles/VoxelF1Car';

const _quat = new THREE.Quaternion();
const _axisY = new THREE.Vector3(0, 1, 0);
const _camTarget = new THREE.Vector3();
const _camLook = new THREE.Vector3();
const _introStartPos = new THREE.Vector3(56, 48, 130);
const _introStartLook = new THREE.Vector3(16, 2, 72);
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
        if (lg.id === 'lagoon-nw-infield') return 'NW Circuit Infield Lagoon';
        if (lg.id === 'lagoon-sw-infield') return 'SW Oasis Lagoon';
        return 'Central Explorer Lagoon';
      }
    }
    return 'Turquoise River Shallows';
  }
  if (Math.abs(x - F1_OVERPASS.x) < 12 && Math.abs(z - F1_OVERPASS.z) < 10) {
    return 'F1 Overpass Underpass Tunnel';
  }
  if (Math.hypot(x - DRIFT_SKIDPAD_CENTER[0], z - DRIFT_SKIDPAD_CENTER[1]) < 16) {
    return 'F1 Drift Skidpad Arena';
  }
  if (Math.abs(x - 30) < 10 && z >= -16 && z <= 52) {
    return 'Journey Timeline Boulevard';
  }
  if (Math.hypot(x - NEURAL_MATRIX_CENTER[0], z - NEURAL_MATRIX_CENTER[1]) < 14) {
    return 'East Tech Island · Neural Matrix';
  }
  if (z > 62 && x > -2 && x < 54) return 'Pulivendula Grid · AP 04';
  if (x > 10 && x < 58 && z < -62) return 'Aravalli Campus · NIIT University';
  if (Math.abs(x + 14) < 14 && z >= -26 && z <= 76) return 'NH-44 Grand Prix Pit Straight';
  if (Math.hypot(x - BOWLING_CENTER[0], z - (BOWLING_CENTER[1] + 6)) < 18) {
    return 'SE Sanctuary Bowling & Dominoes';
  }
  if (x < -10) return 'NH-44 Grand Prix Circuit';
  if (z < -36 && x >= 50) return 'NE AI & Broadcast Ridge';
  if (z > 20 && x >= 50) return 'SE Culture Peninsula';
  return 'The Vijay Explorer Sanctuary';
}

function createVehicleShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 12, 64, 64, 60);
    grad.addColorStop(0, 'rgba(20, 18, 36, 0.55)');
    grad.addColorStop(0.6, 'rgba(20, 18, 36, 0.25)');
    grad.addColorStop(1, 'rgba(20, 18, 36, 0)');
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

  const colliderArgs = useMemo<[number, number, number, number]>(
    () =>
      vehicleType === 'f1'
        ? [0.78, 0.36, 1.38, 0.14]
        : [0.46, 0.4, 0.96, 0.14],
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
  const zoneAccumRef = useRef(0);
  const lastZoneLabelRef = useRef('');
  const prevPadSentRef = useRef<{ id: string | null; prog: number }>({ id: null, prog: 0 });
  const prevPitSentRef = useRef<number>(0);

  const gearboxStateRef = useRef<GearboxStepState>({
    gear: 1,
    rpm: 1800,
    lastShiftMs: 0,
  });

  const burstTimerRef = useRef(0);
  const prevSwapBurstNonceRef = useRef(swapBurstNonce);
  const prevResetNonceRef = useRef(useWorldStore.getState().resetNonce);
  const prevGamePhaseRef = useRef(useWorldStore.getState().gamePhase);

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
    gearboxStateRef.current.rpm = vehicleType === 'f1' ? 5500 : 1800;
  }, [vehicleType]);

  useEffect(() => {
    if (openDrawerId || isMapOpen || viewMode === '2d') {
      clearDriveInput();
    }
  }, [openDrawerId, isMapOpen, viewMode]);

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
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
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
        shockwaveState.x = liveTelemetry.x;
        shockwaveState.z = liveTelemetry.z;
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

    // Sync Thunder Rumble with Night Storm flash
    if (store.timeOfDay === 'night' && liveTelemetry.lightningFlash > 0.9) {
      soundEngine.playThunderRumble();
    }

    // Preloader -> Launching ("LIGHTS OUT AND AWAY WE GO!") through V I J A Y at [16, 67]!
    if (prevGamePhaseRef.current === 'preloader' && store.gamePhase === 'launching') {
      launchControlState.revHeld = false;
      launchControlState.autoDriveTimer = 2.05;
      yawRef.current = 0;
      _quat.setFromAxisAngle(_axisY, 0);
      body.setRotation(_quat, true);
      body.setLinvel({ x: 0, y: 0, z: -26 }, true);
      speedScalarRef.current = 26;
      confettiBurstState.nonce += 1;
      confettiBurstState.x = SPAWN_COORDS[0];
      confettiBurstState.y = 1.6;
      confettiBurstState.z = SPAWN_COORDS[2] - 12;
      shockwaveState.nonce += 1;
      shockwaveState.x = SPAWN_COORDS[0];
      shockwaveState.z = SPAWN_COORDS[2] - 8;
      soundEngine.unlock();
      soundEngine.playLightsOutGo();
      store.markDriven();
    }
    prevGamePhaseRef.current = store.gamePhase;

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

    // Preloader Rev Mode
    if (store.gamePhase === 'preloader') {
      const targetRev = launchControlState.revHeld ? 1.0 : 0.0;
      launchControlState.revLevel = THREE.MathUtils.lerp(
        launchControlState.revLevel,
        targetRev,
        launchControlState.revHeld ? 1 - Math.exp(-3.6 * dt) : 1 - Math.exp(-4.2 * dt),
      );
      liveTelemetry.revLevel = launchControlState.revLevel;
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

    const isAutoLaunching =
      store.gamePhase === 'launching' && launchControlState.autoDriveTimer > 0;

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

    if (pos.y < -3.2 || pos.y > 22) {
      const recY = Math.max(0, getTerrainHeight(pos.x, pos.z)) + 0.72;
      body.setTranslation({ x: pos.x, y: recY, z: pos.z }, true);
      body.setLinvel({ x: linvel.x, y: 0, z: linvel.z }, true);
    }

    // Surface Detection: Bridge vs Figure-8 Overpass Flyover vs Ground vs Shallow Water
    const bridgeProfile = getBridgeDeckProfile(pos.x, pos.z);
    const overpassProfile = getOverpassProfile(pos.x, pos.z);
    const terrainH = getTerrainHeight(pos.x, pos.z);

    const onBridgeTop =
      bridgeProfile !== null &&
      pos.y >= bridgeProfile.y - 0.05 &&
      terrainH < bridgeProfile.y + 0.15;

    const onOverpass =
      !onBridgeTop &&
      overpassProfile !== null &&
      pos.y >= overpassProfile.y - 0.92 &&
      overpassProfile.y >= -0.02;

    const groundFloor =
      onBridgeTop && bridgeProfile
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
          : distanceToRoad(pos.x, pos.z) <= 0.7
            ? 'asphalt'
            : 'grass';

    if (onOverpass && Math.abs(pos.x - F1_OVERPASS.x) < 12 && pos.y > 2.3) {
      store.unlockAchievement('overpass-flyer');
    }

    if (!isDrivingPaused && boostPadCooldownRef.current <= 0) {
      for (const bs of BOOST_STRIPS) {
        if (Math.hypot(pos.x - bs.x, pos.z - bs.z) < 2.8) {
          boostPadCooldownRef.current = 1.8;
          boostPadTimerRef.current = 1.6;
          soundEngine.playBoostWhoosh();
          store.triggerGpRadio('GP: Turbo boost strip hit! Maximum aero speed engaged!');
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

    // Realistic V6 Physics Units (m/s * 3.6 = exact km/h -> Ducati ~176 km/h, F1 ~220+ km/h)
    const baseMaxSpeed = (store.vehicleType === 'f1' ? 47.0 : 38.0) * waterDragScale;
    const maxSpeed = isBoostPadActive
      ? baseMaxSpeed * 1.4
      : boostInput
        ? baseMaxSpeed * 1.32
        : baseMaxSpeed;
    const accelRate =
      (store.vehicleType === 'f1' ? 32 : 26) *
      (isBoostPadActive ? 1.55 : boostInput ? 1.35 : 1) *
      (inWater ? 0.85 : 1);
    const reverseMax = 16 * waterDragScale;

    if (isBoostPadActive && fwdSpeed < maxSpeed * 0.92) {
      fwdSpeed = Math.max(fwdSpeed + accelRate * 1.3 * dt, baseMaxSpeed * 1.15);
    } else if (forwardInput) {
      fwdSpeed += accelRate * dt;
    } else if (backwardInput) {
      fwdSpeed -= accelRate * 0.85 * dt;
    } else {
      const coastRate = inWater ? 3.8 : 2.1;
      fwdSpeed *= Math.exp(-coastRate * dt);
      if (Math.abs(fwdSpeed) < 0.08) fwdSpeed = 0;
    }

    if (brakeInput) {
      fwdSpeed *= Math.exp(-4.8 * dt);
    }

    fwdSpeed = THREE.MathUtils.clamp(fwdSpeed, -reverseMax, maxSpeed);

    const speedMag = Math.abs(fwdSpeed);
    const speedFactor = THREE.MathUtils.clamp(speedMag / 6.5, 0.25, 1.0);
    const highSpeedSteerScale = 1 - Math.min(0.45, (speedMag / 60) * 0.45);
    const reverseFlip = fwdSpeed < -0.5 ? -1 : 1;
    const turnSpeed =
      (store.vehicleType === 'f1' ? 2.55 : 2.8) *
      highSpeedSteerScale *
      (brakeInput ? 1.3 : 1.0) *
      (inWater ? 0.9 : 1.0);

    if (steerRaw !== 0 && (speedMag > 0.35 || forwardInput || backwardInput)) {
      yawRef.current += steerRaw * turnSpeed * speedFactor * reverseFlip * dt;
    }

    const latGrip = brakeInput
      ? Math.exp(-3.0 * dt)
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
        if (Math.hypot(pos.x - ramp.x, pos.z - ramp.z) < 2.6 && pos.y > 0.65) {
          rampCooldownRef.current = 0.75;
          outVy = Math.max(outVy, 9.2 + speedMag * 0.16);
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
    const kmh = Math.hypot(outVx, outVz) * 3.6;
    const isAirborne = !onBridgeTop && !onOverpass && pos.y > groundFloor + 1.05;

    if (inWater && kmh > 10) {
      store.unlockAchievement('splash-zone');
      if (!wasInWaterRef.current) {
        soundEngine.playWaterSplash(Math.min(1, kmh / 80));
      }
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

    if (visualGroupRef.current) {
      const targetRoll =
        steerRaw *
        (store.vehicleType === 'ducati' ? 0.34 : 0.08) *
        THREE.MathUtils.clamp(speedMag / 16, 0, 1);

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

      const accelPitch = THREE.MathUtils.clamp(accelDelta * 0.0024, -0.09, 0.11);
      const boostPitch = boostInput ? (store.vehicleType === 'ducati' ? 0.12 : 0.04) : 0;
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
        !isAirborne && speedMag > 1 ? Math.sin(performance.now() * 0.025) * 0.018 : 0;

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
      mat.opacity = inWater ? 0.25 : Math.max(0.18, 0.58 - heightAboveGround * 0.12);
    }

    // Hysteresis Gearbox Step (ZERO rapid shifting flutter!)
    const nowMs = performance.now();
    gearboxStateRef.current = stepGearbox(
      gearboxStateRef.current.gear,
      gearboxStateRef.current.rpm,
      kmh,
      store.vehicleType,
      boostInput,
      forwardInput || backwardInput,
      dt,
      nowMs,
      gearboxStateRef.current.lastShiftMs,
    );
    const gearbox = gearboxStateRef.current;

    // Non-Reactive 60Hz Telemetry Buffer Updates (ZERO Zustand re-renders!)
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

    liveTelemetry.x = pos.x;
    liveTelemetry.y = pos.y;
    liveTelemetry.z = pos.z;
    liveTelemetry.yaw = yawRef.current;
    liveTelemetry.vx = outVx;
    liveTelemetry.vz = outVz;
    liveTelemetry.speedKmh = kmh;
    liveTelemetry.rpm = gearbox.rpm;
    liveTelemetry.gear = gearbox.gear;
    liveTelemetry.isDrifting = liveVehiclePose.isDrifting;
    liveTelemetry.isBoosting = boostInput;
    liveTelemetry.isBoostPadActive = isBoostPadActive;
    liveTelemetry.isAirborne = isAirborne;
    liveTelemetry.onOverpass = onOverpass;
    liveTelemetry.onBridge = onBridgeTop;
    liveTelemetry.inWater = inWater;
    liveTelemetry.waterDepth = waterDepth;
    liveTelemetry.distToWater = distToWater;
    liveTelemetry.surfaceType = surfaceType;
    liveTelemetry.lapActive = store.lapActive;
    liveTelemetry.lapStartMs = store.lapStartMs;
    liveTelemetry.lapElapsedMs =
      store.lapActive && store.lapStartMs !== null ? nowMs - store.lapStartMs : 0;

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

    // Multi-Camera Modes (Diorama Isometric / Smart-Duck F1 Chase Cam / 360 Orbit Cam)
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
        const insideUnderpass =
          Math.abs(pos.x - F1_OVERPASS.x) < 16 &&
          Math.abs(pos.z - F1_OVERPASS.z) < 12 &&
          pos.y < 2.2;
        const chaseDist = insideUnderpass
          ? 7.4
          : boostInput || isBoostPadActive
            ? 10.6
            : 9.2;
        const chaseHeight = insideUnderpass ? 1.85 : 3.85;
        _camTarget.set(
          pos.x - newFwdX * chaseDist + shakeX,
          pos.y + chaseHeight + shakeY,
          pos.z - newFwdZ * chaseDist,
        );
        camera.position.lerp(_camTarget, 1 - Math.exp(-8 * dt));
        _camLook.set(
          pos.x + newFwdX * 7.5,
          pos.y + (insideUnderpass ? 0.95 : 1.3),
          pos.z + newFwdZ * 7.5,
        );
        camera.lookAt(_camLook);

        if (camera instanceof THREE.PerspectiveCamera) {
          const targetFov = 48 + Math.min(12, (kmh / 200) * 10) + (boostInput ? 4 : 0);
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
        const zoomScale = store.openDrawerId
          ? 0.78
          : isBoostPadActive
            ? 1.18
            : boostInput
              ? 1.12
              : 1.0;
        const offset = 21 * zoomScale;
        const lookShiftX = store.openDrawerId ? 2.2 : 0;

        const targetLeadX = THREE.MathUtils.clamp(outVx * 0.14, -4.4, 4.4);
        const targetLeadZ = THREE.MathUtils.clamp(outVz * 0.14, -4.4, 4.4);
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

    // Speed Trap Detection at [-14, 14]
    if (
      speedTrapCooldownRef.current <= 0 &&
      Math.abs(pos.x - SPEED_TRAP_COORDS[0]) < 7.2 &&
      Math.abs(pos.z - SPEED_TRAP_COORDS[1]) < 2.2 &&
      kmh > 10
    ) {
      speedTrapCooldownRef.current = 1.6;
      store.recordSpeedTrap(kmh);
      soundEngine.playUiChime();
    }

    // Start / Finish & 3-Sector Splits
    if (
      finishLineCooldownRef.current <= 0 &&
      Math.abs(pos.x - START_FINISH_COORDS[0]) < 7.2 &&
      Math.abs(pos.z - START_FINISH_COORDS[1]) < 2.4 &&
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
          Math.hypot(pos.x - sg.x, pos.z - sg.z) < 7.0
        ) {
          store.recordSectorCrossing(sg.sector, nowMs);
          const status = useWorldStore.getState().lastSplitToast?.status ?? 'green';
          soundEngine.playSectorSplit(status);
          break;
        }
      }
    }

    // 8 Golden Championship Trophies -> Lotus Black & Gold Livery + Grand Champion Achievement
    for (const trp of CHAMPIONSHIP_TROPHIES) {
      if (store.collectedTrophies.includes(trp.id)) continue;
      const ty = trp.hintY ?? Math.max(WATER_LEVEL, getTerrainHeight(trp.x, trp.z));
      if (
        Math.hypot(pos.x - trp.x, pos.z - trp.z) < 3.0 &&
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

    // Glowing Journey Timeline Boulevard Proximity
    let activeTlIdx: number | null = null;
    for (let i = 0; i < TIMELINE_MILESTONES.length; i++) {
      const m = TIMELINE_MILESTONES[i];
      if (Math.hypot(pos.x - m.x, pos.z - m.z) < 5.0) {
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

    // Landmark Pull-Off Pads & GP Radio
    let foundPad: string | null = null;
    for (const lm of LANDMARKS) {
      const dist = Math.hypot(pos.x - lm.coords[0], pos.z - lm.coords[1]);
      if (dist < 10.5 && !greetedLandmarksRef.current.has(lm.id)) {
        greetedLandmarksRef.current.add(lm.id);
        store.triggerGpRadio(lm.gpRadioLine);
      }
      if (dist < 3.8) {
        foundPad = lm.id;
        break;
      }
      if (justClosedPadRef.current === lm.id && dist > 4.6) {
        justClosedPadRef.current = null;
      }
    }

    if (foundPad && !store.openDrawerId && !store.isMapOpen) {
      if (activePadRef.current !== foundPad) {
        activePadRef.current = foundPad;
        padProgressRef.current = 0;
      }
      if (justClosedPadRef.current !== foundPad) {
        const fillRate = kmh < 18 ? dt / 0.65 : dt / 1.5;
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

    const pitDist = Math.hypot(pos.x - PIT_SWAP_COORDS[0], pos.z - PIT_SWAP_COORDS[1]);
    if (pitDist > 4.2) {
      justSwappedOnPitRef.current = false;
    }
    if (pitDist < 3.4 && !justSwappedOnPitRef.current && !store.openDrawerId && !store.isMapOpen) {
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

    // Swap burst cubes animation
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

    // ONLY update discrete UI state on meaningful changes (ZERO 60Hz Zustand churn!)
    zoneAccumRef.current += dt;
    if (zoneAccumRef.current >= 0.25) {
      zoneAccumRef.current = 0;
      const nextZone = getZoneLabel(pos.x, pos.z, surfaceType, bridgeProfile?.bridge.name);
      if (nextZone !== lastZoneLabelRef.current) {
        lastZoneLabelRef.current = nextZone;
        store.setActiveZone(nextZone);
      }
    }

    const quantizedPad = Math.round(padProgressRef.current * 25) / 25;
    if (
      activePadRef.current !== prevPadSentRef.current.id ||
      quantizedPad !== prevPadSentRef.current.prog
    ) {
      prevPadSentRef.current = { id: activePadRef.current, prog: quantizedPad };
      store.setPadState(activePadRef.current, quantizedPad);
    }

    const quantizedPit = Math.round(pitProgressRef.current * 25) / 25;
    if (quantizedPit !== prevPitSentRef.current) {
      prevPitSentRef.current = quantizedPit;
      store.setPitSwapProgress(quantizedPit);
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
        if (isStaticObstacle && liveTelemetry.speedKmh > 14) {
          const strength = Math.min(1, liveTelemetry.speedKmh / 120);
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
