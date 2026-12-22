# Cài LSR MUSIC lên điện thoại

Bản mới nhất luôn ở trang này: https://github.com/Minhquanlee/nghe-nhac/releases/latest

Chỉ tải app từ trang trên. Bản cập nhật cài đè lên bản cũ, nhạc, album và lời vẫn còn.

## Android

Làm ngay trên điện thoại, khoảng 2 phút. Cần Android 7 trở lên.

1. Mở https://github.com/Minhquanlee/nghe-nhac/releases/latest, bấm **LSR-MUSIC.apk** để tải. Nếu trình duyệt báo file có thể gây hại thì chọn **Vẫn tải xuống**: máy báo vậy với mọi app không lấy từ CH Play.
2. Mở file vừa tải.
3. Máy hỏi quyền cài app từ nguồn này: bấm **Cài đặt**, bật **Cho phép từ nguồn này**, rồi quay lại.
4. Bấm **Cài đặt**, xong thì bấm **Mở**.

**Nhạc bị tắt khi khóa máy lâu?** App vẫn phát khi bạn ra màn hình chính hoặc khóa máy. Nhưng vài hãng (Xiaomi, Oppo, Vivo, Realme, Samsung…) hay tự tắt app chạy nền để tiết kiệm pin. Khi đó mở **Cài đặt → Ứng dụng → LSR MUSIC → Pin** và chọn **Không hạn chế**.

**Từ năm 2027** Google siết dần việc cài app không qua CH Play. Khi quy định tới Việt Nam, cách cài ở trên sẽ thêm vài bước. App đã cài thì vẫn dùng bình thường. Chi tiết: https://developer.android.com/developer-verification

## iPhone

Cần một máy tính Windows, cáp nối iPhone và một Apple ID. Lần đầu mất khoảng 15 phút. Cần iOS 16.4 trở lên.

### Chuẩn bị máy tính (một lần)

1. Cài **iTunes** và **iCloud** tải từ trang của Apple, không dùng bản trong Microsoft Store:
   - iTunes: https://www.apple.com/itunes/download/win64
   - iCloud: https://updates.cdn-apple.com/2020/windows/001-39935-20200911-1A70AA56-F448-11EA-8CC0-99D41950005E/iCloudSetup.exe
2. Cài **Sideloadly** từ https://sideloadly.io

### Cài app

1. Trên máy tính, mở https://github.com/Minhquanlee/nghe-nhac/releases/latest và tải **LSR-MUSIC.ipa**.
2. Cắm iPhone vào máy tính, mở khóa iPhone, bấm **Tin cậy** nếu máy hỏi.
3. Mở Sideloadly, kéo file **LSR-MUSIC.ipa** vào, nhập Apple ID của bạn, bấm **Start**. Mật khẩu và mã xác minh bạn tự gõ vào Sideloadly, đừng gửi cho ai. Nếu ngại, hãy tạo một Apple ID phụ chỉ để cài app.
4. Trên iPhone, mở **Cài đặt → Cài đặt chung → VPN & Quản lý thiết bị**, bấm vào Apple ID của bạn, bấm **Tin cậy**.
5. Mở **Cài đặt → Quyền riêng tư & Bảo mật → Chế độ nhà phát triển**, bật lên. iPhone sẽ khởi động lại.
6. Mở **LSR MUSIC**.

### Gia hạn mỗi 7 ngày

Với Apple ID miễn phí, Apple chỉ cho app tự cài chạy 7 ngày. Hết hạn thì app không mở được, nhưng nhạc vẫn còn.

- Cắm iPhone, làm lại bước 3 với **đúng Apple ID cũ**. App được cài đè, nhạc và album giữ nguyên.
- Đỡ phải nhớ: lúc cài, bật mục **automatic refresh** trong Sideloadly. Sideloadly sẽ tự gia hạn khi máy tính đang bật và thấy iPhone qua cáp hoặc Wi-Fi.
- **Đừng xóa app khi hết hạn**, vì xóa app là xóa luôn nhạc trong máy. Nhạc đã gửi lên kho online thì đăng nhập lại vẫn còn.

## Thêm nhạc

- **Cả hai máy:** bấm **Thêm nhạc** trong app rồi chọn file MP3 hoặc M4A. Chọn được nhiều file một lúc.
- **iPhone, chép từ máy tính bằng 3uTools:** mở phần quản lý file của app LSR MUSIC, chép nhạc vào thư mục **Nhac moi**, rồi mở app. App tự thêm vào thư viện.

## Dùng chung nhạc trên nhiều máy

1. Trong app, bấm **Đăng nhập** ở góc trên, chọn **Đăng ký**, nhập email và mật khẩu bạn tự đặt. App chưa có nút quên mật khẩu nên hãy lưu mật khẩu lại.
2. App tự gửi nhạc lên kho online khi có Wi-Fi.
3. Trên máy khác, cài app rồi đăng nhập đúng tài khoản đó. Bấm vào bài để nghe online, bấm nút tải về để nghe khi không có mạng.

Kho online miễn phí chứa khoảng 200 bài. Giới hạn chi tiết: [huong-dan-supabase.md](plans/huong-dan-supabase.md).

**iCloud gần đầy?** iPhone tính cả nhạc trong app vào bản sao lưu iCloud. Mở **Cài đặt → tên của bạn → iCloud → Quản lý dung lượng tài khoản → Các bản sao lưu**, chọn iPhone này rồi tắt **LSR MUSIC**. Hướng dẫn của Apple: https://support.apple.com/vi-vn/108922
