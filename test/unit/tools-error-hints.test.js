import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerTools } from '../../server/tools.js';

// Issue #6 (osservazioni dal campo, 20/11): tre errori che il modello non
// sapeva come correggere. Ogni test riproduce il messaggio arrivato dal campo.

function setup(canned = {}) {
  const handlers = new Map();
  const fakeServer = { tool(name, _d, _s, ...rest) { handlers.set(name, rest[rest.length - 1]); } };
  const fakeWs = {
    isConnected: () => true, mode: 'primary', port: 8765,
    sendCommand: async (type, params) => {
      if (typeof canned[type] === 'function') return canned[type](params);
      if (!(type in canned)) throw new Error(`No canned response for ${type}`);
      return canned[type];
    },
  };
  registerTools(fakeServer, fakeWs);
  return handlers;
}

const HTML = '<table><tr><th>Born</th><td class="infobox-data"><a href="/wiki/X">X</a></td></tr></table>';

test('extract: un item_selector che il parser rifiuta dice quale sintassi vale lato server', async () => {
  const handlers = setup({ read_page: HTML });
  await assert.rejects(
    handlers.get('extract')({ item_selector: 'th:-soup-contains("Born") + td', fields: { v: {} } }),
    (e) => {
      assert.match(e.message, /^Invalid selector for item_selector: th:-soup-contains\("Born"\) \+ td — Unknown pseudo-class :-soup-contains/);
      assert.match(e.message, /css-select/);
      assert.match(e.message, /:contains\("text"\)/);
      return true;
    },
  );
});

test('extract: un selettore di campo rifiutato nomina il campo', async () => {
  const handlers = setup({ read_page: HTML });
  await assert.rejects(
    handlers.get('extract')({ item_selector: 'tr', fields: { born: { selector: 'text="Born"' } } }),
    (e) => /^Invalid selector for fields\.born: text="Born" — Unmatched selector: ="Born"\. /.test(e.message),
  );
});

test('extract: :contains() funziona lato server, come dice il messaggio', async () => {
  const handlers = setup({ read_page: HTML });
  const out = await handlers.get('extract')({ item_selector: 'tr', fields: { v: { selector: 'th:contains("Born") + td' } }, format: 'json' });
  assert.deepEqual(JSON.parse(out.content[0].text).items, [{ v: 'X' }]);
});

const HTTP_FAIL = "net::ERR_HTTP_RESPONSE_CODE_FAILURE loading https://example.test/missing (tab 42 shows the browser's error page)";

test('navigate: ERR_HTTP_RESPONSE_CODE_FAILURE riporta lo status HTTP catturato dall\'estensione', async () => {
  let asked = null;
  const handlers = setup({
    navigate: () => { throw new Error(HTTP_FAIL); },
    get_response_headers: (p) => { asked = p; return { available: true, url: 'https://example.test/missing', status: 404, headers: {} }; },
  });
  await assert.rejects(handlers.get('navigate')({ url: 'https://example.test/missing' }), (e) => {
    assert.equal(e.message, `${HTTP_FAIL}: the server answered HTTP 404 with an empty body, so there is no page to read`);
    return true;
  });
  assert.deepEqual(asked, { tab_id: 42 });
});

test('navigate: senza status catturato per quell\'URL lo dice senza inventare un numero', async () => {
  const handlers = setup({
    navigate: () => { throw new Error(HTTP_FAIL); },
    get_response_headers: { available: true, url: 'https://example.test/other', status: 200, headers: {} },
  });
  await assert.rejects(handlers.get('navigate')({ url: 'https://example.test/missing' }),
    (e) => e.message === `${HTTP_FAIL}: the server answered an HTTP error status with an empty body, so there is no page to read`);
});

test('navigate: gli altri errori di rete passano invariati', async () => {
  const refused = "net::ERR_CONNECTION_REFUSED loading http://127.0.0.1:9/ (tab 7 shows the browser's error page)";
  const handlers = setup({ navigate: () => { throw new Error(refused); } });
  await assert.rejects(handlers.get('navigate')({ url: 'http://127.0.0.1:9/' }), (e) => e.message === refused);
});

test('execute_js: await al primo livello suggerisce la IIFE async', async () => {
  const handlers = setup({ execute_js: () => { throw new Error('await is only valid in async functions and the top level bodies of modules'); } });
  await assert.rejects(handlers.get('execute_js')({ code: 'await fetch("/x")' }), (e) => {
    assert.match(e.message, /^await is only valid in async functions and the top level bodies of modules\. /);
    assert.match(e.message, /\(async \(\) => \{ \.\.\.; return value; \}\)\(\)/);
    return true;
  });
});

test('execute_js: gli altri errori passano invariati', async () => {
  const handlers = setup({ execute_js: () => { throw new Error('x is not defined'); } });
  await assert.rejects(handlers.get('execute_js')({ code: 'x' }), (e) => e.message === 'x is not defined');
});
