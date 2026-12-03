-- 0050: stop the five-minute schema reload (speed).
-- private.maintenance() runs every 5 minutes and calls ensure_month_partitions(), which ran
-- "alter table ... enable row level security" and "revoke" on every partition every time, even when nothing had to change.
-- DDL fires the pgrst_ddl_watch event trigger, so PostgREST reloaded its schema cache and reset its pool every 5 minutes
-- (postgrest_logs 3 Dec 2026 16:20-16:45Z: "Schema cache queried in" 544 to 1592 ms, once 8528 ms). API requests wait while that runs.
-- Now the statements run only when a partition is new or has drifted. Same signature; existing grants are kept.
create or replace function private.ensure_month_partitions(p_parent regclass, p_from date, p_months int) returns int
language plpgsql security definer set search_path = '' as $$
declare i int; v_start date; v_name text; v_rel regclass; v_made int := 0;
begin
  for i in 0 .. greatest(p_months, 1) - 1 loop
    v_start := (date_trunc('month', p_from) + make_interval(months => i))::date;
    v_name := (select c.relname from pg_class c where c.oid = p_parent) || '_p' || to_char(v_start, 'YYYYMM');
    if to_regclass(format('public.%I', v_name)) is null then
      execute format('create table public.%I partition of %s for values from (%L) to (%L)',
                     v_name, p_parent, v_start, (v_start + interval '1 month')::date);
      v_made := v_made + 1;
    end if;
    v_rel := to_regclass(format('public.%I', v_name));
    if not (select c.relrowsecurity from pg_class c where c.oid = v_rel) then
      execute format('alter table public.%I enable row level security', v_name);
    end if;
    if exists (select 1 from pg_class c, lateral aclexplode(c.relacl) a join pg_roles r on r.oid = a.grantee
               where c.oid = v_rel and r.rolname in ('anon', 'authenticated')) then
      execute format('revoke all on public.%I from anon, authenticated', v_name);
    end if;
  end loop;
  return v_made;
end $$;
