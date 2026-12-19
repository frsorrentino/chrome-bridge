/**
 * Due errori arrivavano nudi, senza causa né rimedio (note claude-observe del
 * 17/12/2026):
 * - chrome-bridg-ebae16db: http_request rispondeva «Failed to fetch», il
 *   TypeError di fetch() quando la richiesta muore prima di una risposta
 *   (DNS, connessione rifiutata, TLS, regola che blocca). Non diceva quale
 *   URL né come vedere la causa.
 * - chrome-bridg-e6d6f036: get_tabs rispondeva «Chrome extension disconnected»
 *   dopo 24 s: l'estensione era caduta a comando in corso. Non diceva se il
 *   comando fosse partito né che il prossimo aspetta la riconnessione.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerTools } from '../../server/tools.js';
import { MessageType } from '../../server/protocol.js';

function setup(failOn, raw) {
  const handlers = new Map();
  registerTools({ tool: (name, _d, _s, ...rest) => handlers.set(name, rest[rest.length - 1]) }, {
    isConnected: () => true, mode: 'primary', port: 8765,
    sendCommand: async (type) => {
      if (type === failOn) throw new Error(raw);
      if (type === MessageType.GET_TABS) return [{ id: 5, active: true, url: 'https://example.com/' }];
      throw new Error(`unexpected ${type}`);
    },
  }, 'all');
  return handlers;
}

test('http_request «Failed to fetch»: nomina la URL, le cause possibili e navigate', async () => {
  const handlers = setup(MessageType.HTTP_REQUEST, 'Failed to fetch');
  await assert.rejects(handlers.get('http_request')({ url: 'https://api.example.org/v1/items?x=1' }), (e) => {
    assert.match(e.message, /Failed to fetch/);
    assert.match(e.message, /https:\/\/api\.example\.org/);
    assert.match(e.message, /before any response/);
    assert.match(e.message, /DNS/);
    assert.match(e.message, /navigate/);
    return true;
  });
});

test('http_request con un altro errore: passa com\'era', async () => {
  const handlers = setup(MessageType.HTTP_REQUEST, 'http_request needs an absolute http(s) URL, got "x"');
  await assert.rejects(handlers.get('http_request')({ url: 'x' }), (e) => e.message === 'http_request needs an absolute http(s) URL, got "x"');
});

for (const raw of ['Chrome extension disconnected', 'Extension disconnected']) {
  test(`«${raw}» a comando in corso: dice che l'esito è incerto e che il prossimo aspetta`, async () => {
    const handlers = setup(MessageType.GET_TABS, raw);
    await assert.rejects(handlers.get('get_tabs')({}), (e) => {
      assert.match(e.message, /disconnected/i);
      assert.match(e.message, /while get_tabs was running/);
      assert.match(e.message, /may or may not/);
      assert.match(e.message, /reconnect/);
      return true;
    });
  });
}
