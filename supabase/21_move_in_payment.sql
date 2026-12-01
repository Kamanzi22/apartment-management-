-- 21: First month's rent and deposit collected at move-in (Add Tenant checkbox).
--
-- Before: attach_tenant only wrote the lease, so the move-in month always showed as owed
-- (rent_due_day = the move-in day, so it is due at once), even when the landlord had collected
-- the first month in person. rent_ledger_range counts a month as paid only from CONFIRMED rows
-- in public.payments for that lease and period_month, so that is what is written here.
--
-- What this adds:
--   * leases.deposit_paid_at   timestamptz, null = not recorded as received.
--   * attach_tenant(..., p_paid_at_move_in boolean default false). When true, in the same
--     transaction as the lease:
--       - one CONFIRMED payment for the move-in month (period_month = move-in YYYY-MM) for the
--         monthly rent, dated at move-in (Kigali midnight), reviewed by the calling landlord,
--         note "Collected at move-in". The same columns reviewPayment / confirm-payment set.
--       - deposit_paid_at = now() when the deposit is more than zero.
--     When false (the default) it behaves exactly as before.
--
-- The old 8-argument function is dropped (not overloaded): with two versions PostgREST could not
-- choose between them for the existing 8-argument calls. Existing callers (the web
-- createTenantAccount / replaceTenant actions and the add-tenant / replace-tenancy Edge
-- Functions) send 8 named arguments and get the default, so they keep working unchanged.
--
-- Safe to run again. Rollback: 21_rollback.sql.

alter table public.leases add column if not exists deposit_paid_at timestamptz;

comment on column public.leases.deposit_paid_at is
  'When the landlord recorded the deposit as received (null = not recorded). Set by attach_tenant(p_paid_at_move_in => true).';

drop function if exists public.attach_tenant(uuid, text, text, uuid, date, numeric, numeric, date);
drop function if exists public.attach_tenant(uuid, text, text, uuid, date, numeric, numeric, date, boolean);

create function public.attach_tenant(
  p_tenant uuid, p_full_name text, p_phone text, p_unit uuid, p_move_in date,
  p_rent numeric, p_deposit numeric, p_lease_end date,
  p_paid_at_move_in boolean default false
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

  -- First month's rent and deposit already collected in person.
  if coalesce(p_paid_at_move_in, false) then
    insert into public.payments (lease_id, tenant_id, period_month, amount, status,
                                 submitted_at, reviewed_by, reviewed_at, landlord_notes)
    values (v_lease, p_tenant, to_char(p_move_in, 'YYYY-MM'), p_rent, 'confirmed',
            (p_move_in::timestamp at time zone 'Africa/Kigali'), auth.uid(), now(),
            'Collected at move-in');
    if coalesce(p_deposit, 0) > 0 then
      update public.leases set deposit_paid_at = now() where id = v_lease;
    end if;
  end if;

  return v_lease;
end;
$function$;

-- Same access as the function it replaces: signed-in callers (it checks caller_is_admin itself)
-- and the service role; not anon / public.
revoke all on function public.attach_tenant(uuid, text, text, uuid, date, numeric, numeric, date, boolean) from public, anon;
grant execute on function public.attach_tenant(uuid, text, text, uuid, date, numeric, numeric, date, boolean) to authenticated, service_role;

notify pgrst, 'reload schema';
