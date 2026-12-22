# Hướng dẫn tạo kho nhạc online (Supabase)

**Kho của LSR MUSIC đã tạo xong ngày 22/12/2026.** Bạn chỉ còn một việc: [tắt đăng ký mới](#sau-khi-bạn-đã-đăng-ký-tài-khoản-trong-app) sau khi đã có tài khoản trong app. Bước 1 đến 4 dành cho lúc cần tạo một kho khác: làm một lần, khoảng 5–10 phút, trên máy tính. Gói miễn phí, không cần thẻ ngân hàng.

Có hai loại tài khoản khác nhau:

- **Tài khoản Supabase** (tạo ở bước 1): để bạn quản lý kho, chỉ dùng trên trang web.
- **Tài khoản nghe nhạc**: đăng ký ngay trong app sau khi làm xong hướng dẫn này. Đổi máy thì đăng nhập bằng tài khoản này.

Các đường dẫn có dấu `_` sẽ hỏi bạn chọn dự án, bạn chọn `nghe-nhac`.

## 1. Tạo tài khoản và dự án

1. Mở https://supabase.com/dashboard/sign-up và đăng ký bằng GitHub hoặc email.
2. Nếu trang hỏi tạo tổ chức (Organization) thì đặt tên tùy ý, chọn gói **Free**.
3. Mở https://supabase.com/dashboard/new/_ để tạo dự án:
   - **Project name:** `nghe-nhac`
   - **Database password:** bấm Generate rồi tự lưu lại. App không cần mật khẩu này, đừng gửi cho ai.
   - **Region:** `Southeast Asia (Singapore)`, gần Việt Nam nhất.
4. Bấm **Create new project** và đợi một, hai phút cho dự án sẵn sàng.

## 2. Tạo bảng dữ liệu

1. Mở https://supabase.com/dashboard/project/_/sql/new
2. Mở file `supabase/schema.sql` trong thư mục `D:\app nghe nhac`, chép toàn bộ rồi dán vào khung SQL.
3. Bấm **Run**. Hiện `Success. No rows returned` là được.

## 3. Tắt xác nhận email

Để đăng ký xong là dùng được ngay, không phải chờ email.

1. Mở https://supabase.com/dashboard/project/_/auth/providers
2. Bấm vào **Email**, tắt **Confirm email**, bấm **Save**.

## 4. Lấy hai thông tin cho app

1. Mở https://supabase.com/dashboard/project/_?showConnect=true
2. Chép:
   - **Project URL**, dạng `https://abcdxyz.supabase.co`
   - **Publishable key**, dạng `sb_publishable_...`

Ghi hai thông tin này vào file `nghe-nhac/.env`, rồi dựng lại app. Khóa publishable được phép công khai: nó chỉ mở được những gì tài khoản đang đăng nhập có quyền xem.

**Không bao giờ ghi vào đó hoặc gửi cho ai:** khóa bắt đầu bằng `sb_secret_`, khóa `service_role`, và mật khẩu database.

## Sau khi bạn đã đăng ký tài khoản trong app

Nên tắt đăng ký mới để người lạ không dùng ké kho của bạn, nhất là khi trang web https://lsr-music.expo.app ai cũng mở được: mở lại https://supabase.com/dashboard/project/_/auth/providers, tắt **Allow new users to sign up**, bấm **Save**. Khi nào cần thêm tài khoản thì bật lại.

## Cần biết về gói miễn phí

| Giới hạn | Nghĩa là |
|---|---|
| 1 GB file | Khoảng 200 bài, mỗi bài 5 MB |
| 5 GB lượt tải mỗi tháng | Khoảng 1.000 lượt nghe online hoặc tải về. Bài đã tải về máy thì nghe không tính |
| 50 MB mỗi file | Bài dài hơn mức này chỉ nằm trong máy |
| Tự tạm dừng sau 1 tuần không dùng | Vào https://supabase.com/dashboard, chọn dự án rồi bấm nút khôi phục. Nhạc không mất |

## Quên mật khẩu trong app

App chưa có nút quên mật khẩu, nên hãy lưu mật khẩu ở chỗ chắc chắn. Nếu lỡ quên, bạn vẫn đặt lại được từ trang quản trị Supabase vì bạn là chủ dự án. Khi đó hãy hỏi Claude cách làm, đừng tạo tài khoản mới.
