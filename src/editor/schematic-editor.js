import { store, Tool } from "../mvvm/store.js";
import { COMPONENT_TYPES, pinWorldPos } from "../models/schematic.js";
import { drawComponent, pinHitWindows, compWorldBounds } from "./drawing.js";
import { circuitVm } from "../viewmodels/circuit-vm.js";

const GRID = 20;
const SELECT_COLOR = "#2563eb";
const WIRE_COLOR = "#111827";
const PIN_HILITE = "#dc2626";

export class SchematicEditor {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.view = { x: -50, y: -50, scale: 1 };
    this.dragging = null;
    this.wireStart = null;
    this.mouse = null;
    this.hoverPin = null;
    this.hoverNode = null;
    this._dpr = 1;
    this._disposed = false;

    this._bindEvents();
    this._watch();
  }

  _bindEvents() {
    const c = this.canvas;
    c.addEventListener("mousedown", (e) => this.onMouseDown(e));
    c.addEventListener("mousemove", (e) => this.onMouseMove(e));
    window.addEventListener("mouseup", (e) => this.onMouseUp(e));
    c.addEventListener("wheel", (e) => this.onWheel(e), { passive: false });
    c.addEventListener("contextmenu", (e) => e.preventDefault());
    c.addEventListener("dblclick", (e) => this.onDblClick(e));
  }

  setSize(w, h) {
    const dpr = window.devicePixelRatio || 1;
    this._dpr = dpr;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = w + "px";
    this.canvas.style.height = h + "px";
    this.redraw();
  }

  project(wx, wy) {
    return { sx: (wx - this.view.x) * this.view.scale, sy: (wy - this.view.y) * this.view.scale };
  }

  unproject(sx, sy) {
    return { wx: sx / this.view.scale + this.view.x, wy: sy / this.view.scale + this.view.y };
  }

  snap(v) {
    return Math.round(v / GRID) * GRID;
  }

  onMouseDown(e) {
    const rect = this.canvas.getBoundingClientRect();
    const { wx, wy } = this.unproject(e.clientX - rect.left, e.clientY - rect.top);
    const tool = store.tool$.value;

    if (e.button === 1 || e.button === 2 || e.shiftKey) {
      this.startPan(e);
      return;
    }
    if (e.button !== 0) return;

    if (tool === Tool.WIRE) {
      this.handleWireDown(wx, wy);
      this.redraw();
      return;
    }
    if (tool === Tool.PROBE) {
      const pin = this.hitPin(wx, wy);
      if (pin) circuitVm.addProbe(pin.compId, pin.pin);
      this.redraw();
      return;
    }
    if (tool.startsWith("place:")) {
      const type = tool.split(":")[1];
      circuitVm.placeComponent(type, this.snap(wx), this.snap(wy));
      this.redraw();
      return;
    }

    const hit = this.hitComponent(wx, wy);
    if (hit) {
      circuitVm.selectSet({ compId: hit.id });
      this.dragging = { kind: "move", id: hit.id, startWX: wx, startWY: wy, compX: hit.x, compY: hit.y };
    } else {
      circuitVm.selectSet(null);
      this.startPan(e);
    }
    this.redraw();
  }

  startPan(e) {
    this.dragging = { kind: "pan", startSX: e.clientX, startSY: e.clientY, vx: this.view.x, vy: this.view.y };
  }

  onMouseMove(e) {
    const rect = this.canvas.getBoundingClientRect();
    const { wx, wy } = this.unproject(e.clientX - rect.left, e.clientY - rect.top);
    this.mouse = { wx, wy };

    if (this.dragging && this.dragging.kind === "pan") {
      this.view.x = this.dragging.vx - (e.clientX - this.dragging.startSX) / this.view.scale;
      this.view.y = this.dragging.vy - (e.clientY - this.dragging.startSY) / this.view.scale;
      this.redraw();
      return;
    }
    if (this.dragging && this.dragging.kind === "move") {
      const dx = wx - this.dragging.startWX;
      const dy = wy - this.dragging.startWY;
      circuitVm.setComponentPosition(this.dragging.id, this.snap(this.dragging.compX + dx), this.snap(this.dragging.compY + dy));
      this.redraw();
      return;
    }

    if (store.tool$.value === Tool.WIRE) {
      const hit = this.hitPin(wx, wy);
      if (hit !== this.hoverPin) {
        this.hoverPin = hit;
        this.redraw();
      }
      return;
    }
    if (store.tool$.value === Tool.PROBE) {
      const hit = this.hitPin(wx, wy);
      const node = hit ? this.nodeForTerminal(hit.compId, hit.pin) : null;
      if (node !== this.hoverNode) {
        this.hoverNode = node;
        this.redraw();
      }
    }
  }

  onMouseUp() {
    this.dragging = null;
  }

  onWheel(e) {
    e.preventDefault();
    const rect = this.canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
    const newScale = Math.min(4, Math.max(0.3, this.view.scale * factor));
    const wx = sx / this.view.scale + this.view.x;
    const wy = sy / this.view.scale + this.view.y;
    this.view.x = wx - sx / newScale;
    this.view.y = wy - sy / newScale;
    this.view.scale = newScale;
    this.redraw();
  }

  onDblClick(e) {
    const rect = this.canvas.getBoundingClientRect();
    const { wx, wy } = this.unproject(e.clientX - rect.left, e.clientY - rect.top);
    const hit = this.hitComponent(wx, wy);
    if (hit) {
      circuitVm.rotateComponent(hit.id);
      this.redraw();
    }
  }

  handleWireDown(wx, wy) {
    const pin = this.hitPin(wx, wy);
    if (!pin) {
      this.wireStart = null;
      return;
    }
    if (!this.wireStart) {
      this.wireStart = pin;
      return;
    }
    if (this.wireStart.compId !== pin.compId || this.wireStart.pin !== pin.pin) {
      circuitVm.addWire(this.wireStart.compId, this.wireStart.pin, pin.compId, pin.pin);
    }
    this.wireStart = null;
    this.hoverPin = null;
  }

  hitComponent(wx, wy) {
    const comps = store.components$.value;
    for (let i = comps.length - 1; i >= 0; i--) {
      const b = compWorldBounds(comps[i]);
      if (b && wx >= b.minX && wx <= b.maxX && wy >= b.minY && wy <= b.maxY) return comps[i];
    }
    return null;
  }

  hitPin(wx, wy) {
    const comps = store.components$.value;
    let best = null;
    let bestDist = Infinity;
    const thr = 14 / this.view.scale;
    for (const c of comps) {
      for (const p of pinHitWindows(c)) {
        const d = Math.hypot(p.x - wx, p.y - wy);
        if (d < thr && d < bestDist) {
          bestDist = d;
          best = p;
        }
      }
    }
    return best;
  }

  nodeForTerminal(compId, pin) {
    const schematic = store.schematicNodes$.value;
    if (!schematic) return null;
    const node = schematic.nodeOfTerminal.get(`${compId}::${pin}`);
    if (node === undefined || node === 0) return null; // ground skipped
    return node;
  }

  terminalsOfNode(node) {
    const schematic = store.schematicNodes$.value;
    if (!schematic) return [];
    const meta = schematic.nodes.get(node);
    return meta ? meta.terminals : [];
  }

  _watch() {
    store.tool$.subscribe(() => {
      this.wireStart = null;
      this.hoverPin = null;
      this.hoverNode = null;
    });
  }

  redraw() {
    const c = this.canvas;
    if (c.width === 0) return;
    const ctx = this.ctx;
    const dpr = this._dpr;
    const W = c.width / dpr;
    const H = c.height / dpr;
    const v = this.view;

    // world -> screen transform
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, W, H);

    // grid
    ctx.strokeStyle = "#e9ecf1";
    ctx.lineWidth = 1;
    if (GRID * v.scale >= 6) {
      ctx.beginPath();
      for (let x = Math.floor(v.x / GRID) * GRID; x <= v.x + W / v.scale; x += GRID) {
        const sx = (x - v.x) * v.scale;
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx, H);
      }
      for (let y = Math.floor(v.y / GRID) * GRID; y <= v.y + H / v.scale; y += GRID) {
        const sy = (y - v.y) * v.scale;
        ctx.moveTo(0, sy);
        ctx.lineTo(W, sy);
      }
      ctx.stroke();
    }

    // set world transform for drawing
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.translate(-v.x * v.scale, -v.y * v.scale);
    ctx.scale(v.scale, v.scale);

    const comps = store.components$.value;
    const wires = store.wires$.value;
    const sel = store.selection$.value;

    // wires
    for (const w of wires) {
      this.drawWire(ctx, w, sel && sel.wireId === w.id);
    }

    // wire preview
    if (this.wireStart && this.mouse) {
      ctx.strokeStyle = WIRE_COLOR;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(this.wireStart.x, this.wireStart.y);
      ctx.lineTo(this.mouse.wx, this.mouse.wy);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // components
    for (const comp of comps) {
      this.drawComp(ctx, comp, sel && sel.compId === comp.id);
    }

    // probe-mode: pin candidates + hovered net highlight
    if (store.tool$.value === Tool.PROBE) {
      for (const comp of comps) {
        for (const p of pinHitWindows(comp)) {
          const isProbed = this.isTerminalProbed(p.compId, p.pin);
          if (isProbed) continue;
          ctx.fillStyle = "#94a3b8";
          ctx.beginPath();
          ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      if (this.hoverNode != null) {
        for (const t of this.terminalsOfNode(this.hoverNode)) {
          const pos = this.pinWorldOf(t.compId, t.pin);
          if (!pos) continue;
          ctx.strokeStyle = "#2563eb";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(pos.x, pos.y, 9, 0, Math.PI * 2);
          ctx.stroke();
        }
        const schematic = store.schematicNodes$.value;
        const label = schematic?.nodes.get(this.hoverNode)?.label || "";
        ctx.fillStyle = "#1f2937";
        ctx.font = "12px sans-serif";
        ctx.textAlign = "left";
        ctx.fillText(`探測 ${label}`, this.mouse.wx + 10, this.mouse.wy - 10);
      }
    }

    // probe markers (always visible)
    for (const p of store.probes$.value) {
      if (!p.terminal) continue;
      const pos = this.pinWorldOf(p.terminal.compId, p.terminal.pin);
      if (!pos) continue;
      const color = circuitVm.colorFor(p.colorIdx);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // pins in wire mode
    if (store.tool$.value === Tool.WIRE) {
      for (const comp of comps) {
        for (const p of pinHitWindows(comp)) {
          const active = this.hoverPin && this.hoverPin.compId === p.compId && this.hoverPin.pin === p.pin;
          ctx.fillStyle = active ? PIN_HILITE : "#9ca3af";
          ctx.beginPath();
          ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  isTerminalProbed(compId, pin) {
    return store.probes$.value.some((p) => p.terminal && p.terminal.compId === compId && p.terminal.pin === pin);
  }

  pinWorldOf(compId, pin) {
    const comp = store.components$.value.find((c) => c.id === compId);
    if (!comp) return null;
    return pinWorldPos(comp, COMPONENT_TYPES[comp.type], pin);
  }

  drawWire(ctx, w, selected) {
    const comps = store.components$.value;
    const pa = this.pinWorld(w.a, comps);
    const pb = this.pinWorld(w.b, comps);
    if (!pa || !pb) return;
    ctx.strokeStyle = selected ? SELECT_COLOR : WIRE_COLOR;
    ctx.lineWidth = selected ? 3 : 2;
    ctx.beginPath();
    ctx.moveTo(pa.x, pa.y);
    ctx.lineTo(pb.x, pb.y);
    ctx.stroke();
  }

  pinWorld(t, comps) {
    const comp = comps.find((c) => c.id === t.compId);
    if (!comp) return null;
    const def = COMPONENT_TYPES[comp.type];
    return pinWorldPos(comp, def, t.pin);
  }

  drawComp(ctx, comp, selected) {
    drawComponent(ctx, comp);
    if (selected) {
      const b = compWorldBounds(comp);
      ctx.strokeStyle = SELECT_COLOR;
      ctx.lineWidth = 1.5 / this.view.scale;
      ctx.setLineDash([5 / this.view.scale, 3 / this.view.scale]);
      ctx.strokeRect(b.minX, b.minY, b.maxX - b.minX, b.maxY - b.minY);
      ctx.setLineDash([]);
    }
    // label
    const fs = Math.max(11, 13 * this.view.scale);
    ctx.font = `${fs}px sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillStyle = "#374151";
    ctx.fillText(comp.ref, comp.x, comp.y + 22);
  }
}
