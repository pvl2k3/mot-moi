// Số điện thoại app giữ lại cho chủ. Zalo cho mỗi người ẩn số bất cứ lúc nào, ẩn rồi thì hỏi Zalo không ra nữa, nên số nào chủ đã có trong tay thì app cất một bản riêng.
//   nguon: tim = Zalo nhận số này là của người đó lúc chủ tìm bằng số, ban = người đó từng để hiện số trên Zalo, the = số ghi trên danh thiếp, tay = chủ tự ghi.
//   Khoá người giống ghi chú riêng (khoaGhi): theo loại tài khoản + mã người. nick: mã nick Zalo đã thấy số, vì mỗi nick được Zalo cấp một mã khác về cùng một người.
//   het: lúc nick đó thấy số này đã thuộc một tài khoản Zalo khác. Không xoá, chỉ nói rõ khi hiện ra.
//   Một người nhiều số: số Zalo đã nhận (tim, ban) đứng trước số trên danh thiếp hay tự ghi, vì chỉ số đó chắc là số Zalo của họ.
//   Trò chuyện đang ẩn bằng mã (conv.kin): số app giữ không được ra ở chỗ nào chưa gõ mã, xem anCo() và nơi gọi.
//   Chỉ nằm trong app, không gửi đi đâu. Bảng sodt được sao lưu như mọi bảng khác.
import { khoaGhi, matNguoi } from './ghi-nguoi.mjs';
const LOI = (st, m) => Object.assign(new Error(m), { st }), DAY = 864e5, CHAC = "nguon IN ('tim','ban')", laChac = n => n === 'tim' || n === 'ban';
export const NGUON = ['tim', 'ban', 'the', 'tay'];
/** Đưa số về một dạng: 0903456789, máy bàn 02838123456, nước ngoài +14155550100. Sai dạng thì rỗng. */
export const chuanSo = s => { const t = String(s ?? '').replace(/[\s.()\u00a0-]/g, ''), v = /^(?:(?:\+|00)?84|0)([1-9]\d{8,9})$/.exec(t); if (v) return `0${v[1]}`; const n = /^(?:\+|00)([1-9]\d{7,14})$/.exec(t); return n && !/^84/.test(n[1]) ? `+${n[1]}` : ''; };
/** Số do Zalo đưa: số nước ngoài không có dấu + đứng đầu */
export const soZalo = s => chuanSo(s) || (/^[1-9]\d{8,14}$/.test(String(s ?? '')) ? chuanSo(`+${s}`) : '');

export class SoDt {
  constructor({ kho }) { this.kho = kho; kho.db.exec("CREATE TABLE IF NOT EXISTS sodt(nguoi TEXT NOT NULL, so TEXT NOT NULL, nguon TEXT NOT NULL, nick TEXT NOT NULL DEFAULT '', ts INTEGER NOT NULL, het INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(nguoi,so)) WITHOUT ROWID"); }
  /** Các số đang giữ của một người: số còn đúng trước, rồi số Zalo đã nhận, rồi số mới nhất. v: mã cuộc trò chuyện riêng, ví dụ z2:0:123 */
  cua(v) { const k = khoaGhi(v); return k ? this.kho.q(`SELECT so,nguon,ts,het FROM sodt WHERE nguoi=? ORDER BY het>0,NOT ${CHAC},ts DESC,so`).all(k).map(x => ({ so: x.so, nguon: x.nguon, ts: x.ts, ...(x.het ? { het: x.het } : {}) })) : []; }
  /** Số nên dùng của một người, không có thì rỗng */
  mot(v) { const x = this.cua(v)[0]; return x && !x.het ? x.so : ''; }
  /** Cất một số, trả số đã đưa về một dạng. Zalo vừa nhận số là của người này thì ai khác từng mang số đó, theo cùng nick, là đã bỏ số. */
  nho(v, so, nguon, nick = '', ts = Date.now()) {
    const { kho } = this, k = khoaGhi(v), s = soZalo(so); if (!k || !s || !NGUON.includes(nguon)) return ''; const cu = kho.q('SELECT nguon,nick,ts,het FROM sodt WHERE nguoi=? AND so=?').get(k, s), moi = laChac(nguon) && this.chuaChac(cu, nick);
    if (!cu) kho.q('INSERT INTO sodt(nguoi,so,nguon,nick,ts,het) VALUES(?,?,?,?,?,0)').run(k, s, nguon, nick, ts);
    else if (moi || (nguon === 'tim' && ts - cu.ts > DAY) /* vừa hỏi lại Zalo và vẫn đúng: ghi ngày mới */ || (nguon === 'tay' && cu.het)) kho.q('UPDATE sodt SET nguon=?,nick=?,ts=?,het=0 WHERE nguoi=? AND so=?').run(nguon, nick, ts, k, s);
    if (nguon === 'tim' || moi) this.doiChu(k, s, nick, ts); return s;
  }
  /** Dòng này chưa ghi nhận rằng Zalo nói số đang là của người đó: chưa có, từng bị đánh dấu đổi chủ, chỉ là số tự ghi, hoặc ghi lúc chưa biết mã nick */
  chuaChac(cu, nick) { return !cu || cu.het > 0 || !laChac(cu.nguon) || (!cu.nick && !!nick); }
  doiChu(k, s, nick, ts) { if (nick) this.kho.q(`UPDATE sodt SET het=? WHERE so=? AND nick=? AND nguoi<>? AND het=0 AND ${CHAC}`).run(ts, s, nick, k); }
  /** Cả danh bạ của một nick: ai đang để hiện số thì cất, sau này họ ẩn đi vẫn còn. Danh bạ được đọc lại nửa giờ một lần nên chỉ ghi chỗ nào khác với lần trước. M: mã người → số. Trả số dòng vừa ghi. */
  nhoBan(acc, M, nick = '', ts = Date.now()) {
    if (!M?.size) return 0; const co = new Map(); for (const x of this.kho.q('SELECT nguoi,so,nguon,nick,het FROM sodt').all()) { if (!co.has(x.so)) co.set(x.so, []); co.get(x.so).push(x); }
    const L = []; for (const [uid, so] of M) { const k = khoaGhi(`${acc}:0:${uid}`), s = soZalo(so); if (k && s && this.chuaChac(co.get(s)?.find(x => x.nguoi === k), nick)) L.push([k, s]); } if (!L.length) return 0;
    this.kho.tx(() => { for (const [k, s] of L) { this.kho.q("INSERT INTO sodt(nguoi,so,nguon,nick,ts,het) VALUES(?,?,'ban',?,?,0) ON CONFLICT(nguoi,so) DO UPDATE SET nguon='ban',nick=excluded.nick,ts=excluded.ts,het=0").run(k, s, nick, ts); if (co.get(s)?.some(x => x.nguoi !== k && x.nick === nick && !x.het)) this.doiChu(k, s, nick, ts); /* bảng không có chỉ mục theo số, nên chỉ quét khi đúng là có người khác đang mang số này */ } }); return L.length;
  }
  bo(v, so) { return this.kho.q('DELETE FROM sodt WHERE nguoi=? AND so=?').run(khoaGhi(v), chuanSo(so)).changes; }
  /** Chủ sửa ở bảng thông tin: thêm một số, hoặc đưa lại đúng dòng vừa xoá (nguon, ts, het của dòng đó) */
  ghi(v, so, { nguon, ts, het, nick = '' } = {}) {
    const k = khoaGhi(v), luc = x => Number.isSafeInteger(x) && x > 0 && x <= Date.now(); if (!k) throw LOI(400, 'Không lưu số cho mục này được'); const s = chuanSo(so); if (!s) throw LOI(400, 'Số điện thoại chưa đúng, ví dụ 0903 456 789. Số nước ngoài thì gõ dấu + và mã nước ở đầu.');
    if (NGUON.includes(nguon) && luc(ts)) this.kho.q('INSERT OR IGNORE INTO sodt(nguoi,so,nguon,nick,ts,het) VALUES(?,?,?,?,?,?)').run(k, s, nguon, nick, ts, luc(het) ? het : 0); /* hoàn tác: chép lại nguyên dòng cũ, không đụng tới số của ai khác */ else this.nho(v, s, 'tay', nick); return s;
  }
  /** Trò chuyện riêng với người này đang ẩn bằng mã */
  anCo(v) { return this.kho.q('SELECT kin FROM conv WHERE id=?').get(v)?.kin > 0; }
  /** Mã người đang giữ số này theo một nick, bỏ qua người có trò chuyện đang ẩn ở tài khoản acc */
  aiCo(so, nick, acc) { return this.kho.q(`SELECT nguoi FROM sodt WHERE so=? AND nick=? AND het=0 ORDER BY NOT ${CHAC},ts DESC`).all(soZalo(so), nick).map(x => x.nguoi.split(':')[2]).find(u => !this.anCo(`${acc}:0:${u}`)) || ''; }
  /** Số giữ của mọi người theo một nick: mã người → các số còn đúng, thứ tự như cua() */
  theoNick(nick) { const M = new Map(); for (const x of this.kho.q(`SELECT nguoi,so FROM sodt WHERE nick=? AND het=0 ORDER BY NOT ${CHAC},ts DESC,so`).all(nick)) { const u = x.nguoi.split(':')[2]; if (!M.has(u)) M.set(u, []); M.get(u).push(x.so); } return M; }
  /** Người có số chứa đoạn đang gõ, chỉ kể người có cuộc trò chuyện ở tài khoản này */
  tim(doan, acc, nick, limit = 20) { return this.kho.q(`SELECT substr(s.nguoi,5) uid,s.so FROM sodt s JOIN conv c ON c.id=?||substr(s.nguoi,2) WHERE s.nick=? AND s.het=0 AND instr(s.so,?)>0 ORDER BY NOT s.${CHAC},s.ts DESC LIMIT ?`).all(acc, nick, doan, limit).map(x => [x.uid, x.so]); }
  /** Vừa xoá hẳn một tài khoản: số của người không còn gặp ở tài khoản nào nữa thì mất theo, như ghi chú riêng */
  boMo(l) { const bo = [...new Set(this.kho.q('SELECT nguoi FROM sodt WHERE substr(nguoi,1,2)=?').all(`${l}:`).map(x => x.nguoi))].filter(k => matNguoi(this.kho, k)); this.kho.tx(() => { for (const k of bo) this.kho.q('DELETE FROM sodt WHERE nguoi=?').run(k); }); return bo.length; }
}
