-- ══════════════════════════════════════════════════════════════
--  보고 체계 1단계 — 관리자가 양식·규칙(누가·언제·누구에게)을 정하고,
--  지정된 사람은 보고·기록창에서 「보고 올리기」
--  (IMUSA 시작 · 2026-12)
-- ══════════════════════════════════════════════════════════════
--
--  ★ 여러 번 실행해도 안전합니다 (재실행 가능).
--  ★ notes_select 는 건드리지 않습니다. 받는 사람은 기존 「고른 사람만(selected)」
--    공개로 읽습니다.
--
--  구성
--   ① report_rules      : 규칙 표 (양식 · 작성자 · 주기 · 마감 · 받는 사람)
--   ② notes 새 칸       : report_status · submitted_at · rule_id · period_key · due_at
--   ③ 지키는 선(트리거) : 보고 노트의 규칙/기간/공개범위는 서버 길로만 바뀜
--   ④ 함수              : report_start · report_submit · report_overview
--   ⑤ 관리자 양식 쓰기  : 공동체 양식(note_templates)을 관리자가 만들고 고침
--
--  제출 후 수정은 가능합니다. 제출 후 2분이 지나 고치면 「수정됨」 으로 보입니다
--  (updated_at > submitted_at + 2분).
-- ══════════════════════════════════════════════════════════════

-- ── 도우미 ──────────────────────────────────────────────────────
create or replace function public.report_is_admin(p_cid uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.members m
     where m.id = auth.uid()
       and coalesce(m.status, 'active') <> 'removed'
       and ( m.community_role = 'super_admin'
             or ( m.community_role in ('community_admin', 'vice_admin')
                  and m.community_id = p_cid ) )
  );
$$;
revoke all on function public.report_is_admin(uuid) from public, anon;
grant execute on function public.report_is_admin(uuid) to authenticated;

-- ── ① 규칙 표 ───────────────────────────────────────────────────
create table if not exists public.report_rules (
  id               uuid primary key default gen_random_uuid(),
  community_id     uuid not null,
  template_id      uuid,                                   -- note_templates.id (양식)
  title            text not null,                          -- 예) 주간 보고
  assignee_members uuid[] not null default '{}',           -- 작성자(사람)
  assignee_roles   text[]  not null default '{}',          -- 작성자(직책) 예) {'teacher'}
  recipients       uuid[]  not null default '{}',          -- 받는 사람
  freq             text    not null default 'weekly',      -- daily | weekly | monthly | once
  weekday          int     not null default 5,             -- weekly: 1=월 … 7=일
  day_of_month     int     not null default 1,             -- monthly
  once_date        date,                                   -- once
  due_time         time    not null default '21:30',
  tz               text    not null default 'America/Chicago',
  active           boolean not null default true,
  created_by       uuid,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint report_rules_freq_ck check (freq in ('daily','weekly','monthly','once')),
  constraint report_rules_wd_ck   check (weekday between 1 and 7),
  constraint report_rules_dom_ck  check (day_of_month between 1 and 31)
);
create index if not exists report_rules_comm_idx on public.report_rules(community_id);

alter table public.report_rules enable row level security;

-- 보는 사람 : 관리자 / 작성자 / 받는 사람
drop policy if exists report_rules_select on public.report_rules;
create policy report_rules_select on public.report_rules
  for select to authenticated
  using (
    public.report_is_admin(community_id)
    or ( community_id = public.my_community_id()
         and ( auth.uid() = any (assignee_members)
               or auth.uid() = any (recipients)
               or exists (select 1 from public.members m
                           where m.id = auth.uid()
                             and m.community_role = any (assignee_roles)) ) )
  );

drop policy if exists report_rules_insert on public.report_rules;
create policy report_rules_insert on public.report_rules
  for insert to authenticated
  with check (public.report_is_admin(community_id));

drop policy if exists report_rules_update on public.report_rules;
create policy report_rules_update on public.report_rules
  for update to authenticated
  using (public.report_is_admin(community_id))
  with check (public.report_is_admin(community_id));

drop policy if exists report_rules_delete on public.report_rules;
create policy report_rules_delete on public.report_rules
  for delete to authenticated
  using (public.report_is_admin(community_id));

-- ── ② notes 새 칸 ───────────────────────────────────────────────
alter table public.notes add column if not exists report_status text;        -- draft | submitted
alter table public.notes add column if not exists submitted_at  timestamptz;
alter table public.notes add column if not exists rule_id       uuid;
alter table public.notes add column if not exists period_key    text;        -- 기간의 기준 날짜 YYYY-MM-DD
alter table public.notes add column if not exists due_at        timestamptz;

create unique index if not exists notes_report_uniq
  on public.notes(rule_id, user_id, period_key) where rule_id is not null;

-- ── ③ 지키는 선 ─────────────────────────────────────────────────
--  보고 노트의 규칙·기간·상태·공개범위·노트북은 아래 함수들만 바꿉니다.
--  (직접 update/insert 로는 못 바꿈 — 제목·본문·태그는 글쓴이가 계속 고칠 수 있음)
create or replace function public.report_notes_guard()
returns trigger
language plpgsql
as $$
begin
  if coalesce(current_setting('app.report_rpc', true), '') = '1' then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.rule_id is not null or new.report_status is not null
       or new.submitted_at is not null or new.period_key is not null or new.due_at is not null then
      raise exception '보고 노트는 「보고 시작」 으로만 만들 수 있습니다.';
    end if;
    return new;
  end if;

  -- UPDATE : 보고 노트면 잠긴 칸을 옛 값으로 되돌림
  if old.rule_id is not null then
    new.rule_id       := old.rule_id;
    new.period_key    := old.period_key;
    new.due_at        := old.due_at;
    new.report_status := old.report_status;
    new.submitted_at  := old.submitted_at;
    new.visibility    := old.visibility;
    new.share_members := old.share_members;
    new.share_groups  := old.share_groups;
    new.notebook      := old.notebook;
    new.community_id  := old.community_id;
    new.user_id       := old.user_id;
  else
    -- 보통 노트가 보고 노트로 바뀌는 길 차단
    new.rule_id       := null;
    new.period_key    := old.period_key;
    new.due_at        := old.due_at;
    new.report_status := old.report_status;
    new.submitted_at  := old.submitted_at;
  end if;
  return new;
end
$$;

drop trigger if exists notes_report_guard on public.notes;
create trigger notes_report_guard
  before insert or update on public.notes
  for each row execute function public.report_notes_guard();

-- ── ④ 함수 ──────────────────────────────────────────────────────
-- 이 규칙의 작성자인가
create or replace function public.report_is_assignee(p_rule public.report_rules, p_uid uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select p_uid = any (p_rule.assignee_members)
      or exists (select 1 from public.members m
                  where m.id = p_uid
                    and m.community_id = p_rule.community_id
                    and coalesce(m.status, 'active') <> 'removed'
                    and m.community_role = any (p_rule.assignee_roles));
$$;
revoke all on function public.report_is_assignee(public.report_rules, uuid) from public, anon;
grant execute on function public.report_is_assignee(public.report_rules, uuid) to authenticated;

-- 마감 시각 계산 (기간 기준 날짜 + 규칙)
create or replace function public.report_due_at(p_rule public.report_rules, p_anchor date)
returns timestamptz
language plpgsql immutable
as $$
declare
  d date;
  last_day date;
begin
  if p_rule.freq = 'daily' then
    d := p_anchor;
  elsif p_rule.freq = 'weekly' then
    d := p_anchor + (p_rule.weekday - 1);
  elsif p_rule.freq = 'monthly' then
    last_day := (date_trunc('month', p_anchor) + interval '1 month - 1 day')::date;
    d := least(p_anchor + (p_rule.day_of_month - 1), last_day);
  else
    d := coalesce(p_rule.once_date, p_anchor);
  end if;
  return (d + p_rule.due_time) at time zone p_rule.tz;
end
$$;

-- 보고 시작 : 이 기간의 보고 노트를 만들거나, 있으면 그대로 돌려줌
create or replace function public.report_start(p_rule uuid, p_period date)
returns public.notes
language plpgsql
security definer
set search_path = public
as $$
declare
  v_rule   public.report_rules;
  v_me     public.members;
  v_tpl    public.note_templates;
  v_note   public.notes;
  v_label  text;
begin
  select * into v_me from public.members where id = auth.uid();
  if v_me.id is null or coalesce(v_me.status, 'active') = 'removed' then
    raise exception '권한이 없습니다.';
  end if;

  select * into v_rule from public.report_rules where id = p_rule;
  if v_rule.id is null or not v_rule.active then
    raise exception '사용 중인 보고 규칙이 아닙니다.';
  end if;
  if v_rule.community_id <> v_me.community_id and v_me.community_role <> 'super_admin' then
    raise exception '이 공동체의 보고가 아닙니다.';
  end if;
  if not public.report_is_assignee(v_rule, auth.uid()) then
    raise exception '이 보고의 작성자로 지정되지 않았습니다.';
  end if;

  -- 기간 기준 날짜 확인
  if v_rule.freq = 'weekly' and extract(isodow from p_period) <> 1 then
    raise exception '주간 보고의 기간은 월요일 날짜여야 합니다.';
  end if;
  if v_rule.freq = 'monthly' and extract(day from p_period) <> 1 then
    raise exception '월간 보고의 기간은 1일 날짜여야 합니다.';
  end if;

  select * into v_note from public.notes
   where rule_id = p_rule and user_id = auth.uid() and period_key = p_period::text;
  if v_note.id is not null then
    return v_note;
  end if;

  if v_rule.template_id is not null then
    select * into v_tpl from public.note_templates where id = v_rule.template_id;
  end if;

  v_label := case v_rule.freq
    when 'weekly'  then to_char(p_period, 'MM/DD') || ' 주'
    when 'monthly' then to_char(p_period, 'YYYY"년" MM"월"')
    else to_char(p_period, 'YYYY-MM-DD') end;

  perform set_config('app.report_rpc', '1', true);

  insert into public.notes (
    community_id, user_id, author_name, title, body, tags, notebook,
    visibility, share_members, share_groups,
    report_status, rule_id, period_key, due_at
  ) values (
    v_rule.community_id, auth.uid(), v_me.name,
    v_rule.title || ' · ' || v_label,
    coalesce(v_tpl.body, ''),
    coalesce(v_tpl.tags, '{}'),
    coalesce(v_tpl.notebook, '보고'),
    'selected',
    array(select x from unnest(v_rule.recipients) x where x <> auth.uid()),
    '{}'::uuid[],
    'draft', v_rule.id, p_period::text, public.report_due_at(v_rule, p_period)
  )
  returning * into v_note;

  return v_note;
end
$$;
revoke all on function public.report_start(uuid, date) from public, anon;
grant execute on function public.report_start(uuid, date) to authenticated;

-- 보고 올리기 : 처음 한 번 submitted_at 기록. 받는 사람은 규칙의 현재 값으로 다시 맞춤.
create or replace function public.report_submit(p_note uuid)
returns public.notes
language plpgsql
security definer
set search_path = public
as $$
declare
  v_note public.notes;
  v_rule public.report_rules;
begin
  select * into v_note from public.notes where id = p_note;
  if v_note.id is null or v_note.user_id <> auth.uid() or v_note.rule_id is null then
    raise exception '올릴 수 있는 보고 노트가 아닙니다.';
  end if;
  select * into v_rule from public.report_rules where id = v_note.rule_id;

  perform set_config('app.report_rpc', '1', true);

  update public.notes
     set report_status = 'submitted',
         submitted_at  = coalesce(submitted_at, now()),
         share_members = case when v_rule.id is null then share_members
                              else array(select x from unnest(v_rule.recipients) x where x <> auth.uid()) end,
         updated_at    = now()
   where id = p_note
  returning * into v_note;

  return v_note;
end
$$;
revoke all on function public.report_submit(uuid) from public, anon;
grant execute on function public.report_submit(uuid) to authenticated;

-- 현황 : 관리자·받는 사람이 한 기간의 작성자별 제출 상태를 봄
create or replace function public.report_overview(p_rule uuid, p_period date)
returns table (
  member_id     uuid,
  member_name   text,
  note_id       uuid,
  report_status text,
  submitted_at  timestamptz,
  updated_at    timestamptz,
  due_at        timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_rule public.report_rules;
begin
  select * into v_rule from public.report_rules where id = p_rule;
  if v_rule.id is null then
    raise exception '규칙을 찾을 수 없습니다.';
  end if;
  if not ( public.report_is_admin(v_rule.community_id) or auth.uid() = any (v_rule.recipients) ) then
    raise exception '볼 수 있는 권한이 없습니다.';
  end if;

  return query
  select m.id, m.name, n.id, n.report_status, n.submitted_at, n.updated_at,
         public.report_due_at(v_rule, p_period)
    from public.members m
    left join public.notes n
           on n.rule_id = v_rule.id and n.user_id = m.id and n.period_key = p_period::text
   where m.community_id = v_rule.community_id
     and coalesce(m.status, 'active') <> 'removed'
     and ( m.id = any (v_rule.assignee_members)
           or m.community_role = any (v_rule.assignee_roles) )
   order by m.name;
end
$$;
revoke all on function public.report_overview(uuid, date) from public, anon;
grant execute on function public.report_overview(uuid, date) to authenticated;

-- ── ⑤ 관리자가 공동체 양식을 만들고 고침 ────────────────────────
--  (기존 note_tpl_* 정책과 OR 로 합쳐집니다. 기존 동작은 그대로)
drop policy if exists note_tpl_admin_select on public.note_templates;
create policy note_tpl_admin_select on public.note_templates
  for select to authenticated using (public.report_is_admin(community_id));

drop policy if exists note_tpl_admin_insert on public.note_templates;
create policy note_tpl_admin_insert on public.note_templates
  for insert to authenticated with check (public.report_is_admin(community_id));

drop policy if exists note_tpl_admin_update on public.note_templates;
create policy note_tpl_admin_update on public.note_templates
  for update to authenticated
  using (public.report_is_admin(community_id))
  with check (public.report_is_admin(community_id));

drop policy if exists note_tpl_admin_delete on public.note_templates;
create policy note_tpl_admin_delete on public.note_templates
  for delete to authenticated using (public.report_is_admin(community_id));

NOTIFY pgrst, 'reload schema';

-- ── 확인 ──
-- 아래가 5줄 나오면 notes 새 칸 설치 완료입니다.
select column_name from information_schema.columns
where table_schema = 'public' and table_name = 'notes'
  and column_name in ('report_status','submitted_at','rule_id','period_key','due_at')
order by column_name;
