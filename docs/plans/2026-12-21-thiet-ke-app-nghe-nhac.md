# Thiết kế: App nghe nhạc LSR MUSIC cho iPhone và Android

- **Ngày:** 21/12/2026
- **Trạng thái:** bản đầu đã làm xong ngày 22/12/2026. Mục 1–16 là thiết kế ban đầu, mục 17 ghi những gì đã đổi
- **Kế hoạch làm từng bước:** [2026-12-21-ke-hoach-trien-khai.md](2026-12-21-ke-hoach-trien-khai.md)

## 1. Tóm tắt

App nghe nhạc cá nhân cho iPhone và Android, viết bằng **Expo (React Native + TypeScript)** trên máy Windows. **Không cần máy Mac, không tốn phí.** File nhạc (MP3, và M4A mua ở iTunes Store) được nhập vào và lưu ngay trong điện thoại, nghe offline. Ai muốn thì đăng nhập để có thêm kho online (mục 17).

Những điều đã chốt khi brainstorm:

| Câu hỏi | Bạn chọn |
|---|---|
| Có Mac, có trả phí Apple Developer không? | Không có Mac, muốn miễn phí |
| Ngôn ngữ lập trình | Chưa quen, theo gợi ý → **Expo (React Native)** |
| Nhạc lưu ở đâu | Ngay trong iPhone (offline) |
| Đưa lời bài hát vào thế nào | Dán lời, rồi tự canh giờ trong app |
| Album | Tự tạo album, và app tự xếp bài theo tên album có trong file MP3 |
| Tính năng thêm | Ngẫu nhiên và lặp lại, tìm kiếm, yêu thích, chép nhạc qua 3uTools |

## 2. Phạm vi bản đầu tiên

### Có

1. **Nhập nhạc (MP3, M4A):** chọn nhiều file một lúc từ app Tệp (iCloud Drive, Google Drive, trong máy…). Trên iPhone, bản cài thật còn cho chép thẳng từ máy tính bằng 3uTools hoặc iTunes.
2. **Thư viện:** tên bài, ca sĩ, ảnh bìa, thời lượng, đọc từ thông tin có sẵn trong file.
3. **Phát nhạc:** phát, tạm dừng, bài trước, bài sau, tua bằng thanh kéo và nút ±10 giây, hết bài tự chuyển.
4. **Ngẫu nhiên và lặp lại:** tắt lặp, lặp cả danh sách, lặp một bài.
5. **Phát khi khóa màn hình,** có nút điều khiển trên màn hình khóa (bản cài thật).
6. **Lời bài hát:** dán lời, canh giờ bằng cách chạm theo nhạc, rồi lời chạy theo nhạc; chạm vào một câu để tua tới đó.
7. **Hẹn giờ đi ngủ:** 5 đến 90 phút, tự nhập số phút, hoặc "hết bài này"; nhạc nhỏ dần rồi dừng.
8. **Album:** tạo, đổi tên, đổi ảnh bìa, thêm, bớt, sắp xếp bài; khi nhập nhạc thì tự xếp vào album theo tag.
9. **Yêu thích** và **tìm kiếm không dấu**.
10. Giao diện tiếng Việt, tông xanh đen – xanh bạc hà (đổi ngày 22/12/2026, xem mục 17).
11. Tài khoản, nghe online, tải về và đồng bộ nhiều máy bằng Supabase (thêm ngày 21/12/2026, xem mục 17).
12. Sửa tên bài hát và ca sĩ, đổi ảnh bìa, xóa bài (thêm ngày 22/12/2026, xem mục 17).
13. Bản cho Android (thêm ngày 22/12/2026, xem mục 17).

### Chưa làm (thêm sau nếu cần)

Equalizer, crossfade, sửa tag rồi ghi ngược vào file MP3, đưa lên App Store hoặc CH Play, đặt lại mật khẩu trong app.

## 3. Đưa app lên iPhone khi không có Mac

Dùng cả hai cách, mỗi cách một việc. Android đơn giản hơn: cài thẳng file `.apk`, xem mục 17.

| | **Expo Go** (lúc đang code) | **Bản cài thật** (dùng hằng ngày) |
|---|---|---|
| Cài thế nào | Tải Expo Go trên App Store, quét mã QR hiện trên máy tính | GitHub Actions build file `.ipa` miễn phí, rồi Sideloadly hoặc 3uTools ký bằng Apple ID miễn phí và cài vào máy |
| Cần bật máy tính | Có, iPhone và máy tính chung Wi-Fi | Không |
| Sửa code thấy ngay | Có | Không, phải build lại (khoảng 20–30 phút) |
| Phát khi khóa màn hình | Không (đã thử ở mốc M0) | Có |
| Nút trên màn hình khóa | Không | Có |
| Chép nhạc qua 3uTools hoặc app Tệp | Không | Có |
| Thời hạn | Không giới hạn | 7 ngày, sau đó ký lại; nhạc và dữ liệu vẫn còn |

Lưu ý:

- Nhạc đã nhập trong Expo Go **không** chuyển sang bản cài thật, vì đây là hai app riêng.
- Apple ID miễn phí cho tự cài tối đa 3 app cùng lúc, và iPhone phải bật **Chế độ nhà phát triển** (Developer Mode).
- **Đã loại web app (PWA):** iPhone tắt nhạc của web app khi khóa màn hình và không tự chuyển bài, nên hẹn giờ đi ngủ gần như vô dụng.
- **Đã loại Flutter:** từ Windows không chạy thử thẳng lên iPhone được; mỗi lần thử phải build trên cloud rồi cài lại.

## 4. Công nghệ

| Phần | Chọn | Ghi chú |
|---|---|---|
| Nền tảng | Expo SDK 58 (mới nhất, ra ngày 15/10/2026) + TypeScript | Cần **Node.js 22.13 trở lên**. Đã cài Node 24.22.3 (21/12/2026) |
| Điều hướng | `expo-router` | 3 tab + màn hình Đang phát dạng modal |
| Phát nhạc | `expo-audio` | Có sẵn phát nền (`shouldPlayInBackground`), màn hình khóa (`setActiveForLockScreen`), playlist (`useAudioPlaylist`), đổi `volume` và `playbackRate` khi đang phát |
| Chọn file | `expo-document-picker` | Chọn nhiều MP3 một lúc |
| File | `expo-file-system` (`File`, `Directory`, `Paths`) | |
| Dữ liệu | `expo-sqlite` | Bài hát, album, lời |
| Trạng thái | `zustand` | Nhẹ, dễ học |
| Giao diện | `@react-native-community/slider`, `expo-image`, `expo-image-picker`, `expo-haptics`, `expo-crypto` | Thanh tua, ảnh bìa, chọn ảnh album, rung nhẹ khi canh giờ lời, tạo id |
| Kiểm thử | `jest-expo` | Chạy trên Windows |

Các thư viện trên đều có sẵn trong Expo Go, nên chạy thử ngay mà không phải build.

## 5. Kiến trúc

```
Màn hình (src/app/, expo-router)
  Bài hát · Album · Yêu thích · Đang phát · Soạn lời
        │  dùng hooks
        ▼
Trạng thái (src/stores, zustand)
  libraryStore · playerStore · sleepStore
        │
        ├──► library/  nhập nhạc, đọc tag ID3, quét thư mục "Nhac moi"
        ├──► player/   hàng chờ + PlayerEngine (bọc expo-audio)
        ├──► lyrics/   đọc/ghi LRC, phiên canh giờ
        └──► sleep/    hẹn giờ đi ngủ
                 │
                 ▼
db/ (expo-sqlite)  +  file MP3 và ảnh bìa trong máy
```

**Nguyên tắc:** tách **logic thuần** ra khỏi Expo. Các file `queue.ts`, `lrc.ts`, `syncSession.ts`, `sleepTimer.ts`, `id3.ts`, `vi.ts` không import React hay Expo, nên test được bằng Jest ngay trên Windows. Phần nối với Expo (phát nhạc, file, DB) giữ càng mỏng càng tốt.

### Cấu trúc thư mục

```
D:\app nghe nhac\
├─ docs\                                ← hướng dẫn cài; trong plans\ là thiết kế, kế hoạch, ghi chú
├─ supabase\schema.sql                  ← bảng và quyền của kho online
├─ .github\workflows\build-app.yml      ← dựng file cài .apk và .ipa miễn phí
└─ nghe-nhac\                           ← code app (npm không cho tên có dấu cách)
   ├─ app.json · package.json · tsconfig.json
   ├─ .env                              ← địa chỉ kho online và khóa publishable (được phép công khai)
   └─ src\
      ├─ app\           ← màn hình (expo-router)
      │  ├─ _layout.tsx               ← mở thư viện, chờ xong mới hiện app
      │  ├─ (tabs)\index.tsx          ← Bài hát
      │  ├─ (tabs)\albums\            ← danh sách album, chi tiết album
      │  ├─ (tabs)\favorites.tsx      ← Yêu thích
      │  ├─ player.tsx · lyrics.tsx   ← Đang phát, lời phủ kín màn hình
      │  ├─ lyrics\[songId].tsx       ← tìm, dán và canh giờ lời
      │  ├─ song\ · album\            ← sửa tên, thêm vào album, sắp xếp
      │  └─ account.tsx               ← tài khoản, đồng bộ, tải về
      ├─ components\    ← MiniPlayer, SongRow, SeekBar, LyricsView, SleepTimerSheet…
      ├─ cloud\         ← tài khoản, đồng bộ, tải về (Supabase)
      ├─ color\         ← màu nền theo ảnh bìa
      ├─ db\            ← schema, migrate, songsRepo, albumsRepo, lyricsRepo
      ├─ library\       ← nhập nhạc, đọc thông tin file, thư mục "Nhac moi", xóa bài
      ├─ player\        ← engine (bọc expo-audio), hàng chờ, silenceGuard (bài bị im tiếng)
      ├─ lyrics\        ← LRC, LRCLIB, phiên canh giờ
      ├─ sleep\         ← hẹn giờ đi ngủ
      ├─ stores\        ← các store zustand
      └─ utils\         ← bỏ dấu, định dạng giờ…
```

## 6. Lưu trữ

### File trong iPhone

```
Documents/                 (thư mục riêng của app)
├─ Nhac moi/               ← chép MP3 vào đây bằng 3uTools hoặc app Tệp (bản cài thật)
└─ .library/               ← app tự quản lý, thư mục ẩn, không sửa tay
   ├─ music/<id>.mp3
   ├─ covers/<id>.jpg
   └─ library.db
```

- File nhạc được **đổi tên theo id** (ví dụ `music/3f2a….mp3`) để tránh lỗi với tên tiếng Việt có dấu và dấu cách; tên gốc lưu trong DB.
- DB chỉ lưu **đường dẫn tương đối** (`music/3f2a….mp3`). iOS có thể đổi đường dẫn tuyệt đối của thư mục app sau khi cài lại hoặc ký lại; nếu lưu đường dẫn tuyệt đối, app sẽ "mất" hết nhạc.
- Thư mục `Nhac moi` đặt tên không dấu để 3uTools trên Windows và iPhone hiểu giống nhau.

### Cơ sở dữ liệu (SQLite)

```sql
CREATE TABLE songs (
  id            TEXT PRIMARY KEY,
  title         TEXT NOT NULL,
  artist        TEXT,
  album_tag     TEXT,              -- tên album đọc từ file, dùng để tự xếp
  duration_sec  REAL,              -- ước lượng khi nhập, cập nhật số chính xác khi phát
  file_path     TEXT NOT NULL,     -- tương đối: music/<id>.mp3
  cover_path    TEXT,              -- tương đối: covers/<id>.jpg
  original_name TEXT NOT NULL,
  file_size     INTEGER NOT NULL,
  is_favorite   INTEGER NOT NULL DEFAULT 0,
  added_at      INTEGER NOT NULL
);

CREATE TABLE albums (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  name_key    TEXT NOT NULL UNIQUE, -- tên bỏ dấu + chữ thường: "Nhạc Trịnh" = "nhac trinh"
  cover_path  TEXT,                 -- NULL thì dùng ảnh bìa của bài đầu tiên
  created_at  INTEGER NOT NULL
);

CREATE TABLE album_songs (
  album_id  TEXT NOT NULL REFERENCES albums(id) ON DELETE CASCADE,
  song_id   TEXT NOT NULL REFERENCES songs(id)  ON DELETE CASCADE,
  position  INTEGER NOT NULL,
  PRIMARY KEY (album_id, song_id)
);

CREATE TABLE lyrics (
  song_id     TEXT PRIMARY KEY REFERENCES songs(id) ON DELETE CASCADE,
  plain_text  TEXT NOT NULL,        -- lời bạn dán
  lrc         TEXT,                 -- lời đã canh giờ; NULL là chưa canh
  offset_ms   INTEGER NOT NULL DEFAULT 0,
  updated_at  INTEGER NOT NULL
);
```

Bật `PRAGMA foreign_keys = ON`. Đánh số phiên bản schema bằng `PRAGMA user_version` để sau này nâng cấp DB mà không mất dữ liệu. Trên đây là phiên bản 1; các thay đổi sau đó nằm ở `src/db/schema.ts`.

## 7. Nhập nhạc

```
Chọn file từ app Tệp ──┐
                       ├─► Với từng file:
Quét "Nhac moi/" ──────┘    1. Trùng (cùng tên gốc và dung lượng) → bỏ qua
(bản cài thật)              2. Chuyển vào .library/music/<id>.mp3
                            3. Đọc tag ID3: tên bài, ca sĩ, album, ảnh bìa; ước lượng thời lượng
                            4. Lưu ảnh bìa vào .library/covers/<id>.jpg
                            5. Thêm vào bảng songs
                            6. Có tên album → tìm album cùng name_key, chưa có thì tạo → thêm bài vào cuối
                       ─► Báo kết quả: "Đã nhập 11 bài, bỏ qua 1 bài trùng"
```

- **Đọc tag ID3:** tự viết bộ đọc nhỏ (khoảng 200 dòng TypeScript), vì các thư viện đọc tag phổ biến viết cho Node.js, khó chạy trên điện thoại. Đọc ID3v2.3 và v2.4, các frame `TIT2` (tên bài), `TPE1` (ca sĩ), `TALB` (album), `APIC` (ảnh bìa); hỗ trợ mã hóa Latin-1, UTF-16 và UTF-8 (tag tiếng Việt thường là UTF-16).
- **Thời lượng:** ước lượng từ header MP3 (header Xing của file VBR, hoặc tính theo bitrate với file CBR) để danh sách hiện thời lượng ngay; khi phát thì cập nhật lại số chính xác.
- **Không có tag:** tên bài lấy theo tên file bỏ `.mp3`, ca sĩ hiện "Không rõ ca sĩ".
- **Quét `Nhac moi/`:** khi mở app, khi app quay lại từ nền, và khi kéo để làm mới. Chỉ có ở bản cài thật (Expo Go không chia sẻ thư mục ra ngoài), nên ẩn nút quét khi chạy trong Expo Go.

## 8. Phát nhạc

### PlayerEngine

Bọc `expo-audio` trong một interface `PlayerEngine`, để phần còn lại của app không phụ thuộc trực tiếp vào nó:

- **Cách 1 (ưu tiên):** `useAudioPlaylist` của expo-audio. Playlist chạy ở tầng native nên dự kiến **tự chuyển bài được cả khi khóa màn hình**, và có sẵn nút bài trước, bài sau trên màn hình khóa.
- **Cách 2 (dự phòng):** một `AudioPlayer` cùng hàng chờ tự viết; hết bài thì gọi `player.replace()` để đổi bài.

Mốc M0 sẽ thử nhanh để chọn cách 1 hay cách 2.

### Hàng chờ (`queue.ts`, logic thuần)

- Chạm vào một bài trong danh sách nào (Bài hát, Album, Yêu thích, kết quả tìm kiếm) thì hàng chờ là danh sách đó, bắt đầu từ bài vừa chạm.
- **Ngẫu nhiên:** trộn các bài, bài đang phát luôn đứng đầu. Tắt ngẫu nhiên thì về thứ tự gốc, vẫn đang ở bài hiện tại.
- **Lặp:** tắt thì hết danh sách là dừng; lặp tất cả thì quay về bài đầu; lặp một bài thì phát lại bài đang nghe. Tương ứng với `loop: 'none' | 'all' | 'single'` của playlist.
- **Bài trước:** đã nghe quá 3 giây thì quay về đầu bài, chưa quá thì sang bài trước (giống Apple Music).

### Tua

- Thanh kéo (`Slider`): trong lúc kéo chỉ đổi số giờ hiển thị, thả tay mới tua (`seekTo`), để nhạc không bị giật.
- Nút −10 giây và +10 giây.

### Phát nền và màn hình khóa

- Mở app thì gọi `setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: true, interruptionMode: 'doNotMix' })`.
- `app.json` dùng plugin `expo-audio` với `enableBackgroundPlayback: true` (plugin này thêm chế độ chạy nền "audio" cho iOS).
- Mỗi lần đổi bài thì cập nhật màn hình khóa (`setActiveForLockScreen` / `updateLockScreenMetadata`): tên bài, ca sĩ, album, ảnh bìa, có nút bài trước và bài sau.
- Có cuộc gọi đến thì nhạc tạm dừng; cách app tiếp tục sau cuộc gọi sẽ kiểm tra ở M2.

### Màn hình

- **Mini player** nằm trên thanh tab: ảnh bìa, tên bài, nút phát/dừng, nút bài sau. Chạm vào để mở màn hình Đang phát.
- **Đang phát:** ảnh bìa lớn (chạm để chuyển sang lời), tên bài và ca sĩ, nút ♥, thanh tua và thời gian, hàng nút (ngẫu nhiên · trước · phát/dừng · sau · lặp), hàng dưới (Lời · Hẹn giờ, kèm thời gian còn lại).
- Thời gian phát chỉ được đọc ở các component cần nó (`SeekBar`, `LyricsView`), để cả app không phải vẽ lại vài lần mỗi giây.

## 9. Lời bài hát

> **Cập nhật 22/12/2026:** app **tự tìm lời trên mạng** (LRCLIB, xem mục 17). Bài nào không có thì dán lời và canh giờ như phần dưới; bước "Xem lại" được thay bằng xem lời ngay trên màn hình lời.

### Lưu theo chuẩn LRC

```
[00:12.30]Câu hát thứ nhất
[00:17.85]Câu hát thứ hai
```

Bản đầu chỉ có cách "dán lời rồi canh giờ", nhưng lời vẫn lưu theo chuẩn LRC. Nhờ vậy sau này thêm "nhập file .lrc" hay "xuất lời" sẽ rất dễ.

### Soạn và canh giờ (3 bước trên một màn hình)

1. **Dán lời:** ô nhập nhiều dòng, mỗi dòng là một câu; dòng trống bị bỏ.
2. **Canh giờ:** nhạc phát từ đầu, câu sắp tới được tô sáng. Bạn chạm nút to **"Chạm khi câu này bắt đầu"** đúng lúc ca sĩ hát: app ghi mốc thời gian, rung nhẹ, rồi chuyển sang câu tiếp. Có các nút Hoàn tác (xóa mốc vừa ghi và tua về trước câu đó 2 giây), Lùi 5 giây, Tạm dừng, và Tốc độ 0.75× để canh bài nhanh cho chuẩn.
3. **Xem lại:** phát lại với lời chạy thật. Mỗi câu có nút −0.1 giây và +0.1 giây; có chỉnh lệch cho cả bài ("lời chạy sớm/muộn"). Bấm **Lưu**.

Lời đã dán nhưng chưa canh giờ vẫn lưu được, và hiển thị dạng tĩnh (cuộn tay).

### Lời chạy theo nhạc (`LyricsView`)

- Tìm câu hiện tại theo thời gian phát bằng tìm kiếm nhị phân (`findActiveLine`).
- Câu hiện tại to và sáng, các câu khác mờ; tự cuộn để câu hiện tại luôn ở giữa.
- Người dùng tự cuộn thì tạm ngưng tự cuộn 3 giây.
- Chạm vào một câu thì tua tới câu đó.
- Cho mượt: trình phát báo thời gian vài lần mỗi giây; giữa hai lần báo, app tự tính `t = t_lần_báo + (bây giờ − lúc_báo) × tốc độ`.

## 10. Hẹn giờ đi ngủ

- Lựa chọn: Tắt · 5 · 10 · 15 · 30 · 45 · 60 · 90 phút · Hết bài này · Tự nhập số phút.
- Lưu **thời điểm kết thúc** (`endsAt = bây giờ + số phút`) thay vì đếm lùi từng giây, nên không bị lệch khi app chạy nền.
- 30 giây cuối âm lượng giảm dần từ 100% về 0. Hết giờ thì tạm dừng nhạc, trả âm lượng về 100% và tắt hẹn giờ.
- **Hết bài này:** theo dõi thời gian phát; 5 giây cuối nhỏ dần; còn dưới 0.5 giây thì dừng. Nếu lỡ mất (playlist đã sang bài mới) thì dừng ngay khi đổi bài.
- Kiểm tra mỗi giây và mỗi lần trình phát báo trạng thái. Khi iPhone khóa màn hình mà nhạc vẫn đang phát, iOS vẫn cho app chạy, nên hẹn giờ vẫn hoạt động. Điều này sẽ kiểm chứng trên bản cài thật.
- Màn hình Đang phát hiện thời gian còn lại; mini player có biểu tượng 🌙 khi đang hẹn giờ.

## 11. Album

Chỉ có **một loại album**, không tách "album tự động" và "album tự tạo":

- Bạn tạo album với tên và ảnh bìa (chọn từ app Ảnh; không chọn thì lấy ảnh bìa của bài đầu tiên).
- Khi nhập nhạc, file có tên album thì tự vào album cùng tên (so tên không dấu, không phân biệt hoa thường); chưa có album đó thì app tự tạo.
- Sửa được hết: đổi tên, đổi ảnh, thêm hoặc bớt bài, sắp xếp (chế độ Sửa với nút ▲▼), xóa album (bài hát vẫn còn trong thư viện).
- Một bài có thể nằm trong nhiều album.
- Màn hình chi tiết: ảnh bìa, tên, số bài và tổng thời lượng, nút **Phát** và **Ngẫu nhiên**, danh sách bài.

## 12. Tìm kiếm và yêu thích

- Ô tìm kiếm ở tab Bài hát, lọc theo tên bài, ca sĩ và album, **không dấu, không phân biệt hoa thường** ("nguoi" ra "Người").
- Hàm `normalizeVi` dùng bảng chuyển chữ có dấu sang không dấu (kể cả `đ` thành `d`) và bỏ dấu dạng tổ hợp. Lọc ngay trong bộ nhớ; vài nghìn bài vẫn ra tức thì.
- Yêu thích: nút ♥ ở màn hình Đang phát và trong menu bài hát; tab Yêu thích có nút Phát và Ngẫu nhiên.

## 13. Xử lý lỗi

| Tình huống | Cách xử lý |
|---|---|
| File hỏng hoặc không phải MP3 | Bỏ qua file đó, ghi rõ trong kết quả nhập |
| Bài trùng | Bỏ qua, báo "đã có" |
| iPhone hết dung lượng | Dừng nhập, báo lỗi, giữ các bài đã nhập xong |
| File nhạc bị xóa từ bên ngoài (3uTools, app Tệp) | Mở app thì kiểm tra file còn không; mất thì đánh dấu và hỏi có xóa khỏi thư viện không |
| Lỗi khi phát | Báo ngắn, tự chuyển sang bài sau |
| Mốc lời không theo thứ tự | Cảnh báo ở bước Xem lại; khi lưu thì tự sắp xếp |
| Lỗi mở hoặc nâng cấp DB | Màn hình báo lỗi kèm nút Thử lại |

## 14. Kiểm thử

- **Tự động (Jest, chạy trên Windows):** hàng chờ (ngẫu nhiên, lặp, bài trước), LRC (đọc, ghi, tìm câu), phiên canh giờ (ghi mốc, hoàn tác, chỉnh lệch), hẹn giờ (âm lượng nhỏ dần, hết giờ), ID3 (tag UTF-16 và Latin-1, ảnh bìa, file không có tag, thời lượng), bỏ dấu tiếng Việt, đường dẫn. Viết test trước, code sau.
- **Bằng tay trên iPhone:** theo danh sách kiểm tra ở cuối kế hoạch triển khai, nhất là những phần chỉ kiểm được trên bản cài thật: khóa màn hình vẫn phát và tự chuyển bài, nút trên màn hình khóa, hẹn giờ rồi khóa máy, cuộc gọi đến, chép nhạc qua 3uTools, ký lại sau 7 ngày vẫn còn nhạc.

## 15. Rủi ro và cách xử lý

| Rủi ro | Cách xử lý |
|---|---|
| Expo Go có thể không phát nhạc khi khóa màn hình | Làm bản cài thật sớm (mốc M2) để kiểm tra phát nền và màn hình khóa |
| `useAudioPlaylist` còn mới, có thể thiếu tính năng hoặc lỗi | Bọc trong `PlayerEngine`, có sẵn cách 2; thử ngay ở M0 |
| Expo Go chỉ chạy được SDK mới nhất (SDK 59 đang beta) | Expo ra SDK mới giữa chừng thì nâng cấp: `npx expo install expo@latest --fix` |
| Apple ID miễn phí: hạn 7 ngày, tối đa 3 app | Ký lại bằng Sideloadly hoặc 3uTools; cài đè cùng bundle id thì dữ liệu vẫn còn |
| Node 18 quá cũ cho Expo SDK 58 | Cài Node 24 LTS trước khi bắt đầu |
| Đường dẫn `D:\app nghe nhac` có dấu cách | Code đặt trong thư mục con `nghe-nhac`; khi build trên GitHub thì đường dẫn không có dấu cách |
| Tag ID3 tiếng Việt kiểu cũ (TCVN3, VNI) bị lỗi font | Dùng tên file; tùy chọn ở M7 cho phép sửa tên bài trong app |
| Repo GitHub riêng tư bị giới hạn phút build macOS | Dùng repo công khai (không chứa nhạc), hoặc gói miễn phí của Codemagic |

## 16. Lộ trình

Chi tiết từng task ở [kế hoạch triển khai](2026-12-21-ke-hoach-trien-khai.md).

| Mốc | Nội dung | Thử trên |
|---|---|---|
| M0 | Chuẩn bị máy, tạo project, thử phát nhạc để chọn cách dùng expo-audio | Expo Go |
| M1 | Nhập nhạc, thư viện, phát, chuyển bài, tua, mini player, màn hình Đang phát | Expo Go |
| M2 | Bản cài thật miễn phí (GitHub Actions + Sideloadly), phát nền, màn hình khóa, chép nhạc qua 3uTools | iPhone, bản thật |
| M3 | Ngẫu nhiên, lặp lại, yêu thích, tìm kiếm | Expo Go |
| M4 | Album | Expo Go |
| M5 | Hẹn giờ đi ngủ | Expo Go và bản thật |
| M6 | Lời bài hát: dán, canh giờ, chạy theo nhạc | Expo Go |
| M7 | Hoàn thiện, xử lý lỗi, kiểm tra toàn bộ trên bản dùng hằng ngày | Bản thật |

## 17. Thay đổi sau bản thiết kế đầu (21–22/12/2026)

### Giao diện xanh đen – xanh bạc hà (22/12/2026)

- Theo ảnh mẫu bạn gửi, chỉ đổi màu, giữ nguyên bố cục. **Thay cho** giao diện trắng – xanh dương của ngày 21/12/2026.
- Nền xanh đen `#030907` có ánh xanh nhẹ, thẻ bài hát `#0D1814`, màu nhấn xanh bạc hà `#53E9B4`, chữ trắng, chữ phụ `#AEB8B4`. Mọi màu nằm ở `src/theme.ts`; chữ và biểu tượng bấm được đều đạt tương phản từ 4,5:1 trở lên.
- Nút chính chuyển màu xanh lá. Mini player là thẻ nổi viền xanh. Bài đang phát có biểu tượng sóng nhạc màu bạc hà.
- Tiêu đề lớn kiểu app Nhạc của iOS. Nhấn nút thì nút co nhẹ rồi bật lại (animation chạy trên native, không giật). Thanh tiến độ trôi mượt. Ảnh bìa co lại khi tạm dừng. Rung nhẹ (haptics) khi phát/dừng, chuyển bài, thả tim, nhập xong.

### Nền theo màu từng bài (22/12/2026)

- Giống Spotify: màn hình Đang phát và màn hình lời lấy màu nổi bật nhất trong ảnh bìa làm nền, chữ và nút màu trắng. Các màn hình khác và mini player theo màu chung của app.
- Màu được làm đậm vừa đủ để chữ trắng luôn dễ đọc (cả chữ phụ hơi mờ cũng đạt tương phản 4,5:1). Khi xem lời, nền tối thêm một chút.
- Bài không có ảnh bìa có màu cố định tính từ tên file gốc, nên sửa tên bài không làm đổi màu. Chuyển bài thì màu cũ hòa dần sang màu mới trong 0,6 giây.
- Màu tính một lần rồi lưu vào cột `color` của bảng `songs` (DB phiên bản 3).

### Lời bài hát tự tìm trên LRCLIB

- Khi một bài bắt đầu phát, app tìm lời trên LRCLIB (`https://lrclib.net/api/search`, miễn phí, không cần khóa). Tìm lần lượt "tên bài + ca sĩ", rồi chỉ "tên bài". Trước khi tìm, app làm sạch tên file (bỏ "snapvideo", "(Official MV)", số ID…).
- Chỉ nhận kết quả khi tên bài khớp (so không dấu) và **thời lượng lệch không quá 10 giây**. Bản cover/remix dài khác bản gốc sẽ không bị gán lời của bản gốc, vì lời sẽ chạy lệch.
- Kết quả lưu vào bảng `lyrics` (DB phiên bản 2 có thêm cột `source`). Bài không tìm thấy được ghi lại, 7 ngày sau mới tìm lại. Màn hình lời có nút "Tìm lại".
- Cách hiển thị lời: xem "Màn hình lời phủ kín" ngay dưới.
- Lời có mốc thời gian sẽ chạy theo nhạc (tự cuộn, chạm câu để tua). Lời không có mốc thì hiện tĩnh. Không có lời thì báo nhẹ "Bài này chưa có lời".
- Riêng tư: tên bài và ca sĩ được gửi tới lrclib.net để tìm lời. Không gửi file nhạc.
- Thử ngày 21/12/2026: bài V-pop phổ biến (Sơn Tùng…) có lời. Các bản cover trong máy bạn (Bóng Phù Hoa 5:53 và 7:01) không có, vì kho chỉ có bản gốc dài 4:35.

### Màn hình Đang phát phủ kín (22/12/2026)

- Chạm một bài trong danh sách thì phát bài đó và mở luôn màn hình Đang phát, trượt từ dưới lên, phủ kín iPhone. Thẻ mini player vẫn mở được màn hình này. Nút "Phát tất cả" thì ở lại danh sách.
- Chạm lại bài đang phát (từ đúng danh sách đó) thì chỉ mở màn hình, không phát lại từ đầu; nếu đang tạm dừng thì phát tiếp.
- Đóng bằng mũi tên hoặc vuốt xuống. Vùng vuốt tính từ mép trên tới ngay trên thanh tua (`gestureResponseDistance`), nên kéo thanh tua không làm màn hình trượt theo.
- Kỹ thuật: route `player` là màn hình thường (không phải modal) với `gestureDirection: 'vertical'`. Cả app đặt nền tối (`userInterfaceStyle: "dark"` trong `app.json`), nên chữ giờ và pin màu trắng, bàn phím và hộp thoại cũng tối ở mọi màn hình.

### Màn hình lời phủ kín (22/12/2026)

- Giống Spotify: bấm biểu tượng lời ở màn hình Đang phát thì mở một màn hình riêng phủ kín iPhone (`src/app/lyrics.tsx`), hiện dần lên. **Thay cho** kiểu lời nằm trong màn hình Đang phát với nền xanh navy.
- Bố cục: trên cùng là nút đóng, tên bài và ca sĩ, nút sửa lời; ở giữa là lời, chữ 30, hai mép trên dưới mờ dần; dưới cùng là thanh tua và nút trước/phát/sau.
- Nền là màu của bài, tối hơn màn hình Đang phát 25%. Câu đang hát trắng 100% và phóng to nhẹ, câu sắp tới 60%, câu đã hát 50%; mọi câu đều đạt tương phản ít nhất 3:1 (mức cho chữ to), có test trong `palette.test.ts`.
- Đang phát nhạc thì màn hình iPhone không tự tắt trong lúc xem lời. Nếu có hẹn giờ ngủ thì vẫn để máy tự tắt màn hình.
- Kỹ thuật: route phải là file `lyrics.tsx`, không đặt `lyrics/index.tsx`, vì `/lyrics/index` sẽ rơi vào trang sửa lời `lyrics/[songId]`.

### Sửa tên bài hát (22/12/2026)

- Mỗi bài có nút **⋯** (ở danh sách và ở màn hình Đang phát): thêm vào album, sửa tên, đổi ảnh bìa, thêm hoặc sửa lời, xóa bài.
- Màn hình sửa có hai ô: tên bài và ca sĩ, kèm tên file gốc để dễ nhận ra. File nhạc không bị sửa.
- Lưu xong thì danh sách, màn hình khóa và các máy cùng tài khoản đổi theo. Bài trước đó không tìm được lời thì app tìm lại theo tên mới.

### Album, ảnh bìa, xóa bài (22/12/2026)

- **Album:** nút "Tạo album" ở tab Album. Trong album có nút "Thêm bài hát" và menu **⋯**: sắp xếp, đổi tên, đổi ảnh, tải các bài về máy, xóa album. Khi thêm nhạc, app chỉ tự tạo album khi có từ 2 bài cùng ghi một tên album, và bỏ qua tên là địa chỉ trang web.
- **Đổi ảnh bìa:** chọn từ thư viện ảnh rồi cắt vuông. Nền màn hình Đang phát đổi màu theo ảnh mới.
- **Xóa bài:** hỏi lại trước khi xóa. Bài đang phát mà bị xóa thì nhạc sang bài sau. Khi đang đăng nhập, bài cũng mất khỏi kho online và các máy khác.
- **Sửa lời:** sửa chữ mà giữ nguyên số dòng thì mốc thời gian còn nguyên; đổi số dòng thì app hỏi trước, vì lời sẽ không chạy theo nhạc nữa.

### Kho online: tài khoản, nghe online, tải về (Supabase, 22/12/2026)

Làm trước bản cài thật (M2) theo ý bạn. Kho đã tạo xong, địa chỉ nằm ở `nghe-nhac/.env`. Không đăng nhập thì app vẫn chạy như cũ với nhạc trong máy.

- **Tài khoản:** đăng ký bằng tên, email và mật khẩu; nút ở góc trên tab Bài hát hiện ảnh và tên của bạn. Phiên đăng nhập lưu trong máy, mất mạng vẫn nhớ.
- **Hồ sơ:** ảnh, tên, ngày sinh, số điện thoại (`src/app/profile.tsx`). Các thông tin này nằm trong `user_metadata` của tài khoản Supabase nên không cần thêm bảng; ảnh nằm trong thư mục riêng của tài khoản, cạnh ảnh bìa. Sửa hồ sơ cần có mạng; máy khác thấy theo ở lần đồng bộ kế tiếp. Tài khoản chưa đặt tên thì hiện phần đầu của email.
- **Quên mật khẩu:** app gửi mã số về email, nhập đúng mã thì đặt mật khẩu mới và vào luôn (`src/cloud/passwordReset.ts`). Dùng mã thay cho đường dẫn, vì đường dẫn phải mở đúng app trên đúng máy. Kho cần một hộp thư để gửi: [cách cài](huong-dan-supabase.md#gửi-mã-quên-mật-khẩu). Không gửi mã qua SMS vì dịch vụ nào cũng tính tiền từng tin.
- **Số bài đang gửi** hiện ở dòng dưới chữ "Bài hát", vì nút tài khoản nay dành cho tên.
- **Gửi lên:** app tự gửi file nhạc, ảnh bìa, tên, tim và lời. Mặc định chỉ gửi khi có Wi-Fi, tắt được ở màn hình tài khoản. Bài chỉ hiện trên kho khi file đã lên xong.
- **Máy khác:** đăng nhập là thấy cả danh sách. Bấm bài thì nghe online qua đường dẫn riêng có thời hạn; nút tải về để nghe khi không có mạng. Mất mạng thì bài chưa tải hiện mờ.
- **Cùng một file thêm trên hai máy** (trùng tên file gốc và dung lượng) thì gộp thành một bài.
- **Hai máy cùng sửa một bài hoặc một album:** lần sửa sau cùng thắng. Mỗi lần sửa luôn được tính là mới hơn bản mà nó sửa, nên đồng hồ hai máy lệch nhau cũng không mất. Lời bạn tự nhập luôn thắng lời tự tìm.
- **Đăng xuất:** bài đã có file trong máy ở lại, bài chỉ có trên kho rời danh sách; đăng nhập lại là có lại.
- **Bảo mật:** `supabase/schema.sql` bật RLS cho bảng và file, mỗi tài khoản chỉ chạm được dữ liệu của mình (đã thử trên kho thật). App chỉ chứa khóa publishable, loại khóa được phép công khai; workflow dựng app dừng lại nếu thấy khóa bí mật.
- **Giới hạn gói miễn phí:** 1 GB (khoảng 200 bài), tải xuống 5 GB mỗi tháng, 50 MB mỗi file, tự tạm dừng sau 1 tuần không dùng. Cách tạo kho: [huong-dan-supabase.md](huong-dan-supabase.md).
- **Chưa có:** nhớ hàng chờ tải về sau khi tắt app.

### Bản cài cho Android và iPhone (22/12/2026)

- **Dựng app:** đẩy một tag như `v1.0.1` lên GitHub thì workflow `build-app.yml` kiểm tra code, dựng `LSR-MUSIC.apk` và `LSR-MUSIC.ipa`, rồi đưa lên trang Releases. Tag có dấu gạch ngang (`v1.0.1-thu1`) là bản thử, tự bị xóa khi có bản chính thức.
- **Android:** cài thẳng file `.apk`, Android 7 trở lên, không phải ký lại. App ký bằng khóa có sẵn của bộ khung Expo để bản sau luôn cài đè được bản trước. Khóa này công khai, nên chỉ tải app từ trang Releases của repo này.
- **iPhone:** file `.ipa` chưa ký; Sideloadly ký bằng Apple ID của bạn.
- **Mã định danh:** `io.github.minhquanlee.lsrmusic` cho cả hai máy. Đừng đổi: đổi là thành một app khác, không còn nhạc cũ.
- **Thêm nhạc trên Android:** app tự chép từng file đã chọn thay vì để trình chọn file chép hết một lượt, vì cách đó làm app đứng khi chọn nhiều bài. Thư mục "Nhac moi" chỉ có trên iPhone, vì Android giấu thư mục riêng của app.
- Hướng dẫn cài: [huong-dan-cai-dat.md](../huong-dan-cai-dat.md).

### Bản web (22/12/2026)

- **Địa chỉ:** https://lsr-music.expo.app, đặt trên Expo Hosting, tài khoản `minhquanle204`. Gói miễn phí: 100.000 yêu cầu và 100 GB mỗi tháng, vượt cũng không bị tính tiền. Không dùng GitHub Pages vì GitHub khuyên không đặt trang có nhập mật khẩu ở đó.
- **Code** đang ở nhánh `ban-web` trên máy tính, chưa gộp vào `main`.
- **Dùng chung code với app** (React Native Web). Chỗ nào khác thì có file `.web.ts` hoặc `.web.tsx` bên cạnh, phần chỉ có trên web nằm trong `src/components/web/`.
- **Phải đăng nhập.** Danh sách chỉ nằm trong bộ nhớ và lấy lại từ kho mỗi lần mở trang; ảnh bìa và những bài đã nghe giữ trong trình duyệt cho lần sau. Đăng xuất thì xóa hết.
- **Thêm nhạc:** chọn file hoặc kéo thả cả thư mục. Bài chưa gửi xong mà đóng trang thì trình duyệt hỏi lại.
- **Màn hình rộng từ 900 điểm:** thanh bên, thanh phát nhạc ở dưới, màn hình Đang phát có lời bên phải. Hẹp hơn thì giống app.
- **Máy phát** (`src/player/webPlaylist.ts`) dùng một thẻ audio cho mọi bài: trình duyệt điện thoại chỉ cho phát tiếp trên thẻ mà người dùng đã bấm.
- **Bảo mật:** trang chỉ được kết nối tới kho của bạn và LRCLIB (`scripts/build-web.mjs`), và không cho máy tìm kiếm lập chỉ mục.
- **Đưa bản mới lên:** `npm run web:deploy` trong `nghe-nhac`, trên máy đã đăng nhập Expo.

### Nhạc phát tiếp khi rời app, Dynamic Island (22/12/2026)

- **Yêu cầu quan trọng nhất:** vuốt ra màn hình chính (app vẫn nằm trong đa nhiệm) hoặc khóa máy thì nhạc vẫn phát và tự chuyển bài. Trên iPhone, bài đang phát hiện ở Dynamic Island.
- **iPhone:** không phải làm phần riêng cho Dynamic Island. iOS tự hiện bài đang phát ở đó và ở màn hình khóa, khi app phát nền và báo đủ tên bài, ca sĩ, ảnh bìa, nút điều khiển. Nếu vuốt app **khỏi đa nhiệm** thì iOS tắt hẳn app và nhạc dừng; app không can thiệp được.
- **Android:** vuốt app khỏi danh sách gần đây nhạc vẫn phát (`plugins/playAfterSwipe.js`, phải đứng trước `expo-audio` trong `app.json`). Khi mở lại, phần khởi động chỉ chạy một lần (`src/initialize.ts`).
- **Bài không có ảnh bìa** dùng hình nốt nhạc của app (`assets/no-cover.png`, `src/player/noCover.ts`), để Dynamic Island, màn hình khóa và thông báo luôn có hình.
- **Hết danh sách trên iPhone:** iOS báo "đã hết" trong lúc vẫn ghi là đang phát, rồi bỏ bài cuối ra khỏi hàng chờ, nên app từng báo nhầm "Không phát được" và xóa cả danh sách. Giờ app tin lời báo hết, rồi nạp lại danh sách và dừng ở đầu bài cuối, để nút phát trên màn hình khóa vẫn dùng được (`src/player/engine.ts`).
- **Đã thử trên iPhone giả lập** (iPhone 17, iOS 26.2) ngày 22/12/2026: ra màn hình chính rồi mở app khác, nhạc phát liên tục qua 5 bài; khóa máy, nhạc phát qua 4 bài trong hơn 6 phút; hẹn giờ 5 phút lúc khóa máy dừng đúng giờ. iOS ghi nhận đúng tên bài, ca sĩ, ảnh bìa của từng bài. Máy giả lập không vẽ bài đang phát lên màn hình khóa và Dynamic Island, nên hai chỗ này phải xem trên iPhone thật.
- **Hộp thoại và thanh 3 nút trên Android** theo màu của app (`plugins/androidTheme.js`). App báo "luôn tối" ngay lúc khởi động. Để Expo tự làm thì quá muộn: trên máy để giao diện sáng, chữ trong hộp thoại thành đen trên nền tối và đáy màn hình có một dải trắng.

## Tham khảo

- Tài liệu expo-audio (SDK 58): phát nền, màn hình khóa, playlist: https://docs.expo.dev/versions/latest/sdk/audio/
- LRCLIB API: https://lrclib.net/docs
- Bảng giá Supabase: https://supabase.com/pricing
- Giới hạn GitHub Actions (máy macOS miễn phí cho repo công khai): https://docs.github.com/en/actions/reference/runners/github-hosted-runners
- Bản web, Expo Hosting và hạn mức: https://docs.expo.dev/eas/hosting/introduction/ và https://expo.dev/pricing
- GitHub Pages không hợp với trang có mật khẩu: https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits
- Gửi thư qua Supabase (hạn mức, hộp thư riêng, mẫu thư): https://supabase.com/docs/guides/auth/auth-smtp và https://supabase.com/docs/guides/auth/auth-email-templates
- Giá một tin nhắn SMS tới Việt Nam: https://www.twilio.com/en-us/sms/pricing/vn
- Expo SDK 58: https://expo.dev/changelog/sdk-58
- Cấu hình build EAS (`eas.json`): https://docs.expo.dev/build/eas-json/
- Web app trên iPhone mất tiếng khi khóa màn hình: https://developer.apple.com/forums/thread/762582 và https://bugs.webkit.org/show_bug.cgi?id=198277
