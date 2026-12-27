const $ = (id) => document.getElementById(id);

const { pick, defaultLang, applyStrings } = globalThis.__cbI18n;
let lang = 'en';
let currentState = 'disconnected';
let report = { text: () => '', close: 'notNow' }; // text is a function: a language switch redraws it
const t = (key) => pick(lang)[key];

function renderState(state) {
  currentState = state;
  $('indicator').className = `dot ${state}`;
  $('status-text').textContent = t(state) || state;
}

function agoLabel(ts) {
  if (!ts) return t('last');
  const s = Math.round((Date.now() - ts) / 1000);
  const n = s < 60 ? `${s}s` : s < 3600 ? `${Math.round(s / 60)}m` : `${Math.round(s / 3600)}h`;
  return `${t('last')} · ${n} ${t('ago')}`;
}

let lastData = null;

function setLang(next) {
  lang = globalThis.__cbI18n.STRINGS[next] ? next : 'en';
  $('lang').value = lang;
  applyStrings(document, lang);
  renderState(currentState);
  $('st-last-ago').textContent = agoLabel(lastData?.stats?.lastToolTs);
  renderReportText();
}

function renderPopupData(d) {
  lastData = d;
  renderState(d.state);
  $('ws-url').textContent = `ws://localhost:${d.port}`;
  $('versions').textContent = d.serverVersion
    ? `ext ${d.extensionVersion} · srv ${d.serverVersion}`
    : `v${d.extensionVersion}`;

  const st = d.stats || { toolCallCount: 0, lastTool: null, lastToolTs: null, recentErrors: [] };
  $('st-calls').textContent = st.toolCallCount;
  $('st-last').textContent = st.lastTool || '—';
  $('st-last-ago').textContent = agoLabel(st.lastToolTs);
  $('st-errors').textContent = st.recentErrors.length;
  $('st-errors').classList.toggle('bad', st.recentErrors.length > 0);

  const errList = $('err-list');
  if (st.recentErrors.length) {
    errList.hidden = false;
    $('err-items').replaceChildren(...st.recentErrors.slice().reverse().map((e) => {
      const li = document.createElement('li');
      const tool = document.createElement('b');
      tool.textContent = e.tool;
      li.append(tool, ` ${new Date(e.ts).toLocaleTimeString()} — ${e.message}`);
      return li;
    }));
  } else {
    errList.hidden = true;
  }
}

function renderPageInfo(info) {
  const body = $('page-body');
  const unavailable = $('page-unavailable');
  if (!info || !info.available) {
    body.hidden = true;
    unavailable.hidden = false;
    return;
  }
  body.hidden = false;
  unavailable.hidden = true;

  const hasInstrument = info.consoleErrors !== null;
  $('pg-hint').hidden = hasInstrument;
  if (hasInstrument) {
    $('pg-errors').textContent = info.consoleErrors;
    $('pg-errors').classList.toggle('bad', info.consoleErrors > 0);
    $('pg-vitals').textContent = info.vitals
      ? `${info.vitals.lcp != null ? (info.vitals.lcp / 1000).toFixed(1) + 's' : '—'} · ${info.vitals.cls}`
      : '—';
  } else {
    $('pg-errors').textContent = '—';
    $('pg-vitals').textContent = '—';
  }
  $('pg-stack').textContent = info.stack?.length ? info.stack.join(' · ') : '—';
}

// --- Caricamento iniziale ---
chrome.storage.local.get({ lang: defaultLang(chrome.i18n.getUILanguage()) }, (cfg) => setLang(cfg.lang));
$('lang').addEventListener('change', () => {
  chrome.storage.local.set({ lang: $('lang').value });
  setLang($('lang').value);
});
chrome.runtime.sendMessage({ type: 'getPopupData' }, (d) => { if (d) renderPopupData(d); });
chrome.runtime.sendMessage({ type: 'getPageInfo' }, (info) => renderPageInfo(info));

// Stato live mentre il popup è aperto
chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === 'connectionState') renderState(msg.state);
});

// --- Warning userScripts ---
let userScriptsEnabled = true;
try {
  chrome.userScripts.getScripts;
} catch {
  userScriptsEnabled = false;
  $('us-warning').hidden = false;
}
$('us-fix').addEventListener('click', () => {
  chrome.tabs.create({ url: `chrome://extensions/?id=${chrome.runtime.id}` });
});

// --- Azioni ---
$('reconnect').addEventListener('click', () => {
  chrome.runtime.sendMessage({ type: 'reconnect' }, () => {});
});

// --- Diagnostica: propone l'invio delle segnalazioni (report_request al server);
// senza server, o con un server che non sa rispondere, copia il JSON come prima.
async function copyDiagnostics() {
  const d = lastData || {};
  const report = globalThis.__cbTelemetry.buildDiagnostics({
    extensionVersion: d.extensionVersion || chrome.runtime.getManifest().version,
    serverVersion: d.serverVersion || null,
    chromeVersion: navigator.userAgent.match(/Chrome\/([\d.]+)/)?.[1] || 'unknown',
    state: d.state || 'unknown',
    port: d.port || null,
    userScriptsEnabled,
    instrument: d.instrument ?? null,
    toolCallCount: d.stats?.toolCallCount ?? 0,
    lastTool: d.stats?.lastTool ?? null,
    recentErrors: d.stats?.recentErrors ?? [],
  });
  await navigator.clipboard.writeText(report);
}

let reportIds = [];

function renderReportText() {
  $('report-text').textContent = report.text();
  $('report-close').textContent = t(report.close);
}

function showReport({ text, send = false, show = false, hint = false, close = 'notNow', link = null, draft = null }) {
  report = { text, close };
  renderReportText();
  $('report').hidden = false;
  $('report-hint').hidden = !hint;
  $('report-send').hidden = !send;
  $('report-send').disabled = false;
  $('report-show').hidden = !show;
  $('report-link').hidden = !link;
  if (link) $('report-link').dataset.url = link;
  if (draft != null) $('report-draft').textContent = draft;
  $('report-draft').hidden = true;
}

const askSw = (msg) => new Promise((resolve) => {
  chrome.runtime.sendMessage(msg, (r) => resolve(r || { ok: false, error: chrome.runtime.lastError?.message || t('noAnswer') }));
});

$('diagnostics').addEventListener('click', async () => {
  showReport({ text: () => t('checking'), close: 'close' });
  const r = await askSw({ type: 'reportSummary' });
  if (!r.ok) {
    await copyDiagnostics().catch(() => {});
    const why = () => (r.error === 'server not connected' ? t('noServer') : r.error);
    showReport({ text: () => t('copiedInstead')(why()), close: 'close' });
    return;
  }
  const s = r.data || {};
  reportIds = s.ids || [];
  if (!s.count) { showReport({ text: () => t('noErrors'), close: 'close' }); return; }
  const line = () => globalThis.__cbTelemetry.reportLine(s, pick(lang));
  const draft = `${s.title || ''}\n\n${s.body || ''}`;
  if (!s.sendable) {
    showReport({ text: () => t('sendingOff')(line()), show: true, close: 'close', draft });
    return;
  }
  showReport({ text: () => t('askSend')(line()), send: true, show: true, hint: true, draft });
});

$('report-show').addEventListener('click', () => { $('report-draft').hidden = !$('report-draft').hidden; });
$('report-close').addEventListener('click', () => { $('report').hidden = true; });
$('report-link').addEventListener('click', (e) => {
  e.preventDefault();
  if ($('report-link').dataset.url) chrome.tabs.create({ url: $('report-link').dataset.url });
});
$('report-send').addEventListener('click', async () => {
  $('report-send').disabled = true;
  report.text = () => t('sending');
  renderReportText();
  const r = await askSw({ type: 'reportSend', ids: reportIds });
  if (!r.ok) {
    showReport({ text: () => t('notSent')(r.error), send: true, show: true, close: 'close' });
    return;
  }
  const url = /^https:\/\/github\.com\//.test(r.data?.url || '') ? r.data.url : null;
  showReport({ text: () => t('sent')(r.data?.sent ?? 0), close: 'close', link: url });
});

// --- Richiesta di recensione: una sola, «Più tardi» al massimo una volta ---
chrome.storage.local.get({ reviewUsage: null, reviewAsk: {} }, ({ reviewUsage, reviewAsk }) => {
  const t = globalThis.__cbTelemetry;
  if (!t.shouldAskReview(reviewUsage, reviewAsk, Date.now())) return;
  $('review-ask').hidden = false;
  if (reviewAsk.later) $('review-later').hidden = true;
  const close = (ask) => { chrome.storage.local.set({ reviewAsk: ask }); $('review-ask').hidden = true; };
  $('review-go').addEventListener('click', () => { close({ state: 'done' }); chrome.tabs.create({ url: t.REVIEW_URL }); });
  $('review-later').addEventListener('click', () => close({ state: 'later', later: 1, until: Date.now() + 14 * 86400000 }));
  $('review-never').addEventListener('click', () => close({ state: 'never' }));
});

// --- Config (collassata dietro ⚙) ---
$('toggle-config').addEventListener('click', () => {
  $('config').hidden = !$('config').hidden;
});

chrome.storage.local.get({ port: 8765, token: '', instrument: true }, (cfg) => {
  $('port').value = cfg.port;
  $('token').value = cfg.token;
  $('instrument').checked = cfg.instrument;
});

$('save').addEventListener('click', () => {
  const p = parseInt($('port').value, 10);
  const port = (p >= 1 && p <= 65535) ? p : 8765;
  chrome.storage.local.set({ port, token: $('token').value.trim(), instrument: $('instrument').checked });
  $('ws-url').textContent = `ws://localhost:${port}`;
  chrome.runtime.sendMessage({ type: 'reconnect' }, () => {});
});
