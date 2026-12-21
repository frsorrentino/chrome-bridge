/**
 * Costanti del protocollo e helper per la comunicazione WebSocket.
 */

import { randomBytes } from 'node:crypto';

// Pagina dell'estensione sul Chrome Web Store: la ricerca dello store la trova
// di rado, quindi chi dice «estensione non connessa» dà il link diretto.
export const EXTENSION_STORE_URL = 'https://chromewebstore.google.com/detail/chrome-bridge-for-claude/bioknpaeahidbelaljjohjofiloeodmb';

// Tipi di messaggi WebSocket
export const MessageType = Object.freeze({
  // Comandi (server → extension)
  NAVIGATE:        'navigate',
  SCREENSHOT:      'screenshot',
  EXECUTE_JS:      'execute_js',
  CLICK:           'click',
  TYPE_TEXT:        'type_text',
  READ_PAGE:       'read_page',
  GET_TABS:        'get_tabs',
  GET_PAGE_INFO:   'get_page_info',
  GET_STORAGE:     'get_storage',
  GET_PERFORMANCE: 'get_performance',
  QUERY_DOM:       'query_dom',
  GET_CSS_STYLES:  'get_css_styles',
  MODIFY_DOM:      'modify_dom',
  INJECT_CSS:      'inject_css',
  READ_CONSOLE:         'read_console',
  MONITOR_NETWORK:      'monitor_network',
  CREATE_TAB:           'create_tab',
  WAIT_FOR_ELEMENT:     'wait_for_element',
  SCROLL_TO:            'scroll_to',
  SET_STORAGE:          'set_storage',
  FILL_FORM:            'fill_form',
  VIEWPORT_RESIZE:      'viewport_resize',
  FULL_PAGE_SCREENSHOT: 'full_page_screenshot',
  ELEMENT_SCREENSHOT:   'element_screenshot',
  HIGHLIGHT_ELEMENTS:   'highlight_elements',
  ACCESSIBILITY_AUDIT:  'accessibility_audit',
  COLLECT_LINKS:        'collect_links',
  MEASURE_SPACING:      'measure_spacing',
  WATCH_DOM:            'watch_dom',
  EMULATE_MEDIA:        'emulate_media',
  HOVER:                'hover',
  PRESS_KEY:            'press_key',
  GET_FRAMES:           'get_frames',
  TAB_ACTION:           'tab_action',
  MOVE_TAB:             'move_tab',
  TILE_WINDOWS:         'tile_windows',
  UPLOAD_FILE:           'upload_file',
  UPLOAD_CHUNK:          'upload_chunk',
  WAIT_FOR_NAVIGATION:   'wait_for_navigation',
  WAIT_FOR_NETWORK_IDLE: 'wait_for_network_idle',
  WAIT_FOR_TEXT:         'wait_for_text',
  HANDLE_DIALOGS:        'handle_dialogs',
  FIND_TEXT:             'find_text',
  NETWORK_RULES:         'network_rules',
  SCREENSHOT_DIFF:       'screenshot_diff',
  WEB_VITALS:            'web_vitals',
  LIST_EVENT_LISTENERS:  'list_event_listeners',
  MONITOR_WEBSOCKET:     'monitor_websocket',
  SEO_AUDIT:             'seo_audit',
  EXTRACT_TABLE:         'extract_table',
  UNUSED_CSS:            'unused_css',
  DRAG_AND_DROP:         'drag_and_drop',
  CLIPBOARD:             'clipboard',
  SET_GEOLOCATION:       'set_geolocation',
  MANAGE_DOWNLOADS:      'manage_downloads',
  CAPTURE_FILES:         'capture_files',
  SAVE_PAGE:             'save_page',
  HTTP_REQUEST:          'http_request',
  SET_ZOOM:              'set_zoom',
  HTTP_AUTH:             'http_auth',
  GET_RESPONSE_HEADERS:  'get_response_headers',
  GET_INTERACTIVES:      'get_interactives',
  WAIT_FOR_FUNCTION:     'wait_for_function',
  SCROLL_UNTIL:          'scroll_until',
  WEBMCP:                'webmcp',
  DISMISS_OVERLAYS:      'dismiss_overlays',
  KEYBOARD_WALK:         'keyboard_walk',
  HANDOFF:               'handoff',
  PAGE_FINGERPRINT:      'page_fingerprint',
  WATCH:                 'watch',
  OBSERVE:               'observe',
  READ_FORM:             'read_form',
  LIST_ASSETS:           'list_assets',
  RESOURCE_TIMING:       'resource_timing',
  MOTION:                'motion',
  PERF_TRACE:            'perf_trace',
  SCREENCAST:            'screencast',
  CDP_TARGET:            'cdp_target',
  HANDOFF_END:           'handoff_end',

  // Risposte (extension → server)
  RESULT: 'result',
  ERROR:  'error',

  // Heartbeat
  PING: 'ping',
  PONG: 'pong',

  // Handshake identificazione connessione
  EXT_INIT:   'ext_init',
  RELAY_INIT: 'relay_init',

  // Richieste dell'estensione al server (popup → service worker → server):
  // il tasto Diagnostica chiede e invia le segnalazioni (observe-offer popupReport)
  REPORT_REQUEST: 'report_request',
  REPORT_RESULT:  'report_result',
});

// Versione
export const VERSION               = '1.38.0';

// Configurazione
export const DEFAULT_PORT          = 8765;
export const COMMAND_TIMEOUT_MS    = 30000;  // 30s per comandi normali
// Più del timer interno di captureVisible (10 s, dopo il pacer da 520 ms):
// a parità vinceva il trasporto col messaggio generico «the tab may be busy»,
// e quello utile («the window is not rendering frames») non arrivava mai.
export const SCREENSHOT_TIMEOUT_MS = 15000;
export const PING_INTERVAL_MS      = 15000;  // 15s heartbeat
export const IDENT_TIMEOUT_MS      = 5000;   // tempo max per identificarsi
export const PENDING_RELAY_TTL_MS  = 150000; // deve superare il timeout comando più lungo (120s full_page_screenshot)

// Entropia per instance + contatore globale per ID univoci
// 4 byte casuali per processo (2^32 valori): sufficiente per un bridge locale
const instanceId = randomBytes(4).toString('hex');
let messageCounter = 0;

/**
 * Crea un oggetto comando da inviare all'estensione.
 *
 * @param {string} type - Tipo di comando (da MessageType)
 * @param {object} params - Parametri del comando
 * @returns {object} Comando serializzabile in JSON
 */
export function createCommand(type, params = {}) {
  messageCounter += 1;
  return {
    id: `msg_${instanceId}_${messageCounter}`,
    type,
    params,
    timestamp: Date.now(),
  };
}

/**
 * Restituisce il timeout appropriato per un tipo di comando.
 *
 * @param {string} type - Tipo di comando
 * @returns {number} Timeout in millisecondi
 */
export function getTimeout(type) {
  if (type === MessageType.SCREENSHOT
    || type === MessageType.ELEMENT_SCREENSHOT
    || type === MessageType.SCREENSHOT_DIFF) return SCREENSHOT_TIMEOUT_MS;
  if (type === MessageType.FULL_PAGE_SCREENSHOT) return 120000;
  if (type === MessageType.HANDOFF) return 600000;
  if (type === MessageType.WAIT_FOR_ELEMENT
    || type === MessageType.WAIT_FOR_NAVIGATION
    || type === MessageType.WAIT_FOR_NETWORK_IDLE
    || type === MessageType.WAIT_FOR_TEXT
    || type === MessageType.UPLOAD_FILE
    || type === MessageType.UPLOAD_CHUNK
    || type === MessageType.MANAGE_DOWNLOADS
    || type === MessageType.CAPTURE_FILES
    || type === MessageType.SAVE_PAGE
    || type === MessageType.HTTP_REQUEST
    || type === MessageType.TILE_WINDOWS
    || type === MessageType.WAIT_FOR_FUNCTION
    || type === MessageType.SCROLL_UNTIL) return 60000;
  return COMMAND_TIMEOUT_MS;
}
