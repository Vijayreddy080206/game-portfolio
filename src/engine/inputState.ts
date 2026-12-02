export interface DriveInputState {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  boost: boolean;
  brake: boolean;
}

export type DriveSurfaceType = 'asphalt' | 'grass' | 'bridge' | 'overpass' | 'water';

export const driveInput: DriveInputState = {
  forward: false,
  backward: false,
  left: false,
  right: false,
  boost: false,
  brake: false,
};

// Kept synchronized by VehicleController for DrivingEffects & ExperienceZones compatibility
export const liveVehiclePose = {
  x: 16,
  y: 0.95,
  z: 82,
  yaw: 0,
  speedKmh: 0,
  vx: 0,
  vz: 0,
  rpm: 1800,
  gear: 1,
  isDrifting: false,
  isBoosting: false,
  isBoostPadActive: false,
  isAirborne: false,
  onOverpass: false,
  inWater: false,
  waterDepth: 0,
  distToWater: 50,
  surfaceType: 'asphalt' as DriveSurfaceType,
};

export const introCameraState = {
  active: false,
  elapsed: 0,
};

export const launchControlState = {
  revHeld: false,
  revLevel: 0,
  autoDriveTimer: 0,
};

export const shockwaveState = {
  nonce: 0,
  x: 16,
  z: 82,
  time: -10,
};

export const confettiBurstState = {
  nonce: 0,
  x: 16,
  y: 1.4,
  z: 70,
};

export const cameraBumpState = {
  intensity: 0,
};

export function clearDriveInput() {
  driveInput.forward = false;
  driveInput.backward = false;
  driveInput.left = false;
  driveInput.right = false;
  driveInput.boost = false;
  driveInput.brake = false;
}
