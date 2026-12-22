# Kế hoạch triển khai: App nghe nhạc cho iPhone

- **Dựa trên:** [thiết kế](2026-12-21-thiet-ke-app-nghe-nhac.md)
- **Cách làm:** 8 mốc, từ M0 đến M7. Mỗi task nhỏ, làm xong là chạy hoặc kiểm tra được ngay. Logic thuần viết test trước rồi mới code (TDD); Jest chạy trên Windows.
- **Thư mục code:** `D:\app nghe nhac\nghe-nhac`. Các lệnh bên dưới chạy trong PowerShell ở thư mục này, trừ khi ghi khác.
- **Quy ước mỗi task:** xong thì `npm test` phải xanh, `npx tsc --noEmit` và `npx expo lint` không lỗi, rồi commit.

## Tiến độ

| Task | Trạng thái |
|---|---|
| 0.1 Tạo project Expo | Xong 21/12/2026: Node 24.22.3, Expo SDK 58.1, React Native 0.88, màn hình "Xin chào" |
| 0.2 Thư viện và Jest | Xong 21/12/2026: đủ thư viện, ESLint, test `formatTime` xanh, `expo-doctor` 20/20 |
| 0.3 Thử phát nhạc | Xong 21/12/2026: chọn **cách 1** (playlist `expo-audio`). Expo Go không phát nhạc nền, nên phát nền chỉ kiểm được ở M2. Chi tiết: [ghi-chu-thu-nghiem.md](ghi-chu-thu-nghiem.md) |
| M1 Nhập nhạc, thư viện, phát cơ bản | Xong 21/12/2026, đã thử trên iPhone qua Expo Go: nhập, phát, chuyển bài, tua đều chạy. Thêm nút "Nhập MP3" có chữ ở đầu danh sách, vì nút bánh răng của Expo Go che nút **+** trên thanh tiêu đề |
| 3.3 Yêu thích (làm sớm) | Xong 21/12/2026: nút tim ở mỗi bài và ở màn hình Đang phát, tab Yêu thích phát được danh sách riêng |
| Giao diện trắng – xanh dương | Xong 21/12/2026 (thiết kế mục 17): tiêu đề lớn, mini player dạng thẻ nổi, nút co giãn, rung nhẹ, màn hình Đang phát có nền chuyển màu. Đã thử ổn trên iPhone. Ngày 22/12/2026 đổi sang màu khác, xem dòng "Giao diện xanh đen" |
| Lời bài hát tự tìm (thay M6) | Xong 21/12/2026: tự tìm trên LRCLIB, lọc theo tên và thời lượng, lời chạy theo nhạc, chạm câu để tua; DB lên phiên bản 2; 81 test xanh. Đã thử ổn trên iPhone |
| Chỉnh giao diện theo góp ý | Xong 21/12/2026: nút "Thêm nhạc"; nút tua ±10 giây dạng mũi tên vòng nằm cạnh cụm phát; ảnh bìa lắc nhẹ, "thở" và trôi khi phát; nền màn hình Đang phát lấy màu từ ảnh bìa làm mờ. **Chờ thử trên iPhone** |
| M5 Hẹn giờ đi ngủ (làm sớm) | Xong 21/12/2026: 5–90 phút, "Hết bài này", tự chọn số phút; nhỏ dần 30 giây cuối (5 giây với "Hết bài này"); nút trên màn hình Đang phát hiện giờ còn lại; mini player có biểu tượng trăng. Trong Expo Go chỉ thử được khi màn hình sáng. **Chờ thử trên iPhone** |
| Nền theo màu từng bài (kiểu Spotify) | Xong 22/12/2026: lấy màu nổi bật từ ảnh bìa (src/color/), lưu cột `songs.color` (DB phiên bản 3); bài không có ảnh có màu riêng theo tên file gốc. Màn hình Đang phát và màn hình lời đổi màu mượt theo bài. **Chờ thử trên iPhone** |
| Kiểu hiển thị lời | Xong 21/12/2026: nền xanh navy chữ trắng khi xem lời, chuyển cảnh mượt, câu đang hát sáng và phóng to nhẹ. **Chờ thử trên iPhone** |
| Màn hình lời phủ kín (kiểu Spotify) | Xong 22/12/2026 (thiết kế mục 17): nút lời ở màn hình Đang phát mở `src/app/lyrics.tsx`, phủ kín iPhone, nền theo màu bài, chữ 30, có thanh tua và nút trước/phát/sau; giữ màn hình sáng khi đang phát. Đã thử trên iPhone, đúng ý |
| Màn hình Đang phát phủ kín | Xong 22/12/2026 (thiết kế mục 17): chạm một bài thì phát và mở luôn màn hình Đang phát phủ kín iPhone; vuốt xuống để đóng; chạm lại bài đang phát thì không phát lại từ đầu. 124 test xanh. Đã thử trên iPhone, đúng ý |
| Thêm/sửa lời bằng tay (Task 6.2–6.3) | Xong 21/12/2026: màn hình `lyrics/[songId]` có 3 mục: Tìm lời (chọn kết quả, báo lệch độ dài), Dán lời (lời thường hoặc LRC), Canh giờ (chạm theo câu, hoàn tác). 104 test xanh. **Chờ thử trên iPhone** |
| Sửa tên bài hát (Task 7.1, làm sớm) | Xong 22/12/2026 (thiết kế mục 17): nút **⋯** ở mỗi bài và ở màn hình Đang phát, màn hình `song/[songId]` sửa tên và ca sĩ. **Chờ thử trên iPhone** |
| Giao diện xanh đen – xanh bạc hà | Xong 22/12/2026 (thiết kế mục 17): đổi toàn bộ màu theo ảnh mẫu, giữ nguyên bố cục; màn hình Đang phát và lời vẫn theo màu bài. **Chờ thử trên iPhone** |
| M2b Tài khoản, nghe online, tải về (làm trước M2) | Code xong 22/12/2026, 270 test xanh, đã thử cả app với hai máy giả lập và một kho giả lập. **Chờ bạn tạo kho Supabase** theo [huong-dan-supabase.md](huong-dan-supabase.md), rồi thử thật |
| M2 Bản cài thật | Làm ngay sau M2b. Workflow `.github/workflows/ios-unsigned.yml` đã viết. Chờ repo GitHub công khai, rồi cài bằng Sideloadly |

## Ghi chú kỹ thuật (cập nhật 21/12/2026)

- Màn hình đặt trong **`src/app/`** theo template Expo SDK 58 (file `AGENTS.md` của template), không phải `app/`. Code không phải màn hình để ngoài `src/app/`, kể cả file test.
- Phải cài `react-dom@19.3.0` (cùng bản với `react`), nếu không npm báo lỗi ERESOLVE do thư viện web của expo-router.
- TypeScript 6 không tự nạp `@types/*`, nên `tsconfig.json` khai báo `"types": ["jest"]`.
- ESLint của React (`react-hooks/immutability`) cấm gán thuộc tính trên giá trị trả về từ hook (ví dụ `playlist.volume = 0.5`). Hãy gán trong hàm hoặc module ngoài component; `PlayerEngine` sẽ làm việc này.
- `expo-audio` cần `expo-asset` (đã cài). Plugin `expo-audio` đặt `microphonePermission: false` vì app không thu âm.
- M1 khác kế hoạch ở vài điểm nhỏ:
  - DB mở một lần bằng `getDatabase()` (`src/db/database.ts`) thay vì `SQLiteProvider`, để cả store và bộ phát (ngoài React) dùng chung. File DB nằm trong `Documents/.library/`.
  - Không cần `relativeFrom`/`joinUri`: `libraryUri()` ghép đường dẫn tương đối với thư mục `.library`.
  - Icon dùng `@expo/vector-icons` (cần thêm `expo-font`). Tab lấy từ `expo-router/js-tabs` để gắn mini player phía trên `BottomTabBar`.
  - Ở React Native 0.88, `color` của icon tab có kiểu `ColorValue` (có cả số), nên icon tự chọn màu theo `focused`.
  - Bộ phát nạp **toàn bộ** danh sách vào playlist native. Cần thử với vài trăm bài ở M7; nếu chậm thì chỉ nạp một đoạn quanh bài đang phát.
- Đã đọc API `expo-audio` 58.0.12 trong máy: `AudioPlaylist` có `next`, `previous`, `skipTo`, `seekTo`, `add`, `insert`, `remove`, `clear`, `loop` (`'none' | 'single' | 'all'`), `volume`, `setActiveForLockScreen(active, metadata, { showNextTrack, showPreviousTrack })`, `updateLockScreenMetadata`; sự kiện `trackChanged` và `playlistStatusUpdate` (có `didJustFinish`). Có cả `createAudioPlaylist()` để tạo playlist ngoài React.

## Việc bạn cần tự làm

Những việc này cần chính bạn làm, vì là cài app trên điện thoại hoặc đăng nhập tài khoản:

| Khi nào | Việc |
|---|---|
| Trước M0 | Cài **Expo Go** từ App Store trên iPhone; iPhone và máy tính dùng chung Wi-Fi |
| Trước M0 | Chuẩn bị 5–10 file MP3 để thử: có file có ảnh bìa, có file tên tiếng Việt, có file không có tag |
| M2b | Tạo kho **Supabase** (miễn phí) theo [huong-dan-supabase.md](huong-dan-supabase.md), gửi mình Project URL và khóa publishable |
| Trước M2 | Tạo tài khoản **GitHub** (miễn phí) |
| Trước M2 | Cài **Sideloadly** trên Windows (cần iTunes và iCloud bản tải từ apple.com, không dùng bản Microsoft Store), hoặc dùng **3uTools** bạn đang có |
| M2 | Đăng nhập Apple ID trong Sideloadly hoặc 3uTools; trên iPhone bật Chế độ nhà phát triển và tin cậy chứng chỉ |

## Bản đồ các mốc

| Mốc | Kết quả khi xong | Thử trên |
|---|---|---|
| M0 | Project chạy trên iPhone qua Expo Go; đã chọn cách dùng expo-audio | Expo Go |
| M1 | Nhập MP3, xem thư viện, phát, chuyển bài, tua | Expo Go |
| M2 | App cài thật trên iPhone, phát khi khóa màn hình, chép nhạc qua 3uTools | Bản thật |
| M3 | Ngẫu nhiên, lặp lại, yêu thích, tìm kiếm không dấu | Expo Go |
| M4 | Album tự tạo và tự xếp theo tag | Expo Go |
| M5 | Hẹn giờ đi ngủ | Expo Go và bản thật |
| M6 | Dán lời, canh giờ, lời chạy theo nhạc | Expo Go |
| M7 | Hoàn thiện, kiểm tra toàn bộ | Bản thật |

---

## M0 — Chuẩn bị và thử nghiệm

### Task 0.1 — Tạo project Expo

1. Cài **Node.js 24 LTS** thay cho Node 18 đang có (Expo SDK 58 cần Node 22.13 trở lên). Mở PowerShell mới, `node -v` phải ra `v24.x`.
2. Tạo repo git ở thư mục gốc:
   ```powershell
   cd "D:\app nghe nhac"
   git init
   ```
   Tạo `D:\app nghe nhac\.gitignore`:
   ```
   node_modules/
   .expo/
   nghe-nhac/ios/
   nghe-nhac/android/
   *.ipa
   *.mp3
   ```
3. Tạo project (tên thư mục không có dấu cách vì npm không cho phép):
   ```powershell
   npx create-expo-app@latest nghe-nhac --template blank-typescript
   cd nghe-nhac
   npx expo install expo-router react-native-safe-area-context react-native-screens expo-linking expo-constants expo-status-bar
   ```
   Nếu create-expo-app tự tạo thêm `nghe-nhac\.git` thì xóa đi, chỉ giữ một repo ở thư mục gốc.
4. `package.json`: đổi `"main"` thành `"expo-router/entry"`; xóa `App.tsx` và `index.ts`.
5. `app.json` (giữ các trường template đã tạo như `version`, `icon`, `splash`; sửa hoặc thêm các trường sau):
   ```json
   {
     "expo": {
       "name": "LSR MUSIC",
       "slug": "nghe-nhac",
       "scheme": "nghenhac",
       "userInterfaceStyle": "dark",
       "ios": { "bundleIdentifier": "com.nghenhac.app" },
       "plugins": ["expo-router"]
     }
   }
   ```
6. Tạo `src/app/_layout.tsx` (một `Stack`) và `src/app/index.tsx` hiện chữ "Xin chào".
7. Chạy `npx expo start`, mở Camera trên iPhone quét mã QR để mở bằng Expo Go. Không kết nối được thì dùng `npx expo start --tunnel`.

**Xong khi:** iPhone hiện chữ "Xin chào".

### Task 0.2 — Cài thư viện và Jest

```powershell
npx expo install expo-audio expo-document-picker expo-file-system expo-sqlite expo-image expo-image-picker expo-haptics expo-crypto @react-native-community/slider
npm install zustand
npx expo install jest-expo jest @types/jest -- --save-dev
```

- `app.json` → `plugins` thêm `["expo-audio", { "enableBackgroundPlayback": true }]` (nếu `expo install` chưa tự thêm).
- `package.json`: thêm `"test": "jest"` vào `scripts`, và `"jest": { "preset": "jest-expo" }`.
- Test đầu tiên `src/utils/time.test.ts`: `formatTime(0)` là `"0:00"`, `formatTime(125)` là `"2:05"`, `formatTime(3725)` là `"1:02:05"`. Chạy thấy test đỏ, rồi viết `src/utils/time.ts` cho xanh.

**Xong khi:** `npm test` xanh, `npx tsc --noEmit` không lỗi.

### Task 0.3 — Thử phát nhạc, chọn cách dùng expo-audio

Tạo màn hình tạm `src/app/spike.tsx` (xóa sau khi xong):

1. Nút chọn 3 file MP3, đưa vào `useAudioPlaylist({ sources })`, có nút phát, bài sau, bài trước, tua tới giây 30.
2. Trả lời 5 câu và ghi vào `docs/plans/ghi-chu-thu-nghiem.md`:
   - Playlist phát được file trong máy (`file://…`) không?
   - Sự kiện đổi bài (`trackChanged`) có chạy không?
   - Playlist có hàm cho màn hình khóa (`setActiveForLockScreen`, nút bài trước/sau) không? Xem các file `.d.ts` trong `node_modules/expo-audio/build/`.
   - Trong Expo Go, khóa màn hình thì nhạc còn phát không?
   - Đổi `volume` khi đang phát có ăn ngay không? (cần cho hẹn giờ ngủ)
3. Chọn **cách 1** (playlist của expo-audio) nếu ba câu đầu đều là "có"; nếu không thì chọn **cách 2** (một `AudioPlayer` và hàng chờ tự viết, đổi bài bằng `replace()`).

**Xong khi:** có ghi chú và đã chọn cách 1 hoặc cách 2.

---

## M1 — Nhập nhạc, thư viện, phát cơ bản

### Task 1.1 — Đường dẫn và cơ sở dữ liệu

- `src/library/paths.ts`: thư mục `.library/music` và `.library/covers`, hàm `ensureDirs()`, `toRelative(uri)`, `toUri(relPath)`. Phần xử lý chuỗi tách thành hàm thuần (`relativeFrom(baseUri, fileUri)`, `joinUri(baseUri, rel)`) để test được.
- `src/db/schema.ts`: SQL tạo 4 bảng như mục 6 của thiết kế.
- `src/db/migrate.ts`: bật `PRAGMA foreign_keys = ON`; đọc `PRAGMA user_version`; nếu là 0 thì tạo bảng và đặt `user_version = 1`.
- `src/app/_layout.tsx`: bọc app trong `<SQLiteProvider databaseName="library.db" onInit={migrate}>`. Thử tham số `directory` để đặt DB trong `.library/`; nếu SDK không hỗ trợ thì để mặc định.
- Test: `src/library/paths.test.ts`.

**Xong khi:** mở app không lỗi, log ra `user_version = 1`.

### Task 1.2 — Đọc tag ID3 và thời lượng (TDD)

File: `src/library/id3.ts`, `src/library/id3.test.ts`, và `src/library/__fixtures__/makeId3.ts` (hàm tạo dữ liệu tag giả cho test).

```ts
export interface Id3Result {
  tagSize: number;                                  // 0 nếu không có tag
  title?: string;
  artist?: string;
  album?: string;
  cover?: { mime: string; data: Uint8Array };
}
export function parseId3(head: Uint8Array): Id3Result;
export function estimateDurationSec(afterTag: Uint8Array, audioBytes: number): number | null;
```

Test cần có:

- [ ] Không có tag (không bắt đầu bằng `ID3`) → `{ tagSize: 0 }`
- [ ] ID3v2.3, UTF-16 có BOM: "Bài Hát Thử", "Ca Sĩ Ẩn Danh", "Album Việt" đọc đúng
- [ ] ID3v2.3 Latin-1; ID3v2.4 UTF-8; ID3v2.4 có kích thước frame kiểu syncsafe
- [ ] Frame `APIC` → đúng `mime` và đúng dữ liệu ảnh
- [ ] Ký tự `\0` ở cuối chuỗi bị cắt
- [ ] Tag hỏng (kích thước frame vượt quá dữ liệu) → không lỗi, trả về phần đọc được
- [ ] Thời lượng: có header `Xing` hoặc `Info` → `số frame × 1152 ÷ sampleRate`; không có → tính theo bitrate `audioBytes × 8 ÷ bitrate`; dữ liệu rác → `null`

Cách đọc file trong app: đọc 10 byte đầu để biết `tagSize`, rồi đọc `tagSize + 4096` byte bằng `File.open()` và `readBytes`.

**Xong khi:** `npm test` xanh.

### Task 1.3 — Nhập nhạc từ app Tệp

File: `src/library/importer.ts`, `src/db/songsRepo.ts`.

1. `pickAndImport()`: `DocumentPicker.getDocumentAsync({ type: 'audio/mpeg', multiple: true, copyToCacheDirectory: true })`.
2. `importOne(srcUri, originalName, size)` cho từng file:
   1. Đã có bài cùng `original_name` và `file_size` → bỏ qua.
   2. `id = Crypto.randomUUID()`; chuyển file vào `.library/music/<id>.mp3`.
   3. Đọc phần đầu file → `parseId3` → lưu ảnh bìa vào `.library/covers/<id>.jpg` (hoặc `.png`); gọi `estimateDurationSec`.
   4. `title` lấy từ tag, không có thì lấy tên file bỏ `.mp3`; `artist` lấy từ tag hoặc để `null`.
   5. Thêm vào bảng `songs` với đường dẫn tương đối.
3. Trả về `{ imported, duplicates, failed: [{ name, reason }] }`.

**Xong khi:** trên Expo Go nhập 3 file thì báo "Đã nhập 3 bài"; nhập lại 3 file đó thì báo "Bỏ qua 3 bài trùng".

### Task 1.4 — Tab Bài hát

- `src/stores/libraryStore.ts`: `songs`, `load()`, `importFiles()`.
- `src/app/(tabs)/_layout.tsx`: 3 tab Bài hát, Album, Yêu thích (hai tab sau tạm để trống).
- `src/app/(tabs)/index.tsx`: danh sách `SongRow`; nút **+** để nhập; khi trống hiện "Chưa có bài nào. Bấm + để nhập MP3"; hiện kết quả sau khi nhập.
- `src/components/SongRow.tsx`: ảnh bìa (không có thì ô màu có nốt nhạc), tên bài, "ca sĩ · 3:45".

**Xong khi:** danh sách hiện đúng tên, ca sĩ, ảnh bìa, thời lượng của các bài đã nhập.

### Task 1.5 — Hàng chờ (TDD)

File: `src/player/queue.ts`, `src/player/queue.test.ts`.

```ts
export type RepeatMode = 'off' | 'all' | 'one';
export interface Queue {
  original: string[];   // thứ tự gốc của danh sách
  order: string[];      // thứ tự đang phát (đã trộn nếu bật ngẫu nhiên)
  index: number;        // vị trí bài đang phát trong order
  shuffle: boolean;
}
export function createQueue(ids: string[], startId: string, shuffle: boolean, rng?: () => number): Queue;
export function setShuffle(q: Queue, on: boolean, rng?: () => number): Queue;
export function previousAction(currentTimeSec: number): 'restart' | 'previous';
export function nextIndex(q: Queue, repeat: RepeatMode): number | null;   // dùng cho cách 2
export function prevIndex(q: Queue, repeat: RepeatMode): number | null;
```

Test (dùng `rng` cố định để lần nào chạy cũng ra cùng kết quả):

- [ ] Không ngẫu nhiên: bắt đầu đúng bài được chạm
- [ ] Bật ngẫu nhiên: bài đang phát đứng đầu, đủ số bài, không bài nào lặp
- [ ] Tắt ngẫu nhiên: về thứ tự gốc, vẫn trỏ đúng bài đang phát
- [ ] `previousAction(3.5)` là `'restart'`, `previousAction(2)` là `'previous'`
- [ ] Ở bài cuối: `off` → `null`; `all` → `0`; `one` → giữ nguyên

### Task 1.6 — Bộ phát nhạc

- `src/player/engine.ts`: interface `PlayerEngine` (`load`, `play`, `pause`, `next`, `previous`, `skipTo`, `seekTo`, `setVolume`, `setRepeat`, sự kiện đổi bài và trạng thái), cùng bản cài theo cách đã chọn ở Task 0.3.
- `src/player/PlayerProvider.tsx` (đặt trong `src/app/_layout.tsx`): khi mở app gọi `setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: true, interruptionMode: 'doNotMix' })`; cung cấp `playList(songs, startId)`, `toggle()`, `next()`, `previous()` (theo `previousAction`), `seekTo()`.
- `src/stores/playerStore.ts`: `currentSongId`, `queue`, `isPlaying`, `shuffle`, `repeat`.
- Thời gian phát chỉ đọc trong component cần nó (`SeekBar`, `LyricsView`).
- Khi trình phát báo `duration` chính xác lần đầu thì cập nhật `songs.duration_sec`.

### Task 1.7 — Mini player, màn hình Đang phát, thanh tua

- `src/components/MiniPlayer.tsx` nằm trên thanh tab: ảnh bìa, tên bài, nút phát/dừng, nút bài sau; chạm vào thì mở `/player`.
- `src/app/player.tsx` (modal): ảnh bìa lớn, tên bài, ca sĩ, `SeekBar`, hàng nút trước, phát/dừng, sau.
- `src/components/SeekBar.tsx`: `Slider`; đang kéo thì chỉ đổi số hiển thị, thả tay mới `seekTo`; nút −10 giây và +10 giây; hiện `1:23 / 4:05`.

**Xong khi (kiểm trên Expo Go):** nhập 3 bài, chạm bài 2 thì phát bài 2; bài sau và bài trước đúng; tua đúng; hết bài tự sang bài; mini player cập nhật theo.

---

## M2 — Bản cài thật (miễn phí, không cần Mac)

### Task 2.1 — GitHub Actions build file .ipa chưa ký

File `.github/workflows/ios-unsigned.yml` ở thư mục gốc `D:\app nghe nhac`:

```yaml
name: iOS unsigned IPA

on:
  workflow_dispatch:

jobs:
  build:
    runs-on: macos-latest
    defaults:
      run:
        working-directory: nghe-nhac
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 24
          cache: npm
          cache-dependency-path: nghe-nhac/package-lock.json
      - run: npm ci
      - name: Tạo project iOS
        run: npx expo prebuild --platform ios --clean
      - name: Build, không ký
        run: |
          WS=$(ls -d ios/*.xcworkspace | head -n 1)
          SCHEME=$(basename "$WS" .xcworkspace)
          xcodebuild -workspace "$WS" -scheme "$SCHEME" \
            -configuration Release -sdk iphoneos \
            -destination 'generic/platform=iOS' \
            -archivePath "$RUNNER_TEMP/App.xcarchive" archive \
            CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO CODE_SIGN_IDENTITY=""
      - name: Đóng gói .ipa
        run: |
          mkdir -p "$RUNNER_TEMP/Payload"
          cp -R "$RUNNER_TEMP"/App.xcarchive/Products/Applications/*.app "$RUNNER_TEMP/Payload/"
          cd "$RUNNER_TEMP" && zip -qry NgheNhac-unsigned.ipa Payload
      - uses: actions/upload-artifact@v4
        with:
          name: NgheNhac-unsigned-ipa
          path: ${{ runner.temp }}/NgheNhac-unsigned.ipa
```

Ghi chú:

- Tên workspace được dò tự động, nên tên app có dấu cách ("LSR MUSIC") không làm hỏng lệnh build.
- Nếu build báo sai phiên bản Xcode, thêm một bước `sudo xcode-select -s /Applications/Xcode_<phiên bản>.app` theo yêu cầu của Expo SDK 58. Nếu GitHub báo action đã cũ thì đổi `@v4` sang bản mới nhất.
- Đẩy code lên GitHub là đưa code ra ngoài máy: mình sẽ hỏi bạn trước khi push. Repo **công khai** được dùng máy macOS miễn phí; repo **riêng tư** chỉ có số phút miễn phí giới hạn mỗi tháng. File MP3 không lên repo vì `.gitignore` đã chặn `*.mp3`.

**Xong khi:** vào tab Actions, chạy "iOS unsigned IPA" (Run workflow), tải được artifact có file `NgheNhac-unsigned.ipa`.

### Task 2.2 — Cài lên iPhone

1. Tải artifact về, giải nén lấy file `.ipa`.
2. Cắm iPhone vào máy tính, mở **Sideloadly**, kéo file `.ipa` vào, nhập Apple ID, bấm **Start**. Hoặc dùng 3uTools: ký file `.ipa` bằng Apple ID rồi cài.
3. Trên iPhone: **Cài đặt → Cài đặt chung → Quản lý VPN & thiết bị** → tin cậy Apple ID của bạn. **Cài đặt → Quyền riêng tư & Bảo mật → Chế độ nhà phát triển** → bật, rồi khởi động lại máy.
4. **Ký lại sau 7 ngày:** làm lại bước 2 với cùng Apple ID. App được cài đè, nhạc và dữ liệu vẫn còn.

**Xong khi:** app "LSR MUSIC" mở được trên iPhone khi không cắm máy tính.

### Task 2.3 — Phát nền và màn hình khóa

- Mỗi lần đổi bài: `setActiveForLockScreen(true, { title, artist, albumTitle, artworkUrl }, { showNextTrack: true, showPreviousTrack: true })`; nếu đã bật rồi thì dùng `updateLockScreenMetadata`. Ảnh bìa là file trong máy: thử `artworkUrl` dạng `file://`, không được thì bỏ ảnh.
- Kiểm trên bản thật:
  - [ ] Đang phát, khóa màn hình → nhạc vẫn phát
  - [ ] Đang khóa màn hình, hết bài → tự sang bài sau
  - [ ] Nút phát/dừng, bài trước, bài sau, thanh tua trên màn hình khóa đều chạy
  - [ ] Có cuộc gọi đến → nhạc dừng; ghi lại sau cuộc gọi app làm gì

**Xong khi:** đạt cả 4 mục. Nếu mục "tự sang bài khi khóa" không đạt thì đổi sang cách còn lại ở Task 0.3, hoặc báo lại để tính tiếp.

### Task 2.4 — Chép nhạc qua 3uTools (thư mục "Nhac moi")

- `app.json` → `ios.infoPlist`: `"UIFileSharingEnabled": true`, `"LSSupportsOpeningDocumentsInPlace": true`.
- `src/library/scanner.ts`: tạo `Documents/Nhac moi/` nếu chưa có; tìm file `*.mp3` trong thư mục đó và trong thư mục gốc `Documents/`; nhập từng file bằng `importOne` (di chuyển, không chép đôi).
- Quét khi mở app, khi app quay lại từ nền (`AppState` chuyển sang `active`), và khi kéo để làm mới danh sách.
- Ẩn nút quét khi chạy trong Expo Go (`Constants.executionEnvironment === ExecutionEnvironment.StoreClient`).

**Xong khi (bản thật):** dùng 3uTools mở mục quản lý file của app LSR MUSIC, chép 3 file MP3 vào `Nhac moi`, mở app thì thấy 3 bài. Cách khác: app Tệp → Trên iPhone → LSR MUSIC → Nhac moi.

---

## M2b — Tài khoản, nghe online, tải về (Supabase)

> **Cập nhật 22/12/2026:** làm trước M2 theo ý bạn. Code đã xong, chờ kho Supabase thật.

Mục tiêu: đăng ký, đăng nhập bằng email; đổi sang iPhone khác, đăng nhập đúng tài khoản thì vẫn còn nhạc, yêu thích, tên đã sửa và lời; nghe online hoặc tải về nghe offline. Cách hoạt động và giới hạn: thiết kế mục 17.

**Việc bạn cần làm:** theo [huong-dan-supabase.md](huong-dan-supabase.md), rồi gửi mình **Project URL** và khóa **publishable** (`sb_publishable_…`). Khóa này được phép nằm trong app vì quyền truy cập do RLS chặn. Tuyệt đối không gửi khóa `sb_secret_…` hoặc `service_role`.

Phần đã làm:

1. **Cơ sở dữ liệu trên Supabase:** `supabase/schema.sql` tạo bảng `songs`, `lyrics` và nơi chứa file riêng tư `library`, đường dẫn `<user_id>/music/<song_id>.mp3` và `<user_id>/covers/…`, đều bật RLS.
2. **Tài khoản:** `src/cloud/account.ts`, màn hình `src/app/account.tsx`.
3. **Đồng bộ:** `src/cloud/sync.ts` (một lượt), `merge.ts` (quyết định gửi gì, lấy gì), `syncRunner.ts` (khi nào chạy).
4. **Nghe online và tải về:** `src/player/sources.ts`, `streamGuard.ts`, `src/cloud/downloads.ts`.

Bước còn lại khi có kho thật:

1. Ghi hai thông tin vào `nghe-nhac/.env.local` (không lên Git), khởi động lại Expo:

   ```
   EXPO_PUBLIC_SUPABASE_URL=https://….supabase.co
   EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_…
   ```

2. Bạn đăng ký tài khoản trong app, thử theo mục "Kho online" ở danh sách kiểm tra cuối file.
3. Ở M2: thêm hai thông tin này vào GitHub (Settings → Secrets and variables → Actions).

## M3 — Ngẫu nhiên, lặp lại, yêu thích, tìm kiếm

### Task 3.1 — Nút ngẫu nhiên và lặp lại

- Màn hình Đang phát: nút ngẫu nhiên (dùng `setShuffle`); nút lặp bấm xoay vòng tắt → lặp tất cả → lặp một bài, biểu tượng đổi theo.
- Cách 1: chế độ lặp đặt vào `loop` của playlist (`'none' | 'all' | 'single'`). Đổi ngẫu nhiên thì nạp lại playlist theo thứ tự mới, `skipTo` bài hiện tại rồi `seekTo` vị trí cũ.
- Đầu tab Bài hát có hai nút **Phát** và **Ngẫu nhiên**.

### Task 3.2 — Tìm kiếm không dấu (TDD)

- `src/utils/vi.ts` có `normalizeVi(s)`: bỏ dấu dạng tổ hợp (U+0300 đến U+036F), chuyển chữ có dấu sang không dấu theo bảng, `đ`/`Đ` thành `d`, chuyển chữ thường, gộp khoảng trắng. Không dùng `String.prototype.normalize`, để kết quả trên điện thoại và trong Jest giống hệt nhau.
- Test: "Người Lạ Ơi" → "nguoi la oi"; "ĐÀ LẠT" → "da lat"; chuỗi dạng tổ hợp (NFD) cho cùng kết quả với dạng dựng sẵn (NFC); chuỗi rỗng.
- Ô tìm kiếm ở tab Bài hát: lọc trong bộ nhớ theo tên bài, ca sĩ, album.

### Task 3.3 — Yêu thích

- `songsRepo.setFavorite(id, on)`; nút ♥ ở màn hình Đang phát và trong menu bài hát.
- `src/app/(tabs)/favorites.tsx`: danh sách bài yêu thích, nút Phát và Ngẫu nhiên.

**Xong mốc M3 khi:** gõ "nguoi" ra bài "Người…"; bật ngẫu nhiên vẫn đang nghe đúng bài; lặp một bài thì phát lại đúng bài; tab Yêu thích hiện đúng.

---

## M4 — Album

### Task 4.1 — Dữ liệu album

- `src/db/albumsRepo.ts`: `create(name, coverPath?)` (báo lỗi nếu trùng `name_key`), `rename`, `setCover`, `remove`, `list()` (kèm số bài và ảnh bìa: ảnh tự chọn, không có thì ảnh bài đầu), `songs(albumId)` theo `position`, `addSong` (thêm vào cuối), `removeSong`, `reorder`, `findOrCreateByName(name)`.
- Logic thuần có test: `nameKey(name)` (dùng `normalizeVi`), `moveItem(list, from, to)`.

### Task 4.2 — Tự xếp album khi nhập

- Trong `importOne`: file có tag album thì `findOrCreateByName(tag)` rồi `addSong`.

**Xong khi:** nhập 2 file có tag album "Album Việt" và 1 file có tag "album việt" thì cả 3 bài vào cùng một album.

### Task 4.3 — Màn hình album

- `src/app/(tabs)/albums.tsx`: lưới 2 cột (ảnh bìa, tên, số bài); nút **+ Album mới** (nhập tên, chọn ảnh từ app Ảnh bằng `expo-image-picker`, cắt vuông).
- `src/app/album/[id].tsx`: ảnh bìa, tên, "12 bài · 48 phút", nút **Phát** và **Ngẫu nhiên**, danh sách bài. Chế độ **Sửa**: ▲▼ để sắp xếp, ✕ để bớt bài, đổi tên, đổi ảnh, xóa album (bài hát vẫn còn trong thư viện).
- Menu bài hát → **Thêm vào album** → chọn album có sẵn hoặc tạo mới.

---

## M5 — Hẹn giờ đi ngủ

### Task 5.1 — Logic hẹn giờ (TDD)

File: `src/sleep/sleepTimer.ts`, `src/sleep/sleepTimer.test.ts`.

```ts
export type SleepTimer =
  | { kind: 'minutes'; endsAt: number }   // mốc thời gian (ms) lúc hết giờ
  | { kind: 'endOfTrack' }
  | null;
export interface TrackTime { currentTime: number; duration: number }  // giây
export const FADE_MS = 30_000;            // hẹn theo phút: nhỏ dần 30 giây cuối
export const END_OF_TRACK_FADE_SEC = 5;   // hết bài này: nhỏ dần 5 giây cuối
export function minutesTimer(minutes: number, now: number): SleepTimer;
export function volumeFor(timer: SleepTimer, now: number, track?: TrackTime): number;  // từ 1 về 0
export function shouldStop(timer: SleepTimer, now: number, track?: TrackTime): boolean;
export function remainingMs(timer: SleepTimer, now: number): number | null;
```

Test:

- [ ] Không hẹn giờ → âm lượng 1, không dừng
- [ ] Còn hơn 30 giây → 1; còn 15 giây → 0.5; hết giờ → 0 và `shouldStop` là `true`
- [ ] Hết bài này: còn hơn 5 giây → 1; còn 2.5 giây → 0.5; còn dưới 0.5 giây → dừng
- [ ] `remainingMs` không bao giờ âm

### Task 5.2 — Chạy hẹn giờ

- `src/stores/sleepStore.ts`: `timer`, `setMinutes(n)`, `setEndOfTrack()`, `cancel()`.
- Trong `PlayerProvider`: mỗi giây và mỗi lần nhận trạng thái từ trình phát thì `engine.setVolume(volumeFor(...))`; khi `shouldStop` thì `pause()`, trả âm lượng về 1 và `cancel()`.
- Hẹn "hết bài này" mà playlist đã sang bài mới (bị lỡ) thì dừng ngay khi nhận sự kiện đổi bài.

### Task 5.3 — Giao diện hẹn giờ

- `src/components/SleepTimerSheet.tsx`: Tắt · 5 · 10 · 15 · 30 · 45 · 60 · 90 phút · Hết bài này · Tự nhập.
- Màn hình Đang phát hiện "🌙 23:14"; mini player có biểu tượng 🌙 khi đang hẹn giờ.

**Xong khi:** trên Expo Go, đặt 1 phút thì 30 giây cuối nhỏ dần rồi dừng. Trên bản thật, đặt 2 phút rồi khóa máy thì nhạc dừng đúng giờ.

---

## M6 — Lời bài hát

> **Cập nhật 21/12/2026:** đã làm theo cách khác. Lời được tự tìm trên LRCLIB (`src/lyrics/lrclib.ts`, `match.ts`, `src/stores/lyricsStore.ts`, `src/components/LyricsView.tsx`). Task 6.1 (LRC) và Task 6.4 (lời chạy theo nhạc) đã xong. Task 6.2–6.3 (dán lời, canh giờ bằng tay) cũng đã xong ngày 21/12/2026, kèm mục tự tìm lời trên mạng (`src/app/lyrics/[songId].tsx`).

### Task 6.1 — Định dạng LRC (TDD)

File: `src/lyrics/lrc.ts`, `src/lyrics/lrc.test.ts`.

```ts
export interface LyricLine { time: number; text: string }   // time tính bằng giây
export function parseLrc(text: string): { lines: LyricLine[]; offsetMs: number };
export function serializeLrc(lines: LyricLine[]): string;     // mỗi dòng: [mm:ss.xx]Câu hát
export function findActiveLine(lines: LyricLine[], t: number): number;  // -1 nếu chưa tới câu đầu
```

Test:

- [ ] `[01:02.50]abc` → `{ time: 62.5, text: 'abc' }`; nhận cả `[mm:ss]`, `.x`, `.xx`, `.xxx`
- [ ] Một dòng nhiều mốc `[00:10.00][00:50.00]Điệp khúc` → 2 câu
- [ ] `[offset:+250]` → `offsetMs = 250`; bỏ qua `[ti:]`, `[ar:]`
- [ ] Sắp xếp theo thời gian; câu rỗng vẫn giữ (hiển thị "♪")
- [ ] `serializeLrc` rồi `parseLrc` ra đúng như ban đầu
- [ ] `findActiveLine`: trước câu đầu → -1; đúng mốc → câu đó; giữa hai mốc → câu trước; sau câu cuối → câu cuối

### Task 6.2 — Phiên canh giờ (TDD)

File: `src/lyrics/syncSession.ts`, `src/lyrics/syncSession.test.ts`. Một reducer thuần:

- Trạng thái: `lines: string[]`, `stamps: (number | null)[]`, `cursor: number`.
- Hành động: `stamp(t)` ghi mốc cho câu ở `cursor` rồi sang câu sau; `undo()` xóa mốc vừa ghi và trả về chỗ cần tua lùi (mốc trước trừ 2 giây); `nudge(i, delta)`; `shiftAll(delta)`; `toLines()`.
- Test: ghi đủ mốc; hoàn tác; chỉnh từng câu; chỉnh cả bài; phát hiện mốc không tăng dần.

### Task 6.3 — Màn hình soạn và canh giờ lời

- `src/db/lyricsRepo.ts`: `get(songId)`, `savePlain(songId, text)`, `saveLrc(songId, lrc, offsetMs)`.
- `src/app/lyrics/[songId].tsx`, gồm 3 bước:
  1. **Dán lời** → bỏ dòng trống → Tiếp.
  2. **Canh giờ:** phát bài đó từ đầu; câu sắp tới tô sáng; nút to **"Chạm khi câu này bắt đầu"** (rung nhẹ bằng `expo-haptics`); các nút Hoàn tác, Lùi 5 giây, Tạm dừng, Tốc độ 0.75× / 1×.
  3. **Xem lại:** phát với lời chạy thật; mỗi câu có −0.1 giây / +0.1 giây; chỉnh lệch cả bài; **Lưu**.
- Lời mới dán, chưa canh giờ vẫn lưu được và hiển thị dạng tĩnh.

### Task 6.4 — Lời chạy theo nhạc

- `src/components/LyricsView.tsx` trong màn hình Đang phát (chạm ảnh bìa để chuyển qua lại với lời):
  - Có LRC: câu hiện tại to và sáng, câu khác mờ; tự cuộn để câu hiện tại ở giữa; người dùng tự cuộn thì ngưng tự cuộn 3 giây; chạm câu thì tua tới đó.
  - Chỉ có lời thường: hiện tĩnh, kèm nút **Canh giờ**.
  - Chưa có lời: nút **Thêm lời**.
- Cho mượt: giữa hai lần trình phát báo thời gian, tự tính `t = t_lần_báo + (bây giờ − lúc_báo) × tốc độ` trong `requestAnimationFrame`.

**Xong khi:** canh giờ một bài thật, lời chạy khớp nhạc; chạm vào câu thì tua đúng chỗ.

---

## M7 — Hoàn thiện

### Task 7.1 — Menu bài hát

> **Cập nhật 22/12/2026:** đã có nút **⋯** ở mỗi bài với "Sửa tên bài hát" và "Thêm hoặc sửa lời" (`src/components/SongMenuButton.tsx`). Còn lại: thêm vào album và xóa bài.

Thêm vào album · Xóa (hỏi xác nhận; xóa file nhạc, ảnh bìa và dữ liệu; bài đã lên kho online thì cần dấu "đã xóa" để máy khác xóa theo).

### Task 7.2 — Xử lý lỗi

- Mở app thì kiểm tra file nhạc còn không; file mất thì đánh dấu và hỏi có xóa khỏi thư viện không.
- Lỗi khi phát → báo ngắn, tự sang bài sau.
- Lỗi mở DB → màn hình báo lỗi kèm nút Thử lại.

### Task 7.3 — Giao diện

Biểu tượng app (đang là biểu tượng mặc định của Expo).

### Task 7.4 — Bản dùng hằng ngày

Chạy workflow build, cài bằng Sideloadly, rồi đi hết danh sách kiểm tra dưới đây.

---

## Danh sách kiểm tra trên iPhone (bản cài thật)

**Nhập nhạc**

- [ ] Nhập 10 file MP3 từ app Tệp: có ảnh bìa, không có ảnh bìa, tên tiếng Việt
- [ ] Nhập lại file đã có → báo bỏ qua bài trùng
- [ ] Chép 3 file MP3 bằng 3uTools vào `Nhac moi` → mở app thấy bài mới

**Phát nhạc**

- [ ] Phát, tạm dừng, bài sau, bài trước (đã nghe quá 3 giây thì về đầu bài)
- [ ] Tua bằng thanh kéo và bằng nút ±10 giây
- [ ] Chạm một bài: màn hình Đang phát phủ kín; vuốt xuống từ ảnh bìa thì đóng; kéo thanh tua không làm màn hình trượt xuống
- [ ] Chữ giờ và pin màu trắng, bàn phím tối ở mọi màn hình; mở app không bị lóe trắng
- [ ] Hết bài tự sang bài; lặp một bài; lặp tất cả; tắt lặp thì dừng ở cuối danh sách
- [ ] Bật, tắt ngẫu nhiên mà vẫn nghe đúng bài đang phát

**Màn hình khóa**

- [ ] Khóa màn hình: nhạc vẫn phát, tự sang bài, hiện tên bài và ảnh bìa
- [ ] Nút trên màn hình khóa chạy đúng
- [ ] Có cuộc gọi đến → nhạc dừng

**Hẹn giờ đi ngủ**

- [ ] Đặt 1 phút rồi khóa máy → nhỏ dần rồi dừng
- [ ] "Hết bài này" → dừng ở cuối bài, không sang bài mới

**Lời bài hát**

- [ ] Dán lời, canh giờ, lưu; lời chạy khớp nhạc
- [ ] Chạm vào câu thì tua tới câu đó
- [ ] Mở lời giữa bài: phủ kín màn hình và nhảy ngay tới câu đang hát
- [ ] Đang xem lời mà chuyển bài: tên bài, lời và màu nền đổi theo, không lộ màu cũ ở hai mép
- [ ] Đang xem lời và phát nhạc: màn hình không tự tắt; có hẹn giờ ngủ thì vẫn tự tắt

**Album, tìm kiếm, yêu thích**

- [ ] Tạo album, đổi ảnh, thêm, bớt, sắp xếp bài
- [ ] Nhập file có tag album → tự vào đúng album
- [ ] Gõ "nguoi" ra bài "Người…"
- [ ] Thả tim → bài có trong tab Yêu thích

**Sửa tên**

- [ ] Bấm **⋯** → Sửa tên bài hát: danh sách, màn hình Đang phát và màn hình khóa đổi theo
- [ ] Bài chưa có lời, sửa đúng tên → tự tìm được lời

**Kho online**

- [ ] Đăng ký → bài trong máy được gửi lên (đang bật Wi-Fi), màn hình tài khoản báo đã lưu
- [ ] Máy khác hoặc app cài lại: đăng nhập → thấy đủ bài, tim, tên đã sửa, lời
- [ ] Bấm bài chưa tải → nghe online, cả khi khóa màn hình
- [ ] Tải về, bật chế độ máy bay → bài đã tải vẫn phát, bài chưa tải hiện mờ
- [ ] Đang nghe online mà mất mạng → tự sang bài đã tải, có mạng lại thì nghe tiếp được
- [ ] Đăng xuất → bài có file trong máy vẫn còn

**Dài hạn**

- [ ] Ký lại sau 7 ngày (hoặc cài đè file `.ipa` mới) → nhạc, album, lời vẫn còn
