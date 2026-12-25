// Thợ đổi dạng nhãn dán, chạy thành tiến trình riêng cho từng cái: hình lạ do người khác gửi mà làm nó hỏng thì app không hỏng theo.
// Việc nhận qua dòng lệnh: { loai: 'a' Lottie nén (.tgs), 'v' video (.webm), 's' ảnh đứng yên, 'z' dải khung hình của Zalo, 'w' ảnh động webp;
//   vao, ra, dang: 'webp' | 'gif' | 'webm' | 'png', co: cạnh ảnh ra, nen: có đặt lên nền trắng không, ms: một khung của dải Zalo hiện bao lâu }
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { gunzipSync } from 'node:zlib';

const v = JSON.parse(process.argv[2]), C = Number(v.co) || 256, FF = v.ffmpeg || 'ffmpeg', MB = 1048576;
/** Telegram chỉ nhận nhãn dán động dài tới 3 giây */
const DAI = v.dang === 'webm' ? 2.9 : 10;
const RA = {
  webp: ['-c:v', 'libwebp_anim', '-loop', '0', '-q:v', '72', '-compression_level', '2', '-f', 'webp'],
  gif: ['-filter_complex', 'split[a][b];[a]palettegen=max_colors=160:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4', '-loop', '0', '-f', 'gif'],
  webm: ['-c:v', 'libvpx-vp9', '-pix_fmt', 'yuva420p', '-b:v', '420k', '-deadline', 'realtime', '-cpu-used', '6', '-an', '-f', 'webm'],
  png: ['-frames:v', '1', '-c:v', 'png', '-f', 'image2', '-update', '1'],
};
/** Nhãn dán động gửi lên Telegram không được nặng quá 256 KB: nặng quá thì làm lại với mức thấp hơn */
const NHE = ['420k', '200k', '90k'], TOI = 250 * 1024;
const ff = (a, ghi) => new Promise((ok, ko) => {
  const p = spawn(FF, ['-y', '-loglevel', 'error', ...a], { stdio: [ghi ? 'pipe' : 'ignore', 'ignore', 'pipe'] }); let err = ''; p.stderr.setEncoding('utf8').on('data', d => { err = (err + d).slice(-300); }); p.on('error', ko); p.on('close', c => (c ? ko(new Error(err.trim() || `ffmpeg ${c}`)) : ok()));
  if (ghi) { p.stdin.on('error', () => {}); ghi(p.stdin).then(() => p.stdin.end(), e => { p.kill('SIGKILL'); ko(e); }); }
});
/** Đặt ảnh w x h vừa khít vào ô vuông C, đứng giữa */
const khop = (w, h) => { const k = Math.min(C / w, C / h), W = w * k, H = h * k; return [(C - W) / 2, (C - H) / 2, W, H]; };

/** Tách ảnh động webp ra từng khung (ffmpeg không đọc được loại này): mỗi khung bọc lại thành một ảnh webp riêng */
const khungWebp = b => {
  const K = [], s24 = p => b.readUIntLE(p, 3); let w = 0, h = 0;
  for (let p = 12; p + 8 <= b.length;) {
    const t = b.toString('latin1', p, p + 4), n = b.readUInt32LE(p + 4), d = p + 8; if (d + n > b.length) break;
    if (t === 'VP8X') { w = s24(d + 4) + 1; h = s24(d + 7) + 1; }
    if (t === 'ANMF' && n > 24 && K.length < 400) {
      const W = s24(d + 6) + 1, H = s24(d + 9) + 1, trong = b.subarray(d + 16, d + n), dau = Buffer.alloc(18); dau.write('VP8X', 'latin1'); dau.writeUInt32LE(10, 4); dau[8] = 0x10; dau.writeUIntLE(W - 1, 12, 3); dau.writeUIntLE(H - 1, 15, 3);
      const than = trong.toString('latin1', 0, 4) === 'ALPH' ? Buffer.concat([dau, trong]) : trong, vo = Buffer.alloc(12); vo.write('RIFF', 'latin1'); vo.writeUInt32LE(than.length + 4, 4); vo.write('WEBP', 8, 'latin1');
      K.push({ x: s24(d) * 2, y: s24(d + 3) * 2, W, H, ms: s24(d + 12) || 100, xoa: b[d + 15] & 1, thay: b[d + 15] & 2, b: Buffer.concat([vo, than]) });
    }
    p = d + n + (n & 1);
  }
  if (!K.length || !w || w * h > 4e6) throw new Error('ảnh lạ'); return { w, h, K };
};

const lam = async () => { for (const [i, m] of (v.dang === 'webm' ? NHE : ['']).entries()) { if (m) RA.webm[5] = m; await lam1(); if (!m || i === NHE.length - 1 || fs.statSync(v.ra).size <= TOI) return; } };
const lam1 = async () => {
  if (v.loai === 'v') {
    const thu = `scale=${C}:${C}:force_original_aspect_ratio=decrease:flags=bicubic,fps=20,format=rgba,pad=${C}:${C}:(ow-iw)/2:(oh-ih)/2:color=black@0`, [k, x, ...con] = RA[v.dang];
    // Bộ giải mã có sẵn của ffmpeg bỏ mất phần trong suốt, phải dùng libvpx
    const loc = v.nen ? `[0:v]${thu}[f];color=white:s=${C}x${C}:r=20[n];[n][f]overlay=shortest=1,format=rgb24` : `[0:v]${thu}`;
    return ff(['-c:v', 'libvpx-vp9', '-t', String(DAI), '-i', v.vao, ...(k === '-filter_complex' ? [k, `${loc}[r];[r]${x}`, ...con] : ['-filter_complex', loc, k, x, ...con]), v.ra]);
  }
  const { createCanvas, loadImage, LottieAnimation } = await import('@napi-rs/canvas'), cv = createCanvas(C, C), g = cv.getContext('2d'); let n = 1, fps = 10, ve;
  if (v.loai === 'a') {
    const b = fs.readFileSync(v.vao), a = LottieAnimation.loadFromData(b[0] === 0x1f ? gunzipSync(b, { maxOutputLength: 24 * MB }) : b), [x, y, width, height] = khop(a.width || 512, a.height || 512); const dai = Math.min(a.duration || 0, DAI);
    fps = Math.min(20, a.fps || 20); n = Math.max(1, Math.round(dai * fps)); ve = i => { a.seekTime(Math.min(i / fps, Math.max(0, a.duration - 0.001))); a.render(g, { x, y, width, height }); };
  } else if (v.loai === 'w') {
    const { w, h, K } = khungWebp(fs.readFileSync(v.vao)), nen = createCanvas(w, h), c = nen.getContext('2d'), o = khop(w, h); for (const k of K) k.anh = await loadImage(k.b);
    const tong = Math.min(DAI, K.reduce((s, k) => s + k.ms, 0) / 1000); fps = 20; n = K.length > 1 ? Math.max(1, Math.round(tong * fps)) : 1; let i = -1, het = 0; g.imageSmoothingQuality = 'high';
    const toi = () => { const cu = K[i]; if (cu?.xoa) c.clearRect(cu.x, cu.y, cu.W, cu.H); const k = K[++i]; if (k.thay) c.clearRect(k.x, k.y, k.W, k.H); c.drawImage(k.anh, k.x, k.y); het += k.ms; }; toi();
    ve = j => { while (i < K.length - 1 && j / fps * 1000 >= het) toi(); g.drawImage(nen, ...o); };
  } else {
    const a = await loadImage(fs.readFileSync(v.vao)), co = v.loai === 'z' ? a.height : a.width; if (!(co > 0) || a.width * a.height > 40e6) throw new Error('ảnh lạ');
    n = v.loai === 'z' ? Math.max(1, Math.floor(a.width / co)) : 1; fps = 1000 / (v.ms || 100); if (n / fps > DAI) fps = n / DAI; const o = khop(co, a.height); g.imageSmoothingQuality = 'high'; ve = i => g.drawImage(a, i * co, 0, co, a.height, ...o);
  }
  const khung = i => { g.clearRect(0, 0, C, C); if (v.nen) { g.fillStyle = '#fff'; g.fillRect(0, 0, C, C); } ve(i); };
  if (v.dang === 'png' || (n === 1 && v.dang === 'webp')) { khung(0); return fs.writeFileSync(v.ra, v.dang === 'png' ? cv.toBuffer('image/png') : cv.toBuffer('image/webp', 90)); }
  await ff(['-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${C}x${C}`, '-r', String(fps), '-i', 'pipe:0', ...RA[v.dang], v.ra], async s => { for (let i = 0; i < n; i++) { khung(i); if (!s.write(Buffer.from(g.getImageData(0, 0, C, C).data.buffer))) await new Promise((ok, ko) => { s.once('drain', ok); s.once('error', ko); }); } });
};
lam().then(() => process.exit(0), e => { process.stderr.write(String(e.message || e).slice(0, 300)); process.exit(1); });
