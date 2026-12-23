# Cài LSR MUSIC lên điện thoại

Bản mới nhất luôn ở trang này: https://github.com/Minhquanlee/nghe-nhac/releases/latest

Chỉ tải app từ trang trên. Bản cập nhật cài đè lên bản cũ, nhạc, album và lời vẫn còn.

## Android

Làm ngay trên điện thoại, khoảng 2 phút. Cần Android 7 trở lên.

1. Mở https://github.com/Minhquanlee/nghe-nhac/releases/latest, bấm **LSR-MUSIC.apk** để tải. Nếu trình duyệt báo file có thể gây hại thì chọn **Vẫn tải xuống**: máy báo vậy với mọi app không lấy từ CH Play.
2. Tải xong, bấm **Mở** ở thông báo của trình duyệt. Thông báo đã tắt thì trong Chrome bấm **⋮ → Tệp đã tải xuống → LSR-MUSIC.apk**.
3. Lần đầu, máy nói chưa được phép cài app từ nguồn này: bấm **Cài đặt**, bật **Cho phép từ nguồn này**. Nếu máy không tự hỏi tiếp thì bấm quay lại.
4. Máy hỏi có muốn cài ứng dụng này không: bấm **Cài đặt**.
5. Nếu Google Play Protect khuyên quét ứng dụng: bấm **Quét ứng dụng** (Scan app), chờ khoảng nửa phút, máy báo app an toàn thì bấm **Cài đặt** (Install).
6. Bấm **Mở**.

**Máy Samsung báo bị chặn?** Samsung đời mới bật sẵn mục chặn mọi app không lấy từ CH Play hay Galaxy Store. Mở **Cài đặt → Bảo mật và riêng tư → Tự động chặn** (Auto Blocker), tắt đi, làm lại từ bước 2, cài xong thì bật lại. Khi cập nhật app cũng làm như vậy. Hướng dẫn của Samsung: https://www.samsung.com/vn/support/mobile-devices/protect-your-galaxy-device-with-the-new-auto-blocker-feature/

**Nhạc bị tắt khi khóa máy lâu?** App vẫn phát khi bạn ra màn hình chính hoặc khóa máy. Nhưng vài hãng (Xiaomi, Oppo, Vivo, Realme, Samsung…) hay tự tắt app chạy nền để tiết kiệm pin. Khi đó mở **Cài đặt → Ứng dụng → LSR MUSIC → Pin** (có máy ghi **Mức sử dụng pin của ứng dụng → Cho phép sử dụng ở chế độ nền**) và chọn **Không hạn chế**.

**Từ năm 2027** Google siết dần việc cài app không qua CH Play. Khi quy định tới Việt Nam, cách cài ở trên sẽ thêm vài bước. App đã cài thì vẫn dùng bình thường. Chi tiết: https://developer.android.com/developer-verification

## iPhone

Cần một máy tính Windows, cáp nối iPhone và một Apple ID. Lần đầu mất khoảng 15 phút. Cần iOS 16.4 trở lên.

### Chuẩn bị máy tính (một lần)

1. Cài **iTunes** và **iCloud** tải từ trang của Apple, không dùng bản trong Microsoft Store:
   - iTunes: https://www.apple.com/itunes/download/win64
   - iCloud: https://updates.cdn-apple.com/2020/windows/001-39935-20200911-1A70AA56-F448-11EA-8CC0-99D41950005E/iCloudSetup.exe
2. Cài **Sideloadly**: https://sideloadly.io/SideloadlySetup64.exe. Nếu tải từ trang chủ https://sideloadly.io thì nhìn kỹ tên file, vì trang đó có cả nút tải iTunes và iCloud.

### Cài app

1. Trên máy tính, mở https://github.com/Minhquanlee/nghe-nhac/releases/latest và tải **LSR-MUSIC.ipa**.
2. Cắm iPhone vào máy tính, mở khóa iPhone, bấm **Tin cậy** nếu máy hỏi.
3. Mở Sideloadly, kéo file **LSR-MUSIC.ipa** vào, nhập Apple ID của bạn, bấm **Start**. Mật khẩu và mã xác minh bạn tự gõ vào Sideloadly, đừng gửi cho ai. Nếu ngại, hãy tạo một Apple ID phụ chỉ để cài app.
4. Trên iPhone, mở **Cài đặt → Cài đặt chung → VPN & Quản lý thiết bị** (Settings → General → VPN & Device Management), bấm vào Apple ID của bạn, bấm **Tin cậy** (Trust).
5. Mở **Cài đặt → Quyền riêng tư & Bảo mật**, kéo xuống cuối, bật **Chế độ nhà phát triển** (Settings → Privacy & Security → Developer Mode). iPhone khởi động lại; mở khóa rồi bấm **Bật** (Turn On).
6. Mở **LSR MUSIC**.

### Nghe nhạc khi rời app

Vuốt ra màn hình chính, mở app khác hoặc khóa máy thì nhạc vẫn phát. Bài đang phát hiện trên màn hình khóa, và trên Dynamic Island nếu iPhone có. Đừng vuốt app lên để đóng trong danh sách đa nhiệm, vì iPhone sẽ dừng luôn nhạc của app đó.

### Gia hạn mỗi 7 ngày

Với Apple ID miễn phí, Apple chỉ cho app tự cài chạy 7 ngày. Hết hạn thì app không mở được, nhưng nhạc vẫn còn.

- Cắm iPhone, làm lại bước 3 với **đúng Apple ID cũ**. App được cài đè, nhạc và album giữ nguyên.
- Đỡ phải nhớ: để nguyên mục tự gia hạn (automatic refresh) của Sideloadly, mục này bật sẵn. Khi app sắp hết hạn, máy tính đang bật và thấy iPhone thì Sideloadly tự gia hạn. Cắm iPhone vào máy tính để sạc cũng được tính.
- Muốn khỏi cắm cáp: cắm iPhone, mở iTunes, bấm hình chiếc điện thoại nhỏ cạnh chữ **Music**, ở trang **Summary** kéo xuống **Options**, tích **Sync with this iPhone over Wi-Fi**, bấm **Apply**. Từ đó máy tính thấy iPhone khi hai máy chung Wi-Fi và iPhone đang sáng màn hình. Wi-Fi ở công ty, cửa hàng có thể không cho các máy thấy nhau.
- **Đừng xóa app khi hết hạn**, vì xóa app là xóa luôn nhạc trong máy. Nhạc đã gửi lên kho online thì đăng nhập lại vẫn còn.

## Thêm nhạc

- **Từ máy tính, tiện nhất khi có nhiều bài:** mở https://lsr-music.expo.app, đăng nhập, rồi kéo thả file hoặc cả thư mục nhạc vào trang. Chờ trang báo gửi xong là bài hiện trong app, trên mọi điện thoại đăng nhập cùng tài khoản.
- **Cả hai máy:** bấm **Thêm nhạc** trong app rồi chọn file MP3 hoặc M4A. Chọn được nhiều file một lúc.
- **Android, không thấy file nhạc:** bấm **☰** ở góc trên bên trái, chọn **Âm thanh** hoặc **Tệp đã tải xuống**. Muốn chọn nhiều bài thì nhấn giữ bài đầu, chạm các bài khác, rồi bấm **Chọn**.
- **iPhone, chép từ máy tính bằng 3uTools:** mở phần quản lý file của app LSR MUSIC, chép nhạc vào thư mục **Nhac moi**, rồi mở app. App tự thêm vào thư viện.

## Dùng chung nhạc trên nhiều máy

1. Trong app, bấm **Đăng nhập** ở góc trên, chọn **Đăng ký**, nhập tên, email và mật khẩu bạn tự đặt. Hãy dùng email thật: nếu quên mật khẩu, bấm **Quên mật khẩu?** là app gửi mã số về email đó để đặt mật khẩu mới.
2. App tự gửi nhạc lên kho online khi có Wi-Fi.
3. Trên máy khác, cài app rồi đăng nhập đúng tài khoản đó. Bấm vào bài để nghe online, bấm nút tải về để nghe khi không có mạng.
4. Muốn đổi ảnh đại diện, tên hoặc số điện thoại: bấm vào tên của bạn ở góc trên, rồi bấm **Sửa hồ sơ**. Đổi ở một máy thì các máy khác thấy theo.

Kho online miễn phí chứa khoảng 200 bài. Giới hạn chi tiết: [huong-dan-supabase.md](plans/huong-dan-supabase.md).

**iCloud gần đầy?** iPhone tính cả nhạc trong app vào bản sao lưu iCloud. Mở **Cài đặt → tên của bạn → iCloud → Quản lý dung lượng tài khoản → Các bản sao lưu**, chọn iPhone này rồi tắt **LSR MUSIC**. Hướng dẫn của Apple: https://support.apple.com/vi-vn/108922

## Nghe trên web

Mở https://lsr-music.expo.app trên máy tính, đăng nhập bằng tài khoản bạn dùng trong app. Bài hát, album, lời và bài yêu thích đều có sẵn; sửa ở web thì app cũng đổi theo.

- **Phím tắt:** phím cách để phát hoặc dừng, mũi tên trái và phải để tua 10 giây. Phím nhạc trên bàn phím cũng dùng được.
- **Trên điện thoại nên dùng app.** Trình duyệt điện thoại có thể ngắt nhạc khi khóa máy.
- **Máy tính dùng chung:** nghe xong nhớ bấm tên tài khoản ở góc dưới bên trái rồi **Đăng xuất**. Trang sẽ không để lại gì trên máy đó.
