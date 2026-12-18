// Opens the real page in Chrome and plays the first seconds of every contract.
// Fails on any script error, on a page that will not start, or if it tries to
// reach anything but Google Fonts.
// Run: node tests/page.mjs [folder for pictures]
import fs from 'node:fs';
import path from 'node:path';
import { openBrowser, serve, wait } from './browser.mjs';
import { loadGame } from './game.mjs';

const { LEVELS, TBMS } = loadGame(), out = process.argv[2], wrong = [], expect = (ok, text) => { if (!ok) wrong.push(text); };
if (out) fs.mkdirSync(out, { recursive: true });
const site = await serve('.'), chrome = await openBrowser(), p = await chrome.page(1280, 800);
/* Ask until it is true, so a slow machine is not mistaken for a broken game. */
const soon = async (look, text) => { for (const end = Date.now() + 10e3; !await look(); await wait(50)) if (Date.now() > end) return void wrong.push(text); };
const read = js => p.run(js), shown = id => read(`!document.getElementById('${id}').hidden`), text = id => read(`document.getElementById('${id}').textContent`);

async function play(level, tbm, secs) {
  const name = `${level} with ${tbm}`;
  await p.click(`.core[data-id="${level}"]`); await p.click(`.head[data-id="${tbm}"]`); await p.click('#go');
  await soon(() => shown('brief'), `${name}: the briefing did not open`);
  await p.press('Space'); await p.down('KeyQ'); await p.down('ArrowUp'); await wait(secs * 1000); await p.up('KeyQ'); await p.up('ArrowUp'); await p.press('KeyX');
  await soon(async () => await text('hClock') !== '07:00', `${name}: the shift clock did not move`);
  expect((await read(`document.querySelectorAll('.lever .read')[0].textContent`)).length > 1, `${name}: the levers show no reading`);
  if (out && secs > 1) await p.shot(path.join(out, `${level}.png`));
  await p.press('Escape'); await soon(() => shown('pauseSheet'), `${name}: Escape did not pause`);
  await p.click('#pQuit'); await soon(() => shown('menu'), `${name}: could not get back to the contracts`);
}

try {
  await p.go(site.url); if (out) await p.shot(path.join(out, 'start.png'));
  for (const L of LEVELS) await play(L.id, TBMS.reduce((a, t) => L.fit[t.id][0] > L.fit[a][0] ? t.id : a, TBMS[0].id), 1.6);
  for (const M of TBMS) await play(LEVELS[0].id, M.id, .6);
  await p.click('#fbMenu'); await p.text('A test note.'); await wait(80);
  const link = new URL(await read(`document.getElementById('fbSend').href`) || 'x:');
  expect(link.origin + link.pathname === 'https://github.com/boringethan/breakthrough-tbm/issues/new' && link.searchParams.get('body').includes('<!-- breakthrough-feedback -->'), `the feedback button leads to ${link.origin}${link.pathname}`);
  for (const [w, h] of [[390, 800], [820, 1100], [1920, 1000]]) { await p.size(w, h, 1, w < 500); await p.go(site.url); expect(await read(`document.getElementById('menu').scrollWidth <= document.getElementById('menu').clientWidth + 1`), `the starting screen scrolls sideways at ${w} pixels wide`); }
} catch (e) { wrong.push(`the run stopped: ${e.message}`); }
const strangers = [...p.hosts].filter(h => !/^127\.0\.0\.1:\d+$|^fonts\.(googleapis|gstatic)\.com$/.test(h));
expect(!strangers.length, `the page tried to reach ${strangers.join(', ')}`);
wrong.push(...new Set(p.problems.filter(q => !/fonts\.(googleapis|gstatic)\.com/.test(q))));
await chrome.close(); site.close();
if (wrong.length) { console.log(`FAILED\n- ${wrong.join('\n- ')}`); process.exit(1); }
console.log('The page starts every contract and every machine with no errors.'); process.exit(0);
