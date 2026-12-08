# Bozza: commento per hashgraph-online/hol-guard#8079

Da leggere a Franz prima di pubblicarla; non pubblicata. Compito
chrome-bridge-guard-19-11, 19/11/2026.

Nota: 1.32.6 ha il bin npx che non parte (corretto in 1.32.7): il comando cita la 1.32.7; il JSON al tag v1.32.6 è identico.

Nota: la PR è stata chiusa dal suo autore (wondermuse) alle 13:45 del 19/11,
11 minuti dopo l'apertura, senza merge e senza un commento che dica perché.
Il commento si può lasciare lì (la PR chiusa accetta commenti) o, se l'autore
ne apre una nuova, spostarlo su quella.

Il testo sotto la riga va incollato così com'è.

---

Thanks for writing this, and for the care in the description. A few notes for accuracy, plus two things that should make the profile easier to keep in sync.

**Full inventory, no live capture needed.** As of chrome-bridge-mcp 1.32.7, `npx -y -p chrome-bridge-mcp@1.32.7 chrome-bridge list-tools --format json` prints all 69 tools (the 46 core ones plus the 23 in optional groups) with `name`, `group`, `description`, `annotations` and `inputSchema`, exactly as `tools/list` sends them. It needs neither the server nor Chrome. The 1.32.6 output is here: https://github.com/frsorrentino/chrome-bridge/blob/v1.32.6/docs/hol-guard-tools-1.32.6.json

**No more `$schema`.** Since 1.32.6, `tools/list` no longer puts the draft-07 `$schema` at the top of each input schema, so the export can go to the Builder as it is.

**Annotations.** Every tool already declares the four MCP hints (`readOnlyHint`, `destructiveHint`, `idempotentHint`, `openWorldHint`). Guard could map them to a state, for example review on `destructiveHint` or `openWorldHint`, so new tools land in the right place without a hand edit. I rechecked the hints of the 12 tools on your review list against the code. Your list matches: all 12 are not read-only. In 1.32.6, `click`, `press_key`, `fill_form`, `handle_dialogs`, `clipboard` and `network_rules` are now `destructiveHint: true`, and `upload_file` is `openWorldHint: true`.

**`get_status` is not read-only.** It reports the bridge, but `get_status({ enable: [...] })` also turns optional groups on during the session. So "some groups load only in specific setups" is not quite right: any session can load all 69 tools. Among the optional ones, `get_storage`, `set_storage`, `session_fixture` (cookies and storage) and `http_auth` (credentials) are the ones I would review. For `get_status` itself, review, or allow only when `enable` is absent, would match what it does.

Thanks again. Happy to look at a new revision.
