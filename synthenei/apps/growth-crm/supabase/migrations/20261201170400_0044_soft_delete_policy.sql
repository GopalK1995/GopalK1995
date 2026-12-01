-- 0044 soft_delete_policy (AUD-086 / BE-044). NOT applied by the agent that wrote it; the owner applies it.
--
-- Soft delete (deleted_at) exists on contacts, leads, deals, accounts, records, comments only; retention and undo differed per object and
-- were written down nowhere. This migration records the policy per table in ONE place instead of adding deleted_at to more tables
-- (that would change every list query, RLS policy, view and the erase flow: a product decision, see docs/DATA-MODEL-POLICY.md):
--   soft_delete    deleted_at column, recoverable until purged (purge_after_days is null = not yet decided) (private.purge_soft_deleted today covers records only;
--                  extending the purge to the others is BE-001 / PRIV-033, not done here)
--   hard_delete    row is deleted outright (cascades with its parent); the audit_log row is the history
--   append_only    never updated or deleted by users; removed only by retention jobs or the data-subject erase flow
--   status_archive not deleted: a status / archived flag hides it
-- The policy values are PROPOSED (decided = false) for the five tables that have no deleted_at; the owner flips decided to true or changes them.
-- Readable by signed-in users (it is documentation, no tenant data); writable only by service_role / migrations.
-- Live data when written: 0 conflicts (new table). Idempotent. Rollback: supabase/rollback/0044_down.sql.
begin;

create table if not exists public.soft_delete_policy (
  table_name text primary key,
  policy text not null check (policy in ('soft_delete', 'hard_delete', 'append_only', 'status_archive')),
  purge_after_days integer check (purge_after_days is null or purge_after_days > 0),
  decided boolean not null default false,
  note text not null default ''
);
alter table public.soft_delete_policy enable row level security;
revoke all on public.soft_delete_policy from public, anon, authenticated;
grant select on public.soft_delete_policy to authenticated;
grant select, insert, update, delete on public.soft_delete_policy to service_role;
drop policy if exists soft_delete_policy_read on public.soft_delete_policy;
create policy soft_delete_policy_read on public.soft_delete_policy for select to authenticated using (true);

insert into public.soft_delete_policy (table_name, policy, purge_after_days, decided, note) values
  ('contacts', 'soft_delete', null, true, 'has deleted_at; purge extension pending (BE-001)'),
  ('leads', 'soft_delete', null, true, 'has deleted_at'),
  ('deals', 'soft_delete', null, true, 'has deleted_at'),
  ('accounts', 'soft_delete', null, true, 'has deleted_at'),
  ('records', 'soft_delete', null, true, 'has deleted_at; private.purge_soft_deleted purges it today'),
  ('comments', 'soft_delete', null, true, 'has deleted_at'),
  ('tasks', 'hard_delete', null, false, 'proposed: status cancelled / done already hides a task; deletion cascades from its parent'),
  ('activities', 'append_only', null, false, 'proposed: the timeline is a record; removed only by erase flow or retention'),
  ('conversations', 'append_only', null, false, 'proposed: inbox history; removed only by erase flow or retention'),
  ('messages', 'append_only', null, false, 'proposed: message history; removed only by erase flow or retention'),
  ('campaigns', 'status_archive', null, false, 'proposed: archive via status, metrics and attribution must survive')
on conflict (table_name) do nothing;

commit;
