# Thiết kế: App nghe nhạc cho iPhone

- **Ngày:** 21/12/2026
- **Trạng thái:** bản nháp, chờ bạn duyệt
- **Kế hoạch làm từng bước:** [2026-12-21-ke-hoach-trien-khai.md](2026-12-21-ke-hoach-trien-khai.md)

## 1. Tóm tắt

App nghe nhạc cá nhân cho iPhone, viết bằng **Expo (React Native + TypeScript)** trên máy Windows. **Không cần máy Mac, không tốn phí.** File MP3 được nhập vào và lưu ngay trong iPhone, nghe offline, không cần server.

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

1. **Nhập MP3:** chọn nhiều file một lúc từ app Tệp (iCloud Drive, Google Drive, "Trên iPhone"…). Bản cài thật còn cho chép thẳng từ máy tính bằng 3uTools hoặc iTunes.
2. **Thư viện:** tên bài, ca sĩ, ảnh bìa, thời lượng, đọc từ tag ID3 trong file.
3. **Phát nhạc:** phát, tạm dừng, bài trước, bài sau, tua bằng thanh kéo và nút ±10 giây, hết bài tự chuyển.
4. **Ngẫu nhiên và lặp lại:** tắt lặp, lặp cả danh sách, lặp một bài.
5. **Phát khi khóa màn hình,** có nút điều khiển trên màn hình khóa (bản cài thật).
6. **Lời bài hát:** dán lời, canh giờ bằng cách chạm theo nhạc, rồi lời chạy theo nhạc; chạm vào một câu để tua tới đó.
7. **Hẹn giờ đi ngủ:** 5 đến 90 phút, tự nhập số phút, hoặc "hết bài này"; nhạc nhỏ dần rồi dừng.
8. **Album:** tạo, đổi tên, đổi ảnh bìa, thêm, bớt, sắp xếp bài; khi nhập nhạc thì tự xếp vào album theo tag.
9. **Yêu thích** và **tìm kiếm không dấu**.
10. Giao diện tiếng Việt, nền tối.

### Chưa làm (thêm sau nếu cần)

Nhập file `.lrc`, tìm lời trên mạng, nghe online hoặc đồng bộ nhiều máy, equalizer, crossfade, sửa tag rồi ghi ngược vào file MP3, đưa lên App Store, bản Android (code vẫn chạy được nhưng chưa thử).

## 3. Đưa app lên iPhone khi không có Mac

Dùng cả hai cách, mỗi cách một việc:

| | **Expo Go** (lúc đang code) | **Bản cài thật** (dùng hằng ngày) |
|---|---|---|
| Cài thế nào | Tải Expo Go trên App Store, quét mã QR hiện trên máy tính | GitHub Actions build file `.ipa` miễn phí, rồi Sideloadly hoặc 3uTools ký bằng Apple ID miễn phí và cài vào máy |
| Cần bật máy tính | Có, iPhone và máy tính chung Wi-Fi | Không |
| Sửa code thấy ngay | Có | Không, phải build lại (khoảng 20–30 phút) |
| Phát khi khóa màn hình | Chưa chắc, thử ở mốc M0 | Có |
| Nút trên màn hình khóa | Chưa chắc | Có |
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
├─ docs\plans\                          ← thiết kế, kế hoạch, ghi chú thử nghiệm
├─ .github\workflows\ios-unsigned.yml   ← build file .ipa miễn phí
└─ nghe-nhac\                           ← code app (npm không cho tên có dấu cách)
   ├─ app.json · package.json · tsconfig.json
   └─ src\
      ├─ app\           ← màn hình (expo-router)
      │  ├─ _layout.tsx               ← mở DB, cấu hình âm thanh, PlayerProvider
      │  ├─ (tabs)\_layout.tsx        ← 3 tab + mini player
      │  ├─ (tabs)\index.tsx          ← Bài hát
      │  ├─ (tabs)\albums.tsx         ← Album
      │  ├─ (tabs)\favorites.tsx      ← Yêu thích
      │  ├─ album\[id].tsx            ← Chi tiết album
      │  ├─ player.tsx                ← Đang phát (modal)
      │  └─ lyrics\[songId].tsx       ← Soạn và canh giờ lời
      ├─ components\    ← MiniPlayer, SongRow, SeekBar, LyricsView, SleepTimerSheet…
      ├─ db\            ← schema, migrate, songsRepo, albumsRepo, lyricsRepo
      ├─ library\       ← importer, id3, scanner, paths
      ├─ player\        ← queue, engine, PlayerProvider
      ├─ lyrics\        ← lrc, syncSession
      ├─ sleep\         ← sleepTimer
      ├─ stores\        ← các store zustand
      └─ utils\         ← vi (bỏ dấu), time (định dạng giờ)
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

Bật `PRAGMA foreign_keys = ON`. Đánh số phiên bản schema bằng `PRAGMA user_version` để sau này nâng cấp DB mà không mất dữ liệu.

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

## Tham khảo

- Tài liệu expo-audio (SDK 58): phát nền, màn hình khóa, playlist: https://docs.expo.dev/versions/latest/sdk/audio/
- Expo SDK 58: https://expo.dev/changelog/sdk-58
- Cấu hình build EAS (`eas.json`): https://docs.expo.dev/build/eas-json/
- Web app trên iPhone mất tiếng khi khóa màn hình: https://developer.apple.com/forums/thread/762582 và https://bugs.webkit.org/show_bug.cgi?id=198277
