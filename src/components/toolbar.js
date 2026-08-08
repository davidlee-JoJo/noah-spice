import { html, css, LitElement } from "lit";
import { store, Tool } from "../mvvm/store.js";
import { circuitVm } from "../viewmodels/circuit-vm.js";

export class NoahToolbar extends LitElement {
  static styles = css`
    :host {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 0 12px;
      background: var(--panel);
      border-bottom: 1px solid var(--border);
    }
    .brand {
      font-weight: 700;
      font-size: 15px;
      color: var(--accent);
      margin-right: 4px;
      white-space: nowrap;
    }
    .submit {
      background: var(--ok);
      border: 1px solid var(--ok);
      color: #fff;
      padding: 6px 16px;
      border-radius: 6px;
      cursor: pointer;
      font-size: 13px;
      font-family: inherit;
      font-weight: 600;
    }
    .submit:hover {
      filter: brightness(0.95);
    }
    .analysis {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 12px;
      color: var(--muted);
    }
    .analysis input {
      width: 58px;
      padding: 4px 5px;
      border: 1px solid var(--border);
      border-radius: 4px;
      font-family: inherit;
      font-size: 12px;
    }
  `;

  connectedCallback() {
    super.connectedCallback();
    this._sub = store.tool$.subscribe(() => this.requestUpdate());
    this._sub2 = store.analysis$.subscribe(() => this.requestUpdate());
  }
  disconnectedCallback() {
    super.disconnectedCallback();
    this._sub && this._sub.unsubscribe();
    this._sub2 && this._sub2.unsubscribe();
  }

  setTool(t) {
    store.tool$.next(store.tool$.value === t ? Tool.SELECT : t);
  }

  onAnalysis(e, key) {
    const a = { ...store.analysis$.value, [key]: e.target.value };
    store.analysis$.next(a);
  }

  render() {
    const tool = store.tool$.value;
    const a = store.analysis$.value;
    return html`
      <span class="brand">Noah SPICE</span>
      <div style="display:flex;gap:4px;">
        ${this.toolBtn(Tool.SELECT, "選取", "選取/移動元件")}
        ${this.toolBtn(Tool.WIRE, "導線", "連接元件腳位")}
        ${this.toolBtn(Tool.PROBE, "探針", "點選腳位以顯示該節點電壓波形")}
        ${this.toolBtn(Tool.PAN, "平移", "拖曳畫布平移")}
      </div>
      <span style="flex:1"></span>
      <div class="analysis">
        <span>.tran</span>
        <label>step</label>
        <input .value=${a.tstep} @change=${(e) => this.onAnalysis(e, "tstep")} />
        <label>stop</label>
        <input .value=${a.tstop} @change=${(e) => this.onAnalysis(e, "tstop")} />
        <label>start</label>
        <input .value=${a.tstart} @change=${(e) => this.onAnalysis(e, "tstart")} />
      </div>
      <button class="submit" @click=${() => circuitVm.run()}>▶ 執行模擬</button>
    `;
  }

  toolBtn(t, label, title) {
    return html`
      <button class=${store.tool$.value === t ? "active tb-btn" : "tb-btn"} title=${title} @click=${() => this.setTool(t)}>
        ${label}
      </button>
    `;
  }
}
customElements.define("noah-toolbar", NoahToolbar);
