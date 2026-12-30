# cau-mess

Chương trình nối Messenger của tài khoản Facebook cá nhân vào app Một mối. Chạy thành một tiến trình riêng cạnh app, nói chuyện với app qua stdin và stdout, mỗi dòng một JSON. Không mở cổng mạng nào.

Phần nói chuyện với Facebook là của [mautrix-meta](https://github.com/mautrix/meta) và [mautrix-go](https://github.com/mautrix/go) (Tulir Asokan và những người đóng góp), phiên bản ghi trong `go.mod`. Thư mục `mautrix-meta/` là mã nguồn mautrix-meta commit fcd011b4fe66 có sửa mấy chỗ, đúng như `mautrix-meta.diff`:

- Phiên đăng nhập nhớ trình duyệt đã sinh ra nó và khai đúng trình duyệt đó, thay cho một tên trình duyệt cố định.
- Câu trả lời của Meta AI trong nhóm mang chữ ở hai chỗ (thân tin và phần kèm), chỉ lấy một.
- Gửi được ba kiểu gọi không phải là người: cả nhóm, gửi không báo, Meta AI (tên giả `@mention.t`, `@mention.s`, `@mention.ai`). Cách Facebook ghi hai kiểu sau không có tài liệu, nên chương trình nhớ cách ghi của tin thật nhận về.
- Tin có nhắc tên giữ nguyên khoảng trắng như lúc gõ.
- Đọc lịch sử lùi từ một chỗ bất kỳ (`Cursor`), đợi lượt khi cuộc đó đang có lần đọc khác, lấy bù giữa chừng mà Facebook ngưng trả lời thì giữ phần đã về, và báo ra ngoài khi một cuộc có thể đang thiếu tin (`SetHistoryGapHandler`).
- Tài khoản đã bị Messenger chuyển sang kiểu hộp thư mới (thư viện gọi là "open write"): Facebook không đẩy tin chưa mã hoá qua đường nối nữa. Cứ khoảng 60 giây (lệch ngẫu nhiên 25 %, im quá 30 phút thì 2 phút) chụp lại hộp thư một lần, xem `pkg/messagix/mailboxpoll.go`.

## Giấy phép

mautrix-meta dùng AGPL-3.0, nên chương trình này cũng là AGPL-3.0 (xem `LICENSE`). Mã nguồn của chính app Một mối không nằm trong chương trình này. Ai được đưa tệp `cau-mess`, hoặc dùng nó qua mạng, thì được quyền nhận mã nguồn trong thư mục này.

## Rủi ro

Meta không cho phần mềm ngoài truy cập tài khoản cá nhân. Tài khoản nối vào đây có thể bị bắt xác minh, bị khoá tạm hoặc khoá hẳn. Người dùng phải biết và tự đăng nhập.

## Dựng

Cần Go 1.27 trở lên, không cần trình biên dịch C.

    CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -trimpath -ldflags "-s -w" -o cau-mess .

Máy chủ Arm thì đổi `amd64` thành `arm64`.

Chép `cau-mess` vào thư mục `mess/` của app, giữ quyền chạy (`chmod 755`).

## Đi ra mạng từ máy tính của chủ tài khoản

Lệnh `mo` nhận thêm `pc`, địa chỉ một cổng SOCKS5 ở 127.0.0.1. Có `pc` thì mọi kết nối đi qua cổng đó, tên máy cũng do đầu bên kia tra. Cổng hỏng thì báo lỗi, không quay về đi thẳng. Riêng các kho tệp công cộng ghi trong `khoTep` (`duong.go`: fbcdn.net, fbsbx.com, kho tệp của WhatsApp, Giphy, Tenor) tải thẳng, vì không kèm phiên đăng nhập. App dựng cổng này bằng ssh, xem `cai-dat/mess-pc` của app. Thiếu tên máy nào trong danh sách của ssh thì nhật ký có dòng "Không đi được qua máy tính tới ...".

Lệnh `vao` nhận thêm `may`: `ua`, `ch`, `day`, `os`, `osban`, là các mục user-agent và sec-ch-ua của trình duyệt vừa đăng nhập. `-phienban` in `2` từ bản có phần này.

## Thử

Bản giả thay Facebook bằng một mạng dựng sẵn trong máy, không ra internet:

    go build -tags gia -o cau-gia .
    go build -o cau-that .
    sh thu/chay.sh
    go test .

`thu/nang.mjs` đo bộ nhớ với 300 cuộc, 9.000 tin. Bài thử của app (`test/mess.test.mjs`) cũng dùng `cau-gia`, để ở `mess/cau-gia` hoặc trỏ bằng biến `MM_MESS_GIA`. Không đưa `cau-gia` lên máy chủ thật.

## Dữ liệu

- Kho: một tệp SQLite trong thư mục dữ liệu của app, mã hoá bằng khoá app đưa sang qua stdin lúc mở. Trong đó có phiên Facebook và khoá đọc tin mã hoá đầu cuối, nên không chép tệp này đi đâu.
- Phiên, mã PIN, nội dung tin không ghi ra nhật ký.
- Tin nằm trong kho này tới khi app báo đã nhận, app chết giữa chừng thì gửi lại.

## Lấy bù tin sót

Nối lại sau khi mất nối, thư viện tự kéo về tối đa 500 tin gần nhất của mỗi cuộc, và chỉ thử một lần. Phần còn lại do `bu.go` lo: mỗi lần mất nối ghi lại tin cuối cùng của từng cuộc (bảng `mm_ho` trong kho), rồi đọc lùi về tới đó, 20 tin một lần, cách nhau 2 tới 4 giây. Đang dở mà tắt thì lần sau làm tiếp, hỏng thì thử lại thưa dần, sau 6 lần thì thôi và ghi nhật ký. Tin lấy bù mang `xua: true`, app không coi là tin mới. Riêng tin sót ở cuối một cuộc, chưa báo cho người dùng lần nào, thì vẫn là tin mới.

Lần đầu chạy bản có phần này, chương trình soát lại 8 ngày vừa qua một lần. Cuộc mã hoá đầu cuối không đi đường này.

## Tin nhóm về trễ

Dấu hiệu: tin mã hoá đầu cuối về ngay, còn tin nhóm chỉ về một loạt mỗi lần nối lại. Có khi trễ cả tiếng. Nguyên nhân: tài khoản ở kiểu hộp thư mới, thư viện chỉ chụp lại hộp thư khi Facebook báo số thứ tự tăng, mà lời báo đó không tới. Từ bản này chương trình tự chụp lại đều đặn. Mỗi lần chụp chỉ hỏi 12 cuộc mới nhất, cuộc nào có tin mới thì mới lấy tin. Bị Facebook báo hỏi dày quá (429) thì tự giãn ra từ 1 tới 15 phút. Hỏng 5 lần liền thì nối lại đường nối, nhiều nhất mỗi giờ một lần.

## Các tệp

`main.go` vòng lệnh, `may.go` một tài khoản, `ra.go` hàng tin chờ app nhận, `noidung.go` đổi tin sang kiểu của app, `dangnhap.go` đăng nhập và mã PIN, `lenh.go` gửi, sửa, thả cảm xúc, lấy tin cũ, `bu.go` lấy bù tin sót, `kho.go` kho mã hoá, `loi.go` câu báo lỗi, `duong.go` đường ra mạng, `trinhduyet.go` trình duyệt của phiên, `mang.go` mạng thật, `mang_gia.go` và `ve_gia.go` mạng giả để thử.
