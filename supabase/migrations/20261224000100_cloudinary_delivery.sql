-- Additive. Existing Supabase galleries, policies and storage are untouched.
create table public.booth_cloud_links (
  token_hash text primary key check (token_hash ~ '^[0-9a-f]{64}$'),
  role text not null check (role in ('guest','host')),
  scope text not null check (scope ~ '^[0-9a-f]{24}$' or scope ~ '^[0-9a-f]{64}$'),
  unique(role,scope)
);
create table public.booth_cloud_sessions (
  id text primary key check (id ~ '^[0-9a-f]{24}$'),
  guest_hash text not null unique references public.booth_cloud_links(token_hash),
  host_hash text not null references public.booth_cloud_links(token_hash),
  event_scope text not null check (event_scope ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz not null default (now() + interval '30 days')
);
create table public.booth_cloud_assets (
  session_id text not null references public.booth_cloud_sessions(id),
  filename text not null check (filename in ('sheet.jpg','photo0.jpg','photo1.jpg','photo2.jpg','letter.json')),
  content_hash text not null check (content_hash ~ '^[0-9a-f]{64}$'),
  ready boolean not null default false,
  primary key (session_id, filename)
);
create index booth_cloud_sessions_host on public.booth_cloud_sessions(host_hash, expires_at);

alter table public.booth_cloud_links enable row level security;
alter table public.booth_cloud_sessions enable row level security;
alter table public.booth_cloud_assets enable row level security;
revoke all on public.booth_cloud_links, public.booth_cloud_sessions, public.booth_cloud_assets from public, anon, authenticated, service_role;
grant select on public.booth_cloud_links, public.booth_cloud_sessions, public.booth_cloud_assets to service_role;
grant insert (token_hash,role,scope) on public.booth_cloud_links to service_role;
grant insert (id,event_scope,guest_hash,host_hash) on public.booth_cloud_sessions to service_role;
grant insert (session_id,filename,content_hash) on public.booth_cloud_assets to service_role;
grant update (ready) on public.booth_cloud_assets to service_role;

-- Invoker rights and service-role-only execute. A failed binding rolls back every insert.
create function public.booth_cloud_reserve(
  p_session text, p_event text, p_guest text, p_host text, p_name text, p_content text
) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare
  session_row public.booth_cloud_sessions%rowtype;
  asset_row public.booth_cloud_assets%rowtype;
begin
  if p_guest = p_host then raise insufficient_privilege; end if;
  insert into public.booth_cloud_links(token_hash,role,scope)
    values (p_host,'host',p_event) on conflict do nothing;
  if not exists(select 1 from public.booth_cloud_links
    where token_hash=p_host and role='host' and scope=p_event) then
    raise insufficient_privilege;
  end if;
  insert into public.booth_cloud_links(token_hash,role,scope)
    values (p_guest,'guest',p_session) on conflict do nothing;
  if not exists(select 1 from public.booth_cloud_links
    where token_hash=p_guest and role='guest' and scope=p_session) then
    raise insufficient_privilege;
  end if;
  insert into public.booth_cloud_sessions(id,event_scope,guest_hash,host_hash)
    values(p_session,p_event,p_guest,p_host) on conflict do nothing;
  select * into session_row from public.booth_cloud_sessions where id=p_session;
  if not found or session_row.event_scope<>p_event or session_row.guest_hash<>p_guest
    or session_row.host_hash<>p_host or session_row.expires_at<=now() then
    raise insufficient_privilege;
  end if;
  insert into public.booth_cloud_assets(session_id,filename,content_hash)
    values(p_session,p_name,p_content) on conflict do nothing;
  select * into asset_row from public.booth_cloud_assets where session_id=p_session and filename=p_name;
  if not found or asset_row.content_hash<>p_content then raise insufficient_privilege; end if;
  return jsonb_build_object('ready',asset_row.ready);
end $$;
revoke all on function public.booth_cloud_reserve(text,text,text,text,text,text) from public, anon, authenticated;
grant execute on function public.booth_cloud_reserve(text,text,text,text,text,text) to service_role;
