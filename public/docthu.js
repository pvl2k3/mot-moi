/* Đọc thư. Bản gốc của thư nằm trong một khung riêng (/m/<số>) không chạy được mã nào; app chỉ đo chiều cao, thu cho vừa bề ngang và gập phần thư cũ, giống cách Gmail làm. */
import { $, H, S, acc, api, avThu, esc, ic, lam, link, nut, tm, tmf } from './chung.js';
import { soanMoi } from './thu.js';
import { anMenu } from './chuot.js';
import { tachCu } from './trichcu.js';

const MO_NHIEU = 5, NHO = .5;
const goc = s => String(s || '').replace(/^\s*((re|fwd?|tr|aw)\s*:\s*)+/i, '').trim().toLowerCase();
/** Mở cuộc thư thì chỉ bung thư mới nhất và các thư chưa đọc, thư đã đọc gập còn một dòng */
export const chonMo = (T, vach, nhay) => { const i = vach ? T.findIndex(m => m.r === vach) : -1; return new Set([...(i >= 0 ? T.slice(i).slice(-MO_NHIEU) : T.slice(-1)), ...T.filter(m => m.r === nhay)].map(m => m.r)); };
/** Phần chữ của thư, dùng khi thư chỉ có chữ hoặc không lấy được bản gốc */
const phanChu = m => { const [moi, cu] = tachCu(m.text, m.x.sub); return `<div class="pre">${link(moi, 70) || '<span class="dim">Thư này không có chữ</span>'}</div>${cu ? `<details class="tcu"><summary>Thư cũ</summary><div class="pre">${link(cu, 70)}</div></details>` : ''}`; };
/** Một thư. nhieu: cuộc này có nhiều thư, cho gập lại. gui: hộp này gửi được. */
export const than1 = (m, { nhieu, gui }) => {
  const { x } = m, minh = acc(S.c.acc).who.toLowerCase(), ai = m.self ? 'Tôi' : m.who || x.from || 'Không rõ người gửi', mo = !nhieu || S.moT.has(m.r), gio = `<time class="sm dim" title="${esc(tmf(m.ts))}">${tm(m.ts)}</time>`;
  if (!mo) return `<button class="thgon" data-a="thumo" data-v="${m.r}" aria-expanded="false">${avThu(ai, ' m')}<b>${esc(ai)}</b>${gio}<span class="dim">${x.files?.length ? ic('kep') : ''}${esc(tachCu(m.text, x.sub)[0].replace(/\s+/g, ' ').slice(0, 160) || 'Thư không có chữ')}</span></button>`;
  const ten = d => (d.toLowerCase() === minh ? 'tôi' : m.tnh?.[d] || d.split('@')[0]), toi = [...(x.to || []), ...(x.cc || [])], khacN = [...(m.self ? [] : x.to || []), ...(x.cc || [])].filter(d => ![minh, String(x.from).toLowerCase()].includes(d.toLowerCase())).length, D = l => esc(l.join(', ')), hang = (n, v) => (v ? `<dt>${n}</dt><dd>${v}</dd>` : '');
  return `<article class="bub thu1"><header>${nhieu ? `<button class="tn0" data-a="thumo" data-v="${m.r}" aria-expanded="true" aria-label="Gập thư này lại">${avThu(ai, ' m')}</button>` : avThu(ai, ' m')}<div class="grow"><div class="tn1"><b>${esc(ai)}</b>${gio}</div><button class="tn2 sm dim" data-a="thuct" aria-expanded="false" title="Xem đầy đủ người gửi, người nhận"><span>tới ${esc(toi.slice(0, 2).map(ten).join(', ') || 'người nhận ẩn')}${toi.length > 2 ? ` và ${toi.length - 2} người` : ''}</span>${ic('xuong')}</button></div>${gui ? `<span class="nt">${nut('thtl', 'traloi', 'Trả lời', m.r)}${khacN ? nut('thtca', 'traloihet', 'Trả lời tất cả', m.r, ' rong') : ''}${nut('thct', 'chuyen', 'Chuyển tiếp', m.r, ' rong')}</span>` : ''}</header>
<dl class="tn3 sm" hidden>${hang('Từ', `${m.who && m.who !== x.from ? `${esc(m.who)} ` : ''}${esc(x.from || '')}`)}${hang('Tới', D(x.to || []) || 'Người nhận ẩn')}${hang('Cc', D(x.cc || []))}${hang('Bcc', D(x.bcc || []))}${x.rt && x.rt !== x.from ? hang('Trả lời về', esc(x.rt)) : ''}${hang('Lúc', new Date(m.ts).toLocaleString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }))}</dl>${goc(x.sub) !== goc(S.c.name) ? `<strong>${esc(x.sub)}</strong>` : ''}${m.h === 0 ? phanChu(m) : `<div class="tgoc" data-r="${m.r}"></div>`}</article>`;
};

/* ---------- khung ---------- */
const toi = () => { const t = document.documentElement.dataset.theme; return t === 'dark' || (t !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches); };
const rong = d => Math.max(d.documentElement.scrollWidth, d.body.scrollWidth), DAT = (e, o) => { for (const [k, v] of Object.entries(o)) e.style.setProperty(k, v, 'important'); };
/** Thư viết cho màn hình rộng: nới các khung ghi cứng bề ngang để chữ tự xuống hàng, còn thừa nữa mới thu nhỏ cả trang */
const noi = (d, W) => {
  const B = d.body, to = e => e.offsetWidth > W + 1, lo = e => to(e) || (!/^T/.test(e.tagName) && e.getBoundingClientRect().right > W + 1); let L = [...B.querySelectorAll('table,div,p,center,td,th,ul,ol,blockquote,h1,h2,h3')].filter(lo);
  for (const e of L) DAT(e, ['TD', 'TH'].includes(e.tagName) ? { width: 'auto', 'min-width': '0' } : { width: e.tagName === 'TABLE' ? '100%' : 'auto', 'max-width': '100%', 'min-width': '0', 'box-sizing': 'border-box' });
  const hinh = nho => { for (const e of B.querySelectorAll('img')) if (nho ? e.offsetWidth > 40 : to(e)) { DAT(e, { 'max-width': '100%' }); e.dataset.mm = '1'; } }; hinh(false); if (rong(d) <= W + 1) return;
  L = [...B.querySelectorAll('table')].filter(to); for (const t of L) for (const e of t.querySelectorAll('td,th')) DAT(e, { width: 'auto', 'min-width': '0' }); hinh(true); if (rong(d) <= W + 1) return;
  for (const e of B.querySelectorAll('*')) if (e.scrollWidth > W + 1 && !to(e) && ![...e.children].some(c => c.scrollWidth > W + 1)) DAT(e, { 'overflow-wrap': 'anywhere', 'white-space': 'normal' }); if (rong(d) <= W + 1) return; // một dãy gạch nối không có chỗ xuống hàng
  for (const t of [...B.querySelectorAll('table')].filter(to)) for (const e of t.querySelectorAll('td,th,a,span')) if (e.style.whiteSpace === 'nowrap' || e.hasAttribute('nowrap')) DAT(e, { 'white-space': 'normal' });
};
/** Trên điện thoại, thư có chữ dính sát mép thì chừa lề hai bên */
const chuaLe = d => {
  const w = d.createTreeWalker(d.body, 4), r = d.createRange(); for (let n = 0; n < 250 && w.nextNode();) { if (!/\S/.test(w.currentNode.data)) continue; n++; r.selectNodeContents(w.currentNode); const b = r.getBoundingClientRect(); if (b.width > 24 && b.height > 4 && b.left > -1 && b.left < 5) { DAT(d.body, { 'padding-left': '12px', 'padding-right': '12px' }); return true; } } return false;
};
const doKhung = h => {
  const f = $('iframe', h), d = f?.contentDocument, w = $('.tkw', h); if (!d?.body || !h.isConnected) return; const W = w.clientWidth; if (!W) return; const H = d.documentElement, co = getComputedStyle(document.documentElement).getPropertyValue('--co').trim() || '1'; if ((d.body.style.zoom || '1') !== co) d.body.style.zoom = co;
  if (h.w !== W) { h.w = W; h.noi = false; } if (H.dataset.tron) H.classList.toggle('mm-toi', toi()); f.style.width = `${W}px`; let sw = rong(d); if (sw > W + 1) { noi(d, W); sw = rong(d); } if (W < 700 && sw <= W + 1 && !d.body.dataset.le && chuaLe(d)) { d.body.dataset.le = '1'; if ((sw = rong(d)) > W + 1) { noi(d, W); sw = rong(d); } }
  for (const e of d.querySelectorAll('img[data-mm="1"]')) if (e.naturalWidth > 2 && e.naturalHeight > 2) { DAT(e, { height: 'auto' }); e.dataset.mm = '2'; }
  for (const e of d.images) if (e.complete && !e.naturalWidth && !e.alt) DAT(e, { visibility: 'hidden' });
  let k = 1; if (sw > W + 1) { sw += 8; f.style.width = `${sw}px`; k = h.to ? 1 : Math.max(NHO, W / sw); } const cao = Math.ceil(Math.max(d.body.getBoundingClientRect().bottom + (parseFloat(getComputedStyle(d.body).marginBottom) || 0), d.body.offsetHeight));
  f.style.height = `${cao}px`; f.style.transform = k < 1 ? `scale(${k})` : ''; w.style.height = `${Math.ceil(cao * k)}px`; w.classList.toggle('keo', sw * k > W + 1); h.classList.remove('dang'); const n = $('.tgn:not(.tgp)', h), nho = sw > W * 1.15, cu = !!d.querySelector('.mm-cu'), hien = H.classList.contains('mm-hien');
  const s = `${cu ? `<button class="chd" data-a="thucu" aria-expanded="${hien}" title="${hien ? 'Ẩn thư cũ' : 'Xem thư cũ'}">${hien ? 'Ẩn thư cũ' : ic('cham')}</button>` : ''}`; if (h.s !== s) { h.s = s; n.innerHTML = s; n.hidden = !s; }
  const p = $('.tgp', h), s1 = nho ? `<button class="chd" data-a="thuto" aria-pressed="${!!h.to}">${h.to ? 'Thu vừa màn hình' : 'Phóng to'}</button>` : ''; if (p && h.s1 !== s1) { h.s1 = s1; p.innerHTML = s1; p.hidden = !s1; } /* đứng trên thư: nằm cuối thì phải cuộn hết thư mới thấy */ S.neoThu?.();
};
const boKhung = (h, m, loi) => { h.classList.remove('dang'); h.innerHTML = `${loi ? `<p class="sm dim tdg">${esc(loi)} <button class="lk" data-a="thulaig">Thử lại</button></p>` : ''}${phanChu(m)}`; S.neoThu?.(); };
/* App Android 1.0.0 không mở được liên kết từ trong khung bị khoá, nên trang mở giúp: app chặn lại rồi giao cho trình duyệt của máy. Bản sau 1.0.0 tự mở được. */
const VO1 = !!window.MotMoiMay && /\bMotMoi\/1\.0\.0\b/.test(navigator.userAgent);
/** Người nhận ghi trong liên kết mailto. Dấu % sai thì giữ nguyên chữ. */
export const dcMail = h => { let s = h.slice(7).split('?')[0]; try { s = decodeURIComponent(s); } catch { /* giữ nguyên */ } return s.split(',').map(x => ({ ten: '', dc: x.trim() })).filter(x => x.dc); };
/** Safari không cho trang ngoài nghe cú bấm trong khung bị khoá. Ở đó địa chỉ mail trong thư được đổi thành liên kết về chính trang này (#thumoi-…), app.js thấy thì mở khung soạn. Liên kết khác vẫn giữ target="_blank" do máy chủ đặt. */
const doiMt = d => { for (const a of d.querySelectorAll('a[href^="mailto:" i],area[href^="mailto:" i]')) { const u = a.getAttribute('href'); a.title ||= dcMail(u).map(x => x.dc).join(', '); a.setAttribute('href', `/#thumoi-${encodeURIComponent(u)}`); a.target = '_top'; } };
const napKhung = (h, m) => {
  h.s1 = h.s = ''; h.innerHTML = '<div class="tgn tgp" hidden></div><div class="tkw"><iframe title="Nội dung thư" sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-top-navigation-by-user-activation" scrolling="no"></iframe></div><div class="tgn" hidden></div>'; h.classList.add('dang'); const f = $('iframe', h); let lan = 0, xong = false, nghe = null, diec = true;
  const nhin = () => {
    if (!f.isConnected) return; let d = null; try { d = f.contentDocument; } catch { /* trang báo lỗi của trình duyệt */ } const co = d?.body && /\/m\/\d+$/.test(d.URL);
    if (co && d.contentType !== 'text/html' || xong && !co) return boKhung(h, m, 'Chưa mở được bản gốc của thư, tạm hiện phần chữ.');
    if (co && nghe !== d) { nghe = d; d.addEventListener('click', e => { const a = e.target.closest?.('a[href],area[href]'); if (!a) return; if (!/^mailto:/i.test(a.getAttribute('href'))) { if (VO1 && a.origin !== location.origin) { e.preventDefault(); location.href = a.href; } return; } e.preventDefault(); const toi = dcMail(a.getAttribute('href')); if (toi.length) lam(soanMoi)(toi); }); d.addEventListener('contextmenu', e => { const k = f.getBoundingClientRect(), t = k.width / (f.offsetWidth || 1); if (e.pointerType !== 'touch' && H.phaiThu?.(e, d, m.r, k.left + e.clientX * t, k.top + e.clientY * t)) e.preventDefault(); }); d.addEventListener('pointerdown', e => { if (e.button === 0) anMenu(); }); d.addEventListener('wheel', () => anMenu(), { passive: true }); d.addEventListener('keydown', e => { if (e.key === 'Escape') anMenu(); }); d.addEventListener('mmthu', () => { diec = false; }); d.dispatchEvent(new Event('mmthu')); }
    if (co) { if (diec) doiMt(d); doKhung(h); } lan++; if (!xong) setTimeout(nhin, lan < 20 ? 120 : 500);
  };
  f.addEventListener('load', () => { try { if (f.contentDocument?.URL === 'about:blank') return; } catch { /* trang lỗi */ } xong = true; nhin(); for (const t of [150, 600, 2000]) setTimeout(() => f.isConnected && nghe && doKhung(h), t); }); f.src = `/m/${m.r}`; setTimeout(nhin, 60); rongDoi.observe(h);
};
/** Bản gốc hiện trong khung soạn khi chuyển tiếp: chỉ để xem, không bấm được gì bên trong */
export const khungXem = (h, u) => { h.innerHTML = '<div class="tgn tgp" hidden></div><div class="tkw"><iframe title="Thư được chuyển tiếp" sandbox="allow-same-origin" scrolling="no" tabindex="-1"></iframe></div><div class="tgn" hidden></div>'; h.classList.add('dang'); const f = $('iframe', h); let lan = 0, xong = false; const nhin = () => { if (xong || !f.isConnected) return; if (f.contentDocument?.URL.endsWith(u)) doKhung(h); setTimeout(nhin, ++lan < 20 ? 120 : 500); }; /* hình trên mạng tải chậm thì chữ và bảng vẫn hiện trước */ f.addEventListener('load', () => { xong = true; for (const t of [0, 150, 600, 2000]) setTimeout(() => f.isConnected && doKhung(h), t); }); f.src = u; setTimeout(nhin, 60); rongDoi.observe(h); };
const rongDoi = new ResizeObserver(L => { for (const { target: h } of L) { const w = $('.tkw', h); if (h.w && w && h.w !== w.clientWidth) doKhung(h); } });
/** Gắn khung cho các thư vừa vẽ ra. Thư chưa có bản gốc trong kho thì máy chủ đi lấy từ hộp thư, mất một hai giây. */
export const ganKhung = () => { for (const h of document.querySelectorAll('.ms .tgoc')) {
  if (h.r) continue; h.r = Number(h.dataset.r); const m = S.tin.find(m => m.r === h.r); if (!m) continue; if (m.h === 1) { napKhung(h, m); continue; }
  h.innerHTML = '<p class="sm dim tdg">Đang lấy bản gốc của thư</p>'; api(`thugoc?r=${m.r}`).then(k => { m.h = k.h; if (h.isConnected) k.h ? napKhung(h, m) : boKhung(h, m); }, e => h.isConnected && boKhung(h, m, e.message));
} };
const doiMau = () => { for (const h of document.querySelectorAll('.ms .tgoc,#soanthu .tgoc')) if (h.w) doKhung(h); };
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', doiMau); new MutationObserver(doiMau).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
const trong = b => b.closest('.tgoc');
export const ADOC = ve => ({
  thumo: r => { r = Number(r); if (!S.moT.delete(r)) S.moT.add(r); ve(); },
  thuct: (_, b) => { const d = $('.tn3', b.closest('article')); d.hidden = !d.hidden; b.setAttribute('aria-expanded', String(!d.hidden)); },
  thucu: (_, b) => { const h = trong(b); $('iframe', h).contentDocument.documentElement.classList.toggle('mm-hien'); doKhung(h); },
  thuto: (_, b) => { const h = trong(b); h.to = !h.to; doKhung(h); },
  thulaig: (_, b) => { const h = trong(b); h.r = 0; ganKhung(); },
});
