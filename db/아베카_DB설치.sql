-- =====================================================================
--  📘 아베카 진도 체크 — 학생별 달력(.ics) → 해야 할 일 목록
--
--  요청: "아베카를 하는 공동체가 있고 안 하는 공동체가 있어서 옵션으로 …
--   체크하면 이 기능을 쓸 수 있게" · "학생들이 했으면 체크하고, 선생님들은
--   학생들이 빼먹지 않고 강의·숙제·퀴즈·시험 등을 했는지 체크"
--   + "아베카에서 학생별로 캘린더 링크를 주네 — 링크만 입력하면 자동으로"
--
--  흐름
--    ① 공동체 설정에서 「아베카 사용」을 켠다 (기본은 꺼짐 — 안 쓰는 곳에는 아무것도 안 보인다)
--    ② 선생님이 학생별로 아베카 아카데미 달력 주소를 붙여 넣는다
--    ③ 서버 함수 abeka-sync 가 달력을 읽어 abeka_plan 에 줄을 채운다
--    ④ 학생이 영상을 보고 「했어요」, 선생님이 시험 점수·읽기·암송을 적고 「확인」
--
--  ⚠️ 달력 주소에는 학생별 비밀 열쇠가 들어 있다. abeka_links 는 아무도
--     (학생도 교사도) 직접 못 읽는다. 서버 함수와 아래 함수만 만진다.
--  ⚠️ 쓰기는 모두 함수로만. 표에는 읽기만 열어 둔다 — RLS 로는 「이 칸만
--     못 고치게」를 깔끔하게 못 막아서, 학생이 확인 도장을 스스로 찍을 수 있다.
--  ⚠️ 이 파일에는 아베카 교재 내용이 없다. 줄은 달력에서만 온다.
--
--  ※ db/전체잠그기_RLS.sql · db/신고차단_DB설치.sql (staff_of) 을 먼저 하세요.
--  Supabase → SQL Editor 에 붙여넣고 실행하세요. (재실행해도 안전)
-- =====================================================================

-- ── 1. 공동체가 쓰는지 ─────────────────────────────────────
alter table public.communities
  add column if not exists abeka_enabled boolean not null default false;

-- ── 2. 학생별 달력 주소 (비밀) ─────────────────────────────
create table if not exists public.abeka_links (
  student_id     uuid primary key,
  community_id   uuid not null,
  url            text,                -- 비밀 열쇠가 든 주소. 비어 있으면 연결 안 됨
  reading_group  smallint check (reading_group in (1, 2, 3)),   -- 1 Bees · 2 Beavers · 3 Birds
  created_by     uuid,
  updated_at     timestamptz not null default now(),
  last_synced_at timestamptz,
  last_status    text,
  item_count     int
);
alter table public.abeka_links enable row level security;
-- 정책을 하나도 두지 않는다 = 클라이언트는 읽지도 쓰지도 못한다.
revoke all on public.abeka_links from anon, authenticated;

-- ── 3. 해야 할 일 (달력에서 온 줄 + 체크) ─────────────────
create table if not exists public.abeka_plan (
  id           uuid primary key default gen_random_uuid(),
  community_id uuid not null,
  student_id   uuid not null,
  plan_key     text not null,          -- 달력의 제목(쉬는 날은 날짜까지). 날짜가 옮겨져도 같은 줄로 본다
  plan_date    date not null,
  end_date     date,                   -- 쉬는 날이 여러 날일 때의 마지막 날
  kind         text not null check (kind in ('video', 'test', 'verse', 'reading', 'off')),
  lesson       int,
  course       text,
  subject      text,
  grp          smallint check (grp in (1, 2, 3)),   -- 읽기 모둠 줄이면 어느 모둠인지
  title        text not null,
  seq          int,
  checked_at   timestamptz,            -- 했다 (학생이 눌렀거나 교사가 적었다)
  confirmed_at timestamptz,            -- 교사가 확인했다
  confirmed_by uuid,
  score        numeric,                -- 시험·읽기·암송 점수 (0~100)
  updated_at   timestamptz not null default now(),
  unique (student_id, plan_key)
);
create index if not exists abeka_plan_student_date_idx on public.abeka_plan (student_id, plan_date);
create index if not exists abeka_plan_comm_idx         on public.abeka_plan (community_id, student_id);

alter table public.abeka_plan enable row level security;

-- 내 줄은 내가, 학생 전체는 그 공동체 교직원이 본다
do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public'
                  and tablename = 'abeka_plan' and policyname = 'abeka_plan_select') then
    create policy abeka_plan_select on public.abeka_plan
      for select to authenticated
      using ( student_id = auth.uid() or public.staff_of(community_id) );
  end if;
end $$;

revoke all on public.abeka_plan from anon;
revoke insert, update, delete on public.abeka_plan from authenticated;
grant select on public.abeka_plan to authenticated;

-- ── 4. 연결 · 모둠 (선생님만) ─────────────────────────────
--  p_url 이 비어 있으면 주소는 그대로 두고 모둠만 바꾼다.
--  주소는 아베카 달력 주소(academy.abeka.com · athome.abeka.com)만 받는다 (서버가 남의 주소를 대신 열어 주지 않도록).
create or replace function public.abeka_set_link(p_student uuid, p_url text, p_group smallint default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_cid uuid; v_url text;
begin
  select community_id into v_cid from public.members where id = p_student;
  if v_cid is null then raise exception '학생을 찾을 수 없습니다'; end if;
  if not public.staff_of(v_cid) then raise exception '권한이 없습니다'; end if;
  if p_group is not null and p_group not in (1, 2, 3) then raise exception '읽기 모둠은 1·2·3 중 하나입니다'; end if;

  v_url := nullif(btrim(coalesce(p_url, '')), '');
  if v_url is not null then
    if v_url ~* '^webcal://' then v_url := 'https://' || substr(v_url, 10); end if;
    if v_url !~ '^https://(academy|athome)\.abeka\.com/Calendar/Calendar_Subscription\.aspx\?data=[A-Za-z0-9%+/=_.~-]+$' then
      raise exception '아베카 아카데미 달력 주소가 아닙니다';
    end if;
  end if;

  insert into public.abeka_links (student_id, community_id, url, reading_group, created_by, updated_at)
  values (p_student, v_cid, v_url, p_group, auth.uid(), now())
  on conflict (student_id) do update
    set community_id  = excluded.community_id,
        url           = coalesce(excluded.url, public.abeka_links.url),
        reading_group = coalesce(excluded.reading_group, public.abeka_links.reading_group),
        updated_at    = now();
end $$;
grant execute on function public.abeka_set_link(uuid, text, smallint) to authenticated;

--  연결을 끊는다. 이미 가져온 줄과 체크는 남긴다.
create or replace function public.abeka_unlink(p_student uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_cid uuid;
begin
  select community_id into v_cid from public.members where id = p_student;
  if v_cid is null then raise exception '학생을 찾을 수 없습니다'; end if;
  if not public.staff_of(v_cid) then raise exception '권한이 없습니다'; end if;
  update public.abeka_links set url = null, last_status = '연결 해제', updated_at = now()
   where student_id = p_student;
end $$;
grant execute on function public.abeka_unlink(uuid) to authenticated;

--  화면에 보여 줄 정보 — 주소 자체는 돌려주지 않는다
create or replace function public.abeka_link_info(p_student uuid)
returns table (has_link boolean, reading_group smallint, last_synced_at timestamptz, last_status text, item_count int)
language plpgsql stable security definer set search_path = public as $$
declare v_cid uuid;
begin
  select community_id into v_cid from public.members where id = p_student;
  if v_cid is null then return; end if;
  if not (p_student = auth.uid() or public.staff_of(v_cid)) then raise exception '권한이 없습니다'; end if;
  return query
    select (l.url is not null), l.reading_group, l.last_synced_at, l.last_status, l.item_count
      from public.abeka_links l where l.student_id = p_student;
end $$;
grant execute on function public.abeka_link_info(uuid) to authenticated;

-- ── 5. 체크 · 확인 (함수로만) ─────────────────────────────
--  학생이 「했어요」를 켜고 끈다. 영상 줄만 — 시험·읽기·암송은 선생님이 적는다.
create or replace function public.abeka_check(p_plan uuid, p_on boolean)
returns void language plpgsql security definer set search_path = public as $$
declare n int;
begin
  update public.abeka_plan
     set checked_at   = case when p_on then coalesce(checked_at, now()) else null end,
         -- 학생이 체크를 풀면 교사 확인도 같이 풀린다 (확인만 남는 줄이 생기지 않게)
         confirmed_at = case when p_on then confirmed_at else null end,
         confirmed_by = case when p_on then confirmed_by else null end,
         score        = case when p_on then score else null end,
         updated_at   = now()
   where id = p_plan and student_id = auth.uid() and kind = 'video';
  get diagnostics n = row_count;
  if n = 0 then raise exception '체크할 수 없는 줄입니다'; end if;
end $$;
grant execute on function public.abeka_check(uuid, boolean) to authenticated;

--  교사가 확인(점수)을 적고 뗀다. 학생이 아직 체크 안 했으면 같이 찍는다 —
--  시험·읽기·암송은 교사가 적는 것이라 이 길뿐이다.
create or replace function public.abeka_confirm(p_plan uuid, p_on boolean, p_score numeric default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_cid uuid; n int;
begin
  select community_id into v_cid from public.abeka_plan where id = p_plan;
  if v_cid is null then raise exception '줄을 찾을 수 없습니다'; end if;
  if not public.staff_of(v_cid) then raise exception '확인 권한이 없습니다'; end if;
  if p_score is not null and (p_score < 0 or p_score > 100) then raise exception '점수는 0~100 입니다'; end if;

  update public.abeka_plan
     set checked_at   = case when p_on then coalesce(checked_at, now()) else checked_at end,
         confirmed_at = case when p_on then now() else null end,
         confirmed_by = case when p_on then auth.uid() else null end,
         score        = case when p_on then coalesce(p_score, score) else null end,
         updated_at   = now()
   where id = p_plan and kind <> 'off';
  get diagnostics n = row_count;
  if n = 0 then raise exception '확인할 수 없는 줄입니다'; end if;
end $$;
grant execute on function public.abeka_confirm(uuid, boolean, numeric) to authenticated;

-- ── 6. 반 전체 현황 (교직원) ───────────────────────────────
--  학생마다 한 줄. 읽기 모둠이 정해지지 않았으면 모둠 줄은 세지 않는다
--  (세 모둠의 읽기가 모두 「안 했음」으로 잡히지 않게).
create or replace function public.abeka_overview(p_cid uuid, p_today date)
returns table (student_id uuid, has_link boolean, reading_group smallint, last_synced_at timestamptz,
               today_lesson int, due int, done int, missing int, today_left int, waiting int,
               first_date date, last_date date)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.staff_of(p_cid) then raise exception '권한이 없습니다'; end if;
  return query
  select l.student_id,
         (l.url is not null),
         l.reading_group,
         l.last_synced_at,
         (max(p.lesson) filter (where p.kind = 'video' and p.plan_date <= p_today))::int,
         (count(*) filter (where c.counted and p.plan_date <= p_today))::int,
         (count(*) filter (where c.counted and p.plan_date <= p_today and p.checked_at is not null))::int,
         (count(*) filter (where c.counted and p.plan_date <  p_today and p.checked_at is null))::int,
         (count(*) filter (where c.counted and p.plan_date =  p_today and p.checked_at is null))::int,
         (count(*) filter (where c.counted and p.plan_date <= p_today and p.checked_at is not null and p.confirmed_at is null))::int,
         min(p.plan_date) filter (where p.kind = 'video'),
         max(p.plan_date) filter (where p.kind = 'video')
    from public.abeka_links l
    left join public.abeka_plan p on p.student_id = l.student_id
    left join lateral (select (p.kind <> 'off'
                               and (p.grp is null or (l.reading_group is not null and p.grp = l.reading_group))) as counted) c on true
   where l.community_id = p_cid
   group by l.student_id, l.url, l.reading_group, l.last_synced_at;
end $$;
grant execute on function public.abeka_overview(uuid, date) to authenticated;

-- 로그인하지 않은 사람(anon)과 PUBLIC 에게는 함수 실행권을 주지 않는다
--  (새 함수는 기본으로 모두에게 열려 있다. 함수 안에서도 막지만 문 앞에서 한 번 더 닫는다)
revoke execute on function public.abeka_set_link(uuid, text, smallint)  from public, anon;
revoke execute on function public.abeka_unlink(uuid)                    from public, anon;
revoke execute on function public.abeka_link_info(uuid)                 from public, anon;
revoke execute on function public.abeka_check(uuid, boolean)            from public, anon;
revoke execute on function public.abeka_confirm(uuid, boolean, numeric) from public, anon;
revoke execute on function public.abeka_overview(uuid, date)            from public, anon;

notify pgrst, 'reload schema';

-- ── 확인 ───────────────────────────────────────────────────
select (select count(*) from public.communities where abeka_enabled) as "아베카 쓰는 공동체",
       (select count(*) from public.abeka_links)                      as "연결된 학생",
       (select count(*) from public.abeka_plan)                       as "달력 줄";

-- ── 7. 학부모에게 보여 줄 것: 점수와 진도만 ─────────────────
--  부모님에게는 표를 열어 주지 않는다. 이 함수가 돌려주는 것만 본다:
--   · 몇 수업째인지 · 전체 수업 수 · 마지막 수업 날
--   · 선생님이 확인하며 적은 점수 (시험·읽기 평가·성경 암송)
--  영상을 했는지·밀린 것·달력 주소는 돌려주지 않는다.
--  내 아이(student_parents)이거나 그 공동체 교직원만 부를 수 있고,
--  그 공동체가 아베카를 켜 둔 때만 내용이 나온다.
create or replace function public.abeka_child_summary(p_student uuid, p_today date)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_cid uuid; v_on boolean; v_now int; v_total int; v_last date; v_scores jsonb;
begin
  select community_id into v_cid from public.members where id = p_student;
  if v_cid is null then return jsonb_build_object('enabled', false); end if;
  if not (p_student in (select public.my_children()) or public.staff_of(v_cid)) then
    raise exception '권한이 없습니다';
  end if;
  select coalesce(abeka_enabled, false) into v_on from public.communities where id = v_cid;
  if not coalesce(v_on, false) then return jsonb_build_object('enabled', false); end if;

  select max(lesson) filter (where plan_date <= p_today), max(lesson), max(plan_date)
    into v_now, v_total, v_last
    from public.abeka_plan where student_id = p_student and kind = 'video';

  select coalesce(jsonb_agg(jsonb_build_object('date', plan_date, 'kind', kind, 'title', title, 'score', score)
                            order by plan_date desc), '[]'::jsonb)
    into v_scores
    from (select plan_date, kind, title, score from public.abeka_plan
           where student_id = p_student and kind <> 'video' and kind <> 'off'
             and confirmed_at is not null and score is not null
           order by plan_date desc limit 40) s;

  return jsonb_build_object('enabled', true, 'lesson_now', coalesce(v_now, 0), 'total', coalesce(v_total, 0),
                            'last_date', v_last, 'scores', v_scores);
end $$;
revoke execute on function public.abeka_child_summary(uuid, date) from public, anon;
grant  execute on function public.abeka_child_summary(uuid, date) to authenticated;
notify pgrst, 'reload schema';

-- ── 8. 「여기까지는 했음」 일괄 확인 (교직원) ───────────────────
--  처음 연결하면 지난 수업이 전부 「밀린 것」으로 잡힌다. 이미 해 온 부분을
--  날짜를 골라 한 번에 「했음 · 확인」 으로 만든다. 점수는 건드리지 않는다
--  (시험은 점수 없이 확인만 되고, 점수는 나중에 줄마다 적는다).
--  이미 확인된 줄은 그대로 두고, 이 학생의 읽기 모둠이 아닌 읽기 줄과 쉬는 날은 건너뛴다.
create or replace function public.abeka_catch_up(p_student uuid, p_through date)
returns int language plpgsql security definer set search_path = public as $$
declare v_cid uuid; v_grp smallint; n int;
begin
  select community_id into v_cid from public.members where id = p_student;
  if v_cid is null or not public.staff_of(v_cid) then raise exception '확인 권한이 없습니다'; end if;
  if p_through is null then raise exception '날짜를 골라 주세요'; end if;
  select reading_group into v_grp from public.abeka_links where student_id = p_student;
  update public.abeka_plan
     set checked_at   = coalesce(checked_at, now()),
         confirmed_at = now(),
         confirmed_by = auth.uid(),
         updated_at   = now()
   where student_id = p_student and kind <> 'off' and plan_date <= p_through
     and confirmed_at is null
     and (grp is null or grp = v_grp);
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.abeka_catch_up(uuid, date) from public, anon;
grant execute on function public.abeka_catch_up(uuid, date) to authenticated;

-- ── 9. 프로그레스 리포트 (교직원) ───────────────────────────────
--  아베카 아카데미에 내는 종이 보고서를 여기서 미리 채워 두는 곳.
--  제출은 원본 양식에 손으로 옮겨 적는다 — 이 표는 「옮겨 적을 값」을 모아 둘 뿐이다.
--   · period 0   : 학생 정보 (계정 번호·학생 번호·학년 고르기 등 — 해마다 같은 것)
--   · period 1~6 : 그 학기의 점수 칸 · 구두 읽기 점수 · 예/아니오 칸
--   · data       : { "1.3": "95", "x:acct": "…" }  — 칸 이름 → 적은 값. 비운 칸은 키가 없다
--  부모님·학생에게는 열지 않는다 (교직원만 읽고, 쓰기는 함수로만).
--  ⚠️ 이 파일에는 아베카 교재 내용이 없다. 양식의 칸 구조는 앱의 assets/abeka_report_forms.json 에 있다.
create table if not exists public.abeka_report (
  student_id   uuid not null,
  period       smallint not null check (period between 0 and 6),
  community_id uuid not null,
  data         jsonb not null default '{}'::jsonb,
  updated_by   uuid,
  updated_at   timestamptz not null default now(),
  primary key (student_id, period)
);
alter table public.abeka_report enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public'
                  and tablename = 'abeka_report' and policyname = 'abeka_report_select') then
    create policy abeka_report_select on public.abeka_report
      for select to authenticated
      using ( public.staff_of(community_id) );
  end if;
end $$;

revoke all on public.abeka_report from anon;
revoke insert, update, delete on public.abeka_report from authenticated;
grant select on public.abeka_report to authenticated;

--  칸을 적는다. p_patch 는 {"칸이름":"값", …}. 값이 빈 글자("")면 그 칸을 비운다.
--  통째로 덮어쓰지 않고 바뀐 칸만 합친다 (두 선생님이 다른 칸을 동시에 적어도 서로 지우지 않게).
--  돌려주는 값 = 합친 뒤의 전체 칸.
create or replace function public.abeka_report_set(p_student uuid, p_period int, p_patch jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_cid uuid; v_on boolean; v_old jsonb; v_new jsonb;
begin
  if p_period is null or p_period < 0 or p_period > 6 then raise exception '학기는 0~6 입니다'; end if;
  if p_patch is null or jsonb_typeof(p_patch) <> 'object' then raise exception '적을 내용이 올바르지 않습니다'; end if;
  if (select count(*) from jsonb_object_keys(p_patch)) > 150 then raise exception '한 번에 너무 많습니다'; end if;
  if exists (select 1 from jsonb_each(p_patch) e
              where jsonb_typeof(e.value) <> 'string' or length(e.value #>> '{}') > 120 or length(e.key) > 40) then
    raise exception '칸 값이 올바르지 않습니다';
  end if;
  select m.community_id into v_cid from public.members m where m.id = p_student;
  if v_cid is null or not public.staff_of(v_cid) then raise exception '적을 권한이 없습니다'; end if;
  select c.abeka_enabled into v_on from public.communities c where c.id = v_cid;
  if not coalesce(v_on, false) then raise exception '아베카를 쓰지 않는 공동체입니다'; end if;

  select data into v_old from public.abeka_report where student_id = p_student and period = p_period;
  select coalesce(jsonb_object_agg(e.key, e.value), '{}'::jsonb) into v_new
    from jsonb_each(coalesce(v_old, '{}'::jsonb) || p_patch) e
   where e.value <> '""'::jsonb;

  insert into public.abeka_report (student_id, period, community_id, data, updated_by, updated_at)
  values (p_student, p_period, v_cid, v_new, auth.uid(), now())
  on conflict (student_id, period)
  do update set data = excluded.data, updated_by = excluded.updated_by, updated_at = excluded.updated_at;
  return v_new;
end $$;
revoke execute on function public.abeka_report_set(uuid, int, jsonb) from public, anon;
grant  execute on function public.abeka_report_set(uuid, int, jsonb) to authenticated;

notify pgrst, 'reload schema';
