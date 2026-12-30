/* Ảnh đại diện cỡ to: bấm vào là mở kín khung như mọi ảnh khác, phóng to, tải về, sao chép, chuyển tiếp được. Máy chủ hỏi bản gốc, xem lib/anhto.mjs. */
import { D, H, api, av, esc } from './chung.js';
import { xemAnh } from './anh.js';
import { anMenu, chuotPhai, menu } from './chuot.js';

const enc = encodeURIComponent, lay = anh => api(`nguoi/anhto?id=${enc(String(anh).split('?')[0])}`), noi = () => [D.open, D.className, location.hash].join();
/** Có ảnh riêng để mở to không: chưa đặt ảnh, hình đám mây, hình ghép từ thành viên nhóm thì không */
export const coDD = anh => typeof anh === 'string' && !!anh && anh !== 'may';
/** Nút bọc quanh một ảnh đại diện. anh: đường dẫn như trong av(), ten: chữ ghi trên đầu khung xem */
export const nutDD = (o, anh, ten, k = '') => (coDD(anh) ? `<button type="button" class="avb${o.type ? ' avn' : ''}" data-a="xemdd" data-v="${esc(anh)}" data-n="${esc(ten)}" aria-label="Xem ảnh đại diện lớn" title="Xem ảnh đại diện lớn">${av(o, k)}</button>` : av(o, k));
/** e: chỗ vừa bấm, hiện vòng chờ. dong: việc làm khi đóng khung xem, như mở lại bảng thông tin. con: còn đúng người đó không */
export const xemDD = async (anh, { ten = '', nhan = 'Ảnh đại diện', e = null, dong, con = () => true } = {}) => {
  if (!coDD(anh) || e?.getAttribute('aria-busy')) return; const o = noi(); e?.setAttribute('aria-busy', 'true');
  try { const j = await lay(anh); if (noi() !== o || !con()) return; /* đang đợi mà đã sang chỗ khác thì đừng nhảy ra che */ const r = `k${j.k}`; xemAnh(r, [{ r, i: 0, kind: 'photo', text: '', ten: j.ten, who: ten, nhan: `${nhan}, ${j.rong} x ${j.cao}${j.nho ? ', chưa lấy được bản gốc' : ''}` }], '', { dong }); } finally { e?.removeAttribute('aria-busy'); }
};
/** Chuột phải hay nhấn giữ vào ảnh đại diện */
export const menuDD = (e, anh, x, y) => { if (!coDD(anh)) return false; const lam1 = v => async () => H.lenh(v, `k${(await lay(anh)).k}/0`); menu([[() => e.click(), 'anh', 'Xem ảnh lớn'], [lam1('chepanh'), 'chep', 'Sao chép ảnh'], [lam1('tai1'), 'tai', 'Lưu ảnh về máy']], x, y); };
chuotPhai('[data-a=xemdd]', (e, { x, y }) => menuDD(e, e.dataset.v, x, y));
export const ADD = { xemdd: (x, e) => { anMenu(); return xemDD(x, { ten: e?.dataset?.n || '', e }); } };
