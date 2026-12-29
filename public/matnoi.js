/* Mất nối tới máy chủ: một dải mỏng trên cùng, hiện khi mất quá 3 giây và tự mất khi nối lại. Đường báo tin có khi treo mà trình duyệt không hay (đổi wifi, sóng yếu),
   nên máy chủ gửi nhịp đều cho trang tự kiểm: lâu không thấy nhịp thì gõ cửa máy chủ một cái, không ai trả lời là mất mạng, có trả lời thì chỉ đường đó chết và cần mở đường khác. */
import { $, H, MAIN, ic } from './chung.js';

const B = document.createElement('div'); B.id = 'matnoi'; B.setAttribute('role', 'status'); B.hidden = true; document.body.prepend(B);
let tu = 0, hen = 0, luc = 0, cach = 0, dangGo = false, lanGo = 0, noiLai = () => {}, cuoi = '';
const an = () => { clearTimeout(hen); B.hidden = true; }, doiHien = () => { an(); hen = setTimeout(hien, 3000); };
const hien = () => { clearTimeout(hen); if (!tu || document.hidden || $('#app').hidden) return; B.innerHTML = '<span>Mất kết nối, đang nối lại<span class="dots"></span></span>'; B.hidden = false; hongTrang(); };
/** Đường báo tin vừa đứt, hay gõ cửa mà máy chủ không trả lời */
export const matNoi = () => { if (!tu) { tu = Date.now(); doiHien(); } };
/** Đã nối lại, hoặc không còn nối nữa (đăng xuất, điện thoại cất app xuống) */
export const thongNoi = () => { tu = 0; luc = Date.now(); an(); };
/** Vừa mở một đường mới: tính nhịp lại từ đầu */
export const moDuong = f => { noiLai = f; luc = Date.now(); };
export const coNhip = d => { cach = d?.ms || cach; luc = Date.now(); if (tu) thongNoi(); };
const go = async () => { const c = new AbortController(), h = setTimeout(() => c.abort(), 4000); try { return (await fetch('/api/khoaman', { signal: c.signal, cache: 'no-store' })).status < 500; } catch { return false; } finally { clearTimeout(h); } };
/** ep: có dấu hiệu hỏng nên gõ cửa ngay, không đợi quá nhịp */
const soat = async ep => {
  if (dangGo || document.hidden || $('#app').hidden || !luc) return; const n = Date.now(), qua = cach && n - luc > cach * 1.16, lau = tu && n - tu > 6e4 ? 15e3 : 3000; if (!qua && (tu ? n - luc < 10e3 || n - lanGo < lau : !ep)) return; // vừa mở đường mới thì cho nó 10 giây, mạng chậm mà mở đi mở lại thì không bao giờ nối xong
  dangGo = true; lanGo = n; const m = luc, dang = tu, co = await go(); dangGo = false; if (m !== luc) return; if (!co) { matNoi(); if (qua) noiLai(); } else if (qua || (tu && dang)) noiLai(); else if (ep) { clearTimeout(cuoi); cuoi = setTimeout(hongTrang, 2500); }
};
// Trang vừa ngủ dậy (gập máy, thẻ bị trình duyệt cho nghỉ) thì nhịp cũ không nói lên gì, đợi thêm 10 giây rồi hãy kết luận
let tich = Date.now(); setInterval(() => { const n = Date.now(); if (cach && n - tich > 10e3) luc = Math.max(luc, n - cach * 1.16 + 10e3); tich = n; soat(); }, 3000); addEventListener('offline', () => soat(true)); H.hongMang = () => soat(true);
addEventListener('online', () => { if (tu) noiLai(); });
// Vừa quay lại app thì cho 3 giây để nối lại, đừng chớp dải ra ngay
document.addEventListener('visibilitychange', () => { if (document.hidden) an(); else if (tu) doiHien(); });

/* Trang đang đứng ở "Đang mở" mà mạng hỏng: thay bằng một dòng có nút Thử lại */
const HONG = `<div class="trong2 hongt">${ic('xoay')}<p>Chưa mở được trang này.</p><button class="b" data-a="thulai">Thử lại</button></div>`;
/** Trang mang tên w đã vẽ xong. Chưa xong mà hỏng thì hongTrang() biết phần đang hiện là của trang cũ. */
export const xongTrang = w => { MAIN.cua = w; };
export const hongTrang = () => {
  const w = H.here?.(); if (!w || $('#app').hidden || MAIN.querySelector('.hongt')) return; const p = [...MAIN.querySelectorAll('p')].find(x => x.textContent === 'Đang mở' && !x.closest('#detail,#cot'));
  if (p) p.outerHTML = HONG; else if (w === 'hopthu') { const r = $('#rows'); if (r && !r.childElementCount) r.innerHTML = HONG; } else if (MAIN.cua !== w) MAIN.innerHTML = HONG;
};
