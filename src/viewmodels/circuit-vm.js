import { store, nextId, Tool } from "../mvvm/store.js";
import { createComponent, createWire, COMPONENT_TYPES } from "../models/schematic.js";
import { generateNetlist } from "../netlist/toNgspice.js";
import { initEngine, runSimulation } from "../sim/ngspice-host.js";
import { combineLatest } from "rxjs";

const PROBE_COLORS = ["#2563eb", "#dc2626", "#059669", "#d97706", "#7c3aed", "#0891b2", "#be185d", "#4d7c0f"];
let probeSeq = 0;

class CircuitViewModel {
  constructor() {
    this.recomputeBind();

    combineLatest([store.components$, store.wires$, store.analysis$]).subscribe(() => {
      this.recomputeNetlist();
    });
  }

  recomputeBind() {
    // netlist recompute is wired above; editor drives components/wires subjects directly
  }

  recomputeNetlist() {
    const result = generateNetlist(store.components$.value, store.wires$.value, store.analysis$.value);
    store.netlist$.next(result.text);
    store.schematicNodes$.next({
      nodeOfTerminal: result.nodeOfTerminal,
      nodes: result.nodes,
    });
    store.netlistDirty$.next(store.netlistDirty$.value + 1);
  }

  placeComponent(type, x, y) {
    const comp = createComponent(type, x, y);
    store.components$.next([...store.components$.value, comp]);
    store.selection$.next({ compId: comp.id });
    return comp;
  }

  moveComponent(id, dx, dy) {
    const comps = store.components$.value.map((c) =>
      c.id === id ? { ...c, x: c.x + dx, y: c.y + dy } : c
    );
    store.components$.next(comps);
  }

  setComponentPosition(id, x, y) {
    const comps = store.components$.value.map((c) => (c.id === id ? { ...c, x, y } : c));
    store.components$.next(comps);
  }

  rotateComponent(id) {
    const comps = store.components$.value.map((c) =>
      c.id === id ? { ...c, rotation: (c.rotation + 90) % 360 } : c
    );
    store.components$.next(comps);
  }

  updateComponentParams(id, patch) {
    const comps = store.components$.value.map((c) =>
      c.id === id ? { ...c, params: { ...c.params, ...patch } } : c
    );
    store.components$.next(comps);
  }

  addWire(acompId, apin, bcompId, bpin) {
    if (acompId === bcompId && apin === bpin) return;
    const wires = store.wires$.value;
    const dup = wires.some(
      (w) =>
        (w.a.compId === acompId && w.a.pin === apin && w.b.compId === bcompId && w.b.pin === bpin) ||
        (w.b.compId === acompId && w.b.pin === apin && w.a.compId === bcompId && w.a.pin === bpin)
    );
    if (dup) return;
    store.wires$.next([...wires, createWire(acompId, apin, bcompId, bpin)]);
  }

  deleteWire(id) {
    store.wires$.next(store.wires$.value.filter((w) => w.id !== id));
  }

  deleteComponent(id) {
    const comps = store.components$.value.filter((c) => c.id !== id);
    const wires = store.wires$.value.filter(
      (w) => w.a.compId !== id && w.b.compId !== id
    );
    store.components$.next(comps);
    store.wires$.next(wires);
    // remove probes bound to this component
    const probes = store.probes$.value.filter((p) => p.terminal.compId !== id);
    if (probes.length !== store.probes$.value.length) store.probes$.next(probes);
    if (store.selection$.value && store.selection$.value.compId === id) {
      store.selection$.next(null);
    }
  }

  deleteSelection() {
    const sel = store.selection$.value;
    if (!sel) return;
    if (sel.compId) this.deleteComponent(sel.compId);
    else if (sel.wireId) this.deleteWire(sel.wireId);
  }

  selectSet(sel) {
    store.selection$.next(sel);
  }

  // ---- simulation ----
  async run() {
    const netlist = store.netlist$.value;
    if (!netlist) return;
    store.simStatus$.next("running");
    store.error$.next(null);
    const ctrl = new AbortController();
    try {
      await initEngine();
      const { result, engineErrors } = await runSimulation(netlist, null, ctrl.signal);
      if (engineErrors && engineErrors.length) {
        store.error$.next(engineErrors.join("; "));
      }
      this.applyResult(result);
      store.simStatus$.next("done");
    } catch (err) {
      store.error$.next(String((err && err.message) || err));
      store.simStatus$.next("error");
    }
  }

  applyResult(result) {
    // result: { dataType, numPoints, variableNames, data:[{name,type,values}] }
    if (!result || !result.data) return;
    const timeEntry = result.data.find((d) => d.type === "time");
    const time = timeEntry ? timeEntry.values : null;
    const channels = result.data
      .filter((d) => d.type === "voltage" || d.type === "current")
      .map((d) => ({ name: d.name, kind: d.type, values: d.values }));

    store.signals$.next([]);
    store.scopeData$.next({ time, channels, dataType: result.dataType });

    // keep existing probes that have data available; drop ones whose signal is gone
    const signals = channels.map((c) => ({ name: c.name, kind: c.kind }));
    const channelNames = new Set(channels.map((c) => c.name));
    const kept = store.probes$.value.filter((p) => channelNames.has(p.signal));

    // default probes: first few voltage channels (only if no manual probes exist yet)
    let initial;
    if (kept.length > 0) {
      initial = kept;
    } else {
      initial = channels
        .filter((c) => c.kind === "voltage")
        .slice(0, 3)
        .map((c) => this.makeVoltageProbeForSignal(c.name));
    }
    store.probes$.next(initial);
    store.signals$.next(signals);
  }

  makeVoltageProbeForSignal(signal) {
    // signal like v(2) -> node 2, label N2
    const m = signal.match(/^v\(\s*(\d+)\s*\)$/i);
    const node = m ? Number(m[1]) : null;
    return {
      id: nextId("probe"),
      type: "voltage",
      terminal: null,
      node,
      label: node != null ? (node === 0 ? "GND" : `N${node}`) : signal,
      signal,
      colorIdx: this.nextColorIdx(),
    };
  }

  nextColorIdx() {
    return store.probes$.value.length % PROBE_COLORS.length;
  }

  colorFor(idx) {
    return PROBE_COLORS[idx % PROBE_COLORS.length];
  }

  addProbe(compId, pin) {
    const schematic = store.schematicNodes$.value;
    if (!schematic) return;
    const node = schematic.nodeOfTerminal.get(`${compId}::${pin}`);
    if (node === undefined) return; // ground or unknown
    // toggle: if this terminal already probed, remove it
    const existingIdx = store.probes$.value.findIndex(
      (p) => p.terminal && p.terminal.compId === compId && p.terminal.pin === pin
    );
    if (existingIdx >= 0) {
      const probes = store.probes$.value.slice();
      probes.splice(existingIdx, 1);
      store.probes$.next(probes);
      return "removed";
    }
    const meta = schematic.nodes.get(node);
    if (!meta) return;
    const signal = `v(${node})`;
    const probe = {
      id: nextId("probe"),
      type: "voltage",
      terminal: { compId, pin },
      node,
      label: meta.label,
      signal,
      colorIdx: this.nextColorIdx(),
    };
    store.probes$.next([...store.probes$.value, probe]);
    return "added";
  }

  toggleProbeById(id) {
    const probes = store.probes$.value.filter((p) => p.id !== id);
    store.probes$.next(probes);
  }

  toggleSignal(signal, kind) {
    const probes = store.probes$.value;
    const idx = probes.findIndex((p) => p.signal === signal);
    if (idx >= 0) {
      const next = probes.slice();
      next.splice(idx, 1);
      store.probes$.next(next);
    } else {
      const probe = {
        id: nextId("probe"),
        type: kind === "current" ? "current" : "voltage",
        terminal: null,
        node: null,
        label: signal,
        signal,
        colorIdx: probes.length % PROBE_COLORS.length,
      };
      store.probes$.next([...probes, probe]);
    }
  }
}

export const circuitVm = new CircuitViewModel();
