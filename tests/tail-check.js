// The Mycelium Atlas v1.0.0 — tail check: shipped files,
// version strings, identity hygiene.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
let passed = 0, failed = 0;
function check(name, cond, extra) {
  if (cond) { passed++; console.log('  PASS ' + name); }
  else { failed++; console.error('  FAIL ' + name + (extra !== undefined ? ' — ' + extra : '')); }
}

for (const f of ['index.html', 'style.css', 'game.js', 'physics.js', 'README.md',
  'docs/DEVLOG.md', 'favicon.svg', 'LICENSE', 'package.json']) {
  check(`ships ${f}`, fs.existsSync(path.join(ROOT, f)));
}
const pkg = JSON.parse(read('package.json'));
check('package version 1.0.0', pkg.version === '1.0.0', pkg.version);
check('package name mycelium-atlas', pkg.name === 'mycelium-atlas');
const index = read('index.html');
check('style cache-bust 1.0.0', index.includes('style.css?v=1.0.0'));
check('game cache-bust 1.0.0', index.includes('game.js?v=1.0.0'));
check('title present', index.includes('The Mycelium Atlas'));
check('unpkg three 0.160.0 import map',
  index.includes('https://unpkg.com/three@0.160.0/build/three.module.js'));
check('settings wired in markup',
  index.includes('set-shake') && index.includes('set-flash') &&
  index.includes('set-volume'));
check('journal HUD shipped', index.includes('id="journal"') && index.includes('id="grove-list"'));
const game = read('game.js');
check('game.js header version 1.0.0', game.includes('Mycelium Atlas v1.0.0'));
check('physics import cache-bust 1.0.0', game.includes('physics.js?v=1.0.0'));
check('test hook window.__atlas', game.includes('window.__atlas'));
check('DPR capped at 1.75', game.includes('Math.min(window.devicePixelRatio || 1, 1.75)'));
check('deep links supported', game.includes("params.get('level')") &&
  game.includes("params.get('unlock')"));
check('ACES tone mapping', game.includes('ACESFilmicToneMapping'));
check('no neon identity', !/neon/i.test(game) && !/neon/i.test(index));
const physics = read('physics.js');
check('physics header version 1.0.0', physics.includes('Mycelium Atlas v1.0.0'));
check('physics VERSION 1.0.0', physics.includes("VERSION = '1.0.0'"));
check('sim has no DOM', !physics.includes('document.') && !physics.includes('window.'));
check('sim has no Math.random', !physics.includes('Math.random'));
check('depth systems seeded in sim',
  physics.includes('rotSpreadTargets') && physics.includes('driestRow') &&
  physics.includes('slugGrazeTarget') && physics.includes('connectedThread'));
check('systems unsealed at M4',
  physics.includes('rot: true, rain: true, slugs: true'));
check('binding systems per grove in sim',
  physics.includes('GROVE_SYSTEMS') && physics.includes('slugSlideTarget'));
check('countdown chips shipped', game.includes('countdowns') &&
  game.includes('Rot spreads in') && game.includes('Slug grazes in'));
const readme = read('README.md');
check('README play link', readme.includes('https://namdev-muse.github.io/mycelium-atlas/'));
check('README lists groves',
  /The First Thread/.test(readme) && /Ochre and Amber/.test(readme) &&
  /The Long Survey/.test(readme) && /Under the Fallen Birch/.test(readme) &&
  /The Fern Hollow/.test(readme) && /Sporeprint Hollow/.test(readme) &&
  /Where the Rot Wakes/.test(readme) && /The Whole Atlas/.test(readme));
check('seed dressing shipped',
  game.includes('rotStainDress') && game.includes('rainSheenDress') &&
  game.includes('slugTrailDress'));
check('README controls', /Shift\+R/.test(readme) && /arrow keys/.test(readme));

console.log(`tail-check: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
