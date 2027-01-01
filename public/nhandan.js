/* Nhãn dán và ảnh động: dải gợi ý hiện trên ô soạn khi gõ đúng từ khoá, bảng chọn bên nút nhãn dán, hình chạy động trong khung chat.
   Nhãn dán Zalo là { id, cate, type }. Nhãn dán Telegram là { tg: số tệp, e: hình cảm xúc đi kèm }. */
import { $, S, ST, acc, api, esc, ic, lam } from './chung.js';
import { anMenu, bang } from './chuot.js';
import { day, duocGui, xoaChu } from './chat.js';
import { napGan } from './soanthem.js';

/* ---------- hình ---------- */
/** Hình động đã tải xong trong lần mở trang này, vẽ lại tin thì hiện luôn, khỏi nháy từ hình đứng sang hình động */
const DA = new Set(), it = matchMedia('(prefers-reduced-motion:reduce)');
const anh = (tinh, dong, chu = '') => `<img class="dan" src="${dong && DA.has(dong) ? dong : tinh}"${dong && !DA.has(dong) && !it.matches ? ` data-d="${dong}"` : ''} width="130" height="130" loading="lazy" decoding="async" alt="Nhãn dán${chu ? ` ${esc(chu)}` : ''}"${chu ? ` data-e="${esc(chu)}"` : ''}>`;
/** Nhãn dán trong một tin. Trả chữ trống khi tin không có hình nào để vẽ. */
export const danTin = m => {
  const x = m.x, tg = S.c.tg || m.conv?.[0] === 't', h = x.sid ? anh(`/s/${Number(x.sid)}`, `/s/${Number(x.sid)}/d`) : tg ? anh(`/n/r${Number(m.r)}`, x.dk || !x.dn ? `/n/r${Number(m.r)}/d` : '', m.text) : x.me ? anh(`/f/${Number(m.r)}`, '') : ''; if (!h) return '';
  return (x.sid && x.cat > 0) || tg ? `<button type="button" class="nd" data-a="xembo" data-v="${Number(m.r)}" aria-label="Xem bộ nhãn dán này">${h}</button>` : h;
};
/** Nhãn dán đang chờ gửi */
export const danCho = d => (d.tg ? anh(`/n/${esc(String(d.tg))}`, d.d ? `/n/${esc(String(d.tg))}/d` : '', d.e) : anh(`/s/${Number(d.id)}`, `/s/${Number(d.id)}/d`));
/** Hình đứng yên lên trước cho nhanh, hình động tải xong thì thay vào đúng chỗ */
const choDong = x => { const d = x.dataset.d; if (!d) return; delete x.dataset.d; const t = new Image(); t.onload = () => { DA.add(d); if (x.isConnected) x.src = d; }; t.src = d; };
document.addEventListener('load', e => { const x = e.target; if (x.tagName === 'IMG' && x.dataset.d && x.classList.contains('dan')) choDong(x); }, true);
/** Không có hình thì hiện hình cảm xúc đi kèm nhãn dán, không có nữa thì ghi chữ */
export const danHong = x => { const c = document.createElement('div'), e = x.dataset.e; c.className = e ? 'to' : 'bub dim'; c.textContent = e || 'Nhãn dán'; (x.closest('.nd') || x).replaceWith(c); };
// Trong bảng và dải gợi ý, rê chuột vào mới chạy động, để máy chủ khỏi phải đổi dạng cả bảng một lúc
document.addEventListener('pointerover', e => { if (e.pointerType !== 'mouse' || it.matches) return; const b = e.target.closest?.('.dsd [data-d]'), x = b && $('img', b); if (!x || b.dataset.r1) return; b.dataset.r1 = 1; const t = new Image(), cu = x.src; t.onload = () => { DA.add(b.dataset.d); if (b.matches(':hover')) x.src = t.src; else delete b.dataset.r1; }; t.src = b.dataset.d; b.addEventListener('pointerleave', () => { x.src = cu; delete b.dataset.r1; }, { once: true }); });

const nutZ = s => `<button type="button" data-a="guidan" data-v="${s.id} ${s.cate} ${s.type}" data-d="/s/${s.id}/d" aria-label="Gửi nhãn dán"><img src="/s/${s.id}" width="78" height="78" loading="lazy" decoding="async" alt=""></button>`;
const nutT = s => `<button type="button" data-a="guidantg" data-v="${esc(s.id)} ${s.d ? 1 : 0} ${esc(s.e || '')}"${s.d ? ` data-d="/n/${esc(s.id)}/d"` : ''} aria-label="Gửi nhãn dán Telegram ${esc(s.e || '')}"><img src="/n/${esc(s.id)}" width="78" height="78" loading="lazy" decoding="async" alt=""></button>`;
const doc = k => { try { return JSON.parse(localStorage[k] || '[]'); } catch { return []; } }, nhoGan = (k, d, giong) => { localStorage[k] = JSON.stringify([d, ...doc(k).filter(s => !giong(s))].slice(0, 24)); };

/* ---------- gợi ý khi gõ ---------- */
let TU = null, G = null, seq = 0, henG = 0, tat = '';
const napTu = () => (TU ??= api('dan/tu').then(r => ({ max: r.max, co: new Set(r.tu) })).catch(() => { TU = null; return null; }));
const khongDau = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
const HINH1 = /^(?:\p{Extended_Pictographic}|\p{Regional_Indicator}{2})(?:\p{Emoji_Modifier}|\ufe0f|\u200d\p{Extended_Pictographic})*$/u;
/** Từ khoá ở cuối câu đang gõ, đúng cách Zalo gốc dò: cả câu trước, rồi bỏ dần từng tiếng ở đầu. Câu dài hơn từ khoá dài nhất thì thôi. */
const khop = (t, k) => { if (!t || t[0] === '#' || t.includes('\n')) return ''; const w = t.normalize('NFC').trim().toLowerCase().split(/\s+/); if (!w[0] || w.length > k.max) return ''; for (; w.length; w.shift()) { const c = w.join(' '); if (k.co.has(c)) return c; const d = khongDau(c); if (k.co.has(d)) return d; } return ''; };
const O = () => $('#dangoi'), noiGoi = () => !!S.c && S.c.type !== 2 && !S.c.ms && duocGui() && ST.set.goidan !== false, coTg = () => ST.accs.some(a => a.kind === 'tele' && a.tt?.st === 'ok'), coZ = () => ST.accs.some(a => a.kind === 'zalo' && a.tt?.st === 'ok');
export const anGoiDan = () => { clearTimeout(henG); seq++; if (G) clearTimeout(G.t); G = null; const e = O(); if (e) { e.hidden = true; e.innerHTML = ''; } };
const veGoi = () => {
  const e = O(); if (!G || !e) return; const z = G.z.map(nutZ), t = G.t2.map(nutT), l = (S.c.tg ? [t, z] : [z, t]).filter(l => l.length); if (!l.length) { e.hidden = true; e.innerHTML = ''; return; }
  const cu = $('.dsd', e)?.scrollLeft || 0; e.innerHTML = `<div class="dsd" role="group" aria-label="Nhãn dán hợp với ${esc(G.q)}">${l.map(x => x.join('')).join('<i aria-hidden="true"></i>')}<button type="button" class="them" data-a="danthem" aria-label="Xem thêm nhãn dán">${ic('dan')}<small>Xem thêm</small></button></div><button type="button" class="ib" data-a="danthoi" aria-label="Đóng gợi ý" title="Đóng">${ic('x')}</button>`; e.hidden = false; $('.dsd', e).scrollLeft = cu; chonO();
};
/** Ô đang chọn bằng phím mũi tên */
const chonO = () => { const L = [...(O()?.querySelectorAll('.dsd button') || [])]; if (!G || G.i < 0) return L.forEach(b => b.removeAttribute('aria-current')); G.i = Math.min(G.i, L.length - 1); L.forEach((b, i) => (i === G.i ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'))); L[G.i]?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); };
/** Gọi sau mỗi lần gõ. ban: đang mở bảng nhắc tên hay tin nhanh thì nhường chỗ. */
export const goiDan = async (n, ban) => {
  clearTimeout(henG); const s = ++seq, x = $('#draft'); if (!x || !noiGoi() || ban || n.sua || n.trich || n.tep.length) return anGoiDan(); const t = x.value, id = S.conv, h = t.trim(); if (!h) { if (G?.giu) return; tat = ''; return anGoiDan(); }
  const k = await napTu(); if (s !== seq || id !== S.conv) return; const hinh = HINH1.test(h) ? h : '', q = hinh || (k ? khop(t, k) : ''); if (!q) { tat = ''; return anGoiDan(); } if (q === tat) return; if (G?.q === q && !G.giu) return; tat = '';
  // Đợi ngừng gõ một chút rồi mới hỏi, gõ tiếp thì bỏ
  henG = setTimeout(async () => {
    if (s !== seq) return; if (G) clearTimeout(G.t); const g = { q, z: [], t2: [], i: -1, id }, con = () => G === g && S.conv === id, qs = encodeURIComponent(q), a = encodeURIComponent(S.c.acc); G = g;
    const z = hinh || !coZ() ? null : api(`dan/goiy?acc=${a}&q=${qs}`).then(r => { if (con()) { g.z = r.ds.slice(0, 9); veGoi(); } }), tg = coTg() ? api(`dan/tg/tim?${S.c.tg ? `acc=${a}&` : ''}q=${qs}&goi=1`).then(r => { if (con()) { g.t2 = r.ds.slice(0, 9); veGoi(); } }) : null;
    await Promise.allSettled([z, tg]); if (con()) veGoi();
  }, 220);
};
/** Vừa gửi chữ xong: dải gợi ý nán lại mấy giây, như Zalo, để gửi kèm nhãn dán */
export const giuGoi = () => { if (!G || O()?.hidden !== false) return anGoiDan(); clearTimeout(henG); seq++; G.giu = true; G.i = -1; clearTimeout(G.t); G.t = setTimeout(() => { if (G?.giu) anGoiDan(); }, 6000); chonO(); };
/** Phím trong lúc dải gợi ý mở, trả true nếu đã dùng phím này. Mũi tên lên để vào dải, không vào thì Enter vẫn gửi chữ như thường. */
export const phimDan = e => {
  if (!G || O()?.hidden !== false || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return false; const n = O().querySelectorAll('.dsd button').length;
  if (e.key === 'Escape') { if (G.i >= 0) { G.i = -1; chonO(); } else { tat = G.q; anGoiDan(); } return true; } if (G.i < 0) { if (e.key !== 'ArrowUp' || !e.target.value) return false; G.i = 0; chonO(); return true; }
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { G.i = (G.i + (e.key === 'ArrowRight' ? 1 : n - 1)) % n; chonO(); return true; } if (e.key === 'ArrowDown') { G.i = -1; chonO(); return true; } if (e.key === 'Enter') { O().querySelectorAll('.dsd button')[G.i]?.click(); return true; } G.i = -1; chonO(); return false;
};
// Bấm vào dải thì ô soạn không mất con trỏ, bàn phím điện thoại không bị thu lại
document.addEventListener('mousedown', e => { if (e.target.closest?.('#dangoi')) e.preventDefault(); });

// Hàng ngang dài hơn khung thì lăn chuột là trôi ngang, khỏi phải tìm thanh cuộn
document.addEventListener('wheel', e => { const x = e.target.closest?.('#dangoi .dsd,#menu.dans .scroll'); if (!x || e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY) || x.scrollWidth <= x.clientWidth) return; e.preventDefault(); x.scrollLeft += e.deltaMode ? e.deltaY * 32 : e.deltaY; }, { passive: false });

/* ---------- bảng chọn ---------- */
const CHU = ['Xin chào', 'Cảm ơn', 'OK', 'Đã nhận', 'Vui', 'Yêu', 'Buồn', 'Giận', 'Mệt', 'Chúc mừng', 'Ngủ ngon', 'Đi làm'];
const B = { k: 'dan', s: 0, bo: '' }, nhoZ = {}, GI = { q: '', tu: 0, ds: new Map(), s: 0 }; let L2 = null, danT = 0;
/** Bộ của Zalo theo từng tài khoản: { luc, p: [bộ], cam: số các bộ tài khoản này chắc chắn không dùng được }. Trang mở cả ngày nên lâu lâu hỏi lại. */
const boZ = {}, layBoZ = () => { const a = S.c.acc, c = boZ[a]; if (c && Date.now() - c.luc < 6e5) return c.p; const m = boZ[a] = { luc: Date.now(), cam: c?.cam || new Set() }; return m.p = api(`dan/bo?acc=${a}`).then(r => { m.cam = new Set(r.cam); if (!r.ds.length) m.luc = 0; return r.ds; }, () => { m.luc = 0; return []; }); }, ganZ = () => doc('mm.dan').filter(s => !boZ[S.c.acc]?.cam.has(s.cate));
const TAB = () => [coZ() && ['dan', 'Zalo'], ['tg', 'Telegram'], acc(S.c.acc).gif && ['gif', 'Ảnh động']].filter(Boolean), khoaTab = () => `mm.dang${S.c.tg ? '.t' : S.c.ms ? '.m' : S.c.wx ? '.w' : ''}`;
/** Bên kia nhận được gì, nói trước cho rõ */
const ghiChu = k => (k === 'dan' ? S.c.tg ? 'Sang Telegram vẫn là nhãn dán, loại động vẫn chạy động.' : S.c.ms ? 'Messenger nhận được dạng ảnh, loại động thì thành ảnh động.' : S.c.wx ? 'Sang WeChat thì đi dưới dạng nhãn dán tự thêm, loại động thì thành ảnh động.' : '' : k === 'tg' ? S.c.tg ? '' : S.c.wx ? 'Sang WeChat thì đi dưới dạng nhãn dán tự thêm, loại động thì thành ảnh động.' : `${S.c.ms ? 'Messenger' : 'Zalo'} không có nhãn dán của Telegram nên người nhận thấy dạng ảnh, loại động thì thành ảnh động.` : '');
const khungBang = k => { const T = TAB(), c = ghiChu(k); return `${T.length > 1 ? `<div class="hai" role="tablist">${T.map(([v, t]) => `<button role="tab" data-a="danhai" data-v="${v}" aria-selected="${v === k}">${t}</button>`).join('')}</div>` : ''}${k === 'gif' ? `<div class="find">${ic('tim')}<input id="gifq" type="search" autocomplete="off" aria-label="Tìm ảnh động" placeholder="Tìm ảnh động, gõ tiếng Việt được"></div><div id="gifds"></div>` : `<div class="find">${ic('tim')}<input id="danq" type="search" autocomplete="off" aria-label="Tìm nhãn dán" placeholder="${k === 'tg' ? 'Tìm theo chữ hoặc biểu cảm' : 'Tìm nhãn dán'}"></div><div class="scroll">${CHU.map(t => `<button class="b chd" data-a="danloai" data-v="${t}">${t}</button>`).join('')}</div><div id="dands" class="dsd"></div><div id="danbo" class="scroll" aria-label="Các bộ nhãn dán"></div>${c ? `<p class="sm dim gc">${c}</p>` : ''}`}`; };
const moBang = k => { const e = $('[data-a=bangdan]'); if (!e) return; const r = e.getBoundingClientRect(); B.k = k; B.bo = ''; B.s++; bang(khungBang(k), r.left, r.top, `dans${k === 'tg' ? ' dtg' : ''}`, true); };
const ve1 = (h, ten = '') => { const e = $('#dands'); if (e) { e.innerHTML = (ten ? `<h3 class="sm dim">${esc(ten)}</h3>` : '') + h; e.scrollTop = 0; } }, cho = () => ve1('<p class="dim">Đang tìm</p>'), het = '<p class="dim">Không có nhãn dán nào khớp.</p>';
const dauChu = q => document.querySelectorAll('#menu .chd').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === q)), dauBo = v => { B.bo = v; document.querySelectorAll('#danbo button').forEach(b => { const c = b.dataset.v === v; b.setAttribute('aria-pressed', c); if (c) b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }); };
/** Chạy một việc lấy nhãn dán rồi vẽ. Bấm sang chỗ khác trong lúc chờ thì bỏ kết quả cũ. */
const lay = async (f, ten = '', ve = B.k === 'tg' ? nutT : nutZ) => { const s = ++B.s, hen = setTimeout(() => { if (s === B.s) cho(); }, 180); try { const l = await f(); if (s === B.s && $('#dands')) ve1(l.length ? l.map(ve).join('') : het, ten); } catch (e) { if (s === B.s) ve1(`<p class="warn">${esc(e.message)}</p>`); } finally { clearTimeout(hen); } };
const theoBo = (v, ten, h) => `<button type="button" data-a="danbo" data-v="${esc(v)}" aria-pressed="${v === B.bo}" aria-label="${esc(ten)}" title="${esc(ten)}">${h}</button>`, hinhBo = u => `<img src="${u}" width="36" height="36" loading="lazy" decoding="async" alt="">`;
const chuyenZ = q => { const k = `${S.c.acc} ${q}`; nhoZ[k] ??= api(`dan?acc=${S.c.acc}&q=${encodeURIComponent(q)}`).then(r => r.ds, e => { delete nhoZ[k]; throw e; }); return nhoZ[k]; };
const moZ = async (q = '') => {
  moBang('dan'); napGan(); let g = ganZ(); const s = B.s; $('#danq').value = q; if (q) timDan(q); else if (g.length) { B.bo = 'gan'; ve1(g.map(nutZ).join(''), 'Vừa dùng'); } else { dauChu(CHU[0]); lay(() => chuyenZ(CHU[0])); }
  const l = await layBoZ(), e = $('#danbo'); if (B.k !== 'dan' || !e || s > B.s) return; const n = g.length; g = ganZ(); if (B.bo === 'gan' && g.length !== n) moBo(g.length ? 'gan' : ''); e.innerHTML = (g.length ? theoBo('gan', 'Vừa dùng', ic('gio')) : '') + l.map(b => theoBo(String(b.id), b.ten || 'Bộ nhãn dán', hinhBo(`/n/z${b.id}`))).join(''); dauBo(B.bo);
};
const moT = async (q = '') => {
  moBang('tg'); $('#danq').value = q; const a = S.c.tg ? S.c.acc : '', s = B.s; if (!coTg()) { ve1('<p class="dim">Cần một tài khoản Telegram đang nối thì mới lấy được nhãn dán của Telegram. Vào Cài đặt, mục Tài khoản để đăng nhập.</p>'); return; }
  if (q) timDan(q); else cho(); if (!L2 || L2.a !== a || Date.now() - L2.luc > 3e5) try { L2 = { a, luc: Date.now(), ...await api(`dan/tg?acc=${a}`) }; } catch (e) { if (!q && s === B.s) ve1(`<p class="warn">${esc(e.message)}</p>`); return; }
  const e = $('#danbo'); if (B.k !== 'tg' || !e) return; const u = b => hinhBo(`/n/b${esc(b.id)}${a ? `?acc=${a}` : ''}`); e.innerHTML = (L2.gan.length ? theoBo('gan', 'Hay dùng', ic('gio')) : '') + L2.bo.map(b => theoBo(b.id, b.ten, u(b))).join('') + (L2.hot.length ? `${L2.bo.length || L2.gan.length ? '<i aria-hidden="true"></i>' : ''}<small class="dim">Thịnh hành</small>${L2.hot.map(b => theoBo(b.id, b.ten, u(b))).join('')}` : '');
  if (!q && s === B.s) moBo(L2.gan.length ? 'gan' : L2.bo[0]?.id || L2.hot[0]?.id || '');
};
const moBo = v => {
  $('#danq').value = ''; dauChu(null); dauBo(v); if (B.k === 'dan') { if (v === 'gan') { B.s++; return ve1(ganZ().map(nutZ).join(''), 'Vừa dùng'); } if (!v) { dauChu(CHU[0]); return lay(() => chuyenZ(CHU[0])); } return layBoZ().then(l => lay(async () => (await api(`dan/bo1?so=${v}&acc=${S.c.acc}`)).ds, l.find(b => String(b.id) === v)?.ten)); }
  if (v === 'gan') { B.s++; return ve1(L2.gan.map(nutT).join(''), 'Hay dùng'); } if (!v) { B.s++; return ve1('<p class="dim">Tài khoản này chưa có bộ nhãn dán nào. Gõ vào ô tìm ở trên.</p>'); } return lay(async () => (await api(`dan/tg/bo?acc=${L2.a}&so=${encodeURIComponent(v)}`)).ds, [...L2.bo, ...L2.hot].find(b => b.id === v)?.ten);
};
const timDan = q => { dauChu(q); if (!q) return moBo(B.k === 'dan' ? ganZ().length ? 'gan' : '' : L2?.gan.length ? 'gan' : L2?.bo[0]?.id || L2?.hot[0]?.id || ''); dauBo(''); return lay(async () => (B.k === 'tg' ? (await api(`dan/tg/tim?${S.c.tg ? `acc=${S.c.acc}&` : ''}q=${encodeURIComponent(q)}`)).ds : chuyenZ(q))); };

/* ---------- ảnh động ---------- */
const veGif = l => l.map(g => `<button data-a="guigif" data-v="${esc(g.id)}" aria-label="Gửi ảnh động"><img src="/g/${esc(g.id)}"${g.w && g.h ? ` width="${g.w}" height="${g.h}"` : ''} loading="lazy" decoding="async" alt=""></button>`).join('');
const timGif = async (q, them = false) => {
  const s = ++GI.s, e = $('#gifds'); if (!e) return; if (!them) { Object.assign(GI, { q, tu: 0 }); e.innerHTML = '<p class="dim">Đang tìm</p>'; } $('[data-a=gifthem]', e)?.setAttribute('disabled', '');
  let r; try { r = await api(`gif?acc=${S.c.acc}&q=${encodeURIComponent(q)}&tu=${GI.tu}`); } catch (x) { if (s === GI.s && e.isConnected) { if (them) $('[data-a=gifthem]', e)?.removeAttribute('disabled'); else e.innerHTML = `<p class="warn">${esc(x.message)}</p>`; } if (them) throw x; return; }
  if (s !== GI.s || !e.isConnected) return; for (const g of [...r.gan, ...r.ds]) GI.ds.set(g.id, g); GI.tu += r.ds.length; const nut2 = r.con && r.ds.length ? '<button class="b w" data-a="gifthem">Xem thêm</button>' : '';
  if (!them) e.innerHTML = `${r.gan.length ? `<h3 class="sm dim">Vừa gửi</h3><div class="gifs">${veGif(r.gan)}</div><h3 class="sm dim">Đang được dùng nhiều</h3>` : ''}${r.ds.length ? `<div class="gifs" id="gifl">${veGif(r.ds)}</div>` : '<p class="dim">Không có ảnh động nào khớp.</p>'}${nut2}`; else { $('[data-a=gifthem]', e)?.remove(); $('#gifl').insertAdjacentHTML('beforeend', veGif(r.ds)); e.insertAdjacentHTML('beforeend', nut2); }
};
document.addEventListener('input', e => { const x = e.target; if (x.id !== 'danq' && x.id !== 'gifq') return; clearTimeout(danT); danT = setTimeout(() => lam(x.id === 'danq' ? timDan : timGif)(x.value.trim()), 350); });

/* ---------- việc ---------- */
const moTab = (k, q) => (k === 'gif' ? (moBang('gif'), timGif('')) : k === 'tg' ? moT(q) : moZ(q));
/** Gửi từ dải gợi ý thì xoá luôn chữ vừa gõ, vì nhãn dán thay cho chữ đó, như Zalo. Gửi từ bảng thì chữ đang gõ dở còn nguyên. */
const gui = (b, d, hien) => { const goi = !!b?.closest?.('#dangoi'); if (goi && !G?.giu) xoaChu(); anGoiDan(); anMenu(); return day({ dan: d, hien: { dan: hien } }); };
export const AND = {
  bangdan: () => { anGoiDan(); const T = TAB().map(t => t[0]), k = localStorage[khoaTab()] || (S.c.tg ? 'tg' : 'dan'); return moTab(T.includes(k) ? k : T[0]); },
  danhai: k => { localStorage[khoaTab()] = k; return moTab(k); }, danloai: q => { $('#danq').value = ''; return timDan(q); }, danbo: v => moBo(v), gifthem: () => timGif(GI.q, true),
  guigif: x => { const g = GI.ds.get(x); if (!g) return; anMenu(); return day({ gif: x, hien: { gif: g } }); },
  guidan: (x, b) => { const [id, cate, type] = x.split(' ').map(Number), d = { id, cate, type }; nhoGan('mm.dan', d, s => s.id === id); return gui(b, d, d); },
  guidantg: (x, b) => { const [tg, dg, e] = x.split(' '), d = { tg, e: e || undefined }; if (L2) L2.luc = 0; return gui(b, d, { ...d, d: dg === '1' ? 1 : undefined }); },
  danthoi: () => { tat = G?.q || ''; anGoiDan(); }, danthem: () => { const q = G?.q || '', k = S.c.tg || !coZ() || HINH1.test(q) ? 'tg' : 'dan'; anGoiDan(); return moTab(k, q); },
  /** Bấm vào nhãn dán trong tin thì mở cả bộ chứa nó để gửi lại cái khác */
  xembo: async r => { if (!$('[data-a=bangdan]')) return; const b = await api(`dan/cua?r=${r}`); if (b.k === 'tg' && !(L2 && L2.a === (S.c.tg ? S.c.acc : ''))) L2 = null; moTab(b.k, '').catch(() => {}); const s = ++B.s; dauBo(b.so); if (s === B.s) ve1(b.ds.map(b.k === 'tg' ? nutT : nutZ).join(''), b.ten || 'Cả bộ'); },
};
/** Đổi tài khoản, đăng xuất thì quên hết */
export const xoaDan = () => { TU = L2 = null; for (const o of [nhoZ, boZ]) for (const k in o) delete o[k]; anGoiDan(); };
