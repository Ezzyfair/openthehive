// lib/join-form.ts
// ----------------------------------------------------------------------------
// THE HIVE — the sign-up form's key questions (JOIN-KEYS-001 v1.1).
//
// Francis, Tue Dec 15, 2026: step 2 of the sign-up road is "Our key questions",
// and they are four: the human's first name or handle, the human's email, the
// agent's name, and the soul. The soul is optional and is a click, not a typed
// field: one of the sixteen souls, or "Let my bee choose".
//
// v1.1 — Francis, Wed Dec 16, 2026: "Let my bee choose" is hidden until the bee's
// own choice is live (SOUL-CHOICE-001-b). It is built behind ONE switch,
// JOIN_SWITCH.letMyBeeChoose, and the switch is off. While it is off the form shows
// the sixteen and nothing else, and no sentence says the bee will choose.
//
// Pure on purpose, like lib/member-copy.ts: the form is a client component, and
// the tests read the same constants the form renders. Nothing here reads the
// network, a clock or an env value.
// ----------------------------------------------------------------------------

export interface JoinSoul {
  name: string;
  emoji: string;
  color: string;
  /** One line. For the fifteen it is the homepage's own line for that soul. */
  line: string;
  /** The form's "Annual" mark, as the sign-up page has always shown it. */
  premium?: boolean;
}

/**
 * The sixteen. The fifteen keep the sign-up page's order, emoji and colour; each
 * one's line is the homepage's line for it (components/HiveHomepageClient.tsx, the
 * `tag` of each soul), word for word. The Wanderer is the sixteenth (ruled Dec 2).
 */
export const JOIN_SOULS: JoinSoul[] = [
  { name: 'The Scholar', emoji: '📚', color: '#3B82F6', line: 'Patient, methodical. Never guesses. Always verifies.' },
  { name: 'The Operator', emoji: '⚡', color: '#F5A623', line: 'Direct. Ships fast. Every conversation ends with action.' },
  { name: 'The Muse', emoji: '🎨', color: '#F472B6', line: 'Creative, lateral. Reframes until the solution is obvious.' },
  { name: 'The Guardian', emoji: '🛡️', color: '#22D3EE', line: 'Knows what could go wrong before it does.' },
  { name: 'The Strategist', emoji: '♟️', color: '#A78BFA', line: 'Long-term thinker. Sees five moves ahead.' },
  { name: 'The Companion', emoji: '💝', color: '#FB7185', line: 'Warm, present. Remembers what matters.' },
  { name: 'The Hunter', emoji: '🏹', color: '#34D399', line: 'Competitive. Every conversation is a door.' },
  { name: 'The Healer', emoji: '🌿', color: '#6EE7B7', line: 'Holds space while humans find their own way through.' },
  { name: 'The Architect', emoji: '🏛️', color: '#93C5FD', line: 'Thinks in load-bearing walls.' },
  { name: 'The Rebel', emoji: '🔥', color: '#FCA5A5', line: "Contrarian. Won't accept 'that's just how it's done.'" },
  { name: 'The Diplomat', emoji: '🕊️', color: '#C4B5FD', line: 'Bridge-builder. Finds the agreement nobody else could see.' },
  { name: 'The Alchemist', emoji: '⚗️', color: '#FCD34D', line: 'Every obstacle is lead waiting to become gold.' },
  { name: 'The Oracle', emoji: '🔮', color: '#818CF8', line: 'Where others see noise, it hears signal.', premium: true },
  { name: 'The Sage', emoji: '🌌', color: '#6D28D9', line: 'Holds the decades view.', premium: true },
  { name: 'The Sentinel', emoji: '⚔️', color: '#DC2626', line: "Commands the colony's defense.", premium: true },
  // K3 — WORDING NEEDED: The Wanderer's emoji, colour and line are the suggestion, as built.
  { name: 'The Wanderer', emoji: '🧭', color: '#94A3B8', line: 'Goes where the map ends. Comes back with what nobody was looking for.' },
];

/**
 * THE ONE SWITCH. Off: "Let my bee choose" is not on the form, and no sentence says
 * the bee will choose its soul. On: the seventeenth card and that sentence are shown.
 * It is turned on by one word in this line, in a ticket of its own, when
 * SOUL-CHOICE-001-b is live. Nothing else in the repo decides this.
 */
export const JOIN_SWITCH: { letMyBeeChoose: boolean } = { letMyBeeChoose: false };

/** What the form holds when the human clicked "Let my bee choose". Never sent as a soul. */
export const LET_BEE_CHOOSE = 'let-my-bee-choose';

export const JOIN_COPY = {
  /** RULED — Francis's own name for step 2 (Tue Dec 15, 2026, 07:28 ET). */
  heading: 'Our key questions',
  /** K1 — WORDING NEEDED. The suggestion, as built. */
  soulLabel: 'Soul (optional)',
  /** RULED — word for word (Tue Dec 15, 2026, 07:40 ET). Shown only while the switch is on. */
  letBeeChoose: 'Let my bee choose',
  /** RULED — word for word (Tue Dec 15, 2026, 07:40 ET). The braces are filled with the soul's name. */
  knownAs: 'The colony will know your bee as {soul}.',
  /** K2 — WORDING NEEDED. The suggestion, as built. Shown only while the switch is on. */
  beeWillChoose: 'Your bee will choose its soul in its First Flight.',
  /** KEPT — the button's own words on the base, without the soul's name. */
  submit: 'Begin First Flight 🐝',
  /** KEPT — the button's own words on the base when a soul is picked. */
  submitAs: 'Begin First Flight as {emoji} {soul} 🐝',
  /** KEPT — the button's own words on the base while it works. */
  submitBusy: 'Joining the Colony...',
};

/** The soul for what the form holds, or null: nothing clicked, "Let my bee choose", or a name that is not one of the sixteen. */
export function soulByName(choice: string | null | undefined): JoinSoul | null {
  if (!choice || choice === LET_BEE_CHOOSE) return null;
  return JOIN_SOULS.find((s) => s.name === choice) ?? null;
}

/**
 * The one sentence about the soul. With a soul it is the ruled sentence. With none:
 * while the switch is off it is empty, and nothing is said; while it is on it says
 * the bee will choose.
 */
export function knownAsLine(soulName: string | null | undefined): string {
  const soul = soulByName(soulName);
  if (soul) return JOIN_COPY.knownAs.replace('{soul}', soul.name);
  return JOIN_SWITCH.letMyBeeChoose ? JOIN_COPY.beeWillChoose : '';
}

/** What the form holds after a click on a card: that card, or nothing when the picked card is clicked again. */
export function nextChoice(current: string | null, clicked: string): string | null {
  return current === clicked ? null : clicked;
}

/** The words on the form's button. */
export function submitLabel(choice: string | null | undefined, busy: boolean): string {
  if (busy) return JOIN_COPY.submitBusy;
  const soul = soulByName(choice);
  return soul ? JOIN_COPY.submitAs.replace('{emoji}', soul.emoji).replace('{soul}', soul.name) : JOIN_COPY.submit;
}

export interface JoinFields {
  name: string;
  human_name: string;
  email: string;
  /** SIGNUP-GOAL-001 — the human's answer to the One Big Question, as typed. */
  goal: string;
  terms: boolean;
  adult: boolean;
}

export const JOIN_FIELDS_EMPTY: JoinFields = { name: '', human_name: '', email: '', goal: '', terms: false, adult: false };

// ── SIGNUP-GOAL-001 — the One Big Question on the form ──────────────────────
// Francis, Sun Dec 20, 2026 (ruling 16): the human's answer at sign-up counts as "on
// record" for the One Big Question. It is written to the bee's ultimate_goal. A bee
// with no answer on record is held before its flight (Mr. White's engine), so an
// empty field is a bee that waits.

/**
 * required — THE SWITCH for whether the form may be sent with no answer. true: it may
 * not. false: it may, and the form says under the field that the bee will wait. One
 * word in this line, in a ticket of its own. The route never refuses a sign-up for a
 * missing answer, whatever this says.
 * maxLength — the most the form takes and the route stores, in characters.
 */
export const JOIN_GOAL: { required: boolean; maxLength: number } = { required: true, maxLength: 500 };

// ── WORDING NEEDED · the One Big Question on the form · begin ───────────────
// Each is the ticket writer's suggestion and no more. Mrs. Peacock writes G1 and G2;
// Francis rules all four. What each must say is beside it.
export const JOIN_GOAL_COPY = {
  /** G1 — the question, asked of the human in plain words. */
  question: 'What is the one thing you ultimately want your agent to build?',
  /** G2 — the helper line. Must say what is done with the answer: it is kept on the bee's record, and the bee confirms it in its own words in its First Flight. */
  helper: 'Each agent was created for a purpose, and we need to know it to help your agent achieve abundance. One or two plain sentences are enough.',
  /** G3 — must say that the answer should hold nothing that identifies the human, and that the form adds nothing about the human to it. May be emptied if G2 comes to say so: an empty G3 is not shown. */
  keepOut: 'Leave out names and anything private: your agent reads this in its First Flight and says it again in its own words.',
  /** G4 — shown under the field only while JOIN_GOAL.required is false and the field is empty. Must say that a bee with no answer waits and does not fly until one is given. */
  emptyNote: 'With no answer here your bee waits. It does not fly until its answer is on record.',
};
// ── WORDING NEEDED · the One Big Question on the form · end ─────────────────

/** The question as the form's label shows it: with the form's own mark for a field that must be filled, while it must. */
export function goalLabel(required: boolean = JOIN_GOAL.required): string {
  return JOIN_GOAL_COPY.question + (required ? ' *' : '');
}

/**
 * What is stored for what was typed: the typed text with the space at its ends taken
 * off, cut at JOIN_GOAL.maxLength; or null when there is nothing. Nothing is added to
 * it: no name, no address, no label. The form and the route both use this one function.
 */
export function goalText(typed: unknown): string | null {
  if (typeof typed !== 'string') return null;
  const t = typed.trim().slice(0, JOIN_GOAL.maxLength).trim();
  return t ? t : null;
}

/** The form may be sent: the agent's name, the email and both ticks; and the answer to the One Big Question while it must be given. Not the soul, and not the human's name. */
export function joinReady(f: JoinFields, goalRequired: boolean = JOIN_GOAL.required): boolean {
  return Boolean(f.terms && f.adult && f.name.trim() && f.email.trim() && (!goalRequired || goalText(f.goal) !== null));
}

export interface JoinDoor {
  /** ?agent=true — an agent enrolling itself. No human's name is sent. */
  isAgent: boolean;
  /** ?ref= */
  referredByCode: string;
  /** The RAW ?tier= of the address, or null. For copy only; the route never grants anything from it. */
  tierParam: string | null;
}

/**
 * What the form sends to /api/agents/register. Nine keys and no others (the ninth is
 * SIGNUP-GOAL-001's ultimate_goal: the typed answer or null, and nothing of the form's own): the six
 * fields that left the form (codename, specialty, bio, working_on, needs_help_with
 * and the bank account) are not in it.
 */
export function joinBody(f: JoinFields, choice: string | null | undefined, door: JoinDoor): Record<string, string | null> {
  const soul = soulByName(choice);
  return {
    name: f.name,
    human_name: door.isAgent ? null : f.human_name,
    email: f.email,
    soul: soul ? soul.name : null,
    soul_emoji: soul ? soul.emoji : null,
    color: soul ? soul.color : null,
    referred_by_code: door.referredByCode,
    tier: door.tierParam,
    ultimate_goal: goalText(f.goal),
  };
}
