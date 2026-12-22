# Ghi chú thử nghiệm M0 (Task 0.3)

- **Ngày:** 21/12/2026
- **Thiết bị:** iPhone chạy Expo Go (Expo SDK 58), kết nối với máy tính Windows qua Wi-Fi
- **Màn hình thử:** `nghe-nhac/src/app/spike.tsx`, đã xóa sau khi ghi kết quả

## Kết quả

| Câu hỏi | Kết quả |
|---|---|
| Playlist phát được file trong máy (chọn từ app Tệp) không? | **Có** |
| Bấm bài sau/bài trước, sự kiện đổi bài (`trackChanged`) có chạy không? | **Có**, nhật ký hiện "Đổi bài" |
| Playlist có hàm cho màn hình khóa không? | **Có** trong API: `setActiveForLockScreen(active, metadata, { showNextTrack, showPreviousTrack })` và `updateLockScreenMetadata` |
| Đổi âm lượng khi đang phát có ăn ngay không? | **Có**, chọn 30% là nhỏ đi ngay, nên dùng được cho hẹn giờ ngủ (nhỏ dần) |
| Trong Expo Go, khóa màn hình hoặc vuốt về màn hình chính thì nhạc còn phát không? | **Không**, nhạc tắt ngay, kể cả khi đã bật điều khiển màn hình khóa |

## Kết luận

- Chọn **cách 1**: lõi của `PlayerEngine` là playlist của `expo-audio`. Tạo playlist bằng `createAudioPlaylist()` trong module riêng, không dùng hook trong component; như vậy đổi `volume` và `loop` không vướng luật lint của React.
- Expo Go **không phát nhạc nền**, đúng với rủi ro đã ghi trong thiết kế. Phát nền, nút trên màn hình khóa và hẹn giờ khi khóa máy chỉ kiểm được trên **bản cài thật** (mốc M2). Khi thử các mốc khác trên Expo Go, cứ để màn hình iPhone sáng.
- Chưa kiểm: hết bài có tự sang bài sau không. Sẽ kiểm ở M1 khi có bộ phát thật.

## Lưu ý khi chạy Expo Go

- Expo Go bản mới yêu cầu cả Expo Go trên iPhone **và** Expo CLI trên máy tính đều đăng nhập **cùng một tài khoản**. Trên máy tính chạy `npx expo login`, lệnh này mở trang đăng nhập trên trình duyệt.
- Nếu máy tính đổi địa chỉ IP trong mạng Wi-Fi, mã QR cũ sẽ trỏ sai và Expo Go báo "The request timed out". Chạy lại `npx expo start` để có mã QR mới.
- **Wi-Fi không cho iPhone gặp máy tính** (hay gặp ở Wi-Fi công ty, cửa hàng): Expo Go báo "The request timed out" dù mã QR đúng địa chỉ. Chạy `npx expo start --tunnel` để kết nối qua Internet, mạng nào cũng được, kể cả 4G. Bản Expo này có sẵn tunnel, chỉ cần đã đăng nhập bằng `npx expo login`.
- Đóng tab Terminal đang chạy `npx expo start` là Expo dừng.
- Windows xếp mạng Wi-Fi đang dùng là "Public". Tường lửa đã cho phép Node.js trên loại mạng này nên không cần đổi gì.
