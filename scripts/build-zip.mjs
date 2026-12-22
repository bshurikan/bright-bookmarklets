// Builds bright-bookmarklets-<version>.zip from an explicit allowlist after
// validating bookmarklets.json and running the test suite.
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const manifest = JSON.parse(readFileSync(path.join(rootDir, 'manifest.json'), 'utf8'));
const version = manifest.version;

const ALLOWLIST = [
  'aurora-sky.js',
  'background.js',
  'bookmarklets.json',
  'content.js',
  'course-nav-api.js',
  'course-nav.js',
  'extension-update.js',
  'file-bridge.html',
  'file-bridge.js',
  'file-link.js',
  'github-sync.js',
  'manifest.json',
  'options.html',
  'options.js',
  'popup.html',
  'popup.js',
  'README.md',
  'shortcut-bridge.js',
  'storage.js',
  'themes.js',
  'welcome.html',
  'welcome.js',
  'icons/icon16.png',
  'icons/icon32.png',
  'icons/icon48.png',
  'icons/icon128.png',
];

execFileSync(process.execPath, [path.join(rootDir, 'scripts', 'validate-bookmarklets.mjs')], { stdio: 'inherit' });
execFileSync(process.execPath, ['--test', path.join(rootDir, 'tests')], { stdio: 'inherit' });

const stage = path.join(tmpdir(), `bright-bookmarklets-${version}`);
rmSync(stage, { recursive: true, force: true });
mkdirSync(path.join(stage, 'icons'), { recursive: true });

for (const rel of ALLOWLIST) {
  const src = path.join(rootDir, rel);
  if (!existsSync(src)) throw new Error(`Missing release file: ${rel}`);
  copyFileSync(src, path.join(stage, rel));
}

const outDir = path.resolve(rootDir, '..', 'releases');
mkdirSync(outDir, { recursive: true });
const outZip = path.join(outDir, `bright-bookmarklets-${version}.zip`);
rmSync(outZip, { force: true });

execFileSync('powershell', [
  '-NoProfile',
  '-Command',
  `Compress-Archive -Path '${stage}\\*' -DestinationPath '${outZip}' -Force`,
], { stdio: 'inherit' });

rmSync(stage, { recursive: true, force: true });
console.log(`Built ${outZip} (${ALLOWLIST.length} files)`);
