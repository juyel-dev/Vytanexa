-- Doctor-level fee range (doctors.consultation_fee_min/max, used on list cards, home and the profile bar)
-- is derived from the active chambers' fees, so it can never contradict a chamber card.
-- Chamber fees may differ per chamber. When no active chamber has a fee, the manually entered
-- doctor-level range is kept as a fallback.

create or replace function public.recalc_doctor_fee(p_doctor_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_min numeric;
  v_max numeric;
begin
  select min(consultation_fee), max(consultation_fee)
    into v_min, v_max
    from chambers
   where doctor_id = p_doctor_id
     and deleted_at is null
     and is_active
     and consultation_fee is not null
     and consultation_fee > 0;

  if v_min is not null then
    update doctors
       set consultation_fee_min = v_min,
           consultation_fee_max = v_max
     where id = p_doctor_id
       and (consultation_fee_min is distinct from v_min or consultation_fee_max is distinct from v_max);
  end if;
end;
$$;

create or replace function public.trg_chambers_sync_doctor_fee()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op in ('UPDATE', 'DELETE') then
    perform public.recalc_doctor_fee(old.doctor_id);
  end if;
  if tg_op in ('INSERT', 'UPDATE') then
    perform public.recalc_doctor_fee(new.doctor_id);
  end if;
  return null;
end;
$$;

drop trigger if exists chambers_sync_doctor_fee on public.chambers;
create trigger chambers_sync_doctor_fee
  after insert or update or delete on public.chambers
  for each row execute function public.trg_chambers_sync_doctor_fee();

-- Manual edits of the doctor-level range must not override chamber-derived fees.
create or replace function public.trg_doctors_keep_chamber_fee()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_min numeric;
  v_max numeric;
begin
  select min(consultation_fee), max(consultation_fee)
    into v_min, v_max
    from chambers
   where doctor_id = new.id
     and deleted_at is null
     and is_active
     and consultation_fee is not null
     and consultation_fee > 0;
  if v_min is not null then
    new.consultation_fee_min := v_min;
    new.consultation_fee_max := v_max;
  end if;
  return new;
end;
$$;

drop trigger if exists doctors_keep_chamber_fee on public.doctors;
create trigger doctors_keep_chamber_fee
  before update on public.doctors
  for each row execute function public.trg_doctors_keep_chamber_fee();

-- Backfill
select public.recalc_doctor_fee(id) from public.doctors;
