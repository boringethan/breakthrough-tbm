// Runs the simulated operators on drafted code, sealed off from everything:
// no network, nothing writable, no view of the job that started it.
// Run: node .github/feedback/operators.mjs
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

/** What went wrong, or an empty list. On GitHub it uses a locked container, elsewhere Node's own permission limits. */
export function operators(repo = process.cwd()) {
  const [cmd, args] = process.env.CI
    ? ['docker', ['run', '--rm', '--network', 'none', '--read-only', '--cap-drop', 'ALL', '--security-opt', 'no-new-privileges', '--user', '65534:65534', '--memory', '1g', '--cpus', '2', '--pids-limit', '64', '--volume', `${repo}:/game:ro`, '--workdir', '/game', 'node:24-alpine', 'node', 'tests/drive.mjs']]
    : [process.execPath, ['--permission', `--allow-fs-read=${repo}`, 'tests/drive.mjs']];
  const r = spawnSync(cmd, args, { encoding: 'utf8', cwd: repo, env: { PATH: process.env.PATH || process.env.Path, SystemRoot: process.env.SystemRoot }, timeout: 5 * 60e3, maxBuffer: 1 << 24 });
  return r.status === 0 ? [] : [`${r.stdout}\n${r.stderr}${r.error ? `\n${r.error.message}` : ''}`.trim().slice(-3000)];
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const wrong = operators(); console.log(wrong.length ? wrong[0] : 'Every contract keeps its promises.'); process.exit(wrong.length);
}
