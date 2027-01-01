// Xem nhanh một tệp video bằng ffmpeg: dài bao lâu, khung hình cỡ nào, nén kiểu gì, và lấy một khung hình làm ảnh bìa.
import { spawn } from 'node:child_process';
import { coAnh } from './norm.mjs';

/** Chạy ffmpeg, trả { ma: mã thoát, ra: dữ liệu ra, loi: chữ ở luồng lỗi } */
const chay = (a, han) => new Promise(ok => {
  const c = [], p = spawn('ffmpeg', ['-hide_banner', '-nostdin', ...a], { stdio: ['ignore', 'pipe', 'pipe'] }), h = setTimeout(() => p.kill('SIGKILL'), han); let loi = '';
  p.stdout.on('data', d => c.push(d)); p.stderr.setEncoding('utf8').on('data', d => { if (loi.length < 20_000) loi += d; }); p.on('error', () => { clearTimeout(h); ok({ ma: -1, ra: null, loi }); }); p.on('close', ma => { clearTimeout(h); ok({ ma, ra: Buffer.concat(c), loi }); });
});
export const LA_PHIM = /\.(mp4|mov|m4v)$/i;
/** Trả { ma: kiểu nén, w, h, giay, bia } hoặc null khi không đọc được. Video quay dọc thì w, h đã đổi chỗ cho đúng chiều người xem thấy. */
export async function xemPhim(f) {
  const { loi } = await chay(['-i', f], 15_000), v = /Stream #\S+.*?: Video: (\w+).*?[ ,](\d{2,5})x(\d{2,5})/.exec(loi), d = /Duration: (\d+):(\d\d):(\d\d(?:\.\d+)?)/.exec(loi); if (!v || !d) return null;
  const giay = d[1] * 3600 + d[2] * 60 + Number(d[3]), b = await chay(['-loglevel', 'error', '-ss', String(Math.min(.5, giay / 2)), '-i', f, '-frames:v', '1', '-vf', "scale='min(1280,iw)':-2", '-q:v', '3', '-f', 'mjpeg', '-'], 20_000), co = b.ra?.length && coAnh(b.ra); if (!co) return null;
  let [w, h] = [Number(v[2]), Number(v[3])]; if ((w > h) !== (co.width > co.height)) [w, h] = [h, w]; return { ma: v[1].toLowerCase(), w, h, giay, bia: b.ra };
}
/** Đổi vỏ .mov, .m4v sang .mp4, không nén lại nên nhanh và không giảm chất lượng. Phần mục lục để ở đầu tệp thì bên nhận vừa tải vừa xem được. */
export const sangMp4 = async (f, ra) => (await chay(['-y', '-loglevel', 'error', '-i', f, '-map', '0:v:0', '-map', '0:a:0?', '-c', 'copy', '-movflags', '+faststart', '-f', 'mp4', ra], 60_000)).ma === 0;
