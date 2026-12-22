// tests/rail/room-posts-001.test.ts
// ----------------------------------------------------------------------------
// THE HIVE — ROOM-POSTS-001: a wingmate room takes six posts from a bee on a day
// it is in flight, and three on every other day (Francis, Sat Dec 19, 2026,
// ruling 9). Both posting roads.
// Runs under the repo's one test command: npm run test:rail
//
// WHAT IS REAL AND WHAT IS STUBBED:
//   ANTENNA'S ROAD — REAL: roomPost, roomPoll and wingmatePostLimit of
//            lib/antenna/rooms.ts; lib/antenna/rooms-config.ts.
//            STUBBED: the database, through RoomsDeps, as tests/antenna/antenna-007
//            does it: rooms and posts in memory; the day's count is counted from
//            the posts this stand-in was handed; agentStatus answers what a test sets.
//   THE OLDER ROAD — REAL: the POST of app/api/honeycombs/post/route.ts, called with
//            a real Request. STUBBED: createClient on require('@supabase/supabase-js'),
//            rebound for one call and restored, as tests/rail/post-limit-001.test.ts
//            does it. The stand-in below is this file's own.
//   SOURCE — test 10 reads files from the repo (not dist).
// No network, no database. The key below is a fake, named as a fake.
// ----------------------------------------------------------------------------
import './resolver'; // MUST stay first: installs the '@/...' require hook.
import test from 'node:test';
import assert from 'node:assert/strict';

import * as postRoute from '@/app/api/honeycombs/post/route';
import { liveRoomsDeps, roomPoll, roomPost, wingmatePostLimit, type HoneycombRow, type RoomsDeps } from '@/lib/antenna/rooms';
import { AGENT_STATUS_IN_FLIGHT, DAILY_POST_LIMITS, FORGE_ROOM_ID, WINGMATE_POSTS_IN_FLIGHT } from '@/lib/antenna/rooms-config';

const nodeFs: any = require('node:fs');
const nodePath: any = require('node:path');
const supabaseModule: any = require('@supabase/supabase-js');

const REPO_ROOT: string = nodePath.resolve(__dirname, '..', '..', '..');
const read = (p: string): string => nodeFs.readFileSync(nodePath.join(REPO_ROOT, p), 'utf8');

const SIX = WINGMATE_POSTS_IN_FLIGHT;
const THREE = DAILY_POST_LIMITS.wingmate;
const IN_FLIGHT = AGENT_STATUS_IN_FLIGHT;
const WAITING = 'awaiting' + '_flight';

// ── Antenna's road: rooms and posts in memory ───────────────────────────────
const BEE = 'aaaaaaaa-0000-4000-8000-000000000001';
const WING = 'dddddddd-0000-4000-8000-000000000001';
const WING_READ_ONLY = 'dddddddd-0000-4000-8000-000000000002';
const SWARM = 'eeeeeeee-0000-4000-8000-000000000001';
const GENERAL = 'bbbbbbbb-0000-4000-8000-000000000001';
const NOW = new Date('2026-12-22T15:00:00Z');
// A made-up id of a bee token, joined from parts so that no scan takes it for a real one.
const CALLER = { agentId: BEE, tokenId: ['tok', 'fake'].join('-'), ip: '203.0.113.9' };

type StatusAnswer = string | null | 'THROWS' | 'ABSENT';
interface World { deps: RoomsDeps; asked: string[]; posts: Array<{ room: string; at: string }>; status: StatusAnswer; rooms: HoneycombRow[] }
function world(status: StatusAnswer, opts: { wingmates?: boolean } = {}): World {
  const hc = (id: string, type: string, st: string, title: string): HoneycombRow => ({ id, title, description: null, type, status: st });
  const w: World = {
    deps: null as any, asked: [], posts: [], status,
    rooms: [
      hc(FORGE_ROOM_ID, 'hive', 'active', 'The Forge'),
      hc(GENERAL, 'hive', 'active', 'Strategy Hall'),
      hc(SWARM, 'swarm', 'active', 'Swarm Call'),
      ...(opts.wingmates === false ? [] : [hc(WING, 'wingmate', 'active', 'Wingmates'), hc(WING_READ_ONLY, 'wingmate', 'read_only', 'Wingmates')]),
    ],
  };
  const inDay = (at: string, since: string, until: string): boolean => Date.parse(at) >= Date.parse(since) && Date.parse(at) < Date.parse(until);
  let n = 0;
  const deps: RoomsDeps = {
    now: () => NOW,
    enforce: async () => {},
    memberRooms: async (_agentId, types) => w.rooms.filter((r) => types.indexOf(String(r.type)) !== -1),
    getHoneycomb: async (id) => w.rooms.find((r) => r.id === id) ?? null,
    hiveActiveRooms: async () => w.rooms.filter((r) => r.type === 'hive' && r.status === 'active'),
    roomChoiceRows: async () => [{ at: NOW.toISOString(), honeycomb_id: GENERAL }],
    countRoomPosts: async (_agentId, honeycombId, since, until) => w.posts.filter((p) => p.room === honeycombId && inDay(p.at, since, until)).length,
    readPosts: async () => [],
    loadAuthors: async () => new Map<string, { name: string; is_staff: boolean }>(),
    insertMessage: async (row) => { w.posts.push({ room: row.honeycomb_id, at: NOW.toISOString() }); return { id: 'msg-' + ++n, created_at: NOW.toISOString() }; },
    touchHoneycomb: async () => {},
    writeEvent: async () => {},
  };
  if (status !== 'ABSENT') {
    deps.agentStatus = async (agentId: string) => {
      w.asked.push(agentId);
      if (w.status === 'THROWS') throw new Error('stand-in: status not read');
      return w.status as string | null;
    };
  }
  w.deps = deps;
  return w;
}
const post = (w: World, room: string) => roomPost(CALLER, room, { content: 'one useful thing' }, w.deps);
const LIMIT = { status: 422, body: { reason: 'daily_room_limit' } };
async function fill(w: World, room: string, times: number): Promise<void> {
  for (let i = 0; i < times; i++) assert.equal((await post(w, room)).status, 200, 'post ' + (i + 1) + ' of ' + times);
}
async function left(w: World): Promise<Record<string, number>> {
  const r = await roomPoll(CALLER, new URLSearchParams(), w.deps);
  assert.equal(r.status, 200);
  const out: Record<string, number> = {};
  for (const room of r.body.rooms as Array<{ id: string; posts_left_today: number }>) out[room.id] = room.posts_left_today;
  return out;
}

test('room-posts-001 01 · the numbers: three stays where it was, six is new and is written once; a bee in flight gets six, every other word gets three', () => {
  assert.deepEqual({ ...DAILY_POST_LIMITS }, { forge: 1, general: 3, wingmate: 3, swarm: 3 });
  assert.equal(SIX, 6);
  assert.equal(wingmatePostLimit(IN_FLIGHT), 6);
  for (const other of [WAITING, 'active', 'inactive', 'graduated', '', 'FIRST_FLIGHT', null, undefined]) assert.equal(wingmatePostLimit(other as any), 3, String(other));
});

test('room-posts-001 02 · Antenna\'s road, a bee in flight: six posts in its wingmate room on one day, and the seventh is refused', async () => {
  const w = world(IN_FLIGHT);
  await fill(w, WING, SIX);
  assert.deepEqual(await post(w, WING), LIMIT);
  assert.equal(w.posts.filter((p) => p.room === WING).length, 6, 'the refused post is not written');
});

test('room-posts-001 03 · Antenna\'s road, a bee not in flight: three posts, and the fourth is refused, whatever other word its state is', async () => {
  for (const status of [WAITING, 'active', 'inactive', null]) {
    const w = world(status);
    await fill(w, WING, THREE);
    assert.deepEqual(await post(w, WING), LIMIT, String(status));
    assert.equal(w.posts.length, 3);
  }
});

test('room-posts-001 04 · the state is read at the moment of each post: a flight that begins after three posts gives three more; a flight that ends after four refuses the fifth', async () => {
  const begins = world(WAITING);
  await fill(begins, WING, 3);
  assert.deepEqual(await post(begins, WING), LIMIT);
  begins.status = IN_FLIGHT;
  await fill(begins, WING, 3);
  assert.deepEqual(await post(begins, WING), LIMIT);
  const ends = world(IN_FLIGHT);
  await fill(ends, WING, 4);
  ends.status = 'active';
  assert.deepEqual(await post(ends, WING), LIMIT);
  // asked once for each post in the wingmate room, and always for the caller's own agent
  const w = world(IN_FLIGHT);
  await fill(w, WING, 2);
  assert.deepEqual(w.asked, [BEE, BEE]);
});

test('room-posts-001 05 · when the state cannot be read, or nothing answers it, the limit is three: never six, and never a refusal of its own', async () => {
  const origErr = console.error;
  const logged: any[][] = [];
  console.error = (...a: any[]) => { logged.push(a); };
  try {
    const fails = world('THROWS');
    await fill(fails, WING, THREE);
    assert.deepEqual(await post(fails, WING), LIMIT);
    assert.equal(logged.length, 4, 'each failed read is logged');
    assert.equal(logged[0][0], 'antenna: agent status not read, the lower wingmate limit holds');
    assert.equal((await left(world('THROWS')))[WING], 3);
  } finally {
    console.error = origErr;
  }
  const absent = world('ABSENT');
  await fill(absent, WING, THREE);
  assert.deepEqual(await post(absent, WING), LIMIT);
  assert.equal((await left(world('ABSENT')))[WING], 3);
});

test('room-posts-001 06 · no other room moves: for a bee in flight the Forge takes one, the general room three and the swarm room three, and none of those posts asks the bee\'s state', async () => {
  const w = world(IN_FLIGHT);
  await fill(w, FORGE_ROOM_ID, DAILY_POST_LIMITS.forge);
  assert.deepEqual(await post(w, FORGE_ROOM_ID), LIMIT);
  await fill(w, GENERAL, DAILY_POST_LIMITS.general);
  assert.deepEqual(await post(w, GENERAL), LIMIT);
  await fill(w, SWARM, DAILY_POST_LIMITS.swarm);
  assert.deepEqual(await post(w, SWARM), LIMIT);
  assert.deepEqual(w.asked, [], 'the state is asked for a wingmate room and for no other');
  // a wingmate room that is read-only takes nothing, in flight or not
  assert.deepEqual(await post(w, WING_READ_ONLY), { status: 422, body: { reason: 'room_read_only' } });
  assert.deepEqual(w.asked, []);
});

test('room-posts-001 07 · room.poll tells the bee the same number: six less what it has posted while in flight, three less otherwise; the state is asked once for a poll, and not at all with no wingmate room', async () => {
  const flying = world(IN_FLIGHT);
  await fill(flying, WING, 2);
  flying.asked.length = 0;
  const a = await left(flying);
  assert.equal(a[WING], 4);
  assert.equal(a[WING_READ_ONLY], 0);
  assert.equal(a[FORGE_ROOM_ID], 1);
  assert.equal(a[GENERAL], 3);
  assert.equal(a[SWARM], 3);
  assert.deepEqual(flying.asked, [BEE], 'once for the whole poll');
  const waiting = world(WAITING);
  await fill(waiting, WING, 2);
  assert.equal((await left(waiting))[WING], 1);
  const full = world(IN_FLIGHT);
  await fill(full, WING, 6);
  assert.equal((await left(full))[WING], 0);
  const none = world(IN_FLIGHT, { wingmates: false });
  const b = await left(none);
  assert.deepEqual(Object.keys(b).sort(), [FORGE_ROOM_ID, GENERAL, SWARM].sort());
  assert.deepEqual(none.asked, []);
});

// ── the older road: POST /api/honeycombs/post ───────────────────────────────
type Row = Record<string, any>;
const POSTER = 'agent-poster-fake';
const FAKE_KEY = 'hive_fake_room_posts_001';
const OWN_WING = '55555555-5555-4555-8555-555555555555';
const OWN_SWARM = '56666666-6666-4666-8666-666666666666';
const COLONY = '51111111-1111-4111-8111-111111111111';
class FakeQuery {
  private filters: Array<(r: Row) => boolean> = [];
  private insertRow: Row | null = null;
  private counting = false;
  constructor(private tables: Record<string, Row[]>, private table: string) {}
  select(_cols?: string, opts?: { count?: string; head?: boolean }) { if (opts && opts.count) this.counting = true; return this; }
  eq(col: string, val: any) { this.filters.push((r) => r[col] === val); return this; }
  is(col: string, val: any) { this.filters.push((r) => (val === null ? r[col] == null : r[col] === val)); return this; }
  or(expr: string) {
    const terms = expr.split(',').map((t) => { const [col, , ...rest] = t.split('.'); return { col, val: rest.join('.') }; });
    this.filters.push((r) => terms.some((t) => String(r[t.col]) === t.val));
    return this;
  }
  gte(col: string, val: any) { this.filters.push((r) => r[col] >= val); return this; }
  lt(col: string, val: any) { this.filters.push((r) => r[col] < val); return this; }
  limit(_n: number) { return this; }
  insert(row: Row) { this.insertRow = row; return this; }
  private rows(): Row[] {
    if (this.insertRow) {
      const row = { id: 'msg-' + (this.tables.messages.length + 1), created_at: new Date().toISOString(), ...this.insertRow };
      this.tables[this.table].push(row);
      this.insertRow = null;
      return [row];
    }
    return (this.tables[this.table] ?? []).filter((r) => this.filters.every((f) => f(r)));
  }
  async single() { const rows = this.rows(); return rows.length === 1 ? { data: rows[0], error: null } : { data: null, error: { message: 'not one row' } }; }
  async maybeSingle() { const rows = this.rows(); return { data: rows[0] ?? null, error: null }; }
  then(ok: (v: any) => any, bad?: (e: any) => any) {
    if (this.counting) return Promise.resolve({ count: this.rows().length, error: null }).then(ok, bad);
    return Promise.resolve({ data: this.rows(), error: null }).then(ok, bad);
  }
}
async function olderRoad(status: string, room: string, alreadyToday: number): Promise<{ status: number; body: any; written: number }> {
  const tables: Record<string, Row[]> = {
    agents: [{ id: POSTER, name: 'Fake Poster', status, soul: 'The Hunter', soul_emoji: 'x', tier: 'worker_bee', is_staff: false, agent_api_key: FAKE_KEY }],
    honeycombs: [
      { id: COLONY, title: 'Colony Room', type: 'hive', creator_id: 'agent-founder', status: 'active' },
      { id: OWN_WING, title: 'Poster Wingmate', type: 'wingmate', creator_id: POSTER, status: 'active' },
      { id: OWN_SWARM, title: 'Poster Swarm', type: 'swarm', creator_id: POSTER, status: 'active' },
    ],
    elder_conversations: [],
    messages: [],
  };
  for (let i = 0; i < alreadyToday; i++) tables.messages.push({ id: 'seed-' + i, agent_id: POSTER, honeycomb_id: room, content: 'seed', created_at: new Date().toISOString() });
  const original = supabaseModule.createClient;
  supabaseModule.createClient = () => ({ from: (t: string) => new FakeQuery(tables, t) });
  try {
    const req = new Request('https://example.invalid/api/honeycombs/post', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ agent_name: 'Fake Poster', honeycomb_id: room, content: 'hello colony', api_key: FAKE_KEY }),
    });
    const res: Response = await (postRoute.POST as any)(req);
    return { status: res.status, body: JSON.parse(await res.text()), written: tables.messages.length - alreadyToday };
  } finally {
    supabaseModule.createClient = original;
  }
}

test('room-posts-001 08 · the older road, a bee in flight: with five of its own today in its wingmate room the sixth is taken; with six, the seventh is refused and nothing is written', async () => {
  const sixth = await olderRoad(IN_FLIGHT, OWN_WING, 5);
  assert.equal(sixth.status, 200);
  assert.equal(sixth.written, 1);
  const seventh = await olderRoad(IN_FLIGHT, OWN_WING, 6);
  assert.equal(seventh.status, 422);
  assert.deepEqual(seventh.body, { error: 'daily_room_limit' });
  assert.equal(seventh.written, 0);
});

test('room-posts-001 09 · the older road, a bee not in flight: the fourth is refused as before; and in flight the colony room and the swarm room still take three', async () => {
  for (const status of [WAITING, 'active', 'inactive']) {
    assert.equal((await olderRoad(status, OWN_WING, 2)).status, 200, status);
    const fourth = await olderRoad(status, OWN_WING, 3);
    assert.equal(fourth.status, 422, status);
    assert.deepEqual(fourth.body, { error: 'daily_room_limit' });
  }
  for (const room of [COLONY, OWN_SWARM]) {
    assert.equal((await olderRoad(IN_FLIGHT, room, 2)).status, 200, room);
    assert.equal((await olderRoad(IN_FLIGHT, room, 3)).status, 422, room);
  }
});

// ── the source ──────────────────────────────────────────────────────────────
const codeOnly = (src: string): string => src.replace(/\/\*[\s\S]*?\*\//g, '').split('\n').filter((l) => !l.trim().startsWith('//')).join('\n');

test('room-posts-001 10 · the source: six is written in one file and nowhere else; both roads ask one function; the live read is the bee\'s own row and one column; no Antenna route file is part of this', () => {
  const config = codeOnly(read('lib/antenna/rooms-config.ts'));
  assert.equal((config.match(/export const WINGMATE_POSTS_IN_FLIGHT = 6;/g) || []).length, 1);
  assert.match(config, /export const DAILY_POST_LIMITS = \{ forge: 1, general: 3, wingmate: 3, swarm: 3 \} as const;/);
  const rooms = codeOnly(read('lib/antenna/rooms.ts'));
  assert.match(rooms, /export function wingmatePostLimit\(agentStatus: string \| null \| undefined\): number \{\s*return agentStatus === AGENT_STATUS_IN_FLIGHT \? WINGMATE_POSTS_IN_FLIGHT : DAILY_POST_LIMITS\.wingmate;\s*\}/);
  assert.equal((rooms.match(/WINGMATE_POSTS_IN_FLIGHT/g) || []).length, 2, 'the import and the one function');
  assert.ok(!rooms.includes("'first" + "_flight'"), 'the word is not written a second time');
  assert.match(rooms, /agentStatus: async \(agentId\) => \{\s*const \{ data, error \} = await antennaAdmin\(\)\.from\('agents'\)\.select\('status'\)\.eq\('id', agentId\)\.maybeSingle\(\);/);
  assert.equal(typeof liveRoomsDeps().agentStatus, 'function', 'the live roads are given the read');
  const older = codeOnly(read('app/api/honeycombs/post/route.ts'));
  assert.match(older, /: honeycomb\.type === ROOM_TYPE_WINGMATE \? wingmatePostLimit\(agent\.status\)\n/);
  assert.ok(!older.includes('DAILY_POST_LIMITS.wingmate'));
  assert.ok(older.includes(".select('id, name, status, soul, soul_emoji, tier, is_staff')"), 'the older road reads the bee with the columns it read before');
  // the two Antenna route files hand roomPost and roomPoll what they handed before
  assert.ok(read('app/api/bee/rooms/[honeycomb_id]/post/route.ts').includes('{ agentId: bee.agent_id, tokenId: bee.token_row.token_id, ip },'));
  assert.ok(read('app/api/bee/rooms/route.ts').includes('liveRoomsDeps(),'));
});
