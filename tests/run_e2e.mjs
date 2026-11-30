import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';

const PORT = 9333;
const URL = process.argv[2] || 'http://127.0.0.1:8765/tests/runner.html';

const chrome = spawn('google-chrome', [
  '--headless=new', '--disable-gpu', '--no-sandbox',
  `--remote-debugging-port=${PORT}`,
  '--user-data-dir=/tmp/jeb-chrome-e2e',
  URL
], { stdio: ['ignore', 'pipe', 'pipe'] });

let err = '';
chrome.stderr.on('data', (d) => { err += d.toString(); });

async function json(path) {
  const r = await fetch('http://127.0.0.1:' + PORT + path);
  if (!r.ok) throw new Error('cdp ' + r.status);
  return r.json();
}

try {
  let targets;
  for (let i = 0; i < 40; i++) {
    try { targets = await json('/json'); if (targets && targets.length) break; } catch {}
    await sleep(150);
  }
  if (!targets || !targets.length) throw new Error('no cdp targets\n' + err.slice(-500));
  const page = targets.find((t) => t.type === 'page') || targets[0];
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.addEventListener('open', res); ws.addEventListener('error', rej); });
  const evalId = 1;
  const expr = `(async () => {
    for (let i = 0; i < 80; i++) {
      if (document.title === 'PASS' || document.title === 'FAIL') break;
      await new Promise(r => setTimeout(r, 200));
    }
    const out = document.getElementById('out');
    return { title: document.title, text: out ? out.innerText : document.body.innerText };
  })()`;
  const result = await new Promise((res, rej) => {
    const t = setTimeout(() => rej(new Error('eval timeout')), 20000);
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id === evalId) {
        clearTimeout(t);
        if (msg.error) rej(new Error(JSON.stringify(msg.error)));
        else res(msg.result);
      }
    });
    ws.send(JSON.stringify({ id: evalId, method: 'Runtime.evaluate', params: { expression: expr, awaitPromise: true, returnByValue: true } }));
  });
  const val = result.result && result.result.value;
  console.log('TITLE', val && val.title);
  console.log(val && val.text);
  if (!val || val.title !== 'PASS') process.exitCode = 1;
  else console.log('E2E_OK');
  ws.close();
} catch (e) {
  console.error(e);
  process.exitCode = 1;
} finally {
  chrome.kill('SIGKILL');
}
