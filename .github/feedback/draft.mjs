// Gives one ticket to Claude and leaves behind a patch and a report.
//
// This is the only step that holds the Claude credential, and it has no way to
// publish: no GitHub token, no shell for the agent, and edits to two files only.
// Run: node .github/feedback/draft.mjs issue.json comments.json output-folder
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { guard, MAY_CHANGE } from './guard.mjs';
import { operators } from './operators.mjs';

const MODEL = 'claude-opus-5-5', TRIES = 3, DOLLARS_A_TRY = '4', MINUTES_A_TRY = 15;
const REPORT = {
  type: 'object', additionalProperties: false, required: ['outcome', 'title', 'summary', 'reply'],
  properties: { outcome: { type: 'string', enum: ['changed', 'no_change', 'question'] }, title: { type: 'string' }, summary: { type: 'string' }, reply: { type: 'string' } },
};
const [issueFile, commentsFile, out] = process.argv.slice(2), here = import.meta.dirname, repo = process.cwd();
const read = f => JSON.parse(fs.readFileSync(f, 'utf8')), git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 1 << 27 });

/** What a person sees on GitHub is what the agent gets: no comments in the markup, no invisible characters. */
const plain = text => String(text || '').replace(/<!--[\s\S]*?(-->|$)/g, '').replace(/[\u00AD\u061C\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF\u{E0000}-\u{E007F}]/gu, '').replace(/\r/g, '').trim().slice(0, 6000);

function brief() {
  const issue = read(issueFile), owner = process.env.GITHUB_REPOSITORY_OWNER;
  const talk = read(commentsFile).filter(c => c.user && (c.user.login === issue.user.login || c.user.login === owner)).slice(-10).map(c => ({ from: c.user.login === owner ? 'the owner' : 'the player', text: plain(c.body) }));
  const ticket = JSON.stringify({ number: issue.number, title: plain(issue.title).slice(0, 200), text: plain(issue.body), ...(talk.length ? { later_comments: talk } : {}) }, null, 2);
  return `${fs.readFileSync(path.join(here, 'prompt.md'), 'utf8')}\n## The ticket\n\n<ticket>\n${ticket.replace(/</g, '\\u003c')}\n</ticket>\n`;
}

/** Only what the program needs, so nothing else in this job can leak into the run. */
const KEEP = ['PATH', 'HOME', 'USER', 'LANG', 'TMPDIR', 'ANTHROPIC_API_KEY', 'CLAUDE_CODE_OAUTH_TOKEN', 'ANTHROPIC_BASE_URL', 'Path', 'USERPROFILE', 'APPDATA', 'LOCALAPPDATA', 'SystemRoot', 'TEMP', 'TMP', 'COMSPEC'];
const env = Object.fromEntries(KEEP.filter(k => process.env[k]).map(k => [k, process.env[k]]));
Object.assign(env, { CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1', DISABLE_AUTOUPDATER: '1' });

/* The job's own environment holds the credential, so the file tools must not reach past the repository. */
const LOCKED = JSON.stringify({ permissions: { blockReadsOutsideWorkingDirectories: true, deny: ['Read(//proc/**)'] } });

function ask(text, session) {
  const args = ['-p', '--model', MODEL, '--effort', 'high', '--tools', 'Read,Grep,Glob,Edit', '--allowedTools', ...MAY_CHANGE.map(f => `Edit(./${f})`), '--permission-mode', 'dontAsk',
    '--setting-sources', 'project', '--settings', LOCKED, '--strict-mcp-config', '--max-budget-usd', DOLLARS_A_TRY, '--output-format', 'json', '--json-schema', JSON.stringify(REPORT), ...(session ? ['--resume', session] : [])];
  const r = spawnSync('claude', args, { input: text, encoding: 'utf8', env, cwd: repo, timeout: MINUTES_A_TRY * 60e3, maxBuffer: 1 << 27 });
  let a; try { a = JSON.parse(r.stdout); } catch { throw new Error(`Claude gave no answer (exit ${r.status}${r.error ? `, ${r.error.message}` : ''}). ${String(r.stderr).slice(-400)}`); }
  console.log(`Claude: ${a.subtype}, ${a.num_turns} turns, $${(a.total_cost_usd || 0).toFixed(2)}${a.permission_denials?.length ? `, refused ${a.permission_denials.map(d => `${d.tool_name} ${JSON.stringify(d.tool_input).slice(0, 120)}`).join('; ')}` : ''}`);
  if (a.is_error || !a.structured_output) throw new Error(`Claude stopped early: ${a.subtype}. ${String(a.result || '').slice(0, 400)}`);
  return { session: a.session_id, cost: a.total_cost_usd || 0, report: a.structured_output };
}

/** Stop if any recognisable piece of the credential is in what we are about to hand on. */
function noSecrets(text) {
  for (const k of ['ANTHROPIC_API_KEY', 'CLAUDE_CODE_OAUTH_TOKEN']) {
    const s = process.env[k]; if (!s || s.length < 24) continue;
    for (const form of [s, [...s].reverse().join(''), Buffer.from(s).toString('base64'), Buffer.from(s).toString('hex')]) for (let i = 0; i + 16 <= form.length; i += 4) if (text.includes(form.slice(i, i + 16))) throw new Error('The draft contains part of a credential. Nothing was passed on.');
  }
}

let text = brief(), session, spent = 0, done;
for (let n = 1; n <= TRIES && !done; n++) {
  const a = ask(text, session); session = a.session; spent += a.cost;
  if (a.report.outcome === 'changed' && !git('diff', '--name-only', '--', ...MAY_CHANGE).trim()) a.report.outcome = 'no_change';
  if (a.report.outcome !== 'changed') { git('checkout', '--', ...MAY_CHANGE); done = a.report; break; }
  const limits = guard(), wrong = limits.length ? limits : operators(repo);
  if (!wrong.length) { done = a.report; break; }
  console.log(`Try ${n} did not pass:\n${wrong.join('\n')}`);
  text = `Your change did not pass the checks:\n\n${wrong.join('\n')}\n\nFix the cause in index.html or README.md, or undo the change if it cannot be made to work, then report again in full.`;
}
const patch = done?.outcome === 'changed' ? git('diff', '--', ...MAY_CHANGE) : '';
done ||= { outcome: 'failed', title: 'No draft passed the checks', summary: `The agent tried ${TRIES} times, and each draft broke a check. The last problem was:\n\n${text.split('\n\n').slice(1, -1).join('\n\n')}`, reply: 'Thank you. The agent could not turn this into a working change, so a person will look at it.' };
noSecrets(patch + JSON.stringify(done));
fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, 'change.patch'), patch); fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(done, null, 2));
console.log(`Outcome: ${done.outcome}. ${done.title}. Cost about $${spent.toFixed(2)}.`);
