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
--  ⚠️ 「손댄 사람」 은 **그 공동체 멤버만** 셉니다.
--     전체 공동체 소통창이 있어서, 남의 공동체 사람이 그 방에 글을 쓰면
--     그 공동체 활동으로 잡힙니다. 그대로 세면 참여율이 111% 가 됩니다
--     (IM USA·더초즌에서 실제로 그렇게 나왔습니다).
--
--  🔒 총관리자만 부릅니다. 다른 공동체의 활동량은 남에게 보일 것이
--     아닙니다. security definer 로 돌되 맨 앞에서 신분을 봅니다.
-- ═══════════════════════════════════════════════════════════════════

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
  with guard as (
    --  총관리자가 아니면 한 줄도 안 돌려줍니다.
    select public.is_improve_admin() as ok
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
            join members m2 on m2.id = r.uid and m2.community_id = c.id
           where r.community_id = c.id),
         (select count(*)::int                    from recent r where r.community_id = c.id),
         (select count(*)::int                    from recent r where r.community_id = c.id and r.k = '채팅'),
         (select count(distinct r.k)::int         from recent r where r.community_id = c.id and r.k <> '채팅'),
         (select exists (select 1 from act a where a.community_id = c.id)),
         (select max(a.created_at)                from act a where a.community_id = c.id)
    from communities c, guard g
   where g.ok;
$$;

revoke all on function public.community_usage_30d() from public;
grant execute on function public.community_usage_30d() to authenticated;

--  제대로 깔렸는지 확인
do $$
declare n int;
begin
  select count(*) into n from pg_proc p join pg_namespace s on s.oid = p.pronamespace
   where s.nspname = 'public' and p.proname = 'community_usage_30d';
  if n <> 1 then raise exception '함수가 안 깔렸습니다 (%개)', n; end if;
  raise notice '공동체 활용도 — 설치 완료';
end $$;
