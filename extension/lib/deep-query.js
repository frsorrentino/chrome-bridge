/**
 * Fonte unica di deepQuery e deepQueryAll, i resolver dei selettori con ">>>".
 *
 * Ogni func passata a chrome.scripting.executeScript viene serializzata: un
 * helper definito fuori non esiste nella pagina. Per questo service-worker.js
 * ne porta una copia inline per tool, tra i marcatori «deep-query:begin» e
 * «deep-query:end». Si cambia questo file, poi `node tools/sync-deep-query.mjs`
 * riscrive le copie; test/unit/deep-query.test.js fallisce se divergono.
 *
 * «A >>> B» è un combinatore discendente che attraversa gli shadow root: B si
 * cerca sotto ogni elemento che A trova, nel suo shadowRoot, nel suo light DOM
 * e in ogni shadow root più in basso, a qualunque profondità. Fino alla 1.32.3
 * B si cercava solo nello shadowRoot del primo elemento di A: «main >>> span»,
 * con lo span dentro un componente sotto main, non trovava niente (note
 * observe chrome-bridg-6379570f, chrome-bridg-f262acc4). Le radici di uno
 * scope si visitano a partire dal suo shadowRoot, quindi dove la regola vecchia
 * trovava un elemento deepQuery restituisce lo stesso. Gli shadow root chiusi
 * restano fuori: element.shadowRoot è null.
 *
 * La virgola lega meno di ">>>", come in CSS: «A >>> x, B >>> y» sono due
 * alternative. Fino alla 1.36.2 si spezzava prima su ">>>" e «x, B» diventava
 * uno scope: la prima alternativa non poteva più essere il risultato (nota
 * observe chrome-bridg-365b43c3). deepQuery prende la prima alternativa, nell'ordine
 * scritto, che trova qualcosa: tra alberi shadow diversi l'ordine del
 * documento non è definito. Le virgole tra virgolette, [] o () non separano.
 *
 * Usa il `document` globale, come le copie inline nella pagina.
 */

// deep-query:begin
export function deepQueryAll(sel, firstOnly) {
  if (!sel.includes('>>>')) {
    if (!firstOnly) return [...document.querySelectorAll(sel)];
    const el = document.querySelector(sel);
    return el ? [el] : [];
  }
  const alternatives = [];
  let depth = 0, quote = '', from = 0;
  for (let i = 0; i < sel.length; i++) {
    const c = sel[i];
    if (c === '\\') { i++; continue; }
    if (quote) { if (c === quote) quote = ''; continue; }
    if (c === '"' || c === "'") quote = c;
    else if (c === '(' || c === '[') depth++;
    else if (c === ')' || c === ']') depth--;
    else if (c === ',' && depth === 0) { alternatives.push(sel.slice(from, i)); from = i + 1; }
  }
  if (alternatives.length) {
    alternatives.push(sel.slice(from));
    const union = new Set();
    for (const alt of alternatives) {
      for (const el of deepQueryAll(alt.trim(), firstOnly)) {
        if (firstOnly) return [el];
        union.add(el);
      }
    }
    return [...union];
  }
  const parts = sel.split('>>>').map((s) => s.trim());
  let scopes = [...document.querySelectorAll(parts[0])];
  for (let i = 1; i < parts.length && scopes.length; i++) {
    const last = i === parts.length - 1;
    const found = new Set();
    const done = new Set();
    for (const scope of scopes) {
      // Sotto uno scope già visitato le radici sono già state interrogate.
      let up = scope.parentNode || scope.host;
      while (up && !done.has(up)) up = up.parentNode || up.host;
      if (up) continue;
      done.add(scope);
      const roots = scope.shadowRoot ? [scope.shadowRoot, scope] : [scope];
      for (let r = 0; r < roots.length; r++) {
        for (const el of roots[r].querySelectorAll(parts[i])) {
          if (firstOnly && last) return [el];
          found.add(el);
        }
        for (const el of roots[r].querySelectorAll('*')) if (el.shadowRoot) roots.push(el.shadowRoot);
      }
    }
    scopes = [...found];
  }
  return scopes;
}

export function deepQuery(sel) {
  return deepQueryAll(sel, true)[0] || null;
}
// deep-query:end
