import { requireOptionalNativeModule } from 'expo-modules-core';

/** What the phone measured in one face photo. Each value is 0–100; see SkinReadModule.swift. */
export type RawRead = {
  face: boolean;
  /** Mean redness of cheeks and chin */
  redness: number;
  /** How even the skin tone is (100 = very even) */
  evenness: number;
  /** Share of small dark or red marks on the cheeks */
  spots: number;
  /** Share of shiny highlights on forehead, nose and cheeks */
  shine: number;
  /** How much darker under the eyes is than the cheeks */
  circles: number;
  /** Mean lightness of the face: very low or high means the light is off */
  light: number;
};

type Native = { readAsync(uri: string): Promise<RawRead> };

// Optional so the app still runs in a build made before this module existed.
const Native = requireOptionalNativeModule<Native>('SkinRead');

export const canReadSkin = () => !!Native;

export async function readSkinPhoto(uri: string): Promise<RawRead | null> {
  if (!Native) return null;
  return Native.readAsync(uri);
}
