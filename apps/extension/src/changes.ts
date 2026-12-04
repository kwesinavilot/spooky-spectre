/**
 * "Saved data changed" between extension pages. runtime.sendMessage reaches every other extension page but
 * never the page that sent it, so the sender's own listeners are called directly as well. Without that, the
 * Graveyard that deleted a record kept showing it until reload.
 */

const CHANGED = 'graveyard-changed';
const local = new Set<() => void>();

export function announceChange(): void {
  for (const cb of [...local]) cb();
  if (typeof chrome === 'undefined' || !chrome.runtime?.sendMessage) return;
  try {
    // Rejects when no other extension page is open; that is fine.
    Promise.resolve(chrome.runtime.sendMessage({ type: CHANGED })).catch(() => {});
  } catch {
    // Same: no receiver.
  }
}

/** Calls `cb` when saved data changes in this or any other extension page. Returns the unsubscribe function. */
export function onGraveyardChanged(cb: () => void): () => void {
  local.add(cb);
  const listener = (raw: unknown) => {
    if ((raw as { type?: string })?.type === CHANGED) cb();
    return false;
  };
  const runtime = typeof chrome !== 'undefined' ? chrome.runtime : undefined;
  runtime?.onMessage?.addListener(listener);
  return () => {
    local.delete(cb);
    runtime?.onMessage?.removeListener(listener);
  };
}
