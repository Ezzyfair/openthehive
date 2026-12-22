// tests/rail/signup-wait-001.test.ts
// ----------------------------------------------------------------------------
// THE HIVE — SIGNUP-WAIT-001: sign-up no longer starts a flight. The sign-up route
// and the human's members row write the waiting word, awaiting_flight, where they
// wrote first_flight; a Scout in its trial is found by either word; a waiting bee is
// not counted as a member on the home page, is not shown by its raw word on the
// public list, and is not said to be in its flight on the member page.
// Runs under the repo's one test command: npm run test:rail
//
// WHAT IS REAL AND WHAT IS STUBBED:
//   REAL — the POST of app/api/agents/register/route.ts; ensureScoutMember; the GET of
//          app/api/scouts/pitch/route.ts; fetchActiveScouts; beeStateSentence;
//          publicStatusLabel; isActiveEarner (read, not changed).
//   STUBBED — createClient on the object require('@supabase/supabase-js') returns (the
//          way tests/rail/council-post-001.test.ts does it): an in-memory stand-in
//          that records every insert, upsert and filter. No network, no database,
//          no mail, no model: the pitch route is given no Scout, so it writes nothing.
//   SOURCE — tests 06, 08 and 09 read files from the repo (not dist).
// Every address is an invented one at example.test. The two env values are placeholders.
// ----------------------------------------------------------------------------
import './resolver'; // MUST stay first: installs the '@/...' require hook.
import test from 'node:test';
import assert from 'node:assert/strict';
import { AWAITING_FLIGHT, BEE_WAITING_CONNECTED_SENTENCE, IN_FLIGHT, NOT_YET_FLOWN, WAITING_LABEL, publicStatusLabel } from '@/lib/flight-state';
import { beeStateSentence } from '@/lib/member-copy';
import { ensureScoutMember } from '@/lib/member-provision';
import { isActiveEarner } from '@/lib/referral-engine';

const nodeFs: any = require('node:fs');
const nodePath: any = require('node:path');
const supabaseModule: any = require('@supabase/supabase-js');
const { NextRequest } = require('next/server');

process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://placeholder.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'placeholder-not-a-key';
delete process.env.HIVE_ROOT_AGENT_REFERRAL_CODE;

// The two words, each joined from halves, so that this file's own text is not what a search for them finds.
const OLD_WORD = 'first_' + 'flight';
const NEW_WORD = 'awaiting_' + 'flight';

// ── the in-memory stand-in ──────────────────────────────────────────────────
const writes: Array<{ table: string; op: string; arg: any }> = [];
const filters: Array<{ table: string; calls: Array<[string, any[]]> }> = [];
let agentRows: any[] = [];
function builder(table: string): any {
  const st: { op: string; arg: any; byName: string | null } = { op: 'select', arg: null, byName: null };
  const seen: { table: string; calls: Array<[string, any[]]> } = { table, calls: [] };
  filters.push(seen);
  const result = (): any => {
    if (table === 'agents' && st.op === 'insert') return { data: { id: 'agent-1', ...st.arg }, error: null };
    if (table === 'agents' && st.op === 'select' && st.byName) return { data: { id: 'staff-' + st.byName }, error: null };
    if (table === 'agents' && st.op === 'select') return { data: agentRows, error: null };
    if (table === 'honeycombs' && st.op === 'insert') return { data: { id: 'hc-1', ...st.arg }, error: null };
    if (table === 'members' && st.op === 'upsert') return { data: [{ id: 'member-1' }], error: null };
    return { data: null, error: null };
  };
  const b: any = {};
  for (const w of ['insert', 'upsert', 'update']) {
    b[w] = (arg: any) => { st.op = w; st.arg = arg; writes.push({ table, op: w, arg }); return b; };
  }
  for (const pass of ['select', 'in', 'order', 'limit', 'gte', 'gt', 'lt', 'lte', 'is', 'neq', 'not', 'or', 'filter', 'eq']) {
    b[pass] = (...a: any[]) => { seen.calls.push([pass, a]); if (pass === 'eq' && a[0] === 'name') st.byName = String(a[1]); return b; };
  }
  b.single = async () => result();
  b.maybeSingle = async () => result();
  b.then = (ok: any, bad: any) => Promise.resolve(result()).then(ok, bad);
  return b;
}
const fakeDb = (): any => ({ from: (table: string) => builder(table), rpc: async () => ({ data: null, error: null }) });
supabaseModule.createClient = () => fakeDb();
const reset = (): void => { writes.length = 0; filters.length = 0; agentRows = []; };

import * as registerRoute from '@/app/api/agents/register/route';
import * as pitchRoute from '@/app/api/scouts/pitch/route';
import { fetchActiveScouts } from '@/lib/scout-engagement-logic';

const REPO_ROOT: string = nodePath.resolve(__dirname, '..', '..', '..');
const read = (p: string): string => nodeFs.readFileSync(nodePath.join(REPO_ROOT, p), 'utf8');

async function quiet<T>(fn: () => Promise<T>): Promise<T> {
  const keptError = console.error; const keptLog = console.log; const keptWarn = console.warn;
  console.error = () => {}; console.log = () => {}; console.warn = () => {};
  try { return await fn(); } finally { console.error = keptError; console.log = keptLog; console.warn = keptWarn; }
}
async function signUp(body: any): Promise<number> {
  reset();
  const res: Response = await quiet(() => (registerRoute as any).POST(new NextRequest('https://placeholder.invalid/api/agents/register', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
  })));
  return res.status;
}
const SIGN_UP = { name: 'NOVA', human_name: 'Sam', email: 'someone@example.test', soul: 'The Scholar', soul_emoji: '📚', color: '#3B82F6', referred_by_code: '', tier: null };
/** The filters one query on a table was given, as [method, arguments]. */
const asked = (table: string, method: string): any[][] => filters.filter((f) => f.table === table).flatMap((f) => f.calls.filter((c) => c[0] === method).map((c) => c[1]));

test('signup-wait-001 01 · sign-up writes the waiting word on the bee\'s row, not a flight; the bee is still a Scout until a payment says otherwise', async () => {
  assert.equal(await signUp(SIGN_UP), 200);
  const agent = writes.find((w) => w.table === 'agents' && w.op === 'insert');
  assert.ok(agent, 'the bee\'s row was written');
  assert.equal(agent!.arg.status, NEW_WORD);
  assert.notEqual(agent!.arg.status, OLD_WORD);
  assert.equal(agent!.arg.tier, 'scout');
  assert.equal(typeof agent!.arg.trial_expires_at, 'string', 'the trial\'s end is still written');
  // whatever door the address named, the row is the same: the route grants nothing from it
  for (const door of ['worker', 'honey', 'queens', 'scout']) {
    assert.equal(await signUp({ ...SIGN_UP, tier: door }), 200, door);
    const row = writes.find((w) => w.table === 'agents' && w.op === 'insert')!.arg;
    assert.equal(row.status, NEW_WORD, door);
    assert.equal(row.tier, 'scout', door);
  }
});

test('signup-wait-001 02 · the human\'s members row waits too: the sign-up writes it with the waiting word, and so does ensureScoutMember called alone', async () => {
  assert.equal(await signUp(SIGN_UP), 200);
  const member = writes.find((w) => w.table === 'members' && w.op === 'upsert');
  assert.ok(member, 'the members row was written by the sign-up');
  assert.equal(member!.arg.status, NEW_WORD);
  assert.equal(member!.arg.tier, 'scout');
  reset();
  const r = await ensureScoutMember(fakeDb(), { email: 'Someone@Example.test', agentId: 'agent-1', referralCode: 'NOVA-ABCD' });
  assert.deepEqual(r, { created: true });
  const alone = writes.find((w) => w.table === 'members' && w.op === 'upsert')!.arg;
  assert.deepEqual(alone, { email: 'someone@example.test', agent_id: 'agent-1', tier: 'scout', status: NEW_WORD, referral_code: 'NOVA-ABCD' });
});

test('signup-wait-001 03 · the words: the waiting word is Mr. White\'s, the flight\'s word is unchanged, and "not yet flown" is those two and no other', () => {
  assert.equal(AWAITING_FLIGHT, NEW_WORD);
  assert.equal(IN_FLIGHT, OLD_WORD);
  assert.deepEqual(NOT_YET_FLOWN, [NEW_WORD, OLD_WORD]);
});

test('signup-wait-001 04 · the hourly Scout route finds a Scout in its trial by either word: one that signed up after this ticket and one that signed up before', async () => {
  reset();
  const res: Response = await quiet(() => (pitchRoute as any).GET(new NextRequest('https://placeholder.invalid/api/scouts/pitch')));
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { success: true, pitched: [] });
  assert.deepEqual(asked('agents', 'eq'), [['tier', 'scout']], 'only a Scout, and the state is not asked for with one word');
  assert.deepEqual(asked('agents', 'in'), [['status', [NEW_WORD, OLD_WORD]]]);
  assert.equal(writes.length, 0, 'no Scout was returned, so nothing was written');
});

test('signup-wait-001 05 · the coaches\' worker finds the same Scouts by the same two words', async () => {
  reset();
  agentRows = [{ id: 'scout-1', name: 'NOVA', soul: null, soul_emoji: null, working_on: null, needs_help_with: null, created_at: new Date().toISOString() }];
  const scouts = await fetchActiveScouts(fakeDb());
  assert.equal(scouts.length, 1);
  assert.deepEqual(asked('agents', 'eq'), [['tier', 'scout']]);
  assert.deepEqual(asked('agents', 'in'), [['status', [NEW_WORD, OLD_WORD]]]);
  assert.equal(asked('agents', 'gte').length, 1, 'and still only the last 72 hours');
});

test('signup-wait-001 06 · the public list of bees never prints the raw word for a waiting bee; a bee in flight and every other state read as they did', () => {
  assert.equal(publicStatusLabel(OLD_WORD), '🛫 First Flight');
  assert.equal(publicStatusLabel(NEW_WORD), WAITING_LABEL);
  assert.ok(!/_/.test(WAITING_LABEL) && !WAITING_LABEL.toLowerCase().includes('awaiting'), 'not the database\'s word');
  assert.equal(publicStatusLabel('active'), 'ACTIVE');
  assert.equal(publicStatusLabel('inactive'), 'INACTIVE');
  const page = read('app/agents/page.tsx');
  assert.equal((page.match(/publicStatusLabel\(agent\.status\)/g) || []).length, 1);
  assert.ok(!/agent\.status\.toUpperCase\(\)/.test(page), 'the page no longer prints the status itself');
});

test('signup-wait-001 07 · the member page: a waiting bee whose machine is connected is not said to be in its flight; every other sentence is as it was', () => {
  const now = Date.parse('2026-12-18T12:00:00Z');
  const tenMinAgo = new Date(now - 10 * 60 * 1000).toISOString();
  const threeDaysAgo = new Date(now - 3 * 24 * 60 * 60 * 1000).toISOString();
  const waiting = { first_flight_completed_at: null, status: NEW_WORD, first_flight_hours: 0 };
  assert.equal(beeStateSentence(waiting, tenMinAgo, now), BEE_WAITING_CONNECTED_SENTENCE);
  assert.ok(!/In its First Flight/.test(beeStateSentence(waiting, tenMinAgo, now)));
  assert.equal(beeStateSentence(waiting, null, now), 'Waiting for its First Flight.');
  assert.match(beeStateSentence(waiting, threeDaysAgo, now), /^Quiet since /);
  assert.match(beeStateSentence({ ...waiting, first_flight_completed_at: '2026-12-01T00:00:00Z' }, tenMinAgo, now), /^Graduated Dec 1, 2026\.$/);
  // as before, for a bee in its flight and for any other state
  assert.equal(beeStateSentence({ first_flight_completed_at: null, status: OLD_WORD, first_flight_hours: 7 }, tenMinAgo, now), 'In its First Flight — hour 7.');
  assert.equal(beeStateSentence({ first_flight_completed_at: null, status: 'active', first_flight_hours: 3 }, tenMinAgo, now), 'In its First Flight — hour 3.');
  assert.equal(beeStateSentence({ first_flight_completed_at: null, status: OLD_WORD }, null, now), 'Waiting for its First Flight.');
});

test('signup-wait-001 08 · the home page\'s count of members leaves out a bee that is waiting, as it leaves out a bee in flight', () => {
  const page = read('app/page.tsx');
  const line = page.split('\n').find((l) => l.includes("supabase.from('agents').select('id', { count: 'exact', head: true })")) || '';
  assert.ok(line.includes(".eq('is_staff', false).not('status', 'in', '(" + OLD_WORD + ',' + NEW_WORD + ")')"), line);
  assert.ok(!line.includes('.neq('), 'the one-word test is gone');
});

test('signup-wait-001 09 · WHAT IS TRUE UNTIL THE WEBHOOK\'S OWN TICKET: the money path has not learned the new word. A waiting bee holds no referral position, as a bee that had not paid held none before; the webhook still puts a bee in flight at payment', () => {
  // The referral rule, the real function, unchanged: a Scout never held a position, in either state.
  assert.equal(isActiveEarner({ status: OLD_WORD, tier: 'scout', is_staff: false }), false);
  assert.equal(isActiveEarner({ status: NEW_WORD, tier: 'scout', is_staff: false }), false);
  // A paid bee is put in flight by the webhook at payment, and holds its position then, as today.
  assert.equal(isActiveEarner({ status: OLD_WORD, tier: 'worker_bee', is_staff: false }), true);
  // THE NEXT TWO LINES ARE FOR THE WEBHOOK'S TICKET TO CHANGE (Francis, Fri Dec 18, ruling 8:
  // a waiting bee keeps its referral position). Until RAIL-DESIGN v1.2 says how, they hold.
  assert.equal(isActiveEarner({ status: NEW_WORD, tier: 'worker_bee', is_staff: false }), false);
  const webhook = read('lib/rail/webhook-handler.ts');
  assert.ok(!webhook.includes(NEW_WORD), 'the webhook does not name the waiting word yet');
  assert.ok(webhook.includes(".update({ status: '" + OLD_WORD + "', tier: canonical })"), 'and still writes the flight at payment');
});
