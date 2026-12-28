-- 🔒 자료실 폴더 ID 옮기기 — 새 화면을 올린 **다음에** 돌립니다
--
--  먼저 돌리면 옛 화면의 「자료실 폴더」 칸이 빈 것처럼 보입니다.
--  순서: 자료실_볼사람정하기_DB설치.sql → drive-list 배포 → 화면 올리기 → 이것
--
--  옛 화면이 아직 열려 있는 사람이 폴더를 저장해도 잃지 않게, 옛 칸에 적히면
--  새 표로 옮기고 옛 칸은 비웁니다.
create or replace function public.communities_drive_root_move()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if coalesce(trim(new.drive_root_folder_id), '') <> '' then
    insert into public.community_drive_roots (community_id, folder_id, updated_at)
      values (new.id, trim(new.drive_root_folder_id), now())
      on conflict (community_id) do update set folder_id = excluded.folder_id, updated_at = now();
    new.drive_root_folder_id := null;
  end if;
  return new;
end $$;
revoke all on function public.communities_drive_root_move() from public, anon, authenticated;
do $$ begin
  if not exists (select 1 from pg_trigger where tgrelid='public.communities'::regclass and tgname='communities_drive_root_move') then
    create trigger communities_drive_root_move before update of drive_root_folder_id on public.communities
      for each row execute function public.communities_drive_root_move();
  end if;
end $$;
update public.communities set drive_root_folder_id = drive_root_folder_id where coalesce(trim(drive_root_folder_id),'') <> '';
