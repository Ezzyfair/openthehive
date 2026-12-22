-- Rollback of 20261214_waitlist.sql (WAITLIST-001)
-- PROPOSED. NOT RUN on the colony's database. Run in the Supabase SQL editor only to undo that file.
-- THIS DROPS EVERY ADDRESS ON THE WAITLIST. Copy them out first:
--   SELECT email, source, created_at FROM waitlist_signups ORDER BY created_at;
-- With the table gone, POST /api/public/waitlist answers 500 and the homepage's form
-- tells the visitor the address was not saved. Revert the code first if the form should
-- come off the page.

DROP TABLE IF EXISTS waitlist_signups;
