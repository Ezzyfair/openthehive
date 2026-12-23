// lib/test-bees.ts
// ----------------------------------------------------------------------------
// THE HIVE — TEST-BEE-MARK-001: a test bee is known by a mark on its own row.
//
// Francis, Sun Dec 20, 2026 (ruling 27): "A test bee is hidden from the public lists
// by a mark of its own on its row, not by its name: YES." The mark covers the second
// test bee too. The mark is the column agents.is_test (true for a test bee).
//
// What this file is: the one read of the mark, and what each page does with it.
//   - the directory at /agents leaves a marked bee out;
//   - a marked bee's own page at /agents/{id} answers as a bee that is not found;
//   - the home page's count of members does not count a marked bee;
//   - Mission Control leaves nothing out, and says beside a marked bee that it is one.
//
// IF THE MARK CANNOT BE READ (the column is not there yet, the database does not
// answer, a setting is missing): every page shows what it showed before this
// ticket, one line is written to the log, and Mission Control says the count of
// test bees was not measured. A failed read never empties a public list.
//
// Pure but for the one read: no clock, no env value, no package. The client is
// handed in, so that a page uses the one it already has.
// ----------------------------------------------------------------------------

import { NOT_YET_FLOWN } from '@/lib/flight-state';

/** The column. One place names it. */
export const TEST_BEE_COLUMN = 'is_test';

/** What is read of a marked bee: only what the home page's count needs to know whether it counted it. */
export interface MarkedBee { id: string; is_staff: boolean | null; status: string | null }

/** ok is false when the mark could not be read; bees is then empty. */
export interface TestBeeRead { ok: boolean; bees: MarkedBee[] }

// ── WORDING NEEDED · the test bee's mark · begin ────────────────────────────
// Each is the ticket writer's suggestion and no more. Only an owner signed in to
// Mission Control, or a person reading the log, sees any of the three.
export const TEST_BEE_COPY = {
  /** T1 — the mark beside a marked bee's name in Mission Control. */
  mark: 'TEST BEE',
  /** T2 — the label of the row in Mission Control's colony metrics that counts the marked bees. */
  countLabel: 'Test bees',
  /** T3 — the log line when the mark cannot be read. The reason is put after it. */
  unreadLog: 'TEST_BEE_MARK_UNREAD — the mark on test bees could not be read; the public lists are shown as they were before the mark:',
};
// ── WORDING NEEDED · the test bee's mark · end ──────────────────────────────

const UNREAD: TestBeeRead = { ok: false, bees: [] };

/**
 * The one read: every bee whose mark is set. makeClient is called inside, so that a
 * client that cannot be made (a missing setting) is a failed read and not a thrown page.
 * Never throws.
 */
export async function readTestBees(makeClient: () => any): Promise<TestBeeRead> {
  try {
    const { data, error } = await makeClient().from('agents').select('id, is_staff, status').eq(TEST_BEE_COLUMN, true);
    if (error || !Array.isArray(data)) {
      console.error(TEST_BEE_COPY.unreadLog, error && error.message ? String(error.message) : 'no rows were answered');
      return UNREAD;
    }
    const bees: MarkedBee[] = data
      .filter((r: any) => r && typeof r.id === 'string' && r.id)
      .map((r: any) => ({ id: r.id, is_staff: r.is_staff ?? null, status: r.status ?? null }));
    return { ok: true, bees };
  } catch (e) {
    console.error(TEST_BEE_COPY.unreadLog, e instanceof Error ? e.message : 'the read threw');
    return UNREAD;
  }
}

/** The ids of the marked bees, as a list (a list crosses from a server page to a client component; a Set does not). */
export function testBeeIdList(read: TestBeeRead): string[] {
  return read.bees.map((b) => b.id);
}

/** Is this id a marked bee's? */
export function isTestBee(id: string | null | undefined, read: TestBeeRead): boolean {
  return typeof id === 'string' && read.bees.some((b) => b.id === id);
}

/** The rows without the marked bees, in the order they came. Rows that are null give an empty list. */
export function withoutTestBees<T extends { id?: any }>(rows: T[] | null | undefined, read: TestBeeRead): T[] {
  if (!Array.isArray(rows)) return [];
  if (read.bees.length === 0) return rows;
  return rows.filter((r) => !isTestBee(r && r.id, read));
}

/**
 * How many marked bees the home page's count has counted. That count is "not staff,
 * and not a bee that has not flown yet" (app/page.tsx, the members read), so a marked
 * bee is in it only when its staff word is false and its status is a word that is none
 * of NOT_YET_FLOWN. A row whose status or staff word is empty was never in that count:
 * the database does not pass an empty value through either filter.
 */
export function countedTestBees(read: TestBeeRead): number {
  return read.bees.filter((b) => b.is_staff === false && typeof b.status === 'string' && !NOT_YET_FLOWN.includes(b.status)).length;
}

/** The home page's count of members, without the marked bees it counted. Never below zero. */
export function publicMemberCount(count: number | null | undefined, read: TestBeeRead): number {
  const n = typeof count === 'number' && Number.isFinite(count) ? count : 0;
  return Math.max(0, n - countedTestBees(read));
}

/** For Mission Control: how many bees are marked, or null when the mark could not be read (shown as not measured). */
export function testBeeCount(read: TestBeeRead): number | null {
  return read.ok ? read.bees.length : null;
}
