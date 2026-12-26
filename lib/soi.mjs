// Đọc chữ trong ảnh, chuyển tin thoại thành chữ, dịch. Làm một lần rồi giữ kết quả trong kho.
import os from 'node:os';
import { createHash } from 'node:crypto';
import { NGON } from './ai.mjs';

const LOI = (st, m) => Object.assign(new Error(m), { st }), NGAY = 864e5, MB = 1048576;
const LA_ANH = /^image\/(jpeg|png|webp|gif)$/;

/** Đời của máy đọc chữ, ghi kèm mỗi kết quả. Đời 2 đọc thêm khúc chữ khác màu và những từ có dấu hay bị rớt. */
const DOI = 2;
export class Soi {
  constructor({ kho, tep, may, tro, tam, log = console.log, tai = () => os.loadavg()[0] / os.availableParallelism() }) { Object.assign(this, { kho, tep, may, tro, tam, log, tai }); this.dang = new Map(); this.daSoi = new Set(); kho.on?.('quen', r => this.daSoi.delete(r)); }
  mot(k, f) { if (this.dang.has(k)) return this.dang.get(k); const p = f().finally(() => this.dang.delete(k)); this.dang.set(k, p); return p; }
  ghi(r, i, st, kq = null) { this.kho.q('INSERT OR REPLACE INTO ocr(r,i,st,kq,ts) VALUES(?,?,?,?,?)').run(r, i, st, kq, Date.now()); }

  /** Chữ trong một ảnh: { w, h, dong: [{ x, y, w, h, g, s, n }] }, x y là tâm của từng dòng, g là độ nghiêng (radian) */
  anh(r, i = 0, gap = true) {
    if (typeof r === 'string' && r[0] === 'k') return this.anhKem(r.slice(1));
    r = Number(r); i = Number(i) || 0; const c = this.kho.q("SELECT kq FROM ocr WHERE r=? AND i=? AND st='ok'").get(r, i); const cu = c && JSON.parse(c.kq);
    if (cu && (cu.v === DOI || !gap || !this.may.coAnh)) return Promise.resolve(cu); if (cu) return this.mot(`${r}:${i}:${gap}`, () => this.anh1(r, i, gap).catch(() => cu)); // đọc từ đời trước, có người mở ra xem thì đọc lại một lần
    if (!this.may.coAnh) return Promise.reject(LOI(503, 'Máy chủ chưa cài máy đọc chữ trong ảnh')); return this.mot(`${r}:${i}:${gap}`, () => this.anh1(r, i, gap));
  }
  /** Ảnh người dùng gửi cho trợ lý, không nằm trong tin nào nên kết quả giữ cạnh tệp */
  async anhKem(k) {
    const f = this.may.coAnh && await this.kem?.anh(k, 2400); if (!f) throw LOI(this.may.coAnh ? 404 : 503, this.may.coAnh ? 'Ảnh này không còn' : 'Máy chủ chưa cài máy đọc chữ trong ảnh');
    return this.mot(`k${k}`, () => this.may.doc(f, true).catch(e => { if (e.st) throw e; this.log(`[ảnh] kèm: ${e.message}`); throw LOI(500, 'Không đọc được ảnh này'); }));
  }
  async anh1(r, i, gap) {
    const f = await this.tep.lay(r, i, 40 * MB); if (!f || !LA_ANH.test(f.mime || '')) { if (!gap) this.ghi(r, i, 'khong'); throw LOI(404, 'Ảnh này không còn'); }
    const k = await this.may.doc(f.path, gap).catch(e => { if (e.st) throw e; if (!gap) this.ghi(r, i, 'loi'); this.log(`[ảnh] ${r}: ${e.message}`); throw LOI(500, 'Không đọc được ảnh này'); });
    const q = v => Math.round(v * 10) / 10, kq = { v: DOI, w: k.w, h: k.h, dong: k.dong.map(d => ({ x: q(d.x), y: q(d.y), w: q(d.w), h: q(d.h), g: Math.round(d.g * 1e4) / 1e4, s: d.s, n: d.n })) }; this.ghi(r, i, 'ok', JSON.stringify(kq));
    const chu = chuAnh(kq); if (chu.replace(/[^\p{L}\p{N}]/gu, '').length > 2) this.kho.tx(() => this.kho.addChu(r, chu)); return kq;
  }

  /** Lời nói trong tin thoại. Rỗng là nghe không ra tiếng người. */
  tieng(r, gap = true) {
    r = Number(r); const c = this.kho.q('SELECT text FROM chu WHERE r=?').get(r)?.text; if (c) return Promise.resolve(c); const o = this.kho.q('SELECT st FROM ocr WHERE r=? AND i=0').get(r); if (o?.st === 'khong') return Promise.resolve('');
    if (!this.may.coTieng) return Promise.reject(LOI(503, 'Máy chủ chưa có máy nghe tiếng')); return this.mot(`t${r}:${gap}`, () => this.tieng1(r, gap));
  }
  async tieng1(r, gap) {
    const m = this.kho.q("SELECT conv,x FROM msg WHERE r=? AND kind='voice'").get(r); if (!m) throw LOI(400, 'Đây không phải tin thoại'); if (gap && JSON.parse(m.x).dur > 3e5) throw LOI(400, 'Tin thoại dài quá 5 phút, máy chủ không chuyển được'); const f = await this.tep.lay(r); if (!f) { if (!gap) this.ghi(r, 0, 'mat'); throw LOI(404, 'Tin thoại này không còn lấy được nữa'); }
    const s = await this.may.nghe(f.path, this.tam, gap).catch(e => { if (e.st) throw e; this.log(`[tiếng] ${r}: ${e.message}`); if (!gap) this.ghi(r, 0, 'loi'); throw LOI(500, 'Không chuyển được tin thoại này'); });
    this.ghi(r, 0, s ? 'ok' : 'khong', s ? '""' : null); if (s) this.kho.tx(() => this.kho.addChu(r, s)); this.kho.emit('sua', { conv: m.conv, r }); return s;
  }

  /** Dịch bằng trợ lý, có nhớ. Trình duyệt tự dịch được thì không gọi tới đây. */
  async dich(L, sang = 'vi') {
    if (!NGON[sang]) throw LOI(400, 'Chưa hỗ trợ tiếng này'); L = L.map(s => String(s ?? '').slice(0, 6000)); if (!L.length || L.length > 200) throw LOI(400, 'Không có gì để dịch'); if (L.reduce((a, s) => a + s.length, 0) > 16_000) throw LOI(400, 'Đoạn này dài quá, chọn ngắn lại giúp.');
    const k = s => createHash('sha256').update(`${sang}\n${s}`).digest('base64url').slice(0, 32), co = new Map(), can = [];
    for (const s of new Set(L)) { if (!/\p{L}/u.test(s)) { co.set(s, s); continue; } const c = this.kho.q('SELECT kq FROM dich WHERE k=?').get(k(s)); if (c) co.set(s, c.kq); else can.push(s); }
    if (can.length) { if (!this.tro.claude.co) throw LOI(503, 'Trình duyệt này không tự dịch được và máy chủ chưa có trợ lý. Mở app bằng Chrome trên máy tính để dịch.'); const p = (this.chuoiDich || Promise.resolve()).then(() => this.tro.dich(can, sang)); this.chuoiDich = p.catch(() => {}); const d = await p.catch(e => { this.log(`[dịch] ${e.message}`); throw LOI(502, e.han ? 'Gói Claude đang chạm hạn mức nên chưa dịch được, đợi hết giờ chờ.' : 'Chưa dịch được, thử lại giúp.'); }); this.kho.tx(() => can.forEach((s, i) => { co.set(s, d[i]); this.kho.q('INSERT OR REPLACE INTO dich(k,kq,ts) VALUES(?,?,?)').run(k(s), d[i], Date.now()); })); }
    return L.map(s => co.get(s));
  }

  /** Việc nền: ảnh mới trước vì nhanh, đêm khuya mới đọc ảnh cũ, rồi tới tin thoại ngắn (tin trên một phút thì đợi người dùng bấm). Máy đang bận việc khác thì đợi lượt sau. */
  async nen({ gio = new Date(Date.now() + 7 * 36e5).getUTCHours(), lo = 40 } = {}) {
    if (this.dangNen || this.dung) return 0; this.dangNen = true; let n = 0; const { kho } = this;
    try {
      if (this.may.coAnh && kho.get('docanh', true)) for (const r of await this.anhCho(gio < 5, lo)) { if (this.dung || this.tai() > 1.1) return n; try { await this.anh(r, 0, false); n++; } catch (e) { if (e.st === 503) return n; } }
      if (this.may.coTieng && kho.get('docthoai', true)) for (const { r } of kho.q("SELECT m.r FROM msg m JOIN tep t ON t.r=m.r AND t.i=0 AND t.st='ok' LEFT JOIN ocr o ON o.r=m.r AND o.i=0 WHERE m.kind='voice' AND m.del=0 AND o.r IS NULL AND NOT EXISTS (SELECT 1 FROM chu c WHERE c.r=m.r) AND m.ts>? ORDER BY m.ts DESC LIMIT 5").all(Date.now() - 45 * NGAY)) { if (this.dung || this.tai() > 1.1) return n; const d = JSON.parse(kho.q('SELECT x FROM msg WHERE r=?').get(r).x).dur || 0; if (d > 6e4) { this.ghi(r, 0, 'dai'); continue; } try { await this.tieng(r, false); n++; } catch (e) { if (e.st === 503) return n; } }
    } finally { this.dangNen = false; }
    return n;
  }
  /** Ảnh chưa đọc chữ: hai ngày gần đây trước; đêm thì lùi dần về ảnh cũ. Ảnh cũ tìm từ bảng tệp (vài chục nghìn) vì bảng tin có hàng trăm nghìn ảnh chưa từng tải về. Lùi hết rồi thì 6 giờ sau mới dò lại.
   *  Hai ngày cũng có cả vạn ảnh mà lượt nào cũng hỏi, nên nhớ những ảnh đã đọc (daSoi) để chỉ xem ảnh mới, và cứ trăm ảnh thì nhường máy một nhịp. */
  async anhCho(dem, lo) {
    const { kho } = this, NHUONG = () => new Promise(s => setTimeout(s, 5)), doc = kho.q('SELECT 1 FROM ocr WHERE r=? AND i=0'), co = kho.q("SELECT 1 FROM tep t CROSS JOIN msg m ON m.r=t.r WHERE t.r=? AND t.i=0 AND t.st='ok' AND m.kind='photo' AND m.del=0"), xong = this.daSoi ??= new Set(), l = [];
    const gan = kho.q("SELECT r FROM msg WHERE kind='photo' AND ts>? ORDER BY ts DESC").all(Date.now() - 2 * NGAY); let n = 0;
    for (const { r } of gan) { if (xong.has(r)) continue; if (++n % 100 === 0) { await NHUONG(); if (this.dung) return []; } if (doc.get(r)) xong.add(r); else if (co.get(r)) { l.push(r); if (l.length >= lo) break; } }
    if (xong.size > gan.length + 2000) { const c = new Set(gan.map(x => x.r)); for (const r of xong) if (!c.has(r)) xong.delete(r); } if (!dem || l.length >= lo || this.hetCu > Date.now() - 6 * 36e5) return l;
    const cu = [], T = kho.q("SELECT r FROM tep WHERE r<? AND i=0 AND st='ok' ORDER BY r DESC LIMIT 200"); let moc = this.docCu ?? Number.MAX_SAFE_INTEGER;
    for (;;) { const k = T.all(moc); for (const { r } of k) if (cu.length < lo) { moc = r; if (!doc.get(r) && co.get(r)) cu.push(r); } if (cu.length >= lo || k.length < 200) break; await NHUONG(); if (this.dung) return []; }
    if (!cu.length) { this.hetCu = this.docCu === undefined ? Date.now() : 0; this.docCu = undefined; } else this.docCu = cu.at(-1);
    return [...new Set([...l, ...cu])].slice(0, lo);
  }
  /** Số ảnh đã đọc chữ cho trang Cài đặt. Trang nào mở ra cũng hỏi số này nên không đếm lúc hỏi: đưa số đã đếm lần trước, quá 10 phút thì đếm lại ở nền, từng khúc nhỏ. */
  thongKe() { if (!this.dangDem && !(this.soAnh?.luc > Date.now() - 6e5)) { this.dangDem = true; this.demAnh().catch(e => this.log(`[ảnh] đếm: ${e.message}`)).finally(() => { this.dangDem = false; }); } return { coAnh: this.may.coAnh, coTieng: this.may.coTieng, doc: this.soAnh?.doc, tong: this.soAnh?.tong }; }
  async demAnh(khuc = 400) {
    const { kho } = this, S = kho.db.prepare("SELECT t.r,(SELECT 1 FROM msg WHERE r=t.r AND kind='photo') a,(SELECT 1 FROM ocr WHERE r=t.r AND i=0 AND st='ok') d FROM tep t WHERE t.r>? AND t.i=0 AND t.st='ok' ORDER BY t.r LIMIT ?"); let r = -1, doc = 0, tong = 0;
    for (;;) { const l = S.all(r, khuc); for (const x of l) if (x.a) { tong++; if (x.d) doc++; } if (l.length < khuc || this.dung) break; r = l.at(-1).r; await new Promise(s => setTimeout(s, 20)); } this.soAnh = { luc: Date.now(), doc, tong };
  }
}
/** Ghép các dòng trên ảnh thành đoạn chữ, cùng hàng thì cách nhau bằng khoảng trắng */
export const chuAnh = k => { const h = []; for (const d of k.dong) (h[d.n] ??= []).push(d.s); return h.filter(Boolean).map(x => x.join('  ')).join('\n'); };
