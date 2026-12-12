# Cải tiến trải nghiệm học tập — 12/12/2026

## Các vấn đề đã xác định

- Menu đặt chuyên đề, phương pháp học và thống kê ngang hàng; trang chủ thiên về giới thiệu.
- Màn tượng hình – tượng thanh lặp nhiều nhóm điều hướng và khóa bài theo hoàn thành trước đó.
- Flashcard, trắc nghiệm và đáp án nhập chủ yếu nằm trong state của component, mất khi đổi màn.
- Tiến độ xem bài chưa được phân biệt rõ với kết quả kiểm tra kiến thức.
- Thống kê cũ tập trung vào đề thi và ngữ pháp; Tango, luyện dịch và tượng thanh lưu riêng.
- Tango có đoạn tự xóa bộ tùy chỉnh ít từ. Đoạn này đã được bỏ.
- Worksheet dịch có thể ghi đè dữ liệu không đọc được. Bản mới ngừng ghi nếu đọc lỗi.

## Điều hướng và các màn đã sửa

| Nhóm chính | Đường dẫn | Nội dung |
| --- | --- | --- |
| Trang chủ | `/` | Tiếp tục học, ôn hôm nay, hoạt động hôm nay, khám phá |
| Học bài | `/learn` | Từ vựng; ngữ pháp và chuyên đề; kỹ năng |
| Luyện đề | `/exams` | Giữ quy trình làm đề, chấm điểm và kết quả |
| Ôn tập | `/review` | Tổng hợp nội dung cần ôn và truy cập bộ flashcard cá nhân |
| Tiến độ | `/dashboard` | Hoạt động nhiều chuyên đề; báo cáo cũ trong mục mở rộng |

Không xóa hoặc đổi URL cũ. `/flashcards` vẫn là trang quản lý và ôn bộ cá nhân. Thanh dưới trên mobile có năm mục và chừa khoảng trống cùng safe area. Header/footer, mascot và trang chủ được thu gọn; thêm focus bàn phím, skip link, reduced motion và các kiểu nút dùng chung.

Tượng hình – tượng thanh gồm danh sách bài → trang bài → hoạt động. Có luồng gợi ý danh sách → flashcard → kiểm tra → ôn phần yếu, đồng thời cho phép bỏ qua bước, chọn hoạt động trực tiếp và học bài tiếp theo. Bài được đề xuất là bài đầu tiên chưa đạt trạng thái Đã nắm.

Tango, dịch, bài quiz ngữ pháp và luyện đề được nối với tiến độ chung. Flashcard cá nhân giữ thuật toán SM-2 và lịch đến hạn cũ, đồng thời ghi nhận lượt ôn mới.

## File và component

Tạo mới:

- `lib/study.ts`: kiểu dữ liệu, kiểm tra cấu trúc, lưu tiến độ, trạng thái bài và lịch ôn.
- `lib/learningCatalog.ts`: danh mục kiến thức và mục tiêu.
- `components/useStudy.ts`: đọc tiến độ, lưu snapshot, ghi phiên và thời gian hoạt động.
- `components/StudyOverview.tsx`: dashboard trang chủ, ôn tập và tiến độ; đọc các nguồn lịch sử.
- `components/StudyStorageNotice.tsx`: thông báo lỗi lưu trữ chung.
- `tests/study.test.mjs`: kiểm thử logic tiến độ và bảo toàn dữ liệu.

Chỉnh sửa:

- `app/page.tsx`, `app/learn/page.tsx`, `app/review/page.tsx`, `app/dashboard/page.tsx`.
- `app/layout.tsx`, `app/globals.css`, `app/guide/page.tsx`.
- `components/Navbar.tsx`, `components/Footer.tsx`.
- `components/OnomatopoeiaStudy.tsx`, `OnomatopoeiaList.tsx`, `OnomatopoeiaFlashcards.tsx`, `OnomatopoeiaPractice.tsx`.
- `components/TangoPractice.tsx`, `TranslationPractice.tsx`, `LearningQuizPlayer.tsx`.
- `app/practice/[examId]/page.tsx`, `app/flashcards/page.tsx`.

Không thêm thư viện, đổi framework hoặc thay dữ liệu sách/đề thi.

## Lưu phiên học

`jlptn3:v2:study` lưu danh mục phiên, kết quả theo nội dung, bằng chứng kiểm tra bài và hoạt động theo ngày. Mỗi phiên có chuyên đề, bài, chế độ, vị trí, tổng số, URL tiếp tục, thời điểm cập nhật và trạng thái kết thúc.

Snapshot tượng thanh lưu riêng theo bài/chế độ: thứ tự hàng đợi, vị trí, trạng thái lật, đáp án nhập, kết quả, từ chưa nhớ và trạng thái hoàn thành. Danh sách giữ bộ lọc, từ khóa, furigana và cách hiện nghĩa. Phiên ôn phần yếu tách khỏi phiên học toàn bài. Hàng đợi ôn đang dở giữ nguyên khi kết quả từng từ thay đổi.

Tango lưu ID hàng đợi, vị trí, đáp án và kết quả theo chapter/unit/mode. Khi khôi phục, ID được đối chiếu với bộ từ hiện tại. Dịch tiếp tục dùng worksheet theo bài/hướng dịch và URL câu đang sửa. Quiz ngữ pháp lưu vị trí, lựa chọn, điểm và trạng thái trả lời. Luyện đề dùng attempt hiện có, bổ sung thông tin vào danh mục tiếp tục học. Flashcard cá nhân lưu ID thẻ, thư mục, bộ lọc, từ khóa, kiểu xem và mặt thẻ; ID không còn trong bộ lọc sẽ quay về thẻ đầu còn phù hợp.

Không ghi snapshot trước khi đọc phiên cũ. Snapshot không tương thích được giữ nguyên và hiển thị lỗi; không tự xóa để bắt đầu lại. Dữ liệu chung sai cấu trúc/khác phiên bản cũng không bị ghi đè. Lỗi quota được thông báo. Chưa có đồng bộ tài khoản; mọi dữ liệu này thuộc trình duyệt hiện tại.

## Trạng thái và mức độ nắm bài

- Chưa học: chưa có phiên hoặc bằng chứng học.
- Đang học: có phiên học.
- Đã học: đã học qua nội dung hoặc hoàn thành theo dữ liệu cũ.
- Cần ôn: kiểm tra dưới ngưỡng, hoặc có kết quả sai mới hơn bằng chứng kiểm tra gần nhất.
- Đã nắm: kiểm tra bao phủ toàn bộ từ trong bài và chính xác ít nhất `MASTERY_THRESHOLD` (mặc định 0,8, khai báo một nơi).

Độ bao phủ tính theo ID từ duy nhất, không theo số lần trả lời. Kiểm tra một vài từ hoặc làm lại riêng câu sai không được thay thế kết quả kiểm tra toàn bài. Điểm đạt 80% vẫn giữ các từ sai trong ôn tập. Lật thẻ hoặc tự đánh giá nhớ chỉ hỗ trợ chọn nội dung ôn, không tạo bằng chứng Đã nắm.

Quy tắc kiểm tra bao phủ hiện áp dụng cho bài tượng thanh. Không gán giả bằng chứng tương đương cho Tango hoặc luyện dịch; các chức năng đó giữ quy tắc đánh giá hiện có. Đây là chỉ báo học tập hiện thời, không chứng nhận khả năng nhớ lâu dài.

Kết quả gần nhất của một nội dung thay thế kết quả trước trong danh sách chung, không tạo bản ghi trùng. Sai/chưa nhớ được ôn ngay; trả lời đúng được giãn lịch. Flashcard cá nhân giữ ngày hẹn từ SM-2 cũ. Thời gian mới chỉ tính khi trang đang hiển thị và có tương tác trong vòng 60 giây; số phút là ước lượng thời gian hoạt động, không đo được sự chú ý thực tế.

## Dữ liệu cũ

Các khóa v1 của attempts, flashcards, learning progress, Tango và worksheet dịch được giữ. Không chạy migration xóa hoặc nhân bản toàn bộ lịch sử. Dashboard đọc kết hợp dữ liệu cũ, dùng ID ổn định để hợp nhất với dữ liệu mới. Các nguồn được đọc gồm câu sai từ đề, câu ngữ pháp đã lưu, flashcard đến hạn, mục Tango sai và câu dịch có điểm thấp.

Hoàn thành bài tượng thanh cũ chỉ được coi là Đã học. Báo cáo chi tiết cũ vẫn truy cập được ở Tiến độ. Không suy đoán thời gian hoặc hoạt động theo ngày từ lịch sử không có thông tin đó.

## Kiểm tra và giới hạn nghiệm thu

- `npm test`: 114/114 qua, gồm 11 test mới của tiến độ chung.
- `npx tsc --noEmit`: qua.
- `npm run build`: qua, gồm xác thực/chỉ mục 9 bộ đề và production build. Các thay đổi ngày do script sinh ra đã hoàn lại vì không sửa nội dung đề.
- `npm run lint`: chưa chạy được lint; dự án chưa cấu hình/cài ESLint, Next hiển thị câu hỏi thiết lập rồi thoát. Không coi đây là lint đạt.
- `git diff --check`: qua.
- Sau các chỉnh sửa cuối, `npx next build` chạy lại thành công và sinh đủ 25 trang tĩnh. Build cảnh báo không tải được Google Fonts để tối ưu; CSS vẫn có font hệ thống dự phòng.
- Server production trên cổng 3107 báo Ready. Kiểm tra HTTP cục bộ bị `ETIMEDOUT` cả trong và ngoài sandbox; không tính các trang là đã qua smoke test HTTP.

Các test mới kiểm tra người mới không có thống kê giả, hoàn thành cũ không thành mastery, điểm 40%/80%, độ bao phủ và ID lặp, không thay kết quả toàn bài bằng lượt ôn ngắn, hàng đợi nội dung cần ôn không nhân đôi, phiên nhiều chế độ, khóa cũ không đổi, dữ liệu hỏng/khác phiên bản, quota và ngày hẹn SM-2.

Công cụ trình duyệt báo “Local browser access is unavailable for this chat”. Vì vậy chưa xác nhận trực quan desktop/tablet/mobile, horizontal overflow, thao tác IME/âm thanh, hoặc ca bấm thực tế thẻ 8 → danh sách → thẻ 8. Kiểm tra logic lưu trữ không thay thế các ca E2E này. Cần thực hiện chúng trong trình duyệt trước khi coi phần giao diện được nghiệm thu đầy đủ.

Hạn chế còn lại: chưa có đồng bộ đa thiết bị; không có lịch sử thời gian cũ đáng tin cậy; audio phụ thuộc tệp/giọng Nhật của thiết bị; chấm dịch vẫn phụ thuộc API hiện có. Một số màn chuyên đề cũ giữ bố cục riêng để bảo toàn chức năng. Các kết quả kiểm tra trong báo cáo thuộc bản local; việc cập nhật mã nguồn lên GitHub không xác nhận bản triển khai production đã hoạt động.
