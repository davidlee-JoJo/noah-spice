import { html, css, LitElement } from "lit";
import { store, Tool } from "../mvvm/store.js";

export class AppShell extends LitElement {
  static styles = css`
    :host {
      display: block;
      height: 100vh;
    }
    .app-shell {
      display: grid;
      grid-template-rows: var(--toolbar-h) 1fr var(--status-h);
      height: 100vh;
    }
    .main-grid {
      display: grid;
      grid-template-columns: 170px 1fr 270px;
      min-height: 0;
      overflow: hidden;
    }
  `;

  render() {
    return html`
      <div class="app-shell">
        <noah-toolbar></noah-toolbar>
        <div class="main-grid">
          <noah-palette></noah-palette>
          <div class="center" style="display:flex;flex-direction:column;min-height:0;overflow:hidden;">
            <schematic-view></schematic-view>
            <noah-scope></noah-scope>
          </div>
          <noah-properties></noah-properties>
        </div>
        <noah-status></noah-status>
      </div>
    `;
  }
}
customElements.define("app-shell", AppShell);
