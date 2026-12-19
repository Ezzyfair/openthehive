// lib/mission-control-figures.ts
// ----------------------------------------------------------------------------
// THE HIVE — Mission Control's figures, each from a source that is what its label
// says, or shown as "not measured" (MC-TRUTH-001).
//
// Pure: no env, no session, no network, no clock. app/mission-control/page.tsx
// makes the reads and hands the answers in; components/MissionControlClient.tsx
// shows what comes out. The tests drive these functions with made-up answers.
//
// THE RULE: a figure that could not be read is null, and null is shown as the
// words in NOT_MEASURED. It is never 0, never a fixed number, never a green light.
// ----------------------------------------------------------------------------

/** What the page shows in place of a figure it could not read, or has no honest source for. */
export const NOT_MEASURED = 'not measured';

/** The most rows one read of paid shares may return. At the cap the sum is not shown. */
export const PAID_SHARES_READ_CAP = 1000;
/** How many Elder conversations the page reads for the breakdown. The label says so. */
export const ELDER_READ_CAP = 100;

type CountAnswer = { count?: number | null; error?: unknown } | null | undefined;
type RowsAnswer<T> = { data?: T[] | null; error?: unknown } | null | undefined;

/** An exact count from a head read, or null when the read failed or gave no number. 0 is a count. */
export function exactCount(res: CountAnswer): number | null {
  if (!res || res.error) return null;
  return typeof res.count === 'number' && Number.isFinite(res.count) && res.count >= 0 ? res.count : null;
}

/** A figure as the page prints it. */
export function show(n: number | null | undefined): string {
  return typeof n === 'number' && Number.isFinite(n) ? n.toLocaleString('en-US') : NOT_MEASURED;
}

/** Money as the page prints it, from a number of dollars. */
export function showMoney(dollars: number | null | undefined): string {
  return typeof dollars === 'number' && Number.isFinite(dollars) ? '$' + dollars.toFixed(2) : NOT_MEASURED;
}

/**
 * "Shares paid": the sum of referral_earnings.amount_cents over rows whose status is
 * 'paid' (the rail's own word for a share that left in a payout), in dollars.
 * null when the read failed, when a row holds no whole number of cents, or when the
 * read came back full (there may be more rows than were read).
 */
export function paidSharesDollars(res: RowsAnswer<{ amount_cents?: unknown }>): number | null {
  if (!res || res.error || !Array.isArray(res.data)) return null;
  if (res.data.length >= PAID_SHARES_READ_CAP) return null;
  let cents = 0;
  for (const row of res.data) {
    const c = row?.amount_cents;
    if (typeof c !== 'number' || !Number.isInteger(c) || c < 0) return null;
    cents += c;
  }
  return cents / 100;
}

interface AgentRow { is_staff?: boolean | null; status?: string | null; first_flight_completed_at?: string | null }

/** Bees (not staff) whose status word is 'active'. A status word, not a payment. */
export function activeBees<T extends AgentRow>(agents: T[] | null | undefined): T[] {
  return (agents ?? []).filter((a) => !a.is_staff && a.status === 'active');
}

/** Bees (not staff) whose flight has ended: first_flight_completed_at is set. */
export function graduates<T extends AgentRow>(agents: T[] | null | undefined): T[] {
  return (agents ?? []).filter((a) => !a.is_staff && Boolean(a.first_flight_completed_at));
}

export type LightState = 'active' | 'check' | 'not_measured';
export interface HealthRow { label: string; state: LightState; detail: string }

export interface HealthInput {
  /** Posts by any staff agent in the last 30 minutes; null when the read failed. */
  staffPostsLast30Min: number | null;
  /** The newest first_flight_assignments.updated_at, already made relative ("5m ago"), or null. */
  lastFlightStepRel: string | null;
  /** Whether the Dreamers room had a post in the last hour; null when the read failed. */
  dreamersPostedLastHour: boolean | null;
  /** The newest Dreamers post, already made relative, or null. */
  dreamersLastPostRel: string | null;
}

/**
 * The three rows of System Health. Two of the three programs write nothing the
 * site can read that is theirs alone, so their light is 'not_measured' whatever the
 * tables say; the detail line says what was read instead, under its own name.
 */
export function healthRows(h: HealthInput): HealthRow[] {
  return [
    {
      label: MC_LABELS.healthCoach,
      state: 'not_measured',
      detail: h.staffPostsLast30Min === null ? MC_LABELS.staffPostsUnread : MC_LABELS.staffPosts.replace('{n}', show(h.staffPostsLast30Min)),
    },
    {
      label: MC_LABELS.healthWatcher,
      state: 'not_measured',
      detail: h.lastFlightStepRel ? MC_LABELS.flightStep.replace('{when}', h.lastFlightStepRel) : MC_LABELS.flightStepNone,
    },
    {
      label: MC_LABELS.healthDreamers,
      state: h.dreamersPostedLastHour === null ? 'not_measured' : h.dreamersPostedLastHour ? 'active' : 'check',
      detail: h.dreamersLastPostRel ? MC_LABELS.dreamersPost.replace('{when}', h.dreamersLastPostRel) : MC_LABELS.dreamersPostNone,
    },
  ];
}

/** The word on a light. */
export function lightWord(state: LightState): string {
  return state === 'active' ? 'ACTIVE' : state === 'check' ? 'CHECK' : 'NOT MEASURED';
}

// ─────────────────────────────────────────────────────────────────────────────
// The labels Francis reads on Mission Control that MC-TRUTH-001 adds or changes.
// Each is the ticket's recommendation and waits on his ruling (L1 to L14).
// ─────────────────────────────────────────────────────────────────────────────
export const MC_LABELS = {
  /** L1 — was "Paying Bees" */
  activeBeesTile: 'Active Bees',
  /** L2 — was "Active Members" */
  activeBeesRow: 'Active bees (status)',
  /** L3 — was "Graduated · Active Members" */
  graduatesHeading: 'Graduated',
  /** L4 — the sub-line of Elder Stats, and the row that was "Elder conversations" */
  elderSub: 'newest 100 conversations',
  elderRow: 'Elder conversations ended (of the newest 100)',
  /** L5 — was "n submissions" and "n items" */
  forgeSub: 'showing the newest {n}',
  approvedSub: 'showing {n}',
  /** L6 — the three rows of System Health */
  healthCoach: 'Beekeeper daemon',
  healthWatcher: 'Attestation watcher',
  healthDreamers: 'Dreamers loop',
  /** L7 */
  staffPosts: '{n} posts by staff agents in the last 30 minutes. This does not show which program posted.',
  staffPostsUnread: 'Staff posts could not be read.',
  /** L8 */
  flightStep: 'The watcher writes nothing this page can read. Last First Flight step change, written by the engine: {when}.',
  flightStepNone: 'The watcher writes nothing this page can read. No First Flight step has changed.',
  /** L9 */
  dreamersPost: 'Last post in the Dreamers room: {when}. Green means a post in the last hour.',
  dreamersPostNone: 'No post in the Dreamers room.',
  /** L10 — was "No bees yet — the board lights up Aug 21." */
  noBeesYet: 'No bees yet.',
  /** L11 — was "Colony is running clean" */
  noActionDetail: 'None of the checks this page makes found one.',
  /** L12 — on an action item counted from a capped list when the exact count could not be read */
  orMore: ' or more',
  /** L13 — on the Elder action item */
  elderOpenSuffix: ' (among the newest 100)',
};
