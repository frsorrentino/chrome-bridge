# Changelog

## Unreleased

### Difetto aperto, riproducibile, senza rimedio deciso

`tab_action close` su una scheda `#home` del Terminale ChromeOS che sta in una
finestra con dentro sessioni terminale vive:

    -> Command tab_action timed out after 30000ms
    -> la scheda NON viene chiusa

Il ponte è sano: una `activate` su un'altra scheda risponde in 0,27 s. Il
sospetto è che il Terminale apra una conferma e `tabs.remove` resti ad
aspettarla — **non verificato**: al momento della scoperta nessuno poteva
guardare lo schermo, e non si progetta un rimedio partendo da una causa non
osservata.

La domanda da chiudere prima di scrivere codice: cosa deve fare `tab_action`
quando il browser apre un dialogo — gestirlo, o tornare subito con un errore
esplicito? Un tool che si pianta trenta secondi e non dice perché è peggio di
uno che rifiuta subito.

**Rimedio misurato il 2026-09-11 (dal vivo, finestra con 8 sessioni):** la
home non si chiude finché ha compagnia, ma si può portare via da sola:
`move_tab {tab_id: home, new_window: true, window_type: popup}` lascia la
finestra app con le sole sessioni, poi `tab_action close` sulla home (sola nel
suo popup) la chiude subito. La finestra resta di tipo `app` e accetta schede
nuove con `tab_action duplicate`. Il difetto (timeout muto) resta da chiudere.

## 1.39.0 — 2026-12-27

The popup speaks English or Italian (pull request #10 by @lidanthedev, thank
you; task chrome-bridge-pr-10-27-12). The extension changes: manifest 1.39.0,
new Chrome Web Store package. No new permission.

- With no saved choice the popup follows the browser's language: Italian when
  it is Italian, English otherwise. Before, most of the popup was Italian only.
- ⚙ → Language switches it by hand, at once and without losing the connection
  state; the choice stays.
- The review request and the error-report box, English only until now, are
  translated too.
- All the strings are in extension/popup-i18n.js; a test fails when a key is
  missing in one of the two languages.

## 1.38.1 — 2026-12-27

One fix from the claude-observe notes (task chrome-bridge-observe-27-12). The
extension changes: manifest 1.38.1, new Chrome Web Store package.

- Two screenshots at the same time on tabs of one window that is not rendering:
  the first failed after 10 s with the real cause, the second had spent those
  10 s in the queue of the window and hit the 15 s transport timeout, with «the
  tab may be busy, crashed or showing a modal dialog». The time in the queue now
  counts: every capture answers within about 14 s and says that the window is
  not rendering, or that another capture of the same window is still running.
  It applies to screenshot, element_screenshot and screenshot_diff;
  full_page_screenshot follows the same rule with its own limit, 115 s. Captures
  of a window that renders take the same time as before.

## 1.38.0 — 2026-12-21

The Diagnostica button of the popup sends the error reports (task
chrome-bridge-diagnostica-21-12, asked by Franz on 21/12: «cliccando dovrebbe
apparire un prompt es. 5 errori negli ultimi tot giorni, invio segnalazioni?»).
The extension changes: manifest 1.38.0, new Chrome Web Store package.

- One click on Diagnostica shows «5 errors since 16 Dec. Send them anonymously
  to the maintainer?» with Send, Show what is sent and Not now. The errors are
  the ones waiting in the local claude-observe log, over days, not only the
  last five since Chrome started.
- Send uses the anonymous channel of the claude-observe notes (same draft,
  same anonymization, no GitHub account) and sends only the errors the popup
  showed; they become «reported». It works with the plugin too, and after
  «Never», which only stops the offers.
- Only the popup can ask: the service worker checks the sender, and the server
  answers a report_request only on the extension's socket, never from a relay
  client or a tool the model can call.
- Server not connected, or older than 1.38.0: the button copies the diagnostics
  JSON to the clipboard, as before, and says so.
- docs/privacy.md describes the button.

## 1.37.1 — 2026-12-20

The extension changes: manifest 1.37.1, new Chrome Web Store package.

- The popup's review request is in English («Leave a review», «Later», «No
  thanks»): most Chrome Web Store users do not read Italian. The rest of the
  popup is unchanged.
- Store assets: the promo tile and the first screenshot show the «>_» icon and
  69 tools (they still had the old icon and 60 tools).

## 1.37.0 — 2026-12-19

Chrome Web Store listing, approved by Franz on 19/12 (task
chrome-bridge-store-scheda-19-12; proposal in docs/store/proposta-2026-12-19/).
The extension changes: manifest 1.37.0, new Chrome Web Store package.

- New name: «Chrome Bridge for Claude Code – AI browser automation», and a new
  summary that leads with Claude Code. Another extension with the same name and
  a near-identical icon outranked this one on «chrome bridge ai».
- New icon: a «>_» prompt, amber and white on a dark tile, readable at 16 px.
  The old one (white bridge on a blue-violet gradient) was nearly identical to
  the other extension's.
- Review request in the popup, once: after 20 successful commands on at least 3
  different days, the popup asks for a Chrome Web Store review. «Più tardi»
  postpones it by 14 days, once; «No, grazie» and the review link close it for
  good. No reward of any kind (Store rules forbid incentivized reviews). The
  counter stays in chrome.storage.local and stops at the threshold.

## 1.36.5 — 2026-12-19

Fixes from the claude-observe notes collected since 16/12: of 20 new notes, 2
were defects (fixed here), 7 site selectors that matched nothing and 11 Chrome
limits or uses the error message already explains. Server only: the extension
does not change, manifest stays 1.36.4. Task chrome-bridge-observe-19-12.

- `http_request`: a request that died before any response answered with the
  bare «Failed to fetch» of `fetch()`. The error now names the origin, the usual
  causes (DNS, refused or reset connection, TLS, a block by an extension,
  network_rules or policy) and `navigate` as the way to see Chrome's own error
  page (note chrome-bridg-ebae16db).
- An extension that disconnects while a command runs (Chrome closed or
  suspended, extension reloaded, service worker restarted) answered «Chrome
  extension disconnected». The error now names the command, says its effect is
  uncertain, that the next call waits for the extension to reconnect, and to
  check the page before repeating an action that is not idempotent (note
  chrome-bridg-e6d6f036).

## 1.36.4 — 2026-12-16

Fixes from the claude-observe notes collected since 14/12: of 18 new notes, 5
were defects (fixed here), 6 site selectors that matched nothing and 7 Chrome
limits or uses the error message already explains. The extension changes:
manifest 1.36.4, new Chrome Web Store package. Task
chrome-bridge-observe-16-12.

1.36.3 was tagged but never published: the version of the generated plugin
manifest (plugin/.claude-plugin/plugin.json) stayed 1.36.2, and the test that
compares it stopped the publish workflows.

### Fixed

- **A comma list with `>>>` lost its first alternative.** `A >>> x, B >>> y`
  was split on `>>>` first, so `x, B` became a scope and `x` could never be
  the result. The comma now binds loosest, as in CSS: each alternative is
  resolved on its own; single-element tools take the first alternative, in
  the order written, that matches, and list tools join them without
  duplicates. Commas inside quotes, `[]` and `()` do not split.
- **"Tabs cannot be edited right now (user may be dragging a tab)."** Chrome
  locks the tab strip while the user drags a tab, and `create_tab` and
  `navigate` passed the error on. Tab and window changes (`create_tab`,
  `navigate`, `move_tab`, `tab_action`, `clipboard`, and the tab switch
  before a capture) now retry for up to 5 s; if the lock stays, the message
  says to finish or cancel the drag.
- **`create_tab` with no browser window open** answered «No current window».
  It now opens the tab in a new window and says so in `note`.
- **A screenshot of a `chrome://` page** answered «The 'activeTab' permission
  is not in effect because this extension has not been in invoked.». It now
  names the tab and its URL, says Chrome lets no extension capture that page,
  and gives the remedy, as script errors on those pages already did.

## 1.36.2 — 2026-12-14

Fixes from two field reports (GitHub issues #8 and #9). The extension
changes: manifest 1.36.2, new Chrome Web Store package. Task
chrome-bridge-issue-8-9-14-12.

1.36.0 and 1.36.1 were tagged but never published. In 1.36.0, on Node 20
(the CI version), the new unit test of a page that never answers ended with
an unref'd timer and an empty event loop, and node cancelled it and the five
after it; the timer is now cleared instead. In 1.36.1 an older test still
expected «ENOENT» for a credential path missing on the CI runner, where the
message is now «No file at». The suite passes on Node 20 with an empty home
folder and on Node 26.

### Fixed

- **`viewport_resize` with bounds partly off screen.** Chrome refuses a window
  that would end up more than half outside the visible screen, and the tool
  passed on its error («Bounds must be at least 50% within visible screen
  space») without saying how far to move. On that refusal only, the window is
  now moved inside the screen it is on (shrunk only when larger than the
  screen), and the result carries `adjusted` with the requested bounds, the
  applied ones and the screen area. Bounds Chrome accepts, such as those on
  another monitor, are applied as before.
- **A command that timed out on a hidden page said why.** The timeout message
  suggested reloading the tab or handling a dialog; on a page in a minimized,
  covered or background window the cause is Chrome slowing its timers, which
  stalls waits and async scripts in `execute_js`. After a timeout the server
  asks the page's visibility (at most 2 s) and, when it is hidden, says so
  with the remedy. A page that does not answer keeps the previous message.
- **`upload_file` with a path that does not exist** answered with Node's
  «ENOENT: no such file or directory, realpath …». It now says «No file at
  …», and that a relative path resolves from the server's working directory,
  which it names.

## 1.35.1 — 2026-12-12

Clearer boundaries between neighbouring tools, for the model and for Glama's
scoring. Server only: the extension manifest stays 1.34.0 and the Chrome Web
Store is skipped. Task chrome-bridge-glama-disambiguazione-12-12.

### Changed

- **One "Pick:" line per group of overlapping tools.** Glama's tool
  definition score gave disambiguation 3 out of 5 and named four groups whose
  boundaries were "conceptual rather than structural": the screenshots
  (`screenshot`, `element_screenshot`, `full_page_screenshot`,
  `screenshot_diff`), page reading (`read_page`, `extract`, `extract_table`,
  `query_dom`, `find_text`, `get_interactives`), network (`monitor_network`,
  `network_rules`, `track_events`, `http_request`) and audits and performance
  (`audit`, `lighthouse`, `perf_trace`, `frames`, `animations`). Every tool of
  a group now ends with the same line, which says when to use each member and
  names them all; the scattered hints it replaces are gone. Same 69 tools and
  names; `tools/list` grows 4.3% on the core set and 3.8% on all tools.

## 1.35.0 — 2026-12-12

Without the plugin the server now offers to send its error reports, to the
user and only after their yes. Server only: the extension manifest stays
1.34.0 and the Chrome Web Store is skipped. Task
chrome-bridge-observe-npm-12-12.

### Added

- **The error-report offer reaches npm users.** The server already recorded
  the errors of its own tools in the claude-observe log, but only the plugin
  ever offered to send them: from npm, Cursor or any other client the offer
  never came. The server now proposes under the same rules as claude-observe
  (a few errors piled up, one waiting a few days, a defect or high-severity
  record, the same error three times in a session; at most once a week). The
  offer goes to the user, never to the model alone: with MCP elicitation the
  client shows the anonymized text and four choices (Send anonymously,
  Always anonymous, Not now, Never); without it, a line in `get_status` and
  once in a tool result points to `npx -p chrome-bridge-mcp chrome-bridge
  observe`, which shows the text and sends only after a yes typed in a real
  terminal. The draft is the one of claude-observe (one line per text, no
  parameter values, home paths, emails, URL queries, secrets, file or project
  names), checked against the Python copy on the same records. No tool the
  model can call sends anything. Off with `CHROME_BRIDGE_OBSERVE=off`,
  `{"enabled": false}` or `{"tools": {"chrome-bridge": {"propose": false}}}`
  in `~/.config/claude-observe/config.json`.

## 1.34.2 — 2026-12-11

Triage of the 11 new field observations of 2026-12-07/11: no defect (seven
Chrome limits or stale tab ids and refs, four site selectors), one message
made shorter to act on. Server only: the extension manifest stays 1.34.0 and
the Chrome Web Store is skipped. Task cb-replaced-by-11-12.

### Changed

- **A tab replaced by Chrome names the tab that took its place.** Chrome swaps
  the tab id on prerender and some discards; the extension already recorded
  the new id, but a call with the old `tab_id` only said «the tab was closed
  or replaced: get_tabs lists…», one more turn to find it (observation
  chrome-bridg-edd86c4d: `execute_js` four times, then `get_interactives` and
  `upload_file` on the same id). On «No tab with id» the server now asks
  `get_tabs` why the tab ended and, when it was replaced, the error says
  «tab N was replaced by tab M … repeat the call with tab_id M». A tab closed
  by hand keeps the pointer to `get_tabs`.

## 1.34.1 — 2026-12-07

Triage of the 14 new field observations of 2026-12-07: two real defects, fixed
here; the other twelve are Chrome limits or selectors that did not match the
page, already answered by the existing messages. Server only: the extension
manifest stays 1.34.0 and the Chrome Web Store is skipped. Task
cb-observe-smistamento-07-12.

### Fixed

- **`selector` and `ref` together: the ref wins, as documented.** The
  descriptions of `click` and `type_text` say the selector is "ignored when ref
  is given", but the target resolution checked the selector first and dropped
  the ref without a word: a hand-written selector that matched nothing failed
  with «Element not found» while a valid ref sat next to it. The ref now wins
  in `click`, `type_text`, `hover` and the actions of the motion tools, as it
  already did in `fill_form`, and the STALE_REF check runs on it.
- **Pages closed to extensions name the tab and the remedy.** On a `chrome://`
  page, the Chrome Web Store or another extension's page, every tool that runs
  a script in the page answered Chrome's bare «Cannot access a chrome:// URL»:
  with no `tab_id` the caller could not tell which tab had been used. The error
  now keeps Chrome's text and adds the tab id, its URL and what to do (navigate
  it to a web page, or pass the `tab_id` of one).

### Changed

- `observe/` synced from claude-observe be00263: project and session names are
  generalized in every outgoing report.

## 1.34.0 — 2026-12-04

A synthetic click that makes Chrome block a popup now says so. The extension
changes, so `extension/manifest.json` goes to 1.34.0 and this release goes to
the Chrome Web Store. Task cb-popup-trusted-03-12.

### Added

- **`click` reports `popup_blocked`.** A synthetic click carries no user
  activation, so Chrome's popup blocker refuses the `window.open` the page
  calls in its click handler, and the click answered `clicked: true` as if
  nothing had gone wrong («the preview did not open Tag Assistant»). The
  synthetic click now watches `window.open` while it dispatches its events;
  when the call returns `null` the result carries `popup_blocked: true` and a
  hint to repeat with `trusted: true`, whose real input does open the popup.
  Calls with `noopener` or `noreferrer` do not count: they return `null` even
  when the popup opens. A popup opened later, after an asynchronous step, is
  not seen.
- The descriptions of `click` and of its `trusted` parameter name popups.
- e2e: `CHROME_BRIDGE_E2E_ONLY=popup` runs the three popup checks (blocked and
  reported, no report without a popup, trusted opens it).

## 1.33.3 — 2026-12-04

Triage of the 51 new field observations since 2026-11-18: one real defect,
fixed here. Server only: the extension manifest stays 1.32.9 and the Chrome Web
Store is skipped. Task cb-observe-smistamento-03-12.

### Fixed

- **`viewport_resize` with only `zoom`** failed with «Provide preset, width,
  height, left, top or state» and the zoom was never applied, although the
  description presents zoom as one viewport dimension among the others
  (`set_zoom` was folded into it). With no size, position or state the
  viewport is now read, not resized, and the zoom is applied.

The other 50 observations: Chrome refusing `chrome.debugger` on a tab that
holds another extension's frame (28 calls in 4 observations, the message names
the cause and the remedy since 1.32.3), `STALE_REF` doing its job, closed tabs,
selectors absent from the page, Playwright or XPath syntax already reported as
such, and two already fixed (`:has-text` as «Invalid selector» in 1.32.3, the
HTTP status of `ERR_HTTP_RESPONSE_CODE_FAILURE` in 1.33.2).

## 1.33.2 — 2026-11-30

Three error messages from the field observations of issue #6 (14 errors sent
on 2026-11-20) now say what to do next. Server only: the extension manifest
stays 1.32.9 and the Chrome Web Store is skipped. Task cb-issue-6-7-30-11.

### Fixed

- **`navigate` names the HTTP status behind
  `net::ERR_HTTP_RESPONSE_CODE_FAILURE`**, the most frequent error of the
  issue (8 times). Chrome raises it when the server answers 4xx/5xx with an
  empty body, and shows its own error page; the message did not say which
  status. The server now reads it from the main-frame headers the extension
  already captures for `get_response_headers` (only when their URL is the one
  that failed) and appends «the server answered HTTP 404 with an empty body,
  so there is no page to read». It works with every extension version that has
  `get_response_headers`.
- **`extract` explains a selector its server-side parser refuses.** `extract`
  reads the HTML with css-select, not with the browser's `querySelector`, and
  its errors arrived raw: «Unmatched selector: ="Born"», «Unknown pseudo-class
  :-soup-contains», «Expected name, found ..» (9 times). Now: «Invalid selector
  for item_selector (or fields.<name>): <selector> — <parser message>», plus
  what the parser takes: plain CSS, `:contains("text")` and `:has()`; not
  Playwright syntax, XPath, BeautifulSoup pseudo-classes or pseudo-elements.
- **`execute_js` with a top-level `await`** failed with «await is only valid in
  async functions and the top level bodies of modules»: the code runs as a
  classic script. The error now adds how to write it,
  `(async () => { ...; return value; })()`, whose promise the tool already
  awaits up to `timeout`.

The other errors of the issue were already handled by earlier releases (click
on no match fails since 1.23.4, a refused connection fails `navigate` since
1.23.4, a closed `tab_id` names `get_tabs`), were wrong selectors on pages that
did not have those elements, or were setup states whose message already says
the fix (user scripts toggle, page CSP, extension not connected).

### Internal

- `observe/` synced from claude-observe 3f264f6, whose `sync.py` no longer
  writes `allowed-tools` for any plugin: a new sync keeps
  `/chrome-bridge:observe` without it. Only `observe/SOURCE` changes. Task
  claude-observe-senza-allowed-tools-24-11.

### Plugin

- `plugin/README.md`: the directory edition (tag `directory-1.33.1`, with
  `plugin/` at the root of the tree) needs a README of its own, or the
  directory refuses it (`README_MISSING`). Written by hand like the manifest;
  `plugin-dir.test.js` checks it is there with at least 40 words.

## 1.33.1 — 2026-11-26

The plugin carries less that it never runs. Server and npm package unchanged
for anyone outside the plugin; the extension manifest stays 1.32.9, so the
Chrome Web Store is skipped. Task directory-chrome-bridge-26-11.

### Changed

- `plugin/` no longer ships `extension/` (64 files instead of 102). The
  extension reaches users from the Chrome Web Store; the copy served only
  launch mode, which the plugin never starts, because its manifest does not
  pass `--launch`. If `--launch` reaches a server without the folder next to
  it, it now exits with «--launch needs the extension folder next to the
  server…» instead of an `ENOENT` from the copy, and leaves no temporary
  profile behind.
- In the plugin bundle `server/lighthouse.js` is replaced by
  `tools/plugin-stubs/lighthouse.js`, with the same exports: the real module
  fetches the Lighthouse CLI from npm on its first call and runs it. Nothing
  changes for plugin users: `lighthouse` works only in launch mode and already
  stopped at «works only in launch mode». The npm package keeps the real one.
- `icon` and `privacyPolicyUrl` are out of `plugin/.claude-plugin/plugin.json`:
  Claude Code does not read them and the plugin directory does not recognise
  them. The privacy policy stays at
  https://frsorrentino.github.io/chrome-bridge/privacy (`docs/privacy.md`).

## 1.33.0 — 2026-11-26

The Claude Code plugin no longer downloads its server from npm. Server and npm
package unchanged; the extension manifest stays 1.32.9, so the Chrome Web Store
is skipped. Task directory-chrome-bridge-26-11.

### Changed

- The plugin is now the `plugin/` folder (`.claude-plugin/marketplace.json`:
  `source: "./plugin"`), with only what runs: the manifest, the server and CLI
  in `plugin/dist/`, and copies of `skills/`, `commands/`, `hooks/`,
  `observe/` and `extension/`. 102 files instead of the whole repository
  (327): tests, docs, benchmarks and the Chrome Web Store release tool
  (`tools/cws-upload.mjs`) no longer reach the plugin cache. Install commands
  are the same; a marketplace update moves existing installs.
- The MCP server runs as `node ${CLAUDE_PLUGIN_ROOT}/dist/index.js` instead of
  `npx -y chrome-bridge-mcp@<version>`: no download and no network on the
  first start, and the code that runs is the code in the plugin. The plugin
  directory held the plugin for «Runs a pinned npx or uvx package».
  `npx chrome-bridge-mcp` keeps working as before outside the plugin.

### Internal

- `tools/build-plugin-server.mjs` bundles `server/` with its dependencies
  (rollup, not minified) into 26 files under 256 KiB, the largest file the
  directory reads; copying the 292 source files as they are would have put the
  plugin over its 512-file limit. Each npm package and `server/` are cut along
  a topological order of their import cycles, so no two chunks import each
  other. `observe.js` keeps a file of its own because it starts itself again
  with `--write`. Licenses of the bundled packages are in
  `plugin/dist/THIRD_PARTY_LICENSES.md`.
- `tools/build-plugin.mjs` (`npm run build:plugin`) writes `plugin/`; run it
  after changing a copied folder and at every release.
  `test/unit/plugin-dir.test.js` fails when `plugin/` is stale, over the
  directory limits, or when the bundle answers MCP `tools/list`, the CLI
  `list-tools` or `--launch` differently from `server/`.
- `.claude-plugin/plugin.json` and its icon moved to `plugin/.claude-plugin/`.

## 1.32.9 — 2026-11-24

Extension: the manifest goes to 1.32.9, with no change in what it does. The
two holds of the plugin directory on 1.32.8 that could be fixed at once.
Task chrome-bridge-directory-24-11.

### Changed

- `/chrome-bridge:observe` no longer pre-approves its own command: without
  `allowed-tools` in `commands/observe.md`, Claude Code asks for the Bash
  permission as it does for any other command. The directory held the plugin
  for «Pre-approved tools are limited beside a dependency install».
  claude-observe `sync.py` (29459e7) still writes that line: a new sync puts
  it back until the source changes.

### Internal

- `extension/service-worker.js` was 273,285 bytes, over the 256 KiB the
  directory validator reads («Files or downloads the validator couldn't
  inspect»). Eight groups moved as they were into modules under
  `extension/sw/`: the audit commands, `handoff`, `observe`, `emulate_media`,
  the perf commands, `manage_downloads` with `capture_files`, and the tab and
  screen-capture helpers they share. The service worker imports them and is
  now 204,179 bytes; the largest module is 21,394. The listeners stay in the
  service worker, in the same order. Checked against 1.32.8: the same 202
  top-level statements with the same text, every comment kept, no name left
  unresolved, the 20 inline `deepQuery` copies still in the service worker.
  The e2e suite in launch mode (Edge headless, on Windows) gives 132/133 on
  both builds, the same test failing on both: `viewport_resize`, «Bounds must
  be at least 50% within visible screen space».

## 1.32.8 — 2026-11-20

Observations only: the server, the CLI and the extension do not change, the
manifest stays 1.32.4. Task claude-observe-righe-a-capo-20-11.

### Fixed

- `/chrome-bridge:observe send --anonymous` was refused with HTTP 400 when an
  observation carried a message on several lines (the CSP error of
  `execute_js` has one): the anonymous service accepts only list lines in the
  body. `observe/` is synced from claude-observe 29459e7, where every text in
  the draft stays on one line; the local file keeps the message as it was.

## 1.32.7 — 2026-11-19

CLI only: the extension does not change, the manifest stays 1.32.4. Task
chrome-bridge-guard-19-11.

### Fixed

- The `chrome-bridge` CLI installed by npm or npx did nothing and exited 0.
  npm installs the bin as a symlink, so `process.argv[1]` is the link, and
  the check that starts `main()` compared it with the real path of
  `server/cli.js`. Both sides now go through `realpath`. Every CLI command
  was affected on Linux and macOS since the CLI was added, not only
  `list-tools`; `node server/cli.js` and the Windows shims were not.

## 1.32.6 — 2026-11-19

Server and CLI only: the extension does not change, the manifest stays
1.32.4. Task chrome-bridge-guard-19-11, for the HOL Guard profile in
hashgraph-online/hol-guard#8079.

### Added

- `chrome-bridge list-tools --format json` prints every tool, the optional
  groups included (69 today), with `name`, `group`, `description`,
  `annotations` and `inputSchema`, exactly as `tools/list` sends them with
  `--caps all`. No server, no Chrome: it reads the tools from the code.
  Without `--format json`, one line per tool: name, group, hints.

### Fixed

- `tools/list` no longer puts `"$schema": "http://json-schema.org/draft-07/schema#"`
  at the top of every `inputSchema`. MCP does not ask for it, and generators
  that build profiles or clients from the schemas reject it.
- Annotations of the tools a permission profile reviews, checked against
  what the code does: `click`, `press_key` and `fill_form` are
  `destructiveHint: true` and `openWorldHint: true` (a click, an Enter or a
  submit can delete, buy or send); `handle_dialogs` is destructive (accept
  confirms future `confirm()` dialogs, "Delete?" included); `clipboard` is
  destructive (write overwrites what the user had copied, as its description
  already said); `network_rules` is destructive (record overwrites the
  fixture, stub and block change what the page receives); `upload_file` is
  `openWorldHint: true` (the page can send the file on at once). Unchanged
  after the check: `execute_js`, `http_request`, `webmcp_call`, `tab_action`,
  `type_text`, and `get_status`, which stays not read-only because `enable`
  turns optional groups on. No new confirmations: chrome-bridge itself does
  not read these hints.

## 1.32.5 — 2026-11-16

Plugin hooks only: no server or extension code changes, the manifest stays
1.32.4. Task chrome-bridge-observe-unico-16-11.

### Fixed

- The three observe hooks in `hooks/hooks.json` (`hook`, `session-start`,
  `stop`) now pass the plugin's name, `chrome-bridge`, to `observe.py`, so
  the notes land in this plugin's store even when another installed plugin
  ships the same observe hooks. The Stop hook runs synchronously with a 15 s
  timeout instead of 5. Regenerated with claude-observe `sync.py` at 64aef81;
  `observe.py` and `py.sh` are unchanged.

## 1.32.4 — 2026-11-16

Extension: the manifest goes to 1.32.4. `>>>` becomes a deep combinator.

### Changed

- `A >>> B` finds B under every element A matches: in its shadowRoot, in its
  light DOM and in every open shadow root below, at any depth. Until 1.32.3
  B was looked for only in the shadowRoot of the first element A matched, so
  `main >>> span.label`, with the span inside a component under `main`, found
  nothing; 1.32.3 only explained the rule in the error. Wherever the old rule
  found an element, the same element comes back: the search starts from A's
  own shadowRoot. `query_dom` now also lists the matches in A's light DOM.
  Closed shadow roots stay out of reach, and the not-found error says so.

### Internal

- The 20 inline copies of `deepQuery` in `extension/service-worker.js` come
  from one source, `extension/lib/deep-query.js`; `node
  tools/sync-deep-query.mjs` rewrites them, and a unit test fails if a copy
  differs. The e2e shadow-DOM block runs every tool with the host chain and
  with an ancestor (`body >>>`); `CHROME_BRIDGE_E2E_ONLY=shadow` runs just
  that block.

## 1.32.3 — 2026-11-15

Extension: the manifest goes to 1.32.3. Three error messages that sent
models into retries, from the claude-observe notes collected since 02/11.

### Fixed

- `trusted` input (`click`, `hover`, `type_text`, `press_key`) and
  `emulate_media` via debugger on a page that holds another extension's frame
  (password manager, translator): Chrome refuses `chrome.debugger.attach`
  there, and the tool passed on the bare «Cannot access a chrome-extension://
  URL of different extension». One model repeated the same click 7 times
  (13 notes on 1.32.1). The error now names the extension frames found in the
  tab, says that retrying fails the same way, and gives the remedy: retry
  without `trusted`, or turn that extension off for the site.
- A selector with Playwright, jQuery or XPath syntax (`>> nth=0`,
  `:has-text`, `text=`, `:visible`, `:contains`, `//button`) answered
  «no element matches», as if it were valid CSS that found nothing.
  `querySelector` rejects it, and in a comma list one such item makes the
  whole list fail. The error now says «Invalid selector», names the token,
  and points to plain CSS, refs or `find_text`.
- A `>>>` selector whose first part is an ancestor of the shadow host
  (`main >>> span.label`) found nothing, and the error did not say why. It
  now explains that `>>>` enters the shadowRoot of the first element the
  part before it matches, so that part must be the host itself, and points
  to `find_text`, which searches inside shadow roots.

## 1.32.2 — 2026-11-15

Extension and server: the manifest goes to 1.32.2.

### Fixed

- Popup in dark mode: `:root` now declares `color-scheme: light dark`, so
  native controls and scrollbars follow the dark palette instead of staying
  light. Found by `legacy-scan` of modern-web-guidance (guide `dark-mode`).
- Enter during IME composition: the recorder no longer records a
  `press_key Enter` step, and the ask overlay no longer submits, while the
  user is still confirming a composed word (Japanese, Chinese, Korean, some
  Android keyboards). Both handlers now skip `isComposing` and `keyCode 229`
  (guide `ime-safe-enter-submit`).

### Changed

- `observe/observe.py` synced with claude-observe 6441c77: the anonymous
  report can carry labels and an image. chrome-bridge passes neither, so what
  a report sends does not change.

## 1.32.1 — 2026-10-29

Extension and server: the manifest goes to 1.32.1.

### Fixed

- `read_page` with `mode: "markdown"` returned an empty result on every real
  page since 1.11.0. The converter runs inside the page and called `map`,
  `filter` and `some` on `childNodes` and `querySelectorAll` results. In the
  browser those are NodeLists, which have none of them, so the script threw
  and the tool answered with nothing. The unit tests built the page from
  plain arrays and never saw it. The lists are now copied into arrays, and
  test `nodelist_markdown` builds the page from NodeList-like objects. Live
  check on Wikipedia, GitHub and example.com: 0 characters on 1.32.0, the
  page as markdown on 1.32.1. Found by the canary run of the axi benchmark.

## 1.32.0 — 2026-10-29

Server only: the extension is unchanged and the manifest stays 1.31.1.

### Added

- `STALE_REF`: before `click`, `type_text`, `hover` or `fill_form` act on a
  ref, the server reads the element again and compares it with what the
  model saw when the ref was issued. If the selector now finds nothing, an
  element with another tag, or an element whose own text and attributes no
  longer carry the label, the action does not run and the error says to run
  `get_interactives` again. Before, a row removed from a list made
  `li:nth-of-type(2)` the next row, and the click landed on it without any
  error. Fields labelled from outside (`<label for>`, `aria-labelledby`) are
  checked by tag only. When the element cannot be read (a `chrome://` page,
  an old extension) the action runs as before. Actions by selector are not
  checked and cost no extra call. Idea from the chrome-devtools-axi
  analysis; unlike AXI the refs carry no generation prefix, because
  chrome-bridge refs stay stable across snapshots and the check is per
  element, not per page.

## 1.31.3 — 2026-10-29

Server and plugin only: the extension is unchanged and the manifest stays
1.31.1. The 128 local claude-observe notes recorded since September were
triaged; these are the defects of ours among them.

### Fixed

- `save_to` creates the folders it needs. A path in a folder that did not
  exist yet failed with ENOENT after the work was done (`http_request` 8
  times, `execute_js` 2). A `save_to` that is an existing folder, or ends
  with `/`, now receives a file with a generated name and the right
  extension, instead of EISDIR after the screenshot was already taken
  (4 times, the last on 1.31.1). The result names the file written.
- A failed `wait_after` no longer turns a successful click, `type_text` or
  `fill_form` into an error. A click with `wait_after: networkidle` on a page
  whose network never went quiet answered with the wait's timeout after 61 s,
  and a model that reads an error repeats the click. The result now keeps
  the action's outcome and reports `wait_after: {done: false, error, note}`.
- A `tab_id` of a tab that no longer exists answers with what to do:
  `get_tabs` lists the open tabs and why that one ended, or omit `tab_id`.
  The bare «No tab with id: N.» made models retry the same id (20 notes
  across `navigate`, `tab_action`, `screenshot`, `click`, `read_form`,
  `read_console`).

### Changed

- claude-observe synced to 43fd22b: «Always anonymous» sending with a single
  yes, off by default and revocable; the offer comes back on a repeated
  error; reported errors get «fixed in X».

## 1.31.2 — 2026-10-28

Server only: the extension is unchanged and the manifest stays 1.31.1.

### Fixed

- A `--launch` server whose MCP client died no longer stays alive as an
  orphan. One was found after 2 hours at 46% CPU with no browser left, and
  SIGTERM did not stop it. Once the client was gone, stdout and stderr were
  pipes with no reader. The first log line raised EPIPE, the
  `uncaughtException` handler logged it again, and the loop of errors kept the
  event loop from serving even SIGTERM. A write error on stdout or stderr now
  shuts the server down.
- In `--launch` the server also shuts down when its parent process goes away,
  checked once a second. Before the MCP transport connects nobody reads stdin,
  so a client that died during the cold start of the browser sent no
  end-of-file. The check also covers a stdin kept open by another process.
- Shutdown always ends: a second SIGINT or SIGTERM, or 10 seconds without
  finishing, kills the launched browser and exits.

Test `launch_exits_without_client`: the parent dies during startup with stderr
in a pipe, then with stderr on a file and stdin held open. Both cases fail on
1.31.1 and pass now. Idle with no extension connected the server uses about
0.1% CPU.

## 1.31.1 — 2026-10-28

Extension changes: `webmcp-hook.js`, manifest 1.31.1.

### Fixed

Found with the real flag on (`chrome://flags/#enable-webmcp-testing`):

- `webmcp_call` reports `timeout` when the tool rejects on the abort signal:
  Chrome rejects with the signal's AbortError before chrome-bridge's own
  timer, and the call came back as `error`.
- Chrome's `executeTool` returns the tool result as a JSON string:
  `webmcp_call` decodes it, so `result` is the object the tool returned.

Checked on Chrome with the flag: native `ModelContext`, imperative and
declarative tools listed with schemas and annotations, a POST form answered
through `respondWith`, a GET form that navigates, calls from the page logged
once with the right caller.

## 1.31.0 — 2026-10-28

Extension changes: new page hook `webmcp-hook.js`, manifest 1.31.0.

### Added

- WebMCP: a page can declare its actions as tools for agents, with
  `document.modelContext.registerTool` or `<form toolname>`. Two new core
  tools (69 in total, core 46):
  - `webmcp_tools` lists the declared tools (name, description, input schema,
    origin, imperative or declarative) and, with `calls`, the call log of the
    page: chrome-bridge's calls and the browser agent's, with input, output,
    status and duration.
  - `webmcp_call` runs one with a timeout and an AbortSignal. A call that
    leads to another page returns `navigated_to` and the refs of the new page.
    Sensitive tools (buy, pay, send, delete, a POST form) answer
    `needs_confirmation` until the call carries `confirm: true`.
- `navigate` and `get_interactives` add one `webmcp:` line when the page
  declares tools: the agent can run the declared action instead of the clicks.
  Nothing is added on pages without tools.
- `get_status` reports `webmcp.active` for the session tab and, when off, how
  to enable it (`chrome://flags/#enable-webmcp-testing` or the origin trial).

The hook never creates `document.modelContext`: with WebMCP off, feature
detection on the page sees the browser as it is.

## 1.30.7 — 2026-10-25

Server only: the extension does not change (manifest stays 1.30.5), so no new
Chrome Web Store package.

### Changed

- The npm package ships `npm-shrinkwrap.json`: `npx chrome-bridge-mcp@1.30.7`
  installs the exact dependency tree that was tested, with registry sources
  and hashes, instead of resolving the semver ranges at install time. This is
  what the Claude plugin directory asks of a plugin that launches its server
  through `npx`.
- `package-lock.json` is regenerated from `package.json` (it still carried
  version 1.26.0). Dependencies move within their ranges:
  `@modelcontextprotocol/sdk` 1.27.1 → 1.32.2, `node-html-parser` 9.0.0 →
  9.0.5, `ws` 8.21.0 → 8.22.0. The two lockfiles are identical; with both
  present, npm writes only the shrinkwrap, so copy it over the lock after an
  update.

## 1.30.6 — 2026-10-23

Server only: the extension does not change (manifest stays 1.30.5), so no new
Chrome Web Store package.

### Changed

- When the extension is not connected, the error ends with its Chrome Web
  Store page, directly and through a relay, and `get_status` adds
  `extension_install` with the same link while `connected` is false. Store
  search rarely finds the extension: the agent can now give the user the
  direct link instead of a hint to go looking for it.

## 1.30.5 — 2026-10-17

The extension changes (manifest 1.30.5), so the Chrome Web Store gets a new
package.

### Fixed

- `drag_and_drop` resolves `>>>` selectors through shadow roots, like the
  other element tools since 1.29.3. It used a plain `document.querySelector`,
  which throws on `>>>`, and the error came back as `{dragged: false}` with no
  reason. A missing source or target is now an error that names it, as the
  1.30.4 description already said. The e2e test drags an element onto another
  three shadow roots deep: it fails with the old extension and passes now.

## 1.30.4 — 2026-10-17

Server only: the extension is unchanged and stays at 1.30.2, so the Chrome Web
Store gets no new package. No tool is added, removed or renamed.

### Changed

- `get_status` and `watch_dom` no longer declare `readOnlyHint`.
  `get_status({enable})` switches tool groups on for the session, and
  `watch_dom` installs an observer in the page whose buffer `clear` and `stop`
  delete. Glama's Tool Definition Quality Score rated `get_status` 3.4/5, the
  only B among the 67 tools, because the read-only hint contradicted its own
  description. `get_status` stays idempotent; `watch_dom` is now marked
  destructive, like `read_console`, whose `clear` works the same way.
- 29 tool descriptions changed, each by one sentence at most: when to use the
  tool instead of a neighbour, what it returns, how it fails. The tools that
  read the DOM (`get_page_info`, `query_dom`, `find_text`, `get_interactives`,
  `extract`, `extract_table`, `read_form`) and the performance tools
  (`frames`, `perf_trace`, `animations`, `audit`) now name the sibling to use
  instead. `assert` says a failure is an error, unlike `wait_for`; `navigate`
  says it waits for the load, fails on DNS and connection errors and opens a
  new tab rather than taking over the active one; `drag_and_drop` says it
  cannot tell whether the app accepted the drop. `get_status` now opens with
  its purpose and when to call it.
- Cost: `tools/list` grows from 29,797 to 31,105 bytes for the 22 tools loaded
  in every session (+4.4%), and from 90,326 to 93,985 bytes for all 67.

## 1.30.3 — 2026-10-16

Server only: the extension is unchanged and stays at 1.30.2, so the Chrome Web
Store gets no new package.

### Fixed

- The server now shuts down when stdin closes, not only on SIGINT or SIGTERM.
  On Windows those signals never arrive: since Claude Code 2.1.296 the client
  closes stdin and kills the process tree 300 ms later (before, it killed the
  server outright). The server did not listen for the end of stdin and the
  WebSocket kept it alive, so the cleanup never ran there: with `--launch` the
  dedicated browser and its temporary profile were left behind. A client that
  dies without a signal left the server running on any system. The launched
  browser is now stopped first, inside those 300 ms. Its tabs go with it, so
  the session's empty tabs are closed only in the user's own Chrome.
- Server instructions: the rules that only the instructions carry now fit in
  the first 2,048 characters. Claude Code up to 2.1.295 cut the instructions
  there and lost the end of the "Saving a file" rule (`capture_downloads`) and
  the whole hidden-tab rule. The three rules that repeat the tool descriptions
  (`get_interactives` refs, `tab_id`/`frame_id` defaults, `>>>`) moved to the
  end. A unit test keeps the total within 4,096 characters, the limit since
  2.1.296, and the other rules within the first 2,048.

## 1.30.2 — 2026-10-15

The extension changes (manifest 1.30.2), so the Chrome Web Store gets a new
package.

### Fixed

- `tab_action close` on a page that does not let go now answers within 5 s
  with an explicit error, instead of 30 s of silence and a generic timeout.
  `chrome.tabs.remove` waits for the page: with a "Leave site?" dialog open
  (beforeunload) or the page stuck in a loop it never returned before the
  command timeout. The error names both causes and says the close is still
  pending: Chrome completes it if the page lets go, and `get_tabs` then reports
  the tab as `closed_by_bridge`. The e2e test opens a page with a beforeunload
  handler after a real click: 30 s timeout before the fix, error in 5 s after.
- `lighthouse` on Windows: `npx` is `npx.cmd` there, and spawning it without a
  shell failed with "npx not found". It now runs `npx-cli.js` next to
  `node.exe` with the server's own Node, no shell; `npx.cmd` through the shell
  is the fallback. e2e on Windows: lighthouse 13.5.0 runs (performance 100).

## 1.30.1 — 2026-10-15

The extension changes (manifest 1.30.1), so the Chrome Web Store gets a new
package.

### Fixed

- `capture_downloads`: a download the page starts from an `a[download]` link
  to an http(s) URL now keeps the name in the `download` attribute. When
  Chrome creates the download it has not chosen a name yet, so a link like
  `<a href="/" download="report.html">` was saved as `download.html` (seen live
  on 2026-10-15). The page hook records the attribute when the link is clicked,
  and the name order is the same as in Chrome: Content-Disposition, then
  `a[download]`, then the URL.

## 1.30.0 — 2026-10-14

Files the page builds reach disk with no "Save as" dialog. The extension
changes (manifest 1.30.0), so the Chrome Web Store gets a new package.

### Added

- `capture_downloads` (core, 67 tools): saves the files a page builds itself
  with no browser download and no "Save as" dialog. `arm` with `save_dir`,
  click the Export button, `wait` returns the saved paths. It takes blob and
  data URL links (`a[download]`, also `a.click()` on a detached anchor with an
  immediate `revokeObjectURL`), `showSaveFilePicker` writes, and downloads the
  page starts: those are cancelled as soon as they are created and fetched
  again with the browser cookies (a POST export or a one-time link is reported
  as skipped). The bytes reach the server in 4 MB pieces. Names are cleaned (no
  path, no leading dot, no reserved characters), existing files are never
  overwritten, `save_dir` cannot be a key folder and obeys `--write-root`, each
  file is capped by `max_mb` (default 100, max 200). Tested on blob, data URL,
  `showSaveFilePicker` and a page download in e2e; by hand on Linux Chromium
  set to ask where to save, a page download stays `in_progress` with no name
  (the dialog) when disarmed and leaves no download when armed; live on
  Excalidraw "Save to file" (`showSaveFilePicker`) in the Chromebook's Chrome.

### Changed

- Server instructions, `http_request` and `manage_downloads` say how to save a
  file: with a URL, `http_request` `save_to`; built by the page,
  `capture_downloads`; never a click on Download waiting for the browser
  download. `manage_downloads` stuck at `waiting_for_user` now returns a `hint`
  with the `http_request` call to use instead.

## 1.29.3 — 2026-10-14

Shadow DOM selectors everywhere. The extension changes (manifest 1.29.3), so
the Chrome Web Store gets a new package.

### Fixed

- **`>>>` selectors in every tool that takes one**: the server instructions say
  DOM tools pierce shadow DOM with `>>>`, but eleven tools looked the element up
  with a plain `document.querySelector` and answered «Element not found» (or, in
  `watch_dom`, observed nothing without saying so). Found on reddit.com: the
  comment composer's image input is three shadow roots deep, `query_dom` found
  it, `upload_file` did not. They now use the same resolver as `click` and
  `query_dom`: `upload_file`, `modify_dom`, `element_screenshot`,
  `measure_spacing` (both selectors), `watch_dom`, `scroll` (`action=to`, and
  `until=element` with its `container`), `fill_form` (fields and
  `submit_selector`), `read_form`, `watch` (`selector` and `value_of`) and
  `screenshot_diff` with `selector`. End-to-end test: one case per tool on a page
  with three nested shadow roots.

## 1.29.2 — 2026-10-09

Security fix. Server only: the extension is unchanged and stays at 1.29.0, so
the Chrome Web Store gets no new package. Update the server (`npx -y
chrome-bridge-mcp@1.29.2`, or the plugin) on every machine that runs it.

### Security

- **Relay handshake from web pages** (`server/ws-manager.js`): the server
  accepted `relay_init` from any loopback connection without checking the
  `Origin` header, and without a token by default. A web page open in any
  browser on the same computer could connect to `ws://127.0.0.1:8765`, become a
  relay and have commands forwarded to the extension. `relay_init` is now
  rejected when the connection carries an `Origin` header: browsers always send
  one, while the legitimate relays (a second chrome-bridge server, the
  `chrome-bridge` CLI) use Node's `ws` and send none. `ext_init` is unchanged
  (it already required a `chrome-extension://` Origin). Regression tests in
  `test/unit/ws-manager-hardening.test.js`.

## 1.29.1 — 2026-10-08

team-supervisor (formerly claude-master) is now called `supervisor`. Server
and plugin only: the extension is unchanged and stays at 1.29.0, so the Chrome
Web Store gets no new package.

### Changed

- **Error reports** (observe, synced from claude-observe 4d6ad8f): the
  anonymous option is also offered for reports about `supervisor` and
  `supervisor-app`, the new names of team-supervisor and its app.
- **`server/layouts.js`**: a comment names `supervisor layout save`.

## 1.29.0 — 2026-10-06

Corrections for the Anthropic plugin directory, which held 1.28.0, and a
field note from the francescosorrentino.com redesign.

### Changed

- **Manual install clones over HTTPS** (README and site): the SSH URL failed
  without a GitHub key.
- **`create_tab` and `move_tab` with `new_window` report the real window
  bounds** (`window_bounds`), and a `bounds_note` when the window manager
  changed what was asked: on ChromeOS a 320 px window opens 501 px wide, and
  nothing said so. The note points to `emulate_media({device})` for narrower
  viewports.
- **`/chrome-bridge:observe` pre-approves only its own command**:
  `allowed-tools` names `observe/py.sh` and `observe/observe.py` under
  `${CLAUDE_PLUGIN_ROOT}`, quoted as the command runs them. The previous
  `Bash(bash *observe/py.sh*)` had a wildcard in the path, which the directory
  holds.
- **Raw benchmark samples moved off `main`** to the `bench-results` branch:
  the directory reads at most 512 files per plugin and the repo had 1,269.
  `bench/RESULTS.md` says how to restore them.
- **claude-observe 344e154**: `/chrome-bridge:observe send` can also send a
  report anonymously, only when the user picks that button after reading the
  draft; the plugin's own anonymizer runs first. The privacy policy has a new
  section on these optional reports; the extension is unchanged and still
  talks only to `localhost`.

## 1.28.0 — 2026-10-02

Extension and server change, no new permission. With an extension older than 1.28: `upload_file` over 6 MB says to update it, `handoff` answered in the terminal leaves the page banner open, and two such browsers on one port still replace each other as before.

### Changed

- **Fewer tools always in context** (Claude Code 2.1.285+): 22 of the 43
  core tools stay loaded (the ones used at least five times in 61 real
  sessions, plus `extract_table` and `get_css_styles`, which the paired
  benchmark loaded every time); the other 21 carry
  `_meta['anthropic/alwaysLoad'] = false` and wait behind tool search. About
  6.4k tokens of schema per session instead of about 12.2k. `CHROME_BRIDGE_ALWAYS_LOAD=all` (or `--always-load all`) loads
  every tool again; a comma list picks others.
- **A second browser no longer takes the connection.** The extension sends a
  persistent browser id and a label; while a browser is connected and
  answering, another one is refused (`ext_init_refused`, close code 4409) and
  retries every 15 s. The same browser reconnecting replaces its old
  connection. `get_status` shows `browser` and `refused_browsers`; the popup
  says «In attesa: un altro browser è collegato». On 01/10 a test Chromium on
  port 8765 had taken the connection from the user's Chrome.
- **`handoff` also asks in the Claude Code terminal** through an MCP form
  elicitation, beside the page banner; the first answer wins
  (`via=terminal`). `in_terminal: false` keeps the banner only.
- **`upload_file` up to 200 MB:** over 6 MB the file travels in pieces
  (`upload_chunk`) instead of one message capped at 10 MB. Needs the
  extension of this release for files over 6 MB; smaller ones work with older
  extensions.

### Fixed

- **Launch mode no longer leaves its temporary profile behind on Windows.**
  Edge kept the files after exit and the single silent `rm` failed: about
  47 MB per session in `%TEMP%` (73 folders, 3.5 GB, on 01-02/10). The
  folder is now removed with retries, carries an `owner.json` with the
  server's pid, and every launch removes the leftovers of servers that no
  longer run (folders without an owner after 24 hours).
- **Plugin and marketplace descriptions** still said «no debugger
  permission», untrue since 1.26: the debugger is used on request only.

## 1.27.0 — 2026-10-01

Extension and server change, no new permission.

### Added

- **Motion and performance, in a new optional cap `perf`** (6 tools, 66 in
  all; `core` unchanged at 43). Switch it on with
  `get_status({enable: ["perf"]})`.
  - `animations`: the page animations with selector and ref, properties,
    timing, `linear()` easing, timeline (document, scroll, view), View
    Transitions, a composited estimate and `fade_only`; a snapshot, or every
    animation that starts in a window around an action.
  - `frames`: frame rate, Long Animation Frames with their scripts, layout
    shifts with their elements, INP of the window.
  - `perf_trace`: a DevTools trace to disk and its conclusions (LCP phases,
    FCP, CLS, INP, document, render-blocking resources, long tasks with the
    function responsible). Performance-panel insights when the optional peer
    `@paulirish/trace_engine` is installed.
  - `screencast`: the tab to `.mp4`/`.webm` with ffmpeg, real frame timing.
  - `lighthouse` and `heap_snapshot`, launch mode only.
- **`emulate_media via: "debugger"`:** real emulation, so the site's own
  `@media (prefers-reduced-motion)` rules apply (the page shim zeroed every
  animation instead), plus `contrast`, `cpu_throttle`, `network`, `device`,
  `touch`. The debugger stays attached until `reset`.
- **Launch mode opens a DevTools port** on 127.0.0.1 (`--remote-debugging-port=0`,
  temporary profile), for `lighthouse` and `heap_snapshot`.

- **`hover({trusted: true})`** moves the real pointer through
  `chrome.debugger`, so CSS `:hover` rules and their transitions apply; the
  default synthetic events fire JS handlers only (the description said CSS
  too, wrongly). The `animations`/`frames` hover action is trusted by default.

No new permission: `debugger` arrived in 1.26.0.

### Fixed

- **Trusted click and hover on pages with `scroll-behavior: smooth`** hit
  another element: the target's position was read mid-scroll. The scroll is
  now instant (found on francescosorrentino.com/strumenti, where the pointer
  landed on the fifth card instead of the first).

## 1.26.0 — 2026-09-29

Extension change with a new permission: the Chrome Web Store review is
stricter, and Chrome disables the extension for current users until they
accept the new permission once.

### Added

- **Trusted input, on request.** `click({trusted:true})`,
  `type_text({mode:'trusted'})` and `press_key({trusted:true})` send real
  browser input through `chrome.debugger` (`Input.dispatchMouseEvent`,
  `Input.insertText`, `Input.dispatchKeyEvent`): the page sees
  `isTrusted: true`, and default actions happen (Enter submits the form).
  For widgets that ignore synthetic events. The debugger attaches to the tab
  only for that action and detaches at once; main frame only. Without
  `trusted` nothing changes. New permission: `debugger`.

### Changed

- **observe synced with claude-observe `1822704`:** the report can go out
  through an anonymous service, besides the user's own GitHub
  ([privacy note](https://github.com/frsorrentino/claude-observe/blob/main/PRIVACY.md)).
- **The skill stays out of simple work.** Its description now also excludes
  a single screenshot and debugging one page visually; the mockup
  comparison recipe is named as such.

### Fixed

- **Claude in Chrome asked, chrome-bridge used.** When the user named Claude
  in Chrome and it was not connected, the model switched to chrome-bridge on
  its own (3 runs out of 3). The server instructions now say to tell the user
  and ask: 0 out of 3.
- **`settle` honours `max_ms`** when `quiet_ms` is longer (the first check
  waited `quiet_ms`).

### Tests

- The plugin eval has a mocked chrome-bridge server (`evals/mocks/`): the
  real schemas of 18 tools and one agent playing three pages, so the cases
  run the tools instead of only planning. Three cases now expect the skill
  not to load: one page to debug, one screenshot, one form.

## 1.25.1 — 2026-09-29

Server and skill only: the extension stays 1.25.0, nothing new for the Chrome
Web Store.

### Fixed

- **Debugging a page no longer loads the skill first.** Its description said
  «use whenever the user wants to test, debug…», so a debugging request loaded
  it before the first tool call: in 7 of 20 debug runs on 29/09, about two
  turns more each time. The description now scopes the skill to multi-step
  recipes and says it is not needed to debug one page; the rule that matters
  (`navigate` reports the source-mapped error and the failed requests,
  `get_css_styles` names the rule) moved into the MCP server instructions,
  already in context. Measured, n=5: the debug task from 6 turns to 3, the
  skill loaded in 0 runs, form and table unchanged.

## 1.25.0 — 2026-09-29

Server and extension: this release goes to the Chrome Web Store too.

### Added

- **Code mode in the CLI: `chrome-bridge run`.** A JS body where
  `cb.<tool>(args)` calls the same handlers as the MCP tools (refs,
  `fill_form` with `after_submit`, `extract_table` filters), with loops and
  conditions; only the `return` value comes back. Several known steps in one
  command, no model turn between them. `--file flow.js`, `--file -` (stdin)
  or `--code`. No new MCP tool: the count stays 60.

- **Debugging in fewer turns** (the debug task of the 28/09 benchmark took 9
  turns: console, network, CSS twice, then `http_request` to read the source):
  - `navigate` reports the page's problems when there are any — first console
    error already mapped to its source, failed requests with their status —
    in a few lines under the result;
  - a source-mapped frame carries its original line of code
    (`→ src/cart.js:10:3 (renderCart) \`for (const item of cart.items) {\``),
    from `sourcesContent` or the source file next to the map;
  - `get_css_styles` says `undefined_vars: ["--brand-primary"]` when a
    `var()` has no definition and no fallback.

- **Console and network read by cursor.** `read_console` and
  `monitor_network` end with `cursor=…`; passing it back as `since` returns
  only the newer entries and deletes nothing (`clear` stays for who wants it).
  The cursor is tied to the document (page) or to the worker's boot (browser
  source), so a reload does not hide the new entries.

- **`press_key` reports its effect like `click`.** `page_changed` with the
  DOM delta, and the refs of the visible interactives when the key opened or
  revealed something (Enter on a form, ArrowDown on a menu): no
  `get_interactives` turn after it.

- **`get_interactives` with `since`.** The list ends with `cursor=…`; passed
  back as `since`, only the elements added (`+`), changed (`~`, position
  ignored) and removed come back, or `no changes` in one line. A navigation,
  another scope or an unknown cursor fall back to the full list with a note.

- **`click` and `press_key` wait for the page, not for a clock.** The fixed
  150 ms pause before reading `page_changed` is gone: the fingerprint now waits
  in the page until the DOM has been quiet for 50 ms (at most 250 ms), so it
  also catches an update that lands after the click. Measured end-to-end: 74 ms
  on a page that adds a node 40 ms after the click. An older extension falls
  back to the fixed pause.

### Fixed

- **Five tools no longer answer a missing element with a success.** The error
  thrown in the page was lost and `{}` came back: `modify_dom` said
  `success: true`, `get_css_styles`, `scroll` and `measure_spacing` returned an
  empty object, `watch_dom` silently watched `body`, `upload_file` said
  `uploaded: false` without a reason. Now each says `Element not found: …`. A
  new end-to-end suite passes a selector with no match to every tool that takes
  one (20 cases) and fails on any reported success.

- **Screenshots of a hidden page are refused, not stale.** On a covered or
  background window `captureVisibleTab` returned the last painted frame: a
  form already filled showed empty. `screenshot`, `full_page_screenshot`,
  `element_screenshot` and the `screenshot_diff` captures now check the page
  visibility first and fail with the reason.
- **`monitor_network` sees the requests made while the page loads.** The
  fetch/XHR hook (`extension/network-hook.js`) now loads at `document_start`
  with the console capture; before, it was installed by the first call and the
  failing request at startup, the one worth debugging, was missing. Its cost
  on ordinary browsing, measured: ~1.8 µs per request and ~80 µs per page.
- **`get_css_styles` with `var()` inside a shorthand.** For
  `background: var(--x)` the CSSOM leaves every longhand empty; the value now
  comes from the shorthand, with `shorthand: "background"`.
- **A resource that fails to load says which one** (`Failed to load img
  https://…/logo.png`) instead of `Uncaught  at ?:0:0`.
- **Refs carry their frame**, `extract_table` reports an incomplete scan,
  `monitor_network` prints `?` instead of `nullms` (see the commits).
- **`fill_form` no longer reports what it did not do.** A disabled or
  readonly field was `success: true`; the submit fired even after a failed
  field, and a missing submit button passed in silence. Now the field fails,
  nothing is submitted, and `NOT SUBMITTED: <reason>` heads the reply.
- **`wait_after: navigation` after a fast navigation.** The wait started
  after the click and, if the page had already loaded, waited 5 s for a
  `loading` that never came, then said «No navigation started». It now gets
  the URL before the action and returns at once when it changed.
- **Concurrent screenshots.** Two captures read the same pacing slot and woke
  together; and two captures in one window swapped its active tab. Slots are
  now reserved before sleeping and captures are serialised per window.
- **`read_console clear:true` no longer drops entries it deleted.** Entries
  were cleared in the page, then cut from an oversized reply; now each entry
  is shortened so every one of them appears.
- **The first call of a session no longer waits for a 30 s retry.** The
  extension retried an absent server with backoff up to 30 s while the server
  waits 10 s for it: now at most 5 s, and a sleeping worker retries at once on
  a tab switch or at the keepalive alarm.
- **`screenshot` does not resend the same pixels** (`if_changed`, default
  on): a check after an action that changed nothing returns a one-line note
  instead of a ≈1,500-token image. `if_changed:false` forces it.
- The skill is a 10.5 KB core plus one file per recipe, read on demand
  (was 23.4 KB loaded whole), and says when it is not needed.
- The e2e suite serves its own copy of the old example.com page: the real one
  changed markup on 28/09 and three tests went red with no change of ours.


### Changed

- **The default tool set follows real use.** 101 Claude Code sessions (3,560
  calls, 28/09/2026): every tool used at least once is now in `core`, 43
  tools, adding `extract_table`, `audit`, `screenshot_diff` and
  `network_rules`. The 17 never used sit in six optional caps: `audits`
  (`cookie_audit`), `visual`, `network`, `storage`, `dom`, `files`.
- **Optional caps switch on mid-session.** `get_status({enable: ["visual"]})`
  turns caps on with no restart: their tools are registered from the start,
  disabled, and the SDK sends a single `tools/list_changed` for the whole
  batch. `--caps` / `CHROME_BRIDGE_CAPS` still work at startup.
- **The plugin, `mcp.json` and `install.sh` no longer force `all`.** A session
  that loads the whole `tools/list` now carries ≈11.7k tokens instead of
  ≈15.6k (`npm run measure`).
- **Server instructions ask for one ToolSearch.** In 42% of the sessions the
  tools were loaded with two or more ToolSearch calls (2.0 on average): the
  instructions now ask for every needed tool in one `select:` call, and say how
  to switch optional caps on. 1,560 characters, under Claude Code's 2,048 cap.
- The skill says the same, and the recipes that need an optional cap enable it
  in one call instead of asking the user to reinstall.
- **The Claude Code plugin sets `alwaysLoad: true`.** The 43 core tools
  arrive without a ToolSearch round trip (measured 2.0 per session). Trade-off:
  ≈11.7k tokens always in context, which on long sessions can cost more than the
  turns saved; to be checked with the benchmark. `mcp.json` (other clients) and
  `install.sh` keep the normal deferral.

## 1.24.0 — 2026-09-28

The Chrome Web Store listing promises "console logs with source-mapped stacks";
on 2026-09-28, while preparing the new listing screenshots, that held only when
the page logged `err.stack` as a string. The extension code changes, so
`extension/manifest.json` goes to 1.24.0 with the rest and this release goes to
the Chrome Web Store, together with the new listing.

### Fixed

- **`console.error(err)` keeps the stack.** An `Error` argument was stored as
  `{}`: `JSON.stringify` does not see `message` and `stack`, which are not
  enumerable. Now it is stored as its stack (or `Name: message` without one),
  so `read_console(sourcemap: true)` can map `bundle.js:1:231` back to
  `src/cart.js:10:3`. Error-like objects from another realm (an iframe) count
  too: the check is on `message` and `stack`, not `instanceof`.
- **Uncaught errors carry the column and the stack.** The `error` event gave
  `Uncaught <message> at <file>:<line>`, with no column, so no frame the source
  map could resolve. Now it records `Uncaught <stack>` when the event has an
  `error`, else `<file>:<line>:<column>`.
- **Unhandled rejections carry the stack** of their reason, not just its
  message.

Tests: `test/unit/console-capture.test.js` (6), and `read_console` in the e2e
suite now checks that an `Error` passed to `console.error` arrives with
`at …` frames.

## 1.23.4 — 2026-09-27

Second round from the Windows compatibility test of 2026-09-27: two false
successes found there, present on every OS. The extension code changes, so
`extension/manifest.json` goes to 1.23.4 with the rest (it was 1.23.0) and this
release goes to the Chrome Web Store.

### Fixed

- **`click` on a selector that matches nothing fails.** `query_dom
  #checkout-button` gave `count 0` and `click #checkout-button` answered
  `{"clicked":true}`: the injected function throws «Element not found»,
  `chrome.scripting.executeScript` resolves with no `result`, and the fallback
  `?? { clicked: true }` turned that into a success. Now it is an error:
  `Element not found: #checkout-button (no element matches; check it with
  query_dom)`. An occluded element still answers `clicked: false, occluded:
  true`, as before.
- **`type_text`, `hover` and `press_key` had the same fallback** (`{typed:
  true}`, `{hovered: true}`, `{pressed: true}`) and fail the same way now,
  with the same message. `cookie_audit` with an `accept_selector` that matches
  nothing used to report `consent: click <selector>` as if the banner had
  been accepted; it now fails with that error.
- **`navigate` reports a network error.** A refused connection answered
  `{url, title: "127.0.0.1"}`: Chrome's error page reaches status `complete`
  like a real page. The command now listens to
  `webNavigation.onErrorOccurred` (main frame, registered before the tab is
  created or updated) and fails with `net::ERR_CONNECTION_REFUSED loading
  http://127.0.0.1:…/ (tab N shows the browser's error page)`. The same goes
  for DNS and other net errors; `net::ERR_ABORTED` (a download, a 204, a
  navigation replaced by another) is not an error.
- **observe/ resynced from claude-observe f01376e.** `/chrome-bridge:observe
  send` works as documented (the plugin name is no longer required); notes
  added with `add --on` are in the draft; file names in errors go out as
  `<file>.mp4` and folders the user named under the home as `<dir>`; the
  command no longer offers «Send anonymously», which does not exist yet (the
  code path stays behind the empty endpoint).
- Tests: `test/unit/command-outcome.test.js`, and end-to-end cases in
  `test/test-devtools.js` for the four element commands and navigate: each
  was run against the old code and failed there first (click and navigate
  41/43, type_text/hover/press_key 43/46); all pass now (46/46).

## 1.23.3 — 2026-09-27

Fixes from the Windows compatibility test of 2026-09-27 (Windows 11, Claude
Code 2.1.283, PowerShell 5.1). The MCP server and the Web Store extension
already worked there; the plugin's hooks and launch mode did not. The extension
code is unchanged: `extension/manifest.json` stays at 1.23.0.

### Fixed

- **The plugin's hooks run on Windows.** `hooks/hooks.json` called `python3`,
  which on stock Windows is the Microsoft Store alias: it exits 9009 (49 in Git
  Bash), so SessionStart and Stop failed on every session and no tool error
  was ever recorded, with nothing shown to the model. The hooks and
  `/chrome-bridge:observe` now go through `observe/py.sh`, which runs the
  first real Python 3.8+ among `python3`, `python` and `py -3`, with
  `PYTHONUTF8=1`; with no Python it prints one line and exits 0. `observe/`
  resynced from claude-observe d3fa492: UTF-8 on every file and pipe (an error
  text outside cp1252 was lost, and a UTF-8 record written by the server
  stopped all later recording), `/proc` only where it exists, the Claude Code
  version read on Windows too.
- **Error texts lose the Windows home and the user name.** The scrub in
  `observe/observe.py` and its copy in `server/observe.js` (used without the
  plugin) removed only this machine's home in its own spelling: `C:\Users\x`,
  `C:/Users/x`, `/c/Users/x`, `/mnt/c/Users/x`, `\\?\C:\Users\x` and the
  doubled backslashes of JSON stayed in records meant for an anonymous issue.
  Now any user's home in any of those forms becomes `~`, and the user name
  alone as a path segment becomes `<USER>`; the two copies still give the same
  text and the same record id (parity test extended to these forms).
- **Launch mode finds a browser on Windows and macOS.** The candidate list
  held only Linux paths, so `--launch` failed with «No Chromium/Chrome binary
  found» unless `CHROME_BRIDGE_BROWSER` was set. It now looks for Chromium,
  Microsoft Edge, Brave and last Google Chrome in the standard Windows
  (`%LOCALAPPDATA%`, `%ProgramFiles%`, `%ProgramFiles(x86)%`) and macOS
  (`/Applications`) paths.
- **Google Chrome in launch mode says why the extension never connects.**
  Chrome 137+ ignores `--load-extension`: it started, and every tool waited
  30 s for a generic «extension not connected». When the launched binary is
  Google Chrome, the server warns at start and the not-connected error names
  the cause and the alternatives (Chromium, Edge, Brave, Chrome for Testing).

### Documentation

- README: a Windows note in the Quickstart (the plugin path, or `install.sh`
  from Git Bash; Python for the hooks; Edge for launch mode) and
  `CHROME_BRIDGE_BROWSER` in the configuration table.

## 1.23.2 — 2026-09-27

Two more turns the benchmark of 2026-09-27 showed the model losing on 1.23.1,
both on the server side. Server-only release: the extension code is unchanged,
so `extension/manifest.json` stays at 1.23.0 and nothing goes to the Chrome Web
Store. `publish-extension.yml` now publishes only when the manifest matches the
tag; when it does not and `extension/` is identical to the tag of the manifest
version, it stops before any Store call (a forgotten bump, with `extension/`
changed, is still an error). `retry-store-publish.yml` targets the manifest
version inside the latest tag, not the tag number.

### Fixed

- **`extract_table` `where` matches column names ignoring case and edge
  spaces.** `{"sku": "SKU-0777"}` against the header `SKU` matched nothing, and
  the model retried with the capital: one turn in 3 `heavy` runs out of 5. An
  exact name still wins over one that differs only in case; the key `any` is
  recognised the same way.
- **`fill_form` takes `checked` for checkboxes and radios.** A field can carry
  `checked: true|false` instead of `value: "true"|"false"`. The model wrote
  `checked` and the schema, which required `value`, rejected the call: one
  turn in 1 `form` run out of 5. A field with neither now fails before anything
  is sent, naming the field.

## 1.23.1 — not released (shipped in 1.23.2)

Three defects found by the paired benchmark of 2026-09-27 (`bench/RESULTS.md`),
all on the server side: the extension is unchanged.

### Fixed

- **A command sent before the extension connects now waits for it.**
  `sendCommand` rejected at once with «Chrome extension not connected». Under
  `--launch` the first `navigate` arrived before the freshly started Chrome
  connected: 4 bridge runs out of 10 hit it, and two gave up with a wrong
  answer. The wait is bounded: 10 s by default, 30 s under `--launch`, and
  `CHROME_BRIDGE_CONNECT_WAIT_MS` overrides both. The error now says how long
  it waited. After a wait that ran out, commands in the next 5 s fail at once,
  so a tool that sends several commands does not add the waits up.
- **`fill_form` takes refs.** Each field accepts `ref` (n1, n2…, from
  `navigate` or `get_interactives`) instead of `selector`, and `submit_ref`
  replaces `submit_selector`. The schema required `selector`, so a model that
  passed the refs `navigate` had just returned lost a turn on a validation
  error. The server instructions now name `fill_form` among the tools that take
  refs.
- **`fill_form` with a submit reports the outcome.** A new `after_submit` field
  carries url, title and `new_text`: the lines of page text that were not
  there before the submit, which is where a confirmation or a validation error
  appears. It holds at most 800 characters. The server re-reads the page for up
  to 2 s while the text is unchanged, then once more to let a «sending…» state
  settle. The model used to spend 1-3 turns on `find_text`, `extract` and
  `read_page` to read the confirmation. The before and after texts stay on the
  server; only the difference reaches the model.

## 1.23.0 — 2026-09-26

### Fixed

- The `PostToolUseFailure` hook never fired for a plugin install. With the
  plugin, Claude Code names the tools
  `mcp__plugin_chrome-bridge_chrome-bridge__<tool>`; the matcher in
  `hooks/hooks.json` only knew `mcp__chrome-bridge__<tool>` (a server added
  by hand). Found by the directory validator on 2026-09-25. `observe/tool.json`
  now declares both prefixes, `hooks/hooks.json` is regenerated from it, and
  two tests pin the matcher and the recorded call name.

### Changed

- `.claude-plugin/plugin.json`: `privacyPolicyUrl`
  (https://frsorrentino.github.io/chrome-bridge/privacy) and `icon`
  (`.claude-plugin/icon.svg`, 128×128). The Agent Plugins 1.0 `plugin.json`
  stays as it is: its schema closes the object (`additionalProperties:
  false`) and has no such fields.
- `/chrome-bridge:observe`: `allowed-tools` narrowed from `Bash` to
  `Bash(python3 *)`, the only command the recipe runs.
- The `.claude/skills/chrome-bridge` symlink is out of the repo (ignored): the
  plugin loads `./skills/`, the symlink only served the local session.
- MCP server instructions shortened from 1 253 to 1 065 characters with the
  same content: since Claude Code 2.1.283 `/context` shows them as a line of
  their own.
- docs/TOOLS.md and the skill: since Claude Code 2.1.283 every image a tool
  returns is also saved to a file by the client, `save_to` or not; reuse the
  path instead of capturing again. The site's install note matches the README
  (one-command plugin install, directory duplicate).
- The skill says which recipes need an opt-in capability group (`/doctor
  prompt-audit`, 2.1.283: thirteen tools called by recipes are not in `core`)
  and what to do when a tool is missing from the list: `get_status`, then ask
  for the group.

## 1.22.0 — 2026-09-25

### Added

- The local error log (claude-observe, source commit `4ad78b7`) gains a private
  path and speaks up on its own. Five changes, all local, nothing is sent
  without your yes:
  1. **The offer comes sooner.** Claude may offer to send the unsent
     observations not only after three errors, but also when the oldest has
     waited `propose_after_days` days (default 3) or one is marked as a defect
     of ours (class `D`), at once.
  2. **`--security` and `--severity high`** on `observe add`: a read or write
     outside the perimeter, a secret exposed, unwanted code execution, data
     leaving the computer; or a defect of ours that blocks the work. Claude
     sets them from what it saw, never asks you. Security observations never
     enter a public issue: they take a private path only.
  3. **One line on screen** at the end of a turn (a `Stop` hook) when the offer
     rule fires, once per `propose_every_days`, never in the maintainer's own
     session.
  4. **`/chrome-bridge:observe`**, the same command in every plugin that uses
     claude-observe: `send`, `send --security`, `list`, `show`, `mark`, `add`,
     `export`.
  5. **Buttons, not free text.** After the anonymized draft, Claude asks with
     three options at most: send from your GitHub (an issue in your name, or a
     private vulnerability report for `--security`), send anonymously (only
     when the maintainers' endpoint is configured), not now (the offer comes
     back in seven days).
- `SECURITY.md`: security findings go to GitHub private vulnerability
  reporting on this repo, or through `/chrome-bridge:observe send --security`.
  `observe/tool.json` names that channel (`security: advisory`).

### Changed

- The npm server keeps the `security` and `severity` fields of a record it
  updates, like the Python copy (FORMAT.md v1, optional fields set by hand);
  it never sets them itself. Two parity tests cover the pending line and the
  field set.

## 1.21.0 — 2026-09-24

### Added

- `get_css_styles`: the Styles panel of DevTools as text. For each CSS
  property of an element, the winning declaration — selector, stylesheet, rule
  position, `!important`, `@layer`, `@media` — and the declarations it
  overrides; `properties` narrows it, `include_inherited` walks the ancestors
  for `color`, `font-*` and custom properties. `query_dom` says what
  `margin-top` is; this says who set it. Built from the CSSOM in the isolated
  world (`extension/lib/css-cascade.js`, cascade order per CSS Cascade 5,
  unit-tested on a fake CSSOM): a stylesheet from another origin without CORS
  is opaque and listed by href; `@container`, `@scope` and `@starting-style`
  are not evaluated and are reported in `skipped`. Core group; 60 tools, 39 in
  core.

## 1.20.1 — 2026-09-24

### Security

- `upload_file` no longer reads any file on disk. A hostile page could prompt
  the agent to put `~/.ssh/id_ed25519` or a `.env` into one of its forms. Keys
  and credentials (`~/.ssh`, `~/.aws`, `~/.gnupg`, `~/.kube`, `~/.docker`,
  `~/.config/gcloud`, `~/.config/gh`, `~/.config/chrome-bridge`, `.env*`,
  `.netrc`, `.npmrc`, `.pypirc`, `.git-credentials`, `id_*`, `*.pem`, `*.key`,
  `*.p12`, `*.pfx`, `*.jks`, `*.keystore`, `*.kdbx`) are now refused, after
  resolving symlinks and before anything reaches the extension.
  `CHROME_BRIDGE_READ_ROOT` / `--read-root` replaces that list with a fence:
  only files under the chosen directory, whatever their name. `get_status`
  reports `read_root`.
- README: threat model section.

## 1.20.0 — 2026-09-24

### Added

- Local error log in the claude-observe format:
  `${XDG_STATE_HOME:-~/.local/state}/claude-observe/chrome-bridge.jsonl`. The
  plugin ships a copy of claude-observe (`observe/`) and two hooks
  (`hooks/hooks.json`: `PostToolUseFailure` on `mcp__chrome-bridge__*`,
  `SessionStart`); known errors come back to Claude with their workaround, or
  «fixed in 1.19.0: update» on older installs (`observe/tool.json` → `known`).
  Without the plugin the server writes the same records itself
  (`server/observe.js`, `source: server`, same id, same two locks: `flock`
  on `<dir>/.lock` where available, then always the `chrome-bridge.jsonl.lock`
  directory). Parameter values are never kept, only field names and text
  lengths. Off: `{"enabled": false}` in `~/.config/claude-observe/config.json`
  or `CHROME_BRIDGE_OBSERVE=off`. README → Local error log.

### Fixed

- `get_interactives` (and the preview `navigate` attaches) names form fields
  by their visible label: `aria-label`, then `aria-labelledby`, then
  `<label for>` or a wrapping `<label>` (without the field's own text or a
  select's options), then text or value for buttons and other non-field
  elements, then `title`, then `placeholder`; 80 characters. Before, fields
  labelled by `<label>` or `aria-labelledby` came out unnamed
  (httpbin.org/forms/post: Customer name, Telephone, E-mail, Preferred
  delivery time, Delivery instructions) and radios and checkboxes showed
  their `value` («small», «bacon») instead of their text. A text field's
  current value is no longer used as its name. `extension/lib/element-label.js`.

## 1.19.0 — 2026-09-23

Difetti visti sul campo il 2026-09-22 e 23 da altre sessioni (Meta Ads Manager,
francescosorrentino.com), smistati con la prova in
`docs/osservazioni-campo-2026-09.md`. Nessun permesso Chrome nuovo;
l'estensione cambia e passa dalla review normale dello Store.

### Fixed

- **Refs no longer change meaning.** `get_interactives`, the `navigate`
  preview and the neighbours attached by `find_text` each restarted at `n1`
  and replaced the tab's map: after a `find_text`, `n3` pointed at another
  element and a click landed on it without error (and older refs such as
  `n47` vanished). Now a selector keeps its ref, numbers are never reused, and
  `navigate` clears the map without resetting the counter. `Unknown ref` says
  why (never issued, issued before the last navigate, evicted).
- **`wait_for` text/element and `scroll until` honour their timeout on hidden
  tabs.** They polled inside the page with `setTimeout`, which Chrome slows
  down on hidden pages: a 25 s wait failed at 60 s with a transport timeout.
  The service worker now holds the deadline; a negative result on a hidden
  page carries `page_hidden: true` and a hint.
- **Screenshot errors say what happened.** The transport timeout (10 s) equalled
  the capture timer, so the generic "the tab may be busy" always won over
  "the window is not rendering frames"; it is now 15 s. `image readback
  failed` is explained the same way.
- **`find_text` finds labels split across nodes** (`<span>Prestazioni</span>
  e <b>clic</b>`, `&nbsp;`), one match per occurrence on the innermost element,
  and searches open shadow roots.
- **`scroll until` scrolls the app's panel** when the document does not scroll
  (new `container` param; the result names the container used). Before, it
  stopped at once with `stopped_reason: bottom`.
- **`screenshot presets` no longer labels a desktop capture `mobile`.** A width
  the window manager refuses is reported as `NOT APPLIED`, with the page zoom,
  and no image.

### Added

- `get_page_info` reports `visibility`; `move_tab` with `new_window` reports
  whether the page ended up hidden; `viewport_resize` reports the page `zoom`.
- Server instructions, README troubleshooting and a skill recipe for heavy web
  apps: hidden windows, no phone emulation, `isTrusted: false` events, the
  client's `[media removed: request limit]`.

## 1.18.0 — 2026-09-22

Tre difetti visti sul campo il 2026-09-22, durante una ricerca su Pixabay
guidata da un'altra sessione: `execute_js` senza modo di aspettare più di 30 s,
un taglio dell'output che rompeva il JSON, una scheda di sessione sparita senza
spiegazione. Nessun permesso Chrome nuovo; l'estensione cambia (registro delle
schede chiuse, `discarded` in `get_tabs`) e passa dalla review normale dello
Store: fino ad allora `closed_session_tabs` dà il motivo `unknown`.

### Added

- `execute_js` takes `timeout` (ms, default 30000): a promise is awaited up to
  it. Before, a script with 54 sequential fetches died at 30 s with no way to
  raise the limit. Measured live: a 35 s promise fails at 30 006 ms without it,
  returns `done` at 35 022 ms with `timeout: 45000`. The `chrome-bridge` CLI
  now honours a command's `timeout` the way the MCP server already did.
- `execute_js` takes `save_to`: the whole result goes to disk (a string as is,
  anything else as JSON) and only the path and size come back.
- `get_tabs` reports, once, the session tabs that disappeared since the last
  call, in `closed_session_tabs` with the reason the extension saw (`closed`,
  `window_closed`, `replaced` with `replaced_by`, `closed_by_bridge`,
  `unknown` after a service-worker restart or with an older extension). A tab
  Chrome replaces stays a session tab under its new id. Tabs discarded by
  Chrome carry `discarded: true`. Before, the only trace was
  `No tab with id` on the next command.

### Fixed

- `execute_js` truncation kept the output valid JSON only by accident: the
  serialization was cut mid-string and a text marker appended, so a caller
  parsing it got `Invalid control character at char 59999`. Now a string is
  shortened inside its value, an array loses whole elements, anything else
  becomes a declared `result_json_prefix`; all carry `truncated: true`.
- `test/unit/tool-counts.test.js` read `docs/index.md`, removed in 25db62a
  when the page became `docs/index.html`: it now checks the HTML page.

## 1.17.0 — 2026-09-11

Il ciclo nato dalla verifica concorrenti del 2026-09-11
(`docs/analisi-2026-09-11-concorrenti.md`): sei proposte, tutte piccole, tutte
misurate. Le azioni riportano l'effetto invece di dichiarare la riuscita, la
persona davanti al browser può rispondere e indicare più elementi, due
interruttori di sicurezza per chi mette il bridge davanti a un team, i manifest
per installarlo come plugin, una tabella di latenza per tool e una matrice di
capacità con le date. Nessun permesso Chrome nuovo; l'estensione cambia
(impronta di pagina, rilettura dei campi, banner, pacing delle catture) e passa
dalla review normale dello Store.

### Added

- Plugin manifests, for installs without a clone: `.claude-plugin/` (Claude
  Code marketplace: `/plugin marketplace add frsorrentino/chrome-bridge`, then
  `/plugin install chrome-bridge@chrome-bridge`) and Agent Plugins 1.0
  (`plugin.json` + `mcp.json`, the vendor-neutral format chrome-devtools-mcp
  and real-browser-mcp ship). Both start `chrome-bridge-mcp` from npm with all
  capabilities and carry the recipes skill. `test/unit/plugin-manifests.test.js`
  pins their version to `package.json`: a release that bumps one file and not
  the others fails the suite before publishing.
- `npm run bench:latency`: milliseconds per tool on the real path (stdio MCP
  client → server → WebSocket → extension → page), five rounds each on the
  local bench pages in headless launch mode, written to `docs/PERFORMANCE.md`
  with the raw samples in `bench/results/`. A tool that sits on a timeout is a
  bug of its own class, and until now nothing measured it. First run
  (2026-09-11): every DOM tool under 50 ms, `navigate` 158 ms, `extract_table`
  on 1 500 rows 108 ms; and `screenshot` twice within a second fails with
  Chrome's `MAX_CAPTURE_VISIBLE_TAB_CALLS_PER_SECOND` quota instead of waiting
  for it (fixed below).
- `CHROME_BRIDGE_NO_JS` (`--no-js`) and `CHROME_BRIDGE_WRITE_ROOT` (`--write-root`):
  no arbitrary JavaScript in the page (`execute_js` and `modify_dom` leave the
  schema, `wait_for(condition=function)` and `javascript:`/`data:` URLs are
  refused) and every model-chosen path (`save_to`, `output_path`, exports)
  confined to one directory, refused before the browser does any work. The
  server's own state under `~/.config/chrome-bridge` stays writable; the CLI
  is the user's shell and is not restricted. Both show in `get_status`
  (`js_evaluation`, `write_root`). For the browser you would not hand a
  stranger, and to measure what actually breaks without the most used tool.
- `click` and `fill_form` report the effect, not just the action: `page_changed`
  now carries DOM deltas from a page fingerprint taken before and after
  (nodes, text, open, expanded, checked, selected, dialogs, focus) besides
  url/title, so "did the menu open?" needs no screenshot; `type_text` and
  every `fill_form` field return `value_after` and `mismatch`, so a controlled
  field that dropped the value says so, with the remedy. Older extensions keep
  the url/title delta. New extension command `page_fingerprint`; `click` waits
  150 ms before the second fingerprint when `wait_after` is none, the time a
  framework takes to re-render.
- `handoff` learns two things a person can do that a model cannot: `ask: true`
  shows a text box in the banner and returns what the user typed as `answer`
  ("which of the three?" answered in words, Enter = Done); `pick_max: N` lets
  the user click up to N elements, outlined as they go, before pressing Done
  (`picked_all`, numbered in the reply). Banner, Done and Cancel are unchanged
  for everyone else.
- `docs/CAPABILITIES.md`: what the bridge gets past and what it does not, one
  row per wall with a state (Measured with a date, By design, Not yet, Won't).
  README competitor columns refreshed from the 2026-09-01 and 2026-09-11
  checks (Codex for Chrome named, Claude in Chrome on Linux); `docs/TOOLS.md`
  said 34 core tools, they are 38.

### Fixed

- Two `screenshot`/`element_screenshot` calls closer than ~500 ms: the second
  failed with `This request exceeds the MAX_CAPTURE_VISIBLE_TAB_CALLS_PER_SECOND
  quota` (Chrome allows 2 captures per second). Found by the latency bench.
  Every capture now waits for 520 ms since the previous one
  (`extension/lib/capture-pacing.js`), so the quota never reaches the model.

- `chrome-bridge window_layout --action save|restore|list|delete --name X` from the
  CLI: the tool existed only inline in the MCP server, and the CLI answered
  «Unknown command». One implementation now (`server/layouts.js`) for both.

## 1.16.0 — 2026-09-02

Il ciclo nato dall'analisi del 2026-09-01 (`docs/analisi-2026-09-01.md`):
la skill con le ricette, le capacità del ciclo di vita (pixel, cookie,
redirect, mockup, CDN, plugin lenti, tastiera, pannelli sconosciuti), le
funzionalità che solo un browser con la persona davanti può avere (handoff,
guarda come faccio, secondo paio d'occhi, fascicolo di prova, watch), e lo
schema che finisce dove era partito. Il server resta agnostico sul modello che
lo chiama: nessuna modifica condizionale, solo migliorie per qualunque client.
Nessun permesso Chrome nuovo: nessuna review dello Store per l'estensione
oltre quella normale dell'aggiornamento.

- **`element_screenshot` accetta `region` e `scale`.** Il box si indica per
  `selector` (come prima, scrollato in vista) oppure per `region`
  `{x, y, width, height}` in CSS px del viewport corrente — lo stesso sistema
  dei rect di `get_interactives` e `query_dom`. `scale` (1-4, default 1)
  ingrandisce il ritaglio lato estensione; il tetto di 1568 px sul lato lungo
  resta, oltre i pixel non arrivano comunque al modello. È finito su
  `element_screenshot` e non su `screenshot` perché quello era già il tool di
  ritaglio: selettore e regione sono due modi di dire lo stesso box. In
  modalità `region` non viene iniettato alcuno script — il dpr si ricava dal
  rapporto cattura/viewport — quindi funziona anche su `chrome://`.
- **`screenshot` premette una riga `viewport W×H CSS px`.** Senza, il modello
  vede un'immagine ridotta a ≤1568 px e non ha modo di mappare quello che vede
  sulle coordinate che `region` si aspetta. Un'estensione non aggiornata non la
  manda e il risultato resta la sola immagine.
- **Skill con le ricette** (`skills/chrome-bridge/SKILL.md`, copiata da
  `install.sh` in `~/.claude/skills/`): il contenitore che mancava. Venti
  ricette — form fino alla mail nella webmail loggata, checkout con carta di
  prova nell'iframe, errore solo da loggati, plugin che rallenta, pixel/GTM,
  cookie e consenso, redirect di migrazione, PageSpeed dalla pagina di Google,
  log dell'hosting, pannello sconosciuto, Gutenberg — ognuna con la **frase
  che la innesca** (in inglese e in italiano), la sequenza di tool e cosa
  riferire; la corsia CLI a zero token con la frase per ogni comando; la lista
  di ciò che è fuori portata (altri browser, debugger, certificati, CAPTCHA).
  Un test (`test/unit/skill.test.js`) verifica che ogni `tool({param})` citato
  esista davvero: al primo giro ha trovato sette parametri inventati.
- **Istruzioni del server**: detto che `navigate` restituisce già i refs (un
  `get_interactives` subito dopo è un turno buttato), e che per leggere un
  dettaglio si ritaglia e ingrandisce invece di rifare lo screenshot intero,
  mentre per verificare un esito `assert`/`wait_for` fanno polling da soli.
- **`track_events`** — «verifica che il pixel spari gli eventi giusti». I
  beacon di GA4, Meta Pixel, Google Ads, TikTok, LinkedIn, Pinterest,
  Microsoft Ads, GTM, Hotjar e Clarity decodificati dal log di rete
  browser-side in una riga per evento: vendor, evento, parametri chiave,
  tempo dal primo. I parametri dentro un corpo POST vengono dichiarati non
  decodificati, non inventati. Anche nella CLI: `chrome-bridge track --clear
  --wait-ms 8000`.
- **`cookie_audit`** — «audit dei cookie e del banner». Cancella i cookie del
  sito, ricarica, fotografa cookie e host di terze parti **prima** del
  consenso, accetta il banner (`accept_selector` o `dismiss_overlays`) e
  fotografa di nuovo. I findings nominano i tracker contattati prima del
  consenso: la domanda che il Garante fa. Avviso nella descrizione: scollega
  dal sito auditato.
- **`chrome-bridge redirects --csv mappa.csv`** — «verifica i redirect della
  migrazione». Una riga `vecchio,nuovo` per URL, una `http_request` per riga
  con i cookie del browser (quindi anche dietro login), esito `ok`/`mismatch`/
  `error` con stato e URL finale, exit code 1 se qualcosa non torna. Solo CLI:
  il modello legge le righe che non tornano, non le 400 giuste.
- **`screenshot_diff from_file`** — «confronta la pagina con il mockup». La
  baseline può essere un PNG su disco: il mockup del designer o lo screenshot
  di produzione diventano il riferimento, il confronto è quello di sempre.
- **`chrome-bridge evidence --url … --out DIR`** — «fai un fascicolo su questo
  URL», «prova per l'avvocato». Screenshot intero, DOM, testo, HAR del
  caricamento, header di risposta, `page-info.json`, `manifest.json` con
  SHA-256 per file e `README.md` indice, catturati nel Chrome dell'utente
  (loggato, IP suo, niente cloaking anti-bot). **Redazione obbligatoria prima
  dell'hash**: cookie, header di autorizzazione, token nelle query, JWT,
  bearer, `value` dei campi password/hidden. Il manifest dice che l'orario è
  quello della macchina, non una marca certificata.
- **`session_record observe`** — «guarda come faccio». L'utente esegue la
  procedura nella propria scheda (badge visibile); clic, campi compilati,
  Invio e navigazioni finiscono nello stesso jsonl di `replay` più un `.md`
  con i passi numerati. **Mai il valore dei campi sensibili** (password,
  carte, IBAN, token, OTP): segnaposto `{{campo}}` e passo `[HUMAN]`; gli
  altri valori solo con `values:true`. Solo la scheda scelta, mai il resto
  del browser.
- **`read_form`** — «controlla il modulo prima che invio». Ogni controllo con
  etichetta, valore com'è, checked/selezionato, obbligatorio vuoto, validità
  del browser; password e carte `[redacted]`. Su richiesta, mai continuo; la
  risposta deve dire cosa non torna e cosa non ha potuto controllare, mai un
  «tutto bene» secco.
- **Dev server locale**: `get_page_info` riporta `dev.server` (vite,
  webpack-dev-server, next, nuxt) e `dev.overlay` col messaggio del
  compilatore quando un overlay di errore è aperto — prima una pagina in
  errore veniva letta come valida. `read_console sourcemap=true` aggiunge
  `src/file.ts:riga:col (funzione)` ai frame `bundle.js:1:284913`, leggendo
  le source map con i fetch del browser (localhost e host loggati);
  dipendenza nuova `@jridgewell/trace-mapping`, JS puro.
- **Perimetro di sessione senza permessi nuovi**: le tab create con
  `create_tab` appartengono alla sessione — `get_tabs` le marca `mine`,
  `get_status` elenca `owned_tabs`, `tab_action close_session` chiude solo
  quelle, e allo shutdown del server le tab nostre rimaste vuote vengono
  chiuse. Le tab dell'utente non vengono toccate. Il gruppo colorato
  vorrebbe `tabGroups`, cioè una review dello Store: non in questa versione.
- **`watch`** — «avvisami quando la pipeline è verde», «quando appare
  Approva», «quando cambia questo prezzo». L'estensione controlla da sola a
  ogni `alarm` (min 30 s, sopravvive all'idle del service worker, non al
  riavvio del browser): selettore che appare o sparisce, testo, valore di un
  elemento che cambia, con `reload` per le pagine che non si aggiornano da
  sole e `expires_min`. Gli eventi vengono **raccolti, non spinti**: un server
  MCP non può svegliare il modello e la descrizione lo dice. Consegna
  definita: `watch action=poll` nella sessione, oppure
  `chrome-bridge watch --wait deploy --timeout 3600 && <notifica>` in un hook,
  un cron o davanti a un invio Telegram.
- **`session_record export`** — «fammene un test Playwright», «lo voglio in
  CI». Un flusso registrato nel browser reale diventa `<nome>.spec.ts` con
  `goto/fill/click/expect`; i passi umani (`handoff`) restano `page.pause()`,
  i comandi senza equivalente restano commenti, la testata dice che lo stato
  loggato non è esportato e rimanda a `storageState`. Anche
  `chrome-bridge export --file flow.jsonl --out tests/flow.spec.ts`, senza
  bridge acceso.
- **`network_rules record / replay`** — «testa lo stato d'errore». `record`
  rifà adesso, con i cookie dell'utente, le richieste API che la pagina ha
  fatto (filtrate da `url_filter`) e le salva come fixture; `replay` le
  riserve dallo stub locale con `overrides` per URL: status 500, corpo vuoto,
  latenza di 3 secondi — gli stati che un backend vero non produce a comando.
  Lo stub server ha imparato `delay_ms`.
- **`screenshot_diff compare_urls`** — «confronta staging e produzione»,
  «cosa è cambiato nella preview della PR?». Le due pagine aperte nella stessa
  tab allo stesso viewport (loggate, se il browser lo è), `mask` per nascondere
  date e caroselli, e in risposta la percentuale di pixel cambiati, l'immagine
  del diff e le righe di testo presenti solo in A o solo in B — spesso bastano
  a decidere senza guardare i pixel.
- **`screenshot presets`** — «com'è su mobile, tablet e desktop?». Una
  chiamata, una cattura per preset, finestra ripristinata; con `save_to` una
  cartella, un file per preset. Erano 2N turni.
- **`chrome-bridge fill_form --from righe.csv --map '{"#name":"name"}'`** —
  «compila il CRM da questo foglio». Una riga per volta, `--url` per ricaricare
  il modulo, `--submit`, `--assert-text` per verificare; il modello scrive la
  mappa una volta e legge solo gli esiti. Lo scenario che Claude in Chrome
  vende facendo passare ogni riga dal modello.
- **`handoff`** — «c'è un CAPTCHA», «fai il login tu» (no: lo fa l'utente),
  «quale bottone intendo? guardalo». Un banner nella pagina (shadow DOM,
  nessun permesso nuovo) con il messaggio e Fatto/Annulla; il tool aspetta il
  clic — anche attraverso i redirect del login, il banner viene reiniettato —
  o il timeout (default 5 minuti, onorato dal trasporto). Con `pick_element`
  il prossimo clic sulla pagina sceglie un elemento e torna selettore, testo
  e box: il picker che chrome-devtools-mcp non può fare senza estensione.
  Solo un browser con la persona davanti lo può fare.
- **`audit`** — «fai un audit», «prepara il report del sito». Accessibilità,
  SEO, header di sicurezza, link rotti (verificati lato server), Core Web
  Vitals e CSS inutilizzato in **una** chiamata: una riga per kind in chat,
  con `save_to` il report Markdown completo su disco per la PR o il cliente.
  I sei tool separati (`accessibility_audit`, `seo_audit`, `security_headers`,
  `check_links`, `unused_css`, `web_vitals`) escono dallo schema MCP —
  nell'unico log d'uso avevano zero chiamate in sei — e restano comandi CLI.
  Anche `chrome-bridge audit --kinds a11y,seo --out audit.md`. Schema:
  −3 573 B dai sei, +≈900 B dell'unico.
- **`audit kinds=['keyboard']`** — «si naviga da tastiera?». Ordine di tabulazione
  calcolato e focus programmatico elemento per elemento: chi rifiuta il
  focus, chi finisce fuori schermo, chi non mostra un indicatore, chi sta
  fuori da un modale aperto. Non sono veri tasti Tab, e la descrizione lo
  dice: un trap che ascolta `keydown` non viene esercitato. Nato come tool
  `keyboard_walk`, piegato in `audit` nello stesso ciclo.
- **`audit kinds=['resources']`** — «quale plugin rallenta la pagina?». Resource Timing
  della pagina raggruppato per plugin/tema WordPress, modulo PrestaShop, sito,
  host esterno: richieste, KB, tempo, render-blocking, file più lento.
- **`audit kinds=['cache']`** — «la CDN serve la versione nuova?». Pagina e asset
  principali chiesti due volte dal browser, con e senza cache-buster; ETag,
  Last-Modified o dimensione a confronto, stato di cache della CDN in chiaro.
  Nati come tool a sé (`slow_plugins`, `cache_check`) e piegati in `audit`
  nello stesso ciclo: due voci di schema in meno, stesso risultato.
- **`find_setting`** — «trova dove si imposta X nel pannello». Segue i link
  del menu del pannello, prima quelli con la parola nell'etichetta, finché una
  pagina la contiene; riporta il percorso di menu. Naviga davvero e si ferma a
  `max_pages`.
- **Cinque tool tolti dallo schema MCP, 63 → 58**: `set_zoom` (diventa il
  parametro `zoom` di `viewport_resize`), `monitor_websocket` (diventa
  `monitor_network source=websocket`), `get_performance` (doppione di
  `web_vitals`), `list_event_listeners` (patch del prototipo, avvelenabile
  dalla pagina) e `highlight_elements` come tool del modello. Nell'unico log
  d'uso esistente avevano zero chiamate; ogni tool nello schema costa a ogni
  sessione di ogni utente. I comandi dell'estensione restano e la **CLI li
  accetta ancora con i nomi vecchi** (`chrome-bridge set_zoom --factor 1.5`).
  Schema: −3 102 B.
- **Provato dal vivo in launch mode** (Chromium dedicato con `extension/`
  unpacked, porta 8799, pagina `bench/form.html`): `read_form`,
  `keyboard_walk`, `list_assets`, `resource_timing`, `audit` con i nove kind
  e report su disco, `screenshot_diff` con baseline da file (0% di diff
  contro se stessa), `watch` add/list/poll/remove, `observe` con clic e
  digitazione (segnaposto `{{nome}}`, `{{email}}`), `track`, `handoff` fino
  al timeout. Il ramo "Done" e il picker di `handoff` richiedono un clic
  umano. Trovato e corretto: `VERSION` in `protocol.js` era rimasto a 1.15.0
  (il bump di release non lo tocca), e il clic su una checkbox veniva
  descritto col suo `value` ("on") invece che con l'etichetta.
- **E2E in launch mode**: `CHROME_BRIDGE_PORT=8799 node test/test-devtools.js
  --launch` apre da sé un Chromium con `extension/` unpacked su una porta
  libera — prima con una sessione primary sulla 8765 il test non partiva mai.
  Sette casi nuovi (`read_form`, `keyboard_walk`, `list_assets` +
  `resource_timing`, baseline da immagine, `watch`, `observe`, `handoff` a
  timeout): **32/32**. Il primo giro ha trovato un difetto vero: `screenshot`
  scala a ≤1568 px e `screenshot_diff` cattura a misura nativa, quindi una
  baseline da file falliva con `size_mismatch`. Ora una baseline da immagine
  viene riscalata alla cattura corrente e il risultato lo dichiara
  (`baseline_scaled`, con `aspect_changed`); una baseline catturata che non
  combacia resta un errore, perché lì è il viewport a essere cambiato.
- **Costo dello schema, a fine ciclo**: `npm run measure` 57 362 B all'inizio
  (63 tool, 34 core) → **57 546 B** alla fine (59 tool, 38 core): +184 B,
  ~+46 token, con nove capacità nuove dentro. Pagato togliendo cinque tool a
  zero usi, piegando nove tool in `audit` (sei audit singoli, `keyboard_walk`,
  `slow_plugins`, `cache_check`) e accorciando le descrizioni più lunghe. Unit
  test: 199 → 257, verdi. E2E non eseguiti: serve l'estensione ricaricata con
  il nuovo service worker e la porta 8765 libera.

## 1.16.1 — 2026-09-02

Due correzioni trovate provando dal vivo il ramo con clic umano di `handoff`.
Sostituisce la 1.16.0 nella coda di review dello Store.

- **Il relay scartava le risposte dei comandi lunghi**: `pendingRelay` aveva
  un TTL fisso di 150 s, mentre `handoff` può aspettare fino a 10 minuti. Un
  handoff di 4 minuti lanciato dalla CLI (che è un relay) finiva regolarmente
  nell'estensione e la risposta veniva buttata allo sweep: il chiamante
  restava appeso fino al timeout di trasporto. Trovato provando dal vivo il
  ramo con clic umano. La scadenza ora segue il comando (`relayExpiry`:
  timeout del tipo, o quello chiesto, più margine). Test unitario.
- **`handoff` provato dal vivo con clic umano**: ramo Done (`{"done":true,
  "action":"done"}`) e picker (`#newsletter`, box 13×13) via relay. Il picker
  descriveva una checkbox col suo `value` ("on"): ora usa l'etichetta, come
  già `observe`.

## 1.15.1 — 2026-07-31

Nata dal collaudo dal vivo della 1.15.0 su ChromeOS: due bugie del reporting
corrette e la finestra che mancava.

- **`move_tab(window_type: "popup")`** — con `new_window` estrae la scheda in una
  finestra popup: niente barra schede, niente omnibox, l'aspetto di una finestra
  terminale. Esiste perché le schede del Terminale ChromeOS staccate finivano in
  finestre browser e l'alternativa vera non c'è: `windows.create` conosce solo
  `normal` e `popup`, le finestre app sono della SWA. Il risultato riporta il
  `window_type` letto da Chrome, non quello richiesto: un declassamento si vede.
  Verificato dal vivo su ChromeOS: tre sessioni terminale in tre popup affiancati
  a terzi esatti del monitor.
- Documentato in `tab_action` quanto verificato dal vivo su ChromeOS: `duplicate`
  funziona dove `create_tab` è vietato (`chrome-untrusted://`) e il duplicato
  nasce **nella finestra della tab sorgente, anche se è una finestra app** — è
  l'unico modo di aprire una nuova sessione Terminal dentro la finestra
  Terminal, visto che `tabs.move` verso una finestra app è rifiutato. Documentato
  anche che `discard` sostituisce l'id della tab: il risultato porta quello
  nuovo, gli id salvati diventano stantii.
- **`viewport_resize` non spaccia più per fallita una mossa riuscita** (commit
  `e0b15ff`): spostava la finestra con `chrome.windows.update` e poi misurava il
  viewport iniettando uno script — che `chrome://` e `chrome-untrusted://`
  rifiutano. La geometria ora viene da `chrome.windows.get` (sempre disponibile)
  e la misura in pagina è best effort: se manca, `viewport_error` dice perché.
  Ne beneficia `window_layout restore`, che falliva su ogni finestra terminale
  salvata come `normal` — esattamente il caso multi-monitor.
- **`manage_downloads action=download` non scambia più un download avviato per
  uno finito** (commit `88ece65`): con "chiedi dove salvare" attivo Chrome tiene
  il file picker aperto e l'API risponde `in_progress` con `filename` vuoto e
  tutti i byte già ricevuti. `classifyDownload` riconosce quella firma come
  `waiting_for_user` col motivo, e il tool ora interroga lo stato reale invece
  di restituire un id e chiamarlo successo.

## 1.15.0 — 2026-07-31

Il progetto multiscreen chiuso end-to-end: la geometria della 1.14.0 diventa
azioni. Un tool nuovo (63, core 34) e quattro capacità come parametri di tool
esistenti — tutte scelte per NON toccare i permessi del manifest, quindi nessun
rischio di revisione lunga sullo store.

### `window_layout`: disposizioni con un nome
`save` fotografa ogni finestra (tipo, stato, bounds, URL delle schede),
`restore` le rimette a posto, `list` e `delete` amministrano. "layout lavoro" =
terminale sul monitor 1, browser affiancati sul 2, un comando.

Tutto lato server, componendo `get_tabs(include_windows)` e `viewport_resize`:
nessun comando nuovo verso l'estensione. Le scelte non ovvie:

- **Gli id delle finestre non sopravvivono al riavvio del browser**: il
  ripristino riconosce le finestre dalla sovrapposizione degli URL delle loro
  schede (Jaccard, a parità di tipo), mai dagli id. Le finestre non
  riconosciute vengono **riportate**, non indovinate.
- **Una finestra da massimizzare riceve solo lo stato**: i bounds verrebbero
  accettati e ignorati, e il confronto richiesto/ottenuto mentirebbe.
- Contro un'estensione < 1.14.0 (che non riporta le finestre) l'errore dice che
  serve l'aggiornamento, invece di fallire su una proprietà mancante — il
  version skew dichiarato che `docs/ANALISI-2026-07-25.md` raccomandava.
- `save` sovrascrive l'omonimo senza chiedere, come `session_fixture`.

### Corsia A: parametri, zero permessi nuovi
- **`create_tab(new_window, left, top, width, height)`** — apre direttamente sul
  monitor scelto: `left` sulla scrivania virtuale è ciò che sceglie lo schermo.
  Prima: aprire e poi spostare, due mosse.
- **`move_tab(new_window, left, top, width, height)`** — estrae una scheda in
  una finestra nuova posizionata via `chrome.windows.create({tabId})`:
  `tabs.move` vuole una finestra che esiste già, questo no. `window_id` diventa
  opzionale; senza né `window_id` né `new_window` l'errore arriva prima del
  round trip.
- **`tab_action: discard | mute | unmute | duplicate`** — `discard` congela una
  tab pesante (WhatsApp/Telegram Web) liberando la RAM: resta nella barra e si
  ricarica al focus. La tmux session dietro un terminale non c'entra: vive nel
  container, non nel renderer.
- **`manage_downloads action=download`** — il permesso `downloads` c'era già e
  veniva usato solo per leggere. Scarica col cookie jar del browser: un file
  dietro login arriva nei Download senza far passare i byte dal bridge.

Verifica: 187 test unit (174 + 13). La prova dal vivo su ChromeOS resta legata
all'arrivo della versione via store o all'estensione unpacked.

Payload `tools/list` core: da ≈8,6k a ≈9,1k token.

## 1.14.0 — 2026-07-31

Il necessario per posizionare le finestre su più monitor. Nessun tool nuovo:
tre parametri su tool esistenti, 62 tool (33 core) invariati.

La scoperta che ha orientato il taglio: le sessioni del Terminale ChromeOS
risultano **già consolidate** in una finestra sola (verificato dal vivo: una
finestra, cinque schede-sessione). Il pezzo mancante non era spostare le schede
— è `move_tab`, che resta per le finestre nuove che garcon apre — ma sapere
**dove stanno le finestre** e metterle dove servono.

### `get_tabs(include_windows: true)`
Prima riportava solo le schede: per decidere dove mettere una finestra si poteva
solo indovinare. Ora aggiunge le finestre con posizione, dimensioni, `state`,
`type`, conteggio schede e un flag **`scriptable`** — dice se la finestra ha
almeno una scheda `http(s)`/`file:`, cioè se `tile_windows` può leggerci l'area
del monitor o serve passargliela. Su una scrivania multi-schermo `left` è ciò
che identifica il monitor.

### `viewport_resize(left, top, state)`
Sapeva ridimensionare, non collocare: su un monitor solo basta, su tre no.
`state` viene applicato **prima** dei bounds — una finestra massimizzata li
accetta e li ignora — e la risposta riporta la geometria reale della finestra
dopo la chiamata, perché il window manager può accettare e non applicare.

### `tile_windows(area)`
L'affiancamento leggeva l'area del monitor da una scheda scriptabile, e le
finestre del Terminale hanno solo schede `chrome-untrusted://`: il caso per cui
il tool era nato restava senza risposta. Con `area` esplicita
(`{left, top, width, height}`) la lettura viene saltata del tutto.

Verifica: 174 test unit. La prova dal vivo su ChromeOS resta da fare: il browser
esegue la 1.11.0 dello store, che non ha nulla di tutto questo — serve
l'estensione unpacked o l'arrivo di questa versione via store.

Payload `tools/list` core: da ≈8,5k a ≈8,6k token.

## 1.13.0 — 2026-07-31

### `tile_windows`: affiancare le finestre su un monitor
Divide l'area utile di uno schermo in parti uguali che non lasciano spazi vuoti.
`layout` fra `grid`, `columns` e `rows`, `padding` opzionale, e la selezione
delle finestre per id o per tipo.

**Solo finestre di Chrome**: un'estensione non può toccare le altre
applicazioni, e su ChromeOS non esiste un'API che glielo permetta.

Su più monitor "lo schermo" non esiste senza dire quale, quindi il monitor si
sceglie indicando una finestra che ci sta sopra (`reference_window_id`, altrimenti
quella con il focus).

Due scelte non ovvie:

- **Nessun permesso nuovo.** La via canonica sarebbe `chrome.system.display`, ma
  è un permesso install-time: su un'estensione già pubblicata significa una nuova
  revisione e il possibile ri-consenso degli utenti installati, per un dato che
  il DOM offre gratis. L'area si legge da `screen.availLeft/availTop/availWidth/
  availHeight` eseguito in una scheda della finestra di riferimento. Il prezzo è
  dichiarato: serve almeno una scheda `http(s)` o `file:` fra le finestre
  bersaglio — le pagine `chrome://` e `chrome-untrusted://` non accettano
  injection — e in mancanza il tool lo dice invece di inventare misure.
- **Il resto della divisione intera viene distribuito, non buttato.** Tre finestre
  su 1000px fanno 333 e avanza 1: scartarlo lascerebbe una striscia di scrivania
  scoperta, cioè esattamente ciò che un affiancamento dovrebbe eliminare. Il resto
  va un pixel per volta sulle prime tessere, quindi le larghezze differiscono al
  massimo di 1px e lo spazio resta pieno. La geometria è una funzione pura in
  `extension/lib/tile-layout.js` con otto test, inclusi sovrapposizioni e
  copertura totale.

Come per `move_tab`, la risposta confronta richiesto e ottenuto (`applied`): il
window manager può accettare una richiesta e ignorarla, e una finestra rimasta
ferma altrimenti passerebbe per affiancata. Le finestre massimizzate vengono
riportate a `normal` prima, perché in quello stato i bounds vengono accettati e
non applicati.

62 tool, 33 core. Il payload `tools/list` del core passa da ≈8,1k a ≈8,5k token.

## 1.12.0 — 2026-07-30

### Pubblicazione sullo store automatizzata
`.github/workflows/publish-extension.yml`: a ogni tag `v*` gira la suite,
verifica che il manifest dica la stessa versione del tag, costruisce lo zip e
chiama `tools/cws-upload.mjs --publish` con le credenziali dai secret del repo.
Motivo: la pubblicazione manuale è stata dimenticata per quattro versioni — lo
store è rimasto alla 1.7.0 mentre il repo arrivava alla 1.12.0. Un compito che si
ricorda è un compito che prima o poi si scorda.

`cws-upload.mjs` ha ora anche `--status` (stato della bozza sullo store) e
`--publish-only`, che serve a distinguere due situazioni che l'API confonde in un
solo messaggio: "in revisione" (si aspetta) e "pronta da pubblicare" (manca solo
la chiamata).

### `move_tab`: spostare una scheda in un'altra finestra
`chrome.tabs.move`. Parametri: `tab_id` e `window_id` obbligatori, `index`
opzionale (default `-1`, in fondo). La scheda non viene ricreata: conserva id,
cronologia e stato della pagina.

Nasce per consolidare le finestre del Terminale ChromeOS, dove garcon apre ogni
sessione in una finestra separata. Il caso che resta **da verificare sul campo**
sono le schede `chrome-untrusted://terminal`: su quello schema
`chrome.tabs.create` è vietato, mentre `move` non crea nulla e potrebbe quindi
essere permesso. Se Chrome rifiuta, l'errore arriva al chiamante **testuale** —
non riscritto, non aggirato: è il dato che si sta cercando, e una parafrasi lo
distruggerebbe.

Due dettagli che il tool dichiara invece di lasciar scoprire:
- entrambe le finestre devono essere normali; Chrome rifiuta lo spostamento
  verso una popup o una finestra di app;
- la risposta porta `same_window`, perché una chiamata accettata che lascia la
  scheda dov'era altrimenti passerebbe per un successo.

61 tool, 32 core. Il payload `tools/list` del core passa da ≈7,9k a ≈8,1k token.

### Invariante sui parametri, ristretta dove vale
`move_tab` è il primo tool con `tab_id` **obbligatorio**: lì non esiste il
contratto del target implicito, e la descrizione deve dire "quale scheda", non
"se omesso vale quella di sessione". Il test che pretendeva un testo unico per
`tab_id` ora confronta solo le occorrenze opzionali, e ne è stato aggiunto uno
che vieta di promettere un default su un parametro che non si può omettere.

## 1.11.1 — 2026-07-30

Solo testi. Il changelog della 1.11.0 diceva "cinque capacità **prese da**" un
altro progetto: dichiarava più di quanto fosse successo. Quel che è passato sono
decisioni di progettazione — nessun codice: il confronto riga per riga del
renderer markdown dà **zero righe significative identiche** su 40 e 73, contro un
substrato diverso (API dell'estensione contro CDP). Su tre punti l'implementazione
fa l'opposto: albero percorso per blocchi invece di selettore piatto, intestazioni
vere invece di segnaposto, troncamento dichiarato invece che silenzioso.

Il perché tecnico resta dov'era: i tre difetti dei renderer DOM→markdown sono
ancora fissati come test, e la ragione per cui `save_to` è opt-in per chiamata
invece che automatico è ancora scritta.

Nessun cambiamento funzionale. L'estensione è identica alla 1.11.0 a meno del
numero di versione, quindi **non viene ricaricata sul Chrome Web Store**: lì la
1.11.0 è in review, e sostituirla azzererebbe l'attesa senza cambiare una riga di
ciò che gira nel browser.

## 1.11.0 — 2026-07-30

Cinque capacità che mancavano, tutte come **parametri di tool esistenti** e
nessun tool nuovo: `Tool Count` 2/5 è l'unico rilievo Glama stabile su tre
misurazioni, e nessuna di queste lo giustificava.

### `click` con tasto destro e doppio click
`grep -c "dblclick\|contextmenu" extension/service-worker.js` restituiva **0**.
Ora `button: 'right'` emette `contextmenu` — i menu contestuali delle pagine lo
ascoltano, quello nativo del browser no da un evento sintetico — e `count: 2`
emette `dblclick` dopo i due click, che è ciò che seleziona una parola o apre un
editor inline. `dblclick` non è implicito nei due click: va emesso a parte.

### `wait_for` attende un testo
`condition: 'text'`. Si poteva già fare con `condition: 'function'`, ma quella
strada richiede il toggle "Allow user scripts" e un'espressione scritta a mano.
Restituisce anche il contesto attorno alla prima occorrenza, per confermare di
aver trovato la cosa giusta senza restituire la pagina.

### `viewport_resize` sa leggere
`action: 'get'` riporta il viewport senza ridimensionare. Toglie la toppa che la
descrizione del tool stesso ammetteva: *"measure it with execute_js if the exact
number matters"*.

### `read_page(mode: 'markdown')`
Struttura preservata a una frazione del costo di `html`. L'idea è loro,
l'implementazione no — la loro ha tre difetti che qui sono test:

- il selettore piatto include sia `a` sia `li`, quindi `<li><a>x</a></li>` esce
  **due volte**; qui l'albero è percorso per blocchi;
- le tabelle sono troncate a 10 righe × 3 colonne con un'intestazione finta
  `| Table Content |` che butta via gli header veri; qui gli header sono quelli
  della pagina, il cap è 50 righe e viene **dichiarato**, con il rimando a
  `extract_table` e al suo filtro server-side;
- taglio secco a 50.000 caratteri senza dirlo.

Preso invece tale e quale il loro trattamento delle immagini: sommario di quante
sono ≥100×100, riferimenti inline per quelle ≥50×50 con le dimensioni, icone
sotto soglia scartate.

### `save_to` su `read_page`, `extract`, `screenshot`
Il payload va su disco e nel contesto resta il percorso più un sommario. Loro lo
fanno automaticamente a ogni azione, scrivendo quattro file; qui è opt-in per
chiamata, perché scrivere file per chi non li leggerà è una tassa, e
chrome-bridge non controlla la session dir del client.

### Costo
60 tool, 31 core, invariati. Il payload `tools/list` del core passa da ≈7,6k a
≈7,9k token. `save_to` e `markdown` servono a restituirne molti di più di quanti
ne costino, sulle pagine grandi.

## 1.10.1 — 2026-07-30

### Gli ultimi cinque tool sotto la A
`type_text`, `wait_for`, `highlight_elements`, `session_fixture`,
`viewport_resize`. Ogni riscrittura corregge il difetto che l'audit citava, e
ogni affermazione aggiunta è stata verificata nel sorgente, non dedotta:

- **`wait_for` su timeout non solleva**: restituisce `found: false` con una
  ragione (`service-worker.js:1453`). Non era scritto da nessuna parte, e un
  chiamante che ignora il campo procede come se l'attesa fosse riuscita. Ora la
  descrizione porta anche i default reali: 10s per element e function, 15s per
  navigation e network_idle.
- **`type_text` sostituisce, non accoda**, assegna attraverso il setter nativo
  perché gli input controllati di React registrino il cambio, e poi emette
  `input` e `change`. `mode=keys` emette invece keydown/input/keyup per
  carattere: serve ad autocomplete e campi mascherati.
- **`session_fixture` ha un'azione `list`** che non era mai stata nominata. E
  `save` sovrascrive senza chiedere, mentre `restore` scrive sopra ciò che c'è
  invece di azzerare prima.
- **`viewport_resize` ridimensiona la finestra, non il viewport**: quello
  renderizzato resta più piccolo dell'altezza della barra del browser. `width` e
  `height` sovrascrivono ciascuno la propria metà del preset.
- **Gli overlay di `highlight_elements` sono nodi DOM iniettati**: un reload li
  perde, e ogni chiamata azzera quelli precedenti invece di accumularli.

`test/unit/tool-descriptions.test.js` verifica che questi cinque fatti restino
nelle descrizioni: sono i comportamenti che cambiano l'esito di una chiamata.

Costo: il payload `tools/list` del core passa da ≈7,4k a ≈7,6k token.

### Nota su cosa NON è stato inseguito
`Server Coherence` di Glama è passata da A a C fra due release senza che un
singolo tool cambiasse nome: `Naming Consistency` da 5/5 ("No mixing of
conventions") a 2/5 ("Tool names lack a consistent pattern"), `Tool Count` da 3/5
"justified by the broad scope" a 2/5 "excessively large" con gli stessi 60 tool.
È un giudizio LLM rigenerato a ogni release, con varianza di tre punti su cinque
a input costante. Le azioni che chiederebbe — rinominare tool pubblici,
cancellarne di utili — danneggerebbero un'estensione con utenti installati per un
numero che si muove da sé. Non è stato inseguito, e non va inseguito.

## 1.10.0 — 2026-07-30

### Ogni parametro documentato: copertura da 35% a 100%
L'audit di Glama misura la dimensione `Parameters` come copertura letterale dei
`.describe()`: su `http_auth`, *"three parameters with 0% description coverage"*,
voto 1/5. Erano 88 parametri descritti su 254, con 17 tool a copertura zero.
Ora sono 254 su 254.

Non è prosa aggiunta per far numero: lo schema JSON dichiara la struttura (tipo,
enum, default) ma non l'intento. `selector` non diceva che `">>>"` perfora lo
shadow DOM, `tab_id` non diceva cosa succede se lo ometti, `set_storage.action`
non diceva che `clear` ignora `key` e cancella tutto. Sono le informazioni per
cui l'agente spendeva una chiamata in più.

`tab_id` e `frame_id` compaiono in 54 e 12 tool: hanno un testo unico condiviso, e
`test/unit/tool-parameters.test.js` fallisce se divergono — oltre a fallire se un
parametro qualsiasi non ha descrizione, o se una descrizione supera 130 caratteri
(la stessa rubrica pesa la concisione).

### Confini fra tool gemelli, dopo una regressione
La 1.9.0 ha fatto scendere `Disambiguation` da 5/5 a 4/5, e la causa era nostra:
avevo messo rimandi incrociati ("per le tabelle usa extract_table", "per CLS usa
web_vitals") che hanno reso visibile una vicinanza fra tool prima non notata.
Ora ognuno dichiara il proprio confine invece di delegarlo al gemello:
`screenshot` è il solo viewport, `element_screenshot` il ritaglio più economico,
`get_performance` copre "quanto è arrivato veloce il documento",  `web_vitals`
"quanto è stabile e reattivo dopo il load", `extract_table` il markup tabellare,
`extract` le strutture ripetute non tabellari.

Il rimando da `read_page` a `extract_table` resta: quello previene l'errore da
50.070 byte contro 236 documentato in `bench/RESULTS.md`, e vale più di un punto
di rubrica.

### Costo, dichiarato
Il payload `tools/list` del set core passa da ≈5,7k a ≈7,4k token, ed è quasi il
doppio dei ≈3,8k della 1.8.0. Sul benchmark `form` sono circa +8% di cache read
per turno. Il vantaggio misurato non è mai stato la dimensione del prefisso ma il
numero di turni (2,75×); il README ora riporta entrambi i numeri e dice che sulla
sola dimensione del prefisso Playwright MCP è più snello.

## 1.9.0 — 2026-07-30

### `http_request` — richieste HTTP con i cookie dell'utente
La fetch parte dal service worker dell'estensione con `credentials: 'include'`,
quindi porta la sessione dell'utente: scarica fatture, JSON e export CSV da
portali autenticati, dove la stessa richiesta fatta dal server Node riceve la
pagina di login. Con `save_to` i byte vanno su file invece che nel contesto — è
anche il modo di leggere un PDF, che Chrome apre in un viewer dove nessun content
script entra (su una tab PDF `read_page` restituisce
`Cannot access a chrome-extension:// URL of different extension`).

### `navigator.userAgent` emulabile
`emulate_media` accetta `user_agent` e sovrascrive `navigator.userAgent`,
`appVersion` e `platform` nel MAIN world. Copre metà del problema per scelta
dichiarata: l'header della richiesta si cambia già con
`network_rules(action=modify_header)`, e ora la descrizione lo dice invece di
lasciar credere all'agente di aver cambiato entrambi. Nessun tool nuovo: stesso
meccanismo e stesso `reset` delle altre emulazioni.

### Nessun tool nuovo per i cookie: c'erano già
L'audit Glama segnalava "missing dedicated cookie management". Falso negativo:
`get_storage` legge i cookie (`type: 'cookies'`, con flag e scadenze) e
`set_storage` li scrive con path, domain ed expires. Non mancava la funzione,
mancava nella descrizione — corretto.

### 12 descrizioni riscritte
Le nove sotto 3.0/5 nell'audit Glama più `get_tabs`, `create_tab` e
`full_page_screenshot`. `read_page` era "Read the content of a Chrome tab page":
37 caratteri, mentre le istruzioni del server avvertono che su una tabella grande
costa decine di migliaia di token — un avviso che l'agente legge una volta
all'inizio e non nel momento in cui sceglie. Ora ogni descrizione dice cosa
cambia, cosa non è persistito e quando conviene un altro tool.
`test/unit/tool-descriptions.test.js` fissa un pavimento di 60 caratteri e
verifica che i tool distruttivi e quelli costosi lo dichiarino in prosa.

### Conteggio e costo, misurati
60 tool (31 core). Il payload `tools/list` del set core passa da ≈3,8k a ≈5,7k
token: ≈784 dalle annotations, il resto dalle descrizioni. È un aumento voluto —
il vantaggio misurato sta nei turni (2,75×), non nella dimensione del prefisso —
ma ribalta il confronto sugli schemi con Playwright MCP (≈4,6k a luglio 2026),
e il README ora lo dice invece di citare il numero vecchio.

### Annotations MCP su tutti i 60 tool
Nessun tool le dichiarava (erano 59 prima di `http_request`). Sono l'unico modo che l'agente ha di sapere cosa fa
un tool al mondo *prima* di chiamarlo: senza `readOnlyHint`, `click` e
`read_page` si equivalgono al momento della scelta. Ora ogni tool dichiara tutti
e quattro gli hint, da una tabella sola (`TOOL_ANNOTATIONS`) applicata dallo
stesso wrapper che filtra le capability — se fossero state aggiunte solo al ramo
`caps === 'all'`, con `--caps core` (il default di chi installa) sarebbero
sparite in silenzio.

`destructiveHint: true` è riservato a ciò che distrugge davvero: `tab_action`
(chiude una tab dell'utente), `set_storage` e `session_fixture` (sovrascrivono
cookie e storage), `save_page` (sovrascrive un file), `read_console` con
`clear:true` (cancella il buffer), `execute_js` (codice arbitrario).

Costo misurato sul payload `tools/list`: +784 token con `caps=core` (+18,9%),
cioè +1,9% della componente cache read del benchmark `form`. La variante
"emetti solo i valori diversi dal default dello spec" risparmierebbe 173 token
ma lascerebbe `annotations: {}` proprio su `execute_js` e `tab_action`, il cui
profilo coincide con i default — indistinguibile da nessuna annotation. Scartata:
un turno di quel benchmark costa ~41,5k di cache read, quindi una sola scelta di
tool evitata ripaga l'overhead ~8,8 volte.

## 1.8.0 — 2026-07-29

Correttezza, sicurezza e onestà dei numeri, dopo un audit a tappeto
(`docs/ANALISI-2026-07-25.md`).

### Tool che mentivano al modello — corretti
- **`monitor_network` consegnava le richieste più VECCHIE** dicendo "most recent":
  a buffer pieno l'estensione scartava le richieste *nuove*. Ora è un ring buffer
  che scarta le vecchie, come già faceva `read_console`. Stesso difetto corretto
  in `watch_dom`.
- **`clear:true` distruggeva voci mai consegnate**: `read_console(clear:true, limit:50)`
  mostrava 50 messaggi e cancellava gli altri 950, e con `level:'error'` cancellava
  anche log/warn/info. Ora `clear` rimuove solo ciò che è stato restituito, e solo
  del level richiesto.
- **`read_console` non distingueva "pagina pulita" da "hook mai installato"**:
  rispondeva `count: 0` senza contesto e il modello concludeva che non c'erano
  errori. Ora restituisce `hooked` e una `note` esplicita, come già facevano
  `web_vitals` e `list_event_listeners`.
- **Il troncamento produceva JSON non parsabile**: il taglio per carattere spezzava
  la stringa a metà valore su ogni path `format=json`/`har`. Ora si riducono gli
  *elementi* (ricerca binaria sul prefisso più lungo che sta nel cap) e il payload
  dichiara `shown`/`total`/`truncated`.
- **Il messaggio di troncamento suggeriva `max_length` a 56 tool su 59 che non lo
  espongono**: il modello ritentava con un parametro inesistente. Ora il rimedio
  nomina il parametro reale del tool chiamante.
- **Race su `injectedTabs`**: l'hook di rete poteva finire sul documento morente e
  `monitor_network` restava a zero in silenzio fino alla navigazione successiva.
  Il tracking per-tab è stato eliminato in favore dell'always-inject idempotente
  già usato da `watch_dom`.
- **`session_record` poteva perdere uno step**: gli append erano fire-and-forget e
  un comando registrato poteva non essere sul disco quando `stop` tornava — uno
  step mancante rende un replay silenziosamente sbagliato. Le scritture sono ora
  serializzate e `stop` le attende.

### Sicurezza
- **Bind su `127.0.0.1` di default** (era `0.0.0.0` incondizionato). L'esposizione
  in rete è opt-in con `CHROME_BRIDGE_HOST`/`--host` per il port-forward Crostini.
  Con bind loopback una `ext_init` non-loopback viene rifiutata.
- **Il token è richiesto anche su `relay_init`**: proteggeva solo `ext_init`, quindi
  qualunque processo locale otteneva `execute_js` nella sessione autenticata del
  browser aggirando il segreto condiviso.
- `maxPayload` del WebSocket portato da 100 MiB a 32 MB.

### Robustezza
- **`stop()` non ritorna più mai**: un peer che completava l'handshake durante lo
  shutdown restava OPEN, `wss.close()` non richiamava e il processo MCP richiedeva
  SIGKILL. Ora si terminano tutti i socket del server (non i due Set tracciati),
  le nuove connessioni sono rifiutate durante lo shutdown, e un timer di sicurezza
  garantisce la chiusura.
- **Handler di shutdown registrati prima del launch** + `uncaughtException`: un
  segnale durante l'avvio lasciava Chromium e il profilo temporaneo orfani.
- **Relay: ack `relay_init_ok`**. Una porta occupata da un processo che non è
  chrome-bridge fallisce con un messaggio azionabile invece di far morire il primo
  comando dopo 30s. Se l'ack non arriva il peer viene sondato con un comando reale
  prima di dichiararlo estraneo: un primary chrome-bridge *precedente* a questa
  versione non conosce `relay_init_ok`, e durante un aggiornamento è il caso
  normale (verificato dal vivo contro un server 1.7.0 ancora attivo). L'ack porta
  anche `ext_connected`, così in relay mode `get_status` non dichiara più
  `connected: true` senza estensione collegata.
- **Version skew visibile**: `ext_init` porta la versione dell'estensione, esposta
  in `get_status` come `extension_version` e loggata quando divergono.
- **Timeout di trasporto ≥ timeout richiesto dal chiamante**: `wait_for --timeout 90000`
  moriva a 60s con un messaggio che il modello leggeva come "elemento non comparso".
- **`sessionTabId` invalidato e un ritentativo** quando l'utente chiude a mano la
  tab di sessione (prima ogni comando falliva fino al `navigate` successivo).
- Errori azionabili: "extension not connected" e i timeout ora nominano host, porta,
  mode, tab e la prossima azione da provare.

### Token e turni
- **`instructions` del server**: aggiunte due clausole imperative su `fill_form`
  (un turno invece di N) e su `extract_table`/`extract` al posto di `read_page`.
  Misurato: 3 call contro 9 sullo stesso form, a parità di byte.
- **`full_page_screenshot` era l'unico output fuori da ogni cap**: restituiva fino a
  10 immagini (~4 MB base64, ~27k token). Ora `max_segments` (default 3) e
  `segment_offset`, con il costo dichiarato nella descrizione.
- `read_console`, `monitor_network` e `watch_dom` applicano `limit` **in pagina**:
  il WebSocket non trasporta più 1000 voci per consegnarne 100.
- `screenshot_diff`: l'immagine di diff passa dal cap a 1568px come ogni altro
  screenshot, ed è omessa quando non c'è differenza.

### Nuove capability
- **`network_rules` sui response header** (`header_target: 'response'`): rimuovere
  `content-security-policy` e `x-frame-options`, iniettare CORS — tre dei blocchi
  più frequenti in sviluppo locale, a costo zero di nuovi permessi.
- `get_status` restituisce `host`, `extension_version`, `caps_active`,
  `caps_available`, `session_tab_id`: un agente che non trova un tool può ora
  scoprire che esiste ma è in un gruppo disattivato.

### CLI
- **Nessun troncamento su output JSON o in pipe**: la nota per umani rendeva il
  JSON non parsabile da `jq`.
- **Coercizione dei valori solo sulle chiavi numeriche/booleane**: `--text 00185`
  diventava `185` e `--code 42` diventava un numero invece di sorgente JS.

### Progetto
- `npm test` esegue gli unit (Chrome-free, ~22s, 109 test); `npm run test:e2e` per
  l'e2e con Chrome. Prima `npm test` pretendeva Chrome e chi clonava non otteneva
  un verde.
- `tools/measure-schema.mjs` (`npm run measure`): misura deterministica del costo
  di schema, fonte di verità unica. `test/unit/tool-counts.test.js` fallisce se i
  documenti divergono dal conteggio reale.
- Conteggio tool allineato: `package.json` diceva 56, il `Dockerfile` esponeva 30
  tool ai registry MCP contro i 59 dichiarati, `install.sh` registrava senza
  `--caps` (30 tool su 59 per chi installava).
- `install.sh`: preflight sulla porta e istruzioni corrette su ChromeOS/Crostini
  (dove l'estensione unpacked viene scartata a ogni reboot).
- `chrome-bridge-plan.md` archiviato in `docs/history/` con header **SUPERSEDED** e
  senza la direttiva che istruiva Claude a rieseguirlo: conteneva la versione a 8
  tool di `tools.js` e un agente poteva regredire il repo applicandola.
- L'hook `SessionStart` con `git pull` spostato in `.claude/settings.local.json`:
  in `settings.json` viaggiava con ogni clone e bloccava la sessione ai contributori.
- **`bench/RESULTS.md` riscritto**: la riga `heavy` pubblicava solo le run post-fix
  contro un arm `cic` non ri-eseguito. Ritirata, con la regola di inclusione ora
  scritta e `aggregate.py` che segnala run scartate e confronti non appaiati. Il
  risultato sul task `form` (2,75× turni, 2,28× costo) è confermato.

## 1.7.0 — pubblicata sul Chrome Web Store (listing: "Version 1.7.0")

### Popup ridisegnato
- Tema automatico dark/light (`prefers-color-scheme`), layout 320px.
- Warning "Allow user scripts" prominente con fix 1-click: bottone che apre direttamente la pagina dell'estensione in `chrome://extensions`.
- Card **Pagina corrente**: errori console e LCP/CLS (dai buffer dell'instrumentation, se attiva) + stack tecnologico euristico (React, Vue, Next.js, WordPress, Vite, … — global e meta note, best-effort).
- Telemetria di sessione: contatore tool call, ultimo tool con età, ultimi 5 errori con orario (persistita in `chrome.storage.session`, si azzera al riavvio del browser).
- Azioni: **Riconnetti** (chiude e riapre il WS con la config corrente), **Diagnostica** (copia un report JSON negli appunti per issue/supporto). Porta/token/instrument collassati dietro ⚙.

### Server
- Handshake `ext_init_ok { version }` in risposta a `ext_init`: il popup mostra versione extension e server affiancate.

## 1.6.0 (2026-07-14 — published on the Chrome Web Store)

- **Launch mode — headless & CI**: `node server/index.js --launch [--headless]` starts a dedicated Chromium with an ephemeral profile and the extension loaded unpacked, on an ephemeral WS port (no conflict with your everyday bridge). Isolated, reproducible sessions; combine with `replay` + `assert` for zero-token CI smoke tests. In launch mode `execute_js`/`wait_for(function)` run through a `new Function` fallback (no userScripts toggle in a fresh profile) — pages with a strict CSP need a `network_rules` header strip first. The Web Store package is unaffected: the fallback only activates in launch-mode copies.
- **Capability groups**: the MCP server registers the 30 core tools by default. Enable more with `--caps audits,visual,network,storage,dom,files` (or `CHROME_BRIDGE_CAPS`); `--caps all` restores the full 59.
- **Refs**: `get_interactives`, `navigate` and `find_text` return short refs (`n1`, `n2`…) that `click`/`type_text`/`hover` accept in place of a CSS selector.
- **Act-from-result**: `navigate` attaches a capped preview of the page's interactive elements; `find_text` attaches the ones nearest the first match. `click`/`fill_form` report a `page_changed` {url, title} delta when something changed.
- **Session tab default**: commands without `tab_id` target the tab last navigated/created by the session instead of the user-visible active tab — automation no longer collides with what you're doing in Chrome meanwhile.
- **`extract`**: pull repeated structured data (rows, cards, lists) in one call — item selector plus per-field relative selectors, parsed server-side. Deterministic, no LLM round-trips per item.
- **Record & replay**: `session_record` captures the session's commands as jsonl; `chrome-bridge replay --file flow.jsonl --vars '{"user":"jane"}'` re-runs the flow in a single process with `{{var}}` substitution — repeat runs cost zero model tokens.
- **`assert`**: polling assertions (element/text/count/url/title, substring or `/regex/`). Recorded flows replay as smoke tests: a failed assert marks the step ERR and sets exit code 1.
- **Response stubbing**: `network_rules action=stub` serves synthetic bodies (status, content-type) for matching requests via a local helper server — API mocking beyond block/redirect/headers. MCP-session only.
- Fixes: a11y audit now flags images with a *missing* `alt` as errors (was mis-detected as decorative); baseline cap race in `screenshot_diff`; diagnostic warning when the extension drops a message on a closed WebSocket.

## 1.5.0

- **Chrome Web Store ready** — zero `eval`: `execute_js` and `wait_for` (`condition=function`) run user code through the official `chrome.userScripts.execute()` API. One-time setup: enable **"Allow user scripts"** in `chrome://extensions` → Chrome Bridge → Details (Chrome 138+; on 135-137 enable Developer Mode). The popup warns when the toggle is off; every other tool works regardless.
- **Background captures — no more focus stealing**: `screenshot`, `full_page_screenshot`, `element_screenshot` and `screenshot_diff` activate the target tab *without* bringing the Chrome window to the foreground, then restore the previously active tab (and minimized state).
- **No more hanging captures**: on ChromeOS a fully occluded window can stop producing frames; captures now fail after 10s with a clear message instead of hanging forever.
- **`execute_js` runs in the MAIN world** by default (page variables and injected `<script>` tags behave as expected), with `USER_SCRIPT` world fallback. Page CSP no longer blocks it — code is injected, not `eval`'d.
- Requires **Chrome 135+** (was 111+).
