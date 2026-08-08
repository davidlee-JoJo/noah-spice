import { html, css, LitElement } from "lit";
import { store, Tool } from "../mvvm/store.js";
import { COMPONENT_TYPES } from "../models/schematic.js";
import { drawComponent } from "../editor/drawing.js";

const ORDER = ["r", "c", "l", "v", "i", "d", "gnd"];
const TOOL_OF = { r: Tool.PLACE_RESISTOR, c: Tool.PLACE_CAPACITOR, l: Tool.PLACE_INDUCTOR, v: Tool.PLACE_VSOURCE, i: Tool.PLACE_ISOURCE, d: Tool.PLACE_DIODE, gnd: Tool.PLACE_GND };

export class NoahPalette extends LitElement {
  static styles = css`
    :host {
      display: block;
      background: var(--panel);
      border-right: 1px solid var(--border);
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
    .item {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 7px 9px;
      margin-bottom: 4px;
      border: 1px solid var(--border);
      border-radius: 6px;
      cursor: pointer;
      font-size: 13px;
      background: #fff;
    }
    .item:hover {
      background: #f0f4ff;
    }
    .item.active {
      border-color: var(--accent);
      background: #eff6ff;
    }
    .sym {
      width: 46px;
      height: 26px;
      flex: 0 0 46px;
      position: relative;
    }
    .hint {
      font-size: 11px;
      color: var(--muted);
      line-height: 1.6;
      margin-top: 14px;
      border-top: 1px solid var(--border);
      padding-top: 10px;
    }
  `;

  connectedCallback() {
    super.connectedCallback();
    this._sub = store.tool$.subscribe(() => this.requestUpdate());
  }
  disconnectedCallback() {
    super.disconnectedCallback();
    this._sub && this._sub.unsubscribe();
  }
  firstUpdated() {
    // draw previews
    this._drawPreviews();
  }
  updated() {
    this._drawPreviews();
  }

  _drawPreviews() {
    this.shadowRoot.querySelectorAll("canvas.preview").forEach((cv) => {
      const type = cv.dataset.type;
      this.renderPreview(cv, type);
    });
  }

  renderPreview(cv, type) {
    const dpr = window.devicePixelRatio || 1;
    cv.width = 46 * dpr;
    cv.height = 26 * dpr;
    const ctx = cv.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, 46, 26);
    const comp = { id: "prev", type, x: 23, y: 13, rotation: type === "gnd" ? 0 : 0, ref: "" };
    // scale small symbols to fit
    ctx.save();
    ctx.translate(comp.x, comp.y);
    ctx.scale(0.5, 0.5);
    ctx.translate(-comp.x, -comp.y);
    drawComponent(ctx, { ...comp, x: 23, y: 13 });
    ctx.restore();
  }

  setTool(type) {
    const t = TOOL_OF[type];
    store.tool$.next(store.tool$.value === t ? Tool.SELECT : t);
  }

  render() {
    const tool = store.tool$.value;
    return html`
      <h3>元件庫</h3>
      ${ORDER.map(
        (t) => html`
          <div class=${tool === TOOL_OF[t] ? "item active" : "item"} @click=${() => this.setTool(t)}>
            <div class="sym"><canvas class="preview" data-type=${t}></canvas></div>
            <span>${COMPONENT_TYPES[t].label}</span>
          </div>
        `
      )}
      <div class="hint">
        點擊元件後在畫布放置。<br />
        雙擊元件旋轉 90°。<br />
        右鍵/中鍵拖曳平移。<br />
        滾輪縮放。<br />
        選取後按 Delete 刪除。
      </div>
    `;
  }
}
customElements.define("noah-palette", NoahPalette);
