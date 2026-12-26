// Bỏ một tài khoản không dùng nữa ra khỏi app. Tài khoản gốc bên Zalo, Telegram, mail... không bị đụng tới. Có hai cách:
//   cất: tài khoản và mọi cuộc trò chuyện của nó không hiện ở đâu nữa (danh sách, tìm kiếm, số đếm, Hôm nay, trợ lý). Tin còn nguyên, đưa lại lúc nào cũng được.
//   xoá: tin và tệp mất hẳn khỏi app, không lấy lại được. Làm từng đợt nhỏ để app vẫn chạy, tắt app giữa chừng thì lần sau xoá tiếp.
// Cuộc đang cất có conv.kin là 2, còn 3 là cuộc vốn đã ẩn bằng mã 4 số, nên mọi chỗ chỉ lấy kin=0 thì tự bỏ qua.
// Sổ: acc.cat là các tài khoản đang cất, acc.xoa là đang xoá dở, acc.thoi là ô đã bỏ hẳn, để ô có sẵn không tự mở lại lúc khởi động.
import fs from 'node:fs';
import path from 'node:path';

const LOI = (st, m) => Object.assign(new Error(m), { st }), NGU = ms => new Promise(s => setTimeout(s, ms));
const THEO_CUOC = ['den', 'nhapd', 'thec', 'cho', 'tv', 'gui', 'docc'], CON = ['chu', 'tep', 'ocr', 'cx', 'sao', 'tan', 'goc', 'boc', 'luu', 'ghi', 'thug', 'docm'];

export class BoAcc {
  /** xoaCuoc(c, tuy): xoá chữ, tệp, ảnh thu nhỏ của một cuộc. dung(id): dừng đường nối và bỏ ô khỏi app. luu: thư mục cất bản lưu của các tin trùng đã gộp, trong đó có chữ của tin. quen(id): ô vừa bỏ hẳn, chỗ nào còn nhớ người của nó trong bộ nhớ thì quên đi */
  constructor({ kho, xoaCuoc, dung, luu = '', quen = () => {}, bao = () => {}, log = console.log, nghi = 15, thua = 2000 }) { Object.assign(this, { kho, xoaCuoc, dung, luu, quen, bao, log, nghi, thua }); }
  so(k) { return this.kho.get(`acc.${k}`) || []; }
  dat(k, l) { l.length ? this.kho.set(`acc.${k}`, l) : this.kho.bo(`acc.${k}`); }
  /** Đang cất hay đang xoá dở */
  an(id) { return this.so('cat').some(a => a.id === id); }
  thoi(id) { return this.so('thoi').includes(id); }
  /** Ô này được mở lại cho một tài khoản mới */
  mo(id) { if (this.thoi(id)) this.dat('thoi', this.so('thoi').filter(x => x !== id)); }
  /** Có gì trong đó, để hỏi lại cho rõ trước khi xoá */
  xem(id) {
    const { kho } = this, c = kho.q('SELECT count(*) c,COALESCE(sum(n),0) n FROM conv WHERE acc=? AND n>0').get(id), dau = [`${id}:`, `${id};`];
    return { cuoc: c.c, tin: c.n, hen: kho.q("SELECT count(*) n FROM gui WHERE st='hen' AND conv>=? AND conv<?").get(...dau).n, viec: kho.q("SELECT count(*) n FROM viec WHERE st='mo' AND conv>=? AND conv<?").get(...dau).n };
  }
  /** Danh sách cho trang Cài đặt */
  ds() { const x = new Set(this.so('xoa')); return this.so('cat').map(a => ({ ...a, n: this.kho.q('SELECT COALESCE(sum(n),0) n FROM conv WHERE acc=?').get(a.id).n, xoa: x.has(a.id) || undefined })); }
  /** ten: tên trước khi ngắt, vì ngắt hộp thư xong là mất địa chỉ */
  cat(id, ten) {
    if (this.an(id)) return; const { kho } = this, a = kho.accs().find(a => a.id === id); if (!a) throw LOI(404, 'Không có tài khoản này'); if (a.src) throw LOI(400, 'Ngắt tài khoản này trước đã');
    kho.tx(() => { kho.q('UPDATE conv SET kin=kin+2 WHERE acc=? AND kin<2').run(id); kho.q("UPDATE gui SET st='huy' WHERE st='hen' AND conv>=? AND conv<?").run(`${id}:`, `${id};`); this.dat('cat', [...this.so('cat'), { id, kind: a.kind, ten: ten || a.name, luc: Date.now() }]); }); this.log(`[${id}] cất khỏi danh sách`); this.bao();
  }
  dua(id) {
    if (this.so('xoa').includes(id)) throw LOI(400, 'Tài khoản này đang được xoá, không đưa lại được nữa'); if (!this.an(id)) return; const { kho } = this;
    kho.tx(() => { kho.q('UPDATE conv SET kin=kin-2 WHERE acc=? AND kin>1').run(id); this.dat('cat', this.so('cat').filter(a => a.id !== id)); }); this.log(`[${id}] đưa lại vào danh sách`); this.bao();
  }
  /** Tài khoản đang cất mà vừa được nối lại thì tự hiện ra, không thì tin mới về mà không ai thấy */
  soat() { for (const a of this.so('cat')) if (this.kho.q("SELECT 1 FROM acc WHERE id=? AND src<>''").get(a.id) && !this.so('xoa').includes(a.id)) this.dua(a.id); }
  xoa(id, ten) { this.cat(id, ten); if (!this.so('xoa').includes(id)) this.dat('xoa', [...this.so('xoa'), id]); this.dung(id); this.bao(); this.chay(); }
  /** Xoá nốt những gì đang dở. Gọi lại lúc nào cũng được. */
  chay() { return this.dang ??= this.lam().catch(e => { if (this.kho.db.isOpen) this.log(`[xoá tài khoản] ${e.stack || e.message}`); }).finally(() => { this.dang = null; }); }
  async lam() {
    const { kho } = this; let id, luc = Date.now(); const baoThua = () => { if (Date.now() - luc >= this.thua) { luc = Date.now(); this.bao(); } }; // mỗi lần báo là trang tải lại cả danh sách, mà mỗi người bạn là một cuộc: báo từng cuộc thì trang đứng
    while (kho.db.isOpen && (id = this.so('xoa')[0])) {
      const t = Date.now(), L = kho.q('SELECT id,acc FROM conv WHERE acc=? ORDER BY last_ts').all(id); let n = 0;
      for (const c of L) { n += await this.xoaCuoc(c, { it: 100, nghi: this.nghi }); if (!kho.db.isOpen) return; await this.boDong(c.id); if (!kho.db.isOpen) return; baoThua(); }
      this.boO(id); this.log(`[${id}] đã xoá hẳn tài khoản: ${L.length} cuộc, ${n} tin, ${Math.round((Date.now() - t) / 1000)} giây`); this.bao();
    }
  }
  /** Bỏ các dòng trống còn lại của một cuộc, để sau này nối lại đúng tài khoản đó thì lấy lại được tin cũ. Dòng cuối bảng phải chừa: xoá nó thì SQLite cấp lại số đó cho tin khác. */
  async boDong(conv) {
    const { kho } = this; for (;;) {
      if (!kho.db.isOpen) return; const l = kho.q("SELECT r,who FROM msg WHERE conv=? AND r<(SELECT max(r) FROM msg) LIMIT 200").all(conv); if (!l.length) break;
      kho.tx(() => { for (const { r } of l) { kho.q("INSERT INTO tim(tim,rowid,norm,who,them) VALUES('delete',?,'','','')").run(r); for (const b of ['msg', ...CON]) kho.q(`DELETE FROM ${b} WHERE r=?`).run(r); } }); await NGU(this.nghi);
    }
    kho.tx(() => { for (const b of THEO_CUOC) kho.q(`DELETE FROM ${b} WHERE conv=?`).run(conv); kho.q('UPDATE nv SET conv=NULL,r=NULL WHERE conv=?').run(conv); const V = "(SELECT id FROM viec WHERE conv=? AND id NOT LIKE 'bot:%')"; for (const b of ['viecd', 'viecx', 'viech']) kho.q(`DELETE FROM ${b} WHERE id IN ${V}`).run(conv); kho.q(`DELETE FROM viec WHERE id IN ${V}`).run(conv); kho.q('DELETE FROM conv WHERE id=?').run(conv); });
  }
  /** Bỏ hẳn ô: tên người, ảnh đại diện, khoá mã hoá, dấu nhớ của tài khoản này */
  boO(id) {
    if (this.luu && fs.existsSync(this.luu)) for (const f of fs.readdirSync(this.luu)) if (f.startsWith(`${id}-`)) fs.rmSync(path.join(this.luu, f), { force: true });
    const { kho } = this, d = [`${id}:`, `${id};`]; kho.tx(() => {
      kho.q('DELETE FROM conv WHERE acc=?').run(id); kho.q('DELETE FROM ten WHERE acc=?').run(id); kho.q('DELETE FROM thunhap WHERE acc=?').run(id); kho.q('DELETE FROM anh WHERE id>=? AND id<?').run(...d); kho.q('DELETE FROM kin WHERE k>=? AND k<?').run(...d);
      for (const k of kho.q('SELECT k FROM kv WHERE instr(k,?)>0').all(id).map(x => x.k)) if (new RegExp(`(^|[.:])${id}([.:]|$)`).test(k)) kho.bo(k);
      kho.q('DELETE FROM acc WHERE id=?').run(id); for (const k of ['cat', 'xoa']) this.dat(k, this.so(k).filter(a => (a.id || a) !== id)); if (!this.thoi(id)) this.dat('thoi', [...this.so('thoi'), id]);
    }); this.quen(id);
  }
}
