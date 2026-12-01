-- 0045_masked_views_minimise (AUD-085 / PRIV-047). NOT applied; owner applies. Rollback: supabase/rollback/0045_down.sql.
-- v_leads_masked and v_contacts_masked served first name + initial, role, firm, city and district to readers without pii.read.
-- Taken together those identify the person. Firm and role are removed from the masked views (viewers keep status, score, channel,
-- owner, city and district: coarse and needed for territory reporting). Drop + create because CREATE OR REPLACE VIEW cannot drop columns.
--
-- Why the views stay DEFINER (not security_invoker): the readers of these views (viewer role) have no SELECT on public.leads or
-- public.contacts, so an INVOKER view would return zero rows. That was decided in 0036 and is unchanged. Isolation is the workspace
-- predicate inside each view, proven in supabase/tests/0045_masked_views_minimise.test.sql (another workspace's rows are never returned).
--
-- Deploy order: ship the app build first (src/lib/search/engine.ts no longer selects firm_name / role_title from the masked views;
-- it works against both the old and the new view), then apply this file. After applying, regenerate supabase/types.ts.

drop view if exists public.v_leads_masked;
create view public.v_leads_masked with (security_barrier = true) as
select l.workspace_id, l.id,
       (with n as (select regexp_replace(l.full_name, '^(adv|dr|mr|ms|mrs|thiru|tmt)\.?\s+', '', 'i') as v)
        select split_part(n.v, ' ', 1) || coalesce(' ' || nullif(left(split_part(n.v, ' ', 2), 1), '') || '.', '') from n) as display_name,
       l.city, l.district, l.status, l.score, l.first_touch_channel,
       l.first_touch_campaign, l.owner_id, l.created_at,
       case when l.email is not null then '•••@' || split_part(l.email, '@', 2) end as email_masked,
       case when l.phone is not null then '••••••' || right(l.phone, 4) end as phone_masked
  from public.leads l
 where l.deleted_at is null
   and l.workspace_id in (select authz.ws_with('leads.read', 'all'));

drop view if exists public.v_contacts_masked;
create view public.v_contacts_masked with (security_barrier = true) as
select c.workspace_id, c.id, c.account_id,
       (with n as (select regexp_replace(c.full_name, '^(adv|dr|mr|ms|mrs|thiru|tmt)\.?\s+', '', 'i') as v)
        select split_part(n.v, ' ', 1) || coalesce(' ' || nullif(left(split_part(n.v, ' ', 2), 1), '') || '.', '') from n) as display_name,
       c.is_decision_maker, c.preferred_language, c.owner_id, c.created_at,
       case when c.email is not null then '•••@' || split_part(c.email, '@', 2) end as email_masked,
       case when c.phone is not null then '••••••' || right(c.phone, 4) end as phone_masked
  from public.contacts c
 where c.deleted_at is null
   and c.workspace_id in (select authz.ws_with('contacts.read', 'all'));

revoke all on public.v_leads_masked, public.v_contacts_masked from anon, public;
grant select on public.v_leads_masked, public.v_contacts_masked to authenticated;
revoke insert, update, delete, truncate, references, trigger on public.v_leads_masked, public.v_contacts_masked from anon, authenticated, public;
