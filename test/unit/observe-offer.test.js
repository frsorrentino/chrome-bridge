/**
 * Senza il plugin il server propone l'invio delle note con le regole di
 * claude-observe (observe/observe.py) e invia solo dopo il sì dell'utente
 * (compito chrome-bridge-observe-npm-12-12). Fino alla 1.34.2 il server le
 * annotava e basta: chi usa npm, anche da Cursor o da altri client, non
 * riceveva mai l'offerta.
 *
 * Endpoint finto (http locale, configurato come observe.endpoint) e client
 * MCP finto, con e senza elicitation.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { ElicitRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { applyEntry, buildEntry, loadConfig, boxDir, TOOL } from '../../server/observe.js';
import { createOfferer, runObserveCli, draft, pendingRecords } from '../../server/observe-offer.js';
import { registerTools } from '../../server/tools.js';

const REPO = new URL('../../', import.meta.url).pathname;

// Endpoint finto: conta i POST e risponde come report.php.
async function fakeEndpoint() {
  const posts = [];
  const srv = createServer((req, res) => {
    let body = '';
    req.on('data', (d) => { body += d; });
    req.on('end', () => {
      if (req.method === 'POST') posts.push({ headers: req.headers, json: JSON.parse(body) });
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ url: 'https://github.com/frsorrentino/chrome-bridge/issues/99' }));
    });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  return { posts, url: `http://127.0.0.1:${srv.address().port}/api/observe/report.php`, close: () => srv.close() };
}

// Casella e config in cartelle temporanee; `errors` record del server già scritti.
function box({ endpoint, config = {}, env = {}, errors = 3 } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'cb-offer-'));
  const cfgDir = join(root, 'config', 'claude-observe');
  mkdirSync(cfgDir, { recursive: true });
  writeFileSync(join(cfgDir, 'config.json'), JSON.stringify({ endpoint, anonymizer: join(root, 'none.py'), ...config }));
  const e = { ...process.env, XDG_CONFIG_HOME: join(root, 'config'), XDG_STATE_HOME: join(root, 'state'), CLAUDE_OBSERVE_CONFIG: '', ...env };
  delete e.CHROME_BRIDGE_OBSERVE;
  Object.assign(e, env);
  const dir = boxDir(loadConfig(e), e);
  const messages = [
    `Element not found: #row-1042 (no element matches) while typing value "Mario Rossi" in ${homedir()}/progetti/acme/notes.txt`,
    'Command execute_js timed out after 30000ms (tab 7)\nsecond line of the same message',
    'No tab with id: 483601807 — the tab was closed or replaced',
    'Capture timed out after 10s: the window is not rendering frames',
  ];
  for (let i = 0; i < errors; i++) {
    const entry = buildEntry({ name: ['click', 'execute_js', 'tab_action', 'screenshot'][i], args: { selector: '#segreto-1042', text: 'Mario Rossi' }, message: messages[i], durationMs: 12, version: '1.34.2', env: e, cwd: join(root, 'acme-cliente.it') });
    applyEntry(dir, entry, loadConfig(e));
  }
  return { root, env: e, dir, cfgPath: join(cfgDir, 'config.json'), records: () => readFileSync(join(dir, `${TOOL}.jsonl`), 'utf8').trim().split('\n').map((l) => JSON.parse(l)) };
}

// Client MCP finto collegato a un McpServer vero: `onElicit` null = client senza elicitation.
async function client(onElicit) {
  const server = new McpServer({ name: 't', version: '0' });
  const [ct, st] = InMemoryTransport.createLinkedPair();
  const c = new Client({ name: 'c', version: '0' }, { capabilities: onElicit ? { elicitation: { form: {} } } : {} });
  if (onElicit) c.setRequestHandler(ElicitRequestSchema, onElicit);
  await Promise.all([server.connect(st), c.connect(ct)]);
  return server.server;
}

const answer = (choice) => async () => ({ action: 'accept', content: { choice } });

test('sopra la soglia, con elicitation: una sola richiesta, con la bozza anonima; «Not now» non invia e la proposta non torna', async () => {
  const ep = await fakeEndpoint();
  try {
    const b = box({ endpoint: ep.url });
    const asked = [];
    const server = await client(async (req) => { asked.push(req.params); return { action: 'accept', content: { choice: 'Not now' } }; });
    const offer = createOfferer({ server, env: b.env, version: '1.34.2' });
    await offer.check();
    await offer.check();
    assert.equal(asked.length, 1, 'una sola richiesta per proposta');
    const msg = asked[0].message;
    assert.match(msg, /\[chrome-bridge\] field observations/);
    assert.match(msg, /execute_js/);
    assert.ok(!msg.includes(homedir()), 'nessun percorso della home');
    assert.ok(!msg.includes('Mario Rossi') && !msg.includes('segreto-1042'), 'nessun valore dei parametri');
    assert.ok(!msg.includes('acme-cliente.it'), 'nessun nome del progetto');
    assert.deepEqual(asked[0].requestedSchema.properties.choice.enum, ['Send anonymously', 'Always anonymous', 'Not now', 'Never']);
    assert.equal(ep.posts.length, 0, '«Not now» non invia niente');
    // Un altro server nella stessa proposta (stesso intervallo): tace.
    const again = [];
    const offer2 = createOfferer({ server: await client(async (req) => { again.push(req); return { action: 'decline' }; }), env: b.env, version: '1.34.2' });
    await offer2.check();
    assert.equal(again.length, 0, 'dopo «Not now» tace fino alla proposta seguente');
    assert.ok(b.records().every((r) => r.status === 'new'));
  } finally { ep.close(); }
});

test('un rifiuto della richiesta (decline) vale «Not now»: niente inviato, nessuna seconda offerta', async () => {
  const ep = await fakeEndpoint();
  try {
    const b = box({ endpoint: ep.url });
    let n = 0;
    const offer = createOfferer({ server: await client(async () => { n++; return { action: 'decline' }; }), env: b.env, version: '1.34.2' });
    await offer.check();
    await offer.check();
    assert.equal(n, 1);
    assert.equal(ep.posts.length, 0);
  } finally { ep.close(); }
});

test('«Send anonymously»: un solo POST, bozza su righe singole, senza valori dei parametri né la home; i record diventano reported', async () => {
  const ep = await fakeEndpoint();
  try {
    const b = box({ endpoint: ep.url });
    const offer = createOfferer({ server: await client(answer('Send anonymously')), env: b.env, version: '1.34.2' });
    await offer.check();
    assert.equal(ep.posts.length, 1);
    const { json, headers } = ep.posts[0];
    assert.equal(json.plugin, 'chrome-bridge');
    assert.equal(json.version, '1.34.2');
    assert.equal(json.security, false);
    assert.equal(headers['content-type'], 'application/json');
    assert.match(json.title, /^\[chrome-bridge\] field observations: 3 error\(s\)/);
    const rows = json.body.split('\n').filter((l) => l.startsWith('- `'));
    assert.equal(rows.length, 3, 'una riga per errore: il messaggio con un a capo resta su una riga');
    assert.ok(json.body.includes('timed out after <N>ms') || json.body.includes('second line of the same message'));
    assert.ok(!/timed out[^\n]*\n[^-\n]*second line/.test(json.body), 'nessun a capo dentro una riga');
    for (const bad of [homedir(), 'Mario Rossi', 'segreto-1042', 'acme-cliente.it', 'notes.txt']) assert.ok(!json.body.includes(bad) && !json.title.includes(bad), `«${bad}» non esce`);
    assert.ok(b.records().every((r) => r.status === 'reported'));
    await offer.check();
    assert.equal(ep.posts.length, 1, 'niente più da inviare');
  } finally { ep.close(); }
});

for (const [label, opts] of [
  ['CHROME_BRIDGE_OBSERVE=off', { env: { CHROME_BRIDGE_OBSERVE: 'off' } }],
  ['CHROME_BRIDGE_OBSERVE=hook', { env: { CHROME_BRIDGE_OBSERVE: 'hook' } }],
  ['{"enabled": false}', { config: { enabled: false } }],
  ['{"propose": false}', { config: { propose: false } }],
]) {
  test(`${label}: nessuna offerta, nessun invio`, async () => {
    const ep = await fakeEndpoint();
    try {
      const b = box({ endpoint: ep.url, ...opts });
      let n = 0;
      const offer = createOfferer({ server: await client(async () => { n++; return { action: 'accept', content: { choice: 'Send anonymously' } }; }), env: b.env, version: '1.34.2' });
      await offer.check();
      for (let i = 0; i < 3; i++) await offer.onError('click', { selector: '#a' }, 'Element not found: #a');
      assert.equal(n, 0);
      assert.equal(ep.posts.length, 0);
      assert.equal(offer.statusLine(), null);
      assert.equal(offer.takeResultLine(), null);
    } finally { ep.close(); }
  });
}

test('sotto la soglia nessuna offerta; lo stesso errore tre volte in una sessione la fa partire subito', async () => {
  const ep = await fakeEndpoint();
  try {
    const b = box({ endpoint: ep.url, errors: 1 });
    let n = 0;
    const offer = createOfferer({ server: await client(async () => { n++; return { action: 'accept', content: { choice: 'Not now' } }; }), env: b.env, version: '1.34.2' });
    await offer.check();
    assert.equal(n, 0, 'un errore solo, appena visto: non ancora');
    for (let i = 0; i < 3; i++) {
      const entry = buildEntry({ name: 'wait_for', args: {}, message: 'Command wait_for timed out after 60000ms (tab 9)', version: '1.34.2', env: b.env });
      applyEntry(b.dir, entry, loadConfig(b.env));
      await offer.onError('wait_for', {}, 'Command wait_for timed out after 60000ms (tab 9)');
    }
    assert.equal(n, 1, 'una proposta, una volta sola per errore e sessione');
    await offer.onError('wait_for', {}, 'Command wait_for timed out after 60000ms (tab 9)');
    assert.equal(n, 1);
    assert.equal(ep.posts.length, 0);
  } finally { ep.close(); }
});

test('«Never» spegne l\'offerta, anche alla proposta seguente', async () => {
  const ep = await fakeEndpoint();
  try {
    const b = box({ endpoint: ep.url });
    let n = 0;
    const offer = createOfferer({ server: await client(async () => { n++; return { action: 'accept', content: { choice: 'Never' } }; }), env: b.env, version: '1.34.2' });
    await offer.check();
    assert.equal(n, 1);
    // La proposta seguente: l'intervallo è passato (file della proposta tolti).
    for (const f of ['.proposed-chrome-bridge', '.shown-chrome-bridge']) writeFileSync(join(b.dir, f), '0');
    const offer2 = createOfferer({ server: await client(async () => { n++; return { action: 'decline' }; }), env: b.env, version: '1.34.2' });
    await offer2.check();
    assert.equal(n, 1, '«Never» vale per sempre');
    assert.equal(JSON.parse(readFileSync(b.cfgPath, 'utf8')).tools?.['chrome-bridge']?.propose, false);
    assert.equal(ep.posts.length, 0);
  } finally { ep.close(); }
});

test('«Always anonymous»: invia questa e, da lì in poi, gli errori nuovi partono senza domanda (mai le note a mano)', async () => {
  const ep = await fakeEndpoint();
  try {
    const b = box({ endpoint: ep.url });
    let n = 0;
    const offer = createOfferer({ server: await client(async () => { n++; return { action: 'accept', content: { choice: 'Always anonymous' } }; }), env: b.env, version: '1.34.2' });
    await offer.check();
    assert.equal(n, 1);
    assert.equal(ep.posts.length, 1);
    assert.ok(JSON.parse(readFileSync(b.cfgPath, 'utf8')).tools['chrome-bridge'].always_anonymous);
    // Tre errori nuovi, poi un'altra sessione: parte da solo, senza richiesta.
    for (const m of ['Element not found: #b', 'Element not found: .c >>> d', 'Invalid selector: text=Paga']) {
      applyEntry(b.dir, buildEntry({ name: 'click', args: {}, message: m, version: '1.34.2', env: b.env }), loadConfig(b.env));
    }
    const offer2 = createOfferer({ server: await client(async () => { n++; return { action: 'decline' }; }), env: b.env, version: '1.34.2' });
    await offer2.check();
    assert.equal(n, 1, 'nessuna domanda');
    assert.equal(ep.posts.length, 2);
    assert.ok(!/workaround|note:/.test(ep.posts[1].json.body), 'l\'invio senza domanda non porta testo libero');
  } finally { ep.close(); }
});

test('client senza elicitation: nessun invio, una riga per l\'utente col comando (get_status e una volta in un risultato)', async () => {
  const ep = await fakeEndpoint();
  try {
    const b = box({ endpoint: ep.url });
    const offer = createOfferer({ server: await client(null), env: b.env, version: '1.34.2' });
    await offer.check();
    assert.equal(ep.posts.length, 0);
    const line = offer.statusLine();
    assert.match(line ?? '', /chrome-bridge observe/);
    assert.match(line, /nothing (is sent|leaves)/i);
    assert.equal(offer.takeResultLine(), line);
    assert.equal(offer.takeResultLine(), null, 'nel risultato una volta sola');
    assert.equal(offer.statusLine(), line, 'in get_status finché la proposta è aperta');
  } finally { ep.close(); }
});

test('il comando da terminale mostra la bozza e invia solo dopo un sì scritto lì', async () => {
  const ep = await fakeEndpoint();
  try {
    const b = box({ endpoint: ep.url });
    const run = async (input, isTTY) => {
      let out = '';
      const code = await runObserveCli([], { env: b.env, version: '1.34.2', isTTY, readAnswer: async () => input, write: (s) => { out += s; } });
      return { code, out };
    };
    const no = await run('n', true);
    assert.match(no.out, /\[chrome-bridge\] field observations/);
    assert.ok(!no.out.includes(homedir()));
    assert.equal(ep.posts.length, 0, 'un no non invia');
    const piped = await run('yes', false);
    assert.equal(ep.posts.length, 0, 'senza terminale (stdin da una pipe, come dal modello) non invia');
    assert.match(piped.out, /terminal/i);
    const yes = await run('yes', true);
    assert.equal(yes.code, 0);
    assert.equal(ep.posts.length, 1, 'il sì scritto nel terminale invia');
    assert.ok(b.records().every((r) => r.status === 'reported'));
  } finally { ep.close(); }
});

test('nessun tool registrato invia all\'endpoint', async () => {
  const ep = await fakeEndpoint();
  try {
    const b = box({ endpoint: ep.url });
    const offer = createOfferer({ server: await client(null), env: b.env, version: '1.34.2' });
    const handlers = new Map();
    registerTools({ tool: (n, _d, _s, ...rest) => handlers.set(n, rest[rest.length - 1]) },
      { isConnected: () => true, mode: 'primary', host: 'h', port: 1, sendCommand: async () => { throw new Error('No tab with id: 1.'); } },
      'all', { offer });
    assert.ok(handlers.size >= 60);
    const argsets = [{}, { send: true, confirm: true, action: 'send' }, { action: 'report' }];
    for (const [name, h] of handlers) {
      if (['handoff', 'watch', 'record'].includes(name)) continue; // aspettano un utente o un timer: non toccano la rete
      for (const a of argsets) {
        await Promise.race([Promise.resolve().then(() => h(a, {})).catch(() => {}), new Promise((r) => setTimeout(r, 300).unref())]);
      }
    }
    assert.equal(ep.posts.length, 0);
    // E nessun modulo dei tool sa dell'invio: solo observe-offer.js e la CLI.
    const src = readFileSync(join(REPO, 'server', 'tools.js'), 'utf8');
    assert.ok(!/sendAnonymous|report\.php|runObserveCli/.test(src));
  } finally { ep.close(); }
});

test('la bozza coincide con draft() di observe.py sugli stessi record', { skip: (spawnSync('python3', ['--version']).status !== 0) && 'python3 assente' }, () => {
  const b = box({ endpoint: 'http://127.0.0.1:9/x', errors: 4 });
  // Un record con nota e aggiramento, e testi con cartelle e file sotto la home.
  applyEntry(b.dir, buildEntry({ name: 'upload_file', args: { path: 'x' }, message: `ENOENT: ${homedir()}/Video/Vacanze 2026/clip finale.mp4 and ~/progetti/acme-cliente.it/src/app.js`, version: '1.34.2', env: b.env, cwd: join(b.root, 'pix-acme-cliente.it') }), loadConfig(b.env));
  const cwd = join(b.root, 'acme-cliente.it');
  mkdirSync(cwd, { recursive: true });
  const recs = pendingRecords(b.dir);
  const js = draft(recs, { env: b.env, cwd });
  const script = [
    'import importlib.util, json, sys',
    `spec = importlib.util.spec_from_file_location("observe", ${JSON.stringify(join(REPO, 'observe', 'observe.py'))})`,
    'm = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)',
    'recs = m.pending("chrome-bridge")',
    't, b, _ = m.draft("chrome-bridge", recs)',
    'print(json.dumps({"title": t, "body": b}))',
  ].join('\n');
  const py = spawnSync('python3', ['-B', '-c', script], { env: b.env, cwd, encoding: 'utf8' });
  assert.equal(py.status, 0, py.stderr);
  const want = JSON.parse(py.stdout);
  assert.equal(js.title, want.title);
  assert.equal(js.body, want.body);
});
