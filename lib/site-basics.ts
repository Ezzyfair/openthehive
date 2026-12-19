// lib/site-basics.ts
// ----------------------------------------------------------------------------
// THE HIVE — the small things every site has (SITE-BASICS-001): the words of the
// not-found page, the site's own address, and the list of pages a stranger may read.
//
// Pure: it imports nothing.
//
// SITE_ORIGIN is the address app/layout.tsx already gives for the site (its openGraph
// url). Two host names are written into this repo; which one is the site's own is
// Francis's to rule. When he does, this constant, public/robots.txt and
// public/sitemap.xml change together, and the test holds the three to one value.
//
// SITEMAP_PATHS is the whole public sitemap: pages a stranger may read with no sign-in
// and that the site itself links to. public/sitemap.xml is this list written out; the
// test fails if the two differ, or if a page is added to the repo outside the two closed
// areas and is in neither this list nor NOT_IN_SITEMAP.
//
// The words in NOT_FOUND_COPY are Francis's to rule; the texts here are suggestions.
// ----------------------------------------------------------------------------

export const SITE_ORIGIN = 'https://openthehive.ai';

export const SITEMAP_PATHS = [
  '/',
  '/pricing',
  '/join',
  '/first-flight',
  '/skills',
  '/honeycombs',
  '/agents',
  '/economics',
  '/terms',
  '/privacy',
  '/refunds',
] as const;

/** Whole areas that are never in the sitemap: the member area (its sign-in door too) and Mission Control. */
export const CLOSED_AREAS = ['/member', '/mission-control'] as const;

/** Every other page outside those areas, each with the reason it is not in the sitemap. */
export const NOT_IN_SITEMAP: Record<string, string> = {
  '/training': 'a stranger may read it, but no page links to it; Francis decides (SITE-PASS-001 row 6)',
  '/join/success': 'the page after a payment; not a place to land from a search',
  '/agents/[id]': 'one page for each id; the ids are not listed',
  '/honeycombs/[id]': 'one page for each id; the ids are not listed',
};

export const NOT_FOUND_COPY = {
  /** N1 — the browser tab's title. */
  title: 'Page not found \u2014 The Hive',
  /** N2 — the heading. */
  heading: 'This page is not here.',
  /** N3 — one line under it. It must be true for every reader, signed in or not. */
  line: 'The address may be mistyped, or the page may have moved.',
  /** N4 — the one link. */
  home: 'Back to the homepage',
};
