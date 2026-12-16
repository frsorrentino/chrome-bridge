/**
 * Note observe del 14/12/2026 (chrome-bridg-ba0b1c3d, chrome-bridg-cb3e2bdd):
 * create_tab e navigate fallivano con «Tabs cannot be edited right now (user
 * may be dragging a tab).». Chrome blocca le modifiche alla barra delle schede
 * finché un trascinamento è in corso: l'errore è passeggero, e il modello lo
 * riceveva nudo. tabEdit ritenta finché il trascinamento finisce.
 *
 * Nota chrome-bridg-5a3774a1 (14/12/2026): create_tab senza new_window
 * rispondeva «No current window» con Chrome aperto senza finestre normali.
 * Ora apre una finestra.
 *
 * cmdCreateTab vive nel service worker, che non si importa in Node: se ne
 * estrae il sorgente e lo si esegue con un chrome finto.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { tabEdit } from '../../extension/lib/tab-edit.js';

const DRAG = 'Tabs cannot be edited right now (user may be dragging a tab).';

test('tabEdit: ritenta durante il trascinamento e restituisce il risultato', async () => {
  let calls = 0;
  const r = await tabEdit(async () => { calls++; if (calls < 3) throw new Error(DRAG); return 'ok'; }, { step: 1 });
  assert.equal(r, 'ok');
  assert.equal(calls, 3);
});

test('tabEdit: un altro errore passa subito, senza ritentare', async () => {
  let calls = 0;
  await assert.rejects(tabEdit(async () => { calls++; throw new Error('No tab with id: 4'); }, { step: 1 }), /No tab with id: 4/);
  assert.equal(calls, 1);
});

test('tabEdit: trascinamento che non finisce: errore che dice cosa succede e cosa fare', async () => {
  let calls = 0;
  await assert.rejects(tabEdit(async () => { calls++; throw new Error(DRAG); }, { step: 1, wait: 20 }), (e) => {
    assert.match(e.message, /^Tabs cannot be edited right now/);
    assert.match(e.message, /retried for/);
    assert.match(e.message, /drag/);
    return true;
  });
  assert.ok(calls > 1);
});

const SW = readFileSync(new URL('../../extension/service-worker.js', import.meta.url), 'utf8');

function loadSwFunction(name, chrome) {
  const body = SW.match(new RegExp(`async function ${name}\\([\\s\\S]*?\\n}\\n`))[0];
  return new Function('chrome', 'tabEdit', 'waitForComplete', 'windowBoundsReport', 'watchNavErrors', 'navErrorMessage', 'resolveTabId',
    `${body}; return ${name};`)(
    chrome,
    (fn) => tabEdit(fn, { step: 1 }),
    async () => {},
    async () => ({}),
    () => ({ errorFor: () => null, stop() {} }),
    () => '',
    async (id) => id,
  );
}

test('create_tab: trascinamento in corso, la scheda si apre quando finisce', async () => {
  let calls = 0;
  const chrome = {
    tabs: {
      create: async (o) => { calls++; if (calls === 1) throw new Error(DRAG); return { id: 7, url: o.url, status: 'complete' }; },
      get: async (id) => ({ id, url: 'https://example.com/', title: 'Ex' }),
    },
  };
  const r = await loadSwFunction('cmdCreateTab', chrome)({ url: 'https://example.com/' });
  assert.equal(r.id, 7);
  assert.equal(calls, 2);
});

test('navigate senza tab_id: trascinamento in corso, la scheda si apre quando finisce', async () => {
  let calls = 0;
  const chrome = {
    webNavigation: { onErrorOccurred: {} },
    tabs: {
      create: async (o) => { calls++; if (calls === 1) throw new Error(DRAG); return { id: 8, url: o.url, status: 'complete' }; },
      get: async (id) => ({ id, url: 'https://example.com/', title: 'Ex' }),
    },
  };
  const r = await loadSwFunction('cmdNavigate', chrome)({ url: 'https://example.com/' });
  assert.equal(r.tabId, 8);
  assert.equal(calls, 2);
});

test('navigate con tab_id: trascinamento in corso, tabs.update ritentato', async () => {
  let calls = 0;
  const chrome = {
    webNavigation: { onErrorOccurred: {} },
    tabs: {
      update: async () => { calls++; if (calls === 1) throw new Error(DRAG); },
      get: async (id) => ({ id, url: 'https://example.com/', title: 'Ex' }),
    },
  };
  const r = await loadSwFunction('cmdNavigate', chrome)({ url: 'https://example.com/', tab_id: 5 });
  assert.equal(r.url, 'https://example.com/');
  assert.equal(calls, 2);
});

test('nota chrome-bridg-5a3774a1: create_tab senza finestre normali apre una finestra', async () => {
  const created = [];
  const chrome = {
    tabs: {
      create: async () => { throw new Error('No current window'); },
      get: async (id) => ({ id, url: 'https://example.com/', title: 'Ex' }),
    },
    windows: {
      create: async (o) => { created.push(o); return { id: 2, tabs: [{ id: 9, url: o.url }] }; },
    },
  };
  const r = await loadSwFunction('cmdCreateTab', chrome)({ url: 'https://example.com/', active: false });
  assert.equal(created.length, 1);
  assert.equal(created[0].url, 'https://example.com/');
  assert.equal(r.id, 9);
  assert.equal(r.window_id, 2);
  assert.match(r.note, /no browser window/i);
});
