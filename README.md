# Một mối

App tự cài trên máy chủ của bạn, gom Zalo, mail, Telegram, Messenger và WeChat về một chỗ: đọc, trả lời, tìm lại tin và tệp cũ, nhắc việc, hỏi trợ lý AI trên chính tin nhắn của mình. Mở bằng trình duyệt trên máy tính và điện thoại.

![Trang Hôm nay](docs/hinh/hom-nay.png)

| Hộp thư | Điện thoại |
|---|---|
| ![Hộp thư](docs/hinh/hop-thu.png) | <img src="docs/hinh/dien-thoai.png" alt="Trên điện thoại" width="260"> |

Tên người, tin nhắn trong hình đều là dữ liệu giả.

## Đọc trước khi cài

1. **Zalo cấm phần mềm như thế này.** [Điều khoản Zalo](https://zalo.vn/dieukhoan/) mục 4.7 không cho đăng nhập bằng phần mềm của bên thứ ba mà họ không cấp quyền, và Zalo có quyền khoá tài khoản vi phạm. App nối Zalo bằng thư viện không chính thức. **Nick có thể bị khoá.** Thử bằng nick phụ trước, đừng dùng nick bạn không thể mất. Không gửi tin hàng loạt, không quảng cáo.
2. **Facebook cũng cấm.** [Điều khoản Facebook](https://www.facebook.com/legal/terms) không cho phần mềm tự động vào tài khoản khi Meta chưa cho phép. Nối Messenger thì Facebook có thể bắt xác minh, khoá tạm hoặc **khoá hẳn tài khoản**, và bạn tự chịu việc đó. Nên thử bằng tài khoản phụ. Không nối Messenger thì phần này nằm im, không chạy.
3. **WeChat cũng cấm.** [Quy định sử dụng WeChat](https://www.wechat.com/en/acceptable_use_policy.html) mục 7.2 cấm phần mềm tự động và phần nối thêm mà họ chưa cho phép. Nick có thể bị đăng xuất, hạn chế hoặc **khoá**. Phần này mới thử với WeChat giả, chưa chạy lâu với WeChat thật, nên chỉ nối nick phụ. Không cài phần nối thì trong app không có WeChat.
4. **Bạn tự giữ dữ liệu.** App chạy trên máy chủ của bạn, bằng tài khoản của bạn. Dự án này không có máy chủ chung, không nhận tin nhắn hay mật khẩu nào của bạn. Đổi lại, máy chủ bị lộ là tin nhắn bị lộ: đặt mật khẩu mạnh, cập nhật máy đều.
5. **Kho dự phòng trên Telegram không mã hoá.** Tin nhắn và tệp nằm trong hai kênh riêng của bạn, mở Telegram là xem lại được. Nghĩa là **ai vào được Telegram đó thì đọc được hết** tin Zalo, mail của bạn. Hãy bật [xác minh hai bước](https://telegram.org/faq#q-how-does-2-step-verification-work) cho Telegram, hoặc tắt phần này ở bước 4. Mật khẩu, phiên đăng nhập và tin Messenger không đưa lên kho.
6. **Ghi âm cuộc gọi phải báo cho người bên kia.** App luôn đọc câu "cuộc gọi này được ghi âm" khi ghi cuộc gọi trong app, xin đừng gỡ câu đó. Ghi âm bằng chương trình trên Windows thì không có câu báo, bạn phải tự nói.
7. **Tin nhắn có của người khác.** Chỉ cài cho tài khoản của chính bạn. Đừng dùng để theo dõi người khác.
8. **Cài trợ lý AI là tin nhắn có đi tới Anthropic (Claude), kể cả lúc bạn không hỏi gì.** Khi bạn hỏi, app gửi các tin liên quan. Ngoài ra cứ 10 tới 60 phút app tự gửi mấy tin cuối của các cuộc chưa trả lời để xếp mục "đang chờ", và gửi tin 24 giờ qua khi soạn bản nhắc hằng ngày. Cuộc nào bạn đã bấm Dịch thì tin mới của cuộc đó cũng được gửi đi để dịch, tới khi bạn tắt tự dịch. Tắt phần tự gửi hoặc tắt từng tài khoản, từng cuộc trò chuyện được, xem mục [Trợ lý AI](#trợ-lý-ai). Không cài Claude thì không có gì được gửi, các phần khác vẫn chạy.
9. **App tự cập nhật từ kho này.** Bộ cài đặt sẵn một lịch hỏi kho mỗi giờ, có bản mới thì tự cài lúc 2 tới 5 giờ sáng. Bản nào không có đúng chữ ký của dự án thì không cài. Không muốn máy tự thay mã thì tắt trong Cài đặt, xem [Cập nhật](#cập-nhật-sao-lưu-gỡ).
10. Phần mềm cho không, không bảo hành. Bạn tự chịu rủi ro khi dùng.

## Làm được gì

- **Zalo**: nhận và gửi chữ, ảnh, tệp, tin thoại, nhãn dán, danh thiếp, trả lời, nhắc tên, thả cảm xúc, thu hồi, nhóm, danh bạ, ghim, bình chọn, nhãn phân loại đi chung với điện thoại. Tối đa 5 nick.
- **Mail**: Google, Microsoft 365 và mail công ty qua IMAP. Đọc thư đúng như bản gốc, soạn thư có định dạng, chữ ký, hẹn giờ gửi. Tối đa 5 hộp thư.
- **Telegram**: đọc, trả lời, nhãn dán, chat với bot. Tối đa 5 tài khoản.
- **Messenger**: tài khoản Facebook cá nhân, nhận và gửi chữ, ảnh, tệp, kể cả tin mã hoá đầu cuối. Tối đa 5 tài khoản. Phần thử nghiệm, đọc kỹ mục 2 ở trên trước khi nối.
- **WeChat**: nick cá nhân, nhận và gửi chữ, ảnh, tệp, trả lời, nhắc tên. Cần thêm một máy tính Windows bật thường xuyên. Phần thử nghiệm, đọc kỹ mục 3 ở trên, cách cài ở [WeChat](#wechat).
- **Hôm nay**: ai đang chờ trả lời, việc quá hạn, lịch trong ngày. Việc nào tin nhắn cho thấy đã xong thì tự bỏ, kèm tin làm căn cứ (cần Claude).
- **Tìm kiếm**: một ô tìm ra người, tin nhắn, tệp, và chữ nằm trong tệp Word, Excel, PDF, ảnh. Chưa gõ gì thì có sẵn người vừa tìm và hai nút lọc: tin nhắc tên bạn, tin của bạn được thả cảm xúc.
- **Chuyển tiếp** qua lại giữa Zalo, Telegram, Messenger, WeChat và mail.
- **Kho**: mọi ảnh, video, tệp, link từ mọi nguồn, có tìm và lọc.
- **Kho dự phòng trên Telegram**: ảnh và tệp để nguyên tên, mở Telegram là xem được. Máy chủ hỏng thì cài máy mới và lấy lại.
- **Trợ lý**: hỏi "tuần trước ai gửi báo giá cáp", gửi kèm ảnh hay tệp để hỏi, tóm tắt nhóm, soạn bản nhắc buổi sáng (cần Claude).
- **Đọc chữ trong ảnh, chép tin thoại ra chữ**: chạy ngay trên máy chủ của bạn (cài thêm).
- **Gọi Zalo trong app và ghi âm**: phần thử nghiệm. Ghi âm tắt sẵn, bật thì luôn đọc câu báo cho cả hai bên.
- **Đặt tên gợi nhớ** cho từng người, hiện ở mọi nơi trong app, người kia không thấy.
- **Ghi chú riêng** về từng người, từng nhóm: công ty, mặt hàng, tình trạng. Chỉ hiện trong app.
- **Dịch hai chiều với người nước ngoài**: bấm Dịch một lần là app nhớ tiếng của cuộc đó, tin mới tự có bản dịch, chữ bạn soạn đổi được sang tiếng của họ trước khi gửi. Số, ngày, giờ lệch thì báo. App không tự gửi (cần Claude).
- **Giữ số điện thoại**: số của người trên Zalo mà app từng thấy thì cất lại trên máy chủ của bạn, sau này họ ẩn số vẫn còn.
- **Chọn nhiều tin** bằng cách giữ chuột ở khoảng trống rồi kéo, tải hết ảnh và tệp trong đó một lần.
- **Dán bảng từ Excel** vào ô soạn, chọn gửi thành hình hay thành chữ.
- **Gửi số tài khoản ngân hàng**: lưu sẵn nhiều số, chọn một hay nhiều cái rồi gửi thành thẻ có mã QR.
- **Nhờ trợ lý viết lại** tin đang soạn cho gọn, lịch sự hay đúng chính tả. Luôn cho xem trước, không tự gửi (cần Claude).
- **Khoá app khi để yên** (tắt sẵn), mở lại bằng mã 4 số hoặc mật khẩu.
- **Cổng chỉ đọc cho Claude** (tắt sẵn): hỏi về tin nhắn, thư trong app ngay từ claude.ai hay Claude Code. Claude chỉ tìm và đọc, không gửi, không sửa. Bật lên thì phần tin Claude đọc sẽ đi tới Anthropic.
- **Quản lý nhóm Zalo**: duyệt người xin vào, đặt phó nhóm, xoá hay chặn nhiều người một lần, link mời kèm mã QR. Bình chọn hiện kết quả ngay trong khung chat.
- **Tin nhắn nhanh**: gõ `/` để chèn, kèm được ảnh, chép qua lại được với tin nhắn nhanh trên Zalo.
- **Chọn nhiều cuộc trò chuyện** một lượt để đánh dấu đã đọc, ghim, gắn nhãn, lưu trữ hay xoá.
- **Quét mã QR** từ ảnh trong tin, ảnh có sẵn, hoặc camera khi mở bằng trình duyệt. Đọc ngay trên máy của bạn, app không tự mở link trong mã.
- **Nhắc sinh nhật** bạn bè trên Zalo: app mở sẵn một câu chúc, bạn sửa và bấm thì mới gửi.

Năm mục cuối có từ đầu tháng 1/2027, phần lớn mới thử trên Zalo giả. Thấy chỗ nào sai thì báo ở mục [Issues](https://github.com/pvl2k3/mot-moi/issues) của kho này.

Không làm được: Nhật ký Zalo, ZaloPay, mini app, vị trí trực tiếp.

## Cần có

| | |
|---|---|
| Máy chủ | Linux có systemd, chip x64 hoặc Arm, thử trên Ubuntu. RAM 2 GB là chạy được, 4 GB nếu dùng đọc ảnh và chép tin thoại. Ổ đĩa còn trống ít nhất 20 GB |
| Node.js | 22.16 trở lên (bản 23 thì từ 23.8). Bài thử đã chạy trên 22.24 và 24 |
| Telegram | Một tài khoản để làm kho dự phòng (bỏ qua được, xem bước 4) |
| Máy tính của bạn | Có lệnh `ssh`. Windows 10, 11, macOS và Linux đều có sẵn |

## Cài đặt

Làm lần lượt. Dòng nào bắt đầu bằng `sudo` là cần quyền quản trị.

### Bước 1. Vào máy chủ bằng một tài khoản thường

App không chạy bằng `root`. Đang là `root` thì tạo tài khoản mới, ví dụ `motmoi`, rồi vào lại bằng tài khoản đó:

```bash
adduser motmoi && usermod -aG sudo motmoi
```

Nếu bạn vào máy chủ bằng khoá SSH (không gõ mật khẩu) thì chép khoá sang tài khoản mới, không thì sẽ bị từ chối:

```bash
[ -d ~/.ssh ] && cp -r ~/.ssh /home/motmoi/ && chown -R motmoi:motmoi /home/motmoi/.ssh
```

Giữ nguyên cửa sổ `root`, mở cửa sổ thứ hai trên máy tính của bạn và thử vào bằng tài khoản mới. Vào được rồi mới đóng cửa sổ cũ:

```bash
ssh motmoi@DIA_CHI_MAY_CHU
```

### Bước 2. Cài Node.js, git và ffmpeg

```bash
curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -
sudo apt-get install -y nodejs git ffmpeg
node -v
```

Dòng cuối phải in ra `v22.16` trở lên. `ffmpeg` dùng để gửi tin thoại và lấy ảnh đại diện cho video.

### Bước 3. Tải mã nguồn và cài

```bash
git clone --depth 1 https://github.com/pvl2k3/mot-moi.git ~/nguon-mot-moi
bash ~/nguon-mot-moi/cai-dat/cai.sh
```

Xong thì thấy dòng `active (running)`. Mã nằm ở `~/mot-moi`, dữ liệu ở `~/mot-moi-data`. Bộ cài cũng đặt lịch tự cập nhật, xem mục [Cập nhật](#cập-nhật-sao-lưu-gỡ).

Nếu máy báo chưa giữ được app chạy khi thoát, chạy một lần:

```bash
sudo loginctl enable-linger $USER
```

### Bước 4. Mở app từ máy tính của bạn

App chỉ nghe ở bên trong máy chủ, không ai ngoài internet vào được. Bạn vào bằng đường hầm SSH.

**Windows:** ở đầu trang GitHub này bấm **Code**, **Download ZIP**, giải nén, vào thư mục `cai-dat`, bấm đúp `Mo app Mot moi.bat`. Lần đầu nó hỏi địa chỉ máy chủ và tên tài khoản, các lần sau tự nhớ.

**macOS, Linux:**

```bash
ssh -N -L 8787:127.0.0.1:8787 motmoi@DIA_CHI_MAY_CHU
```

Giữ cửa sổ đó mở, vào http://localhost:8787. Đặt mật khẩu (ít nhất 8 ký tự) rồi đăng nhập Telegram để làm kho dự phòng. App hỏi `api_id` và `api_hash`: lấy ở https://my.telegram.org/apps, của ai người đó tạo. App tạo hai kênh riêng trong Telegram đó, đừng xoá hai kênh này. Kho không mã hoá, xem mục 5 ở đầu trang.

Không muốn dùng Telegram thì tắt bước này. Khi đó tin và tệp chỉ nằm trên máy chủ, hãy tự sao lưu `~/mot-moi-data`:

```bash
mkdir -p ~/.config/systemd/user/mot-moi.service.d
printf '[Service]\nEnvironment=MM_TELE=0\n' > ~/.config/systemd/user/mot-moi.service.d/tele.conf
systemctl --user daemon-reload && systemctl --user restart mot-moi
```

### Bước 5. Nối Zalo, mail và Messenger

Vào **Cài đặt**, mục **Tài khoản**.

- **Zalo**: bấm Nối, dùng Zalo trên điện thoại quét mã QR. Mỗi nick chỉ có một phiên Zalo Web: đang mở Zalo Web ở nơi khác thì nơi đó bị thoát.
- **Gmail**: tạo [mật khẩu ứng dụng](https://myaccount.google.com/apppasswords) (cần bật xác minh 2 bước), không dùng mật khẩu Google thường.
- **Microsoft 365**: người quản trị mail của công ty phải tạo mã ứng dụng cho bạn.
- **Mail khác**: nhập địa chỉ và mật khẩu, app tự dò máy chủ.
- **Messenger**: làm trên máy tính, vì phải chép phiên đăng nhập từ trình duyệt sang. App chỉ từng bước ngay trong hộp thoại, không hỏi mật khẩu Facebook. Nối xong thì đừng bấm Đăng xuất ở trình duyệt đó. Có máy Windows hay mở thì làm phần [Messenger đi qua máy tính](#messenger-đi-qua-máy-tính) trước khi nối.

Gửi tin từ app tắt sẵn, bật trong **Cài đặt**, mục **Nhắn tin**.

![Cài đặt](docs/hinh/cai-dat.png)

## Dùng trên điện thoại (có https)

Cần một tên miền trỏ về máy chủ. Làm theo cách dưới thì miễn phí:

1. Trong app, vào **Cài đặt**, bật **mã đăng nhập 2 lớp**. Chưa bật thì từ ngoài không ai vào được, kể cả bạn.
2. Vào https://www.duckdns.org, đăng nhập, đặt một tên và điền địa chỉ IP máy chủ vào ô `current ip`.
3. Trên máy chủ, thay `ten-cua-ban` bằng tên vừa đặt:

```bash
sudo bash ~/mot-moi/cai-dat/mo-cua.sh ten-cua-ban
```

Lệnh này chỉ dùng cho Ubuntu, Debian. Nó làm bốn việc với quyền quản trị: cài Caddy từ kho chính thức và cho máy tự cập nhật Caddy, mở cổng 80 và 443, xin chứng chỉ https, đặt một lệnh chỉnh đồng hồ mỗi giờ (đồng hồ lệch thì mã 2 lớp sai). Máy đang dùng Caddy cho trang khác thì lệnh dừng lại, không ghi đè. Máy chủ thuê ở AWS, Oracle, Google thì phải mở thêm hai cổng đó ở trang quản lý của họ. Máy Oracle thường còn chặn bằng `iptables` ở trong máy, phải tự mở thêm (chưa thử trên Oracle). Xong thì mở `https://ten-cua-ban.duckdns.org` trên điện thoại, chọn **Thêm vào màn hình chính**.

**Điện thoại Android** có app riêng, mở tệp và chia sẻ tệp tiện hơn: [tải Mot-moi.apk](https://github.com/pvl2k3/mot-moi/raw/tai-app/Mot-moi.apk). Link này cố định, lúc nào cũng ra bản mới nhất. Cài xong thì gõ địa chỉ `ten-cua-ban.duckdns.org`. Từ bản 1.0.4 app tự lên bản mới và có bong bóng chat nổi trên màn hình (Android 11 trở lên, bật trong **Cài đặt**). Trong khung bong bóng có mũi tên ở đầu cuộc trò chuyện, từ bản 1.0.5 thêm nút tròn cạnh ảnh đại diện, để xem, tìm và mở luôn cuộc khác. Từ bản 1.0.7, có người gọi Zalo thì máy đổ chuông dù app đã đóng: máy chủ nhờ Google đánh thức app, nội dung đi qua Google đã mã hoá. Máy Xiaomi phải bật thêm **Tự khởi chạy** cho app, chỉnh và thử ở **Cài đặt**, mục **Điện thoại và máy tính**. Đang dùng bản cũ hơn thì tải lại link này một lần, cài đè lên, không mất gì.

**Máy tính Windows** (Windows 10 trở lên, 64 bit) cũng có app riêng, chạy nền và báo khi có người gọi: [tải Cai-Mot-moi.exe](https://github.com/pvl2k3/mot-moi/raw/tai-app/Cai-Mot-moi.exe) (98 MB). File chưa có chữ ký số nên Windows hiện bảng xanh cảnh báo, bấm **More info** rồi **Run anyway**. Từ bản 1.0.8 app tự lên bản mới, đang dùng bản cũ hơn thì tải lại link này một lần, cài đè lên. Từ bản 1.0.10 có chụp màn hình chọn vùng và xem ảnh ở cửa sổ rời. Địa chỉ gõ giống trên điện thoại. Chưa mở cửa ra internet thì để đường hầm SSH ở bước 4 chạy rồi gõ `http://localhost:8787`.

Cách cài và mã kiểm tra của hai app: [tai-app](https://github.com/pvl2k3/mot-moi/tree/tai-app).

Đóng cửa lại, bỏ luôn lệnh chỉnh đồng hồ: `sudo bash ~/mot-moi/cai-dat/mo-cua.sh dong`

## Phần cài thêm

Không cài thì app vẫn chạy, chỉ thiếu đúng phần đó.

### Trợ lý AI

Cần tài khoản Claude trả tiền **của bạn** (Pro, Max, Team...). Cài [Claude Code](https://code.claude.com/docs/en/setup) trên máy chủ, bằng đúng tài khoản chạy app:

```bash
curl -fsSL https://claude.ai/install.sh | bash
~/.local/bin/claude setup-token
```

Lệnh thứ hai in ra một mã dùng được một năm. Cất mã vào tệp mà app đọc. Chạy riêng lệnh này, dán mã, nhấn Enter rồi Ctrl+D:

```bash
mkdir -p ~/.config/zalo-tg && (umask 077; cat > ~/.config/zalo-tg/claude-token)
```

Khởi động lại app:

```bash
systemctl --user restart mot-moi
```

Chọn cho trợ lý đọc gì, tất cả nằm trong **Cài đặt**:

- **Tự xếp cuộc đang chờ trả lời**: bật sẵn. Tắt thì app chỉ đoán bằng luật có sẵn trên máy chủ.
- **Tự bỏ việc đã xong**: bật sẵn. Trợ lý đọc tin mới để biết việc nào đã xong.
- **Trợ lý được đọc**: tắt từng tài khoản. Zalo và mail bật sẵn, Telegram, Messenger và WeChat tắt sẵn. Muốn tắt riêng một cuộc trò chuyện thì mở cuộc đó, xem mục Tuỳ chọn.
- **Tự soạn bản nhắc lúc**: để trống thì chỉ soạn khi bạn bấm nút.

Mọi lần app hỏi Claude đều tính vào hạn mức của tài khoản Claude đó. Mỗi người cài dùng tài khoản của chính mình, đừng dùng chung.

### Đọc chữ trong ảnh

Mô hình 31 MB để ở nhánh riêng cho nhẹ mã nguồn, chạy trên máy chủ của bạn, tốn khoảng 600 MB RAM lúc đọc:

```bash
mkdir -p ~/mot-moi-data/mau
curl -fL https://github.com/pvl2k3/mot-moi/raw/mau-doc-anh/mau-doc-anh.tgz | tar xz -C ~/mot-moi-data/mau --strip-components=1
systemctl --user restart mot-moi
```

### Chép tin thoại ra chữ

Mô hình tiếng Việt [viet-asr](https://huggingface.co/coflar-ai/viet-asr) nặng 78 MB, chạy trên máy chủ của bạn, tiếng không gửi đi đâu. Tin 30 giây chép mất chừng 3 giây, tốn khoảng 450 MB RAM lúc nghe:

```bash
sudo apt-get install -y ffmpeg
cd ~/mot-moi && node cai-dat/lay-mau-nghe.mjs
```

App đang chạy tự nhận, không phải khởi động lại. Máy đã cài whisper.cpp theo hướng dẫn cũ thì cứ để đó, app giữ làm máy dự phòng. Máy vẫn có lúc nghe sai, tin quan trọng thì nghe lại.

### Messenger đi qua máy tính

Facebook hay đăng xuất phiên chạy từ máy chủ thuê. Có máy tính Windows ở nhà hoặc công ty hay mở thì cho Messenger đi ra mạng từ máy đó. Máy tính tắt thì Messenger trong app tạm dừng và báo rõ, mở lên thì tự nối lại. Cần khoá SSH không đặt mật khẩu và ssh bản 8.5 trở lên, máy cũ thì cập nhật Windows. Tài khoản chạy app trên máy chủ phải vào được bằng SSH, như khi cài theo trang này. Tải mã nguồn về máy tính (**Code**, **Download ZIP**), giải nén, mở PowerShell trong thư mục đó, thay ba chỗ viết hoa rồi chạy:

```powershell
powershell -ExecutionPolicy Bypass -File cai-dat\mess-pc\cai.ps1 -May motmoi@DIA_CHI_MAY_CHU -Khoa C:\Users\TEN\.ssh\TEN_KHOA
```

Đường này chỉ đi được tới các máy của Facebook, máy chủ không vào được chỗ khác trong mạng nhà bạn. Cài xong thì nối Messenger trong app, đăng nhập Facebook bằng Chrome hoặc Edge **trên chính máy tính đó**.

Gỡ: chạy `go.ps1` trong thư mục `mot-moi-messenger` ở thư mục người dùng của Windows. Thêm `-DiThang` thì Messenger quay về đi thẳng từ máy chủ.

### WeChat

WeChat dễ khoá nick đăng nhập từ máy chủ thuê, nên phần nối chạy trên máy tính Windows ở nhà hoặc công ty của bạn, máy chủ hỏi nó qua đường hầm SSH. Máy tính đó tắt thì WeChat trong app tạm ngưng. Cần Windows 10 hoặc 11 bản 64 bit, và vào được máy chủ bằng khoá SSH không đặt mật khẩu, đúng tài khoản đang chạy app.

1. Tải mã nguồn về máy tính (**Code**, **Download ZIP**), giải nén, mở PowerShell trong thư mục đó, thay ba chỗ viết hoa rồi chạy:

```powershell
powershell -ExecutionPolicy Bypass -File cai-dat\wechat-pc\cai.ps1 -May motmoi@DIA_CHI_MAY_CHU -Khoa C:\Users\TEN\.ssh\TEN_KHOA
```

Lệnh này tải [agent-wechat](https://github.com/thisnick/agent-wechat) bản 4.15.0 (giấy phép MIT), so mã băm, rồi đặt cho nó tự chạy khi mở máy.

2. Mở thư mục `mot-moi-wechat` trong thư mục người dùng của Windows, bấm đúp `mo-cong-dang-nhap.bat` để điện thoại cùng Wi-Fi tìm thấy máy tính lúc đăng nhập.
3. Trong app, vào **Cài đặt**, bấm **Nối thêm WeChat**, dùng điện thoại cùng Wi-Fi quét mã. WeChat đang mở trên máy tính khác sẽ bị thoát.

Gỡ: chạy `go.ps1` trong thư mục đó.

### Bot zalo-tg

[pvl2k3/zalo-tg](https://github.com/pvl2k3/zalo-tg) chuyển từng cuộc trò chuyện Zalo thành một chủ đề trong nhóm Telegram, và tự lọc việc cần làm. Cài bot ở `~/zalo-tg` **trước khi** chạy `cai.sh` thì app tự nhận: Zalo 1 là nick của bot, tin và việc bot đọc được sẽ hiện trong app. Không có bot thì app tự nối Zalo như bước 5.

### Ghi âm cuộc gọi Zalo trên Windows

Trong app, vào **Cài đặt**, mục **Gọi và ghi âm**, tải `GhiAmZalo.exe` rồi dán mã nối. Chương trình chưa có chữ ký số nên Windows sẽ cảnh báo. Mã nguồn và cách tự dựng ở [`may-tinh`](may-tinh). Nhớ báo cho người bên kia biết bạn đang ghi.

## Cập nhật, sao lưu, gỡ

**Cập nhật.** Bình thường không phải làm gì: mỗi giờ máy chủ hỏi kho này một lần, có bản mới thì tự cài trong khoảng 2 tới 5 giờ sáng (giờ Việt Nam). Trước khi cài, máy kiểm chữ ký của dự án và từng tệp, chép lại cơ sở dữ liệu, bản mới không chạy được thì tự quay về bản cũ. Muốn lên ngay thì bấm **Có bản mới** trong app. Muốn tắt phần tự cài thì vào **Cài đặt**, mục **Phiên bản**. Bạn tự sửa mã thì cài bằng `MM_CAPNHAT=0 bash cai-dat/cai.sh`, không thì bản mới sẽ đè lên phần bạn sửa.

**Trong Cài đặt chưa có mục Phiên bản** (bản cài trước tối 25/12/2026) thì phải tự cập nhật một lần này, từ lần sau máy tự làm. Sao lưu trước (mục Sao lưu ở dưới), rồi chạy:

```bash
cd ~/nguon-mot-moi && git pull && bash cai-dat/cai.sh
```

Dữ liệu giữ nguyên, mã bản cũ nằm ở `~/mot-moi.cu`. Kho nhiều tin thì lần mở đầu app lập lại bảng tìm kiếm mất vài phút. Kho Telegram đang mã hoá sẽ được chuyển dần sang dạng đọc được: **nếu không muốn vậy thì đừng lên bản này**. Muốn quay về bản 23/12 thì phải dùng bản sao lưu vừa chép, vì dữ liệu đã lên bản mới không dùng ngược lại cho bản cũ được.

**Xem app có chạy không, xem nhật ký:**

```bash
systemctl --user --no-pager status mot-moi
journalctl --user -u mot-moi -n 50 --no-pager
```

**Quên mật khẩu app:**

```bash
cd ~/mot-moi && node cai-dat/dat-lai-mat-khau.mjs
```

**Sao lưu.** Nên làm trước khi cập nhật, và làm đều nếu không dùng kho Telegram. App dừng trong lúc gói:

```bash
systemctl --user stop mot-moi
(umask 077; tar czf ~/mot-moi-sao-luu-$(date +%F).tgz -C ~ mot-moi-data)
systemctl --user start mot-moi
```

Tệp này chứa cả tin nhắn lẫn khoá đăng nhập Zalo, mail, Telegram. Chép về máy của bạn, đừng để ở chỗ người khác mở được.

**Gỡ app.** Có mở ra internet thì đóng cửa trước, rồi mới gỡ:

```bash
sudo bash ~/mot-moi/cai-dat/mo-cua.sh dong
```

```bash
bash ~/.config/mot-moi/cap-nhat.sh go
systemctl --user disable --now mot-moi
rm -rf ~/mot-moi ~/mot-moi.cu ~/nguon-mot-moi ~/.config/mot-moi ~/.config/systemd/user/mot-moi*
systemctl --user daemon-reload
```

Lệnh dưới đây xoá toàn bộ tin nhắn và tệp trên máy chủ, **không lấy lại được**:

```bash
rm -rf ~/mot-moi-data
```

Chuyển sang máy chủ mới: cài lại từ bước 1, đăng nhập đúng tài khoản Telegram đang giữ kho rồi bấm **Dựng lại dữ liệu**. Kho tạo từ bản cũ mà chưa chuyển hết sang dạng đọc được thì app hỏi thêm mật khẩu cũ hoặc mã khôi phục. Zalo, mail, Messenger và WeChat phải nối lại.

## Hay gặp

| Hiện tượng | Cách xử lý |
|---|---|
| `http://localhost:8787` không mở được | Cửa sổ SSH đã đóng, hoặc app chưa chạy. Xem `systemctl --user status mot-moi` |
| App tắt khi thoát máy chủ | `sudo loginctl enable-linger $USER` |
| Zalo cứ bị thoát | Đang mở Zalo Web ở nơi khác bằng cùng nick, hoặc nick đó đang chạy bot |
| Từ ngoài vào báo chưa bật mã 2 lớp | Mở app qua đường hầm SSH rồi bật trong Cài đặt |
| Lấy chứng chỉ https không được | Cổng 80, 443 chưa mở ở trang quản lý của nhà cung cấp, hoặc tên miền chưa trỏ đúng IP |
| Messenger cứ bị đăng xuất | Cho nó đi qua máy tính của bạn, xem [Messenger đi qua máy tính](#messenger-đi-qua-máy-tính) |
| Messenger báo phải xác minh | Mở Facebook bằng trình duyệt, làm xong bước xác minh rồi nối lại trong app |
| WeChat báo máy tính đang tắt | Bật máy tính Windows đã cài phần nối, đăng nhập Windows, đợi vài phút |
| Có bản mới mà app không tự lên | Xem lý do ở **Cài đặt**, mục **Phiên bản**, hoặc `journalctl --user -u mot-moi-capnhat -n 30` |
| Gọi trong app không nghe gì | Nhà cung cấp máy chủ chặn UDP đi ra |

## Xem thử, sửa mã

Xem giao diện với dữ liệu giả, không cần nối gì:

```bash
npm ci && node test/chay-thu.mjs
```

Mở http://localhost:8790, đặt mật khẩu bất kỳ. Bấm Ctrl+C để dừng. Chạy bài thử:

```bash
npm test
```

Node thuần, không có bước build. Cách từng phần hoạt động: [docs/KY-THUAT.md](docs/KY-THUAT.md).

Biến cấu hình: `MM_PORT` (8787), `MM_DATA` (thư mục dữ liệu), `MM_BOT` (thư mục bot, để trống là không dùng), `MM_TELE=0` (không bắt đăng nhập Telegram), `MM_MAU` (mô hình đọc ảnh), `MM_WHISPER` (thư mục Whisper), `MM_MESS` (chương trình nối Messenger), `CLAUDE_BIN` (chỗ để `claude`).

Báo lỗi thì mở [Issues](https://github.com/pvl2k3/mot-moi/issues). **Đừng dán nhật ký còn tên người, số điện thoại, tin nhắn hay mã bí mật.**

## Giấy phép

[MIT](LICENSE): dùng, sửa, chia sẻ thoải mái, giữ lại dòng bản quyền. Riêng chương trình nối Messenger trong [`mess`](mess) là chương trình tách rời, theo giấy phép [AGPL-3.0](mess/nguon/LICENSE), mã nguồn đầy đủ ở [`mess/nguon`](mess/nguon). Phần lấy từ dự án khác ghi ở [NOTICE.md](NOTICE.md). Dự án không liên quan tới Zalo, VNG, Telegram, Meta, Google, Microsoft, Tencent hay Anthropic.
