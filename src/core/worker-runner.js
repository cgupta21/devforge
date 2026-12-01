/**
 * Shared Worker Lifecycle Controller
 *
 * Encapsulates the reusable execution lifecycle used by the main workspace:
 * worker creation, a per-run safety deadline, real worker termination, stale
 * operation rejection and recovery. The controller is DOM-free so the exact
 * production logic can be exercised by tests with an injected worker factory.
 *
 * The caller supplies the concrete worker factory (the real module Worker in
 * production) and the per-run deadline. No testing backdoors or fake modes are
 * provided here; deadlines are always supplied by the caller.
 */

export function createWorkerRunner({ createWorker }) {
  if (typeof createWorker !== 'function') {
    throw new TypeError('createWorkerRunner requires a createWorker function.');
  }

  let worker = null;
  let timeout = null;
  let operation = 0;

  function clearDeadline() {
    if (timeout !== null) {
      clearTimeout(timeout);
      timeout = null;
    }
  }

  function stop() {
    operation += 1;
    if (worker) {
      worker.terminate();
    }
    worker = null;
    clearDeadline();
  }

  function run(payload, handlers, timeLimit) {
    worker = createWorker();
    const currentOp = operation;
    const isStale = () => currentOp !== operation;

    worker.onmessage = (event) => {
      if (isStale()) return;
      clearDeadline();
      const data = event && event.data ? event.data : {};
      const { result, error, meta } = data;
      if (error) {
        handlers.onError(`Error: ${error}`);
      } else {
        handlers.onResult(result, meta);
      }
    };

    worker.onerror = (err) => {
      if (isStale()) return;
      stop();
      handlers.onError(
        `Worker Error: ${(err && err.message) || 'Execution failed'}`,
      );
    };

    worker.onmessageerror = () => {
      if (isStale()) return;
      stop();
      handlers.onError('Worker Error: Result could not be transferred.');
    };

    timeout = setTimeout(() => {
      stop();
      handlers.onError('Operation exceeded the safety time limit.');
    }, timeLimit);

    worker.postMessage(payload);
  }

  return {
    run,
    stop,
    get active() {
      return worker !== null;
    },
    get operation() {
      return operation;
    },
  };
}
