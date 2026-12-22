// lib/waitlist.ts
// ----------------------------------------------------------------------------
// THE HIVE — the homepage's waitlist, the server's part (WAITLIST-001).
// Francis, Sun Dec 13, 2026: "the form keeps every address in a table".
//
// keepWaitlistAddress is pure: it is handed two things (WaitlistDeps) and reads no env
// and builds no client. waitlistDeps() makes the two from the service role, and is the
// only place that names the table.
//
// WHAT IS STORED: the address (lower-cased and trimmed), which form, when. Nothing else.
//
// NO ORACLE. An address already on the list gets the same status and the same bytes as
// a new one: { ok: true }. The unique index decides; a 23505 is "kept".
//
// NO FLOOD. WAITLIST_LIMIT tries per WAITLIST_WINDOW_SECONDS from one network address,
// counted BEFORE the table is touched. A sibling to the bee limiter, as lib/showcase.ts
// is: the same antenna_rate_hit() function and the same bee_rate_limits table, its own
// bucket names, and no entry in BEE_LIMITS. The bucket's name holds a one-way hash of
// the network address, never the address; the row is worthless when its hour ends and
// the nightly prune removes it.
//
// FAILS CLOSED, unlike the showcase read: this is a write by a stranger. If the counter
// cannot be reached nothing is written, the answer is 503, and the page tells the
// visitor the address was not saved.
//
// NOTHING ABOUT A VISITOR IS LOGGED: not the address, not the network address.
// ----------------------------------------------------------------------------
import { createHash } from 'node:crypto';
import { antennaAdmin } from './antenna/db';
import { normalizeEmail } from './member-auth';
import { WAITLIST_SOURCES, type WaitlistSource } from './waitlist-form';

/** Tries from one network address in one window. The only definition of this ceiling. */
export const WAITLIST_LIMIT = 10;
export const WAITLIST_WINDOW_SECONDS = 3600;

export const WAITLIST_TABLE = 'waitlist_signups';

export interface WaitlistDeps {
  /** Counts one try against a bucket. Throws when the counter cannot be reached. */
  hit: (bucketKey: string, windowStartIso: string, expiresIso: string, limit: number) => Promise<{ allowed: boolean }>;
  /** Writes one row. 'already' when the address is on the list. Throws on any other failure. */
  insert: (row: { email: string; source: WaitlistSource }) => Promise<'kept' | 'already'>;
}

export interface WaitlistAnswer {
  status: number;
  body: Record<string, unknown>;
  retryAfterSeconds?: number;
}

/** The one answer for an address that is kept, new or not. A function, so no caller can change the other's. */
function kept(): WaitlistAnswer {
  return { status: 200, body: { ok: true } };
}

function isSource(value: unknown): value is WaitlistSource {
  return typeof value === 'string' && (WAITLIST_SOURCES as readonly string[]).includes(value);
}

/** The limiter's name for a caller: a hash, because a bucket name is stored and an address is not something to store. */
export function waitlistBucket(ip: string | null, windowStartMs: number): string {
  const who = ip && ip.trim().length > 0 ? createHash('sha256').update(ip.trim()).digest('hex').slice(0, 32) : 'no-address';
  return `waitlist:${who}:${windowStartMs}`;
}

/**
 * One address, from one form. The order is the rule: the shape of the request, then the
 * limit, then the one write. The body is { email, source } and nothing else is read from it.
 */
export async function keepWaitlistAddress(
  deps: WaitlistDeps,
  body: unknown,
  ip: string | null,
  nowMs: number = Date.now(),
): Promise<WaitlistAnswer> {
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  const email = normalizeEmail(b.email);
  if (!email) return { status: 400, body: { error: 'invalid_email' } };
  if (!isSource(b.source)) return { status: 400, body: { error: 'invalid_source' } };

  const windowMs = WAITLIST_WINDOW_SECONDS * 1000;
  const windowStartMs = Math.floor(nowMs / windowMs) * windowMs;
  const expiresMs = windowStartMs + windowMs;
  const retryAfterSeconds = Math.max(1, Math.ceil((expiresMs - nowMs) / 1000));

  let allowed = false;
  try {
    const counted = await deps.hit(
      waitlistBucket(ip, windowStartMs),
      new Date(windowStartMs).toISOString(),
      new Date(expiresMs).toISOString(),
      WAITLIST_LIMIT,
    );
    allowed = counted.allowed === true;
  } catch {
    console.error('waitlist: the limiter could not be reached; nothing was written');
    return { status: 503, body: { error: 'try_again' }, retryAfterSeconds: 60 };
  }
  if (!allowed) return { status: 429, body: { error: 'rate_limited' }, retryAfterSeconds };

  try {
    await deps.insert({ email, source: b.source });
  } catch {
    console.error('waitlist: the address could not be written');
    return { status: 500, body: { error: 'not_kept' } };
  }
  return kept();
}

/** The two things keepWaitlistAddress is handed, made from the service role. */
export function waitlistDeps(): WaitlistDeps {
  return {
    hit: async (bucketKey, windowStartIso, expiresIso, limit) => {
      const { data, error } = await antennaAdmin().rpc('antenna_rate_hit', {
        p_bucket_key: bucketKey,
        p_window_start: windowStartIso,
        p_expires_at: expiresIso,
        p_limit: limit,
      });
      if (error) throw new Error('waitlist: limiter');
      const row = Array.isArray(data) ? data[0] : data;
      return { allowed: row?.out_allowed === true };
    },
    insert: async (row) => {
      const { error } = await antennaAdmin().from(WAITLIST_TABLE).insert({ email: row.email, source: row.source });
      if (!error) return 'kept';
      if ((error as { code?: string }).code === '23505') return 'already';
      throw new Error('waitlist: insert');
    },
  };
}
