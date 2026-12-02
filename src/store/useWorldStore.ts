import { create } from 'zustand';

export type ViewMode = '3d' | '2d';
export type VehicleType = 'ducati' | 'f1';
export type LiveryMode = 'rosso' | 'lotus';
export type TimeOfDay = 'day' | 'sunset' | 'night';
export type CameraMode = 'diorama' | 'chase' | 'orbit';
export type GamePhase = 'preloader' | 'launching' | 'playing';

export interface SplitToast {
  sector: number;
  timeMs: number;
  status: 'purple' | 'green' | 'amber';
  id: number;
}

interface WorldState {
  gamePhase: GamePhase;
  worldReady: boolean;
  loadProgress: number;
  viewMode: ViewMode;
  vehicleType: VehicleType;
  liveryMode: LiveryMode;
  lotusUnlocked: boolean;
  cameraMode: CameraMode;
  timeOfDay: TimeOfDay;
  speedKmh: number;
  bestSpeedKmh: number;
  rpm: number;
  gear: number;
  isBoosting: boolean;
  isBoostPadActive: boolean;
  inWater: boolean;
  activeZone: string;
  activePadId: string | null;
  padProgress: number;
  pitSwapProgress: number;
  openDrawerId: string | null;
  isMapOpen: boolean;
  mapSnapshotUrl: string | null;
  gpRadioMessage: string | null;
  gpRadioId: number;
  volleyballScore: number;
  collectedTrophies: number[];
  activeTimelineIndex: number | null;
  activeTimelineNonce: number;

  // Live F1 Lap Timer & Sector Splits
  lapActive: boolean;
  lapStartMs: number | null;
  lapElapsedMs: number;
  currentSector: 0 | 1 | 2 | 3;
  sectorTimesMs: [number | null, number | null, number | null];
  bestSectorTimesMs: [number | null, number | null, number | null];
  lastLapMs: number | null;
  bestLapMs: number | null;
  lastSplitToast: SplitToast | null;

  teleportTarget: [number, number, number] | null;
  resetNonce: number;
  swapBurstNonce: number;
  audioMuted: boolean;
  musicEnabled: boolean;
  sfxEnabled: boolean;
  hasDriven: boolean;
  discoveredIds: string[];
  vehicleMapPos: [number, number];
  vehicleMapYaw: number;

  setLoadProgress: (p: number) => void;
  markWorldReady: () => void;
  triggerLaunchSequence: () => void;
  completeLaunchSequence: () => void;
  skipPreloaderTo2D: () => void;
  setViewMode: (mode: ViewMode) => void;
  setVehicleType: (type: VehicleType) => void;
  toggleVehicleType: () => void;
  toggleLiveryMode: () => void;
  cycleCameraMode: () => void;
  setCameraMode: (mode: CameraMode) => void;
  cycleTimeOfDay: () => void;
  setTimeOfDay: (tod: TimeOfDay) => void;
  toggleMapOpen: () => void;
  setMapOpen: (open: boolean) => void;
  setMapSnapshotUrl: (url: string | null) => void;
  setTelemetry: (payload: {
    speedKmh: number;
    rpm: number;
    gear: number;
    isBoosting: boolean;
    isBoostPadActive: boolean;
    inWater: boolean;
    x: number;
    z: number;
    yaw: number;
    nowMs: number;
  }) => void;
  recordSpeedTrap: (speedKmh: number) => void;
  setActiveZone: (zone: string) => void;
  setPadState: (padId: string | null, progress: number) => void;
  setPitSwapProgress: (progress: number) => void;
  openDrawer: (id: string) => void;
  closeDrawer: () => void;
  triggerGpRadio: (message: string) => void;
  clearGpRadio: () => void;
  incrementVolleyballScore: () => void;
  collectTrophy: (idx: number) => void;
  setActiveTimelineNode: (idx: number | null) => void;
  startOrCrossFinishLine: (nowMs: number) => boolean;
  recordSectorCrossing: (sector: 1 | 2 | 3, nowMs: number) => void;
  clearSplitToast: () => void;
  requestTeleport: (coords: [number, number, number]) => void;
  clearTeleport: () => void;
  triggerReset: () => void;
  triggerSwapBurst: () => void;
  toggleAudioMuted: () => void;
  toggleMusicEnabled: () => void;
  toggleSfxEnabled: () => void;
  markDriven: () => void;
}

export const useWorldStore = create<WorldState>((set, get) => ({
  gamePhase: 'preloader',
  worldReady: false,
  loadProgress: 12,
  viewMode: '3d',
  vehicleType: 'ducati',
  liveryMode: 'rosso',
  lotusUnlocked: false,
  cameraMode: 'diorama',
  timeOfDay: 'day',
  speedKmh: 0,
  bestSpeedKmh: 0,
  rpm: 1900,
  gear: 1,
  isBoosting: false,
  isBoostPadActive: false,
  inWater: false,
  activeZone: 'Pulivendula Grid · AP 04',
  activePadId: null,
  padProgress: 0,
  pitSwapProgress: 0,
  openDrawerId: null,
  isMapOpen: false,
  mapSnapshotUrl: null,
  gpRadioMessage: null,
  gpRadioId: 0,
  volleyballScore: 0,
  collectedTrophies: [],
  activeTimelineIndex: null,
  activeTimelineNonce: 0,

  lapActive: false,
  lapStartMs: null,
  lapElapsedMs: 0,
  currentSector: 0,
  sectorTimesMs: [null, null, null],
  bestSectorTimesMs: [null, null, null],
  lastLapMs: null,
  bestLapMs: null,
  lastSplitToast: null,

  teleportTarget: null,
  resetNonce: 0,
  swapBurstNonce: 0,
  audioMuted: false,
  musicEnabled: true,
  sfxEnabled: true,
  hasDriven: false,
  discoveredIds: [],
  vehicleMapPos: [2, 70],
  vehicleMapYaw: 0,

  setLoadProgress: (loadProgress) => set({ loadProgress }),
  markWorldReady: () =>
    set({
      worldReady: true,
      loadProgress: 100,
    }),
  triggerLaunchSequence: () =>
    set((s) => ({
      gamePhase: 'launching',
      gpRadioMessage: 'GP: LIGHTS OUT AND AWAY WE GO! Smash through VIJAY and hit the F1 Overpass!',
      gpRadioId: s.gpRadioId + 1,
    })),
  completeLaunchSequence: () =>
    set((s) => (s.gamePhase === 'launching' ? { gamePhase: 'playing' } : s)),
  skipPreloaderTo2D: () =>
    set({
      gamePhase: 'playing',
      viewMode: '2d',
      isMapOpen: false,
    }),

  setViewMode: (viewMode) => set({ viewMode, isMapOpen: false }),
  setVehicleType: (vehicleType) => set({ vehicleType }),
  toggleVehicleType: () =>
    set((s) => ({
      vehicleType: s.vehicleType === 'ducati' ? 'f1' : 'ducati',
      swapBurstNonce: s.swapBurstNonce + 1,
    })),
  toggleLiveryMode: () =>
    set((s) => {
      if (!s.lotusUnlocked) return s;
      const next = s.liveryMode === 'rosso' ? 'lotus' : 'rosso';
      return {
        liveryMode: next,
        swapBurstNonce: s.swapBurstNonce + 1,
        gpRadioMessage:
          next === 'lotus'
            ? 'GP: Lotus Black & Gold Championship Livery equipped!'
            : 'GP: Switched back to Scuderia Rosso Corsa livery.',
        gpRadioId: s.gpRadioId + 1,
      };
    }),
  cycleCameraMode: () =>
    set((s) => {
      const next: CameraMode =
        s.cameraMode === 'diorama'
          ? 'chase'
          : s.cameraMode === 'chase'
            ? 'orbit'
            : 'diorama';
      const label =
        next === 'diorama'
          ? 'Diorama Isometric'
          : next === 'chase'
            ? 'F1 Chase Cam'
            : '360° Orbit Photo Cam (Drag mouse)';
      return {
        cameraMode: next,
        gpRadioMessage: `CAM: ${label}`,
        gpRadioId: s.gpRadioId + 1,
      };
    }),
  setCameraMode: (cameraMode) => set({ cameraMode }),
  cycleTimeOfDay: () =>
    set((s) => ({
      timeOfDay:
        s.timeOfDay === 'day'
          ? 'sunset'
          : s.timeOfDay === 'sunset'
            ? 'night'
            : 'day',
    })),
  setTimeOfDay: (timeOfDay) => set({ timeOfDay }),
  toggleMapOpen: () => set((s) => ({ isMapOpen: !s.isMapOpen })),
  setMapOpen: (isMapOpen) => set({ isMapOpen }),
  setMapSnapshotUrl: (mapSnapshotUrl) => set({ mapSnapshotUrl }),

  setTelemetry: ({
    speedKmh,
    rpm,
    gear,
    isBoosting,
    isBoostPadActive,
    inWater,
    x,
    z,
    yaw,
    nowMs,
  }) => {
    const state = get();
    const rounded = Math.round(speedKmh);
    const roundedRpm = Math.round(rpm / 50) * 50;
    const elapsed =
      state.lapActive && state.lapStartMs !== null ? nowMs - state.lapStartMs : state.lapElapsedMs;

    const dx = Math.abs(x - state.vehicleMapPos[0]);
    const dz = Math.abs(z - state.vehicleMapPos[1]);
    const dyaw = Math.abs(yaw - state.vehicleMapYaw);
    if (
      rounded !== state.speedKmh ||
      roundedRpm !== state.rpm ||
      gear !== state.gear ||
      isBoosting !== state.isBoosting ||
      isBoostPadActive !== state.isBoostPadActive ||
      inWater !== state.inWater ||
      state.lapActive ||
      dx > 0.25 ||
      dz > 0.25 ||
      dyaw > 0.05
    ) {
      set({
        speedKmh: rounded,
        rpm: roundedRpm,
        gear,
        isBoosting,
        isBoostPadActive,
        inWater,
        lapElapsedMs: elapsed,
        vehicleMapPos: [x, z],
        vehicleMapYaw: yaw,
      });
    }
  },

  recordSpeedTrap: (speedKmh) => {
    const rounded = Math.round(speedKmh);
    const prev = get().bestSpeedKmh;
    if (rounded > prev) {
      set({
        bestSpeedKmh: rounded,
        gpRadioMessage: `GP: Purple Speed Trap! New Top Speed: ${rounded} KM/H!`,
        gpRadioId: get().gpRadioId + 1,
      });
    } else {
      set({
        gpRadioMessage: `GP: Speed Trap clocked ${rounded} KM/H (Best: ${prev} KM/H).`,
        gpRadioId: get().gpRadioId + 1,
      });
    }
  },

  setActiveZone: (activeZone) => {
    if (get().activeZone !== activeZone) {
      set({ activeZone });
    }
  },

  setPadState: (activePadId, padProgress) => {
    const s = get();
    if (
      s.activePadId !== activePadId ||
      Math.abs(s.padProgress - padProgress) > 0.03
    ) {
      set({ activePadId, padProgress });
    }
  },

  setPitSwapProgress: (pitSwapProgress) => {
    if (Math.abs(get().pitSwapProgress - pitSwapProgress) > 0.03 || pitSwapProgress === 0) {
      set({ pitSwapProgress });
    }
  },

  openDrawer: (id) =>
    set((s) => ({
      openDrawerId: id,
      isMapOpen: false,
      discoveredIds: s.discoveredIds.includes(id)
        ? s.discoveredIds
        : [...s.discoveredIds, id],
    })),

  closeDrawer: () => set({ openDrawerId: null }),

  triggerGpRadio: (message) =>
    set((s) => ({
      gpRadioMessage: message,
      gpRadioId: s.gpRadioId + 1,
    })),

  clearGpRadio: () => set({ gpRadioMessage: null }),

  incrementVolleyballScore: () =>
    set((s) => ({
      volleyballScore: s.volleyballScore + 1,
      gpRadioMessage: `GP: NIIT Volleyball Point! Score: ${s.volleyballScore + 1}`,
      gpRadioId: s.gpRadioId + 1,
    })),

  collectTrophy: (idx) =>
    set((s) => {
      if (s.collectedTrophies.includes(idx)) return s;
      const next = [...s.collectedTrophies, idx];
      const allFound = next.length >= 8;
      return {
        collectedTrophies: next,
        lotusUnlocked: allFound || s.lotusUnlocked,
        liveryMode: allFound ? 'lotus' : s.liveryMode,
        swapBurstNonce: allFound ? s.swapBurstNonce + 1 : s.swapBurstNonce,
        gpRadioMessage: allFound
          ? 'GP: CHAMPIONSHIP 8/8 TROPHIES! LOTUS BLACK & GOLD LIVERY UNLOCKED!'
          : `GP: Trophy ${next.length}/8 collected! Find all 8 to unlock Lotus Black & Gold!`,
        gpRadioId: s.gpRadioId + 1,
      };
    }),

  setActiveTimelineNode: (idx) =>
    set((s) => ({
      activeTimelineIndex: idx,
      activeTimelineNonce: idx !== null ? s.activeTimelineNonce + 1 : s.activeTimelineNonce,
    })),

  startOrCrossFinishLine: (nowMs) => {
    const s = get();
    // Complete lap only if all 3 sectors were passed and lap took >= 6 seconds
    if (
      s.lapActive &&
      s.lapStartMs !== null &&
      s.currentSector === 3 &&
      nowMs - s.lapStartMs > 6000
    ) {
      const lapTime = nowMs - s.lapStartMs;
      const isNewBest = s.bestLapMs === null || lapTime < s.bestLapMs;
      const secs = (lapTime / 1000).toFixed(2);
      set({
        lapStartMs: nowMs,
        lapElapsedMs: 0,
        currentSector: 0,
        lastLapMs: lapTime,
        bestLapMs: isNewBest ? lapTime : s.bestLapMs,
        sectorTimesMs: [null, null, null],
        gpRadioMessage: isNewBest
          ? `GP: PURPLE LAP! P1 ON THE TIMING SHEETS — ${secs}s!`
          : `GP: Checkered lap completed in ${secs}s! Push for P1!`,
        gpRadioId: s.gpRadioId + 1,
      });
      return isNewBest;
    }

    if (!s.lapActive) {
      set({
        lapActive: true,
        lapStartMs: nowMs,
        lapElapsedMs: 0,
        currentSector: 0,
        sectorTimesMs: [null, null, null],
        gpRadioMessage: 'GP: Flying lap started! Hit Sector 1, 2 & 3 gates on the West F1 Circuit!',
        gpRadioId: s.gpRadioId + 1,
      });
    }
    return false;
  },

  recordSectorCrossing: (sector, nowMs) =>
    set((s) => {
      if (!s.lapActive || s.lapStartMs === null) return s;
      // Enforce forward order: Sector 1 (after 0), Sector 2 (after 1), Sector 3 (after 2)
      if (sector !== s.currentSector + 1) return s;

      const splitTotal = nowMs - s.lapStartMs;
      const prevSum =
        sector === 1
          ? 0
          : sector === 2
            ? s.sectorTimesMs[0] ?? 0
            : (s.sectorTimesMs[0] ?? 0) + (s.sectorTimesMs[1] ?? 0);
      const secDelta = Math.max(400, splitTotal - prevSum);

      const nextSectorTimes: [number | null, number | null, number | null] = [...s.sectorTimesMs];
      nextSectorTimes[sector - 1] = secDelta;

      const prevBest = s.bestSectorTimesMs[sector - 1];
      const nextBest: [number | null, number | null, number | null] = [...s.bestSectorTimesMs];
      let status: 'purple' | 'green' | 'amber' = 'green';
      if (prevBest === null || secDelta < prevBest) {
        nextBest[sector - 1] = secDelta;
        status = 'purple';
      } else if (secDelta > prevBest * 1.15) {
        status = 'amber';
      }

      return {
        currentSector: sector,
        sectorTimesMs: nextSectorTimes,
        bestSectorTimesMs: nextBest,
        lastSplitToast: {
          sector,
          timeMs: secDelta,
          status,
          id: (s.lastSplitToast?.id ?? 0) + 1,
        },
        gpRadioMessage:
          status === 'purple'
            ? `GP: PURPLE SECTOR ${sector}! ${(secDelta / 1000).toFixed(2)}s!`
            : `GP: Sector ${sector}: ${(secDelta / 1000).toFixed(2)}s`,
        gpRadioId: s.gpRadioId + 1,
      };
    }),

  clearSplitToast: () => set({ lastSplitToast: null }),

  requestTeleport: (teleportTarget) => set({ teleportTarget, isMapOpen: false }),
  clearTeleport: () => set({ teleportTarget: null }),
  triggerReset: () =>
    set((s) => ({
      resetNonce: s.resetNonce + 1,
      isMapOpen: false,
      lapActive: false,
      lapStartMs: null,
      lapElapsedMs: 0,
      currentSector: 0,
    })),
  triggerSwapBurst: () => set((s) => ({ swapBurstNonce: s.swapBurstNonce + 1 })),
  toggleAudioMuted: () => set((s) => ({ audioMuted: !s.audioMuted })),
  toggleMusicEnabled: () => set((s) => ({ musicEnabled: !s.musicEnabled })),
  toggleSfxEnabled: () => set((s) => ({ sfxEnabled: !s.sfxEnabled })),
  markDriven: () => {
    if (!get().hasDriven) set({ hasDriven: true });
  },
}));
