create table public.booth_gallery_aliases (
  slug text primary key check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)+$' and length(slug) between 3 and 64),
  guest_hash text not null references public.booth_cloud_links(token_hash),
  code_hash text not null check (code_hash ~ '^[a-f0-9]{64}$'),
  failed_attempts integer not null default 0,
  blocked_until timestamptz
);
alter table public.booth_gallery_aliases enable row level security;
revoke all on public.booth_gallery_aliases from public, anon, authenticated, service_role;

create function public.booth_gallery_alias_set(p_slug text, p_session text, p_guest text, p_code text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from public.booth_cloud_sessions
    where id = p_session and guest_hash = p_guest and expires_at > now()
  ) then return false; end if;
  insert into public.booth_gallery_aliases(slug, guest_hash, code_hash)
    values (p_slug, p_guest, p_code)
  on conflict (slug) do update set code_hash = excluded.code_hash,
    failed_attempts = 0, blocked_until = null
    where booth_gallery_aliases.guest_hash = excluded.guest_hash;
  return found;
end;
$$;

create function public.booth_gallery_alias_check(p_slug text, p_code text)
returns text language plpgsql security definer set search_path = '' as $$
declare entry public.booth_gallery_aliases%rowtype;
begin
  select * into entry from public.booth_gallery_aliases where slug = p_slug for update;
  if not found or entry.blocked_until > now() then return null; end if;
  if entry.code_hash = p_code then
    if entry.failed_attempts > 0 then
      update public.booth_gallery_aliases set failed_attempts = 0, blocked_until = null where slug = p_slug;
    end if;
    return entry.guest_hash;
  end if;
  update public.booth_gallery_aliases set
    failed_attempts = (case when entry.blocked_until is not null then 0 else entry.failed_attempts end) + 1,
    blocked_until = case when entry.blocked_until is null and entry.failed_attempts >= 5
                         then now() + interval '10 minutes' else null end
    where slug = p_slug;
  return null;
end;
$$;

revoke all on function public.booth_gallery_alias_set(text,text,text,text) from public, anon, authenticated;
revoke all on function public.booth_gallery_alias_check(text,text) from public, anon, authenticated;
grant execute on function public.booth_gallery_alias_set(text,text,text,text) to service_role;
grant execute on function public.booth_gallery_alias_check(text,text) to service_role;
create function public.booth_gallery_alias_exists(p_slug text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.booth_gallery_aliases a
    join public.booth_cloud_sessions s on s.guest_hash = a.guest_hash
    where a.slug = p_slug and s.expires_at > now()
  );
$$;
revoke all on function public.booth_gallery_alias_exists(text) from public, anon, authenticated;
grant execute on function public.booth_gallery_alias_exists(text) to service_role;
