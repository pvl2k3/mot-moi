// Ghi chú riêng về một người, một nhóm hay một địa chỉ mail: công ty, mặt hàng, tình trạng, ghi thêm. Chỉ nằm trong app, không bao giờ gửi sang Zalo, Telegram hay mail.
//   Khoá là loại tài khoản + mã người, không kèm số thứ tự tài khoản: cùng mã gặp ở hai tài khoản thì chung một ghi chú, ngắt hay cất tài khoản rồi nối lại vẫn còn, xoá hẳn tài khoản thì mới mất (boMo).
//   Riêng Zalo có thể cấp cho mỗi nick một mã khác về cùng một người, khi đó ghi chú ở nick này không hiện ở nick kia.
//   Bảng ngchu nằm trong phần sao lưu như mọi bảng khác, riêng ghi chú về người trên Messenger thì không (lib/loc-mess.mjs, theo cột nguoi).
import { words } from './norm.mjs';
const LOI = (st, m) => Object.assign(new Error(m), { st });
/** Các ô, đúng thứ tự hiện lên. dai: số chữ nhiều nhất. */
export const O_GHI = [['cty', 'Công ty', 160], ['hang', 'Mặt hàng, việc phụ trách', 300], ['tt', 'Tình trạng', 160], ['chu', 'Ghi thêm', 4000]];
/** "z2:0:123" → "z:0:123", "mail:An@Ban.VN" → "mail:an@ban.vn". Sai dạng thì rỗng. */
export const khoaGhi = v => { v = String(v ?? ''); const a = v.length < 300 && /^mail:([^\s@]+@[^\s@]+)$/.exec(v); if (a) return `mail:${a[1].toLowerCase()}`; const b = /^([a-z])\d+:([01]):(.+)$/.exec(v); return v.length < 200 && b && b[1] !== 'm' ? `${b[1]}:${b[2]}:${b[3]}` : ''; };

/** Người (hay nhóm) theo khoá này không còn gặp ở tài khoản nào nữa */
export const matNguoi = (kho, k) => { const [l, t, ...x] = k.split(':'), z = x.join(':'); return !kho.q('SELECT 1 FROM acc a WHERE substr(a.id,1,1)=? AND (EXISTS(SELECT 1 FROM conv WHERE id=a.id||?) OR (?=0 AND EXISTS(SELECT 1 FROM ten WHERE acc=a.id AND uid=?))) LIMIT 1').get(l, `:${t}:${z}`, Number(t), z); };

export class GhiNguoi {
  constructor({ kho }) { this.kho = kho; kho.db.exec("CREATE TABLE IF NOT EXISTS ngchu(nguoi TEXT PRIMARY KEY, cty TEXT NOT NULL DEFAULT '', hang TEXT NOT NULL DEFAULT '', tt TEXT NOT NULL DEFAULT '', chu TEXT NOT NULL DEFAULT '', ts INTEGER NOT NULL) WITHOUT ROWID"); kho.on?.('nap', () => this.quen()); }
  /** Ghi chú của một người, trống thì null. v: mã cuộc trò chuyện riêng, mã nhóm, hoặc "mail:địa chỉ". */
  cua(v) { const k = khoaGhi(v); if (!k) return null; const g = this.kho.q('SELECT cty,hang,tt,chu,ts FROM ngchu WHERE nguoi=?').get(k); return g ? { ...g } : null; }
  /** Lưu. Bỏ trống hết thì xoá. luc: giờ của bản đang sửa, khác bản trong kho nghĩa là máy khác vừa sửa xong. */
  dat(v, b, luc) {
    const k = khoaGhi(v); if (!k) throw LOI(400, 'Không ghi chú cho mục này được'); const cu = this.cua(v), o = {};
    if (luc !== undefined && Number(luc) !== (cu?.ts || 0)) throw LOI(409, 'Ghi chú này vừa được sửa ở máy khác. Mở lại để xem bản mới rồi sửa tiếp.');
    for (const [c, ten, dai] of O_GHI) { const s = String(b[c] ?? '').normalize('NFC').replace(/\r\n?/g, '\n').replace(c === 'chu' ? /[^\S\n]+$/gm : /\s+/g, c === 'chu' ? '' : ' ').trim(); if (s.length > dai) throw LOI(400, `Mục ${ten} dài quá ${dai} chữ`); o[c] = s; }
    if (O_GHI.every(([c]) => !o[c])) { this.kho.q('DELETE FROM ngchu WHERE nguoi=?').run(k); this.nho = null; return null; }
    const ts = Math.max(Date.now(), (cu?.ts || 0) + 1); this.kho.q('INSERT INTO ngchu(nguoi,cty,hang,tt,chu,ts) VALUES(?,?,?,?,?,?) ON CONFLICT(nguoi) DO UPDATE SET cty=excluded.cty,hang=excluded.hang,tt=excluded.tt,chu=excluded.chu,ts=excluded.ts').run(k, o.cty, o.hang, o.tt, o.chu, ts); this.nho = null; return { ...o, ts };
  }
  /** Vừa xoá hẳn một tài khoản: ghi chú về người không còn gặp ở tài khoản nào nữa thì mất theo, vì không còn chỗ nào mở ra được. l: loại tài khoản. coMail(địa chỉ): còn trong sổ địa chỉ của hộp thư khác. */
  boMo(l, coMail) {
    const { kho } = this, bo = kho.q('SELECT nguoi FROM ngchu WHERE substr(nguoi,1,?)=?').all(l === 'm' ? 5 : 2, l === 'm' ? 'mail:' : `${l}:`).map(x => x.nguoi).filter(k => (l === 'm' ? !coMail(k.slice(5)) : matNguoi(kho, k)));
    kho.tx(() => { for (const k of bo) kho.q('DELETE FROM ngchu WHERE nguoi=?').run(k); }); if (bo.length) this.nho = null; return bo.length;
  }
  /** Trợ lý có được đọc ghi chú này không. Ghi chú dùng chung giữa các tài khoản, nên chỉ cần một cuộc trò chuyện với người đó đang ẩn bằng mã (kin 1, 3) hay đang tắt trợ lý là thôi. */
  choAi(v) {
    const k = khoaGhi(v), CAM = '(c.ai=0 OR c.kin IN (1,3) OR a.ai=0) LIMIT 1'; if (!k) return false; if (k.startsWith('mail:')) return !this.kho.q(`SELECT 1 FROM msg m JOIN conv c ON c.id=m.conv JOIN acc a ON a.id=c.acc WHERE m.uid IN (?,?) AND ${CAM}`).get(k.slice(5), String(v).slice(5));
    const [l, ...x] = k.split(':'); return !this.kho.q(`SELECT 1 FROM conv c JOIN acc a ON a.id=c.acc WHERE c.id IN (SELECT id||? FROM acc WHERE id LIKE ?) AND ${CAM}`).get(`:${x.join(':')}`, `${l}_`);
  }
  /** Mọi ghi chú kèm chữ đã bỏ dấu, giữ sẵn trong máy vì ô tìm hỏi theo từng phím gõ */
  so() { return this.nho ??= new Map(this.kho.q('SELECT nguoi k,cty,hang,tt,chu FROM ngchu').all().map(g => [g.k, { ...g, f: ` ${words([g.cty, g.hang, g.tt, g.chu].join(' \n ')).join(' ')}` }])); }
  /** Dựng lại dữ liệu từ bản sao lưu xong thì phần nhớ sẵn đã cũ */
  quen() { this.nho = null; }
  /** Ghi chú có đủ các chữ đang tìm, chữ nào cũng phải khớp từ đầu một từ */
  khop(w) { const o = new Map(); if (w.length) for (const [k, g] of this.so()) if (w.every(x => g.f.includes(` ${x}`))) o.set(k, g); return o; }
  /** Ô nào khớp thì đưa ô đó ra, để dòng kết quả nói rõ vì sao có người này */
  vi(g, w) { const L = O_GHI.map(([c]) => g[c]).filter(Boolean), co = s => { const f = ` ${words(s).join(' ')}`; return w.filter(x => f.includes(` ${x}`)).length; }; return L.map(s => [co(s), s]).filter(x => x[0]).sort((a, b) => b[0] - a[0]).slice(0, 2).map(x => x[1].replace(/\s+/g, ' ')).join('. ').slice(0, 200); }
  /** Một dòng cho trợ lý đọc */
  dong(g) { return O_GHI.filter(([c]) => g[c]).map(([c, t]) => `${t.toLowerCase()}: ${g[c].replace(/\s+/g, ' ').slice(0, 600)}`).join('; '); }
}
