/**
 * Misurare l'effetto, non l'azione. Un click che risponde "clicked: true" e
 * basta costringe il modello a uno screenshot per sapere se il menu si è
 * aperto; un type_text che non rilegge il campo dice "ok" anche quando un
 * campo controllato ha buttato via il valore. Qui il contratto lato server:
 * page_changed dall'impronta prima/dopo (con fallback a url/title quando
 * l'estensione è vecchia o la pagina non è iniettabile), value_after e
 * mismatch passati al modello con un avviso leggibile.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerTools } from '../../server/tools.js';
import { MessageType } from '../../server/protocol.js';

function build(reply) {
  const handlers = new Map(); const sent = [];
  registerTools({ tool: (n, _d, s, ...rest) => handlers.set(n, { handler: rest[rest.length - 1], schema: s, desc: _d }) },
    { isConnected: () => true, mode: 'primary', host: 'h', port: 1, sendCommand: async (t, p) => { sent.push({ type: t, params: p }); return reply(t, p, sent); } }, 'all');
  return { handlers, sent };
}
const textOf = (res) => res.content.map((c) => c.text ?? '').join('\n');
const fp = (over = {}) => ({ url: 'https://a.it/', title: 'A', nodes: 100, text: 2000, open: 0, expanded: 0, checked: 0, selected: 0, dialogs: 0, focus: 'body', ...over });

test('click: page_changed riporta il delta DOM fra le impronte prima e dopo', async () => {
  let calls = 0;
  const { handlers, sent } = build((t) => {
    if (t === MessageType.PAGE_FINGERPRINT) return (calls++ === 0) ? fp() : fp({ expanded: 1, nodes: 112, focus: 'ul#menu', settled_ms: 60 });
    if (t === MessageType.CLICK) return { clicked: true, tagName: 'BUTTON' };
    throw new Error(`unexpected ${t}`);
  });
  const out = JSON.parse(textOf(await handlers.get('click').handler({ selector: '#dd', wait_after: 'none' })));
  assert.equal(out.clicked, true);
  assert.deepEqual(out.page_changed, { nodes: '+12', expanded: '+1', focus: 'ul#menu' });
  const order = sent.map((s) => s.type);
  // expanded +1: il click ha aperto qualcosa, quindi segue l'anteprima dei ref
  // (qui GET_INTERACTIVES lancia: l'anteprima è best-effort e la risposta resta JSON puro).
  assert.deepEqual(order, [MessageType.PAGE_FINGERPRINT, MessageType.CLICK, MessageType.PAGE_FINGERPRINT, MessageType.GET_INTERACTIVES], 'impronta, click, impronta, anteprima');
});

test('click: pagina stabile → nessun page_changed, zero byte in più', async () => {
  const { handlers } = build((t) => (t === MessageType.PAGE_FINGERPRINT ? fp() : { clicked: true }));
  const out = JSON.parse(textOf(await handlers.get('click').handler({ selector: '#x', wait_after: 'none' })));
  assert.ok(!('page_changed' in out));
});

test('click: estensione vecchia (page_fingerprint sconosciuto) → fallback a url/title da get_tabs, nessun errore', async () => {
  let tabs = 0;
  const { handlers } = build((t) => {
    if (t === MessageType.PAGE_FINGERPRINT) throw new Error('Unknown command: page_fingerprint');
    if (t === MessageType.GET_TABS) return [{ id: 7, active: true, url: tabs++ === 0 ? 'https://a.it/' : 'https://a.it/next', title: 'A' }];
    return { clicked: true };
  });
  const out = JSON.parse(textOf(await handlers.get('click').handler({ selector: 'a', wait_after: 'none' })));
  assert.deepEqual(out.page_changed, { url: 'https://a.it/next' });
});

test('click occluso: nessuna impronta dopo, come prima', async () => {
  const { handlers, sent } = build((t) => (t === MessageType.PAGE_FINGERPRINT ? fp() : { clicked: false, occluded: true, occluder: { selector: '#modal' } }));
  const out = JSON.parse(textOf(await handlers.get('click').handler({ selector: '#x' })));
  assert.equal(out.occluded, true);
  assert.equal(sent.filter((s) => s.type === MessageType.PAGE_FINGERPRINT).length, 1);
});

test('type_text: mismatch dell\'estensione diventa un avviso leggibile con il rimedio', async () => {
  const { handlers } = build(() => ({ typed: true, tagName: 'input', value_after: '', mismatch: true }));
  const text = textOf(await handlers.get('type_text').handler({ selector: '#email', text: 'a@b.it' }));
  assert.match(text, /"mismatch":\s*true/);
  assert.match(text, /mode=keys/, 'l\'avviso deve dire cosa provare');
  const ok = textOf(await build(() => ({ typed: true, tagName: 'input', value_after: 'a@b.it', mismatch: false })).handlers.get('type_text').handler({ selector: '#email', text: 'a@b.it' }));
  assert.doesNotMatch(ok, /mode=keys/);
});

test('fill_form: i campi con mismatch sono elencati in testa alla risposta', async () => {
  const { handlers } = build((t) => {
    if (t === MessageType.PAGE_FINGERPRINT) return fp();
    return { fields: [
      { selector: '#a', success: true, tagName: 'input', type: 'text', value_after: 'x', mismatch: false },
      { selector: '#b', success: true, tagName: 'input', type: 'email', value_after: '', mismatch: true },
    ] };
  });
  const text = textOf(await handlers.get('fill_form').handler({ fields: [{ selector: '#a', value: 'x' }, { selector: '#b', value: 'y' }] }));
  assert.match(text, /^mismatch: #b/m);
});

test('le descrizioni dicono che l\'effetto viene riportato', () => {
  const { handlers } = build(() => ({}));
  assert.match(handlers.get('click').desc, /page_changed/);
  assert.match(handlers.get('type_text').desc, /mismatch/);
  assert.match(handlers.get('fill_form').desc, /mismatch/);
});

test('press_key: Enter che apre un dialog → page_changed e anteprima dei ref, come click', async () => {
  let calls = 0;
  const { handlers, sent } = build((t) => {
    if (t === MessageType.PAGE_FINGERPRINT) return (calls++ === 0) ? fp() : fp({ dialogs: 1, nodes: 130, settled_ms: 60 });
    if (t === MessageType.PRESS_KEY) return { pressed: true, key: 'Enter' };
    if (t === MessageType.GET_INTERACTIVES) return { elements: [{ tag: 'button', text: 'OK', selector: '#ok' }] };
    throw new Error(`unexpected ${t}`);
  });
  const text = textOf(await handlers.get('press_key').handler({ key: 'Enter' }));
  assert.match(text, /"pressed":\s*true/);
  assert.match(text, /"dialogs":\s*"\+1"/);
  assert.deepEqual(sent.map((s) => s.type), [MessageType.PAGE_FINGERPRINT, MessageType.PRESS_KEY, MessageType.PAGE_FINGERPRINT, MessageType.GET_INTERACTIVES]);
  assert.match(text, /\bn\d+\b/, 'i ref dell\'anteprima seguono il JSON');
});

test('press_key: pagina stabile → nessun page_changed, nessuna anteprima', async () => {
  const { handlers, sent } = build((t) => (t === MessageType.PAGE_FINGERPRINT ? fp() : { pressed: true }));
  const out = JSON.parse(textOf(await handlers.get('press_key').handler({ key: 'ArrowDown' })));
  assert.ok(!('page_changed' in out));
  assert.ok(!sent.some((s) => s.type === MessageType.GET_INTERACTIVES));
});

// Le pause si contano dai setTimeout chiesti, non dall'orologio: con la
// macchina carica (load 20, 15/10/2026) 120 ms di tempo reale non bastavano
// nemmeno senza pausa, e il test cadeva senza un difetto.
async function timeoutsDuring(fn) {
  const orig = globalThis.setTimeout;
  const delays = [];
  globalThis.setTimeout = (cb, ms, ...rest) => { delays.push(ms ?? 0); return orig(cb, ms, ...rest); };
  try { return { result: await fn(), delays }; } finally { globalThis.setTimeout = orig; }
}

test('click: l\'impronta dopo chiede settle; con settled_ms nessuna pausa fissa né seconda lettura', async () => {
  let calls = 0;
  const { handlers, sent } = build((t) => {
    if (t === MessageType.PAGE_FINGERPRINT) return calls++ === 0 ? fp() : fp({ settled_ms: 55 });
    return { clicked: true };
  });
  const { result, delays } = await timeoutsDuring(() => handlers.get('click').handler({ selector: '#x', wait_after: 'none' }));
  const out = JSON.parse(textOf(result));
  assert.ok(!delays.includes(150), 'niente 150 ms fissi');
  const fps = sent.filter((s) => s.type === MessageType.PAGE_FINGERPRINT);
  assert.equal(fps.length, 2);
  assert.deepEqual(fps[1].params.settle, { quiet_ms: 50, max_ms: 250 });
  assert.ok(!('page_changed' in out), 'settled_ms non è un cambiamento');
});

test('click: estensione vecchia senza settle → pausa fissa e seconda lettura', async () => {
  const { handlers, sent } = build((t) => (t === MessageType.PAGE_FINGERPRINT ? fp() : { clicked: true }));
  const { delays } = await timeoutsDuring(() => handlers.get('click').handler({ selector: '#x', wait_after: 'none' }));
  assert.ok(delays.includes(150), 'pausa fissa di 150 ms');
  assert.equal(sent.filter((s) => s.type === MessageType.PAGE_FINGERPRINT).length, 3);
});

// Nota di claude-observe del 21/10: click con wait_after=networkidle, la rete
// non si ferma mai e il tool rispondeva con l'errore dell'attesa dopo 61 s.
// Il click però era avvenuto: un modello che legge «errore» lo ripete, e un
// secondo click su «Invia» o «Paga» è un'azione doppia.
test('click: se fallisce solo wait_after il click resta riuscito e lo dice', async () => {
  const { handlers, sent } = build((t) => {
    if (t === MessageType.PAGE_FINGERPRINT) return fp();
    if (t === MessageType.CLICK) return { clicked: true, tagName: 'BUTTON' };
    if (t === MessageType.WAIT_FOR_NETWORK_IDLE) throw new Error('Command wait_for_network_idle timed out after 60000ms (tab 7)');
    throw new Error(`unexpected ${t}`);
  });
  const out = JSON.parse(textOf(await handlers.get('click').handler({ selector: '#paga', wait_after: 'networkidle' })));
  assert.equal(out.clicked, true);
  assert.equal(out.wait_after?.done, false);
  assert.match(out.wait_after?.error ?? '', /timed out/);
  assert.match(out.wait_after?.note ?? '', /do not repeat/i);
  assert.equal(sent.filter((s) => s.type === MessageType.CLICK).length, 1);
});

// Note di claude-observe (navigate ×10, tab_action ×3, screenshot ×3 e altre):
// un tab_id di una scheda già chiusa dava «No tab with id: N.» e nient'altro;
// il modello riprovava lo stesso id. Il messaggio ora dice cosa fare.
test('tab_id di una scheda chiusa: l\'errore indica get_tabs', async () => {
  const { handlers } = build(() => { throw new Error('No tab with id: 483601807.'); });
  await assert.rejects(handlers.get('tab_action').handler({ action: 'reload', tab_id: 483601807 }),
    (e) => /No tab with id: 483601807/.test(e.message) && /get_tabs/.test(e.message) && /closed/.test(e.message));
});

// Nota claude-observe chrome-bridg-edd86c4d (execute_js ×4, più get_interactives
// e upload_file sullo stesso id): quando Chrome sostituisce la scheda (prerender,
// alcuni discard) l'estensione ne registra la nuova in replaced_by, ma l'errore
// diceva solo «closed or replaced: get_tabs…», un turno in più per scoprirla.
test('tab_id di una scheda sostituita: l\'errore nomina la scheda che l\'ha presa', async () => {
  const { handlers, sent } = build((t, p) => {
    if (t === MessageType.GET_TABS) return { tabs: [{ id: 9 }], ended: { 5: { reason: 'replaced', replaced_by: 9 } } };
    throw new Error('No tab with id: 5.');
  });
  await assert.rejects(handlers.get('tab_action').handler({ action: 'reload', tab_id: 5 }),
    (e) => /No tab with id: 5/.test(e.message) && /replaced by tab 9/.test(e.message) && /tab_id 9/.test(e.message));
  const asked = sent.find((s) => s.type === MessageType.GET_TABS);
  assert.deepEqual(asked?.params?.ended, [5]);
});

test('tab_id di una scheda chiusa a mano: resta il rimando a get_tabs, niente scheda inventata', async () => {
  const { handlers } = build((t) => {
    if (t === MessageType.GET_TABS) return { tabs: [{ id: 9 }], ended: { 5: { reason: 'closed' } } };
    throw new Error('No tab with id: 5.');
  });
  await assert.rejects(handlers.get('tab_action').handler({ action: 'reload', tab_id: 5 }),
    (e) => /get_tabs/.test(e.message) && /closed/.test(e.message) && !/replaced by tab/.test(e.message));
});
