// Turns a checked draft into a pull request, or tells the player why there is none.
// This job can publish, so it runs nothing the agent wrote and treats the
// agent's report as plain text.
// Run by .github/workflows/feedback.yml
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { guard } from './guard.mjs';

const dir = process.argv[2], { ISSUE, SEAL, CHECKS, RUN, GITHUB_REPOSITORY: REPO, GITHUB_REPOSITORY_OWNER: OWNER } = process.env;
if (!/^\d+$/.test(ISSUE || '')) throw new Error('No ticket number.');
const run = (cmd, ...args) => execFileSync(cmd, args, { encoding: 'utf8', maxBuffer: 1 << 26 }).trim(), attempt = fn => { try { return fn(); } catch (e) { console.log(`Skipped: ${String(e.stderr || e.message).trim().split('\n')[0]}`); return null; } };

/** Plain words only: no mentions, no links, no markup, no cross-references. */
const safe = (text, most = 4000) => String(text || '').replace(/<!--[\s\S]*?(-->|$)/g, '').replace(/[<>]/g, c => c === '<' ? '&lt;' : '&gt;').replace(/@(?=\w)/g, '@\u200B').replace(/#(?=\d)/g, '#\u200B').replace(/:\/\//g, ':\u200B//').replace(/\bwww\./gi, 'www\u200B.').replace(/([[\]!])/g, '\\$1').replace(/^(\s*)([#>=|+*_-]{1,})/gm, '$1\\$2').slice(0, most).trim();
/** The agent's words stay visibly its own, whatever they say. */
const quoted = text => safe(text).split('\n').map(l => `> ${l}`).join('\n');
const label = (...names) => run('gh', 'api', `repos/${REPO}/issues/${ISSUE}/labels`, ...names.flatMap(n => ['-f', `labels[]=${n}`]), '--silent');
const say = text => { const f = path.join(process.env.RUNNER_TEMP, 'comment.md'); fs.writeFileSync(f, text); run('gh', 'issue', 'comment', ISSUE, '--repo', REPO, '--body-file', f); };
const leave = text => { say(text); label('needs-owner'); console.log(text); };

attempt(() => run('gh', 'api', '-X', 'DELETE', `repos/${REPO}/issues/${ISSUE}/labels/agent`, '--silent'));      // so it can be asked again
const file = f => path.join(dir, f), drafted = fs.existsSync(file('report.json'));
if (!drafted) { leave(`The agent ran into a problem and drafted nothing, so this waits for a person. [What happened](${RUN})`); process.exit(0); }

const patch = fs.readFileSync(file('change.patch')), raw = fs.readFileSync(file('report.json'));
if (createHash('sha256').update(patch).update(raw).digest('hex') !== SEAL) throw new Error('The draft is not the one the agent handed in.');
const report = JSON.parse(raw);

if (report.outcome !== 'changed') leave(`${safe(report.reply, 1500)}\n\n<sub>Written by an agent. The owner has been told and may see it differently.</sub>`);
else if (CHECKS !== 'success') leave(`Thank you. The agent drafted a change, but it did not pass the checks, so a person will look at it. [What happened](${RUN})`);
else {
  const branch = `feedback/${ISSUE}`, title = safe(report.title, 72), body = path.join(process.env.RUNNER_TEMP, 'body.md');
  run('git', 'switch', '-c', branch); run('git', 'apply', '--index', file('change.patch'));
  const wrong = guard(); if (wrong.length) throw new Error(`The draft breaks the limits:\n${wrong.join('\n')}`);
  run('git', '-c', 'user.name=github-actions[bot]', '-c', 'user.email=41898282+github-actions[bot]@users.noreply.github.com', 'commit', '-m', report.title.replace(/\s+/g, ' ').slice(0, 72), '-m', `For ticket ${ISSUE}.`, '-m', 'Co-Authored-By: Claude <noreply@anthropic.com>');
  run('git', 'push', '--force', 'origin', `HEAD:refs/heads/${branch}`);
  fs.writeFileSync(body, `Closes #${ISSUE}\n\n**The agent's account of it:**\n\n${quoted(report.summary)}\n\n**To try it:** download \`try-it\` from [this run](${RUN}), unzip it and open \`index.html\`. It has pictures of every contract too.\n\n**Checked already:** simulated operators played all 56 pairings of ground and machine, the page started every contract in Chrome without errors, and the change adds no network access, links or hidden text.\n\n**For you to judge:** whether the player is right, and whether it is still a good game.\n\n<sub>Drafted by an agent from a public ticket. Nothing goes live until you merge it.</sub>\n`);
  const open = JSON.parse(run('gh', 'pr', 'list', '--repo', REPO, '--head', branch, '--state', 'open', '--json', 'url'))[0];
  const url = open ? (run('gh', 'pr', 'edit', open.url, '--title', title, '--body-file', body), open.url) : run('gh', 'pr', 'create', '--repo', REPO, '--base', 'main', '--head', branch, '--title', title, '--body-file', body);
  attempt(() => run('gh', 'pr', 'edit', url, '--add-reviewer', OWNER));
  attempt(() => run('gh', 'api', '-X', 'DELETE', `repos/${REPO}/issues/${ISSUE}/labels/needs-owner`, '--silent'));
  say(`${safe(report.reply, 1500)}\n\nThe change is drafted in ${url} and waits for the owner.\n\n<sub>Written by an agent.</sub>`); console.log(url);
}
