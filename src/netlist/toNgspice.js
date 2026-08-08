import { COMPONENT_TYPES } from "../models/schematic.js";

// Disjoint-set over terminals to assign node numbers.
class UnionFind {
  constructor() {
    this.parent = new Map();
  }
  find(k) {
    if (!this.parent.has(k)) this.parent.set(k, k);
    let root = k;
    while (this.parent.get(root) !== root) root = this.parent.get(root);
    // path compression
    let cur = k;
    while (this.parent.get(cur) !== root) {
      const next = this.parent.get(cur);
      this.parent.set(cur, root);
      cur = next;
    }
    return root;
  }
  union(a, b) {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra !== rb) this.parent.set(ra, rb);
  }
}

export function generateNetlist(components, wires, analysis) {
  const uf = new UnionFind();
  const compDef = new Map(components.map((c) => [c.id, COMPONENT_TYPES[c.type]]));

  // terminal key -> compId
  const terminalOf = new Map();
  for (const comp of components) {
    const def = compDef.get(comp.id);
    for (const pin of def.pins) {
      const key = `${comp.id}::${pin.name}`;
      uf.find(key);
      terminalOf.set(key, comp.id);
    }
  }

  // join terminals via wires
  const terminalKey = (t) => `${t.compId}::${t.pin}`;
  for (const wire of wires) {
    uf.union(terminalKey(wire.a), terminalKey(wire.b));
  }

  // assign node numbers; ground (gnd type) pins map to node 0
  const nodeOfTerminal = new Map();
  const nodeOfRoot = new Map();
  let nextNode = 1;

  const groundRoots = new Set();
  for (const comp of components) {
    if (comp.type === "gnd") {
      for (const pin of compDef.get(comp.id).pins) {
        const key = `${comp.id}::${pin.name}`;
        groundRoots.add(uf.find(key));
      }
    }
  }

  for (const comp of components) {
    const def = compDef.get(comp.id);
    for (const pin of def.pins) {
      if (comp.type === "gnd") continue;
      const key = `${comp.id}::${pin.name}`;
      const root = uf.find(key);
      if (!nodeOfRoot.has(root)) {
        nodeOfRoot.set(root, groundRoots.has(root) ? 0 : nextNode++);
      }
      nodeOfTerminal.set(key, nodeOfRoot.get(root));
    }
  }

  const nodeOf = (compId, pin) => nodeOfTerminal.get(`${compId}::${pin}`);

  const lines = [];
  lines.push("* Noah SPICE netlist");
  lines.push(`* generated ${new Date().toLocaleTimeString()}`);

  let hasDiode = false;
  for (const comp of components) {
    const def = compDef.get(comp.id);
    const p = comp.params;
    switch (comp.type) {
      case "r":
        lines.push(`${comp.ref.toLowerCase()} ${nodeOf(comp.id, "1")} ${nodeOf(comp.id, "2")} ${p.value}`);
        break;
      case "c":
        lines.push(`${comp.ref.toLowerCase()} ${nodeOf(comp.id, "1")} ${nodeOf(comp.id, "2")} ${p.value}`);
        break;
      case "l":
        lines.push(`${comp.ref.toLowerCase()} ${nodeOf(comp.id, "1")} ${nodeOf(comp.id, "2")} ${p.value}`);
        break;
      case "v":
      case "i": {
        const prefix = comp.type === "v" ? "v" : "i";
        const num = comp.ref.substring(1).toLowerCase();
        const nplus = nodeOf(comp.id, "+");
        const nminus = nodeOf(comp.id, "-");
        let spec = "";
        if (p.dctype === "DC") {
          spec = `DC ${p.dc}`;
        } else if (p.dctype === "SIN") {
          spec = `DC ${p.dc} SIN(${p.dc} ${p.sinAmplitude} ${p.sinFreq})`;
        } else if (p.dctype === "PULSE") {
          spec = `PULSE(${p.pulseV1} ${p.pulseV2} ${p.pulseDelay} ${p.pulseRise} ${p.pulseFall} ${p.pulseWidth} ${p.pulsePeriod})`;
        } else {
          spec = `DC ${p.dc}`;
        }
        const acPart = p.ac !== undefined && p.ac !== "" ? ` AC ${p.ac}` : "";
        const ref = comp.type === "v" ? `v${num}` : `i${num}`;
        lines.push(`${ref} ${nplus} ${nminus} ${spec}${acPart}`);
        break;
      }
      case "d":
        hasDiode = true;
        lines.push(`${comp.ref.toLowerCase()} ${nodeOf(comp.id, "A")} ${nodeOf(comp.id, "K")} ddefault`);
        break;
      case "gnd":
        break;
    }
  }

  if (hasDiode) {
    lines.push(".model ddefault D(IS=1e-14 N=1)");
  }

  // analysis
  if (analysis) {
    const tstep = analysis.tstep || "10u";
    const tstop = analysis.tstop || "5m";
    const tstart = analysis.tstart && analysis.tstart !== "0" ? analysis.tstart : null;
    lines.push(`.tran ${tstep} ${tstop}${tstart ? ` ${tstart}` : ""}`);
  }

  lines.push(".end");

  // Build node metadata for UI probing.
  // nodes: Map<nodeNumber, { terminals:[{compId,pin,x,y}], refs:[string...], label }>
  const nodes = new Map();
  for (const comp of components) {
    const def = compDef.get(comp.id);
    const isGnd = comp.type === "gnd";
    for (const pin of def.pins) {
      if (isGnd) continue;
      const key = `${comp.id}::${pin.name}`;
      const node = nodeOfTerminal.get(key);
      if (node === undefined) continue;
      if (!nodes.has(node)) nodes.set(node, { terminals: [], refs: [] });
      nodes.get(node).terminals.push({ compId: comp.id, pin: pin.name });
      nodes.get(node).refs.push(comp.ref);
    }
  }
  for (const [node, meta] of nodes) {
    meta.label = node === 0 ? "GND" : `N${node}`;
  }

  return { text: lines.join("\n"), nodeOfTerminal, nodes };
}
