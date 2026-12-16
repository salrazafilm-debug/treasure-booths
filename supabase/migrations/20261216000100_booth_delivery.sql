insert into storage.buckets(id,name,public,allowed_mime_types)
values ('booth-private','booth-private',false,array['image/jpeg']);
create policy booth_admin_files on storage.objects for all to authenticated
using(bucket_id='booth-private' and (select public.is_admin()))
with check(bucket_id='booth-private' and (select public.is_admin()));
create table public.booth_shares(
 session_hash text primary key, host_hash text not null, files jsonb not null,
 expires_at timestamptz not null default now()+interval '30 days'
);
create index booth_host on public.booth_shares(host_hash);
alter table public.booth_shares enable row level security;
revoke all on public.booth_shares from public,anon;
grant select,insert,update,delete on public.booth_shares to authenticated;
create policy booth_admin_shares on public.booth_shares for all to authenticated
using ((select public.is_admin())) with check ((select public.is_admin()));
create function public.booth_download(code text) returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(files),'[]'::jsonb) from public.booth_shares
 where expires_at>now() and length(code)=48 and
 encode(sha256(convert_to(code,'UTF8')),'hex') in(session_hash,host_hash)
$$;
revoke all on function public.booth_download(text) from public;
grant execute on function public.booth_download(text) to authenticated,anon;

create table public.booth_monitor(
 station uuid primary key, snapshot jsonb not null,
 seen timestamptz not null default now(),
 command jsonb, requested timestamptz
);
alter table public.booth_monitor enable row level security;
revoke all on public.booth_monitor from public,anon;
grant select,insert,update,delete on public.booth_monitor to authenticated;
create policy booth_operator on public.booth_monitor for all to authenticated
using ((select public.is_admin())) with check ((select public.is_admin()));

create function public.booth_tick(device uuid, report jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare pending jsonb;
begin
 select command into pending from public.booth_monitor
 where station=device and requested>now()-interval '20 seconds' for update;
 insert into public.booth_monitor(station,snapshot) values(device,report)
 on conflict(station) do update set snapshot=report,seen=now(),command=null,requested=null;
 return coalesce(pending,'{}'::jsonb);
end $$;

create function public.booth_control(device uuid, event_id text, operation text, photo text)
returns boolean language plpgsql security invoker set search_path='' as $$
begin
 if operation not in ('pause','resume','reprint') then return false; end if;
 update public.booth_monitor set command=jsonb_build_object('event',event_id,'action',operation,'photo',photo),requested=now()
 where station=device and snapshot->>'event'=event_id and seen>now()-interval '15 seconds'
 and (command is null or requested<now()-interval '20 seconds');
 return found;
end $$;
revoke all on function public.booth_tick(uuid,jsonb),public.booth_control(uuid,text,text,text) from public,anon;
grant execute on function public.booth_tick(uuid,jsonb),public.booth_control(uuid,text,text,text) to authenticated;
