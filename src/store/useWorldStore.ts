import { create } from 'zustand';
import {
  ACHIEVEMENTS,
  TIMELINE_MILESTONES,
  type AchievementId,
} from '../data/journeyData';

export type ViewMode = '3d' | '2d';
export type VehicleType = 'ducati' | 'f1';
export type LiveryMode = 'rosso' | 'lotus';
export type TimeOfDay = 'dawn' | 'afternoon' | 'sunset' | 'night';
export type CameraMode = 'diorama' | 'chase' | 'orbit';
export type GamePhase = 'preloader' | 'launching' | 'playing';

export interface SplitToast {
  sector: number;
  timeMs: number;
  status: 'purple' | 'green' | 'amber';
  id: number;
}

export interface AchievementToast {
  id: AchievementId;
  title: string;
  description: string;
  accentColor: string;
  toastId: number;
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

  bestSpeedKmh: number;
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
  unlockedAchievements: AchievementId[];
  achievementToast: AchievementToast | null;
  visitedTimeModes: TimeOfDay[];

  activeTimelineIndex: number | null;
  visitedTimelineIndices: number[];

  // Discrete lap/sector transitions only (60Hz elapsed time lives in liveTelemetry!)
  lapActive: boolean;
  lapStartMs: number | null;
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
  unlockAchievement: (id: AchievementId) => boolean;
  clearAchievementToast: () => void;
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

const TIME_ORDER: TimeOfDay[] = ['dawn', 'afternoon', 'sunset', 'night'];
const CAMERA_ORDER: CameraMode[] = ['diorama', 'chase', 'orbit'];

export const useWorldStore = create<WorldState>((set, get) => ({
  gamePhase: 'preloader',
  worldReady: false,
  loadProgress: 12,
  viewMode: '3d',
  vehicleType: 'ducati',
  liveryMode: 'rosso',
  lotusUnlocked: false,
  cameraMode: 'diorama',
  timeOfDay: 'afternoon',

  bestSpeedKmh: 0,
  activeZone: 'Pulivendula South · AP 04',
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
  unlockedAchievements: [],
  achievementToast: null,
  visitedTimeModes: ['afternoon'],

  activeTimelineIndex: null,
  visitedTimelineIndices: [],

  lapActive: false,
  lapStartMs: null,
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

  setLoadProgress: (loadProgress) => set({ loadProgress }),
  markWorldReady: () => set({ worldReady: true, loadProgress: 100 }),
  triggerLaunchSequence: () =>
    set((s) => ({
      gamePhase: 'launching',
      gpRadioMessage:
        'GP: LIGHTS OUT! Smash through VIJAY, go LEFT for the F1 Circuit or RIGHT onto the Journey Timeline!',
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

  toggleVehicleType: () => {
    set((s) => ({
      vehicleType: s.vehicleType === 'ducati' ? 'f1' : 'ducati',
      swapBurstNonce: s.swapBurstNonce + 1,
    }));
    get().unlockAchievement('tifosi-swap');
  },

  toggleLiveryMode: () =>
    set((s) => ({
      liveryMode:
        s.lotusUnlocked && s.liveryMode === 'rosso' ? 'lotus' : 'rosso',
      swapBurstNonce: s.swapBurstNonce + 1,
    })),

  cycleCameraMode: () =>
    set((s) => {
      const next = CAMERA_ORDER[(CAMERA_ORDER.indexOf(s.cameraMode) + 1) % CAMERA_ORDER.length];
      return { cameraMode: next };
    }),
  setCameraMode: (cameraMode) => set({ cameraMode }),

  cycleTimeOfDay: () => {
    const next = TIME_ORDER[(TIME_ORDER.indexOf(get().timeOfDay) + 1) % TIME_ORDER.length];
    get().setTimeOfDay(next);
  },

  setTimeOfDay: (timeOfDay) => {
    const s = get();
    const visited = s.visitedTimeModes.includes(timeOfDay)
      ? s.visitedTimeModes
      : [...s.visitedTimeModes, timeOfDay];
    set({ timeOfDay, visitedTimeModes: visited });
    if (visited.includes('dawn') && visited.includes('night')) {
      get().unlockAchievement('storm-chaser');
    }
  },

  toggleMapOpen: () => set((s) => ({ isMapOpen: !s.isMapOpen })),
  setMapOpen: (isMapOpen) => set({ isMapOpen }),
  setMapSnapshotUrl: (mapSnapshotUrl) => set({ mapSnapshotUrl }),

  recordSpeedTrap: (speedKmh) => {
    const rounded = Math.round(speedKmh);
    const prev = get().bestSpeedKmh;
    if (rounded > prev) {
      set((s) => ({
        bestSpeedKmh: rounded,
        gpRadioMessage: `GP: Purple Speed Trap! New Top Speed: ${rounded} KM/H!`,
        gpRadioId: s.gpRadioId + 1,
      }));
    } else {
      set((s) => ({
        gpRadioMessage: `GP: Speed Trap clocked ${rounded} KM/H (Best: ${prev} KM/H).`,
        gpRadioId: s.gpRadioId + 1,
      }));
    }
    if (rounded >= 175) {
      get().unlockAchievement('speed-demon');
    }
  },

  setActiveZone: (activeZone) => {
    if (get().activeZone !== activeZone) set({ activeZone });
  },

  setPadState: (activePadId, padProgress) => {
    const s = get();
    if (
      s.activePadId !== activePadId ||
      Math.abs(s.padProgress - padProgress) > 0.04
    ) {
      set({ activePadId, padProgress });
    }
  },

  setPitSwapProgress: (pitSwapProgress) => {
    if (
      Math.abs(get().pitSwapProgress - pitSwapProgress) > 0.04 ||
      pitSwapProgress === 0
    ) {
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

  incrementVolleyballScore: () => {
    set((s) => ({
      volleyballScore: s.volleyballScore + 1,
      gpRadioMessage: `GP: NIIT Volleyball Point! Score: ${s.volleyballScore + 1}`,
      gpRadioId: s.gpRadioId + 1,
    }));
    get().unlockAchievement('campus-ace');
  },

  collectTrophy: (idx) => {
    const s = get();
    if (s.collectedTrophies.includes(idx)) return;
    const next = [...s.collectedTrophies, idx];
    const allFound = next.length >= 8;
    set({
      collectedTrophies: next,
      lotusUnlocked: allFound || s.lotusUnlocked,
      liveryMode: allFound ? 'lotus' : s.liveryMode,
      swapBurstNonce: allFound ? s.swapBurstNonce + 1 : s.swapBurstNonce,
      gpRadioMessage: allFound
        ? 'GP: 8/8 TROPHIES COLLECTED! LOTUS BLACK & GOLD LIVERY UNLOCKED!'
        : `GP: Golden Trophy ${next.length}/8 collected!`,
      gpRadioId: s.gpRadioId + 1,
    });
    if (allFound) {
      get().unlockAchievement('grand-champion');
    }
  },

  unlockAchievement: (id) => {
    const s = get();
    if (s.unlockedAchievements.includes(id)) return false;
    const def = ACHIEVEMENTS.find((a) => a.id === id);
    if (!def) return false;
    set({
      unlockedAchievements: [...s.unlockedAchievements, id],
      achievementToast: {
        id: def.id,
        title: def.title,
        description: def.description,
        accentColor: def.accentColor,
        toastId: (s.achievementToast?.toastId ?? 0) + 1,
      },
    });
    return true;
  },

  clearAchievementToast: () => set({ achievementToast: null }),

  setActiveTimelineNode: (idx) => {
    const s = get();
    if (idx === null) {
      if (s.activeTimelineIndex !== null) set({ activeTimelineIndex: null });
      return;
    }
    const nextVisited = s.visitedTimelineIndices.includes(idx)
      ? s.visitedTimelineIndices
      : [...s.visitedTimelineIndices, idx];
    set({
      activeTimelineIndex: idx,
      visitedTimelineIndices: nextVisited,
    });
    if (nextVisited.length >= TIMELINE_MILESTONES.length) {
      get().unlockAchievement('time-traveler');
    }
  },

  startOrCrossFinishLine: (nowMs) => {
    const s = get();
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
        currentSector: 0,
        lastLapMs: lapTime,
        bestLapMs: isNewBest ? lapTime : s.bestLapMs,
        sectorTimesMs: [null, null, null],
        gpRadioMessage: isNewBest
          ? `GP: PURPLE LAP! P1 ON THE TIMING SHEETS — ${secs}s!`
          : `GP: Checkered lap completed in ${secs}s! Push for P1!`,
        gpRadioId: s.gpRadioId + 1,
      });
      get().unlockAchievement('purple-lap');
      return isNewBest;
    }

    if (!s.lapActive) {
      set({
        lapActive: true,
        lapStartMs: nowMs,
        currentSector: 0,
        sectorTimesMs: [null, null, null],
        gpRadioMessage:
          'GP: Timed F1 lap started! Cross Overpass + Sectors S1, S2 & S3!',
        gpRadioId: s.gpRadioId + 1,
      });
    }
    return false;
  },

  recordSectorCrossing: (sector, nowMs) =>
    set((s) => {
      if (!s.lapActive || s.lapStartMs === null) return s;
      if (sector !== s.currentSector + 1) return s;

      const splitTotal = nowMs - s.lapStartMs;
      const prevSum =
        sector === 1
          ? 0
          : sector === 2
            ? (s.sectorTimesMs[0] ?? 0)
            : (s.sectorTimesMs[0] ?? 0) + (s.sectorTimesMs[1] ?? 0);
      const secDelta = Math.max(400, splitTotal - prevSum);

      const nextSectorTimes: [number | null, number | null, number | null] = [
        ...s.sectorTimesMs,
      ];
      nextSectorTimes[sector - 1] = secDelta;

      const prevBest = s.bestSectorTimesMs[sector - 1];
      const nextBest: [number | null, number | null, number | null] = [
        ...s.bestSectorTimesMs,
      ];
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
