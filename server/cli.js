#!/usr/bin/env node

/**
 * CLI di chrome-bridge: stessi comandi dei tool MCP, via Bash.
 *
 * Si connette come client relay al server WebSocket già attivo (mai come
 * primary: processo breve, non deve contendere la porta all'istanza MCP).
 * Pensata per batch e output filtrabili con pipe:
 *
 *   chrome-bridge tabs
 *   chrome-bridge read_console --tab-id 42 | grep -i error | head -5
 *   chrome-bridge js --code 'document.title'
 *   chrome-bridge screenshot --out /tmp/shot.png
 */

import { uploadBuffer } from './upload.js';
import WebSocket from 'ws';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { realpathSync } from 'node:fs';
import { basename, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_PORT, MessageType, VERSION, createCommand, getTimeout } from './protocol.js';
import { consoleLines, networkLines, interactivesLines, linksLines } from './formatters.js';
import { runAssert } from './assertions.js';
import { checkLinksBatch } from './link-checker.js';
import { evaluateSecurityHeaders } from './security-headers.js';
import { windowLayout } from './layouts.js';
import { toHar } from './har.js';
import { decodeTrackingRequests, trackingLines } from './trackers.js';
import { parseRedirectCsv, checkRedirects, redirectLines } from './redirects.js';
import { runAudit, summarizeAudit, auditReport } from './audit.js';
import { parseCsv, fillFromRows, fillLines } from './csv-fill.js';
import { toPlaywrightTest } from './playwright-export.js';
import { redactHar, redactText, redactHeaders, buildManifest, evidenceIndex } from './evidence.js';

const INTERNAL_TYPES = new Set([
  MessageType.RESULT, MessageType.ERROR, MessageType.PING, MessageType.PONG,
  MessageType.EXT_INIT, MessageType.RELAY_INIT,
]);

// Comandi virtuali: logica lato CLI (come i corrispondenti tool MCP lato server)
const VIRTUAL_COMMANDS = new Set(['status', 'window_layout', 'check_links', 'security_headers', 'replay', 'assert', 'track', 'redirects', 'audit', 'export', 'evidence', 'run', 'list-tools']);

const ALIASES = { tabs: 'get_tabs', js: 'execute_js', console: 'read_console', network: 'monitor_network', interactives: 'get_interactives' };

const VALID_COMMANDS = new Set([
  ...Object.values(MessageType).filter((t) => !INTERNAL_TYPES.has(t)),
  ...VIRTUAL_COMMANDS,
]);

// Opzioni consumate dalla CLI, mai inoltrate all'estensione
const CLI_OPTS = new Set(['out', 'format', 'max_chars']);

// La coercizione numerica cieca corrompeva i valori testuali: `--text 00185`
// diventava 185 (CAP, prefissi telefonici, codici con zeri iniziali digitati
// sbagliati in silenzio) e `--code 42` diventava un numero invece di sorgente
// JS. Solo le chiavi che sono davvero numeriche/booleane vengono convertite.
const NUMERIC_KEYS = new Set([
  'tab_id', 'frame_id', 'limit', 'timeout', 'interval', 'max_length', 'max_chars',
  'max_rows', 'max_items', 'max_scrolls', 'max_segments', 'segment_offset', 'max_selectors',
  'delay', 'offset', 'scan_rows', 'width', 'height', 'x', 'y', 'level_num',
  'status', 'zoom', 'depth', 'count', 'index', 'port', 'threshold', 'scale',
  'latitude', 'longitude', 'accuracy', 'step_px', 'settle_ms', 'repeat', 'wait_ms', 'concurrency', 'delay_ms', 'interval_s', 'expires_min', 'since', 'max_scrolls',
]);
const BOOLEAN_KEYS = new Set([
  'clear', 'stop', 'force', 'visible', 'visible_only', 'stitch', 'reset',
  'attributes', 'childList', 'characterData', 'subtree', 'print_mode',
  'include_cross_origin', 'headless', 'active', 'submit', 'accept', 'include_rect', 'reload', 'once', 'keep_tab',
]);

function coerce(raw, key) {
  if (BOOLEAN_KEYS.has(key)) {
    if (raw === 'true') return true;
    if (raw === 'false') return false;
  }
  if (NUMERIC_KEYS.has(key) && /^-?\d+(\.\d+)?$/.test(raw)) return Number(raw);
  // Chiavi non dichiarate: true/false restano booleani (comodo per i flag noti
  // dei tool), tutto il resto resta stringa.
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  return raw;
}

export function parseCliArgs(argv) {
  const [cmdRaw, ...rest] = argv;
  if (!cmdRaw) throw new Error('Unknown command: (none). Run with --help.');
  const command = ALIASES[cmdRaw] ?? cmdRaw;
  if (!VALID_COMMANDS.has(command)) throw new Error(`Unknown command: ${cmdRaw}. Run with --help.`);

  const params = {};
  const opts = {};
  for (let i = 0; i < rest.length; i++) {
    const arg = rest[i];
    if (!arg.startsWith('--')) throw new Error(`Unexpected argument: ${arg} (flags are --key value)`);
    const key = arg.slice(2).replaceAll('-', '_');
    let value = true;
    if (i + 1 < rest.length && !rest[i + 1].startsWith('--')) {
      value = coerce(rest[++i], key);
    }
    if (key === 'json') {
      Object.assign(params, JSON.parse(value));
    } else if (CLI_OPTS.has(key)) {
      opts[key] = value;
    } else {
      params[key] = value;
    }
  }
  return { command, params, opts };
}

// ─── Connessione relay ───────────────────────────────────────────

function connect(port) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}`);
    const pending = new Map();

    ws.on('open', () => {
      ws.send(JSON.stringify({ type: MessageType.RELAY_INIT }));
      resolve({
        sendCommand(type, params = {}) {
          return new Promise((res, rej) => {
            const command = createCommand(type, params);
            // Come ws-manager: un timeout chiesto dal comando alza quello di trasporto.
            const asked = Number(params?.timeout);
            const timeout = Number.isFinite(asked) && asked > 0 ? Math.max(getTimeout(type), asked + 5000) : getTimeout(type);
            const timer = setTimeout(() => {
              pending.delete(command.id);
              rej(new Error(`Command ${type} timed out after ${timeout}ms`));
            }, timeout);
            pending.set(command.id, { res, rej, timer });
            ws.send(JSON.stringify(command));
          });
        },
        close: () => ws.close(),
      });
    });

    ws.on('message', (raw) => {
      let msg;
      try { msg = JSON.parse(raw.toString()); } catch { return; }
      const entry = pending.get(msg.id);
      if (!entry) return;
      pending.delete(msg.id);
      clearTimeout(entry.timer);
      if (msg.type === MessageType.ERROR) entry.rej(new Error(msg.error || 'Unknown error from extension'));
      else entry.res(msg.data);
    });

    ws.on('error', (err) => {
      reject(new Error(err.code === 'ECONNREFUSED'
        ? `chrome-bridge server not running on port ${port} — start a Claude Code session (MCP server) or run: npm start`
        : err.message));
    });
  });
}

// ─── Output helpers ──────────────────────────────────────────────

const MIME_BY_EXT = {
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.pdf': 'application/pdf',
  '.txt': 'text/plain', '.csv': 'text/csv', '.json': 'application/json',
  '.zip': 'application/zip', '.mp4': 'video/mp4', '.webm': 'video/webm',
};

function printResult(text, opts) {
  // Nessun troncamento quando l'output non va a un terminale (pipe verso
  // jq/grep) o quando è JSON: la nota per umani rendeva il JSON non parsabile.
  const isJson = (() => {
    const t = text.trimStart();
    if (!t.startsWith('{') && !t.startsWith('[')) return false;
    try { JSON.parse(text); return true; } catch { return false; }
  })();
  const explicit = opts.max_chars !== undefined;
  const max = explicit ? opts.max_chars : (process.stdout.isTTY && !isJson ? 20000 : 0);
  if (max > 0 && text.length > max) {
    text = text.slice(0, max) + `\n…[truncated, ${text.length - max} more chars — use --max-chars 0 for full output, or pipe through grep/head]`;
  }
  process.stdout.write(text + '\n');
}

async function writeImages(images, outBase) {
  const paths = [];
  const dot = outBase.lastIndexOf('.');
  const stem = dot > 0 ? outBase.slice(0, dot) : outBase;
  const ext = dot > 0 ? outBase.slice(dot) : '.png';
  for (let i = 0; i < images.length; i++) {
    const path = images.length === 1 ? `${stem}${ext}` : `${stem}-${i + 1}${ext}`;
    await writeFile(path, Buffer.from(images[i], 'base64'));
    paths.push(path);
  }
  return paths;
}

// ─── Replay ──────────────────────────────────────────────────────

/** Sostituisce i placeholder {{key}} nelle stringhe di un albero di params. */
export function substituteVars(value, vars) {
  if (typeof value === 'string') {
    return value.replace(/\{\{(\w+)\}\}/g, (m, key) => (key in vars ? String(vars[key]) : m));
  }
  if (Array.isArray(value)) return value.map((v) => substituteVars(v, vars));
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, substituteVars(v, vars)]));
  }
  return value;
}

/** Legge un recording jsonl e ritorna gli step {command, params}. */
export function parseReplayFile(content) {
  return content.split('\n').filter((l) => l.trim()).map((line, i) => {
    let step;
    try { step = JSON.parse(line); } catch { throw new Error(`Invalid JSON at line ${i + 1}`); }
    if (!step.command) throw new Error(`Missing "command" at line ${i + 1}`);
    return { command: step.command, params: step.params ?? {} };
  });
}

async function replay(client, params) {
  if (!params.file) throw new Error('replay requires --file /path/to/flow.jsonl');
  const vars = params.vars ? (typeof params.vars === 'string' ? JSON.parse(params.vars) : params.vars) : {};
  const delay = params.delay ?? 0;
  const stopOnError = params.stop_on_error ?? true;
  const steps = parseReplayFile(await readFile(params.file, 'utf8'));
  const out = [];
  let failed = 0;
  for (let i = 0; i < steps.length; i++) {
    const { command, params: stepParams } = steps[i];
    try {
      const p = substituteVars(stepParams, vars);
      const data = command === 'assert'
        ? await runAssert(client.sendCommand, p)
        : await client.sendCommand(command, p);
      const summary = JSON.stringify(data);
      out.push(`${i + 1} ${command} ok ${summary.length > 120 ? summary.slice(0, 120) + '…' : summary}`);
    } catch (err) {
      failed++;
      out.push(`${i + 1} ${command} ERR ${err.message}`);
      if (stopOnError) break;
    }
    if (delay && i < steps.length - 1) await new Promise((r) => setTimeout(r, delay));
  }
  out.push(`replay ${params.file}: ${out.length - failed}/${steps.length} ok${failed ? `, ${failed} failed` : ''}`);
  if (failed) process.exitCode = 1;
  return out.join('\n');
}

// ─── run: code mode ──────────────────────────────────────────────
// Uno script JS che chiama i tool MCP veri (stessi handler del server: ref,
// after_submit di fill_form, where di extract_table), con cicli e condizioni,
// in un solo comando: il modello non sta in mezzo fra un passo e l'altro.
// Gira nel Node dell'utente come qualunque script che l'agente lancia da shell.
export async function runScript(client, code, { port = DEFAULT_PORT } = {}) {
  const { registerTools } = await import('./tools.js');
  const { z } = await import('zod');
  const tools = new Map();
  registerTools(
    { tool: (name, _desc, shape, ...rest) => tools.set(name, { shape, handler: rest[rest.length - 1] }) },
    { isConnected: () => true, mode: 'relay', host: '127.0.0.1', port, sendCommand: (t, p) => client.sendCommand(t, p) },
    'all',
    {},
  );
  const toValue = (res) => {
    const text = (res?.content ?? []).filter((c) => c.type === 'text').map((c) => c.text).join('\n');
    const images = (res?.content ?? []).filter((c) => c.type === 'image').length;
    try { return JSON.parse(text); } catch { /* testo con righe, non JSON puro */ }
    return images ? { text, images_omitted: images } : text;
  };
  const cb = new Proxy({}, {
    get: (_, name) => {
      if (typeof name !== 'string' || name === 'then') return undefined;
      const t = tools.get(name);
      if (!t) throw new Error(`run: unknown tool ${name}`);
      return async (args = {}) => toValue(await t.handler(z.object(t.shape).parse(args), {}));
    },
  });
  const log = [];
  const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor;
  const fn = new AsyncFunction('cb', 'log', code);
  const result = await fn(cb, (...a) => log.push(a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))).join(' ')));
  return { result: result ?? null, ...(log.length && { log }) };
}

// ─── Dispatch ────────────────────────────────────────────────────

async function run(client, command, params, opts) {
  if (command === 'run') {
    const code = params.code ?? (params.file === '-' ? await readStdin() : params.file ? await readFile(params.file, 'utf8') : null);
    if (!code) throw new Error('run requires --file script.js (or - for stdin) or --code "..."');
    return runScript(client, code, { port: parseInt(process.env.CHROME_BRIDGE_PORT || DEFAULT_PORT, 10) });
  }
  if (command === 'replay') {
    return replay(client, params);
  }
  if (command === 'assert') {
    return JSON.stringify(await runAssert(client.sendCommand, params));
  }
  // Comandi virtuali
  if (command === 'window_layout') {
    if (!['save', 'restore', 'list', 'delete'].includes(params.action)) throw new Error('window_layout needs --action save|restore|list|delete (and --name for all but list)');
    return JSON.stringify(await windowLayout(client.sendCommand, params));
  }
  if (command === 'status') {
    const tabs = await client.sendCommand(MessageType.GET_TABS);
    return `server=ok extension=connected tabs=${Array.isArray(tabs) ? tabs.length : 0}`;
  }
  if (command === 'check_links') {
    const { timeout, ...collectParams } = params;
    const data = await client.sendCommand(MessageType.COLLECT_LINKS, collectParams);
    const links = data.links ?? [];
    const results = await checkLinksBatch(links, timeout ?? 5000);
    const broken = results.filter((r) => r.broken).length;
    if (opts.format === 'json') return JSON.stringify({ total: links.length, checked: results.length, broken, totalAnchors: data.totalAnchors, results });
    return linksLines(results, { total: links.length, broken, anchors: data.totalAnchors });
  }
  // "verifica che il pixel spari gli eventi giusti": beacon decodificati dal log browser
  if (command === 'track') {
    if (params.clear) await client.sendCommand(MessageType.MONITOR_NETWORK, { source: 'browser', clear: true, limit: 1, tab_id: params.tab_id });
    const wait = Number(params.wait_ms ?? params.wait ?? 0);
    if (wait > 0) await new Promise((r) => setTimeout(r, Math.min(wait, 60000)));
    const data = await client.sendCommand(MessageType.MONITOR_NETWORK, { source: 'browser', limit: 0, tab_id: params.tab_id });
    const decoded = decodeTrackingRequests(data?.requests ?? []);
    return opts.format === 'json' ? JSON.stringify(decoded) : trackingLines(decoded);
  }
  // "verifica i redirect della migrazione": un CSV vecchio,nuovo e una riga di esito per URL
  if (command === 'redirects') {
    if (!params.csv) throw new Error('redirects requires --csv /path/to/map.csv (columns: old,new)');
    const rows = parseRedirectCsv(await readFile(params.csv, 'utf8'));
    if (!rows.length) throw new Error(`No rows in ${params.csv}`);
    const results = await checkRedirects(client.sendCommand, rows, { concurrency: Number(params.concurrency ?? 4) });
    if (results.some((r) => r.verdict !== 'ok')) process.exitCode = 1;
    return opts.format === 'json' ? JSON.stringify(results) : redirectLines(results);
  }
  // "avvisami quando…": blocca finché il watch non spara, poi esce 0 — dentro un hook, un cron o `&& telegram-send`
  if (command === 'watch' && (params.wait || params.name && params.wait_for)) {
    const name = params.wait === true ? params.name : params.wait;
    if (!name) throw new Error('watch --wait needs the watch name: chrome-bridge watch --wait deploy');
    const deadline = Date.now() + (Number(params.timeout ?? 3600) * 1000);
    const every = Math.max(5, Number(params.interval ?? 15)) * 1000;
    let since = Number(params.since ?? Date.now() - 60000);
    while (Date.now() < deadline) {
      const d = await client.sendCommand(MessageType.WATCH, { action: 'poll', name, since });
      const ev = (d?.events ?? [])[0];
      if (ev) return `${ev.kind}	${ev.name}	${new Date(ev.ts).toISOString()}${ev.url ? `	${ev.url}` : ''}${ev.value != null ? `	value=${ev.value}` : ''}`;
      since = d?.now ?? since;
      await new Promise((r) => setTimeout(r, every));
    }
    process.exitCode = 2;
    return `watch ${name}: no event within ${params.timeout ?? 3600}s`;
  }
  // "fai un fascicolo su questo URL": la pagina come la vede l'utente, con hash e redazione obbligatoria
  if (command === 'evidence') {
    if (!params.url) throw new Error('evidence requires --url https://… (and --out DIR)');
    const dir = opts.out || `evidence-${new Date().toISOString().slice(0, 10)}-${new URL(params.url).hostname}`;
    await mkdir(dir, { recursive: true });
    const tab = await client.sendCommand(MessageType.CREATE_TAB, { url: params.url, active: true });
    const tab_id = tab?.id;
    await client.sendCommand(MessageType.MONITOR_NETWORK, { source: 'browser', clear: true, limit: 1, tab_id });
    await client.sendCommand(MessageType.NAVIGATE, { url: params.url, tab_id });
    await client.sendCommand(MessageType.WAIT_FOR_NETWORK_IDLE, { idle_ms: 800, timeout: 20000, tab_id }).catch(() => {});
    await new Promise((r) => setTimeout(r, Number(params.settle_ms ?? 2000)));
    const info = await client.sendCommand(MessageType.GET_PAGE_INFO, { tab_id });
    const files = [];
    const add = async (name, bytes, note) => { await writeFile(join(dir, name), bytes); files.push({ name, bytes, note }); };
    const shots = await client.sendCommand(MessageType.FULL_PAGE_SCREENSHOT, { max_scrolls: Number(params.max_scrolls ?? 20), delay: 500, stitch: true, tab_id });
    const images = shots?.images ?? (shots?.image ? [shots.image] : []);
    for (let i = 0; i < images.length; i++) await add(images.length === 1 ? 'page.png' : `page-${i + 1}.png`, Buffer.from(images[i], 'base64'), 'full-page screenshot as rendered for this user');
    const html = await client.sendCommand(MessageType.READ_PAGE, { mode: 'html', tab_id });
    await add('page.html', redactText(typeof html === 'string' ? html : JSON.stringify(html)), 'DOM after load, redacted');
    const text = await client.sendCommand(MessageType.READ_PAGE, { mode: 'text', tab_id });
    await add('page.txt', redactText(typeof text === 'string' ? text : JSON.stringify(text)), 'visible text, redacted');
    const net = await client.sendCommand(MessageType.MONITOR_NETWORK, { source: 'browser', limit: 0, tab_id });
    await add('network.har', JSON.stringify(redactHar(toHar(net?.requests ?? [])), null, 1), 'HAR 1.2 of the load, redacted');
    const hdr = await client.sendCommand(MessageType.GET_RESPONSE_HEADERS, { tab_id }).catch(() => null);
    if (hdr?.available) await add('response-headers.json', JSON.stringify({ url: hdr.url, status: hdr.status, headers: redactHeaders(hdr.headers) }, null, 1), 'main document response headers, redacted');
    await add('page-info.json', JSON.stringify(info, null, 1), 'title, url, meta as seen');
    const manifest = buildManifest({ url: info?.url ?? params.url, title: info?.title, files, extra: { requested_url: params.url, final_url: info?.url ?? null, user_agent: params.user_agent ?? null } });
    await writeFile(join(dir, 'manifest.json'), JSON.stringify(manifest, null, 1));
    await writeFile(join(dir, 'README.md'), evidenceIndex(manifest));
    if (!params.keep_tab && tab_id != null) await client.sendCommand(MessageType.TAB_ACTION, { action: 'close', tab_id }).catch(() => {});
    return `evidence ${dir}: ${files.length} file(s) + manifest.json + README.md\n${manifest.files.map((f) => `${f.sha256.slice(0, 12)}…\t${f.bytes}\t${f.name}`).join('\n')}\nredacted: cookies, auth headers, tokens, JWTs, password/hidden values`;
  }
  // "esporta il flusso come test Playwright": nessun browser coinvolto
  if (command === 'export') {
    if (!params.file) throw new Error('export requires --file flow.jsonl (and --out flow.spec.ts)');
    const steps = (await readFile(params.file, 'utf8')).split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l));
    const out = toPlaywrightTest(steps, { name: basename(params.file, '.jsonl') });
    const target = opts.out || params.file.replace(/\.jsonl$/, '.spec.ts');
    await writeFile(target, out.source);
    return `exported ${out.steps} step(s) to ${target}` + (out.skipped.length ? ` (no equivalent: ${[...new Set(out.skipped)].join(', ')})` : '');
  }
  // "fai un audit": sei audit in una chiamata, report Markdown con --out
  if (command === 'audit') {
    const kinds = params.kinds ? String(params.kinds).split(',').map((k) => k.trim()).filter(Boolean) : undefined;
    const info = await client.sendCommand(MessageType.GET_PAGE_INFO, { tab_id: params.tab_id });
    const results = await runAudit(client.sendCommand, { kinds, scope: params.scope, max_links: params.max_links, tab_id: params.tab_id });
    const summary = summarizeAudit(results);
    if (opts.format === 'json') return JSON.stringify({ url: info?.url, summary: summary.counts, results });
    let text = `audit ${info?.url ?? ''}\n${summary.lines.join('\n')}`;
    if (opts.out) { await writeFile(opts.out, auditReport({ url: info?.url, title: info?.title, results, summary })); text += `\nreport: ${opts.out}`; }
    return text;
  }
  if (command === 'security_headers') {
    const data = await client.sendCommand(MessageType.GET_RESPONSE_HEADERS, params);
    if (!data.available) return JSON.stringify(data);
    const result = evaluateSecurityHeaders(data.headers, data.url);
    result.status = data.status;
    return JSON.stringify(result);
  }

  // "compila il modulo da questo CSV": una riga per volta, il modello vede solo gli esiti
  if (command === 'fill_form' && params.from) {
    if (!params.map) throw new Error('fill_form --from needs --map \'{"#selector":"column"}\'');
    const map = typeof params.map === 'string' ? JSON.parse(params.map) : params.map;
    const rows = parseCsv(await readFile(params.from, 'utf8'));
    if (!rows.length) throw new Error(`No data rows in ${params.from}`);
    const results = await fillFromRows(client.sendCommand, { rows, map, url: params.url, submit: params.submit, tab_id: params.tab_id, assert_text: params.assert_text, delay_ms: Number(params.delay_ms ?? 0) });
    if (results.some((r) => r.verdict !== 'ok')) process.exitCode = 1;
    return opts.format === 'json' ? JSON.stringify(results) : fillLines(results);
  }

  // Comandi con file I/O lato CLI
  if (command === 'upload_file') {
    const buf = await readFile(params.path);
    const mime = params.mime_type || MIME_BY_EXT[extname(params.path).toLowerCase()] || 'application/octet-stream';
    const data = await uploadBuffer((t, p) => client.sendCommand(t, p), {
      selector: params.selector, name: basename(params.path), mime_type: mime, buf, tab_id: params.tab_id,
    });
    return JSON.stringify(data);
  }
  if (command === 'save_page') {
    if (!opts.out) throw new Error('save_page requires --out /path/to/page.mhtml');
    const data = await client.sendCommand(MessageType.SAVE_PAGE, params);
    await writeFile(opts.out, Buffer.from(data.mhtml_b64, 'base64'));
    return JSON.stringify({ saved: opts.out, size: data.size });
  }

  const data = await client.sendCommand(command, params);

  // Comandi che restituiscono immagini → file su disco
  if (command === 'screenshot' || command === 'element_screenshot') {
    if (!data?.image) return JSON.stringify(data);
    const [path] = await writeImages([data.image], opts.out ?? `chrome-bridge-shot-${Date.now()}.png`);
    return `saved ${path}`;
  }
  if (command === 'full_page_screenshot') {
    const images = data?.images ?? (data?.image ? [data.image] : data?.captures ?? []);
    if (!images.length) return JSON.stringify(data);
    const paths = await writeImages(images, opts.out ?? `chrome-bridge-fullpage-${Date.now()}.png`);
    return `saved ${paths.join(' ')} (${data.totalCaptures} captures, scrollHeight=${data.scrollHeight}${data.truncated ? ', truncated' : ''})`;
  }
  if (command === 'screenshot_diff' && data?.diff_image) {
    const { diff_image, ...rest } = data;
    const [path] = await writeImages([diff_image], opts.out ?? `chrome-bridge-diff-${Date.now()}.png`);
    return `saved ${path}\n${JSON.stringify(rest)}`;
  }

  // Formati lines condivisi coi tool MCP
  if (command === 'read_console' && opts.format !== 'json') {
    const all = data?.messages ?? [];
    return consoleLines(all.slice(-(params.limit ?? 50)), data?.count ?? all.length);
  }
  if (command === 'monitor_network' && opts.format !== 'json') {
    const all = data?.requests ?? [];
    const tail = all.slice(-(params.limit ?? 100));
    if (opts.format === 'har') return JSON.stringify(toHar(tail));
    return networkLines(tail, data?.count ?? all.length);
  }
  if (command === 'get_interactives' && opts.format !== 'json') {
    return interactivesLines(data);
  }
  if (command === 'read_page' && typeof data === 'string') {
    return data;
  }

  return JSON.stringify(data);
}

function printHelp() {
  const commands = [...VALID_COMMANDS].sort().join(', ');
  process.stdout.write(`chrome-bridge — CLI for the chrome-bridge WebSocket server

Usage:
  chrome-bridge <command> [--flag value ...] [--json '{...}']

Options:
  --out PATH        Output file for screenshot/save_page commands
  --format FMT      lines (default) | json | har (monitor_network)
  --max-chars N     Truncate output at N chars (default 20000, 0 = unlimited)
  --json '{...}'    Merge raw JSON into command params

Flags map to command params: --tab-id 42 → tab_id, --visible-only false, --force.
Requires a running chrome-bridge server (MCP session or npm start); connects as relay.

Aliases: ${Object.entries(ALIASES).map(([a, c]) => `${a}→${c}`).join(', ')}

Commands:
  ${commands}

Examples:
  chrome-bridge run --file flow.js          # code mode: JS with cb.<tool>(args), loops, one command
  chrome-bridge tabs
  chrome-bridge navigate --url https://example.com
  chrome-bridge read_console --tab-id 42 --level error | head -20
  chrome-bridge js --code 'document.title'
  chrome-bridge screenshot --out /tmp/shot.png
  chrome-bridge check_links --scope same-origin
  chrome-bridge replay --file ~/.config/chrome-bridge/recordings/login.jsonl --vars '{"user":"jane"}'
  chrome-bridge track --clear --wait-ms 8000        # tracking beacons fired (GA4, Meta, Ads…)
  chrome-bridge redirects --csv migration.csv       # old,new per line; exit 1 on any mismatch
  chrome-bridge audit --kinds a11y,seo,links --out audit.md
  chrome-bridge export --file login.jsonl --out tests/login.spec.ts
  chrome-bridge list-tools --format json     # every tool, optional groups included: group, annotations, inputSchema; no server needed
  chrome-bridge observe                      # the anonymized error reports waiting to be sent: shows the text, sends only after your yes typed here
  chrome-bridge evidence --url https://copycat.example --out fascicolo/   # screenshot, DOM, HAR, headers, hashes; redacted
  chrome-bridge watch --wait deploy --timeout 3600 && notify-send 'deploy done'   # after watch action=add name=deploy
  chrome-bridge fill_form --from contacts.csv --map '{"#name":"name","#email":"email"}' --url https://crm/new --submit '#save' --assert-text Saved
`);
}

/**
 * Tutti i tool, gruppi opzionali compresi, senza server né Chrome.
 * --format json: l'array [{name, group, description, annotations, inputSchema}],
 * come tools/list con caps=all; senza: una riga per tool, nome, gruppo, hint.
 * tools.js si carica solo qui: gli altri comandi della CLI non lo pagano.
 */
export async function listTools(opts = {}) {
  const { describeTools } = await import('./tools.js');
  const tools = describeTools();
  if (opts.format === 'json') return JSON.stringify(tools, null, 2);
  const hints = (a = {}) => [
    a.readOnlyHint ? 'read-only' : 'writes',
    a.destructiveHint && 'destructive',
    a.idempotentHint && 'idempotent',
    a.openWorldHint && 'open-world',
  ].filter(Boolean).join(',');
  return tools.map((t) => `${t.name}\t${t.group}\t${hints(t.annotations)}`).join('\n');
}

async function readStdin() {
  const chunks = [];
  for await (const c of process.stdin) chunks.push(c);
  return Buffer.concat(chunks).toString('utf8');
}

async function main() {
  const argv = process.argv.slice(2);
  if (!argv.length || argv[0] === '--help' || argv[0] === '-h' || argv[0] === 'help') {
    printHelp();
    return;
  }
  // observe: le note d'errore da inviare (server/observe-offer.js), senza
  // server né Chrome; invia solo dopo un sì scritto in un terminale.
  if (argv[0] === 'observe') {
    const { runObserveCli } = await import('./observe-offer.js');
    process.exitCode = await runObserveCli(argv.slice(1), { version: VERSION });
    return;
  }
  const { command, params, opts } = parseCliArgs(argv);
  // export non tocca il browser: niente bridge da raggiungere
  if (command === 'export') { printResult(await run(null, command, params, opts), opts); return; }
  // list-tools nemmeno: legge i tool dal codice, senza server né Chrome
  if (command === 'list-tools') { printResult(await listTools(opts), { ...opts, max_chars: 0 }); return; }
  const port = parseInt(process.env.CHROME_BRIDGE_PORT || DEFAULT_PORT, 10);
  const client = await connect(port);
  try {
    printResult(await run(client, command, params, opts), opts);
  } finally {
    client.close();
  }
}

// npm e npx installano il bin come symlink: argv[1] è il link, non questo file.
// Senza realpath la CLI installata usciva 0 senza fare niente.
const invokedDirectly = (() => {
  if (!process.argv[1]) return false;
  try { return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url)); } catch { return false; }
})();
if (invokedDirectly) {
  main().catch((err) => {
    process.stderr.write(`Error: ${err.message}\n`);
    process.exit(1);
  });
}
