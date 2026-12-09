# Game web trên GitHub Pages

Đây là prototype game thủ thành responsive. GitHub Pages phục vụ các file tĩnh; Google Apps Script làm API mẫu để lưu kỷ lục wave vào Google Sheets.

Prototype hiện có đường quái, wave tăng dần, 14 ô chọn trụ chia theo 5 hệ, đặt trụ, tự động bắn, kỹ năng chủ động, nội tại tăng sức mạnh đòn đánh, bùa chú gây sát thương lan, điều chỉnh cooldown cho từng nhóm kỹ năng, và sát thương tương khắc. Tên môn phái và kỹ năng đang để mẫu chờ chốt danh sách.

## Chạy trên GitHub Pages

1. Tạo repository GitHub và đưa toàn bộ thư mục này lên nhánh `main`.
2. Vào **Settings → Pages**, chọn **Deploy from a branch**, nhánh `main`, thư mục `/(root)`, rồi lưu.
3. Sau khi publish, mở URL GitHub Pages trên điện thoại hoặc máy tính. `index.html` là trang chính; các tài nguyên nằm trong `assets/`.

## Kết nối Google Sheets

1. Tạo Google Sheet mới. Sao chép ID nằm giữa `/d/` và `/edit` trong URL.
2. Mở [Google Apps Script](https://script.google.com/), tạo project, dán nội dung `apps-script/Code.gs` và thay `THAY_BANG_ID_GOOGLE_SHEET` bằng ID ở bước 1.
3. Chọn hàm `setupGameSheets` rồi bấm **Run** một lần. Cấp quyền cho script. Hàm tạo ba tab `Towers`, `Skills`, `Scores` và thêm 14 trụ/42 kỹ năng mẫu vào hai tab cấu hình.
4. Trong tab **Towers**, mỗi dòng là một trụ. Các cột là `id`, `name`, `element`, `damage`, `defense`, `range`, `attackRate`, `cost`, `enabled`. Để bỏ trụ, đổi `enabled` thành `FALSE`; để thêm trụ, thêm một dòng với `id` duy nhất.
5. Trong tab **Skills**, mỗi dòng là một kỹ năng; `towerId` liên kết kỹ năng với cột `id` trong Towers. Các cột gồm `id`, `towerId`, `name`, `element`, `isDamage`, `type`, `effect`, `damage`, `buffType`, `buffValue`, `cooldown`, `enabled`. `isDamage=TRUE` gây sát thương; `FALSE` áp dụng buff. `type` có thể là `active`, `passive`, `talisman` hoặc `buff`. Với sát thương lan, đặt `effect=area` hoặc `type=talisman`. Buff hiện hỗ trợ `damageMultiplier`, `rangeMultiplier`, `attackSpeedMultiplier`; buff kéo dài 5 giây.
6. Triển khai **Deploy → New deployment → Web app**. Chạy ứng dụng với quyền của bạn; cấp quyền truy cập **Anyone** nếu muốn người chơi không cần đăng nhập Google.
7. Sao chép URL Web App kết thúc bằng `/exec` vào `SHEETS_API_URL` trong `assets/js/config.js`. Khi mở game, cấu hình trụ và kỹ năng sẽ tự tải từ Sheets.
8. Chơi qua một vài wave rồi bấm **Lưu kỷ lục** để ghi wave hiện tại vào tab `Scores`.

## Lưu ý dữ liệu

URL Web App sẽ nằm trong mã nguồn public. Mẫu này cho phép khách ghi kết quả mà không đăng nhập; người dùng có thể tự gửi điểm giả hoặc spam. Chỉ dùng cho điểm số không nhạy cảm và thử nghiệm. Với game cần chống gian lận hoặc dữ liệu riêng tư, cần xác thực và backend có kiểm soát quyền.

GitHub Pages chỉ host giao diện tĩnh, không tự chạy server phía sau. Không đặt mật khẩu, khóa bí mật hoặc thông tin cá nhân trong JavaScript được publish công khai.
