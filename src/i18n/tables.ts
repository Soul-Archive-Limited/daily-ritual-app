// Each language's table, loaded only when that language is used.
import type { Lang } from './index';

export const TABLES: Partial<Record<Lang, () => Record<string, string>>> = {
  es: () => require('./locales/es.json'),
  fr: () => require('./locales/fr.json'),
  de: () => require('./locales/de.json'),
  pt: () => require('./locales/pt.json'),
  hi: () => require('./locales/hi.json'),
  ja: () => require('./locales/ja.json'),
  zh: () => require('./locales/zh.json'),
  ko: () => require('./locales/ko.json'),
  ar: () => require('./locales/ar.json'),
  pl: () => require('./locales/pl.json'),
};
