/* Chuột phải và menu nổi cho cả app. Mỗi loại dòng, ảnh, tệp chỉ cần đăng ký một lần bằng chuotPhai() là có menu khi bấm chuột phải, khi nhấn giữ trên điện thoại và khi bấm phím Menu.
   Chỗ nào không ai đăng ký, và mọi ô gõ chữ, thì để nguyên menu của máy (dán, sửa chính tả). */
import { D, esc, ic, noi } from './chung.js';

/* ---------- bảng nổi: menu, nhãn dán, biểu cảm ---------- */
const M = document.createElement('div'); M.id = 'menu'; M.popover = 'manual'; document.body.append(M); // tự lo việc đóng: popover auto tự tắt ngay khi nhả nút chuột phải trên Mac và Linux, khi nhấc ngón tay trên iPhone
export const moMenu = () => M.matches(':popover-open'), anMenu = () => { if (moMenu()) M.hidePopover(); };
/** Điểm vừa mở menu bằng chuột phải. Việc trong menu mở tiếp một bảng nổi khác thì bảng đó hiện ngay chỗ này. */
let diem = [0, 0], luot = 0; export const noiMo = () => diem;
/** Mở bảng nổi cạnh điểm x,y, tự lùi vào nếu chạm mép màn hình */
export const bang = (h, x, y, k = '', tren = false) => { anMenu(); noi(M); luot++; diem = [x, y]; M.className = k; M.removeAttribute('role'); M.innerHTML = h; M.showPopover(); const w = M.offsetWidth, c = M.offsetHeight; M.style.left = `${Math.max(8, Math.min(x, innerWidth - w - 8))}px`; M.style.top = `${Math.max(8, Math.min(tren ? y - c - 8 : y, innerHeight - c - 8))}px`; M.scrollTop = 0; };
const muc1 = ([a, i, t, v = '', k = '']) => `<button role="menuitem" data-a="${a}" data-v="${esc(v)}"${k ? ` class="${k}"` : ''}>${i[0] === '<' ? i : ic(i)}<span>${esc(t)}</span></button>`;
/** L: các mục [việc, biểu tượng, chữ, giá trị, kiểu], '-' là vạch ngăn, mục rỗng thì bỏ. Mục có việc là một hàm thì chạy thẳng hàm đó. */
let HAM = []; export const menu = (L, x, y, dau = '', tren = false) => {
  HAM = []; const l = L.filter(Boolean).filter((m, i, l) => m !== '-' || (i && l[i - 1] !== '-' && l.slice(i).some(x => x !== '-'))); if (!l.length && !dau) return;
  bang(dau + l.map(m => (m === '-' ? '<hr>' : typeof m[0] === 'function' ? muc1(['mnham', m[1], m[2], HAM.push(m[0]) - 1, m[4]]) : muc1(m))).join(''), x, y, '', tren); M.setAttribute('role', 'menu'); if (phim()) o1()[0]?.focus();
};
export const AM = { mnham: x => { const f = HAM[Number(x)]; anMenu(); return f?.(); } };
/** Chỗ đặt menu khi mở bằng một cái nút */
export const canh = e => { const r = e.getBoundingClientRect(); return [r.left, r.bottom + 6]; };

/* ---------- đăng ký ---------- */
const DK = [];
/** f(dòng, { x, y, e, giu }) mở menu cho dòng đó; trả false thì nhường cho chỗ chứa bên ngoài. giu: đang nhấn giữ bằng ngón tay */
export const chuotPhai = (chon, f) => { DK.push([chon, f]); };
const tim = (dich, o) => { for (let n = dich?.nodeType === 1 ? dich : dich?.parentElement; n && n !== document.documentElement; n = n.parentElement) for (const [s, f] of DK) if (n.matches(s) && f(n, o) !== false) return true; return false; };
/** Chữ đang bôi đen ngay dưới con trỏ. Bôi ở chỗ khác thì không tính, bấm vào đâu ra menu của chỗ đó. */
export const chuBoi = (x, y) => { const s = getSelection(), t = String(s).trim(); if (!t || !s.rangeCount) return ''; for (const r of s.getRangeAt(0).getClientRects()) if (x >= r.left - 2 && x <= r.right + 2 && y >= r.top - 2 && y <= r.bottom + 2) return t; return ''; };
let chuF = null; /** Menu cho chữ đang bôi đen */ export const chuotChu = f => { chuF = f; };
const oGo = e => e.closest?.('input:not([type=checkbox],[type=radio],[type=range]),textarea,select,[contenteditable]'), GIU = 480, LECH = 10;

/** nuot: vừa mở menu bằng chuột phải. Safari, nhất là khi giữ Ctrl rồi bấm, còn báo thêm một cú bấm thường lúc nhả nút, để lọt là vừa ra menu đã mở luôn thứ bên dưới. */
let nuot = false; for (const k of ['pointerdown', 'mousedown', 'keydown']) addEventListener(k, () => { nuot = false; }, true);
/** da: lần chạm này đã mở menu bằng nhấn giữ. phimLuc: vừa bấm phím Menu hoặc Shift+F10 */
let hen = 0, da = false, goc = null, phimLuc = 0, ngon = false; const phim = () => Date.now() - phimLuc < 400;
document.addEventListener('contextmenu', e => {
  if (M.contains(e.target)) return void (oGo(e.target) || e.preventDefault()); if (da) return e.preventDefault(); if (oGo(e.target)) return; clearTimeout(hen);
  let [x, y] = [e.clientX, e.clientY]; if (phim() || (!x && !y)) [x, y] = canh(e.target); const giu = ngon && !phim(), t = giu ? '' : chuBoi(x, y);
  if (t && chuF && chuF(t, { x, y, e }) !== false) { e.preventDefault(); nuot = true; return; } if (tim(e.target, { x, y, e, giu })) { e.preventDefault(); da = giu; nuot = true; }
});
// Nhấn giữ: iPhone không báo chuột phải nên tự đếm giờ. Android có báo, cái nào tới trước thì tính cái đó. Nghe từ ngoài vào (capture) vì thanh phát nhạc của trình duyệt chặn không cho cú chạm đi tiếp ra ngoài.
document.addEventListener('touchstart', e => { da = false; ngon = true; clearTimeout(hen); if (e.touches.length !== 1 || oGo(e.target) || M.contains(e.target)) return; const p = e.touches[0], d = e.target; goc = [p.clientX, p.clientY]; hen = setTimeout(() => { if (tim(d.isConnected ? d : document.elementFromPoint(...goc), { x: goc[0], y: goc[1], e, giu: true })) { da = true; try { navigator.vibrate?.(12); } catch { /* máy không rung */ } } }, GIU); }, { passive: true, capture: true });
document.addEventListener('touchmove', e => { const p = e.touches[0]; if (e.touches.length > 1 || Math.hypot(p.clientX - goc?.[0], p.clientY - goc?.[1]) > LECH) clearTimeout(hen); }, { passive: true, capture: true });
document.addEventListener('touchcancel', () => clearTimeout(hen), true);
// Nhả tay ra sau khi menu đã mở thì không tính là bấm vào dòng đó
document.addEventListener('touchend', e => { clearTimeout(hen); if (da && e.cancelable) e.preventDefault(); }, { passive: false, capture: true });
/** Ngón tay vừa mở menu, đừng tính tiếp là kéo hay vuốt */
export const vuaGiu = () => da;

/* ---------- đóng menu ---------- */
// Chọn một mục rồi thì menu tắt, trừ khi chính việc đó vừa mở menu hay bảng khác vào cùng chỗ. Đợi việc chạy trước đã, vì nó còn hỏi vị trí của mục vừa bấm.
M.addEventListener('click', e => { if (M.className || !e.target.closest('button')) return; const l = luot; setTimeout(() => { if (l === luot) anMenu(); }); });
/** Bấm ra ngoài để tắt menu thì cú bấm đó chỉ tắt menu, đừng làm gì ở bên dưới: trên điện thoại, và khi đang trong khung xem ảnh */
let bo = 0, ngoai = false; export const vuaTatMenu = () => !!bo && Date.now() - bo < 900;
addEventListener('pointerdown', e => { ngon = e.pointerType !== 'mouse'; ngoai = moMenu() && !M.contains(e.target); bo = ngoai && (D.open || (ngon && ['', 'nhm'].includes(M.className))) ? Date.now() : 0; if (ngoai && (bo || !M.className)) { anMenu(); ngoai = false; } }, true);
// Bảng chọn (nhãn dán, lịch, người gửi) thì đợi nhả tay ra mới tắt, để còn cuộn được khung ở dưới
addEventListener('pointerup', e => { if (ngoai && !M.contains(e.target)) anMenu(); ngoai = false; }, true); addEventListener('pointercancel', () => { ngoai = false; }, true);
// Bấm vào ruột một lá thư: khung đó là trang riêng, ở đây chỉ thấy cửa sổ mất tiêu điểm
addEventListener('blur', () => { if (document.activeElement?.tagName === 'IFRAME') anMenu(); });
addEventListener('click', e => { if (nuot && e.isTrusted && e.detail && !M.contains(e.target)) { nuot = false; e.preventDefault(); return e.stopImmediatePropagation(); } nuot = false; if (bo && e.isTrusted && Date.now() - bo < 900 && !M.contains(e.target)) { e.preventDefault(); e.stopPropagation(); } bo = 0; }, true);
const o1 = () => [...M.querySelectorAll('button:not(:disabled)')];
addEventListener('keydown', e => {
  if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) phimLuc = Date.now(); if (!moMenu()) return;
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); return anMenu(); } if (M.className || !['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
  e.preventDefault(); e.stopPropagation(); const l = o1(), i = l.indexOf(document.activeElement); l[{ Home: 0, End: l.length - 1, ArrowDown: (i + 1) % l.length, ArrowUp: (i > 0 ? i : l.length) - 1 }[e.key]]?.focus();
}, true);
// Lăn chuột bên ngoài hay đổi cỡ cửa sổ thì menu đứng trơ một chỗ, nên tắt luôn. Khung tin tự cuộn vì có tin mới thì vẫn giữ menu.
for (const k of ['wheel', 'resize']) addEventListener(k, e => { if (moMenu() && !M.className && !ngon && !M.contains(e.target?.nodeType ? e.target : null)) anMenu(); }, { capture: true, passive: true });
