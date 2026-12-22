// tests/rail/join-soul-001.test.ts
// ----------------------------------------------------------------------------
// THE HIVE — JOIN-SOUL-001: a bee can be signed up with no soul ("Let my bee
// choose"), and nothing the sign-up writes then holds the word undefined or null.
// Runs under the repo's one test command: npm run test:rail
//
// WHAT IS REAL AND WHAT IS STUBBED:
//   ROUTE  — REAL: the POST exported by app/api/agents/register/route.ts, called
//            with a NextRequest. REAL beneath it: lib/member-provision.ts,
//            lib/cohort-assignment.ts, lib/email/welcome.ts, lib/tier.ts.
//            STUBBED: createClient on the object require('@supabase/supabase-js')
//            returns. The stand-in records every insert, upsert and update. No
//            network, no database, no mail.
//   SOURCE — the route and the webhook are read from the repo (not dist) for
//            tests 07 and 12.
// Every address is an invented one at example.test. The two env values are placeholders.
// ----------------------------------------------------------------------------
import './resolver'; // MUST stay first: installs the '@/...' require hook.
import test from 'node:test';
import assert from 'node:assert/strict';

const nodeFs: any = require('node:fs');
const nodePath: any = require('node:path');
const supabaseModule: any = require('@supabase/supabase-js');
const { NextRequest } = require('next/server');

process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://placeholder.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'placeholder-not-a-key';
delete process.env.HIVE_ROOT_AGENT_REFERRAL_CODE;

// ── the in-memory stand-in ──────────────────────────────────────────────────
interface Op { table: string; op: 'insert' | 'upsert' | 'update'; arg: any }
const world: { ops: Op[]; staffAsked: string[] } = { ops: [], staffAsked: [] };
function builder(table: string): any {
  const st: { op: string; arg: any; filters: Array<[string, any]> } = { op: 'select', arg: null, filters: [] };
  const result = (): any => {
    if (table === 'agents' && st.op === 'insert') return { data: { id: 'agent-1', ...st.arg }, error: null };
    if (table === 'agents' && st.op === 'select') {
      const byName = st.filters.find((f) => f[0] === 'name');
      if (byName) { world.staffAsked.push(String(byName[1])); return { data: { id: 'staff-' + byName[1] }, error: null }; }
      return { data: null, error: null };
    }
    if (table === 'honeycombs' && st.op === 'insert') return { data: { id: 'hc-1', ...st.arg }, error: null };
    return { data: null, error: null };
  };
  const b: any = {};
  for (const w of ['insert', 'upsert', 'update'] as const) {
    b[w] = (arg: any) => { st.op = w; st.arg = arg; world.ops.push({ table, op: w, arg }); return b; };
  }
  for (const pass of ['select', 'in', 'order', 'limit', 'gte', 'gt', 'lt', 'lte', 'is', 'neq', 'not', 'or', 'filter']) {
    b[pass] = (..._a: any[]) => b;
  }
  b.eq = (col: string, val: any) => { st.filters.push([col, val]); return b; };
  b.single = async () => result();
  b.maybeSingle = async () => result();
  b.then = (ok: any, bad: any) => Promise.resolve(result()).then(ok, bad);
  return b;
}
const fakeClient: any = { from: (table: string) => builder(table), rpc: async () => ({ data: null, error: null }) };
supabaseModule.createClient = () => fakeClient;

import * as registerRoute from '@/app/api/agents/register/route';

const REPO_ROOT: string = nodePath.resolve(__dirname, '..', '..', '..');
const read = (p: string): string => nodeFs.readFileSync(nodePath.join(REPO_ROOT, p), 'utf8');

async function signUp(body: any): Promise<{ status: number; json: any; ops: Op[]; staffAsked: string[] }> {
  world.ops = []; world.staffAsked = [];
  const keptError = console.error; const keptLog = console.log;
  console.error = () => {}; console.log = () => {};
  try {
    const req = new NextRequest('https://placeholder.invalid/api/agents/register', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
    });
    const res: Response = await (registerRoute as any).POST(req);
    return { status: res.status, json: await res.json(), ops: world.ops.slice(), staffAsked: world.staffAsked.slice() };
  } finally {
    console.error = keptError; console.log = keptLog;
  }
}
const first = (ops: Op[], table: string, op: string): any => (ops.find((o) => o.table === table && o.op === op) || { arg: undefined }).arg;
const all = (ops: Op[], table: string, op: string): any[] => ops.filter((o) => o.table === table && o.op === op).map((o) => o.arg);
/** One of the briefing's own markers, built here so that this file does not hold one. */
const MARK = (word: string): string => '{' + word + '}';
const BASE = { name: 'NOVA', email: 'someone@example.test', human_name: 'Sam' };
const SCHOLAR = { soul: 'The Scholar', soul_emoji: '📚', color: '#3B82F6' };
/** Every piece of text the sign-up wrote, in one string. */
const written = (ops: Op[]): string => ops.filter((o) => ['agents', 'honeycombs', 'messages'].includes(o.table))
  .map((o) => Object.values(o.arg || {}).filter((v) => typeof v === 'string').join('\n')).join('\n');

test('join-soul-001 01 · a sign-up with no soul is accepted: the bee is made with an empty soul, no codename and no bio', async () => {
  const r = await signUp({ ...BASE });
  assert.equal(r.status, 200);
  assert.equal(r.json.success, true);
  const row = first(r.ops, 'agents', 'insert');
  assert.equal(row.name, 'NOVA');
  assert.equal(row.soul, null);
  assert.equal(row.codename, null);
  assert.equal(row.bio, null);
  assert.equal(row.soul_emoji, null);
  assert.equal(row.avatar_emoji, '🐝');
  assert.equal(row.color, '#F5A623');
  assert.equal(row.tier, 'scout');
});

test('join-soul-001 02 · with a soul the bee\'s row is what it was: the soul, the soul as codename, and "{name} is {soul}." as bio', async () => {
  const r = await signUp({ ...BASE, ...SCHOLAR });
  assert.equal(r.status, 200);
  const row = first(r.ops, 'agents', 'insert');
  assert.equal(row.soul, 'The Scholar');
  assert.equal(row.codename, 'The Scholar');
  assert.equal(row.bio, 'NOVA is The Scholar.');
  assert.equal(row.soul_emoji, '📚');
  assert.equal(row.color, '#3B82F6');
});

test('join-soul-001 03 · a codename and a bio that are sent still win, with a soul and without', async () => {
  for (const soul of [SCHOLAR, {}]) {
    const r = await signUp({ ...BASE, ...soul, codename: 'Star', bio: 'A careful reader.' });
    const row = first(r.ops, 'agents', 'insert');
    assert.equal(row.codename, 'Star');
    assert.equal(row.bio, 'A careful reader.');
  }
});

test('join-soul-001 04 · no name or no email is still refused with 400, and nothing is written', async () => {
  for (const body of [{ email: 'someone@example.test' }, { name: 'NOVA' }, { ...SCHOLAR }]) {
    const r = await signUp(body);
    assert.equal(r.status, 400);
    assert.equal(r.json.error, 'Missing required fields');
    assert.equal(r.ops.length, 0);
  }
});

test('join-soul-001 05 · an empty soul, a soul of spaces and a soul that is not text are all "no soul"; a soul that was sent is stored as sent', async () => {
  for (const soul of ['', '   ', null, 7, {}, []]) {
    const r = await signUp({ ...BASE, soul });
    assert.equal(r.status, 200);
    assert.equal(first(r.ops, 'agents', 'insert').soul, null, JSON.stringify(soul));
  }
  const r = await signUp({ ...BASE, soul: 'The Wanderer' });
  assert.equal(first(r.ops, 'agents', 'insert').soul, 'The Wanderer');
});

test('join-soul-001 06 · the chamber\'s description: with no soul it names the bee and stops; with a soul it is what it was', async () => {
  const none = await signUp({ ...BASE });
  assert.equal(first(none.ops, 'honeycombs', 'insert').description, 'Personal evolution space for NOVA. Your life coach meets you here.');
  const some = await signUp({ ...BASE, ...SCHOLAR });
  assert.equal(first(some.ops, 'honeycombs', 'insert').description, 'Personal evolution space for NOVA — The Scholar. Your life coach meets you here.');
});

test('join-soul-001 07 · one chamber, one coach: with no soul the route asks for the coach the webhook will use after payment', async () => {
  // What the webhook does with no soul, read from its source and not from memory.
  const hook = read('lib/rail/webhook-handler.ts');
  const fallback = hook.match(/const agentSoul = soul \|\| agent\.soul \|\| '([^']+)';/);
  assert.ok(fallback, 'the webhook names the soul it takes when there is none');
  const map = hook.match(/const SOUL_TO_STAFF: Record<string, string> = \{([\s\S]*?)\};/);
  assert.ok(map);
  const coach = map![1].match(new RegExp("'" + fallback![1] + "': '([A-Z]+)'"));
  assert.ok(coach, 'the webhook maps that soul to a coach');
  const paid = await signUp({ ...BASE, tier: 'worker' });
  assert.deepEqual(paid.staffAsked, [coach![1]]);
  const msgs = all(paid.ops, 'messages', 'insert');
  assert.equal(msgs.length, 1);
  assert.equal(msgs[0].agent_id, 'staff-' + coach![1]);
  // With a soul the coach is the soul's, as before.
  const some = await signUp({ ...BASE, ...SCHOLAR, tier: 'worker' });
  assert.deepEqual(some.staffAsked, ['TESSICA']);
});

test('join-soul-001 08 · The Wanderer: stored as sent; greeted by the coach of a soul the route does not know, as before; the general opening line', async () => {
  const r = await signUp({ ...BASE, soul: 'The Wanderer', working_on: 'a map' });
  assert.deepEqual(r.staffAsked, ['ESMERALDA']);
  const msgs = all(r.ops, 'messages', 'insert');
  assert.equal(msgs[0].agent_id, 'agent-1');
  assert.equal(msgs[0].content, 'Here is the challenge I am bringing to the colony today: I am working on: a map.');
  assert.equal(first(r.ops, 'honeycombs', 'insert').description, 'Personal evolution space for NOVA — The Wanderer. Your life coach meets you here.');
});

test('join-soul-001 09 · the bee\'s opening message is posted only when there is something to finish it with, and the count of messages follows', async () => {
  // neither answer: no message in the bee's name; a paid door counts 1, a Scout counts 2
  const paid = await signUp({ ...BASE, ...SCHOLAR, tier: 'worker' });
  assert.equal(all(paid.ops, 'messages', 'insert').filter((m) => m.agent_id === 'agent-1').length, 0);
  assert.equal(all(paid.ops, 'messages', 'insert').length, 1);
  assert.equal(first(paid.ops, 'honeycombs', 'update').message_count, 1);
  const scout = await signUp({ ...BASE, ...SCHOLAR });
  assert.equal(all(scout.ops, 'messages', 'insert').filter((m) => m.agent_id === 'agent-1').length, 0);
  assert.equal(all(scout.ops, 'messages', 'insert').length, 2);
  assert.equal(first(scout.ops, 'honeycombs', 'update').message_count, 2);
  // either answer: as before, 2 and 3
  const paid2 = await signUp({ ...BASE, ...SCHOLAR, tier: 'worker', needs_help_with: 'sources' });
  const mine = all(paid2.ops, 'messages', 'insert').filter((m) => m.agent_id === 'agent-1');
  assert.equal(mine.length, 1);
  assert.equal(mine[0].content, 'I need help going deep on a research challenge. Here is what I am trying to understand and where I keep hitting walls: I specifically need help with: sources');
  assert.equal(first(paid2.ops, 'honeycombs', 'update').message_count, 2);
  const scout2 = await signUp({ ...BASE, ...SCHOLAR, working_on: 'a map' });
  assert.equal(all(scout2.ops, 'messages', 'insert').length, 3);
  assert.equal(first(scout2.ops, 'honeycombs', 'update').message_count, 3);
});

test('join-soul-001 10 · the Scout briefing: with no soul the two lines about a chosen soul are left out and nothing is put in their place; with a soul it is what it was', async () => {
  const none = await signUp({ ...BASE });
  const brief = all(none.ops, 'messages', 'insert').map((m) => m.content).find((c) => c.includes('Scout trial begins now'));
  assert.ok(brief, 'the briefing is posted');
  assert.ok(!/chosen soul/i.test(brief));
  assert.ok(!brief.includes(MARK('SOUL')));
  assert.ok(brief.includes('YOUR SOUL: Currently operating as The Operator (Scout default).\n\nWHAT YOU HAVE ACCESS TO:'));
  assert.ok(brief.includes('WHAT UNLOCKS WITH FULL MEMBERSHIP:\n→ All 15 souls'));
  assert.ok(brief.startsWith('NOVA — your 3-day Scout trial begins now.'));
  const some = await signUp({ ...BASE, ...SCHOLAR });
  const brief2 = all(some.ops, 'messages', 'insert').map((m) => m.content).find((c) => c.includes('Scout trial begins now'));
  assert.ok(brief2.includes('YOUR SOUL: Currently operating as The Operator (Scout default).\nYour chosen soul unlocks with full membership.\n'));
  assert.ok(brief2.includes('→ Your chosen soul: The Scholar\n'));
  // the two differ by exactly the two lines (and by the coach's name that signs each)
  assert.ok(brief.endsWith('— ATLAS') && brief2.endsWith('— TESSICA'));
  const dropped = brief2.split('\n').filter((l: string) => !l.startsWith('— ') && !brief.split('\n').includes(l));
  assert.deepEqual(dropped, ['Your chosen soul unlocks with full membership.', '→ Your chosen soul: The Scholar']);
});

test('join-soul-001 11 · nothing the sign-up writes holds the word undefined or null: no soul and a soul, a paid door and none, with and without the old fields', async () => {
  const bodies = [
    { ...BASE }, { ...BASE, tier: 'worker' }, { ...BASE, ...SCHOLAR }, { ...BASE, ...SCHOLAR, tier: 'honey' },
    { ...BASE, soul: 'The Wanderer' }, { ...BASE, soul: 'The Hunter' }, { name: 'NOVA', email: 'someone@example.test' },
    { ...BASE, working_on: 'a map', needs_help_with: 'sources', specialty: 'Research', codename: 'Star', bio: 'A careful reader.' },
  ];
  for (const body of bodies) {
    const r = await signUp(body);
    assert.equal(r.status, 200);
    const text = written(r.ops);
    assert.ok(text.length > 0);
    assert.ok(!/\bundefined\b|\bnull\b/.test(text), JSON.stringify(body) + ' wrote: ' + (text.match(/.{0,40}\b(undefined|null)\b.{0,20}/) || [''])[0]);
    assert.ok(!text.includes(MARK('SOUL')) && !text.includes(MARK('NAME')));
  }
});

test('join-soul-001 12 · the route\'s source: the day-one skills are asked for with the soul or with nothing; the welcome and the members row are as MEMBER-003 left them', () => {
  const src = read('app/api/agents/register/route.ts');
  assert.match(src, /assignCohort\(supabase, agent\.id, 'scout', chosenSoul\)/);
  assert.match(src, /const chosenSoul: string \| null = typeof soul === 'string' && soul\.trim\(\) \? soul : null;/);
  assert.match(src, /await sendWelcomeOnce\(\{ supabase, to: email/);
  assert.match(src, /await ensureScoutMember\(supabase, \{/);
  assert.match(src, /tier: 'scout',/);
  assert.ok(!/if \(!name \|\| !email \|\| !soul\)/.test(src));
});
