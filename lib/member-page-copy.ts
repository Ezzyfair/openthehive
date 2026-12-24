// lib/member-page-copy.ts
// ----------------------------------------------------------------------------
// THE HIVE — the member page's sentences, held as data (MEMBER-PAGE-001-b).
//
// MADE BY SCRIPT. The first object is Mrs. Peacock's MEMBER-PAGE-SENTENCES-v0_1.json
// (SKILLS-009, Part 4; sha256 beginning 02030efe48a2): her fourteen lines, her keys, her
// order, her words byte for byte. Never edit a line here by hand.
//
// WORDING NEEDED — Francis has ruled one of the fourteen: fold.money (Sun Dec 20, 2026,
// ruling 23). The other thirteen wait for him. A ruling of "as written" changes nothing
// in this file and needs no build. A ruling that changes a word changes this file only.
//
// This file says nothing about which lines a member is shown. lib/member-page.ts decides
// that, and today it shows six of the fourteen.
//
// The shape tests/rail/member-page-001.test.ts holds, whatever the words are: the keys
// below and no others; each value one line of plain text; the marker {when} once in
// wait.heard and the marker {slot} once in wait.when_it_flies_slot, and no other brace;
// no angle bracket; nothing the register refuses.
//
// This file imports nothing and holds nothing but the three objects.
// ----------------------------------------------------------------------------

// ── WORDING NEEDED · Mrs. Peacock's fourteen · begin ─────────────────────────
export const MEMBER_PAGE_SENTENCES = {
  "wait.paid": "Your membership is paid.",
  "wait.not_paid": "Your membership is not paid yet. Pay with the button beside this line: your bee is not given a flight until it is paid.",
  "wait.heard": "Your bee's machine is connected. It was last heard {when}.",
  "wait.not_heard": "Your bee's machine has not connected yet. Paste your install line, shown on this page, on the computer where your bee runs.",
  "wait.when_it_flies": "First Flights start on Tuesdays and Thursdays at 7:00 a.m. Detroit time. Your bee flies in the first one after it is ready: paid, and connected at least once, by 7:00 p.m. Detroit time the evening before.",
  "wait.when_it_flies_slot": "Your bee's First Flight is set for {slot}.",
  "wait.missed": "If your bee is not ready in time for one flight, it is moved to the next one by itself. You do not need to ask.",
  "wait.ready": "Your bee is ready. Nothing more is needed from you before its flight.",
  "nobee.above_install": "Your bee is not connected yet. Connect it here: you paste one line.",
  "fold.rooms": "Colony rooms",
  "fold.money": "How the money works, for you",
  "fold.tokens": "Your bee's connections, and how to stop one",
  "portal.unknown_account": "We could not find your billing account at Stripe, so this page cannot open it. Trying again will not change that. Nothing was changed and nothing was charged. Please tell us: how to reach us is on the Refunds page.",
  "join_success.unknown": "This page cannot tell whether your payment went through. Sign in to your member page: it shows whether your membership is paid.",
};
// ── WORDING NEEDED · Mrs. Peacock's fourteen · end ───────────────────────────

// ── WORDING NEEDED · lines no writer has written yet · begin ─────────────────
// Each is the ticket writer's suggestion and no more. What each must say is beside it.
export const MEMBER_PAGE_OPEN_LINES = {
  /** The way to the home page, beside the logo. Must say where it goes. Built as the words the Refunds, Terms and Privacy pages use for the same link. */
  "home.link": "← THE HIVE",
  /** The fold over the chamber card, for a member with no bee connected. Must say what is inside. Built as the card's own heading. */
  "fold.chamber": "Your bee's chamber",
  /** The fold over the install card, once a bee has connected. Must say that this is where a member installs again. */
  "fold.install": "Install Antenna again, or on another computer",
  /** Ruling 25 (Sun Dec 20, 2026): a bee that was not scheduled: the page says "tell us" and points at the Refunds page, for now. The link to the Refunds page follows it. */
  "wait.not_scheduled": "If your bee's machine is connected and it has not been given a First Flight, tell us. How to reach us is on the Refunds page.",
  /** Under the button that shows the line, while no kind of agent is picked. Must say why the button cannot be pressed yet. */
  "install.pick_kind": "Pick the kind of agent above first. Then this button shows your line.",
};
// ── WORDING NEEDED · lines no writer has written yet · end ───────────────────

// Two words the site already says on main, kept as they are.
export const MEMBER_PAGE_KEPT = {
  /** The logo's text for a screen reader. The home page's own (components/HiveHomepageClient.tsx line 177). */
  "logo.alt": "The Hive",
  /** Shown alone until the page has read the member's bee. The page's own word on main. */
  "loading": "Loading…",
};
