import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const dist = new URL('dist/', root);
const release = new URL('release/', root);
const read = (file, base = root) =>
  readFileSync(new URL(file, base), 'utf8').replace(/\r\n?/g, '\n');
const hash = (content) => `'sha256-${createHash('sha256').update(content).digest('base64')}'`;
const inline = (path, mime) =>
  `data:${mime};base64,${readFileSync(new URL(path, dist)).toString('base64')}`;

const packages = [
  'zcash-zip321',
  'zxing-wasm',
  'react',
  'react-dom',
  'scheduler',
  'lucide-react',
  '@fontsource-variable/inter',
  '@fontsource-variable/jetbrains-mono',
];
const notices = [
  'Third-party notices for ZecGuard',
  ...packages.map((name) => {
    const prefix = `node_modules/${name}/`;
    const { version } = JSON.parse(read(`${prefix}package.json`));
    return `${name} ${version}\n${read(`${prefix}LICENSE`)}`;
  }),
  `ZecDev ZIP-321 test data\n${read('tests/vectors/LICENSE')}`,
  `ZXing-C++ and ZXingWasm.cpp (reader)\n${read('licenses/ZXing-Apache-2.0.txt')}`,
  `stb_image\n${read('licenses/stb.txt')}`,
  `Emscripten\n${read('licenses/emscripten.txt')}`,
].join('\n\n');
writeFileSync(new URL('THIRD-PARTY-NOTICES.txt', dist), notices);

// Refuse to ship a partially inlined app if Vite changes its output shape.
let html = read('index.html', dist);
const moduleTag = /<script type="module"[^>]* src="(\.\/assets\/[\w-]+\.js)"><\/script>/;
const sheetTag = /<link rel="stylesheet"[^>]* href="(\.\/assets\/[\w-]+\.css)">/;
const policyTag = /<meta http-equiv="Content-Security-Policy" content="[^"]+">/;
const jsName = html.match(moduleTag)?.[1];
const cssName = html.match(sheetTag)?.[1];
assert.ok(
  jsName && cssName && policyTag.test(html),
  'Expected a single Vite module, stylesheet and CSP',
);
let js = read(jsName, dist);
const css = read(cssName, dist);
for (const [path, mime] of [
  ['./mark.svg', 'image/svg+xml'],
  ['./scanner.svg', 'image/svg+xml'],
  ['./examples/invoice.txt', 'text/plain;charset=utf-8'],
  ...['match', 'split', 'amount'].map((name) => [`./examples/${name}.png`, 'image/png']),
]) {
  assert.ok(js.includes(path), `No reference to ${path} in bundle`);
  const url = inline(path, mime);
  js = js.replaceAll(path, url);
  html = html.replaceAll(path, url);
}
assert.doesNotMatch(css, /url\(["']?(?!data:)[./]/);
assert.doesNotMatch(js, /<\/script/i);
assert.doesNotMatch(notices, /<\/script/i);
assert.doesNotMatch(css, /<\/style/i);

const policy = [
  "default-src 'none'",
  `script-src ${hash(js)} 'wasm-unsafe-eval'`,
  `style-src ${hash(css)}`,
  'worker-src blob: data:',
  "connect-src 'none'",
  'font-src data:',
  'img-src data: blob:',
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');
html = html
  .replace(policyTag, `<meta http-equiv="Content-Security-Policy" content="${policy}">`)
  .replace(moduleTag, () => `<script type="module">${js}</script>`)
  .replace(sheetTag, () => `<style>${css}</style>`)
  .replace(
    '</body>',
    () => `<script id="third-party-notices" type="text/plain">${notices}</script>\n  </body>`,
  );
assert.doesNotMatch(html, /<(?:script|link)\b[^>]*(?:src|href)="\.\/assets\//);
mkdirSync(release, { recursive: true });
writeFileSync(new URL('ZecGuard.html', release), html);
console.log('Offline build ready in release/ZecGuard.html');
