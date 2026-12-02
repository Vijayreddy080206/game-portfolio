export interface DriveInputState {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  boost: boolean;
  brake: boolean;
}

export type DriveSurfaceType = 'asphalt' | 'grass' | 'bridge' | 'water';

export const driveInput: DriveInputState = {
  forward: false,
  backward: false,
  left: false,
  right: false,
  boost: false,
  brake: false,
};

export const liveVehiclePose = {
  x: 0,
  y: 0.95,
  z: 64,
  yaw: 0,
  speedKmh: 0,
  vx: 0,
  vz: 0,
  isDrifting: false,
  isBoosting: false,
  isBoostPadActive: false,
  isAirborne: false,
  inWater: false,
  waterDepth: 0,
  distToWater: 50,
  surfaceType: 'asphalt' as DriveSurfaceType,
};

export const introCameraState = {
  active: true,
  elapsed: 0,
};

export const shockwaveState = {
  nonce: 0,
  x: 0,
  z: 64,
  time: -10,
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
