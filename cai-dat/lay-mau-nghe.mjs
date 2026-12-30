// Lấy mô hình nghe tiếng Việt (78 MB) về thư mục mau/nghe trong dữ liệu của app: "node cai-dat/lay-mau-nghe.mjs". Chạy một lần cho mỗi máy chủ, app đang mở cũng nhận ngay, không phải khởi động lại.
// Tệp nào đã có và đúng mã băm thì bỏ qua. Tải sai mã băm thì bỏ, không để lại tệp dở. Đặt MM_MAU nếu thư mục mô hình không nằm trong dữ liệu của app.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { Readable } from 'node:stream';
import { noiDuLieu } from './noi-du-lieu.mjs';

const GOC = 'https://huggingface.co/coflar-ai/viet-asr/resolve/49150f8afd7d27527420fd172ae84d965e1b55d4/int8/';
const T = {
  'encoder.int8.onnx': '571b7801b887b1ec65630ef3adcf6c3fed610ccdaf4b8c4f8af9d2bbe558331d', 'decoder.int8.onnx': '7158b5a057fc56a03df5a95ebc5307d5a58bd67c3180b80c4068056104a9d41c',
  'joiner.int8.onnx': '857ed7495ac0d7b109fe881a45ed56e0b54de279adc35c9364bfc721358f599a', 'tokens.txt': 'bcf511255ff5a63c6572885accac84265203fba0be304b7243cb912c3975d1e4',
};
const bam = async f => { const h = crypto.createHash('sha256'); for await (const b of fs.createReadStream(f)) h.update(b); return h.digest('hex'); };
const D = path.join(process.env.MM_MAU || path.join(noiDuLieu(), 'mau'), 'nghe'); fs.mkdirSync(D, { recursive: true, mode: 0o700 });
for (const [ten, ma] of Object.entries(T)) {
  const f = path.join(D, ten), t = `${f}.tai`; if (fs.existsSync(f) && await bam(f) === ma) { console.log(`Đã có ${ten}`); continue; }
  for (let lan = 1; ; lan++) {
    try {
      const r = await fetch(GOC + ten); if (!r.ok) throw new Error(`máy chủ mô hình trả ${r.status}`); await fs.promises.writeFile(t, Readable.fromWeb(r.body), { mode: 0o600 });
      if (await bam(t) !== ma) throw new Error('mã băm không khớp'); fs.renameSync(t, f); console.log(`Đã tải ${ten}`); break;
    } catch (e) {
      fs.rmSync(t, { force: true }); const s = e.cause?.message || e.message; if (lan === 4) { console.error(`Không lấy được ${ten}: ${s}`); process.exit(1); }
      console.error(`${ten}: ${s}, thử lại sau ${lan * 5} giây`); await new Promise(k => setTimeout(k, lan * 5000));
    }
  }
}
console.log(`Xong, mô hình nằm ở ${D}`);
if (spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' }).error) console.log('Máy này chưa có ffmpeg, cài thêm thì app mới nghe được tin thoại.');
