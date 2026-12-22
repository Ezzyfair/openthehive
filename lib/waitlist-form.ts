// lib/waitlist-form.ts
// ----------------------------------------------------------------------------
// THE HIVE — the homepage's waitlist form, the part a browser runs (WAITLIST-001).
//
// Pure: it imports nothing, reads no env and builds no client, so the homepage can
// import it without pulling the server's database client into the browser.
//
// THE RULE THIS FILE HOLDS: the visitor is told "on the list" ONLY after the server
// has said the address is kept (a 200 whose body is { ok: true }). Every other answer,
// a request that fails, and an answer that is not JSON give a plain sentence, and the
// address stays in the box.
//
// Every string a visitor reads is in WAITLIST_COPY and is Francis's to rule; the
// texts here are suggestions (WAITLIST-001, W1 to W5).
// ----------------------------------------------------------------------------

export const WAITLIST_ROUTE = '/api/public/waitlist';

/** Which of the homepage's two forms sent the address. The table's CHECK holds the same two words. */
export const WAITLIST_SOURCES = ['hero', 'join'] as const;
export type WaitlistSource = (typeof WAITLIST_SOURCES)[number];

export const WAITLIST_COPY = {
  /** W1 — the sentence the page showed before this ticket, word for word. */
  kept: "\u2726 You're on the list. Signups open Jan 5, 2027 \u2014 see you in the colony.",
  /** W2 — on the button while the server is asked. */
  busy: 'Saving\u2026',
  /** W3 — the server could not read an address in what was typed. */
  invalid: 'That does not look like an email address. Please check it and try again.',
  /** W4 — too many tries from one connection. */
  tooMany: 'Too many tries from this connection just now, so your address was not saved. Please try again in an hour.',
  /** W5 — every other failure. */
  failed: 'We could not save your address just now. It is still in the box. Please try again in a minute.',
};

export type WaitlistOutcome =
  | { kind: 'kept' }
  | { kind: 'sentence'; reason: 'invalid' | 'too_many' | 'failed'; text: string };

const FAILED: WaitlistOutcome = { kind: 'sentence', reason: 'failed', text: WAITLIST_COPY.failed };

/** What the page does with the route's answer. The route's own words are never shown. */
export function waitlistOutcome(status: number, body: unknown): WaitlistOutcome {
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  if (status === 200 && b.ok === true) return { kind: 'kept' };
  if (status === 400 && b.error === 'invalid_email') {
    return { kind: 'sentence', reason: 'invalid', text: WAITLIST_COPY.invalid };
  }
  if (status === 429) return { kind: 'sentence', reason: 'too_many', text: WAITLIST_COPY.tooMany };
  return FAILED;
}

type FetchLike = (
  input: string,
  init: { method: string; headers: Record<string, string>; body: string; cache: 'no-store' },
) => Promise<{ status: number; json: () => Promise<unknown> }>;

/** One POST: the address as typed and which form. Never throws into the page. */
export async function requestWaitlist(fetchLike: FetchLike, email: string, source: WaitlistSource): Promise<WaitlistOutcome> {
  try {
    const res = await fetchLike(WAITLIST_ROUTE, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, source }),
      cache: 'no-store',
    });
    let body: unknown = null;
    try {
      body = await res.json();
    } catch {
      body = null;
    }
    return waitlistOutcome(res.status, body);
  } catch {
    return FAILED;
  }
}

/** The form's whole state. 'kept' is reached only through waitlistAfter with a kept outcome. */
export interface WaitlistState {
  email: string;
  phase: 'idle' | 'busy' | 'kept';
  note: string | null;
}

export const WAITLIST_START: WaitlistState = { email: '', phase: 'idle', note: null };

/** After the server answered. The address is never cleared here: when it was not kept it stays in the box. */
export function waitlistAfter(state: WaitlistState, outcome: WaitlistOutcome): WaitlistState {
  if (outcome.kind === 'kept') return { email: state.email, phase: 'kept', note: null };
  return { email: state.email, phase: 'idle', note: outcome.text };
}
