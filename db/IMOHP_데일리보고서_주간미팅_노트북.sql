-- =====================================================================
--  IMOHP — 데일리보고서 + 주간 미팅 노트북 (2026-11-30 실행함)
--  ※ db/노트양식_노트북연결_DB설치.sql 을 먼저 실행하세요.
--  양식 14개 (note_templates, 공동체 공용) + 노트북마다 📌 안내 노트 1개
-- =====================================================================
insert into public.note_templates (community_id,user_id,name,icon,body,tags,notebook,visibility,sort,schedule) values ('5f221f1b-8046-4680-b230-50874e87091a',null,'데일리보고서','📋','마감: 매일 21:30 (수요일은 18:30)

■ 개인경건생활
- 말씀:  장
- 기도:  분
- 운동: 

■ 사역자개발
- 트리플스쿨: 
- 독서: 
- 영어: 

■ 사역피드백 (선교사지침서 글)
- 

■ 개인피드백
- 

■ 업무
- 오늘: 
- 내일: 

#데일리보고서',array['데일리보고서']::text[],'데일리보고서','admins',0,'{"kind": "daily", "due": "21:30", "due_wed": "18:30"}'::jsonb);
insert into public.note_templates (community_id,user_id,name,icon,body,tags,notebook,visibility,sort,schedule) values ('5f221f1b-8046-4680-b230-50874e87091a',null,'학교운영·학사미팅','🗓','일시: 월요일 13:30-14:30
참석: 
불참(사유): 

■ 지난주 결정사항 점검
- 

■ 안건 · 논의
- 

■ 결정사항
- 

■ 할 일 (담당 · 기한)
- [ ] 

■ 기도제목
- 

#주간미팅 #학교운영학사미팅',array['주간미팅','학교운영학사미팅']::text[],'주간 ①월 13:30 학교운영·학사미팅','community',1,'{"kind": "weekly", "dow": 1, "start": "13:30", "end": "14:30", "part": "교육선교 · 선교사"}'::jsonb);
insert into public.note_templates (community_id,user_id,name,icon,body,tags,notebook,visibility,sort,schedule) values ('5f221f1b-8046-4680-b230-50874e87091a',null,'기숙사 리더 미팅','🗓','일시: 월요일 17:30-18:00
참석 학생: 
불참(사유): 

■ 오늘 나눈 내용
- 

■ 학생별 특이사항
- 

■ 다음 주까지 할 일
- [ ] 

■ 기도제목
- 

#주간미팅 #기숙사리더미팅',array['주간미팅','기숙사리더미팅']::text[],'주간 ①월 17:30 기숙사 리더 미팅','community',2,'{"kind": "weekly", "dow": 1, "start": "17:30", "end": "18:00", "part": "교육선교 · 학생미팅"}'::jsonb);
insert into public.note_templates (community_id,user_id,name,icon,body,tags,notebook,visibility,sort,schedule) values ('5f221f1b-8046-4680-b230-50874e87091a',null,'에코처치1 (글로리아&덴마크)','🗓','일시: 화요일 11:30-12:00
참석: 

■ 말씀 · 나눔
- 

■ 현지 상황
- 

■ 요청 · 필요한 것
- 

■ 다음 계획
- [ ] 

■ 기도제목
- 

#주간미팅 #에코처치1',array['주간미팅','에코처치1']::text[],'주간 ②화 11:30 에코처치1 (글로리아&덴마크)','community',3,'{"kind": "weekly", "dow": 2, "start": "11:30", "end": "12:00", "part": "현지선교"}'::jsonb);
insert into public.note_templates (community_id,user_id,name,icon,body,tags,notebook,visibility,sort,schedule) values ('5f221f1b-8046-4680-b230-50874e87091a',null,'에코처치2 (티나&좐로이드)','🗓','일시: 화요일 17:30-18:05
참석: 

■ 말씀 · 나눔
- 

■ 현지 상황
- 

■ 요청 · 필요한 것
- 

■ 다음 계획
- [ ] 

■ 기도제목
- 

#주간미팅 #에코처치2',array['주간미팅','에코처치2']::text[],'주간 ②화 17:30 에코처치2 (티나&좐로이드)','community',4,'{"kind": "weekly", "dow": 2, "start": "17:30", "end": "18:05", "part": "현지선교"}'::jsonb);
insert into public.note_templates (community_id,user_id,name,icon,body,tags,notebook,visibility,sort,schedule) values ('5f221f1b-8046-4680-b230-50874e87091a',null,'1인 1사역 부서장','🗓','일시: 화요일 18:10-19:00
참석 학생: 
불참(사유): 

■ 오늘 나눈 내용
- 

■ 학생별 특이사항
- 

■ 다음 주까지 할 일
- [ ] 

■ 기도제목
- 

#주간미팅 #1인1사역부서장',array['주간미팅','1인1사역부서장']::text[],'주간 ②화 18:10 1인 1사역 부서장','community',5,'{"kind": "weekly", "dow": 2, "start": "18:10", "end": "19:00", "part": "교육선교 · 학생미팅"}'::jsonb);
insert into public.note_templates (community_id,user_id,name,icon,body,tags,notebook,visibility,sort,schedule) values ('5f221f1b-8046-4680-b230-50874e87091a',null,'FLA미팅','🗓','일시: 수요일 13:00-14:00
참석: 
불참(사유): 

■ 지난주 결정사항 점검
- 

■ 안건 · 논의
- 

■ 결정사항
- 

■ 할 일 (담당 · 기한)
- [ ] 

■ 기도제목
- 

#주간미팅 #FLA미팅',array['주간미팅','FLA미팅']::text[],'주간 ③수 13:00 FLA미팅','community',6,'{"kind": "weekly", "dow": 3, "start": "13:00", "end": "14:00", "part": "교육선교 · 선교사"}'::jsonb);
insert into public.note_templates (community_id,user_id,name,icon,body,tags,notebook,visibility,sort,schedule) values ('5f221f1b-8046-4680-b230-50874e87091a',null,'필잇 교사회의','🗓','일시: 수요일 시간 미정
참석: 
불참(사유): 

■ 지난주 결정사항 점검
- 

■ 안건 · 논의
- 

■ 결정사항
- 

■ 할 일 (담당 · 기한)
- [ ] 

■ 기도제목
- 

#주간미팅 #필잇교사회의',array['주간미팅','필잇교사회의']::text[],'주간 ③수 필잇 교사회의','community',7,'{"kind": "weekly", "dow": 3, "start": null, "end": null, "part": "전략선교"}'::jsonb);
insert into public.note_templates (community_id,user_id,name,icon,body,tags,notebook,visibility,sort,schedule) values ('5f221f1b-8046-4680-b230-50874e87091a',null,'온택 교사회의','🗓','일시: 수요일 시간 미정
참석: 
불참(사유): 

■ 지난주 결정사항 점검
- 

■ 안건 · 논의
- 

■ 결정사항
- 

■ 할 일 (담당 · 기한)
- [ ] 

■ 기도제목
- 

#주간미팅 #온택교사회의',array['주간미팅','온택교사회의']::text[],'주간 ③수 온택 교사회의','community',8,'{"kind": "weekly", "dow": 3, "start": null, "end": null, "part": "전략선교"}'::jsonb);
insert into public.note_templates (community_id,user_id,name,icon,body,tags,notebook,visibility,sort,schedule) values ('5f221f1b-8046-4680-b230-50874e87091a',null,'DNA-12 목회자미팅','🗓','일시: 목요일 14:00
참석: 

■ 말씀 · 나눔
- 

■ 현지 상황
- 

■ 요청 · 필요한 것
- 

■ 다음 계획
- [ ] 

■ 기도제목
- 

#주간미팅 #DNA-12목회자미팅',array['주간미팅','DNA-12목회자미팅']::text[],'주간 ④목 14:00 DNA-12 목회자미팅','community',9,'{"kind": "weekly", "dow": 4, "start": "14:00", "end": null, "part": "현지선교"}'::jsonb);
insert into public.note_templates (community_id,user_id,name,icon,body,tags,notebook,visibility,sort,schedule) values ('5f221f1b-8046-4680-b230-50874e87091a',null,'리더교육','🗓','일시: 목요일 18:05-18:55
참석 학생: 
불참(사유): 

■ 오늘 나눈 내용
- 

■ 학생별 특이사항
- 

■ 다음 주까지 할 일
- [ ] 

■ 기도제목
- 

#주간미팅 #리더교육',array['주간미팅','리더교육']::text[],'주간 ④목 18:05 리더교육','community',10,'{"kind": "weekly", "dow": 4, "start": "18:05", "end": "18:55", "part": "교육선교 · 학생미팅"}'::jsonb);
insert into public.note_templates (community_id,user_id,name,icon,body,tags,notebook,visibility,sort,schedule) values ('5f221f1b-8046-4680-b230-50874e87091a',null,'영어 교사회의','🗓','일시: 금요일 09:30
참석: 
불참(사유): 

■ 지난주 결정사항 점검
- 

■ 안건 · 논의
- 

■ 결정사항
- 

■ 할 일 (담당 · 기한)
- [ ] 

■ 기도제목
- 

#주간미팅 #영어교사회의',array['주간미팅','영어교사회의']::text[],'주간 ⑤금 09:30 영어 교사회의','community',11,'{"kind": "weekly", "dow": 5, "start": "09:30", "end": null, "part": "교육선교 · 선교사"}'::jsonb);
insert into public.note_templates (community_id,user_id,name,icon,body,tags,notebook,visibility,sort,schedule) values ('5f221f1b-8046-4680-b230-50874e87091a',null,'ANTS팀&전략선교팀','🗓','일시: 금요일 10:00
참석: 

■ 말씀 · 나눔
- 

■ 현지 상황
- 

■ 요청 · 필요한 것
- 

■ 다음 계획
- [ ] 

■ 기도제목
- 

#주간미팅 #ANTS팀전략선교팀',array['주간미팅','ANTS팀전략선교팀']::text[],'주간 ⑤금 10:00 ANTS팀&전략선교팀','community',12,'{"kind": "weekly", "dow": 5, "start": "10:00", "end": null, "part": "현지선교"}'::jsonb);
insert into public.note_templates (community_id,user_id,name,icon,body,tags,notebook,visibility,sort,schedule) values ('5f221f1b-8046-4680-b230-50874e87091a',null,'SOT교사회의','🗓','일시: 금요일 11:00-11:20
참석: 
불참(사유): 

■ 지난주 결정사항 점검
- 

■ 안건 · 논의
- 

■ 결정사항
- 

■ 할 일 (담당 · 기한)
- [ ] 

■ 기도제목
- 

#주간미팅 #SOT교사회의',array['주간미팅','SOT교사회의']::text[],'주간 ⑤금 11:00 SOT교사회의','community',13,'{"kind": "weekly", "dow": 5, "start": "11:00", "end": "11:20", "part": "교육선교 · 선교사"}'::jsonb);

-- 노트북마다 📌 안내 노트 (공동체 공개 · 맨 위 고정) — 양식에서 만들어 냄
with t as (select * from note_templates where community_id='5f221f1b-8046-4680-b230-50874e87091a' and notebook is not null),
g as (select t.*,
  case when schedule->>'kind'='daily' then
    E'매일 쓰는 개인 보고서입니다. 하루에 한 장씩 씁니다.\n\n■ 쓰는 법\n1. 이 노트북을 엽니다.\n2. 「✍️ 오늘 기록 쓰기」를 누르면 오늘 날짜와 이름이 붙은 양식이 열립니다.\n3. 오늘 이미 쓴 보고서가 있으면 그것이 다시 열립니다.\n\n■ 마감\n- 매일 21:30\n- 수요일은 18:30\n\n■ 누가 보나\n- 본인과 공동체 관리자만 봅니다.\n\n■ 양식\n'
  else '매주 ' || (array['일','월','화','수','목','금','토'])[(schedule->>'dow')::int+1] || '요일 '
    || coalesce(schedule->>'start' || coalesce('-'||(schedule->>'end'),''),'시간 미정') || ' · ' || (schedule->>'part')
    || E'\n\n■ 쓰는 법\n1. 미팅이 끝나면 이 노트북을 엽니다.\n2. 「✍️ 오늘 기록 쓰기」를 누르면 날짜가 붙은 양식이 열립니다.\n3. 미팅 당일 안에 올려 주세요.\n\n■ 누가 보나\n- 공동체 전체가 봅니다.\n\n■ 양식\n'
  end || body as txt from t)
insert into notes (community_id,user_id,author_name,title,body,format,tags,notebook,pinned,visibility)
select community_id,'24ce78fb-995e-4aca-a1b7-40bf117d33af','Moses','📌 안내 · '||name,
  (select string_agg('<div>'|| case when l='' then '<br>' else replace(replace(replace(l,'&','&amp;'),'<','&lt;'),'>','&gt;') end ||'</div>','' order by n)
     from unnest(string_to_array(txt, E'\n')) with ordinality u(l,n)),
  'html','{}',notebook,true,'community'
from g;
