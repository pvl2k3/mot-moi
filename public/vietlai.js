/* Nhờ trợ lý viết lại tin đang soạn. Lúc nào cũng cho xem bản mới, sửa được, bấm Dùng bản này mới thay vào ô soạn. Không tự gửi. */
import { $, D, api, dlg, esc, ic, toast } from './chung.js';

const KIEU = [['gon', 'Gọn hơn'], ['lichsu', 'Lịch sự hơn'], ['than', 'Thân mật hơn'], ['ro', 'Rõ ý hơn'], ['loi', 'Chỉ sửa chính tả']];
/** chu: bản gốc. gui: { conv, nhac } hoặc { acc, r }. dung(chu): thay vào ô soạn. moi: bản trợ lý viết. */
let V = null, luot = 0; const mo = () => V && D.open && $('#vl', D);
const vung = () => {
  const e = $('#vl', D); if (!e) return; const { st, moi, kq, loi } = V; for (const b of D.querySelectorAll('[data-a=vlkieu]')) b.setAttribute('aria-pressed', String(b.dataset.v === V.kieu));
  e.innerHTML = st === 'dang' ? '<p class="dim">Em đang viết<span class="dots"></span></p>' : st === 'loi' ? `<p class="warn" role="alert">${esc(loi)}</p>` : st === 'co' ? `<label class="f">Bản mới, sửa thêm ở đây được<textarea id="vlm" rows="${Math.min(12, Math.max(4, Math.ceil(moi.length / 42) + moi.split('\n').length - 1))}" maxlength="12000">${esc(moi)}</textarea></label>${kq.y ? '<p class="sm dim">Bản mới giống hệt bản đang soạn, không có gì cần đổi.</p>' : ''}${kq.mat || kq.them ? `<p class="warn sm">Bản mới chưa khớp bản gốc: ${[kq.mat && `thiếu ${kq.mat.map(esc).join(', ')}`, kq.them && `có thêm ${kq.them.map(esc).join(', ')}`].filter(Boolean).join('; ')}. Xem lại trước khi dùng.</p>` : kq.doi ? '<p class="warn sm">Đủ các con số nhưng đứng khác thứ tự bản gốc. Coi chừng giá, số lượng hay ngày của món này nằm sang món kia.</p>' : ''}${kq.y ? '' : '<p class="sm dim">App chỉ tự dò được số, ngày giờ, mã hàng, link và chỗ @tên. Tên người và ý thì đọc lại trước khi gửi.</p>'}<div class="row wrap"><button class="b p" data-a="vldung">Dùng bản này</button><button class="b" data-a="vllai">Viết lại lần nữa</button></div>` : '';
};
const viet = async (kieu, y = '') => {
  const n = ++luot; Object.assign(V, { kieu, y, st: 'dang' }); vung(); const v = V; try { const r = await api('vietlai', { ...v.gui, chu: v.chu, kieu, y }); if (n !== luot || !mo()) return; Object.assign(v, { st: 'co', moi: r.chu, kq: r }); } catch (e) { if (n !== luot || !mo()) return; Object.assign(v, { st: 'loi', loi: e.message }); } vung(); if (v.st === 'co') $('#vl .b.p', D)?.scrollIntoView({ block: 'nearest' });
};
/** goi: { chu, gui, dung, luuy, xet }. xet(): soi lại trước khi thay, ném lỗi thì bảng vẫn mở để còn chép được bản mới. */
export const moVietLai = o => {
  luot++; V = { ...o, st: '' }; dlg('Viết lại tin đang soạn', `<blockquote class="vlg pre">${esc(o.chu)}</blockquote>${o.luuy ? `<p class="sm dim">${esc(o.luuy)}</p>` : ''}<div class="row wrap vlk" role="group" aria-label="Kiểu viết">${KIEU.map(([k, t]) => `<button class="b" data-a="vlkieu" data-v="${k}" aria-pressed="false">${t}</button>`).join('')}</div><form class="row vly" data-f="vietlai"><input name="y" maxlength="500" autocomplete="off" aria-label="Muốn sửa thế nào" placeholder="Hoặc ghi ý: thêm lời xin lỗi vì trễ"><button class="ib p" aria-label="Viết theo ý này" title="Viết theo ý này">${ic('gui')}</button></form><div id="vl" class="gap8" aria-live="polite"></div>`, 'vietl'); };
export const AVL = {
  vlkieu: x => viet(x), vllai: () => viet(V.kieu, V.y),
  vldung: () => { const chu = $('#vlm', D).value.trim(), f = V.dung; if (!chu) return toast('Bản mới đang trống.'); V.xet?.(); luot++; V = null; D.close(); f(chu); },
};
export const formVL = async (k, d) => { if (k !== 'vietlai') return false; if (d.y.trim()) viet('y', d.y.trim()); return true; };
