/* Đồ chia sẻ từ app khác trên điện thoại vào Một mối: ảnh, tệp, đoạn chữ, liên kết. App (từ bản 1.0.2) giữ đồ đó và báo cho trang qua MotMoi.vao, xem public/vo.js.
   Trang hỏi gửi cho ai rồi mới đọc tệp từ app và đưa lên máy chủ. */
import { $, toast } from './chung.js';
import { guiMoi } from './chuyen.js';
import { dayLen, thoi } from './tailen.js';

const V = window.MotMoi?.vao, TOI = 500 * 1048576;
/** Đọc trọn một tệp từ app về trang, từng khúc */
const doc = async (ma, n, t, x) => {
  const P = []; let tu = 0; for (;;) {
    if (x.bo) throw Object.assign(new Error(''), { bo: true }); const { b = '', het } = await V.doc(ma, n, tu); if (b) { const s = atob(b), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); P.push(new Blob([u])); tu += u.length; }
    if (het) return new File(P, t.ten, { type: t.kieu || '' }); if (!b) throw new Error('Không đọc được tệp app kia gửi sang.'); if (tu > TOI) throw new Error('Tệp lớn hơn 500 MB, đính kèm trong khung chat thì gửi được.');
  }
};
/** Bỏ đồ đang chọn dở: đóng bảng, hay app khác vừa chia sẻ thứ mới vào */
let bo = null;
const nhan = ({ ma, tep = [], chu = '' }) => {
  if ($('#app').hidden) return; bo?.(); if (!tep.length && !chu) return V.xong(ma); const lon = tep.find(t => t.size > TOI); if (lon) { V.xong(ma); return toast(`${lon.ten} lớn hơn 500 MB, đính kèm trong khung chat thì gửi được.`, null, 9000); }
  const x = { name: '' }, L = [], dong = () => { thoi(x); V.xong(ma); if (bo === dong) bo = null; }; bo = dong;
  guiMoi({
    tep: tep.map(t => ({ ten: t.ten, size: t.size })), chu,
    /** Đưa hết tệp lên máy chủ. Cái nào lên rồi mà cái sau hỏng thì lần sau khỏi lên lại. */
    len: async bao => { for (const [n, t] of tep.entries()) { if (L[n]) continue; const dau = tep.length > 1 ? `Tệp ${n + 1}/${tep.length}: ` : ''; bao(`${dau}đang đọc`); const f = await doc(ma, n, t, x); if (!f.size) throw new Error(`${t.ten} là thư mục hoặc tệp trống nên không gửi được.`); x.name = t.ten; L[n] = await dayLen(f, x, (co, dut) => bao(dut ? `${dau}mất mạng, đang thử lại` : `${dau}đang tải lên ${Math.floor(co / f.size * 100)}%`)); } return L; },
    dong,
  });
};
/** Gọi khi đã vào được app. Đồ chia sẻ tới lúc chưa đăng nhập thì giờ mới hiện. */
export const nhanVao = () => { if (V) V.nghe = nhan; };
