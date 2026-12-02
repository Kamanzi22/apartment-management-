-- 22: Replace tenant can also record the move-in month and deposit as collected.
--
-- 21 added p_paid_at_move_in to attach_tenant (Add Tenant). replace_tenancy calls attach_tenant
-- with 8 arguments, so a replaced tenant always started owing their first month. This passes the
-- flag through. The old 10-argument version is dropped (not overloaded) so PostgREST has one
-- function to pick; existing 10-argument callers (the replace-tenancy Edge Function) get the
-- default false and keep working unchanged.
--
-- Safe to run again. Rollback: 22_rollback.sql.

drop function if exists public.replace_tenancy(uuid, date, uuid, text, text, uuid, date, numeric, numeric, date);
drop function if exists public.replace_tenancy(uuid, date, uuid, text, text, uuid, date, numeric, numeric, date, boolean);

create function public.replace_tenancy(
  p_old_lease uuid, p_move_out date, p_tenant uuid, p_full_name text, p_phone text, p_unit uuid,
  p_move_in date, p_rent numeric, p_deposit numeric, p_lease_end date,
  p_paid_at_move_in boolean default false
)
returns uuid
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  if not public.caller_is_admin() then
    raise exception 'Not authorized' using errcode = '42501';
  end if;
  if not exists (select 1 from public.leases where id = p_old_lease and unit_id = p_unit) then
    raise exception 'The outgoing lease is not on this unit';
  end if;
  perform public.end_tenancy(p_old_lease, p_move_out);
  return public.attach_tenant(p_tenant, p_full_name, p_phone, p_unit,
                              p_move_in, p_rent, p_deposit, p_lease_end, p_paid_at_move_in);
end;
$function$;

revoke all on function public.replace_tenancy(uuid, date, uuid, text, text, uuid, date, numeric, numeric, date, boolean) from public, anon;
grant execute on function public.replace_tenancy(uuid, date, uuid, text, text, uuid, date, numeric, numeric, date, boolean) to authenticated, service_role;

notify pgrst, 'reload schema';
