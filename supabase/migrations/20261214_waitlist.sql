-- Migration: waitlist_signups — the homepage keeps every address it is given
-- Ticket: WAITLIST-001 (ticket-writing agent Mr. Green, work order WEB-002 Part 1)
-- Ruling: Francis, Sun Dec 13, 2026 (evening): "Build it tonight so the form keeps every address in a table".
-- Date: December 14, 2026
-- Run in: Supabase SQL editor — by Francis and by nobody else, AFTER Nikita's review.
-- PROPOSED. NOT RUN on the colony's database. No deploy runs this file.
-- (The ticket writer ran it on a PostgreSQL 16 of his own session with stand-in roles;
--  the run is in handbuilt/WAITLIST-001.runs.txt. That is not the colony's database.)
-- Rollback: 20261214_waitlist_rollback.sql (sibling, same directory)
--
-- WHY. The homepage's two forms told a visitor "You're on the list" and kept nothing
-- (components/HiveHomepageClient.tsx lines 75 to 81 at main 86c3968). This table is
-- where POST /api/public/waitlist now writes one row for each address.
--
-- WHAT A ROW HOLDS, and nothing else:
--   email       the address, lower-cased and trimmed by the server; the CHECK holds the
--               database to the same rule, so two spellings of one address are one row
--   source      which of the homepage's two forms sent it: 'hero' or 'join'
--   created_at  when
-- No address of the network, no browser name, no name of a person.
--
-- POSTURE: service-role only, as bee_mail is (20261112_bee_mail.sql): RLS enabled with
-- NO policy, every privilege revoked from anon and authenticated. The server's own role
-- may insert, read and delete (delete: a person's request to be taken off the list).
-- No UPDATE is granted: a row is never changed. No route reads this table back.

CREATE TABLE IF NOT EXISTS waitlist_signups (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  email       text        NOT NULL
                          CHECK (email = lower(btrim(email)) AND length(email) BETWEEN 3 AND 254 AND position('@' in email) > 1),
  source      text        NOT NULL CHECK (source IN ('hero', 'join')),
  created_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT waitlist_signups_email_once UNIQUE (email)
);

ALTER TABLE waitlist_signups ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE waitlist_signups FROM anon, authenticated;
GRANT SELECT, INSERT, DELETE ON TABLE waitlist_signups TO service_role;

-- AFTER RUNNING, these reads show the posture (expected: t; 0; f; f; f; f):
--   SELECT relrowsecurity FROM pg_class WHERE relname = 'waitlist_signups';
--   SELECT count(*) FROM pg_policies WHERE tablename = 'waitlist_signups';
--   SELECT has_table_privilege('anon', 'public.waitlist_signups', 'select');
--   SELECT has_table_privilege('anon', 'public.waitlist_signups', 'insert');
--   SELECT has_table_privilege('authenticated', 'public.waitlist_signups', 'select');
--   SELECT has_table_privilege('authenticated', 'public.waitlist_signups', 'insert');
