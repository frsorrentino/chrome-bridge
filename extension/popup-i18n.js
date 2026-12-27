/**
 * Popup strings in English and Italian. Elements carry data-i18n
 * (text), data-i18n-title or data-i18n-placeholder with a key from here.
 * No chrome.* API: Node unit tests import it too (export on globalThis).
 */
(() => {
  const STRINGS = {
    en: {
      connected: 'Connected',
      connecting: 'Connecting…',
      disconnected: 'Disconnected',
      refused: 'Waiting: another browser is connected',
      usTitle: '⚠ User scripts disabled',
      usBody: 'execute_js and wait_for(function) are unavailable without the "Allow user scripts" permission.',
      usFix: 'Open settings →',
      currentPage: 'Current page',
      consoleErrors: 'Console errors',
      pgHint: 'Turn on "Capture console & metrics" (⚙) for errors and metrics.',
      unavailable: 'Not available on this page.',
      toolCalls: 'tool call',
      last: 'last',
      ago: 'ago',
      errors: 'errors',
      recentErrors: 'Recent errors',
      reconnect: '↻ Reconnect',
      diagnostics: '⧉ Diagnostics',
      settings: 'Settings',
      port: 'Port',
      none: '(none)',
      language: 'Language',
      save: 'Save and reconnect',
      reviewAsk: 'Finding Chrome Bridge useful? A review on the Chrome Web Store helps others find it.',
      reviewGo: 'Leave a review',
      reviewLater: 'Later',
      reviewNever: 'No thanks',
      reportHint: 'Anonymized: no parameter values, home folder or project names. No account needed.',
      reportLink: 'View the issue',
      reportSend: 'Send',
      reportShow: 'Show what is sent',
      notNow: 'Not now',
      close: 'Close',
      checking: 'Checking error reports…',
      noServer: 'Server not connected',
      noAnswer: 'no answer',
      copiedInstead: (why) => `${why}. Diagnostics copied to the clipboard instead.`,
      noErrors: 'No errors to report.',
      months: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
      errorsSince: (n, day, month) => `${n} ${n === 1 ? 'error' : 'errors'} since ${day} ${month}`,
      sendingOff: (line) => `${line}. Anonymous sending is turned off in the claude-observe config.`,
      askSend: (line) => `${line}. Send them anonymously to the maintainer?`,
      sending: 'Sending…',
      notSent: (why) => `Not sent: ${why}`,
      sent: (n) => `Sent ${n}, thanks.`,
    },
    it: {
      connected: 'Connesso',
      connecting: 'Connessione…',
      disconnected: 'Disconnesso',
      refused: 'In attesa: un altro browser è collegato',
      usTitle: '⚠ Script utente disattivati',
      usBody: 'execute_js e wait_for(function) non sono disponibili senza il permesso dedicato.',
      usFix: 'Apri impostazioni →',
      currentPage: 'Pagina corrente',
      consoleErrors: 'Errori console',
      pgHint: 'Attiva "Capture console & metrics" (⚙) per errori e metriche.',
      unavailable: 'Non disponibile su questa pagina.',
      toolCalls: 'tool call',
      last: 'ultimo',
      ago: 'fa',
      errors: 'errori',
      recentErrors: 'Errori recenti',
      reconnect: '↻ Riconnetti',
      diagnostics: '⧉ Diagnostica',
      settings: 'Impostazioni',
      port: 'Porta',
      none: '(nessuno)',
      language: 'Lingua',
      save: 'Salva e riconnetti',
      reviewAsk: 'Chrome Bridge ti è utile? Una recensione sul Chrome Web Store aiuta altri a trovarlo.',
      reviewGo: 'Lascia una recensione',
      reviewLater: 'Più tardi',
      reviewNever: 'No, grazie',
      reportHint: 'In forma anonima: niente valori dei parametri, cartella home o nomi di progetto. Non serve un account.',
      reportLink: 'Vedi la issue',
      reportSend: 'Invia',
      reportShow: 'Mostra cosa viene inviato',
      notNow: 'Non ora',
      close: 'Chiudi',
      checking: 'Controllo degli errori da segnalare…',
      noServer: 'Server non connesso',
      noAnswer: 'nessuna risposta',
      copiedInstead: (why) => `${why}. Diagnostica copiata negli appunti.`,
      noErrors: 'Nessun errore da segnalare.',
      months: ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'],
      errorsSince: (n, day, month) => `${n} ${n === 1 ? 'errore' : 'errori'} ${day === 8 || day === 11 ? "dall'" : 'dal '}${day} ${month}`,
      sendingOff: (line) => `${line}. L'invio anonimo è disattivato nella configurazione di claude-observe.`,
      askSend: (line) => `${line}. Vuoi inviare la segnalazione anonima al maintainer?`,
      sending: 'Invio in corso…',
      notSent: (why) => `Non inviato: ${why}`,
      sent: (n) => `Segnalazioni inviate: ${n}. Grazie.`,
    },
  };

  const pick = (lang) => STRINGS[lang] || STRINGS.en;
  // With no saved choice the popup follows the browser's UI language.
  const defaultLang = (uiLanguage) => (/^it\b/i.test(uiLanguage) ? 'it' : 'en');

  function applyStrings(root, lang) {
    const s = pick(lang);
    for (const el of root.querySelectorAll('[data-i18n]')) el.textContent = s[el.dataset.i18n];
    for (const el of root.querySelectorAll('[data-i18n-title]')) el.title = s[el.dataset.i18nTitle];
    for (const el of root.querySelectorAll('[data-i18n-placeholder]')) el.placeholder = s[el.dataset.i18nPlaceholder];
    root.documentElement.lang = STRINGS[lang] ? lang : 'en';
  }

  globalThis.__cbI18n = { STRINGS, pick, defaultLang, applyStrings };
})();
