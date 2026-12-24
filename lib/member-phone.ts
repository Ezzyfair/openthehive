// lib/member-phone.ts
// ----------------------------------------------------------------------------
// THE HIVE — step 4 on a phone (DOOR-PHONE-001).
//
// Francis, Wed Dec 16, 2026: on a phone, step 4 shows no command and says to open
// the page on the computer where the agent runs. The command is for a command
// prompt on that computer; a phone has none, and a command shown on a phone is a
// one-time token spent for nothing.
//
// Pure on purpose, like lib/member-install.ts: no network, no clock, no env value.
// The member page hands in what the browser said about itself; the tests hand in
// the same kind of text.
// ----------------------------------------------------------------------------

/** The words a member reads at step 4 on a phone. Both ruled by Francis, Thu Dec 17, 2026 (ruling 11: P1 and P2 taken as suggested). */
export const PHONE_COPY = {
  /** P1 — ruled Thu Dec 17, 2026. */
  step: 'This step is done on the computer your agent runs on. Open openthehive.ai/member on that computer, sign in with the same email address, and your command will be waiting there.',
  /** P2 — ruled Thu Dec 17, 2026. The first sentence of DOOR-001-a's W12, without the part that points at a line. */
  noBeeYet: 'No bee has connected yet.',
};

// A phone by its browser's own name. A tablet is not a phone: an iPad and an
// Android tablet (which says "Android" without "Mobile") are left out on purpose.
const PHONE_NAME = /iPhone|iPod|Windows Phone|IEMobile|BlackBerry|BB10|Opera Mini|Android.*Mobile/i;

/**
 * True when the browser says it is a phone: either its "mobile" hint is the text
 * ?1 (the Sec-CH-UA-Mobile header), or its name is a phone's. Anything missing or
 * unknown is NOT a phone, so the command is shown: a member on a computer must
 * never lose the command to a wrong guess.
 */
export function isPhone(userAgent: string | null | undefined, mobileHint?: string | null): boolean {
  if (typeof mobileHint === 'string' && mobileHint.trim() === '?1') return true;
  if (typeof userAgent !== 'string') return false;
  return PHONE_NAME.test(userAgent);
}
