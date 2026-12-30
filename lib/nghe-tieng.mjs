// Chép lời nói thành chữ ngay trên máy chủ: Zipformer tiếng Việt (viet-asr, Apache-2.0) chạy bằng sherpa-onnx. Không gửi tiếng đi đâu, không tốn lượt trợ lý.
// Máy này không có bộ lọc "có tiếng người hay không" đứng trước: bộ lọc của Whisper từng bỏ nhầm cả tin nói to và rõ. Không có lời thì nó tự trả rỗng.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

export const TEP_NGHE = ['encoder.int8.onnx', 'decoder.int8.onnx', 'joiner.int8.onnx', 'tokens.txt'];
export const HZ = 16000;
const KH = HZ / 10, DAI = 24, TIM = 10, CHAC = -1.05, DUOI = .6, LANG = 4e-9; // nghe từng khúc tối đa 24 giây, cắt ở chỗ êm nhất trong 10 giây cuối

/** Chỗ cắt một khúc còn nói tiếp: giữa 0,3 giây êm nhất ở cuối khúc, để không cắt ngang một chữ */
export const choCat = (a, tim = TIM) => {
  const n = Math.floor(a.length / KH), E = new Float64Array(n); for (let i = 0; i < n; i++) { let s = 0; for (let j = i * KH; j < (i + 1) * KH; j++) s += a[j] * a[j]; E[i] = s; }
  let tot = Infinity, o = n; for (let i = Math.max(0, n - tim * 10); i + 3 <= n; i++) { const s = E[i] + E[i + 1] + E[i + 2]; if (s <= tot) { tot = s; o = i + 1.5; } } return Math.round(o * KH);
};
/** Rút quãng lặng hẳn (dưới -84 dB, như một bên cuộc gọi lúc bên kia nói): im trên 0,8 giây thì giữ 0,3 giây sau lời trước và 0,4 giây trước lời sau. Im lâu rồi mới có lời thì máy hay bỏ chữ đầu, lại tốn công nghe chỗ trống.
 *  Mốc phải thật thấp và cố định: lấy mốc là nhỏ hơn chỗ nói to nhất 35 dB thì mất lời người nói nhỏ, đo sai chữ từ 13% lên 24%.
 *  Trả { b, that }: tiếng đã rút và hàm đổi giây trong b về giây thật trong a. */
export const rutLang = a => {
  const n = Math.floor(a.length / KH), im = i => { let s = 0; for (let j = i * KH; j < (i + 1) * KH; j++) s += a[j] * a[j]; return s / KH < LANG; }, K = []; let dau = 0; // K: các đoạn giữ lại, tính bằng khúc 0,1 giây
  for (let i = 0, j; i < n; i = j + 1) { for (j = i; j < n && im(j);) j++; if (j - i <= (i ? 8 : 4)) continue; const x = i && i + 3; if (x > dau) K.push([dau, x]); dau = j < n ? j - 4 : n; }
  if (!dau) return { b: a, that: t => t }; K.push([dau, a.length / KH]);
  const b = new Float32Array(K.reduce((s, [x, y]) => s + Math.round((y - x) * KH), 0)), M = []; let p = 0; for (const [x, y] of K) { const c = a.subarray(x * KH, Math.round(y * KH)); b.set(c, p); M.push([p / HZ, (x * KH - p) / HZ]); p += c.length; }
  return { b, that: t => t + (M.findLast(m => m[0] <= t) || M[0])[1] };
};
/** Các mẩu chữ (T), lúc nói tính bằng giây (G) và độ chắc (L, logarit xác suất) thành từng câu [{ a, b, s }], a và b tính bằng phần nghìn giây. Dứt câu ở dấu chấm hoặc chỗ nghỉ trên 0,9 giây.
 *  Gặp tiếng ồn, tiếng chó, khoảng lặng thì máy vẫn đoán bừa vài chữ ("Điều kiện.", "Ừ ừ.") nhưng rất không chắc. Đo cả đoạn: 109 đoạn không lời cao nhất -1,09, 86 đoạn có lời thấp nhất -0,55. Tin thật khó nghe nhất từng gặp -0,88. Đợt nói nào dưới -1,05 thì bỏ, còn lọt 1 trong 109 đoạn không lời (một chữ).
 *  Riêng một hai chữ không chắc đứng ngay trước một đợt nói chắc thì giữ: nói sau một quãng ồn hoặc lặng, máy hay ghi chữ đầu câu vào giây 0 và chấm điểm thấp. Bỏ đi thì mất chữ đầu 45 trong 107 đoạn thử, giữ lại thì còn 9. */
export const thanhCau = (T, G, L, tu = 0, chac = CHAC) => {
  const D = []; T.forEach((t, i) => { const g = G[i] ?? 0, d = D.at(-1); if (d && g - d.at(-1).g <= .9) d.push({ t, g, l: L[i] ?? 0 }); else D.push([{ t, g, l: L[i] ?? 0 }]); });
  const Q = []; let nhan = false; // nhan: đợt đứng sau (Q[0]) là lời chắc, từ hai chữ trở lên, nên nhận được chữ đầu bị tách ra
  for (let i = D.length - 1; i >= 0; i--) {
    const d = D[i], n = Q[0], yeu = d.reduce((x, y) => x + y.l, 0) / d.length < chac, chu = d.map(x => x.t).join('').replace(/▁/g, ' ').trim();
    if (nhan && d.length <= 4 && /[\p{L}\p{N}]/u.test(chu) && !/[.?!…]$/.test(chu) && (yeu || (!i && d[0].g < .05))) n.unshift(...d.map((x, k) => ({ ...x, g: Math.max(x.g, n[0].g - .2 * (d.length - k)) })));
    else if (!yeu) { Q.unshift(d); nhan = chu.split(/\s+/).length > 1; }
  }
  const o = []; for (const d of Q) { let c = null; for (const { t, g } of d) { if (!c) o.push(c = { a: g, z: g, s: '' }); c.s += t; c.z = g; if (/[.?!…]$/.test(t)) c = null; } }
  return o.map(x => ({ a: Math.round((tu + x.a) * 1000), b: Math.round((tu + x.z + .3) * 1000), s: x.s.replace(/▁/g, ' ').replace(/\s+/g, ' ').trim() })).filter(x => /[\p{L}\p{N}]/u.test(x.s));
};

export class NgheTieng {
  /** dir: thư mục mô hình. so: số nhân máy được dùng; mô hình nhỏ nên một nhân là nhanh nhất, đo trên VPS 2 nhân thì hai nhân chậm gấp đôi. */
  constructor({ dir, so = 1, dai = DAI, phat = .5 }) { Object.assign(this, { dir, so, dai, phat }); }
  mo() {
    const { OfflineRecognizer } = createRequire(import.meta.url)('sherpa-onnx-node'), f = t => path.join(this.dir, t);
    this.may = new OfflineRecognizer({ featConfig: { sampleRate: HZ, featureDim: 80 }, modelConfig: { transducer: { encoder: f(TEP_NGHE[0]), decoder: f(TEP_NGHE[1]), joiner: f(TEP_NGHE[2]) }, tokens: f(TEP_NGHE[3]), numThreads: this.so, provider: 'cpu' }, decodingMethod: 'modified_beam_search', maxActivePaths: 4, blankPenalty: this.phat });
  }
  /** Thêm 0,6 giây lặng ở đuôi: tin bị cắt sát lời thì máy hay tự thêm vài chữ cho đủ câu, có khoảng lặng thì không */
  khuc(a) { const s = this.may.createStream(), b = new Float32Array(a.length + DUOI * HZ); b.set(a); s.acceptWaveform({ sampleRate: HZ, samples: b }); this.may.decode(s); return this.may.getResult(s); }
  /** Nghe một khúc của tệp tiếng thô (16 kHz một kênh, 16 bit), từ mẫu thứ tu. Trả { cau: [{ a, b, s }], toi, het }: đã nghe tới mẫu nào, hết tệp chưa. Chỉ đọc đúng khúc đó nên bản ghi dài không tốn thêm RAM. */
  khucTu(f, tu = 0) {
    if (!this.may) this.mo(); const fd = fs.openSync(f, 'r');
    try {
      const n = Math.floor(fs.fstatSync(fd).size / 2), W = this.dai * HZ, con = Math.max(0, Math.min(W, n - tu)); if (con < HZ / 5) return { cau: [], toi: n, het: true }; // dưới 0,2 giây thì không thành tiếng nào
      const b = Buffer.alloc(con * 2); let co = 0; while (co < b.length) { const k = fs.readSync(fd, b, co, b.length - co, tu * 2 + co); if (!k) break; co += k; }
      let a = new Float32Array(con); for (let i = 0; i < con; i++) a[i] = b.readInt16LE(i * 2) / 32768; if (n - tu > W) a = a.slice(0, choCat(a));
      const { b: g, that } = rutLang(a), r = this.khuc(g), toi = tu + a.length; return { cau: thanhCau(r.tokens || [], (r.timestamps || []).map(that), r.ys_log_probs || [], tu / HZ), toi, het: toi >= n };
    } finally { fs.closeSync(fd); }
  }
  /** Nghe cả tệp một mạch, dùng khi đo đạc */
  nghe(f) { const cau = []; for (let k = { toi: 0 }; !k.het;) { k = this.khucTu(f, k.toi); cau.push(...k.cau); } return { s: cau.map(c => c.s).join(' '), cau }; }
}
