-- Event aliases use the event link as a scope, never as a bearer credential.
-- Only the service can resolve this mapping. The function returns prints only.
create or replace function public.booth_event_site_set(p_slug text,p_event text,p_host text,p_code text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  insert into public.booth_cloud_links(token_hash,role,scope)
    values (p_host,'host',p_event) on conflict do nothing;
  if not exists(select 1 from public.booth_cloud_links
    where role='host' and token_hash=p_host and scope=p_event) then return false; end if;
  perform 1 from public.booth_cloud_links where token_hash=p_host for update;
  insert into public.booth_gallery_aliases(slug,guest_hash,code_hash)
    values(p_slug,p_host,p_code)
  on conflict(slug) do update set code_hash=excluded.code_hash, failed_attempts=0, blocked_until=null
    where booth_gallery_aliases.guest_hash=excluded.guest_hash;
  if not found then return false; end if;
  delete from public.booth_gallery_aliases where guest_hash=p_host and slug<>p_slug;
  return true;
end;
$$;
revoke all on function public.booth_event_site_set(text,text,text,text) from public,anon,authenticated;
grant execute on function public.booth_event_site_set(text,text,text,text) to service_role;
create or replace function public.booth_gallery_alias_exists(p_slug text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.booth_gallery_aliases a
    join public.booth_cloud_links l on l.token_hash=a.guest_hash
    where a.slug=p_slug and (l.role='host' or exists (
      select 1 from public.booth_cloud_sessions s where s.guest_hash=a.guest_hash and s.expires_at>now()
    ))
  );
$$;
