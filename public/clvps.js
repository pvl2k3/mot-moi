/* Mục "Claude sửa lỗi trên máy chủ" trong Cài đặt: xem hạn đăng nhập, đăng nhập lại ngay trên điện thoại. Chỉ hiện khi máy chủ có phần này. Máy chủ: lib/clvps.mjs. */
import { $, D, ST, api, dlg, dmy, esc, hm, toast } from './chung.js';

/* c: trạng thái lần hỏi gần nhất. Để riêng ở đây vì ST được thay mới mỗi khi máy chủ báo có đổi. */
let ve = () => {}, hoi = null, c = null, luc = 0; export const clvpsVe = f => { ve = f; };
const dat = v => { c = v; luc = Date.now(); }, lay = () => { hoi ??= api('clvps').then(dat, () => dat({ co: true, doc: false })).then(() => { hoi = null; return ve(); }); };
/** Luôn kèm ngày: tmf() bỏ ngày khi mốc còn ở phía trước */
const moc = t => `${hm(t)} ngày ${dmy(t)}`;
const MK = '<label class="f">Mật khẩu của app<input name="mk" type="password" required autocomplete="current-password"></label><p class="warn" role="alert" hidden></p>';
const ganHet = () => !!(c?.con && c.het && c.het - Date.now() < 6 * 864e5);
/** Đăng nhập đã hết hay sắp hết hạn: danh sách mục đánh dấu để khỏi phải mở ra mới biết */
export const canClvps = () => { if (!ST.clvps) return false; if (!c || Date.now() - luc > 6e4) lay(); return !!c?.doc && (!c.con || ganHet()); };
export const mucClvps = () => {
  if (!ST.clvps) return ''; if (!c || Date.now() - luc > 6e4) lay(); const gan = ganHet();
  const t = !c ? 'Đang hỏi máy chủ…' : !c.doc ? 'Chưa đọc được trạng thái, mở lại mục này để hỏi lại.' : !c.con ? `<span class="warn">Đăng nhập đã hết hạn${c.het ? ` lúc ${moc(c.het)}` : ''}, Claude chưa vào sửa được.</span>` : `${c.chay ? 'Đang chạy' : '<span class="warn">Còn đăng nhập nhưng đang tắt</span>'}${c.het ? `, đăng nhập tới ${moc(c.het)}` : ''}.${gan ? ' <span class="warn">Sắp hết hạn.</span>' : ''}`;
  return `<section id="clvps"><h2>Claude sửa lỗi trên máy chủ</h2><div class="opt"><span>Đăng nhập của Claude<small>${t} Cần đăng nhập lại chừng 4 tuần một lần.</small></span><button class="b${c?.doc && (!c.con || gan) ? ' p' : ''}" data-a="clvps">${c?.dang ? 'Nhập mã' : 'Đăng nhập lại'}</button></div></section>`;
};
const buoc = r => { dlg('Đăng nhập lại Claude', `<ol data-giu><li><a href="${esc(r.link)}" target="_blank" rel="noopener noreferrer">Mở trang đăng nhập Claude</a>, dùng đúng tài khoản cũ rồi bấm đồng ý.</li><li>Trang đó hiện một mã. Chép cả mã rồi quay lại đây.</li></ol><form class="gap8" data-f="clvpsma"><label class="f">Mã trên trang Claude<input name="ma" required autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"></label><p class="warn" role="alert" hidden></p><button class="b p">Xong</button></form><p class="sm dim">Mã dùng được tới ${hm(r.den)}. Đừng gửi mã này cho ai.</p>`); };
const hoiMk = () => { dlg('Đăng nhập lại Claude', `<form class="gap8" data-f="clvpsmk"><p>Ai đăng nhập được ở đây là ra lệnh được cho Claude trên máy chủ, nên phải nhập lại mật khẩu. Claude đang sửa dở việc gì trên máy chủ thì việc đó bị ngắt.</p>${MK}<button class="b p">Tiếp</button></form>`); $('input', D).focus(); };
export const ACLV = { clvps: () => { const d = c?.dang; if (d && d.den > Date.now() + 3e4) buoc(d); else hoiMk(); } };
export const formClvps = async (k, d) => {
  if (k === 'clvpsmk') { const r = await api('clvps/bat', { mk: d.mk }); dat({ ...c, dang: r }); buoc(r); ve(); return true; }
  if (k !== 'clvpsma') return false;
  try { dat(await api('clvps/ma', { ma: d.ma })); } catch (e) { if (!/chưa đủ|đợi chút/.test(e.message)) { c = null; ve(); } throw e; }
  D.close(); await ve(); toast(c?.het ? `Đăng nhập xong, dùng tới ${moc(c.het)}.` : 'Đăng nhập xong.'); return true;
};
