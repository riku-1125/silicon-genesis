/**
 * SILICON GENESIS — Cache-Buster Version Bump Utility
 *
 * Updates `?v=N` query strings and `silicon-genesis-vN` Service Worker cache name
 * across `index.html`, `sw.js`, `src/`, and `tests/` in one safe step.
 *
 * Usage:
 *   npm run bump -- 63
 *   node scripts/bump-version.mjs 63
 *   node scripts/bump-version.mjs --check   # Verify all ?v= markers match current SW version
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function collectTargets() {
  const targets = [
    path.join(ROOT, 'index.html'),
    path.join(ROOT, 'sw.js'),
  ];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.js') || entry.name.endsWith('.mjs')) targets.push(full);
    }
  };
  walk(path.join(ROOT, 'src'));
  walk(path.join(ROOT, 'tests'));
  return targets.filter((p) => fs.existsSync(p));
}

function getCurrentVersion() {
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const m = sw.match(/const CACHE_NAME = 'silicon-genesis-v(\d+)';/);
  if (!m) throw new Error('Could not find CACHE_NAME in sw.js');
  return Number(m[1]);
}

function checkConsistency(targets, currentVer) {
  const mismatches = [];
  for (const file of targets) {
    const rel = path.relative(ROOT, file);
    if (rel.startsWith('tests' + path.sep)) continue;
    const src = fs.readFileSync(file, 'utf8');
    const matches = [...src.matchAll(/\?v=(\d+)/g)];
    for (const m of matches) {
      if (Number(m[1]) !== currentVer) {
        mismatches.push({ file: rel, found: Number(m[1]), expected: currentVer });
      }
    }
  }
  return mismatches;
}

const arg = process.argv[2];
const currentVer = getCurrentVersion();
const targets = collectTargets();

if (arg === '--check' || arg === undefined) {
  const mismatches = checkConsistency(targets, currentVer);
  if (mismatches.length === 0) {
    console.log(`OK: all ?v= markers match silicon-genesis-v${currentVer} (${targets.length} files scanned)`);
    process.exit(0);
  }
  console.error(`MISMATCH: expected v${currentVer}`);
  for (const mm of mismatches) {
    console.error(`  ${mm.file}: found ?v=${mm.found}`);
  }
  process.exit(1);
}

const nextVer = Number(arg);
if (!Number.isInteger(nextVer) || nextVer <= 0) {
  console.error('Usage: node scripts/bump-version.mjs <versionNumber> | --check');
  process.exit(1);
}

let updatedCount = 0;
for (const file of targets) {
  const rel = path.relative(ROOT, file);
  const src = fs.readFileSync(file, 'utf8');
  let next = src
    .replaceAll(`silicon-genesis-v${currentVer}`, `silicon-genesis-v${nextVer}`)
    .replaceAll(`?v=${currentVer}`, `?v=${nextVer}`);

  if (rel.startsWith('tests' + path.sep)) {
    const regexSuffix = `|${currentVer})`;
    if (next.includes(regexSuffix)) {
      next = next.replaceAll(regexSuffix, `|${currentVer}|${nextVer})`);
    }
  }

  if (next !== src) {
    fs.writeFileSync(file, next);
    updatedCount += 1;
  }
}

console.log(`Bumped v${currentVer} -> v${nextVer} in ${updatedCount} files.`);
