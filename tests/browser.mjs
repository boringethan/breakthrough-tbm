// Drives a headless Chrome over its debugging socket. No packages needed.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const PLACES = [process.env.CHROME_PATH, '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'];
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css' };
export const wait = ms => new Promise(r => setTimeout(r, ms));

/** Serve a folder on a free local port. */
export function serve(dir) {
  const root = path.resolve(dir);
  const server = http.createServer((req, res) => {
    const file = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
    if (!file.startsWith(root + path.sep) || !fs.existsSync(file)) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' }).end(fs.readFileSync(file));
  });
  return new Promise(r => server.listen(0, '127.0.0.1', () => r({ url: `http://127.0.0.1:${server.address().port}`, close: () => server.close() })));
}

export async function openBrowser() {
  const exe = PLACES.find(p => p && fs.existsSync(p)); if (!exe) throw new Error('Chrome not found. Set CHROME_PATH.');
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'tbm-'));
  const child = spawn(exe, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${home}`, '--no-first-run', '--no-default-browser-check', '--mute-audio', '--hide-scrollbars', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  let said = ''; child.stderr.on('data', d => { said = (said + d).slice(-2000); });
  // A cold start on a busy machine can take a good part of a minute.
  const note = path.join(home, 'DevToolsActivePort'); let port = '';
  for (const end = Date.now() + 90e3; !port; await wait(100)) {
    if (child.exitCode !== null || Date.now() > end) { child.kill(); throw new Error(`Chrome did not start (${child.exitCode === null ? 'gave up waiting' : `exit ${child.exitCode}`}).\n${said}`); }
    try { port = fs.readFileSync(note, 'utf8').match(/^\d+(?=\n)/)?.[0] || ''; } catch { /* not written yet */ }
  }
  return {
    /** A page with its errors, warnings and network hosts recorded. */
    async page(width = 1280, height = 800, scale = 1) {
      const info = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json(), ws = new WebSocket(info.webSocketDebuggerUrl);
      await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
      let id = 0; const calls = new Map(), problems = [], hosts = new Set();
      ws.onmessage = e => {
        const m = JSON.parse(e.data); if (m.id) { const c = calls.get(m.id); calls.delete(m.id); m.error ? c.j(new Error(m.error.message)) : c.r(m.result); return; }
        if (m.method === 'Runtime.exceptionThrown') problems.push('error: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).split('\n').slice(0, 3).join(' | '));
        if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning', 'assert'].includes(m.params.type)) problems.push(`console ${m.params.type}: ` + m.params.args.map(a => a.value ?? a.description).join(' '));
        if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') problems.push('log: ' + m.params.entry.text + ' ' + (m.params.entry.url || ''));
        if (m.method === 'Network.requestWillBeSent') { const u = new URL(m.params.request.url); if (/^https?:|^wss?:/.test(u.protocol)) hosts.add(u.host); }
      };
      const send = (method, params = {}) => new Promise((r, j) => { calls.set(++id, { r, j }); ws.send(JSON.stringify({ id, method, params })); });
      for (const d of ['Page', 'Runtime', 'Log', 'Network']) await send(d + '.enable');
      const size = (w, h, s = 1, mobile = false) => send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: s, mobile }); await size(width, height, scale);
      const KEYS = { Space: [' ', 32], Escape: ['Escape', 27], ArrowUp: ['ArrowUp', 38], ArrowDown: ['ArrowDown', 40], ArrowLeft: ['ArrowLeft', 37], ArrowRight: ['ArrowRight', 39] };
      const key = (type, code) => { const [k, n] = KEYS[code] || [code.slice(3).toLowerCase(), code.charCodeAt(3)]; return send('Input.dispatchKeyEvent', { type, code, key: k, windowsVirtualKeyCode: n, ...(type === 'keyDown' && k.length === 1 ? { text: k } : {}) }); };
      const p = {
        send, size, problems, hosts,
        async go(url) { const done = new Promise(r => { const on = e => { if (JSON.parse(e.data).method === 'Page.loadEventFired') { ws.removeEventListener('message', on); r(); } }; ws.addEventListener('message', on); }); await send('Page.navigate', { url }); await done; await wait(250); },
        async run(expression) { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; },
        async click(selector) { const q = await p.run(`(() => { const e = document.querySelector(${JSON.stringify(selector)}); if (!e) return null; e.scrollIntoView({ block: 'center', inline: 'center' }); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`); if (!q) throw new Error('Nothing to click: ' + selector); await wait(60); for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x: q[0], y: q[1], button: 'left', clickCount: 1 }); },
        down: c => key('keyDown', c), up: c => key('keyUp', c), async press(c, ms = 40) { await key('keyDown', c); await wait(ms); await key('keyUp', c); }, text: t => send('Input.insertText', { text: t }),
        async shot(file) { const r = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(file, Buffer.from(r.data, 'base64')); return file; },
        close: () => ws.close(),
      };
      return p;
    },
    async close() { child.kill(); await wait(400); try { fs.rmSync(home, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* Chrome may still hold a file */ } },
  };
}
