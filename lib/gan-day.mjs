// Người vừa tìm bằng số điện thoại hay tên người dùng, để lần sau khỏi gõ lại. Cất theo nick trên máy chủ nên điện thoại và máy tính thấy như nhau.
const NHIEU = 10, S = x => String(x ?? '');

export class GanDay {
  constructor({ kho }) { this.kho = kho; }
  khoa(acc) { return `${acc}.timgan`; }
  /** tim: chữ đã gõ, là số 09… hoặc tên người dùng */
  nho(acc, uid, tim) { uid = S(uid); if (!/^\d{5,}$/.test(uid)) return; const cu = (this.kho.get(this.khoa(acc)) || []).filter(x => x.uid !== uid); this.kho.set(this.khoa(acc), [{ uid, tim: S(tim).trim().slice(0, 40), luc: Date.now() }, ...cu].slice(0, NHIEU)); }
  /** uid trống là xoá hết */
  quen(acc, uid) { const l = uid ? (this.kho.get(this.khoa(acc)) || []).filter(x => x.uid !== S(uid)) : []; this.kho.set(this.khoa(acc), l.length ? l : null); }
  /** Người có trò chuyện đang ẩn thì không kể tên ra */
  ds(acc) { const { kho } = this; return (kho.get(this.khoa(acc)) || []).filter(x => !kho.conv(`${acc}:0:${x.uid}`)?.kin).map(({ uid, tim }) => ({ uid, tim, ten: kho.tenOf(acc, uid) || 'Chưa rõ tên', anh: kho.anh(acc, 'u', uid) })); }
}
