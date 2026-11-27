// One-off codemod: wraps user-facing English in t() so it can be translated.
//   node scripts/i18n/wrap.mjs [--dry] file...
// JSX: text nodes (merged with simple values into one sentence: "{n} steps left"), whitelisted string
// props, and sentence-like strings in JSX expressions. Logic files: only object values under text-like
// keys. Edits are applied by position, so formatting stays as it was.
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { parse } = require('@babel/parser');
const traverse = require('@babel/traverse').default;

const dry = process.argv.includes('--dry');
const files = process.argv.slice(2).filter((f) => !f.startsWith('--'));

const ATTRS = new Set([
  'label', 'title', 'text', 'placeholder', 'accessibilityLabel', 'accessibilityHint', 'hint', 'sub', 'description',
  'message', 'caption', 'heading', 'subtitle', 'action', 'ask', 'emptyText', 'confirm', 'cancel', 'done', 'question',
  'summary', 'eyebrow', 'unit', 'note', 'detail', 'empty', 'sublabel', 'help', 'info', 'tip', 'line', 'prompt', 'cta',
]);
const TEXT_KEYS = new Set([
  'text', 'title', 'body', 'label', 'note', 'done', 'reply', 'sub', 'hint', 'why', 'line', 'before', 'after', 'em',
  'desc', 'description', 'message', 'tip', 'ask', 'cta', 'name_ui', 'heading', 'question', 'answer', 'detail', 'unit_ui',
]);
const SKIP_KEYS = new Set([
  'name', 'key', 'id', 'slot', 'on', 'type', 'product', 'examples', 'match', 'icon', 'color', 'tone', 'kind', 'mood',
  'pathname', 'href', 'url', 'uri', 'fontFamily', 'testID', 'nativeID', 'accessibilityRole', 'role', 'variant',
  'presentation', 'animation', 'format', 'weekday', 'month', 'day', 'year', 'hour', 'minute', 'style', 'tz', 'lang',
  'boxShadow', 'd', 'fill', 'stroke', 'shadowColor', 'backgroundColor', 'borderColor', 'tube', 'pump', 'bottle', 'jar', 'stick', 'spray', 'bar', 'tub',
]);
const DENY_CALLS = new Set([
  'includes', 'startsWith', 'endsWith', 'indexOf', 'lastIndexOf', 'test', 'match', 'matchAll', 'replace', 'replaceAll',
  'split', 'has', 'get', 'set', 'delete', 'getKv', 'setKv', 'getItem', 'setItem', 'removeItem', 'require', 'fetch',
  'RegExp', 'navigate', 'push', 'replace', 'canGoBack', 'getAllAsync', 'getFirstAsync', 'runAsync', 'execAsync',
  'prepare', 'addListener', 'removeEventListener', 'addEventListener', 'emit', 'log', 'warn', 'error', 'info',
  'Error', 'TypeError', 't', 'tn', 'tr', 'locale', 'localeCompare', 'toLocaleDateString', 'toLocaleTimeString', 'toLocaleString',
  'Intl', 'DateTimeFormat', 'NumberFormat', 'selectionAsync', 'openURL', 'openBrowserAsync', 'useLocalSearchParams',
  'createWidget', 'requireNativeModule', 'requireOptionalNativeModule', 'requireNativeViewManager', 'withTiming',
  'join', 'concat', 'padStart', 'padEnd', 'localStorage',
]);

const letters = /[A-Za-z]/;
/** Looks like words a person reads (not an id, path, icon, colour, key or code). */
function isText(s, jsx) {
  const v = s.trim();
  if (v.length < 2 || !letters.test(v)) return false;
  if (/^(https?:|mailto:|\/|#|\.|@|\{)/.test(v) || v.includes('://')) return false;
  // Styles, SVG paths, ids and file names.
  if (/^(-?\d+(\.\d+)? -?\d+px|M\s?[\d{-]|url\(|own:|rgba?\(|daily-ritual-backup)/.test(v)) return false;
  if (!/\s/.test(v)) {
    if (/[_./:]/.test(v)) return false;
    // A single word: only in JSX, and only capitalised words ("Skip", "Morning").
    return jsx && /^[A-Z][a-z’'\-]+[.!?…]?$/.test(v);
  }
  if (/^[a-z0-9_.\-/:]+( [a-z0-9_.\-/:]+)*$/.test(v) && !jsx) return false;
  return true;
}

const q = (s) => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n')}'`;

function calleeName(node) {
  const c = node.callee;
  if (!c) return '';
  if (c.type === 'Identifier') return c.name;
  if (c.type === 'MemberExpression' && !c.computed) return c.property.name;
  return '';
}

/** Placeholder name for an expression inside a sentence. */
function varName(expr, src, used) {
  let base = 'v';
  if (expr.type === 'Identifier') base = expr.name;
  else if (expr.type === 'MemberExpression' && !expr.computed) base = expr.property.name;
  else if (expr.type === 'CallExpression') base = calleeName(expr) || 'v';
  base = base.replace(/[^A-Za-z0-9]/g, '') || 'v';
  if (/^(toFixed|round|String|Number|fmt|format|join|toLocaleDateString|toLowerCase|toUpperCase|trim)$/.test(base)) {
    const inner = expr.type === 'CallExpression' ? expr.callee.object ?? expr.arguments[0] : null;
    base = inner ? varName(inner, src, new Set()) : 'v';
  }
  let name = base;
  for (let i = 2; used.has(name); i++) name = `${base}${i}`;
  used.add(name);
  return name;
}

/** A sentence from template quasis and expressions: { key, vars: "{ a, b: x.y }" }. */
function sentence(parts, src) {
  const used = new Set();
  let key = '';
  const vars = [];
  for (const p of parts) {
    if (typeof p === 'string') key += p;
    else {
      const name = varName(p, src, used);
      key += `{${name}}`;
      const code = src.slice(p.start, p.end);
      vars.push(code === name ? name : `${name}: ${code}`);
    }
  }
  return { key: key.replace(/\s+/g, ' '), vars: vars.length ? `{ ${vars.join(', ')} }` : '' };
}

/** Expressions that can sit inside a translated sentence (values, not elements). */
function inlineValue(e) {
  switch (e.type) {
    case 'Identifier':
      return !/^(children|icon|node|el|element|content|art|pic|ring|bars|header|footer|right|left|badge|extra)$/i.test(e.name);
    case 'MemberExpression':
    case 'OptionalMemberExpression':
      return !e.computed || e.property.type === 'NumericLiteral' || e.property.type === 'Identifier';
    case 'CallExpression':
    case 'OptionalCallExpression':
      return !/^(map|filter)$/.test(calleeName(e));
    case 'TemplateLiteral':
    case 'NumericLiteral':
    case 'BinaryExpression':
      return true;
    case 'ConditionalExpression':
      return [e.consequent, e.alternate].every((x) => ['StringLiteral', 'TemplateLiteral', 'NumericLiteral', 'Identifier', 'MemberExpression', 'CallExpression', 'BinaryExpression'].includes(x.type));
    case 'LogicalExpression':
      return inlineValue(e.left) && inlineValue(e.right);
    default:
      return false;
  }
}

let total = 0;
for (const file of files) {
  const src = readFileSync(file, 'utf8');
  const isTsx = file.endsWith('.tsx');
  let ast;
  try {
    ast = parse(src, { sourceType: 'module', plugins: ['typescript', 'jsx'] });
  } catch (e) {
    console.error(`skip ${file}: ${e.message}`);
    continue;
  }
  const edits = []; // { start, end, text }
  const covered = []; // ranges already handled
  const inside = (n) => covered.some(([a, b]) => n.start >= a && n.end <= b);
  const keys = [];

  const skipContext = (path) => {
    let p = path;
    let jsx = false;
    while (p) {
      const node = p.node;
      const parent = p.parentPath?.node;
      if (!parent) break;
      if (parent.type === 'ImportDeclaration' || parent.type === 'ExportNamedDeclaration' && parent.source === node) return { skip: true };
      if (parent.type.startsWith('TS')) return { skip: true };
      if (parent.type === 'BinaryExpression' && ['===', '!==', '==', '!=', 'in', 'instanceof'].includes(parent.operator)) return { skip: true };
      if (parent.type === 'SwitchCase' && parent.test === node) return { skip: true };
      if ((parent.type === 'ObjectProperty' || parent.type === 'ObjectMethod') && parent.key === node) return { skip: true };
      if (parent.type === 'ObjectProperty' && parent.value === node) {
        const k = parent.key.name ?? parent.key.value;
        if (SKIP_KEYS.has(k)) return { skip: true };
        if (!isTsx && !jsx && !TEXT_KEYS.has(k)) return { skip: true };
        if (TEXT_KEYS.has(k)) return { skip: false, jsx: true };
      }
      if ((parent.type === 'MemberExpression' || parent.type === 'OptionalMemberExpression') && parent.property === node) return { skip: true };
      if (parent.type === 'CallExpression' || parent.type === 'NewExpression' || parent.type === 'OptionalCallExpression') {
        if (parent.callee === node) return { skip: true };
        if (DENY_CALLS.has(calleeName(parent))) return { skip: true };
        if (calleeName(parent) === 'showToast' || /^Alert$/.test(parent.callee?.object?.name ?? '')) return { skip: false, jsx: true };
      }
      if (parent.type === 'JSXAttribute') {
        const n = parent.name.name;
        return ATTRS.has(n) ? { skip: false, jsx: true } : { skip: true };
      }
      // [id, 'Label'] tuples in option tables.
      if (parent.type === 'ArrayExpression' && parent.elements.indexOf(node) > 0 && parent.elements[0]?.type === 'StringLiteral' && /^[a-z0-9_-]+$/.test(parent.elements[0].value)) return { skip: false, jsx: true };
      // Sentences a function returns (tips, replies, labels).
      if (parent.type === 'ReturnStatement' || (parent.type === 'ArrowFunctionExpression' && parent.body === node)) return { skip: false, jsx: isTsx };
      if (parent.type === 'JSXExpressionContainer' || parent.type === 'JSXElement') jsx = true;
      p = p.parentPath;
    }
    return { skip: !isTsx, jsx };
  };

  traverse(ast, {
    // Runs of text and simple values inside a JSX element: one sentence.
    JSXElement(path) {
      const kids = path.node.children;
      let run = [];
      const flush = () => {
        // Any words in JSX text are read by people, even a single lowercase one ("steps", "left").
        const hasText = run.some((k) => k.type === 'JSXText' && /[A-Za-z]{2,}/.test(k.value));
        if (hasText) {
          const first = run[0];
          const last = run[run.length - 1];
          const parts = [];
          for (const k of run) parts.push(k.type === 'JSXText' ? k.value : k.expression);
          // Keep the outer whitespace of the first and last text bits outside the sentence.
          let lead = '';
          let trail = '';
          if (typeof parts[0] === 'string') {
            const m = parts[0].match(/^\s*/)[0];
            lead = m.includes('\n') ? m : '';
            parts[0] = m.includes('\n') ? parts[0].slice(m.length) : parts[0];
          }
          if (typeof parts[parts.length - 1] === 'string') {
            const s = parts[parts.length - 1];
            const m = s.match(/\s*$/)[0];
            trail = m.includes('\n') ? m : '';
            parts[parts.length - 1] = m.includes('\n') ? s.slice(0, s.length - m.length) : s;
          }
          const { key, vars } = sentence(parts, src);
          if (/[A-Za-z]{2,}/.test(key.replace(/\{\w+\}/g, ''))) {
            edits.push({ start: first.start, end: last.end, text: `${lead}{tr(${q(key.trim() === key ? key : key)}${vars ? `, ${vars}` : ''})}${trail}` });
            covered.push([first.start, last.end]);
            keys.push(key);
          }
        }
        run = [];
      };
      for (const k of kids) {
        if (k.type === 'JSXText') run.push(k);
        else if (k.type === 'JSXExpressionContainer' && k.expression.type !== 'JSXEmptyExpression' && inlineValue(k.expression)) run.push(k);
        else flush();
      }
      flush();
    },
    JSXExpressionContainer(path) {
      const n = path.node;
      if (inside(n) || path.parent.type !== 'JSXElement') return;
      const e = n.expression;
      const shown =
        (e.type === 'Identifier' && /^(label|title|name|text|sub|hint)$/.test(e.name)) ||
        ((e.type === 'MemberExpression' || e.type === 'OptionalMemberExpression') && !e.computed && /^(name|label|title|text|sub|hint|note)$/.test(e.property.name));
      if (!shown) return;
      const code = src.slice(e.start, e.end);
      edits.push({ start: n.start, end: n.end, text: `{tr(${code})}` });
      covered.push([n.start, n.end]);
    },
    StringLiteral(path) {
      const n = path.node;
      if (inside(n)) return;
      const ctx = skipContext(path);
      if (ctx.skip || !isText(n.value, ctx.jsx)) return;
      const parent = path.parent;
      const wrapped = `tr(${q(n.value)})`;
      edits.push({ start: n.start, end: n.end, text: parent.type === 'JSXAttribute' ? `{${wrapped}}` : wrapped });
      covered.push([n.start, n.end]);
      keys.push(n.value);
    },
    TemplateLiteral(path) {
      const n = path.node;
      if (inside(n) || path.parent.type === 'TaggedTemplateExpression') return;
      const ctx = skipContext(path);
      const raw = n.quasis.map((x) => x.value.cooked).join(' ');
      if (ctx.skip || !isText(raw, ctx.jsx)) return;
      // A sentence needs real words outside the placeholders.
      if (!/[A-Za-z]{2,}/.test(n.quasis.map((x) => x.value.cooked).join(''))) return;
      // Built strings like SVG paths: only short glue between values.
      if (n.quasis.every((x) => x.value.cooked.trim().length <= 3)) return;
      const parts = [];
      n.quasis.forEach((qq, i) => {
        parts.push(qq.value.cooked);
        if (n.expressions[i]) parts.push(n.expressions[i]);
      });
      const { key, vars } = sentence(parts, src);
      edits.push({ start: n.start, end: n.end, text: `tr(${q(key)}${vars ? `, ${vars}` : ''})` });
      covered.push([n.start, n.end]);
      keys.push(key);
    },
  });

  if (!edits.length) continue;
  // Outer edits win over anything inside them.
  edits.sort((a, b) => a.start - b.start || b.end - a.end);
  const kept = [];
  for (const e of edits) if (!kept.some((k) => e.start >= k.start && e.end <= k.end)) kept.push(e);
  let out = src;
  for (const e of [...kept].sort((a, b) => b.start - a.start)) out = out.slice(0, e.start) + e.text + out.slice(e.end);
  if (!/import \{[^}]*\btr\b[^}]*\} from '@\/i18n'/.test(out)) {
    const lastImport = [...out.matchAll(/^import [^;]+;$/gms)].pop();
    const at = lastImport ? lastImport.index + lastImport[0].length : 0;
    out = out.slice(0, at) + `\nimport { tr } from '@/i18n';` + out.slice(at);
  }
  total += kept.length;
  if (dry) console.log(`\n# ${file} (${kept.length})\n` + keys.map((k) => `  ${k}`).join('\n'));
  else writeFileSync(file, out);
}
console.log(`${dry ? 'Would wrap' : 'Wrapped'} ${total} strings in ${files.length} files.`);
