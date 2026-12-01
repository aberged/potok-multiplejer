// Writing a message. A call that Potok does not answer within 10 s rejects,
// although the value may have been written: every message can be sent again
// safely (a move names its number, a table its id), so that is reported as a
// failure the viewer may retry.

import { encode, type Msg } from '../model/protocol';
import type { PotokError, PotokValue } from '../potok';
import { ui } from '../words';

export type SendReply = { ok: true; value: PotokValue } | PotokError;

export async function send(msg: Msg): Promise<SendReply> {
  try {
    return await window.potok.insertValue(encode(msg));
  } catch {
    return { ok: false, error: 'timeout' };
  }
}

/** What to tell the viewer about a write that failed. */
export function sendError(error: PotokError['error']): string {
  if (error === 'rate_limited') return ui.t('rateLimited');
  if (error === 'stale_app') return ui.t('staleApp');
  if (error === 'not_a_member' || error === 'forbidden') return ui.t('notMember');
  return ui.t('sendFailed');
}
