begin;
create table public.booth_storage_duplicates(session_id text primary key references public.booth_cloud_sessions(id));
create table public.booth_storage_tests(scope text primary key check(scope ~ '^[a-f0-9]{64}$'));
alter table public.booth_storage_duplicates enable row level security;
alter table public.booth_storage_tests enable row level security;
revoke all on public.booth_storage_duplicates,public.booth_storage_tests from public,anon,authenticated,service_role;
grant select,insert,delete on public.booth_storage_tests to service_role;
-- Archive only the six audited, empty duplicate reservations. Keep the underlying bindings.
insert into public.booth_storage_duplicates
 select b.session_id from public.booth_cloud_assets b
 where not b.ready and b.filename='sheet.jpg'
 and left(b.session_id,8) in ('b668665e','337e8c4b','c360cc3b','ae0fdad6','95cb7115','84a5bd38')
 and left(b.content_hash,12)='8710fa062786'
 and not exists(select 1 from public.booth_cloud_assets x where x.session_id=b.session_id and x.filename<>b.filename)
 and exists(select 1 from public.booth_cloud_assets x where x.ready and x.content_hash=b.content_hash and x.filename=b.filename);
create or replace function public.booth_storage_inventory() returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object(
 'id',s.id,'event',s.event_scope,'expires',s.expires_at,'retired',r.retired_at is not null,
 'archivedDuplicate',d.session_id is not null,'test',t.scope is not null,'label',n.label,'alias',a.slug,
 'assets',(select jsonb_object_agg(b.filename,b.ready) from public.booth_cloud_assets b where b.session_id=s.id)
 ) order by s.id),'[]'::jsonb)
 from public.booth_cloud_sessions s
 left join public.booth_storage_retired r on r.session_id=s.id
 left join public.booth_storage_duplicates d on d.session_id=s.id
 left join public.booth_storage_tests t on t.scope=s.event_scope
 left join public.booth_storage_names n on n.scope=s.event_scope
 left join public.booth_gallery_aliases a on a.guest_hash=s.host_hash;
$$;
delete from public.booth_storage_cache where id=1;
commit;
