/**
 * Popup strings in English (default) and Italian. Elements carry data-i18n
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
      copied: '✓ Copied',
      settings: 'Settings',
      port: 'Port',
      none: '(none)',
      language: 'Language',
      save: 'Save and reconnect',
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
      copied: '✓ Copiato',
      settings: 'Impostazioni',
      port: 'Porta',
      none: '(nessuno)',
      language: 'Lingua',
      save: 'Salva e riconnetti',
    },
  };

  const pick = (lang) => STRINGS[lang] || STRINGS.en;

  function applyStrings(root, lang) {
    const s = pick(lang);
    for (const el of root.querySelectorAll('[data-i18n]')) el.textContent = s[el.dataset.i18n];
    for (const el of root.querySelectorAll('[data-i18n-title]')) el.title = s[el.dataset.i18nTitle];
    for (const el of root.querySelectorAll('[data-i18n-placeholder]')) el.placeholder = s[el.dataset.i18nPlaceholder];
    root.documentElement.lang = STRINGS[lang] ? lang : 'en';
  }

  globalThis.__cbI18n = { STRINGS, pick, applyStrings };
})();
