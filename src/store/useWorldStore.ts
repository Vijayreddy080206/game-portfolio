import { create } from 'zustand';

export type ViewMode = '3d' | '2d';
export type VehicleType = 'ducati' | 'f1';
export type TimeOfDay = 'day' | 'sunset' | 'night';

interface WorldState {
  viewMode: ViewMode;
  vehicleType: VehicleType;
  timeOfDay: TimeOfDay;
  speedKmh: number;
  bestSpeedKmh: number;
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

  setViewMode: (mode: ViewMode) => void;
  setVehicleType: (type: VehicleType) => void;
  toggleVehicleType: () => void;
  cycleTimeOfDay: () => void;
  setTimeOfDay: (tod: TimeOfDay) => void;
  toggleMapOpen: () => void;
  setMapOpen: (open: boolean) => void;
  setMapSnapshotUrl: (url: string | null) => void;
  setTelemetry: (payload: {
    speedKmh: number;
    isBoosting: boolean;
    isBoostPadActive: boolean;
    inWater: boolean;
    x: number;
    z: number;
    yaw: number;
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
  viewMode: '3d',
  vehicleType: 'ducati',
  timeOfDay: 'day',
  speedKmh: 0,
  bestSpeedKmh: 0,
  isBoosting: false,
  isBoostPadActive: false,
  inWater: false,
  activeZone: 'Pulivendula South · AP 04',
  activePadId: null,
  padProgress: 0,
  pitSwapProgress: 0,
  openDrawerId: null,
  isMapOpen: false,
  mapSnapshotUrl: null,
  gpRadioMessage: 'GP: Welcome to NH-44 Island, Vijay! Cross the grand bridges, splash through lagoons, or press [M] for 3D Map.',
  gpRadioId: 1,
  volleyballScore: 0,
  teleportTarget: null,
  resetNonce: 0,
  swapBurstNonce: 0,
  audioMuted: false,
  musicEnabled: true,
  sfxEnabled: true,
  hasDriven: false,
  discoveredIds: [],
  vehicleMapPos: [0, 64],
  vehicleMapYaw: 0,

  setViewMode: (viewMode) => set({ viewMode, isMapOpen: false }),
  setVehicleType: (vehicleType) => set({ vehicleType }),
  toggleVehicleType: () =>
    set((s) => ({
      vehicleType: s.vehicleType === 'ducati' ? 'f1' : 'ducati',
      swapBurstNonce: s.swapBurstNonce + 1,
    })),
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

  setTelemetry: ({ speedKmh, isBoosting, isBoostPadActive, inWater, x, z, yaw }) => {
    const state = get();
    const rounded = Math.round(speedKmh);
    const dx = Math.abs(x - state.vehicleMapPos[0]);
    const dz = Math.abs(z - state.vehicleMapPos[1]);
    const dyaw = Math.abs(yaw - state.vehicleMapYaw);
    if (
      rounded !== state.speedKmh ||
      isBoosting !== state.isBoosting ||
      isBoostPadActive !== state.isBoostPadActive ||
      inWater !== state.inWater ||
      dx > 0.25 ||
      dz > 0.25 ||
      dyaw > 0.05
    ) {
      set({
        speedKmh: rounded,
        isBoosting,
        isBoostPadActive,
        inWater,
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
        gpRadioMessage: `GP: Purple sector! New Speed Trap record: ${rounded} KM/H!`,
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

  requestTeleport: (teleportTarget) => set({ teleportTarget, isMapOpen: false }),
  clearTeleport: () => set({ teleportTarget: null }),
  triggerReset: () => set((s) => ({ resetNonce: s.resetNonce + 1, isMapOpen: false })),
  triggerSwapBurst: () => set((s) => ({ swapBurstNonce: s.swapBurstNonce + 1 })),
  toggleAudioMuted: () => set((s) => ({ audioMuted: !s.audioMuted })),
  toggleMusicEnabled: () => set((s) => ({ musicEnabled: !s.musicEnabled })),
  toggleSfxEnabled: () => set((s) => ({ sfxEnabled: !s.sfxEnabled })),
  markDriven: () => {
    if (!get().hasDriven) set({ hasDriven: true });
  },
}));
