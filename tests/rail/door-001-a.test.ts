// tests/rail/door-001-a.test.ts
// ----------------------------------------------------------------------------
// THE HIVE — DOOR-001-a: the member's install is one pasted line.
// Runs under the repo's one test command: npm run test:rail
//
// WHAT IS REAL AND WHAT IS STOOD IN:
//   REAL    — lib/member-install.ts (buildInstallLine, installArgs, checkAgentCommand,
//             DOOR_COPY) and the server render of InstallLineBlock and of the whole
//             MemberDashboard from app/member/MemberDashboard.tsx.
//   SOURCE  — the token's 30 minutes, the token prefix and the client's flags are
//             read from the files that own them and compared; none is changed.
//   NOTHING — no network, no database, no clock, no shell.
// The install token in every test is joined from parts at run time and is not a
// token the colony ever issued.
// ----------------------------------------------------------------------------
import './resolver'; // MUST stay first: installs the '@/...' require hook.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as React from 'react';

import {
  AGENT_COMMAND_MAX,
  AGENT_KINDS,
  ANTENNA_DOWNLOAD_URL,
  DOOR_COPY,
  INSTALL_PLATFORMS,
  INSTALL_TOKEN_PREFIX,
  buildInstallLine,
  checkAgentCommand,
  installArgs,
  type AgentKind,
  type InstallPlatform,
} from '@/lib/member-install';
import MemberDashboard, { InstallLineBlock } from '@/app/member/MemberDashboard';

const nodeFs: any = require('node:fs');
const nodePath: any = require('node:path');
const { renderToStaticMarkup }: any = require('react-dom/server');

const REPO_ROOT: string = nodePath.resolve(__dirname, '..', '..', '..');
const read = (p: string): string => nodeFs.readFileSync(nodePath.join(REPO_ROOT, p), 'utf8');

/** A made-up install token: the prefix and 43 characters of the base64url alphabet, joined here. */
const TOKEN: string = ['hive', 'join', ''].join('_') + 'Ab0_-'.repeat(8) + 'xyz';
/** A made-up digest: 64 lower-case hex characters. */
const SHA: string = '0123456789abcdef'.repeat(4);
const CMD = 'myagent --stdin';

const unescapeHtml = (h: string): string =>
  h.replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

function line(platform: InstallPlatform, kind: AgentKind | null, command: string = '', token: string = TOKEN, sha256: string | null = SHA) {
  return buildInstallLine({ platform, token, sha256, kind, command });
}

// ── the three lines, whole ───────────────────────────────────────────────────

test('door-001-a 01 · Linux, OpenClaw: the whole line, built from its parts', () => {
  assert.equal(
    line('linux', 'openclaw'),
    'curl -fsSL https://openthehive.ai/antenna/antenna.py -o antenna.py && echo "' + SHA + '  antenna.py" | sha256sum -c - && python3 antenna.py --join ' + TOKEN + ' --mode openclaw',
  );
});

test('door-001-a 02 · macOS, a command: the whole line, built from its parts', () => {
  assert.equal(
    line('macos', 'command', CMD),
    'curl -fsSL https://openthehive.ai/antenna/antenna.py -o antenna.py && echo "' + SHA + '  antenna.py" | shasum -a 256 -c - && python3 antenna.py --join ' + TOKEN + " --mode command --invoke 'myagent --stdin'",
  );
});

test('door-001-a 03 · Windows PowerShell, a command: the whole line, built from its parts', () => {
  assert.equal(
    line('windows', 'command', CMD),
    "Invoke-WebRequest -UseBasicParsing -Uri https://openthehive.ai/antenna/antenna.py -OutFile antenna.py; if ((Get-FileHash antenna.py -Algorithm SHA256).Hash -eq '" + SHA + "') { py -3 antenna.py --join " + TOKEN + " --mode command --invoke 'myagent --stdin' } else { Write-Host '" + DOOR_COPY.windowsMismatch + "' }",
  );
});

// ── download, verify, run: in that order, and never piped ────────────────────

test('door-001-a 04 · every line downloads, then checks the sha256 that is in the line, then runs; nothing is piped into Python or a shell', () => {
  for (const p of INSTALL_PLATFORMS) {
    for (const k of ['openclaw', 'command'] as AgentKind[]) {
      const l = line(p, k, CMD)!;
      assert.ok(l, p + ' ' + k);
      const download = l.indexOf(ANTENNA_DOWNLOAD_URL);
      const check = l.indexOf(SHA);
      const run = l.indexOf('antenna.py --join');
      assert.ok(download >= 0 && check > download && run > check, p + ': download < check < run');
      assert.equal(l.split(SHA).length, 2, 'the digest is in the line once');
      assert.equal(l.split(TOKEN).length, 2, 'the token is in the line once');
      assert.doesNotMatch(l, /\|\s*(python3?|py|sh|bash|zsh|iex)\b/i, 'no download piped into an interpreter');
      assert.doesNotMatch(l, /Invoke-Expression|\biex\b|\beval\b/i);
      assert.doesNotMatch(l, /\n/, 'one line');
      // The run is gated: && on the two Unix lines, inside the if on Windows.
      if (p === 'windows') assert.match(l, /-eq '[0-9a-f]{64}'\) \{ py -3 antenna\.py --join /);
      else assert.match(l, / -c - && python3 antenna\.py --join /);
    }
  }
});

// ── the line that must never be shown ────────────────────────────────────────

test('door-001-a 05 · no line for nothing picked, for "I do not know", or for a command join with no command, on any system', () => {
  for (const p of INSTALL_PLATFORMS) {
    assert.equal(line(p, null), null);
    assert.equal(line(p, 'unknown'), null);
    assert.equal(line(p, 'unknown', CMD), null);
    assert.equal(line(p, 'command', ''), null);
    assert.equal(line(p, 'command', '    '), null);
  }
  assert.equal(installArgs(null), null);
  assert.equal(installArgs('unknown', CMD), null);
  assert.equal(installArgs('command', ''), null);
  assert.equal(installArgs('command'), null);
});

test('door-001-a 06 · swept over every system, every choice and twenty commands: a line in command mode always carries a command, and every line names a mode', () => {
  const commands = ['', ' ', CMD, 'a', 'hermes run --stdin', 'C:\\agents\\bot.exe --stdin', '/usr/local/bin/agent -m x=1', 'x;y', 'x|y', 'x&&y', "x'y", 'x"y', 'x$y', 'x`y', '-x', 'x\\', 'x\ny', 'node agent.js', '~/bin/agent', 'a'.repeat(AGENT_COMMAND_MAX + 1)];
  assert.equal(commands.length, 20);
  let lines = 0;
  for (const p of INSTALL_PLATFORMS) {
    for (const k of [null, ...AGENT_KINDS]) {
      for (const c of commands) {
        const l = line(p, k, c);
        if (l === null) continue;
        lines++;
        assert.match(l, /--join \S+ --mode (openclaw|command)/);
        if (l.includes('--mode command')) assert.match(l, /--mode command --invoke '[^' ][^']*'/, 'a command join carries a command');
        if (l.includes('--mode openclaw')) assert.ok(!l.includes('--invoke'), 'OpenClaw carries no command: the client sets its own');
        assert.ok(k === 'openclaw' || k === 'command');
      }
    }
  }
  // 3 systems x (20 for openclaw + the 7 usable commands for command)
  assert.equal(lines, 3 * (20 + 7));
});

// ── what the member types cannot break out of the line ───────────────────────

test('door-001-a 07 · a command with a quote, a dollar sign, a backtick, a semicolon, a pipe, an ampersand, a bracket or a line break is refused, not repaired', () => {
  for (const bad of ["a'b", 'a"b', 'a$b', 'a`b', 'a;b', 'a|b', 'a&b', 'a(b', 'a)b', 'a{b', 'a}b', 'a<b', 'a>b', 'a\nb', 'a\tb', 'a!b', 'a%b', 'a*b', 'a#b']) {
    assert.equal(checkAgentCommand(bad).state, 'bad_character', JSON.stringify(bad));
    for (const p of INSTALL_PLATFORMS) assert.equal(line(p, 'command', bad), null);
  }
  assert.equal(checkAgentCommand('--stdin').state, 'starts_with_dash');
  assert.equal(checkAgentCommand('C:\\agents\\').state, 'ends_with_backslash');
  assert.equal(checkAgentCommand('a'.repeat(AGENT_COMMAND_MAX + 1)).state, 'too_long');
  assert.equal(checkAgentCommand('a'.repeat(AGENT_COMMAND_MAX)).state, 'ok');
  assert.equal(checkAgentCommand(null).state, 'empty');
  assert.deepEqual(checkAgentCommand('  myagent    --stdin '), { state: 'ok', command: 'myagent --stdin' });
  for (const s of ['bad_character', 'starts_with_dash', 'ends_with_backslash', 'too_long', 'empty'] as const) {
    assert.ok(DOOR_COPY.commandState[s].length > 0, 'a refusal has its sentence: ' + s);
  }
});

test('door-001-a 08 · a token or a digest of the wrong shape gives no line', () => {
  for (const p of INSTALL_PLATFORMS) {
    assert.equal(line(p, 'openclaw', '', ''), null);
    assert.equal(line(p, 'openclaw', '', 'hive_' + 'bee_' + 'x'.repeat(43)), null, 'a lasting bee token is never put in a line');
    assert.equal(line(p, 'openclaw', '', TOKEN + ' x'), null);
    assert.equal(line(p, 'openclaw', '', TOKEN + "'"), null);
    assert.equal(line(p, 'openclaw', '', TOKEN + ';x'), null);
    assert.equal(line(p, 'openclaw', '', TOKEN, null), null, 'not published: no line');
    assert.equal(line(p, 'openclaw', '', TOKEN, SHA.toUpperCase()), null);
    assert.equal(line(p, 'openclaw', '', TOKEN, SHA.slice(1)), null);
  }
});

// ── the page ─────────────────────────────────────────────────────────────────

test('door-001-a 09 · the page builds each system\'s line from its parts: InstallLineBlock renders exactly what buildInstallLine returns, under the ruled heading', () => {
  for (const p of INSTALL_PLATFORMS) {
    for (const [k, c] of [['openclaw', ''], ['command', CMD]] as Array<[AgentKind, string]>) {
      const html: string = renderToStaticMarkup(React.createElement(InstallLineBlock, { platform: p, token: TOKEN, sha256: SHA, kind: k, command: c }));
      const m = /<pre[^>]*>([\s\S]*?)<\/pre>/.exec(html);
      assert.ok(m, 'a line is rendered for ' + p + ' ' + k);
      assert.equal(unescapeHtml(m![1]), line(p, k, c));
      assert.ok(html.includes('data-install-line="' + p + '"'));
      assert.ok(html.indexOf(DOOR_COPY.heading) >= 0 && html.indexOf(DOOR_COPY.heading) < html.indexOf('<pre'), 'the ruled heading stands above the line');
    }
  }
  assert.equal(DOOR_COPY.heading, 'Open a command prompt and paste this line');
});

test('door-001-a 10 · InstallLineBlock renders nothing when no safe line exists', () => {
  const cases: Array<[AgentKind | null, string, string | null, string | null]> = [
    [null, '', TOKEN, SHA], ['unknown', CMD, TOKEN, SHA], ['command', '', TOKEN, SHA], ['command', 'a;b', TOKEN, SHA], ['openclaw', '', null, SHA], ['openclaw', '', TOKEN, null],
  ];
  for (const p of INSTALL_PLATFORMS) {
    for (const [k, c, tok, sha] of cases) {
      assert.equal(renderToStaticMarkup(React.createElement(InstallLineBlock, { platform: p, token: tok, sha256: sha, kind: k, command: c })), '');
    }
  }
});

// MEMBER-PAGE-001 moved this pin: the page now shows nothing of a card until it has read the member's bee, so the
// card is rendered here for a member whose bee has not connected (the state in which the card is on top).
const MP_NO_BEE: any[] = [{ agent: { id: 'a-1', name: 'Pip', soul: null, soul_emoji: null, status: 'awaiting_flight' }, tokens: [], install_tokens: [] }];
test('door-001-a 11 · the member page as first rendered: the picker with its three choices, the press not yet usable, and no line, no token and no run command anywhere', () => {
  const html: string = renderToStaticMarkup(React.createElement(MemberDashboard, { email: 'member@example.test', initialBees: MP_NO_BEE }));
  assert.ok(html.includes('Install Antenna'));
  for (const k of AGENT_KINDS) {
    assert.ok(html.includes('data-agent-kind="' + k + '"'), 'choice ' + k);
    assert.ok(html.includes(DOOR_COPY.kindLabel[k]));
  }
  assert.equal((html.match(/data-agent-kind=/g) || []).length, 3);
  assert.equal((html.match(/data-agent-kind="[a-z]+" aria-pressed="true"/g) || []).length, 0, 'nothing is picked for the member');
  assert.match(html, new RegExp('<button disabled=""[^>]*>' + DOOR_COPY.press + '</button>'), 'the press is disabled until a safe line can be made');
  assert.ok(!html.includes('--join'), 'no run command before the press');
  assert.ok(!html.includes('data-install-line'));
  assert.ok(!html.includes(INSTALL_TOKEN_PREFIX));
  // MEMBER-PAGE-001 moved this pin: ruling 2 of Sat Dec 19, 2026 puts the install card on top for a member with no bee connected;
  // the colony rooms are below it, behind a fold. The old line held the opposite order.
  assert.ok(html.indexOf('data-card="install"') < html.indexOf('data-card="colony-rooms"'), 'with no bee connected the install card is above the colony rooms');
});

test('door-001-a 12 · the four-step text is gone from the page source, and what it must keep is kept', () => {
  const src = read('app/member/MemberDashboard.tsx');
  for (const gone of ['Four steps, once', 'Step 1 —', 'Step 2 —', 'Step 3 —', 'Step 4 —', 'step 4 command', 'follow the four steps', '--join TOKEN', '<your install token>', 'const RUN', 'const VERIFY', 'const DOWNLOAD']) {
    assert.ok(!src.includes(gone), 'gone: ' + gone);
  }
  for (const kept of [
    "import { ANTENNA_SHA256, LATEST_CLIENT_VERSION } from '@/lib/antenna/version';",
    "linux: 'Open Terminal. On most systems it is in your applications list, or press Ctrl+Alt+T.',",
    "windows: 'Open PowerShell. Press the Start key, type PowerShell, press Enter.',",
    'Shown once. Stops working at {fmt(issued.expires_at)}.',
    "const json = await post('/api/member/join-tokens/issue', 'issue');",
    '<strong>Not published yet.</strong>',
    'no window to keep open; you can close this one.',
  ]) {
    assert.ok(src.includes(kept), 'kept: ' + kept);
  }
  assert.doesNotMatch(src.slice(src.indexOf('import React')), /curl[^\n]*\|\s*python/, 'below its header comment the page holds no piped form');
});

// ── nothing about the token changed ──────────────────────────────────────────

test('door-001-a 13 · the token is still 30 minutes and single use, by reading the files that own it; the prefix here is theirs', () => {
  const tokenSrc = read('lib/antenna/install-token.ts');
  assert.match(tokenSrc, /export const INSTALL_TOKEN_TTL_MINUTES = 30;/);
  assert.match(tokenSrc, /\.is\('consumed_at', null\)\s*\.is\('revoked_at', null\)/, 'an earlier unused token is still revoked by the next');
  const authSrc = read('lib/antenna/auth.ts');
  assert.ok(authSrc.includes("export const JOIN_TOKEN_PREFIX = '" + INSTALL_TOKEN_PREFIX + "';"));
  assert.ok(TOKEN.startsWith(INSTALL_TOKEN_PREFIX));
});

test('door-001-a 14 · the line uses only flags the published client has, read from the client as text', () => {
  const client = read('public/antenna/antenna.py');
  // Loose on purpose: the client is another writer's file. Only the three flag names
  // and the two mode words are pinned; if one of them leaves the client, this fails.
  assert.ok(client.includes('add_argument("--join"'));
  assert.ok(client.includes('add_argument("--mode"'));
  assert.ok(client.includes('add_argument("--invoke"'));
  assert.match(client, /"--mode"[^\n]*choices=\["command", "openclaw"\]/);
  const flags = new Set<string>();
  for (const p of INSTALL_PLATFORMS) for (const m of Array.from(line(p, 'command', CMD)!.matchAll(/antenna\.py (--join \S+ .*?)(?: \}|$)/g))) for (const f of m[1].match(/--[a-z-]+/g) || []) flags.add(f);
  assert.deepEqual(Array.from(flags).sort(),['--invoke', '--join', '--mode', '--stdin']);
});

// ── the words ────────────────────────────────────────────────────────────────

test('door-001-a 15 · the words of the install card: none breaks the register, the PowerShell sentence holds no quote mark, and no sentence promises a time', () => {
  const all: string[] = [];
  const walk = (v: unknown) => {
    if (typeof v === 'string') all.push(v);
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') Object.values(v as object).forEach(walk);
  };
  walk(DOOR_COPY);
  assert.ok(all.length >= 20);
  const patterns: Array<[string, RegExp]> = [
    // The five register patterns of the ticket's Gate 4. Patterns 3 to 5 are joined from
    // parts so that this file does not itself hold the words they look for.
    ['register 1', /\b\d{1,2}\s?%/],
    ['register 2', /\$\d/],
    ['register 3', new RegExp('\\b' + 'ea' + 'rn|\\b' + 'inc' + 'ome\\b', 'i')],
    ['register 4', new RegExp('\\b' + 'recr' + 'uit|\\b' + 'down' + 'line\\b', 'i')],
    ['register 5', new RegExp('\\bM' + 'LM\\b|multi' + '-level|network' + ' marketing', 'i')],
  ];
  for (const s of all) for (const [name, re] of patterns) assert.doesNotMatch(s, re, name + ': ' + s);
  assert.doesNotMatch(DOOR_COPY.windowsMismatch, /['"`$]/);
  assert.doesNotMatch(all.join(' '), /\b(seconds?|in a minute|instantly)\b/i);
});
