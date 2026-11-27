// Runs before anything else (see index.js): picks the language, loads its table and sets the layout
// direction, so every screen and every module-level label is in that language from the first frame.
import { File, Paths } from 'expo-file-system';
import { getLocales } from 'expo-localization';
import { I18nManager } from 'react-native';

import { LANGS, pickLang, setTranslations, type Lang } from './index';
import { TABLES } from './tables';

const prefFile = () => new File(Paths.document, 'language.txt');

/** "auto" follows the phone; otherwise a language picked in Profile. */
export function languagePref(): Lang | 'auto' {
  try {
    const f = prefFile();
    const v = f.exists ? f.textSync().trim() : '';
    return (LANGS as readonly string[]).includes(v) ? (v as Lang) : 'auto';
  } catch {
    return 'auto';
  }
}

export function saveLanguagePref(v: Lang | 'auto') {
  try {
    const f = prefFile();
    if (v === 'auto') {
      if (f.exists) f.delete();
    } else f.write(v);
  } catch {
    // Not saved: the phone's language is used.
  }
}

/** The language the app shows, given the saved choice. */
export function resolveLang(pref = languagePref()): Lang {
  return pref === 'auto' ? pickLang(getLocales()[0]?.languageCode) : pref;
}

const lang = resolveLang();
try {
  setTranslations(lang, TABLES[lang]?.() ?? {});
} catch {
  setTranslations('en', {});
}
// Arabic reads right to left. iOS applies a direction change on the next launch.
const rtl = lang === 'ar';
if (I18nManager.isRTL !== rtl) {
  I18nManager.allowRTL(rtl);
  I18nManager.forceRTL(rtl);
}
