// tests/rail/signup-goal-001.test.ts
// ----------------------------------------------------------------------------
// THE HIVE — SIGNUP-GOAL-001: the One Big Question on the sign-up form. One typed
// field, asked of the human; its answer is written to the bee's ultimate_goal as it
// was typed, and nothing of the form's own goes into it.
// Runs under the repo's one test command: npm run test:rail
//
// WHAT IS REAL AND WHAT IS STUBBED:
//   LIB    — REAL: lib/join-form.ts (goalText, goalLabel, joinReady, joinBody).
//   FORM   — REAL: components/JoinForm.tsx, rendered by react-dom/server.
//   ROUTE  — REAL: the POST exported by app/api/agents/register/route.ts, called
//            with a NextRequest and handed what joinBody builds. STUBBED:
//            createClient on the object require('@supabase/supabase-js') returns,
//            as tests/rail/join-soul-001.test.ts does. The stand-in records every
//            insert, upsert and update. No network, no database, no mail.
//   SOURCE — tests 11 and 12 read files from the repo (not dist).
// No test holds one of the four sentences: each reads JOIN_GOAL_COPY.
// Every address is an invented one at example.test. The two env values are placeholders.
// ----------------------------------------------------------------------------
import './resolver'; // MUST stay first: installs the '@/...' require hook.
import test from 'node:test';
import assert from 'node:assert/strict';

const nodeFs: any = require('node:fs');
const nodePath: any = require('node:path');
const React: any = require('react');
const { renderToStaticMarkup }: any = require('react-dom/server');
const supabaseModule: any = require('@supabase/supabase-js');
const { NextRequest } = require('next/server');

process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://placeholder.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'placeholder-not-a-key';
delete process.env.HIVE_ROOT_AGENT_REFERRAL_CODE;

// ── the in-memory stand-in ──────────────────────────────────────────────────
interface Op { table: string; op: string; arg: any }
const world: { ops: Op[] } = { ops: [] };
function builder(table: string): any {
  const st: { op: string; arg: any; byName: string | null } = { op: 'select', arg: null, byName: null };
  const result = (): any => {
    if (table === 'agents' && st.op === 'insert') return { data: { id: 'agent-1', ...st.arg }, error: null };
    if (table === 'agents' && st.op === 'select' && st.byName) return { data: { id: 'staff-' + st.byName }, error: null };
    if (table === 'honeycombs' && st.op === 'insert') return { data: { id: 'hc-1', ...st.arg }, error: null };
    return { data: null, error: null };
  };
  const b: any = {};
  for (const w of ['insert', 'upsert', 'update']) {
    b[w] = (arg: any) => { st.op = w; st.arg = arg; world.ops.push({ table, op: w, arg }); return b; };
  }
  for (const pass of ['select', 'in', 'order', 'limit', 'gte', 'gt', 'lt', 'lte', 'is', 'neq', 'not', 'or', 'filter']) {
    b[pass] = (..._a: any[]) => b;
  }
  b.eq = (col: string, val: any) => { if (col === 'name') st.byName = String(val); return b; };
  b.single = async () => result();
  b.maybeSingle = async () => result();
  b.then = (ok: any, bad: any) => Promise.resolve(result()).then(ok, bad);
  return b;
}
supabaseModule.createClient = () => ({ from: (table: string) => builder(table), rpc: async () => ({ data: null, error: null }) });

import * as registerRoute from '@/app/api/agents/register/route';
import { AWAITING_FLIGHT } from '@/lib/flight-state';
import { JOIN_COPY, JOIN_FIELDS_EMPTY, JOIN_GOAL, JOIN_GOAL_COPY, goalLabel, goalText, joinBody, joinReady } from '@/lib/join-form';
import JoinForm from '@/components/JoinForm';

const REPO_ROOT: string = nodePath.resolve(__dirname, '..', '..', '..');
const read = (p: string): string => nodeFs.readFileSync(nodePath.join(REPO_ROOT, p), 'utf8');
const text = (html: string): string => html.replace(/<[^>]+>/g, '\n').replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"');
const form = (props: any = {}): string => renderToStaticMarkup(React.createElement(JoinForm, { isAgent: false, referredByCode: '', tier: 'worker', tierParam: null, ...props }));
const DOOR = { isAgent: false, referredByCode: '', tierParam: null as string | null };
const ANSWER = 'A made-up answer: a shop that sells hand-made kites.';
const FILLED = { name: 'NOVA', human_name: 'Sam Example', email: 'someone@example.test', goal: ANSWER, terms: true, adult: true };
/** Runs one check with the answer not required, and puts the switch back as it was, whatever happens. */
function notRequired<T>(run: () => T): T {
  const kept = JOIN_GOAL.required;
  JOIN_GOAL.required = false;
  try { return run(); } finally { JOIN_GOAL.required = kept; }
}
async function signUp(body: any): Promise<{ status: number; json: any; ops: Op[]; bee: any }> {
  world.ops = [];
  const keptError = console.error; const keptLog = console.log;
  console.error = () => {}; console.log = () => {};
  try {
    const res: Response = await (registerRoute as any).POST(new NextRequest('https://placeholder.invalid/api/agents/register', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
    }));
    const ops = world.ops.slice();
    return { status: res.status, json: await res.json(), ops, bee: (ops.find((o) => o.table === 'agents' && o.op === 'insert') || { arg: null }).arg };
  } finally { console.error = keptError; console.log = keptLog; }
}

// ── what is stored for what was typed ───────────────────────────────────────

test('signup-goal-001 01 · what is stored is what was typed: the space at its ends taken off, cut at the limit, and nothing where nothing was typed or what came is not text', () => {
  assert.equal(goalText(ANSWER), ANSWER);
  assert.equal(goalText('  ' + ANSWER + ' \n'), ANSWER);
  assert.equal(goalText('two lines\nstay two lines'), 'two lines\nstay two lines', 'what is inside the answer is not touched');
  for (const nothing of ['', '   ', '\n\t ', null, undefined, 0, 42, true, {}, [], ['a']]) assert.equal(goalText(nothing), null, JSON.stringify(nothing));
  assert.equal(JOIN_GOAL.maxLength, 500);
  assert.equal((goalText('x'.repeat(2000)) as string).length, 500);
  assert.equal(goalText('x'.repeat(499) + ' y'), 'x'.repeat(499), 'a cut that ends in a space is trimmed again');
});

test('signup-goal-001 02 · what the form sends: nine keys, and ultimate_goal is the typed answer or null; nothing that identifies the human is put into it by the form', () => {
  const body = joinBody(FILLED, 'The Scholar', { ...DOOR, referredByCode: 'ABC-1234' });
  assert.deepEqual(Object.keys(body), ['name', 'human_name', 'email', 'soul', 'soul_emoji', 'color', 'referred_by_code', 'tier', 'ultimate_goal']);
  assert.equal(body.ultimate_goal, ANSWER);
  assert.equal(joinBody({ ...FILLED, goal: '  ' + ANSWER + '  ' }, null, DOOR).ultimate_goal, ANSWER);
  assert.equal(joinBody({ ...FILLED, goal: '   ' }, null, DOOR).ultimate_goal, null);
  // whatever else is on the form, the value is the answer alone
  for (const door of [DOOR, { ...DOOR, isAgent: true }, { ...DOOR, referredByCode: 'ABC-1234', tierParam: 'honey' }]) {
    for (const soul of [null, 'The Muse']) {
      const sent = joinBody(FILLED, soul, door).ultimate_goal as string;
      assert.equal(sent, goalText(FILLED.goal));
      for (const own of [FILLED.human_name, 'Sam', FILLED.email, FILLED.name, 'The Muse', 'ABC-1234']) assert.ok(!sent.includes(own), own + ' is not in the stored answer');
    }
  }
});

test('signup-goal-001 03 · the switch: while the answer must be given the form may not be sent without it; with the switch off it may; the switch is on in the source', () => {
  assert.equal(JOIN_GOAL.required, true);
  assert.equal(joinReady(FILLED), true);
  for (const empty of ['', '   ', '\n']) assert.equal(joinReady({ ...FILLED, goal: empty }), false, JSON.stringify(empty));
  assert.equal(joinReady({ ...FILLED, goal: '' }, false), true);
  assert.equal(notRequired(() => joinReady({ ...FILLED, goal: '' })), true, 'the switch is read at the moment of asking');
  assert.equal(joinReady(JOIN_FIELDS_EMPTY, false), false, 'the other fields are still needed');
  assert.equal(JOIN_FIELDS_EMPTY.goal, '');
  assert.match(read('lib/join-form.ts'), /export const JOIN_GOAL: \{ required: boolean; maxLength: number \} = \{ required: true, maxLength: 500 \};/);
});

// ── the form ────────────────────────────────────────────────────────────────

test('signup-goal-001 04 · the rendered form: one typed area for the question, after the agent\'s name and before the soul, with the question as its label, the helper line and the line on what to leave out', () => {
  const html = form();
  assert.equal((html.match(/data-join="goal"/g) || []).length, 1);
  assert.equal((html.match(/<textarea/g) || []).length, 1);
  const at = html.indexOf('data-join="goal"');
  assert.ok(at > html.indexOf('Agent Name *') && at < html.indexOf('data-join="soul"'), 'between the agent\'s name and the soul');
  const block = html.slice(at, html.indexOf('data-join="soul"'));
  const label = (block.match(/<label[^>]*>([^<]*)<\/label>/) || ['', ''])[1];
  assert.equal(text(label), JOIN_GOAL_COPY.question + ' *', 'the question, with the form\'s own mark for a field that must be filled');
  assert.equal(goalLabel(), JOIN_GOAL_COPY.question + ' *');
  assert.equal(goalLabel(false), JOIN_GOAL_COPY.question);
  const area = (block.match(/<textarea[^>]*>/) || [''])[0];
  assert.match(area, /maxLength="500"|maxlength="500"/);
  assert.ok(!/placeholder=/.test(area), 'no words of its own inside the box');
  const lines = text(block);
  assert.ok(lines.includes(JOIN_GOAL_COPY.helper));
  assert.ok(lines.includes(JOIN_GOAL_COPY.keepOut));
  assert.ok(block.indexOf('data-join="goal-helper"') > block.indexOf('<textarea') && block.indexOf('data-join="goal-keep-out"') > block.indexOf('data-join="goal-helper"'), 'the two lines are under the box, in that order');
  assert.ok(!html.includes('data-join="goal-empty"') && !text(html).includes(JOIN_GOAL_COPY.emptyNote), 'the waiting line is not shown while the answer must be given');
});

test('signup-goal-001 05 · an agent enrolling itself is asked the same question, the same way', () => {
  const html = form({ isAgent: true });
  assert.equal((html.match(/data-join="goal"/g) || []).length, 1);
  const cut = (h: string): string => h.slice(h.indexOf('data-join="goal"'), h.indexOf('data-join="soul"'));
  assert.equal(cut(html), cut(form()), 'the same block, byte for byte, at both doors');
});

test('signup-goal-001 06 · with the switch off: the label loses its mark, and an empty field says under it that the bee will wait', () => {
  const html = notRequired(() => form());
  const block = html.slice(html.indexOf('data-join="goal"'), html.indexOf('data-join="soul"'));
  assert.equal(text((block.match(/<label[^>]*>([^<]*)<\/label>/) || ['', ''])[1]), JOIN_GOAL_COPY.question);
  assert.equal((block.match(/data-join="goal-empty"/g) || []).length, 1);
  assert.ok(text(block).includes(JOIN_GOAL_COPY.emptyNote));
  assert.ok(block.indexOf('data-join="goal-empty"') > block.indexOf('<textarea'));
  assert.equal(JOIN_GOAL.required, true, 'and the switch is back on');
});

// ── the route ───────────────────────────────────────────────────────────────

test('signup-goal-001 07 · the form and the route agree: the answer the form sends is written to the bee\'s ultimate_goal, as typed; the bee still waits for its flight', async () => {
  const r = await signUp(joinBody({ ...FILLED, goal: '  ' + ANSWER + '\n' }, 'The Scholar', DOOR));
  assert.equal(r.status, 200);
  assert.equal(r.json.success, true);
  assert.equal(r.bee.ultimate_goal, ANSWER);
  assert.equal(r.bee.status, AWAITING_FLIGHT, 'SIGNUP-WAIT-001 is not undone');
  assert.equal(r.bee.soul, 'The Scholar', 'JOIN-SOUL-001 is not undone');
  assert.equal(r.bee.human_name, 'Sam Example');
});

test('signup-goal-001 08 · a sign-up with no answer is not refused: nothing, an empty text and anything that is not text are stored as null; a long answer is cut at the limit', async () => {
  for (const sent of [undefined, null, '', '   ', 7, true, { a: 1 }, ['x']]) {
    const r = await signUp({ name: 'NOVA', email: 'someone@example.test', ultimate_goal: sent });
    assert.equal(r.status, 200, JSON.stringify(sent));
    assert.ok('ultimate_goal' in r.bee, 'the column is named in the insert');
    assert.equal(r.bee.ultimate_goal, null, JSON.stringify(sent));
  }
  const none = await signUp({ name: 'NOVA', email: 'someone@example.test' });
  assert.equal(none.status, 200);
  assert.equal(none.bee.ultimate_goal, null);
  const long = await signUp({ name: 'NOVA', email: 'someone@example.test', ultimate_goal: 'y'.repeat(900) });
  assert.equal(long.bee.ultimate_goal, 'y'.repeat(500));
});

test('signup-goal-001 09 · nothing else of the bee\'s row changes with the answer: every other column is what it is without one', async () => {
  const strip = (row: any): any => {
    const { ultimate_goal, agent_api_key, referral_code, trial_expires_at, api_key_created_at, ...rest } = row;
    return rest;
  };
  const withIt = await signUp(joinBody(FILLED, 'The Scholar', DOOR));
  const without = await signUp(joinBody({ ...FILLED, goal: '' }, 'The Scholar', DOOR));
  assert.deepEqual(strip(withIt.bee), strip(without.bee));
  assert.deepEqual(Object.keys(withIt.bee).sort(), Object.keys(without.bee).sort());
  assert.equal(Object.keys(withIt.bee).filter((k) => k === 'ultimate_goal').length, 1);
});

test('signup-goal-001 10 · the answer goes to the bee\'s row and nowhere else: no other write holds it, and the route\'s answer does not say it back', async () => {
  const r = await signUp(joinBody(FILLED, 'The Scholar', DOOR));
  assert.equal(r.status, 200);
  const holders = r.ops.filter((o) => JSON.stringify(o.arg ?? null).includes('hand-made kites'));
  assert.deepEqual(holders.map((o) => o.table + ':' + o.op), ['agents:insert'], 'one write holds the answer');
  assert.ok(r.ops.length > 1, 'the sign-up made its other writes');
  const said = JSON.stringify(r.json);
  assert.ok(!said.includes('hand-made kites') && !said.includes('ultimate_goal'), 'the answer is not in what the route answers');
});

// ── the words, and the source ───────────────────────────────────────────────

test('signup-goal-001 11 · the four sentences are data in one fenced object: four keys, one line each, nothing the register refuses; the form writes no sentence of its own about the question', () => {
  assert.deepEqual(Object.keys(JOIN_GOAL_COPY), ['question', 'helper', 'keepOut', 'emptyNote']);
  // The register words are joined from halves so that this file does not itself hold them.
  const register = new RegExp(['\\bea' + 'rn', '\\binc' + 'ome\\b', '\\brec' + 'ruit', '\\bdown' + 'line\\b', 'M' + 'LM', 'multi' + '-level', 'network' + ' marketing'].join('|'), 'i');
  for (const [key, s] of Object.entries(JOIN_GOAL_COPY)) {
    assert.equal(typeof s, 'string', key);
    assert.ok(s === s.trim() && s.length <= 300 && !s.includes('\n'), key + ' is one line');
    assert.ok(!/[<>{}]/.test(s), key + ' holds no bracket and no marker');
    assert.ok(!/\d{1,2}\s?%/.test(s) && !/[$]\s?\d/.test(s) && !register.test(s), key + ' holds nothing the register refuses');
  }
  for (const must of ['question', 'helper', 'emptyNote'] as const) assert.ok(JOIN_GOAL_COPY[must].length > 0, must + ' is not empty');
  assert.ok(!Object.values(JOIN_COPY).some((v) => Object.values(JOIN_GOAL_COPY).includes(v)), 'the four are not mixed into the older words');
  const lib = read('lib/join-form.ts');
  const a = lib.indexOf('WORDING NEEDED · the One Big Question on the form · begin');
  const b = lib.indexOf('WORDING NEEDED · the One Big Question on the form · end');
  const at = lib.indexOf('export const JOIN_GOAL_COPY = {');
  assert.ok(a > 0 && at > a && lib.indexOf('};', at) < b, 'the object is inside its WORDING NEEDED fence');
  const formSrc = read('components/JoinForm.tsx');
  for (const [key, s] of Object.entries(JOIN_GOAL_COPY)) if (s.length > 12) assert.ok(!formSrc.includes(s), key + ' is not written a second time in the form');
  const block = formSrc.slice(formSrc.indexOf('data-join="goal"'), formSrc.indexOf('data-join="soul"'));
  // Between its tags the block holds no words of its own: every text node is one of the four values, and no letter stands between a tag's end and the next tag's start.
  const own = block.replace(/\{\/\*[\s\S]*?\*\/\}/g, '').match(/>[^<>{}]*[A-Za-z][^<>{}]*</g) || [];
  assert.deepEqual(own, [], 'no words written between the tags');
  const nodes = (block.match(/>\{[^{}]+\}</g) || []).map((n) => n.slice(2, -2));
  assert.deepEqual(nodes, ['goalLabel()', 'JOIN_GOAL_COPY.helper', 'JOIN_GOAL_COPY.keepOut', 'JOIN_GOAL_COPY.emptyNote']);
});

test('signup-goal-001 12 · the source: one function decides what is stored, at both ends; the route takes the answer from the body and names the column once; the form sends joinBody and nothing built by hand', () => {
  const route = read('app/api/agents/register/route.ts');
  assert.match(route, /import \{ goalText \} from '@\/lib\/join-form';/);
  assert.equal((route.match(/ultimate_goal: goalText\(ultimate_goal\),/g) || []).length, 1);
  assert.equal((route.match(/ultimate_goal/g) || []).length, 3, 'the body, the column and its value, and no other place');
  assert.match(route, /tier: chosenDoor, ultimate_goal \} = await req\.json\(\);/);
  const lib = read('lib/join-form.ts');
  assert.match(lib, /ultimate_goal: goalText\(f\.goal\),/);
  const formSrc = read('components/JoinForm.tsx');
  assert.match(formSrc, /body: JSON\.stringify\(joinBody\(form, choice, \{ isAgent, referredByCode, tierParam \}\)\),/);
  assert.ok(!/ultimate_goal/.test(formSrc), 'the form names no column');
  assert.match(formSrc, /<textarea rows=\{3\} maxLength=\{JOIN_GOAL\.maxLength\} value=\{form\.goal\}/);
});
