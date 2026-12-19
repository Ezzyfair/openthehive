// tests/rail/site-basics-001.test.ts
// ----------------------------------------------------------------------------
// THE HIVE — SITE-BASICS-001: a not-found page, a robots file, a sitemap, and the place
// of the favicon. Runs under the repo's one test command: npm run test:rail
//
// REAL   — the server render of app/not-found.tsx; lib/site-basics.ts.
// SOURCE — public/robots.txt, public/sitemap.xml, app/layout.tsx and the page files under
//          app/ are read from the repo (not dist).
// No network, no database, no session.
// ----------------------------------------------------------------------------
import './resolver'; // MUST stay first: installs the '@/...' require hook.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as React from 'react';

import NotFound, { metadata as notFoundMetadata } from '@/app/not-found';
import { CLOSED_AREAS, NOT_FOUND_COPY, NOT_IN_SITEMAP, SITEMAP_PATHS, SITE_ORIGIN } from '@/lib/site-basics';

const nodeFs: any = require('node:fs');
const nodePath: any = require('node:path');
const { renderToStaticMarkup }: any = require('react-dom/server');

const REPO_ROOT: string = nodePath.resolve(__dirname, '..', '..', '..');
const read = (p: string): string => nodeFs.readFileSync(nodePath.join(REPO_ROOT, p), 'utf8');
const exists = (p: string): boolean => nodeFs.existsSync(nodePath.join(REPO_ROOT, p));

function pages(dir = 'app', out: string[] = []): string[] {
  for (const name of nodeFs.readdirSync(nodePath.join(REPO_ROOT, dir))) {
    const rel = dir + '/' + name;
    if (nodeFs.statSync(nodePath.join(REPO_ROOT, rel)).isDirectory()) pages(rel, out);
    else if (name === 'page.tsx') out.push(dir === 'app' ? '/' : '/' + dir.slice(4));
  }
  return out.sort();
}
const pageFile = (path: string): string => (path === '/' ? 'app/page.tsx' : 'app' + path + '/page.tsx');

test('site-basics-001 01 · the not-found page: a heading, one line, one link to the homepage, and nothing else to follow', () => {
  const html: string = renderToStaticMarkup(React.createElement(NotFound));
  assert.match(html, /^<div data-page="not-found"/);
  assert.ok(html.includes('<h1') && html.includes(NOT_FOUND_COPY.heading));
  assert.ok(html.includes(NOT_FOUND_COPY.line));
  const links = html.match(/<a [^>]*href="([^"]*)"/g) || [];
  assert.equal(links.length, 1);
  assert.match(links[0], /href="\/"$/);
  assert.ok(html.includes('>' + NOT_FOUND_COPY.home + '</a>'));
  assert.ok(!/<form|<input|<button|<script/.test(html));
});

test('site-basics-001 02 · it says the same to everyone and tells nobody what is there: no word of signing in, of a member, of Mission Control, of a lock; it reads nothing', () => {
  const html: string = renderToStaticMarkup(React.createElement(NotFound));
  const all = (Object.values(NOT_FOUND_COPY) as string[]).join(' ') + ' ' + html.replace(/<[^>]+>/g, ' ');
  assert.ok(!/sign|log ?in|member|mission|control|lock|allowed|permission|access|private/i.test(all), all);
  const src = read('app/not-found.tsx');
  const imports = (src.match(/^import[^;]*;/gm) || []).join('\n');
  assert.equal(imports, "import Link from 'next/link';\nimport { NOT_FOUND_COPY } from '@/lib/site-basics';");
  assert.ok(!/process\.env|fetch\(|supabase|cookies|headers\(|use client|async /.test(src));
  assert.deepEqual((src.match(/^export (?:default function|const) (\w+)/gm) || []), ['export const metadata', 'export default function NotFound']);
  assert.deepEqual(notFoundMetadata, { title: NOT_FOUND_COPY.title, robots: { index: false, follow: false } });
  assert.equal((read('lib/site-basics.ts').match(/^import /gm) || []).length, 0);
});

test('site-basics-001 03 · the robots file: everyone may read the site but its own routes, the sign-in routes, the member area and the page after a payment; it names the sitemap; it does not name Mission Control', () => {
  const lines = read('public/robots.txt').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
  assert.deepEqual(lines, [
    'User-agent: *',
    'Disallow: /api/',
    'Disallow: /auth/',
    'Disallow: /member',
    'Disallow: /join/success',
    'Sitemap: ' + SITE_ORIGIN + '/sitemap.xml',
  ]);
  assert.ok(!/mission/i.test(read('public/robots.txt')), 'a robots file is public: it must not point at the page the lock hides');
  for (const p of SITEMAP_PATHS) {
    for (const closed of ['/api/', '/auth/', '/member', '/join/success']) assert.ok(!(p + '/').startsWith(closed.endsWith('/') ? closed : closed + '/') && p !== closed, p + ' is not closed by ' + closed);
  }
});

test('site-basics-001 04 · the sitemap file is the list in lib/site-basics.ts written out: the same addresses in the same order, each on the site\'s one name', () => {
  const xml = read('public/sitemap.xml');
  assert.match(xml, /^<\?xml version="1\.0" encoding="UTF-8"\?>\n/);
  assert.match(xml, /<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/);
  const locs = Array.from(xml.matchAll(/<url><loc>([^<]+)<\/loc><\/url>/g)).map((m) => m[1]);
  assert.deepEqual(locs, SITEMAP_PATHS.map((p) => SITE_ORIGIN + p));
  assert.equal((xml.match(/<loc>/g) || []).length, SITEMAP_PATHS.length);
  assert.equal(new Set(locs).size, locs.length);
  assert.equal(SITEMAP_PATHS.length, 11);
  // one name for the site in the three places, and it is the one the layout already gives
  assert.match(read('app/layout.tsx'), new RegExp("url: '" + SITE_ORIGIN.replace(/[.]/g, '\\.') + "',"));
  assert.ok(!locs.some((l) => l.includes('www.')) && !read('public/robots.txt').includes('www.'));
});

test('site-basics-001 05 · only pages a stranger may read: every address in the sitemap has a page file, takes no id, sits outside the member area and Mission Control, and its page asks nobody to sign in', () => {
  for (const p of SITEMAP_PATHS) {
    assert.ok(exists(pageFile(p)), p + ' has a page');
    assert.ok(!p.includes('['), p);
    assert.ok(!/^\/(member|mission-control|api|auth)(\/|$)/.test(p), p);
    const src = read(pageFile(p));
    assert.ok(!/redirect\(|notFound\(/.test(src), p + ' turns nobody away');
    assert.ok(!/robots:\s*\{\s*index:\s*false/.test(src), p + ' does not ask search engines to stay out');
  }
});

test('site-basics-001 06 · no page is forgotten: every page in the repo is in the sitemap, in a closed area, or in the list of pages left out with a reason; a new public page fails this test until someone decides', () => {
  const all = pages();
  assert.ok(all.length >= 21, 'the repo has 21 pages at 86c3968: ' + all.length);
  const closed = (p: string) => CLOSED_AREAS.some((a) => p === a || p.startsWith(a + '/'));
  assert.deepEqual([...CLOSED_AREAS], ['/member', '/mission-control']);
  const open = all.filter((p) => !closed(p));
  const listed = new Set<string>([...SITEMAP_PATHS, ...Object.keys(NOT_IN_SITEMAP)]);
  assert.deepEqual(open.filter((p) => !listed.has(p)), []);
  assert.deepEqual(Array.from(listed).filter((p) => !all.includes(p)), [], 'and nothing is listed that is not a page');
  assert.equal(all.filter(closed).length >= 6, true, 'six pages sit in the two closed areas at 86c3968');
  for (const p of SITEMAP_PATHS) assert.ok(!(p in NOT_IN_SITEMAP) && !closed(p), p);
  for (const reason of Object.values(NOT_IN_SITEMAP)) assert.ok(reason.length > 10);
});

test('site-basics-001 07 · the favicon\'s place: public/favicon.ico. It waits on a file from Francis; until it is there nothing in the code points at it, and when it is there it is not empty', () => {
  if (exists('public/favicon.ico')) {
    assert.ok(nodeFs.statSync(nodePath.join(REPO_ROOT, 'public/favicon.ico')).size > 0);
  } else {
    for (const f of ['app/layout.tsx', 'app/not-found.tsx', 'lib/site-basics.ts']) assert.ok(!/favicon|rel="icon"|icons:/.test(read(f)), f);
  }
  // the two static files stand beside the ones the site already serves from public/
  assert.ok(exists('public/hive-logo.webp') && exists('public/robots.txt') && exists('public/sitemap.xml'));
});

test('site-basics-001 08 · the words: four; none breaks the register, names a figure or an address', () => {
  const all = Object.values(NOT_FOUND_COPY) as string[];
  assert.equal(all.length, 4);
  // The register words are joined from halves so that this file does not itself hold them.
  const register = new RegExp(['\\bea' + 'rn', '\\binc' + 'ome\\b', '\\brec' + 'ruit', '\\bdown' + 'line\\b', 'M' + 'LM', 'multi' + '-level', 'network' + ' marketing'].join('|'), 'i');
  for (const s of all) assert.ok(!/\d/.test(s) && !/@|https?:/.test(s) && !register.test(s), s);
});
