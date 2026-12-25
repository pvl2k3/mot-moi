/* Điện thoại: vuốt một tin sang trái để trả lời, như Telegram. Kéo dọc vẫn cuộn như thường. Trang này không đụng gì tới máy tính. */
import { S, ic } from './chung.js';
import { AC, hoiDuoc } from './chat.js';
import { vuaGiu } from './chuot.js';

const DU = 58, HET = 84; let V = null;
const bo = e => { const v = V; V = null; if (!v) return; v.i?.remove(); if (!v.keo) return; v.h.style.transition = 'transform .16s ease-out'; v.h.style.transform = ''; setTimeout(() => { v.h.style.transition = ''; }, 200); if (e?.type === 'pointerup' && v.x <= -DU) AC.traloi(v.r); };
document.addEventListener('pointerdown', e => {
  bo(); if (e.pointerType !== 'touch' || !e.isPrimary || S.chon || !S.conv || S.c?.type === 2) return; const t = e.target.closest?.('#cuon .t[data-r]'), h = t?.querySelector('.hang'); if (!h || e.target.closest('audio,video,input,[contenteditable]')) return;
  const r = Number(e.target.closest('.pics [data-v]')?.dataset.v || t.dataset.r.split(' ').at(-1)); if (!hoiDuoc(S.tin.find(m => m.r === r))) return; V = { t, h, r, x0: e.clientX, y0: e.clientY, x: 0, id: e.pointerId };
});
document.addEventListener('pointermove', e => {
  if (!V || e.pointerId !== V.id) return; if (vuaGiu()) return bo(); const dx = e.clientX - V.x0, dy = e.clientY - V.y0;
  if (!V.keo) { if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { V = null; return; } if (dx > -14 || Math.abs(dx) < Math.abs(dy) * 1.6) return; V.keo = true; V.i = document.createElement('span'); V.i.className = 'vtl'; V.i.innerHTML = ic('traloi'); V.t.append(V.i); }
  const cu = V.x; V.x = Math.max(-HET, Math.min(0, dx + 14)); V.h.style.transform = `translateX(${V.x}px)`; V.i.style.opacity = Math.min(1, -V.x / DU); V.i.classList.toggle('du', V.x <= -DU); if (cu > -DU && V.x <= -DU) try { navigator.vibrate?.(10); } catch { /* máy không rung */ }
});
for (const k of ['pointerup', 'pointercancel']) document.addEventListener(k, bo);
