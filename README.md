# Một mối

App tự cài trên máy chủ của bạn, gom Zalo, mail và Telegram về một chỗ: đọc, trả lời, tìm lại tin và tệp cũ, nhắc việc, hỏi trợ lý AI trên chính tin nhắn của mình. Mở bằng trình duyệt trên máy tính và điện thoại.

![Trang Hôm nay](docs/hinh/hom-nay.png)

| Hộp thư | Điện thoại |
|---|---|
| ![Hộp thư](docs/hinh/hop-thu.png) | <img src="docs/hinh/dien-thoai.png" alt="Trên điện thoại" width="260"> |

Tên người, tin nhắn trong hình đều là dữ liệu giả.

## Đọc trước khi cài

1. **Zalo cấm phần mềm như thế này.** [Điều khoản Zalo](https://zalo.vn/dieukhoan/) mục 4.7 không cho đăng nhập bằng phần mềm của bên thứ ba mà họ không cấp quyền, và Zalo có quyền khoá tài khoản vi phạm. App nối Zalo bằng thư viện không chính thức. **Nick có thể bị khoá.** Thử bằng nick phụ trước, đừng dùng nick bạn không thể mất. Không gửi tin hàng loạt, không quảng cáo.
2. **Bạn tự giữ dữ liệu.** App chạy trên máy chủ của bạn, bằng tài khoản của bạn. Dự án này không có máy chủ chung, không nhận tin nhắn hay mật khẩu nào của bạn. Đổi lại, máy chủ bị lộ là tin nhắn bị lộ: đặt mật khẩu mạnh, cập nhật máy đều.
3. **Ghi âm cuộc gọi phải báo cho người bên kia.** App luôn đọc câu "cuộc gọi này được ghi âm" khi ghi cuộc gọi trong app, xin đừng gỡ câu đó. Ghi âm bằng chương trình trên Windows thì không có câu báo, bạn phải tự nói.
4. **Tin nhắn có của người khác.** Chỉ cài cho tài khoản của chính bạn. Đừng dùng để theo dõi người khác.
5. **Cài trợ lý AI là tin nhắn có đi tới Anthropic (Claude), kể cả lúc bạn không hỏi gì.** Khi bạn hỏi, app gửi các tin liên quan. Ngoài ra cứ 10 tới 60 phút app tự gửi mấy tin cuối của các cuộc chưa trả lời để xếp mục "đang chờ", và gửi tin 24 giờ qua khi soạn bản nhắc hằng ngày. Tắt phần tự gửi hoặc tắt từng tài khoản, từng cuộc trò chuyện được, xem mục [Trợ lý AI](#trợ-lý-ai). Không cài Claude thì không có gì được gửi, các phần khác vẫn chạy.
6. Phần mềm cho không, không bảo hành. Bạn tự chịu rủi ro khi dùng.

## Làm được gì

- **Zalo**: nhận và gửi chữ, ảnh, tệp, tin thoại, nhãn dán, trả lời, thả cảm xúc, thu hồi, nhóm, danh bạ, ghim, bình chọn. Tối đa 5 nick.
- **Mail**: Google, Microsoft 365 và mail công ty qua IMAP. Tối đa 5 hộp thư.
- **Telegram**: đọc và trả lời. Tối đa 5 tài khoản.
- **Hôm nay**: ai đang chờ trả lời, việc quá hạn, lịch trong ngày.
- **Kho**: mọi ảnh, video, tệp, link từ mọi nguồn, có tìm và lọc.
- **Kho dự phòng trên Telegram**: tin và tệp được mã hoá trên máy chủ rồi cất vào một kênh riêng trong Telegram của bạn. Máy chủ hỏng thì cài máy mới và lấy lại.
- **Trợ lý**: hỏi "tuần trước ai gửi báo giá cáp", tóm tắt nhóm, soạn bản nhắc buổi sáng (cần Claude).
- **Đọc chữ trong ảnh, chép tin thoại ra chữ**: chạy ngay trên máy chủ của bạn (cài thêm).
- **Gọi Zalo trong app và ghi âm**: phần thử nghiệm, mới thử với cuộc gọi giả lập.

Không làm được: Nhật ký Zalo, ZaloPay, mini app, vị trí trực tiếp.

## Cần có

| | |
|---|---|
| Máy chủ | Linux có systemd, thử trên Ubuntu. RAM 2 GB là chạy được, 4 GB nếu dùng đọc ảnh và chép tin thoại. Ổ đĩa còn trống ít nhất 20 GB |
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

Xong thì thấy dòng `active (running)`. Mã nằm ở `~/mot-moi`, dữ liệu ở `~/mot-moi-data`.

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

Giữ cửa sổ đó mở, vào http://localhost:8787. Đặt mật khẩu (ít nhất 8 ký tự) rồi đăng nhập Telegram để làm kho dự phòng. App hỏi `api_id` và `api_hash`: lấy ở https://my.telegram.org/apps, của ai người đó tạo. App đưa một **mã khôi phục**, chép ra giấy.

Không muốn dùng Telegram thì tắt bước này. Khi đó tin và tệp chỉ nằm trên máy chủ, hãy tự sao lưu `~/mot-moi-data`:

```bash
mkdir -p ~/.config/systemd/user/mot-moi.service.d
printf '[Service]\nEnvironment=MM_TELE=0\n' > ~/.config/systemd/user/mot-moi.service.d/tele.conf
systemctl --user daemon-reload && systemctl --user restart mot-moi
```

### Bước 5. Nối Zalo và mail

Vào **Cài đặt**, mục **Tài khoản**.

- **Zalo**: bấm Nối, dùng Zalo trên điện thoại quét mã QR. Mỗi nick chỉ có một phiên Zalo Web: đang mở Zalo Web ở nơi khác thì nơi đó bị thoát.
- **Gmail**: tạo [mật khẩu ứng dụng](https://myaccount.google.com/apppasswords) (cần bật xác minh 2 bước), không dùng mật khẩu Google thường.
- **Microsoft 365**: người quản trị mail của công ty phải tạo mã ứng dụng cho bạn.
- **Mail khác**: nhập địa chỉ và mật khẩu, app tự dò máy chủ.

Gửi tin từ app tắt sẵn, bật trong **Cài đặt**, mục **Gửi tin từ app**.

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

- **Tự xếp cuộc đang chờ trả lời**: bật sẵn. Tắt thì app không tự gửi tin đi nữa, chỉ đoán bằng luật có sẵn trên máy chủ.
- **Trợ lý được đọc**: tắt từng tài khoản. Zalo và mail bật sẵn, Telegram tắt sẵn. Muốn tắt riêng một cuộc trò chuyện thì mở cuộc đó, xem mục Tuỳ chọn.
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

Dùng [whisper.cpp](https://github.com/ggml-org/whisper.cpp). Mô hình nặng khoảng 570 MB, máy 2 nhân chép một tin thoại mất chừng nửa phút.

```bash
sudo apt-get install -y cmake g++
git clone --depth 1 https://github.com/ggml-org/whisper.cpp ~/whisper.cpp && cd ~/whisper.cpp
cmake -B build -DBUILD_SHARED_LIBS=OFF -DCMAKE_BUILD_TYPE=Release && cmake --build build -j2 --target whisper-cli
bash models/download-ggml-model.sh large-v3-turbo-q5_0
bash models/download-vad-model.sh silero-v5.1.2
mkdir -p ~/whisper/bin && cp build/bin/whisper-cli ~/whisper/bin/
mv models/ggml-large-v3-turbo-q5_0.bin models/ggml-silero-v5.1.2.bin ~/whisper/
mkdir -p ~/.config/systemd/user/mot-moi.service.d
printf '[Service]\nEnvironment=MM_WHISPER=%%h/whisper\n' > ~/.config/systemd/user/mot-moi.service.d/whisper.conf
systemctl --user daemon-reload && systemctl --user restart mot-moi
```

### Bot zalo-tg

[pvl2k3/zalo-tg](https://github.com/pvl2k3/zalo-tg) chuyển từng cuộc trò chuyện Zalo thành một chủ đề trong nhóm Telegram, và tự lọc việc cần làm. Cài bot ở `~/zalo-tg` **trước khi** chạy `cai.sh` thì app tự nhận: Zalo 1 là nick của bot, tin và việc bot đọc được sẽ hiện trong app. Không có bot thì app tự nối Zalo như bước 5.

### Ghi âm cuộc gọi Zalo trên Windows

Trong app, vào **Cài đặt**, mục **Gọi và ghi âm**, tải `GhiAmZalo.exe` rồi dán mã nối. Chương trình chưa có chữ ký số nên Windows sẽ cảnh báo. Mã nguồn và cách tự dựng ở [`may-tinh`](may-tinh). Nhớ báo cho người bên kia biết bạn đang ghi.

## Cập nhật, sao lưu, gỡ

**Cập nhật.** Dữ liệu giữ nguyên, bản cũ nằm ở `~/mot-moi.cu`:

```bash
cd ~/nguon-mot-moi && git pull && bash cai-dat/cai.sh
```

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
systemctl --user disable --now mot-moi
rm -rf ~/mot-moi ~/mot-moi.cu ~/nguon-mot-moi ~/.config/systemd/user/mot-moi.service*
```

Lệnh cuối xoá toàn bộ tin nhắn và tệp trên máy chủ, **không lấy lại được**:

```bash
rm -rf ~/mot-moi-data
```

Chuyển sang máy chủ mới: cài lại từ bước 1, đăng nhập đúng tài khoản Telegram đang giữ kho, nhập mật khẩu cũ hoặc mã khôi phục. Zalo và mail phải nối lại.

## Hay gặp

| Hiện tượng | Cách xử lý |
|---|---|
| `http://localhost:8787` không mở được | Cửa sổ SSH đã đóng, hoặc app chưa chạy. Xem `systemctl --user status mot-moi` |
| App tắt khi thoát máy chủ | `sudo loginctl enable-linger $USER` |
| Zalo cứ bị thoát | Đang mở Zalo Web ở nơi khác bằng cùng nick, hoặc nick đó đang chạy bot |
| Từ ngoài vào báo chưa bật mã 2 lớp | Mở app qua đường hầm SSH rồi bật trong Cài đặt |
| Lấy chứng chỉ https không được | Cổng 80, 443 chưa mở ở trang quản lý của nhà cung cấp, hoặc tên miền chưa trỏ đúng IP |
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

Biến cấu hình: `MM_PORT` (8787), `MM_DATA` (thư mục dữ liệu), `MM_BOT` (thư mục bot, để trống là không dùng), `MM_TELE=0` (không bắt đăng nhập Telegram), `MM_MAU` (mô hình đọc ảnh), `MM_WHISPER` (thư mục Whisper), `CLAUDE_BIN` (chỗ để `claude`).

Báo lỗi thì mở [Issues](https://github.com/pvl2k3/mot-moi/issues). **Đừng dán nhật ký còn tên người, số điện thoại, tin nhắn hay mã bí mật.**

## Giấy phép

[MIT](LICENSE): dùng, sửa, chia sẻ thoải mái, giữ lại dòng bản quyền. Phần lấy từ dự án khác ghi ở [NOTICE.md](NOTICE.md). Dự án không liên quan tới Zalo, VNG, Telegram, Google, Microsoft hay Anthropic.
