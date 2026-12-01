-- ROLLBACK for 0044_soft_delete_policy.sql. Manual, one transaction. NOT applied by any agent. Drops a documentation table only.
begin;
drop table if exists public.soft_delete_policy;
commit;
