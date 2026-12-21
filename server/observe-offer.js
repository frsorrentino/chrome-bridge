/**
 * L'offerta d'invio delle note quando il server gira senza il plugin (npm,
 * Cursor, altri client): fino alla 1.34.2 il server le annotava in locale
 * (observe.js) e non le offriva mai, e il pubblico vero di chrome-bridge
 * arriva da npm (compito chrome-bridge-observe-npm-12-12).
 *
 * Le regole sono quelle di claude-observe (observe/observe.py), portate qui
 * perché chi usa npm non ha per forza Python:
 * - si propone quando gli errori in attesa sono almeno propose_after, o il più
 *   vecchio aspetta da propose_after_days giorni, o uno è segnato D o high
 *   (due), al più una volta ogni propose_every_days (gli stessi file
 *   .proposed-/.shown- della casella); lo stesso errore propose_repeat volte
 *   nella stessa sessione la fa partire subito, una volta per errore;
 * - «Not now» tace fino alla proposta seguente (later), «Never» spegne
 *   l'offerta di chrome-bridge (tools.chrome-bridge.propose = false nella
 *   config), «Always anonymous» invia e salva il consenso come set_consent:
 *   da lì gli errori partono senza domanda, al più una volta al giorno, mai
 *   le note a mano né le osservazioni di sicurezza;
 * - la bozza è quella di draft(): stesse righe, ogni testo su una riga sola,
 *   scrub + generalize (cartelle e file sotto la home) + nomi di progetto e
 *   sessione, blocklist e anonimizzatore dell'utente se configurati;
 * - l'invio è send_anonymous(): POST JSON a observe.endpoint (con www),
 *   un nuovo tentativo solo per un guasto di rete.
 *
 * La proposta va all'UTENTE: con l'elicitation MCP, se il client la dichiara;
 * altrimenti una riga in get_status e una volta in un risultato col comando
 * da terminale (`chrome-bridge observe`), che invia solo dopo un sì scritto in
 * un terminale vero. Nessun tool chiamabile dal modello arriva a sendAnonymous.
 */
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync, realpathSync, writeFileSync, mkdirSync, renameSync, existsSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TOOL, accountName, boxDir, buildEntry, loadConfig, markReported, scrub } from './observe.js';

export const DEFAULT_ENDPOINT = 'https://www.francescosorrentino.com/api/observe/report.php';
export const PRIVACY = 'https://github.com/frsorrentino/claude-observe/blob/main/PRIVACY.md';
export const CHOICES = ['Send anonymously', 'Always anonymous', 'Not now', 'Never'];
const CLI = 'npx -p chrome-bridge-mcp chrome-bridge observe';
const DAY = 86400;
const PKG_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const W = '[\\p{L}\\p{N}_]';

// ------------------------------------------------------------------ config

function configPath(env) {
  return env.CLAUDE_OBSERVE_CONFIG || join(env.XDG_CONFIG_HOME || join(homedir(), '.config'), 'claude-observe', 'config.json');
}

const toolConf = (config) => (config.tools && config.tools[TOOL]) || {};

/** Spenta: niente offerta né invio (CHROME_BRIDGE_OBSERVE, enabled, propose). */
function offerOff(env, config) {
  const mode = String(env.CHROME_BRIDGE_OBSERVE ?? '').toLowerCase();
  if (['hook', 'off', '0', 'false', 'no'].includes(mode)) return true;
  if (config.enabled === false || toolConf(config).enabled === false) return true;
  return config.propose === false || toolConf(config).propose === false;
}

/** endpoint() di observe.py: chrome-bridge è fra i plugin che il servizio accetta. */
function endpoint(config) {
  return String(config.endpoint ?? DEFAULT_ENDPOINT).trim();
}

const consent = (config) => Boolean(toolConf(config).always_anonymous) && Boolean(endpoint(config));

// Scrive tools.chrome-bridge.<key> nella config condivisa, con sostituzione atomica.
function setToolConf(env, key, value) {
  const path = configPath(env);
  let cfg = {};
  try { cfg = JSON.parse(readFileSync(path, 'utf8')) || {}; } catch { cfg = {}; }
  cfg.tools ??= {};
  cfg.tools[TOOL] ??= {};
  if (value === undefined) delete cfg.tools[TOOL][key];
  else cfg.tools[TOOL][key] = value;
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(`${path}.tmp`, JSON.stringify(cfg, null, 1) + '\n');
  renameSync(`${path}.tmp`, path);
}

// strftime("%Y-%m-%dT%H:%M:%S%z") di set_consent: quando l'utente ha detto sì.
function stamp(d = new Date()) {
  const p = (n) => String(Math.abs(n)).padStart(2, '0');
  const off = -d.getTimezoneOffset();
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}${off >= 0 ? '+' : '-'}${p(Math.trunc(off / 60))}${p(off % 60)}`;
}

// ------------------------------------------------------------------ casella

function readRecords(dir) {
  let text = '';
  try { text = readFileSync(join(dir, `${TOOL}.jsonl`), 'utf8'); } catch { return []; }
  const out = [];
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    try { out.push(JSON.parse(line)); } catch { /* riga rotta */ }
  }
  return out;
}

/** pending() di observe.py, senza le osservazioni di sicurezza (solo percorso privato, dal plugin). */
export function pendingRecords(dir) {
  return readRecords(dir).filter((r) => !['done', 'reported'].includes(r.status) && r.attribution !== 'uncertain'
    && !r.fixed_in && !r.security);
}

/** auto_pending(): ciò che «Always anonymous» manda da solo, gli errori registrati da un hook o dal server. */
const autoRecords = (dir) => pendingRecords(dir).filter((r) => r.kind !== 'note' && (r.source === 'server' || String(r.source || '').startsWith('hook')));

const urgent = (r) => r.class === 'D' || Boolean(r.security) || r.severity === 'high';

export function due(pend, config, now = Date.now() / 1000) {
  if (!pend.length) return false;
  if (pend.length >= (Number(config.propose_after) || 3)) return true;
  if (pend.some(urgent)) return true;
  const days = config.propose_after_days == null ? 3 : Number(config.propose_after_days || 0);
  const oldest = Math.min(...pend.map((r) => Number(r.first_seen || now)));
  return days > 0 && now - oldest >= days * DAY;
}

function stampFile(dir, name) {
  try { return Number(readFileSync(join(dir, `${name}${TOOL}`), 'utf8').trim()) || 0; } catch { return 0; }
}
function touch(dir, names, now) {
  try {
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    for (const n of names) writeFileSync(join(dir, `${n}${TOOL}`), String(now));
  } catch { /* casella non scrivibile: al peggio la proposta torna */ }
}

// Il conteggio locale di observe.py (bump): resta sul computer.
function bump(dir, key) {
  const f = join(dir, `.stats-${TOOL}.json`);
  let st = {};
  try { st = JSON.parse(readFileSync(f, 'utf8')); } catch { st = {}; }
  st[key] = Number(st[key] || 0) + 1;
  try { writeFileSync(f, JSON.stringify(st)); } catch { /* niente */ }
}

// ------------------------------------------------------------------ bozza (draft di observe.py)

const FILE_EXTS = 'mp4|mov|avi|mkv|webm|m4v|mpg|mpeg|wmv|flv|3gp|mp3|wav|m4a|aac|flac|ogg|opus|wma|jpg|jpeg|png|gif|webp|heic|heif|'
  + 'bmp|tif|tiff|svg|ico|cr2|nef|psd|indd|sketch|fig|pdf|doc|docx|xls|xlsx|xlsm|ppt|pptx|odt|ods|odp|rtf|txt|'
  + 'md|csv|tsv|json|jsonl|xml|yaml|yml|toml|ini|cfg|conf|log|html|htm|eml|vcf|ics|srt|vtt|ass|zip|tar|gz|tgz|bz2|'
  + 'xz|7z|rar|iso|dmg|sql|db|sqlite|bak|pem|p12|pfx|crt|py|sh|ps1|bat|cmd|js|mjs|cjs|ts|tsx|jsx|php|rb|rs|java|cpp|'
  + 'cs|swift|kt|ipynb|epub|exe|msi|apk|dll|lock|tmp';
const END = `(?!${W}|-|\\.${W})`;
const FILE_RES = [
  new RegExp(`(?<=[\\\\/"'\`«])([^\\\\/"'\`<>|:*?\\[\\]«»…\\n]+?)\\.(${FILE_EXTS})${END}(?=["'\`»:]|\\s*$)`, 'gimu'),
  new RegExp(`(?<![^\\s\\\\/"'\`<>|:(\\[=«,;])([^\\s\\\\/"'\`<>|:*?,;\\[\\]«»()]+?)\\.(${FILE_EXTS})${END}`, 'giu'),
];
const GENERIC_FILES = new Set(['package.json', 'package-lock.json', 'settings.json', 'settings.local.json', 'plugin.json', 'hooks.json',
  'marketplace.json', 'installed_plugins.json', 'tool.json', 'config.json', 'manifest.json', 'skill.md',
  'claude.md', 'readme.md', 'node.js', 'console.log', 'tsconfig.json', 'pyproject.toml', 'requirements.txt']);
const STD_DIRS = new Set(['desktop', 'documents', 'documenti', 'downloads', 'download', 'videos', 'video', 'pictures', 'immagini', 'music',
  'musica', 'appdata', 'local', 'locallow', 'roaming', 'temp', 'tmp', 'programs', '.claude', '.config', '.cache',
  '.local', 'state', 'share', 'bin', 'node_modules', 'plugins', 'cache', 'marketplaces', 'claude-observe', 'npm']);
const SEG = '[^\\\\/\\s"\'`<>|:*?,;()\\[\\]]';
const HOME_PATH_RE = new RegExp(`~((?:[\\\\/]+(?:${SEG}+(?: ${SEG}+)+(?=[\\\\/])|${SEG}+(?: ${SEG}+)+?\\.(?:${FILE_EXTS})${END}(?=["'\`»:]|\\s*$)|${SEG}+))+)`, 'gimu');
const VERSION_RE = /^\d+(?:\.\d+)+$/u;

let ownCache = null;
/** own_names(): i nomi dei file e delle cartelle del pacchetto, che non sono dati dell'utente. */
export function ownNames(root = PKG_ROOT) {
  if (ownCache && ownCache.root === root) return new Set(ownCache.names);
  const names = new Set([TOOL, basename(root).toLowerCase()]);
  let n = 0;
  const walk = (d) => {
    let ents = [];
    try { ents = readdirSync(d, { withFileTypes: true }); } catch { return; }
    const files = ents.filter((e) => !e.isDirectory());
    const dirs = ents.filter((e) => e.isDirectory() && !['.git', 'node_modules', '__pycache__'].includes(e.name));
    for (const e of [...files, ...dirs]) names.add(e.name.toLowerCase());
    n += files.length;
    if (n > 5000) return;
    for (const e of dirs) { if (n > 5000) return; walk(join(d, e.name)); }
  };
  walk(root);
  ownCache = { root, names: [...names] };
  return names;
}

export function generalizeFiles(text, keep) {
  const k = new Set([...GENERIC_FILES, ...keep]);
  let t = String(text ?? '');
  for (const re of FILE_RES) {
    const src = t;
    t = src.replace(re, (m, _name, ext, off) => (k.has(m.toLowerCase()) || src.slice(Math.max(0, off - 3), off) === '://' ? m : `<file>.${ext}`));
  }
  return t;
}

export function generalizeDirs(text, keep) {
  const k = new Set([...STD_DIRS, ...keep]);
  const seg = (part, last) => {
    const core = part.replace(/\.+$/u, '');
    const low = core.toLowerCase();
    if (!core || k.has(low) || core.startsWith('<') || VERSION_RE.test(core) || core === '.' || core === '..') return part;
    if (last && core.replace(/^\.+/u, '').includes('.')) return part;
    return (last ? '<name>' : '<dir>') + part.slice(core.length);
  };
  return String(text ?? '').replace(HOME_PATH_RE, (_m, g1) => {
    const parts = g1.split(/([\\/]+)/u);
    const idx = parts.map((x, i) => (x && !/^[\\/]+$/u.test(x) ? i : -1)).filter((i) => i >= 0);
    return '~' + parts.map((x, i) => (idx.includes(i) ? seg(x, i === idx[idx.length - 1]) : x)).join('');
  });
}

export const generalize = (text, keep) => generalizeFiles(generalizeDirs(text, keep), keep);

/** session_names(): progetto dei record e cartella di lavoro, anche le code dopo «-» con la forma di un dominio. */
export function sessionNames(recs, keep, cwd = process.cwd()) {
  const k = new Set([...[...keep].map((x) => x.toLowerCase()), TOOL]);
  const raw = new Set(recs.map((r) => String(r.project ?? '')));
  let here = cwd;
  try { here = realpathSync(cwd); } catch { /* cartella sparita */ }
  let home = homedir();
  try { home = realpathSync(home); } catch { /* niente */ }
  if (here !== home) raw.add(basename(here));
  const names = new Set();
  for (let s of raw) {
    s = s.trim().replace(/\\/gu, '/').replace(/\/+$/u, '');
    s = s.split('/').pop();
    const base = s.split(':').pop();
    const dashes = (base.match(/-/gu) || []).length;
    const tails = [];
    for (let i = 1; i <= dashes; i++) tails.push(base.split('-').slice(i).join('-'));
    for (let n of [s, base, ...tails.filter((x) => new RegExp(`${W}\\.${W}`, 'u').test(x))]) {
      n = n.toLowerCase();
      if (Array.from(n).length >= 4 && !k.has(n) && !n.startsWith('[progetto_') && !n.startsWith('<')) names.add(n);
    }
  }
  return [...names].sort((a, b) => b.length - a.length);
}

export function scrubSession(text, names) {
  if (!names.length) return String(text ?? '');
  const esc = (x) => x.replace(/[.*+?^${}()|[\]\\/]/gu, '\\$&');
  const whole = new RegExp(`^(?:(?:${W}|\\.)*[-_:])?(?:${names.map(esc).join('|')})(?:[-_](?:${W}|[.-])*)?$`, 'iu');
  return String(text ?? '').replace(new RegExp(`${W}(?:${W}|[.:-])*${W}|${W}`, 'gu'), (m) => (whole.test(m) ? '<session>' : m));
}

// view(): i record di un altro account escono anonimizzati (errore normalizzato).
function view(r, env) {
  if (r.account === accountName(env)) return { ...r };
  return {
    id: r.id, kind: r.kind, call: r.call, count: r.count, first_seen: r.first_seen, last_seen: r.last_seen,
    error: r.key || '', anonymized: true,
  };
}

function when(ts) {
  const d = new Date(Number(ts || 0) * 1000);
  const p = (n) => String(n).padStart(2, '0');
  return `${p(d.getDate())}/${p(d.getMonth() + 1)} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

// redact_out(): blocklist dell'utente, poi l'anonimizzatore di fable-director se c'è e c'è Python.
function anonymizer(config) {
  const expand = (p) => String(p).replace(/^~(?=$|\/)/u, homedir());
  if (config.anonymizer) return existsSync(expand(config.anonymizer)) ? expand(config.anonymizer) : '';
  const found = [];
  try {
    for (const acc of readdirSync(homedir()).filter((x) => x.startsWith('.claude'))) {
      const cache = join(homedir(), acc, 'plugins', 'cache');
      for (const mkt of readdirSync(cache)) {
        const fd = join(cache, mkt, 'fable-director');
        if (!existsSync(fd)) continue;
        for (const v of readdirSync(fd)) {
          const f = join(fd, v, 'scripts', 'anonymizer.py');
          if (existsSync(f)) found.push(f);
        }
      }
    }
  } catch { /* nessuna cache */ }
  return found.sort((a, b) => statSync(a).mtimeMs - statSync(b).mtimeMs).pop() ?? '';
}

function redactOut(text, config) {
  const expand = (p) => String(p).replace(/^~(?=$|\/)/u, homedir());
  if (config.blocklist && existsSync(expand(config.blocklist))) {
    const words = readFileSync(expand(config.blocklist), 'utf8').split('\n').map((w) => w.trim()).filter((w) => w && !w.startsWith('#'));
    for (const w of words) text = text.replace(new RegExp(w.replace(/[.*+?^${}()|[\]\\/]/gu, '\\$&'), 'giu'), '[REDACTED]');
  }
  const an = anonymizer(config);
  if (an) {
    for (const py of ['python3', 'python']) {
      const r = spawnSync(py, [an, 'redact', '--stdin', '--map', `observe-${TOOL}`], {
        input: text, encoding: 'utf8', timeout: 30000, env: { ...process.env, PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8' },
      });
      if (r.error?.code === 'ENOENT') continue;
      if (r.status === 0 && r.stdout.trim()) text = r.stdout.replace(/\n+$/u, '');
      break;
    }
  }
  return text;
}

/** Titolo e corpo di UNA issue, già anonimizzati; bare = l'invio senza domanda, senza testo libero. */
export function draft(recs, { bare = false, env = process.env, cwd = process.cwd(), config = loadConfig(env), keep = ownNames() } = {}) {
  const sorted = [...recs].sort((a, b) => Number(b.count || 0) - Number(a.count || 0));
  const vs = sorted.map((r) => view(r, env));
  const byId = new Map(recs.map((r) => [r.id, r]));
  const names = sessionNames(recs, keep, cwd);
  const out = (x, n) => scrubSession(generalize(scrub(x, n), keep), names).split(/\s+/u).filter(Boolean).join(' ');
  const rows = [];
  for (const v of vs.slice(0, 20)) {
    const c = byId.get(v.id)?.context || {};
    const envText = [c.tool_version ? `${TOOL} ${c.tool_version}` : '', c.claude_code ? `Claude Code ${c.claude_code}` : '', c.model || '', c.os || ''].filter(Boolean).join(', ');
    rows.push(`- \`${out(v.call || '', 200)}\` — ${out(v.error || '', 300)} (×${v.count}, ${when(v.first_seen)}–${when(v.last_seen)}`
      + `${envText ? `; ${envText}` : ''}${c.recent_tools?.length ? `; after ${c.recent_tools.join(', ')}` : ''})`);
    if (bare) continue;
    if (v.note && !v.anonymized) rows.push(`  - note: ${out(v.note, 500)}`);
    if (v.workaround && !v.anonymized) rows.push(`  - workaround: ${out(v.workaround, 300)}`);
  }
  if (vs.length > 20) rows.push(`- … and ${vs.length - 20} more`);
  const errors = vs.filter((v) => v.kind !== 'note').length;
  const kinds = [errors ? `${errors} error(s)` : '', vs.length > errors ? `${vs.length - errors} note(s)` : ''].filter(Boolean).join(', ');
  const today = new Date();
  const ymd = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const title = `[${TOOL}] field observations: ${kinds}, most frequent \`${out(vs[0]?.call || '', 200)}\``;
  const body = [`Collected on ${ymd} by claude-observe (https://github.com/frsorrentino/claude-observe): `
    + 'errors recorded by a hook and notes added by hand; parameter values are never stored.', '', ...rows].join('\n');
  const text = redactOut(`${title}\n\n${body}`, config);
  const cut = text.indexOf('\n\n');
  return cut < 0 ? { title: text, body: '' } : { title: text.slice(0, cut), body: text.slice(cut + 2) };
}

// ------------------------------------------------------------------ invio (send_anonymous di observe.py)

export async function sendAnonymous({ title, body, recs, version, config }) {
  const url = endpoint(config);
  if (!url) throw new Error('observe.endpoint is empty in the config: anonymous sending is not available');
  const payload = {
    plugin: TOOL, version: version || null, security: false,
    severity: recs.some((r) => r.severity === 'high') ? 'high' : null, title, body,
  };
  let res;
  for (let attempt = 1; ; attempt++) {
    try {
      res = await fetch(url, {
        method: 'POST', body: JSON.stringify(payload), redirect: 'error', signal: AbortSignal.timeout(30000),
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'claude-observe' },
      });
      break;
    } catch (e) {
      // Un guasto di rete o di TLS si riprova una volta; un rifiuto del servizio no.
      if (attempt === 2) throw new Error(`the anonymous service is unreachable (${String(e?.cause?.message || e?.message || e).slice(0, 200)}), also at the second attempt: nothing was sent. Retry later`);
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
  const raw = await res.text();
  let json = {};
  try { json = JSON.parse(raw) || {}; } catch { json = {}; }
  if (!res.ok) throw new Error(`the anonymous service refused the report (HTTP ${res.status}): ${String(json.error || res.statusText).slice(0, 300)}. Nothing was sent`);
  return String(json.url || url);
}

async function sendAndMark(dir, recs, { bare, version, env, cwd }) {
  const config = loadConfig(env);
  const { title, body } = draft(recs, { bare, env, cwd, config });
  const where = await sendAnonymous({ title, body, recs, version, config });
  await markReported(dir, recs.map((r) => r.id), where, env);
  return where;
}

// ------------------------------------------------------------------ offerta nel server

const promptText = (n, title, body, days) => [
  `chrome-bridge recorded ${n} error(s) of its own tools on this computer. Send them to its maintainer as one GitHub issue, so they get fixed?`,
  'Nothing leaves without your choice here. Below is the exact text, already anonymized: no parameter values, home folder, emails, URL queries or secrets. '
    + `Our service opens the issue without your name and keeps no IP (privacy: ${PRIVACY}).`,
  `Always anonymous: sends this one and, from now on, new errors go out the same way without asking (errors only, never notes); turn it off with \`${CLI} anonymous off\`. `
    + `Not now: the offer comes back in ${days} days. Never: no more offers (the local log stays).`,
  '', '---', title, '', body,
].join('\n');

/**
 * L'offerente del server, legato al server MCP a basso livello (capability del
 * client, elicitInput). check() alla connessione e dopo ogni errore annotato.
 */
export function createOfferer({ server, env = process.env, version = '', cwd = process.cwd(), now = () => Date.now() / 1000 } = {}) {
  let line = null;          // proposta aperta per un client senza elicitation
  let lineShown = false;    // già messa in un risultato
  let busy = null;          // una proposta alla volta
  const seen = new Map();   // id → volte in questa sessione
  const repeated = new Set();

  const state = () => {
    const config = loadConfig(env);
    return { config, dir: boxDir(config, env), off: offerOff(env, config) };
  };

  async function choose(choice, dir, pend, days) {
    if (choice === 'Send anonymously' || choice === 'Always anonymous') {
      await sendAndMark(dir, pend, { bare: false, version, env, cwd });
      if (choice === 'Always anonymous') {
        // Il consenso si salva solo dopo un invio riuscito: è lo stesso sì che l'ha mandato.
        setToolConf(env, 'always_anonymous', stamp());
        bump(dir, 'sent_always');
      } else bump(dir, 'sent_anonymous');
      line = null;
      return 'sent';
    }
    if (choice === 'Never') {
      setToolConf(env, 'propose', false);
      bump(dir, 'chose_never');
      line = null;
      return 'never';
    }
    touch(dir, ['.proposed-', '.proposed-sec-', '.shown-', '.shown-sec-'], now());
    bump(dir, 'chose_later');
    line = null;
    return `later (${days} days)`;
  }

  async function run(force) {
    const { config, dir, off } = state();
    if (off || !endpoint(config)) { line = null; return 'none'; }
    const t = now();
    if (consent(config)) {
      const auto = autoRecords(dir);
      if (!auto.length || !(force || due(auto, config, t))) return 'none';
      if (!force && t - stampFile(dir, '.auto-') < DAY) return 'none';
      touch(dir, ['.auto-'], t);
      try { await sendAndMark(dir, auto, { bare: true, version, env, cwd }); bump(dir, 'auto_sent'); return 'auto'; } catch { bump(dir, 'auto_failed'); return 'failed'; }
    }
    const pend = pendingRecords(dir);
    if (!pend.length) { line = null; return 'none'; }
    if (!force) {
      if (!due(pend, config, t)) return 'none';
      const every = (Number(config.propose_every_days) || 7) * DAY;
      if (t - Math.max(stampFile(dir, '.proposed-'), stampFile(dir, '.shown-')) < every) return 'none';
    }
    touch(dir, ['.proposed-', '.shown-'], t);
    bump(dir, 'proposed');
    const days = Math.trunc(Number(config.propose_every_days) || 7);
    if (server?.getClientCapabilities?.()?.elicitation) {
      const { title, body } = draft(pend, { env, cwd, config });
      let r;
      try {
        r = await server.elicitInput({
          mode: 'form',
          message: promptText(pend.length, title, body, days),
          requestedSchema: {
            type: 'object',
            properties: { choice: { type: 'string', title: 'Send the anonymized report?', enum: CHOICES } },
            required: ['choice'],
          },
        }, { timeout: 24 * 3600 * 1000 });
      } catch {
        return 'none'; // il client non ha risposto: la proposta torna al prossimo intervallo
      }
      const choice = r?.action === 'accept' ? String(r.content?.choice ?? '') : 'Not now';
      try { return await choose(CHOICES.includes(choice) ? choice : 'Not now', dir, pend, days); } catch { return 'failed'; }
    }
    line = `For the user: chrome-bridge has ${pend.length} error report(s) of its own tools ready to send to its maintainer, anonymized; nothing is sent without your yes. `
      + `To see the exact text and choose, run in a terminal: ${CLI}`;
    lineShown = false;
    return 'line';
  }

  const check = (force = false) => {
    busy = (busy ?? Promise.resolve()).then(() => run(force)).catch(() => 'none');
    return busy;
  };

  return {
    check: () => check(false),
    /** Dopo un errore annotato: lo stesso errore propose_repeat volte nella sessione fa partire la proposta subito. */
    onError(name, args, message) {
      const { config, off } = state();
      if (off) return check(false);
      const n = Math.min(Number(config.propose_repeat ?? 3) || 0, 3);
      const { id } = buildEntry({ name, args, message, version, env, cwd });
      const times = (seen.get(id) ?? 0) + 1;
      seen.set(id, times);
      if (n >= 2 && times >= n && !repeated.has(id)) {
        repeated.add(id);
        return check(true);
      }
      return check(false);
    },
    statusLine() {
      const { off, dir } = state();
      if (off || !line) return null;
      if (!pendingRecords(dir).length) { line = null; return null; }
      return line;
    },
    takeResultLine() {
      const l = this.statusLine();
      if (!l || lineShown) return null;
      lineShown = true;
      return l;
    },
  };
}

// ------------------------------------------------------------------ dal popup dell'estensione

/**
 * Il tasto Diagnostica del popup (compito chrome-bridge-diagnostica-21-12):
 * summary dice quanti errori aspettano, da quando, e la bozza esatta; send
 * invia i soli id che il popup ha mostrato, così parte quello che l'utente ha
 * visto. Il click nel popup è il sì dell'utente: vale anche col plugin
 * (CHROME_BRIDGE_OBSERVE=hook, la casella la scrive l'hook) e dopo «Never»,
 * che spegne solo le proposte. Ci arriva solo un report_request
 * dell'estensione (ws-manager), mai un tool del modello.
 */
export async function popupReport({ action, ids } = {}, { env = process.env, version = '', cwd = process.cwd() } = {}) {
  const config = loadConfig(env);
  const dir = boxDir(config, env);
  const pend = pendingRecords(dir);
  if (action === 'summary') {
    if (!pend.length) return { count: 0, ids: [], sendable: Boolean(endpoint(config)) };
    const { title, body } = draft(pend, { env, cwd, config });
    return {
      count: pend.length,
      ids: pend.map((r) => r.id),
      since: Math.min(...pend.map((r) => Number(r.first_seen || Date.now() / 1000))),
      sendable: Boolean(endpoint(config)),
      title, body,
    };
  }
  if (action === 'send') {
    const want = new Set(Array.isArray(ids) ? ids.map(String) : []);
    const recs = pend.filter((r) => want.has(String(r.id)));
    if (!recs.length) return { sent: 0 };
    const url = await sendAndMark(dir, recs, { bare: false, version, env, cwd });
    bump(dir, 'sent_popup');
    return { sent: recs.length, url };
  }
  throw new Error(`unknown report action "${action}"`);
}

// ------------------------------------------------------------------ comando da terminale

/**
 * `chrome-bridge observe`: mostra la bozza e invia solo dopo un sì scritto in
 * un terminale vero. Con stdin da una pipe (un modello, uno script) non invia.
 * `observe anonymous off` spegne «Always anonymous».
 */
export async function runObserveCli(argv, { env = process.env, version = '', cwd = process.cwd(), isTTY = Boolean(process.stdin.isTTY), readAnswer, write = (s) => process.stdout.write(s) } = {}) {
  const config = loadConfig(env);
  const dir = boxDir(config, env);
  if (argv[0] === 'anonymous') {
    if (argv[1] === 'off') { setToolConf(env, 'always_anonymous', undefined); write('«Always anonymous» is off for chrome-bridge: every report asks for your yes again\n'); return 0; }
    write(`«Always anonymous» for chrome-bridge: ${consent(config) ? 'on' : 'off'}\n`);
    return 0;
  }
  const pend = pendingRecords(dir);
  if (!pend.length) { write('no observations to send for chrome-bridge\n'); return 0; }
  if (!endpoint(config)) { write('observe.endpoint is empty in the config: anonymous sending is not available\n'); return 2; }
  const { title, body } = draft(pend, { env, cwd, config });
  const days = Math.trunc(Number(config.propose_every_days) || 7);
  write(`${pend.length} observation(s) of chrome-bridge, anonymized. This is the exact text that would be sent (privacy: ${PRIVACY}):\n\n${title}\n\n${body}\n\n`);
  if (!isTTY) {
    write('Nothing sent: the choice is made in a terminal, by a person. Run this command in a terminal and answer there.\n');
    return 0;
  }
  write(`Send it anonymously? [y]es / [a]lways anonymous / [n]ot now (back in ${days} days) / never: `);
  const ans = String(await (readAnswer ? readAnswer() : readLine()) ?? '').trim().toLowerCase();
  if (['y', 'yes', 's', 'si', 'sì', 'a', 'always'].includes(ans)) {
    try {
      const where = await sendAndMark(dir, pend, { bare: false, version, env, cwd });
      if (ans.startsWith('a')) { setToolConf(env, 'always_anonymous', stamp()); bump(dir, 'sent_always'); write(`sent anonymously: ${where}\n«Always anonymous» is on: new errors go out anonymously without asking, errors only and never notes. Turn it off with: ${CLI} anonymous off\n`); } else { bump(dir, 'sent_anonymous'); write(`sent anonymously: ${where}\n`); }
      return 0;
    } catch (e) {
      write(`${e.message}\n`);
      return 4;
    }
  }
  if (ans === 'never') { setToolConf(env, 'propose', false); bump(dir, 'chose_never'); write('fine: no more offers from chrome-bridge (the local log stays)\n'); return 0; }
  touch(dir, ['.proposed-', '.proposed-sec-', '.shown-', '.shown-sec-'], Date.now() / 1000);
  bump(dir, 'chose_later');
  write(`fine: nothing sent, the offer comes back in ${days} days\n`);
  return 0;
}

function readLine() {
  return new Promise((resolve) => {
    let buf = '';
    const onData = (d) => {
      buf += d;
      const i = buf.indexOf('\n');
      if (i >= 0) { process.stdin.off('data', onData); process.stdin.pause(); resolve(buf.slice(0, i)); }
    };
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', onData);
    process.stdin.once('end', () => resolve(buf));
  });
}
