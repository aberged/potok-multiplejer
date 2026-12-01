// Commit and reveal for battleship's hidden fleet. When a player sits down
// they publish the hash of their fleet with a random salt; once the game is
// over they publish the fleet and the salt, and every client hashes them
// again. The hash names the game and the player, so a commit cannot be
// carried over from another game. @noble/hashes is synchronous, so the check
// stays inside the pure fold (and needs no crypto.subtle in the frame).

import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js';

export function sha256Hex(text: string): string {
  return bytesToHex(sha256(utf8ToBytes(text)));
}

/** The commit of a fleet (its canonical text) with a salt, for a game and a player. */
export function commitOf(g: string, profileId: number, fleet: string, salt: string): string {
  return sha256Hex(`bs1|${g}|${profileId}|${fleet}|${salt}`);
}

/** 16 random bytes as 32 hex digits. */
export function newSalt(): string {
  return bytesToHex(crypto.getRandomValues(new Uint8Array(16)));
}
