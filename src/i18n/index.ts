// Translations. English is the source text: t('Good morning') looks the sentence up in the current
// language's table and falls back to English. Values in {braces} are filled in after translating, and a
// value that is itself known text (a step name like "Face wash") is translated too.
// Pure on purpose: the app, the website and the tests all use it.

export const LANGS = ['en', 'es', 'fr', 'de', 'pt', 'hi', 'ja', 'zh', 'ko', 'ar', 'pl'] as const;
export type Lang = (typeof LANGS)[number];

/** Each language in its own words, for the picker. */
export const LANG_NAME: Record<Lang, string> = {
  en: 'English',
  es: 'Español',
  fr: 'Français',
  de: 'Deutsch',
  pt: 'Português',
  hi: 'हिन्दी',
  ja: '日本語',
  zh: '简体中文',
  ko: '한국어',
  ar: 'العربية',
  pl: 'Polski',
};

let table: Record<string, string> = {};
let current: Lang = 'en';

export function setTranslations(lang: Lang, entries: Record<string, string>) {
  current = lang;
  table = entries;
}

export const lang = () => current;
export const isRTL = () => current === 'ar';
/** BCP 47 tag for dates and numbers in the current language. */
export const locale = () => (current === 'zh' ? 'zh-Hans' : current === 'pt' ? 'pt-BR' : current === 'en' ? 'en-GB' : current);

/** The best supported language for a device language code ("es", "zh", …). */
export function pickLang(code?: string | null): Lang {
  const c = (code ?? '').toLowerCase().slice(0, 2);
  return (LANGS as readonly string[]).includes(c) ? (c as Lang) : 'en';
}

export function t(s: string, vars?: Record<string, string | number | null | undefined>): string {
  const out = table[s] ?? s;
  if (!vars) return out;
  return out.replace(/\{(\w+)\}/g, (m, k: string) => {
    if (!(k in vars)) return m;
    const v = vars[k];
    if (v == null) return '';
    return typeof v === 'string' ? (table[v] ?? v) : String(v);
  });
}

/** The same as t(), under a name that never clashes with local variables called `t`. */
export const tr = t;

let pad = false;
/** Set once at launch on iPad (this module stays free of React Native, for the website and tests). */
export const setDeviceIsPad = (v: boolean) => {
  pad = v;
};
/**
 * Text that says "this iPhone" reads "this iPad" on an iPad (in every language, since both are names).
 * Only for lines about the device in your hand, not ones that mean an iPhone specifically.
 */
export const onDevice = (s: string) => (pad ? s.replace(/iPhone/g, 'iPad') : s);

/**
 * CLDR plural category. Arabic and Polish are spelled out here because the phone's JavaScript engine
 * (Hermes) has no Intl.PluralRules; other languages use it when it exists, else one/other.
 */
export function pluralForm(l: Lang, n: number): string {
  const whole = Number.isInteger(n);
  const m10 = n % 10;
  const m100 = n % 100;
  if (l === 'ar') {
    if (n === 0) return 'zero';
    if (n === 1) return 'one';
    if (n === 2) return 'two';
    if (whole && m100 >= 3 && m100 <= 10) return 'few';
    if (whole && m100 >= 11 && m100 <= 99) return 'many';
    return 'other';
  }
  if (l === 'pl') {
    if (n === 1) return 'one';
    if (!whole) return 'other';
    if (m10 >= 2 && m10 <= 4 && !(m100 >= 12 && m100 <= 14)) return 'few';
    return 'many';
  }
  try {
    return new Intl.PluralRules(l === 'zh' ? 'zh-Hans' : l === 'pt' ? 'pt-BR' : l).select(n);
  } catch {
    return n === 1 ? 'one' : 'other';
  }
}

/**
 * A counted phrase: tn(3, '{n} step', '{n} steps') → "3 steps", in the current language. Languages with
 * more plural forms (Polish, Arabic) add entries such as "{n} steps|few" to their table.
 */
export function tn(n: number, one: string, other: string, vars?: Record<string, string | number | null | undefined>): string {
  const form = pluralForm(current, n);
  const base = form === 'one' ? one : other;
  const special = form !== 'one' && form !== 'other' ? `${other}|${form}` : null;
  const key = special && special in table ? special : base;
  return t(key, { n, ...vars });
}
