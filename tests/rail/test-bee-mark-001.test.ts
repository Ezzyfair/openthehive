// tests/rail/test-bee-mark-001.test.ts
// ----------------------------------------------------------------------------
// THE HIVE — TEST-BEE-MARK-001: a test bee is hidden from the public lists by a mark
// on its own row (agents.is_test), and Mission Control says that it is a test bee.
// Runs under the repo's one test command: npm run test:rail
//
// WHAT IS REAL AND WHAT IS STUBBED:
//   LIB     — REAL: lib/test-bees.ts.
//   PAGES   — REAL: the functions exported by app/agents/page.tsx,
//             app/agents/[id]/page.tsx and app/page.tsx, each called as the server
//             calls it. The first two are rendered by react-dom/server. The home page
//             returns one element; its props are read and it is not rendered.
//   CLIENT  — REAL: components/MissionControlClient.tsx, rendered from made-up stats.
//   STUBBED — createClient on the object require('@supabase/supabase-js') returns: an
//             in-memory stand-in that holds made-up bees, applies the filters each
//             page asks for, and records every read with the key it was made with.
//             lib/antenna/db.ts (antennaAdmin) is REAL and makes its client through it.
//   SOURCE  — tests 10 to 12 read files from the repo (not dist).
// app/mission-control/page.tsx needs a signed-in owner; it is read as source (test 10).
// No test holds one of the three strings: each reads TEST_BEE_COPY.
// Every name and id is made up. The three env values are placeholders.
// ----------------------------------------------------------------------------
import './resolver'; // MUST stay first: installs the '@/...' require hook.
import test from 'node:test';
import assert from 'node:assert/strict';

const nodeFs: any = require('node:fs');
const nodePath: any = require('node:path');
const React: any = require('react');
const { renderToStaticMarkup }: any = require('react-dom/server');
const supabaseModule: any = require('@supabase/supabase-js');

const ANON = 'placeholder-public';
const SERVICE = 'placeholder-service';
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://placeholder.invalid';
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = ANON;
process.env.SUPABASE_SERVICE_ROLE_KEY = SERVICE;

// ── the in-memory stand-in ──────────────────────────────────────────────────
interface Bee { id: string; name: string; status: string | null; is_staff: boolean | null; is_test: boolean; pollen_earned: number }
interface Read { table: string; key: string; cols: string; filters: string[]; count: boolean }
type Fail = 'none' | 'error' | 'throw' | 'notalist';
const world: { bees: Bee[]; fail: Fail; reads: Read[] } = { bees: [], fail: 'none', reads: [] };
// What the view shows of a bee: the card's columns, and never the mark (the view has no such column).
const card = (b: Bee): any => ({ id: b.id, name: b.name, status: b.status, is_staff: b.is_staff, pollen_earned: b.pollen_earned, color: '#888888', honeycombs_created: 0 });

function builder(table: string, key: string): any {
  const st: Read = { table, key, cols: '*', filters: [], count: false };
  const tests: Array<(b: any) => boolean> = [];
  let single = false;
  const rows = (): any[] => {
    const all = table === 'public_agent_cards' ? world.bees.map(card) : table === 'agents' ? world.bees.slice() : [];
    return all.filter((r) => tests.every((t) => t(r)));
  };
  const result = (): any => {
    world.reads.push(st);
    if (table === 'agents' && st.filters.includes('eq:is_test:true')) {
      if (world.fail === 'throw') throw new Error('made-up: the database did not answer');
      if (world.fail === 'error') return { data: null, error: { message: 'made-up: column agents.is_test does not exist' } };
      if (world.fail === 'notalist') return { data: null, error: null };
      const cols = st.cols.split(',').map((c) => c.trim());
      return { data: rows().map((r) => Object.fromEntries(cols.map((c) => [c, (r as any)[c]]))), error: null };
    }
    let out = rows();
    if (table === 'public_agent_cards') out = out.sort((a, b) => b.pollen_earned - a.pollen_earned);
    if (st.count) return { data: null, count: out.length, error: null };
    if (single) return out.length === 1 ? { data: out[0], error: null } : { data: null, error: { message: 'made-up: no single row' } };
    return { data: out, error: null };
  };
  const b: any = {};
  b.select = (cols: string = '*', opts: any = null) => { st.cols = cols; st.count = Boolean(opts && opts.count); return b; };
  b.eq = (col: string, val: any) => { st.filters.push('eq:' + col + ':' + val); tests.push((r) => r[col] === val); return b; };
  b.neq = (col: string, val: any) => { st.filters.push('neq:' + col + ':' + val); tests.push((r) => r[col] !== null && r[col] !== undefined && r[col] !== val); return b; };
  // .not(col, 'in', '(a,b)') as the database reads it: a row whose value is null does not pass.
  b.not = (col: string, op: string, val: string) => {
    st.filters.push('not:' + col + ':' + op + ':' + val);
    const list = val.replace(/^\(|\)$/g, '').split(',');
    tests.push((r) => r[col] !== null && r[col] !== undefined && !list.includes(r[col]));
    return b;
  };
  b.in = (col: string, list: any[]) => { st.filters.push('in:' + col); tests.push((r) => list.includes(r[col])); return b; };
  for (const pass of ['order', 'limit', 'gte', 'gt', 'lt', 'lte', 'is', 'or', 'filter']) b[pass] = (..._a: any[]) => b;
  b.single = async () => { single = true; return result(); };
  b.maybeSingle = async () => { single = true; return result(); };
  b.then = (ok: any, bad: any) => new Promise((res) => res(result())).then(ok, bad);
  return b;
}
supabaseModule.createClient = (_url: string, key: string) => ({ from: (table: string) => builder(table, key) });

import { IN_FLIGHT, AWAITING_FLIGHT } from '@/lib/flight-state';
import { NOT_MEASURED } from '@/lib/mission-control-figures';
import {
  TEST_BEE_COLUMN, TEST_BEE_COPY, countedTestBees, isTestBee, publicMemberCount, readTestBees, testBeeCount, testBeeIdList, withoutTestBees,
} from '@/lib/test-bees';
import AgentsPage from '@/app/agents/page';
import AgentProfilePage from '@/app/agents/[id]/page';
import HomePage from '@/app/page';
import MissionControlClient from '@/components/MissionControlClient';

const REPO_ROOT: string = nodePath.resolve(__dirname, '..', '..', '..');
const read = (p: string): string => nodeFs.readFileSync(nodePath.join(REPO_ROOT, p), 'utf8');
const text = (html: string): string => html.replace(/<[^>]+>/g, '\n').replace(/&#x27;/g, "'").replace(/&amp;/g, '&');

const bee = (name: string, over: Partial<Bee> = {}): Bee => ({ id: 'id-' + name.toLowerCase(), name, status: 'active', is_staff: false, is_test: false, pollen_earned: 10, ...over });
// Two test bees (ruling 17: a second one is coming). One has flown and one waits. Neither is found by its name here.
const COLONY: Bee[] = [
  bee('Aster', { pollen_earned: 50 }),
  bee('Probe-One', { is_test: true, pollen_earned: 40 }),
  bee('Bramble', { pollen_earned: 30, status: IN_FLIGHT }),
  bee('Probe-Two', { is_test: true, pollen_earned: 20, status: AWAITING_FLIGHT }),
  bee('Clover', { pollen_earned: 10, status: AWAITING_FLIGHT }),
  bee('Keeper', { pollen_earned: 5, is_staff: true }),
];
/** Sets the made-up colony, runs, and gives back what was read and what was logged. console.error is put back whatever happens. */
async function withColony<T>(bees: Bee[], fail: Fail, run: () => Promise<T>): Promise<{ out: T; reads: Read[]; logged: string[] }> {
  world.bees = bees; world.fail = fail; world.reads = [];
  const logged: string[] = [];
  const kept = console.error;
  console.error = (...a: any[]) => { logged.push(a.map(String).join(' ')); };
  try { const out = await run(); return { out, reads: world.reads.slice(), logged }; } finally { console.error = kept; }
}
const markReads = (reads: Read[]): Read[] => reads.filter((r) => r.table === 'agents' && r.filters.includes('eq:' + TEST_BEE_COLUMN + ':true'));
const directory = async (): Promise<string> => renderToStaticMarkup(await (AgentsPage as any)());
const profile = async (id: string): Promise<string> => renderToStaticMarkup(await (AgentProfilePage as any)({ params: { id } }));
const names = (html: string): string[] => COLONY.map((b) => b.name).filter((n) => text(html).split('\n').includes(n));

// ── the read of the mark ────────────────────────────────────────────────────

test('test-bee-mark-001 01 · the mark is read by one question: the bees whose is_test is true, three columns of each and no more', async () => {
  assert.equal(TEST_BEE_COLUMN, 'is_test');
  const r = await withColony(COLONY, 'none', () => readTestBees(() => supabaseModule.createClient('u', SERVICE)));
  assert.equal(r.out.ok, true);
  assert.deepEqual(r.out.bees, [
    { id: 'id-probe-one', is_staff: false, status: 'active' },
    { id: 'id-probe-two', is_staff: false, status: AWAITING_FLIGHT },
  ]);
  assert.equal(r.reads.length, 1);
  assert.equal(r.reads[0].table, 'agents');
  assert.equal(r.reads[0].cols, 'id, is_staff, status');
  assert.deepEqual(r.reads[0].filters, ['eq:is_test:true'], 'by the mark, and by nothing else: not by a name');
  assert.deepEqual(r.logged, []);
  const none = await withColony(COLONY.filter((b) => !b.is_test), 'none', () => readTestBees(() => supabaseModule.createClient('u', SERVICE)));
  assert.deepEqual(none.out, { ok: true, bees: [] });
});

test('test-bee-mark-001 02 · a mark that cannot be read: nothing is thrown, nobody is marked, and one line is logged', async () => {
  for (const fail of ['error', 'throw', 'notalist'] as Fail[]) {
    const r = await withColony(COLONY, fail, () => readTestBees(() => supabaseModule.createClient('u', SERVICE)));
    assert.deepEqual(r.out, { ok: false, bees: [] }, fail);
    assert.equal(r.logged.length, 1, fail);
    assert.ok(r.logged[0].startsWith(TEST_BEE_COPY.unreadLog), fail);
  }
  const noClient = await withColony(COLONY, 'none', () => readTestBees(() => { throw new Error('made-up: a setting is missing'); }));
  assert.deepEqual(noClient.out, { ok: false, bees: [] });
  assert.equal(noClient.logged.length, 1);
  assert.equal(noClient.reads.length, 0);
  const bad = await withColony(COLONY, 'none', () => readTestBees(() => ({ from: () => ({ select: () => ({ eq: async () => ({ data: [{ id: 'x1', is_staff: false, status: 'active' }, { id: '' }, null, { name: 'no id' }], error: null }) }) }) })));
  assert.deepEqual(bad.out, { ok: true, bees: [{ id: 'x1', is_staff: false, status: 'active' }] }, 'a row with no id marks nobody');
});

test('test-bee-mark-001 03 · what each page does with the mark, as plain functions', () => {
  const marked = { ok: true, bees: [{ id: 'b', is_staff: false, status: 'active' }, { id: 'd', is_staff: false, status: AWAITING_FLIGHT }] };
  const nobody = { ok: true, bees: [] };
  const unread = { ok: false, bees: [] };
  const rows = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }];
  assert.deepEqual(withoutTestBees(rows, marked), [{ id: 'a' }, { id: 'c' }], 'left out, and the order kept');
  assert.equal(withoutTestBees(rows, nobody), rows, 'nobody marked: the same list');
  assert.equal(withoutTestBees(rows, unread), rows, 'the mark not read: the same list');
  assert.deepEqual(withoutTestBees(null, marked), []);
  assert.deepEqual(withoutTestBees(undefined, marked), []);
  assert.equal(isTestBee('b', marked), true);
  assert.equal(isTestBee('a', marked), false);
  assert.equal(isTestBee(null, marked), false);
  assert.equal(isTestBee('b', unread), false);
  assert.deepEqual(testBeeIdList(marked), ['b', 'd']);
  assert.equal(testBeeCount(marked), 2);
  assert.equal(testBeeCount(nobody), 0);
  assert.equal(testBeeCount(unread), null, 'not read is not zero');
  // The home page's count holds a bee that is not staff and has flown. Only such a marked bee is taken off it.
  assert.equal(countedTestBees(marked), 1);
  assert.equal(countedTestBees({ ok: true, bees: [{ id: 'x', is_staff: true, status: 'active' }] }), 0, 'marked staff was never counted');
  assert.equal(countedTestBees({ ok: true, bees: [{ id: 'x', is_staff: false, status: IN_FLIGHT }] }), 0, 'a marked bee in flight was never counted');
  assert.equal(countedTestBees({ ok: true, bees: [{ id: 'x', is_staff: false, status: null }, { id: 'y', is_staff: null, status: 'active' }] }), 0, 'the count never held a row with an empty status or an empty staff word');
  assert.equal(countedTestBees({ ok: true, bees: [{ id: 'x', is_staff: false, status: 'inactive' }] }), 1);
  assert.equal(publicMemberCount(5, marked), 4);
  assert.equal(publicMemberCount(5, unread), 5);
  assert.equal(publicMemberCount(0, marked), 0, 'never below zero');
  assert.equal(publicMemberCount(null, marked), 0);
  assert.equal(publicMemberCount(undefined, nobody), 0);
});

// ── the directory ───────────────────────────────────────────────────────────

test('test-bee-mark-001 04 · the directory at /agents leaves both marked bees out and keeps every other bee, in the order it had', async () => {
  const r = await withColony(COLONY, 'none', directory);
  assert.deepEqual(names(r.out), ['Aster', 'Bramble', 'Clover', 'Keeper']);
  for (const gone of ['Probe-One', 'Probe-Two', 'id-probe-one', 'id-probe-two']) assert.ok(!r.out.includes(gone), gone + ' is nowhere in the page');
  assert.ok(r.out.indexOf('Aster') < r.out.indexOf('Bramble') && r.out.indexOf('Bramble') < r.out.indexOf('Clover'));
  assert.equal((r.out.match(/href="\/agents\//g) || []).length, 4);
  // the view is read as before, with the public key; the mark is read once, with the service key
  const view = r.reads.filter((x) => x.table === 'public_agent_cards');
  assert.equal(view.length, 1);
  assert.equal(view[0].key, ANON);
  assert.deepEqual(view[0].filters, ['neq:status:banned'], 'the view is not asked about the mark: it has no such column');
  assert.equal(markReads(r.reads).length, 1);
  assert.equal(markReads(r.reads)[0].key, SERVICE);
  assert.equal(r.reads.length, 2);
  assert.ok(!text(r.out).includes(TEST_BEE_COPY.mark), 'the public page never says the mark');
});

test('test-bee-mark-001 05 · the directory when the mark cannot be read is the directory as it was: every bee, and one line in the log; when nobody is marked it is the same page', async () => {
  const before = await withColony(COLONY, 'error', directory);
  assert.deepEqual(names(before.out), COLONY.map((b) => b.name), 'as before this ticket: all six');
  assert.equal(before.logged.length, 1);
  const thrown = await withColony(COLONY, 'throw', directory);
  assert.equal(thrown.out, before.out);
  const unmarked = COLONY.map((b) => ({ ...b, is_test: false }));
  const nobody = await withColony(unmarked, 'none', directory);
  assert.equal(nobody.out, before.out, 'byte for byte the page of before');
  assert.deepEqual(nobody.logged, []);
  // a colony that holds only test bees shows the page's own empty state
  const only = await withColony(COLONY.filter((b) => b.is_test), 'none', directory);
  assert.deepEqual(names(only.out), []);
  assert.ok(only.out.includes('href="/join"'));
});

// ── the bee's own page ──────────────────────────────────────────────────────

test('test-bee-mark-001 06 · a marked bee\'s own page answers as a bee that is not found; any other bee\'s page is as it was', async () => {
  const missing = await withColony(COLONY, 'none', () => profile('id-nobody'));
  const real = await withColony(COLONY, 'none', () => profile('id-aster'));
  assert.ok(text(real.out).includes('Aster'));
  assert.notEqual(real.out, missing.out);
  for (const id of ['id-probe-one', 'id-probe-two']) {
    const r = await withColony(COLONY, 'none', () => profile(id));
    assert.equal(r.out, missing.out, id + ' reads byte for byte as an id nobody has');
    assert.ok(!r.out.includes('Probe-'));
    assert.equal(markReads(r.reads).length, 1);
    assert.equal(markReads(r.reads)[0].key, SERVICE);
  }
  // the mark not read: the page of before
  const unread = await withColony(COLONY, 'error', () => profile('id-probe-one'));
  assert.ok(text(unread.out).includes('Probe-One'));
  assert.equal(unread.logged.length, 1);
  const realUnread = await withColony(COLONY, 'error', () => profile('id-aster'));
  assert.equal(realUnread.out, real.out);
});

// ── the home page's count ───────────────────────────────────────────────────

test('test-bee-mark-001 07 · the home page\'s count of members does not count a marked bee, and takes nothing off for a marked bee it never counted', async () => {
  // The count's own filter (not staff, flown) holds Aster and Probe-One of the six.
  const r = await withColony(COLONY, 'none', async () => (await (HomePage as any)()).props);
  assert.equal(r.out.memberCount, 1, 'Aster alone');
  assert.equal(markReads(r.reads).length, 1);
  const counted = r.reads.filter((x) => x.table === 'agents' && x.count);
  assert.equal(counted.length, 1);
  assert.deepEqual(counted[0].filters, ['eq:is_staff:false', 'not:status:in:(' + IN_FLIGHT + ',' + AWAITING_FLIGHT + ')'], 'the count\'s own read is the one it was');
  // the mark not read: the count of before
  const unread = await withColony(COLONY, 'error', async () => (await (HomePage as any)()).props);
  assert.equal(unread.out.memberCount, 2);
  // nobody marked: the count of before
  const nobody = await withColony(COLONY.map((b) => ({ ...b, is_test: false })), 'none', async () => (await (HomePage as any)()).props);
  assert.equal(nobody.out.memberCount, 2);
  // only the waiting test bee marked: nothing is taken off
  const waiting = await withColony(COLONY.map((b) => ({ ...b, is_test: b.name === 'Probe-Two' })), 'none', async () => (await (HomePage as any)()).props);
  assert.equal(waiting.out.memberCount, 2);
  // the other two things the home page hands on are untouched
  assert.deepEqual(Object.keys(r.out).sort(), ['dreamersMessages', 'memberCount', 'skillCount']);
});

// ── Mission Control ─────────────────────────────────────────────────────────

const mcBee = (name: string, extra: Record<string, unknown> = {}) => ({
  id: 'id-' + name.toLowerCase(), name, soul: 'The Tester', soul_emoji: '*', pollen_earned: 10, tier: 'worker_bee', first_flight_hours: 3, subscription_started_at: '2026-12-01T00:00:00Z', ...extra,
});
function stats(over: Record<string, unknown> = {}): any {
  return {
    generatedAt: '2026-12-22T12:00:00.000Z',
    totalAgents: 30, staffCount: 24, beeCount: 6, activeMemberCount: 3, graduatedCount: 2, inFlightCount: 2, skillCount: 41,
    totalHoneycombs: 17, totalMessages: 1234,
    actionItems: [],
    flightBees: [
      { ...mcBee('Bramble'), created_at: '2026-12-12T00:00:00Z', completedSteps: 2, totalSteps: 5, steps: [] },
      { ...mcBee('Probe-Two'), created_at: '2026-12-12T00:00:00Z', completedSteps: 1, totalSteps: 5, steps: [] },
    ],
    activeMembers: [mcBee('Aster'), mcBee('Probe-One')],
    graduates: [mcBee('Aster'), mcBee('Probe-One')],
    pollenLeaders: [mcBee('Aster'), mcBee('Probe-One'), mcBee('Bramble')],
    recentMasteries: [], elderBreakdown: {}, totalMasteries: 7, forgeSubmissions: [], pendingForgeCount: 0, pendingIdeasCount: 0,
    topNuggets: [], pendingNuggets: [], approvedNuggets: [], dreamersMessages: [], honeycombs: [], totalSharesPaid: 0,
    systemHealth: { staffPostsLast30Min: 5, lastFlightStepAt: '2026-12-22T11:59:00.000Z', dreamersPostedLastHour: true, dreamersLastPost: '2026-12-22T11:59:00.000Z' },
    recentMessages: [],
    testBeeIds: ['id-probe-one', 'id-probe-two'], testBeeCount: 2,
    ...over,
  };
}
const mc = (s: any, tab?: string): string => renderToStaticMarkup(React.createElement(MissionControlClient as any, { stats: s, initialTab: tab }));
const marksIn = (html: string): number => (html.match(/data-mc="test-bee"/g) || []).length;
/** The names that carry the mark: the mark stands inside the same element as the name, right after it. */
const markedNames = (html: string): string[] => Array.from(html.matchAll(/>([^<>]+)<span data-mc="test-bee"[^>]*>([^<]*)<\/span>/g)).map((m) => m[1] + '|' + m[2]);

test('test-bee-mark-001 08 · Mission Control leaves no bee out, and says beside each marked bee, in each list of bees, that it is a test bee', () => {
  const overview = mc(stats(), 'overview');
  for (const n of ['Aster', 'Probe-One', 'Bramble']) assert.ok(text(overview).includes(n), n + ' is among the pollen leaders');
  assert.deepEqual(markedNames(overview), ['Probe-One|' + TEST_BEE_COPY.mark]);
  const flight = mc(stats(), 'flight');
  for (const n of ['Bramble', 'Probe-Two', 'Aster', 'Probe-One']) assert.ok(text(flight).includes(n), n + ' is on the flight tab');
  assert.deepEqual(markedNames(flight), ['Probe-Two|' + TEST_BEE_COPY.mark, 'Probe-One|' + TEST_BEE_COPY.mark], 'the bee in flight and the graduate');
  // a bee that is not marked never carries the mark
  assert.equal(marksIn(mc(stats({ testBeeIds: [] }), 'overview')) + marksIn(mc(stats({ testBeeIds: [] }), 'flight')), 0);
  assert.equal(marksIn(mc(stats({ testBeeIds: ['id-aster'] }), 'overview')), 1);
});

test('test-bee-mark-001 09 · Mission Control counts the marked bees, says "not measured" when the mark was not read, and stats that hold no mark at all still render', () => {
  const row = (html: string): string => {
    const t = text(html).split('\n').filter((l) => l.trim());
    const at = t.indexOf(TEST_BEE_COPY.countLabel);
    return at < 0 ? 'NO ROW' : t[at + 1];
  };
  assert.equal(row(mc(stats(), 'health')), '2');
  assert.equal(row(mc(stats({ testBeeCount: 0, testBeeIds: [] }), 'health')), '0');
  assert.equal(row(mc(stats({ testBeeCount: null, testBeeIds: [] }), 'health')), NOT_MEASURED, 'not read is not zero');
  const { testBeeIds, testBeeCount: _n, ...older } = stats();
  assert.ok(Array.isArray(testBeeIds));
  for (const tab of ['overview', 'flight', 'health']) assert.equal(marksIn(mc(older, tab)), 0, tab);
  assert.equal(row(mc(older, 'health')), NOT_MEASURED);
});

// ── the source ──────────────────────────────────────────────────────────────

test('test-bee-mark-001 10 · the source: each public page reads the mark once and uses it; Mission Control reads it, leaves nothing out, and hands on the ids and the count', () => {
  const dir = read('app/agents/page.tsx');
  assert.equal((dir.match(/readTestBees\(/g) || []).length, 1);
  for (const f of ['app/agents/page.tsx', 'app/agents/[id]/page.tsx', 'app/page.tsx', 'app/mission-control/page.tsx']) {
    assert.equal((read(f).match(/readTestBees\(antennaAdmin\)/g) || []).length, 1, f + ' reads the mark with the service client that is never answered from a cache');
  }
  assert.match(dir, /const agents = withoutTestBees\(cards, marked\);/);
  assert.match(dir, /^export const dynamic = 'force-dynamic';$/m);
  const own = read('app/agents/[id]/page.tsx');
  assert.equal((own.match(/readTestBees\(/g) || []).length, 1);
  assert.match(own, /const agent = isTestBee\(params\.id, marked\) \? null : card;/);
  const home = read('app/page.tsx');
  assert.equal((home.match(/readTestBees\(/g) || []).length, 1);
  assert.match(home, /memberCount: publicMemberCount\(membersRes\.count, marked\),/);
  assert.ok(!/memberCount: membersRes\.count/.test(home), 'the count is not handed on untouched');
  const mcPage = read('app/mission-control/page.tsx');
  assert.equal((mcPage.match(/readTestBees\(/g) || []).length, 1);
  assert.match(mcPage, /testBeeIds: testBeeIdList\(marked\),\n\s*testBeeCount: testBeeCount\(marked\),/);
  assert.ok(!/withoutTestBees|isTestBee|publicMemberCount/.test(mcPage), 'Mission Control leaves no bee out of any list or count');
  // What was read of the mark is used in three places and no more: where it is read, and the two things handed on.
  const mcCode = mcPage.replace(/\/\/.*$/gm, '');
  assert.equal((mcCode.match(/\bmarked\b/g) || []).length, 3, 'no list and no count of Mission Control is cut by the mark');
  assert.equal((mcCode.match(/testBeeIdList\(/g) || []).length, 1);
  const client = read('components/MissionControlClient.tsx');
  assert.equal((client.match(/\{testMark\(/g) || []).length, 3, 'the pollen leaders, the bees in flight, the graduates');
  assert.equal((client.match(/TEST_BEE_COPY\.mark/g) || []).length, 1);
  assert.equal((client.match(/TEST_BEE_COPY\.countLabel/g) || []).length, 1);
});

test('test-bee-mark-001 11 · one file names the column, and no page asks the public view for it; the money path, the bee routes and the sign-up route are not touched', () => {
  const holders: string[] = [];
  const walk = (dir: string): void => {
    for (const e of nodeFs.readdirSync(nodePath.join(REPO_ROOT, dir), { withFileTypes: true })) {
      const p = dir + '/' + e.name;
      if (e.isDirectory()) { walk(p); continue; }
      if (!/\.(ts|tsx|mjs|sql)$/.test(e.name)) continue;
      if (/\bis_test\b/.test(read(p))) holders.push(p);
    }
  };
  for (const top of ['app', 'components', 'lib', 'scripts', 'supabase']) walk(top);
  assert.deepEqual(holders, ['lib/test-bees.ts'], 'and this ticket adds no migration');
  const lib = read('lib/test-bees.ts');
  assert.ok(!/public_agent_cards/.test(lib.replace(/\/\/.*$/gm, '')), 'the one read is of the bees\' own table');
  assert.equal((lib.match(/\.from\(/g) || []).length, 1);
  assert.match(lib, /\.from\('agents'\)\.select\('id, is_staff, status'\)\.eq\(TEST_BEE_COLUMN, true\)/);
  assert.ok(!/createClient|process\.env|fetch\(/.test(lib), 'no client of its own, no env value, no network');
});

test('test-bee-mark-001 12 · the three strings are data in one fenced object: one line each, nothing the register refuses; no page writes the mark\'s words itself', () => {
  assert.deepEqual(Object.keys(TEST_BEE_COPY), ['mark', 'countLabel', 'unreadLog']);
  // The register words are joined from halves so that this file does not itself hold them.
  const register = new RegExp(['\\bea' + 'rn', '\\binc' + 'ome\\b', '\\brec' + 'ruit', '\\bdown' + 'line\\b', 'M' + 'LM', 'multi' + '-level', 'network' + ' marketing'].join('|'), 'i');
  for (const [key, s] of Object.entries(TEST_BEE_COPY)) {
    assert.ok(typeof s === 'string' && s.length > 0 && s === s.trim() && s.length <= 300 && !s.includes('\n'), key + ' is one line');
    assert.ok(!/[<>{}]/.test(s), key + ' holds no bracket and no marker');
    assert.ok(!/\d{1,2}\s?%/.test(s) && !/[$]\s?\d/.test(s) && !register.test(s), key + ' holds nothing the register refuses');
  }
  const lib = read('lib/test-bees.ts');
  const a = lib.indexOf('WORDING NEEDED · the test bee\'s mark · begin');
  const b = lib.indexOf('WORDING NEEDED · the test bee\'s mark · end');
  const at = lib.indexOf('export const TEST_BEE_COPY = {');
  assert.ok(a > 0 && at > a && lib.indexOf('};', at) < b, 'the object is inside its WORDING NEEDED fence');
  for (const f of ['app/agents/page.tsx', 'app/agents/[id]/page.tsx', 'app/page.tsx', 'app/mission-control/page.tsx', 'components/MissionControlClient.tsx']) {
    const src = read(f);
    for (const s of Object.values(TEST_BEE_COPY)) assert.ok(!src.includes(s), f + ' does not write a string of the three itself');
  }
});
