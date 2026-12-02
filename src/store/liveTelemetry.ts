import type { DriveSurfaceType } from '../engine/inputState';

export interface LiveTelemetryState {
  x: number;
  y: number;
  z: number;
  yaw: number;
  vx: number;
  vz: number;
  speedKmh: number;
  rpm: number;
  gear: number;
  boostLevel: number;
  isDrifting: boolean;
  isBoosting: boolean;
  isBoostPadActive: boolean;
  isAirborne: boolean;
  onOverpass: boolean;
  onBridge: boolean;
  inWater: boolean;
  waterDepth: number;
  distToWater: number;
  surfaceType: DriveSurfaceType;
  lapActive: boolean;
  lapStartMs: number | null;
  lapElapsedMs: number;
  revLevel: number;
  lightningFlash: number;
}

/**
 * Non-reactive 60Hz mutable telemetry buffer read by useFrame and throttled DOM HUD refs.
 * Avoids 60Hz React reconciliations & Zustand subscriber storms on Intel Iris Xe.
 */
export const liveTelemetry: LiveTelemetryState = {
  x: 16,
  y: 0.95,
  z: 82,
  yaw: 0,
  vx: 0,
  vz: 0,
  speedKmh: 0,
  rpm: 1800,
  gear: 1,
  boostLevel: 1,
  isDrifting: false,
  isBoosting: false,
  isBoostPadActive: false,
  isAirborne: false,
  onOverpass: false,
  onBridge: false,
  inWater: false,
  waterDepth: 0,
  distToWater: 50,
  surfaceType: 'asphalt',
  lapActive: false,
  lapStartMs: null,
  lapElapsedMs: 0,
  revLevel: 0,
  lightningFlash: 0,
};
