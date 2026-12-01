-- ROLLBACK for 0038_seat_limit_enforcement.sql. Manual, one transaction. NOT applied by any agent.
-- Removes the database seat checks; the app-level check in inviteMember stays. No data is touched.
begin;
drop trigger if exists a20_invitations_seat_limit on public.invitations;
drop trigger if exists a20_memberships_seat_limit on public.memberships;
drop function if exists private.enforce_seat_limit();
drop function if exists private.tenant_seat_limit(uuid);
commit;
