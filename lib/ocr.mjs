// Đọc chữ trong ảnh trên máy chủ, không gửi ảnh đi đâu, không tốn lượt trợ lý.
// PP-OCRv6 tìm chỗ có chữ và đọc số, chữ Hoa, chữ Anh; nó không có dấu tiếng Việt nên Tesseract đọc lại từng dòng để lấy dấu.
import fs from 'node:fs';
import path from 'node:path';
import * as ort from 'onnxruntime-node';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { createWorker } from 'tesseract.js';

const HAN = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/, CHU = /\p{L}/u;
export const boDau = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');
const tron = (n, b) => Math.max(b, Math.round(n / b) * b);

/** Các vùng có chữ, mỗi vùng là hình chữ nhật có thể nghiêng: tâm, rộng, cao, góc */
const vungChu = (p, W, H, { nguong = .25, diem = .5, no = 1.6 } = {}) => {
  const nhan = new Uint8Array(W * H), st = new Int32Array(W * H), o = [];
  for (let s = 0; s < W * H; s++) {
    if (nhan[s] || p[s] < nguong) continue; let n = 0, k = 0; st[n++] = s; nhan[s] = 1; let sx = 0, sy = 0, sp = 0, xx = 0, yy = 0, xy = 0;
    while (k < n) { const i = st[k++], x = i % W, y = (i - x) / W; sx += x; sy += y; sp += p[i]; xx += x * x; yy += y * y; xy += x * y; for (const [j, ok] of [[i - 1, x > 0], [i + 1, x < W - 1], [i - W, y > 0], [i + W, y < H - 1]]) if (ok && !nhan[j] && p[j] >= nguong) { nhan[j] = 1; st[n++] = j; } }
    if (n < 12 || sp / n < diem) continue; const mx = sx / n, my = sy / n, a = xx / n - mx * mx, b = yy / n - my * my, c = xy / n - mx * my, det = Math.sqrt((a - b) ** 2 + 4 * c * c);
    let g = det > .5 * (a + b) ? .5 * Math.atan2(2 * c, a - b) : 0; if (Math.abs(g) < .008) g = 0; const co = Math.cos(g), si = Math.sin(g); let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
    for (let i = 0; i < n; i++) { const x = st[i] % W, y = (st[i] - x) / W, u = x * co + y * si, v = -x * si + y * co; if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v; }
    const w = u1 - u0 + 1, h = v1 - v0 + 1; if (Math.min(w, h) < 3) continue; const d = w * h * no / (2 * (w + h)), U = (u0 + u1) / 2, V = (v0 + v1) / 2; o.push({ x: U * co - V * si, y: U * si + V * co, w: w + 2 * d, h: h + 2 * d, g });
  } return o;
};

/** Paddle gặp nguyên âm có dấu lạ thì bỏ luôn chữ đó: Tuần thành Tun. Bản kia có thêm đúng nguyên âm bị thiếu thì tin bản kia. */
const rotNguyenAm = (p, t) => { if (t.length <= p.length || p.length < 2) return false; let i = 0; for (const c of t) { if (c === p[i]) i++; else if (!/[aeiouy]/i.test(c)) return false; } return i === p.length; };
/** Có khi nó chỉ giữ được một hai chữ cái của từ có dấu: "đọc" còn "đ", "lại" còn "i". Những chữ bị thiếu phải có chữ mang dấu thì mới tin bản kia. */
const rotChuDau = (p, t) => { const a = [...boDau(p.toLowerCase())], b = [...t.toLowerCase()]; if (b.length > 7 || !CHU.test(p)) return false; let i = 0, co = false; for (const c of b) if (boDau(c) === a[i]) i++; else if (/[^\x20-\x7e]/.test(c)) co = true; return co && i === a.length; };
/** Xếp thẳng hàng hai bản đọc: từng cặp [chỗ trong p, chỗ trong t], -1 là bên đó không có. Trả null nếu bỏ dấu làm lệch số chữ. */
const canh = (p, t) => {
  const A = [...p], B = [...t], n = A.length, m = B.length, a = boDau(p.toLowerCase()), b = boDau(t.toLowerCase()); if ([...a].length !== n || [...b].length !== m) return null; const D = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1)), x = [...a], y = [...b];
  const gia = (i, j) => (x[i] === y[j] ? 0 : x[i] === ' ' || y[j] === ' ' ? 2 : 1.5);
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) D[i][j] = !i ? j * 10 : !j ? i * 10 : Math.min(D[i - 1][j] + 10, D[i][j - 1] + 10, D[i - 1][j - 1] + gia(i - 1, j - 1) * 10);
  const cap = []; for (let i = n, j = m; i || j;) { if (i && j && D[i][j] === D[i - 1][j - 1] + gia(i - 1, j - 1) * 10) cap.push([--i, --j]); else if (i && D[i][j] === D[i - 1][j] + 10) cap.push([--i, -1]); else cap.push([-1, --j]); } return { cap: cap.reverse(), A, B, x, y };
};
/** Tesseract hay bỏ hẳn một khúc khác màu trong dòng, như đường link màu xanh đứng giữa chữ trắng. Trả khúc p có mà t không có, nới ra cho tròn từ: [từ, tới] trong p, và [từ, tới] là chỗ thay trong t. */
export const khucHut = (p, t) => {
  const r = canh(p, t); if (!r) return null; let tot = null, tu = -1, n = 0, j0 = 0, j = 0; const chot = den => { if (n >= 6 && (!tot || n > tot.n)) tot = { tu, den, n, j: j0 }; tu = -1; n = 0; };
  for (const [i, k] of r.cap) { if (i >= 0 && k < 0) { if (tu < 0) { tu = i; j0 = j; } if (r.A[i] !== ' ') n++; } else if (!(tu >= 0 && r.A[i] === ' ')) chot(i < 0 ? tu + n : i); if (k >= 0) j = k + 1; } chot(r.A.length);
  if (!tot) return null; let { tu: a, den: b } = tot; while (r.A[a] === ' ') a++; const a0 = a, b0 = b, { B } = r, chu = i => i >= 0 && i < B.length && B[i] !== ' '; while (a && r.A[a - 1] !== ' ') a--; while (b < r.A.length && r.A[b] !== ' ' && r.A[b - 1] !== ' ') b++;
  let c = tot.j, e = tot.j; const giua = chu(c - 1) && chu(c); if (a < a0 || giua) while (chu(c - 1)) c--; if (b > b0 || giua) while (chu(e)) e++; return [a, b, c, e];
};
/** Ghép hai bản đọc của cùng một dòng: số lấy theo Paddle, chữ có dấu lấy theo Tesseract */
export const ghep = (p, t, d = 0) => giuDong(p, ghep0(p, t, d));
/** Chữ "đ" đứng ngay sau số tiền: Tesseract hay đọc thành "d", "đc", "đị". Paddle đọc ra "đ" thì theo Paddle. */
const giuDong = (p, s) => { for (const [k, so] of p.matchAll(/(\d[\d.,]*)đ(?![\p{L}\d])/gu)) if (!s.includes(k)) s = s.replace(new RegExp(`(?<![\\d.,])${so.replace(/\./g, '\\.')}[dđ]\\p{L}?(?![\\p{L}\\d])`, 'u'), k); return s; };
const ghep0 = (p, t, d) => {
  const r = canh(p, t); if (!r) return p; const { cap, A, B, x, y } = r;
  const khuc = [[]]; for (const [i, j] of cap) { if (A[i] === ' ' && (B[j] === ' ' || j < 0) || (B[j] === ' ' && i < 0)) khuc.push([], [[i, j]], []); else khuc.at(-1).push([i, j]); }
  return khuc.map(k => { const P = k.map(([i]) => A[i] ?? '').join(''), T = k.map(([, j]) => B[j] ?? '').join(''); if (!P) return T === ' ' ? ' ' : /[\u1ea0-\u1ef9]/i.test(T) ? T : ''; if (!T) return P; if (/\d/.test(P) && (P.match(/\d/g).length * 2 >= P.replace(/[^\p{L}\d]/gu, '').length)) return P; if (!CHU.test(T) || (d >= .9 && /^[\x20-\x7e]+$/.test(P + T) && !rotNguyenAm(P, T))) return P; const giong = k.filter(([i, j]) => i >= 0 && j >= 0 && x[i] === y[j]).length / Math.max(P.length, T.length); return giong >= .34 || T.length < 3 || rotChuDau(P, T) ? T : P; }).join('').replace(/\s+/g, ' ').trim();
};

/** Hai lần đọc của Tesseract (ảnh gốc và ảnh đã làm rõ): lấy bản chắc hơn, riêng chữ nào bản kia có thêm dấu thì lấy bản kia, vì máy hay đọc rớt dấu chứ ít khi thêm dấu */
export const haiLan = (a, b) => {
  if (b.c > a.c) [a, b] = [b, a]; if (!b.t || b.c < 60) return a; const A = a.t.split(' '), B = b.t.split(' '); if (A.length !== B.length) return a;
  const dau = s => s.normalize('NFD').length + (s.match(/đ/gi)?.length || 0); return { c: a.c, t: A.map((w, i) => (boDau(w) === boDau(B[i]) && dau(B[i]) > dau(w) ? B[i] : w)).join(' ') };
};

/** Xếp các mẩu chữ thành hàng: cùng hàng thì trái qua phải, có tính cả ảnh chụp nghiêng. Mỗi mẩu được gắn số hàng. */
export const xepHang = L => {
  if (!L.length) return L; const g = [...L].filter(v => v.w > v.h * 3).map(v => v.g).sort((a, b) => a - b), goc = g[g.length >> 1] || 0, co = Math.cos(goc), si = Math.sin(goc), T = L.map(v => ({ v, x: v.x * co + v.y * si, y: -v.x * si + v.y * co, h: Math.min(v.w, v.h) })).sort((a, b) => a.y - b.y), H = [];
  for (const t of T) { const h = H.findLast(h => Math.abs(h.y - t.y) < Math.min(h.h, t.h) * .5 && !h.l.some(k => Math.abs(k.x - t.x) < (k.v.w + t.v.w) * .4)); if (h) { h.l.push(t); h.y = h.l.reduce((a, k) => a + k.y, 0) / h.l.length; h.h = Math.min(h.h, t.h); } else H.push({ y: t.y, h: t.h, l: [t] }); }
  return H.sort((a, b) => a.y - b.y).flatMap((h, i) => h.l.sort((a, b) => a.x - b.x).map(k => Object.assign(k.v, { n: i })));
};

export class DocAnh {
  constructor({ dir, tho = 2 }) { Object.assign(this, { dir, tho }); }
  async mo() {
    const f = n => path.join(this.dir, n), o = { intraOpNumThreads: 2, executionProviders: ['cpu'], logSeverityLevel: 3, enableCpuMemArena: false, enableMemPattern: false };
    [this.det, this.rec] = await Promise.all([ort.InferenceSession.create(f('PP-OCRv6_det_small.onnx'), o), ort.InferenceSession.create(f('PP-OCRv6_rec_small.onnx'), o)]); this.tu = [...fs.readFileSync(f('dict.txt'), 'utf8').replace(/\n$/, '').split('\n'), ' '];
    this.tess = await Promise.all(Array.from({ length: this.tho }, async () => { const w = await createWorker(['vie', 'eng'], 1, { langPath: this.dir, cachePath: this.dir, cacheMethod: 'none' }); await w.setParameters({ tessedit_pageseg_mode: '7' }); return w; }));
  }
  cat(im, v, cao, le = 0) {
    const doc = v.h > v.w * 1.6, w = doc ? v.h : v.w, h = doc ? v.w : v.h, k = cao / h, W = Math.max(16, Math.min(3200, Math.round(w * k))), c = createCanvas(W + 2 * le, cao + 2 * le), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.save(); x.beginPath(); x.rect(le, le, W, cao); x.clip(); x.translate(le + W / 2, le + cao / 2); x.scale(k, k); x.rotate(-(v.g + (doc ? Math.PI / 2 : 0))); x.drawImage(im, -v.x, -v.y); x.restore(); return c;
  }
  /** Tesseract chỉ quen chữ đen nền trắng: chữ mờ thì kéo tương phản, nền tối thì đảo màu. Chữ rõ trên nền sáng thì khỏi cần, trả false. */
  ro(c) {
    const x = c.getContext('2d'), I = x.getImageData(0, 0, c.width, c.height), d = I.data, n = d.length / 4, L = new Uint8Array(n), h = new Uint32Array(256), W = c.width, H = c.height, v = 10; let sl = 0;
    for (let i = 0; i < n; i++) { const g = L[i] = (d[i * 4] * 77 + d[i * 4 + 1] * 150 + d[i * 4 + 2] * 29) >> 8, X = i % W, Y = (i - X) / W; if (X >= v && X < W - v && Y >= v && Y < H - v) { h[g]++; sl++; } }
    const muc = p => { let s = 0, g = 0; while (g < 255 && (s += h[g]) < sl * p) g++; return g; }, a = muc(.02), b = muc(.98), toi = muc(.5) < (a + b) / 2; if (b - a < 16 || (!toi && b - a > 120)) return false;
    for (let i = 0; i < n; i++) { const X = i % W, Y = (i - X) / W; let g = X >= v && X < W - v && Y >= v && Y < H - v ? Math.max(0, Math.min(255, (L[i] - a) * 255 / (b - a))) : toi ? 0 : 255; if (toi) g = 255 - g; d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = g; } x.putImageData(I, 0, 0); return true;
  }
  async nhan(c) {
    const W = c.width, H = c.height, d = c.getContext('2d').getImageData(0, 0, W, H).data, f = new Float32Array(3 * W * H); for (let i = 0; i < W * H; i++) for (let k = 0; k < 3; k++) f[k * W * H + i] = d[i * 4 + 2 - k] / 127.5 - 1;
    const r = (await this.rec.run({ [this.rec.inputNames[0]]: new ort.Tensor('float32', f, [1, 3, H, W]) }))[this.rec.outputNames[0]], [, T, C] = r.dims, q = r.data; let cu = 0, tong = 0; const K = [];
    for (let t = 0; t < T; t++) { let b = 0, m = -1; for (let j = 0, o = t * C; j < C; j++) if (q[o + j] > m) { m = q[o + j]; b = j; } if (b && b !== cu) { K.push([this.tu[b] ?? '', t]); tong += m; } else if (b) K.at(-1)[2] = t; cu = b; }
    // Hai chữ cách nhau xa hẳn mức thường thì là hai cột, máy đọc hay bỏ mất khoảng trống ở đó
    const kc = K.slice(1).map((c, i) => c[1] - (K[i][2] ?? K[i][1])).sort((x, y) => x - y), xa = Math.max(5, (kc[kc.length >> 1] || 0) * 2.2);
    const S = [], cho = []; K.forEach(([c, t], i) => { if (i && c !== ' ' && K[i - 1][0] !== ' ' && !HAN.test(c) && t - (K[i - 1][2] ?? K[i - 1][1]) > xa) { S.push(' '); cho.push(t / T); } for (const u of c) { S.push(u); cho.push(t / T); } });
    while (S.length && !S[0].trim()) { S.shift(); cho.shift(); } while (S.length && !S.at(-1).trim()) { S.pop(); cho.pop(); } return { s: S.join(''), d: K.length ? tong / K.length : 0, cho };
  }
  async doc(buf, canh = 1536) {
    let dem = 0; const don = async () => { if (++dem % 30 === 0 && global.gc) { global.gc(); await new Promise(s => setImmediate(s)); } }; // mỗi dòng chữ là một tấm vẽ nằm ngoài bộ nhớ của Node, không dọn thì nó không biết mà bỏ
    const im = await loadImage(buf), k = Math.min(1, canh / Math.max(im.width, im.height)), W = tron(im.width * k, 32), H = tron(im.height * k, 32), c = createCanvas(W, H), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.drawImage(im, 0, 0, W, H); const d = x.getImageData(0, 0, W, H).data, f = new Float32Array(3 * W * H), M = [.485, .456, .406], S = [.229, .224, .225];
    for (let i = 0; i < W * H; i++) for (let j = 0; j < 3; j++) f[j * W * H + i] = (d[i * 4 + 2 - j] / 255 - M[j]) / S[j]; const r = (await this.det.run({ [this.det.inputNames[0]]: new ort.Tensor('float32', f, [1, 3, H, W]) }))[this.det.outputNames[0]];
    const V = vungChu(r.data, W, H).map(v => ({ x: v.x * im.width / W, y: v.y * im.height / H, w: v.w * im.width / W, h: v.h * im.height / H, g: v.g })).sort((a, b) => a.y - b.y), o = []; if (!V.length) return { w: im.width, h: im.height, dong: [] };
    for (const v of V.slice(0, 400)) { const r = await this.nhan(this.cat(im, v, 48)); if (r.s && r.d >= .55) o.push({ ...v, p: r.s, d: r.d, cho: r.cho }); await don(); }
    // Biểu tượng, mặt cười hay bị đọc nhầm thành chữ Hán. Cả ảnh không có dòng chữ Hán nào chắc chắn thì bỏ mấy dòng đó.
    if (!o.some(v => HAN.test(v.p) && v.d >= .85)) for (let i = o.length; i--;) if (HAN.test(o[i].p)) o.splice(i, 1);
    const viec = o.filter(v => CHU.test(v.p) && !HAN.test(v.p)); let i = 0; await Promise.all(this.tess.map(async w => { while (i < viec.length) { const v = viec[i++], doc = async v => { const c = this.cat(im, v, 52, 10), d1 = async () => { const { data } = await w.recognize(c.toBuffer('image/png')); return { t: data.text.replace(/\s+/g, ' ').trim().normalize('NFC'), c: data.confidence }; }, k = await d1(); return this.ro(c) ? haiLan(k, await d1()) : k; }, k = await doc(v); v.t = k.t; v.c = k.c; await don();
      const h = v.t && v.c > 30 && v.h <= v.w && khucHut(v.p, v.t); if (!h) continue; // đọc riêng khúc bị bỏ rồi chèn lại vào đúng chỗ
      const [a, b, j, l] = h, A = Math.max(0, v.cho[a] - .3 * v.h / v.w), B = b < v.cho.length ? v.cho[b] : 1, g = (A + B) / 2 - .5, x = await doc({ ...v, x: v.x + g * v.w * Math.cos(v.g), y: v.y + g * v.w * Math.sin(v.g), w: (B - A) * v.w }), T = [...v.t]; if (x.t && x.c > 40) v.t = [T.slice(0, j).join(''), x.t, T.slice(l).join('')].map(s => s.trim()).filter(Boolean).join(' '); await don();
    } }));
    return { w: im.width, h: im.height, dong: xepHang(o.map(({ cho, ...v }) => ({ ...v, s: v.t && v.c > 30 ? ghep(v.p, v.t, v.d) : v.p }))) };
  }
  async dong() { await Promise.all(this.tess.map(w => w.terminate())); await this.det.release(); await this.rec.release(); }
}
