-- Rollback for 0049. The seeding fix is deliberately not reverted (the previous definition cannot run).
drop function if exists public.user_can_read(uuid, uuid, text, uuid);
