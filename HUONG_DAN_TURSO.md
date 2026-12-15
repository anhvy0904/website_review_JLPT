# Bật tài khoản cho website JLPT N3 trên Vercel

## 1. Chuẩn bị cơ sở dữ liệu Turso

Tạo một cơ sở dữ liệu **libSQL** dành riêng cho website trong [Turso](https://turso.tech/). Chọn vùng gần máy chủ Vercel. Lấy URL dạng `libsql://…` và tạo **token của cơ sở dữ liệu** có quyền đọc, ghi và tạo bảng. Không dùng token quản lý tổ chức.

Nếu đã cài và đăng nhập Turso CLI, có thể dùng các lệnh sau với tên cơ sở dữ liệu riêng. Bỏ qua lệnh tạo nếu đã có cơ sở dữ liệu.

```sh
turso db create jlpt-n3
turso db show jlpt-n3
turso db tokens create jlpt-n3
```

Sao chép trường URL từ lệnh thứ hai và lưu kết quả lệnh cuối ở nơi an toàn. Xem tài liệu [tạo cơ sở dữ liệu](https://docs.turso.tech/cli/db/create), [xem thông tin](https://docs.turso.tech/cli/db/show) và [cấp token](https://docs.turso.tech/cli/db/tokens/create).

## 2. Nối Vercel với Turso

1. Vào [Vercel Dashboard](https://vercel.com/dashboard) và chọn dự án đang phục vụ tên miền của bạn. Kho mã này có hai dự án liên kết là `websitejlpt` và `websitereviewjlpt`. Cấu hình riêng cho từng dự án cần bật tài khoản. Chỉ dùng chung cơ sở dữ liệu nếu cả hai phải dùng cùng danh sách học viên.
2. Mở **Settings → Environment Variables**, chọn **Production**, thêm hai mục trong bảng. Khi dùng **Preview**, nên dùng cơ sở dữ liệu thử riêng.
3. Lưu biến. Vào **Deployments**, chọn bản mới nhất của `main` rồi **Redeploy**. [Vercel áp dụng biến mới cho lần triển khai tiếp theo](https://vercel.com/docs/environment-variables/managing-environment-variables).
4. Sau khi triển khai thành công, mở `/register` và tạo tài khoản. Ứng dụng tự khởi tạo ba bảng `learners`, `learner_sessions`, `account_limits` khi kết nối lần đầu. Không cần chạy tệp SQL của Supabase.

| Tên biến | Giá trị |
| --- | --- |
| `TURSO_DATABASE_URL` | URL đầy đủ của cơ sở dữ liệu, bao gồm `libsql://` |
| `TURSO_AUTH_TOKEN` | Token của chính cơ sở dữ liệu đó |

Để cả hai biến ở phía máy chủ. Không thêm tiền tố `NEXT_PUBLIC_`, không ghi token vào Git, không gửi token trong tin nhắn. Nếu thay token, cập nhật các môi trường dùng nó và triển khai lại trước khi thu hồi token cũ.

## 3. Kiểm tra bằng hai tài khoản

1. Chọn **Đăng ký**, nhập tên, email và mật khẩu từ 10 đến 128 ký tự. Nhập lại mật khẩu rồi nhấn **Tạo tài khoản**. Trang **Hồ sơ của tôi** sẽ mở.
2. Đổi tên, viết mục tiêu, nhấn **Lưu thay đổi** và tải lại trang. Trên trang chủ mở **Điều chỉnh mục tiêu**, đặt 37 phút/ngày và lưu.
3. Nhấn tên ở cuối thanh bên hoặc ảnh đại diện trên điện thoại, chọn **Đăng xuất**. Mở `/profile` để kiểm tra chuyển về đăng nhập.
4. Tạo tài khoản B. Kiểm tra tên, email, mục tiêu cá nhân và mục tiêu mỗi ngày của B. Tài khoản mới bắt đầu với 15 phút/ngày.
5. Đăng xuất rồi đăng nhập lại vào A trên cùng trình duyệt. Kiểm tra thông tin đã sửa và mục tiêu 37 phút. Đăng nhập A trên thiết bị khác để kiểm tra hồ sơ máy chủ.

## Dữ liệu và giới hạn

- Hồ sơ trên máy chủ gồm email, tên, mục tiêu cá nhân và ngày tham gia. Mật khẩu được băm bằng scrypt với salt riêng. Cookie HttpOnly chứa mã phiên ngẫu nhiên, máy chủ lưu bản băm. Phiên có hạn 14 ngày. Đăng xuất thu hồi phiên hiện tại.
- Bài làm, thẻ, lịch sử, mục tiêu theo ngày và tiến độ từng bài được tách theo ID trong localStorage của mỗi trình duyệt. Chúng chưa đồng bộ giữa thiết bị. Dữ liệu cũ thuộc chế độ khách. Việc tách khóa giúp tránh lẫn dữ liệu trong ứng dụng, người có quyền truy cập bộ nhớ trình duyệt vẫn có thể đọc dữ liệu cục bộ. Trên máy dùng chung, nên dùng hồ sơ trình duyệt riêng.
- Email dùng để đăng nhập. Phiên bản này chưa gửi thư xác minh hoặc khôi phục mật khẩu. Tài khoản học viên không cấp quyền quản trị. Đặt `ADMIN_SECRET` riêng trên Vercel để thay giá trị mẫu của phần quản trị.
- Trên máy cá nhân, khi bỏ cả hai biến, `npm run dev` dùng SQLite tại `.jlpt-data/accounts.db` đã được loại khỏi Git. Tài khoản thử cục bộ không tự chuyển lên Turso. Muốn chạy thử với Turso, đặt hai biến của cơ sở dữ liệu thử vào `.env.local` rồi khởi động lại.
- Trên Vercel, thiếu biến sẽ vô hiệu hóa biểu mẫu tài khoản và giữ chế độ khách. Nếu có biến nhưng đăng ký thất bại, kiểm tra URL, quyền token, thời hạn và môi trường vừa triển khai. Nếu thử quá nhiều lần, đợi một phút trước khi thử lại.
