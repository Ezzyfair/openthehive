export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
export const revalidate = 0;
import { NextResponse } from 'next/server';

// ----------------------------------------------------------------------------
// MC-AUTH-002 — RETIRED. Ruled by Francis, Sun Dec 13, 2026: "Shut
// /api/mission-control/auth for good".
//
// WHAT WAS HERE: POST took a password from the request's body, compared it with
// one staff password held in the server's settings, and answered yes or no. It
// asked for no sign-in and counted no tries, so anyone could test guesses without
// limit; and it answered a thrown error's own message. Nothing has called it since
// Mission Control moved to the email lock (MISSION-CONTROL-001:
// lib/mission-control-access.ts and the lock in app/mission-control/page.tsx).
//
// It now answers 410 Gone on EVERY method with one body, as the retired payout
// routes do (app/api/payouts/monthly/route.ts). 410 and not 404: the path existed
// and will not come back in this shape. Nothing is read and nothing is compared
// before the return: not the request's body, not a header, not a setting. So a 410
// is not an oracle for any password, and a stale caller cannot make this file work.
//
// Mission Control's door is the sign-in: a signed-in user whose address is on the
// allowlist. There is no password to it.
// ----------------------------------------------------------------------------

const GONE = { error: 'gone', detail: 'replaced by the Mission Control sign-in' } as const;
const gone = () => NextResponse.json(GONE, { status: 410 });

export const GET = gone;
export const POST = gone;
export const PUT = gone;
export const PATCH = gone;
export const DELETE = gone;
export const HEAD = gone;
export const OPTIONS = gone;
