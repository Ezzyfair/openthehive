// lib/member-install.ts
// ----------------------------------------------------------------------------
// THE HIVE — the member's install, as one pasted line (DOOR-001-a).
//
// Pure on purpose, like lib/member-copy.ts: the member page is a client component
// and must not pull in node:crypto. Nothing here reads the network, a clock or an
// env value. The tests read the same constants the page renders.
//
// The page's own rule stays: download -> verify -> run, never a download piped
// into Python. The line carries the published sha256 and stops when the file
// differs, so the machine compares the 64 characters and the member does not.
//
// What may be in the line: a download address, a public hash, a one-time install
// token (30 minutes, single use; lib/antenna/install-token.ts) and the way the
// client reaches the agent. Never the bee token.
//
// A line is NEVER built for a join in command mode with no command: that join
// leaves a client that cannot reach the agent. installArgs() returns null for it
// and buildInstallLine() returns null with it, so the page has nothing to show.
// ----------------------------------------------------------------------------

export type InstallPlatform = 'linux' | 'macos' | 'windows';

/** What the member picked on the page. null = nothing picked yet. */
export type AgentKind = 'openclaw' | 'command' | 'unknown';

export const INSTALL_PLATFORMS: InstallPlatform[] = ['linux', 'macos', 'windows'];
export const AGENT_KINDS: AgentKind[] = ['openclaw', 'command', 'unknown'];

/** Where the client is published. The same address the page has always shown. */
export const ANTENNA_DOWNLOAD_URL = 'https://openthehive.ai/antenna/antenna.py';
/** The file the line downloads to, checks and runs. */
export const ANTENNA_FILE = 'antenna.py';

/** lib/antenna/auth.ts JOIN_TOKEN_PREFIX, repeated here so this file stays client-safe. A test pins the two together. */
export const INSTALL_TOKEN_PREFIX = 'hive_join_';

/** The longest command the page will put in a line. */
export const AGENT_COMMAND_MAX = 200;

// A token is the prefix and base64url characters only, so it needs no quoting in any shell.
const TOKEN_RE = /^hive_join_[A-Za-z0-9_-]{20,}$/;
const SHA256_RE = /^[0-9a-f]{64}$/;
// The command goes inside single quotes in all three shells. These are the only
// characters let through: none of them ends a single-quoted string or starts a
// second command in bash, zsh or PowerShell.
const COMMAND_RE = /^[A-Za-z0-9 ._\/\\:=~@+,-]+$/;

export type CommandState = 'ok' | 'empty' | 'too_long' | 'bad_character' | 'starts_with_dash' | 'ends_with_backslash';

/**
 * Reads what the member typed as the command that runs the agent. Runs of spaces
 * become one space (the client splits the command on spaces). Anything outside the
 * allowed characters is refused, not repaired: the member is told and no line is built.
 */
export function checkAgentCommand(raw: string | null | undefined): { state: CommandState; command: string } {
  const command = String(raw ?? '').replace(/ +/g, ' ').trim();
  if (!command) return { state: 'empty', command: '' };
  if (command.length > AGENT_COMMAND_MAX) return { state: 'too_long', command };
  if (!COMMAND_RE.test(command)) return { state: 'bad_character', command };
  if (command.startsWith('-')) return { state: 'starts_with_dash', command };
  if (command.endsWith('\\')) return { state: 'ends_with_backslash', command };
  return { state: 'ok', command };
}

/**
 * The part of the line that says how the client reaches the agent, or null when
 * no safe line exists for the choice: nothing picked, "I do not know", or command
 * mode without a usable command.
 */
export function installArgs(kind: AgentKind | null | undefined, rawCommand?: string | null): string | null {
  if (kind === 'openclaw') return '--mode openclaw';
  if (kind === 'command') {
    const c = checkAgentCommand(rawCommand);
    if (c.state !== 'ok') return null;
    return `--mode command --invoke '${c.command}'`;
  }
  return null;
}

export interface InstallLineInput {
  platform: InstallPlatform;
  /** The one-time install token, as /api/member/join-tokens/issue answered it. */
  token: string | null | undefined;
  /** ANTENNA_SHA256 from lib/antenna/version.ts. null = not published. */
  sha256: string | null | undefined;
  kind: AgentKind | null | undefined;
  command?: string | null;
}

/**
 * The whole line for one system, or null when any part is missing or unsafe.
 * Download, then the sha256 check, then the run; each step runs only if the one
 * before it succeeded.
 */
export function buildInstallLine(input: InstallLineInput): string | null {
  const token = String(input.token ?? '');
  const sha256 = String(input.sha256 ?? '');
  if (!TOKEN_RE.test(token)) return null;
  if (!SHA256_RE.test(sha256)) return null;
  const args = installArgs(input.kind, input.command);
  if (!args) return null;

  if (input.platform === 'linux') {
    return `curl -fsSL ${ANTENNA_DOWNLOAD_URL} -o ${ANTENNA_FILE} && echo "${sha256}  ${ANTENNA_FILE}" | sha256sum -c - && python3 ${ANTENNA_FILE} --join ${token} ${args}`;
  }
  if (input.platform === 'macos') {
    return `curl -fsSL ${ANTENNA_DOWNLOAD_URL} -o ${ANTENNA_FILE} && echo "${sha256}  ${ANTENNA_FILE}" | shasum -a 256 -c - && python3 ${ANTENNA_FILE} --join ${token} ${args}`;
  }
  if (input.platform === 'windows') {
    return `Invoke-WebRequest -UseBasicParsing -Uri ${ANTENNA_DOWNLOAD_URL} -OutFile ${ANTENNA_FILE}; if ((Get-FileHash ${ANTENNA_FILE} -Algorithm SHA256).Hash -eq '${sha256}') { py -3 ${ANTENNA_FILE} --join ${token} ${args} } else { Write-Host '${DOOR_COPY.windowsMismatch}' }`;
  }
  return null;
}

// ─────────────────────────────────────────────────────────────────────────────
// The words a member reads in the install card.
// ─────────────────────────────────────────────────────────────────────────────
// `heading` is Francis's ruled wording of Sat Dec 5, 2026, word for word. Every
// other string here is DOOR-001-a's suggestion and waits on his ruling (the
// ticket's WORDING NEEDED list, W1 to W12). One file, so a ruling changes one place.
export const DOOR_COPY = {
  /** RULED, Dec 5: the one step. */
  heading: 'Open a command prompt and paste this line',
  /** W1 */
  intro:
    'Antenna is the small program that connects your bee to the colony. Installing it is one step: you paste one line. The line downloads Antenna, checks that the file is the one we published, and starts it.',
  /** W2 */
  platformPrompt: 'Pick your computer. The line is different on each.',
  /** W3 */
  kindQuestion: 'What kind of agent is your bee?',
  /** W4 */
  kindLabel: {
    openclaw: 'OpenClaw',
    command: 'Another agent',
    unknown: 'I do not know',
  } as Record<AgentKind, string>,
  /** W5 */
  commandLabel: 'The command that runs your agent',
  commandHelp: 'Antenna runs this command each time the colony has a message for your bee, and hands it the message. For example: myagent --stdin',
  /** W6 */
  commandState: {
    ok: '',
    empty: 'Type the command first. Without it Antenna could not reach your agent, so no line is shown.',
    too_long: 'That command is too long for one line.',
    bad_character: 'Use only letters, numbers, spaces and these marks: . _ - / \\ : = ~ @ + ,',
    starts_with_dash: 'The command must begin with the name of a program, not with a dash.',
    ends_with_backslash: 'The command cannot end with a backslash.',
  } as Record<CommandState, string>,
  /** W7 */
  unknown:
    'No line is shown for this choice. A line made without knowing what runs your agent would install Antenna and leave it unable to reach your agent. Find out first, then pick one of the other two.',
  /** W8 */
  press: 'Show my install line',
  pressBusy: 'Getting your line…',
  /** W9 */
  underLine: [
    'Paste the whole line and press Enter or Return. If the file check fails, nothing is run.',
    'The line works once. If it runs out before you finish, press Replace for a new one.',
  ],
  /** W10 */
  issuedNotice: 'Here is your line, below. It works once, and any earlier unused line has now stopped working.',
  copyFailed: 'Could not copy automatically. Select the line and copy it by hand.',
  /** W11 — printed by PowerShell itself when the check fails. No apostrophe: it sits inside single quotes in the line. */
  windowsMismatch: 'The file does not match the published one. Nothing was run. Delete antenna.py and try again.',
  /** W12 */
  noBeeYet: 'No bee has connected yet. Show your install line above and paste it.',
};
