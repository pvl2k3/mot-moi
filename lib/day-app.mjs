// Đánh thức app Android đã đóng (từ bản 1.0.7). Điện thoại hay tự đóng băng app chạy nền: đường nghe của app chết mà máy chủ không hề biết, nên người ta gọi tới thì máy im.
// Ở đây gửi đúng tin mà đường nghe vẫn gửi, nhưng qua dịch vụ thông báo của Google, nơi được phép đánh thức app. Cùng cách với thông báo đẩy của trình duyệt (day.mjs): nội dung mã hoá riêng cho từng máy, Google chỉ chuyển hộ.
// Cuộc gọi thì luôn gửi, kể cả khi đường nghe trông như đang nối. App nhận hai lần cùng một tin thì tự bỏ bớt.
import { randomBytes } from 'node:crypto';

const LOI = (st, m) => Object.assign(new Error(m), { st }), GIO = 3600e3;
/** Dịch vụ đẩy nhận tối đa 4096 byte một tin, đã trừ phần mã hoá và đầu tin */
const TOI_DA = 3800, gon = (v, n) => (typeof v === 'string' ? v.slice(0, n) : v);
/** Tin dài quá thì cắt bớt lời, không bỏ tin */
export const vua = d => { for (const n of [600, 200, 60]) { const x = JSON.stringify(d, (k, v) => gon(v, k === 'conv' || k === 'anh' ? 300 : n)); if (Buffer.byteLength(x) <= TOI_DA) return JSON.parse(x); } return null; };

export class DayApp {
  /** loc(phien, t, d): máy đó đang khoá app thì bớt nội dung, null là không gửi (KhoaMan.loc). im: máy nào lâu chừng này không có tin nào thì gửi một tin thử, để biết đường này còn chạy. */
  constructor({ kho, day, loc = (p, t, d) => d, log = console.log, nghi = [2000, 10_000], im = 6 * GIO, choThu = 10_000 }) { Object.assign(this, { kho, day, loc, log, nghi, im, choThu }); this.hen = new Set(); }
  sau(ms, f) { const t = setTimeout(() => { this.hen.delete(t); if (!this.dung) f(); }, ms); t.unref?.(); this.hen.add(t); }
  /** Những máy còn đăng nhập. app: goi là chỉ cuộc gọi và giờ nhắc, rieng là thêm chat riêng và tin nhắc tên, het là thêm mọi tin được báo. */
  ds() { return this.kho.q("SELECT ep,phien,p,a,app,keu,gui,nhan,hut FROM day WHERE app<>'' AND phien IN (SELECT id FROM phien)").all(); }
  co() { return this.ds().length; }
  coTin() { return this.ds().some(m => m.app !== 'goi'); }
  /** App xin nhận. Một máy chỉ giữ một địa chỉ: Google đổi mã thì bỏ địa chỉ cũ. thu: gửi một tin thử sau chừng này giây; máy mới thì lúc nào cũng thử một lần. */
  async dang(phien, b) {
    if (!['goi', 'rieng', 'het'].includes(b.app)) throw LOI(400, 'Thiếu loại tin cần nhận'); const ep = String(b.may?.endpoint || ''), cu = this.kho.q('SELECT app,nhan,hut,gui FROM day WHERE ep=?').get(ep);
    await this.day.dang(phien, b.may, false); this.kho.q('UPDATE day SET app=?,keu=? WHERE ep=?').run(b.app, b.keu ? 1 : 0, ep); this.kho.q("DELETE FROM day WHERE phien=? AND app<>'' AND ep<>?").run(phien, ep);
    const cho = Math.min(Math.max(Number(b.thu) || 0, 0), 600) * 1000 || this.choThu; if (!cu?.app || b.thu) { this.log(`[đẩy] một điện thoại ${cu?.app ? 'xin thử' : 'vừa bật'} đường đánh thức`); this.sau(cho, () => this.gui('thu', {}, { chi: m => m.ep === ep, song: 600 }).catch(e => this.log(`[đẩy] tin thử: ${e.message}`))); } return this.tt(phien);
  }
  /** hut: số tin gọi gấp gửi liền mà điện thoại không trả lời đã nhận, kể cả tin máy chủ không đưa được tới Google. Tin không gấp thì máy ngủ được phép nhận trễ nên không tính. App dựa vào đó để nói thật với chủ máy là máy đang chặn. */
  tt(phien) { const m = this.kho.q("SELECT gui,nhan,hut FROM day WHERE phien=? AND app<>''").get(phien); return { co: !!m, ...(m || {}) }; }
  bo(phien) { this.kho.q("DELETE FROM day WHERE phien=? AND app<>''").run(phien); return { ok: true }; }
  nhan(phien) { this.kho.q("UPDATE day SET nhan=?,hut=0 WHERE phien=? AND app<>''").run(Date.now(), phien); return { ok: true }; }
  /** t, d: tên và nội dung như trên đường nghe. gap(m): đánh thức ngay cả khi máy ngủ sâu. Google hạ mức app nào hay đánh thức gấp mà không hiện thông báo, nên chỉ gấp khi điện thoại chắc chắn hiện ra: cuộc gọi, giờ nhắc, tin nhắn khi chủ máy bật thông báo tin. Bong bóng thì đợi máy sáng màn hình cũng vừa. song: Google giữ hộ bao nhiêu giây khi máy tắt. con(): còn đáng gửi không. Trả về số máy Google đã nhận chuyển. */
  async gui(t, d, { song = 86400, gap = () => true, con = () => true, chi = () => true } = {}) {
    let n = 0; await Promise.all(this.ds().filter(chi).map(async m => {
      const l = this.loc(m.phien, t, d), x = l && vua(l); if (!x) { if (l) this.log(`[đẩy] tin ${t} dài quá, không gửi được tới điện thoại`); return; } const tin = { ...x, k: t, luc: Date.now() }, g = gap(m); let i = 0;
      for (; !this.dung && con(); i++) {
        const r = await this.day.mot(m, tin, song, g ? 'high' : 'normal', t === 'cuocgoi' ? 5000 : 20_000); if (this.dung) return; if (r === 'ok') { n++; this.kho.q('UPDATE day SET gui=?,hut=hut+? WHERE ep=?').run(Date.now(), g ? 1 : 0, m.ep); return; }
        if (r === 'het') { this.log('[đẩy] Google báo điện thoại này đã gỡ app hoặc đổi mã, đợi app đăng ký lại'); return void this.kho.q('DELETE FROM day WHERE ep=?').run(m.ep); } if (r === 'sai' || i >= this.nghi.length) { i++; break; } await new Promise(ok => { const h = setTimeout(ok, this.nghi[i]); h.unref?.(); });
      }
      if (i && g && !this.dung) { this.kho.q('UPDATE day SET hut=hut+1 WHERE ep=?').run(m.ep); this.log(`[đẩy] tin ${t} không tới được Google sau ${i} lần, điện thoại sẽ tự quay lại chạy nền nếu còn lỗi`); }
    })); return n;
  }
  /** Gọi mỗi nửa giờ */
  nhip() { const t = Date.now(); return this.gui('thu', {}, { chi: m => t - Math.max(m.gui, m.nhan) > this.im, song: this.im / 1000, gap: () => false }); }
  /** Chủ máy bấm Thử chuông: ít giây sau điện thoại đó đổ chuông như có người gọi thật, đủ lâu để tắt màn hình hay đóng app. noi(d): gửi thêm qua đường nghe nếu máy đó đang nối. */
  thuGoi(phien, noi = () => {}) {
    const so = -(Date.now() % 1e9) - 1, c = st => ({ c: { so, st, ten: 'Thử chuông Một mối', anh: '', di: false, ...(st === 'het' ? { ly: 'Đã thử chuông xong' } : {}) } }), dua = st => { const d = c(st); noi(d); return this.gui('cuocgoi', d, { chi: m => m.phien === phien, song: 30 }).catch(e => this.log(`[đẩy] thử chuông: ${e.message}`)); };
    this.log('[gọi] chủ máy thử chuông trên điện thoại'); this.sau(this.choThu, () => { dua('do'); this.sau(25_000, () => dua('het')); }); return { ok: true, so, sau: Math.round(this.choThu / 1000) };
  }
  tat() { this.dung = true; for (const t of this.hen) clearTimeout(t); this.hen.clear(); }
}
