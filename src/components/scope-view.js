import { html, css, LitElement } from "lit";
import { store } from "../mvvm/store.js";
import { circuitVm } from "../viewmodels/circuit-vm.js";

const COLORS = ["#2563eb", "#dc2626", "#059669", "#d97706", "#7c3aed", "#0891b2", "#be185d", "#4d7c0f"];

export class NoahScope extends LitElement {
  static styles = css`
    :host {
      display: block;
      flex: 0 0 320px;
      min-height: 0;
      border-top: 1px solid var(--border);
      background: var(--panel);
      display: flex;
      flex-direction: column;
    }
    .head {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 5px 10px;
      border-bottom: 1px solid var(--border);
      font-size: 13px;
    }
    .head .title {
      font-weight: 600;
    }
    .body {
      flex: 1;
      min-height: 0;
      position: relative;
      background: #0b1220;
    }
    canvas {
      display: block;
    }
    .empty {
      position: absolute;
      inset: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      color: #64748b;
      font-size: 13px;
      text-align: center;
      padding: 20px;
      line-height: 1.7;
    }
    .channels {
      max-height: 74px;
      overflow-y: auto;
      padding: 6px 10px;
      border-top: 1px solid var(--border);
      font-size: 12px;
      background: #fff;
    }
    .channel {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      margin-right: 12px;
      cursor: pointer;
      user-select: none;
      padding: 2px 0;
    }
    .swatch {
      width: 10px;
      height: 10px;
      border-radius: 2px;
    }
    .hint {
      font-size: 11px;
      color: var(--muted);
      margin-left: 8px;
    }
    .reset {
      border: 1px solid var(--border);
      background: #fff;
      border-radius: 5px;
      padding: 2px 8px;
      cursor: pointer;
      font-size: 11px;
      margin-left: auto;
    }
  `;

  connectedCallback() {
    super.connectedCallback();
    this._sub1 = store.scopeData$.subscribe(() => {
      this.view = null; // autofit on new data
      this.schedule();
    });
    this._sub2 = store.probes$.subscribe(() => this.schedule());
    this._sub3 = store.simStatus$.subscribe(() => this.requestUpdate());
  }
  disconnectedCallback() {
    super.disconnectedCallback();
    [this._sub1, this._sub2, this._sub3].forEach((s) => s && s.unsubscribe());
  }

  firstUpdated() {
    this.canvas = this.shadowRoot.querySelector("canvas");
    this.ctx = this.canvas.getContext("2d");
    this.view = null;
    this.drag = null;
    const body = this.shadowRoot.querySelector(".body");
    const ro = new ResizeObserver(() => this.resize());
    ro.observe(body);
    this.resize();
    this.bind();
  }

  bind() {
    const cv = this.canvas;
    cv.addEventListener("wheel", (e) => {
      e.preventDefault();
      this.zoom(e);
    });
    cv.addEventListener("mousedown", (e) => {
      if (e.button === 0) this.drag = { x: e.clientX, view: this.view };
    });
    window.addEventListener("mousemove", (e) => {
      if (this.drag) {
        this.panTo(e.clientX);
      }
    });
    window.addEventListener("mouseup", () => (this.drag = null));
  }

  resize() {
    const host = this.shadowRoot.querySelector(".body");
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = Math.round(host.clientWidth * dpr);
    this.canvas.height = Math.round(host.clientHeight * dpr);
    this.canvas.style.width = host.clientWidth + "px";
    this.canvas.style.height = host.clientHeight + "px";
    this._dpr = dpr;
    this.draw();
  }

  schedule() {
    if (this._raf) return;
    this._raf = requestAnimationFrame(() => {
      this._raf = null;
      this.draw();
    });
  }

  dataFor() {
    const d = store.scopeData$.value;
    if (!d || !d.time || !d.time.length) return null;
    const probes = store.probes$.value;
    const shownSignals = new Set(probes.map((p) => p.signal));
    const shown = d.channels.filter((c) => shownSignals.has(c.name));
    return { time: d.time, channels: shown };
  }

  computeYRange(channels) {
    let min = Infinity;
    let max = -Infinity;
    for (const c of channels) {
      if (!c.values) continue;
      for (const v of c.values) {
        if (v < min) min = v;
        if (v > max) max = v;
      }
    }
    if (min === max) {
      const m = Math.abs(min) || 1;
      min -= m;
      max += m;
    }
    const pad = (max - min) * 0.1;
    return [min - pad, max + pad];
  }

  zoom(e) {
    const d = this.dataFor();
    if (!d) return;
    const w = this.canvas.width / this._dpr;
    const frac = (e.clientX - this.canvas.getBoundingClientRect().left) / w;
    const tMin = d.time[0];
    const tMax = d.time[d.time.length - 1];
    let [t0, t1] = this.view || [tMin, tMax];
    const span = t1 - t0;
    const factor = e.deltaY < 0 ? 0.8 : 1.25;
    const anchor = t0 + frac * span;
    const newSpan = span * factor;
    this.view = [anchor - newSpan * frac, anchor + newSpan * (1 - frac)];
    this.draw();
  }

  panTo(clientX) {
    const d = this.dataFor();
    if (!d || !this.drag.view) return;
    const w = this.canvas.width / this._dpr;
    const dt = (this.drag.view[1] - this.drag.view[0]) * ((this.drag.x - clientX) / w);
    this.view = [this.drag.view[0] + dt, this.drag.view[1] + dt];
    this.draw();
  }

  resetView() {
    this.view = null;
    this.draw();
  }

  toggleProbe(signal, kind) {
    circuitVm.toggleSignal(signal, kind);
  }

  draw() {
    if (!this.canvas) return;
    const d = this.dataFor();
    const ctx = this.ctx;
    const dpr = this._dpr || 1;
    const W = this.canvas.width / dpr;
    const H = this.canvas.height / dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#0b1220";
    ctx.fillRect(0, 0, W, H);

    if (!d || d.channels.length === 0) {
      this.el = this.shadowRoot.querySelector(".empty");
      return;
    }

    const tMin = d.time[0];
    const tMax = d.time[d.time.length - 1];
    let [t0, t1] = this.view || [tMin, tMax];
    if (t1 <= t0) t1 = t0 + 1e-9;
    const [yMin, yMax] = this.computeYRange(d.channels);

    // margins
    const ml = 56;
    const mr = 14;
    const mt = 12;
    const mb = 22;
    const pw = W - ml - mr;
    const ph = H - mt - mb;

    const X = (t) => ml + ((t - t0) / (t1 - t0)) * pw;
    const Y = (v) => mt + (1 - (v - yMin) / (yMax - yMin)) * ph;

    // grid + labels
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 1;
    const ny = 5;
    for (let i = 0; i <= ny; i++) {
      const y = mt + (ph * i) / ny;
      ctx.beginPath();
      ctx.moveTo(ml, y);
      ctx.lineTo(ml + pw, y);
      ctx.stroke();
      const val = yMax - ((yMax - yMin) * i) / ny;
      ctx.fillStyle = "#64748b";
      ctx.font = "10px sans-serif";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.fillText(this.fmt(val), ml - 6, y);
    }
    // x labels
    const nx = 6;
    for (let i = 0; i <= nx; i++) {
      const x = ml + (pw * i) / nx;
      ctx.beginPath();
      ctx.moveTo(x, mt);
      ctx.lineTo(x, mt + ph);
      ctx.stroke();
      const t = t0 + ((t1 - t0) * i) / nx;
      ctx.fillStyle = "#64748b";
      ctx.font = "10px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText(this.fmtTime(t) + "s", x, mt + ph + 6);
    }

    // traces
    const colorByName = new Map();
    const probeBySignal = new Map(store.probes$.value.map((p) => [p.signal, p]));
    for (const c of d.channels) {
      const probe = probeBySignal.get(c.name);
      colorByName.set(c.name, probe ? circuitVm.colorFor(probe.colorIdx) : COLORS[0]);
    }
    for (const c of d.channels) {
      ctx.strokeStyle = colorByName.get(c.name);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      let started = false;
      for (let i = 0; i < d.time.length; i++) {
        const t = d.time[i];
        const v = c.values && c.values[i];
        if (typeof v !== "number") continue;
        if (t < t0 || t > t1) {
          started = false;
          continue;
        }
        const x = X(t);
        const y = Y(v);
        if (!started) {
          ctx.moveTo(x, y);
          started = true;
        } else {
          ctx.lineTo(x, y);
        }
      }
      ctx.stroke();
    }

    // legend
    let lx = ml + 8;
    ctx.font = "11px sans-serif";
    ctx.textBaseline = "middle";
    for (const c of d.channels) {
      const col = colorByName.get(c.name);
      const probe = probeBySignal.get(c.name);
      const t = `${probe ? probe.label : c.name} (${c.kind === "voltage" ? "V" : "A"})`;
      ctx.fillStyle = col;
      ctx.fillRect(lx, mt + 4, 8, 8);
      ctx.fillStyle = "#cbd5e1";
      ctx.textAlign = "left";
      ctx.fillText(t, lx + 11, mt + 8);
      lx += 11 + ctx.measureText(t).width + 14;
    }
  }

  fmt(v) {
    if (Math.abs(v) >= 1000) return (v / 1000).toFixed(2) + "k";
    if (Math.abs(v) >= 1) return v.toFixed(2);
    if (v === 0) return "0";
    return v.toExponential(1);
  }
  fmtTime(t) {
    if (t >= 1) return t.toFixed(3);
    if (t >= 1e-3) return (t * 1e3).toFixed(2) + "m";
    if (t >= 1e-6) return (t * 1e6).toFixed(1) + "u";
    return t.toExponential(1);
  }

  render() {
    const allSignals = store.signals$.value;
    const probes = store.probes$.value;
    const hasData = !!store.scopeData$.value;
    return html`
      <div class="head">
        <span class="title">示波器</span>
        <span class="hint">滾輪縮放 · 拖曳平移</span>
        <button class="reset" @click=${() => this.resetView()}>重置縮放</button>
      </div>
      <div class="body" style="flex:1;">
        <canvas></canvas>
        <div class="empty" style="display:${hasData ? "none" : "flex"}">
          尚未有波形。<br />先建立電路並按「執行模擬」。
        </div>
      </div>
      <div class="channels">
        ${allSignals.length === 0
          ? html`<span style="color:var(--muted)">執行模擬後可在此選取顯示的訊號</span>`
          : allSignals.map((s) => {
              const probe = probes.find((p) => p.signal === s.name);
              const on = !!probe;
              const col = on ? circuitVm.colorFor(probe.colorIdx) : "#9ca3af";
              return html`<span class="channel" @click=${() => this.toggleProbe(s.name, s.kind)} style="color:${on ? col : "var(--muted)"}">
                <span class="swatch" style="background:${col}"></span>
                ${probe ? probe.label : s.name}
              </span>`;
            })}
      </div>
    `;
  }
}
customElements.define("noah-scope", NoahScope);
