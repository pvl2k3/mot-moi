/* Mục App trên điện thoại trong Cài đặt, chỉ có trong app Android: phiên bản, tự cập nhật, bong bóng chat, quyền. App bản cũ hơn 1.0.3 chưa biết tự lên bản mới nên phải tải về cài đè một lần, chỉ nhắc khi link tải có thật bản từ 1.0.3 (máy chủ xem giùm, lib/bandt.mjs).
   MotMoi.capNhat: xem() hỏi bản mới, cai() cài, nghe(f) nhận { ban, st, loi, n, quyen, im, moi: { ban, ghi, co } } mỗi khi đổi, xem CapNhat.java. */
import { $, api, esc, toast } from './chung.js';

const V = window.MotMoi?.may === 'android' && window.MotMoi.ban ? window.MotMoi : null, CN = V?.capNhat, LINK = 'https://github.com/pvl2k3/mot-moi/raw/tai-app/Mot-moi.apk'; let M = null, BM = '', hoi = null, het = 0;
/** Số bản a cao hơn b */
const hon = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 4; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
/** Máy này là app Android đủ mới: có mục riêng cho thông báo */
export const DT = !!CN;
const chu = m => {
  if (m.st === 'hoi') return ['Đang xem có bản mới không.', '']; if (m.st === 'tai') return [`Đang tải bản ${esc(m.moi?.ban)}${m.moi?.co ? `, ${Math.min(99, Math.floor(m.n / m.moi.co * 100))}%` : ''}.`, '']; if (m.st === 'cai') return ['Đang cài. App sẽ tự đóng rồi mở lại.', ''];
  const l = m.loi ? `<small class="warn">${esc(m.loi)}</small>` : ''; if (m.moi && m.st === 'san') return [`Có bản ${esc(m.moi.ban)}, đã tải xong.${m.moi.ghi ? ` ${esc(m.moi.ghi)}` : ''} ${!m.quyen ? 'Bấm Cập nhật ngay rồi cho phép Một mối cài app, chỉ phải cho phép một lần.' : m.im ? 'App tự cài lúc tắt màn hình, hoặc bấm để cài liền.' : 'Máy này phải bấm mới cài được.'}`, 'Cập nhật ngay', l];
  return [m.quyen ? `Có bản mới thì app tự tải${m.im ? ' và tự cài lúc tắt màn hình' : ', rồi báo để bạn bấm cài'}.` : 'Chưa cho phép Một mối cài app nên bản mới sẽ không tự lên được.', 'Kiểm bản mới', l];
};
const trong = () => {
  if (!CN) return `<h2>App trên điện thoại này</h2><div class="opt"><span>Phiên bản ${esc(V.ban)}${BM ? `<small class="warn">Đã có bản ${esc(BM)}: có bong bóng chat, nhận ảnh và tệp từ app khác chia sẻ sang, và tự cập nhật về sau.</small><small>Bấm Tải bản mới, mở tệp vừa tải rồi bấm Cập nhật. Tin nhắn và đăng nhập giữ nguyên.</small></span><button class="b p" data-a="dttai">Tải bản mới</button>` : '<small>Bản này chưa tự cập nhật được. Khi link tải có bản mới thì nút tải hiện ở đây.</small></span>'}</div>`;
  const [t, n, l = ''] = chu(M || { st: 'nghi', quyen: true, im: true }); return `<h2>App trên điện thoại này</h2><div class="opt"><span>Phiên bản ${esc(M?.ban || V.ban)}<small>${t}</small>${l}</span>${n ? `<button class="b" data-a="dtcn">${n}</button>` : ''}</div>
  <div class="opt"><span>Bong bóng chat và tiếng báo tin<small>Có tin mới thì ảnh người nhắn nổi trên app khác, bấm vào là trả lời.${V.bongMo ? ' Muốn tự mở thì nhấn giữ một trò chuyện, chọn Mở bong bóng chat.' : ''}</small></span><button class="b" data-a="dtbong">Cài đặt</button></div>
  <div class="opt"><span>Quyền của app<small>Đổ chuông, micro, chạy nền, bong bóng, tự cập nhật.</small></span><button class="b" data-a="dtquyen">Xem</button></div>`;
};
const ve = () => { const e = $('#maydt'); if (!e) return; const f = document.activeElement?.closest?.('#maydt') && document.activeElement.dataset.a; e.innerHTML = trong(); if (f) $(`[data-a=${f}]`, e)?.focus(); };
/** App bản cũ: hỏi máy chủ link tải đã có bản từ 1.0.3 chưa, mỗi giờ hỏi nhiều nhất một lần, hỏng thì một phút sau mới hỏi lại */
const hoiMoi = () => { if (V && !CN && Date.now() > het) { het = Date.now() + 36e5; hoi = api('bandt').then(({ ban }) => { const b = ban && hon(ban, '1.0.2') ? ban : ''; if (b !== BM) { BM = b; ve(); } }, () => { het = Date.now() + 6e4; }); } return hoi; };
export const mucDt = () => { hoiMoi(); return V ? `<section id="maydt">${trong()}</section>` : ''; };
if (CN) CN.nghe(m => { M = m; ve(); });
export const ADT = V ? { dtcn: () => (M?.st === 'san' ? CN.cai() : CN.xem()), dtbong: () => V.bongCai(), dtquyen: () => V.quyen(), dttai: () => { location.href = LINK; toast('Tải xong thì mở tệp đó rồi bấm Cập nhật.', null, 9000); } } : {};
/** App bản cũ: mỗi tuần nhắc một lần lúc mở */
export const nhacDt = async () => { if (!V || CN) return; await hoiMoi(); if (!BM || Date.now() - Number(localStorage['mm.appcu'] || 0) < 7 * 864e5) return; localStorage['mm.appcu'] = String(Date.now()); toast(`App trên máy này là bản ${V.ban}, đã có bản ${BM} có bong bóng chat.`, null, 20_000, ['Tải bản mới', ADT.dttai]); };
