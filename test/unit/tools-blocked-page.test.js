/**
 * Pagine dove Chrome non lascia entrare script di estensioni (chrome://,
 * Chrome Web Store, pagine di altre estensioni). L'errore di executeScript
 * arrivava nudo: «Cannot access a chrome:// URL», senza dire quale scheda né
 * cosa fare. Nota observe chrome-bridg-8ae5c8ad (07/12/2026): find_text senza
 * tab_id con la scheda attiva su una pagina chrome://.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerTools } from '../../server/tools.js';
import { MessageType } from '../../server/protocol.js';

function setup(tabs, raw) {
  const handlers = new Map();
  registerTools({ tool: (name, _d, _s, ...rest) => handlers.set(name, rest[rest.length - 1]) }, {
    isConnected: () => true, mode: 'primary', port: 8765,
    sendCommand: async (type) => {
      if (type === MessageType.GET_TABS) return structuredClone(tabs);
      if (type === MessageType.FIND_TEXT) throw new Error(raw);
      throw new Error(`unexpected ${type}`);
    },
  }, 'all');
  return handlers;
}

const TABS = [
  { id: 5, active: true, url: 'chrome://extensions/', title: 'Estensioni' },
  { id: 9, active: false, url: 'https://example.com/', title: 'Example' },
];

test('find_text sulla scheda attiva chrome://: dice quale scheda e cosa fare', async () => {
  const handlers = setup(TABS, 'Cannot access a chrome:// URL');
  await assert.rejects(handlers.get('find_text')({ text: 'ciao' }), (e) => {
    assert.match(e.message, /^Cannot access a chrome:\/\/ URL/);
    assert.match(e.message, /tab 5/);
    assert.match(e.message, /chrome:\/\/extensions\//);
    assert.match(e.message, /navigate/);
    assert.match(e.message, /tab_id/);
    return true;
  });
});

test('tab_id esplicito: nomina quella scheda', async () => {
  const tabs = [{ id: 5, active: true, url: 'https://example.com/' }, { id: 7, active: false, url: 'https://chromewebstore.google.com/detail/x' }];
  const handlers = setup(tabs, 'The extensions gallery cannot be scripted.');
  await assert.rejects(handlers.get('find_text')({ text: 'ciao', tab_id: 7 }), (e) => /tab 7/.test(e.message) && /chromewebstore/.test(e.message) && /navigate/.test(e.message));
});

test('un errore qualsiasi passa com\'era', async () => {
  const handlers = setup(TABS, 'Something else broke');
  await assert.rejects(handlers.get('find_text')({ text: 'ciao' }), (e) => e.message === 'Something else broke');
});

// Nota observe chrome-bridg-5c9a05c2 (16/12/2026): screenshot su una scheda
// chrome://downloads/ rispondeva «The 'activeTab' permission is not in effect
// because this extension has not been in invoked.», che non dice né la
// pagina né il rimedio. captureVisibleTab vuole activeTab sulle pagine che
// <all_urls> non copre (chrome://, Web Store): riprodotto dal vivo il 16/12.
function setupCapture(tabs, raw) {
  const handlers = new Map();
  registerTools({ tool: (name, _d, _s, ...rest) => handlers.set(name, rest[rest.length - 1]) }, {
    isConnected: () => true, mode: 'primary', port: 8765,
    sendCommand: async (type) => {
      if (type === MessageType.GET_TABS) return structuredClone(tabs);
      throw new Error(raw);
    },
  }, 'all');
  return handlers;
}

const ACTIVE_TAB = "The 'activeTab' permission is not in effect because this extension has not been in invoked.";

test('nota chrome-bridg-5c9a05c2: screenshot su chrome://downloads dice quale scheda e che Chrome non la lascia catturare', async () => {
  const tabs = [{ id: 3, active: true, url: 'https://example.com/' }, { id: 4, active: false, url: 'chrome://downloads/' }];
  const handlers = setupCapture(tabs, ACTIVE_TAB);
  await assert.rejects(handlers.get('screenshot')({ tab_id: 4, if_changed: false }), (e) => {
    assert.match(e.message, /tab 4 shows chrome:\/\/downloads\//);
    assert.match(e.message, /capture/);
    assert.match(e.message, /Navigate that tab to a web page/);
    assert.doesNotMatch(e.message, /run scripts/);
    return true;
  });
});
