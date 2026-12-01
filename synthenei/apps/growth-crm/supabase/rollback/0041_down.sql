-- ROLLBACK for 0041_audit_fk_integrity.sql. Manual, one transaction. NOT applied by any agent. No data is touched.
begin;
do $$
declare r record;
begin
  for r in select * from (values
      ('api_keys', 'created_by'), ('import_jobs', 'created_by'), ('integrations', 'connected_by'), ('payments', 'created_by'),
      ('webhook_endpoints', 'created_by'), ('org_admin_policies', 'updated_by'), ('platform_admin_sessions', 'revoked_by'),
      ('oauth_states', 'user_id'), ('idempotency_keys', 'key_id')) as v(tbl, col) loop
    execute format('alter table public.%I drop constraint if exists %I', r.tbl, r.tbl || '_' || r.col || '_fkey');
    execute format('drop index if exists public.%I', 'ix_' || r.tbl || '_' || r.col);
  end loop;
end $$;
commit;
