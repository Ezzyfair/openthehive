// tests/rail/door-phone-001.test.ts
// ----------------------------------------------------------------------------
// THE HIVE — DOOR-PHONE-001: on a phone, step 4 of the member page shows no
// command and one sentence; on a computer the install card is as it was.
// Runs under the repo's one test command: npm run test:rail
//
// WHAT IS REAL AND WHAT IS STUBBED:
//   REAL    — lib/member-phone.ts (isPhone, PHONE_COPY); the member page's server
//             function, the default export of app/member/page.tsx, called as Next
//             calls it; MemberDashboard from app/member/MemberDashboard.tsx, rendered
//             by react-dom/server; lib/supabase/server.ts beneath the page.
//   STUBBED — three modules the page reaches that only work inside a running Next
//             request or over the network: '@supabase/ssr' (the session: getUser
//             answers what a test sets), 'next/headers' (cookies and headers: what a
//             test sets) and 'next/navigation' (redirect: throws a marked error).
//             They are replaced WHOLE, at node's own module loader, before the page
//             is imported. Nothing is assigned onto a package's exports: the real
//             @supabase/ssr 0.4.1 exports getters only, and an assignment throws at
//             load (NIK-MC-AUTH-002 MED-1). The loader hook is the same kind of
//             plumbing as tests/rail/resolver.ts, and it does not depend on the shape
//             of any package.
//   SOURCE  — tests 09 and 11 read files from the repo (not dist).
// No network, no database. Every address is an invented one at example.test.
// ----------------------------------------------------------------------------
import './resolver'; // MUST stay first: installs the '@/...' require hook.
import test from 'node:test';
import assert from 'node:assert/strict';

const nodeFs: any = require('node:fs');
const nodePath: any = require('node:path');
const nodeModule: any = require('node:module');
const React: any = require('react');
const { renderToStaticMarkup } = require('react-dom/server');

process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://placeholder.invalid';
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'placeholder-not-a-key';

// ── the three stand-ins, and the loader hook that hands them out ────────────
const seen: { user: any; error: any; sent: Record<string, string>; headersAsked: number; cookiesAsked: number } = {
  user: null, error: null, sent: {}, headersAsked: 0, cookiesAsked: 0,
};
class RedirectThrown extends Error { constructor(public to: string) { super('redirect to ' + to); } }
const STAND_INS: Record<string, any> = {
  '@supabase/ssr': {
    createServerClient: () => ({ auth: { getUser: async () => ({ data: { user: seen.user }, error: seen.error }) } }),
  },
  'next/headers': {
    cookies: () => { seen.cookiesAsked += 1; return { getAll: () => [], set: () => {} }; },
    headers: () => { seen.headersAsked += 1; return { get: (name: string) => seen.sent[name.toLowerCase()] ?? null }; },
  },
  'next/navigation': {
    redirect: (to: string) => { throw new RedirectThrown(to); },
  },
};
const realLoad = nodeModule._load;
nodeModule._load = function (this: unknown, request: string, ...rest: any[]) {
  if (Object.prototype.hasOwnProperty.call(STAND_INS, request)) return STAND_INS[request];
  return realLoad.call(this, request, ...rest);
};

import MemberPage from '@/app/member/page';
import MemberDashboard from '@/app/member/MemberDashboard';
import { PHONE_COPY, isPhone } from '@/lib/member-phone';
import { DOOR_COPY } from '@/lib/member-install';

const REPO_ROOT: string = nodePath.resolve(__dirname, '..', '..', '..');
const read = (p: string): string => nodeFs.readFileSync(nodePath.join(REPO_ROOT, p), 'utf8');
const noComments = (s: string): string => s.replace(/\{\/\*[\s\S]*?\*\/\}/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const text = (html: string): string => html.replace(/<[^>]+>/g, '\n').replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"');
// MEMBER-PAGE-001 moved this pin: the install card is on the page only once the bee is read. Tests 04 and 05 render it for a member whose
// bee has not connected; test 06 for a bee that has flown, where the bee card, the chamber card and the install card are all there.
const MP_NO_BEE: any[] = [{ agent: { id: 'a-1', name: 'Pip', soul: null, soul_emoji: null, status: 'awaiting_flight' }, tokens: [], install_tokens: [] }];
const MP_FLOWN: any[] = [{ agent: { id: 'a-1', name: 'Pip', soul: null, soul_emoji: null, status: 'first_flight', first_flight_hours: 3 }, tokens: [{ bee_token_id: 't-1', token_id: 'tok-one', created_at: '2026-12-01T00:00:00Z', last_used_at: '2026-12-01T00:00:00Z', client_version: null, revoked_at: null, revoked_by: null, live: true }], install_tokens: [] }];
const render = (props: any): string => renderToStaticMarkup(React.createElement(MemberDashboard, { email: 'member@example.test', initialBees: MP_NO_BEE, ...props }));
const card = (html: string, name: string): string => {
  const a = html.indexOf('<section data-card="' + name + '"');
  assert.ok(a >= 0, 'the page has the card ' + name);
  return html.slice(a, html.indexOf('</section>', a));
};

// What browsers say about themselves. Each is a published form of that browser's name.
const PHONES: Array<[string, string]> = [
  ['an iPhone, Safari', 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'],
  ['an iPhone, Chrome', 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/126.0.6478.153 Mobile/15E148 Safari/604.1'],
  ['an Android phone, Chrome', 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36'],
  ['an Android phone, Firefox', 'Mozilla/5.0 (Android 14; Mobile; rv:127.0) Gecko/127.0 Firefox/127.0'],
  ['an Android phone, Samsung Internet', 'Mozilla/5.0 (Linux; Android 14; SAMSUNG SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/25.0 Chrome/121.0.0.0 Mobile Safari/537.36'],
  ['an iPod touch', 'Mozilla/5.0 (iPod touch; CPU iPhone OS 15_8 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/15.6 Mobile/15E148 Safari/604.1'],
];
const NOT_PHONES: Array<[string, string]> = [
  ['Windows, Chrome', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36'],
  ['a Mac, Safari', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15'],
  ['Linux, Firefox', 'Mozilla/5.0 (X11; Linux x86_64; rv:127.0) Gecko/20100101 Firefox/127.0'],
  ['an iPad that says so', 'Mozilla/5.0 (iPad; CPU OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'],
  ['an Android tablet, Chrome', 'Mozilla/5.0 (Linux; Android 14; Pixel Tablet) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36'],
  ['an Android tablet, Firefox', 'Mozilla/5.0 (Android 14; Tablet; rv:127.0) Gecko/127.0 Firefox/127.0'],
  ['curl', 'curl/8.5.0'],
];

async function openPage(opts: { user?: any; error?: any; sent?: Record<string, string> }): Promise<any> {
  seen.user = opts.user === undefined ? { email: 'member@example.test' } : opts.user;
  seen.error = opts.error ?? null;
  seen.sent = opts.sent ?? {};
  seen.headersAsked = 0; seen.cookiesAsked = 0;
  return (MemberPage as any)();
}

test('door-phone-001 01 · a phone is known by its browser\'s name: iPhone, Android phone, iPod touch, in Safari, Chrome, Firefox and Samsung Internet', () => {
  for (const [name, ua] of PHONES) assert.equal(isPhone(ua), true, name);
});

test('door-phone-001 02 · a computer is not a phone, and neither is a tablet; nothing, an empty text and an unknown name are not a phone, so the command is shown', () => {
  for (const [name, ua] of NOT_PHONES) assert.equal(isPhone(ua), false, name);
  for (const none of [null, undefined, '', '   ', 'something nobody has heard of']) assert.equal(isPhone(none as any), false, String(none));
  assert.equal(isPhone(42 as any), false);
});

test('door-phone-001 03 · the browser\'s own "mobile" hint: ?1 is a phone whatever the name; ?0, nothing or any other text leaves the name to decide', () => {
  const desktop = NOT_PHONES[0][1];
  const phone = PHONES[0][1];
  assert.equal(isPhone(desktop, '?1'), true);
  assert.equal(isPhone(null, '?1'), true);
  assert.equal(isPhone(desktop, ' ?1 '), true);
  for (const hint of ['?0', '', null, undefined, '1', 'true']) {
    assert.equal(isPhone(desktop, hint as any), false, 'a computer with the hint ' + String(hint));
    assert.equal(isPhone(phone, hint as any), true, 'a phone with the hint ' + String(hint));
  }
});

test('door-phone-001 04 · the member page on a phone: the install card is its heading and one sentence; no button, no box, no choice, no line, and nothing of a command', () => {
  const html = render({ phone: true });
  const install = card(html, 'install');
  const t = text(install).split('\n').map((l) => l.trim()).filter(Boolean);
  assert.deepEqual(t, ['Install Antenna', PHONE_COPY.step]);
  assert.equal((install.match(/<button/g) || []).length, 0, 'no button: nothing on a phone can issue a line');
  assert.equal((install.match(/<input|<textarea|<select|<pre|<code/g) || []).length, 0);
  assert.equal((install.match(/data-door="phone"/g) || []).length, 1);
  for (const gone of [DOOR_COPY.intro, DOOR_COPY.platformPrompt, DOOR_COPY.kindQuestion, DOOR_COPY.press, DOOR_COPY.heading, 'curl', 'python3', 'Invoke-WebRequest', 'hive_join_', 'antenna.py', 'sha256']) {
    assert.ok(!text(html).includes(gone), 'not on the phone page: ' + gone);
  }
});

test('door-phone-001 05 · the member page on a computer is as it was: the card\'s words, its choices and its button; the phone\'s sentence is not there; saying nothing about the device is the same as "not a phone"', () => {
  const quiet = render({});
  const no = render({ phone: false });
  assert.equal(quiet, no);
  const install = card(no, 'install');
  const t = text(install);
  for (const kept of [DOOR_COPY.intro, DOOR_COPY.platformPrompt, DOOR_COPY.kindQuestion, DOOR_COPY.press]) assert.ok(t.includes(kept), kept);
  assert.ok((install.match(/<button/g) || []).length >= 7, 'three systems, three kinds of agent and the button');
  assert.ok(!no.includes('data-door="phone"') && !text(no).includes(PHONE_COPY.step));
});

test('door-phone-001 06 · nothing else on the page changes with the device: the same cards in the same order, and outside the install card the same bytes', () => {
  const yes = render({ phone: true, initialBees: MP_FLOWN });
  const no = render({ phone: false, initialBees: MP_FLOWN });
  const cards = (html: string): string[] => Array.from(html.matchAll(/<section data-card="([^"]+)"/g)).map((m) => m[1]);
  assert.deepEqual(cards(yes), cards(no));
  assert.ok(cards(yes).includes('install') && cards(yes).includes('bee-state') && cards(yes).includes('chamber'));
  const without = (html: string): string => html.replace(card(html, 'install'), '');
  assert.equal(without(yes), without(no));
});

test('door-phone-001 07 · the real page function: a signed-in member on a phone is handed a page that knows it; on a computer, one that does not; the hint alone is enough; no word from the browser is "not a phone"', async () => {
  const onPhone = await openPage({ sent: { 'user-agent': PHONES[0][1] } });
  assert.equal(onPhone.type, MemberDashboard);
  assert.deepEqual(onPhone.props, { email: 'member@example.test', phone: true });
  assert.equal((await openPage({ sent: { 'user-agent': NOT_PHONES[0][1] } })).props.phone, false);
  assert.equal((await openPage({ sent: { 'user-agent': NOT_PHONES[0][1], 'sec-ch-ua-mobile': '?1' } })).props.phone, true);
  assert.equal((await openPage({ sent: { 'user-agent': PHONES[2][1], 'sec-ch-ua-mobile': '?0' } })).props.phone, true);
  assert.equal((await openPage({ sent: {} })).props.phone, false);
  // and the element the page returns renders the phone's card
  // MEMBER-PAGE-001 moved this pin: the element the page returns shows no card until the bee is read; with the bee handed in it renders the phone's card.
  assert.ok(renderToStaticMarkup(React.createElement(onPhone.type, { ...onPhone.props, initialBees: MP_NO_BEE })).includes('data-door="phone"'));
});

test('door-phone-001 08 · the lock is first, as before: with no session, or a session error, the page redirects to the sign-in and never asks what the browser is', async () => {
  for (const opts of [{ user: null }, { error: { message: 'stand-in error' } }, { user: null, sent: { 'user-agent': PHONES[0][1] } }]) {
    await assert.rejects(() => openPage(opts), (e: any) => e instanceof RedirectThrown && e.to === '/member/login');
    assert.equal(seen.headersAsked, 0, 'the browser\'s headers are not read for a visitor with no session');
  }
});

test('door-phone-001 09 · the dashboard\'s source: everything that can issue or show a line is inside the "not a phone" branch, and the branch is asked by the prop alone', () => {
  const src = noComments(read('app/member/MemberDashboard.tsx'));
  const open = src.indexOf('{phone ? (');
  const close = src.indexOf('</>)}', open);
  assert.ok(open > 0 && close > open);
  assert.equal(src.indexOf('{phone ? (', open + 1), -1, 'one branch');
  const cardStart = src.indexOf('<section data-card="install"');
  const cardEnd = src.indexOf('</section>', cardStart);
  assert.ok(cardStart < open && close < cardEnd, 'the branch is inside the install card');
  for (const inside of ['onClick={issue}', '<InstallLineBlock platform=', 'onClick={copyLine}', 'DOOR_COPY.kindQuestion', 'DOOR_COPY.platformPrompt', 'DOOR_COPY.intro']) {
    const at = src.indexOf(inside, cardStart);
    assert.ok(at > open && at < close, inside + ' is inside the branch');
    assert.equal(src.indexOf(inside, at + 1), -1, inside + ' is in one place');
  }
  assert.equal(src.slice(close + '</>)}'.length, cardEnd).trim(), '', 'nothing of the card comes after the branch');
  // MEMBER-PAGE-001 moved this pin: the dashboard takes one more thing, the bees a test hands in. The phone is still asked by the prop alone.
  assert.match(src, /export default function MemberDashboard\(\{ email, phone = false, initialBees = null \}: \{ email: string; phone\?: boolean; initialBees\?: BeeRow\[\] \| null \}\) \{/);
  assert.ok(!/navigator\.userAgent[^;]*phone|isPhone/.test(src), 'the dashboard does not guess the device itself');
  assert.equal((src.match(/\{phone \? PHONE_COPY\.noBeeYet : DOOR_COPY\.noBeeYet\}/g) || []).length, 1, 'on a phone "no bee yet" does not point at a line');
  assert.equal((src.match(/DOOR_COPY\.noBeeYet/g) || []).length, 1);
});

test('door-phone-001 10 · the two new sentences: no figure, no register word, nothing of a shell; the second is the first sentence of the line it stands in for', () => {
  // The register words are joined from halves so that this file does not itself hold them.
  const register = new RegExp(['\\bea' + 'rn', '\\binc' + 'ome\\b', '\\brec' + 'ruit', '\\bdown' + 'line\\b', 'M' + 'LM', 'multi' + '-level', 'network' + ' marketing'].join('|'), 'i');
  for (const s of Object.values(PHONE_COPY)) {
    assert.ok(!/\d{1,2}\s?%/.test(s) && !/\$\s?\d/.test(s) && !register.test(s), s);
    assert.ok(!/curl|python|sha256|hive_join_|undefined|null|\{|\}/.test(s), s);
    assert.ok(s.length > 0 && s.length <= 240 && !s.includes('\n'));
  }
  assert.deepEqual(Object.keys(PHONE_COPY), ['step', 'noBeeYet']);
  assert.ok(DOOR_COPY.noBeeYet.startsWith(PHONE_COPY.noBeeYet));
  assert.ok(PHONE_COPY.step.includes('computer'));
});

test('door-phone-001 11 · the page\'s source: two things are read from the browser and no others; the session is checked first; the phone is decided by lib/member-phone.ts', () => {
  const src = noComments(read('app/member/page.tsx'));
  const asked = Array.from(src.matchAll(/sent\.get\('([^']+)'\)/g)).map((m) => m[1]);
  assert.deepEqual(asked, ['user-agent', 'sec-ch-ua-mobile']);
  assert.equal((src.match(/headers\(\)/g) || []).length, 1);
  assert.ok(src.indexOf("redirect('/member/login')") < src.indexOf('headers()'));
  assert.match(src, /const phone = isPhone\(sent\.get\('user-agent'\), sent\.get\('sec-ch-ua-mobile'\)\);/);
  assert.match(src, /<MemberDashboard email=\{data\.user\.email \?\? ''\} phone=\{phone\} \/>/);
  assert.ok(!/searchParams|cookies\(/.test(src), 'the address and the cookies do not decide the device');
});
