-- Quotes are one transaction, including manual inquiries. A new revision of a sent
-- contract gets its own link. Existing signed records keep their original token.
alter table public.contracts
  add column revision integer not null default 1,
  add column custom_price boolean,
  add column auto_deposit boolean;

create function public.save_quote(p_booking uuid,p_contract uuid,p_revision integer,p_form jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  f public.contracts;
  prev public.contracts;
  saved public.contracts;
  bid uuid := p_booking;
begin
  if not public.is_admin() then raise exception 'Admin access required'; end if;
  f := jsonb_populate_record(null::public.contracts,p_form);
  if f.total <> f.package_price + f.travel_fee - f.discount
     or f.deposit not between 1 and f.total or f.total <= 0 then
    raise exception 'Review the total and deposit.';
  end if;
  if coalesce(f.event_time,'') !~ '^([1-9]|1[0-2]):[0-5][0-9] (AM|PM)$'
    or f.event_date < (now() at time zone 'America/New_York')::date
    or coalesce(trim(f.terms),'')='' then
    raise exception 'Check event time, date and terms.';
  end if;
  if bid is null then
    insert into public.bookings(source,status,name,email,phone,event_type,event_date,event_time,venue,package,hours,quoted_total,backdrop)
    values('admin','accepted',trim(f.client_name),nullif(trim(f.client_email),''),nullif(trim(f.client_phone),''),nullif(f.event_type,''),f.event_date,f.event_time,nullif(trim(f.venue_address),''),f.package,f.hours,f.package_price,f.backdrop)
    returning id into bid;
  else
    perform 1 from public.bookings where id=bid and status in ('new','accepted','rescheduled') for update;
    if not found then raise exception 'Booking unavailable or already confirmed.'; end if;
    select * into prev from public.contracts where booking_id=bid and status<>'void' for update;
    if prev.id is distinct from p_contract or prev.revision is distinct from p_revision or prev.status='signed' then
      raise exception 'This agreement has changed. Reopen the booking.';
    end if;
    update public.bookings set name=trim(f.client_name),email=nullif(trim(f.client_email),''),phone=nullif(trim(f.client_phone),''),
      event_type=nullif(f.event_type,''),event_date=f.event_date,event_time=f.event_time,venue=nullif(trim(f.venue_address),''),
      package=f.package,hours=f.hours,quoted_total=f.package_price,backdrop=f.backdrop where id=bid;
  end if;
  if prev.id is not null then
    update public.contracts set status='void' where id=prev.id;
  end if;
  insert into public.contracts(booking_id,revision,client_name,client_email,client_phone,event_type,event_date,event_time,
    venue_name,venue_address,guest_count,package,package_name,hours,package_price,travel_fee,discount,total,deposit,
    backdrop,notes,terms,custom_price,auto_deposit)
  values(bid,coalesce(prev.revision,0)+1,trim(f.client_name),coalesce(trim(f.client_email),''),nullif(trim(f.client_phone),''),nullif(f.event_type,''),f.event_date,f.event_time,
    f.venue_name,trim(f.venue_address),f.guest_count,f.package,f.package_name,f.hours,f.package_price,f.travel_fee,f.discount,f.total,f.deposit,
    f.backdrop,f.notes,f.terms,(p_form->>'custom')::boolean,(p_form->>'autoDeposit')::boolean)
  returning * into saved;
  insert into public.booking_events(booking_id,kind,detail) values(bid,'quote_saved',jsonb_build_object('revision',saved.revision,'total',saved.total));
  return jsonb_build_object('booking_id',bid,'id',saved.id,'revision',saved.revision);
end $$;
revoke all on function public.save_quote(uuid,uuid,integer,jsonb) from public;
grant execute on function public.save_quote(uuid,uuid,integer,jsonb) to authenticated;

-- Interpret old free-text times conservatively when a time cannot be determined.
create function public.service_window(d date,t text,h integer) returns tsrange
language plpgsql immutable set search_path='' as $$
declare start_at timestamp;
begin
  if coalesce(trim(t),'') !~* '^((0?[1-9]|1[0-2]):[0-5][0-9] *(am|pm)|([01]?[0-9]|2[0-3]):[0-5][0-9])$' then
    return tsrange(d::timestamp,(d+1)::timestamp,'[)');
  end if;
  start_at:=d+t::time;
  return tsrange(start_at-interval '1 hour',case when h=5 then greatest((d+1)::timestamp,start_at+interval '5 hours')
    else start_at+h*interval '1 hour' end,'[)');
end $$;

create function public.guard_reservation() returns trigger language plpgsql
security definer set search_path='' as $$
begin
  if new.status='signed' and new.payment_status='pending' and old.payment_status='pending' and old.payment_method is distinct from new.payment_method then
    raise exception 'A payment is already pending.';
  end if;
  if old.status='signed' and old.payment_status='paid' and new.status='void' then
    raise exception 'Retain the paid agreement and record an amendment.';
  end if;
  if new.status='signed' and old.status='sent' and coalesce(new.signature_data,'')='' then
    raise exception 'Add a signature first.';
  end if;
  if new.status='signed' and new.payment_status='paid' and old.payment_status<>'paid' then
    if new.deposit<=0 or new.paid_amount is distinct from new.deposit or new.deposit>new.total then
      raise exception 'The payment must match the deposit.';
    end if;
    perform pg_advisory_xact_lock(927531);
    if exists(select 1 from public.contracts c where c.id<>new.id and c.status='signed' and c.payment_status='paid'
      and public.service_window(c.event_date,c.event_time,c.hours) && public.service_window(new.event_date,new.event_time,new.hours)) then
      raise exception 'A reserved event overlaps this time. Review the payment and contact the client.';
    end if;
    update public.bookings set status='confirmed' where id=new.booking_id and status in ('new','accepted','rescheduled','confirmed');
    if not found then raise exception 'Booking closed. Review the payment.'; end if;
  end if;
  return new;
end $$;
create trigger reservation_check after update of status,payment_status on public.contracts
for each row execute function public.guard_reservation();

create function public.guard_booking() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if tg_op='DELETE' then
    if exists(select 1 from public.contracts where booking_id=old.id) then raise exception 'Keep bookings with agreement history.'; end if;
    return old;
  end if;
  if new.status='confirmed' and old.status<>'confirmed' and not exists(
    select 1 from public.contracts where booking_id=new.id and status='signed' and payment_status='paid'
      and deposit>0 and paid_amount>=deposit
  ) then raise exception 'Signature and verified deposit required.'; end if;
  if (new.event_date,new.event_time,new.hours) is distinct from (old.event_date,old.event_time,old.hours)
    and exists(select 1 from public.contracts where booking_id=new.id and status='signed') then
    raise exception 'A signed event requires a written amendment.';
  end if;
  return new;
end $$;
create trigger protect_booking before update or delete on public.bookings for each row execute function public.guard_booking();


-- Recheck availability before issuing a payment link. A second check at receipt
-- time handles two customers completing checkout concurrently.
create function public.check_availability() returns trigger language plpgsql
security definer set search_path='' as $$
begin
  if new.status='signed' and new.payment_status<>'paid' and
     (old.status='sent' or (new.payment_status='pending' and old.payment_status='unpaid')) and exists(
       select 1 from public.contracts c where c.id<>new.id and c.status='signed' and c.payment_status='paid'
       and public.service_window(c.event_date,c.event_time,c.hours) && public.service_window(new.event_date,new.event_time,new.hours)
     ) then
    raise exception 'This time is no longer available. Please contact Treasure Booths.';
  end if;
  return new;
end $$;
create trigger check_availability before update of status,payment_status on public.contracts
for each row execute function public.check_availability();
