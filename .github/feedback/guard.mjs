// The limits on a drafted change. A ticket is a stranger's text, so whatever it
// talked the agent into, only an ordinary edit to the game gets past here.
// Run: node .github/feedback/guard.mjs [commit to compare with]
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

export const MAY_CHANGE = ['index.html', 'README.md'];
const MOST_LINES = 700;
const HIDDEN = /[\u00AD\u061C\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF\u{E0000}-\u{E007F}]/u;
/* The page needs none of these today. One more than before is a question for a person. */
const NO_MORE_OF = {
  'network access': /\b(fetch|importScripts)\s*\(|\b(XMLHttpRequest|WebSocket|WebTransport|EventSource|sendBeacon|RTCPeerConnection|serviceWorker|SharedWorker)\b|\bnew\s+Worker\b/g,
  'code built from text': /\beval\s*\(|\bFunction\s*\(|\bimport\s*\(|\b(atob|btoa|unescape)\s*\(|fromCharCode|fromCodePoint|\bset(Timeout|Interval)\s*\(\s*['"`]/g,
  'leaving the page': /\blocation\b\s*(=|\.\s*(href|assign|replace))|\bwindow\.open\b|\bdocument\.(write|cookie|domain)\b|\bpostMessage\b|javascript:/g,
  'embedded content': /<\s*(script|iframe|object|embed|form|link|meta|base|video|audio)\b/gi,
  'a link': /\bhref\b/gi,
};
/* The same for both files. Addresses and characters in disguise would slip past the list above. */
const NO_MORE_ANYWHERE = {
  'a web address': /\bhttps?:/gi,
  'characters written as codes': /\\x[0-9a-f]{2}|\\u\{?[0-9a-f]|&#\w|&(colon|sol|bsol|commat|lbrack|lpar);/gi,
};
const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 1 << 27 });
const hosts = text => new Set([...text.matchAll(/(?:https?:)?\/\/([a-z0-9.-]+\.[a-z]{2,})/gi)].map(m => m[1].toLowerCase()));
const count = (text, pattern) => (text.match(pattern) || []).length;
const line = (text, start) => text.split('\n').find(l => l.startsWith(start)) || '';

/** Everything wrong with the working tree, compared with a commit. An empty list means it may go on. */
export function guard(base = 'HEAD') {
  const wrong = [], changed = git('status', '--porcelain', '-z', '--untracked-files=all').split('\0').filter(Boolean).map(l => l.slice(3));
  for (const f of new Set([...changed, ...git('diff', '--name-only', '-z', base).split('\0').filter(Boolean)])) if (!MAY_CHANGE.includes(f)) wrong.push(`${f} is not one of the files a ticket may change (${MAY_CHANGE.join(', ')}).`);
  const added = git('diff', '--unified=0', base, '--', ...MAY_CHANGE).split('\n').filter(l => l[0] === '+' && !l.startsWith('+++')).map(l => l.slice(1));
  const size = git('diff', '--numstat', base, '--', ...MAY_CHANGE).split('\n').filter(Boolean).reduce((n, l) => n + l.split('\t').slice(0, 2).reduce((a, b) => a + (+b || 0), 0), 0);
  if (size > MOST_LINES) wrong.push(`The change touches ${size} lines. The limit is ${MOST_LINES}.`);
  if (added.some(l => HIDDEN.test(l))) wrong.push('The change adds invisible characters.');
  for (const f of MAY_CHANGE) {
    const was = git('show', `${base}:${f}`), now = fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n'), before = hosts(was);
    for (const h of hosts(now)) if (!before.has(h)) wrong.push(`${f} now mentions ${h}. Name sources in words, without a link.`);
    const longest = Math.max(...was.split('\n').map(l => l.length)); if (now.split('\n').some(l => l.length > longest)) wrong.push(`${f} has a line longer than any before (${longest} characters).`);
    const rules = f === 'index.html' ? { ...NO_MORE_ANYWHERE, ...NO_MORE_OF } : NO_MORE_ANYWHERE;
    for (const what in rules) if (count(now, rules[what]) > count(was, rules[what])) wrong.push(`The change to ${f} adds ${what}.`);
    if (f !== 'index.html') continue;
    for (const start of ['<meta http-equiv="Content-Security-Policy"', 'const REPO = ']) if (line(was, start) !== line(now, start)) wrong.push(`The line starting ${start} must stay as it is.`);
  }
  return wrong;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const wrong = guard(process.argv[2]); if (wrong.length) { console.log(`Not allowed:\n- ${wrong.join('\n- ')}`); process.exit(1); }
  console.log('Nothing in this change is off limits.');
}
