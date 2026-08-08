import { Simulation } from "eecircuit-engine";

let sim = null;
let initialized = false;

async function ensure() {
  if (!initialized) {
    sim = new Simulation();
    await sim.start();
    initialized = true;
  }
  return sim;
}

self.onmessage = async (e) => {
  const msg = e.data;
  if (msg.type === "init") {
    try {
      await ensure();
      self.postMessage({ type: "ready" });
    } catch (err) {
      self.postMessage({ type: "error", error: String((err && err.message) || err), stage: "init" });
    }
    return;
  }
  if (msg.type === "run") {
    try {
      const s = await ensure();
      s.setNetList(msg.netlist);
      const result = await s.runSim();
      const engineErrors = s.getError ? s.getError() : [];
      self.postMessage({ type: "result", result, engineErrors });
    } catch (err) {
      self.postMessage({ type: "error", error: String((err && err.message) || err), stage: "run" });
    }
  }
};
