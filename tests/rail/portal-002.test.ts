// tests/rail/portal-002.test.ts
// ----------------------------------------------------------------------------
// THE HIVE — PORTAL-002: a member can manage or cancel, from the member page.
// Runs under the repo's rail test command: npm run test:rail
//
// WHAT IS REAL AND WHAT IS STOOD IN:
//   REAL    — lib/member-portal.ts (portalOutcome, requestPortal, PORTAL_COPY);
//             lib/rail/portal.ts openMemberPortal(), the whole handler the route
//             calls, driven end to end through requestPortal by a stand-in fetch
//             that hands the request to the real handler; the server render of
//             app/member/MemberDashboard.tsx.
//   STOOD IN — the handler's three dependencies (the session, the members row,
//             the Stripe factory), as tests/rail/stripe-portal-001.test.ts does.
//   SOURCE  — the route file and the handler file are read from the repo and
//             compared with what STRIPE-PORTAL-001 left: this ticket changes neither.
// No network, no database, no Stripe. Every id below is an obvious fake.
// ----------------------------------------------------------------------------
import './resolver'; // MUST stay first: installs the '@/...' require hook.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as React from 'react';

import { BeeError } from '@/lib/antenna/errors';
import { openMemberPortal, PORTAL_RETURN_URL, type PortalDeps } from '@/lib/rail/portal';
import { PORTAL_COPY, PORTAL_ROUTE, portalOutcome, requestPortal } from '@/lib/member-portal';
import MemberDashboard from '@/app/member/MemberDashboard';

const nodeFs: any = require('node:fs');
const nodePath: any = require('node:path');
const nodeCrypto: any = require('node:crypto');
const { renderToStaticMarkup }: any = require('react-dom/server');

const REPO_ROOT: string = nodePath.resolve(__dirname, '..', '..', '..');
const read = (p: string): string => nodeFs.readFileSync(nodePath.join(REPO_ROOT, p), 'utf8');
const sha = (s: string): string => nodeCrypto.createHash('sha256').update(s, 'utf8').digest('hex');

const FAKE_URL = 'https://billing.example.test/session/fake_1';

/** A fetch that hands the page's request to the REAL handler, with its three dependencies stood in. */
function fetchThroughHandler(deps: Partial<PortalDeps> & { calls?: any[] }) {
  const seen: Array<{ url: string; init: any }> = [];
  const stripeCalls: any[] = [];
  const full: PortalDeps = {
    session: deps.session ?? (async () => ({ member_id: 'm_fake_1' })),
    memberRow: deps.memberRow ?? (async () => ({ stripe_customer_id: 'cus_fake_1' })),
    stripe:
      deps.stripe ??
      (() => ({
        billingPortal: {
          sessions: {
            create: async (params: any) => {
              stripeCalls.push(params);
              return { url: FAKE_URL };
            },
          },
        },
      })),
  };
  const fetchImpl = async (url: string, init: any) => {
    seen.push({ url, init });
    const res: any = await openMemberPortal(full);
    return { status: res.status as number, json: () => res.json() as Promise<unknown> };
  };
  return { fetchImpl, seen, stripeCalls };
}

// ── the request the page makes ───────────────────────────────────────────────

test('portal-002 01 · the page asks with a POST to /api/stripe/portal and sends nothing else: no body, no id, no header', async () => {
  const h = fetchThroughHandler({});
  await requestPortal(h.fetchImpl);
  assert.equal(h.seen.length, 1);
  assert.equal(h.seen[0].url, '/api/stripe/portal');
  assert.equal(PORTAL_ROUTE, '/api/stripe/portal');
  assert.deepEqual(Object.keys(h.seen[0].init).sort(), ['cache', 'method']);
  assert.equal(h.seen[0].init.method, 'POST');
});

// ── the four answers, through the real handler ───────────────────────────────

test('portal-002 02 · a member with a billing account: the page is told to go to the url Stripe gave, and Stripe was asked once for that member\'s own customer', async () => {
  const h = fetchThroughHandler({});
  const out = await requestPortal(h.fetchImpl);
  assert.deepEqual(out, { kind: 'go', url: FAKE_URL });
  assert.deepEqual(h.stripeCalls, [{ customer: 'cus_fake_1', return_url: PORTAL_RETURN_URL }]);
});

test('portal-002 03 · a member with no billing account (409): the plain sentence, and Stripe is never built', async () => {
  let built = 0;
  const h = fetchThroughHandler({ memberRow: async () => ({ stripe_customer_id: null }), stripe: () => { built++; throw new Error('must not be built'); } });
  const out = await requestPortal(h.fetchImpl);
  assert.deepEqual(out, { kind: 'sentence', reason: 'no_billing_account', text: PORTAL_COPY.noBillingAccount });
  assert.equal(built, 0);
});

test('portal-002 04 · Stripe refuses (500): the plain sentence, and not one word of what Stripe said', async () => {
  const secretish = 'No such customer: cus_fake_1; request req_fake_9';
  const h = fetchThroughHandler({ stripe: () => ({ billingPortal: { sessions: { create: async () => { throw new Error(secretish); } } } }) });
  const out = await requestPortal(h.fetchImpl);
  assert.deepEqual(out, { kind: 'sentence', reason: 'failed', text: PORTAL_COPY.failed });
  assert.ok(!JSON.stringify(out).includes('cus_fake_1') && !JSON.stringify(out).includes('req_fake_9'));
});

test('portal-002 05 · a members read that fails (500) and a member row that is gone (403): the same plain sentence', async () => {
  const a = await requestPortal(fetchThroughHandler({ memberRow: async () => { throw new Error('members read failed: timeout'); } }).fetchImpl);
  const b = await requestPortal(fetchThroughHandler({ memberRow: async () => null }).fetchImpl);
  assert.deepEqual(a, { kind: 'sentence', reason: 'failed', text: PORTAL_COPY.failed });
  assert.deepEqual(b, a);
});

test('portal-002 06 · not signed in (401): the page is sent to sign in, as its other calls are, and no sentence is shown', async () => {
  const h = fetchThroughHandler({ session: async () => { throw new BeeError(401, 'not_signed_in', 'sign in at /member/login'); } });
  assert.deepEqual(await requestPortal(h.fetchImpl), { kind: 'signin' });
});

// ── answers the handler does not give today, and failures of the request itself ─

test('portal-002 07 · the request itself fails, or the answer is not JSON: the plain sentence, never a throw', async () => {
  const thrown = await requestPortal(async () => { throw new TypeError('fetch failed'); });
  const notJson = await requestPortal(async () => ({ status: 500, json: async () => { throw new SyntaxError('Unexpected token <'); } }));
  const gateway = await requestPortal(async () => ({ status: 504, json: async () => ({}) }));
  for (const out of [thrown, notJson, gateway]) assert.deepEqual(out, { kind: 'sentence', reason: 'failed', text: PORTAL_COPY.failed });
});

test('portal-002 08 · a 200 is followed only when it carries an https url; the route\'s own message is never what a member reads', () => {
  assert.deepEqual(portalOutcome(200, { url: FAKE_URL }), { kind: 'go', url: FAKE_URL });
  for (const bad of [{}, null, { url: '' }, { url: 42 }, { url: 'http://billing.example.test/x' }, { url: 'javascript:alert(1)' }, { url: '/member' }, { url: 'https://a b' }]) {
    assert.equal(portalOutcome(200, bad).kind, 'sentence', JSON.stringify(bad));
  }
  const routeMessages = ['this membership has no billing account', 'billing portal could not be opened', 'member lookup failed', 'this account is not linked to a Hive membership'];
  const shown = [
    portalOutcome(409, { error: 'no_billing_account', message: routeMessages[0] }),
    portalOutcome(500, { error: 'internal_error', message: routeMessages[1] }),
    portalOutcome(500, { error: 'internal_error', message: routeMessages[2] }),
    portalOutcome(403, { error: 'not_a_member', message: routeMessages[3] }),
    portalOutcome(409, { error: 'something_else', message: 'x' }),
    portalOutcome(429, {}),
  ];
  for (const o of shown) {
    assert.equal(o.kind, 'sentence');
    for (const m of routeMessages) assert.ok(!JSON.stringify(o).includes(m));
  }
  assert.equal((shown[0] as any).reason, 'no_billing_account');
  assert.equal((shown[4] as any).reason, 'failed', 'a 409 of another kind is not called a missing billing account');
});

// ── the page ─────────────────────────────────────────────────────────────────

// MEMBER-PAGE-001 moved this pin: the install card is no longer on the page before the bee is read, so the card's place below it
// is checked for a member whose bee has not connected. The membership card is still below the install card and above sign out.
const MP_NO_BEE: any[] = [{ agent: { id: 'a-1', name: 'Pip', soul: null, soul_emoji: null, status: 'awaiting_flight' }, tokens: [], install_tokens: [] }];
test('portal-002 09 · the member page offers it: one card, one button with the wording, the line beside it, after the bee tokens and before sign out; no sentence of failure before a press', () => {
  const html: string = renderToStaticMarkup(React.createElement(MemberDashboard, { email: 'member@example.test', initialBees: MP_NO_BEE }));
  const card = html.indexOf('data-card="membership"');
  assert.ok(card >= 0);
  assert.equal((html.match(/data-card="membership"/g) || []).length, 1);
  assert.equal((html.match(/data-action="open-portal"/g) || []).length, 1);
  assert.match(html, new RegExp('<button data-action="open-portal"[^>]*>' + PORTAL_COPY.button + '</button>'));
  assert.ok(html.includes(PORTAL_COPY.heading));
  assert.ok(html.includes(PORTAL_COPY.beside.replace("'", '&#x27;')));
  assert.ok(html.indexOf('data-card="install"') >= 0 && card > html.indexOf('data-card="install"'), 'below the install card');
  assert.ok(card < html.indexOf('action="/auth/member/signout"'), 'above sign out');
  assert.ok(!html.includes('data-portal-note'));
  assert.ok(!html.includes(PORTAL_COPY.failed) && !html.includes(PORTAL_COPY.noBillingAccount));
  // DOOR-001-a's card, which this ticket stands on, is still first rendered as it was.
  assert.ok(html.includes('Install Antenna') && !html.includes('--join'));
});

test('portal-002 10 · the page source: the press goes through requestPortal, follows only its outcome, and shows only its sentence', () => {
  const src = read('app/member/MemberDashboard.tsx');
  assert.match(src, /const outcome = await requestPortal\(\(url, init\) => fetch\(url, init\)\);/);
  assert.match(src, /if \(outcome\.kind === 'go'\) \{\s*window\.location\.href = outcome\.url;/);
  assert.match(src, /if \(outcome\.kind === 'signin'\) \{\s*window\.location\.href = '\/member\/login';/);
  assert.match(src, /setPortalNote\(outcome\.text\);/);
  assert.equal(src.split('/api/stripe/portal').length, 2, 'the route is named once in the page, in a comment; the call is in lib/member-portal.ts');
  assert.doesNotMatch(src, /stripe_customer_id|customerId|billingPortal/);
});

// ── nothing about the route's own guard changes ──────────────────────────────

test('portal-002 11 · the route and its handler are byte for byte what STRIPE-PORTAL-001 left at 86c3968', () => {
  assert.equal(sha(read('app/api/stripe/portal/route.ts')), '0029025fd8d7cbe246dc8bdc34b7bd2b4de44667f6ae593a37e9500b12b53579');
  assert.equal(sha(read('lib/rail/portal.ts')), '7bd1d5a0c6d1c27be6bab6b6fc74afa2ec53a805c6a2c3464b784db8241ddd7b');
  const lib = read('lib/member-portal.ts');
  assert.doesNotMatch(lib, /^import /m, 'the page-side file imports nothing');
  assert.doesNotMatch(lib, /process\.env|node:|stripe_customer_id/);
});

// ── the words ────────────────────────────────────────────────────────────────

test('portal-002 12 · the words: none breaks the register, none names a figure, and the two failure sentences say that nothing was charged or that there is nothing to cancel', () => {
  const all: string[] = Object.values(PORTAL_COPY);
  assert.equal(all.length, 7);
  const patterns: Array<[string, RegExp]> = [
    ['register 1', /\b\d{1,2}\s?%/],
    ['register 2', /\$\d/],
    ['register 3', new RegExp('\\b' + 'ea' + 'rn|\\b' + 'inc' + 'ome\\b', 'i')],
    ['register 4', new RegExp('\\b' + 'recr' + 'uit|\\b' + 'down' + 'line\\b', 'i')],
    ['register 5', new RegExp('\\bM' + 'LM\\b|multi' + '-level|network' + ' marketing', 'i')],
  ];
  for (const s of all) for (const [name, re] of patterns) assert.doesNotMatch(s, re, name + ': ' + s);
  assert.doesNotMatch(all.join(' '), /\d/, 'no figure in any of them');
  assert.doesNotMatch(all.join(' '), /@/, 'no address in any of them');
  assert.match(PORTAL_COPY.failed, /[Nn]othing was changed and nothing was charged/);
  assert.match(PORTAL_COPY.noBillingAccount, /nothing to manage or cancel/);
});
