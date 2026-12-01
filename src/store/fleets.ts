// Battleship fleets kept on this device, by commit. Potok gives each app its
// own localStorage (up to 256 KB); a fleet is about 60 characters. A fleet is
// written before the value that commits to it, so a write whose answer got
// lost never leaves a commit without its fleet. Storage may be blocked, so
// every call is ready for that.

import type { StoredFleet } from '../games/bs/rules';

const PREFIX = 'mp:bs:';
const KEEP_MS = 60 * 24 * 60 * 60 * 1000;

type Saved = StoredFleet & { savedAt: number };

/** Dev only: `?nofleet=1` plays a viewer whose fleets are on another device. */
const hidden = import.meta.env.DEV && new URLSearchParams(location.search).has('nofleet');

export function saveFleet(commit: string, fleet: StoredFleet): boolean {
  try {
    const saved: Saved = { ...fleet, savedAt: Date.now() };
    localStorage.setItem(PREFIX + commit, JSON.stringify(saved));
    return readFleet(commit) !== null || hidden;
  } catch {
    return false;
  }
}

export function readFleet(commit: string): StoredFleet | null {
  if (hidden) return null;
  try {
    const raw = localStorage.getItem(PREFIX + commit);
    if (!raw) return null;
    const saved = JSON.parse(raw) as Partial<Saved>;
    return typeof saved.fleet === 'string' && typeof saved.salt === 'string' ? { fleet: saved.fleet, salt: saved.salt } : null;
  } catch {
    return null;
  }
}

export function removeFleet(commit: string) {
  try {
    localStorage.removeItem(PREFIX + commit);
  } catch {
    // Nothing to do: storage is blocked.
  }
}

/** Forgets fleets of games long gone. */
export function pruneFleets(now = Date.now()) {
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const key = localStorage.key(i);
      if (!key?.startsWith(PREFIX)) continue;
      const saved = JSON.parse(localStorage.getItem(key) ?? 'null') as Partial<Saved> | null;
      if (!saved || typeof saved.savedAt !== 'number' || now - saved.savedAt > KEEP_MS) localStorage.removeItem(key);
    }
  } catch {
    // Storage is blocked or holds something else.
  }
}
