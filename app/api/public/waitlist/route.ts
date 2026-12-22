// app/api/public/waitlist/route.ts
// ----------------------------------------------------------------------------
// THE HIVE — POST /api/public/waitlist (WAITLIST-001).
// Francis, Sun Dec 13, 2026: "the form keeps every address in a table".
//
// Body: { "email": "<the address as typed>", "source": "hero" | "join" }
// Answer: 200 { ok: true } when the address is kept, and the same bytes when it was
// on the list already. 400 for a body that is not an address and a form; 403 for a
// form on another site; 429 past the limit; 503 when the limiter cannot be reached;
// 500 when the row could not be written. Nothing is ever read back from the table.
//
// A PUBLIC ROUTE: it holds no session and can hold none (scripts/check-human-window.mjs
// rule 1). It sends no mail. The rules are in lib/waitlist.ts.
// ----------------------------------------------------------------------------
import { NextRequest, NextResponse } from 'next/server';
import { clientIp } from '@/lib/antenna/db';
import { sameOrigin } from '@/lib/member-auth';
import { keepWaitlistAddress, waitlistDeps } from '@/lib/waitlist';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
export const revalidate = 0;

export async function POST(req: NextRequest): Promise<NextResponse> {
  const headers: Record<string, string> = { 'Cache-Control': 'no-store' };
  if (!sameOrigin(req)) return NextResponse.json({ error: 'bad_origin' }, { status: 403, headers });
  let body: unknown = null;
  try {
    body = await req.json();
  } catch {
    body = null;
  }
  const answer = await keepWaitlistAddress(waitlistDeps(), body, clientIp(req));
  if (answer.retryAfterSeconds !== undefined) headers['Retry-After'] = String(answer.retryAfterSeconds);
  return NextResponse.json(answer.body, { status: answer.status, headers });
}
