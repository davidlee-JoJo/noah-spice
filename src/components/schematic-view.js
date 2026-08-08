import { html, css, LitElement } from "lit";
import { SchematicEditor } from "../editor/schematic-editor.js";
import { store, Tool } from "../mvvm/store.js";

export class SchematicView extends LitElement {
  static styles = css`
    :host {
      display: block;
      flex: 1;
      min-height: 0;
      position: relative;
      background: #fff;
      overflow: hidden;
    }
    canvas {
      display: block;
      cursor: crosshair;
    }
    canvas.probe {
      cursor: pointer;
    }
    canvas.grab,
    canvas.pan {
      cursor: grab;
    }
  `;

  firstUpdated() {
    const canvas = this.shadowRoot.querySelector("canvas");
    this._canvas = canvas;
    this.editor = new SchematicEditor(canvas);
    const ro = new ResizeObserver(() => this.resize());
    ro.observe(this);
    this.resize();
    this._sub = store.tool$.subscribe(() => this.updateCursor());
    this.updateCursor();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._sub && this._sub.unsubscribe();
  }

  updateCursor() {
    const t = store.tool$.value;
    this._canvas.className = t === Tool.PROBE ? "probe" : t === Tool.PAN ? "pan" : "";
  }

  resize() {
    if (this.editor) this.editor.setSize(this.clientWidth, this.clientHeight);
  }

  render() {
    return html`<canvas></canvas>`;
  }
}
customElements.define("schematic-view", SchematicView);
