// Turns a checked draft into a pull request, or tells the player why there is none.
// This job can publish, so it runs nothing the agent wrote and treats the
// agent's report as plain text.
// Run by .github/workflows/feedback.yml
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { guard } from './guard.mjs';

const dir = process.argv[2], { ISSUE, HAVE, SEAL, CHECKS, RUN, GITHUB_REPOSITORY: REPO, GITHUB_REPOSITORY_OWNER: OWNER } = process.env;
if (!/^\d+$/.test(ISSUE || '')) throw new Error('No ticket number.');
const run = (cmd, ...args) => execFileSync(cmd, args, { encoding: 'utf8', maxBuffer: 1 << 26 }).trim(), attempt = fn => { try { return fn(); } catch (e) { console.log(`Skipped: ${String(e.stderr || e.message).trim().split('\n')[0]}`); return null; } };

/** Plain words only: no mentions, no links, no markup, no cross-references. */
const safe = (text, most = 4000) => String(text || '').replace(/<!--[\s\S]*?(-->|$)/g, '').replace(/[<>]/g, c => c === '<' ? '&lt;' : '&gt;').replace(/@(?=\w)/g, '@\u200B').replace(/#(?=\d)/g, '#\u200B').replace(/\bGH-(?=\d)/gi, 'GH\u200B-').replace(/:\/\//g, ':\u200B//').replace(/\bwww\./gi, 'www\u200B.').replace(/([[\]!])/g, '\\$1').replace(/^(\s*)([#>=|+*_-]{1,})/gm, '$1\\$2').slice(0, most).trim();
/** The agent's words stay visibly its own, whatever they say. */
const quoted = text => safe(text).split('\n').map(l => `> ${l}`).join('\n');
const heading = text => String(text || '').replace(/[@#<>`]/g, '').replace(/\bGH-(?=\d)/gi, '').replace(/\s+/g, ' ').trim().slice(0, 72) || 'Change from a ticket';

const api = (method, where, ...rest) => run('gh', 'api', '-X', method, `repos/${REPO}/${where}`, '--silent', ...rest), ticket = `issues/${ISSUE}`;
const note = (name, text) => { const f = path.join(process.env.RUNNER_TEMP, name); fs.writeFileSync(f, text); return f; };
const say = text => run('gh', 'issue', 'comment', ISSUE, '--repo', REPO, '--body-file', note('comment.md', text));
/** A person has to look. Assigning the ticket is what makes GitHub tell the owner. */
const leave = text => { if (text) say(text); api('POST', `${ticket}/labels`, '-f', 'labels[]=needs-owner'); api('POST', `${ticket}/assignees`, '-f', `assignees[]=${OWNER}`); console.log(text || 'Left for the owner.'); };

function handOver() {
  const file = f => path.join(dir, f);
  if (HAVE !== 'true') return leave('');                                      // no Claude credential yet, so nothing was tried
  if (!fs.existsSync(file('report.json'))) return leave(`The agent ran into a problem and drafted nothing, so this waits for a person. [What happened](${RUN})`);
  const patch = fs.readFileSync(file('change.patch')), raw = fs.readFileSync(file('report.json'));
  if (createHash('sha256').update(patch).update(raw).digest('hex') !== SEAL) throw new Error('The draft is not the one the agent handed in.');
  const report = JSON.parse(raw);
  if (report.outcome !== 'changed') return leave(`${safe(report.reply, 1500)}\n\n<sub>Written by an agent. The owner has been told and may see it differently.</sub>`);
  if (CHECKS !== 'success') return leave(`Thank you. The agent drafted a change, but it did not pass the checks, so a person will look at it. [What happened](${RUN})`);

  const branch = `feedback/${ISSUE}`, title = heading(report.title);
  run('git', 'switch', '-c', branch); run('git', 'apply', '--index', file('change.patch'));
  const wrong = guard(); if (wrong.length) throw new Error(`The draft breaks the limits:\n${wrong.join('\n')}`);
  run('git', '-c', 'user.name=github-actions[bot]', '-c', 'user.email=41898282+github-actions[bot]@users.noreply.github.com', 'commit', '-m', title, '-m', `For ticket ${ISSUE}.`, '-m', 'Co-Authored-By: Claude <noreply@anthropic.com>');
  run('git', 'push', '--force', 'origin', `HEAD:refs/heads/${branch}`);
  const body = note('body.md', `Closes #${ISSUE}

**The agent's account of it:**

${quoted(report.summary)}

**To try it:** download \`try-it\` from [this run](${RUN}), unzip it and open \`index.html\`. It has pictures of every contract too.

**Checked already:** simulated operators played all 56 pairings of ground and machine, and the page started every contract in Chrome without errors. An automatic check found no network access, links or hidden text in the change. It knows the usual tricks, not every trick. GitHub may offer to run a workflow on this page: it repeats the same checks, so that is up to you.

**For you to judge:** whether the player is right, whether it is still a good game, and whether every line of the change belongs there.

<sub>Drafted by an agent from a public ticket. Nothing goes live until you merge it.</sub>
`);
  const open = JSON.parse(run('gh', 'pr', 'list', '--repo', REPO, '--head', branch, '--state', 'open', '--json', 'url'))[0];
  const url = open ? open.url : run('gh', 'pr', 'create', '--repo', REPO, '--base', 'main', '--head', branch, '--title', title, '--body-file', body), pull = `pulls/${url.split('/').pop()}`;
  if (open) api('PATCH', pull, '-f', `title=${title}`, '-F', `body=@${body}`);
  api('POST', `${pull}/requested_reviewers`, '-f', `reviewers[]=${OWNER}`);
  attempt(() => api('DELETE', `${ticket}/labels/needs-owner`)); attempt(() => api('DELETE', `${ticket}/assignees`, '-f', `assignees[]=${OWNER}`));
  say(`${safe(report.reply, 1500)}\n\nThe change is drafted in ${url} and waits for the owner.\n\n<sub>Written by an agent.</sub>`); console.log(url);
}

attempt(() => api('DELETE', `${ticket}/labels/agent`));                       // so it can be asked again
try { handOver(); } catch (e) {
  leave(`Thank you. The agent looked at this, but handing over its work failed, so a person will look at it. [What happened](${RUN})`); throw e;
}
