-- Card deposits through Stripe Checkout (replaces Square on the contract page; Square columns stay for history).
alter table public.contracts add column if not exists stripe_session_id text;
alter table public.contracts add column if not exists stripe_payment_url text;
alter table public.contracts add column if not exists stripe_payment_intent text;
create index if not exists contracts_stripe_session_idx on public.contracts (stripe_session_id);

alter table public.contracts drop constraint if exists contracts_payment_method_check;
alter table public.contracts add constraint contracts_payment_method_check
  check (payment_method in ('stripe', 'square', 'zelle', 'cash', 'other'));

-- Signed contracts stay locked, except for payment fields (now including Stripe's).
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
    keep.stripe_session_id := new.stripe_session_id;
    keep.stripe_payment_url := new.stripe_payment_url;
    keep.stripe_payment_intent := new.stripe_payment_intent;
    keep.signed_email_sent_at := new.signed_email_sent_at;
    keep.zelle_notified_at := new.zelle_notified_at;
    keep.receipt_email_sent_at := new.receipt_email_sent_at;
    keep.updated_at := now();
    return keep;
  end if;
  return new;
end $$;
