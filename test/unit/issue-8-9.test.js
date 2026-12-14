/**
 * Difetti delle issue #8 e #9 (claude-observe, chrome-bridge 1.30.5, macOS):
 * - upload_file su un percorso inesistente rispondeva con l'ENOENT di realpath,
 *   senza dire da dove si risolve un percorso relativo;
 * - un comando scaduto su una pagina nascosta consigliava reload e
 *   handle_dialogs, mentre la causa erano i timer rallentati da Chrome;
 * - viewport_resize con bounds in parte fuori dallo schermo passava l'errore
 *   di Chrome («Bounds must be at least 50% within visible screen space»)
 *   invece di riportare la finestra dentro il monitor (fitBounds).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { registerTools } from '../../server/tools.js';
import { fitBounds } from '../../extension/lib/window-fit.js';

function build(reply) {
  const handlers = new Map(); const sent = [];
  registerTools(
    { tool: (n, _d, s, ...rest) => handlers.set(n, { handler: rest[rest.length - 1], schema: s }) },
    { isConnected: () => true, mode: 'primary', host: 'h', port: 1, sendCommand: async (t, p) => { sent.push({ type: t, params: p }); return reply(t, p); } },
    'all',
  );
  return { handlers, sent };
}

test('upload_file su un file che non c\'è: messaggio chiaro, niente all\'estensione', async () => {
  const { handlers, sent } = build(() => ({ ok: true }));
  const missing = join(tmpdir(), `cb-manca-${process.pid}`, 'foto.jpg');
  await assert.rejects(
    handlers.get('upload_file').handler({ selector: 'input', path: missing }),
    (e) => /^No file at .*foto\.jpg/.test(e.message) && !/ENOENT/.test(e.message) && e.message.includes(process.cwd()),
  );
  assert.equal(sent.length, 0);
});

const timeoutErr = (type, tab) => new Error(`Command ${type} timed out after 65000ms (tab ${tab}) — the tab may be busy, crashed or showing a modal dialog: try tab_action reload, handle_dialogs, or raise the timeout`);

test('comando scaduto su pagina nascosta: il messaggio dice che la pagina è nascosta', async () => {
  const { handlers } = build((t) => {
    if (t === 'execute_js') throw timeoutErr(t, 7);
    if (t === 'get_page_info') return { visibility: 'hidden' };
    return {};
  });
  await assert.rejects(handlers.get('execute_js').handler({ code: '1', tab_id: 7 }),
    (e) => /timed out/.test(e.message) && /page is hidden/i.test(e.message) && /timers/.test(e.message));
});

test('comando scaduto su pagina visibile: messaggio invariato', async () => {
  const { handlers } = build((t) => {
    if (t === 'execute_js') throw timeoutErr(t, 7);
    if (t === 'get_page_info') return { visibility: 'visible' };
    return {};
  });
  await assert.rejects(handlers.get('execute_js').handler({ code: '1', tab_id: 7 }),
    (e) => /timed out/.test(e.message) && !/hidden/i.test(e.message));
});

test('comando scaduto e pagina che non risponde nemmeno a get_page_info: messaggio invariato, senza attese lunghe', async () => {
  const { handlers } = build((t) => {
    if (t === 'execute_js') throw timeoutErr(t, 7);
    return new Promise(() => {});
  });
  const t0 = Date.now();
  await assert.rejects(handlers.get('execute_js').handler({ code: '1', tab_id: 7 }),
    (e) => /timed out/.test(e.message) && !/hidden/i.test(e.message));
  assert.ok(Date.now() - t0 < 5000, `attesa di ${Date.now() - t0} ms`);
});

const AREA = { left: 0, top: 25, width: 1512, height: 920 };

test('fitBounds: una finestra spostata fuori dallo schermo torna dentro, stessa misura', () => {
  const r = fitBounds({ left: 3000, top: 2000, width: 800, height: 600 }, AREA);
  assert.deepEqual(r.bounds, { left: 712, top: 345, width: 800, height: 600 });
  assert.equal(r.adjusted, true);
});

test('fitBounds: a sinistra e in alto si ferma al bordo dell\'area utile', () => {
  const r = fitBounds({ left: -900, top: -500, width: 800, height: 600 }, AREA);
  assert.deepEqual(r.bounds, { left: 0, top: 25, width: 800, height: 600 });
});

test('fitBounds: più grande dello schermo viene ridotta all\'area utile', () => {
  const r = fitBounds({ left: 0, top: 0, width: 4000, height: 3000 }, AREA);
  assert.deepEqual(r.bounds, { left: 0, top: 25, width: 1512, height: 920 });
});

test('fitBounds: una finestra già dentro resta com\'è', () => {
  const b = { left: 100, top: 100, width: 800, height: 600 };
  const r = fitBounds(b, AREA);
  assert.deepEqual(r.bounds, b);
  assert.equal(r.adjusted, false);
});

test('fitBounds: monitor secondario con origine negativa', () => {
  const r = fitBounds({ left: -100, top: 0, width: 800, height: 600 }, { left: -1920, top: 0, width: 1920, height: 1080 });
  assert.deepEqual(r.bounds, { left: -800, top: 0, width: 800, height: 600 });
});
