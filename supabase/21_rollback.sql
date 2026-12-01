-- ROLLBACK for 21_move_in_payment.sql. Puts back the 8-argument attach_tenant (as in 11/17) and
-- drops leases.deposit_paid_at. Payments already recorded "Collected at move-in" stay: they are
-- real confirmed payments. Deploy app code that no longer sends p_paid_at_move_in FIRST.

drop function if exists public.attach_tenant(uuid, text, text, uuid, date, numeric, numeric, date, boolean);

create function public.attach_tenant(
  p_tenant uuid, p_full_name text, p_phone text, p_unit uuid, p_move_in date,
  p_rent numeric, p_deposit numeric, p_lease_end date
)
returns uuid
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_profile public.profiles%rowtype;
  v_lease uuid;
begin
  if not public.caller_is_admin() then
    raise exception 'Not authorized' using errcode = '42501';
  end if;
  if coalesce(trim(p_full_name), '') = '' then raise exception 'Full name is required'; end if;
  if p_move_in is null then raise exception 'Move-in date is required'; end if;
  if p_rent is null or p_rent <= 0 then raise exception 'Monthly rent must be more than zero'; end if;
  if p_lease_end is not null and p_lease_end < p_move_in then
    raise exception 'Lease end cannot be before move-in';
  end if;

  perform 1 from public.units where id = p_unit for update;
  if not found then raise exception 'Unit not found'; end if;
  if exists (select 1 from public.leases where unit_id = p_unit and status = 'active') then
    raise exception 'This unit already has an active tenant';
  end if;

  select * into v_profile from public.profiles where id = p_tenant for update;
  if found then
    if v_profile.role <> 'tenant' then
      raise exception 'That email is already in use by a non-tenant account.';
    end if;
    if v_profile.unit_id is not null
       or exists (select 1 from public.leases where tenant_id = p_tenant and status = 'active') then
      raise exception 'That email belongs to a tenant currently assigned to another unit.';
    end if;
    update public.profiles
       set full_name = trim(p_full_name), phone = nullif(trim(coalesce(p_phone, '')), ''), unit_id = p_unit
     where id = p_tenant;
  else
    insert into public.profiles (id, role, full_name, phone, unit_id)
    values (p_tenant, 'tenant', trim(p_full_name), nullif(trim(coalesce(p_phone, '')), ''), p_unit);
  end if;

  insert into public.leases (unit_id, tenant_id, move_in_date, rent_due_day, monthly_rent,
                             deposit_amount, lease_start, lease_end, status)
  values (p_unit, p_tenant, p_move_in, extract(day from p_move_in)::int, p_rent,
          coalesce(p_deposit, 0), p_move_in, p_lease_end, 'active')
  returning id into v_lease;

  update public.units set status = 'occupied', monthly_rent = p_rent where id = p_unit;
  return v_lease;
end;
$function$;

revoke all on function public.attach_tenant(uuid, text, text, uuid, date, numeric, numeric, date) from public, anon;
grant execute on function public.attach_tenant(uuid, text, text, uuid, date, numeric, numeric, date) to authenticated, service_role;

alter table public.leases drop column if exists deposit_paid_at;

notify pgrst, 'reload schema';
