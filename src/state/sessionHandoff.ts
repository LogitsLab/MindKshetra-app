/**
 * In-app handoff for "open this conversation".
 *
 * Chat session ids are capability tokens: whoever holds one can read the
 * transcript and add to it. The Madhav screen therefore never adopts a
 * `?session=` param on its own, since a crafted mindkshetra:// link could
 * supply one and bind this device to someone else's conversation. A row in
 * the Madhav tab or history marks the id here just before navigating, and
 * the screen opens it only when the param matches what was marked.
 */
let pending: string | null = null;

export function markSessionToOpen(id: string): void {
  pending = id;
}

/** True once for the id that was marked; clears the mark either way. */
export function consumeSessionToOpen(id: string | undefined): boolean {
  const ok = Boolean(id) && pending === id;
  pending = null;
  return ok;
}
