-- 🔐 파일(직인·서명·사진)과 느슨한 표를 잠급니다 · 용량 세기를 빠르게 합니다
--
--  2026-12-26 점검에서 나온 것:
--   · 로그인하지 않은 사람도 messenger 통의 **파일 목록**을 볼 수 있었습니다
--     (직인·서명·학생 사진 포함).
--   · 로그인만 하면 학생도 남의 파일을 바꾸거나 지울 수 있었습니다.
--   · 도서·반·기관 표는 로그인 없이도 고칠 수 있었고, 담임 표는 학생이
--     자기를 담임으로 넣을 수 있었습니다 → 그 아이 예치금까지 열립니다.
--   · 올리기 전 용량 확인이 8초를 넘겨 **늘 실패**했습니다.
--
--  몇 번을 다시 돌려도 됩니다. 지우는 문장은 없습니다.
--  ⚠️ 통은 여전히 '공개' 입니다. **주소를 아는 사람**은 파일을 볼 수 있습니다.
--     막은 것은 주소를 알아내는 길(목록)과 바꾸기·지우기입니다.

-- ── 1. 이 파일이 어느 공동체 것인가 (글자로 바꿔 훑던 것을 바로 찾게) ──
create or replace function public.storage_file_community(obj_name text)
returns uuid language plpgsql stable security definer set search_path to 'public' as $f$
declare f text := split_part(obj_name,'/',1); s text := split_part(obj_name,'/',2);
begin
  if s !~ '^[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$' then return null; end if;
  if f in ('approvals','orgs','seals','students','training','community','news','certforms') then
    return s::uuid;
  elsif f = 'chat' then
    return (select c.community_id from public.channels c where c.id = s::uuid);
  elsif f in ('avatars','notes','signatures','mockexam') then
    return (select m.community_id from public.members m where m.id = s::uuid);
  end if;
  return null;
end $f$;

-- ── 2. 이 자리에 올려도 되는 사람인가 ──
create or replace function public.can_write_storage_file(obj_name text)
returns boolean language plpgsql stable security definer set search_path to 'public' as $f$
declare me uuid := auth.uid(); f text := split_part(obj_name,'/',1);
        s text := split_part(obj_name,'/',2); sid uuid;
begin
  if me is null then return false; end if;
  if not exists (select 1 from public.members
                  where id = me and coalesce(status,'active') <> 'removed') then return false; end if;
  if f = 'schedule' then return public.is_school_staff(); end if;      -- schedule/날짜_시각.jpg
  if s !~ '^[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$' then return false; end if;
  sid := s::uuid;
  return coalesce(case
    when f in ('notes','signatures')      then sid = me
    when f in ('avatars','mockexam')      then sid = me or public.staff_of(public.member_community_of(sid))
    when f = 'students'                   then public.staff_of(sid)
                                            or (split_part(obj_name,'/',3) = me::text and public.mine_comm(sid))
    when f = 'chat'                       then sid in (select public.my_channel_ids())
                                            or (public.staff_of(public.channel_community_of(sid))
                                                and coalesce(public.channel_kind_of(sid),'topic') <> 'dm')
    when f in ('approvals','news')        then public.mine_comm(sid) or public.staff_of(sid)
    when f in ('orgs','community','training') then public.staff_of(sid)
    when f in ('seals','certforms')       then public.staff_of(sid) and public.is_cert_issuer()
    else false end, false);
end $f$;

-- ── 3. 용량 세기 — 공동체 수만큼 처음부터 다시 세던 것을 한 번에 ──
create or replace function public.community_storage_usage()
returns table("공동체" uuid, "이름" text, "사용 바이트" bigint, "한도 MB" integer)
language sql stable security definer set search_path to 'public','storage' as $f$
  with obj as materialized (
    select split_part(o.name,'/',1) as top, split_part(o.name,'/',2) as sub,
           sum(coalesce(nullif(o.metadata->>'size','')::bigint, 0)) as sz
      from storage.objects o where o.bucket_id = 'messenger' group by 1, 2
  ), mapped as (
    select public.storage_file_community(top || '/' || sub || '/x') as cid, sum(sz) as sz
      from obj group by 1
  )
  select c.id, c.name, coalesce(m.sz, 0)::bigint, c.storage_quota_mb
    from public.communities c left join mapped m on m.cid = c.id
   order by 3 desc;
$f$;

-- 모든 공동체의 용량표는 서버 함수(…_one)를 거쳐서만 봅니다 (화면은 이걸 바로 안 부릅니다).
revoke execute on function public.community_storage_usage() from public, anon, authenticated;
revoke execute on function public.community_storage_one(uuid) from public, anon;
revoke execute on function public.can_write_storage_file(text) from public, anon;
grant execute on function public.community_storage_one(uuid) to authenticated;
grant execute on function public.can_write_storage_file(text) to authenticated;

-- ── 4. 파일 규칙 — 목록은 자기 것과 맡은 공동체 것만, 올리기는 제자리에만 ──
alter policy messenger_public_read on storage.objects to authenticated
  using (bucket_id = 'messenger' and owner_id = (select auth.uid())::text);
alter policy messenger_auth_write on storage.objects to authenticated
  using (bucket_id = 'messenger' and ((select public.is_super_admin())
         or owner_id = (select auth.uid())::text or public.can_delete_storage_file(name)))
  with check (bucket_id = 'messenger' and public.can_write_storage_file(name));

-- ── 5. 느슨한 표 ──
alter policy reading_books_all on public.reading_books to authenticated
  using ((select public.is_school_staff())) with check ((select public.is_school_staff()));
alter policy "record_orgs all" on public.record_orgs to authenticated
  using (public.is_staff_of(community_id)) with check (public.is_staff_of(community_id));
alter policy "student_groups all" on public.student_groups to authenticated
  using (public.is_staff_of(community_id)) with check (public.is_staff_of(community_id));
alter policy student_homerooms_rw on public.student_homerooms to authenticated
  using (public.mine_comm(community_id) or public.is_staff_of(community_id))
  with check (public.is_staff_of(community_id));

--  고치기는 그 공동체 교직원만 (RESTRICTIVE — 다른 규칙이 허락해도 이걸 넘어야 합니다)
do $do$ declare t text; begin
  foreach t in array array['record_orgs','student_groups','newsletters','vehicles','vehicle_logs','trainings'] loop
    if not exists (select 1 from pg_policies where schemaname='public' and tablename=t and policyname=t||'_staff_ins') then
      execute format('create policy %I on public.%I as restrictive for insert to authenticated with check (public.is_staff_of(community_id))', t||'_staff_ins', t);
      execute format('create policy %I on public.%I as restrictive for update to authenticated using (public.is_staff_of(community_id)) with check (public.is_staff_of(community_id))', t||'_staff_upd', t);
      execute format('create policy %I on public.%I as restrictive for delete to authenticated using (public.is_staff_of(community_id))', t||'_staff_del', t);
    end if;
  end loop;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='student_homerooms' and policyname='student_homerooms_staff_ins') then
    create policy student_homerooms_staff_ins on public.student_homerooms as restrictive for insert to authenticated
      with check (public.is_staff_of(community_id) and public.member_community_of(student_id) = community_id);
    create policy student_homerooms_staff_upd on public.student_homerooms as restrictive for update to authenticated
      using (public.is_staff_of(community_id))
      with check (public.is_staff_of(community_id) and public.member_community_of(student_id) = community_id);
    create policy student_homerooms_staff_del on public.student_homerooms as restrictive for delete to authenticated
      using (public.is_staff_of(community_id));
  end if;
end $do$;

-- ── 6. 2026-12-25 관찰기록 백업 — 만들 때 잠그지 않았던 것 ──
do $do$ begin
  if to_regclass('public.observation_logs_backup_20261225') is not null then
    execute 'alter table public.observation_logs_backup_20261225 enable row level security';
    execute 'revoke all on public.observation_logs_backup_20261225 from anon, authenticated';
  end if;
end $do$;
