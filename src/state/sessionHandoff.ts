/**
 * In-app handoff for "open this conversation".
 *
 * Chat session ids are capability tokens: whoever holds one can read the
 * transcript and add to it. The Madhav screen therefore never adopts a
 * `?session=` param on its own, since a crafted mindkshetra:// link could
 * supply one and bind this device to someone else's conversation. A row in
 * the Madhav tab or history marks the id here just before navigating; the
 * screen checks the mark while rendering (a pure read, so a discarded render
 * burns nothing) and clears it once it has adopted that conversation.
 */
let pending: string | null = null;

export function markSessionToOpen(id: string): void {
  pending = id;
}

/** Pure check: was this id marked by the app's own lists? */
export function isSessionMarked(id: string | undefined): boolean {
  return Boolean(id) && pending === id;
}

/** Call once the conversation has been adopted. */
export function clearSessionMark(id: string): void {
  if (pending === id) pending = null;
}
