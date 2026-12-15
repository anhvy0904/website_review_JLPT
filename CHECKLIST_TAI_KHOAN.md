# Kiểm thử điều hướng và hồ sơ học viên

## Chuẩn bị

- [x] Đối chiếu giao diện Ankipan, vị trí tab và thao tác thu gọn.
- [x] Kiểm tra nhánh gốc và các nơi đang đọc, ghi tiến độ.
- [x] Dùng cơ sở dữ liệu thử riêng và giữ nguyên dữ liệu khách.

## Kiểm tra trước khi tạo nhánh

- [x] Máy tính mở được các tab bên trái, đánh dấu đúng mục và thu gọn được.
- [x] Điện thoại mở menu từ trái, đóng bằng phím Escape hoặc khi chọn trang, không tràn ngang.
- [x] Đăng ký hợp lệ mở hồ sơ, từ chối dữ liệu sai và email trùng.
- [x] Đăng nhập đúng, từ chối sai mật khẩu và duy trì phiên khi tải lại.
- [x] Sửa hồ sơ, đọc lại ở phiên mới và kiểm tra tài khoản thứ hai.
- [x] Khách không thể sửa hồ sơ. Phiên hết hạn hoặc đã đăng xuất không còn truy cập được.
- [x] Tiến độ khách, A và B độc lập, kể cả khi đổi tài khoản trong cùng trình duyệt.
- [x] Kiểm tra cấu hình thiếu biến trên Vercel, không ghi tài khoản vào ổ tạm.
- [x] Chạy bộ kiểm thử, TypeScript, build production và kiểm tra diff.

## Kết quả trên máy

- 126/126 kiểm thử đạt, gồm 8 kiểm thử về tài khoản và phân tách dữ liệu trong `tests/account.test.mjs`. Các kiểm thử dùng SQL thực trong bộ nhớ, giả lập kết nối HTTP của Turso.
- `npm run build`, `tsc --noEmit` và `git diff --check` đạt.
- Đã thử giao diện ở 320, 375, 1024 và 1280 px. Mục tiêu 37 phút của tài khoản A vẫn còn khi đăng nhập lại. Khách và B giữ 15 phút.

## GitHub và triển khai

Kiểm tra commit của nhánh `codex/sidebar-learner-profiles`, kết quả của hai dự án Vercel và SHA của `main` trước khi hợp nhất. Xem [lịch sử GitHub](https://github.com/anhvy0904/website_review_JLPT/commits/main/) để đối chiếu bản đã phát hành.

- [ ] Sau khi cấp URL và token, thực hiện lại quy trình hai tài khoản với Turso thật theo [hướng dẫn triển khai](HUONG_DAN_TURSO.md).
