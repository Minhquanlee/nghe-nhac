# LSR MUSIC

App nghe nhạc cho iPhone và Android, kèm bản web. Bạn thêm file MP3 hoặc M4A của mình vào, nghe được cả khi không có mạng.

**Nghe trên web:** https://lsr-music.expo.app

**Tải app:** [bản mới nhất](https://github.com/Minhquanlee/nghe-nhac/releases/latest) · [Hướng dẫn cài từng bước](docs/huong-dan-cai-dat.md)

## Tính năng

- Phát nhạc khi khóa máy hoặc ra màn hình chính, có nút điều khiển trên màn hình khóa và Dynamic Island.
- Chuyển bài, tua, ngẫu nhiên, lặp lại, tìm kiếm không dấu, bài yêu thích.
- Lời bài hát tự tìm trên [LRCLIB](https://lrclib.net) và chạy theo nhạc. Bài chưa có lời thì dán vào rồi tự canh giờ.
- Album: tự xếp theo thông tin trong file, hoặc tự tạo và sắp xếp.
- Hẹn giờ đi ngủ: nhạc nhỏ dần rồi dừng.
- Sửa tên bài, đổi ảnh bìa. Màn hình phát nhạc đổi màu theo ảnh bìa.
- Kho online (không bắt buộc): đăng nhập để nghe online, tải về và dùng chung nhạc trên nhiều máy. Có hồ sơ với ảnh và tên của bạn; quên mật khẩu thì lấy lại bằng mã gửi về email.
- Bản web: đăng nhập cùng tài khoản để nghe trên trình duyệt, kéo thả nhạc từ máy tính vào là bài hiện trên điện thoại.

Trong repo này không có file nhạc nào. Nhạc của mỗi tài khoản chỉ tài khoản đó mở được.

## Dành cho người sửa code

App viết bằng Expo (React Native và TypeScript), nằm trong thư mục `nghe-nhac`. Cần Node.js 24.

```
cd nghe-nhac
npm install
npx expo start
```

| Việc | Cách làm |
|---|---|
| Kiểm tra | `npx jest`, `npx tsc --noEmit`, `npx expo lint` |
| Ra bản mới | Tăng `version` và `android.versionCode` trong `nghe-nhac/app.json`, commit, rồi đẩy một tag như `v1.0.1`. GitHub tự dựng hai file cài và đưa lên trang Releases |
| Dùng kho online khác | Tạo kho theo [hướng dẫn Supabase](docs/plans/huong-dan-supabase.md), rồi thay hai giá trị trong `nghe-nhac/.env` |

Thiết kế và kế hoạch nằm trong [docs/plans](docs/plans). File `nghe-nhac/LICENSE` là giấy phép của bộ khung Expo mà app dùng làm điểm bắt đầu.
