// tests/rail/waitlist-001.test.ts
// ----------------------------------------------------------------------------
// THE HIVE — WAITLIST-001: the homepage keeps every address it is given.
// Runs under the repo's one test command: npm run test:rail
//
// WHAT IS REAL AND WHAT IS STUBBED:
//   ROUTE  — REAL: the POST exported by app/api/public/waitlist/route.ts, called with a
//            real Request, as tests/rail/council-post-001.test.ts drives its route.
//            REAL beneath it: lib/waitlist.ts (keepWaitlistAddress and waitlistDeps),
//            lib/antenna/db.ts (antennaAdmin, clientIp), lib/member-auth.ts.
//            STUBBED: createClient on the object require('@supabase/supabase-js')
//            returns. The stand-in records every rpc and every table call. No network,
//            no database.
//   PAGE   — REAL: requestWaitlist, waitlistOutcome and waitlistAfter of
//            lib/waitlist-form.ts, with a stand-in fetch that hands the request to the
//            real POST. components/WaitlistForm.tsx is rendered by react-dom/server.
//   SOURCE — the homepage, the component, the route and the migration are read from
//            the repo (not dist) for tests 15 to 18.
// Every address is an invented one at example.test. The two env values are placeholders.
// ----------------------------------------------------------------------------
import './resolver'; // MUST stay first: installs the '@/...' require hook.
import test from 'node:test';
import assert from 'node:assert/strict';

const nodeFs: any = require('node:fs');
const nodePath: any = require('node:path');
const nodeCrypto: any = require('node:crypto');
const childProcess: any = require('node:child_process');
const supabaseModule: any = require('@supabase/supabase-js');

process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://placeholder.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'placeholder-not-a-key';

// ── the in-memory stand-in ──────────────────────────────────────────────────
interface Op { kind: 'rpc' | 'insert' | 'other'; name: string; arg?: any }
const world: { ops: Op[]; rows: any[]; limiter: 'allow' | 'deny' | 'down'; table: 'ok' | 'down' } = {
  ops: [], rows: [], limiter: 'allow', table: 'ok',
};
function reset(): void {
  world.ops = []; world.rows = []; world.limiter = 'allow'; world.table = 'ok';
}
const fakeClient: any = {
  rpc: async (name: string, arg: any) => {
    world.ops.push({ kind: 'rpc', name, arg });
    if (world.limiter === 'down') return { data: null, error: { message: 'relation "bee_rate_limits" does not exist' } };
    return { data: [{ out_hits: 1, out_allowed: world.limiter === 'allow', out_retry_after: 1200 }], error: null };
  },
  from: (table: string) => {
    const refuse = (op: string) => (..._a: any[]) => {
      world.ops.push({ kind: 'other', name: table + '.' + op });
      throw new Error('the stand-in was asked to ' + op + ' ' + table);
    };
    return {
      insert: async (row: any) => {
        world.ops.push({ kind: 'insert', name: table, arg: row });
        if (world.table === 'down') return { error: { code: '42P01', message: 'relation "waitlist_signups" does not exist at character 13' } };
        if (world.rows.some((r) => r.email === row.email)) {
          return { error: { code: '23505', message: 'duplicate key value violates unique constraint "waitlist_signups_email_once"' } };
        }
        world.rows.push({ ...row });
        return { error: null };
      },
      select: refuse('select'), update: refuse('update'), upsert: refuse('upsert'), delete: refuse('delete'),
    };
  },
};
supabaseModule.createClient = () => fakeClient;

import * as waitlistRoute from '@/app/api/public/waitlist/route';
import { WAITLIST_LIMIT, WAITLIST_TABLE, WAITLIST_WINDOW_SECONDS, keepWaitlistAddress, waitlistBucket } from '@/lib/waitlist';
import { WAITLIST_COPY, WAITLIST_ROUTE, WAITLIST_SOURCES, WAITLIST_START, requestWaitlist, waitlistAfter, waitlistOutcome } from '@/lib/waitlist-form';
import WaitlistForm from '@/components/WaitlistForm';

const REPO_ROOT: string = nodePath.resolve(__dirname, '..', '..', '..');
const read = (p: string): string => nodeFs.readFileSync(nodePath.join(REPO_ROOT, p), 'utf8');

const SITE = 'https://site.example.test';
const VISITOR = 'visitor@example.test';
const VISITOR_IP = '203.0.113.7';

function request(body: unknown, headers: Record<string, string> = {}): any {
  const { NextRequest } = require('next/server');
  return new NextRequest(SITE + WAITLIST_ROUTE, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': VISITOR_IP, ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}
async function post(body: unknown, headers: Record<string, string> = {}): Promise<{ status: number; text: string; json: any; retryAfter: string | null; cache: string | null }> {
  const res = await waitlistRoute.POST(request(body, headers));
  const text = await res.text();
  let json: any = null;
  try { json = JSON.parse(text); } catch { json = null; }
  return { status: res.status, text, json, retryAfter: res.headers.get('retry-after'), cache: res.headers.get('cache-control') };
}
/** Runs fn with console.error and console.log captured; returns every line written. */
async function captured(fn: () => Promise<void>): Promise<string> {
  const lines: string[] = [];
  const oe = console.error; const ol = console.log; const ow = console.warn;
  console.error = (...a: any[]) => { lines.push(a.map(String).join(' ')); };
  console.log = (...a: any[]) => { lines.push(a.map(String).join(' ')); };
  console.warn = (...a: any[]) => { lines.push(a.map(String).join(' ')); };
  try { await fn(); } finally { console.error = oe; console.log = ol; console.warn = ow; }
  return lines.join('\n');
}
const inserts = (): Op[] => world.ops.filter((o) => o.kind === 'insert');
const rpcs = (): Op[] => world.ops.filter((o) => o.kind === 'rpc');

// ── the route ───────────────────────────────────────────────────────────────

test('waitlist-001 01 · a new address is kept: 200 { ok: true }, and one row holds the address lower-cased and trimmed, which form, and nothing else', async () => {
  reset();
  const res = await post({ email: '  Visitor@Example.TEST ', source: 'hero' });
  assert.equal(res.status, 200);
  assert.deepEqual(res.json, { ok: true });
  assert.equal(res.cache, 'no-store');
  assert.equal(inserts().length, 1);
  assert.equal(inserts()[0].name, WAITLIST_TABLE);
  assert.equal(WAITLIST_TABLE, 'waitlist_signups');
  assert.deepEqual(inserts()[0].arg, { email: VISITOR, source: 'hero' });
  assert.deepEqual(Object.keys(inserts()[0].arg).sort(), ['email', 'source']);
  const second = await post({ email: 'other@example.test', source: 'join' });
  assert.equal(second.status, 200);
  assert.deepEqual(world.rows.map((r) => r.source), ['hero', 'join']);
});

test('waitlist-001 02 · no oracle: an address already on the list gets the same status and the same bytes as a new one', async () => {
  reset();
  const first = await post({ email: VISITOR, source: 'hero' });
  const again = await post({ email: VISITOR, source: 'join' });
  const spelled = await post({ email: ' VISITOR@example.test', source: 'hero' });
  assert.equal(again.status, first.status);
  assert.equal(again.text, first.text);
  assert.equal(spelled.status, first.status);
  assert.equal(spelled.text, first.text);
  assert.equal(again.retryAfter, first.retryAfter);
  assert.equal(world.rows.length, 1, 'one address is one row, however often and however spelled');
  assert.equal(inserts().length, 3, 'the server tries the write each time and lets the unique index decide');
});

test('waitlist-001 03 · no flood: the limiter is asked once, before the table, for ten tries an hour, under a name that holds a hash and not the network address', async () => {
  reset();
  await post({ email: VISITOR, source: 'hero' });
  assert.deepEqual(world.ops.map((o) => o.kind), ['rpc', 'insert']);
  const hit = rpcs()[0];
  assert.equal(hit.name, 'antenna_rate_hit');
  assert.equal(hit.arg.p_limit, 10);
  assert.equal(WAITLIST_LIMIT, 10);
  assert.equal(WAITLIST_WINDOW_SECONDS, 3600);
  assert.equal(new Date(hit.arg.p_expires_at).getTime() - new Date(hit.arg.p_window_start).getTime(), 3600 * 1000);
  const key: string = hit.arg.p_bucket_key;
  assert.match(key, /^waitlist:[0-9a-f]{32}:\d+$/);
  assert.ok(!key.includes(VISITOR_IP), 'the network address is not stored in the bucket name');
  assert.ok(!key.includes('visitor'), 'the mail address is not in the bucket name');
  const hash = nodeCrypto.createHash('sha256').update(VISITOR_IP).digest('hex').slice(0, 32);
  assert.equal(key.split(':')[1], hash);
  // one caller, one bucket inside the hour; another caller, another bucket; no address at all, a shared one
  assert.equal(waitlistBucket(VISITOR_IP, 0), waitlistBucket(' ' + VISITOR_IP + ' ', 0));
  assert.notEqual(waitlistBucket(VISITOR_IP, 0), waitlistBucket('203.0.113.8', 0));
  assert.equal(waitlistBucket(null, 0), 'waitlist:no-address:0');
  assert.equal(waitlistBucket('', 0), 'waitlist:no-address:0');
});

test('waitlist-001 04 · past the limit: 429 with Retry-After, and the table is never touched', async () => {
  reset();
  world.limiter = 'deny';
  const res = await post({ email: VISITOR, source: 'hero' });
  assert.equal(res.status, 429);
  assert.deepEqual(res.json, { error: 'rate_limited' });
  assert.match(String(res.retryAfter), /^\d+$/);
  assert.ok(Number(res.retryAfter) >= 1 && Number(res.retryAfter) <= 3600);
  assert.equal(inserts().length, 0);
  assert.equal(world.rows.length, 0);
});

test('waitlist-001 05 · fails closed: when the limiter cannot be reached nothing is written and the answer is 503', async () => {
  reset();
  world.limiter = 'down';
  let res: any;
  const log = await captured(async () => { res = await post({ email: VISITOR, source: 'hero' }); });
  assert.equal(res.status, 503);
  assert.deepEqual(res.json, { error: 'try_again' });
  assert.equal(inserts().length, 0);
  assert.ok(!res.text.includes('bee_rate_limits'), 'no database text in the answer');
  assert.match(log, /waitlist: the limiter could not be reached/);
});

test('waitlist-001 06 · a row that could not be written: 500 not_kept, never "ok", and not one word of what the database said', async () => {
  reset();
  world.table = 'down';
  let res: any;
  const log = await captured(async () => { res = await post({ email: VISITOR, source: 'hero' }); });
  assert.equal(res.status, 500);
  assert.deepEqual(res.json, { error: 'not_kept' });
  assert.ok(!res.text.includes('relation') && !res.text.includes('waitlist_signups'));
  assert.ok(!log.includes('relation'));
  assert.equal(world.rows.length, 0);
});

test('waitlist-001 07 · thirteen bodies that are not an address and a form: 400, and neither the limiter nor the table is touched', async () => {
  reset();
  const long = 'a'.repeat(250) + '@example.test';
  const bad: unknown[] = [
    'not json at all', '', 'null', '[]', {}, { email: VISITOR }, { source: 'hero' }, { email: 'no-at-sign', source: 'hero' },
    { email: 'two words@example.test', source: 'hero' }, { email: long, source: 'hero' }, { email: ['visitor@example.test'], source: 'hero' },
    { email: VISITOR, source: 'footer' }, { email: VISITOR, source: ['hero'] },
  ];
  assert.equal(bad.length, 13);
  for (const body of bad) {
    const res = await post(body);
    assert.equal(res.status, 400, JSON.stringify(body));
    assert.ok(res.json.error === 'invalid_email' || res.json.error === 'invalid_source', JSON.stringify(body));
  }
  assert.equal(world.ops.length, 0);
  assert.equal((await post({ email: VISITOR, source: 'footer' })).json.error, 'invalid_source');
  assert.equal((await post({ email: 'nope', source: 'footer' })).json.error, 'invalid_email');
});

test('waitlist-001 08 · a form on another site is refused with 403 before anything is counted or written; the site\'s own form and a plain client pass', async () => {
  reset();
  const other = await post({ email: VISITOR, source: 'hero' }, { 'sec-fetch-site': 'cross-site' });
  assert.equal(other.status, 403);
  assert.deepEqual(other.json, { error: 'bad_origin' });
  const origin = await post({ email: VISITOR, source: 'hero' }, { origin: 'https://elsewhere.example.test' });
  assert.equal(origin.status, 403);
  assert.equal(world.ops.length, 0);
  assert.equal((await post({ email: VISITOR, source: 'hero' }, { 'sec-fetch-site': 'same-origin' })).status, 200);
  assert.equal((await post({ email: 'b@example.test', source: 'hero' }, { origin: SITE })).status, 200);
  assert.equal((await post({ email: 'c@example.test', source: 'hero' })).status, 200);
});

test('waitlist-001 09 · the table is only ever written: on every path the one table call is an insert into waitlist_signups; no read, no change, no removal', async () => {
  reset();
  await post({ email: VISITOR, source: 'hero' });
  await post({ email: VISITOR, source: 'hero' });
  world.limiter = 'deny'; await post({ email: VISITOR, source: 'hero' });
  world.limiter = 'allow'; world.table = 'down';
  await captured(async () => { await post({ email: 'd@example.test', source: 'join' }); });
  assert.equal(world.ops.filter((o) => o.kind === 'other').length, 0);
  assert.ok(inserts().every((o) => o.name === 'waitlist_signups'));
  assert.ok(rpcs().every((o) => o.name === 'antenna_rate_hit'));
  const lib = read('lib/waitlist.ts');
  assert.equal((lib.match(/\.from\(/g) || []).length, 1);
  assert.equal((lib.match(/\.from\(WAITLIST_TABLE\)\.insert\(/g) || []).length, 1);
  assert.ok(!/\.from\([^)]*\)\s*\.(select|update|upsert|delete)\(/.test(lib));
});

test('waitlist-001 10 · nothing about a visitor is logged, and no answer repeats the address: five paths, every line and every body searched', async () => {
  reset();
  const bodies: string[] = [];
  const log = await captured(async () => {
    bodies.push((await post({ email: VISITOR, source: 'hero' })).text);
    bodies.push((await post({ email: VISITOR, source: 'hero' })).text);
    world.limiter = 'deny'; bodies.push((await post({ email: VISITOR, source: 'hero' })).text);
    world.limiter = 'down'; bodies.push((await post({ email: VISITOR, source: 'hero' })).text);
    world.limiter = 'allow'; world.table = 'down'; bodies.push((await post({ email: 'e@example.test', source: 'hero' })).text);
  });
  for (const text of [log, ...bodies]) {
    assert.ok(!text.includes('visitor'), text);
    assert.ok(!text.includes('example.test'), text);
    assert.ok(!text.includes(VISITOR_IP), text);
  }
});

test('waitlist-001 11 · it sends no mail and holds no session: the route and its two lib files import no mail module, no session module and no headers module', () => {
  for (const p of ['app/api/public/waitlist/route.ts', 'lib/waitlist.ts', 'lib/waitlist-form.ts']) {
    const imports = (read(p).match(/^import[^;]*;/gm) || []).join('\n');
    assert.ok(!/mail\/|sendEmail|resend/i.test(imports), p);
    assert.ok(!/supabase\/server|antenna\/member|next\/headers/.test(imports), p);
  }
  const route = read('app/api/public/waitlist/route.ts');
  assert.deepEqual(route.match(/^export async function (\w+)/gm), ['export async function POST']);
  for (const name of ['runtime', 'dynamic', 'fetchCache', 'revalidate']) {
    assert.match(route, new RegExp('^export const ' + name + '\\s*=', 'm'));
  }
  assert.equal((read('lib/waitlist-form.ts').match(/^import /gm) || []).length, 0, 'the browser half imports nothing');
  assert.ok(!/process\.env/.test(read('lib/waitlist-form.ts')) && !/process\.env/.test(read('lib/waitlist.ts')));
});

// ── the page's half, against the real route ─────────────────────────────────

const toRoute = async (input: string, init: any) => {
  const res = await waitlistRoute.POST(request(init.body, { 'sec-fetch-site': 'same-origin' }));
  return { status: res.status, json: () => res.json() };
};

test('waitlist-001 12 · the form asks with one POST of the address and the form\'s name, and says "kept" only when the real route kept the address', async () => {
  reset();
  const seen: any[] = [];
  const spy = async (input: string, init: any) => { seen.push({ input, init }); return toRoute(input, init); };
  const outcome = await requestWaitlist(spy, 'Visitor@example.test', 'join');
  assert.deepEqual(outcome, { kind: 'kept' });
  assert.equal(seen.length, 1);
  assert.equal(seen[0].input, '/api/public/waitlist');
  assert.equal(seen[0].init.method, 'POST');
  assert.deepEqual(JSON.parse(seen[0].init.body), { email: 'Visitor@example.test', source: 'join' });
  assert.deepEqual(world.rows, [{ email: VISITOR, source: 'join' }]);
});

test('waitlist-001 13 · when the real route did not keep it the form gets a plain sentence, never "kept": past the limit, limiter down, table down, a bad address', async () => {
  reset();
  world.limiter = 'deny';
  assert.deepEqual(await requestWaitlist(toRoute, VISITOR, 'hero'), { kind: 'sentence', reason: 'too_many', text: WAITLIST_COPY.tooMany });
  world.limiter = 'down';
  await captured(async () => {
    assert.deepEqual(await requestWaitlist(toRoute, VISITOR, 'hero'), { kind: 'sentence', reason: 'failed', text: WAITLIST_COPY.failed });
    world.limiter = 'allow'; world.table = 'down';
    assert.deepEqual(await requestWaitlist(toRoute, VISITOR, 'hero'), { kind: 'sentence', reason: 'failed', text: WAITLIST_COPY.failed });
  });
  world.table = 'ok';
  assert.deepEqual(await requestWaitlist(toRoute, 'not an address', 'hero'), { kind: 'sentence', reason: 'invalid', text: WAITLIST_COPY.invalid });
  assert.equal(world.rows.length, 0);
});

test('waitlist-001 14 · only a 200 whose body is { ok: true } is "kept": eleven other answers, a request that fails and an answer that is not JSON are not; the address stays in the box', async () => {
  const notKept: Array<[number, unknown]> = [
    [200, null], [200, {}], [200, { ok: 'true' }], [200, { ok: 1 }], [200, 'ok'], [201, { ok: true }], [204, { ok: true }],
    [302, { ok: true }], [404, { ok: true }], [500, { ok: true }], [502, '<html>'],
  ];
  assert.equal(notKept.length, 11);
  for (const [status, body] of notKept) assert.equal(waitlistOutcome(status, body).kind, 'sentence', status + ' ' + JSON.stringify(body));
  assert.deepEqual(waitlistOutcome(200, { ok: true }), { kind: 'kept' });
  assert.equal((waitlistOutcome(400, { error: 'invalid_source' }) as any).reason, 'failed');
  assert.equal((waitlistOutcome(403, { error: 'bad_origin' }) as any).reason, 'failed');
  const thrown = await requestWaitlist(async () => { throw new Error('offline'); }, VISITOR, 'hero');
  assert.deepEqual(thrown, { kind: 'sentence', reason: 'failed', text: WAITLIST_COPY.failed });
  const notJson = await requestWaitlist(async () => ({ status: 200, json: async () => { throw new Error('<html>'); } }), VISITOR, 'hero');
  assert.equal(notJson.kind, 'sentence');
  // the box
  const typed = { email: 'visitor@example.test', phase: 'busy' as const, note: null };
  const after = waitlistAfter(typed, thrown);
  assert.deepEqual(after, { email: 'visitor@example.test', phase: 'idle', note: WAITLIST_COPY.failed });
  assert.equal(waitlistAfter(typed, { kind: 'kept' }).phase, 'kept');
  assert.equal(waitlistAfter(typed, { kind: 'kept' }).note, null);
  assert.deepEqual(WAITLIST_START, { email: '', phase: 'idle', note: null });
});

test('waitlist-001 15 · the rendered form, before any press: a box, the form\'s own button words, and no sentence of success or failure', () => {
  const React: any = require('react');
  const { renderToStaticMarkup } = require('react-dom/server');
  for (const [source, label] of [['hero', 'Reserve My Spot'], ['join', 'Join the Colony →']] as const) {
    const html: string = renderToStaticMarkup(React.createElement(WaitlistForm, { source, label, formStyle: {}, inputStyle: {}, buttonStyle: {} }));
    assert.match(html, new RegExp('<form[^>]*data-waitlist="' + source + '"'));
    assert.match(html, /<input[^>]*type="email"/);
    assert.match(html, /required/);
    assert.ok(html.includes(label));
    assert.ok(!html.includes('on the list'));
    assert.ok(!html.includes('data-waitlist="kept"') && !html.includes('data-waitlist="note"'));
    for (const key of ['kept', 'invalid', 'tooMany', 'failed'] as const) assert.ok(!html.includes(WAITLIST_COPY[key].slice(2, 30)), key);
  }
});

test('waitlist-001 16 · the sources: the homepage holds the two forms and no trace of the old handler; the component shows "kept" only in the kept phase and moves there only through waitlistAfter', () => {
  const home = read('components/HiveHomepageClient.tsx');
  assert.equal((home.match(/<WaitlistForm\b/g) || []).length, 2);
  assert.match(home, /<WaitlistForm\s+source="hero"\s+label="Reserve My Spot"/);
  assert.match(home, /<WaitlistForm\s+source="join"\s+label="Join the Colony →"/);
  assert.ok(!/handleWaitlist\s*=|onSubmit=\{handleWaitlist\}/.test(home));
  assert.ok(!home.includes('console.log') && !home.includes('innerHTML') && !home.includes('<form'));
  assert.ok(!home.includes("You\\'re on the list"), 'the sentence lives in WAITLIST_COPY only');
  // CLAUDE.md pins line 309 of this file (the permitted-after-review line). It did not move.
  const lines = home.split('\n');
  assert.equal(lines.length, 516, 'the file is 515 lines long, as at 86c3968');
  assert.ok(lines[308].includes('Block launched Bu' + 'zz'));
  const comp = read('components/WaitlistForm.tsx');
  assert.equal((comp.match(/WAITLIST_COPY\.kept/g) || []).length, 1);
  assert.match(comp, /if \(state\.phase === 'kept'\) \{\s*return <p data-waitlist="kept"[^>]*>\{WAITLIST_COPY\.kept\}<\/p>;/);
  assert.equal((comp.match(/phase: 'kept'/g) || []).length, 0, 'the component never sets the kept phase itself');
  assert.match(comp, /setState\(\(s\) => waitlistAfter\(s, outcome\)\)/);
  assert.match(comp, /value=\{state\.email\}/);
  assert.ok(!comp.includes('console.') && !comp.includes('innerHTML'));
  assert.match(comp, /requestWaitlist\(/);
});

test('waitlist-001 17 · the guards, run as processes: check-human-window reads the new route as a public route with no session and the four exports; the two others stay clean', () => {
  const run = (script: string) => childProcess.spawnSync(process.execPath, [nodePath.join(REPO_ROOT, 'scripts', script)], { cwd: REPO_ROOT, encoding: 'utf8' });
  const human = run('check-human-window.mjs');
  assert.equal(human.status, 0, human.stdout + human.stderr);
  assert.match(human.stdout, /app\/api\/public\/waitlist\/route\.ts\s+\S*\s*no session module imported/);
  const rail = run('check-rail-routes.mjs');
  assert.equal(rail.status, 0, rail.stdout + rail.stderr);
  assert.match(rail.stdout, /other\s+lib\/waitlist\.ts:\d+\s+antenna_rate_hit/);
  const bee = run('check-bee-routes.mjs');
  assert.equal(bee.status, 0, bee.stdout + bee.stderr);
  assert.ok(!bee.stdout.includes('waitlist'));
});

test('waitlist-001 18 · the migration: four columns, row security on, no policy, closed to both public roles, no UPDATE for anyone; the two form names are the code\'s; a rollback beside it', () => {
  const sql = read('supabase/migrations/20261214_waitlist.sql');
  const code = sql.split('\n').filter((l) => !l.trim().startsWith('--')).join('\n');
  assert.match(code, /CREATE TABLE IF NOT EXISTS waitlist_signups/);
  const cols = (code.match(/^  (\w+)\s+(uuid|text|timestamptz)\b/gm) || []).map((l) => l.trim().split(/\s+/)[0]);
  assert.deepEqual(cols, ['id', 'email', 'source', 'created_at']);
  assert.match(code, /ALTER TABLE waitlist_signups ENABLE ROW LEVEL SECURITY;/);
  assert.ok(!/CREATE POLICY/i.test(code));
  assert.match(code, /REVOKE ALL ON TABLE waitlist_signups FROM anon, authenticated;/);
  assert.match(code, /GRANT SELECT, INSERT, DELETE ON TABLE waitlist_signups TO service_role;/);
  assert.ok(!/GRANT[^;]*UPDATE/i.test(code));
  assert.match(code, /UNIQUE \(email\)/);
  assert.match(code, /email = lower\(btrim\(email\)\)/);
  const inCheck = /source IN \(([^)]*)\)/.exec(code);
  assert.ok(inCheck);
  assert.deepEqual(inCheck![1].split(',').map((s) => s.trim().replace(/'/g, '')), [...WAITLIST_SOURCES]);
  assert.ok(!/\bip\b|user_agent|inet/i.test(code), 'no network address and no browser name');
  assert.match(sql, /PROPOSED\. NOT RUN/);
  const back = read('supabase/migrations/20261214_waitlist_rollback.sql');
  assert.match(back, /DROP TABLE IF EXISTS waitlist_signups;/);
});

test('waitlist-001 19 · the words: the success sentence is the one the page showed at 86c3968; no sentence breaks the register, names a figure of money or holds an address', () => {
  assert.equal(WAITLIST_COPY.kept, '\u2726 You\'re on the list. Signups open Jan 5, 2027 \u2014 see you in the colony.');
  const all = Object.values(WAITLIST_COPY) as string[];
  assert.equal(all.length, 5);
  for (const s of all) {
    assert.ok(!/\d{1,2}\s?%/.test(s), s);
    assert.ok(!/\$\s?\d/.test(s), s);
    // The register words are joined from halves so that this file does not itself hold them.
    const register = new RegExp(['\\bea' + 'rn', '\\binc' + 'ome\\b', '\\brec' + 'ruit', '\\bdown' + 'line\\b', 'M' + 'LM', 'multi' + '-level', 'network' + ' marketing'].join('|'), 'i');
    assert.ok(!register.test(s), s);
    assert.ok(!/@|https?:/.test(s), s);
  }
  assert.match(WAITLIST_COPY.failed, /still in the box/);
  assert.match(WAITLIST_COPY.tooMany, /not saved/);
});

test('waitlist-001 20 · keepWaitlistAddress alone: the order is shape, limit, write; a limiter that throws and a write that throws never answer "ok"', async () => {
  const calls: string[] = [];
  const deps = (hit: 'allow' | 'deny' | 'throw', ins: 'kept' | 'already' | 'throw') => ({
    hit: async () => { calls.push('hit'); if (hit === 'throw') throw new Error('x'); return { allowed: hit === 'allow' }; },
    insert: async () => { calls.push('insert'); if (ins === 'throw') throw new Error('y'); return ins as 'kept' | 'already'; },
  });
  const body = { email: VISITOR, source: 'hero' };
  assert.deepEqual(await keepWaitlistAddress(deps('allow', 'kept'), body, VISITOR_IP, 1000), { status: 200, body: { ok: true } });
  assert.deepEqual(await keepWaitlistAddress(deps('allow', 'already'), body, VISITOR_IP, 1000), { status: 200, body: { ok: true } });
  assert.deepEqual(calls, ['hit', 'insert', 'hit', 'insert']);
  calls.length = 0;
  const denied = await keepWaitlistAddress(deps('deny', 'kept'), body, VISITOR_IP, 1000);
  assert.equal(denied.status, 429);
  assert.equal(denied.retryAfterSeconds, 3599);
  assert.deepEqual(calls, ['hit']);
  calls.length = 0;
  await captured(async () => {
    assert.equal((await keepWaitlistAddress(deps('throw', 'kept'), body, VISITOR_IP, 1000)).status, 503);
    assert.deepEqual(calls, ['hit']);
    assert.equal((await keepWaitlistAddress(deps('allow', 'throw'), body, VISITOR_IP, 1000)).status, 500);
  });
  calls.length = 0;
  assert.equal((await keepWaitlistAddress(deps('allow', 'kept'), { email: 'x', source: 'hero' }, VISITOR_IP, 1000)).status, 400);
  assert.deepEqual(calls, []);
});
