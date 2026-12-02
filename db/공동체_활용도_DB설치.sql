-- ═══════════════════════════════════════════════════════════════════
--  📊 공동체 활용도 — 관리 ▸ 공동체 목록의 상태 딱지
--  Supabase → SQL Editor 에 붙여넣고 Run 하세요. 여러 번 돌려도 됩니다.
-- ═══════════════════════════════════════════════════════════════════
--
--  선교사님: 「각 공동체가 얼마나 TCS를 잘 활용하고 있는지 한눈에」
--
--  ⚠️ 왜 점수 하나로 안 하는가 —
--     재 보니 **건수만 세면 거꾸로 읽힙니다.**
--       · 아크      : 96건 중 94건이 채팅 (98%) → 카톡 대용으로만 씀
--       · 프로토스  : 308건 중 채팅은 9건 (3%)  → 기록만 열심히 씀
--     건수는 비슷한데 상태가 전혀 다릅니다. 그래서 네 가지를 따로 재서
--     **상태 딱지**로 보여 줍니다.
--
--  ⚠️ 브라우저에서 표 열일곱 개를 공동체마다 훑으면 느립니다.
--     서버에서 한 번에 세서 한 줄씩 돌려줍니다.
--
--  ⚠️ 「손댄 사람」 은 **그 공동체의 승인된 멤버만** 셉니다. 두 번 틀렸습니다 —
--       ① 전체 공동체 소통창이 있어서, 남의 공동체 사람이 그 방에 글을 쓰면
--          그 공동체 활동으로 잡힙니다 → IM USA 가 111%
--       ② 분모만 승인자로 세면 탈퇴·대기 멤버가 분자에 남습니다 → 더초즌이 111%
--     둘 다 실제로 나왔던 값입니다. 지금은 양쪽을 승인자로 맞췄습니다.
--
--  🔒 누가 보는가 —
--       · 총관리자   : 공동체 전부
--       · 부총관리자 : **자기 묶음(공동체 종류)만**. 화면의
--                      visibleCommunities() 와 똑같은 범위입니다.
--       · 그 아래    : 한 줄도 안 옵니다 (공동체 관리자·행정담당자·간사·
--                      선생님·학생·학부모)
--     다른 묶음의 활동량은 남에게 보일 것이 아닙니다. security definer 로
--     돌되 줄마다 신분을 봅니다. 화면에서 숨기는 것이 아닙니다.
-- ═══════════════════════════════════════════════════════════════════

--  공동체 종류를 화면의 commKind() 와 **같은 규칙**으로 읽습니다.
--  ⚠️ 여기서 한 번 틀렸습니다 — community·academy 둘만 적어서 세 번째인
--     overseas(해외 그룹)가 조용히 'community' 로 삼켜졌습니다. 해외 그룹
--     담당 부총관리자에게 리뉴젠 공동체 21개가 다 보였을 것입니다.
--     종류를 늘릴 때는 index.html 의 COMM_KINDS 와 이 함수를 같이 늘리세요.
create or replace function public.comm_kind_of(k text)
returns text
language sql
immutable
set search_path = public
as $$
  select case when k in ('community','academy','overseas') then k else 'community' end;
$$;

create or replace function public.community_usage_30d()
returns table (
  community_id uuid,
  members      int,         -- 승인된 멤버 수
  actors       int,         -- 최근 30일에 뭔가 한 그 공동체 멤버 수
  acts         int,         -- 최근 30일 활동 건수
  chat         int,         -- 그중 채팅
  feats        int,         -- 최근 30일에 쓴 기능 수 (채팅 뺀)
  ever         boolean,     -- 한 번이라도 쓴 적이 있나
  last_at      timestamptz  -- 마지막 활동
)
language sql
stable
security definer
set search_path = public
as $$
  with me as (
    --  총관리자 / 부총관리자 / 부총관리자가 맡은 묶음
    select public.is_improve_admin() as sup,
           public.is_vice_admin()    as vice,
           (select public.comm_kind_of(c.kind)
              from members m join communities c on c.id = m.community_id
             where m.id = auth.uid()) as my_kind
  ),
  act as (
    select ch.community_id, '채팅'::text k, m.sender_id uid, m.created_at
      from messages m join channels ch on ch.id = m.channel_id
    union all select community_id,'공지',   created_by,  created_at from announcements
    union all select community_id,'일정',   created_by,  created_at from events
    union all select community_id,'출석',   recorded_by, created_at from attendance_daily
    union all select community_id,'기록',   created_by,  created_at from counseling_logs
    union all select community_id,'기록',   created_by,  created_at from health_logs
    union all select community_id,'기록',   created_by,  created_at from observation_logs
    union all select community_id,'학비',   created_by,  created_at from tuition_bills
    union all select community_id,'용돈',   member_id,   created_at from allowance_entries
    union all select community_id,'용돈',   created_by,  created_at from deposit_entries
    union all select community_id,'매점',   member_id,   created_at from store_sales
    union all select community_id,'결재',   null::uuid,  created_at from approval_docs
    union all select community_id,'증명서', issued_by,   created_at from certificates
    union all select community_id,'노트',   user_id,     created_at from notes
    union all select community_id,'기도제목',member_id,  created_at from prayers
    union all select community_id,'독서',   student_id,  created_at from reading_logs
    union all select community_id,'주간기록',author_id,  created_at from weekly_logs
  ),
  recent as (select * from act where created_at >= now() - interval '30 day')
  select c.id,
         (select count(*)::int from members m
           where m.community_id = c.id and m.status = 'approved'),
         --  ⚠️ 그 공동체 멤버만 셉니다 (위 주의 참고)
         (select count(distinct r.uid)::int from recent r
            join members m2 on m2.id = r.uid
                           and m2.community_id = c.id
                           and m2.status = 'approved'
           where r.community_id = c.id),
         (select count(*)::int                    from recent r where r.community_id = c.id),
         (select count(*)::int                    from recent r where r.community_id = c.id and r.k = '채팅'),
         (select count(distinct r.k)::int         from recent r where r.community_id = c.id and r.k <> '채팅'),
         (select exists (select 1 from act a where a.community_id = c.id)),
         (select max(a.created_at)                from act a where a.community_id = c.id)
    from communities c, me
   where me.sup
      or (me.vice and public.comm_kind_of(c.kind) = me.my_kind);
$$;

revoke all on function public.community_usage_30d() from public;
grant execute on function public.community_usage_30d() to authenticated;

--  제대로 깔렸는지 확인
do $$
declare n int;
begin
  select count(*) into n from pg_proc p join pg_namespace s on s.oid = p.pronamespace
   where s.nspname = 'public'
     and p.proname in ('community_usage_30d', 'comm_kind_of');
  if n <> 2 then raise exception '함수가 안 깔렸습니다 (2개여야 하는데 %개)', n; end if;
  --  종류 가르기가 세 가지 다 되는지 (overseas 를 빼먹어서 한 번 틀렸습니다)
  if public.comm_kind_of('overseas') <> 'overseas' then
    raise exception '해외 그룹이 공동체로 삼켜집니다';
  end if;
  if public.comm_kind_of(null) <> 'community' then
    raise exception '종류가 비어 있으면 공동체로 봐야 합니다';
  end if;
  raise notice '공동체 활용도 — 설치 완료';
end $$;
