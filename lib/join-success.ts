// lib/join-success.ts
// ----------------------------------------------------------------------------
// THE HIVE — the page a member lands on after the card (JOIN-SUCCESS-001).
//
// Pure on purpose, like lib/member-copy.ts: the page is a client component, and
// the tests read the same constants the page renders. Nothing here reads the
// network, a clock or an env value.
//
// Francis's road, Tue Dec 15, 2026: after "Credit card" comes "Run this command".
// The command is on the member page, behind the sign-in. So the one way on from
// this page is the sign-in. The old first button led back to the sign-up form,
// and a second pass through that form makes a second bee.
// ----------------------------------------------------------------------------

/** Where the one button leads: the member sign-in. */
export const JOIN_SUCCESS_NEXT = '/member/login';

export const JOIN_SUCCESS_COPY = {
  /** S1 — WORDING NEEDED. The suggestion, as built. */
  next: 'Next: run this command. Sign in to your member page with the email address you joined with. The command is there.',
  /** KEPT: the welcome mail's own third line, word for word (lib/email/welcome.ts line 44). A test pins the two together. */
  noPassword: 'There is no password. A one-time link or code arrives each time you sign in.',
  /** S2 — WORDING NEEDED. The suggestion, as built. */
  button: 'Sign in to get your command →',
};
