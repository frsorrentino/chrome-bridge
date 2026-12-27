/**
 * Il tasto Diagnostica del popup propone l'invio delle segnalazioni
 * (compito chrome-bridge-diagnostica-21-12, Franz il 21/12: «cliccando
 * dovrebbe apparire un prompt es. 5 errori negli ultimi tot giorni, invio
 * segnalazioni?»). Il popup chiede al server, tramite il service worker, gli
 * errori in attesa nella casella observe e li invia col canale anonimo delle
 * note: popupReport() in server/observe-offer.js, report_request nel
 * WSManager, testo e controllo del mittente in extension/telemetry.js.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import WebSocket from 'ws';
import { applyEntry, buildEntry, loadConfig, boxDir, TOOL } from '../../server/observe.js';
import { popupReport } from '../../server/observe-offer.js';
import { WSManager } from '../../server/ws-manager.js';
import '../../extension/telemetry.js';
import '../../extension/popup-i18n.js';

const { reportLine, fromPopup } = globalThis.__cbTelemetry;
const { en, it } = globalThis.__cbI18n.STRINGS;

async function fakeEndpoint() {
  const posts = [];
  const srv = createServer((req, res) => {
    let body = '';
    req.on('data', (d) => { body += d; });
    req.on('end', () => {
      if (req.method === 'POST') posts.push(JSON.parse(body));
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ url: 'https://github.com/frsorrentino/chrome-bridge/issues/99' }));
    });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  return { posts, url: `http://127.0.0.1:${srv.address().port}/api/observe/report.php`, close: () => srv.close() };
}

function box({ endpoint, config = {}, env = {}, errors = 3 } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'cb-popup-report-'));
  const cfgDir = join(root, 'config', 'claude-observe');
  mkdirSync(cfgDir, { recursive: true });
  writeFileSync(join(cfgDir, 'config.json'), JSON.stringify({ endpoint, anonymizer: join(root, 'none.py'), ...config }));
  const e = { ...process.env, XDG_CONFIG_HOME: join(root, 'config'), XDG_STATE_HOME: join(root, 'state'), CLAUDE_OBSERVE_CONFIG: '' };
  delete e.CHROME_BRIDGE_OBSERVE;
  Object.assign(e, env);
  const dir = boxDir(loadConfig(e), e);
  const messages = [
    `Element not found: #row-1042 while typing value "Mario Rossi" in ${homedir()}/progetti/acme/notes.txt`,
    'Command execute_js timed out after 30000ms (tab 7)',
    'No tab with id: 483601807',
  ];
  for (let i = 0; i < errors; i++) {
    const entry = buildEntry({ name: ['click', 'execute_js', 'tab_action'][i], args: { selector: '#segreto-1042', text: 'Mario Rossi' }, message: messages[i], durationMs: 12, version: '1.37.1', env: e, cwd: join(root, 'acme-cliente.it') });
    applyEntry(dir, entry, loadConfig(e));
  }
  return { env: e, records: () => readFileSync(join(dir, `${TOOL}.jsonl`), 'utf8').trim().split('\n').map((l) => JSON.parse(l)) };
}

test('summary: quanti errori, da quando, gli id e la bozza anonima; non invia niente', async () => {
  const ep = await fakeEndpoint();
  try {
    const b = box({ endpoint: ep.url });
    const s = await popupReport({ action: 'summary' }, { env: b.env, version: '1.37.1' });
    assert.equal(s.count, 3);
    assert.equal(s.ids.length, 3);
    assert.equal(s.since, Math.min(...b.records().map((r) => Number(r.first_seen))));
    assert.match(s.title, /\[chrome-bridge\] field observations/);
    const text = `${s.title}\n${s.body}`;
    for (const bad of [homedir(), 'Mario Rossi', 'segreto-1042', 'acme-cliente.it']) assert.ok(!text.includes(bad), `${bad} nel testo: ${text}`);
    assert.equal(ep.posts.length, 0);
  } finally { ep.close(); }
});

test('send: un POST con i soli id mostrati; quelli diventano reported, gli altri restano in attesa', async () => {
  const ep = await fakeEndpoint();
  try {
    const b = box({ endpoint: ep.url });
    const s = await popupReport({ action: 'summary' }, { env: b.env, version: '1.37.1' });
    const shown = s.ids.slice(0, 2);
    const r = await popupReport({ action: 'send', ids: shown }, { env: b.env, version: '1.37.1' });
    assert.equal(ep.posts.length, 1);
    assert.equal(r.sent, 2);
    assert.equal(r.url, 'https://github.com/frsorrentino/chrome-bridge/issues/99');
    const recs = b.records();
    for (const id of shown) assert.equal(recs.find((x) => x.id === id).status, 'reported');
    assert.notEqual(recs.find((x) => x.id === s.ids[2]).status, 'reported');
    const after = await popupReport({ action: 'summary' }, { env: b.env, version: '1.37.1' });
    assert.equal(after.count, 1);
  } finally { ep.close(); }
});

test('casella vuota: count 0, e send senza id non invia', async () => {
  const ep = await fakeEndpoint();
  try {
    const b = box({ endpoint: ep.url, errors: 0 });
    assert.equal((await popupReport({ action: 'summary' }, { env: b.env })).count, 0);
    const r = await popupReport({ action: 'send', ids: [] }, { env: b.env });
    assert.equal(r.sent, 0);
    assert.equal(ep.posts.length, 0);
  } finally { ep.close(); }
});

test('il click vale anche col plugin (CHROME_BRIDGE_OBSERVE=hook) e dopo «Never» (propose false)', async () => {
  const ep = await fakeEndpoint();
  try {
    const b = box({ endpoint: ep.url, env: { CHROME_BRIDGE_OBSERVE: 'hook' }, config: { tools: { 'chrome-bridge': { propose: false } } } });
    const s = await popupReport({ action: 'summary' }, { env: b.env });
    assert.equal(s.count, 3);
    await popupReport({ action: 'send', ids: s.ids }, { env: b.env });
    assert.equal(ep.posts.length, 1);
  } finally { ep.close(); }
});

test('endpoint vuoto: summary lo dice, send fallisce senza inviare', async () => {
  const b = box({ endpoint: '' });
  const s = await popupReport({ action: 'summary' }, { env: b.env });
  assert.equal(s.sendable, false);
  await assert.rejects(popupReport({ action: 'send', ids: s.ids }, { env: b.env }), /endpoint/);
});

test('azione sconosciuta: errore', async () => {
  const b = box({ endpoint: 'http://127.0.0.1:9/x', errors: 0 });
  await assert.rejects(popupReport({ action: 'delete' }, { env: b.env }), /unknown/i);
});

// --- WSManager: report_request dall'estensione, mai da un relay ---

function connect(port, headers) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}`, { headers });
    ws.on('open', () => resolve(ws));
    ws.on('error', reject);
  });
}
const nextMessage = (ws, pred) => new Promise((resolve) => {
  const on = (raw) => { const m = JSON.parse(raw.toString()); if (pred(m)) { ws.off('message', on); resolve(m); } };
  ws.on('message', on);
});

test('report_request dall\'estensione: il gestore risponde con report_result, anche in errore', async () => {
  const m = new WSManager(0);
  const calls = [];
  m.onReportRequest = async (req) => {
    calls.push(req);
    if (req.action === 'send') throw new Error('the anonymous service is unreachable');
    return { count: 2 };
  };
  await m.start();
  const port = m.wss.address().port;
  const ws = await connect(port, { origin: 'chrome-extension://abcdefghijklmnop' });
  try {
    ws.send(JSON.stringify({ type: 'ext_init', version: '1.37.1' }));
    await nextMessage(ws, (x) => x.type === 'ext_init_ok');
    ws.send(JSON.stringify({ type: 'report_request', id: 'r1', action: 'summary' }));
    const ok = await nextMessage(ws, (x) => x.type === 'report_result');
    assert.deepEqual(ok, { type: 'report_result', id: 'r1', data: { count: 2 } });
    ws.send(JSON.stringify({ type: 'report_request', id: 'r2', action: 'send', ids: ['a'] }));
    const ko = await nextMessage(ws, (x) => x.type === 'report_result');
    assert.equal(ko.id, 'r2');
    assert.match(ko.error, /unreachable/);
    assert.deepEqual(calls.map((c) => c.action), ['summary', 'send']);
    assert.deepEqual(calls[1].ids, ['a']);
  } finally { ws.close(); await m.stop(); }
});

test('report_request da un relay client non arriva al gestore', async () => {
  const m = new WSManager(0);
  let called = 0;
  m.onReportRequest = async () => { called++; return {}; };
  await m.start();
  const port = m.wss.address().port;
  const relay = await connect(port, {});
  try {
    relay.send(JSON.stringify({ type: 'relay_init' }));
    await nextMessage(relay, (x) => x.type === 'relay_init_ok');
    relay.send(JSON.stringify({ type: 'report_request', id: 'r9', action: 'send', ids: ['a'] }));
    await new Promise((r) => setTimeout(r, 200));
    assert.equal(called, 0);
  } finally { relay.close(); await m.stop(); }
});

// --- popup: testo e mittente ---

test('reportLine: «N errors since D Mon», singolare per 1', () => {
  const since = new Date(2026, 11, 16, 10, 0).getTime() / 1000;
  assert.equal(reportLine({ count: 5, since }, en), '5 errors since 16 Dec');
  assert.equal(reportLine({ count: 1, since }, en), '1 error since 16 Dec');
  assert.equal(reportLine({ count: 5, since }, it), '5 errori dal 16 dic');
  assert.equal(reportLine({ count: 1, since: since - 8 * 86400 }, it), "1 errore dall'8 dic");
});

test('fromPopup: solo il popup dell\'estensione, mai una scheda né un\'altra pagina', () => {
  const popup = 'chrome-extension://abc/popup.html';
  assert.equal(fromPopup({ id: 'abc', url: popup }, 'abc', popup), true);
  assert.equal(fromPopup({ id: 'abc', url: popup, tab: { id: 3 } }, 'abc', popup), false);
  assert.equal(fromPopup({ id: 'abc', url: 'chrome-extension://abc/options.html' }, 'abc', popup), false);
  assert.equal(fromPopup({ id: 'other', url: popup }, 'abc', popup), false);
  assert.equal(fromPopup({ id: 'abc', url: popup, origin: 'https://evil.example' }, 'abc', popup), false);
});
