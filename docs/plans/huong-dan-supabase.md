# Hướng dẫn tạo kho nhạc online (Supabase)

**Kho của LSR MUSIC đã tạo xong ngày 22/12/2026.** Phần gửi mã quên mật khẩu cũng đã cài và thử gửi thư thật. Bạn chỉ còn một việc: [tắt đăng ký mới](#sau-khi-bạn-đã-đăng-ký-tài-khoản-trong-app) khi không cần thêm tài khoản nào nữa. Bước 1 đến 4 dành cho lúc cần tạo một kho khác: làm một lần, khoảng 5–10 phút, trên máy tính. Gói miễn phí, không cần thẻ ngân hàng.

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

## Gửi mã quên mật khẩu

Trong app, bấm **Đăng nhập → Quên mật khẩu?**, nhập email, app gửi một mã số về email đó để đặt mật khẩu mới. Muốn thư gửi được, kho cần một hộp thư để gửi đi. Dùng Gmail của bạn là miễn phí, làm một lần, khoảng 5 phút trên máy tính.

**1. Tạo mật khẩu ứng dụng trong Gmail**

Đây là mật khẩu riêng chỉ để gửi thư, không phải mật khẩu Gmail của bạn. Tài khoản Google phải bật Xác minh 2 bước trước.

1. Mở https://myaccount.google.com/apppasswords
2. Đặt tên `LSR MUSIC`, bấm **Tạo**, rồi chép 16 chữ hiện ra. Đừng gửi 16 chữ này cho ai.

**2. Điền vào Supabase**

1. Mở https://supabase.com/dashboard/project/_/auth/smtp và bật **Enable custom SMTP**.
2. Điền:
   - **Sender email:** địa chỉ Gmail của bạn
   - **Sender name:** `LSR MUSIC`
   - **Host:** `smtp.gmail.com`
   - **Port:** `465`
   - **Username:** địa chỉ Gmail của bạn
   - **Password:** 16 chữ vừa chép, bỏ khoảng trắng
3. Bấm **Save**.

**3. Đổi mẫu thư để có mã số**

1. Mở https://supabase.com/dashboard/project/_/auth/templates và chọn **Reset password**.
2. **Subject:** `Mã đặt mật khẩu mới LSR MUSIC`
3. **Body:** dán toàn bộ file `supabase/thu-quen-mat-khau.html`, rồi bấm **Save changes**.

Đổi mật khẩu Gmail thì Google hủy luôn mật khẩu ứng dụng. Khi đó tạo mật khẩu ứng dụng mới và dán lại ở bước 2, nếu không app sẽ không gửi được mã.

Phải làm bước 2 trước, vì gói miễn phí không cho đổi mẫu thư khi chưa có hộp thư riêng.

**Không gửi mã qua tin nhắn SMS**, vì dịch vụ nhắn tin nào cũng tính tiền từng tin.

Nguồn: [Supabase, gửi thư](https://supabase.com/docs/guides/auth/auth-smtp), [Supabase, mẫu thư](https://supabase.com/docs/guides/auth/auth-email-templates), [Google, mật khẩu ứng dụng](https://support.google.com/accounts/answer/185833?hl=vi).
