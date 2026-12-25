/* Máy phát tiếng của app: tin thoại, bản ghi âm cuộc gọi, thẻ Thoại trong Kho.
   Không dùng thanh phát có sẵn của trình duyệt vì nó nuốt hết cú chạm (nhấn giữ không ra menu, vuốt không trả lời được), mỗi máy một kiểu, và phải bấm phát rồi mới biết dài bao lâu. */
import { vuaGiu } from './chuot.js';
import { esc, ic } from './chung.js';

const p2 = n => String(n).padStart(2, '0'), gio = s => { s = Math.max(0, Math.round(s)); const g = Math.floor(s / 3600); return g ? `${g}:${p2(Math.floor(s / 60) % 60)}:${p2(s % 60)}` : `${Math.floor(s / 60)}:${p2(s % 60)}`; };
/** Tốc độ phát, nhớ cho lần sau */
export const tocDo = () => { const t = Number(localStorage['mm.toc']); return [1, 1.5, 2].includes(t) ? t : 1; };
export const nutToc = () => `<button class="lk toc" data-a="tocdo" aria-label="Tốc độ phát" title="Tốc độ phát">${tocDo()}x</button>`;
/** src: đường lấy tiếng. dur: dài mấy mili giây, để hiện trước khi bấm phát. r, i: tin và tệp trong tin */
export const mayPhat = (src, { dur = 0, r, i } = {}) => `<div class="pt"><audio preload="none" src="${esc(src)}"${r ? ` data-r="${r}"` : ''}${i !== undefined ? ` data-i="${i}"` : ''}${dur ? ` data-dur="${Number(dur)}"` : ''}></audio><button type="button" class="ptn" data-a="phat" aria-label="Phát">${ic('phat')}${ic('tam')}</button><input type="range" class="ptk" data-c="tua" min="0" max="1000" value="0" aria-label="Tua"><span class="ptg"><span>0:00</span><span>${dur ? gio(dur / 1000) : ''}</span></span></div>`;

const cua = a => (a?.tagName === 'AUDIO' ? a.closest('.pt') : null), dai = a => (Number.isFinite(a.duration) && a.duration > 0 ? a.duration : Number(a.dataset.dur) / 1000 || 0);
let keo = null, hinh = 0;
/** Vẽ lại thanh theo máy phát: đang tới đâu, dài bao lâu, đang phát hay dừng */
export const vePhat = a => {
  const p = cua(a); if (!p) return; const [, n, k, g] = p.children, d = dai(a), t = a.currentTime, chay = !a.paused && !a.ended; p.classList.toggle('chay', chay); n.setAttribute('aria-label', chay ? 'Tạm dừng' : 'Phát');
  if (keo !== k) { const v = d ? Math.min(1000, Math.round(t / d * 1000)) : 0; k.value = v; k.style.setProperty('--p', `${v / 10}%`); } const o = keo === k ? k.value / 1000 * d : t; g.firstChild.textContent = gio(Math.min(o, d || o)); g.lastChild.textContent = d ? gio(d) : ''; k.setAttribute('aria-valuetext', `${gio(o)}${d ? ` trên ${gio(d)}` : ''}`);
};
const chayHinh = () => { cancelAnimationFrame(hinh); let co = false; for (const a of document.querySelectorAll('.pt.chay audio')) { vePhat(a); co ||= !a.paused; } if (co) hinh = requestAnimationFrame(chayHinh); };
/** Tua tới một phần của bài. Chưa nạp tiếng thì nạp phần đầu trước rồi mới tua. */
const tua = (a, phan) => { const f = () => { const d = dai(a); if (d) a.currentTime = Math.min(d - 0.05, phan * d); vePhat(a); }; if (a.readyState) return f(); a.addEventListener('loadedmetadata', f, { once: true }); if (a.preload !== 'metadata') { a.preload = 'metadata'; a.load(); } };
/** Tin thoại kế tiếp ngay dưới tin vừa nghe xong, để nghe liền một mạch */
const keTiep = a => { let e = a.closest('#cuon .t[data-r]')?.nextElementSibling; while (e && !e.dataset.r) e = e.nextElementSibling; return e?.querySelector('.thoai .pt audio'); };

export const APHAT = { phat: (_, e) => { const a = e.closest('.pt').querySelector('audio'); if (!a.paused) return a.pause(); return a.play().catch(x => { if (x.name === 'NotAllowedError') throw new Error('Trình duyệt đang chặn phát tiếng. Bấm lại lần nữa.'); }); } };
const nghe = (k, f) => document.addEventListener(k, e => { const p = cua(e.target); if (p) f(e.target, p, e); }, true);
nghe('play', (a, p) => { a.playbackRate = tocDo(); p.classList.remove('hong'); if (a.readyState < 3) p.classList.add('nap'); vePhat(a); chayHinh(); });
for (const k of ['pause', 'loadedmetadata', 'durationchange', 'timeupdate', 'seeked']) nghe(k, a => vePhat(a));
nghe('waiting', (a, p) => p.classList.add('nap')); for (const k of ['playing', 'canplay', 'pause', 'error']) nghe(k, (a, p) => p.classList.remove('nap'));
nghe('ended', a => { a.currentTime = 0; vePhat(a); keTiep(a)?.play().catch(() => {}); });
nghe('error', (a, p) => { p.classList.add('hong'); vePhat(a); if (!a.dataset.r) p.lastChild.lastChild.textContent = 'Không phát được'; });
document.addEventListener('play', e => { if (e.target.tagName === 'AUDIO' || e.target.tagName === 'VIDEO') document.querySelectorAll('audio').forEach(a => a !== e.target && a.pause()); }, true);
document.addEventListener('input', e => { const k = e.target; if (!k.matches?.('.ptk')) return; const a = k.closest('.pt').querySelector('audio'); keo = k; k.style.setProperty('--p', `${k.value / 10}%`); vePhat(a); tua(a, k.value / 1000); });
// Nhấn giữ lên thanh tua là để mở menu, chỗ đang nghe phải còn nguyên
let cu = null; document.addEventListener('pointerdown', e => { const k = e.target; cu = k.matches?.('.ptk') ? { k, t: k.closest('.pt').querySelector('audio').currentTime } : null; }, true);
for (const k of ['change', 'pointerup', 'pointercancel']) document.addEventListener(k, () => { keo = null; if (cu?.k.isConnected && vuaGiu()) { const a = cu.k.closest('.pt').querySelector('audio'), d = dai(a); if (d) tua(a, cu.t / d); } if (k !== 'change') cu = null; }, true);
// Phím mũi tên trên thanh tua: 5 giây một nấc, tin ngắn thì một phần mười
document.addEventListener('keydown', e => { const k = e.target; if (!k.matches?.('.ptk') || !['ArrowLeft', 'ArrowRight', ' '].includes(e.key)) return; e.preventDefault(); const a = k.closest('.pt').querySelector('audio'), d = dai(a); if (e.key === ' ') return void k.previousElementSibling.click(); if (d) tua(a, Math.max(0, (a.currentTime + (e.key === 'ArrowLeft' ? -1 : 1) * Math.min(5, d / 10)) / d)); });
