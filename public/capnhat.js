/* Bản mới của app: báo có bản mới, bấm là cập nhật, bật tắt tự cập nhật. Việc thay mã do lịch trên máy chủ làm (lib/capnhat.mjs, cai-dat/cap-nhat.sh). Máy không cài lịch đó thì ở đây không hiện gì. */
import { $, D, ST, api, dlg, esc, ic, napST, sw, tmf, toast } from './chung.js';

const X = () => ST.capnhat || {}, LAU = 'Dữ liệu được chép giữ lại trước. App tắt khoảng 1 phút rồi tự mở lại, đang gọi hay đang gửi tệp thì đợi xong mới làm. Bản mới không chạy được thì tự quay về bản đang dùng.';
/** Nút ở cột trái, chỉ có khi có bản mới */
export const nutBan = () => (X().moi ? `<button class="banmoi" data-a="capnhat" title="Có bản mới, cập nhật">${ic('tai')}<span>Có bản mới</span></button>` : '');
/** Một dòng trong danh sách mục của Cài đặt */
export const ttBan = () => { const x = X(); return x.dang ? 'Đang cập nhật' : x.moi ? `Có bản mới ${x.moi.ban}` : `Đang chạy bản ${x.ban || 'không rõ'}`; };
/** Mục trong Cài đặt */
export const mucBan = () => {
  const x = X(); if (!x.co) return ''; const m = x.moi;
  return `<section><div class="opt"><span>Đang chạy bản ${esc(x.ban || 'không rõ')}<small>${x.dang ? 'Đang cập nhật, app sẽ tắt khoảng 1 phút rồi tự mở lại.' : m ? `Có bản mới ${esc(m.ban)}.${m.ghi ? ` ${esc(m.ghi)}` : ''}` : `Chưa có bản nào mới hơn.${x.luc ? ` Hỏi lần cuối ${tmf(x.luc)}.` : ''}`}</small>${x.loi ? `<small class="warn">${esc(x.loi)}</small>` : ''}</span>${m && !x.dang ? '<button class="b p" data-a="capnhat">Cập nhật</button>' : ''}</div>
  <div class="opt"><span>Tự cập nhật lúc nửa đêm<small>Có bản mới thì máy chủ tự lên trong khoảng 2 tới 5 giờ sáng. ${LAU}</small></span>${sw('tucapnhat', !x.tat, 'Tự cập nhật lúc nửa đêm')}</div></section>`;
};
export const ABAN = {
  capnhat: () => { const m = X().moi; if (!m) return toast('App đang ở bản mới nhất.'); return dlg('Có bản mới, cập nhật', `<p><strong>Bản ${esc(m.ban)}.</strong> ${esc(m.ghi || '')}</p><p>${LAU}</p><div class="row wrap"><button class="b p" data-a="capnhatngay">Cập nhật ngay</button><button class="b" data-a="dong">Để sau</button></div>`); },
  capnhatngay: async (v, b) => { b.disabled = true; try { const r = await api('capnhat', { ngay: true }); if (D.open) D.close(); await napST(); toast(r.ok ? 'Đang cập nhật. App sẽ tắt khoảng 1 phút rồi tự mở lại, đừng tắt máy chủ.' : 'App đang ở bản mới nhất.', null, 12_000); } finally { b.disabled = false; } },
};
export const CBAN = { tucapnhat: async e => { await api('capnhat', { tat: !e.checked }); await napST(); toast(e.checked ? 'Đã bật tự cập nhật.' : 'Đã tắt. Có bản mới thì app chỉ báo, bấm mới cập nhật.'); } };
/** Vừa vào app hoặc trạng thái vừa đổi: báo một lần cho mỗi bản. Máy vừa lên bản mới thì nói đã lên bản nào. */
export const baoBan = () => {
  const x = X(); if (!x.co || !$('#toast').hidden) return; const cu = localStorage['mm.ban']; if (x.ban && cu !== x.ban) { localStorage['mm.ban'] = x.ban; if (cu) return toast(`App đã lên bản ${x.ban}.`, null, 9000); }
  if (x.moi && !x.dang && localStorage['mm.bandabao'] !== String(x.moi.so)) { localStorage['mm.bandabao'] = String(x.moi.so); toast(`Có bản mới ${x.moi.ban}.`, null, 15_000, ['Cập nhật', () => ABAN.capnhat()]); }
};
