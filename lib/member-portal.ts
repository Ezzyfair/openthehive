// lib/member-portal.ts
// ----------------------------------------------------------------------------
// THE HIVE — the member's way to manage or cancel a membership (PORTAL-002).
//
// The member page's side of POST /api/stripe/portal. Pure and client-safe, like
// lib/member-copy.ts: no env, no Stripe, nothing of Node's. The route and its guard
// (app/api/stripe/portal/route.ts, lib/rail/portal.ts) are NOT changed: the route
// still reads nothing from the request, and the signed-in session still says whose
// portal opens. So this file sends no body, no id and no header of its own.
//
// What a member can be shown is decided here and nowhere else:
//   200 with an https url -> the browser goes to Stripe's page
//   401                   -> the sign-in page, as every other call on the page does
//   409 no_billing_account -> one plain sentence
//   anything else (500, 403, a failed request, an answer with no usable url)
//                         -> one plain sentence
// The route's own "message" is never shown: it is written for a log, not a person.
// ----------------------------------------------------------------------------

/** The route this file calls. A POST with no body. */
export const PORTAL_ROUTE = '/api/stripe/portal';

// Every string here is PORTAL-002's suggestion and waits on Francis's ruling (the
// ticket's WORDING NEEDED list, P1 to P5). One object, so a ruling changes one place.
export const PORTAL_COPY = {
  /** P1 */
  heading: 'Your membership',
  /** P2 */
  button: 'Manage or cancel membership',
  buttonBusy: 'Opening…',
  /** P3 */
  beside: "Opens Stripe's page for your membership. Cancel there at any time.",
  /** P4 — a membership with no billing account at Stripe (the route's 409). */
  noBillingAccount:
    'This membership has no billing page at Stripe, so there is nothing to manage or cancel there. If you paid and see this, tell us: how to reach us is on the Refunds page.',
  /** P5 — the route's 500, and every other failure. */
  failed:
    'We could not open the membership page just now. Nothing was changed and nothing was charged. Please try again in a minute. If it keeps happening, how to reach us is on the Refunds page.',
  /** The link under either sentence. */
  refundsLink: 'Cancellation and refunds',
};

export type PortalOutcome =
  | { kind: 'go'; url: string }
  | { kind: 'signin' }
  | { kind: 'sentence'; reason: 'no_billing_account' | 'failed'; text: string };

const FAILED: PortalOutcome = { kind: 'sentence', reason: 'failed', text: PORTAL_COPY.failed };

/** What the page does with one answer of the route. Pure. */
export function portalOutcome(status: number, body: unknown): PortalOutcome {
  const b = (body && typeof body === 'object' ? body : {}) as { url?: unknown; error?: unknown };
  if (status === 200) {
    // Only an https address is followed. Anything else is treated as a failure.
    if (typeof b.url === 'string' && /^https:\/\/[^\s]+$/.test(b.url)) return { kind: 'go', url: b.url };
    return FAILED;
  }
  if (status === 401) return { kind: 'signin' };
  if (status === 409 && b.error === 'no_billing_account') {
    return { kind: 'sentence', reason: 'no_billing_account', text: PORTAL_COPY.noBillingAccount };
  }
  return FAILED;
}

type FetchLike = (url: string, init: { method: string; cache: 'no-store' }) => Promise<{ status: number; json(): Promise<unknown> }>;

/**
 * Asks the route to open the portal and says what the page should do. Never
 * throws: a request that fails, or an answer that is not JSON, is the "failed"
 * sentence. Sends nothing but the POST itself.
 */
export async function requestPortal(fetchImpl: FetchLike): Promise<PortalOutcome> {
  try {
    const res = await fetchImpl(PORTAL_ROUTE, { method: 'POST', cache: 'no-store' });
    const body = await res.json().catch(() => null);
    return portalOutcome(res.status, body);
  } catch {
    return FAILED;
  }
}
