-- =====================================================================
--  🗂 공동체 노트 양식 → 노트북에 묶기 (데일리보고서 · 주간 미팅 기록)
--
--   note_templates 에 세 칸을 더합니다.
--   · notebook   : 이 양식으로 쓴 노트가 들어갈 노트북
--   · visibility : private(나만) | community(공동체 전체) | admins(본인+관리자)
--   · schedule   : 언제 쓰는 양식인지 (IM비서가 마감·미제출을 챙길 때 읽음)
--                  {"kind":"daily","due":"21:30","due_wed":"18:30"}
--                  {"kind":"weekly","dow":1,"start":"13:30","end":"14:30"}
--
--  Supabase → SQL Editor 에 붙여넣고 실행하세요. (재실행해도 안전)
-- =====================================================================
alter table public.note_templates
  add column if not exists notebook   text,
  add column if not exists visibility text not null default 'private',
  add column if not exists sort       int  not null default 0,
  add column if not exists schedule   jsonb;

create index if not exists note_tpl_book_idx on public.note_templates (community_id, notebook);
NOTIFY pgrst, 'reload schema';

-- '본인 + 관리자만' 양식의 볼 사람: 내 공동체 관리자 + 총관리자
create or replace function public.note_admin_ids()
returns uuid[] language sql security definer stable set search_path = public as $$
  select coalesce(array_agg(id), '{}') from public.members
   where id <> auth.uid()
     and (community_role = 'super_admin'
          or (community_id = public.my_community_id() and community_role in ('community_admin','vice_admin')));
$$;
revoke all on function public.note_admin_ids() from public, anon;
grant execute on function public.note_admin_ids() to authenticated;
