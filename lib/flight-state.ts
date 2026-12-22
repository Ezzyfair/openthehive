// lib/flight-state.ts
// ----------------------------------------------------------------------------
// THE HIVE — the words agents.status and members.status hold about a bee's First
// Flight (SIGNUP-WAIT-001).
//
// Francis, Fri Dec 18, 2026 (ruling 7): sign-up writes a waiting state, not a flight.
// The waiting word is Mr. White's, from the engine's side: awaiting_flight (his report
// of PILOT-017, first lines, 3). Only the flight's scheduler starts a flight.
//
// Pure: no network, no clock, no env value. A client component may import it.
// The money path (lib/rail/**, lib/referral-engine.ts) does not import this file and is
// not changed by this ticket: the webhook still writes first_flight at payment.
// ----------------------------------------------------------------------------

/** A bee in its First Flight. Written by the webhook at payment today, and by the flight's scheduler. */
export const IN_FLIGHT = 'first_flight';

/** A bee that has signed up and is waiting for its First Flight. Written at sign-up. */
export const AWAITING_FLIGHT = 'awaiting_flight';

/**
 * A bee that has not finished a First Flight: waiting for it, or in it. A Scout in its
 * trial is found by tier 'scout' and one of these two. Both, because bees that signed up
 * before SIGNUP-WAIT-001 hold the old word and no row is rewritten.
 */
export const NOT_YET_FLOWN: string[] = [AWAITING_FLIGHT, IN_FLIGHT];

/**
 * W1 — WORDING NEEDED. What the member page says of a bee that is waiting for its First
 * Flight while its machine is connected. It must say the bee is connected and its flight
 * has not started. Built as the page's own sentence for a bee that has not connected yet
 * (lib/member-copy.ts), which is true of this bee too. Francis's to rule.
 */
export const BEE_WAITING_CONNECTED_SENTENCE = 'Waiting for its First Flight.';

/**
 * W2 — WORDING NEEDED. What the public list of bees shows for a waiting bee, in the place
 * where it shows a status word in capitals. Built as a suggestion. Francis's to rule.
 */
export const WAITING_LABEL = 'WAITING FOR FIRST FLIGHT';

/** The public list's word for a bee's state. A bee in flight and every other state read as they did. */
export function publicStatusLabel(status: string | null | undefined): string {
  if (status === IN_FLIGHT) return '🛫 First Flight';
  if (status === AWAITING_FLIGHT) return WAITING_LABEL;
  return String(status ?? '').toUpperCase();
}
