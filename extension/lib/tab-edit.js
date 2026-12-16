/**
 * Mentre l'utente trascina una scheda, Chrome rifiuta ogni modifica alla barra
 * delle schede (tabs.create, update, move, remove…) con «Tabs cannot be edited
 * right now (user may be dragging a tab).». L'errore è passeggero: arrivava
 * nudo al modello, che non sapeva se ritentare (note observe
 * chrome-bridg-ba0b1c3d e chrome-bridg-cb3e2bdd, 14/12/2026). tabEdit ritenta
 * la stessa chiamata finché il trascinamento finisce; Chrome rifiuta prima di
 * fare qualunque cosa, quindi ritentare non raddoppia l'effetto.
 */
const DRAGGING = /Tabs cannot be edited right now/;

export async function tabEdit(fn, { wait = 5000, step = 200 } = {}) {
  const until = Date.now() + wait;
  for (;;) {
    try {
      return await fn();
    } catch (err) {
      if (!DRAGGING.test(err?.message ?? '')) throw err;
      if (Date.now() >= until) {
        throw new Error(`${err.message.replace(/\.$/, '')}: retried for ${Math.round(wait / 1000)} s and the tab strip stayed locked. `
          + 'Chrome refuses tab changes while a drag is in progress: ask the user to finish or cancel the drag, then retry.');
      }
      await new Promise((r) => setTimeout(r, step));
    }
  }
}
