# Dữ liệu học và lộ trình

## Giữ dữ liệu ngoài Git

Git chỉ theo dõi bốn tệp JSON cấu hình ở thư mục gốc là `package.json`, `package-lock.json`, `tsconfig.json` và `vercel.json`. Không dùng `git add -f` với dữ liệu. Trên bản sao mới, bật kiểm tra lịch sử trước khi đẩy bằng `git config core.hooksPath .githooks`. Nếu dự án đã có hook riêng, ghép bước kiểm tra vào hook hiện có.

`npm run data:restore` bổ sung tệp còn thiếu trong `public/data` từ bản triển khai Vercel đang hoạt động. Lệnh này chạy trước `npm run dev`, `npm run build` và `npm test`. Bản tại máy được giữ nguyên. Dữ liệu tải về phải khớp SHA-256 trong `scripts/content.sha256` sau khi chuẩn hóa JSON. Danh mục đề được tạo lại bởi `scripts/sync-exams.mjs`.

Dữ liệu học phục vụ trang công khai vẫn có thể đọc từ website. Không đặt mật khẩu, dữ liệu tài khoản, đề riêng tư hoặc tài liệu cần hạn chế truy cập vào thư mục này. Không đưa tệp nguồn Excel hoặc bản sao lưu lên Git.

## Khôi phục và cập nhật

Giữ bản sao riêng của thư mục dữ liệu. Nếu cả hai website không còn phục vụ dữ liệu, khôi phục từ bản sao cục bộ trước khi build. Có thể dùng biến `JLPT_CONTENT_ORIGIN` cho máy chủ thay thế có cấu trúc `/data/...`. Khi cập nhật học liệu, chuẩn bị nguồn ngoài Git, cập nhật giá trị kiểm tra tương ứng và chạy `node scripts/restore-content.mjs --verify-remote` trước khi triển khai. Không thay đổi số định danh cũ khi chỉnh nghĩa từ.

## Mở khóa

Ba lộ trình dùng chung giao diện và lưu tiến độ theo tài khoản trên trình duyệt. Mỗi bộ bắt đầu từ bài 1. Mở khóa khi hoàn thành toàn bộ trắc nghiệm và đúng ít nhất 80% số từ. Một từ có nhiều câu cần đúng tất cả các câu. Kiểm tra lại các từ sai sẽ cập nhật kết quả sau khi đã làm đủ bài. Một bài đã mở sẽ vẫn mở sau khi kiểm tra lại. Phần trăm khóa học tính theo bài đã đạt, phần trăm bài tính theo số từ đã luyện, phần trăm lượt luyện tính theo số câu hoặc thẻ đã xử lý.

Khóa bài là tính năng hướng dẫn học trên trình duyệt. Nó không giới hạn quyền đọc tệp nội dung trên máy chủ.
