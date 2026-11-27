// keys.json → src/i18n/source.txt ("n|English"), leaving out product names and anything with no words
// to translate. Translations are written as "n|text" files in scripts/i18n/out/<lang>.txt and joined by
// scripts/i18n/join.mjs.
import { readFileSync, writeFileSync } from 'node:fs';
const root = new URL('../..', import.meta.url).pathname;
const keys = JSON.parse(readFileSync(root + 'src/i18n/keys.json', 'utf8'));
const BRAND = /^(CeraVe|La Roche-Posay|Kiehl's|Paula's Choice|The Ordinary|SkinCeuticals|COSRX|Dove|Klorane|Head & Shoulders|Nizoral|Vichy|Drunk Elephant|Supergoop|Beauty of Joseon)\b/;
const lines = [];
keys.forEach((k, i) => {
  if (BRAND.test(k)) return;
  if (!/[A-Za-z]{2,}/.test(k.replace(/\{\w+\}/g, ''))) return;
  lines.push(`${i}|${k.replace(/\n/g, '\\n')}`);
});
writeFileSync(root + 'scripts/i18n/source.txt', lines.join('\n') + '\n');
console.log(`${lines.length} to translate`);
