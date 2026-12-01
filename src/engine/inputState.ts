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
  y: 0.85,
  z: 56,
  yaw: 0,
  speedKmh: 0,
};

export function clearDriveInput() {
  driveInput.forward = false;
  driveInput.backward = false;
  driveInput.left = false;
  driveInput.right = false;
  driveInput.boost = false;
  driveInput.brake = false;
}
