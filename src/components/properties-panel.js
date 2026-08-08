import { html, css, LitElement } from "lit";
import { store } from "../mvvm/store.js";
import { COMPONENT_TYPES } from "../models/schematic.js";
import { circuitVm } from "../viewmodels/circuit-vm.js";

export class NoahProperties extends LitElement {
  static styles = css`
    :host {
      display: block;
      background: var(--panel);
      border-left: 1px solid var(--border);
      overflow-y: auto;
      padding: 10px;
    }
    h3 {
      margin: 6px 0 10px;
      font-size: 12px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: var(--muted);
    }
    .prop-row {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 8px;
      font-size: 13px;
    }
    .prop-row label {
      width: 86px;
      flex: 0 0 86px;
      color: var(--muted);
    }
    .prop-row select,
    .prop-row input {
      flex: 1;
      min-width: 0;
      padding: 4px 6px;
      border: 1px solid var(--border);
      border-radius: 5px;
      font-size: 13px;
      font-family: inherit;
    }
    .prop-name {
      font-weight: 600;
      font-size: 13px;
      margin-bottom: 4px;
    }
    .prop-sub {
      font-size: 12px;
      color: var(--muted);
      margin-bottom: 10px;
    }
    .empty {
      color: var(--muted);
      font-size: 13px;
      line-height: 1.6;
    }
    pre.netlist {
      background: #0f172a;
      color: #cbd5e1;
      font-size: 11px;
      line-height: 1.5;
      padding: 10px;
      border-radius: 6px;
      overflow: auto;
      white-space: pre;
      max-height: 320px;
    }
    .err {
      background: #fef2f2;
      color: var(--danger);
      border: 1px solid #fecaca;
      padding: 8px;
      border-radius: 6px;
      font-size: 12px;
      white-space: pre-wrap;
      margin-bottom: 10px;
    }
    .btn-mini {
      border: 1px solid var(--border);
      background: #fff;
      border-radius: 5px;
      padding: 3px 8px;
      cursor: pointer;
      font-size: 12px;
      margin-right: 6px;
    }
    .btn-mini:hover {
      background: #f0f4ff;
    }
  `;

  connectedCallback() {
    super.connectedCallback();
    this._sub1 = store.selection$.subscribe(() => this.requestUpdate());
    this._sub2 = store.components$.subscribe(() => this.requestUpdate());
    this._sub3 = store.netlistDirty$.subscribe(() => this.requestUpdate());
    this._sub4 = store.error$.subscribe(() => this.requestUpdate());
    this._sub5 = store.analysis$.subscribe(() => this.requestUpdate());
  }
  disconnectedCallback() {
    super.disconnectedCallback();
    [this._sub1, this._sub2, this._sub3, this._sub4, this._sub5].forEach((s) => s && s.unsubscribe());
  }

  selectedComp() {
    const sel = store.selection$.value;
    if (!sel || !sel.compId) return null;
    return store.components$.value.find((c) => c.id === sel.compId) || null;
  }

  onChange(key, e) {
    const comp = this.selectedComp();
    if (!comp) return;
    circuitVm.updateComponentParams(comp.id, { [key]: e.target.value });
  }

  render() {
    const comp = this.selectedComp();
    const error = store.error$.value;
    const netlist = store.netlist$.value;
    return html`
      ${error ? html`<div class="err">${error}</div>` : ""}
      ${comp ? this.renderCompEditor(comp) : html`<div class="empty">選擇畫布中的元件以編輯參數。</div>`}
      <h3 style="margin-top:18px;">SPICE Netlist</h3>
      <pre class="netlist">${netlist}</pre>
    `;
  }

  renderCompEditor(comp) {
    const def = COMPONENT_TYPES[comp.type];
    const p = comp.params;
    const row = (label, field, onChange = (e) => this.onChange(field, e)) =>
      html`<div class="prop-row"><label>${label}</label><input .value=${p[field]} @change=${onChange} /></div>`;
    const sel = (label, field, options) => html`
      <div class="prop-row">
        <label>${label}</label>
        <select .value=${p[field]} @change=${(e) => this.onChange(field, e)}>
          ${options.map((o) => html`<option value=${o.value}>${o.label}</option>`)}
        </select>
      </div>
    `;

    return html`
      <div class="prop-name">${def.label} · ${comp.ref}</div>
      <div class="prop-sub">位置 (${Math.round(comp.x)}, ${Math.round(comp.y)})，旋轉 ${comp.rotation}°</div>
      <button class="btn-mini" @click=${() => circuitVm.rotateComponent(comp.id)}>旋轉 90°</button>
      <button class="btn-mini" @click=${() => circuitVm.deleteComponent(comp.id)}>刪除</button>

      ${comp.type === "r" || comp.type === "c" || comp.type === "l"
        ? row("數值", "value")
        : comp.type === "d"
          ? html`<div class="empty">二極體 (預設模型 ddefault)</div>`
          : ""}
      ${
        comp.type === "v" || comp.type === "i"
          ? html`
              ${sel("類型", "dctype", [
                { value: "DC", label: "直流 DC" },
                { value: "SIN", label: "弦波 SIN" },
                ...(comp.type === "v" ? [{ value: "PULSE", label: "脈波 PULSE" }] : []),
              ])}
              ${p.dctype === "DC" ? row("直流值", "dc") : ""}
              ${p.dctype === "SIN"
                ? html`${row("直流偏移", "dc")}${row("振幅", "sinAmplitude")}${row("頻率 (Hz)", "sinFreq")}`
                : ""}
              ${comp.type === "v" && p.dctype === "PULSE"
                ? html`${row("V1 (低)", "pulseV1")}${row("V2 (高)", "pulseV2")}${row("延遲", "pulseDelay")}${row(
                    "上升", "pulseRise")}${row("下降", "pulseFall")}${row("脈寬", "pulseWidth")}${row("週期", "pulsePeriod")}`
                : ""}
              ${comp.type === "v" ? row("AC 振幅", "ac") : ""}
            `
          : ""
      }
    `;
  }
}
customElements.define("noah-properties", NoahProperties);
