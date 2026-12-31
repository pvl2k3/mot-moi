/* Xem ảnh: phóng to, xoay, chọn chữ ngay trên ảnh, dịch chữ trong ảnh và viết đè bản dịch lên. */
import { $, D, DD, H, KHUNG, S, VELAI, api, bieu, chep, dmy, esc, flat, ic, lam, moBang, nut, tmf, toast } from './chung.js';
import { dich, sangGi } from './dich.js';
import { hoiDuoc } from './chat.js';
import { coChuyen } from './chuyen.js';
import { docLai, laTin, layTep, taiTep } from './xem.js';
import { nutTep } from './taive.js';
import { vuaGiu, vuaTatMenu } from './chuot.js';
import { daVe, giaoAnh } from './cuaxem.js';

/** ds: các ảnh và video đang lật qua, i: tấm đang xem. z phóng, x y dời, q xoay (số lần 90 độ). K: chữ đọc được, che: 'chu' | 'dich' | '' */
let X = null; const CHU = new Map(), khoa = m => `${m.r}/${m.i || 0}`;
/** them: { trai, phai } lấy thêm ảnh ở hai đầu khi đang xem một danh sách đã lọc; không có thì lấy tiếp ảnh cũ hơn của cuộc trò chuyện. dong: ảnh mở đè lên một bảng thì đây là cách mở lại bảng đó khi đóng ảnh.
    Ảnh không thuộc tin nào (ảnh đại diện) thì mang nhan thay cho ngày gửi. */
export const xemAnh = (r, ds, viec = '', them = null) => { if (giaoAnh(r, ds, viec, them, () => xemAnh(r, ds, viec, them))) return; /* app máy tính mở ở cửa sổ rời */ X = { conv: S.conv, tim: viec?.tim || '', ds, them, het: !!them && !them.trai, hetP: them ? !them.phai : !S.conMoi, i: ds.findIndex(m => String(m.r) === String(r)) }; if (X.i < 0) return; ve(); if (typeof viec === 'string' && viec) return lam(viec === 'dich' ? dichAnh : chonChu)(); };
VELAI.pic = () => { const t = X; return t && { ten: m0().ten || '', ve: () => xemAnh(m0Cua(t).r, t.ds, t.tim ? { tim: t.tim } : '', t.them) }; };
/** Tấm đang xem, cho menu chuột phải */
export const dangXem = () => (X && D.open && D.className === 'pic' ? { m: m0(), k: khoa(m0()), anh: laAnh(), che: X.che, dong: !!X.K?.dong.length } : null);
const m0Cua = t => t.ds[t.i], m0 = () => m0Cua(X), laAnh = () => m0().kind === 'photo';
/** Trình duyệt cho chép ảnh không */
const CHEP1 = !!navigator.clipboard?.write && !!window.ClipboardItem;
/** Nút hình có thêm chữ nhỏ ở dưới, chữ này chỉ hiện trên điện thoại */
const nutX = (a, i, chu, ngan, x = '') => nut(a, i, chu, x).replace('</button>', `<span class="xn">${ngan}</span></button>`), loiAnh = m => (m.text && m.kind === 'photo' ? bieu(m.text, m.conv || X.conv) : '');
/** Nút có chữ cả trên máy tính, cho hai việc hay dùng nhất là chép và tải */
const nutB = (a, i, chu, ngan, x) => `<button class="b" data-a="${a}" data-v="${x}" title="${chu}">${ic(i)}<span>${ngan}</span></button>`;
const thanh = () => { const m = m0(), a = laAnh(), K = X.K, l = loiAnh(m); return `<div class="xt" data-che="${X.che}">${l ? `<p class="xg">${esc(l)}</p>` : ''}<div class="xh1">${a ? `<button class="b" data-a="anhchu" aria-pressed="${X.che === 'chu'}">${ic('chuanh')}<span>Chọn chữ</span></button>${K?.dong.length ? `<button class="b" data-a="anhchep">${ic('chep')}<span>Chép hết chữ</span></button>` : ''}<button class="b" data-a="anhdich" aria-pressed="${X.che === 'dich'}">${ic('dich')}<span>Dịch chữ</span></button><span class="vachd"></span>${nut('anhnho', 'tru', 'Thu nhỏ')}${nut('anhto', 'cong', 'Phóng to')}${nutX('anhxoay', 'xoay', 'Xoay ảnh', 'Xoay')}` : ''}${!X.them && X.conv === S.conv && S.c && hoiDuoc(m) ? nutX('traloi', 'traloi', 'Trả lời', 'Trả lời', m.r) : ''}${coChuyen() ? nutX('chuyentiep', 'chuyen', 'Chuyển tiếp', 'Chuyển', khoa(m)) : ''}${a && CHEP1 && (rongMan.matches || X.them) ? nutB('chepanh', 'chep', 'Sao chép ảnh', 'Sao chép', khoa(m)) : '' /* điện thoại không đủ chỗ cho cả nút Trả lời, ở đó nhấn giữ vào ảnh là có mục này */}${nutB('anhtai', 'tai', 'Tải về máy', 'Tải về', khoa(m))}${nutTep(khoa(m), m.ten, 'muc')}</div></div>`; };
const ve = () => {
  const m = m0(); if (!laAnh()) X.an = false; /* phim không có chỗ chạm để hiện lại nút */ Object.assign(X, { z: 1, x: 0, y: 0, q: 0, K: CHU.get(khoa(m)), che: CHU.has(khoa(m)) ? 'chu' : '', ban: false });
  nenToi(true); RO.disconnect(); moBang('pic', `<div${X.an ? ' class="an"' : ''}><div class="row xd"><span class="grow"><b id="dlgh" title="${m.self ? 'Bạn' : esc(m.who || m.cn || S.c?.name || '')}">${m.self ? 'Bạn' : esc(m.who || m.cn || S.c?.name || '')}</b><span class="sm dim">${m.nhan ? esc(m.nhan) : tmf(m.ts)}${m.cn && m.cn !== m.who && !S.conv ? `, ${esc(m.cn)}` : ''}${m.nhan ? '' : m.ten ? `, ${esc(m.ten)}` : loiAnh(m) ? `<span class="xg0" title="${esc(loiAnh(m))}">, ${esc(loiAnh(m))}</span>` : ''}</span></span>${laTin(m.r) ? `<button class="b q" data-a="mo" data-v="${esc(m.conv || X.conv)}" data-r="${m.r}">Xem trong cuộc trò chuyện</button>` : ''}${nut('dong', 'x', 'Đóng')}</div>
  <div class="xw${!laAnh() ? ' xph' /* tên riêng: .ph là dòng phụ ở Kho, trùng tên thì khung phim mất dạng lưới, hình cao bằng 0 */ : X.che ? ' docc' : ''}"><div class="xk">${laAnh() ? `<div class="xb"><img${m.i ? '' : ` src="/v/${m.r}" data-vua="1"`} alt="${m.nhan ? `${esc(m.nhan)}, ${esc(m.who || '')}` : `Ảnh gửi lúc ${tmf(m.ts)}`}" draggable="false"><div class="xc"></div></div>` : m.kind === 'video' && !m.i ? `<img class="xh" src="/t/${m.r}" alt="">` : ''}${nut('anhtruoc', 'lui', 'Ảnh trước')}${nut('anhsau', 'vao', 'Ảnh sau')}<p class="xl" role="status" hidden></p></div></div>${thanh()}</div>`); if (X.them?.dong) { D.duoi = true; DD.dong = X.them.dong; } veDai(); RO.observe($('.xk', D));
  nutLat(); for (const k of [X.i - 1, X.i + 1]) if (X.ds[k]?.kind === 'photo' && !X.ds[k].i) new Image().src = `/v/${X.ds[k].r}`;
  const g = $('.xb img', D), t = X, con = () => X === t && m0() === m && D.open && D.className === 'pic' && (!g || g.isConnected); if (g) g.addEventListener('load', () => { if (con()) dat(); }); hienGoc(m, g, con); daVe(m.ten || (m.self ? 'Ảnh của bạn' : m.who || m.cn || S.c?.name)); if (X.tim && g) lam(toTim)();
};
/** Ảnh vừa hiện ngay cho nhanh, bản gốc lấy về sau rồi thế vào. Phim và âm thanh thì đợi lấy đủ mới phát. */
const hienGoc = async (m, g, con) => {
  const u = `/f/${m.r}${m.i ? `/${m.i}` : ''}`, hong = t => { if (!con()) return; $('.xk .xh', D)?.remove(); if (!g?.naturalWidth) { $('.xb', D)?.classList.add('trong'); X.an = false; D.firstElementChild.classList.remove('an'); } bao(t); };
  if (!g) bao('Đang mở'); else setTimeout(() => { if (con() && !g.naturalWidth && $('.xl', D)?.hidden) bao('Đang mở'); }, 400);
  try { const j = await layTep(khoa(m), { bao: t => { if (con()) bao(t); }, con }); if (!j || !con()) return; } catch (e) { return hong(g?.naturalWidth ? `Đang xem bản nhỏ. ${e.message}` : e.message); }
  if (g) { const n = new Image(); n.src = u; try { await n.decode(); } catch { if (!await docLai(u)) return hong('Trình duyệt không hiện được dạng ảnh này. Tải về để mở bằng phần mềm trên máy.'); } if (!con()) return; bao(''); g.removeAttribute('data-vua'); g.src = u; return; }
  const v = document.createElement(m.kind === 'video' ? 'video' : 'audio'); v.controls = v.autoplay = true; v.addEventListener('error', () => { v.remove(); hong(m.kind === 'video' ? 'Trình duyệt không phát được dạng video này. Tải về để mở bằng phần mềm trên máy.' : 'Trình duyệt không phát được tệp này. Tải về để nghe trên máy.'); }); v.src = u; $('.xk .xh', D)?.remove(); bao(''); $('.xk', D).prepend(v);
};
const veThanh = () => { const e = $('.xt', D); if (e) e.outerHTML = thanh(); $('.xw', D)?.classList.toggle('docc', !!X.che); }, bao = t => { const e = $('.xl', D); if (e) { e.hidden = !t; e.textContent = t || ''; } };
/** Lấy thêm ảnh ở một đầu danh sách */
const layDau = async t => { if (t.het || t.dangLay) return; t.dangLay = true; try { const l = t.them ? await t.them.trai() : (await api(`suu?id=${encodeURIComponent(t.conv)}&loai=anh&truoc=${t.ds[0].r}`)).ds.reverse(); if (!l.length) t.het = true; t.ds = [...l, ...t.ds]; t.i += l.length; } finally { t.dangLay = false; } };
const layCuoi = async t => { if (t.hetP || t.dangLay) return; t.dangLay = true; try { const l = t.them ? await t.them.phai() : (await api(`suu?id=${encodeURIComponent(t.conv)}&loai=anh&sap=cu&sau=${t.ds.at(-1).r}`)).ds; if (!l.length) t.hetP = true; t.ds.push(...l); } finally { t.dangLay = false; } };
/* Dải ảnh nhỏ bên phải khung xem trên máy tính, như Zalo PC: bấm tấm nào nhảy tới tấm đó, cuộn tới đầu dải thì lấy thêm ảnh cũ. Dải được giữ lại khi lật ảnh nên không bị nhảy chỗ. */
const rongMan = document.documentElement.classList.contains('cuaxem') ? { matches: true } : matchMedia('(min-width:900px)');
const veDai = () => {
  const k = $('.xw', D), t = X; if (!k || !rongMan.matches || (t.ds.length < 2 && t.het && t.hetP)) return; k.classList.add('co');
  if (!t.dai) { const e = t.dai = document.createElement('div'); e.className = 'xs'; e.setAttribute('role', 'group'); e.setAttribute('aria-label', 'Các ảnh khác'); e.addEventListener('scroll', () => { if (X !== t || !e.isConnected) return; t.daiY = e.scrollTop; if (e.scrollTop < 300) lam(themDai)(t, true); else if (e.scrollTop + e.clientHeight > e.scrollHeight - 300) lam(themDai)(t, false); }, { passive: true }); }
  k.append(t.dai); if (t.daiY) t.dai.scrollTop = t.daiY; veO(t); thayO(t); if (t.ds.length < 14 && !t.het) lam(themDai)(t, true, true);
};
/** Vẽ lại các ô khi danh sách đổi, rồi viền tấm đang xem */
const veO = t => {
  const e = t.dai, k = t.ds.map(khoa).join(); if (e.dataset.k !== k) { e.dataset.k = k; let ng = ''; e.innerHTML = t.ds.map((m, i) => { const d = dmy(m.ts).slice(0, 5), h = d === ng ? '' : `<span class="xsn">${d}</span>`; ng = d; return `${h}<button data-a="anhtoi" data-v="${i}" aria-label="${m.kind === 'video' ? 'Video' : 'Ảnh'} gửi lúc ${tmf(m.ts)}">${m.i ? ic('anh') : `<img src="/t/${m.r}" data-kind="${m.kind}" loading="lazy" decoding="async" alt="">`}${m.kind === 'video' ? `<i>${ic('phat')}</i>` : ''}</button>`; }).join(''); }
  e.querySelector('[aria-current]')?.removeAttribute('aria-current'); e.querySelectorAll('button')[t.i]?.setAttribute('aria-current', 'true');
};
/** Đưa tấm đang xem vào giữa dải nếu nó nằm sát mép hoặc ngoài khung */
const thayO = t => { const e = t.dai, b = e.querySelector('[aria-current]'); if (!b) return; const a = b.offsetTop, h = b.offsetHeight; if (a < e.scrollTop + 40 || a + h > e.scrollTop + e.clientHeight - 40) e.scrollTop = a - e.clientHeight / 2 + h / 2; };
const themDai = async (t, dau, moDau) => { const n = t.ds.length; await (dau ? layDau : layCuoi)(t); if (X !== t || !t.dai.isConnected) return; nutLat(); if (t.ds.length === n) return; const e = t.dai, c = e.scrollHeight - e.scrollTop, y = e.scrollTop; veO(t); e.scrollTop = dau ? e.scrollHeight - c : y; if (moDau) thayO(t); };
/** Cuộc đang xem ảnh vừa có tin mới: ở cuối có thể có thêm ảnh. Chỉ dùng cho cửa sổ rời, vì cửa sổ đó để mở lâu trong lúc vẫn nhắn. */
export const coThem = async convs => {
  const t = X; if (!t || t.them || !xem() || !convs.includes(t.conv)) return; const n = t.ds.length, e = t.dai?.isConnected && t.dai; t.hetP = false; nutLat(); if (e && e.scrollTop + e.clientHeight < e.scrollHeight - 300) return;
  try { if (e) await themDai(t, false); else { await layCuoi(t); if (X === t && xem()) { if (t.ds.length > n) veDai(); nutLat(); } } } catch { /* rớt mạng thì lát bấm tới sẽ hỏi lại */ }
};
const nutLat = () => { $('[data-a=anhsau]', D).disabled = X.hetP && X.i >= X.ds.length - 1; $('[data-a=anhtruoc]', D).disabled = !!X.het && X.i === 0; };
export const buocAnh = async d => { if (!X || X.dangLay) return; if (X.i + d < 0) { if (X.het) return; await layDau(X); if (!D.open) return; } if (X.i + d >= X.ds.length && !X.hetP) { await layCuoi(X); if (!D.open) return; } if (X.i + d < 0 || X.i + d >= X.ds.length) return ve(); X.i += d; ve(); };

/** Trên điện thoại khung xem nền đen kín màn hình. Đổi lớp ở thẻ html thì app cài trên điện thoại cũng tự đổi màu thanh trạng thái theo nền trang. */
const mauTT = $('meta[name=theme-color]'), mauCu = mauTT?.content, nenToi = bat => { bat &&= !rongMan.matches; document.documentElement.classList.toggle('xemanh', bat); if (mauTT) mauTT.content = bat ? '#000000' : mauCu; };
D.addEventListener('close', () => { if (!D.open || D.className !== 'pic') nenToi(false); }); D.addEventListener('thaybang', () => nenToi(false));

/* ---------- phóng, dời, xoay ---------- */
/** Cỡ vừa khung, tính cả khi ảnh đang nằm ngang */
const dat = () => { const k = $('.xk', D), b = $('.xb', D), g = $('img', b); if (!g?.naturalWidth) return; const W = k.clientWidth, H = k.clientHeight, w = g.naturalWidth, h = g.naturalHeight, n = X.q % 2, t = Math.min(W / (n ? h : w), H / (n ? w : h), g.dataset.vua && Math.max(w, h) >= 700 ? 9 : 2); X.w = w * t; X.h = h * t; X.max = Math.max(4, 3 / t); b.style.width = `${X.w}px`; b.style.height = `${X.h}px`; doi(); veChu(); };
const doi = () => { const b = $('.xb', D), k = $('.xk', D); if (!b) return; const n = X.q % 2, w = (n ? X.h : X.w) * X.z, h = (n ? X.w : X.h) * X.z, mx = Math.max(0, (w - k.clientWidth) / 2), my = Math.max(0, (h - k.clientHeight) / 2); X.x = Math.max(-mx, Math.min(mx, X.x)); X.y = Math.max(-my, Math.min(my, X.y)); b.style.transform = `translate(-50%,-50%) translate(${X.x}px,${X.y}px) rotate(${X.q * 90}deg) scale(${X.z})`; k.classList.toggle('to', X.z > 1); };
/** Phóng quanh một điểm để chỗ đang nhìn không chạy đi */
const phong = (z, cx, cy) => { const r = $('.xk', D).getBoundingClientRect(), a = (cx ?? r.left + r.width / 2) - r.left - r.width / 2, b = (cy ?? r.top + r.height / 2) - r.top - r.height / 2; z = Math.max(1, Math.min(X.max || 6, z)); X.x = a - (a - X.x) * z / X.z; X.y = b - (b - X.y) * z / X.z; X.z = z; doi(); };
const mo = () => D.open && D.className === 'pic' && X && $('.xb', D);
/** Chỗ có nội dung: tấm ảnh theo cỡ đang hiện, và chỗ của hai nút lật ảnh kể cả lúc nút đã ẩn, vì đang bấm lật liên tục tới tấm cuối thì nút biến mất dưới con trỏ */
KHUNG.pic = e => { if (e.target.closest('.xb,.xh,.xs') || (!rongMan.matches && e.target.closest('.xt,.xd'))) return true; const r = $('.xk', D)?.getBoundingClientRect(); return !!r && innerWidth >= 900 && X && !(X.ds.length === 1 && X.het && X.hetP) && Math.abs(e.clientY - r.top - r.height / 2) < 40 && Math.min(e.clientX - r.left, r.right - e.clientX) < 72; };
D.addEventListener('wheel', e => { if (!mo() || !e.target.closest('.xk')) return; e.preventDefault(); phong(X.z * Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0016)), e.clientX, e.clientY); }, { passive: false });
D.addEventListener('dblclick', e => { if (tay !== 'touch' && mo() && e.target.closest('.xk') && !e.target.closest('.xc span,button')) phong(X.z > 1 ? 1 : 2.5, e.clientX, e.clientY); });
/* Ngón tay: vuốt ngang lật ảnh, vuốt lên hay xuống là thoát, ảnh đi theo tay. Chạm ảnh một cái thì ẩn hay hiện các nút, chạm đúp thì phóng to. Đang phóng to thì kéo là dời ảnh, đang bôi chọn chữ hay vừa nhấn giữ ra menu thì không tính. */
const P = new Map(); let keo = null, tay = '', chon0 = false, cham1 = null, dangTha = false;
const vat = () => $('.xb,.xk>video,.xk>.xh,.xk>audio', D), xem = () => D.open && D.className === 'pic' && X, it = () => matchMedia('(prefers-reduced-motion:reduce)').matches, chuaChon = () => !String(getSelection());
const theoTay = (dx, dy) => { const v = vat(), k = D.firstElementChild; if (!v) return; v.style.translate = `${dx}px ${dy}px`; k.classList.toggle('keo', !!dy); k.style.setProperty('--mo', dy ? Math.max(.15, 1 - Math.abs(dy) / innerHeight * 1.5) : 1); };
/** Thả tay mà chưa đủ xa thì ảnh về chỗ cũ */
const veCho = () => { const v = vat(), k = D.firstElementChild; if (!v) return; const t = v.style.translate; v.style.translate = ''; k.classList.remove('keo'); k.style.removeProperty('--mo'); if (t && !it()) v.animate([{ translate: t }, { translate: '0px 0px' }], { duration: 180, easing: 'ease-out' }); };
/** Vuốt đủ xa: ảnh trôi hẳn ra ngoài rồi mới đóng */
const thaRa = len => { const v = vat(), t = X, k = D.firstElementChild, het = () => { dangTha = false; if (X === t && xem() && D.firstElementChild === k) D.close(); }; if (it() || !v) return het(); dangTha = true; v.animate([{ translate: v.style.translate }, { translate: `0px ${(len ? -1 : 1) * innerHeight}px` }], { duration: 170, easing: 'ease-in', fill: 'forwards' }); k.style.setProperty('--mo', 0); setTimeout(het, 160); };
const latTay = async d => { const b = $(d > 0 ? '[data-a=anhsau]' : '[data-a=anhtruoc]', D), t = X, i = t.ds[t.i]; veCho(); if (b?.disabled) return; await buocAnh(d); if (X === t && t.ds[t.i] !== i && xem() && !it()) vat()?.animate([{ translate: `${d * 60}px 0px`, opacity: .3 }, { translate: '0px 0px', opacity: 1 }], { duration: 170, easing: 'ease-out' }); };
/** Thanh điều khiển của phim nằm ở mép dưới, kéo ở đó là tua phim */
const trenThanhPhim = e => { const v = e.target.closest('video,audio'); return !!v && (v.tagName === 'AUDIO' || !!document.fullscreenElement || e.clientY > v.getBoundingClientRect().bottom - 90); };
/** Ảnh cao hay rất ngang thì chạm đúp phóng cho kín bề rộng hoặc bề cao màn hình, để đọc được chữ */
const phongDup = e => { const k = $('.xk', D), n = X.q % 2, w = n ? X.h : X.w, h = n ? X.w : X.h; phong(X.z > 1 ? 1 : Math.max(2.5, k.clientWidth / w, h < k.clientHeight / 3 ? Math.min(k.clientHeight / h, 6) : 0), e.clientX, e.clientY); };
const chamAnh = e => {
  if (chon0 || !chuaChon()) { cham1 = null; return; } const c = cham1; cham1 = null; if (c) clearTimeout(c.h);
  if (c && c.b === $('.xb', D) && Date.now() - c.t < 320 && Math.hypot(e.clientX - c.x, e.clientY - c.y) < 40) return phongDup(e);
  const b = $('.xb', D); cham1 = { b, t: Date.now(), x: e.clientX, y: e.clientY, h: setTimeout(() => { cham1 = null; if (b.isConnected && xem() && chuaChon()) { X.an = !X.an; D.firstElementChild.classList.toggle('an', X.an); } }, 300) };
};
D.addEventListener('pointerdown', e => { tay = e.pointerType; chon0 = !chuaChon(); if (!xem() || dangTha || (!mo() && (tay !== 'touch' || trenThanhPhim(e))) || e.button > 0 || !e.target.closest('.xk') || e.target.closest('button') || (e.target.closest('.xc span') && e.pointerType === 'mouse')) return; P.set(e.pointerId, e); if (P.size === 1) keo = { x: e.clientX - X.x, y: e.clientY - X.y, x0: e.clientX, y0: e.clientY, t0: e.timeStamp, L: [], cham: tay === 'touch' && !!e.target.closest('.xb') && !vuaTatMenu() }; if (P.size === 2 && !mo()) keo = { x0: 1e9 }; else if (P.size === 2) { if (keo?.huong) veCho(); const [a, b] = [...P.values()]; keo = { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), z: X.z }; } });
addEventListener('pointermove', e => {
  if (!P.has(e.pointerId) || !xem() || vuaGiu()) return; P.set(e.pointerId, e);
  if (P.size === 1 && e.pointerType === 'touch' && keo && !keo.d && keo.x0 < 1e8 && (!mo() || X.z === 1)) {
    if (!chuaChon()) { if (keo.huong) veCho(); keo.x0 = 1e9; keo.huong = ''; return; } const dx = e.clientX - keo.x0, dy = e.clientY - keo.y0; if (!keo.huong && Math.hypot(dx, dy) < 10) return; keo.huong ||= Math.abs(dy) > Math.abs(dx) ? 'doc' : 'ngang';
    keo.L = [...keo.L.filter(p => e.timeStamp - p.t < 90), { t: e.timeStamp, y: e.clientY }]; const can = keo.huong === 'ngang' && $(dx < 0 ? '[data-a=anhsau]' : '[data-a=anhtruoc]', D)?.disabled; return keo.huong === 'doc' ? theoTay(0, dy) : theoTay(dx * (can ? .25 : 1), 0);
  }
  if (!mo()) return; if (P.size === 2 && keo.d) { const [a, b] = [...P.values()]; phong(keo.z * Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) / keo.d, (a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2); } else if (P.size === 1 && !keo.d && X.z > 1 && !String(getSelection())) { X.x = e.clientX - keo.x; X.y = e.clientY - keo.y; doi(); }
});
for (const k of ['pointerup', 'pointercancel']) addEventListener(k, e => { if (!P.delete(e.pointerId)) return; if (P.size) { const a = [...P.values()][0]; if (keo?.huong) veCho(); keo = { x: a.clientX - X.x, y: a.clientY - X.y, x0: 1e9 }; return; }
  const o = keo; keo = null; if (!o || !xem()) return; if (!o.huong) { if (o.cham && !o.d && k === 'pointerup' && !vuaGiu() && mo() && e.timeStamp - o.t0 < 350 && Math.hypot(e.clientX - o.x0, e.clientY - o.y0) < 10) chamAnh(e); return; } const dx = e.clientX - o.x0, dy = e.clientY - o.y0, thoi = k !== 'pointerup' || vuaGiu() || !chuaChon(), p = o.L[0], toc = p && e.timeStamp > p.t ? (e.clientY - p.y) / (e.timeStamp - p.t) : 0;
  if (o.huong === 'ngang') return thoi || Math.abs(dx) < 60 ? veCho() : lam(latTay)(dx > 0 ? -1 : 1); if (thoi || !(Math.abs(dy) > 90 || (Math.abs(dy) > 24 && Math.abs(toc) > .5 && toc * dy > 0))) veCho(); else thaRa(dy < 0);
});
const RO = new ResizeObserver(() => { if (mo()) dat(); });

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
/** Điện thoại có thể phóng to hay thu nhỏ chữ của cả trang theo cỡ chữ trong máy, cỡ đặt 20px mà hiện ra 17px. Đo thử một ô để biết hiện ra bao nhiêu phần, rồi đặt bù lại cho chữ nằm đúng khung. */
const coMayChu = e => { const s = document.createElement('span'); s.textContent = 'nnnnnnnnnn'; Object.assign(s.style, { fontSize: '100px', lineHeight: '100px', visibility: 'hidden', transform: 'none', left: 0, top: 0 }); e.append(s); const c = parseFloat(getComputedStyle(s).width) / rong(s.textContent, 100), d = s.offsetHeight / 100; s.remove(); return [c > .3 && c < 4 ? c : 1, d > .3 && d < 4 ? d : 1]; };
const veChu = () => {
  const e = $('.xc', D), K = X.K; if (!e) return; e.innerHTML = ''; e.className = `xc ${X.che}`; if (!K || !X.che) return; const f = X.w / K.w, L = X.che === 'dich' ? X.B : K.dong; if (!L) return; const M = X.che === 'dich' ? (X.mau ??= mau($('.xb img', D), K, L)) : null, T = !M && X.tim ? khopDong(K, X.tim) : null, [tc, tl] = coMayChu(e), O = [];
  L.forEach((d, i) => {
    const s = document.createElement('span'), w = d.w * f, h = d.h * f; s.style.left = `${d.x * f}px`; s.style.top = `${d.y * f}px`; const xoay = `translate(-50%,-50%) rotate(${d.g}rad)`;
    if (!M) { if (T?.[i]) s.className = 'kh3'; const c = Math.max(4, h * .78); s.textContent = `${d.s}${L[i + 1]?.n === d.n ? ' ' : '\n'}`; s.style.fontSize = `${c / tc}px`; s.style.lineHeight = `${h / tl}px`; s.style.transform = xoay; O.push([s, w, xoay]); e.append(s); return; }
    if (d.d === d.s) return; let c = Math.max(6, d.cao * f * .74); if (d.dong === 1) { const r = rong(d.d, c); if (r > w * 1.04) c = Math.max(c * .55, c * w * 1.04 / r); } else while (c > 5 && Math.ceil(rong(d.d, c) / (w * .96)) * c * 1.25 > h) c *= .94;
    s.textContent = d.d; s.title = d.s; Object.assign(s.style, { fontSize: `${c / tc}px`, lineHeight: d.dong === 1 ? `${h / tl}px` : '1.25', minWidth: `${w + 2}px`, height: `${h + 2}px`, background: M[i][0], color: M[i][1], transform: xoay }); if (d.dong > 1) { s.style.width = `${w + 2}px`; s.style.whiteSpace = 'normal'; } e.append(s);
  });
  // Đo bề rộng thật của từng dòng rồi mới kéo giãn cho khít khung. Đo một lượt, sửa một lượt, để trang khỏi phải tính lại nhiều lần.
  const khit = () => { const R = O.map(([s]) => parseFloat(getComputedStyle(s).width) || 1); O.forEach(([s, w, xoay], i) => { s.style.transform = `${xoay} scaleX(${w / R[i]})`; }); }; if (O.length) { khit(); if (document.fonts?.status === 'loading') document.fonts.ready.then(() => { if (O[0][0].isConnected) khit(); }); }
};
const docAnh = async () => { const t = X, m = m0(); if (t.K) return t.K; if (t.ban) return null; t.ban = true; bao('Đang đọc chữ trong ảnh'); try { const K = await api('docanh', { r: m.r, i: m.i || 0 }); CHU.set(khoa(m), K); if (X !== t || m0() !== m || !mo()) return null; t.K = K; return K; } finally { t.ban = false; if (X === t && m0() === m) bao(''); } };
/** Mở từ ô tìm: tô vàng những dòng có chữ đang tìm. Có dòng chứa nguyên cụm thì chỉ tô dòng đó. */
const khopDong = (K, q) => { const w = flat(q).split(/[^\p{L}\p{N}]+/u).filter(Boolean), t = K.dong.map(d => ` ${flat(d.s).split(/[^\p{L}\p{N}]+/u).filter(Boolean).join(' ')}`), c = t.map(s => s.includes(` ${w.join(' ')}`)); return c.includes(true) ? c : t.map(s => w.some(x => (x.length > 1 || w.length === 1) && s.includes(` ${x}`))); };
const toTim = async () => { const t = X, K = await docAnh(); if (!K || X !== t || !K.dong.length) return; t.che = 'chu'; veChu(); veThanh(); };
const chonChu = async () => { if (X.che === 'chu') { X.che = ''; veChu(); return veThanh(); } const K = await docAnh(); if (!K) return; if (!K.dong.length) return toast('Ảnh này không có chữ.'); X.che = 'chu'; veChu(); veThanh(); toast(matchMedia('(pointer:coarse)').matches ? 'Nhấn giữ vào chữ để chọn.' : 'Kéo chuột trên chữ để chọn rồi Ctrl+C.'); };
const dichAnh = async () => {
  if (X.che === 'dich') { X.che = X.K ? 'chu' : ''; veChu(); return veThanh(); } const t = X, m = m0(), K = await docAnh(); if (!K) return; if (!K.dong.length) return toast('Ảnh này không có chữ.');
  bao('Đang dịch'); try { const B = gopDoan(K), L = B.map(b => b.s), d = await dich(L, { sang: sangGi(L), conv: laTin(m.r) ? m.conv || X.conv : undefined }); if (X !== t || m0() !== m || !mo()) return; t.B = B.map((b, i) => ({ ...b, d: d[i] })); t.mau = null; if (t.B.every(b => b.d === b.s)) return toast('Chữ trong ảnh đã đúng tiếng cần dịch.'); t.che = 'dich'; veChu(); veThanh(); } finally { if (X === t) bao(''); }
};
export const AX = {
  anhtai: x => { const [r, i] = x.split('/'); return taiTep(r, i); },
  anhtoi: x => { const i = Number(x); if (X && X.ds[i] && i !== X.i) { X.i = i; ve(); } }, anhtruoc: () => buocAnh(-1), anhsau: () => buocAnh(1), anhto: () => phong(X.z * 1.5), anhnho: () => phong(X.z / 1.5), anhxoay: () => { X.q = (X.q + 1) % 4; X.x = X.y = 0; X.z = 1; dat(); }, anhchu: () => chonChu(), anhdich: () => dichAnh(),
  anhchep: async () => { await chep(X.che === 'dich' ? X.B.map(b => b.d).join('\n') : ghepDong(X.K)); toast(X.che === 'dich' ? 'Đã chép bản dịch.' : 'Đã chép hết chữ trong ảnh.'); },
};
document.addEventListener('keydown', e => { if (!D.open || D.className !== 'pic' || e.target.matches('input,textarea')) return; if (e.ctrlKey || e.metaKey) { const p = e.key.toLowerCase(); if (p === 'c' && laAnh() && !String(getSelection()).trim()) { e.preventDefault(); H.lenh('chepanh', khoa(m0())); } else if (p === 's') { e.preventDefault(); H.lenh('tai1', khoa(m0())); } return; } if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key) && e.target.tagName !== 'VIDEO') { e.preventDefault(); return lam(buocAnh)(/Left|Up/.test(e.key) ? -1 : 1); } if (mo() && ['+', '=', '-', '0'].includes(e.key) && !e.ctrlKey && !e.metaKey) { e.preventDefault(); phong(e.key === '0' ? 1 : e.key === '-' ? X.z / 1.5 : X.z * 1.5); } });
