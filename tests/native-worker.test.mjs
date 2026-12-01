/**
 * Native Browser Worker Integration (Phase 25D)
 *
 * Drives the REAL production controller (src/core/worker-runner.js) with a
 * NATIVE browser Worker that deliberately stays pending. A thin wrapper around
 * the native Worker only observes terminate() calls and separates heartbeat
 * messages from controller messages; the actual worker is a native Worker and
 * the actual deadline/termination/stale logic is the production controller.
 *
 * A fixture page is served only by this test's own HTTP server (never shipped
 * in dist). The worker script is a low-CPU pending worker (no busy loop).
 */

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, firefox, webkit } from '@playwright/test';

const runnerPath = fileURLToPath(
  new URL('../src/core/worker-runner.js', import.meta.url),
);

const FIXTURE_HTML = `<!doctype html><html><head><meta charset="utf-8"><title>native worker fixture</title></head>
<body><script type="module">
import { createWorkerRunner } from '/worker-runner.js';

const PENDING = "self.onmessage=function(){};setInterval(function(){self.postMessage({hb:1});},40);";
const RESPONSIVE = "self.onmessage=function(){self.postMessage({result:'ok'});};";
function blobUrl(src){ return URL.createObjectURL(new Blob([src],{type:'text/javascript'})); }
var made = [];
function makeWrap(url){
  const native = new Worker(url);
  const state = { url: url, heartbeats: 0 };
  native.onmessage = function(e){ var d=e.data||{}; if(d.hb){ state.heartbeats++; return; } if(state.onmsg){ state.onmsg(e); } };
  var w = { terminateCount:0,
    set onmessage(fn){ state.onmsg=fn; }, get onmessage(){ return state.onmsg; },
    set onerror(fn){ native.onerror=fn; }, set onmessageerror(fn){ native.onmessageerror=fn; },
    postMessage:function(m){ native.postMessage(m); },
    terminate:function(){ this.terminateCount++; state.terminated=true; native.terminate(); } };
  state.wrapper = w;
  made.push(state);
  return w;
}
function sleep(ms){ return new Promise(function(r){ setTimeout(r,ms); }); }

window.__runNativeWorkerScenario = async function(){
  const obs = { timeouts:0, results:[], errors:[], terminateCount:0, activeAfterTimeout:null,
    heartbeatsStopped:false, mainThreadMs:null, staleIgnored:false, replacement:null, repeatedTimeouts:0, repeatedSuccess:false };

  var nextUrl = blobUrl(PENDING);
  const runner = createWorkerRunner({ createWorker: function(){ return makeWrap(nextUrl); } });

  // 1) Pending native worker -> deadline -> terminate
  runner.run({}, { onResult:function(r){ obs.results.push(r); }, onError:function(m){ obs.errors.push(m); if(m==='Operation exceeded the safety time limit.'){ obs.timeouts++; } } }, 150);
  await sleep(360);
  const s1 = made[made.length-1];
  obs.terminateCount = s1.wrapper.terminateCount;
  obs.activeAfterTimeout = runner.active;
  var hb1 = s1.heartbeats;
  await sleep(200);
  obs.heartbeatsStopped = (s1.heartbeats === hb1);

  // main-thread responsiveness after timeout
  var t0 = Date.now();
  await sleep(0);
  obs.mainThreadMs = Date.now() - t0;

  // stale result cannot overwrite
  var before = obs.results.length;
  s1.onmsg({ data: { result: 'late' } });
  obs.staleIgnored = (obs.results.length === before);

  // 2) Replacement worker succeeds
  nextUrl = blobUrl(RESPONSIVE);
  runner.run({}, { onResult:function(r){ obs.results.push(r); }, onError:function(m){ obs.errors.push(m); } }, 1000);
  await sleep(120);
  obs.replacement = obs.results.indexOf('ok') !== -1;

  // 3) Repeated timeout recovery
  for (var i=0;i<3;i++){
    nextUrl = blobUrl(PENDING);
    runner.run({}, { onResult:function(){}, onError:function(m){ if(m==='Operation exceeded the safety time limit.'){ obs.repeatedTimeouts++; } } }, 60);
    await sleep(120);
  }
  nextUrl = blobUrl(RESPONSIVE);
  runner.run({}, { onResult:function(r){ if(r==='ok'){ obs.repeatedSuccess=true; } }, onError:function(){} }, 1000);
  await sleep(120);
  runner.stop();
  return obs;
};
</script></body></html>`;

const server = createServer(async (req, res) => {
  try {
    const path = new URL(req.url, 'http://127.0.0.1').pathname;
    if (path === '/worker-runner.js') {
      res.writeHead(200, { 'Content-Type': 'text/javascript' });
      res.end(await readFile(runnerPath));
    } else {
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end(FIXTURE_HTML);
    }
  } catch (error) {
    if (!res.headersSent) res.writeHead(500);
    res.end(String(error));
  }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const origin = 'http://127.0.0.1:' + server.address().port;

for (const [name, engine] of [
  ['chromium', chromium],
  ['firefox', firefox],
  ['webkit', webkit],
]) {
  test(`native Worker timeout/termination/recovery works in ${name}`, async () => {
    const browser = await engine.launch();
    try {
      const page = await browser.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto(origin + '/', { waitUntil: 'commit' });
      await page.waitForFunction(
        () => typeof window.__runNativeWorkerScenario === 'function',
        null,
        { timeout: 15000 },
      );
      const obs = await page.evaluate(() => window.__runNativeWorkerScenario());
      assert.equal(obs.timeouts, 1, 'exactly one accurate timeout');
      assert.equal(obs.terminateCount, 1, 'native terminate() invoked once');
      assert.equal(
        obs.activeAfterTimeout,
        false,
        'controller idle after timeout',
      );
      assert.equal(
        obs.heartbeatsStopped,
        true,
        'native worker actually stopped',
      );
      assert.ok(obs.mainThreadMs < 100, 'main thread responsive after timeout');
      assert.equal(obs.staleIgnored, true, 'stale result ignored');
      assert.equal(obs.replacement, true, 'replacement worker succeeds');
      assert.ok(obs.repeatedTimeouts === 3, 'repeated timeouts each reported');
      assert.equal(
        obs.repeatedSuccess,
        true,
        'recovery after repeated timeouts',
      );
      assert.deepEqual(errors, [], 'no page errors');
    } finally {
      await browser.close();
    }
  });
}

test.after(() => {
  server.closeAllConnections();
  server.close();
});
