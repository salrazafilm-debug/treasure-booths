-- Newer Supabase projects no longer grant table access to service_role by default.
-- The Edge Functions use the service role, so give it full access to the booking tables.
grant select, insert, update, delete on public.admin_users to service_role;
grant select, insert, update, delete on public.bookings to service_role;
grant select, insert, update, delete on public.booking_events to service_role;
grant select, insert, update, delete on public.contracts to service_role;
