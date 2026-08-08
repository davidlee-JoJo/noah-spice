import "./components/app-shell.js";
import "./components/toolbar.js";
import "./components/palette.js";
import "./components/schematic-view.js";
import "./components/scope-view.js";
import "./components/properties-panel.js";
import "./components/status-bar.js";
import { store } from "./mvvm/store.js";
import { circuitVm } from "./viewmodels/circuit-vm.js";

// global delete key
window.addEventListener("keydown", (e) => {
  if ((e.key === "Delete" || e.key === "Backspace") && store.selection$.value) {
    const el = document.activeElement;
    const isInput = el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable);
    if (!isInput) {
      e.preventDefault();
      circuitVm.deleteSelection();
    }
  }
  if ((e.key === "r" || e.key === "R") && store.selection$.value?.compId) {
    circuitVm.rotateComponent(store.selection$.value.compId);
  }
});

// build demo RC low-pass circuit
function buildDemo() {
  const c1 = circuitVm.placeComponent("v", 0, -10);
  circuitVm.updateComponentParams(c1.id, { dctype: "SIN", dc: "0", sinAmplitude: "1", sinFreq: "1k", ac: "1" });
  const r1 = circuitVm.placeComponent("r", 90, -70);
  circuitVm.updateComponentParams(r1.id, { value: "1k" });
  const cap = circuitVm.placeComponent("c", 200, -10);
  circuitVm.updateComponentParams(cap.id, { value: "1u" });
  const gnd = circuitVm.placeComponent("gnd", 120, 40);

  // node1: V+ <-> R1 1
  circuitVm.addWire(c1.id, "+", r1.id, "1");
  // node2: R1 2 <-> C1 1
  circuitVm.addWire(r1.id, "2", cap.id, "1");
  // ground: V-, C1 2, GND
  circuitVm.addWire(c1.id, "-", gnd.id, "0");
  circuitVm.addWire(cap.id, "2", gnd.id, "0");
}

buildDemo();
