/**
 * The popup follows the browser's language (Italian or English) until the
 * user picks one in ⚙ → Language.
 * Every key the HTML names must exist in both languages, and the English
 * text baked into popup.html must match the dictionary, so the popup shows
 * no stale string before the stored language loads.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import '../../extension/popup-i18n.js';

const { STRINGS, pick, defaultLang, applyStrings } = globalThis.__cbI18n;
const HTML = readFileSync(new URL('../../extension/popup.html', import.meta.url), 'utf8');
const decode = (s) => s.replace(/&amp;/g, '&');

test('popup-i18n: en and it have the same keys', () => {
  assert.deepEqual(Object.keys(STRINGS.it).sort(), Object.keys(STRINGS.en).sort());
});

test('popup-i18n: every data-i18n key in popup.html exists, and its English text matches', () => {
  const text = [...HTML.matchAll(/data-i18n="(\w+)"[^>]*>([^<]*)</g)];
  assert.ok(text.length > 10);
  for (const [, key, shown] of text) assert.equal(decode(shown), STRINGS.en[key], key);
  for (const [, key] of HTML.matchAll(/data-i18n-(?:title|placeholder)="(\w+)"/g)) assert.ok(STRINGS.en[key], key);
});

test('popup-i18n: every key popup.js asks for exists', () => {
  const js = readFileSync(new URL('../../extension/popup.js', import.meta.url), 'utf8');
  const keys = [...js.matchAll(/\bt\('(\w+)'\)|close: '(\w+)'/g)].map((m) => m[1] || m[2]);
  assert.ok(keys.length > 10);
  for (const key of keys) assert.ok(STRINGS.en[key], key);
});

test('popup-i18n: with no saved choice, Italian browsers get Italian and the rest English', () => {
  for (const ui of ['it', 'it-IT', 'it-CH']) assert.equal(defaultLang(ui), 'it', ui);
  for (const ui of ['en-US', 'de', 'he', '']) assert.equal(defaultLang(ui), 'en', ui);
});

test('popup-i18n: unknown language falls back to English', () => {
  assert.equal(pick('xx'), STRINGS.en);
  assert.equal(pick('it'), STRINGS.it);
});

test('popup-i18n: applyStrings sets text, title, placeholder and lang', () => {
  const el = (dataset) => ({ dataset });
  const nodes = {
    '[data-i18n]': [el({ i18n: 'reconnect' })],
    '[data-i18n-title]': [el({ i18nTitle: 'settings' })],
    '[data-i18n-placeholder]': [el({ i18nPlaceholder: 'none' })],
  };
  const root = { documentElement: {}, querySelectorAll: (sel) => nodes[sel] };
  applyStrings(root, 'it');
  assert.equal(nodes['[data-i18n]'][0].textContent, '↻ Riconnetti');
  assert.equal(nodes['[data-i18n-title]'][0].title, 'Impostazioni');
  assert.equal(nodes['[data-i18n-placeholder]'][0].placeholder, '(nessuno)');
  assert.equal(root.documentElement.lang, 'it');
  applyStrings(root, 'xx');
  assert.equal(root.documentElement.lang, 'en');
});
