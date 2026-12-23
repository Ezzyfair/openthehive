// lib/member-page.ts
// ----------------------------------------------------------------------------
// THE HIVE — which of its states the member page is in, which of its sentences it
// shows today, and the plain facts it shows a waiting bee's human
// (MEMBER-PAGE-001-b).
//
// Francis, Sat Dec 19, 2026 (rulings 2 and 3): the page is made simple. With no bee
// connected it shows the install card and nothing that competes with it. With a bee
// connected, the bee and its chamber are on top. Sun Dec 20, 2026 (ruling 24): a
// waiting bee's page says whether the machine was heard and nothing about payment.
//
// Pure: no network, no env value. It reads only what GET /api/member/bees already
// answers.
// ----------------------------------------------------------------------------
import { relativeTime } from './chat-view';
import { AWAITING_FLIGHT } from './flight-state';
import { MEMBER_PAGE_SENTENCES } from './member-page-copy';

/**
 * loading: the bees are not read yet · unread: the read failed · install: no bee has
 * connected · waiting: a bee has connected and has not flown · flown: a bee is in its
 * First Flight or past it.
 */
export type MemberPageStage = 'loading' | 'unread' | 'install' | 'waiting' | 'flown';

export interface StageBee {
  agent: { status?: string | null; first_flight_completed_at?: string | null } | null;
  tokens: Array<{ last_used_at: string | null }>;
}

/**
 * "Connected" is the page's own rule since DOOR-001-a: the bee holds at least one bee
 * token. "Has not flown" is SIGNUP-WAIT-001's waiting word with no finished flight.
 * Every other bee that has connected is shown as flown, as the page showed it before.
 */
export function memberPageStage(bees: StageBee[] | null | undefined, loadError?: string | null): MemberPageStage {
  if (!bees) return loadError ? 'unread' : 'loading';
  const bee = bees[0] ?? null;
  if (!bee || !bee.tokens || bee.tokens.length === 0) return 'install';
  if (bee.agent?.status === AWAITING_FLIGHT && !bee.agent.first_flight_completed_at) return 'waiting';
  return 'flown';
}

export type SentenceKey = keyof typeof MEMBER_PAGE_SENTENCES;

/**
 * The lines of the fourteen that a member is shown today. Every other line is held in
 * lib/member-page-copy.ts and shown to nobody: the page cannot yet read what the line
 * states, or the line is not yet so.
 */
export const SHOWN_TODAY: SentenceKey[] = ['wait.heard', 'wait.not_heard', 'nobee.above_install', 'fold.rooms', 'fold.money', 'fold.tokens'];

/**
 * The rule line (wait.when_it_flies) says a bee flies in the first slot after it is
 * ready. That is not so yet: no scheduler gives a bee a slot. While this is false
 * the page does not show the line. Turning it on is this one word, in a ticket of its own.
 */
export const FLIGHT_RULE_IS_TRUE = false;

/** One plain fact for a waiting bee's human. known: false = it is not so yet, or the page has not read it. */
export interface WaitingFact {
  key: 'heard' | 'flies';
  known: boolean;
  text: string;
}

/**
 * The facts, in the order shown. The machine: heard, with when; or not heard, with what
 * to do. The rule line follows only once it is true, and it never names a date.
 */
export function waitingFacts(lastContactAt: string | null | undefined, when: (iso: string) => string = relativeTime, ruleIsTrue: boolean = FLIGHT_RULE_IS_TRUE): WaitingFact[] {
  const s = MEMBER_PAGE_SENTENCES;
  const heard: WaitingFact = lastContactAt
    ? { key: 'heard', known: true, text: s['wait.heard'].replace('{when}', when(lastContactAt)) }
    : { key: 'heard', known: false, text: s['wait.not_heard'] };
  return ruleIsTrue ? [heard, { key: 'flies', known: false, text: s['wait.when_it_flies'] }] : [heard];
}
