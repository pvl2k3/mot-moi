/* Trang đang mở từ trước lần cài thì vẫn chạy mã cũ, nên phải tự tải lại để lên bản mới. Máy chủ ghi mã bản vào index.html và vào api/state, hai mã khác nhau là trang đã cũ.
   Không được làm mất việc đang làm: đang gõ, đang gọi, đang ghi âm, đang gửi tệp, đang nghe, đang đọc tin cũ thì đợi. Đợi lâu thì báo kèm nút Tải lại. */
import { $, D, MAIN, S, toast } from './chung.js';

const BAN = document.documentElement.dataset.ban || '', NHO = 'mm.tiep', DA = 'mm.len', BAN1 = []; let dich = '', hen = 0, tu = 0, nhac = 0, cham = Date.now();
export const DUONG = `/api/nghe?b=${BAN}`;
/** Mỗi phần tự khai lúc nào mình đang bận: f(an, nang) trả true. an: trang đang ẩn. nang: chỉ kể việc mà tải lại là mất, không kể chỗ đang đọc */
export const banKhi = f => BAN1.push(f);
for (const k of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchmove', 'input']) addEventListener(k, () => { cham = Date.now(); }, { passive: true, capture: true });
/** Ô đã gõ gì vào mà chưa gửi thì giữ cả lúc trang ẩn, ví dụ đang điền Cài đặt mà qua app khác chép mật khẩu. Riêng ô chat thì chữ đã cất trên máy chủ. */
const GO = new Set(), giuO = () => { for (const e of GO) if (!e.isConnected || !e.value?.trim()) GO.delete(e); return GO.size > 0; };
addEventListener('input', e => { if (e.target.matches?.('input:not([type=checkbox],[type=radio],[type=range],[type=file]),textarea:not(#draft)')) GO.add(e.target); }, true); addEventListener('submit', e => { for (const x of GO) if (e.target.contains(x)) GO.delete(x); });
/** Màn hình chọn tệp của điện thoại che trang nên trang thành ẩn. Tải lại lúc đó là mất tệp vừa chọn. */
let chonTep = 0; const moO = e => { if (e.target.matches?.('input[type=file]')) chonTep = e.type === 'click' ? Date.now() : 0; };
for (const k of ['click', 'change', 'cancel']) addEventListener(k, moO, true);
/** Ô chọn tệp tạo ngoài trang thì sự kiện không lên tới đây, phải gọi hàm này thay cho f.click() */
export const bamTep = f => { for (const k of ['click', 'change', 'cancel']) f.addEventListener(k, moO); f.click(); };

/** Tải lại bây giờ là mất thứ gì đó thật: đang gõ dở, đang chọn tệp, đang mở bảng, đang ghi âm, đang nghe */
const conDo = (an, nang = false) => Date.now() - chonTep < 300_000 || giuO() || D.open || BAN1.some(f => f(an, nang)) || [...document.querySelectorAll('audio,video')].some(m => !m.paused);
/** App PC sắp tự lên bản mới (máy đã để yên 10 phút) thì hỏi trang trước. Trang còn việc dở thì chặn, app đợi lúc khác. */
addEventListener('hoiranh', e => { if (conDo(true, true)) e.preventDefault(); });
const dangLam = () => {
  const an = document.hidden, e = document.activeElement; if (conDo(an) || $('#menu:popover-open')) return true; if (an) return false;
  return Date.now() - cham < 20_000 || (e?.matches('input,textarea,[contenteditable]') && !!(e.value ?? e.textContent)?.trim()) || !!S.bds /* danh sách trong khung bong bóng */ || !!S.q.trim() || !!$('#inbox.tim #rows .tmk') || !getSelection().isCollapsed || MAIN.scrollTop > 300 || $('#list')?.scrollTop > 300;
};
const taiLai = () => { sessionStorage[DA] = dich; sessionStorage[NHO] = JSON.stringify({ acc: S.acc, tab: S.tab === 'kin' ? 'all' : S.tab, the: S.the, la: S.la, vt: S.vt }); location.reload(); };
const xet = () => {
  if (sessionStorage[DA] !== dich && !dangLam()) return taiLai();
  if (Date.now() - tu > 60_000 && Date.now() - nhac > 30 * 60_000 && !document.hidden && $('#toast').hidden) { nhac = Date.now(); toast('App có bản mới. Tải lại trang là dùng được.', null, 15_000, ['Tải lại', taiLai]); }
};
/** Gọi sau mỗi lần hỏi trạng thái máy chủ */
export const xetBan = ban => { if (!BAN || !ban || ban === BAN) { clearInterval(hen); hen = 0; return; } if (dich !== ban) { dich = ban; tu = Date.now(); nhac = 0; } if (!hen) { hen = setInterval(xet, 3000); xet(); } };
document.addEventListener('visibilitychange', () => { if (hen) xet(); });
/** Mở lại đúng tài khoản và mục đang xem trước khi tải lại */
export const xemTiep = accs => { let x; try { x = JSON.parse(sessionStorage[NHO] || 'null'); } catch { /* hỏng thì thôi */ } delete sessionStorage[NHO]; if (!x) return; if (x.acc && !accs.some(a => a.id === x.acc)) x.acc = ''; if (!Array.isArray(x.the)) x.the = [] /* trang của bản cũ để lại một số */; Object.assign(S, x); };
