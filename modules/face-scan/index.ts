import { requireNativeViewManager, requireOptionalNativeModule } from 'expo-modules-core';
import type { Ref } from 'react';
import type { ViewProps } from 'react-native';

/** Head angles in degrees; yaw is positive when the face turns to the person's left. */
export type FacePose = {
  tracked: boolean;
  yaw: number;
  pitch: number;
  roll: number;
  /** Metres from the camera */
  distance: number;
  /** ARKit's ambient light estimate (about 1000 is a normal room) */
  light: number;
};

export type FaceScanHandle = {
  /** Saves the current frame as a JPEG (`outputPath` without extension). */
  capture(outputPath: string): Promise<{ uri: string; width: number; height: number }>;
  pause(): Promise<void>;
};

type NativeApi = { isSupported(): boolean };

// Optional so the app still runs in a build made before this module existed.
const Native = requireOptionalNativeModule<NativeApi>('FaceScan');

/** True on iPhones with a TrueDepth camera (Face ID) in a build that includes this module. */
export const canFaceScan = () => !!Native?.isSupported();

type Props = ViewProps & {
  /** Show a live wireframe of the face (on screen only, never in the photos) */
  mesh?: boolean;
  onPose?: (e: { nativeEvent: FacePose }) => void;
  ref?: Ref<FaceScanHandle>;
};

/** The live front camera with face tracking. Only render it when `canFaceScan()` is true. */
export const FaceScanView: React.ComponentType<Props> | null = Native
  ? (requireNativeViewManager('FaceScan') as React.ComponentType<Props>)
  : null;
