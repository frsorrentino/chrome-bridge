/**
 * Due screenshot insieme su schede della stessa finestra che non disegna: il
 * primo diceva «the window is not rendering frames» a 10 s, il secondo restava
 * in coda per quei 10 s, gliene avanzavano 5 e vinceva la scadenza di trasporto
 * (15 s) con «the tab may be busy, crashed or showing a modal dialog», causa e
 * rimedio sbagliati (nota observe chrome-bridg-dc11f4ed, 23/12/2026).
 * L'attesa in coda deve contare nella scadenza della cattura.
 * Orologio finto: qui non passa tempo vero.
 */
import { test, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { SCREENSHOT_TIMEOUT_MS } from '../../server/protocol.js';

let windowId = 0; // una finestra nuova per test: i blocchi non passano dall'uno all'altro
let render; // come risponde captureVisibleTab

globalThis.chrome = {
  tabs: {
    get: async (id) => ({ id, windowId, active: true }),
    query: async () => [],
    update: async () => ({}),
    captureVisibleTab: () => render(),
  },
  windows: { get: async () => ({ state: 'normal' }), update: async () => ({}) },
  scripting: { executeScript: async () => [{ result: false }] },
};

// Prima dell'import: il pacer delle catture lega Date.now quando il modulo si
// carica, e ricorda l'ultima cattura. Un solo orologio per tutto il file, avanti.
mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_000_000 });
beforeEach(() => { windowId += 1; mock.timers.tick(60_000); });

const { withTabVisible, captureVisibleOf } = await import('../../extension/sw/screen-capture.js');


const flush = async () => { for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r)); };
async function advance(ms) {
  for (let t = 0; t < ms; t += 100) { await flush(); mock.timers.tick(100); }
  await flush();
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = (tabId) => withTabVisible(tabId, (tab, deadline) => captureVisibleOf(tab, deadline));

// Esito e istante in cui arriva, contato dalla chiamata.
function track(promise) {
  const start = Date.now();
  const out = { done: false };
  promise.then(
    (value) => Object.assign(out, { done: true, value, at: Date.now() - start }),
    (err) => Object.assign(out, { done: true, error: err.message, at: Date.now() - start }),
  );
  return out;
}

test('finestra che non disegna: anche lo screenshot in coda dice la causa vera prima della scadenza di trasporto', async () => {
  render = () => new Promise(() => {});
  const first = track(shot(1));
  const second = track(shot(2));
  await advance(SCREENSHOT_TIMEOUT_MS - 100);
  assert.match(first.error ?? '', /not rendering frames/);
  assert.ok(second.done, 'il secondo non ha ancora risposto: vincerebbe il messaggio generico del trasporto');
  assert.match(second.error, /not rendering frames/);
});

test('tre insieme: nessuno arriva alla scadenza di trasporto', async () => {
  render = () => new Promise(() => {});
  const all = [1, 2, 3].map((id) => track(shot(id)));
  await advance(SCREENSHOT_TIMEOUT_MS - 100);
  for (const r of all) {
    assert.ok(r.done);
    assert.match(r.error, /not rendering frames/);
  }
});

test('in coda dietro una cattura lunga ma sana lo screenshot riesce', async () => {
  render = async () => 'data:ok';
  const long = track(withTabVisible(1, async (tab, deadline) => { await sleep(9000); return captureVisibleOf(tab, deadline); }, { budgetMs: 115000 }));
  const queued = track(shot(2));
  await advance(11000);
  assert.equal(long.value, 'data:ok');
  assert.equal(queued.value, 'data:ok');
});

test('chi rinuncia in coda dice perché e non sblocca la finestra a chi viene dopo', async () => {
  render = async () => 'data:ok';
  let running = true;
  const long = track(withTabVisible(1, async () => { await sleep(20000); running = false; }, { budgetMs: 115000 }));
  const gaveUp = track(shot(2));
  await advance(SCREENSHOT_TIMEOUT_MS - 100);
  assert.match(gaveUp.error ?? '', /another capture of the same window/);
  assert.match(gaveUp.error, /full_page_screenshot/);
  let overlapped = null;
  const after = track(withTabVisible(3, async () => { overlapped = running; }));
  await advance(6000);
  assert.ok(long.done && after.done);
  assert.equal(overlapped, false, 'la terza è partita mentre la prima teneva ancora la finestra');
});

test('da solo, su una finestra ferma, lo screenshot aspetta 10 s come prima', async () => {
  render = () => new Promise(() => {});
  const only = track(shot(1));
  await advance(9500);
  assert.equal(only.done, false);
  await advance(1500);
  assert.match(only.error, /timed out after 10s.*not rendering frames/);
});
