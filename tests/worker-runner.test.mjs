/**
 * Worker Lifecycle Controller Regression Tests
 *
 * Exercises the real production controller in src/core/worker-runner.js with an
 * injected, controllable test worker. No production backdoors or fake modes are
 * used: the controller always receives its worker factory and deadline from the
 * caller, exactly as src/main.js does (regex 1200 ms, others 25000 ms). These
 * tests use a short deadline and a non-completing fixture worker to prove real
 * termination, accurate timeout feedback, stale-result rejection and recovery.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWorkerRunner } from '../src/core/worker-runner.js';

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

class FixtureWorker {
  constructor() {
    FixtureWorker.instances.push(this);
    this.terminated = false;
    this.posted = [];
    this.onmessage = null;
    this.onerror = null;
    this.onmessageerror = null;
  }

  postMessage(message) {
    this.posted.push(message);
  }

  terminate() {
    this.terminated = true;
  }

  emitResult(result, meta) {
    if (this.onmessage) this.onmessage({ data: { result, meta } });
  }

  emitError(error) {
    if (this.onmessage) this.onmessage({ data: { error } });
  }

  emitWorkerError(message) {
    if (this.onerror) this.onerror({ message });
  }

  emitTransferError() {
    if (this.onmessageerror) this.onmessageerror();
  }
}

function setup() {
  FixtureWorker.instances = [];
  const runner = createWorkerRunner({
    createWorker: () => new FixtureWorker(),
  });
  return { runner, workers: FixtureWorker.instances };
}

test('deadline terminates the real worker and reports accurate timeout feedback', async () => {
  const { runner, workers } = setup();
  const events = [];
  const handlers = {
    onResult: (result) => events.push(['result', result]),
    onError: (message) => events.push(['error', message]),
  };

  runner.run({ id: 'regex' }, handlers, 20);
  const worker = workers[0];
  assert.equal(worker.terminated, false, 'worker starts running');

  await delay(60);

  assert.equal(worker.terminated, true, 'worker was actually terminated');
  assert.equal(runner.active, false, 'loading state cleared');
  assert.deepEqual(events, [
    ['error', 'Operation exceeded the safety time limit.'],
  ]);
});

test('a timed-out operation cannot overwrite a newer result', async () => {
  const { runner, workers } = setup();
  const seen = [];

  runner.stop();
  runner.run(
    { id: 'regex' },
    {
      onResult: (result) => seen.push(['A', result]),
      onError: (message) => seen.push(['A-error', message]),
    },
    20,
  );
  const staleWorker = workers[0];
  await delay(60);
  assert.equal(staleWorker.terminated, true, 'first worker terminated');

  runner.stop();
  runner.run(
    { id: 'regex' },
    {
      onResult: (result) => seen.push(['B', result]),
      onError: (message) => seen.push(['B-error', message]),
    },
    1000,
  );
  const currentWorker = workers[1];
  currentWorker.emitResult('fresh');

  // The stale worker fires late; it must be ignored.
  staleWorker.emitResult('stale-overwrite');

  assert.deepEqual(seen, [
    ['A-error', 'Operation exceeded the safety time limit.'],
    ['B', 'fresh'],
  ]);
});

test('the application recovers and a subsequent normal operation succeeds', async () => {
  const { runner, workers } = setup();
  const events = [];

  runner.stop();
  runner.run(
    { id: 'regex' },
    {
      onResult: (result) => events.push(['result', result]),
      onError: (message) => events.push(['error', message]),
    },
    20,
  );
  await delay(60);
  assert.equal(workers[0].terminated, true);

  runner.stop();
  runner.run(
    { id: 'regex' },
    {
      onResult: (result) => events.push(['result', result]),
      onError: (message) => events.push(['error', message]),
    },
    1000,
  );
  workers[1].emitResult('{"ok":true}');

  assert.deepEqual(events, [
    ['error', 'Operation exceeded the safety time limit.'],
    ['result', '{"ok":true}'],
  ]);
});

test('repeated timeout recovery keeps terminating and recovering', async () => {
  const { runner, workers } = setup();
  let timeouts = 0;

  for (let i = 0; i < 3; i += 1) {
    runner.stop();
    runner.run(
      { id: 'regex' },
      {
        onResult: () => assert.fail('should not complete'),
        onError: (message) => {
          if (message === 'Operation exceeded the safety time limit.')
            timeouts += 1;
        },
      },
      15,
    );
    await delay(45);
    assert.equal(workers[i].terminated, true, `iteration ${i} terminated`);
  }

  assert.equal(timeouts, 3, 'each timeout reported');
  assert.equal(runner.active, false);

  runner.stop();
  runner.run(
    { id: 'regex' },
    { onResult: () => {}, onError: () => assert.fail('should not error') },
    1000,
  );
  workers[3].emitResult('recovered');
  assert.equal(runner.active, true, 'worker active after recovery run');
});

test('worker error and transfer error terminate the worker and surface feedback', async () => {
  {
    const { runner, workers } = setup();
    const events = [];
    runner.run(
      { id: 'regex' },
      {
        onResult: () => {},
        onError: (message) => events.push(message),
      },
      1000,
    );
    workers[0].emitWorkerError('boom');
    assert.equal(workers[0].terminated, true);
    assert.deepEqual(events, ['Worker Error: boom']);
  }
  {
    const { runner, workers } = setup();
    const events = [];
    runner.run(
      { id: 'regex' },
      {
        onResult: () => {},
        onError: (message) => events.push(message),
      },
      1000,
    );
    workers[0].emitTransferError();
    assert.equal(workers[0].terminated, true);
    assert.deepEqual(events, [
      'Worker Error: Result could not be transferred.',
    ]);
  }
  {
    const { runner, workers } = setup();
    const events = [];
    runner.run(
      { id: 'regex' },
      {
        onResult: () => {},
        onError: (message) => events.push(message),
      },
      1000,
    );
    workers[0].emitError('bad input');
    assert.deepEqual(events, ['Error: bad input']);
  }
});
