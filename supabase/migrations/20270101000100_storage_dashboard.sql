begin;
-- The cache contains counts and file sizes only. No gallery credentials or media.
create table public.booth_storage_cache (
  id integer primary key check(id=1), fingerprint text not null,
  sampled timestamptz default now() not null, report jsonb not null
);
create table public.booth_storage_names (
  scope text primary key check(scope ~ '^[a-f0-9]{64}$'), label text not null check(length(label) between 1 and 120)
);
create table public.booth_storage_retired (
  session_id text primary key references public.booth_cloud_sessions(id), retired_at timestamptz default now()
);
alter table public.booth_storage_cache enable row level security;
alter table public.booth_storage_names enable row level security;
alter table public.booth_storage_retired enable row level security;
revoke all on public.booth_storage_cache, public.booth_storage_names, public.booth_storage_retired from public,anon,authenticated,service_role;
grant select,insert,update,delete on public.booth_storage_cache to service_role;
grant select,insert,update on public.booth_storage_names to service_role;

create function public.booth_storage_inventory() returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object(
 'id',s.id,'event',s.event_scope,'expires',s.expires_at,'retired',r.retired_at is not null,
 'label',n.label,'alias',a.slug,
 'assets',(select jsonb_object_agg(b.filename,b.ready) from public.booth_cloud_assets b where b.session_id=s.id)
 ) order by s.id),'[]'::jsonb)
 from public.booth_cloud_sessions s
 left join public.booth_storage_retired r on r.session_id=s.id
 left join public.booth_storage_names n on n.scope=s.event_scope
 left join public.booth_gallery_aliases a on a.guest_hash=s.host_hash;
$$;
create function public.booth_storage_retire(p_event text,p_ids text[]) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 if p_event is null or cardinality(p_ids) is null or cardinality(p_ids)=0 then return false; end if;
 perform 1 from public.booth_cloud_sessions where event_scope=p_event for update;
 if (select array_agg(id order by id) from public.booth_cloud_sessions where event_scope=p_event) is distinct from p_ids then return false; end if;
 insert into public.booth_storage_retired(session_id)
 select id from public.booth_cloud_sessions where event_scope=p_event on conflict do nothing;
 update public.booth_cloud_sessions set expires_at=least(now(),expires_at) where event_scope=p_event;
 delete from public.booth_storage_cache where id=1;
 return true;
end $$;
revoke all on function public.booth_storage_inventory(), public.booth_storage_retire(text,text[]) from public,anon,authenticated;
grant execute on function public.booth_storage_inventory(), public.booth_storage_retire(text,text[]) to service_role;
commit;
