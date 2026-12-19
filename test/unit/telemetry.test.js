import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../../extension/telemetry.js';

const { pushError, buildDiagnostics } = globalThis.__cbTelemetry;

test('pushError accoda e limita a max (default 5)', () => {
  let buf = [];
  for (let i = 1; i <= 7; i++) buf = pushError(buf, { ts: i, tool: 't', message: `e${i}` });
  assert.equal(buf.length, 5);
  assert.equal(buf[0].message, 'e3'); // i più vecchi cadono
  assert.equal(buf[4].message, 'e7');
});

test('pushError non muta il buffer originale', () => {
  const orig = [{ ts: 1, tool: 'a', message: 'x' }];
  const next = pushError(orig, { ts: 2, tool: 'b', message: 'y' });
  assert.equal(orig.length, 1);
  assert.equal(next.length, 2);
});

test('buildDiagnostics produce JSON leggibile con tutti i campi', () => {
  const out = buildDiagnostics({
    extensionVersion: '1.7.0',
    serverVersion: '1.7.0',
    chromeVersion: '150.0.0.0',
    state: 'connected',
    port: 8765,
    userScriptsEnabled: false,
    instrument: true,
    toolCallCount: 42,
    lastTool: 'screenshot',
    recentErrors: [{ ts: 1, tool: 'click', message: 'boom' }],
  });
  const parsed = JSON.parse(out);
  assert.equal(parsed.extension, '1.7.0');
  assert.equal(parsed.server, '1.7.0');
  assert.equal(parsed.state, 'connected');
  assert.equal(parsed.userScripts, false);
  assert.equal(parsed.toolCalls, 42);
  assert.equal(parsed.recentErrors[0].message, 'boom');
});

test('buildDiagnostics con serverVersion null → "unknown"', () => {
  const parsed = JSON.parse(buildDiagnostics({
    extensionVersion: '1.7.0', serverVersion: null, chromeVersion: 'x',
    state: 'disconnected', port: 8765, userScriptsEnabled: true, instrument: false,
    toolCallCount: 0, lastTool: null, recentErrors: [],
  }));
  assert.equal(parsed.server, 'unknown');
});

// Richiesta di recensione (scheda Store, compito chrome-bridge-store-scheda-19-12):
// una sola, dopo 20 comandi riusciti in almeno 3 giorni diversi; «Più tardi»
// la rimanda di 14 giorni una volta sola, «No» e «Recensisci» la chiudono per sempre.
const { countUse, shouldAskReview, REVIEW_URL } = globalThis.__cbTelemetry;
const DAY = 86400000;

test('countUse conta i riusciti e tiene i giorni distinti, al più 3', () => {
  let u = { ok: 0, days: [] };
  for (const d of ['2026-12-01', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04']) u = countUse(u, d);
  assert.equal(u.ok, 5);
  assert.deepEqual(u.days, ['2026-12-01', '2026-12-02', '2026-12-03']);
});

test('shouldAskReview: sì solo con 20 riusciti in 3 giorni', () => {
  const now = Date.UTC(2026, 11, 20);
  assert.equal(shouldAskReview({ ok: 19, days: ['a', 'b', 'c'] }, {}, now), false);
  assert.equal(shouldAskReview({ ok: 200, days: ['a', 'b'] }, {}, now), false);
  assert.equal(shouldAskReview({ ok: 20, days: ['a', 'b', 'c'] }, {}, now), true);
  assert.equal(shouldAskReview(undefined, undefined, now), false);
});

test('shouldAskReview: «No» e «Recensisci» chiudono, «Più tardi» rimanda di 14 giorni', () => {
  const ready = { ok: 20, days: ['a', 'b', 'c'] };
  const now = Date.UTC(2026, 11, 20);
  assert.equal(shouldAskReview(ready, { state: 'never' }, now), false);
  assert.equal(shouldAskReview(ready, { state: 'done' }, now), false);
  assert.equal(shouldAskReview(ready, { state: 'later', until: now + 14 * DAY }, now + 13 * DAY), false);
  assert.equal(shouldAskReview(ready, { state: 'later', until: now + 14 * DAY }, now + 14 * DAY), true);
});

test('REVIEW_URL è la pagina delle recensioni della scheda', () => {
  assert.equal(REVIEW_URL, 'https://chromewebstore.google.com/detail/bioknpaeahidbelaljjohjofiloeodmb/reviews');
});
