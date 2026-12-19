# Scheda Chrome Web Store: proposta del 19/12/2026

Obiettivo: «Chrome Bridge for Claude Code» deve stare sopra «Chrome Bridge - AI Agent Browser Automation» (siropkin, id `kmhjlnokjigmnimgjjmiahlinjbcebkg`) nelle ricerche che contano, e farsi riconoscere a colpo d'occhio. Il reclamo per il marchio è fermo perché manca un numero di registrazione. Niente di quanto segue è pubblicato: serve l'ok di Franz, voce per voce.

## Misure di oggi (curl sulla pagina pubblica e sulla ricerca dello Store, hl=en, 19/12 19:10)

| | Noi | Copia |
|---|---|---|
| Utenti | 161 | 55 |
| Recensioni | 0 | 0 |
| Versione | 1.36.4 (19/12) | 1.36.172 (18/12) |

Posizione nei primi 10 risultati della ricerca dello Store:

| Ricerca | Noi | Copia |
|---|---|---|
| chrome bridge | 2 | 4 |
| chrome bridge claude | 1 | 5 |
| chrome bridge ai | fuori | **1** |
| claude code chrome | 2 | fuori |
| claude code browser | 5 | fuori |
| claude code mcp | 10 | fuori |
| claude code, claude chrome, mcp browser, browser automation ai agent | fuori | fuori |

Oggi la copia ci batte solo su «chrome bridge ai», perché ha «AI», «Agent» e «Browser Automation» nel nome. Lo Store non ha un campo per le parole chiave: conta il testo di nome, riassunto e descrizione, poi utenti, voti e uso. Le parole che mancano a noi sono quindi «AI» e «browser automation», e vanno messe nel nome e nel riassunto.

Problemi trovati sulla scheda live:
- Il riassunto dice «69 tools» e la descrizione «60 specialized web-development tools»: la descrizione è quella inviata il 28/09 e non è mai stata aggiornata. `docs/store/listing.md` ha già 69.
- L'icona è la stessa della copia: gradiente blu-viola con un ponte sospeso bianco (vedi `icon-compare.png`). Nella lista dei risultati le due schede non si distinguono.

## Da dove passa ogni modifica

| Campo | Dove si cambia | Revisione |
|---|---|---|
| Nome, riassunto (`name`, `description` del manifest), icona della barra | pacchetto: release con l'estensione cambiata (workflow publish-extension) | sì, giorni |
| Descrizione, icona dello Store (128×128), screenshot | Developer Console, a mano (l'API non copre i testi della scheda, la console non si può automatizzare) | sì |

L'icona va cambiata in entrambi i posti, altrimenti Store e barra di Chrome mostrano due icone diverse.

## 1. Nome (massimo 75 caratteri)

- **N1 (consigliato)**: `Chrome Bridge for Claude Code – AI browser automation` (53). «for Claude Code» resta in testa; «AI browser automation» copre la ricerca su cui oggi perdiamo.
- N2: `Chrome Bridge for Claude Code (MCP browser automation)` (54). Più tecnico: prende «mcp browser», perde «ai».
- N3: invariato, `Chrome Bridge for Claude Code`.

## 2. Riassunto (massimo 132 caratteri, è il `description` del manifest)

- **R1 (consigliato)**: `Claude Code drives a tab of your own logged-in Chrome, then hands it back. AI browser automation over local MCP; 69 web-dev tools.` (130)
- R2: `For Claude Code: AI browser automation in the Chrome you already use, logged in. Local MCP, 69 web-dev tools, ChromeOS too.` (122)

## 3. Icona (scelta fra 3, `icon-compare.png`)

- **B · Prompt (consigliata)**: `>_` ambra e bianco su quadrato scuro. Dice «Code» anche a 16 px, ed è l'unica delle tre che non ha più niente in comune con la copia, né il colore né il ponte.
- A · Ponte ambra: tiene il ponte, cambia palette (scuro e ambra). Si distingue dalla copia per il colore, ma a 16 px il ponte diventa una macchia.
- C · Scheda in prestito: finestra del browser con dentro il prompt, su verde. È il racconto più fedele («la tua scheda, guidata da Claude Code»), ma a 16 px i dettagli si perdono.

Nessuna usa marchi di Anthropic o Google, né il loro arancio o i loro colori. File: `icon-{a,b,c}-*.svg` e `-128.png`. Una volta scelta, ne ricavo 16, 48 e 128 per `extension/icons/` e il 128 per la console.

## 4. Descrizione (si incolla nella Developer Console)

```
Chrome Bridge for Claude Code connects Claude Code, Anthropic's coding agent in your terminal, to the Chrome you already use: your tabs, signed in. Claude Code borrows a tab, works in it and hands it back. When a step needs you (a login, a 2FA code, a CAPTCHA, a choice), a banner in the page asks you, and the agent continues after you. It never types your credentials.

AI browser automation without a second browser: no headless instance, no debugging port, no cloud relay. The open-source chrome-bridge MCP server on your machine talks to this extension over a local WebSocket (localhost:8765), and nothing leaves your computer.

Built to spend few tokens: the agent acts on compact element references instead of screenshots, tables are filtered and paginated before they reach the model, and every output is capped.

69 web-development tools:
• Debugging: console logs with stack traces mapped to your source files when the page logs them, which CSS rule sets each style, JS execution, dev-server error overlays, background page watch
• Network: monitor requests, mock, block or redirect them, record and replay API responses with forced errors, HAR export, HTTP requests with your cookies
• Screenshots: viewport, element with zoom, full page, visual regression against a baseline, a design mockup or another URL; captures run in the background without stealing focus
• Audits: accessibility, keyboard navigation, SEO, security headers, broken links, web vitals, unused CSS, CDN cache, cookie consent, tracking pixels
• DOM: selectors that pierce shadow DOM, pages as markdown, interactive elements with refs, forms as filled
• Input: click, type, keys, form filling, drag and drop, file upload; hand the tab back to you when a step needs you
• Tabs and windows: open, navigate, move, tile and lay out windows
• Emulation: media, geolocation, viewport, zoom

Windows, macOS, Linux and ChromeOS (Crostini), any desktop Chrome 135 or newer.

SETUP
This extension is the browser half of the open-source chrome-bridge MCP server. Install the server for Claude Code from https://github.com/frsorrentino/chrome-bridge (npm package chrome-bridge-mcp). The execute_js tool also needs the "Allow user scripts" toggle on the extension's details page (chrome://extensions).

Several extensions share the "Chrome Bridge" name. This one is published by Francesco Sorrentino, and its source is github.com/frsorrentino/chrome-bridge.

PRIVACY
The extension talks only to localhost: no remote server, no analytics, no data collection. Privacy policy: https://frsorrentino.github.io/chrome-bridge/privacy

Chrome Bridge for Claude Code is an independent project, not affiliated with or endorsed by Anthropic or Google. Claude and Claude Code are trademarks of Anthropic.
```

Cosa cambia rispetto alla descrizione live: la prima frase comincia con il nome intero e «for Claude Code»; «AI browser automation» compare una volta, in una frase vera (lo Store penalizza le liste di parole chiave); il numero di tool torna 69; c'è una riga che distingue la nostra da altre estensioni con lo stesso nome, senza nominarle; c'è la riga di non affiliazione, che serve anche se un giorno il reclamo per il marchio riparte. La frase sullo stack mappato è corretta come richiedeva l'osservazione del 28/09: vale quando la pagina registra lo stack.

## 5. Piano per recensioni e utenti

Le regole dello Store vietano recensioni incentivate, scambi di recensioni e richieste ripetute. Restano queste mosse, in ordine di resa attesa:

1. **Una richiesta dentro il prodotto, una sola volta.** Quando un utente ha completato N sessioni (proposta: 20 comandi riusciti in 3 giorni diversi), il popup dell'estensione mostra «Ti è utile? Lascia una recensione» con il link alla pagina delle recensioni, e i tasti «Più tardi» e «No». Una sola richiesta, nessun premio, mai di nuovo dopo un No. Costa una release dell'estensione e un test. Su 161 utenti attivi, anche il 3 % sono 5 recensioni: oggi ne abbiamo 0, e la copia anche.
2. **Il link allo Store dove arrivano gli utenti**: README, pagina npm, sito su github.io e il messaggio «extension not connected», che già lo contiene, con un badge con utenti e voto. Ogni installazione che arriva dal README invece che da una ricerca è un utente che la copia non intercetta.
3. **Le persone che lo usano già**: i colleghi delle issue #8 e #9 e chi ha scritto su GitHub. Glielo chiede Franz di persona, una volta (vedi la regola sulle risposte ai colleghi).
4. **Directory**: Glama, il registry MCP, le liste awesome-mcp e la candidatura alla directory dei plugin portano già al repository. Si può aggiungere il link alla scheda Store dove manca.
5. **Rispondere a ogni recensione** entro pochi giorni: lo Store lo mostra, e conta per chi deve scegliere.
6. **Misurare ogni settimana** la posizione sulle 10 ricerche di questa pagina, con lo script usato oggi (`rank.py`, curl sulla ricerca pubblica): dice se nome e riassunto nuovi hanno spostato qualcosa.

Fuori da questa proposta, perché le decide Franz: un post su Reddit (r/ClaudeAI) o su Hacker News, e il reclamo per il marchio quando avrà il numero di registrazione.

## Cosa serve da Franz

1. Scelta del nome (N1, N2 o N3), del riassunto (R1 o R2) e dell'icona (A, B o C).
2. Ok alla descrizione: la incolla Franz nella Developer Console, con l'icona 128 dello Store.
3. Ok o no al punto 1 del piano (richiesta di recensione nel popup).

Con le scelte fatte: nome, riassunto e icona escono nella prossima release dell'estensione; `docs/store/listing.md` si allinea al testo approvato.
