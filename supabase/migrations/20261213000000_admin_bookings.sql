-- Treasure Booths: bookings, admin access, activity log and client contracts.
--
-- Security model
--   * The public (anon key) can only INSERT a new booking, and only a fixed set of columns.
--     It can never read, update or delete bookings.
--   * Admins are the emails listed in public.admin_users. That table is not readable by anyone
--     but the service role, so the admin email never ships in the site or the repo.
--     Add yourself once in the SQL editor:  insert into public.admin_users (email) values ('you@example.com');
--   * Clients read and sign their contract only through the get_contract / sign_contract
--     functions, which need the contract's secret token.

-- ---------------------------------------------------------------- helpers
create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------------------------------------------------------------- admins
create table if not exists public.admin_users (
  email text primary key check (email = lower(email))
);
alter table public.admin_users enable row level security;
-- No policies on purpose: only the service role (dashboard, edge functions) can see this table.
revoke all on public.admin_users from anon, authenticated;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.admin_users a
    where a.email = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- ---------------------------------------------------------------- bookings
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  status text not null default 'new'
    check (status in ('new', 'accepted', 'declined', 'rescheduled', 'confirmed', 'completed', 'cancelled')),
  name text not null check (char_length(name) between 1 and 100),
  email text not null check (char_length(email) between 3 and 200 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone text not null check (char_length(phone) between 1 and 30),
  event_type text check (char_length(event_type) <= 60),
  event_date date not null,
  event_time text check (char_length(event_time) <= 20),
  venue text not null check (char_length(venue) between 1 and 300),
  package text not null check (package in ('prints', 'digital')),
  hours smallint not null check (hours between 2 and 5),
  quoted_total integer check (quoted_total between 0 and 100000),
  promo text check (char_length(promo) <= 160),
  backdrop text check (char_length(backdrop) <= 250),
  notes text check (char_length(notes) <= 2000),
  admin_notes text check (char_length(admin_notes) <= 5000),
  received_email_sent_at timestamptz,
  source text not null default 'website' check (char_length(source) <= 40)
);
create index if not exists bookings_event_date_idx on public.bookings (event_date);
create index if not exists bookings_status_idx on public.bookings (status);
create index if not exists bookings_created_at_idx on public.bookings (created_at desc);

drop trigger if exists bookings_touch on public.bookings;
create trigger bookings_touch before update on public.bookings
  for each row execute function public.touch_updated_at();

alter table public.bookings enable row level security;

-- Column-level grants: the public may only supply these columns when inserting.
revoke all on public.bookings from anon, authenticated;
grant insert (id, name, email, phone, event_type, event_date, event_time, venue, package, hours, quoted_total, promo, backdrop, notes)
  on public.bookings to anon, authenticated;
grant select, update, delete on public.bookings to authenticated;

drop policy if exists "public can submit a booking request" on public.bookings;
create policy "public can submit a booking request" on public.bookings
  for insert to anon, authenticated
  with check (status = 'new' and admin_notes is null and received_email_sent_at is null and event_date >= current_date - 1);

drop policy if exists "admin reads bookings" on public.bookings;
create policy "admin reads bookings" on public.bookings
  for select to authenticated using ((select public.is_admin()));

drop policy if exists "admin updates bookings" on public.bookings;
create policy "admin updates bookings" on public.bookings
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

drop policy if exists "admin deletes bookings" on public.bookings;
create policy "admin deletes bookings" on public.bookings
  for delete to authenticated using ((select public.is_admin()));

-- ---------------------------------------------------------------- activity log
create table if not exists public.booking_events (
  id bigint generated always as identity primary key,
  booking_id uuid not null references public.bookings (id) on delete cascade,
  created_at timestamptz not null default now(),
  kind text not null check (char_length(kind) <= 40),
  detail jsonb not null default '{}'::jsonb
);
create index if not exists booking_events_booking_idx on public.booking_events (booking_id, created_at desc);
alter table public.booking_events enable row level security;
revoke all on public.booking_events from anon, authenticated;
grant select, insert on public.booking_events to authenticated;

drop policy if exists "admin reads events" on public.booking_events;
create policy "admin reads events" on public.booking_events
  for select to authenticated using ((select public.is_admin()));
drop policy if exists "admin writes events" on public.booking_events;
create policy "admin writes events" on public.booking_events
  for insert to authenticated with check ((select public.is_admin()));

-- ---------------------------------------------------------------- contracts
create table if not exists public.contracts (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id) on delete cascade,
  -- 64 random hex characters; the client link is https://treasurebooths.com/contract/#<token>
  token text not null unique default (replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '')),
  status text not null default 'draft' check (status in ('draft', 'sent', 'signed', 'void')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  client_name text not null check (char_length(client_name) between 1 and 100),
  client_email text not null check (char_length(client_email) <= 200),
  client_phone text check (char_length(client_phone) <= 30),
  event_type text check (char_length(event_type) <= 60),
  event_date date not null,
  event_time text check (char_length(event_time) <= 20),
  venue_name text check (char_length(venue_name) <= 200),
  venue_address text check (char_length(venue_address) <= 300),
  guest_count integer check (guest_count between 0 and 100000),
  package text not null check (package in ('prints', 'digital')),
  package_name text not null check (char_length(package_name) <= 80),
  hours smallint not null check (hours between 2 and 5),
  package_price integer not null check (package_price between 0 and 100000),
  travel_fee integer not null default 0 check (travel_fee between 0 and 100000),
  discount integer not null default 0 check (discount between 0 and 100000),
  total integer not null check (total between 0 and 200000),
  deposit integer not null default 0 check (deposit between 0 and 200000),
  backdrop text check (char_length(backdrop) <= 250),
  notes text check (char_length(notes) <= 4000),
  terms text check (char_length(terms) <= 20000),
  sent_at timestamptz,
  signed_at timestamptz,
  signer_name text check (char_length(signer_name) <= 100),
  signer_user_agent text check (char_length(signer_user_agent) <= 300),
  signature_data text check (char_length(signature_data) <= 300000),  -- drawn signature as a PNG data URL
  -- Deposit payment: Square card checkout or Zelle (confirmed by hand in the admin).
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid', 'pending', 'paid')),
  payment_method text check (payment_method in ('square', 'zelle', 'cash', 'other')),
  paid_amount integer check (paid_amount between 0 and 200000),
  paid_at timestamptz,
  square_payment_link_id text,
  square_order_id text,
  square_payment_url text,
  -- When the follow-up emails went out (each is sent once).
  signed_email_sent_at timestamptz,
  zelle_notified_at timestamptz,
  receipt_email_sent_at timestamptz
);
create index if not exists contracts_square_order_idx on public.contracts (square_order_id);

create index if not exists contracts_booking_idx on public.contracts (booking_id, created_at desc);
-- At most one live (not voided) contract per booking; void the old one to issue a new one.
create unique index if not exists contracts_one_live_per_booking on public.contracts (booking_id) where status <> 'void';

drop trigger if exists contracts_touch on public.contracts;
create trigger contracts_touch before update on public.contracts
  for each row execute function public.touch_updated_at();

-- A signed contract is a record: its terms and signature never change. Only its payment fields
-- can be updated, and it can be voided.
create or replace function public.protect_signed_contract() returns trigger
language plpgsql set search_path = public as $$
declare
  keep public.contracts;
begin
  if old.status = 'signed' then
    if new.status not in ('signed', 'void') then
      raise exception 'A signed contract cannot be changed. Void it and make a new one.';
    end if;
    keep := old;
    keep.status := new.status;
    keep.payment_status := new.payment_status;
    keep.payment_method := new.payment_method;
    keep.paid_amount := new.paid_amount;
    keep.paid_at := new.paid_at;
    keep.square_payment_link_id := new.square_payment_link_id;
    keep.square_order_id := new.square_order_id;
    keep.square_payment_url := new.square_payment_url;
    keep.signed_email_sent_at := new.signed_email_sent_at;
    keep.zelle_notified_at := new.zelle_notified_at;
    keep.receipt_email_sent_at := new.receipt_email_sent_at;
    keep.updated_at := now();
    return keep;
  end if;
  return new;
end $$;
drop trigger if exists contracts_protect_signed on public.contracts;
create trigger contracts_protect_signed before update on public.contracts
  for each row execute function public.protect_signed_contract();

alter table public.contracts enable row level security;
revoke all on public.contracts from anon, authenticated;
grant select, insert, update, delete on public.contracts to authenticated;

drop policy if exists "admin manages contracts" on public.contracts;
create policy "admin manages contracts" on public.contracts
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- Client view of one contract, by its secret token. Drafts and voided contracts are hidden.
create or replace function public.get_contract(p_token text) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'status', c.status, 'client_name', c.client_name, 'client_email', c.client_email, 'client_phone', c.client_phone,
    'event_type', c.event_type, 'event_date', c.event_date, 'event_time', c.event_time,
    'venue_name', c.venue_name, 'venue_address', c.venue_address, 'guest_count', c.guest_count,
    'package', c.package, 'package_name', c.package_name, 'hours', c.hours,
    'package_price', c.package_price, 'travel_fee', c.travel_fee, 'discount', c.discount,
    'total', c.total, 'deposit', c.deposit, 'backdrop', c.backdrop, 'notes', c.notes, 'terms', c.terms,
    'sent_at', c.sent_at, 'signed_at', c.signed_at, 'signer_name', c.signer_name, 'signature_data', c.signature_data,
    'payment_status', c.payment_status, 'payment_method', c.payment_method, 'paid_amount', c.paid_amount, 'paid_at', c.paid_at
  )
  from public.contracts c
  where char_length(coalesce(p_token, '')) = 64 and c.token = p_token and c.status in ('sent', 'signed');
$$;
revoke all on function public.get_contract(text) from public;
grant execute on function public.get_contract(text) to anon, authenticated;

-- Client e-signature: full name, drawn signature (optional), server timestamp and browser user agent.
create or replace function public.sign_contract(p_token text, p_name text, p_user_agent text default null, p_signature text default null) returns json
language plpgsql security definer set search_path = public as $$
declare
  v_contract public.contracts;
  v_name text := btrim(coalesce(p_name, ''));
begin
  if char_length(v_name) < 2 or char_length(v_name) > 100 then
    raise exception 'Please type your full name to sign.';
  end if;
  if p_signature is not null and (p_signature not like 'data:image/png;base64,%' or char_length(p_signature) > 300000) then
    raise exception 'That signature could not be saved. Please clear it and sign again.';
  end if;
  update public.contracts
     set status = 'signed', signed_at = now(), signer_name = v_name, signer_user_agent = left(p_user_agent, 300), signature_data = p_signature
   where char_length(coalesce(p_token, '')) = 64 and token = p_token and status = 'sent'
  returning * into v_contract;
  if v_contract.id is null then
    raise exception 'This contract is not open for signing.';
  end if;
  insert into public.booking_events (booking_id, kind, detail)
  values (v_contract.booking_id, 'contract_signed', json_build_object('signer_name', v_name, 'signed_at', v_contract.signed_at)::jsonb);
  return public.get_contract(p_token);
end $$;
revoke all on function public.sign_contract(text, text, text, text) from public;
grant execute on function public.sign_contract(text, text, text, text) to anon, authenticated;

-- Client chose to pay the deposit by Zelle: mark it pending until the admin confirms it arrived.
create or replace function public.choose_zelle(p_token text) returns json
language plpgsql security definer set search_path = public as $$
declare
  v_contract public.contracts;
begin
  update public.contracts
     set payment_method = 'zelle', payment_status = 'pending'
   where char_length(coalesce(p_token, '')) = 64 and token = p_token and status = 'signed' and payment_status <> 'paid'
  returning * into v_contract;
  if v_contract.id is null then
    raise exception 'This contract is not ready for payment.';
  end if;
  insert into public.booking_events (booking_id, kind, detail)
  values (v_contract.booking_id, 'zelle_chosen', json_build_object('amount', v_contract.deposit)::jsonb);
  return public.get_contract(p_token);
end $$;
revoke all on function public.choose_zelle(text) from public;
grant execute on function public.choose_zelle(text) to anon, authenticated;
