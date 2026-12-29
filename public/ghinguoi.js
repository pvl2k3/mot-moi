/* Ghi chú riêng về một người, một nhóm hay một địa chỉ mail: công ty, mặt hàng, tình trạng. Chỉ hiện trong app, không gửi cho ai. */
import { $, D, S, api, dlg, esc, ic, link, toast } from './chung.js';

const O = [['cty', 'Công ty', 160], ['hang', 'Mặt hàng, việc phụ trách', 300], ['tt', 'Tình trạng', 160], ['chu', 'Ghi thêm', 4000]];
const G = new Map(), khoa = v => String(v || '').replace(/^([a-z])\d+:/, '$1:').toLowerCase(); let F = null;
/** Đã ghi gì về người này chưa */
export const coGhi = g => !!g && O.some(([k]) => g[k]);
/** Phần thân của mục ghi chú. g: { v, ten, cty, hang, tt, chu, ts } do máy chủ gửi. */
export const veGhi = g => { G.set(g.v, g); return coGhi(g) ? `<dl class="hsi gc">${O.filter(([k]) => g[k]).map(([k, t]) => `<dt>${t === 'Mặt hàng, việc phụ trách' ? 'Mặt hàng' : t}</dt><dd${k === 'chu' ? ' class="pre"' : ''}>${link(g[k])}</dd>`).join('')}</dl><button class="b w" data-a="gcsua" data-v="${esc(g.v)}">${ic('but')}Sửa ghi chú</button>` : `<button class="b w" data-a="gcsua" data-v="${esc(g.v)}">${ic('but')}Thêm ghi chú</button>`; };
/** Tên mục: thư thì nói rõ về ai, vì một thư có nhiều người */
export const tenMucGhi = g => (g.v.startsWith('mail:') ? `Ghi chú riêng về ${esc(g.ten)}` : 'Ghi chú riêng');
/** Hai mã có chỉ cùng một người không: cùng người ở hai tài khoản thì chung ghi chú */
export const cungNguoi = (a, b) => khoa(a) === khoa(b);
/** xong: việc làm sau khi lưu hoặc thôi, ví dụ quay lại bảng thông tin của người đó */
export const suaGhi = (g, xong = null) => {
  F = { g, xong }; dlg(`Ghi chú riêng về ${esc(g.ten || 'người này')}`, `<form class="gap8" data-f="gchu">${O.slice(0, 3).map(([k, t, n]) => `<label class="f">${t}<input name="${k}" maxlength="${n}" autocomplete="off" value="${esc(g[k] || '')}"></label>`).join('')}<label class="f">Ghi thêm<textarea name="chu" rows="4" maxlength="4000">${esc(g.chu || '')}</textarea></label><p class="sm dim">Chỉ mình thấy, không gửi cho ai. Trợ lý đọc được ghi chú này, trừ khi đang tắt trợ lý ở một cuộc trò chuyện với người đó. Gõ tên công ty hay mặt hàng vào ô tìm là ra người.</p><p class="warn" role="alert" hidden></p><div class="row wrap"><button class="b p">Lưu</button><button type="button" class="b" data-a="gcthoi">Thôi</button>${coGhi(g) ? '<button type="button" class="b do" data-a="gcxoa">Xoá ghi chú</button>' : ''}</div></form>`); $('input', D).focus();
};
const luu = async (g, d, luc) => { const r = await api('gchu', { v: g.v, ...d, luc }).catch(e => { if (e.st === 409) khiCu(g.v); throw e; }), m = { ...r.gc, ten: g.ten }; G.set(g.v, m); return m; };
let sauLuu = () => {}, khiCu = () => {};
/** f: vẽ lại chỗ đang hiện ghi chú sau khi đổi. cu: máy khác sửa trước rồi, bản đang nhớ ở máy này đã cũ. */
export const khiGhi = (f, cu) => { sauLuu = f; khiCu = cu; };
const het = () => { const x = F?.xong; F = null; return x ? x() : D.close(); };
export const AGC = {
  gcsua: x => { const g = G.get(x); if (g) suaGhi(g); }, gcthoi: () => het(),
  gcxoa: async () => { const { g } = F, cu = Object.fromEntries(O.map(([k]) => [k, g[k] || ''])); await luu(g, {}, g.ts || 0); await het(); sauLuu(g.v); toast('Đã xoá ghi chú.', async () => { const m = await luu(g, cu, 0); /* 0: chỉ đưa lại khi đang trống, kẻo đè lên bản máy khác vừa viết */ sauLuu(g.v, m); toast('Đã đưa ghi chú trở lại.'); }); },
};
export const formGC = async (k, d) => { if (k !== 'gchu') return false; const { g } = F, co = O.some(([c]) => d[c].trim()); if (!co && !coGhi(g)) { await het(); return true; } const m = await luu(g, d, g.ts || 0); await het(); sauLuu(g.v, m); toast(co ? 'Đã lưu ghi chú.' : 'Đã xoá ghi chú.'); return true; };
