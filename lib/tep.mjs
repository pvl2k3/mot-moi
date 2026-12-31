// Tải ảnh, tệp, video, tin thoại về, vì link của Zalo chết sau chừng 15 ngày. Bản ở máy chủ chỉ là bản tạm, bản giữ lâu nằm trên Telegram (lib/luu.mjs).
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { mimeOf } from './bot.mjs';
import { ngay } from './norm.mjs';
import { noiTep } from './gui.mjs';
import { conChay } from './noi-tg.mjs';
import { bocChu, bocDuoc } from './boc.mjs';
import { TEP_KIN, moTepDong } from './ma-kin.mjs';

const MB = 1048576, GB = 1024 * MB, LOI = (st, m) => Object.assign(new Error(m), { st }), NGU = ms => new Promise(s => setTimeout(s, ms));
/** Tệp to nhất app nhận. Telegram cho mỗi tệp tới 2 GB, chừa ra một chút. */
export const TO_NHAT = 1900 * MB;
/** Ảnh, video Messenger không được chép lên Telegram nên nằm lại trên máy chủ mãi. Tới mức này thì thôi tải nền, mở tới đâu tải tới đó, để dành ổ đĩa cho Zalo (link Zalo chết sau 15 ngày). */
export const TRAN_MESS = 5 * GB;
const HOST = /(^|\.)(zdn\.vn|zadn\.vn|zalo\.me|zaloapp\.com|dlfl\.vn|dlfl\.me|dlmd\.me|dlmd\.vn|flchat\.vn|mdchat\.me)$/i; // hai tên cuối là nơi dlfl.vn và dlmd.me của Zalo chuyển hướng tới
const choGif = u => choPhep(u) || (() => { try { const x = new URL(u); return x.protocol === 'https:' && !x.port && /(^|\.)(giphy\.com|tenor\.com)$/i.test(x.hostname); } catch { return false; } })();
export const choPhep = u => { try { const x = new URL(u); return x.protocol === 'https:' && !x.port && HOST.test(x.hostname); } catch { return false; } };
const EXT = { 'image/jpeg': '.jpg', 'image/jpg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif', 'video/mp4': '.mp4', 'video/quicktime': '.mov', 'video/webm': '.webm', 'audio/aac': '.aac', 'audio/mp4': '.m4a', 'application/pdf': '.pdf' };

/** Mấy loại này không bao giờ rỗng: Zalo có lúc trả lời "được" mà không kèm byte nào, vì ảnh vừa gửi chưa kịp lên máy chủ của họ */
const MEDIA = new Set(['photo', 'video', 'voice']);
/** Máy chủ trả một trang chữ (báo lỗi) thay cho ảnh */
const laChu = p => { const f = fs.openSync(p, 'r'), b = Buffer.alloc(16); try { fs.readSync(f, b, 0, 16, 0); } finally { fs.closeSync(f); } return /^\s*(<(!|html|head|body|\?xml|Error)|\{\s*")/i.test(b.toString('latin1')); };

export class Tep {
  constructor({ kho, dir, log = console.log, fetchFn = fetch, choPhepFn = choPhep, nghiLai = [1200, 3000, 6000, 12_000, 20_000] }) { Object.assign(this, { kho, dir, log, fetchFn, choPhepFn, nghiLai }); fs.mkdirSync(dir, { recursive: true, mode: 0o700 }); this.dang = new Map(); this.mo = new Map(); this.tien = new Map(); this.cuoi = new Map(); this.thay = new Map(); this.chay = false; for (const d of fs.readdirSync(dir)) if (/^\d{4}-\d{2}$/.test(d)) for (const f of fs.readdirSync(path.join(dir, d))) if (f.endsWith('.part')) fs.rmSync(path.join(dir, d, f), { force: true }); }
  duong(r, ts, ten) { const d = path.join(this.dir, ngay(ts).slice(0, 7)); fs.mkdirSync(d, { recursive: true, mode: 0o700 }); return path.join(d, `${r}${path.extname(ten || '').toLowerCase().replace(/[^.a-z0-9]/g, '').slice(0, 8)}`); }
  trong() { try { const s = fs.statfsSync(this.dir); return s.bavail * s.bsize; } catch { return Infinity; } }
  /** Chỗ luôn chừa lại trên ổ đĩa: một phần năm ổ, trong khoảng 4 tới 12 GB */
  get chua() { try { const s = fs.statfsSync(this.dir); return Math.min(12, Math.max(4, s.blocks * s.bsize / GB / 5)) * GB; } catch { return 12 * GB; } }
  ghi(r, i, o) { this.kho.q(`INSERT INTO tep(r,i,path,name,mime,size,st,tries,ts) VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(r,i) DO UPDATE SET path=excluded.path,name=excluded.name,mime=excluded.mime,size=excluded.size,st=excluded.st,tries=excluded.tries,ts=excluded.ts`).run(r, i, o.path ?? null, o.name ?? null, o.mime ?? null, o.size ?? null, o.st, o.tries ?? 0, Date.now()); }

  dong(r, i) { return this.kho.q('SELECT * FROM tep WHERE r=? AND i=?').get(r, i); }
  /** Đang lấy về tới đâu: { n, tong, tu } hoặc null */
  dangLay(r, i = 0) { const k = `${r}:${i}`; return this.dang.has(k) ? this.tien.get(k) || { n: 0, tong: 0 } : null; }
  /** Có tệp trên máy chủ thì trả đường dẫn; chưa có thì tải ngay. Trả null nếu không còn ở đâu hoặc lớn hơn max. Báo lỗi 503 nếu chỉ là tạm thời chưa lấy được. */
  async lay(r, i = 0, max = TO_NHAT) {
    const k = `${r}:${i}`; this.mo.set(k, Date.now()); if (this.dang.has(k)) return this.dang.get(k);
    const p = this._lay(r, i, max).then(v => { this.cuoi.delete(k); return v; }, e => { this.cuoi.set(k, { luc: Date.now(), e }); throw e; }).finally(() => { this.dang.delete(k); this.tien.delete(k); this.mo.set(k, Date.now()); }); this.dang.set(k, p); return p;
  }
  async _lay(r, i, max) {
    let t = this.dong(r, i); const m = this.kho.q('SELECT conv,ts,kind,text,x,tg FROM msg WHERE r=?').get(r), k = `${r}:${i}`;
    if (!m) return null; if (t?.st === 'ok' && t.size === 0 && MEDIA.has(m.kind)) { this.quen(r); t = undefined; } // bản rỗng do bản trước cất nhầm thì bỏ, lấy lại
    if (t?.st === 'ok' && t.path && fs.existsSync(t.path)) return t;
    if (t?.st === 'bot' && t.path && fs.existsSync(t.path)) { // chép về kho riêng, không đụng file của bot
      const d = this.duong(r, m.ts, t.path); await fs.promises.copyFile(t.path, d); this.ghi(r, i, { ...t, path: d, st: 'ok' }); return this.dong(r, i);
    }
    const x = JSON.parse(m.x), DONG = () => this.dong(r, i), BAO = tu => (n, tong) => this.tien.set(k, { n, tong, tu }), can = Number(t?.size || x.files?.[i]?.size || x.size) || 0; let tam = '';
    if (can > 50 * MB && this.trong() < can + 3 * GB) throw LOI(503, 'Ổ đĩa máy chủ đang chật, chưa lấy tệp này về được. Thử lại sau ít phút.');
    if (this.luu?.coKho(r, i)) try { // đã cất trên Telegram thì lấy bản đó, đúng từng byte
      const d = this.duong(m.kind === 'mail' || i ? `${r}-${i}` : r, m.ts, t?.name || x.name || ''); if (await this.luu.lay(r, i, d, BAO('Telegram'))) { this.ghi(r, i, { name: x.name, ...t, path: d, size: fs.statSync(d).size, st: 'ok' }); return DONG(); }
    } catch (e) { this.log(`[tệp] kho Telegram: ${e.errorMessage || e.message}`); tam = e.st === 404 ? '' : /không khớp|bị thiếu|authenticate/.test(e.message) ? 'Bản cất trên Telegram không khớp bản gốc nên app không đưa ra.' : 'Telegram chưa trả lời nên chưa lấy tệp này về được. Tệp vẫn còn trên đó, thử lại sau ít phút.'; }
    const HONG = o => { if (tam) throw LOI(503, tam); if (o.st === 'loi' && t?.st === 'loi' && t.tries && Date.now() - t.ts < 6e5) o.tries = t.tries; /* hỏng mấy lần liền trong mười phút thì tính một lần: tin thoại vừa tới được thử dồn dập, đếm đủ ba là việc nền bỏ luôn tệp này */ this.ghi(r, i, o); if (o.st === 'loi') throw LOI(503, 'Chưa lấy được tệp này vì mạng trục trặc. Thử lại sau ít phút.'); return null; };
    const goc = this.nguon?.(m.conv.split(':')[0]); if (goc) { // tin của chính Telegram, Messenger hay WeChat thì tải thẳng từ tin đó
      const noi = goc.ten || 'Telegram'; if (!goc.san) throw LOI(503, `${noi} đang bị ngắt nên chưa lấy tệp này về được. Xem lại phần nối ${noi} trong Cài đặt rồi mở lại, tệp vẫn còn.`);
      let f = null; try { f = await goc.taiVe(r, this.duong(r, m.ts, ''), max, BAO(noi)); } catch (e) { this.log(`[tệp] ${noi}: ${e.errorMessage || e.message}`); return HONG({ name: x.name, st: 'loi', tries: (t?.tries || 0) + 1 }); }
      if (f?.path) { this.ghi(r, i, { path: f.path, name: x.name || f.name || `${m.kind}${path.extname(f.path)}`, mime: f.mime, size: f.size, st: 'ok' }); return DONG(); } return HONG({ name: x.name, st: f?.lon ? 'lon' : 'het', size: f?.size, tries: 3 });
    }
    if (i > 0 || m.kind === 'mail') { if (tam) throw LOI(503, tam); return null; }
    const us = [...new Set([x.href, x.alt].filter(u => u && this.choPhepFn(u)))]; let st = us.length ? 'loi' : 'het', size = null; const hen = Date.now() - m.ts < 6e5 ? this.nghiLai : []; let chua = false; // tin vừa gửi thì ảnh có khi chưa lên tới máy chủ Zalo: máy chủ có trả lời mà chưa có tệp thì hỏi lại
    for (let lan = 0; lan <= hen.length; lan++) { if (lan) { if (st !== 'loi' || !chua || this.dung) break; chua = false; await NGU(hen[lan - 1]); } for (const u of us) {
      let tmp = ''; try {
        const kq = await conChay(async (cham, signal) => {
          const res = await this.fetchFn(u, { signal, redirect: 'follow', headers: { 'user-agent': 'Mozilla/5.0' } }); cham();
          if (res.status === 404 || res.status === 410 || res.status === 403) { await res.body?.cancel(); if (m.kind !== 'voice' || !hen.length) return 'het'; chua = true; return 'loi'; } // tin thoại được lấy ngay lúc vừa tới: chưa có thì hỏi lại, đừng ghi là hết
          if (!res.ok || !res.body || (res.url && !this.choPhepFn(res.url))) { await res.body?.cancel(); chua = !res.ok; return 'loi'; }
          size = Number(res.headers.get('content-length')) || null;
          if (size > max) { await res.body.cancel(); return 'lon'; }
          const ct = (res.headers.get('content-type') || '').split(';')[0].toLowerCase(), name = x.name || `${m.kind}${EXT[ct] || path.extname(new URL(u).pathname).slice(0, 6)}`, tien = BAO('Zalo');
          const d = this.duong(r, m.ts, name); tmp = `${d}.${process.pid}.part`; let n = 0;
          const kin = TEP_KIN.exec(u); /* cuộc mã hoá đầu cuối: tệp trên máy chủ Zalo là bản mã, khoá nằm trong địa chỉ */
          await pipeline(Readable.fromWeb(res.body), async function* (s) { for await (const c of s) { n += c.length; cham(); tien(n, size || can); if (n > max) throw new Error('quá lớn'); yield c; } }, ...(kin ? [moTepDong(kin[1])] : []), fs.createWriteStream(tmp, { mode: 0o600 }), { signal });
          if (size && n !== size && !res.headers.get('content-encoding')) throw new Error('tải thiếu'); if ((!n && (MEDIA.has(m.kind) || x.size > 0)) || ((m.kind === 'photo' || m.kind === 'voice') && laChu(tmp))) { chua = true; throw new Error('Zalo chưa có tệp'); } fs.renameSync(tmp, d);
          const mime = mimeOf(name) !== 'application/octet-stream' ? mimeOf(name) : ct === 'image/jpg' ? 'image/jpeg' : ct || 'application/octet-stream';
          this.ghi(r, i, { path: d, name, mime: m.kind === 'photo' && !mime.startsWith('image/') ? 'image/jpeg' : mime, size: n, st: 'ok' }); return 'ok';
        }, 45_000, 'Zalo đứng quá lâu');
        if (kq === 'ok') return DONG(); st = kq; if (kq === 'lon') break;
      } catch (e) { st = e.cause?.code === 'ENOTFOUND' && Date.now() - m.ts > 30 * 864e5 ? 'het' : 'loi'; if (tmp) fs.rmSync(tmp, { force: true }); } // tin cũ mà tên máy chủ giữ ảnh không còn: Zalo đã bỏ máy đó, không phải mạng trục trặc
    } }
    if (this.tele?.co && m.tg && st !== 'lon') { // link Zalo chết thì lấy lại từ Telegram
      try {
        const f = await this.tele.taiVe(m.tg, this.duong(r, m.ts, ''), max, BAO('Telegram'));
        if (f?.path && (f.size > 0 || !MEDIA.has(m.kind))) { const name = x.name || f.name || `${m.kind}${path.extname(f.path)}`; this.ghi(r, i, { path: f.path, name, mime: f.mime || mimeOf(name), size: f.size, st: 'ok' }); return DONG(); }
        if (f?.lon) { st = 'lon'; size = f.size; }
      } catch (e) { st = 'loi'; this.log(`[tệp] Telegram: ${e.errorMessage || e.message}`); }
    }
    if (st === 'het' && m.kind === 'file' && x.name && x.size > 0) for (const b of this.kho.q("SELECT t.r,m.ts FROM tep t CROSS JOIN msg m ON m.r=t.r WHERE t.st='ok' AND t.i=0 AND t.size=? AND t.r<>? AND m.kind='file' AND json_extract(m.x,'$.name')=? ORDER BY m.ts DESC LIMIT 3").all(x.size, r, x.name)) { // có người gửi lại đúng tệp đó ở chỗ khác
      const f = await this.lay(b.r, 0, max).catch(() => null); if (!f) continue; const d = this.duong(r, m.ts, x.name); await fs.promises.copyFile(f.path, d); this.ghi(r, i, { path: d, name: x.name, mime: f.mime, size: f.size, st: 'ok' }); this.thay.set(k, b.ts); return DONG();
    }
    return HONG({ name: x.name, st, size, tries: (t?.tries || 0) + 1 });
  }
  /** Ảnh, video, tin thoại đã lỡ cất bản rỗng thì lấy lại, mỗi lần mở máy một lượt */
  async vaRong() {
    if (this.daVaRong) return 0; this.daVaRong = true; let n = 0; const L = this.kho.q("SELECT t.r FROM tep t CROSS JOIN msg m ON m.r=t.r WHERE t.size=0 AND t.st='ok' AND t.i=0 AND m.kind IN ('photo','video','voice') ORDER BY t.r DESC LIMIT 200").all();
    for (const { r } of L) { if (this.dung || this.quaMuc()) break; if (await this.lay(r, 0, 60 * MB).catch(() => null)) n++; this.mo.delete(`${r}:0`); } if (L.length) this.log(`[tệp] ${L.length} ảnh từng cất bản rỗng, lấy lại được ${n}`); return n;
  }
  /** Telegram vừa nối lại: tệp hỏng trong lúc đứt thì cho tải lại từ đầu */
  thuLai(a) { this.kho.q("UPDATE tep SET tries=0, ts=0 WHERE st='loi' AND r IN (SELECT r FROM msg WHERE conv GLOB ?)").run(`${a}:*`); this.lanQuet = 0; }
  /** Tệp cần tải nền. Mỗi giờ rà hết tin 40 ngày một lần, giữa hai lần rà chỉ nhìn tin mới vào kho và tệp hỏng tới hẹn thử lại, vì rà hết thì nặng. */
  async canTai(ngayGan, nghi, da) {
    const { kho } = this, tu = Date.now() - ngayGan * 864e5, lai = Date.now() - 6e5, KG = `${nghi.map(() => ' AND m.conv NOT GLOB ?').join('')} AND m.conv NOT IN (SELECT substr(k,6) FROM kv WHERE k>='kenh:' AND k<'kenh;')`, /* ảnh, phim trong kênh có khi cả chục GB: mở tới đâu tải tới đó */ LA = "m.kind IN ('photo','file','voice','video')", CO = "(t.r IS NULL OR (t.st='loi' AND t.tries<3 AND t.ts<?))", kieu = nghi.join();
    const bot = kho.q("SELECT t.r FROM tep t WHERE t.st='bot' LIMIT 40").all(), dinh = kho.q('SELECT max(r) r FROM msg').get().r || 0;
    if (!this.lanQuet || Date.now() - this.lanQuet > 36e5 || kieu !== this.nghiCu || ngayGan !== this.ngayCu) {
      this.lanQuet = Date.now(); this.nghiCu = kieu; this.ngayCu = ngayGan; const H = []; // rà từng ngày một, xen vào giữa cho app trả lời việc khác
      for (let d = -1; d < ngayGan; d++) { const den = d < 0 ? 9e15 : Date.now() - d * 864e5; H.push(...kho.q(`SELECT m.r FROM msg m LEFT JOIN tep t ON t.r=m.r AND t.i=0 WHERE ${LA} AND m.ts>? AND m.ts<=?${KG} AND ${CO} ORDER BY m.ts DESC`).all(Math.max(tu, d < 0 ? this.lanQuet : den - 864e5), den, ...nghi, lai).map(x => x.r)); await NGU(2); if (this.dung) return []; } this.hangTai = [...new Set(H)];
    }
    else this.hangTai = [...kho.q(`SELECT m.r FROM msg m LEFT JOIN tep t ON t.r=m.r AND t.i=0 WHERE m.r>? AND +${LA} AND +m.ts>?${KG} AND ${CO} ORDER BY m.r DESC`).all(this.mocTai, tu, ...nghi, lai), ...kho.q(`SELECT m.r FROM tep t CROSS JOIN msg m ON m.r=t.r WHERE t.st='loi' AND t.i=0 AND t.tries<3 AND t.ts<? AND ${LA} AND m.ts>?${KG} LIMIT 200`).all(lai, tu, ...nghi)].map(x => x.r).concat(this.hangTai);
    this.mocTai = dinh; const L = new Set(), con = kho.q('SELECT st,tries,ts FROM tep WHERE r=? AND i=0'); let i = 0;
    for (; i < this.hangTai.length && L.size < 40; i++) { const r = this.hangTai[i], t = con.get(r); if (!da.has(r) && (!t || (t.st === 'loi' && t.tries < 3 && t.ts < lai))) L.add(r); } this.hangTai.splice(0, i); // trong lúc đợi có thể đã có người mở tệp đó rồi
    return bot.map(x => x.r).filter(r => !da.has(r)).concat([...L]);
  }
  /** Tệp Messenger đang chiếm quá mức cho phép trên ổ đĩa chưa. Chỉ đọc phần tin Messenger, đo lại 10 phút một lần hoặc sau mỗi loạt vừa tải. */
  messQua(doLai) {
    if (doLai || !this.doMess || Date.now() - this.doMess > 6e5) { this.doMess = Date.now(); const b = this.kho.q("SELECT COALESCE(sum(t.size),0) b FROM msg m INDEXED BY msg_loai CROSS JOIN tep t ON t.r=m.r WHERE m.conv>='f' AND m.conv<'g' AND m.kind IN ('photo','file','voice','video') AND t.path IS NOT NULL").get().b, qua = b >= (this.tranMess ?? TRAN_MESS); if (qua && !this.messDay) this.log(`[tệp] ảnh, video Messenger đã chiếm ${(b / GB).toFixed(1)} GB, từ giờ mở tới đâu tải tới đó`); this.messDay = qua; }
    return this.messDay;
  }
  /* ---- mức dừng khi chưa có kho Telegram: tệp nằm lại máy chủ mãi nên phần app TỰ tải phải có chỗ dừng. Mở bằng tay thì lúc nào cũng tải. Không tự xoá gì, vì link Zalo chỉ sống chừng hai tuần. ---- */
  /** Mức đang áp dụng, tính bằng byte. 0 là không có mức: đã có kho Telegram, hoặc người dùng chọn không giới hạn */
  tran() { if (this.luu?.co && !this.luu.maCu) return 0; const g = this.kho.get('tep.tran'); return g === null ? this.tranSan() : g * GB; }
  /** Chưa chọn gì thì 20 GB, hoặc một phần năm ổ đĩa nếu ổ nhỏ */
  tranSan() { try { const s = fs.statfsSync(this.dir); return Math.min(20 * GB, Math.floor(s.blocks * s.bsize / 5)); } catch { return 20 * GB; } }
  /** Ảnh và tệp đang nằm trên máy chủ. Cộng từ sổ chứ không dò ổ đĩa, 10 phút một lần hoặc sau mỗi loạt vừa tải; trong một loạt thì cộng dần. */
  chiem(doLai) { if (doLai || !this.lucChiem || Date.now() - this.lucChiem > 6e5) { this.lucChiem = Date.now(); this.soChiem = this.kho.q("SELECT COALESCE(sum(size),0) b FROM tep WHERE st='ok' AND path IS NOT NULL").get().b; } return this.soChiem; }
  quaMuc(doLai) {
    const t = this.tran(), qua = t > 0 && this.chiem(doLai) >= t; if (qua && !this.dayMuc) this.log(`[tệp] chưa có kho Telegram, ảnh và tệp đã chiếm ${(this.soChiem / GB).toFixed(1)} GB trên mức ${(t / GB).toFixed(1)} GB: thôi tự tải, mở tới đâu tải tới đó`); if (!qua && this.dayMuc) this.lanQuet = 0; /* rà lại phần đã bỏ qua */ this.dayMuc = qua; return qua;
  }
  /** App có đang thôi tự tải tệp của cuộc này không: cùng các chỗ dừng với việc tải nền ở dưới */
  thoiTu(conv) { return this.trong() < 12 * GB || this.quaMuc() || (conv[0] === 'f' && !!this.messDay) || !!this.kho.get(`kenh:${conv}`); }
  /** Cho trang Cài đặt. Có kho Telegram thì không có mục này. */
  mucTt() { if (this.luu?.co && !this.luu.maCu) return undefined; const tran = this.tran(), b = this.chiem(); return { b, tran, san: this.tranSan(), dat: this.kho.get('tep.tran'), qua: tran > 0 && b >= tran }; }
  /** Tải nền: tin 40 ngày gần nhất, mới trước cũ sau, từng cái một cho nhẹ máy */
  async nen({ ngayGan = 40, max = 60 * MB, nghi = 80 } = {}) {
    if (this.chay) return 0; this.chay = true; let n = 0; const da = new Set();
    try {
      for (;;) {
        if (this.trong() < this.chua) { this.day = true; this.log('[tệp] ổ đĩa sắp đầy, ngưng tải nền'); break; }
        this.day = false;
        if (this.quaMuc(n > 0)) break;
        const ls = await this.canTai(ngayGan, [...(this.nghi?.() || []).map(a => `${a}:*`), ...(this.messQua(n > 0) ? ['f*'] : [])], da); // Telegram đang đứt thì để tin của nó đó, nối lại rồi tải tiếp
        if (!ls.length) break;
        for (const r of ls) { if (this.quaMuc()) return n; da.add(r); const co = this.mo.get(`${r}:0`), f = await this.lay(r, 0, max).catch(() => null); if (f && this.lucChiem) this.soChiem += f.size || 0; if (co) this.mo.set(`${r}:0`, co); else this.mo.delete(`${r}:0`); n++; if (nghi) await NGU(nghi); if (this.dung) return n; }
      }
    } finally { this.chay = false; }
    return n;
  }
  /** Tệp to của Zalo và WeChat, tới 1,9 GB: từng tệp một, nhỏ trước. Ổ đĩa phải còn đủ chỗ cho bản tải về, bản mã hoá để gửi và 12 GB dự phòng.
      Tệp trong chat Telegram đã nằm sẵn trên Telegram nên chỉ lấy khi mở. */
  async nenTo({ nghi = 2000 } = {}) {
    if (this.dangTo || this.dung) return 0; this.dangTo = true; let n = 0; const bo = new Set();
    try {
      while (!this.dung) {
        if (this.luu?.co && !this.luu.maCu && (!this.luu.mang || this.luu.so1.conB > 2 * GB)) break; // kho Telegram còn đang gửi dở nhiều thì chưa lấy thêm
        const t = this.tran(), con = t && t - this.chiem(n > 0); if (t && con <= 0) break; if (t) for (const { r } of this.kho.q("SELECT r FROM tep WHERE st='lon' AND i=0 AND COALESCE(NULLIF(size,0),?)>?").all(200 * MB, con)) bo.add(r); // chưa có kho thì chỉ lấy tệp còn lọt trong mức
        const m = this.kho.q("SELECT t.r,COALESCE(t.size,0) size FROM tep t JOIN msg m ON m.r=t.r WHERE t.st='lon' AND t.i=0 AND (m.conv LIKE 'z%' OR m.conv LIKE 'w%') AND m.del=0 AND COALESCE(t.size,0)<=? AND t.tries<6 AND (t.tries<2 OR t.ts<?) ORDER BY size LIMIT 300").all(TO_NHAT, Date.now() - 18e5).find(x => !bo.has(x.r)); if (!m) break; bo.add(m.r);
        if (this.trong() < (m.size || 200 * MB) * 2 + this.chua) { this.day = true; this.log(`[tệp] ổ đĩa chưa đủ chỗ cho tệp ${Math.round(m.size / MB)} MB, đợi`); break; }
        const f = await this.lay(m.r, 0, TO_NHAT).catch(() => null); this.mo.delete(`${m.r}:0`); if (f) { n++; this.log(`[tệp] đã lấy tệp to ${Math.round(f.size / MB)} MB`); } if (nghi) await NGU(nghi);
      }
    } finally { this.dangTo = false; } return n;
  }
  /** Bóc chữ trong PDF, Excel, Word đã tải về để tìm và hỏi được nội dung bên trong. Từng tệp một. */
  async bocNen({ max = 25 * MB, nghi = 150 } = {}) {
    if (this.dangBoc) return 0; this.dangBoc = true; let n = 0; const { kho } = this;
    try {
      for (;;) {
        const ls = kho.q("SELECT DISTINCT t.r,m.ts FROM tep t JOIN msg m ON m.r=t.r LEFT JOIN boc b ON b.r=t.r WHERE t.st='ok' AND t.path IS NOT NULL AND b.r IS NULL AND m.kind IN ('file','mail') ORDER BY m.ts DESC LIMIT 20").all(); if (!ls.length) break;
        for (const { r } of ls) {
          const o = []; let st = 'khong';
          for (const t of kho.q("SELECT i,path,name,size FROM tep WHERE r=? AND st='ok' AND path IS NOT NULL ORDER BY i").all(r)) if (bocDuoc(t.path) && t.size <= max) { const s = await bocChu(t.path); if (s === null) st = 'loi'; else if (s) o.push([t.i, s]); }
          if (this.dung) return n; if (o.length) { kho.tx(() => kho.addChu(r, o.length > 1 ? o.map(([i, s]) => `[Tệp ${i + 1}]\n${s}`).join('\n') : o[0][1], true)); /* nhiều tệp trong một thư thì ghi rõ chữ của tệp thứ mấy */ st = 'ok'; n++; }
          kho.q('INSERT OR REPLACE INTO boc(r,st) VALUES(?,?)').run(r, st); if (nghi) await new Promise(s => setTimeout(s, nghi));
        }
      }
    } finally { this.dangBoc = false; }
    return n;
  }
  /** Ảnh đại diện: tải một lần rồi giữ trên máy chủ. Trả { path, mime } hoặc null. */
  async layAnh(id) {
    const a = this.kho.q("SELECT url,path FROM anh WHERE id=? AND url<>''").get(id); if (!a) return null;
    const loai = b => (b[0] === 0xff && b[1] === 0xd8 ? 'image/jpeg' : b.toString('latin1', 1, 4) === 'PNG' ? 'image/png' : b.toString('latin1', 8, 12) === 'WEBP' ? 'image/webp' : b.toString('latin1', 0, 3) === 'GIF' ? 'image/gif' : '');
    const doc = p => { const f = fs.openSync(p, 'r'), b = Buffer.alloc(12); fs.readSync(f, b, 0, 12, 0); fs.closeSync(f); return loai(b); };
    if (a.path && fs.existsSync(a.path)) return { path: a.path, mime: doc(a.path) };
    if (a.url.startsWith('data:')) { const b = Buffer.from(a.url.slice(a.url.indexOf(',') + 1), 'base64'), d = path.join(path.dirname(this.dir), 'anh'), f = path.join(d, createHash('sha256').update(b).digest('hex').slice(0, 32)); fs.mkdirSync(d, { recursive: true, mode: 0o700 }); fs.writeFileSync(f, b, { mode: 0o600 }); this.kho.q('UPDATE anh SET path=? WHERE id=?').run(f, id); return { path: f, mime: loai(b) }; } // ảnh người dùng tự chọn: nằm luôn trong kho để đổi máy chủ vẫn còn
    if (a.url.startsWith('r:')) { const f = await this.lay(Number(a.url.slice(2)), 0, 20 * MB).catch(() => null); return f && doc(f.path) ? { path: f.path, mime: doc(f.path) } : null; }
    this.hongAnh ??= new Map(); const tg = /^(tg|me|wx):/.test(a.url) && this.nguon?.(id.split(':')[0]); if (tg && 'fw'.includes(id[0]) && !tg.san) return null; if (!(tg || this.choPhepFn(a.url)) || this.hongAnh.get(a.url) > Date.now() - 6e5) return null;
    const k = `anh:${id}`; if (this.dang.has(k)) return this.dang.get(k);
    const p = (async () => {
      try {
        const res = tg ? null : await this.fetchFn(a.url, { signal: AbortSignal.timeout(20_000), redirect: 'follow', headers: { 'user-agent': 'Mozilla/5.0' } }); if (res && (!res.ok || (res.url && !this.choPhepFn(res.url)) || Number(res.headers.get('content-length')) > 4 * MB)) { await res.body?.cancel(); throw new Error(`mã ${res.status}`); }
        const b = tg ? (await tg.taiAnh(id, a.url)) || Buffer.alloc(0) : Buffer.from(await res.arrayBuffer()), mime = loai(b); if (!mime || b.length > 4 * MB) throw new Error('không phải ảnh');
        const d = path.join(path.dirname(this.dir), 'anh'); fs.mkdirSync(d, { recursive: true, mode: 0o700 }); const f = path.join(d, createHash('sha256').update(a.url).digest('hex').slice(0, 32));
        fs.writeFileSync(`${f}.part`, b, { mode: 0o600 }); fs.renameSync(`${f}.part`, f); this.kho.q('UPDATE anh SET path=? WHERE id=? AND url=?').run(f, id, a.url); return { path: f, mime };
      } catch { this.hongAnh.set(a.url, Date.now()); return null; }
    })().finally(() => this.dang.delete(k)); this.dang.set(k, p); return p;
  }
  /** Tệp mình vừa gửi đi thì giữ luôn bản gốc, khỏi tải lại từ Zalo */
  nhanSan(r, t) { const m = this.kho.q('SELECT ts FROM msg WHERE r=?').get(r); if (!m) return; const d = this.duong(r, m.ts, t.name); fs.rmSync(d, { force: true }); noiTep(t.path, d); fs.chmodSync(d, 0o600); this.ghi(r, 0, { path: d, name: t.name, mime: mimeOf(t.name), size: t.size, st: 'ok' }); }
  /** Bot đổi luôn ảnh trong tin cũ (lật trang hàng): bỏ tệp, ảnh nhỏ và bản cất của ảnh trước, mở ra thì tải ảnh mới */
  quen(r) {
    const nho = path.join(path.dirname(this.dir), 'nho', String(r % 64)); for (const f of [...this.kho.q('SELECT path FROM tep WHERE r=? AND path IS NOT NULL').all(r).map(t => t.path), path.join(nho, `${r}.jpg`), path.join(nho, `${r}v.jpg`)]) try { fs.rmSync(f, { force: true }); } catch { /* đã mất */ }
    this.kho.datChu(r, ''); for (const b of ['tep', 'boc', 'ocr', 'luu']) this.kho.q(`DELETE FROM ${b} WHERE r=?`).run(r); this.kho.emit('quen', r);
  }
  /** Hình nhãn dán của Zalo, tải một lần rồi giữ. Địa chỉ này mở công khai, chỉ cần số của nhãn dán. */
  async layDan(id) {
    if (!/^\d{1,12}$/.test(id)) return null; const d = path.join(path.dirname(this.dir), 'dan'), f = path.join(d, `${id}.png`); if (fs.existsSync(f)) return f;
    this.hongDan ??= new Map(); if (this.hongDan.get(id) > Date.now() - 36e5) return null; const k = `dan:${id}`; if (this.dang.has(k)) return this.dang.get(k);
    const p = (async () => {
      try {
        const r = await this.fetchFn(`https://zalo-api.zadn.vn/api/emoticon/sticker/webpc?eid=${id}&size=130`, { signal: AbortSignal.timeout(20_000), headers: { 'user-agent': 'Mozilla/5.0' } }), b = r.ok ? Buffer.from(await r.arrayBuffer()) : Buffer.alloc(0);
        if (b.toString('latin1', 1, 4) !== 'PNG' || b.length > 4 * MB) throw new Error('không phải ảnh');
        fs.mkdirSync(d, { recursive: true, mode: 0o700 }); fs.writeFileSync(`${f}.part`, b, { mode: 0o600 }); fs.renameSync(`${f}.part`, f); return f;
      } catch { this.hongDan.set(id, Date.now()); return null; }
    })().finally(() => this.dang.delete(k)); this.dang.set(k, p); return p;
  }
  /** Hình của một ảnh động trong ô tìm. g do máy chủ Zalo trả về, chỉ lấy từ các nơi Zalo dùng. */
  async layGif(g) {
    if (!choGif(g.xem)) { this.log(`[gif] nơi lạ: ${String(g.xem).split('/')[2]}`); return null; } const r = await this.fetchFn(g.xem, { signal: AbortSignal.timeout(20_000), headers: { 'user-agent': 'Mozilla/5.0' } }); if (!r.ok || (r.url && !choGif(r.url)) || Number(r.headers.get('content-length')) > 12 * MB) return null;
    const b = Buffer.from(await r.arrayBuffer()), mime = b.toString('latin1', 0, 3) === 'GIF' ? 'image/gif' : b.toString('latin1', 8, 12) === 'WEBP' ? 'image/webp' : b[0] === 0xff && b[1] === 0xd8 ? 'image/jpeg' : b.toString('latin1', 1, 4) === 'PNG' ? 'image/png' : ''; return mime && b.length <= 12 * MB ? { b, mime } : null;
  }
  thongKe() { const t = this.kho.q("SELECT count(*) n, COALESCE(sum(size),0) b FROM tep WHERE st='ok'").get(); if (!this.luu?.co) { this.soChiem = t.b; this.lucChiem = Date.now(); } /* chưa có kho thì mọi tệp đều nằm trên máy chủ, dùng luôn số này */ return t; }
}
