// Tự cập nhật: phần trong app. App chỉ đọc tình trạng và ghi lời nhờ, không tự tải hay thay mã của mình.
// Người làm là cai-dat/cap-nhat.sh, chạy bằng lịch riêng ngoài tiến trình app: hỏi kho công khai, kiểm chữ ký, chép dữ liệu, đổi mã, bật lại, hỏng thì quay về bản cũ.
// Hai bên nói với nhau bằng tệp trong thư mục dữ liệu:
//   cap-nhat.json  lịch ghi: { luc, kq, loi, moi: { ban, so, ghi } }, kq là dang-cai hay doi thì lịch đang làm, hong là bản đó đã thử và không chạy được nên không mời nữa. Không có tệp này là máy không cài phần tự cập nhật, app coi như không có gì.
//   cap-nhat.ngay  app ghi khi người dùng bấm Cập nhật ngay
//   cap-nhat.tat   app ghi khi người dùng tắt tự cập nhật
//   cap-nhat.doi   app chạm vào mỗi nửa phút khi đang gọi hay đang gửi, lịch thấy tệp mới dưới 2 phút thì đợi
import fs from 'node:fs';
import path from 'node:path';

const doc = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } }, S = (x, n) => String(x ?? '').slice(0, n);
export class CapNhat {
  /** goc: thư mục mã. dir: thư mục dữ liệu. ban(): trả true khi đang có việc không được cắt ngang. */
  constructor({ goc, dir, ban = () => false, bao = () => {}, log = console.log, nhip = 30_000 }) {
    Object.assign(this, { dir, ban, bao, log }); const b = doc(path.join(goc, 'ban.json')) || {}; this.ten = S(b.ban, 30); this.so = Number(b.so) || 0;
    this.f = k => path.join(dir, `cap-nhat.${k}`); this.nho = ''; this.hen = setInterval(() => this.xem(), nhip); this.hen.unref(); this.xem();
  }
  co(k) { return fs.existsSync(this.f(k)); }
  ghi(k) { fs.writeFileSync(this.f(k), `${Date.now()}\n`, { mode: 0o600 }); }
  /** Đang bận thì xin lịch đợi, tình trạng đổi thì báo cho trang đang mở */
  xem() {
    if (!this.co('json')) return; try { if (this.ban()) this.ghi('doi'); } catch (e) { this.log(`[cập nhật] ${e.message}`); }
    const n = JSON.stringify(this.tt()); if (n !== this.nho) { if (this.nho) this.bao(); this.nho = n; }
  }
  tt() {
    const j = doc(this.f('json')); if (!j) return { ban: this.ten, co: false }; const m = j.kq !== 'hong' && j.moi && Number(j.moi.so) > this.so ? { ban: S(j.moi.ban, 30), so: Number(j.moi.so), ghi: S(j.moi.ghi, 600) } : null, dang = this.co('ngay') || (m && (j.kq === 'dang-cai' || j.kq === 'doi') && Date.now() - Number(j.luc) < 72e5);
    return { ban: this.ten, co: true, tat: this.co('tat'), luc: Number(j.luc) || 0, loi: S(j.loi, 300), ...(m ? { moi: m } : {}), ...(dang ? { dang: true } : {}) };
  }
  ngay() { if (!this.tt().moi) return { ok: false }; this.ghi('ngay'); this.xem(); return { ok: true }; }
  tat(t) { if (!this.co('json')) return { ok: false }; if (t) this.ghi('tat'); else fs.rmSync(this.f('tat'), { force: true }); this.xem(); return { ok: true }; }
  dung() { clearInterval(this.hen); }
}
