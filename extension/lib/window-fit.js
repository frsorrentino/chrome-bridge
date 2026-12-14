/**
 * Riporta i bounds di una finestra dentro l'area utile di un monitor.
 *
 * Chrome rifiuta chrome.windows.update quando più di metà della finestra
 * finirebbe fuori dallo schermo («Bounds must be at least 50% within visible
 * screen space»): viewport_resize passava quell'errore al chiamante, che non
 * sapeva quanto spostarsi (issue #9). La misura si tiene finché ci sta; solo
 * una finestra più grande dell'area viene ridotta. `adjusted` dice se qualcosa
 * è cambiato, così il chiamante lo vede invece di trovarselo.
 *
 * Funzione pura, fuori dal service worker per poterla provare con node --test.
 */
export function fitBounds({ left, top, width, height }, area) {
  const w = Math.min(width, area.width);
  const h = Math.min(height, area.height);
  const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);
  const bounds = {
    left: clamp(left, area.left, area.left + area.width - w),
    top: clamp(top, area.top, area.top + area.height - h),
    width: w,
    height: h,
  };
  const adjusted = bounds.left !== left || bounds.top !== top || w !== width || h !== height;
  return { bounds, adjusted };
}
