// The game on screen, in the page's address. A frame cannot change the
// address itself: `linkGroup` puts `?at=<id>` there for it. Potok checks only
// that the id is a positive whole number, so the app keeps the id of the
// game's `open` value there. The lobby keeps nothing.
//
// A reload, from another language or a reconnect, or a shared link, then
// opens the app on that game. Entering a game or the lobby is a new entry of
// the browser's history (`push`), so Back and Forward move between them, and
// the app hears of that through `onLinkedGroupChange`.
//
// The fleet editor leaves the address as it was. Potok may refuse
// (`unavailable` for an app in a sheet, `rate_limited` in Safari): the address
// then simply does not follow, and the app works as before.

/** What the address holds, as far as the app knows. */
let linked: number | null = null;

/** The game the address holds now, or null for the lobby. */
export const addressed = () => linked;

export async function readAddress(): Promise<number | null> {
  try {
    const reply = await window.potok.getLinkedGroup();
    linked = reply.ok ? reply.group_id : null;
  } catch {
    linked = null;
  }
  return linked;
}

/** Puts a game (its open's id) in the address, or the lobby for null; nothing when it is there already. */
export function linkTo(openId: number | null, push: boolean) {
  if (openId === linked) return;
  linked = openId;
  window.potok.linkGroup(openId, push ? { push: true } : undefined).catch(() => {});
}

/** Back or Forward brought another entry the app pushed: `show` the game in it, or the lobby. */
export function listenAddress(show: (openId: number | null) => void) {
  return window.potok.onLinkedGroupChange((change) => {
    linked = change.group_id;
    show(change.group_id);
  });
}
