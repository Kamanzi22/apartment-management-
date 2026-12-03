-- ROLLBACK for 22: puts back the 10-argument replace_tenancy. Deploy app code that no longer
-- sends p_paid_at_move_in to replace_tenancy FIRST.
drop function if exists public.replace_tenancy(uuid, date, uuid, text, text, uuid, date, numeric, numeric, date, boolean);
create function public.replace_tenancy(
  p_old_lease uuid, p_move_out date, p_tenant uuid, p_full_name text, p_phone text, p_unit uuid,
  p_move_in date, p_rent numeric, p_deposit numeric, p_lease_end date
)
returns uuid language plpgsql security definer set search_path to 'public'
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
                              p_move_in, p_rent, p_deposit, p_lease_end);
end;
$function$;
revoke all on function public.replace_tenancy(uuid, date, uuid, text, text, uuid, date, numeric, numeric, date) from public, anon;
grant execute on function public.replace_tenancy(uuid, date, uuid, text, text, uuid, date, numeric, numeric, date) to authenticated, service_role;
notify pgrst, 'reload schema';
