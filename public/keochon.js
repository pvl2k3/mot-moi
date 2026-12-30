/* Máy tính: giữ chuột ở khoảng trống của khung chat rồi kéo qua các dòng là chọn nhiều tin, như Zalo PC. Giữ yên một chỗ cũng chọn dòng đó. Kéo tới mép trên, mép dưới thì khung tự cuộn.
   Bắt đầu trên chữ, ảnh, tệp thì vẫn bôi đen, mở như thường. Lúc đang chọn thì kéo từ đâu cũng được, nhưng bấm chậm hay run tay trên một tấm ảnh trong bộ vẫn chỉ bật tắt đúng tấm đó. Chỉ dành cho chuột: ngón tay thì vẫn là cuộn, vuốt để trả lời và nhấn giữ ra menu. */
import { $, D, S } from './chung.js';
import { CN, datChon } from './nhanh.js';

const XE = 6, XE1 = 14, GIU = 400, MEP = 56, TRONG = '#cuon,.ms,.ms>li,.t>.k,.t .cot,.t .n,.t>.cn';
/** Lần giữ chuột đang diễn ra. li, dy: dòng lúc bắt đầu và chỗ bấm trong dòng đó, nhờ vậy tin cũ nạp thêm ở trên hay tin mới tới thì gốc vẫn đúng chỗ. goc: các tin đã chọn từ trước. bat: chọn thêm, hay bỏ chọn khi bắt đầu từ một dòng đang được chọn. */
let V = null, luc = 0;
const khung = () => $('#cuon'), cao = e => e.getBoundingClientRect(), dong = () => [...document.querySelectorAll('#cuon .t[data-r]')], so = e => e.dataset.r.split(' ').map(Number);
const xong = () => { if (!V) return; clearTimeout(V.hen); cancelAnimationFrame(V.ve); if (V.keo) { khung()?.classList.remove('keo'); luc = Date.now(); } V = null; };
/** Chỗ bấm lúc đầu, tính theo khung nhìn bây giờ */
const gocY = () => (V.li.isConnected ? (V.gy = cao(V.li).top + V.dy) : V.gy);
const tinh = () => {
  const c = khung(), k = cao(c), a = gocY(), b = Math.max(k.top, Math.min(V.y, k.bottom - 1)), [tu, den] = a < b ? [a, b] : [b, a];
  const L = dong().filter(e => { const r = cao(e); return r.height && r.top <= den && r.bottom > tu; }); if (b < a) L.reverse(); // gần chỗ bấm đứng trước: quá số tin cho phép thì bỏ phần ở xa
  const M = new Set(V.goc), R = L.flatMap(so); for (const r of R) if (V.bat) M.add(r); else M.delete(r); datChon([...M]);
};
const nhip = t => {
  if (!V?.keo) return; V.ve = requestAnimationFrame(nhip); const c = khung(); if (V.thoi || !c || S.conv !== V.conv) return; const k = cao(c), dt = Math.min(50, t - (V.t || t)); V.t = t;
  // Chỉ cuộn theo hướng đang kéo, kẻo bấm ngay sát mép dưới là khung đã chạy
  const xa = V.y < Math.min(k.top + MEP, V.y0 - XE) ? V.y - k.top - MEP : V.y > Math.max(k.bottom - MEP, V.y0 + XE) ? V.y - k.bottom + MEP : 0; if (xa) { V.du += Math.max(-3, Math.min(3, xa / MEP)) * dt * .8; const n = Math.trunc(V.du); V.du -= n; c.scrollTop += n; } else V.du = 0;
  const cu = V.cu; V.cu = `${V.y} ${c.scrollTop} ${c.scrollHeight} ${cao(V.li).top}`; if (cu !== V.cu) tinh();
};
const vao = () => { clearTimeout(V.hen); if (S.conv !== V.conv) return xong(); V.keo = true; khung().classList.add('keo'); tinh(); V.ve = requestAnimationFrame(nhip); };
addEventListener('pointerdown', e => {
  xong(); luc = 0; if (e.pointerType !== 'mouse' || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || D.open || !S.conv || S.c?.type === 2) return;
  const c = khung(), d = e.target, trong = !!d.matches?.(TRONG); if (!c || !(trong ? c.contains(d) : S.chon && d.closest?.('#cuon .t[data-r]'))) return; if (e.clientX - cao(c).left - c.clientLeft >= c.clientWidth) return; // bấm vào thanh cuộn
  const y = e.clientY, L = [...document.querySelectorAll('#cuon .ms>li')], li = d.closest('.ms>li') || L.find(x => cao(x).bottom > y) || L.at(-1); if (!li) return;
  V = { conv: S.conv, xe: trong ? XE : XE1, li, dy: y - cao(li).top, gy: y, x0: e.clientX, y0: y, y, du: 0, goc: [...CN.keys()], bat: !(d.closest('.t[data-r]') && so(li).every(r => CN.has(r))) }; if (!getSelection().isCollapsed) getSelection().removeAllRanges(); /* selectstart bị chặn ở dưới nên trình duyệt không tự bỏ chữ đang bôi đen */ if (trong) V.hen = setTimeout(() => V && !V.keo && vao(), GIU);
});
addEventListener('pointermove', e => { if (!V || e.pointerType !== 'mouse') return; if (!(e.buttons & 1)) return xong(); V.y = e.clientY; if (!V.keo && Math.hypot(e.clientX - V.x0, e.clientY - V.y0) >= V.xe) vao(); });
for (const k of ['pointerup', 'pointercancel', 'blur']) addEventListener(k, xong);
// Đang giữ chuột thì đừng bôi đen chữ, đừng kéo ảnh đi
for (const k of ['selectstart', 'dragstart']) document.addEventListener(k, e => { if (V) e.preventDefault(); });
// Esc giữa chừng: nhanh.js thôi chọn, ở đây ngừng theo con chuột cho tới khi nhả tay
addEventListener('keydown', e => { if (e.key === 'Escape' && V?.keo) V.thoi = true; }, true);
/** Nhả chuột ra trình duyệt còn báo thêm một cú bấm, để lọt là dòng cuối vừa chọn lại bị bỏ chọn */
addEventListener('click', e => { if (!luc || !e.isTrusted || Date.now() - luc > 400) return; luc = 0; e.preventDefault(); e.stopImmediatePropagation(); }, true);
