// Scripted drillers play every crossing with every rig, straight from index.html.
// Run it with: node tests/drive.mjs          (Node 22 or later, nothing to install)
// It fails if a rig rated "built for it" cannot meet all three goals, if a rig rated
// "wrong tool" gets the pipe home, or if a careful beginner cannot finish on the right rig.
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const from = html.indexOf('(() => {', html.indexOf('<script>')), to = html.indexOf('/* ---- end of the simulation');
if (from < 0 || to < 0) { console.error('Cannot find the simulation inside index.html.'); process.exit(2); }
const { RIGS, JOBS, REAMERS, newDrive, begin, step, guides, backUp, toggleJob, pickReamer, planAt, clamp } =
  new Function(`'use strict';\n${html.slice(from + 8, to)}\nreturn { RIGS, JOBS, REAMERS, newDrive, begin, step, guides, backUp, toggleJob, pickReamer, planAt, clamp };`)();

/** One job, played by a driller who reads the same guidance a player sees. human: slower hands and eyes. */
function play(jobId, rigId, { trainee = false, human = false } = {}) {
  const d = newDrive(jobId, rigId, { trainee }), inp = { h: 0, v: 0 }, mid = q => (q[0] + q[1]) / 2, dt = 1 / 60;
  let steering = false, avoid = 0, g = null, gT = 0, t = 0, seed = 1;
  const rnd = () => (seed = seed * 48271 % 2147483647) / 2147483647, H = { t: 0, i: 0, goal: {}, q: [], look: 0, h: 0, v: 0 };
  begin(d);
  while (!d.result && t < 900) {
    t += dt;
    if (d.phase === 'pick') pickReamer(d, REAMERS.findIndex(r => r.id === d.need) + 1);
    gT -= dt; if (gT <= 0) { gT = .2; g = guides(d); }
    const l = d.lever;
    if (!human) { const k = 1 - Math.exp(-dt / .25); for (const q of 'arbc') if (g[q]) l[q] += (clamp(mid(g[q])) - l[q]) * k; }
    else {
      // looks at one lever at a time, and only moves it when it has left its band
      H.t -= dt;
      if (H.t <= 0) { H.t = .55 + rnd() * .5; const q = 'arbc'[H.i++ % 4], band = g[q]; if (band && (l[q] < band[0] + .01 || l[q] > band[1] - .01)) H.goal[q] = clamp(mid(band) + (rnd() - .5) * .1); }
      for (const q in H.goal) { const e = H.goal[q] - l[q]; l[q] += Math.sign(e) * Math.min(Math.abs(e), dt * .52); }
    }
    inp.h = inp.v = 0;
    if (d.phase === 'pilot') {
      const R = d.R, L = d.L, nav = d.nav, hor = Math.max(R.rod * 2.2, 6), eV = nav.v == null ? 0 : nav.v, eH = nav.h == null ? 0 : nav.h;
      const eP = planAt(d.plan, d.x + R.rod * 1.2).p - eV * 100 / hor * 1.1 - d.p, eQ = nav.h == null ? 0 : -eH * 100 / hor - d.q, thr = R.build * 100 * R.rod * .22, e = Math.hypot(eP, eQ);
      if (avoid > 0) { avoid -= dt; inp.v = -1; }
      else if (!human) { if (e > thr) steering = true; else if (e < thr * .3) steering = false; if (steering) { inp.h = eQ / e; inp.v = eP / e; } }
      else {
        // glances at the target four times a second, picks an arrow key, and is a third of a second late
        H.look -= dt;
        if (H.look <= 0) {
          H.look = .25; let h = 0, v = 0; const trendV = eV + (d.p - planAt(d.plan, d.x).p) / 100 * hor, trendH = nav.h == null ? 0 : eH + d.q / 100 * hor;
          if (Math.abs(trendV) > L.tol * .3 || Math.abs(eP) > thr * 1.3) v = eP > 0 ? 1 : -1;
          if (nav.h != null && Math.abs(trendH) > L.tol * .35) h = eQ > 0 ? 1 : -1;
          H.q.push({ at: t + .3, h, v });
        }
        while (H.q.length && H.q[0].at <= t) { const c = H.q.shift(); H.h = c.h; H.v = c.v; }
        inp.h = H.h; inp.v = H.v;
      }
      if (d.load > .7 && !d.queue.includes('wiper')) toggleJob(d, 'wiper');
      if ((d.wear > .88 || !d.sonde) && !d.queue.includes('bit')) toggleJob(d, 'bit');
      if (L.utils && !d.queue.includes('pothole')) { const i = L.utils.findIndex((u, n) => u.hidden && !d.known[n] && u.x - d.x < 24 && u.x - d.x > 6); if (i >= 0 && (d.pothTo || 0) < L.utils[i].x) toggleJob(d, 'pothole'); }
      if (d.stuckT > 3.5 && d.backs < 12) { backUp(d); avoid = 1.2; }
    } else if (d.stage === 'ream' && d.load > .75 && !d.queue.includes('wiper')) toggleJob(d, 'wiper');
    step(d, dt, inp);
    d.events.length = 0;
  }
  const r = d.result || { how: 'never ended', stars: {}, count: 0, score: 0 };
  return { how: r.how, through: !!r.through, count: r.count, stars: `${r.stars.through ? '*' : '.'}${r.stars.clean ? '*' : '.'}${r.stars.pace ? '*' : '.'}`, score: r.score, seconds: Math.round(t) };
}

const wrong = [], cell = s => String(s).padEnd(13);
console.log('Lead driller with perfect hands. Goals met: pipe home, clean crossing, on time. The number is the rating on the menu, 3 for built for it down to 0 for wrong tool.\n');
console.log(cell('').padEnd(17) + RIGS.map(R => cell(R.name)).join(''));
for (const J of JOBS) {
  let line = J.name.padEnd(17);
  for (const R of RIGS) {
    const fit = J.fit[R.id][0], r = play(J.id, R.id);
    line += cell(`${fit} ${r.through ? r.stars : r.how}`);
    if (fit === 3 && r.count < 3) wrong.push(`${J.name} with ${R.name} is rated built for it, but the test driller met ${r.count} of 3 goals (${r.how}).`);
    if (fit === 3 && (r.seconds < 120 || r.seconds > 260)) wrong.push(`${J.name} with ${R.name} took ${r.seconds} s to play. A job should take about three minutes.`);
    if (fit === 0 && r.through) wrong.push(`${J.name} with ${R.name} is rated the wrong tool, but the test driller got the pipe home.`);
  }
  console.log(line);
}
console.log('\nTrainee with slower hands and eyes, on the rig built for each crossing:');
for (const J of JOBS) for (const R of RIGS.filter(R => J.fit[R.id][0] === 3)) {
  const r = play(J.id, R.id, { trainee: true, human: true });
  console.log(`  ${J.name.padEnd(17)}${R.name.padEnd(10)}${r.through ? r.stars : r.how}  ${r.score} points, ${r.seconds} s`);
  if (!r.through) wrong.push(`${J.name} with ${R.name}: a careful trainee could not finish (${r.how}).`);
}
if (wrong.length) { console.error('\n' + wrong.map(w => 'FAILED: ' + w).join('\n')); process.exit(1); }
console.log('\nAll as rated.');
