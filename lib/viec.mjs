// Việc cần làm: gộp việc do lượt quét của bot ghi (bot:số) và việc trợ lý tìm ra khi soạn bản nhắc (tl:số).
// Bấm Xong, Bỏ trong app chỉ ghi vào app. Việc của bot thì dấu này nằm ở bảng viecd, Sheet của bot không đổi.
import { ngay, words } from './norm.mjs';
import { ngayThat } from '../public/gio.js';

const LOI = (st, m) => Object.assign(new Error(m), { st }), COT = 'id,title,st,due,note,who,convname,conv,quote,nhom,created,updated,uu,dong,dongboi,ly,src,nen,r,doi,bc,(SELECT ngo FROM viecx WHERE viecx.id=viec.id) ngo', NGAY = /^\d{4}-\d\d-\d\d$/, hopNgay = s => NGAY.test(s) && !Number.isNaN(Date.parse(s)) && new Date(`${s}T00:00:00Z`).toISOString().startsWith(s);
/** Việc của cuộc trò chuyện đang ẩn, hay của tài khoản đã cất đi, thì không hiện ra */
const HIEN = 'NOT EXISTS (SELECT 1 FROM conv WHERE conv.id=viec.conv AND conv.kin>0)';
/** Số việc để gọi tên cho gọn: việc của bot giữ đúng số trên Sheet, việc của trợ lý có chữ TL đằng trước */
export const maViec = id => (id.startsWith('bot:') ? id.slice(4) : `TL${id.slice(3)}`);
/** Cột ngo của viecx giữ một cục JSON: { ly, bc, phan } là hình như xong, cho: { ai, gi, ly, bc, tu, ts } là phần của mình đã xong, đang tới lượt người khác, ngay: { cu, moi, ly, bc } là hạn đổi theo tin mới */
const ra = (v, ng) => { const o = v.ngo && v.st === 'mo' ? JSON.parse(v.ngo) : {}; return { ...v, who: ng.hien(v.conv, v.who), convname: v.conv && /^[zw]\d+:0:/.test(v.conv) ? ng.hien(v.conv, v.convname) : v.convname, ma: maViec(v.id), src: v.src ? JSON.parse(v.src) : undefined, bc: v.bc ? JSON.parse(v.bc) : undefined, ngo: o.ly ? { ly: o.ly, bc: o.bc, phan: o.phan } : undefined, cho: o.cho, ngay: o.ngay && o.ngay.moi === v.due ? o.ngay : undefined }; };
/** Việc đang tới lượt người khác làm thì không tính là việc trễ của mình */
const CHOAI = `EXISTS (SELECT 1 FROM viecx x WHERE x.id=viec.id AND x.ngo LIKE '%"cho":{%')`;

export class Viec {
  constructor({ kho }) { this.kho = kho; }
  mot(id) { const v = this.kho.q(`SELECT ${COT} FROM viec WHERE id=?`).get(String(id)); return v ? ra(v, this.kho.ng) : null; }
  mo() { return this.kho.q(`SELECT ${COT} FROM viec WHERE st='mo' AND ${HIEN} ORDER BY due IS NULL, due, created DESC`).all().map(v => ra(v, this.kho.ng)); }
  dong({ q = '', limit = 300 } = {}) { const w = words(q); return this.kho.q(`SELECT ${COT} FROM viec WHERE st<>'mo' AND ${HIEN} ORDER BY dong DESC, updated DESC`).all().filter(v => { if (!w.length) return true; const s = ` ${words(`${maViec(v.id)} ${v.title} ${v.who || ''} ${v.convname || ''} ${this.kho.ng.hien(v.conv, v.who) || ''} ${v.note || ''} ${v.ly || ''}`).join(' ')}`; return w.every(x => s.includes(` ${x}`)); }).slice(0, limit).map(v => ra(v, this.kho.ng)); }
  dem() { const c = this.kho.q(`SELECT sum(st='mo') mo, sum(st='mo' AND due<? AND NOT ${CHOAI}) tre, sum(st='mo' AND ${CHOAI}) cho, sum(st<>'mo') dong FROM viec WHERE ${HIEN}`).get(ngay(Date.now())); return { mo: c.mo || 0, tre: c.tre || 0, cho: c.cho || 0, dong: c.dong || 0 }; }
  /** Việc đóng trong hôm nay, giờ Việt Nam. Việc app tự đóng thì giữ thêm một ngày để còn xem lại. */
  xongNay() { return this.kho.q(`SELECT ${COT} FROM viec WHERE st<>'mo' AND ${HIEN} AND dong>=?1-(CASE WHEN dongboi='may' THEN 86400000 ELSE 0 END) ORDER BY dong DESC LIMIT 80`).all(Date.parse(`${ngay(Date.now())}T00:00:00+07:00`)).map(v => ra(v, this.kho.ng)); }
  /** Dời hạn. ds = [{ id, due }], due trống là bỏ hạn. Trả về hạn cũ để hoàn tác. Chỉ đổi trong app, Sheet của bot giữ nguyên hạn gốc. */
  han(ds) {
    const { kho } = this, t = Date.now(); if (!Array.isArray(ds) || !ds.length || ds.length > 500) throw LOI(400, 'Chưa chọn việc nào');
    const L = ds.map(x => { const v = this.mot(x?.id), due = String(x?.due || ''); if (!v) throw LOI(404, 'Không còn việc này'); if (v.st !== 'mo') throw LOI(400, 'Việc này đã đóng'); if (due && !hopNgay(due)) throw LOI(400, 'Ngày chưa đúng'); return { v, due }; });
    kho.tx(() => { for (const { v, due } of L) {
      const goc = kho.q('SELECT goc FROM viech WHERE id=?').get(v.id)?.goc ?? (v.due || ''), ve = due === goc;
      if (ve) kho.q('DELETE FROM viech WHERE id=?').run(v.id); else kho.q('INSERT INTO viech(id,due,goc,ts) VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET due=excluded.due,ts=excluded.ts').run(v.id, due, goc, t);
      kho.q('UPDATE viec SET due=?,doi=?,updated=? WHERE id=?').run(due || null, ve ? 0 : t, t, v.id);
    } }); kho.emit('viec'); return L.map(({ v }) => ({ id: v.id, due: v.due || '' }));
  }
  /** st: xong | bo | mo */
  dat(id, st) {
    const { kho } = this, v = this.mot(id); if (!v) throw LOI(404, 'Không còn việc này'); if (!['xong', 'bo', 'mo'].includes(st)) throw LOI(400, 'Sai trạng thái'); const t = Date.now();
    if (v.id.startsWith('bot:')) { if (v.st !== 'mo' && !['app', 'may'].includes(v.dongboi)) throw LOI(400, 'Việc này bot đã đóng trên Sheet, muốn mở lại thì bỏ dấu trên Sheet.'); if (st === 'mo') kho.q('DELETE FROM viecd WHERE id=?').run(v.id); else kho.q('INSERT INTO viecd(id,st,ts) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET st=excluded.st,ts=excluded.ts,boi=\'\',ly=\'\',bc=\'\'').run(v.id, st, t); }
    if (st === 'mo' && v.dongboi === 'may') this.chua(v.id, t); // người dùng bảo chưa xong thì từ giờ chỉ xét tin mới hơn
    kho.q("UPDATE viec SET st=?,dong=?,dongboi=?,updated=?,ly='',bc='' WHERE id=?").run(st, st === 'mo' ? 0 : t, st === 'mo' ? '' : 'app', t, v.id); kho.emit('viec'); return this.mot(v.id);
  }
  /** App tự đóng (lib/tu-xong.mjs). ly: vì sao, bc: các tin làm căn cứ, thay: việc giữ lại khi trùng nhau */
  may(id, { st = 'xong', ly = '', bc = [], thay = '' }) {
    const { kho } = this, t = Date.now(), B = JSON.stringify(bc);
    kho.tx(() => { if (id.startsWith('bot:')) kho.q("INSERT INTO viecd(id,st,ts,boi,ly,bc) VALUES(?,?,?,'may',?,?) ON CONFLICT(id) DO UPDATE SET st=excluded.st,ts=excluded.ts,boi='may',ly=excluded.ly,bc=excluded.bc").run(id, st, t, ly, B); kho.q("UPDATE viec SET st=?,dong=?,dongboi='may',ly=?,bc=?,updated=? WHERE id=?").run(st, t, ly, B, t, id); kho.q("UPDATE viecx SET ngo='' WHERE id=?").run(id); const k = thay && kho.get('nhac'); if (k?.quyet?.some(q => q.id === id)) { const co = k.quyet.some(q => q.id === thay); k.quyet = k.quyet.filter(q => q.id !== id || !co).map(q => (q.id === id ? { ...q, id: thay } : q)); kho.set('nhac', k); } }); kho.emit('viec');
  }
  /** Việc gộp mới xong một phần: phần xong thành một việc đã đóng riêng, việc cũ đổi tên còn phần chưa xong */
  tach(id, X, con) {
    const { kho } = this, v = this.mot(id); for (const p of X) { const m = this.them({ title: p.y || v.title, nhom: v.nhom, src: v.src }); this.may(m.id, p); } if (con) { kho.q("UPDATE viec SET title=?,updated=? WHERE id=?").run(con, Date.now(), id); const k = kho.get('nhac'), q = k?.quyet?.find(q => q.id === id); if (q) { q.viec = con; kho.set('nhac', k); } } kho.emit('viec');
  }
  /** Điều app nhận ra ở một việc còn mở: hình như xong (ly, bc, phan), đang tới lượt người khác (cho), hạn đổi theo tin (ngay). Trống hết thì xoá. */
  ngo(id, o) { o = Object.fromEntries(Object.entries(o || {}).filter(([, v]) => v)); const s = Object.keys(o).length ? JSON.stringify(o) : ''; if ((this.kho.q('SELECT ngo FROM viecx WHERE id=?').get(id)?.ngo || '') === s) return; this.kho.q('INSERT INTO viecx(id,ngo) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET ngo=excluded.ngo').run(id, s); this.kho.emit('viec'); }
  /** Bước nêu trong bản nhắc đã làm xong. Việc gốc có khi còn dài (gửi bill xong còn đợi tiền về) nên chỉ bước này đóng. moi: bước tiếp theo nếu vẫn còn tới lượt mình */
  buoc(id, { ly = '', bc = [], moi = '' }) {
    const { kho } = this, k = kho.get('nhac'), q = k?.quyet?.find(q => q.id === id); if (!q) return; (k.buoc ||= []).unshift({ ...q, ts: Date.now(), ly, bc }); k.buoc.length = Math.min(k.buoc.length, 20);
    if (moi) Object.assign(q, { viec: moi, nen: '', vi: ly, src: bc.length ? bc : q.src }); else k.quyet = k.quyet.filter(x => x !== q); kho.set('nhac', k); kho.emit('viec');
  }
  /** Người dùng nói việc này chưa xong. Bước app vừa đóng thì trả lại chỗ cũ. */
  chua(id, t = Date.now()) { const v = this.mot(id); if (!v) throw LOI(404, 'Không còn việc này'); const k = this.kho.get('nhac'), b = k?.buoc?.find(q => q.id === v.id); if (b) { const q = { ...b }; delete q.ts; delete q.ly; delete q.bc; k.buoc = k.buoc.filter(x => x.id !== v.id); k.quyet = [q, ...k.quyet.filter(x => x.id !== v.id)]; this.kho.set('nhac', k); } this.kho.q("INSERT INTO viecx(id,mo) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET mo=excluded.mo,ngo='',hk=''").run(v.id, t); this.kho.emit('viec'); return this.mot(v.id); }
  /** Tìm việc đang mở theo số trợ lý đưa ra, hoặc theo tên gần giống ở cùng cuộc trò chuyện */
  khop(ma, ten, conv) {
    const m = /^#?\s*(TL)?\s*(\d+)$/i.exec(String(ma ?? '').trim()), v = m && this.mot(`${m[1] ? 'tl' : 'bot'}:${m[2]}`); if (v?.st === 'mo') return v;
    const a = new Set(words(ten).filter(w => w.length > 1)); if (a.size < 2) return null; let g = null, d = 0;
    for (const x of this.mo()) { const b = new Set(words(x.title).filter(w => w.length > 1)); let n = 0; for (const w of a) if (b.has(w)) n++; const t = n / Math.min(a.size, b.size || 1) * (n >= 3 ? 1 : .6), can = conv && x.conv === conv ? .6 : .85; if (t >= can && t > d) { g = x; d = t; } } return g;
  }
  /** Ghi một việc trợ lý tìm ra. v = { title, due, note, nen, src: [tin gốc] } */
  them(v) {
    const { kho } = this, s = v.src?.[0], m = s && kho.q('SELECT m.who,m.self,m.text,c.name,c.type FROM msg m JOIN conv c ON c.id=m.conv WHERE m.r=?').get(s.r), n = kho.get('viec.so', 0) + 1; kho.set('viec.so', n); const id = `tl:${n}`, t = Date.now();
    kho.q('INSERT INTO viec(id,title,st,due,note,who,convname,conv,quote,nhom,created,updated,src,nen,r) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(id, v.title, 'mo', v.due || null, v.note || null, m ? (m.self ? '' : m.who || (m.type === 0 ? m.name : '')) || null : null, m?.name || null, s?.conv || null, m?.text ? m.text.replace(/\s+/g, ' ').slice(0, 300) : null, v.nhom || 'khac', t, t, JSON.stringify(v.src || []), v.nen || '', s?.r || null);
    return this.mot(id);
  }
  /** Bản nhắc cũ soạn trước khi có nút Xong: gắn cho mỗi mục một việc để bấm được */
  vaNhac() { const { kho } = this, k = kho.get('nhac'); if (!k?.quyet?.some(q => !q.id)) return; for (const q of k.quyet) if (!q.id) q.id = (this.khop('', q.viec, q.src?.[0]?.conv) || this.them({ title: q.viec, note: ngayThat(q.han, k.ts), nen: q.nen, src: q.src })).id; kho.set('nhac', k); }
  /** Bản nhắc để hiện: mỗi mục kèm việc của nó, và những việc trợ lý nhắc hôm trước mà chưa xong */
  nhac() { const k = this.kho.get('nhac'); if (!k) return null; const co = new Set(k.quyet.map(q => q.id)); return { ...k, quyet: k.quyet.map(q => ({ ...q, v: q.id ? this.mot(q.id) : null })), treo: this.mo().filter(v => v.id.startsWith('tl:') && !co.has(v.id)) }; }
}
