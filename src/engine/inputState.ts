export interface DriveInputState {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  boost: boolean;
  brake: boolean;
}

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
  z: 56,
  yaw: 0,
  speedKmh: 0,
  vx: 0,
  vz: 0,
  isDrifting: false,
  isBoosting: false,
  isAirborne: false,
};

export const shockwaveState = {
  nonce: 0,
  x: 0,
  z: 56,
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
