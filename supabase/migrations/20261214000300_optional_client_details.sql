-- Let the admin start a contract without the client's email, phone, address or occasion.
-- The client fills in whatever is missing on their contract page when they sign.

-- Bookings: contact and address may be blank when the admin creates them.
alter table public.bookings alter column email drop not null;
alter table public.bookings alter column phone drop not null;
alter table public.bookings alter column venue drop not null;
alter table public.bookings drop constraint if exists bookings_email_check;
alter table public.bookings add constraint bookings_email_check
  check (email is null or (char_length(email) between 3 and 200 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'));
alter table public.bookings drop constraint if exists bookings_phone_check;
alter table public.bookings add constraint bookings_phone_check check (phone is null or char_length(phone) between 1 and 30);
alter table public.bookings drop constraint if exists bookings_venue_check;
alter table public.bookings add constraint bookings_venue_check check (venue is null or char_length(venue) between 1 and 300);

-- The public website form must still send all three; only the admin may leave them blank.
drop policy if exists "public can submit a booking request" on public.bookings;
create policy "public can submit a booking request" on public.bookings
  for insert to anon, authenticated
  with check (
    status = 'new' and admin_notes is null and received_email_sent_at is null and event_date >= current_date - 1
    and ((email is not null and phone is not null and venue is not null) or (select public.is_admin()))
  );

-- Signing: the client may add details the admin left blank (never overwrite what is there).
drop function if exists public.sign_contract(text, text, text, text);
create or replace function public.sign_contract(
  p_token text, p_name text, p_user_agent text default null, p_signature text default null, p_details jsonb default null
) returns json
language plpgsql security definer set search_path = public as $$
declare
  v_contract public.contracts;
  v_name text := btrim(coalesce(p_name, ''));
  v_email text := lower(btrim(coalesce(p_details->>'client_email', '')));
  v_phone text := btrim(coalesce(p_details->>'client_phone', ''));
  v_address text := btrim(coalesce(p_details->>'venue_address', ''));
  v_type text := btrim(coalesce(p_details->>'event_type', ''));
begin
  if char_length(v_name) < 2 or char_length(v_name) > 100 then
    raise exception 'Please type your full name to sign.';
  end if;
  if p_signature is not null and (p_signature not like 'data:image/png;base64,%' or char_length(p_signature) > 300000) then
    raise exception 'That signature could not be saved. Please clear it and sign again.';
  end if;
  if v_email <> '' and (char_length(v_email) > 200 or v_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$') then
    raise exception 'Please check your email address.';
  end if;
  if char_length(v_phone) > 30 or char_length(v_address) > 300 or char_length(v_type) > 60 then
    raise exception 'One of your details is too long.';
  end if;

  select * into v_contract from public.contracts
   where char_length(coalesce(p_token, '')) = 64 and token = p_token and status = 'sent' for update;
  if v_contract.id is null then
    raise exception 'This contract is not open for signing.';
  end if;

  -- Fill only what is blank, then require the essentials.
  if coalesce(btrim(v_contract.client_email), '') = '' then v_contract.client_email := v_email; end if;
  if coalesce(btrim(v_contract.client_phone), '') = '' then v_contract.client_phone := nullif(v_phone, ''); end if;
  if coalesce(btrim(v_contract.venue_address), '') = '' then v_contract.venue_address := nullif(v_address, ''); end if;
  if coalesce(btrim(v_contract.event_type), '') = '' then v_contract.event_type := nullif(v_type, ''); end if;
  if coalesce(v_contract.client_email, '') = '' then raise exception 'Please add your email address.'; end if;
  if coalesce(v_contract.client_phone, '') = '' then raise exception 'Please add your phone number.'; end if;
  if coalesce(v_contract.venue_address, '') = '' then raise exception 'Please add the event address.'; end if;

  update public.contracts
     set status = 'signed', signed_at = now(), signer_name = v_name, signer_user_agent = left(p_user_agent, 300),
         signature_data = p_signature, client_email = v_contract.client_email, client_phone = v_contract.client_phone,
         venue_address = v_contract.venue_address, event_type = v_contract.event_type
   where id = v_contract.id and status = 'sent'
  returning * into v_contract;

  update public.bookings
     set email = coalesce(email, v_contract.client_email), phone = coalesce(phone, v_contract.client_phone),
         venue = coalesce(venue, v_contract.venue_address), event_type = coalesce(event_type, v_contract.event_type)
   where id = v_contract.booking_id;

  insert into public.booking_events (booking_id, kind, detail)
  values (v_contract.booking_id, 'contract_signed', json_build_object('signer_name', v_name, 'signed_at', v_contract.signed_at)::jsonb);
  return public.get_contract(p_token);
end $$;
revoke all on function public.sign_contract(text, text, text, text, jsonb) from public;
grant execute on function public.sign_contract(text, text, text, text, jsonb) to anon, authenticated;
