-- 📋 보고서를 '받는 사람' 이 열 수 있게
--
--   적용됨: 2026-12-08 · 마이그레이션 이름 notes_select_report_recipients
--
--  ■ 무엇이 고장나 있었나
--
--   다리 함수(supabase/functions/biseo-bridge)는 받는 분에게 보고서 링크
--   '#note=<id>' 를 줍니다. 그런데 notes_select 규칙에는 보고 규칙 조항이
--   없었습니다 — 본인 것 / community / selected 뿐이었습니다.
--
--   다리는 **서비스 열쇠**로 읽으니 IM Keeper 에는 「누가 냈다」 가 잘 보입니다.
--   그런데 사람이 그 링크를 브라우저로 열면 RLS 가 막습니다. 목록은 보이는데
--   눌러도 안 열립니다 — 제일 헷갈리는 종류의 고장입니다. 쓴 사람도, 받는
--   사람도 무엇이 잘못됐는지 알 수가 없습니다.
--
--  ■ 어디까지 열었나
--
--   rule_id 가 있는 노트(= 보고서)에만 해당합니다. 그 규칙의
--     · 받는 사람(recipients)
--     · 그 공동체 관리자(report_is_admin: 총관리자, 또는 같은 공동체의
--       관리자·부총관리자)
--   가 읽습니다. **보통 노트는 하나도 더 열리지 않습니다.**
--
--   ⚠️ 넣을 때 실제로 재 봤습니다 —
--        받는 사람              can_read_report = true
--        받는 사람도 관리자도 아닌 교직원   false
--      그리고 rule_id 가 있는 노트가 0개였으므로, 이 조항으로 그때 보이는
--      노트가 늘어난 사람은 아무도 없었습니다.
--
--   ⚠️ 초안(아직 제출 안 한 것)도 열립니다. 다리가 초안에도 링크를 주기
--      때문에, 막아 두면 또 「눌러도 안 열림」 이 됩니다. 초안을 못 보게
--      하려면 can_read_report 안에 report_status = 'submitted' 조건을
--      더하고, 다리 쪽에서도 초안에는 url 을 주지 않도록 같이 고치세요.
--      (한쪽만 고치면 같은 고장이 되돌아옵니다)

create or replace function public.can_read_report(p_rule uuid)
returns boolean
language sql
stable
security definer
set search_path to 'public'
as $$
  select exists (
    select 1
      from public.report_rules r
     where r.id = p_rule
       and ( public.report_is_admin(r.community_id)
             or auth.uid() = any (coalesce(r.recipients, '{}'::uuid[])) )
  );
$$;

--  ⚠️ 있던 세 조항은 글자 하나 안 바꾸고 그대로 둡니다. 마지막 줄만 더합니다.
--     (create policy 로 새로 만들면 기존 조항을 옮겨 적다가 틀립니다.
--      alter policy 로 바꾸면 이름·대상이 그대로 남습니다)
alter policy notes_select on public.notes using (
  (user_id = auth.uid())
  or (visibility = 'community' and community_id = my_community_id())
  or (visibility = 'selected' and community_id = my_community_id()
      and ( auth.uid() = any (share_members)
            or (my_group_id() is not null and my_group_id() = any (share_groups)) ))
  or (rule_id is not null and public.can_read_report(rule_id))
);
