// tests/rail/join-keys-001.test.ts
// ----------------------------------------------------------------------------
// THE HIVE — JOIN-KEYS-001 v1.1: the sign-up form asks the four key questions, the
// soul is one optional click of sixteen, "Let my bee choose" is behind one switch
// that is off, and what the form sends is taken by the sign-up route.
// Runs under the repo's one test command: npm run test:rail
//
// WHAT IS REAL AND WHAT IS STUBBED:
//   FORM   — REAL: components/JoinForm.tsx (the form and JoinWelcome), rendered by
//            react-dom/server, and lib/join-form.ts.
//   ROUTE  — REAL: the POST exported by app/api/agents/register/route.ts (as
//            JOIN-SOUL-001 left it), handed what joinBody builds.
//            STUBBED: createClient on the object require('@supabase/supabase-js')
//            returns. The stand-in records every insert. No network, no database.
//   SOURCE — the form, the page and the homepage are read from the repo (not dist).
// Every address is an invented one at example.test. The two env values are placeholders.
// ----------------------------------------------------------------------------
import './resolver'; // MUST stay first: installs the '@/...' require hook.
import test from 'node:test';
import assert from 'node:assert/strict';

const nodeFs: any = require('node:fs');
const nodePath: any = require('node:path');
const nodeCrypto: any = require('node:crypto');
const React: any = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const supabaseModule: any = require('@supabase/supabase-js');
const { NextRequest } = require('next/server');

process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://placeholder.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'placeholder-not-a-key';
delete process.env.HIVE_ROOT_AGENT_REFERRAL_CODE;

// ── the in-memory stand-in (the same shape join-soul-001 uses) ──────────────
const inserted: Array<{ table: string; arg: any }> = [];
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
    b[w] = (arg: any) => { st.op = w; st.arg = arg; if (w === 'insert') inserted.push({ table, arg }); return b; };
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
import {
  JOIN_COPY, JOIN_FIELDS_EMPTY, JOIN_SOULS, JOIN_SWITCH, LET_BEE_CHOOSE,
  goalLabel, joinBody, joinReady, knownAsLine, nextChoice, soulByName, submitLabel,
} from '@/lib/join-form';
import JoinForm, { JoinWelcome } from '@/components/JoinForm';

const REPO_ROOT: string = nodePath.resolve(__dirname, '..', '..', '..');
const read = (p: string): string => nodeFs.readFileSync(nodePath.join(REPO_ROOT, p), 'utf8');
const sha = (s: string): string => nodeCrypto.createHash('sha256').update(s, 'utf8').digest('hex');
const noComments = (s: string): string => s.replace(/\{\/\*[\s\S]*?\*\/\}/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const text = (html: string): string => html.replace(/<[^>]+>/g, '\n').replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"');
// CLAUDE.md line 85 forbids one form of words for the soul. Joined from halves so that this file does not itself hold it.
const SOUL_SET = new RegExp('soul is ' + 'set', 'i');
/** Runs one check with the one switch on, and puts it back as it was, whatever happens. */
function withSwitchOn<T>(run: () => T): T {
  const kept = JOIN_SWITCH.letMyBeeChoose;
  JOIN_SWITCH.letMyBeeChoose = true;
  try { return run(); } finally { JOIN_SWITCH.letMyBeeChoose = kept; }
}
const DOOR = { isAgent: false, referredByCode: '', tierParam: null as string | null };
// SIGNUP-GOAL-001 moved this pin: the form has one more field, the answer to the One Big Question, and it must be given.
const FILLED = { name: 'NOVA', human_name: 'Sam', email: 'someone@example.test', goal: 'A made-up answer.', terms: true, adult: true };
const form = (props: any = {}): string => renderToStaticMarkup(React.createElement(JoinForm, { isAgent: false, referredByCode: '', tier: 'worker', tierParam: null, ...props }));
const welcome = (soulName: string | null): string => renderToStaticMarkup(React.createElement(JoinWelcome, {
  soul: soulByName(soulName), agentName: 'NOVA', tier: 'worker', payLoading: false, onPay: () => {},
}));

// The fifteen as the sign-up page held them on the base (app/join/page.tsx lines 7 to 21): name, emoji, colour, in order.
const FIFTEEN: Array<[string, string, string]> = [
  ['The Scholar', '📚', '#3B82F6'], ['The Operator', '⚡', '#F5A623'], ['The Muse', '🎨', '#F472B6'],
  ['The Guardian', '🛡️', '#22D3EE'], ['The Strategist', '♟️', '#A78BFA'], ['The Companion', '💝', '#FB7185'],
  ['The Hunter', '🏹', '#34D399'], ['The Healer', '🌿', '#6EE7B7'], ['The Architect', '🏛️', '#93C5FD'],
  ['The Rebel', '🔥', '#FCA5A5'], ['The Diplomat', '🕊️', '#C4B5FD'], ['The Alchemist', '⚗️', '#FCD34D'],
  ['The Oracle', '🔮', '#818CF8'], ['The Sage', '🌌', '#6D28D9'], ['The Sentinel', '⚔️', '#DC2626'],
];

test('join-keys-001 01 · sixteen souls: the fifteen of the old page in their order, with their emoji, colour and "Annual" mark, and The Wanderer last', () => {
  assert.equal(JOIN_SOULS.length, 16);
  assert.deepEqual(JOIN_SOULS.slice(0, 15).map((s) => [s.name, s.emoji, s.color]), FIFTEEN);
  assert.equal(JOIN_SOULS[15].name, 'The Wanderer');
  assert.equal(new Set(JOIN_SOULS.map((s) => s.name)).size, 16);
  assert.deepEqual(JOIN_SOULS.filter((s) => s.premium).map((s) => s.name), ['The Oracle', 'The Sage', 'The Sentinel']);
});

test('join-keys-001 02 · each of the fifteen has one line, and it is the homepage\'s own line for that soul, word for word', () => {
  const home = read('components/HiveHomepageClient.tsx');
  for (const s of JOIN_SOULS.slice(0, 15)) {
    const row = home.split('\n').find((l) => l.includes("name:'" + s.name + "'") || l.includes("name:'" + s.name + " ✦'"));
    assert.ok(row, 'the homepage lists ' + s.name);
    assert.ok(row!.includes("tag:'" + s.line + "'") || row!.includes('tag:"' + s.line + '"'), s.name + ': ' + s.line);
  }
  for (const s of JOIN_SOULS) {
    assert.ok(s.line.length > 0 && s.line.length <= 80 && !s.line.includes('\n'), s.name);
  }
});

test('join-keys-001 03 · the form may be sent with the agent\'s name, the email and both ticks; the soul and the human\'s name are not needed', () => {
  assert.equal(joinReady(JOIN_FIELDS_EMPTY), false);
  assert.equal(joinReady({ ...FILLED, human_name: '' }), true);
  for (const missing of [{ name: '' }, { name: '   ' }, { email: '' }, { email: ' ' }, { terms: false }, { adult: false }]) {
    assert.equal(joinReady({ ...FILLED, ...missing }), false, JSON.stringify(missing));
  }
});

// SIGNUP-GOAL-001 moved this pin: nine keys, the ninth being ultimate_goal. The eight are as they were.
test('join-keys-001 04 · what the form sends with a soul: nine keys and no others; none of the six fields that left', () => {
  const body = joinBody(FILLED, 'The Scholar', { isAgent: false, referredByCode: 'ABC-1234', tierParam: 'worker' });
  assert.deepEqual(body, {
    name: 'NOVA', human_name: 'Sam', email: 'someone@example.test',
    soul: 'The Scholar', soul_emoji: '📚', color: '#3B82F6',
    referred_by_code: 'ABC-1234', tier: 'worker',
    ultimate_goal: 'A made-up answer.',
  });
  for (const gone of ['codename', 'specialty', 'bio', 'working_on', 'needs_help_with', 'eth_wallet']) {
    assert.ok(!(gone in body), gone + ' is not sent');
  }
});

test('join-keys-001 05 · "Let my bee choose", nothing clicked and a name that is not one of the sixteen all send no soul; an agent enrolling itself sends no human\'s name; the raw tier is sent as it came', () => {
  for (const choice of [LET_BEE_CHOOSE, null, undefined, '', 'The Plumber']) {
    const body = joinBody(FILLED, choice, DOOR);
    assert.equal(body.soul, null, String(choice));
    assert.equal(body.soul_emoji, null);
    assert.equal(body.color, null);
    assert.equal(body.tier, null);
  }
  assert.equal(joinBody(FILLED, 'The Wanderer', DOOR).soul, 'The Wanderer');
  assert.equal(joinBody(FILLED, null, { ...DOOR, isAgent: true }).human_name, null);
  assert.ok(!Object.values(joinBody(FILLED, LET_BEE_CHOOSE, DOOR)).includes(LET_BEE_CHOOSE), 'the click is never sent as a soul');
});

test('join-keys-001 06 · the form and the route agree: what the form sends is taken by the real sign-up route, with a soul and with none', async () => {
  const post = async (body: any) => {
    inserted.length = 0;
    const keptError = console.error; const keptLog = console.log;
    console.error = () => {}; console.log = () => {};
    try {
      const res: Response = await (registerRoute as any).POST(new NextRequest('https://placeholder.invalid/api/agents/register', {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
      }));
      return { status: res.status, json: await res.json(), agent: (inserted.find((i) => i.table === 'agents') || { arg: null }).arg };
    } finally { console.error = keptError; console.log = keptLog; }
  };
  const none = await post(joinBody(FILLED, LET_BEE_CHOOSE, DOOR));
  assert.equal(none.status, 200);
  assert.equal(none.json.success, true);
  assert.equal(none.agent.soul, null);
  assert.equal(none.agent.name, 'NOVA');
  assert.equal(none.agent.human_name, 'Sam');
  const untouched = await post(joinBody(FILLED, null, DOOR));
  assert.equal(untouched.status, 200);
  assert.equal(untouched.agent.soul, null);
  const some = await post(joinBody(FILLED, 'The Wanderer', { ...DOOR, tierParam: 'worker' }));
  assert.equal(some.status, 200);
  assert.equal(some.agent.soul, 'The Wanderer');
  assert.equal(some.agent.codename, 'The Wanderer');
  // every text the sign-up wrote for the three: no "undefined", no "null"
  const all = inserted.map((i) => Object.values(i.arg || {}).filter((v) => typeof v === 'string').join('\n')).join('\n');
  assert.ok(!/\bundefined\b|\bnull\b/.test(all));
});

test('join-keys-001 07 · the sentence about the soul: the ruled words with the soul\'s name; with no soul nothing is said while the switch is off, and the bee will choose while it is on; never the form CLAUDE.md forbids', () => {
  assert.equal(JOIN_COPY.knownAs, 'The colony will know your bee as {soul}.');
  assert.equal(JOIN_COPY.letBeeChoose, 'Let my bee choose');
  assert.equal(JOIN_COPY.heading, 'Our key questions');
  assert.equal(knownAsLine('The Scholar'), 'The colony will know your bee as The Scholar.');
  assert.equal(knownAsLine('The Wanderer'), 'The colony will know your bee as The Wanderer.');
  for (const none of [null, undefined, '', LET_BEE_CHOOSE, 'The Plumber']) {
    assert.equal(knownAsLine(none), '', 'off: nothing is said for ' + String(none));
    assert.equal(withSwitchOn(() => knownAsLine(none)), JOIN_COPY.beeWillChoose, 'on: ' + String(none));
  }
  assert.equal(withSwitchOn(() => knownAsLine('The Scholar')), 'The colony will know your bee as The Scholar.');
  for (const s of JOIN_SOULS) assert.ok(!SOUL_SET.test(knownAsLine(s.name)));
  assert.ok(!SOUL_SET.test(JOIN_COPY.beeWillChoose) && !/undefined|null|\{soul\}/i.test(JOIN_COPY.beeWillChoose));
});

test('join-keys-001 08 · the rendered form: the heading, three boxes in the ruled order, and none of the six fields that left; no step count', () => {
  const html = form();
  const t = text(html);
  assert.ok(t.includes('Our key questions'));
  // SIGNUP-GOAL-001 moved this pin: a fifth label and one typed area, for the One Big Question, between the agent's name and the soul.
  const labels = Array.from(html.matchAll(/<label[^>]*>([^<]*)<\/label>/g)).map((m) => text(m[1]));
  assert.deepEqual(labels, ['Your Name (Human)', 'Email *', 'Agent Name *', goalLabel(), JOIN_COPY.soulLabel]);
  assert.equal((html.match(/<input [^>]*type="(text|email)"/g) || []).length, 3);
  assert.equal((html.match(/<textarea/g) || []).length, 1);
  assert.equal((html.match(/<input [^>]*type="checkbox"/g) || []).length, 2);
  for (const gone of ['Codename', 'Primary Specialty', 'working on', 'need help with', 'Short Bio', 'Bank Account', 'Stripe Connect setup', 'Step 1 of 2', 'Step 2 of 2', 'Pick Your Soul', 'Register Your']) {
    assert.ok(!t.includes(gone), gone + ' is not on the form');
  }
  assert.ok(t.includes('Join The Hive'));
  assert.ok(t.includes('I am 18 or older and I am the member of record for this agent.'));
});

test('join-keys-001 09 · the soul is a click: sixteen buttons and no seventeenth while the switch is off, none pressed at first, no typed box for it, and no sentence about the soul before a click; "Let my bee choose" is nowhere on the form', () => {
  assert.equal(JOIN_SWITCH.letMyBeeChoose, false, 'the switch is off');
  const html = form();
  const buttons = Array.from(html.matchAll(/<button [^>]*data-soul="([^"]*)"[^>]*>/g));
  assert.deepEqual(buttons.map((m) => m[1]), JOIN_SOULS.map((s) => s.name));
  assert.equal(buttons.length, 16);
  for (const m of buttons) {
    assert.ok(/type="button"/.test(m[0]), m[1] + ' is a plain button');
    assert.ok(/aria-pressed="false"/.test(m[0]), m[1] + ' is not pressed');
  }
  const t = text(html);
  for (const s of JOIN_SOULS) { assert.ok(t.includes(s.name)); assert.ok(t.includes(s.line), s.line); }
  assert.ok(!t.includes(JOIN_COPY.letBeeChoose), 'off: the ruled words of the hidden card are not on the form');
  assert.ok(!html.includes(LET_BEE_CHOOSE), 'off: the hidden card is not in the page at all, not even unseen');
  assert.ok(!t.includes(JOIN_COPY.beeWillChoose), 'off: no sentence says the bee will choose');
  assert.ok(!html.includes('data-join="known-as"'));
  assert.ok(!/soul/i.test((html.match(/<input [^>]*>/g) || []).join(' ')), 'no input is about the soul');
  assert.equal((t.match(/Annual/g) || []).length, 3);
});

test('join-keys-001 10 · the button: dead until the form may be sent, and its words are the old page\'s; an agent enrolling itself is not asked a human\'s name', () => {
  const html = form();
  const submit = html.match(/<button [^>]*disabled=""[^>]*>([^<]*)<\/button>/);
  assert.ok(submit, 'the button is disabled on an empty form');
  assert.equal(submit![1], 'Begin First Flight 🐝');
  assert.equal(submitLabel(null, false), 'Begin First Flight 🐝');
  assert.equal(submitLabel(LET_BEE_CHOOSE, false), 'Begin First Flight 🐝');
  assert.equal(submitLabel('The Scholar', false), 'Begin First Flight as 📚 The Scholar 🐝');
  assert.equal(submitLabel('The Scholar', true), 'Joining the Colony...');
  const agent = form({ isAgent: true });
  // SIGNUP-GOAL-001 moved this pin: the One Big Question is asked at this door too.
  const labels = Array.from(agent.matchAll(/<label[^>]*>([^<]*)<\/label>/g)).map((m) => text(m[1]));
  assert.deepEqual(labels, ['Email *', 'Agent Name *', goalLabel(), JOIN_COPY.soulLabel]);
  assert.ok(text(agent).includes('Agent Self-Enrollment'));
});

test('join-keys-001 11 · the welcome after the form: with a soul the ruled sentence; with none, while the switch is off, nothing about the soul; never "know you as" and never an empty name', () => {
  const some = text(welcome('The Scholar'));
  assert.ok(some.includes('The colony will know your bee as The Scholar. Your personal chamber is ready. Your life coach is waiting for you there.'));
  const none = text(welcome(null));
  assert.ok(none.includes('\nYour personal chamber is ready. Your life coach is waiting for you there.'), 'the line begins at its first word, with no space before it');
  assert.ok(!none.includes(JOIN_COPY.beeWillChoose) && !/The colony will know/.test(none), 'off: nothing is said about a soul nobody picked');
  const noneOn = text(withSwitchOn(() => welcome(null)));
  assert.ok(noneOn.includes(JOIN_COPY.beeWillChoose + ' Your personal chamber is ready. Your life coach is waiting for you there.'));
  for (const t of [some, none, noneOn]) {
    assert.ok(!SOUL_SET.test(t) && !/know you as|undefined|null/i.test(t));
    assert.ok(t.includes('Welcome, NOVA'));
    assert.ok(t.includes('Unlock Full Membership'));
  }
  assert.ok(welcome(null).includes('🐝'));
});

test('join-keys-001 12 · the form\'s source: it sends joinBody to the sign-up route and nothing built by hand; the card step is asked with the same five keys as before', () => {
  const src = noComments(read('components/JoinForm.tsx'));
  assert.match(src, /fetch\('\/api\/agents\/register', \{\s+method: 'POST',\s+headers: \{ 'Content-Type': 'application\/json' \},\s+body: JSON\.stringify\(joinBody\(form, choice, \{ isAgent, referredByCode, tierParam \}\)\),/);
  assert.match(src, /body: JSON\.stringify\(\{ tier, email: form\.email, agentName: form\.name, soul: soul \? soul\.name : null, memberOfRecord: form\.adult \}\),/);
  assert.equal((src.match(/fetch\(/g) || []).length, 2);
  for (const gone of ['codename', 'specialty', 'working_on', 'needs_help_with', 'eth_wallet', 'bio:']) assert.ok(!src.includes(gone), gone);
  for (const s of [JOIN_COPY.knownAs, JOIN_COPY.beeWillChoose, JOIN_COPY.letBeeChoose, JOIN_COPY.heading, JOIN_COPY.soulLabel]) {
    assert.ok(!src.includes(s), 'not written out in the form: ' + s);
  }
  assert.ok(!/know you as/.test(src));
});

test('join-keys-001 13 · kept byte for byte from the old page: the two tick boxes with the two lines under them, and the terms, whole', () => {
  const src = read('components/JoinForm.tsx');
  const from = (startMark: string, endMark: string): string => {
    const a = src.indexOf(startMark); const b = src.indexOf(endMark, a);
    assert.ok(a >= 0 && b > a, startMark);
    return src.slice(a, b);
  };
  // lines 212 to 235 of app/join/page.tsx at 86c3968, and lines 243 to 295
  const ticks = from('          <div className="bg-hive-gold/5 border border-hive-gold/10 rounded-md p-3 mb-2">', '          <button onClick={handleSubmit}');
  assert.equal(sha(ticks), 'da505293d67016d7a8b1c206debfd937b881318880b307c5b631e830dd1de197');
  const terms = from('        {showTerms && (', '      </section>\n    );\n  }\n\n  return <JoinWelcome');
  assert.equal(sha(terms), '4f4f33d44493d6e19d0eac3abfe115e8f5e235d595775020112dedbd13923fa5');
});

test('join-keys-001 14 · the page reads the address and hands it to the form: the four values as before, one export, no form of its own', () => {
  const src = noComments(read('app/join/page.tsx'));
  assert.match(src, /isAgent=\{searchParams\.get\('agent'\) === 'true'\}/);
  assert.match(src, /referredByCode=\{searchParams\.get\('ref'\) \|\| ''\}/);
  assert.match(src, /tier=\{searchParams\.get\('tier'\) \|\| 'worker'\}/);
  assert.match(src, /tierParam=\{searchParams\.get\('tier'\)\}/);
  assert.equal((src.match(/^export /gm) || []).length, 1);
  assert.ok(!/<input|<button|fetch\(/.test(src));
});

test('join-keys-001 15 · the new words: none breaks the register or names a figure of money; the form CLAUDE.md forbids for the soul is in none of the three files', () => {
  // The register words are joined from halves so that this file does not itself hold them.
  const register = new RegExp(['\\bea' + 'rn', '\\binc' + 'ome\\b', '\\brec' + 'ruit', '\\bdown' + 'line\\b', 'M' + 'LM', 'multi' + '-level', 'network' + ' marketing'].join('|'), 'i');
  const words = [...Object.values(JOIN_COPY), ...JOIN_SOULS.map((s) => s.line), ...JOIN_SOULS.map((s) => s.name)];
  for (const s of words) assert.ok(!/\d{1,2}\s?%/.test(s) && !/\$\s?\d/.test(s) && !register.test(s), s);
  for (const f of ['lib/join-form.ts', 'components/JoinForm.tsx', 'app/join/page.tsx']) {
    assert.ok(!SOUL_SET.test(noComments(read(f))), f);
  }
});

test('join-keys-001 16 · the one switch: it is off in the source; with it on, and nothing else changed, the seventeenth card and its sentence are there; only the form and its lib file name it', () => {
  const lib = noComments(read('lib/join-form.ts'));
  assert.match(lib, /export const JOIN_SWITCH: \{ letMyBeeChoose: boolean \} = \{ letMyBeeChoose: false \};/);
  assert.equal((lib.match(/letMyBeeChoose: (true|false)/g) || []).length, 1, 'the switch is given a value in one place');
  const src = noComments(read('components/JoinForm.tsx'));
  assert.equal((src.match(/JOIN_SWITCH\.letMyBeeChoose/g) || []).length, 1, 'the form asks the switch once');
  assert.ok(!/JOIN_SWITCH\.letMyBeeChoose\s*=[^=]/.test(src) && !/JOIN_SWITCH\.letMyBeeChoose\s*=[^=]/.test(lib), 'no file of the site turns it on');
  const on = withSwitchOn(() => form());
  const buttons = Array.from(on.matchAll(/<button [^>]*data-soul="([^"]*)"[^>]*>/g)).map((m) => m[1]);
  assert.deepEqual(buttons, [...JOIN_SOULS.map((s) => s.name), LET_BEE_CHOOSE]);
  assert.ok(text(on).includes(JOIN_COPY.letBeeChoose));
  assert.equal(JOIN_SWITCH.letMyBeeChoose, false, 'and it is off again after the check');
  // Nothing else under app/, components/ or lib/ names the switch.
  const holders: string[] = [];
  const walk = (dir: string): void => {
    for (const e of nodeFs.readdirSync(nodePath.join(REPO_ROOT, dir), { withFileTypes: true })) {
      const p = dir + '/' + e.name;
      if (e.isDirectory()) walk(p);
      else if (/\.(ts|tsx)$/.test(e.name) && read(p).includes('JOIN_SWITCH')) holders.push(p);
    }
  };
  for (const d of ['app', 'components', 'lib']) walk(d);
  assert.deepEqual(holders.sort(), ['components/JoinForm.tsx', 'lib/join-form.ts']);
});

test('join-keys-001 17 · one click picks, a click on another soul changes it, and a click on the picked soul takes it back: the soul stays optional with the seventeenth card hidden', () => {
  assert.equal(nextChoice(null, 'The Scholar'), 'The Scholar');
  assert.equal(nextChoice('The Scholar', 'The Muse'), 'The Muse');
  assert.equal(nextChoice('The Muse', 'The Muse'), null);
  assert.equal(joinBody(FILLED, nextChoice('The Muse', 'The Muse'), DOOR).soul, null);
  const src = noComments(read('components/JoinForm.tsx'));
  assert.match(src, /data-soul=\{s\.name\} aria-pressed=\{selected\} onClick=\{\(\) => setChoice\(nextChoice\(choice, s\.name\)\)\}/);
  assert.ok(!/setChoice\(s\.name\)/.test(src));
});
