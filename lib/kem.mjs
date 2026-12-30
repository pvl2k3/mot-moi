// Ảnh, tệp người dùng đưa thẳng cho trợ lý trong ô hỏi: cất vào chỗ riêng, đọc ra dạng Claude hiểu được, và giữ lại để mở xem.
// Trợ lý không có công cụ nào, nên app phải tự đọc tệp rồi đưa nội dung vào câu hỏi.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { docAnh } from './anhlon.mjs';
import { bocChu, bocDuoc, trangAnh } from './boc.mjs';
import { noiTep, tenSach } from './gui.mjs';
import { words } from './norm.mjs';

const LOI = (st, m) => Object.assign(new Error(m), { st }), MB = 1048576, NGAY = 864e5, MA = /^[0-9a-f]{24}$/;
export const NHIEU_KEM = 10, TO_KEM = 100 * MB;
/** Claude nhận mỗi lượt 32 MB sau khi đổi sang base64, chừa chỗ cho câu hỏi và tin tìm được */
const TRAN = 21 * MB, PDF_TRANG = 20, PDF_TO = 18 * MB, SOI_TRANG = 12, CHU_TO = 120_000;
const VAN = /\.(txt|csv|tsv|md|json|xml|html?|log|ini|srt|ya?ml)$/i;
/** Tệp này trợ lý đọc bằng cách nào. Rỗng là chưa đọc được. */
export const loaiKem = ten => (/\.(jpe?g|jfif|png|webp|gif|bmp|avif)$/i.test(ten) ? 'anh' : /\.pdf$/i.test(ten) ? 'pdf' : VAN.test(ten) ? 'van' : bocDuoc(ten) ? 'chu' : /\.(mp3|m4a|aac|ogg|oga|opus|wav|amr|flac|mp4|mov|m4v|webm|3gp|mkv)$/i.test(ten) ? 'tieng' : '');
const duoi = ten => (/\.[^.]{1,8}$/.exec(ten)?.[0] || '').toLowerCase();
export const loiLoai = ten => (/\.(xls|doc|ppt)$/i.test(ten) ? `Trợ lý chưa đọc được tệp ${duoi(ten)} đời cũ. Mở ra, lưu thành ${duoi(ten)}x rồi gửi lại.` : `Trợ lý chưa đọc được loại tệp ${duoi(ten) || 'này'}. Gửi được ảnh, PDF, Word, Excel, PowerPoint, tệp chữ và ghi âm.`);
const nang = n => (n < MB ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / MB).toFixed(1).replace('.', ',')} MB`);

/** Chọn những đoạn đáng đọc trong một tệp dài: đầu tệp rồi tới các đoạn có nhiều chữ đang hỏi nhất, giữ đúng thứ tự trong tệp */
export const chonDoan = (chu, tu, tran) => {
  if (chu.length <= tran) return chu; const D = []; for (let i = 0; i < chu.length;) { let e = Math.min(chu.length, i + 1500); if (e < chu.length) { const x = chu.lastIndexOf('\n', e); if (x > i + 600) e = x + 1; } D.push(chu.slice(i, e)); i = e; }
  const can = new Set(tu.filter(w => w.length > 2 || /\d/.test(w))), diem = D.map((d, i) => { const w = words(d); let n = 0; const co = new Set(); for (const x of w) if (can.has(x)) { n++; co.add(x); } return { i, d: i < 3 ? 1e6 - i : co.size * 20 + Math.min(n, 20) - i / D.length }; });
  let n = 0; const giu = new Set(); for (const { i } of diem.sort((a, b) => b.d - a.d)) { if (n + D[i].length > tran) break; n += D[i].length; giu.add(i); }
  let ra = '', cu = -1; for (const i of [...giu].sort((a, b) => a - b)) { ra += (i > cu + 1 ? '\n(… bỏ qua một đoạn …)\n' : '') + D[i]; cu = i; } return cu < D.length - 1 ? `${ra}\n(… bỏ qua phần cuối …)` : ra;
};

export class Kem {
  constructor({ dir, may, log = console.log }) { Object.assign(this, { dir, may, log }); fs.mkdirSync(dir, { recursive: true, mode: 0o700 }); }
  /** Tệp trợ lý đang giữ, null nếu không còn */
  tep(k) {
    if (!MA.test(k || '')) return null; const d = path.join(this.dir, k); let name; try { name = fs.readdirSync(d).find(n => !n.startsWith('.mm')); } catch { /* đã dọn */ } if (!name) return null;
    const p = path.join(d, name); return { k, name, path: p, size: fs.statSync(p).size, loai: loaiKem(name) };
  }
  /** Nhận những tệp vừa tải lên (đang nằm trong hàng chờ gửi) về chỗ của trợ lý. Hỏi lại câu cũ thì tệp đã nằm sẵn ở đây. */
  nhan(hang, ds) {
    const L = [...new Set([].concat(ds || []).map(String))]; if (L.length > NHIEU_KEM) throw LOI(400, `Mỗi câu hỏi kèm tối đa ${NHIEU_KEM} tệp.`);
    const co = L.map(k => { if (!MA.test(k)) throw LOI(400, 'Tệp không hợp lệ'); const cu = this.tep(k); if (cu) return { cu }; const t = hang.tep(k); if (!t) throw LOI(410, 'Tệp này không còn trên máy chủ, chọn lại giúp.'); if (!loaiKem(t.name)) throw LOI(400, loiLoai(t.name)); if (t.size > TO_KEM) throw LOI(413, `${t.name} nặng quá ${TO_KEM / MB} MB, trợ lý không đọc được.`); return { t }; });
    return co.map(({ cu, t }) => { if (t) fs.renameSync(path.dirname(t.path), path.join(this.dir, t.id)); const f = cu || this.tep(t.id); return { k: f.k, name: f.name, size: f.size, loai: f.loai }; });
  }
  /** Tệp nằm trong một tin, trợ lý cần đọc kỹ: đặt vào cùng chỗ với tệp gửi kèm để đọc theo cùng một cách, dọn cùng một lịch */
  tuTin(r, i, ten, p) {
    const k = createHash('sha1').update(`tin:${r}:${i}`).digest('hex').slice(0, 24), d = path.join(this.dir, k); let t = this.tep(k); if (!t) { try { fs.mkdirSync(d, { recursive: true, mode: 0o700 }); noiTep(p, path.join(d, tenSach(ten))); } catch (e) { this.log(`[kèm] không cất được tệp của tin ${r}: ${e.message}`); return null; } t = this.tep(k); } return t && { k, name: String(ten || t.name).replace(/\s+/g, ' ').slice(0, 300) /* trợ lý đọc tên thật, tên trên đĩa chỉ để cất */, size: t.size, loai: t.loai };
  }
  /** Ảnh app tự lấy về, như ảnh đại diện cỡ to (lib/anhto.mjs) */
  cat(k, ten, b) { const d = path.join(this.dir, k), tam = path.join(d, '.mm-tam'); fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d, { recursive: true, mode: 0o700 }); fs.writeFileSync(tam, b, { mode: 0o600 }); fs.renameSync(tam, path.join(d, tenSach(ten))); return this.tep(k); }
  nho1(k, ten) { return path.join(this.dir, k, `.mm-${ten}`); }
  ghi(p, b) { fs.writeFileSync(`${p}.tam`, b, { mode: 0o600 }); fs.renameSync(`${p}.tam`, p); return p; }
  /** Bản JPEG của ảnh, cạnh dài nhất là canh. Thư viện tự xoay theo hướng máy ảnh ghi trong tệp. */
  async anh(k, canh, cl = 88) {
    const p = this.nho1(k, `${canh}.jpg`); if (fs.existsSync(p)) return p; const t = this.tep(k); if (t?.loai !== 'anh') return null;
    const im = await loadImage(await docAnh(t.path)).catch(() => null); if (!im?.width) return null; const z = Math.min(1, canh / Math.max(im.width, im.height)), w = Math.max(1, Math.round(im.width * z)), h = Math.max(1, Math.round(im.height * z)), c = createCanvas(w, h), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, w, h);
    return this.ghi(p, await c.encode('jpeg', cl));
  }
  /** Chữ trong tệp. Rỗng: không có chữ (bản quét). null: không đọc được. Đọc một lần rồi giữ. */
  async chu(k) {
    const t = this.tep(k), T = t?.loai === 'tieng', doc = ten => { try { return fs.readFileSync(this.nho1(k, ten), 'utf8'); } catch { return null; } }, cu = (T ? doc('nghe') : null) ?? doc('chu'); let s = null, p = this.nho1(k, 'chu');
    if (cu !== null && !(T && this.may?.coNghe && doc('nghe') === null)) return cu; if (!t) return null; // chữ Whisper nghe thì cất riêng: có máy nghe tiếng Việt rồi thì nghe lại một lần
    if (t.loai === 'van') { const b = await fs.promises.readFile(t.path); s = (b[0] === 0xff && b[1] === 0xfe ? b.toString('utf16le') : b.toString('utf8')).replace(/\u0000/g, '').slice(0, 2_000_000); if (/\.html?$/i.test(t.name)) s = s.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/[ \t]+/g, ' '); }
    else if (t.loai === 'tieng') { if (!this.may?.coTieng) return null; const ct = {}; s = await this.may.nghe(t.path, path.join(this.dir, k, '.mm-tam'), true, ct).catch(e => { if (cu) return null; if (e.st) throw e; this.log(`[kèm] nghe: ${e.message}`); return null; }); if (ct.moi) p = this.nho1(k, 'nghe'); s ||= cu ?? s; }
    else if (t.loai === 'pdf' || t.loai === 'chu') s = await bocChu(t.path, 90_000);
    if (s !== null) this.ghi(p, s); return s;
  }
  /** Mấy dòng đầu, để biết nên tìm gì thêm trong kho tin */
  async dau(k, n = 1200) { const t = this.tep(k); if (!t || t.loai === 'anh' || t.loai === 'tieng') return ''; return ((await this.chu(k)) || '').replace(/\s+/g, ' ').slice(0, n); }
  /** Nội dung các tệp thành những khối đưa cho Claude. gon: bản nhẹ, chỉ ảnh nhỏ, dùng cho lượt hiểu câu hỏi. */
  async khoi(L, tu = [], { gon = false, ten = (i, name) => `TỆP GỬI KÈM ${i + 1}: ${name}` } = {}) {
    const K = []; let con = TRAN, chuCon = CHU_TO; const chu = s => K.push({ type: 'text', text: s }), hinh = (b, m = 'image/jpeg') => { if (b.length * 1.34 > 9 * MB || b.length > con) return false; con -= b.length; K.push({ type: 'image', source: { type: 'base64', media_type: m, data: b.toString('base64') } }); return true; };
    for (const [i, { k, name }] of L.entries()) {
      const t = this.tep(k), dau = ten(i, name); if (!t) { if (!gon) chu(`${dau}\n(tệp này đã được dọn khỏi máy chủ, không đọc được nữa)`); continue; }
      if (t.loai === 'anh') { const p = await this.anh(k, gon ? 1100 : 2400); if (!p) { if (!gon) chu(`${dau}\n(ảnh hỏng, không mở được)`); continue; } chu(dau); if (!hinh(await fs.promises.readFile(p))) chu('(ảnh này không đưa vào được vì các tệp cộng lại quá nặng)'); continue; }
      if (gon) continue;
      if (t.loai === 'tieng') { const s = await this.chu(k); chu(`${dau}\n${s ? `(lời nói trong bản ghi, máy nghe nên có thể sai chữ)\n${chonDoan(s, tu, 40_000)}` : s === '' ? '(không nghe ra tiếng người nói)' : '(không nghe được bản ghi này)'}`); continue; }
      const s = await this.chu(k), tr = t.loai === 'pdf' && s !== null ? Math.max(1, (s.match(/\[Trang \d+\]/g) || []).length) : 0, that = (s || '').replace(/\[Trang \d+\]/g, '').replace(/\s+/g, '').length;
      if (tr && tr <= PDF_TRANG && t.size <= PDF_TO && t.size <= con) { chu(`${dau} (${tr} trang)`); con -= t.size; K.push({ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: (await fs.promises.readFile(t.path)).toString('base64') } }); continue; }
      if (s === null) { chu(`${dau}\n(không mở được tệp này: tệp hỏng, có mật khẩu hoặc quá nặng)`); continue; }
      if (tr && that < tr * 40) { // bản quét nhiều trang thì không có chữ để bóc, đưa hình của những trang đầu
        const A = await trangAnh(t.path, path.join(this.dir, k, '.mm-trang'), SOI_TRANG); chu(`${dau} (${tr} trang, là bản quét. ${A.length ? `Dưới đây là hình ${A.length} trang đầu, những trang sau chưa đọc` : 'Không đọc được hình các trang'}.)`); for (const f of A) if (!hinh(await fs.promises.readFile(f))) break; continue;
      }
      if (!s.trim()) { chu(`${dau}\n(tệp này không có chữ)`); continue; } const lay = Math.min(chuCon, 80_000); if (lay < 2000) { chu(`${dau}\n(chưa đọc tệp này vì các tệp trước đã quá dài)`); continue; }
      const d = chonDoan(s, tu, lay); chuCon -= d.length; chu(`${dau} (${tr > 1 ? `${tr} trang, ` : ''}${nang(t.size)}${d.length < s.length ? `, tệp dài ${s.length.toLocaleString('vi-VN')} chữ cái nên chỉ đưa phần đầu và những đoạn khớp câu hỏi` : ''})\n${d}`);
    }
    return K;
  }
  xoa(k) { if (MA.test(k || '')) fs.rmSync(path.join(this.dir, k), { recursive: true, force: true }); }
  /** Người dùng xoá cuộc hỏi đáp thì tệp đi theo */
  xoaHet() { for (const k of this.ds()) this.xoa(k.k); }
  ds() { return fs.readdirSync(this.dir).filter(k => MA.test(k)).map(k => { const d = path.join(this.dir, k); let n = 0, luc = 0; try { luc = fs.statSync(d).mtimeMs; for (const f of fs.readdirSync(d, { recursive: true })) n += fs.statSync(path.join(d, f)).size; } catch { /* vừa xoá */ } return { k, n, luc }; }); }
  /** Giữ 60 ngày, tổng cộng tối đa 2 GB, quá thì bỏ tệp cũ nhất */
  don(ngay = 60, tran = 2048 * MB) { let tong = 0; for (const x of this.ds().sort((a, b) => b.luc - a.luc)) { tong += x.n; if (x.luc < Date.now() - ngay * NGAY || tong > tran) this.xoa(x.k); } }
}
