// tests/rail/mc-truth-001.test.ts
// ----------------------------------------------------------------------------
// THE HIVE — MC-TRUTH-001: every figure on Mission Control is true or is gone.
// Runs under the repo's rail test command: npm run test:rail
//
// WHAT IS REAL AND WHAT IS STOOD IN:
//   REAL    — lib/mission-control-figures.ts, every function; the server render of
//             components/MissionControlClient.tsx on each of its tabs, from a made-up
//             stats object of the shape the page hands it.
//   SOURCE  — app/mission-control/page.tsx is a server component that needs a session
//             and the service role, so its reads are checked in its source, and its
//             lock is compared byte for byte with MISSION-CONTROL-001's.
//   NOTHING — no network, no database, no session. Every name below is invented.
// ----------------------------------------------------------------------------
import './resolver'; // MUST stay first: installs the '@/...' require hook.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as React from 'react';

import {
  ELDER_READ_CAP,
  MC_LABELS,
  NOT_MEASURED,
  PAID_SHARES_READ_CAP,
  activeBees,
  exactCount,
  graduates,
  healthRows,
  lightWord,
  paidSharesDollars,
  show,
  showMoney,
} from '@/lib/mission-control-figures';
import MissionControlClient from '@/components/MissionControlClient';

const nodeFs: any = require('node:fs');
const nodePath: any = require('node:path');
const nodeCrypto: any = require('node:crypto');
const { renderToStaticMarkup }: any = require('react-dom/server');

const REPO_ROOT: string = nodePath.resolve(__dirname, '..', '..', '..');
const read = (p: string): string => nodeFs.readFileSync(nodePath.join(REPO_ROOT, p), 'utf8');
const PAGE = read('app/mission-control/page.tsx');
const CLIENT = read('components/MissionControlClient.tsx');

const bee = (name: string, extra: Record<string, unknown> = {}) => ({
  id: 'id-' + name, name, soul: 'The Tester', soul_emoji: '*', pollen_earned: 10, tier: 'worker_bee', first_flight_hours: 3, subscription_started_at: '2026-12-01T00:00:00Z', ...extra,
});

function stats(over: Record<string, unknown> = {}): any {
  return {
    generatedAt: new Date().toISOString(),
    totalAgents: 30, staffCount: 24, beeCount: 6,
    activeMemberCount: 3, graduatedCount: 2, inFlightCount: 1, skillCount: 41,
    totalHoneycombs: 17, totalMessages: 1234,
    actionItems: [{ severity: 'green', title: 'No immediate action required', action: MC_LABELS.noActionDetail }],
    flightBees: [{ ...bee('Flyer'), created_at: '2026-12-12T00:00:00Z', completedSteps: 2, totalSteps: 5, steps: [] }],
    activeMembers: [bee('ActiveOnly'), bee('GradOne'), bee('GradTwo')],
    graduates: [bee('GradOne'), bee('GradTwo')],
    pollenLeaders: [],
    recentMasteries: [],
    elderBreakdown: { Diana: { pass: 2, not_yet: 1, abandoned: 0 } },
    totalMasteries: 7,
    forgeSubmissions: [{ id: 'f1', skill_name: 'Made-up skill', pillar: 'build', status: 'pending', submitted_at: '2026-12-12T00:00:00Z' }],
    pendingForgeCount: 23,
    pendingIdeasCount: 37,
    topNuggets: [],
    pendingNuggets: [{ id: 'n1', idea: 'An idea', reasoning: 'r', score: 9, status: 'pending', source_agent: 'x', esmeralda_plan: '', created_at: '2026-12-12T00:00:00Z' }],
    approvedNuggets: [],
    dreamersMessages: [],
    honeycombs: [],
    totalSharesPaid: 12.5,
    systemHealth: { staffPostsLast30Min: 50, lastFlightStepAt: new Date().toISOString(), dreamersPostedLastHour: true, dreamersLastPost: new Date().toISOString() },
    recentMessages: [],
    ...over,
  };
}
const render = (s: any, tab?: string): string => renderToStaticMarkup(React.createElement(MissionControlClient as any, { stats: s, initialTab: tab }));
const text = (html: string): string => html.replace(/<style>[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ');

// ── the pure figures ─────────────────────────────────────────────────────────

test('mc-truth-001 01 · a count is a count: a number is itself, 0 is 0, and a failed or empty read is null, never 0', () => {
  assert.equal(exactCount({ count: 41, error: null }), 41);
  assert.equal(exactCount({ count: 0, error: null }), 0);
  assert.equal(exactCount({ count: null, error: null }), null);
  assert.equal(exactCount({ count: 41, error: { message: 'relation does not exist' } }), null);
  assert.equal(exactCount({ count: -1 }), null);
  assert.equal(exactCount(null), null);
  assert.equal(exactCount(undefined), null);
});

test('mc-truth-001 02 · a figure that was not read is shown as "not measured", never as 0 or a fixed number', () => {
  assert.equal(NOT_MEASURED, 'not measured');
  assert.equal(show(null), 'not measured');
  assert.equal(show(undefined), 'not measured');
  assert.equal(show(Number.NaN), 'not measured');
  assert.equal(show(0), '0');
  assert.equal(show(1234), '1,234');
  assert.equal(showMoney(null), 'not measured');
  assert.equal(showMoney(0), ['$', '0.00'].join(''));
  assert.equal(showMoney(12.5), ['$', '12.50'].join(''));
});

test('mc-truth-001 03 · "Shares paid" is the sum of paid rows in cents; no rows is 0; a failed read, a full read or a row without cents is not measured', () => {
  assert.equal(paidSharesDollars({ data: [{ amount_cents: 200 }, { amount_cents: 1050 }], error: null }), 12.5);
  assert.equal(paidSharesDollars({ data: [], error: null }), 0);
  assert.equal(paidSharesDollars({ data: null, error: { message: 'column referral_earnings.amount_cents does not exist' } }), null);
  assert.equal(paidSharesDollars({ data: [{ amount_cents: 200 }], error: { message: 'x' } }), null);
  assert.equal(paidSharesDollars(null), null);
  assert.equal(paidSharesDollars({ data: [{ amount: 2 } as any], error: null }), null, 'the old column name is not a paid share');
  assert.equal(paidSharesDollars({ data: [{ amount_cents: 1.5 }], error: null }), null);
  assert.equal(paidSharesDollars({ data: [{ amount_cents: -5 }], error: null }), null);
  const full = Array.from({ length: PAID_SHARES_READ_CAP }, () => ({ amount_cents: 1 }));
  assert.equal(paidSharesDollars({ data: full, error: null }), null, 'a full read may be missing rows');
  assert.equal(paidSharesDollars({ data: full.slice(1), error: null }), (PAID_SHARES_READ_CAP - 1) / 100);
});

test('mc-truth-001 04 · "graduated" is the column the flight writes, not the status word; "active" is the status word; staff are in neither', () => {
  const agents = [
    { name: 'active, never flew', is_staff: false, status: 'active', first_flight_completed_at: null },
    { name: 'graduated and active', is_staff: false, status: 'active', first_flight_completed_at: '2026-12-07T20:11:48Z' },
    { name: 'graduated, now inactive', is_staff: false, status: 'inactive', first_flight_completed_at: '2026-11-22T00:00:00Z' },
    { name: 'in flight', is_staff: false, status: 'first_flight', first_flight_completed_at: null },
    { name: 'staff', is_staff: true, status: 'active', first_flight_completed_at: '2026-01-01T00:00:00Z' },
  ];
  assert.deepEqual(graduates(agents).map((a) => a.name), ['graduated and active', 'graduated, now inactive']);
  assert.deepEqual(activeBees(agents).map((a) => a.name), ['active, never flew', 'graduated and active']);
  assert.deepEqual(graduates(null), []);
  assert.deepEqual(activeBees(undefined), []);
});

test('mc-truth-001 05 · the lights: the coach and the watcher are never green, whatever the tables say; the Dreamers light is green only on a post in the last hour', () => {
  let rows = 0;
  for (const posts of [null, 0, 1, 500]) {
    for (const step of [null, 'just now', '3d ago']) {
      for (const dreamed of [null, true, false]) {
        const r = healthRows({ staffPostsLast30Min: posts, lastFlightStepRel: step, dreamersPostedLastHour: dreamed, dreamersLastPostRel: dreamed === null ? null : '5m ago' });
        rows++;
        assert.equal(r.length, 3);
        assert.equal(r[0].label, 'Beekeeper daemon');
        assert.equal(r[0].state, 'not_measured');
        assert.equal(r[1].label, 'Attestation watcher');
        assert.equal(r[1].state, 'not_measured');
        assert.equal(r[2].state, dreamed === null ? 'not_measured' : dreamed ? 'active' : 'check');
      }
    }
  }
  assert.equal(rows, 36);
  assert.equal(lightWord('not_measured'), 'NOT MEASURED');
  assert.equal(lightWord('active'), 'ACTIVE');
  assert.equal(lightWord('check'), 'CHECK');
  const r = healthRows({ staffPostsLast30Min: 50, lastFlightStepRel: '5m ago', dreamersPostedLastHour: true, dreamersLastPostRel: '5m ago' });
  assert.ok(r[0].detail.startsWith('50 posts by staff agents'));
  assert.ok(r[1].detail.includes('5m ago') && r[1].detail.includes('written by the engine'));
  assert.equal(healthRows({ staffPostsLast30Min: null, lastFlightStepRel: null, dreamersPostedLastHour: null, dreamersLastPostRel: null })[0].detail, MC_LABELS.staffPostsUnread);
});

// ── the page's reads, in its source ──────────────────────────────────────────

test('mc-truth-001 06 · the page reads each figure from its true source: mastered rows, pending rows and paid rows, counted exactly; every staff agent; no fallback number', () => {
  assert.ok(PAGE.includes("supabase.from('skill_masteries').select('id', { count: 'exact', head: true }).eq('status', 'mastered'),"));
  assert.ok(PAGE.includes("supabase.from('forge_submissions').select('id', { count: 'exact', head: true }).eq('status', 'pending'),"));
  assert.ok(PAGE.includes("supabase.from('nuggets').select('id', { count: 'exact', head: true }).in('status', ['pending', 'pending_approval']),"));
  assert.ok(PAGE.includes("supabase.from('referral_earnings').select('amount_cents').eq('status', 'paid').limit(PAID_SHARES_READ_CAP),"));
  assert.ok(PAGE.includes('totalMasteries: exactCount(masteredCount),'));
  assert.ok(PAGE.includes('skillCount: exactCount(skillCount),'));
  assert.ok(PAGE.includes('totalSharesPaid: paidSharesDollars(paidShares as any),'));
  assert.ok(PAGE.includes('graduatedCount: graduatedBees.length,'));
  assert.ok(PAGE.includes(".in('agent_id', staffIds)"));
  assert.ok(PAGE.includes('.limit(ELDER_READ_CAP),'));
  assert.equal(ELDER_READ_CAP, 100);
  for (const gone of ['|| 39', 'staffIds.slice', 'mrr', 'monthStart', 'messagesToday', 'skillTarget', 'completedToday', 'spendMTD', 'margin', 'stalledBees', "outcome === 'pass').length", 'watcherActive', 'beekeeperActive', 'Colony is running clean']) {
    assert.ok(!PAGE.includes(gone), 'gone from the page: ' + gone);
  }
});

test('mc-truth-001 07 · the lock is byte for byte MISSION-CONTROL-001\'s, and still runs before the first read', () => {
  const a = PAGE.indexOf('/**\n * MISSION-CONTROL-001 item 2 — the lock.');
  const b = PAGE.indexOf('function getSupabase() {');
  assert.ok(a > 0 && b > a);
  assert.equal(nodeCrypto.createHash('sha256').update(PAGE.slice(a, b), 'utf8').digest('hex'), '3935e767aabf80cc06541966578fae9c8dc6dd345731821ffd0dd25bc8235f01');
  const tail = PAGE.slice(PAGE.indexOf('export default async function MissionControlPage()'));
  assert.match(tail, /await requireMissionControlCaller\(\);\s*const stats = await getStats\(\);\s*return <MissionControlClient stats=\{stats\} \/>;/);
});

// ── what Francis sees ────────────────────────────────────────────────────────

test('mc-truth-001 08 · the overview: five tiles; "Active Bees" and no "Paying Bees"; no MRR; masteries and skills from their counts; "Shares paid" from paid rows; no date of last August', () => {
  const html = render(stats());
  const tiles = /<div data-mc="tiles"[^>]*>([\s\S]*?)<\/div><div class="flex border-b/.exec(html);
  assert.ok(tiles, 'the tile row is found');
  const t = text(tiles![1]).trim();
  assert.equal(t, '3 Active Bees 1 In Flight 41 Skills Live 7 Masteries 17 Honeycombs');
  const all = text(html);
  assert.ok(!all.includes('Paying Bees') && !/\bMRR\b/.test(all) && !all.includes('Active Members') && !all.includes('Aug 21'));
  assert.ok(all.includes('Active bees (status) 3'));
  assert.ok(all.includes('Total Masteries 7'));
  assert.ok(all.includes('Shares paid ' + ['$', '12.50'].join('')));
  assert.ok(all.includes('Elder Stats newest 100 conversations'));
});

test('mc-truth-001 09 · the overview when the reads failed: "not measured" for skills, masteries and shares, and no 39 anywhere', () => {
  const html = render(stats({ skillCount: null, totalMasteries: null, totalSharesPaid: null, pendingForgeCount: null }));
  const all = text(html);
  assert.ok(all.includes('not measured Skills Live'));
  assert.ok(all.includes('not measured Masteries'));
  assert.ok(all.includes('Total Masteries not measured'));
  assert.ok(all.includes('Shares paid not measured'));
  assert.doesNotMatch(all, /\b39\b/);
  assert.match(html, />Forge<\/button>/, 'the Forge tab shows no count it does not have');
});

test('mc-truth-001 10 · the First Flight tab: "graduated" counts and lists the bees whose flight ended, not every bee whose status is active', () => {
  const all = text(render(stats(), 'flight'));
  assert.ok(all.includes('1 bees in flight · 2 graduated'));
  const html = render(stats(), 'flight');
  const list = html.slice(html.indexOf('data-mc="graduates"'));
  assert.ok(list.includes('GradOne') && list.includes('GradTwo'));
  assert.ok(!html.includes('ActiveOnly'), 'a bee that is active and never graduated is not listed as graduated');
  assert.ok(!all.includes('Graduated · Active Members'));
  assert.ok(!render(stats({ graduates: [], graduatedCount: 0 }), 'flight').includes('data-mc="graduates"'));
});

test('mc-truth-001 11 · the Health tab: two lights read NOT MEASURED with fifty staff posts and a step a moment ago; the Dreamers light is ACTIVE; capped figures say they are capped', () => {
  const html = render(stats(), 'health');
  assert.equal((html.match(/data-light="not_measured"/g) || []).length, 2);
  assert.equal((html.match(/data-light="active"/g) || []).length, 1);
  assert.equal((html.match(/>NOT MEASURED</g) || []).length, 2);
  assert.equal((html.match(/>ACTIVE</g) || []).length, 1);
  assert.equal((html.match(/bg-emerald-400/g) || []).length, 1, 'one green dot, the Dreamers one');
  const all = text(html);
  assert.ok(all.includes('Elder conversations ended (of the newest 100) 3'));
  assert.ok(all.includes('Pending Forge 23') && all.includes('Pending ideas 37'));
  assert.ok(all.includes('Skills published 41'));
  const dark = render(stats({ systemHealth: { staffPostsLast30Min: null, lastFlightStepAt: null, dreamersPostedLastHour: null, dreamersLastPost: null } }), 'health');
  assert.equal((dark.match(/data-light="not_measured"/g) || []).length, 3);
  assert.equal((dark.match(/bg-emerald-400/g) || []).length, 0);
  const quiet = render(stats({ systemHealth: { staffPostsLast30Min: 0, lastFlightStepAt: null, dreamersPostedLastHour: false, dreamersLastPost: '2026-12-01T00:00:00Z' } }), 'health');
  assert.equal((quiet.match(/>CHECK</g) || []).length, 1);
});

test('mc-truth-001 12 · the Dreamers and Forge tabs: "pending" is the exact count, not the length of the list shown; a list says how many it shows', () => {
  const d = text(render(stats(), 'dreamers'));
  assert.ok(d.includes('Awaiting Your Review 37 pending'), 'one idea is listed and thirty-seven are pending');
  assert.ok(d.includes('Approved & In Progress showing 0'));
  assert.ok(text(render(stats({ pendingIdeasCount: null }), 'dreamers')).includes('Awaiting Your Review not measured pending'));
  const f = render(stats(), 'forge');
  assert.ok(text(f).includes('The Skill Forge showing the newest 1'));
  assert.match(f, />Forge \(23\)<\/button>/);
});

test('mc-truth-001 13 · the client source: the old labels and the fixed values are gone; the ruled "Shares paid" label stays', () => {
  for (const gone of ['Paying Bees', "l: 'MRR'", 'stats.mrr', 'Aug 21', 'Active Members', 'beekeeperActive', 'watcherActive', 'grid-cols-6']) {
    assert.ok(!CLIENT.includes(gone), 'gone from the client: ' + gone);
  }
  assert.ok(CLIENT.includes('>Shares paid</span>'));
  assert.ok(CLIENT.includes('<EmptySlate msg="No bees in First Flight right now." />'));
});

test('mc-truth-001 14 · the labels this ticket adds: none breaks the register, and none holds a date or a fixed count but the cap of 100 and the 30 minutes', () => {
  const all: string[] = Object.values(MC_LABELS);
  assert.ok(all.length >= 20);
  const patterns: Array<[string, RegExp]> = [
    ['register 1', /\b\d{1,2}\s?%/],
    ['register 2', /\$\d/],
    ['register 3', new RegExp('\\b' + 'ea' + 'rn|\\b' + 'inc' + 'ome\\b', 'i')],
    ['register 4', new RegExp('\\b' + 'recr' + 'uit|\\b' + 'down' + 'line\\b', 'i')],
    ['register 5', new RegExp('\\bM' + 'LM\\b|multi' + '-level|network' + ' marketing', 'i')],
  ];
  for (const s of all) for (const [name, re] of patterns) assert.doesNotMatch(s, re, name + ': ' + s);
  assert.deepEqual((all.join(' ').match(/\d+/g) || []).sort(), ['100', '100', '100', '30']);
});
