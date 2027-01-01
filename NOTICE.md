# Phần của người khác dùng trong Một mối

## Cách gọi Zalo

`lib/goi-ma.mjs`, `lib/goi-noi.mjs`, `lib/goi-zalo.mjs` và các bộ mẫu trong `test/goi/` viết lại theo hai dự án sau, cả hai dùng giấy phép BSD 3 điều khoản:

- zcall-web, https://github.com/collyn/zcall-web. Copyright (c) 2026, zcall-web contributors
- zalo-for-linux, https://github.com/VN-Linux-Family/zalo-for-linux. Copyright (c) 2024-now doandat943 and Việt Nam Linux Family

```
Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are met:

1. Redistributions of source code must retain the above copyright notice, this
   list of conditions and the following disclaimer.

2. Redistributions in binary form must reproduce the above copyright notice,
   this list of conditions and the following disclaimer in the documentation
   and/or other materials provided with the distribution.

3. Neither the name of the copyright holder nor the names of its
   contributors may be used to endorse or promote products derived from
   this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE
FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER
CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY,
OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```

## Đọc mã QR

`public/jsqr.js` là jsQR 1.4.0, https://github.com/cozmo/jsQR, giấy phép Apache-2.0 (http://www.apache.org/licenses/LICENSE-2.0). Chép nguyên bản dựng sẵn từ gói npm `jsqr`, chỉ thêm một dòng ghi chú ở đầu.

## Bộ mã tiếng Opus

Gói npm `libopus-wasm` (MIT, Copyright (c) 2026 openclaw), bên trong là libopus của Xiph.Org (BSD). Nguyên văn giấy phép nằm trong `node_modules/libopus-wasm/LICENSE` và `THIRD_PARTY_NOTICES.md`.

## Nghe tiếng Việt

Gói npm `sherpa-onnx-node` 2.0.4 của dự án [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx), giấy phép Apache-2.0, bên trong có ONNX Runtime (MIT, Copyright (c) Microsoft Corporation). Mô hình [viet-asr](https://huggingface.co/coflar-ai/viet-asr), giấy phép Apache-2.0, không kèm trong gói app: `cai-dat/lay-mau-nghe.mjs` tải từ Hugging Face rồi so mã băm. Nguyên văn Apache-2.0: https://www.apache.org/licenses/LICENSE-2.0

## Câu báo ghi âm

`public/tieng/ghi-am.wav` do Piper đọc bằng giọng `vi_VN-vais1000-medium`. Giọng này học từ bộ tiếng VAIS-1000 (Quoc Truong Do, https://ieee-dataport.org/documents/vais-1000-vietnamese-speech-synthesis-corpus), giấy phép CC BY 4.0. Đã đổi về 16 kHz và cắt khoảng lặng.

## Phông chữ

`public/font/` là Be Vietnam Pro, Copyright 2021 The Be Vietnam Pro Project Authors (https://github.com/bettergui/BeVietnamPro), giấy phép SIL Open Font License 1.1, nguyên văn ở `public/font/OFL.txt`.

## Mô hình đọc chữ trong ảnh

Không nằm trong mã nguồn mà ở nhánh `mau-doc-anh`, tệp `mau-doc-anh.tgz`: PP-OCRv6 của PaddleOCR (https://github.com/PaddlePaddle/PaddleOCR) do RapidOCR (https://github.com/RapidAI/RapidOCR) đổi sang ONNX, và dữ liệu tiếng Việt, tiếng Anh của Tesseract (https://github.com/tesseract-ocr/tessdata_best, bản `4.0.0_best_int` lấy từ gói npm `@tesseract.js-data/vie` và `@tesseract.js-data/eng`). Cả hai theo giấy phép Apache 2.0.

## Zalo

Đường gọi Zalo dùng thư viện zca-js (https://github.com/RFS-ADRENO/zca-js, MIT). Phần zca-js chưa có thì tên đường gọi và tham số tìm ra bằng cách xem Zalo Web hoạt động. Kho này không kèm tệp chương trình nào của Zalo.

## Nối Messenger

`mess/cau-mess-amd64` và `mess/cau-mess-arm64` là một chương trình riêng, giấy phép AGPL-3.0, dùng [mautrix-meta](https://github.com/mautrix/meta) (AGPL-3.0, Copyright (c) Tulir Asokan và những người đóng góp, bản có sửa, phần sửa ghi trong `mautrix-meta.diff`), [mautrix-go](https://github.com/mautrix/go) và [whatsmeow](https://github.com/tulir/whatsmeow) (MPL-2.0), [go-sqlite3](https://github.com/ncruces/go-sqlite3) (MIT, Copyright (c) 2023 Nuno Cruces) và các thư viện ghi trong `go.mod`. Mã nguồn đầy đủ của nó, kèm nguyên văn giấy phép và cách dựng, nằm trong [`mess/nguon`](mess/nguon). Dựng lại bằng Go 1.27.5 theo lệnh trong đó thì ra đúng từng byte hai tệp trên. App chỉ mở nó thành tiến trình riêng và trao đổi qua stdin, stdout.

## Nối WeChat

App nói chuyện qua HTTP với [agent-wechat](https://github.com/thisnick/agent-wechat) bản 4.15.0, giấy phép MIT, Copyright (c) 2026 Nick Yu and contributors. Gói app không kèm chương trình này: `cai-dat/wechat-pc/cai.ps1` tải bản phát hành chính thức về máy tính của người dùng rồi so mã băm. `lib/wechat.mjs` và chương trình giả để thử (`test/gia-wx.mjs`) viết theo tài liệu và mã nguồn của nó.
