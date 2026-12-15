-- 📣 소식 — 학부모 반별 피드 (카톡 그룹톡 대신)
--
--  선교사님: 「원래 카톡에서 그룹톡으로 사진올리고 같이 답변달고 하긴해.
--             근데 카톡은 없어지니깐 그걸 밴드처럼 만들어서 TCS에 넣으려고하는거야.
--             하지만 학부모끼리는 말 하게」
--
--  카톡의 「없어진다」는 두 가지입니다 —
--    ① 사진이 만료돼서 몇 달 뒤엔 못 봅니다
--    ② 글이 위로 흘러가서 지난 공지를 못 찾습니다
--  그래서 이 표의 핵심은 **쌓이는 것** 입니다. 지우는 것도 진짜로 지우지 않고
--  deleted_at 으로 감춥니다 (누가 무엇을 지웠는지가 남아야 합니다).
--
--  ⚠️ 읽기 규칙이 이 기능의 심장입니다. 여기가 새면 **남의 반 이야기와
--     남의 집 아이 사진**이 보입니다. 아래 feed_can_read() 하나로 모읍니다.
--     화면 쪽에서도 같은 조건으로 거르지만, **믿는 쪽은 여기**입니다.
--
--  ⚠️ 학부모의 반은 따로 입력하지 않습니다. **아이를 통해 끌어옵니다**
--     (student_parents → members.group_id). 운영 자료로 재 보니 학부모 54명
--     전원이 아이와 연결돼 있고, 34명은 반 하나로 풀리고, 5명은 아이가 여러
--     반(형제자매)이라 여러 피드를 봅니다. 15명은 **아이에게 반이 안 정해져**
--     있어서, 학사에서 그 아이들 반만 정하면 바로 풀립니다.

-- ════════════════════════════════════════════════════════════════
--  ① 내 아이들의 반
-- ════════════════════════════════════════════════════════════════
create or replace function public.my_child_group_ids()
returns uuid[]
language sql stable security definer set search_path to 'public'
as $$
  select coalesce(array_agg(distinct s.group_id), '{}'::uuid[])
    from public.student_parents sp
    join public.members s on s.id = sp.student_id
   where sp.parent_id = auth.uid()
     and s.group_id is not null;
$$;

-- ② 교직원인가 (이 공동체의)
create or replace function public.feed_is_staff(p_community uuid)
returns boolean
language sql stable security definer set search_path to 'public'
as $$
  select exists (
    select 1 from public.members m
     where m.id = auth.uid()
       and coalesce(m.status,'active') <> 'removed'
       and ( m.community_role = 'super_admin'
             or ( m.community_id = p_community
                  and m.community_role in ('community_admin','vice_admin','admin_officer','teacher','staff') ) )
  );
$$;

-- ③ 이 글을 볼 수 있나
--    교직원 : 그 공동체 전부
--    학부모 : 전체 대상(group_id is null) + **내 아이 반**
--    학생   : 못 봅니다 (학부모끼리 하는 이야기입니다)
create or replace function public.feed_can_read(p_community uuid, p_group uuid)
returns boolean
language sql stable security definer set search_path to 'public'
as $$
  select public.feed_is_staff(p_community)
      or exists (
           select 1 from public.members m
            where m.id = auth.uid()
              and m.community_id = p_community
              and coalesce(m.status,'active') <> 'removed'
              and m.community_role = 'parent'
              and ( p_group is null or p_group = any (public.my_child_group_ids()) )
         );
$$;

-- ════════════════════════════════════════════════════════════════
--  ④ 반별 설정 — 「학부모 글쓰기」 스위치 (밴드에도 있는 그 스위치)
-- ════════════════════════════════════════════════════════════════
create table if not exists public.feed_settings (
  id               uuid primary key default gen_random_uuid(),
  community_id     uuid not null,
  group_id         uuid,                        -- null = 공동체 전체 피드
  parents_can_post boolean not null default true,
  updated_at       timestamptz not null default now()
);
--  (community_id, group_id) 가 한 줄씩. group_id 가 null 인 줄도 하나만.
create unique index if not exists feed_settings_one
  on public.feed_settings (community_id, coalesce(group_id, '00000000-0000-0000-0000-000000000000'::uuid));

create or replace function public.feed_parents_can_post(p_community uuid, p_group uuid)
returns boolean
language sql stable security definer set search_path to 'public'
as $$
  select coalesce(
    (select s.parents_can_post from public.feed_settings s
      where s.community_id = p_community
        and s.group_id is not distinct from p_group
      limit 1),
    true);                                      -- 설정이 없으면 열려 있습니다
$$;

-- ════════════════════════════════════════════════════════════════
--  ⑤ 글
-- ════════════════════════════════════════════════════════════════
create table if not exists public.feed_posts (
  id           uuid primary key default gen_random_uuid(),
  community_id uuid not null,
  group_id     uuid,                             -- null = 공동체 전체
  kind         text not null default 'post',     -- 'post' | 'notice'(가정통신문)
  title        text,                             -- 공지에만 씁니다
  body         text,
  photos       jsonb not null default '[]'::jsonb,   -- [{url,name,w,h}]
  files        jsonb not null default '[]'::jsonb,
  important    boolean not null default false,   -- 켜야 푸시가 울립니다
  pinned       boolean not null default false,
  author_id    uuid,
  author_name  text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  deleted_at   timestamptz,                      -- ⚠️ 진짜로 지우지 않습니다
  deleted_by   uuid
);
create index if not exists feed_posts_where on public.feed_posts (community_id, group_id, created_at desc);
create index if not exists feed_posts_live  on public.feed_posts (community_id, created_at desc) where deleted_at is null;

-- ⑥ 댓글
create table if not exists public.feed_comments (
  id           uuid primary key default gen_random_uuid(),
  post_id      uuid not null references public.feed_posts(id) on delete cascade,
  community_id uuid not null,
  body         text not null,
  author_id    uuid,
  author_name  text,
  created_at   timestamptz not null default now(),
  deleted_at   timestamptz,
  deleted_by   uuid
);
create index if not exists feed_comments_post on public.feed_comments (post_id, created_at);

-- ⑦ 읽음 — 「54명 중 31명 읽음」
create table if not exists public.feed_reads (
  post_id   uuid not null references public.feed_posts(id) on delete cascade,
  member_id uuid not null,
  read_at   timestamptz not null default now(),
  primary key (post_id, member_id)
);

alter table public.feed_settings enable row level security;
alter table public.feed_posts    enable row level security;
alter table public.feed_comments enable row level security;
alter table public.feed_reads    enable row level security;

-- ════════════════════════════════════════════════════════════════
--  ⑧ 규칙
-- ════════════════════════════════════════════════════════════════
do $$ begin
  -- ── 글 ──
  if not exists (select 1 from pg_policy p join pg_class c on c.oid=p.polrelid
                  where c.relname='feed_posts' and p.polname='feed_posts_select') then
    create policy feed_posts_select on public.feed_posts for select
      using ( public.feed_can_read(community_id, group_id)
              and ( deleted_at is null or public.feed_is_staff(community_id) ) );
  end if;

  --  올리기 — 교직원은 늘, 학부모는 스위치가 켜져 있을 때.
  --  ⚠️ author_id 를 자기 것으로 못 박습니다. 안 그러면 남의 이름으로 쓸 수 있습니다.
  if not exists (select 1 from pg_policy p join pg_class c on c.oid=p.polrelid
                  where c.relname='feed_posts' and p.polname='feed_posts_insert') then
    create policy feed_posts_insert on public.feed_posts for insert
      with check ( author_id = auth.uid()
                   and public.feed_can_read(community_id, group_id)
                   and ( public.feed_is_staff(community_id)
                         or public.feed_parents_can_post(community_id, group_id) ) );
  end if;

  --  고치기 — 쓴 사람만. (교직원의 '지우기' 는 아래 삭제 규칙으로)
  if not exists (select 1 from pg_policy p join pg_class c on c.oid=p.polrelid
                  where c.relname='feed_posts' and p.polname='feed_posts_update') then
    create policy feed_posts_update on public.feed_posts for update
      using ( author_id = auth.uid() or public.feed_is_staff(community_id) )
      with check ( public.feed_can_read(community_id, group_id) );
  end if;

  -- ── 댓글 ──
  if not exists (select 1 from pg_policy p join pg_class c on c.oid=p.polrelid
                  where c.relname='feed_comments' and p.polname='feed_comments_select') then
    create policy feed_comments_select on public.feed_comments for select
      using ( exists (select 1 from public.feed_posts fp
                       where fp.id = post_id
                         and public.feed_can_read(fp.community_id, fp.group_id))
              and ( deleted_at is null or public.feed_is_staff(community_id) ) );
  end if;

  if not exists (select 1 from pg_policy p join pg_class c on c.oid=p.polrelid
                  where c.relname='feed_comments' and p.polname='feed_comments_insert') then
    create policy feed_comments_insert on public.feed_comments for insert
      with check ( author_id = auth.uid()
                   and exists (select 1 from public.feed_posts fp
                                where fp.id = post_id
                                  and fp.deleted_at is null
                                  and public.feed_can_read(fp.community_id, fp.group_id)) );
  end if;

  if not exists (select 1 from pg_policy p join pg_class c on c.oid=p.polrelid
                  where c.relname='feed_comments' and p.polname='feed_comments_update') then
    create policy feed_comments_update on public.feed_comments for update
      using ( author_id = auth.uid() or public.feed_is_staff(community_id) );
  end if;

  -- ── 읽음 — 내 것만 적습니다 ──
  if not exists (select 1 from pg_policy p join pg_class c on c.oid=p.polrelid
                  where c.relname='feed_reads' and p.polname='feed_reads_insert') then
    create policy feed_reads_insert on public.feed_reads for insert
      with check ( member_id = auth.uid() );
  end if;
  --  누가 읽었는지는 **보낸 쪽(교직원)** 과 **나 자신**만 봅니다.
  --  ⚠️ 학부모끼리 「누가 읽었나」 를 보게 하면 안 됩니다. 서로 압박이 됩니다.
  if not exists (select 1 from pg_policy p join pg_class c on c.oid=p.polrelid
                  where c.relname='feed_reads' and p.polname='feed_reads_select') then
    create policy feed_reads_select on public.feed_reads for select
      using ( member_id = auth.uid()
              or exists (select 1 from public.feed_posts fp
                          where fp.id = post_id and public.feed_is_staff(fp.community_id)) );
  end if;

  -- ── 설정 — 보기는 볼 수 있는 사람, 바꾸기는 교직원 ──
  if not exists (select 1 from pg_policy p join pg_class c on c.oid=p.polrelid
                  where c.relname='feed_settings' and p.polname='feed_settings_select') then
    create policy feed_settings_select on public.feed_settings for select
      using ( public.feed_can_read(community_id, group_id) );
  end if;
  if not exists (select 1 from pg_policy p join pg_class c on c.oid=p.polrelid
                  where c.relname='feed_settings' and p.polname='feed_settings_write') then
    create policy feed_settings_write on public.feed_settings for all
      using ( public.feed_is_staff(community_id) )
      with check ( public.feed_is_staff(community_id) );
  end if;
end $$;


-- ════════════════════════════════════════════════════════════════
--  2차 — 공감 · 대댓글 · 어디까지 봤나   (적용: 2026-12-15)
--    마이그레이션 이름 feed_reactions_replies_seen
-- ════════════════════════════════════════════════════════════════
--  ① 공감(❤️) — 밴드에서 학부모 대부분은 댓글까지는 안 달고 공감만 누릅니다.
--     댓글만 있으면 반응이 뚝 끊깁니다.
--  ② 대댓글 — 댓글이 열 개 넘어가면 누가 누구에게 하는 말인지 엉킵니다.
--  ③ 어디까지 봤나 — 처음엔 기기마다(localStorage) 뒀습니다. 휴대폰에서 보고
--     컴퓨터를 켜면 또 점이 떴습니다. 서버에 **사람당 한 줄**로 둡니다.
--     ⚠️ 글마다 적지 않습니다 — 「새 글 있나」 하나 보자고 글 수만큼 줄을
--        늘릴 일은 아닙니다.

create table if not exists public.feed_reactions (
  post_id    uuid not null references public.feed_posts(id) on delete cascade,
  member_id  uuid not null,
  emoji      text not null,
  created_at timestamptz not null default now(),
  primary key (post_id, member_id)      -- 한 사람당 하나 (바꾸면 덮어씁니다)
);
create index if not exists feed_reactions_post on public.feed_reactions (post_id);

alter table public.feed_comments add column if not exists parent_id uuid;
create index if not exists feed_comments_parent on public.feed_comments (parent_id);

create table if not exists public.feed_seen (
  member_id    uuid not null,
  community_id uuid not null,
  seen_at      timestamptz not null default now(),
  primary key (member_id, community_id)
);

alter table public.feed_reactions enable row level security;
alter table public.feed_seen      enable row level security;

do $$ begin
  if not exists (select 1 from pg_policy p join pg_class c on c.oid=p.polrelid
                  where c.relname='feed_reactions' and p.polname='feed_reactions_select') then
    create policy feed_reactions_select on public.feed_reactions for select
      using ( exists (select 1 from public.feed_posts fp
                       where fp.id = post_id
                         and public.feed_can_read(fp.community_id, fp.group_id)) );
  end if;
  --  ⚠️ 내 것만 누르고 내 것만 뗍니다. member_id 를 못 박지 않으면 남의
  --     이름으로 공감을 눌러 둘 수 있습니다.
  --  ⚠️ 운영 DB 에서 재 봤습니다 — 우리 반 글엔 성공, **남의 반 글엔 막힘**.
  if not exists (select 1 from pg_policy p join pg_class c on c.oid=p.polrelid
                  where c.relname='feed_reactions' and p.polname='feed_reactions_write') then
    create policy feed_reactions_write on public.feed_reactions for all
      using ( member_id = auth.uid() )
      with check ( member_id = auth.uid()
                   and exists (select 1 from public.feed_posts fp
                                where fp.id = post_id and fp.deleted_at is null
                                  and public.feed_can_read(fp.community_id, fp.group_id)) );
  end if;

  if not exists (select 1 from pg_policy p join pg_class c on c.oid=p.polrelid
                  where c.relname='feed_seen' and p.polname='feed_seen_own') then
    create policy feed_seen_own on public.feed_seen for all
      using ( member_id = auth.uid() )
      with check ( member_id = auth.uid() );
  end if;
end $$;
