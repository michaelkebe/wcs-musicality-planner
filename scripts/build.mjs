// Builds dist/index.html: a single self-contained file (CSS + JS inlined).
// Single-file output keeps "Save app + data" working offline.
// Version: $APP_VERSION, else the git tag (GITHUB_REF_NAME, e.g. v1.2.3), else package.json.
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = (f) => readFileSync(join(root, 'src', f), 'utf8');
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));

const fromTag = process.env.GITHUB_REF_TYPE === 'tag' ? process.env.GITHUB_REF_NAME : '';
const version = (process.env.APP_VERSION || fromTag || pkg.version).replace(/^v/, '');

if (fromTag && fromTag.replace(/^v/, '') !== pkg.version) {
  console.log(`::warning::Tag ${fromTag} does not match package.json version ${pkg.version}. Using ${version}.`);
}

const guard = (code, name) => {
  if (/<\/script/i.test(code)) throw new Error(`${name} contains "</script", which can't be inlined`);
  return code;
};

let html = src('index.html');
let replaced = 0;
// Function replacers: JS source contains "$" sequences that String.replace would interpret.
html = html.replace(/<link rel="stylesheet" href="styles\.css">/, () => { replaced++; return `<style>\n${src('styles.css')}</style>`; });
html = html.replace(/<script src="logic\.js"><\/script>/, () => { replaced++; return `<script>\n${guard(src('logic.js'), 'logic.js')}</script>`; });
html = html.replace(/<script src="app\.js"><\/script>/, () => { replaced++; return `<script>\n${guard(src('app.js'), 'app.js')}</script>`; });
if (replaced !== 3) throw new Error(`Expected 3 inlined assets, got ${replaced}`);

html = html.split('__APP_VERSION__').join(version);

const dist = join(root, 'dist');
rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });
writeFileSync(join(dist, 'index.html'), html);
writeFileSync(join(dist, 'wcs-musicality-planner.html'), html); // standalone download / release asset
writeFileSync(join(dist, '.nojekyll'), '');
writeFileSync(join(dist, 'version.txt'), version + '\n');

console.log(`Built dist/ (v${version}, ${(html.length / 1024).toFixed(1)} KB)`);
