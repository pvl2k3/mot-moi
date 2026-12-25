# cau-mess

Chương trình nối Messenger của tài khoản Facebook cá nhân vào app Một mối. Chạy thành một tiến trình riêng cạnh app, nói chuyện với app qua stdin và stdout, mỗi dòng một JSON. Không mở cổng mạng nào.

Phần nói chuyện với Facebook là của [mautrix-meta](https://github.com/mautrix/meta) và [mautrix-go](https://github.com/mautrix/go) (Tulir Asokan và những người đóng góp), dùng nguyên bản, phiên bản ghi trong `go.mod`.

## Giấy phép

mautrix-meta dùng AGPL-3.0, nên chương trình này cũng là AGPL-3.0 (xem `LICENSE`). Mã nguồn của chính app Một mối không nằm trong chương trình này. Ai được đưa tệp `cau-mess`, hoặc dùng nó qua mạng, thì được quyền nhận mã nguồn trong thư mục này.

## Rủi ro

Meta không cho phần mềm ngoài truy cập tài khoản cá nhân. Tài khoản nối vào đây có thể bị bắt xác minh, bị khoá tạm hoặc khoá hẳn. Người dùng phải biết và tự đăng nhập.

## Dựng

Cần Go 1.27 trở lên, không cần trình biên dịch C.

    CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -trimpath -ldflags "-s -w" -o cau-mess .

Chép `cau-mess` vào thư mục `mess/` của app, giữ quyền chạy (`chmod 755`).

## Thử

Bản giả thay Facebook bằng một mạng dựng sẵn trong máy, không ra internet:

    go build -tags gia -o cau-gia .
    go build -o cau-that .
    sh thu/chay.sh

`thu/nang.mjs` đo bộ nhớ với 300 cuộc, 9.000 tin. Bài thử của app (`test/mess.test.mjs`) cũng dùng `cau-gia`, để ở `mess/cau-gia` hoặc trỏ bằng biến `MM_MESS_GIA`. Không đưa `cau-gia` lên máy chủ thật.

## Dữ liệu

- Kho: một tệp SQLite trong thư mục dữ liệu của app, mã hoá bằng khoá app đưa sang qua stdin lúc mở. Trong đó có phiên Facebook và khoá đọc tin mã hoá đầu cuối, nên không chép tệp này đi đâu.
- Phiên, mã PIN, nội dung tin không ghi ra nhật ký.
- Tin nằm trong kho này tới khi app báo đã nhận, app chết giữa chừng thì gửi lại.

## Các tệp

`main.go` vòng lệnh, `may.go` một tài khoản, `ra.go` hàng tin chờ app nhận, `noidung.go` đổi tin sang kiểu của app, `dangnhap.go` đăng nhập và mã PIN, `lenh.go` gửi, sửa, thả cảm xúc, lấy tin cũ, `kho.go` kho mã hoá, `loi.go` câu báo lỗi, `mang.go` mạng thật, `mang_gia.go` và `ve_gia.go` mạng giả để thử.
