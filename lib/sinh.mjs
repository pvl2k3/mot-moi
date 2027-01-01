// Sinh nhật bạn bè trên Zalo. Danh bạ Zalo trả về đã kèm ngày sinh của những người cho xem, app chỉ giữ ngày và tháng (kv <nick>.sinh = { mã người: 'dd/mm' }).
// App nhắc trong ngày và cho mở cuộc trò chuyện để chủ tự chúc, không bao giờ tự gửi lời chúc.
const NGAY = 864e5, VN = 7 * 36e5, SO = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31], hai = n => String(n).padStart(2, '0');
/** Ngày và tháng sinh trong dữ liệu danh bạ của Zalo. Người ẩn ngày sinh thì trả chuỗi rỗng. */
export const ngaySinh = u => {
  const m = /^\s*(\d\d?)\/(\d\d?)(?:\/\d{2,4})?\s*$/.exec(String(u?.sdob ?? '')); let d = m && Number(m[1]), t = m && Number(m[2]);
  if (!m && Number(u?.dob) > 0) { const x = new Date(Number(u.dob) * (Number(u.dob) < 1e11 ? 1000 : 1) + VN); d = x.getUTCDate(); t = x.getUTCMonth() + 1; }
  return t >= 1 && t <= 12 && d >= 1 && d <= SO[t - 1] ? `${hai(d)}/${hai(t)}` : '';
};
/** Còn mấy ngày nữa tới sinh nhật, 0 là hôm nay. Người sinh 29/2 thì năm thường tính vào 28/2. */
export const conMay = (s, luc = Date.now()) => {
  const [d, t] = s.split('/').map(Number), n = new Date(luc + VN), nay = Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate()), nhuan = y => new Date(Date.UTC(y, 1, 29)).getUTCMonth() === 1;
  for (const y of [n.getUTCFullYear(), n.getUTCFullYear() + 1]) { const x = Date.UTC(y, t - 1, t === 2 && d === 29 && !nhuan(y) ? 28 : d); if (x >= nay) return Math.round((x - nay) / NGAY); } return 0;
};

export class SinhNhat {
  /** luc: đồng hồ, để thử. gui: đẩy một thông báo ra máy. */
  constructor({ kho, day, luc = () => Date.now(), gio = '08:00' }) { Object.assign(this, { kho, day, luc, gio }); }
  /** Tài khoản đang có trong danh sách. Đã cất hay đang xoá thì thôi nhắc. */
  nicks() { const an = new Set([...(this.kho.get('acc.cat') || []).map(a => a.id), ...(this.kho.get('acc.xoa') || [])]); return this.kho.accs().filter(a => a.kind === 'zalo' && !an.has(a.id)); }
  /** Ai sinh nhật trong n ngày tới, gần nhất đứng đầu. Trò chuyện đang ẩn (kin khác 0, kể cả ẩn từ trước khi cất tài khoản) thì không bao giờ hiện tên ở đây. */
  ds(n = 30, acc = '') {
    const { kho } = this, t = this.luc(), o = [];
    for (const a of this.nicks()) {
      if (acc && a.id !== acc) continue; const S = kho.get(`${a.id}.sinh`) || {}, kin = new Set(kho.q('SELECT id FROM conv WHERE acc=? AND type=0 AND kin<>0').all(a.id).map(x => x.id)), ban = new Set((kho.get(`${a.id}.ban`) || []).map(String));
      for (const [uid, s] of Object.entries(S)) { const conv = `${a.id}:0:${uid}`; if (kin.has(conv) || (ban.size && !ban.has(uid))) continue; const con = conMay(s, t); if (con > n) continue; const ten = kho.tenOf(a.id, uid); if (ten) o.push({ conv, acc: a.id, uid, ten, anh: kho.anh(a.id, 'u', uid) || '', ngay: s, con }); }
    }
    return o.sort((a, b) => a.con - b.con || a.ten.localeCompare(b.ten, 'vi') || (a.conv < b.conv ? -1 : 1));
  }
  /** Hôm nay, gọn cho dòng nhắc ở đầu Hộp thư */
  homNay() { if (!this.kho.get('sinhnhat', true)) return []; const d = new Date(this.luc() + VN).toISOString().slice(0, 10), dau = this.nicks().map(a => `${a.id}:${this.kho.q('SELECT v FROM kv WHERE k=?').get(`${a.id}.sinh`)?.v?.length || 0}`).join(); if (this.nho?.d !== `${d} ${dau}` || Date.now() - this.nho.t > 6e4) this.nho = { d: `${d} ${dau}`, t: Date.now(), l: this.ds(0) }; return this.nho.l.filter(x => !this.kho.q('SELECT kin FROM conv WHERE id=?').get(x.conv)?.kin); /* vừa ẩn xong thì phải mất ngay, không đợi hết hạn nhớ */ }
  /** Mỗi ngày báo ra máy một lần, từ 8 giờ sáng. Qua trưa mới mở máy chủ thì thôi, trong app vẫn thấy. */
  nhip() {
    const { kho } = this, g = new Date(this.luc() + VN).toISOString(), d = g.slice(0, 10), h = g.slice(11, 16); if (h < this.gio || kho.get('sinhnhat.lan') === d) return; kho.set('sinhnhat.lan', d); if (h >= '14:00') return;
    const l = this.homNay(); if (!l.length) return; const T = l.map(x => x.ten); return this.day.gui({ t: `Hôm nay là sinh nhật ${T.length > 3 ? `${T.slice(0, 2).join(', ')} và ${T.length - 2} người nữa` : T.join(', ').replace(/, ([^,]*)$/, ' và $1')}`, b: 'Bấm để mở app và gửi lời chúc.', u: l.length === 1 ? `tin-${l[0].conv}` : 'homnay', k: 'sinhnhat' }, { song: 43200 });
  }
}
