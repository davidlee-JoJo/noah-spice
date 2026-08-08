import { html, css, LitElement } from "lit";
import { store } from "../mvvm/store.js";

const STATUS_TEXT = { idle: "就緒", running: "模擬中…", done: "模擬完成", error: "模擬失敗" };
const STATUS_COLOR = { idle: "#9ca3af", running: "#f59e0b", done: "#16a34a", error: "#dc2626" };

export class NoahStatus extends LitElement {
  static styles = css`
    :host {
      display: flex;
      align-items: center;
      gap: 14px;
      padding: 0 12px;
      font-size: 12px;
      background: var(--panel);
      border-top: 1px solid var(--border);
      color: var(--muted);
    }
    .dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      display: inline-block;
      margin-right: 6px;
      vertical-align: middle;
    }
    .grow {
      flex: 1;
    }
  `;

  connectedCallback() {
    super.connectedCallback();
    this._sub1 = store.simStatus$.subscribe(() => this.requestUpdate());
    this._sub2 = store.components$.subscribe(() => this.requestUpdate());
    this._sub3 = store.wires$.subscribe(() => this.requestUpdate());
    this._sub4 = store.scopeData$.subscribe(() => this.requestUpdate());
    this._sub5 = store.tool$.subscribe(() => this.requestUpdate());
  }
  disconnectedCallback() {
    super.disconnectedCallback();
    [this._sub1, this._sub2, this._sub3, this._sub4, this._sub5].forEach((s) => s && s.unsubscribe());
  }

  render() {
    const status = store.simStatus$.value;
    const comps = store.components$.value.length;
    const wires = store.wires$.value.length;
    const data = store.scopeData$.value;
    const points = data ? data.time?.length || 0 : 0;
    const toolNames = {
      select: "選取",
      wire: "導線",
      pan: "平移",
      probe: "探針",
      "place:r": "放置電阻",
      "place:c": "放置電容",
      "place:l": "放置電感",
      "place:v": "放置電壓源",
      "place:i": "放置電流源",
      "place:d": "放置二極體",
      "place:gnd": "放置接地",
    };
    const color = STATUS_COLOR[status];
    return html`
      <span><span class="dot" style="background:${color}"></span>${STATUS_TEXT[status]}</span>
      <span class="grow"></span>
      <span>工具：${toolNames[store.tool$.value] || "選取"}</span>
      <span>元件 ${comps}</span>
      <span>導線 ${wires}</span>
      <span>波形點數 ${points}</span>
    `;
  }
}
customElements.define("noah-status", NoahStatus);
