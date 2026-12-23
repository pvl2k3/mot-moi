/* Xem ảnh: phóng to, xoay, chọn chữ ngay trên ảnh, dịch chữ trong ảnh và viết đè bản dịch lên. */
import { $, D, S, api, bieu, chep, esc, ic, lam, nut, tmf, toast } from './chung.js';
import { dich, sangGi } from './dich.js';
import { coGui } from './chat.js';
import { layTep, taiTep } from './xem.js';

/** ds: các ảnh và video đang lật qua, i: tấm đang xem. z phóng, x y dời, q xoay (số lần 90 độ). K: chữ đọc được, che: 'chu' | 'dich' | '' */
let X = null; const CHU = new Map(), khoa = m => `${m.r}/${m.i || 0}`;
/** them: { trai, phai } lấy thêm ảnh ở hai đầu khi đang xem một danh sách đã lọc; không có thì lấy tiếp ảnh cũ hơn của cuộc trò chuyện */
export const xemAnh = (r, ds, viec = '', them = null) => { X = { conv: S.conv, ds, them, het: !!them && !them.trai, hetP: !them?.phai, i: ds.findIndex(m => m.r === Number(r)) }; if (X.i < 0) return; ve(); if (viec) return lam(viec === 'dich' ? dichAnh : chonChu)(); };
const m0 = () => X.ds[X.i], laAnh = () => m0().kind === 'photo';
const thanh = () => { const m = m0(), a = laAnh(), K = X.K; return `<div class="xt">${a ? `<button class="b" data-a="anhchu" aria-pressed="${X.che === 'chu'}">${ic('chuanh')}<span>Chọn chữ</span></button>${K?.dong.length ? `<button class="b" data-a="anhchep">${ic('chep')}<span>Chép hết chữ</span></button>` : ''}<button class="b" data-a="anhdich" aria-pressed="${X.che === 'dich'}">${ic('dich')}<span>Dịch chữ</span></button><span class="vachd"></span>${nut('anhnho', 'tru', 'Thu nhỏ')}${nut('anhto', 'cong', 'Phóng to')}${nut('anhxoay', 'xoay', 'Xoay ảnh')}` : ''}${coGui() && !m.thu ? nut('chuyentiep', 'chuyen', 'Chuyển tiếp', m.r) : ''}${nut('anhtai', 'tai', 'Tải về', khoa(m))}</div>`; };
const ve = () => {
  const m = m0(); Object.assign(X, { z: 1, x: 0, y: 0, q: 0, K: CHU.get(khoa(m)), che: CHU.has(khoa(m)) ? 'chu' : '', ban: false }); D.className = 'pic';
  D.innerHTML = `<div><div class="row xd"><span class="grow"><b id="dlgh">${m.self ? 'Bạn' : esc(m.who || m.cn || S.c?.name || '')}</b><span class="sm dim">${tmf(m.ts)}${m.cn && m.cn !== m.who && !S.conv ? `, ${esc(m.cn)}` : ''}${m.ten || (m.text && m.kind === 'photo') ? `, ${esc(m.ten || bieu(m.text).slice(0, 120))}` : ''}</span></span><button class="b q" data-a="mo" data-v="${esc(m.conv || X.conv)}" data-r="${m.r}">Xem trong cuộc trò chuyện</button>${nut('dong', 'x', 'Đóng')}</div>
  <div class="xk">${laAnh() ? `<div class="xb"><img${m.i ? '' : ` src="/v/${m.r}" data-vua="1"`} alt="Ảnh gửi lúc ${tmf(m.ts)}" draggable="false"><div class="xc"></div></div>` : m.kind === 'video' && !m.i ? `<img class="xh" src="/t/${m.r}" alt="">` : ''}${nut('anhtruoc', 'lui', 'Ảnh trước')}${nut('anhsau', 'vao', 'Ảnh sau')}<p class="xl" role="status" hidden></p></div>${thanh()}</div>`; if (!D.open) D.showModal();
  $('[data-a=anhsau]', D).disabled = X.hetP && X.i >= X.ds.length - 1; $('[data-a=anhtruoc]', D).disabled = !!X.het && X.i === 0; for (const k of [X.i - 1, X.i + 1]) if (X.ds[k]?.kind === 'photo' && !X.ds[k].i) new Image().src = `/v/${X.ds[k].r}`;
  const g = $('.xb img', D), t = X, con = () => X === t && m0() === m && D.open && D.className === 'pic' && (!g || g.isConnected); if (g) g.addEventListener('load', () => { if (con()) dat(); }); hienGoc(m, g, con);
};
/** Ảnh vừa hiện ngay cho nhanh, bản gốc lấy về sau rồi thế vào. Phim và âm thanh thì đợi lấy đủ mới phát. */
const hienGoc = async (m, g, con) => {
  const u = `/f/${m.r}${m.i ? `/${m.i}` : ''}`, hong = t => { if (!con()) return; $('.xk .xh', D)?.remove(); if (!g?.naturalWidth) $('.xb', D)?.classList.add('trong'); bao(t); };
  if (!g) bao('Đang mở'); else setTimeout(() => { if (con() && !g.naturalWidth && $('.xl', D)?.hidden) bao('Đang mở'); }, 400);
  try { const j = await layTep(khoa(m), { bao: t => { if (con()) bao(t); }, con }); if (!j || !con()) return; } catch (e) { return hong(g?.naturalWidth ? `Đang xem bản nhỏ. ${e.message}` : e.message); }
  if (g) { const n = new Image(); n.src = u; try { await n.decode(); } catch { return hong('Trình duyệt không hiện được dạng ảnh này. Tải về để mở bằng phần mềm trên máy.'); } if (!con()) return; bao(''); g.removeAttribute('data-vua'); g.src = u; return; }
  const v = document.createElement(m.kind === 'video' ? 'video' : 'audio'); v.controls = v.autoplay = true; v.addEventListener('error', () => { v.remove(); hong(m.kind === 'video' ? 'Trình duyệt không phát được dạng video này. Tải về để mở bằng phần mềm trên máy.' : 'Trình duyệt không phát được tệp này. Tải về để nghe trên máy.'); }); v.src = u; $('.xk .xh', D)?.remove(); bao(''); $('.xk', D).prepend(v);
};
const veThanh = () => { const e = $('.xt', D); if (e) e.outerHTML = thanh(); }, bao = t => { const e = $('.xl', D); if (e) { e.hidden = !t; e.textContent = t || ''; } };
export const buocAnh = async d => { if (!X || X.dangLay) return; if (X.i + d < 0) { if (X.het) return; X.dangLay = true; try { const l = X.them ? await X.them.trai() : (await api(`suu?id=${encodeURIComponent(X.conv)}&loai=anh&truoc=${X.ds[0].r}`)).ds.reverse(); if (!l.length) X.het = true; X.ds = [...l, ...X.ds]; X.i += l.length; } finally { X.dangLay = false; } if (!D.open) return; } if (X.i + d >= X.ds.length && !X.hetP) { X.dangLay = true; try { const l = await X.them.phai(); if (!l.length) X.hetP = true; X.ds.push(...l); } finally { X.dangLay = false; } if (!D.open) return; } if (X.i + d < 0 || X.i + d >= X.ds.length) return ve(); X.i += d; ve(); };

/* ---------- phóng, dời, xoay ---------- */
/** Cỡ vừa khung, tính cả khi ảnh đang nằm ngang */
const dat = () => { const k = $('.xk', D), b = $('.xb', D), g = $('img', b); if (!g?.naturalWidth) return; const W = k.clientWidth, H = k.clientHeight, w = g.naturalWidth, h = g.naturalHeight, n = X.q % 2, t = Math.min(W / (n ? h : w), H / (n ? w : h), g.dataset.vua && Math.max(w, h) >= 700 ? 9 : 2); X.w = w * t; X.h = h * t; X.max = Math.max(4, 3 / t); b.style.width = `${X.w}px`; b.style.height = `${X.h}px`; doi(); veChu(); };
const doi = () => { const b = $('.xb', D), k = $('.xk', D); if (!b) return; const n = X.q % 2, w = (n ? X.h : X.w) * X.z, h = (n ? X.w : X.h) * X.z, mx = Math.max(0, (w - k.clientWidth) / 2), my = Math.max(0, (h - k.clientHeight) / 2); X.x = Math.max(-mx, Math.min(mx, X.x)); X.y = Math.max(-my, Math.min(my, X.y)); b.style.transform = `translate(-50%,-50%) translate(${X.x}px,${X.y}px) rotate(${X.q * 90}deg) scale(${X.z})`; k.classList.toggle('to', X.z > 1); };
/** Phóng quanh một điểm để chỗ đang nhìn không chạy đi */
const phong = (z, cx, cy) => { const r = $('.xk', D).getBoundingClientRect(), a = (cx ?? r.left + r.width / 2) - r.left - r.width / 2, b = (cy ?? r.top + r.height / 2) - r.top - r.height / 2; z = Math.max(1, Math.min(X.max || 6, z)); X.x = a - (a - X.x) * z / X.z; X.y = b - (b - X.y) * z / X.z; X.z = z; doi(); };
const mo = () => D.open && D.className === 'pic' && X && $('.xb', D);
D.addEventListener('wheel', e => { if (!mo() || !e.target.closest('.xk')) return; e.preventDefault(); phong(X.z * Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0016)), e.clientX, e.clientY); }, { passive: false });
D.addEventListener('dblclick', e => { if (mo() && e.target.closest('.xk') && !e.target.closest('.xc span,button')) phong(X.z > 1 ? 1 : 2.5, e.clientX, e.clientY); });
const P = new Map(); let keo = null;
D.addEventListener('pointerdown', e => { if (!mo() || !e.target.closest('.xk') || e.target.closest('button') || (e.target.closest('.xc span') && e.pointerType === 'mouse')) return; P.set(e.pointerId, e); if (P.size === 1) keo = { x: e.clientX - X.x, y: e.clientY - X.y, x0: e.clientX, y0: e.clientY, chu: !!e.target.closest('.xc span') }; if (P.size === 2) { const [a, b] = [...P.values()]; keo = { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), z: X.z }; } });
addEventListener('pointermove', e => { if (!P.has(e.pointerId) || !mo()) return; P.set(e.pointerId, e); if (P.size === 2 && keo.d) { const [a, b] = [...P.values()]; phong(keo.z * Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) / keo.d, (a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2); } else if (P.size === 1 && !keo.d && X.z > 1 && !String(getSelection())) { X.x = e.clientX - keo.x; X.y = e.clientY - keo.y; doi(); } });
for (const k of ['pointerup', 'pointercancel']) addEventListener(k, e => { if (!P.delete(e.pointerId)) return; if (P.size) { const a = [...P.values()][0]; keo = { x: a.clientX - X.x, y: a.clientY - X.y, x0: 1e9 }; return; } const v = keo && !keo.d && k === 'pointerup' && e.pointerType === 'touch' && X?.z === 1 && !String(getSelection()) ? e.clientX - keo.x0 : 0; keo = null; if (Math.abs(v) > 60 && Math.abs(v) < 5e3) lam(buocAnh)(v > 0 ? -1 : 1); });
new ResizeObserver(() => { if (mo()) dat(); }).observe(D);

/* ---------- chữ trên ảnh ---------- */
const ghepDong = K => { const h = []; for (const d of K.dong) (h[d.n] ??= []).push(d.s); return h.filter(Boolean).map(x => x.join('  ')).join('\n'); };
/** Dòng d có phải câu của dòng p còn dở không: chữ thường đứng đầu, hoặc dòng trước đầy hàng mà chưa hết câu. Bảng giá, tiêu đề, địa chỉ là từng dòng riêng nên không gộp. */
const noiTiep = (p, d, g, rong) => {
  const a = p.s.trim(), b = d.s.trim(); if (/[.:;!?。：；！？]$/.test(a) || /^(?:[-•*+–]|\d|[a-zđ][.)]\s)/i.test(b)) return false;
  if (/[\u3040-\u30ff\u3400-\u9fff]/.test(a + b)) return p.w > rong * .92 && !/^.{1,8}[：:]/.test(b);
  return /^\p{Ll}/u.test(b) || /[,\-–(/&]$/.test(a) || (g.D.length > 1 && p.w > rong * .92 && !(a === a.toUpperCase()));
};
/** Những dòng nối tiếp nhau của cùng một đoạn văn thì gộp lại để dịch cho đúng ý. Bảng và nhãn rời thì để từng ô. */
export const gopDoan = K => {
  const o = [], hang = {}, rong = Math.max(...K.dong.map(d => d.w)); for (const d of K.dong) hang[d.n] = (hang[d.n] || 0) + 1; let g = null;
  for (const d of [...K.dong].sort((a, b) => a.n - b.n || a.x - b.x)) {
    const le = d.x - d.w / 2, p = g?.D.at(-1); if (p && hang[d.n] === 1 && hang[p.n] === 1 && Math.abs(d.g) < .03 && Math.abs(p.g) < .03 && Math.abs(d.h - p.h) < Math.max(d.h, p.h) * .3 && d.y - p.y < Math.max(d.h, p.h) * 1.75 && Math.abs(le - g.le) < d.h * 1.2 && p.w > g.w * .8 && noiTiep(p, d, g, rong)) { g.D.push(d); g.w = Math.max(g.w, d.w); continue; }
    g = { D: [d], le, w: d.w }; o.push(g);
  }
  return o.map(({ D }) => { if (D.length === 1) return { ...D[0], cao: D[0].h, dong: 1 }; const a = Math.min(...D.map(d => d.x - d.w / 2)), b = Math.max(...D.map(d => d.x + d.w / 2)), t = Math.min(...D.map(d => d.y - d.h / 2)), c = Math.max(...D.map(d => d.y + d.h / 2)); return { x: (a + b) / 2, y: (t + c) / 2, w: b - a, h: c - t, g: 0, s: D.map(d => d.s).join(/[\u3040-\u9fff]$/.test(D[0].s) ? '' : ' '), cao: D.reduce((x, d) => x + d.h, 0) / D.length, dong: D.length }; });
};
const but = document.createElement('canvas').getContext('2d'), rong = (s, c) => { but.font = `500 ${c}px "Be Vietnam Pro",system-ui,sans-serif`; return but.measureText(s).width; };
/** Màu nền và màu chữ quanh một ô, lấy ngay từ ảnh, để bản dịch viết đè trông như chữ gốc */
const mau = (g, K, L) => {
  const k = document.createElement('canvas'), t = Math.min(1, 1400 / Math.max(K.w, K.h)); k.width = Math.round(K.w * t); k.height = Math.round(K.h * t); const c = k.getContext('2d', { willReadFrequently: true }); c.drawImage(g, 0, 0, k.width, k.height);
  const sang = p => p[0] * .3 + p[1] * .59 + p[2] * .11; return L.map(d => {
    const x = Math.max(0, Math.floor((d.x - d.w / 2) * t) - 2), y = Math.max(0, Math.floor((d.y - d.h / 2) * t) - 2), w = Math.max(1, Math.min(k.width - x, Math.ceil(d.w * t) + 4)), h = Math.max(1, Math.min(k.height - y, Math.ceil(d.h * t) + 4)), a = c.getImageData(x, y, w, h).data, V = [], T = [], b = Math.max(1, Math.floor(w * h / 1500));
    for (let i = 0; i < w * h; i++) { const X1 = i % w, Y = Math.floor(i / w), p = [a[i * 4], a[i * 4 + 1], a[i * 4 + 2]]; if (Y < 2 || Y >= h - 2 || X1 < 2 || X1 >= w - 2) V.push(p); else if (i % b === 0) T.push(p); }
    V.sort((p, q) => sang(p) - sang(q)); const n = V[V.length >> 1] || [255, 255, 255], xa = p => Math.abs(p[0] - n[0]) + Math.abs(p[1] - n[1]) + Math.abs(p[2] - n[2]); T.sort((p, q) => xa(q) - xa(p)); const m = T[Math.floor(T.length * .06)] || [0, 0, 0], du = Math.abs(sang(m) - sang(n)) > 90; return [`rgb(${n})`, du ? `rgb(${m})` : sang(n) > 140 ? '#111' : '#fff'];
  });
};
const veChu = () => {
  const e = $('.xc', D), K = X.K; if (!e) return; e.innerHTML = ''; e.className = `xc ${X.che}`; if (!K || !X.che) return; const f = X.w / K.w, L = X.che === 'dich' ? X.B : K.dong; if (!L) return; const M = X.che === 'dich' ? (X.mau ??= mau($('.xb img', D), K, L)) : null;
  L.forEach((d, i) => {
    const s = document.createElement('span'), w = d.w * f, h = d.h * f; s.style.left = `${d.x * f}px`; s.style.top = `${d.y * f}px`; const xoay = `translate(-50%,-50%) rotate(${d.g}rad)`;
    if (!M) { const c = Math.max(4, h * .78); s.textContent = `${d.s}${L[i + 1]?.n === d.n ? ' ' : '\n'}`; s.style.fontSize = `${c}px`; s.style.lineHeight = `${h}px`; s.style.transform = `${xoay} scaleX(${w / Math.max(1, rong(d.s, c))})`; e.append(s); return; }
    if (d.d === d.s) return; let c = Math.max(6, d.cao * f * .74); if (d.dong === 1) { const r = rong(d.d, c); if (r > w * 1.04) c = Math.max(c * .55, c * w * 1.04 / r); } else while (c > 5 && Math.ceil(rong(d.d, c) / (w * .96)) * c * 1.25 > h) c *= .94;
    s.textContent = d.d; s.title = d.s; Object.assign(s.style, { fontSize: `${c}px`, lineHeight: d.dong === 1 ? `${h}px` : '1.25', minWidth: `${w + 2}px`, height: `${h + 2}px`, background: M[i][0], color: M[i][1], transform: xoay }); if (d.dong > 1) { s.style.width = `${w + 2}px`; s.style.whiteSpace = 'normal'; } e.append(s);
  });
};
const docAnh = async () => { const t = X, m = m0(); if (t.K) return t.K; if (t.ban) return null; t.ban = true; bao('Đang đọc chữ trong ảnh'); try { const K = await api('docanh', { r: m.r, i: m.i || 0 }); CHU.set(khoa(m), K); if (X !== t || m0() !== m || !mo()) return null; t.K = K; return K; } finally { t.ban = false; if (X === t && m0() === m) bao(''); } };
const chonChu = async () => { if (X.che === 'chu') { X.che = ''; veChu(); return veThanh(); } const K = await docAnh(); if (!K) return; if (!K.dong.length) return toast('Ảnh này không có chữ.'); X.che = 'chu'; veChu(); veThanh(); toast(matchMedia('(pointer:coarse)').matches ? 'Nhấn giữ vào chữ để chọn.' : 'Kéo chuột trên chữ để chọn rồi Ctrl+C.'); };
const dichAnh = async () => {
  if (X.che === 'dich') { X.che = X.K ? 'chu' : ''; veChu(); return veThanh(); } const t = X, m = m0(), K = await docAnh(); if (!K) return; if (!K.dong.length) return toast('Ảnh này không có chữ.');
  bao('Đang dịch'); try { const B = gopDoan(K), L = B.map(b => b.s), d = await dich(L, { sang: sangGi(L), conv: m.conv || X.conv }); if (X !== t || m0() !== m || !mo()) return; t.B = B.map((b, i) => ({ ...b, d: d[i] })); t.mau = null; if (t.B.every(b => b.d === b.s)) return toast('Chữ trong ảnh đã đúng tiếng cần dịch.'); t.che = 'dich'; veChu(); veThanh(); } finally { if (X === t) bao(''); }
};
export const AX = {
  anhtai: x => { const [r, i] = x.split('/'); return taiTep(r, i); },
  anhtruoc: () => buocAnh(-1), anhsau: () => buocAnh(1), anhto: () => phong(X.z * 1.5), anhnho: () => phong(X.z / 1.5), anhxoay: () => { X.q = (X.q + 1) % 4; X.x = X.y = 0; X.z = 1; dat(); }, anhchu: () => chonChu(), anhdich: () => dichAnh(),
  anhchep: async () => { await chep(X.che === 'dich' ? X.B.map(b => b.d).join('\n') : ghepDong(X.K)); toast(X.che === 'dich' ? 'Đã chép bản dịch.' : 'Đã chép hết chữ trong ảnh.'); },
};
document.addEventListener('keydown', e => { if (!D.open || D.className !== 'pic' || e.target.matches('input,textarea')) return; if (['ArrowLeft', 'ArrowRight'].includes(e.key)) { e.preventDefault(); return lam(buocAnh)(e.key === 'ArrowLeft' ? -1 : 1); } if (mo() && ['+', '=', '-', '0'].includes(e.key) && !e.ctrlKey && !e.metaKey) { e.preventDefault(); phong(e.key === '0' ? 1 : e.key === '-' ? X.z / 1.5 : X.z * 1.5); } });
