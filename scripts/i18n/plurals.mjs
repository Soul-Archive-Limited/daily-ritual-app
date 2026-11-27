// Extra plural forms for languages with more than two (keys "<other>|few", "|many", "|two", "|zero").
//   node scripts/i18n/plurals.mjs <lang> <file.json>   (JSON object of key → text, merged into the table)
import { readFileSync, writeFileSync } from 'node:fs';
const root = new URL('../..', import.meta.url).pathname;
const [l, file] = process.argv.slice(2);
const path = `${root}src/i18n/locales/${l}.json`;
const table = JSON.parse(readFileSync(path, 'utf8'));
const extra = JSON.parse(readFileSync(file, 'utf8'));
const ph = (s) => (s.match(/\{\w+\}/g) ?? []).sort().join();
let bad = 0;
for (const [k, v] of Object.entries(extra)) {
  const base = k.split('|')[0];
  // The Arabic dual ("|two") names the count in the word itself ("يومان"), so {n} may be left out there.
  const need = k.endsWith('|two') ? ph(base).split(',').filter((x) => x !== '{n}').join() : ph(base);
  if (need !== ph(v).split(',').filter((x) => !k.endsWith('|two') || x !== '{n}').join()) {
    console.log(`placeholders differ: ${k} → ${v}`);
    bad++;
    continue;
  }
  table[k] = v;
}
writeFileSync(path, JSON.stringify(table, null, 1) + '\n');
console.log(`${l}: ${Object.keys(extra).length - bad} plural forms added`);
process.exit(bad ? 1 : 0);
