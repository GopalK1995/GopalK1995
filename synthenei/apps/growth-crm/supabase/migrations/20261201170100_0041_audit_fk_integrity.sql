-- 0041 audit_fk_integrity (AUD-086 / BE-043 follow-up "missing FKs"). NOT applied by the agent that wrote it; the owner applies it.
--
-- "Who did it" columns and two key columns had no foreign key, so a typo or a deleted user left dangling uuids. Added, each ON DELETE
-- SET NULL (history survives the user; erasure of a profile never blocks) unless the column is NOT NULL:
--   api_keys.created_by, import_jobs.created_by, integrations.connected_by, payments.created_by, webhook_endpoints.created_by,
--   org_admin_policies.updated_by, platform_admin_sessions.revoked_by                  -> profiles(id) ON DELETE SET NULL
--   oauth_states.user_id (not null)                                                    -> profiles(id) ON DELETE CASCADE
--   idempotency_keys.key_id (not null)                                                 -> api_keys(id) ON DELETE CASCADE
-- Each FK gets a partial index so the SET NULL / CASCADE does not seq-scan the child table.
-- Live data when written (SELECT, 1 Dec 2026): 0 orphan rows in every one of these columns. Added NOT VALID then VALIDATEd.
-- Deliberately NOT done (reported in docs/DATA-MODEL-POLICY.md): *_secret_id (point into the vault schema), polymorphic object_id /
--   from_id / to_id / subject_id, events.* and audit_log.actor_id (append-only partitioned logs), roles.created_by, tenant_config(.history),
--   layouts.updated_by, reviews.reply_approved_by (their BEFORE UPDATE guard triggers would interfere with ON DELETE SET NULL),
--   ai_usage / ai_audit.principal_id (principal may be an agent, not a profile).
-- Idempotent. Rollback: supabase/rollback/0041_down.sql.
begin;

do $$
declare r record;
begin
  for r in select * from (values
      ('api_keys', 'created_by', 'profiles', 'set null'),
      ('import_jobs', 'created_by', 'profiles', 'set null'),
      ('integrations', 'connected_by', 'profiles', 'set null'),
      ('payments', 'created_by', 'profiles', 'set null'),
      ('webhook_endpoints', 'created_by', 'profiles', 'set null'),
      ('org_admin_policies', 'updated_by', 'profiles', 'set null'),
      ('platform_admin_sessions', 'revoked_by', 'profiles', 'set null'),
      ('oauth_states', 'user_id', 'profiles', 'cascade'),
      ('idempotency_keys', 'key_id', 'api_keys', 'cascade')
    ) as v(tbl, col, tgt, act) loop
    if not exists (select 1 from pg_constraint k join pg_attribute a on a.attrelid = k.conrelid and a.attnum = any (k.conkey)
                    where k.contype = 'f' and k.conrelid = format('public.%I', r.tbl)::regclass and a.attname = r.col) then
      execute format('alter table public.%I add constraint %I foreign key (%I) references public.%I (id) on delete %s not valid',
                     r.tbl, r.tbl || '_' || r.col || '_fkey', r.col, r.tgt, r.act);
      execute format('alter table public.%I validate constraint %I', r.tbl, r.tbl || '_' || r.col || '_fkey');
    end if;
    execute format('create index if not exists %I on public.%I (%I) where %I is not null', 'ix_' || r.tbl || '_' || r.col, r.tbl, r.col, r.col);
  end loop;
end $$;

commit;
