// Plays every contract with every machine, the way a careful trainee would,
// and checks the game's own promises:
//   Built for it  gets through every time
//   Workable      gets through at least once
//   Wrong tool    never gets through
// Run: node tests/drive.mjs
import { loadGame, dice } from './game.mjs';

const G = loadGame(), RUNS = 5, KEY_SPEED = .52, dt = 1 / 60;

/** One shift. The left hand works one lever at a time, the right hand steers, eyes lag, presses are never perfect. */
function shift(level, tbm, seed) {
  const { roll, bell } = dice(seed), d = G.newDrive(level, tbm, { trainee: true }), seen = [];
  let t = 0, hand = null, handT = 0, steerT = 0, steer = { v: 0, h: 0 }, press = null, pickT = 0, busy = 0;
  G.begin(d);
  while (!d.result && t < 420) {
    t += dt; handT -= dt; steerT -= dt; busy -= dt;
    seen.push({ dv: d.devV, dh: d.devH, gv: d.gradV, gh: d.gradH, b: G.balanceGauge(d) });
    const old = seen[Math.max(0, seen.length - 16)], m = G.modeOf(d), g = G.groundAt(d, d.x), boring = d.phase === 'bore';
    if (handT <= 0) {                                              // glance along the green bands, reach for the worst lever
      const bands = G.guides(d); let worst = null;
      for (const k of ['a', 'r', 'b', 'c']) {
        let lo = bands[k][0], hi = Math.min(1, bands[k][1]); const v = d.lever[k];
        if (k === 'b') { const q = old.b, mid = (q.lo + q.hi) / 2, off = (q.value - mid) / Math.max(.01, (q.hi - q.lo) / 2); if (m.b === 'air') { lo = mid / 5 - .02; hi = lo + .04; } else if (m.b === 'screw' && Math.abs(off) > .55 && boring && d.strokeT > 1) { lo = v + off * .09 - .02; hi = lo + .04; } }
        const miss = (v < lo ? lo - v : v > hi ? v - hi : 0) * (k === 'b' ? 2.4 : k === 'c' ? 1.2 : 1);
        if (miss > (worst ? worst.miss : .012)) worst = { k, miss, to: (lo + hi) / 2 + bell() * .012 };
      }
      hand = worst; handT = .42 * (.7 + roll() * .7);
    }
    if (hand) { const v = d.lever[hand.k], gap = hand.to - v; d.lever[hand.k] = G.clamp(v + Math.sign(gap) * Math.min(KEY_SPEED * dt, Math.abs(gap))); if (Math.abs(gap) < .01) { hand = null; handT = Math.min(handT, .16); } }
    if (steerT <= 0) { const push = (dev, grad) => { const e = dev + grad * 1.5; return Math.abs(e) > 18 ? -Math.sign(e) : 0; }; steer = { v: push(old.dv, old.gv), h: push(old.dh, old.gh) }; if (steer.v && steer.h && roll() > .5) steer.h = 0; steerT = .28 + roll() * .3; }
    if (busy <= 0 && boring) {
      const act = fn => { fn(); busy = .9; }, grip = G.gripCap(g), soil = g.inst > .36 || g.lo > .5;
      if (d.stall ? d.stall < 4 : Math.abs(d.roll) > 9.2 && Math.sign(d.roll) === d.dir) act(() => G.reverseHead(d));
      else if (d.wear > .86 && !d.queue.includes('cutters')) act(() => G.toggleJob(d, 'cutters'));
      else if (d.M.modes.length > 1 && d.modeT <= 0) {
        if (d.M.id === 'cross' ? (m.hold === 'open' ? soil : g.lo < .05 && g.inst < .08) : m.id === 'double' ? grip < .5 : grip > .72) act(() => G.switchMode(d));
      }
    }
    if (d.phase === 'ring' && d.build && d.build.lock <= 0) { const id = `${d.ring}-${d.build.k}-${d.build.bumps}`; if (!press || press.id !== id) press = { id, at: G.clamp(bell() * 7.5, -38, 38) }; if (d.build.way > 0 && d.build.ang >= press.at) G.placeSegment(d); }
    if (d.phase === 'support' && !d.support.pick && (pickT += dt) > .9) { pickT = 0; G.chooseSupport(d, d.rock > 60 ? 1 : d.rock >= 35 ? 2 : 3); }
    G.step(d, dt, steer); d.events.length = 0;
  }
  return d;
}

const WORDS = ['Wrong tool', 'Struggles', 'Workable', 'Built for it'], broken = [], only = process.argv[2];
for (const L of G.LEVELS) {
  if (only && only !== L.id) continue;
  const line = [];
  for (const M of G.TBMS) {
    const fit = L.fit[M.id][0], runs = []; for (let i = 0; i < (fit === 1 ? 1 : RUNS); i++) runs.push(shift(L.id, M.id, 100 + i * 77));
    const won = runs.filter(d => d.result && d.result.through).length, ends = [...new Set(runs.map(d => d.result ? d.result.how : 'never ends'))].join('/');
    const ok = !runs.some(d => !d.result) && (fit === 3 ? won === RUNS : fit === 2 ? won > 0 : fit === 0 ? won === 0 : true);
    if (!ok) broken.push(`${L.name} with ${M.name} (${M.type}) is rated "${WORDS[fit]}" but got through ${won} of ${runs.length} shifts (${ends}).`);
    line.push(`${M.id} ${won}/${runs.length}${ok ? '' : '!'}`);
  }
  console.log(`${L.name.padEnd(18)} ${line.join('  ')}`);
}
if (broken.length) { console.log(`\nFAILED. Either the rating or the game is wrong:\n- ${broken.join('\n- ')}`); process.exit(1); }
console.log('\nEvery contract keeps its promises.');
