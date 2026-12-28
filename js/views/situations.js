/** L'elenco "Se succede…" in fondo alle schede. */

const row = ({ when, then, stop }) =>
  `<details class="card ${stop ? 'is-stop' : ''}"><summary>Se ${when}</summary><div class="guide-body"><p>${then}</p></div></details>`;

export const situationList = (items) => `<h4>Se succede…</h4>
  <div class="guide situations">${items.map(row).join('')}</div>`;
