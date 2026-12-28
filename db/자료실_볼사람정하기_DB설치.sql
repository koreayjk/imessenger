-- 🔒 자료실 — 폴더·파일마다 볼 수 있는 직급 정하기
--
--  "학생들이 보면 안되는 자료들이 있다고 하네 그럼 그런것들은 학생신분은
--   빼고 보게 하고 이런걸 설정하도록"
--
--  · 줄이 없으면 모두 봅니다 (학부모는 원래 자료실을 보지 않습니다).
--  · 줄이 있으면 roles 에 적힌 직급만 봅니다. 총·부총·공동체 관리자는 늘 봅니다.
--  · 폴더에 걸면 그 안에 든 것도 전부 — 가르는 일은 drive-list 함수가 합니다.
--  · item_id = 'root' 는 자료실 전체입니다.
--
--  ⚠️ 이 표는 **정할 수 있는 사람만** 읽습니다. 무엇이 가려져 있는지 이름이
--     적혀 있어서, 학생이 읽으면 가린 뜻이 없습니다.
--  두 번 돌려도 안전합니다.

create table if not exists public.drive_visibility (
  community_id uuid not null references public.communities(id) on delete cascade,
  item_id      text not null,
  item_name    text,
  is_folder    boolean not null default false,
  roles        text[] not null default '{}'
               check (roles <@ array['admin_officer','teacher','staff','student']::text[]),
  set_by       uuid default auth.uid(),
  updated_at   timestamptz not null default now(),
  primary key (community_id, item_id)
);
alter table public.drive_visibility enable row level security;
revoke all on public.drive_visibility from anon;
grant select, insert, update, delete on public.drive_visibility to authenticated;
do $$ begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='drive_visibility' and policyname='drive_visibility_admin') then
    create policy drive_visibility_admin on public.drive_visibility for all to authenticated
      using (public.can_edit_community(community_id)) with check (public.can_edit_community(community_id));
  end if;
end $$;
comment on table public.drive_visibility is
  '자료실 폴더·파일마다 볼 수 있는 직급. 줄이 없으면 모두. 가르는 일은 drive-list 함수가 한다.';

--  자료실 폴더 ID 를 관리자만 읽는 표로.
--  communities 표는 가입 화면 때문에 로그인 안 한 사람도 읽습니다. 거기에 폴더
--  ID 가 있으면, 그걸로 구글 드라이브를 바로 열어 가린 자료까지 다 봅니다.
create table if not exists public.community_drive_roots (
  community_id uuid primary key references public.communities(id) on delete cascade,
  folder_id    text not null,
  updated_at   timestamptz not null default now()
);
alter table public.community_drive_roots enable row level security;
revoke all on public.community_drive_roots from anon;
grant select, insert, update, delete on public.community_drive_roots to authenticated;
do $$ begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='community_drive_roots' and policyname='community_drive_roots_admin') then
    create policy community_drive_roots_admin on public.community_drive_roots for all to authenticated
      using (public.can_edit_community(community_id)) with check (public.can_edit_community(community_id));
  end if;
end $$;
