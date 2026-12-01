import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { writeFileSync, mkdirSync } from 'node:fs';

const PORT = 9334;
const BASE = 'http://127.0.0.1:8765/site/index.html';
mkdirSync('/workspace/jebkhata/shots', { recursive: true });

const chrome = spawn('google-chrome', [
  '--headless=new', '--disable-gpu', '--no-sandbox',
  `--remote-debugging-port=${PORT}`,
  '--user-data-dir=/tmp/jeb-chrome-shots',
  '--window-size=390,844',
  '--hide-scrollbars',
  BASE
], { stdio: ['ignore', 'pipe', 'pipe'] });

async function json(path) {
  const r = await fetch('http://127.0.0.1:' + PORT + path);
  if (!r.ok) throw new Error('cdp ' + r.status);
  return r.json();
}

function rpc(ws) {
  let id = 0;
  const pending = new Map();
  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { res, rej } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) rej(new Error(JSON.stringify(msg.error)));
      else res(msg.result);
    }
  });
  return (method, params) => new Promise((res, rej) => {
    const i = ++id;
    pending.set(i, { res, rej });
    ws.send(JSON.stringify({ id: i, method, params }));
  });
}

try {
  let targets;
  for (let i = 0; i < 40; i++) {
    try { targets = await json('/json'); if (targets && targets.length) break; } catch {}
    await sleep(150);
  }
  const page = targets.find((t) => t.type === 'page') || targets[0];
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.addEventListener('open', res); ws.addEventListener('error', rej); });
  const call = rpc(ws);
  await call('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(600);

  async function shot(name) {
    const r = await call('Page.captureScreenshot', { format: 'png', fromSurface: true });
    writeFileSync('/workspace/jebkhata/shots/' + name, Buffer.from(r.data, 'base64'));
    console.log('wrote', name);
  }

  async function ev(expr) {
    const r = await call('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails));
    return r.result && r.result.value;
  }


  async function closeSub() {
    await ev(`(async()=>{
      for (let i=0;i<6;i++){
        const b=document.querySelector('[data-act="close-sub"]');
        if(!b) break;
        b.click();
        await new Promise(r=>setTimeout(r,180));
      }
      return true;
    })()`);
  }
  async function goNav(v) {
    await closeSub();
    await ev(`(async()=>{ document.querySelector('[data-act="nav"][data-v="` + v + `"]')?.click(); await new Promise(r=>setTimeout(r,350)); return true; })()`);
  }

  // Wait for app boot (setup)
  await ev(`(async()=>{ for(let i=0;i<40;i++){ if(document.querySelector('[data-act]')) return true; await new Promise(r=>setTimeout(r,150)); } return false; })()`);
  await shot('01-setup-welcome.png');

  // Set sample path: name is already Sohit, go next, set pin 2468 twice, pick demo, start
  await ev(`(async()=>{
    const n=document.getElementById('setup-name'); if(n){ n.value='Sohit'; n.dispatchEvent(new Event('input')); }
    document.querySelector('[data-act="setup-next"]').click();
    await new Promise(r=>setTimeout(r,200));
    return true;
  })()`);
  await shot('02-setup-pin.png');

  await ev(`(async()=>{
    function tap(k){ const b=[...document.querySelectorAll('[data-act="pin-key"]')].find(x=>x.getAttribute('data-k')===k); if(b) b.click(); }
    for (const k of ['2','4','6','8','✓']) tap(k);
    await new Promise(r=>setTimeout(r,200));
    for (const k of ['2','4','6','8','✓']) tap(k);
    await new Promise(r=>setTimeout(r,300));
    return document.body.innerText.slice(0,80);
  })()`);
  await shot('03-setup-ready.png');

  await ev(`(async()=>{
    document.querySelector('[data-act="set-demo"][data-v="1"]').click();
    await new Promise(r=>setTimeout(r,150));
    document.querySelector('[data-act="setup-finish"]').click();
    for(let i=0;i<40;i++){
      if(document.querySelector('.summary')) return 'home';
      await new Promise(r=>setTimeout(r,150));
    }
    return 'not-home';
  })()`);
  await sleep(400);
  await shot('04-home.png');

  await ev(`(async()=>{ document.querySelector('[data-act="open-add"]').click();
    for(let i=0;i<30;i++){ if(document.querySelector('.pad-wrap')) return 'add'; await new Promise(r=>setTimeout(r,100)); }
    return 'no'; })()`);
  await sleep(300);
  await shot('05-add-expense.png');

  // pick chai and type 20
  await ev(`(async()=>{
    const chai=[...document.querySelectorAll('[data-act="cat"]')].find(x=>x.getAttribute('data-id')==='chai');
    if(chai) chai.click();
    await new Promise(r=>setTimeout(r,200));
    return 'ok';
  })()`);
  await shot('06-add-chai-selected.png');

  await ev(`document.querySelector('[data-act="close-add"]').click(); Promise.resolve(1)`);
  await sleep(250);
  await ev(`(async()=>{ document.querySelector('[data-act="nav"][data-v="mine"]').click();
    for(let i=0;i<20;i++){ if(document.querySelector('.tilegrid')) return 'mine'; await new Promise(r=>setTimeout(r,100)); }
    return 'no'; })()`);
  await sleep(250);
  await shot('07-mine.png');

  await ev(`(async()=>{ document.querySelector('[data-act="nav"][data-v="reports"]').click();
    await new Promise(r=>setTimeout(r,400)); return 'r'; })()`);
  await shot('08-reports.png');

  await goNav('mine');
  await ev(`(async()=>{
    document.querySelector('[data-act="open"][data-sub="loans"]')?.click();
    await new Promise(r=>setTimeout(r,400));
    return 'loans';
  })()`);
  await shot('09-loans.png');

  await goNav('mine');
  await ev(`(async()=>{
    document.querySelector('[data-act="open"][data-sub="udhaar"]')?.click();
    await new Promise(r=>setTimeout(r,400));
    return 'udhaar';
  })()`);
  await shot('10-udhaar.png');

  await goNav('home');
  await ev(`(async()=>{
    document.querySelector('[data-act="open"][data-sub="inbox"]')?.click();
    await new Promise(r=>setTimeout(r,350));
    return 'inbox';
  })()`);
  await shot('11-inbox.png');

  await goNav('home');
  await ev(`(async()=>{
    document.querySelector('[data-act="open"][data-sub="forecast"]')?.click();
    await new Promise(r=>setTimeout(r,350));
    return 'forecast';
  })()`);
  await shot('12-forecast.png');

  await goNav('accounts');
  await shot('13-accounts.png');

  await goNav('mine');
  await ev(`(async()=>{
    document.querySelector('[data-act="open"][data-sub="gmail"]')?.click();
    await new Promise(r=>setTimeout(r,350));
    return 'gmail';
  })()`);
  await shot('14-gmail.png');

  await goNav('home');
  await shot('15-home-v2.png');

  await goNav('mine');
  await shot('16-mine-v2.png');


  // Extra viewports: small phone and foldable/tablet-ish
  async function setSize(w, h) {
    await call('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 2, mobile: w < 700 });
    await sleep(250);
  }
  await goNav('home');
  await ev(`(async()=>{ document.querySelector('[data-act="close-add"]')?.click(); await new Promise(r=>setTimeout(r,100)); return 1; })()`);
  for (const [w,h,tag] of [[360,780,'360'],[853,1024,'fold']]) {
    await setSize(w,h);
    await goNav('home');
    await shot('17-home-' + tag + '.png');
    await ev(`(async()=>{ document.querySelector('[data-act="open-add"]')?.click();
      for(let i=0;i<25;i++){ if(document.querySelector('.add')) return 'add'; await new Promise(r=>setTimeout(r,80)); }
      return 'no'; })()`);
    await sleep(200);
    await shot('18-add-' + tag + '.png');
    await ev(`document.querySelector('[data-act="close-add"]')?.click(); Promise.resolve(1)`);
    await sleep(150);
  }
  await setSize(390,844);
  await ev(`(async()=>{ document.querySelector('[data-act="open-add"]')?.click();
    for(let i=0;i<25;i++){ if(document.querySelector('.add')) return 'add'; await new Promise(r=>setTimeout(r,80)); }
    return 'no'; })()`);
  await sleep(200);
  await shot('19-add-v3.png');

  console.log('SHOTS_OK');

  ws.close();
} catch (e) {
  console.error(e);
  process.exitCode = 1;
} finally {
  chrome.kill('SIGKILL');
}
