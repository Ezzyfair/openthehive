// tests/rail/member-page-001.test.ts
// ----------------------------------------------------------------------------
// THE HIVE — MEMBER-PAGE-001-b: the member page made simple. Three states, and the
// page shows what belongs to the one the member is in; its sentences are data; a way home.
// Runs under the repo's one test command: npm run test:rail
//
// WHAT IS REAL AND WHAT IS STUBBED:
//   REAL    — lib/member-page.ts (memberPageStage, waitingFacts); lib/member-page-copy.ts
//             (the sentences, read as they stand: no test here holds any of them but
//             the one Francis has ruled, fold.money); MemberDashboard and InstallLineBlock from
//             app/member/MemberDashboard.tsx, rendered by react-dom/server with the
//             bees handed in as GET /api/member/bees answers them.
//   STUBBED — nothing. The render runs no effect, so no request is made.
//   SOURCE  — tests 10, 12, 13, 14 and 15 read files from the repo (not dist).
// No network, no database, no clock that a test depends on. Every address is an
// invented one at example.test.
// ----------------------------------------------------------------------------
import './resolver'; // MUST stay first: installs the '@/...' require hook.
import test from 'node:test';
import assert from 'node:assert/strict';

import MemberDashboard, { InstallLineBlock } from '@/app/member/MemberDashboard';
import { AWAITING_FLIGHT, BEE_WAITING_CONNECTED_SENTENCE, IN_FLIGHT } from '@/lib/flight-state';
import { DOOR_COPY } from '@/lib/member-install';
import { FLIGHT_RULE_IS_TRUE, SHOWN_TODAY, memberPageStage, waitingFacts } from '@/lib/member-page';
import { MEMBER_PAGE_KEPT, MEMBER_PAGE_OPEN_LINES, MEMBER_PAGE_SENTENCES } from '@/lib/member-page-copy';
import { PHONE_COPY } from '@/lib/member-phone';
import { PORTAL_COPY } from '@/lib/member-portal';

const nodeFs: any = require('node:fs');
const nodePath: any = require('node:path');
const React: any = require('react');
const { renderToStaticMarkup }: any = require('react-dom/server');

const REPO_ROOT: string = nodePath.resolve(__dirname, '..', '..', '..');
const read = (p: string): string => nodeFs.readFileSync(nodePath.join(REPO_ROOT, p), 'utf8');
const text = (html: string): string => html.replace(/<[^>]+>/g, '\n').replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"');
const S: Record<string, string> = MEMBER_PAGE_SENTENCES;
const OPEN: Record<string, string> = MEMBER_PAGE_OPEN_LINES;
const KEPT: Record<string, string> = MEMBER_PAGE_KEPT;
const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;');

// ── the bees, as GET /api/member/bees answers them ───────────────────────────
const LONG_AGO = '2026-12-01T00:00:00Z';
const token = (lastUsedAt: string | null): any => ({ bee_token_id: 't-1', token_id: 'tok-one', created_at: LONG_AGO, last_used_at: lastUsedAt, client_version: null, revoked_at: null, revoked_by: null, live: true });
const agent = (over: any = {}): any => ({ id: 'a-1', name: 'Pip', soul: null, soul_emoji: null, status: AWAITING_FLIGHT, first_flight_completed_at: null, first_flight_hours: 0, ...over });
const justNow = (): string => new Date(Date.now() - 10 * 60 * 1000).toISOString();
const NO_BEE: any[] = [{ agent: agent(), tokens: [], install_tokens: [] }];
const waitingHeard = (): any[] => [{ agent: agent(), tokens: [token(justNow())], install_tokens: [] }];
const WAITING_NOT_HEARD: any[] = [{ agent: agent(), tokens: [token(null)], install_tokens: [] }];
const flown = (): any[] => [{ agent: agent({ status: IN_FLIGHT, first_flight_hours: 5 }), tokens: [token(justNow())], install_tokens: [] }];

const render = (props: any): string => renderToStaticMarkup(React.createElement(MemberDashboard, { email: 'member@example.test', ...props }));
const stageOf = (html: string): string => (html.match(/<main data-stage="([a-z]+)"/) || ['', ''])[1];
/** Every card and fold of the page, in order. A card inside a fold is written fold>card. */
function outline(html: string): string[] {
  const out: string[] = [];
  let inFold = '';
  const re = /<details data-fold="([^"]+)"|<\/details>|<section data-card="([^"]+)"|<form [^>]*action="\/auth\/member\/signout"/g;
  for (const m of Array.from(html.matchAll(re))) {
    if (m[0] === '</details>') { inFold = ''; continue; }
    if (m[1]) { inFold = m[1]; out.push('fold ' + m[1]); continue; }
    if (m[2]) { out.push((inFold ? inFold + '>' : '') + m[2]); continue; }
    out.push('sign out');
  }
  return out;
}
/** A sentence up to its first marker: what the page shows of it whatever fills the marker. */
const before = (s: string): string => s.split('{')[0].trim();
const card = (html: string, name: string): string => {
  const a = html.indexOf('<section data-card="' + name + '"');
  assert.ok(a >= 0, 'the page has the card ' + name);
  return html.slice(a, html.indexOf('</section>', a));
};

// ── which state ──────────────────────────────────────────────────────────────

test('member-page-001 01 · the state is read from the bees alone: not read yet, the read failed, no bee has connected, connected and not flown, flown', () => {
  assert.equal(memberPageStage(null), 'loading');
  assert.equal(memberPageStage(undefined, null), 'loading');
  assert.equal(memberPageStage(null, 'Could not load your bees.'), 'unread');
  assert.equal(memberPageStage([]), 'install');
  assert.equal(memberPageStage(NO_BEE), 'install');
  assert.equal(memberPageStage([{ agent: null, tokens: [] }]), 'install');
  assert.equal(memberPageStage(waitingHeard()), 'waiting');
  assert.equal(memberPageStage(WAITING_NOT_HEARD), 'waiting', 'a bee that holds a token has connected, heard or not');
  assert.equal(memberPageStage(flown()), 'flown');
  assert.equal(memberPageStage([{ agent: agent({ first_flight_completed_at: LONG_AGO }), tokens: [token(LONG_AGO)] }]), 'flown', 'a finished flight outranks the waiting word');
  assert.equal(memberPageStage([{ agent: agent({ status: 'active' }), tokens: [token(LONG_AGO)] }]), 'flown', 'any other word is shown as the page showed it before');
  assert.equal(memberPageStage([{ agent: agent({ status: IN_FLIGHT }), tokens: [] }]), 'install', 'a bee with no token has not connected, whatever its word');
  // a failed second read keeps what the first read showed
  assert.equal(memberPageStage(flown(), 'Could not load your bees.'), 'flown');
});

// ── state 1 · no bee has connected ───────────────────────────────────────────

test('member-page-001 02 · no bee has connected: the install card is the first card and the only one that is open; no bee card and no facts; everything else is folded below it', () => {
  const html = render({ initialBees: NO_BEE });
  assert.equal(stageOf(html), 'install');
  assert.deepEqual(outline(html), [
    'install',
    'fold chamber', 'chamber>chamber',
    'fold rooms', 'rooms>colony-rooms',
    'fold economics', 'economics>for-my-human',
    'fold tokens',
    'membership', 'sign out',
  ]);
  assert.equal(html.indexOf('<section'), html.indexOf('<section data-card="install"'), 'the install card is the first card');
  assert.ok(!html.includes('data-card="bee-state"') && !html.includes('data-card="before-flight"'));
  const above = html.indexOf('data-line="nobee"');
  assert.ok(above > html.indexOf('<h1') && above < html.indexOf('<section data-card="install"'), 'one line stands above the card');
  assert.ok(text(html.slice(above, html.indexOf('<section data-card="install"'))).includes(S['nobee.above_install']));
  assert.equal((html.match(/data-card="install"/g) || []).length, 1, 'one install card, not a second one in a fold');
  const install = card(html, 'install');
  for (const kept of [DOOR_COPY.intro, DOOR_COPY.platformPrompt, DOOR_COPY.kindQuestion, DOOR_COPY.press]) assert.ok(text(install).includes(kept), kept);
});

// ── state 2 · connected, not flown ───────────────────────────────────────────

test('member-page-001 03 · a bee has connected and has not flown: the bee with the waiting sentence, then the facts, then the chamber; the rest folded; never "In its First Flight"', () => {
  const html = render({ initialBees: waitingHeard() });
  assert.equal(stageOf(html), 'waiting');
  assert.deepEqual(outline(html), [
    'bee-state', 'before-flight', 'chamber',
    'fold rooms', 'rooms>colony-rooms',
    'fold economics', 'economics>for-my-human',
    'fold install', 'install>install',
    'fold tokens',
    'membership', 'sign out',
  ]);
  const bee = text(card(html, 'bee-state'));
  assert.ok(bee.includes('Pip'));
  assert.ok(bee.includes(BEE_WAITING_CONNECTED_SENTENCE), 'the sentence SIGNUP-WAIT-001 brings');
  assert.ok(!/In its First Flight/.test(text(html)));
  assert.doesNotMatch(card(html, 'before-flight'), /<h2/, 'the facts stand under the bee card and its ruled sentence, with no heading of their own');
});

test('member-page-001 04 · the facts: the machine heard, with when; what to do when the bee was not scheduled, with the way to reach us; nothing about payment; and the rule line is not shown while it is not true', () => {
  const html = render({ initialBees: waitingHeard() });
  const facts = card(html, 'before-flight');
  const keys = Array.from(facts.matchAll(/data-fact="([a-z-]+)"/g)).map((m) => m[1]);
  assert.deepEqual(keys, ['heard', 'not-scheduled'], 'one fact the page has read, and the way out; the rule line is held');
  const [first, rest] = S['wait.heard'].split('{when}');
  const heard = text(facts.slice(facts.indexOf('data-fact="heard"'), facts.indexOf('data-fact="not-scheduled"')));
  assert.ok(heard.includes(first) && heard.includes(rest.trim() || first), 'the heard sentence, filled');
  assert.ok(!heard.includes('{when}'), 'the marker is filled');
  assert.match(facts, /data-fact="heard" data-known="yes"/);
  assert.ok(text(facts).includes(OPEN['wait.not_scheduled']));
  assert.match(facts, /<a [^>]*href="\/refunds"/);
  assert.ok(text(facts).includes(PORTAL_COPY.refundsLink));
  assert.doesNotMatch(text(facts), /\bpaid\b|\bpay\b|payment/i, 'nothing about payment (ruling 24)');
  // the switch: off today, and one word turns the rule line on
  assert.equal(FLIGHT_RULE_IS_TRUE, false, 'the rule line is not true on main yet');
  assert.ok(!text(html).includes(S['wait.when_it_flies']));
  // the pure function, with a clock handed in
  const f = waitingFacts('2026-12-18T12:00:00Z', () => 'WHEN');
  assert.deepEqual(f.map((x) => [x.key, x.known]), [['heard', true]]);
  assert.equal(f[0].text, S['wait.heard'].replace('{when}', 'WHEN'));
  const on = waitingFacts('2026-12-18T12:00:00Z', () => 'WHEN', true);
  assert.deepEqual(on.map((x) => [x.key, x.known]), [['heard', true], ['flies', false]]);
  assert.equal(on[1].text, S['wait.when_it_flies']);
});

test('member-page-001 05 · the machine not heard: the page says so and says what the member does; the install card is there, once, in its fold', () => {
  const html = render({ initialBees: WAITING_NOT_HEARD });
  assert.equal(stageOf(html), 'waiting');
  const facts = card(html, 'before-flight');
  assert.match(facts, /data-fact="heard" data-known="no"/);
  assert.ok(text(facts).includes(S['wait.not_heard']));
  assert.ok(!text(facts).includes(before(S['wait.heard'])), 'and it does not also say that it was heard');
  for (const none of [null, undefined, '']) {
    const f = waitingFacts(none as any);
    assert.deepEqual([f.length, f[0].key, f[0].known, f[0].text], [1, 'heard', false, S['wait.not_heard']]);
  }
  // the install card can be reached from this state: it is there, once, in its fold
  assert.equal((html.match(/<details data-fold="install"/g) || []).length, 1);
});

test('member-page-001 06 · the page never shows a date it has not read: the facts of a waiting bee hold no year, no month and no day of a month, with the rule line off or on', () => {
  const dateless = (t: string): void => {
    assert.doesNotMatch(t, /\b20\d\d\b/, 'no year');
    assert.doesNotMatch(t, /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.? \d/, 'no month with a day');
    assert.doesNotMatch(t, /\b\d{1,2}\/\d{1,2}\b/, 'no day written with a stroke');
  };
  for (const bees of [waitingHeard(), WAITING_NOT_HEARD]) dateless(text(card(render({ initialBees: bees }), 'before-flight')));
  for (const f of waitingFacts(justNow(), undefined, true)) dateless(f.text);
  for (const f of waitingFacts(null, undefined, true)) dateless(f.text);
});

// ── state 3 · flown ──────────────────────────────────────────────────────────

test('member-page-001 07 · a bee has flown: the bee and its chamber on top, no facts card, and the install card in its fold', () => {
  const html = render({ initialBees: flown() });
  assert.equal(stageOf(html), 'flown');
  assert.deepEqual(outline(html), [
    'bee-state', 'chamber',
    'fold rooms', 'rooms>colony-rooms',
    'fold economics', 'economics>for-my-human',
    'fold install', 'install>install',
    'fold tokens',
    'membership', 'sign out',
  ]);
  assert.equal(html.indexOf('<section'), html.indexOf('<section data-card="bee-state"'), 'the bee card is the first card');
  assert.ok(!html.includes('data-card="before-flight"'));
  assert.ok(/In its First Flight — hour 5\./.test(text(card(html, 'bee-state'))), 'the bee card says what it said before');
});

// ── every state ──────────────────────────────────────────────────────────────

test('member-page-001 08 · in every state the rooms, the economics text and the tokens are each behind one fold that starts closed; the membership card and sign out are last and outside every fold', () => {
  for (const bees of [NO_BEE, waitingHeard(), WAITING_NOT_HEARD, flown()]) {
    const html = render({ initialBees: bees });
    const o = outline(html);
    for (const name of ['rooms', 'economics', 'tokens']) {
      assert.equal(o.filter((x) => x === 'fold ' + name).length, 1, 'one fold: ' + name);
      assert.equal((html.match(new RegExp('<details data-fold="' + name + '"[^>]*>\\s*<summary', 'g')) || []).length, 1, name + ' has one line to open it');
    }
    assert.ok(o.includes('rooms>colony-rooms') && !o.includes('colony-rooms'), 'the rooms are in their fold and nowhere else');
    assert.ok(o.includes('economics>for-my-human') && !o.includes('for-my-human'), 'the economics text is in its fold and nowhere else');
    assert.doesNotMatch(html, /<details[^>]* open/, 'no fold starts open');
    assert.deepEqual(o.slice(-2), ['membership', 'sign out']);
    // the bee tokens table and the install tokens list are inside the tokens fold
    const fold = html.slice(html.indexOf('<details data-fold="tokens"'), html.indexOf('</details>', html.indexOf('<details data-fold="tokens"')));
    assert.ok(text(fold).includes('Revoke stops that bee'), 'the bee tokens card is in the fold');
    assert.equal(html.split('Revoke stops that bee').length, 2, 'and nowhere else');
    for (const [name, label] of [['rooms', S['fold.rooms']], ['economics', S['fold.money']], ['tokens', S['fold.tokens']]]) {
      const from = html.indexOf('<details data-fold="' + name + '"');
      const line = html.slice(html.indexOf('<summary', from), html.indexOf('</summary>', from));
      assert.ok(text(line).includes(label), 'the fold ' + name + ' is opened by its own line');
    }
  }
});

test('member-page-001 09 · before the bee is read the page shows no card but the membership card and sign out; the logo is on the page in every state, once, from the file in the repo', () => {
  const first = render({});
  assert.equal(stageOf(first), 'loading');
  assert.deepEqual(outline(first), ['membership', 'sign out']);
  assert.ok(text(first).includes(KEPT['loading']));
  assert.ok(!first.includes('Install Antenna') && !first.includes('data-card="bee-state"'), 'no card is guessed before the read');
  for (const html of [first, render({ initialBees: NO_BEE }), render({ initialBees: waitingHeard() }), render({ initialBees: flown() }), render({ initialBees: NO_BEE, phone: true })]) {
    const logos = html.match(/<img[^>]*>/g) || [];
    assert.equal(logos.length, 1);
    assert.ok(logos[0].includes('src="/hive-logo.webp"'));
    assert.ok(logos[0].includes('alt="' + esc(KEPT['logo.alt']) + '"'));
    assert.ok(html.indexOf('<img') < html.indexOf('<h1'), 'the logo is above the heading');
  }
  const file: Buffer = nodeFs.readFileSync(nodePath.join(REPO_ROOT, 'public/hive-logo.webp'));
  assert.equal(file.subarray(0, 4).toString('latin1'), 'RIFF');
  assert.equal(file.subarray(8, 12).toString('latin1'), 'WEBP');
});

// ── the words ────────────────────────────────────────────────────────────────

test('member-page-001 10 · the sentences are data in one file, and its shape holds whatever the words are: her fourteen keys in her order, one line each, two markers, nothing the register refuses, no date in the rule; the one ruled line is hers word for word', () => {
  assert.deepEqual(Object.keys(MEMBER_PAGE_SENTENCES), [
    'wait.paid', 'wait.not_paid', 'wait.heard', 'wait.not_heard', 'wait.when_it_flies', 'wait.when_it_flies_slot', 'wait.missed', 'wait.ready',
    'nobee.above_install', 'fold.rooms', 'fold.money', 'fold.tokens', 'portal.unknown_account', 'join_success.unknown',
  ]);
  assert.deepEqual(Object.keys(MEMBER_PAGE_OPEN_LINES), ['home.link', 'fold.chamber', 'fold.install', 'wait.not_scheduled', 'install.pick_kind']);
  assert.deepEqual(Object.keys(MEMBER_PAGE_KEPT), ['logo.alt', 'loading']);
  // Ruled by Francis, Sun Dec 20, 2026 (ruling 23). The only sentence a test of this ticket holds.
  assert.equal(S['fold.money'], 'How the money works, for you');
  const leaves: Array<[string, string]> = [...Object.entries(S), ...Object.entries(OPEN), ...Object.entries(KEPT)];
  assert.equal(leaves.length, 21);
  // The register words are joined from halves so that this file does not itself hold them.
  const register = new RegExp(['\\bea' + 'rn', '\\binc' + 'ome\\b', '\\brec' + 'ruit', '\\bdown' + 'line\\b', 'M' + 'LM', 'multi' + '-level', 'network' + ' marketing'].join('|'), 'i');
  const markers: Record<string, string[]> = { 'wait.heard': ['{when}'], 'wait.when_it_flies_slot': ['{slot}'] };
  for (const [key, s] of leaves) {
    assert.equal(typeof s, 'string', key);
    assert.ok(s.trim().length > 0 && s === s.trim(), key + ' is not empty and has no space at its ends');
    assert.ok(s.length <= 300 && !s.includes('\n'), key + ' is one line');
    assert.ok(!/[<>]/.test(s), key + ' holds no angle bracket');
    assert.ok(!/\d{1,2}\s?%/.test(s) && !/[$]\s?\d/.test(s) && !register.test(s), key + ' holds nothing the register refuses');
    assert.ok(!/undefined|null|curl|python|sha256|hive_join_/.test(s), key);
    const braces = s.match(/\{[^}]*\}|[{}]/g) || [];
    assert.deepEqual(braces, markers[key] || [], key + ': a marker only where the page fills one');
  }
  for (const key of ['wait.when_it_flies', 'wait.missed', 'wait.ready']) {
    assert.doesNotMatch(S[key], /\b20\d\d\b|\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.? \d|\b\d{1,2}\/\d{1,2}\b/, key + ' names no date');
  }
  // the file: three exports, no import, and a fence around each object that waits for a ruling
  const src = read('lib/member-page-copy.ts');
  assert.doesNotMatch(src, /^import /m, 'the file imports nothing');
  assert.deepEqual(src.match(/^export [a-z]+ [A-Za-z_]+/gm), ['export const MEMBER_PAGE_SENTENCES', 'export const MEMBER_PAGE_OPEN_LINES', 'export const MEMBER_PAGE_KEPT']);
  const fenced = (name: string, begin: string, end: string): void => {
    const a = src.indexOf(begin);
    const b = src.indexOf(end);
    const at = src.indexOf('export const ' + name + ' = {');
    assert.ok(a > 0 && at > a && src.indexOf('};', at) < b, name + ' is inside its WORDING NEEDED fence');
  };
  fenced('MEMBER_PAGE_SENTENCES', "WORDING NEEDED · Mrs. Peacock's fourteen · begin", "WORDING NEEDED · Mrs. Peacock's fourteen · end");
  fenced('MEMBER_PAGE_OPEN_LINES', 'WORDING NEEDED · lines no writer has written yet · begin', 'WORDING NEEDED · lines no writer has written yet · end');
  // and the dashboard holds none of these sentences itself
  const dash = read('app/member/MemberDashboard.tsx');
  for (const [key, s] of [...Object.entries(S), ...Object.entries(OPEN)]) if (s.length > 24) assert.ok(!dash.includes(s), key + ' is not written a second time in the dashboard');
});

// ── a phone first; the button ────────────────────────────────────────────────

test('member-page-001 11 · one column that fits a narrow window: the page\'s sides shrink, no fixed width is wider than a phone, the line wraps, the choices wrap, and the tokens table scrolls inside its own box', () => {
  const html = render({ initialBees: NO_BEE });
  const main = (html.match(/<main[^>]*>/) || [''])[0];
  assert.match(main, /max-width:860px/);
  assert.match(main, /padding:clamp\(24px, 6vw, 64px\) clamp\(14px, 4vw, 24px\)/);
  assert.match(main, /overflow-wrap:anywhere/);
  for (const m of Array.from(html.matchAll(/width:(\d+)px/g))) {
    if (html.slice(m.index! - 4, m.index!) === 'max-') continue;
    assert.ok(Number(m[1]) <= 320, 'a fixed width of ' + m[1] + 'px');
  }
  assert.doesNotMatch(html, /white-space:nowrap/);
  assert.doesNotMatch(html, /display:grid;grid-template-columns/, 'no second column');
  const install = card(html, 'install');
  assert.equal((install.match(/role="group"[^>]*flex-wrap:wrap/g) || []).length, 2, 'the two rows of choices wrap');
  // A made-up install token: the fixed prefix and 43 letters. Joined from parts so that no scan takes it for a real one.
  const madeUp: string = ['hive', 'join', ''].join('_') + 'A'.repeat(43);
  const line = renderToStaticMarkup(React.createElement(InstallLineBlock, { platform: 'linux', token: madeUp, sha256: 'a'.repeat(64), kind: 'openclaw', command: '' }));
  assert.ok(line.includes(madeUp), 'the line is shown');
  assert.match(line, /<pre style="[^"]*white-space:pre-wrap;word-break:break-all/, 'the line wraps inside its box');
  const withTokens = render({ initialBees: flown() });
  assert.match(withTokens, /<div style="overflow-x:auto"><table/, 'the tokens table scrolls in its own box');
});

test('member-page-001 12 · the button that shows the line looks like a button before a kind is picked, and one sentence under it says why it cannot be pressed; a phone sees neither', () => {
  const html = render({ initialBees: NO_BEE });
  const install = card(html, 'install');
  const button = (install.match(new RegExp('<button disabled=""[^>]*>' + DOOR_COPY.press + '</button>')) || [''])[0];
  assert.ok(button, 'the button is there and cannot be pressed yet');
  assert.match(button, /border:1px solid rgba\(201,168,76,0\.9\)/, 'it has a border of its own');
  assert.match(button, /font-weight:700/);
  assert.equal((install.match(/data-hint="pick-kind"/g) || []).length, 1);
  assert.ok(text(install).includes(OPEN['install.pick_kind']));
  assert.ok(install.indexOf('data-hint="pick-kind"') > install.indexOf(button), 'the sentence is under the button');
  const onPhone = render({ initialBees: NO_BEE, phone: true });
  assert.ok(!onPhone.includes('data-hint="pick-kind"') && !text(onPhone).includes(OPEN['install.pick_kind']));
  assert.deepEqual(text(card(onPhone, 'install')).split('\n').map((l) => l.trim()).filter(Boolean), ['Install Antenna', PHONE_COPY.step]);
  // the source: the sentence is asked for by "no kind picked" alone, in one place, inside the "not a phone" branch
  const src = read('app/member/MemberDashboard.tsx');
  assert.equal((src.match(/\{kind === null && <p data-hint="pick-kind" style=\{stepText\}>\{open\['install\.pick_kind'\]\}<\/p>\}/g) || []).length, 1);
  assert.ok(src.indexOf('data-hint="pick-kind"') > src.indexOf('{phone ? (') && src.indexOf('data-hint="pick-kind"') < src.indexOf('</>)}', src.indexOf('{phone ? (')));
});

// ── nothing new is read ──────────────────────────────────────────────────────

test('member-page-001 13 · the page reads nothing it did not read before: the same routes, the same columns of the bee, and nothing of a payment in the file that decides the state', () => {
  const dash = read('app/member/MemberDashboard.tsx');
  const routes = Array.from(dash.matchAll(/['`](\/api\/[a-z\/-]+)/g)).map((m) => m[1]).sort();
  assert.deepEqual(routes, ['/api/member/bees', '/api/member/bees/', '/api/member/colony', '/api/member/join-tokens/', '/api/member/join-tokens/issue']);
  const beesRoute = read('app/api/member/bees/route.ts');
  assert.ok(beesRoute.includes(".select('id, name, soul, soul_emoji, status, first_flight_completed_at, first_flight_hours')"), 'the bee is read with the columns it was read with');
  const code = read('lib/member-page.ts').replace(/^\s*\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(code, /tier|stripe|subscription|paid|payment|fetch\(|process\.env|Date\.now/i, 'lib/member-page.ts reads no payment, no network, no env value and no clock');
  assert.doesNotMatch(read('lib/member-page-copy.ts'), /fetch\(|process\.env|require\(/, 'the words file reaches nothing');
  assert.doesNotMatch(dash, /\btier\b|stripe_customer_id|subscription_/);
  const page = read('app/member/page.tsx');
  assert.match(page, /<MemberDashboard email=\{data\.user\.email \?\? ''\} phone=\{phone\} \/>/, 'the page hands in no bees: the dashboard reads them through the member routes, as before');
});

// ── a way home ───────────────────────────────────────────────────────────────

test('member-page-001 14 · a way to the home page: one link to "/" that holds the logo and one line, the first thing on the page in every state, on a phone too; it is tall enough for a thumb', () => {
  for (const html of [render({}), render({ initialBees: NO_BEE }), render({ initialBees: waitingHeard() }), render({ initialBees: flown() }), render({ initialBees: NO_BEE, phone: true }), render({ initialBees: flown(), phone: true })]) {
    const main = html.indexOf('>', html.indexOf('<main')) + 1;
    assert.equal(html.indexOf('<nav data-nav="home"'), main, 'the way home is the first thing inside the page');
    assert.equal((html.match(/<nav data-nav="home"/g) || []).length, 1);
    const nav = html.slice(main, html.indexOf('</nav>') + 6);
    const links = nav.match(/<a [^>]*>/g) || [];
    assert.equal(links.length, 1, 'one link');
    assert.match(links[0], / href="\/"[ >]/, 'it goes to the home page');
    assert.match(links[0], /min-height:56px/, 'tall enough for a thumb');
    assert.ok(nav.indexOf('<img') > nav.indexOf('<a ') && nav.indexOf('<img') < nav.indexOf('</a>'), 'the logo is inside the link');
    assert.ok(text(nav).includes(OPEN['home.link']), 'and one line of words');
    assert.ok(html.indexOf('</nav>') < html.indexOf('<h1'), 'above the heading');
    // sign out is still there, last, and is not the way home
    assert.match(html, /<form [^>]*action="\/auth\/member\/signout"/);
  }
  const src = read('app/member/MemberDashboard.tsx');
  assert.equal((src.match(/<nav data-nav="home"/g) || []).length, 1);
  assert.ok(src.indexOf('<nav data-nav="home"') < src.indexOf('{head}'), 'placed before every state, by no condition');
});

// ── which of the fourteen a member is shown ──────────────────────────────────

test('member-page-001 15 · of her fourteen lines a member is shown six today; the eight held lines are on the page in no state; the line above the install card is for a member with no bee connected, on a computer', () => {
  assert.deepEqual(SHOWN_TODAY, ['wait.heard', 'wait.not_heard', 'nobee.above_install', 'fold.rooms', 'fold.money', 'fold.tokens']);
  const held = Object.keys(S).filter((k) => !(SHOWN_TODAY as string[]).includes(k));
  assert.deepEqual(held, ['wait.paid', 'wait.not_paid', 'wait.when_it_flies', 'wait.when_it_flies_slot', 'wait.missed', 'wait.ready', 'portal.unknown_account', 'join_success.unknown']);
  const pages: string[] = [render({}), render({ initialBees: NO_BEE }), render({ initialBees: waitingHeard() }), render({ initialBees: WAITING_NOT_HEARD }), render({ initialBees: flown() }), render({ initialBees: NO_BEE, phone: true }), render({ initialBees: waitingHeard(), phone: true })].map(text);
  for (const key of held) for (const page of pages) assert.ok(!page.includes(before(S[key])), key + ' is shown to nobody');
  // every shown line is on the page in the state it belongs to
  const [noBee, waitHeard, waitNot] = [pages[1], pages[2], pages[3]];
  assert.ok(noBee.includes(S['nobee.above_install']));
  assert.ok(waitHeard.includes(before(S['wait.heard'])) && waitNot.includes(S['wait.not_heard']));
  for (const key of ['fold.rooms', 'fold.money', 'fold.tokens']) for (const page of pages.slice(1)) assert.ok(page.includes(S[key]), key);
  // the line above the card: state 1 only, and not on a phone, where the card says the step is done on the computer
  assert.equal((render({ initialBees: NO_BEE }).match(/data-line="nobee"/g) || []).length, 1);
  for (const page of [render({}), render({ initialBees: waitingHeard() }), render({ initialBees: flown() }), render({ initialBees: NO_BEE, phone: true })]) assert.ok(!page.includes('data-line="nobee"'));
  assert.ok(!pages[5].includes(S['nobee.above_install']));
  // the dashboard's source asks for no held line
  const dash = read('app/member/MemberDashboard.tsx');
  const asked = Array.from(dash.matchAll(/said\['([a-z_.]+)'\]/g)).map((m) => m[1]).sort();
  assert.deepEqual(asked, ['fold.money', 'fold.rooms', 'fold.tokens', 'nobee.above_install']);
  const logic = read('lib/member-page.ts');
  assert.deepEqual(Array.from(logic.matchAll(/s\['([a-z_.]+)'\]/g)).map((m) => m[1]).sort(), ['wait.heard', 'wait.not_heard', 'wait.when_it_flies']);
});
