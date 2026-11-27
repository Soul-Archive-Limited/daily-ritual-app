// Plus app icons. Lune is the usual one; the others are registered with iOS in app.json
// (expo-alternate-app-icons) and only exist in builds made after they were added.
type Icons = typeof import('expo-alternate-app-icons');
let mod: Icons | null = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  mod = require('expo-alternate-app-icons') as Icons;
} catch {
  mod = null;
}

export type IconId = 'Lune' | 'Sunrise' | 'Mono' | 'Aura';

export const ICONS: { id: IconId; name: string; image: number; plus: boolean }[] = [
  { id: 'Lune', name: 'Lune', image: require('@/assets/images/icon.png'), plus: false },
  { id: 'Sunrise', name: 'Sunrise', image: require('@/assets/images/icons/icon-sunrise.png'), plus: true },
  { id: 'Mono', name: 'Mono', image: require('@/assets/images/icons/icon-mono.png'), plus: true },
  { id: 'Aura', name: 'Aura', image: require('@/assets/images/icons/icon-aura.png'), plus: true },
];

/** This build can change its icon. */
export const iconsAvailable = () => {
  try {
    return !!mod?.supportsAlternateIcons;
  } catch {
    return false;
  }
};

export function currentIcon(): IconId {
  try {
    return (mod?.getAppIconName() as IconId | null) ?? 'Lune';
  } catch {
    return 'Lune';
  }
}

/** iOS shows its own small "icon changed" alert. */
export async function setIcon(id: IconId) {
  if (!mod) return false;
  try {
    await mod.setAlternateAppIcon(id === 'Lune' ? null : (id as never));
    return true;
  } catch {
    return false;
  }
}

export async function resetIcon() {
  if (currentIcon() !== 'Lune') await setIcon('Lune');
}
