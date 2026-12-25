// Ảnh gốc từ Zalo có tấm hơn trăm triệu điểm, mở nguyên tấm tốn cả nửa GB bộ nhớ dù chỉ cần bản nhỏ.
// Tấm nào lớn quá thì ffmpeg thu lại ở một tiến trình riêng, làm xong là trả hết bộ nhớ cho máy.
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { coAnh, huongAnh } from './norm.mjs';

const LON = 30e6, DAU = 512 * 1024;
/** ffmpeg không ghi chiều xoay vào tệp mới nên chép lại chiều xoay của ảnh gốc vào đầu tệp */
export const gheHuong = (b, h) => {
  if (!(h > 1 && h < 9) || b.length < 4 || b.readUInt16BE(0) !== 0xffd8) return b;
  const e = Buffer.from('ffe1002245786966000049492a00080000000100120103000100000000000000' + '00000000', 'hex'); e.writeUInt16LE(h, 28); return Buffer.concat([b.subarray(0, 2), e, b.subarray(2)]);
};
const thu = (f, a, han = 60_000) => new Promise(ok => {
  const c = [], p = spawn('ffmpeg', ['-v', 'error', '-threads', '1', '-noautorotate', ...a, '-i', f, '-frames:v', '1', '-vf', 'scale=5000:5000:force_original_aspect_ratio=decrease', '-q:v', '2', '-f', 'mjpeg', '-'], { stdio: ['ignore', 'pipe', 'ignore'] }), t = setTimeout(() => p.kill('SIGKILL'), han);
  p.stdout.on('data', d => c.push(d)); p.on('error', () => { clearTimeout(t); ok(null); }); p.on('close', m => { clearTimeout(t); ok(m === 0 && c.length ? Buffer.concat(c) : null); });
});
/** Đọc tệp ảnh để vẽ lại cỡ nhỏ hoặc đọc chữ. Ảnh thường thì đưa nguyên tệp, ảnh quá lớn thì đưa bản cạnh dài 5000 điểm; ffmpeg không làm được thì vẫn đưa nguyên tệp. */
export async function docAnh(f) {
  const h = await fs.promises.open(f), d = Buffer.alloc(DAU); let n; try { n = (await h.read(d, 0, DAU, 0)).bytesRead; } finally { await h.close(); } const b = d.subarray(0, n), k = coAnh(b);
  if (k && k.width * k.height > LON) { const jpg = b.readUInt16BE(0) === 0xffd8, lo = Math.max(0, Math.min(3, Math.floor(Math.log2(Math.max(k.width, k.height) / 5000)))), nho = await thu(f, jpg && lo ? ['-lowres', String(lo)] : []); if (nho) return jpg ? gheHuong(nho, huongAnh(b)) : nho; }
  return fs.promises.readFile(f);
}
