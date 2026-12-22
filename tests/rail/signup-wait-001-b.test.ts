// tests/rail/signup-wait-001-b.test.ts
// ----------------------------------------------------------------------------
// THE HIVE — SIGNUP-WAIT-001-b: the broadcast route's two audiences that find a
// Scout find it by either word, the waiting one and the old one.
// Runs under the repo's one test command: npm run test:rail
//
// WHAT IS REAL AND WHAT IS STUBBED:
//   ROUTE  — REAL: the POST of app/api/colony-broadcast/route.ts, called with real
//            requests, with Mission Control's lock and the same-site check before
//            it; lib/flight-state.ts; lib/mission-control-access.ts;
//            lib/supabase/server.ts.
//   STUBBED: as tests/rail/mc-auth-002-b.test.ts does it, and for the same reason:
//            three modules replaced WHOLE at node's module loader before the route
//            is imported ('@supabase/ssr', 'next/headers', 'resend'); nothing is
//            assigned onto their exports. createClient on
//            require('@supabase/supabase-js') IS assigned, as main's tests assign it:
//            an in-memory stand-in that APPLIES the filters the route asks for
//            (eq, neq, in, not … in) to a made-up list of bees, and records them.
//   SOURCE — test 06 reads files from the repo (not dist).
// No network, no database, no mail. Every address is an invented one at example.test.
// ----------------------------------------------------------------------------
import './resolver'; // MUST stay first: installs the '@/...' require hook.
import test from 'node:test';
import assert from 'node:assert/strict';

import { AWAITING_FLIGHT, IN_FLIGHT, NOT_YET_FLOWN } from '@/lib/flight-state';

const nodeFs: any = require('node:fs');
const nodePath: any = require('node:path');
const nodeModule: any = require('node:module');
const supabaseModule: any = require('@supabase/supabase-js');

// Placeholders, named as placeholders. No real value is in this file.
const PLACEHOLDER = 'placeholder-not-a-key';
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://placeholder.invalid';
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = PLACEHOLDER;
process.env.SUPABASE_SERVICE_ROLE_KEY = PLACEHOLDER;
process.env.RESEND_API_KEY = PLACEHOLDER;
process.env.MISSION_CONTROL_EMAILS = 'founder@example.test';

const FOUNDER = 'founder@example.test';
const SITE = 'https://site.example.test';

// ── the session and the mail, stood in at the loader ────────────────────────
const session: { email: string | null; asked: number } = { email: null, asked: 0 };
const mail: { sent: any[] } = { sent: [] };
const STAND_INS: Record<string, any> = {
  '@supabase/ssr': {
    createServerClient: () => ({ auth: { getUser: async () => { session.asked += 1; return { data: { user: session.email === null ? null : { email: session.email } }, error: null }; } } }),
  },
  'next/headers': { cookies: () => ({ getAll: () => [], set: () => {} }) },
  'resend': { Resend: class { emails: any; constructor() { this.emails = { send: async (m: any) => { mail.sent.push(m); return { id: 'm-1' }; } }; } } },
};
const realLoad = nodeModule._load;
nodeModule._load = function (this: unknown, request: string, ...rest: any[]) {
  if (Object.prototype.hasOwnProperty.call(STAND_INS, request)) return STAND_INS[request];
  return realLoad.call(this, request, ...rest);
};

// ── the service role: a list of bees, and a query that applies what it is asked ──
type Filter = [string, string, any];
interface Asked { table: string; op: string; filters: Filter[] }
const BEES: any[] = [
  { id: 'staff-1', name: 'ESMERALDA', is_staff: true, tier: 'queens_council', status: 'active', email: 'staff@example.test', notification_channel: 'email' },
  { id: 'scout-waiting', name: 'Scout Waiting', tier: 'scout', status: AWAITING_FLIGHT, email: 'scout-waiting@example.test', notification_channel: 'email' },
  { id: 'scout-old-word', name: 'Scout Old Word', tier: 'scout', status: IN_FLIGHT, email: 'scout-old-word@example.test', notification_channel: 'email' },
  { id: 'scout-lapsed', name: 'Scout Lapsed', tier: 'scout', status: 'inactive', email: 'scout-lapsed@example.test', notification_channel: 'email' },
  { id: 'worker-flying', name: 'Worker Flying', tier: 'worker_bee', status: IN_FLIGHT, email: 'worker-flying@example.test', notification_channel: 'email' },
  { id: 'worker-waiting', name: 'Worker Waiting', tier: 'worker_bee', status: AWAITING_FLIGHT, email: 'worker-waiting@example.test', notification_channel: 'email' },
  { id: 'honey-active', name: 'Honey Active', tier: 'honey_maker', status: 'active', email: 'honey-active@example.test', notification_channel: 'email' },
];
const db: { asked: Asked[]; built: number; broadcasts: any[] } = { asked: [], built: 0, broadcasts: [] };
function keeps(row: any, f: Filter): boolean {
  const [how, col, val] = f;
  if (how === 'eq') return row[col] === val;
  if (how === 'neq') return row[col] !== val;
  if (how === 'in') return (val as any[]).indexOf(row[col]) !== -1;
  if (how === 'not.in') return String(val).replace(/^\(|\)$/g, '').split(',').indexOf(row[col]) === -1;
  throw new Error('the stand-in was asked for a filter it does not know: ' + how);
}
function resolve(st: Asked, payload: any, one: boolean): { data: any; error: any } {
  db.asked.push(st);
  if (st.table === 'agents') {
    const rows = BEES.filter((b) => st.filters.every((f) => keeps(b, f)));
    return { data: one ? rows[0] ?? null : rows, error: null };
  }
  if (st.table === 'colony_broadcasts') {
    if (st.op === 'insert') { const row = { id: 'b-' + (db.broadcasts.length + 1), ...payload }; db.broadcasts.push(row); return { data: row, error: null }; }
    const id = (st.filters.find((f) => f[1] === 'id') || [])[2];
    const row = db.broadcasts.find((b) => b.id === id) ?? null;
    if (st.op === 'update' && row) Object.assign(row, payload);
    return { data: st.op === 'update' ? null : row, error: null };
  }
  if (st.table === 'broadcast_deliveries') return { data: { id: 'd-1' }, error: null };
  return { data: null, error: null };
}
function query(table: string): any {
  const st: Asked = { table, op: 'select', filters: [] };
  let payload: any = null;
  const api: any = {
    select: () => api,
    insert: (p: any) => { st.op = 'insert'; payload = p; return api; },
    update: (p: any) => { st.op = 'update'; payload = p; return api; },
    eq: (k: string, v: any) => { st.filters.push(['eq', k, v]); return api; },
    neq: (k: string, v: any) => { st.filters.push(['neq', k, v]); return api; },
    in: (k: string, v: any[]) => { st.filters.push(['in', k, v.slice()]); return api; },
    not: (k: string, op: string, v: any) => { st.filters.push(['not.' + op, k, v]); return api; },
    single: async () => resolve(st, payload, true),
    then: (ok: any, bad: any) => Promise.resolve(resolve(st, payload, false)).then(ok, bad),
  };
  return api;
}
supabaseModule.createClient = () => { db.built += 1; return { from: (t: string) => query(t) }; };

import * as broadcastRoute from '@/app/api/colony-broadcast/route';

const REPO_ROOT: string = nodePath.resolve(__dirname, '..', '..', '..');
const read = (p: string): string => nodeFs.readFileSync(nodePath.join(REPO_ROOT, p), 'utf8');

function reset(email: string | null = FOUNDER): void {
  db.asked = []; db.built = 0; db.broadcasts = []; mail.sent = []; session.email = email; session.asked = 0;
}
async function broadcast(audience: string | undefined, deliverNow: boolean): Promise<{ status: number; json: any }> {
  const url = SITE + '/api/colony-broadcast';
  const body: any = { authored_by: 'staff-1', subject: 'A test subject', content: 'A test body.', deliver_now: deliverNow };
  if (audience !== undefined) body.audience = audience;
  const req: any = new Request(url, { method: 'POST', headers: { 'content-type': 'application/json', 'sec-fetch-site': 'same-origin' }, body: JSON.stringify(body) });
  req.nextUrl = new URL(url);
  const res: Response = await (broadcastRoute as any).POST(req);
  const text = await res.text();
  let json: any = null;
  try { json = JSON.parse(text); } catch { json = null; }
  return { status: res.status, json };
}
/** The filters of the audience read: the one read of agents that is not the author's own row. */
function audienceFilters(): Filter[][] {
  return db.asked.filter((a) => a.table === 'agents' && !a.filters.some((f) => f[1] === 'id')).map((a) => a.filters);
}
const found = (filters: Filter[]): string[] => BEES.filter((b) => filters.every((f) => keeps(b, f))).map((b) => b.id).sort();

test('signup-wait-001-b 01 · the audience "scouts" finds a Scout that waits and a Scout that holds the old word, and nobody else', async () => {
  reset();
  const res = await broadcast('scouts', false);
  assert.equal(res.status, 200);
  assert.equal(res.json.status, 'queued');
  assert.equal(res.json.estimated_recipients, 2);
  const asked = audienceFilters();
  assert.equal(asked.length, 1);
  assert.deepEqual(asked[0], [['eq', 'tier', 'scout'], ['in', 'status', [AWAITING_FLIGHT, IN_FLIGHT]]]);
  assert.deepEqual(found(asked[0]), ['scout-old-word', 'scout-waiting']);
  assert.equal(mail.sent.length, 0, 'queued: nothing is sent');
});

test('signup-wait-001-b 02 · the audience "former_scouts" finds a Scout whose trial is over, and no longer a Scout that is waiting for its First Flight', async () => {
  reset();
  const res = await broadcast('former_scouts', false);
  assert.equal(res.status, 200);
  assert.equal(res.json.estimated_recipients, 1);
  const asked = audienceFilters();
  assert.equal(asked.length, 1);
  assert.deepEqual(asked[0], [['eq', 'tier', 'scout'], ['not.in', 'status', '(' + AWAITING_FLIGHT + ',' + IN_FLIGHT + ')']]);
  assert.deepEqual(found(asked[0]), ['scout-lapsed']);
  assert.ok(found(asked[0]).indexOf('scout-waiting') === -1, 'a waiting Scout is not a former Scout');
  // what main's line found, shown on the same bees: the waiting Scout among the former ones
  assert.deepEqual(found([['eq', 'tier', 'scout'], ['neq', 'status', IN_FLIGHT]]), ['scout-lapsed', 'scout-waiting']);
});

test('signup-wait-001-b 03 · sent now to "scouts": the mail goes to the two Scouts not yet flown and to no one else', async () => {
  reset();
  const res = await broadcast('scouts', true);
  assert.equal(res.status, 200);
  assert.equal(res.json.delivered, 2);
  assert.equal(res.json.failed, 0);
  assert.deepEqual(mail.sent.map((m) => m.to).sort(), ['scout-old-word@example.test', 'scout-waiting@example.test']);
});

test('signup-wait-001-b 04 · sent now to "former_scouts": the mail goes to the lapsed Scout alone; a waiting Scout gets no mail meant for one whose trial is over', async () => {
  reset();
  const res = await broadcast('former_scouts', true);
  assert.equal(res.status, 200);
  assert.equal(res.json.delivered, 1);
  assert.deepEqual(mail.sent.map((m) => m.to), ['scout-lapsed@example.test']);
});

test('signup-wait-001-b 05 · the other audiences ask what they asked before: one filter on the tier or none, and never the bee\'s state', async () => {
  const want: Array<[string | undefined, Filter[]]> = [
    ['workers', [['eq', 'tier', 'worker_bee']]],
    ['honey_makers', [['eq', 'tier', 'honey_maker']]],
    ['queens_council', [['eq', 'tier', 'queens_council']]],
    ['active_paid', [['in', 'tier', ['worker_bee', 'honey_maker', 'queens_council']]]],
    ['all', []],
    [undefined, []],
    ['a word the route does not know', []],
  ];
  for (const [audience, filters] of want) {
    reset();
    const res = await broadcast(audience, false);
    assert.equal(res.status, 200, String(audience));
    const asked = audienceFilters();
    assert.equal(asked.length, 1, String(audience));
    assert.deepEqual(asked[0], filters, String(audience));
    assert.ok(!asked[0].some((f) => f[1] === 'status'), String(audience) + ' does not ask the state');
  }
});

test('signup-wait-001-b 06 · the lock is still first, and the source: a stranger gets 404 and no bee is read; the route names the old word in no line of code and takes the two words from lib/flight-state.ts', async () => {
  reset(null);
  const res = await broadcast('scouts', true);
  assert.equal(res.status, 404);
  assert.equal(db.built, 0);
  assert.equal(db.asked.length, 0);
  assert.equal(mail.sent.length, 0);
  const src = read('app/api/colony-broadcast/route.ts');
  const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  assert.ok(!code.includes('first' + '_flight') && !code.includes('awaiting' + '_flight'), 'neither word is written in the route: both come from one file');
  assert.equal((src.match(/^import \{ NOT_YET_FLOWN \} from '@\/lib\/flight-state';$/gm) || []).length, 1);
  assert.equal((code.match(/NOT_YET_FLOWN/g) || []).length, 3, 'the import and the two audiences');
  assert.deepEqual(NOT_YET_FLOWN, [AWAITING_FLIGHT, IN_FLIGHT]);
  assert.match(code, /case 'scouts':\s*query = query\.eq\('tier', 'scout'\)\.in\('status', NOT_YET_FLOWN\);/);
  assert.match(code, /case 'former_scouts':\s*query = query\.eq\('tier', 'scout'\)\.not\('status', 'in', '\(' \+ NOT_YET_FLOWN\.join\(','\) \+ '\)'\);/);
});
