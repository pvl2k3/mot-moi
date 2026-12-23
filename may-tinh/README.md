# GhiAmZalo, chương trình ghi âm Zalo PC

Chạy trên Windows 10, 11, một tệp `.exe`, dùng .NET Framework 4 có sẵn trong Windows. Dựng bằng `sh dung.sh` (Mono, theo thư viện tham chiếu của Microsoft) hoặc `csc.exe` của Windows, tệp dựng xong nằm ở `public/tai/GhiAmZalo.exe` để app cho tải về.

- **Biết đang gọi:** mỗi giây hỏi Windows xem `ZaloCall.exe` hoặc `ZaviMeet.exe` có đang dùng micro không (phiên tiếng của WASAPI, dự phòng bằng sổ quyền riêng tư micro). `ZaloCall.exe` chạy nền cả ngày nên thấy nó mở chưa phải là đang gọi. Không đọc gì trong Zalo.
- **Ghi:** kênh trái là micro, kênh phải là tiếng đang phát ra đúng loa hay tai nghe Zalo dùng, 16 kHz. Có tiếng khác phát cùng lúc (nhạc, chuông tin) thì cũng lọt vào kênh phải. Đổi tai nghe giữa cuộc gọi thì tự nối lại. Tắt micro trong Zalo thì vẫn thu tiếng mình.
- **Gửi:** `POST /api/maytinh/mo` rồi `/api/maytinh/khuc`, từng khúc 4 MB, đứt mạng thì gửi tiếp chỗ dở, app xác nhận đủ (SHA-256) mới xoá bản trên máy. Mã nối chỉ gửi vào được, không đọc được gì trong app, và được Windows khoá theo tài khoản (DPAPI).
- **Chỗ để:** `%LOCALAPPDATA%\GhiAmZalo` (cấu hình, nhật ký `nhat-ky.txt`, bản ghi chờ gửi). Chương trình tự chép vào `%LOCALAPPDATA%\Programs\GhiAmZalo` và thêm dòng `GhiAmZalo` vào Run của tài khoản Windows.
- **Lệnh:** `/noi <mã>` nối với app không cần mở cửa sổ, `/an` mở ẩn, `/thoat` tắt, `/tai-cho` chạy tại chỗ không chép.
- **Gỡ:** bấm phải biểu tượng micro cạnh đồng hồ, bỏ dấu "Mở cùng Windows", rồi chạy `GhiAmZalo.exe /thoat` và xoá hai thư mục trên. Trong app thì vào Cài đặt, mục Gọi và ghi âm, bấm Bỏ ở máy đó.

Thử không cần Windows: Wine 64 bit với wine-mono, PulseAudio có loa và micro giả, một `ZaloCall.exe` giả. Wine 9 chưa thu được tiếng phát ra loa, nên phần đó phải thử trên Windows thật.
