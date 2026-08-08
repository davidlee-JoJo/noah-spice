let worker = null;
let initPromise = null;

function getWorker() {
  if (!worker) {
    worker = new Worker(new URL("./worker.js", import.meta.url), { type: "module" });
  }
  return worker;
}

export function initEngine() {
  if (!initPromise) {
    initPromise = new Promise((resolve, reject) => {
      const w = getWorker();
      const onReady = (e) => {
        if (e.data.type === "ready") {
          w.removeEventListener("message", onReady);
          resolve();
        } else if (e.data.type === "error") {
          w.removeEventListener("message", onReady);
          reject(new Error(e.data.error));
        }
      };
      w.addEventListener("message", onReady);
      w.postMessage({ type: "init" });
    });
  }
  return initPromise;
}

export function runSimulation(netlist, onProgress, signal) {
  return new Promise((resolve, reject) => {
    const w = getWorker();
    const handler = (e) => {
      if (e.data.type === "result") resolve(e.data);
      else if (e.data.type === "error") reject(new Error(e.data.error));
    };
    const onAbort = () => {
      w.removeEventListener("message", handler);
      reject(new Error("aborted"));
    };
    w.addEventListener("message", handler);
    signal.addEventListener("abort", onAbort, { once: true });
    w.postMessage({ type: "run", netlist });
  });
}
