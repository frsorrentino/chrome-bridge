/**
 * Funzioni pure per la telemetria del popup: ring buffer degli errori
 * recenti e report diagnostico copiabile. Nessuna API chrome.* qui:
 * il file è importato sia dal service worker sia dai unit test Node
 * (side-effect import, export su globalThis).
 */
(() => {
  function pushError(buf, entry, max = 5) {
    const next = buf.concat([entry]);
    return next.length > max ? next.slice(next.length - max) : next;
  }

  function buildDiagnostics(d) {
    return JSON.stringify({
      extension: d.extensionVersion,
      server: d.serverVersion || 'unknown',
      chrome: d.chromeVersion,
      state: d.state,
      port: d.port,
      userScripts: d.userScriptsEnabled,
      instrument: d.instrument,
      toolCalls: d.toolCallCount,
      lastTool: d.lastTool,
      recentErrors: d.recentErrors,
    }, null, 2);
  }

  // Richiesta di recensione nel popup: una sola, a chi lo usa davvero (20
  // comandi riusciti in almeno 3 giorni diversi). Nessun premio: le regole
  // dello Store vietano le recensioni incentivate. ask.state: 'later' (con
  // until), 'never', 'done'.
  const REVIEW_URL = 'https://chromewebstore.google.com/detail/bioknpaeahidbelaljjohjofiloeodmb/reviews';
  const REVIEW_MIN_OK = 20;
  const REVIEW_MIN_DAYS = 3;

  function countUse(usage, day) {
    const u = usage || { ok: 0, days: [] };
    const days = u.days.includes(day) || u.days.length >= REVIEW_MIN_DAYS ? u.days : u.days.concat([day]);
    return { ok: u.ok + 1, days };
  }

  function usageReady(usage) {
    return Boolean(usage) && usage.ok >= REVIEW_MIN_OK && usage.days.length >= REVIEW_MIN_DAYS;
  }

  function shouldAskReview(usage, ask, now) {
    if (!usageReady(usage)) return false;
    const a = ask || {};
    if (a.state === 'never' || a.state === 'done') return false;
    if (a.state === 'later') return now >= (a.until || 0);
    return true;
  }

  // Tasto Diagnostica: la riga della proposta d'invio («5 errors since 16 Dec»)
  // e il controllo che la richiesta venga dal popup, non da una pagina o da
  // uno script iniettato (sender.tab) né da un'altra pagina dell'estensione.
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function reportLine({ count, since }) {
    const d = new Date(Number(since) * 1000);
    return `${count} ${count === 1 ? 'error' : 'errors'} since ${d.getDate()} ${MONTHS[d.getMonth()]}`;
  }

  function fromPopup(sender, extId, popupUrl) {
    if (!sender || sender.id !== extId || sender.tab) return false;
    if (sender.origin && sender.origin !== new URL(popupUrl).origin) return false;
    return sender.url === popupUrl;
  }

  globalThis.__cbTelemetry = { pushError, buildDiagnostics, countUse, usageReady, shouldAskReview, REVIEW_URL, reportLine, fromPopup };
})();
