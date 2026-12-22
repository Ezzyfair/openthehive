// tests/rail/mc-auth-002-b.test.ts
// ----------------------------------------------------------------------------
// THE HIVE — MC-AUTH-002-b: the old password door is shut, and the colony-wide
// broadcast route is behind Mission Control's own lock and takes a POST only from
// a page of this site. Re-issued after NIK-MC-AUTH-002 (FAIL): MED-1 and HIGH-1.
// Runs under the repo's one test command: npm run test:rail
//
// WHAT IS REAL AND WHAT IS STUBBED:
//   ROUTES — REAL: every handler exported by app/api/mission-control/auth/route.ts and
//            the POST and GET of app/api/colony-broadcast/route.ts, called with real
//            requests. REAL beneath them: lib/mission-control-access.ts,
//            lib/supabase/server.ts, lib/member-auth.ts.
//   STUBBED: three modules the routes reach that only work inside a running Next
//            request or over the network. Each is replaced WHOLE, at node's own
//            module loader, before the routes are imported:
//              '@supabase/ssr'  — the session: getUser answers what a test sets;
//              'next/headers'   — cookies(): an empty cookie store;
//              'resend'         — Resend: records every mail, sends none.
//            NOTHING IS ASSIGNED ONTO THOSE PACKAGES' EXPORTS. MC-AUTH-002 v1.0 did
//            that, and against the real @supabase/ssr 0.4.1, whose exports are
//            getters, the assignment threw at load and no test ran (NIK-MC-AUTH-002
//            MED-1). The loader hook is the same plumbing as tests/rail/resolver.ts
//            and does not depend on the shape of any package.
//            createClient on require('@supabase/supabase-js') IS assigned, the way
//            tests/rail/council-post-001.test.ts does it on main against the real
//            package (the service role: an in-memory stand-in that records every
//            table call).
//   REQUESTS — a plain Request with nextUrl set beside it, as the tests on main
//            build theirs (new Request(...)); no NextRequest is constructed.
//   SOURCE — tests 13 to 15 and 17 read files from the repo (not dist).
// No network, no database, no mail. Every address is an invented one at example.test.
// The old password below is a made-up word, named as made up.
// ----------------------------------------------------------------------------
import './resolver'; // MUST stay first: installs the '@/...' require hook.
import test from 'node:test';
import assert from 'node:assert/strict';

const nodeFs: any = require('node:fs');
const nodePath: any = require('node:path');
const nodeCrypto: any = require('node:crypto');
const nodeModule: any = require('node:module');
const supabaseModule: any = require('@supabase/supabase-js');

// The old setting's name, joined from halves: after this ticket no file under app/, lib/,
// components/, scripts/ or the middleware may hold it, and test 12 searches for it.
const OLD_SETTING = 'MISSION_CONTROL_' + 'PASSWORD';
const OLD_HEADER = 'x-mission-control-' + 'password';
const MADE_UP_OLD_PASSWORD = 'made-up-old-word-for-tests';

process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://placeholder.invalid';
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'placeholder-not-a-key';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'placeholder-not-a-key';
process.env.RESEND_API_KEY = 'placeholder-not-a-key';
process.env.MISSION_CONTROL_EMAILS = 'founder@example.test, partner@example.test';
process.env[OLD_SETTING] = MADE_UP_OLD_PASSWORD;

const FOUNDER = 'founder@example.test';
const SITE = 'https://site.example.test';

// ── the session stand-in ────────────────────────────────────────────────────
const session: { answer: () => Promise<any>; asked: number; built: any[]; cookiesAsked: number } = { answer: async () => ({ data: { user: null }, error: null }), asked: 0, built: [], cookiesAsked: 0 };
const mail: { sent: any[]; built: number } = { sent: [], built: 0 };
const STAND_INS: Record<string, any> = {
  '@supabase/ssr': {
    createServerClient: (...args: any[]) => { session.built.push(args); return { auth: { getUser: async () => { session.asked += 1; return session.answer(); } } }; },
  },
  'next/headers': {
    cookies: () => { session.cookiesAsked += 1; return { getAll: () => [], set: () => {} }; },
  },
  'resend': {
    Resend: class { emails: any; constructor() { mail.built += 1; this.emails = { send: async (m: any) => { mail.sent.push(m); return { id: 'm-1' }; } }; } },
  },
};
// The loader hook. Installed before the routes are imported, so that the routes' own
// files (lib/supabase/server.ts and the broadcast route) are handed the stand-ins.
const realLoad = nodeModule._load;
nodeModule._load = function (this: unknown, request: string, ...rest: any[]) {
  if (Object.prototype.hasOwnProperty.call(STAND_INS, request)) return STAND_INS[request];
  return realLoad.call(this, request, ...rest);
};
const signedIn = (email: string | null) => { session.answer = async () => ({ data: { user: email === null ? null : { email } }, error: null }); };

// ── the service-role stand-in ───────────────────────────────────────────────
interface Op { table: string; op: string; payload?: any; filters: Array<[string, any]> }
const db: { ops: Op[]; built: number; agents: any[]; chambers: any[]; broadcasts: any[] } = { ops: [], built: 0, agents: [], chambers: [], broadcasts: [] };
function resolve(st: Op): { data: any; error: any } {
  db.ops.push(st);
  const eq = (k: string) => (st.filters.find((f) => f[0] === k) || [])[1];
  if (st.table === 'agents') {
    if (eq('id') !== undefined) return { data: db.agents.find((a) => a.id === eq('id')) ?? null, error: null };
    return { data: db.agents.filter((a) => !a.is_staff), error: null };
  }
  if (st.table === 'colony_broadcasts') {
    if (st.op === 'insert') { const row = { id: 'b-' + (db.broadcasts.length + 1), ...st.payload }; db.broadcasts.push(row); return { data: row, error: null }; }
    if (st.op === 'update') { const row = db.broadcasts.find((b) => b.id === eq('id')); if (row) Object.assign(row, st.payload); return { data: null, error: null }; }
    return { data: db.broadcasts.find((b) => b.id === eq('id')) ?? null, error: null };
  }
  if (st.table === 'broadcast_deliveries') return { data: { id: 'd-1' }, error: null };
  if (st.table === 'honeycombs') return { data: st.op === 'select' ? db.chambers.find((c) => c.creator_id === eq('creator_id')) ?? null : null, error: null };
  return { data: null, error: null };
}
function query(table: string): any {
  const st: Op = { table, op: 'select', filters: [] };
  const api: any = {
    select: () => api,
    insert: (p: any) => { st.op = 'insert'; st.payload = p; return api; },
    update: (p: any) => { st.op = 'update'; st.payload = p; return api; },
    eq: (k: string, v: any) => { st.filters.push([k, v]); return api; },
    neq: () => api, in: () => api,
    single: async () => resolve(st),
    then: (ok: any, bad: any) => Promise.resolve(resolve(st)).then(ok, bad),
  };
  return api;
}
supabaseModule.createClient = () => { db.built += 1; return { from: (t: string) => query(t) }; };


function reset(): void {
  db.ops = []; db.built = 0; db.broadcasts = [];
  db.agents = [
    { id: 'staff-1', name: 'ESMERALDA', is_staff: true },
    { id: 'bee-1', name: 'Bee One', email: 'bee-one@example.test', notification_channel: 'email', is_staff: false },
    { id: 'bee-2', name: 'Bee Two', email: 'bee-two@example.test', notification_channel: 'chamber', is_staff: false },
  ];
  db.chambers = [{ id: 'chamber-2', creator_id: 'bee-2', type: 'personal' }];
  mail.sent = []; mail.built = 0; session.asked = 0; session.built = []; session.cookiesAsked = 0;
  signedIn(null);
}
const untouched = (): boolean => db.built === 0 && db.ops.length === 0 && mail.built === 0 && mail.sent.length === 0;

import * as authRoute from '@/app/api/mission-control/auth/route';
import * as broadcastRoute from '@/app/api/colony-broadcast/route';

const REPO_ROOT: string = nodePath.resolve(__dirname, '..', '..', '..');
const read = (p: string): string => nodeFs.readFileSync(nodePath.join(REPO_ROOT, p), 'utf8');

const BROADCAST = { authored_by: 'staff-1', subject: 'A test subject', content: 'A test body.', audience: 'all', deliver_now: true };
const FROM_SITE = { 'sec-fetch-site': 'same-origin' };
function plainRequest(url: string, init: any): any {
  const req: any = new Request(url, init);
  req.nextUrl = new URL(url);
  return req;
}
function broadcastRequest(method: 'POST' | 'GET', opts: { body?: any; headers?: Record<string, string>; query?: string } = {}): { req: any; bodyRead: () => boolean } {
  const req = plainRequest(SITE + '/api/colony-broadcast' + (opts.query ?? ''), {
    method,
    headers: { 'content-type': 'application/json', ...(opts.headers ?? {}) },
    body: method === 'POST' ? JSON.stringify(opts.body ?? BROADCAST) : undefined,
  });
  let read = false;
  const json = req.json.bind(req);
  req.json = async () => { read = true; return json(); };
  return { req, bodyRead: () => read };
}
async function answer(res: Response): Promise<{ status: number; text: string; json: any }> {
  const text = await res.text();
  let json: any = null;
  try { json = JSON.parse(text); } catch { json = null; }
  return { status: res.status, text, json };
}

// ── /api/mission-control/auth ───────────────────────────────────────────────

test('mc-auth-002-b 01 · the old password door answers 410 with one body, whatever is sent: the right old password, a wrong one, nothing, or not JSON', async () => {
  const bodies = [JSON.stringify({ password: MADE_UP_OLD_PASSWORD }), JSON.stringify({ password: 'a wrong guess' }), JSON.stringify({}), 'not json'];
  const seen: string[] = [];
  for (const body of bodies) {
    const res = await answer(await (authRoute as any).POST(plainRequest(SITE + '/api/mission-control/auth', { method: 'POST', body })));
    assert.equal(res.status, 410);
    seen.push(res.text);
  }
  assert.equal(new Set(seen).size, 1, 'the right password and a wrong one get the same bytes: no oracle');
  assert.deepEqual(JSON.parse(seen[0]), { error: 'gone', detail: 'replaced by the Mission Control sign-in' });
  assert.ok(!seen[0].includes('success'));
  delete process.env[OLD_SETTING];
  const unset = await answer(await (authRoute as any).POST(plainRequest(SITE + '/api/mission-control/auth', { method: 'POST', body: bodies[0] })));
  assert.equal(unset.status, 410);
  assert.equal(unset.text, seen[0]);
  process.env[OLD_SETTING] = MADE_UP_OLD_PASSWORD;
});

test('mc-auth-002-b 02 · every method of the old door is gone, and the file reads nothing and compares nothing', async () => {
  const methods = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'];
  for (const m of methods) {
    assert.equal(typeof (authRoute as any)[m], 'function', m);
    assert.equal((await (authRoute as any)[m]()).status, 410, m);
  }
  const src = read('app/api/mission-control/auth/route.ts');
  const code = src.split('\n').filter((l) => !l.trim().startsWith('//')).join('\n');
  assert.ok(!/process\.env/.test(code), 'no setting is read');
  assert.ok(!/request|req\b|\.json\(\)|headers/.test(code.replace(/NextResponse\.json/g, '')), 'nothing of the request is read');
  assert.ok(!/===|!==|==/.test(code), 'nothing is compared');
  assert.ok(!/password/i.test(code));
  for (const name of ['runtime', 'dynamic', 'fetchCache', 'revalidate']) assert.match(code, new RegExp('^export const ' + name + '\\s*=', 'm'));
});

// ── /api/colony-broadcast ───────────────────────────────────────────────────

test('mc-auth-002-b 03 · a caller with no session gets 404 before any read, write or mail: no database client is built, no mail client, and the body is never read', async () => {
  reset();
  const { req, bodyRead } = broadcastRequest('POST');
  const res = await answer(await broadcastRoute.POST(req));
  assert.equal(res.status, 404);
  assert.deepEqual(res.json, { error: 'not_found' });
  assert.equal(session.asked, 1, 'the session was asked once, by getUser');
  assert.ok(untouched());
  assert.equal(bodyRead(), false);
});

test('mc-auth-002-b 04 · a signed-in member who is not on the allowlist gets the same 404, and nothing is touched', async () => {
  reset();
  for (const who of ['member@example.test', 'founder@example.test.evil.example.test', 'xfounder@example.test', '']) {
    signedIn(who);
    const { req, bodyRead } = broadcastRequest('POST');
    const res = await answer(await broadcastRoute.POST(req));
    assert.equal(res.status, 404, who);
    assert.equal(bodyRead(), false, who);
  }
  assert.ok(untouched());
});

test('mc-auth-002-b 05 · the old header with the right old password opens nothing: 404, in production and outside it', async () => {
  reset();
  const before = process.env.NODE_ENV;
  try {
    for (const mode of ['production', 'development', 'test']) {
      (process.env as any).NODE_ENV = mode;
      const { req, bodyRead } = broadcastRequest('POST', { headers: { [OLD_HEADER]: MADE_UP_OLD_PASSWORD } });
      const res = await answer(await broadcastRoute.POST(req));
      assert.equal(res.status, 404, mode);
      assert.equal(bodyRead(), false, mode);
      const get = await answer(await broadcastRoute.GET(broadcastRequest('GET', { query: '?id=b-1', headers: { [OLD_HEADER]: MADE_UP_OLD_PASSWORD } }).req));
      assert.equal(get.status, 404, mode);
    }
  } finally {
    if (before === undefined) delete (process.env as any).NODE_ENV; else (process.env as any).NODE_ENV = before;
  }
  assert.ok(untouched(), 'there is no open door outside production any more');
});

test('mc-auth-002-b 06 · the lock fails closed: a session error, a session that throws, a user with no address, an empty allowlist, no allowlist', async () => {
  reset();
  const cases: Array<[string, () => void]> = [
    ['error', () => { session.answer = async () => ({ data: { user: { email: FOUNDER } }, error: { message: 'jwt expired' } }); }],
    ['throws', () => { session.answer = async () => { throw new Error('network'); }; }],
    ['no email', () => { session.answer = async () => ({ data: { user: {} }, error: null }); }],
    ['no data', () => { session.answer = async () => ({ data: null, error: null }); }],
  ];
  for (const [name, set] of cases) {
    set();
    assert.equal((await broadcastRoute.POST(broadcastRequest('POST').req)).status, 404, name);
  }
  signedIn(FOUNDER);
  const list = process.env.MISSION_CONTROL_EMAILS;
  try {
    process.env.MISSION_CONTROL_EMAILS = ' , ,';
    assert.equal((await broadcastRoute.POST(broadcastRequest('POST').req)).status, 404, 'empty allowlist');
    delete process.env.MISSION_CONTROL_EMAILS;
    assert.equal((await broadcastRoute.POST(broadcastRequest('POST').req)).status, 404, 'no allowlist');
    // the old password is no allowlist: with the list unset, the old setting opens nothing
    assert.equal((await broadcastRoute.POST(broadcastRequest('POST', { headers: { [OLD_HEADER]: MADE_UP_OLD_PASSWORD } }).req)).status, 404);
  } finally {
    process.env.MISSION_CONTROL_EMAILS = list;
  }
  assert.ok(untouched());
});

test('mc-auth-002-b 07 · a stranger\'s answer is one answer: no session, a member not on the list, the old header, POST or GET, give the same status and the same bytes', async () => {
  reset();
  const texts: string[] = [];
  texts.push((await answer(await broadcastRoute.POST(broadcastRequest('POST').req))).text);
  signedIn('member@example.test');
  texts.push((await answer(await broadcastRoute.POST(broadcastRequest('POST').req))).text);
  signedIn(null);
  texts.push((await answer(await broadcastRoute.POST(broadcastRequest('POST', { headers: { [OLD_HEADER]: MADE_UP_OLD_PASSWORD } }).req))).text);
  texts.push((await answer(await broadcastRoute.GET(broadcastRequest('GET', { query: '?id=b-1' }).req))).text);
  texts.push((await answer(await broadcastRoute.GET(broadcastRequest('GET').req))).text);
  assert.equal(new Set(texts).size, 1);
  assert.ok(!/unauthori/i.test(texts[0]), 'not the old 401 body, which told a caller the route was there');
});

test('mc-auth-002-b 08 · the body cannot name the caller: a stranger who sends a staff agent\'s id, an "email" field or an allowlisted address in a header is still a stranger', async () => {
  reset();
  const tries = [
    broadcastRequest('POST', { body: { ...BROADCAST, email: FOUNDER, approved_by: FOUNDER } }),
    broadcastRequest('POST', { headers: { 'x-user-email': FOUNDER, authorization: 'Bearer ' + FOUNDER } }),
    broadcastRequest('POST', { query: '?email=' + encodeURIComponent(FOUNDER) }),
  ];
  for (const t of tries) assert.equal((await broadcastRoute.POST(t.req)).status, 404);
  assert.ok(untouched());
});

test('mc-auth-002-b 09 · the founder, signed in and on the list, can still broadcast: a queued one is one row and no mail; the address match ignores case and spaces', async () => {
  reset();
  signedIn('  Founder@Example.TEST ');
  const res = await answer(await broadcastRoute.POST(broadcastRequest('POST', { body: { ...BROADCAST, deliver_now: false }, headers: { 'sec-fetch-site': 'same-origin' } }).req));
  assert.equal(res.status, 200, res.text);
  assert.equal(res.json.status, 'queued');
  assert.equal(res.json.estimated_recipients, 2);
  assert.equal(db.broadcasts.length, 1);
  assert.equal(mail.sent.length, 0);
});

test('mc-auth-002-b 10 · what the route can do once the lock is passed, shown so that the lock\'s weight is plain: with deliver_now it mails a bee and writes into another bee\'s chamber', async () => {
  reset();
  signedIn(FOUNDER);
  const res = await answer(await broadcastRoute.POST(broadcastRequest('POST', { headers: { origin: SITE } }).req));
  assert.equal(res.status, 200, res.text);
  assert.equal(res.json.delivered, 2);
  assert.deepEqual(mail.sent.map((m) => m.to), ['bee-one@example.test']);
  const chamberPost = db.ops.find((o) => o.table === 'messages' && o.op === 'insert');
  assert.ok(chamberPost);
  assert.equal(chamberPost!.payload.honeycomb_id, 'chamber-2');
  assert.equal(chamberPost!.payload.agent_id, 'staff-1');
});

test('mc-auth-002-b 11 · the founder\'s browser on another site cannot be made to broadcast: 403 after the lock, before the body, and nothing is touched', async () => {
  reset();
  signedIn(FOUNDER);
  const elsewhere: Array<Record<string, string>> = [{ 'sec-fetch-site': 'cross-site' }, { 'sec-fetch-site': 'same-site' }, { origin: 'https://elsewhere.example.test' }];
  for (const headers of elsewhere) {
    const { req, bodyRead } = broadcastRequest('POST', { headers });
    const res = await answer(await broadcastRoute.POST(req));
    assert.equal(res.status, 403, JSON.stringify(headers));
    assert.deepEqual(res.json, { error: 'bad_origin' });
    assert.equal(bodyRead(), false);
  }
  assert.ok(untouched());
  // and a stranger on another site still gets the stranger's 404, not the 403
  signedIn(null);
  assert.equal((await broadcastRoute.POST(broadcastRequest('POST', { headers: { 'sec-fetch-site': 'cross-site' } }).req)).status, 404);
});

test('mc-auth-002-b 12 · GET: a stranger reads nothing; the founder reads the broadcast\'s row', async () => {
  reset();
  assert.equal((await broadcastRoute.GET(broadcastRequest('GET', { query: '?id=b-1' }).req)).status, 404);
  assert.ok(untouched());
  signedIn(FOUNDER);
  await broadcastRoute.POST(broadcastRequest('POST', { body: { ...BROADCAST, deliver_now: false }, headers: FROM_SITE }).req);
  assert.equal(db.broadcasts.length, 1, 'the founder\'s own POST from the site made the row');
  const res = await answer(await broadcastRoute.GET(broadcastRequest('GET', { query: '?id=b-1' }).req));
  assert.equal(res.status, 200);
  assert.equal(res.json.subject, 'A test subject');
});

// ── the sources ─────────────────────────────────────────────────────────────

function walk(dir: string): string[] {
  let out: string[] = [];
  for (const name of nodeFs.readdirSync(dir)) {
    if (name === 'node_modules' || name.startsWith('.')) continue;
    const full = nodePath.join(dir, name);
    if (nodeFs.statSync(full).isDirectory()) out = out.concat(walk(full));
    else out.push(full);
  }
  return out;
}

test('mc-auth-002-b 13 · after the change no file reads the old setting, and none names the old header: app, lib, components, scripts, ops, antenna, public, the middleware', () => {
  const files = ['app', 'lib', 'components', 'scripts', 'ops', 'antenna', 'public'].flatMap((d) => walk(nodePath.join(REPO_ROOT, d))).concat([nodePath.join(REPO_ROOT, 'middleware.ts')]);
  assert.ok(files.length > 100, 'the walk saw the tree: ' + files.length);
  const hits: string[] = [];
  for (const f of files) {
    let text = '';
    try { text = nodeFs.readFileSync(f, 'utf8'); } catch { continue; }
    if (text.includes(OLD_SETTING) || text.toLowerCase().includes(OLD_HEADER)) hits.push(nodePath.relative(REPO_ROOT, f));
  }
  assert.deepEqual(hits, []);
});

test('mc-auth-002-b 14 · the broadcast route\'s source: the lock is the first statement of POST and of GET; it is getUser and the allowlist helper; the request names nobody; no branch on the environment', () => {
  const src = read('app/api/colony-broadcast/route.ts');
  assert.match(src, /export async function POST\(req: NextRequest\) \{\n  if \(!\(await missionControlCaller\(\)\)\) return notFound\(\);/);
  assert.match(src, /export async function GET\(req: NextRequest\) \{\n  if \(!\(await missionControlCaller\(\)\)\) return notFound\(\);/);
  const lock = src.slice(src.indexOf('async function missionControlCaller'), src.indexOf('/** What a stranger gets'));
  assert.match(lock, /createReadOnlySessionClient\(\)\.auth\.getUser\(\)/);
  assert.match(lock, /missionControlAllowed\(email, process\.env\.MISSION_CONTROL_EMAILS\)/);
  assert.ok(!/req\b|headers|getSession/.test(lock), 'the lock takes nothing from the request and never trusts the cookie alone');
  assert.ok(!src.includes('NODE_ENV'));
  assert.ok(!src.includes('isAuthorized'));
  assert.equal((src.match(/missionControlCaller\(\)/g) || []).length, 3, 'defined once, called twice');
  assert.match(src, /export async function POST\(req: NextRequest\) \{\n  if \(!\(await missionControlCaller\(\)\)\) return notFound\(\);\n(  \/\/.*\n)*  if \(!fromThisSite\(req\)\) \{\n    return NextResponse\.json\(\{ error: 'bad_origin' \}, \{ status: 403/, 'the origin check is POST\'s second statement');
  assert.ok(src.indexOf('if (!fromThisSite(req))') < src.indexOf('await req.json()'), 'and it stands before the body is read');
  assert.ok(!/sameOrigin\(/.test(src) && !src.includes("@/lib/member-auth"), 'the open-when-absent helper is not used here');
  const check = src.slice(src.indexOf('function fromThisSite'), src.indexOf('// POST: queue a new broadcast'));
  assert.deepEqual(Array.from(check.matchAll(/headers\.get\('([^']+)'\)/g)).map((m) => m[1]), ['sec-fetch-site', 'origin']);
  assert.ok(!/NODE_ENV|process\.env|=== 'none'|\|\|/.test(check), 'no setting, no environment and no second way through');
  assert.equal((src.match(/^export async function (\w+)/gm) || []).join(), 'export async function POST,export async function GET');
});

// SIGNUP-WAIT-001-b moved this pin: two lines below the delivery function now find a Scout by either word (ruling 7 of
// Fri Dec 18, 2026). The pin is not dropped. With those two lines put back as they were, the part is still main's, byte for
// byte, by the same sha256 as before; and the two lines must be there, once each.
test('mc-auth-002-b 15 · nothing else in the broadcast route moved: from the delivery function to the end of the file it is byte for byte what it is at 86c3968, but for the two lines that find a Scout', () => {
  const src = read('app/api/colony-broadcast/route.ts');
  const now = src.slice(src.indexOf('// CORE DELIVERY FUNCTION'));
  const FLIGHT = 'first' + '_flight';
  const moved: Array<[string, string]> = [
    ["query = query.eq('tier', 'scout').in('status', NOT_YET_FLOWN);", "query = query.eq('tier', 'scout').eq('status', '" + FLIGHT + "');"],
    ["query = query.eq('tier', 'scout').not('status', 'in', '(' + NOT_YET_FLOWN.join(',') + ')');", "query = query.eq('tier', 'scout').neq('status', '" + FLIGHT + "');"],
  ];
  let tail = now;
  for (const [is, was] of moved) {
    assert.equal(now.split(is).length, 2, 'the line is there once: ' + is);
    tail = tail.replace(is, was);
  }
  assert.equal(nodeCrypto.createHash('sha256').update(tail).digest('hex'), '81f3d4635c5c37fc4f003fb928fc57094112101bfdc29232e4ea5f715961d351');
  // and Mission Control's own lock and helper are not touched by this ticket
  assert.match(read('app/mission-control/page.tsx'), /missionControlAllowed\(data\?\.user\?\.email, process\.env\.MISSION_CONTROL_EMAILS\)/);
  assert.equal(nodeCrypto.createHash('sha256').update(read('lib/mission-control-access.ts')).digest('hex'), '5d010f67d5b3dc82278ce2c6bcc60dd3f124f8762fa13ab32040aab5c36c8dab');
  // and the sign-in's own helper is as it was: this ticket does not tighten it for the four sign-in routes
  assert.match(read('lib/member-auth.ts'), /return origin === null \|\| origin === req\.nextUrl\.origin;/);
});

test('mc-auth-002-b 16 · NIK HIGH-1: the founder, signed in and on the list, sends a POST that does not say where it came from, or says it badly: 403 before the body, nothing touched; only a page of this site passes', async () => {
  reset();
  signedIn(FOUNDER);
  const refused: Array<[string, Record<string, string>]> = [
    ['neither header', {}],
    ['sec-fetch-site none (typed, bookmarked or opened from outside a page)', { 'sec-fetch-site': 'none' }],
    ['sec-fetch-site empty', { 'sec-fetch-site': '' }],
    ['origin null (a sandboxed frame or a redirect)', { origin: 'null' }],
    ['origin of the site, but the browser says cross-site', { 'sec-fetch-site': 'cross-site', origin: SITE }],
    ['origin of the site with another port', { origin: SITE + ':8443' }],
    ['origin of the site over http', { origin: SITE.replace('https://', 'http://') }],
    ['a referer of the site and no origin', { referer: SITE + '/mission-control' }],
  ];
  for (const [name, headers] of refused) {
    const { req, bodyRead } = broadcastRequest('POST', { headers });
    const res = await answer(await broadcastRoute.POST(req));
    assert.equal(res.status, 403, name);
    assert.deepEqual(res.json, { error: 'bad_origin' }, name);
    assert.equal(bodyRead(), false, name);
  }
  assert.ok(untouched(), 'no database client, no mail client, no row, no mail');
  // what passes: the browser's own word, or (for a browser that does not send it) the site's own origin
  const casesOk: Record<string, string>[] = [{ 'sec-fetch-site': 'same-origin' }, { origin: SITE }];
  for (const headers of casesOk) {
    reset(); signedIn(FOUNDER);
    const res = await answer(await broadcastRoute.POST(broadcastRequest('POST', { body: { ...BROADCAST, deliver_now: false }, headers }).req));
    assert.equal(res.status, 200, JSON.stringify(headers) + ' ' + res.text);
    assert.equal(db.broadcasts.length, 1);
  }
  // a stranger who sends nothing still gets the stranger's 404, not the 403: the lock is first
  reset();
  assert.equal((await broadcastRoute.POST(broadcastRequest('POST').req)).status, 404);
});

test('mc-auth-002-b 17 · NIK MED-1: the stand-ins are what the routes\' own files were handed, the real session file ran beneath the lock, and this test assigns onto no package but the one main\'s tests already assign onto', async () => {
  for (const name of Object.keys(STAND_INS)) assert.equal(require(name), STAND_INS[name], name);
  reset();
  signedIn(FOUNDER);
  assert.equal((await broadcastRoute.GET(broadcastRequest('GET', { query: '?id=b-1' }).req)).status, 200);
  // lib/supabase/server.ts, the real file, asked for the cookie store and built the session client with the two public settings
  assert.equal(session.cookiesAsked, 1);
  assert.equal(session.built.length, 1);
  assert.equal(session.built[0][0], 'https://placeholder.invalid');
  assert.equal(typeof session.built[0][2]?.cookies?.getAll, 'function');
  assert.deepEqual(session.built[0][2].cookies.getAll(), []);
  // this file's own source: one assignment onto a required package, and it is createClient
  const own = read('tests/rail/mc-auth-002-b.test.ts').split('\n').filter((l) => !l.trim().startsWith('//')).join('\n');
  const assigned = Array.from(own.matchAll(/^(\w+Module)\.(\w+) = /gm)).map((m) => m[1] + '.' + m[2]);
  assert.deepEqual(assigned, ['nodeModule._load', 'supabaseModule.createClient']);
  assert.ok(!/require\('(@supabase\/ssr|next\/headers|resend|next\/server)'\)/.test(own), 'none of the replaced packages, and not next/server, is required by this file');
});
