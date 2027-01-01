// Khoá app khi để yên. Khoá nằm ở máy chủ chứ không chỉ che màn hình: máy đang khoá thì mọi lời hỏi tin, ảnh, tệp đều bị từ chối, đường báo tin chỉ còn cuộc gọi và câu báo không có nội dung.
// Mỗi máy đăng nhập tự đặt riêng, mặc định không khoá. Mở lại bằng mã 4 số (một mã dùng chung cho mọi máy) hoặc mật khẩu của app.
import { bam, khop } from './khoa.mjs';

const LOI = (st, m) => Object.assign(new Error(m), { st });
const PHUT = 6e4, SAI = 5;
/** Trang tự khoá đúng giờ và báo máy chủ. Trang bị đóng, máy tắt ngang thì máy chủ tự khoá, trễ hơn chừng này vì trang mỗi phút mới báo một lần là còn người dùng. */
const DU = 2 * PHUT;
export const MUC = [0, 5, 15, 30, 60];
/** Đang khoá thì chỉ làm được bấy nhiêu: mở khoá, đăng xuất, nghe hoặc tắt cuộc gọi, bấm nút trên thông báo nhắc việc, giữ đường đánh thức điện thoại (chỉ có địa chỉ nhận, không có nội dung). GET bong lúc khoá thì tự bỏ phần nội dung, xem lib/bong.mjs. */
const CHO = new Set(['GET nghe', 'GET bong', 'GET cuocgoi', 'GET khoaman', 'POST khoaman/khoa', 'POST khoaman/mo', 'POST khoaman/song', 'POST ra', 'POST day/bo', 'GET day', 'POST day', 'GET day/tt', 'POST day/nhan', 'POST day/thugoi', 'POST cuocgoi/reo', 'POST cuocgoi/vao', 'POST cuocgoi/tat', 'POST cuocgoi/mic', 'POST cuocgoi/ghi', 'POST nv/xong', 'POST nv/hoan']);
const DE_DOAN = /^(\d)\1{3}$|^(0123|1234|2345|3456|4567|5678|6789|9876|8765|7654|6543|5432|4321|3210)$/;

export class KhoaMan {
  /** bao(sid, khoa): máy đó vừa khoá hay vừa mở, để các cửa sổ khác của cùng máy làm theo. khiKhoa(sid): khoá luôn trò chuyện ẩn đang mở. */
  constructor({ kho, cua, bao = () => {}, khiKhoa = () => {}, nay = Date.now }) { Object.assign(this, { kho, cua, bao, khiKhoa, nay }); }
  dong(sid) { return this.kho.q('SELECT kphut phut,kluc luc,kdung dung,khien hien,ksai sai FROM phien WHERE id=?').get(sid); }
  /** Máy này có đang khoá không. Quá giờ mà trang chưa kịp khoá thì khoá luôn ở đây. */
  dang(sid) { const r = this.dong(sid); if (!r) return false; if (r.luc) return true; if (!r.phut || this.nay() - r.dung <= r.phut * PHUT + DU) return false; this.khoa(sid); return true; }
  duoc(cach, viec) { return CHO.has(`${cach} ${viec}`); }
  /** Nút trên thông báo nhắc việc bấm được cả lúc khoá, nhưng câu trả lời lúc đó không được kèm nội dung việc */
  gon(sid, viec, d) { return viec.startsWith('nv/') && this.dang(sid) ? { at: d?.at, ke: d?.ke } : d; }
  tt(sid) { const khoa = this.dang(sid), r = this.dong(sid) || {}; return { phut: r.phut || 0, hien: !!r.hien, ma: !!this.kho.get('man.ma') && !(r.sai >= SAI), co: !!this.kho.get('man.ma'), khoa: khoa || undefined }; }
  dat(sid, b) {
    if (b.phut !== undefined) { if (!MUC.includes(b.phut)) throw LOI(400, 'Thời gian này không có trong danh sách'); this.kho.q('UPDATE phien SET kphut=?,kdung=? WHERE id=?').run(b.phut, this.nay(), sid); }
    if (typeof b.hien === 'boolean') this.kho.q('UPDATE phien SET khien=? WHERE id=?').run(Number(b.hien), sid); return this.tt(sid);
  }
  /** Đặt mã 4 số phải hỏi lại mật khẩu, vì mã đó mở được app. Bỏ mã thì không cần: bỏ rồi chỉ còn mở bằng mật khẩu. */
  async datMa(sid, ma, hoiLai) {
    if (ma === '') { this.kho.set('man.ma', null); return this.tt(sid); } ma = String(ma ?? ''); if (!/^\d{4}$/.test(ma)) throw LOI(400, 'Mã gồm đúng 4 số'); if (DE_DOAN.test(ma)) throw LOI(400, 'Mã này dễ đoán quá, chọn mã khác');
    await hoiLai(); this.kho.set('man.ma', await bam(ma)); this.kho.q('UPDATE phien SET ksai=0').run(); return this.tt(sid);
  }
  song(sid) { if (this.dang(sid)) return { khoa: true }; this.kho.q('UPDATE phien SET kdung=? WHERE id=?').run(this.nay(), sid); return { khoa: false }; }
  khoa(sid) { if (!this.kho.q('UPDATE phien SET kluc=? WHERE id=? AND kluc=0').run(this.nay(), sid).changes) return; this.khiKhoa(sid); this.bao(sid, true); }
  async mo(q, sid, b) {
    if (b.ma !== undefined) {
      const h = this.kho.get('man.ma'); if (!h) throw LOI(400, 'Chưa đặt mã 4 số, nhập mật khẩu của app.');
      // tính là sai trước rồi mới so mã, để gửi dồn một lúc nhiều mã cũng chỉ được thử đúng bấy nhiêu lần
      if (!this.kho.q('UPDATE phien SET ksai=ksai+1 WHERE id=? AND ksai<?').run(sid, SAI).changes) throw LOI(403, `Sai mã ${SAI} lần rồi, nhập mật khẩu của app.`);
      if (!(await khop(String(b.ma).slice(0, 20), h))) { const con = SAI - (this.dong(sid)?.sai ?? SAI); throw LOI(403, con > 0 ? `Mã chưa đúng, còn ${con} lần.` : `Sai mã ${SAI} lần rồi, nhập mật khẩu của app.`); }
    } else { await this.cua.matKhau(q, b.mk).catch(e => { throw e.st === 401 ? LOI(403, 'Mật khẩu không đúng') : e; }); this.cua.sai.delete(this.cua.ip(q)); }
    this.kho.q('UPDATE phien SET kluc=0,ksai=0,kdung=? WHERE id=?').run(this.nay(), sid); this.bao(sid, false); return this.tt(sid);
  }

  /** Tin báo ra màn hình của một máy đang khoá: null là không gửi. Cuộc gọi thì vẫn phải nghe được. */
  loc(sid, t, d) {
    if (['cuocgoi', 'cua', 'khoaman', 'thu' /* tin thử đường đánh thức, trống không */, 'bongdoc' /* chỉ có mã của những cuộc điện thoại đang giữ */].includes(t) || !this.dang(sid)) return d; const hien = !!this.dong(sid)?.hien;
    if (t === 'bong') return hien ? d : { conv: '', ten: 'Một mối', ai: '', chu: 'Có tin mới', anh: '', n: 0, ts: d.ts, goi: false, nhom: false };
    if (t === 'tin') return !d.moi?.length ? null : { convs: [], moi: hien ? d.moi : [{ conv: '', ten: 'Một mối', ai: '', chu: d.moi.length > 1 ? `Có ${d.moi.length} tin mới` : 'Có tin mới', goi: false }] };
    if (t === 'sua') return { r: d.r }; // chỉ số của tin vừa đổi, để mở khoá xong tin đã thu hồi không còn nằm đó
    return t === 'nhacviec' ? (hien ? d : { ds: d.ds.map(v => ({ id: v.id, at: v.at, chu: 'Có việc tới giờ' })) }) : null;
  }
  /** Thông báo đẩy tới máy đang khoá: bỏ nội dung, giữ chỗ mở ra và nút bấm */
  che(sid, tin) { return ['cuocgoi', 'cua'].includes(tin.k) || !this.dang(sid) || this.dong(sid)?.hien ? tin : { t: 'Một mối', b: tin.nv ? 'Có việc tới giờ. Mở khoá để xem.' : 'Có thông báo mới. Mở khoá để xem.', k: tin.k, nv: tin.nv, u: tin.u, ...(tin.im ? { im: 1 } : {}) }; }
}
