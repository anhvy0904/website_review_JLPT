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

Lộ trình 41 bài tượng hình – tượng thanh được nhóm theo chương và có tìm kiếm. Khi quay lại, người học được ưu tiên bài dở, sau đó tới bài cần ôn và bài chưa học. Các hoạt động thiếu dữ liệu được ẩn. Các lượt dài có thể nghỉ sau 10 mục và giữ toàn bộ kết quả khi tiếp tục.

Trang chủ và Tiến độ cho phép đặt mục tiêu số phút, số mục và số ngày mỗi tuần. Lịch bắt đầu vào thứ Hai. Mỗi mục chỉ tính một lần trong ngày dù được học rồi ôn lại nhiều lần. Chuỗi ngày được giữ tới hết hôm nay nếu hôm qua đã có hoạt động. Các mục có ít nhất hai lần sai được tổng hợp trên trang Tiến độ.

Mở màn hình hoặc xem danh sách không đưa bài lên đầu hàng đợi. Tango lưu riêng lượt từ, câu ví dụ và ôn sai. Luyện dịch thu gọn chọn bài và mặc định ẩn gợi ý. Ngữ pháp chỉ ghi nhận hoàn thành sau khi người học đánh dấu hoặc kết thúc bài luyện phù hợp. Flashcard cá nhân giữ lịch SM-2. Kho đề mặc định hiện các đề đã xuất bản, có bộ lọc riêng cho bản nháp và đề Kanji.

## File và component

Tạo mới:

- `lib/study.ts`: kiểu dữ liệu, kiểm tra cấu trúc, lưu tiến độ, trạng thái bài và lịch ôn.
- `lib/learningCatalog.ts`: danh mục kiến thức và mục tiêu.
- `components/useStudy.ts`: đọc tiến độ, lưu snapshot, ghi phiên và thời gian hoạt động.
- `components/StudyOverview.tsx`: dashboard trang chủ, ôn tập và tiến độ; đọc các nguồn lịch sử.
- `components/LearningCards.tsx`, `components/StudyPlan.tsx` và `components/StudyBreak.tsx` hiển thị danh mục, mục tiêu và điểm nghỉ giữa bài.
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

Độ bao phủ tính theo ID từ duy nhất, không theo số lần trả lời. Kiểm tra một vài từ hoặc làm lại riêng câu sai không được thay thế kết quả kiểm tra toàn bài. Kết quả toàn bài và tỉ lệ số từ đạt được lưu riêng. Chỉ lượt trắc nghiệm kiểm tra lại đủ ngữ cảnh của từ mới cập nhật tỉ lệ, và điểm toàn bài ban đầu vẫn được giữ. Điểm đạt 80% vẫn giữ các từ sai trong ôn tập. Lật thẻ hoặc tự đánh giá nhớ chỉ hỗ trợ chọn nội dung ôn, không tạo bằng chứng Đã nắm.

Quy tắc kiểm tra bao phủ hiện áp dụng cho bài tượng thanh. Không gán giả bằng chứng tương đương cho Tango hoặc luyện dịch; các chức năng đó giữ quy tắc đánh giá hiện có. Đây là chỉ báo học tập hiện thời, không chứng nhận khả năng nhớ lâu dài.

Kết quả gần nhất của một nội dung thay thế kết quả trước trong danh sách chung, không tạo bản ghi trùng. Sai/chưa nhớ được ôn ngay; trả lời đúng được giãn lịch. Flashcard cá nhân giữ ngày hẹn từ SM-2 cũ. Thời gian mới chỉ tính khi trang đang hiển thị và có tương tác trong vòng 60 giây; số phút là ước lượng thời gian hoạt động, không đo được sự chú ý thực tế.

## Dữ liệu cũ

Các khóa v1 của attempts, flashcards, learning progress, Tango và worksheet dịch được giữ. Không chạy migration xóa hoặc nhân bản toàn bộ lịch sử. Dashboard đọc kết hợp dữ liệu cũ, dùng ID ổn định để hợp nhất với dữ liệu mới. Các nguồn được đọc gồm câu sai từ đề, câu ngữ pháp đã lưu, flashcard đến hạn, mục Tango sai và câu dịch có điểm thấp.

Hoàn thành bài tượng thanh cũ chỉ được coi là Đã học. Báo cáo chi tiết cũ vẫn truy cập được ở Tiến độ. Không suy đoán thời gian hoặc hoạt động theo ngày từ lịch sử không có thông tin đó.

## Kiểm tra và giới hạn nghiệm thu

- `npm test` đạt 118/118, bao gồm 15 kiểm thử logic học tập.
- Đã kiểm tra TypeScript, bản dựng Next.js với 25 trang tĩnh và `git diff --check`. Dự án chưa cấu hình ESLint.
- Đã xem bản dựng cục bộ ở 1280×800, 768×1024 và 390×844. Đã mở Bài 1 từ trang chủ, quay lại đúng câu 2, kiểm tra điểm 4/5 câu và 3/4 từ, sau đó ôn đúng 2/2 câu của うんざり. Trang Tiến độ hiển thị 4/4 từ và giữ điểm toàn bài.
- Ở Bài 39, đã thử lật thẻ 8, đổi sang danh sách, quay lại flashcard và tải lại trang. Mặt sau và vị trí thẻ được giữ. Nghỉ sau 10 thẻ đưa người học quay lại thẻ thứ 11.
- Đã kiểm tra Bài 41 chỉ có ba hoạt động dùng được, bộ lọc 6 đề xuất bản và 3 bản nháp, vị trí nút học Tango và ô nhập bản dịch ở màn hình nhỏ.

Các phép thử giao diện sử dụng kích thước mô phỏng trong trình duyệt. Chưa xác nhận giọng đọc tiếng Nhật, bàn phím IME trên điện thoại thật hay chấm dịch qua API. Tiến độ lưu theo trình duyệt và chưa đồng bộ giữa thiết bị.
