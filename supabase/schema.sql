-- Kho nhạc online của app LSR MUSIC.
-- Cách dùng: mở SQL Editor trong dự án Supabase, dán toàn bộ file này vào rồi bấm Run.
-- Chạy lại nhiều lần cũng không mất dữ liệu.

-- Thông tin từng bài hát. Mỗi dòng thuộc về đúng một tài khoản.
create table if not exists public.songs (
  user_id        uuid             not null default auth.uid() references auth.users (id) on delete cascade,
  id             uuid             not null,
  title          text             not null,
  artist         text,
  album_tag      text,
  duration_sec   double precision,
  file_path      text             not null,
  cover_path     text,
  original_name  text             not null,
  file_size      bigint           not null,
  is_favorite    boolean          not null default false,
  color          text,
  added_at       bigint           not null,
  updated_at     bigint           not null,
  primary key (user_id, id)
);

-- Lời bài hát.
create table if not exists public.lyrics (
  user_id     uuid    not null default auth.uid(),
  song_id     uuid    not null,
  plain_text  text    not null,
  lrc         text,
  source      text    not null,
  updated_at  bigint  not null,
  primary key (user_id, song_id),
  foreign key (user_id, song_id) references public.songs (user_id, id) on delete cascade
);

-- Album. Các bài trong album xếp theo đúng thứ tự của song_ids.
create table if not exists public.albums (
  user_id     uuid    not null default auth.uid() references auth.users (id) on delete cascade,
  id          uuid    not null,
  name        text    not null,
  cover_path  text,
  color       text,
  song_ids    uuid[]  not null default '{}',
  created_at  bigint  not null,
  updated_at  bigint  not null,
  primary key (user_id, id)
);

-- Mã của các bài hát và album đã xóa, để máy khác cũng xóa theo.
create table if not exists public.deletions (
  user_id     uuid    not null default auth.uid() references auth.users (id) on delete cascade,
  id          uuid    not null,
  deleted_at  bigint  not null,
  primary key (user_id, id)
);

-- Mỗi người chỉ đọc và sửa được dữ liệu của chính mình.
alter table public.songs enable row level security;
alter table public.lyrics enable row level security;
alter table public.albums enable row level security;
alter table public.deletions enable row level security;

drop policy if exists "Nhac cua toi" on public.songs;
create policy "Nhac cua toi" on public.songs
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Loi cua toi" on public.lyrics;
create policy "Loi cua toi" on public.lyrics
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Album cua toi" on public.albums;
create policy "Album cua toi" on public.albums
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Muc da xoa cua toi" on public.deletions;
create policy "Muc da xoa cua toi" on public.deletions
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Chưa đăng nhập thì không chạm được vào bảng nào.
revoke all on public.songs, public.lyrics, public.albums, public.deletions from anon;
grant select, insert, update, delete
  on public.songs, public.lyrics, public.albums, public.deletions to authenticated;

-- Nơi chứa file nhạc và ảnh bìa: riêng tư, mỗi tài khoản một thư mục mang mã của mình.
insert into storage.buckets (id, name, public, file_size_limit)
values ('library', 'library', false, 52428800)
on conflict (id) do update set public = false, file_size_limit = 52428800;

drop policy if exists "File nhac cua toi" on storage.objects;
create policy "File nhac cua toi" on storage.objects
  for all to authenticated
  using (bucket_id = 'library' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'library' and (storage.foldername(name))[1] = (select auth.uid())::text);
