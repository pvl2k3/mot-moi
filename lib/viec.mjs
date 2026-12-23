// Việc cần làm: gộp việc do lượt quét của bot ghi (bot:số) và việc trợ lý tìm ra khi soạn bản nhắc (tl:số).
// Bấm Xong, Bỏ trong app chỉ ghi vào app. Việc của bot thì dấu này nằm ở bảng viecd, Sheet của bot không đổi.
import { ngay, words } from './norm.mjs';

const LOI = (st, m) => Object.assign(new Error(m), { st }), COT = 'id,title,st,due,note,who,convname,conv,quote,nhom,created,updated,uu,dong,dongboi,ly,src,nen,r,doi', NGAY = /^\d{4}-\d\d-\d\d$/, hopNgay = s => NGAY.test(s) && !Number.isNaN(Date.parse(s)) && new Date(`${s}T00:00:00Z`).toISOString().startsWith(s);
/** Việc của cuộc trò chuyện đang ẩn thì không hiện ra */
const HIEN = 'NOT EXISTS (SELECT 1 FROM conv WHERE conv.id=viec.conv AND conv.kin=1)';
/** Số việc để gọi tên cho gọn: việc của bot giữ đúng số trên Sheet, việc của trợ lý có chữ TL đằng trước */
export const maViec = id => (id.startsWith('bot:') ? id.slice(4) : `TL${id.slice(3)}`);
const ra = v => ({ ...v, ma: maViec(v.id), src: v.src ? JSON.parse(v.src) : undefined });

export class Viec {
  constructor({ kho }) { this.kho = kho; }
  mot(id) { const v = this.kho.q(`SELECT ${COT} FROM viec WHERE id=?`).get(String(id)); return v ? ra(v) : null; }
  mo() { return this.kho.q(`SELECT ${COT} FROM viec WHERE st='mo' AND ${HIEN} ORDER BY due IS NULL, due, created DESC`).all().map(ra); }
  dong({ q = '', limit = 300 } = {}) { const w = words(q); return this.kho.q(`SELECT ${COT} FROM viec WHERE st<>'mo' AND ${HIEN} ORDER BY dong DESC, updated DESC`).all().filter(v => { if (!w.length) return true; const s = ` ${words(`${maViec(v.id)} ${v.title} ${v.who || ''} ${v.convname || ''} ${v.note || ''} ${v.ly || ''}`).join(' ')}`; return w.every(x => s.includes(` ${x}`)); }).slice(0, limit).map(ra); }
  dem() { const c = this.kho.q(`SELECT sum(st='mo') mo, sum(st='mo' AND due<?) tre, sum(st<>'mo') dong FROM viec WHERE ${HIEN}`).get(ngay(Date.now())); return { mo: c.mo || 0, tre: c.tre || 0, dong: c.dong || 0 }; }
  /** Việc đóng trong hôm nay, giờ Việt Nam */
  xongNay() { return this.kho.q(`SELECT ${COT} FROM viec WHERE st<>'mo' AND ${HIEN} AND dong>=? ORDER BY dong DESC LIMIT 60`).all(Date.parse(`${ngay(Date.now())}T00:00:00+07:00`)).map(ra); }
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
    if (v.id.startsWith('bot:')) { if (v.st !== 'mo' && v.dongboi !== 'app') throw LOI(400, 'Việc này bot đã đóng trên Sheet, muốn mở lại thì bỏ dấu trên Sheet.'); if (st === 'mo') kho.q('DELETE FROM viecd WHERE id=?').run(v.id); else kho.q('INSERT INTO viecd(id,st,ts) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET st=excluded.st,ts=excluded.ts').run(v.id, st, t); }
    kho.q('UPDATE viec SET st=?,dong=?,dongboi=?,updated=? WHERE id=?').run(st, st === 'mo' ? 0 : t, st === 'mo' ? '' : 'app', t, v.id); kho.emit('viec'); return this.mot(v.id);
  }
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
  vaNhac() { const { kho } = this, k = kho.get('nhac'); if (!k?.quyet?.some(q => !q.id)) return; for (const q of k.quyet) if (!q.id) q.id = (this.khop('', q.viec, q.src?.[0]?.conv) || this.them({ title: q.viec, note: q.han, nen: q.nen, src: q.src })).id; kho.set('nhac', k); }
  /** Bản nhắc để hiện: mỗi mục kèm việc của nó, và những việc trợ lý nhắc hôm trước mà chưa xong */
  nhac() { const k = this.kho.get('nhac'); if (!k) return null; const co = new Set(k.quyet.map(q => q.id)); return { ...k, quyet: k.quyet.map(q => ({ ...q, v: q.id ? this.mot(q.id) : null })), treo: this.mo().filter(v => v.id.startsWith('tl:') && !co.has(v.id)) }; }
}
