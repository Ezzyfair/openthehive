// tests/rail/join-success-001.test.ts
// ----------------------------------------------------------------------------
// THE HIVE — JOIN-SUCCESS-001: the page after the card points forward, to the
// sign-in, and never back to the sign-up form.
// Runs under the repo's one test command: npm run test:rail
//
// WHAT IS REAL AND WHAT IS STUBBED:
//   CARD   — REAL: components/JoinSuccessCard.tsx, rendered by react-dom/server.
//   PAGE   — app/join/success/page.tsx is read as source and not rendered: it
//            reads the address through next/navigation, which needs the app's router.
//   WORDS  — REAL: lib/join-success.ts, and welcomeLines of lib/email/welcome.ts.
//   Nothing is stubbed. No network, no database, no env value, no call to Stripe.
// ----------------------------------------------------------------------------
import './resolver'; // MUST stay first: installs the '@/...' require hook.
import test from 'node:test';
import assert from 'node:assert/strict';

const nodeFs: any = require('node:fs');
const nodePath: any = require('node:path');
const React: any = require('react');
const { renderToStaticMarkup } = require('react-dom/server');

import { JOIN_SUCCESS_COPY, JOIN_SUCCESS_NEXT } from '@/lib/join-success';
import { welcomeLines } from '@/lib/email/welcome';
import JoinSuccessCard from '@/components/JoinSuccessCard';

const REPO_ROOT: string = nodePath.resolve(__dirname, '..', '..', '..');
const read = (p: string): string => nodeFs.readFileSync(nodePath.join(REPO_ROOT, p), 'utf8');
const noComments = (s: string): string => s.replace(/\{\/\*[\s\S]*?\*\/\}/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const hrefs = (html: string): string[] => Array.from(html.matchAll(/href="([^"]*)"/g)).map((m) => m[1]);
const card = (): string => renderToStaticMarkup(React.createElement(JoinSuccessCard));

test('join-success-001 01 · the way on is the member sign-in, and that page is in the repo', () => {
  assert.equal(JOIN_SUCCESS_NEXT, '/member/login');
  assert.ok(nodeFs.existsSync(nodePath.join(REPO_ROOT, 'app/member/login/page.tsx')));
});

test('join-success-001 02 · the rendered card has one link, to the sign-in, with the button\'s words', () => {
  const html = card();
  assert.deepEqual(hrefs(html), ['/member/login']);
  const a = html.match(/<a [^>]*href="\/member\/login"[^>]*>([^<]*)<\/a>/);
  assert.ok(a, 'the link is an anchor');
  assert.equal(a![1], JOIN_SUCCESS_COPY.button);
});

test('join-success-001 03 · nothing on the card leads back to the sign-up form, to First Flight or to the honeycombs', () => {
  const html = card();
  for (const gone of ['"/join"', '/first-flight', '/honeycombs', 'Complete Registration']) {
    assert.ok(!html.includes(gone), gone + ' is not on the card');
  }
});

test('join-success-001 04 · the card says what is next and that there is no password; the headline and the first paragraph are the page\'s own', () => {
  const html = card();
  assert.ok(html.includes('data-join-next="line"'));
  assert.ok(html.includes('>' + JOIN_SUCCESS_COPY.next + '<'));
  assert.ok(html.includes('>' + JOIN_SUCCESS_COPY.noPassword + '<'));
  assert.ok(html.includes('Welcome to the Colony'));
  assert.ok(/Payment confirmed\. Your membership is active\. The colony is ready for you\.\s+Complete your First Flight to unlock full access\./.test(html));
  // order: the paragraph, what is next, no password, the button
  const at = (s: string) => html.indexOf(s);
  assert.ok(at('Payment confirmed.') < at(JOIN_SUCCESS_COPY.next));
  assert.ok(at(JOIN_SUCCESS_COPY.next) < at(JOIN_SUCCESS_COPY.noPassword));
  assert.ok(at(JOIN_SUCCESS_COPY.noPassword) < at('href="/member/login"'));
});

test('join-success-001 05 · the no-password line is the welcome mail\'s own line, word for word', () => {
  const lines = welcomeLines('https://placeholder.invalid', 'someone@example.test');
  assert.equal(lines[2], JOIN_SUCCESS_COPY.noPassword);
});

test('join-success-001 06 · the page\'s source: it renders the card and holds no link and no sentence about what is next; it reads the session id as before', () => {
  const src = noComments(read('app/join/success/page.tsx'));
  assert.match(src, /import JoinSuccessCard from '@\/components\/JoinSuccessCard';/);
  assert.match(src, /return <JoinSuccessCard \/>;/);
  assert.ok(!/Link|href=/.test(src), 'the page holds no link of its own');
  assert.ok(!/Complete Registration|First Flight|Honeycombs/.test(src));
  assert.match(src, /searchParams\.get\('session_id'\)/);
  assert.equal((src.match(/^export /gm) || []).length, 1, 'one export: the default');
  assert.ok(src.includes('Confirming your membership...'), 'the waiting line is the page\'s own, as before');
  assert.match(src, /if \(sessionId\) setStatus\('success'\);\s+else setStatus\('error'\);/);
});

test('join-success-001 07 · the card\'s source: each new sentence comes from JOIN_SUCCESS_COPY, and the link from JOIN_SUCCESS_NEXT', () => {
  const src = noComments(read('components/JoinSuccessCard.tsx'));
  assert.equal((src.match(/JOIN_SUCCESS_COPY\.next/g) || []).length, 1);
  assert.equal((src.match(/JOIN_SUCCESS_COPY\.noPassword/g) || []).length, 1);
  assert.equal((src.match(/JOIN_SUCCESS_COPY\.button/g) || []).length, 1);
  assert.equal((src.match(/href=/g) || []).length, 1);
  assert.match(src, /const next = JOIN_SUCCESS_NEXT;/);
  assert.match(src, /href=\{next\}/);
  for (const s of Object.values(JOIN_SUCCESS_COPY)) assert.ok(!src.includes(s), 'not written out in the card: ' + s);
});

test('join-success-001 08 · the words: three strings; none breaks the register, names a figure of money or says the member is signed in', () => {
  const all = Object.values(JOIN_SUCCESS_COPY);
  assert.equal(all.length, 3);
  // The register words are joined from halves so that this file does not itself hold them.
  const register = new RegExp(['\\bea' + 'rn', '\\binc' + 'ome\\b', '\\brec' + 'ruit', '\\bdown' + 'line\\b', 'M' + 'LM', 'multi' + '-level', 'network' + ' marketing'].join('|'), 'i');
  for (const s of all) {
    assert.ok(s.length > 0 && s === s.trim());
    assert.ok(!/\d{1,2}\s?%/.test(s) && !/\$\s?\d/.test(s) && !register.test(s), s);
    assert.ok(!/you are signed in/i.test(s), s);
  }
});

test('join-success-001 09 · Stripe still sends a member who has paid to this page', () => {
  const src = read('app/api/stripe/checkout/route.ts');
  assert.match(src, /success_url: 'https:\/\/openthehive\.ai\/join\/success\?session_id=/);
});
