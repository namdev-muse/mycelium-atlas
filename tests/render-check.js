// The Mycelium Atlas v1.0.0 — headless render check.
// Captures menu / grove I / mid-growth / win / fail / portrait /
// wide and asserts version, menu, chips, settings, no page errors.
import path from 'node:path';
import { launchGame, makeChecker, GAME_DIR } from './browser-harness.js';

const shots = path.join(GAME_DIR, 'docs', 'screenshots');
const { check, summary } = makeChecker('render-check');
const game = await launchGame({ width: 1600, height: 900 });
const { page } = game;
try {
  await game.goto('');
  const version = await page.evaluate(() => window.__atlas.version);
  check('hook version 1.0.0', version === '1.0.0', version);
  check('menu mode at boot', await page.evaluate(() => window.__atlas.mode()) === 'menu');
  const menuText = await page.evaluate(() => document.getElementById('menu').innerText);
  check('menu title', menuText.includes('Mycelium'));
  check('menu lists grove I open', menuText.includes('The First Thread'));
  check('menu lists grove XII open', menuText.includes('The Whole Atlas'));
  check('menu has 12 open grove entries, none sealed', await page.evaluate(() =>
    document.querySelectorAll('#grove-list .grove-entry').length === 12 &&
    !document.querySelector('#grove-list .grove-entry.sealed')));
  check('menu lists grove VI open', menuText.includes('Sporeprint Hollow'));
  check('menu wake chips', menuText.includes('Rot wakes') && menuText.includes('Rain wakes') && menuText.includes('Slug wakes'));
  const settings = await page.evaluate(() => window.__atlas.settings());
  check('settings present', typeof settings.shake === 'boolean' &&
    typeof settings.flash === 'boolean' && typeof settings.volume === 'number',
    JSON.stringify(settings));
  check('settings controls in DOM', await page.evaluate(() =>
    !!document.getElementById('set-shake') && !!document.getElementById('set-flash') &&
    !!document.getElementById('set-volume')));
  await game.shot(path.join(shots, 'menu.png'));

  // Grove I: start, grow along the solver line to a win.
  await page.evaluate(() => window.__atlas.start(1));
  await page.waitForTimeout(500);
  let state = await page.evaluate(() => window.__atlas.state());
  check('grove I playing', state.grove === 1 && state.status === 'growing');
  check('grove I par 6', state.par === 6, state.par);
  const legal = await page.evaluate(() => window.__atlas.legal());
  check('legal tiles lit', legal.length >= 2, JSON.stringify(legal));
  await game.shot(path.join(shots, 'grove1.png'));
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(350);
  state = await page.evaluate(() => window.__atlas.state());
  check('keyboard growth works', state.steps === 2, state.steps);
  await game.shot(path.join(shots, 'mid.png'));
  for (const [x, y] of [[3, 0], [4, 0], [4, 1], [4, 2]]) {
    await page.evaluate(([gx, gy]) => window.__atlas.growTo(gx, gy), [x, y]);
    await page.waitForTimeout(220);
  }
  state = await page.evaluate(() => window.__atlas.state());
  check('grove I won at par rank S', state.status === 'won' && state.rank === 'S',
    JSON.stringify(state));
  await page.waitForTimeout(1100);
  check('end card shown', await page.evaluate(() =>
    !document.getElementById('endcard').classList.contains('hidden')));
  await game.shot(path.join(shots, 'win.png'));

  // Denial + fail path on grove II: greedy line boxes itself in.
  await page.evaluate(() => window.__atlas.start(2));
  await page.waitForTimeout(400);
  const denied = await page.evaluate(() => window.__atlas.growTo(6, 3));
  check('far growth denied free', denied.ok === false);
  state = await page.evaluate(() => window.__atlas.state());
  check('denial cost nothing', state.steps === 0);
  for (let i = 0; i < 14; i++) {
    const done = await page.evaluate(() => {
      const s = window.__atlas.state();
      if (s.status !== 'growing') return true;
      const moves = window.__atlas.legal();
      if (!moves.length) return true;
      // Greedy nearest-root, mirroring tests/bot.js.
      const roots = [{ x: 6, y: 0 }, { x: 6, y: 3 }];
      moves.sort((a, b) =>
        Math.min(...roots.map((r) => Math.abs(r.x - a.x) + Math.abs(r.y - a.y))) -
        Math.min(...roots.map((r) => Math.abs(r.x - b.x) + Math.abs(r.y - b.y))));
      window.__atlas.growTo(moves[0].x, moves[0].y);
      return false;
    });
    await page.waitForTimeout(160);
    if (done) break;
  }
  state = await page.evaluate(() => window.__atlas.state());
  check('greedy grove II fails live', state.status !== 'won', state.status);
  await page.waitForTimeout(900);
  await game.shot(path.join(shots, 'fail.png'));

  // Deep link + grove III view.
  await game.goto('?level=3');
  state = await page.evaluate(() => window.__atlas.state());
  check('deep link level=3', state.grove === 3 && state.par === 18, JSON.stringify(state));
  await game.shot(path.join(shots, 'grove3.png'));

  // M2 groves: seed signs drawn and named; VI deep link.
  await page.evaluate(() => window.__atlas.start(4));
  await page.waitForTimeout(450);
  await page.evaluate(() => window.__atlas.growTo(1, 0));
  await page.evaluate(() => window.__atlas.growTo(2, 0)); // rot stain
  await page.waitForTimeout(300);
  check('rot stain readout named', await page.evaluate(() =>
    document.getElementById('readout').textContent.includes('rot stain')));
  await game.shot(path.join(shots, 'grove4.png'));
  await page.evaluate(() => window.__atlas.start(5));
  await page.waitForTimeout(450);
  state = await page.evaluate(() => window.__atlas.state());
  check('grove V par 17', state.grove === 5 && state.par === 17, JSON.stringify(state));
  await game.shot(path.join(shots, 'grove5.png'));
  await game.goto('?level=6');
  state = await page.evaluate(() => window.__atlas.state());
  check('deep link level=6 par 19', state.grove === 6 && state.par === 19, JSON.stringify(state));
  await game.shot(path.join(shots, 'grove6.png'));

  // M4 binding systems: VII rot spreads, VIII rain wets,
  // IX slug grazes, XII all three. Solver openings drive each.
  await page.evaluate(() => window.__atlas.start(7));
  await page.waitForTimeout(450);
  state = await page.evaluate(() => window.__atlas.state());
  check('grove VII par 14 rot binding',
    state.par === 14 && state.systems.includes('rot') && state.rot.length === 2,
    JSON.stringify(state));
  check('VII rot countdown chip owned', await page.evaluate(() =>
    document.getElementById('rule-chips').textContent.includes('Rot spreads in 5')));
  await game.shot(path.join(shots, 'grove7.png'));
  for (const [x, y] of [[1, 2], [2, 2], [3, 2], [3, 1], [3, 0]]) {
    await page.evaluate(([gx, gy]) => window.__atlas.growTo(gx, gy), [x, y]);
    await page.waitForTimeout(200);
  }
  state = await page.evaluate(() => window.__atlas.state());
  check('VII rot spread after 5th growth', state.rot.length > 2, JSON.stringify(state.rot));
  check('VII rot spread readout named', await page.evaluate(() =>
    document.getElementById('readout').textContent.includes('Rot spreads')));
  await game.shot(path.join(shots, 'grove7-rot.png'));

  await page.evaluate(() => window.__atlas.start(8));
  await page.waitForTimeout(450);
  state = await page.evaluate(() => window.__atlas.state());
  check('grove VIII par 18 rain binding',
    state.par === 18 && state.systems.includes('rain'), JSON.stringify(state));
  for (const [x, y] of [[1, 3], [0, 3], [0, 2], [0, 1]]) {
    await page.evaluate(([gx, gy]) => window.__atlas.growTo(gx, gy), [x, y]);
    await page.waitForTimeout(200);
  }
  state = await page.evaluate(() => window.__atlas.state());
  check('VIII shower wet a row after 4th growth', state.wetRow >= 0, JSON.stringify(state));
  check('VIII rain readout named', await page.evaluate(() =>
    document.getElementById('readout').textContent.includes('Rain:')));
  await game.shot(path.join(shots, 'grove8-rain.png'));

  await page.evaluate(() => window.__atlas.start(9));
  await page.waitForTimeout(450);
  state = await page.evaluate(() => window.__atlas.state());
  check('grove IX par 19 slug on start',
    state.par === 19 && state.slug && state.slug.x === 3 && state.slug.y === 0,
    JSON.stringify(state));
  check('IX slug countdown chip owned', await page.evaluate(() =>
    document.getElementById('rule-chips').textContent.includes('Slug grazes in 4')));
  await game.shot(path.join(shots, 'grove9.png'));

  await game.goto('?level=12');
  state = await page.evaluate(() => window.__atlas.state());
  check('deep link level=12 par 23 four roots all systems',
    state.grove === 12 && state.par === 23 && state.roots === 4 &&
    state.systems.length === 3, JSON.stringify(state));
  await game.shot(path.join(shots, 'grove12.png'));

  // Portrait + wide sweeps.
  await page.setViewportSize({ width: 760, height: 1100 });
  await page.waitForTimeout(600);
  await game.shot(path.join(shots, 'portrait.png'));
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.evaluate(() => window.__atlas.menu());
  await page.waitForTimeout(700);
  await game.shot(path.join(shots, 'wide.png'));

  check('no page errors', game.errors.length === 0, game.errors.join(' | '));
} finally {
  await game.close();
}
process.exit(summary() ? 1 : 0);
