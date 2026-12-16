// Loads the simulation out of index.html, without a browser.
import fs from 'node:fs';
import vm from 'node:vm';

const NAMES = ['LEVELS', 'TBMS', 'newDrive', 'step', 'begin', 'reverseHead', 'switchMode', 'toggleJob', 'placeSegment', 'chooseSupport', 'guides', 'groundAt', 'modeOf', 'balanceGauge', 'gripCap', 'clamp'];

/** The page's own rules, as plain functions. Throws if the script does not parse. */
export function loadGame(file = 'index.html') {
  const page = fs.readFileSync(file, 'utf8'), script = (page.match(/<script>\n([\s\S]*)<\/script>/) || [])[1];
  if (!script) throw new Error(`No script found in ${file}`);
  new vm.Script(script, { filename: file });
  const art = script.indexOf('ARTWORK SHARED BY ALL SCREENS'), from = script.indexOf('(() => {');
  if (art < 0 || from < 0) throw new Error('The section headings in the script have moved. tests/game.mjs reads the simulation between them.');
  return new Function(`${script.slice(from + 8, script.lastIndexOf('/*', art))}\nreturn { ${NAMES.join(', ')} };`)();
}

/** A repeatable source of chance, so a failure can be played back. */
export function dice(seed) { let s = seed; const roll = () => (s = s * 48271 % 2147483647) / 2147483647; return { roll, bell: () => { let t = 0; for (let i = 0; i < 12; i++) t += roll(); return t - 6; } }; }
