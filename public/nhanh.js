/* Làm cho nhanh: Ctrl+K, tin nhắn nhanh gõ bằng dấu /, chọn nhiều tin, ghi âm. */
import { $, D, H, S, ST, acc, api, av, chep, dlg, esc, flat, ic, lam, moTin, nut, srcl, toast } from './chung.js';
import { anMenu, duocGui } from './chat.js';
import { laSdt } from './nguoi.js';
import { zaloDung } from './nhom.js';
import { banKhi } from './banmoi.js';

const loi = '<p class="warn" role="alert" hidden></p>';

/* ---------- Ctrl+K ---------- */
let K = null, kSeq = 0;
const LENH = () => [['Hôm nay', 'nay', 'go', 'homnay'], ['Hộp thư', 'thu', 'go', 'hopthu'], ['Danh bạ', 'dba', 'go', 'danhba'], ['Việc cần làm', 'viec', 'go', 'viec'], ['Nhắc hẹn', 'gio', 'nhachen', ''], ['Kho ảnh, tệp, link', 'kho', 'go', 'kho'], ['Trợ lý', 'hoi', 'go', 'troly'], ['Cài đặt', 'cai', 'go', 'caidat'], ['Tin nhắn nhanh', 'tia', 'qlmau', ''], ['Nhãn phân loại', 'the', 'qlthe', ''], ...(zaloDung() ? [['Tạo nhóm', 'nguoi', 'taonhom', ''], ['Tìm người bằng số điện thoại', 'tim', 'themban', ''], ['Lời mời kết bạn', 'an', 'loimoi', '']] : [])];
export const moK = () => { anMenu(); K = { i: 0, L: [] }; dlg('Đi tới nhanh', `<div class="find">${ic('tim')}<input id="kq" type="search" autocomplete="off" role="combobox" aria-expanded="true" aria-controls="kds" aria-label="Tìm người, nhóm hoặc chức năng" placeholder="Tìm người, nhóm hoặc chức năng"></div><div id="kds" role="listbox"></div><p class="sm dim">Phím mũi tên để chọn, Enter để mở.</p>`, 'kk'); $('#kq').focus(); return timK(''); };
const timK = async q => { const s = ++kSeq, k = flat(q.trim()), l = (await api(`convs?${k ? `q=${encodeURIComponent(q)}` : 'tab=all'}`)).convs.slice(0, k ? 12 : 8); if (s !== kSeq || !$('#kds')) return; K.L = [...l.map(c => ({ c })), ...LENH().filter(x => !k || flat(x[0]).includes(k)).map(x => ({ x }))]; if (k && K.L.length < 14) K.L.push({ x: [`Hỏi trợ lý: ${q.trim()}`, 'sao', 'hoi', q.trim()] }, { x: [`Tìm trong tin nhắn, tệp: ${q.trim()}`, 'tim', 'timtatca', q.trim()] }); if (laSdt(q) && zaloDung()) K.L.unshift({ x: [`Tìm số ${laSdt(q)} trên Zalo`, 'nguoi', 'timtatca', q.trim()] }); K.i = 0; veK(); };
const veK = () => { const e = $('#kds'); if (!e) return; e.innerHTML = K.L.map((o, i) => `<button role="option" aria-selected="${i === K.i}" data-a="kmo" data-v="${i}">${o.c ? `${av(o.c, ' m')}<span class="grow">${esc(o.c.name)}</span><span class="sm dim row">${srcl(o.c.acc)}</span>` : `<span class="kic">${ic(o.x[1])}</span><span class="grow">${esc(o.x[0])}</span>`}</button>`).join(''); $('[aria-selected=true]', e)?.scrollIntoView({ block: 'nearest' }); };

/* ---------- tin nhắn nhanh ---------- */
let MAU = null, G = null; const napMau = async () => { MAU ??= (await api('mau')).ds; return MAU; };
export const xoaNhanh = () => { MAU = null; CN.clear(); K = null; };
/** Điền chỗ trống trong mẫu: {ten} là người đang nhắn, {ngay} {gio} là lúc này */
const dien = s => { const n = new Date(), p = x => String(x).padStart(2, '0'); return s.replace(/\{(ten|tên|ngay|ngày|gio|giờ)\}/gi, (a, k) => ({ ten: S.c?.name || '', ngay: `${p(n.getDate())}/${p(n.getMonth() + 1)}/${n.getFullYear()}`, gio: `${p(n.getHours())}:${p(n.getMinutes())}` }[flat(k)])); };
/** Đang gõ "/tắt" ở đầu tin hoặc sau khoảng trắng thì gợi ý. Trả true khi bảng gợi ý đang mở. */
export const goiMau = async x => { const t = x.value.slice(0, x.selectionStart), m = /(?:^|\s)\/([^\s/]{0,20})$/.exec(t); if (!m) return anMau(); const l = await napMau(); if ($('#draft') !== x || x.value.slice(0, x.selectionStart) !== t) return; const k = flat(m[1]), bot = t.trim() === `/${m[1]}` && S.c?.bot?.lenh || [], L = [...bot.filter(([a]) => a.startsWith(k)).slice(0, 30).map(([tat, chu]) => ({ tat, chu, lenh: 1 })), ...l.filter(q => !k || q.tat.startsWith(k) || flat(q.chu).includes(k)).slice(0, 7)]; G = { L, i: 0, tu: t.length - m[1].length - 1, den: t.length, x }; veMau(); };
const veMau = () => { const e = $('#goiten'); if (!e) return; const cb = G.L.some(q => q.lenh); e.innerHTML = G.L.map((q, i) => `<button type="button" data-a="mauchon" data-v="${i}"${i === G.i ? ' aria-current="true"' : ''}><b>/${esc(q.tat)}</b><span class="mot dim">${esc(q.chu)}</span></button>`).join('') + (cb ? '' : `<button type="button" data-a="qlmau" class="dim">${ic('but')}<span>${G.L.length ? 'Sửa tin nhắn nhanh' : 'Chưa có tin nhanh nào khớp, bấm để thêm'}</span></button>`); e.hidden = false; $('[aria-current]', e)?.scrollIntoView({ block: 'nearest' }); };
export const anMau = () => { if (G) { G = null; const e = $('#goiten'); if (e) e.hidden = true; } };
const chonMau = i => { const q = G?.L[i]; if (!q) return; const { x, tu, den } = G; anMau(); if (q.lenh) { x.value = ''; x.dispatchEvent(new Event('input', { bubbles: true })); return H.lenh('botlenh', `/${q.tat}`); } x.setRangeText(dien(q.chu), tu, den, 'end'); x.dispatchEvent(new Event('input', { bubbles: true })); x.focus(); api('mau/dung', { id: q.id }).catch(() => {}); };
/** Phím trong lúc bảng gợi ý mở, trả true nếu đã dùng phím này */
export const phimMau = e => { if (!G) return false; if (['ArrowDown', 'ArrowUp'].includes(e.key) && G.L.length) { G.i = (G.i + (e.key === 'ArrowDown' ? 1 : G.L.length - 1)) % G.L.length; veMau(); return true; } if (['Enter', 'Tab'].includes(e.key) && G.L.length) { chonMau(G.i); return true; } if (e.key === 'Escape') { anMau(); return true; } return false; };
const qlMau = async () => { anMenu(); anMau(); const l = await napMau(), z = ST.accs.find(a => a.kind === 'zalo' && a.gui && a.tt?.st === 'ok'); dlg('Tin nhắn nhanh', `<p class="sm dim">Trong ô soạn tin, gõ dấu / rồi gõ từ tắt. Dùng {ten}, {ngay}, {gio} để app tự điền.</p>${l.length ? `<ul class="lines">${l.map(q => `<li class="moi"><span class="grow"><h3>/${esc(q.tat)}</h3><span class="sm dim mot">${esc(q.chu)}</span></span>${nut('mausua', 'but', 'Sửa', q.id)}${nut('mauxoa', 'x', 'Xoá', q.id)}</li>`).join('')}</ul>` : '<p class="dim">Chưa có tin nhắn nhanh nào.</p>'}<div class="row wrap"><button class="b p" data-a="mausua">Thêm mới</button>${z ? `<button class="b" data-a="mauzalo" data-v="${z.id}">Chép từ ${esc(z.name)}</button>` : ''}</div>`); };

/* ---------- chọn nhiều tin ---------- */
const CHON_DA = 100; export const CN = new Map(); export const dangChon = () => !!S.chon;
/** Chọn hay bỏ chọn một hoặc nhiều tin */
export const chonTin = (L, on) => { L = [].concat(L).map(Number); on ??= !CN.has(L[0]); if (on && CN.size + L.filter(r => !CN.has(r)).length > CHON_DA) return toast(`Mỗi lần chọn tối đa ${CHON_DA} tin.`); for (const r of L) if (on) CN.set(r, S.tin.find(m => m.r === r)); else CN.delete(r); if (!CN.size) return thoiChon(); S.chon = true; veChon(); };
/** Bấm vào một dòng lúc đang chọn. Cụm nhiều ảnh: chưa tấm nào được chọn thì chọn cả cụm, sau đó bấm tấm nào thì bật tắt đúng tấm đó, bấm ngoài các tấm thì bật tắt cả cụm. anh: tấm vừa bấm. */
export const chonCum = (L, anh) => { L = L.map(Number); const n = L.filter(r => CN.has(r)).length; return anh && n && L.length > 1 ? chonTin(anh) : chonTin(L, n < L.length); };
export const thoiChon = () => { CN.clear(); if (!S.chon) return; S.chon = false; veChon(); };
const veChon = () => { document.querySelectorAll('#cuon .t[data-r]').forEach(e => e.classList.toggle('duoc', e.dataset.r.split(' ').some(r => CN.has(Number(r))))); document.querySelectorAll('#cuon .pics:not(.n1)>[data-v]').forEach(e => e.classList.toggle('dc', CN.has(Number(e.dataset.v)))); $('#detail')?.classList.toggle('dangchon', !!S.chon); let b = $('#thanhchon'); if (!S.chon) return b?.remove(); if (!b) { b = document.createElement('div'); b.id = 'thanhchon'; $('#detail').append(b); } const L = [...CN.values()], g = S.c.qr && duocGui(); b.innerHTML = `${nut('thoichon', 'x', 'Thôi chọn')}<b class="grow">${CN.size} ${L.every(m => m?.kind === 'photo') ? 'ảnh' : 'tin'}</b>${L.some(m => m.text) ? nut('cnchep', 'chep', 'Sao chép chữ') : ''}${zaloDung() && ST.set.gui ? nut('cnchuyen', 'chuyen', 'Chuyển tiếp') : ''}${nut('cnsao', 'dau', 'Đánh dấu')}${nut('cndich', 'dich', 'Dịch')}${g && L.every(m => m.g) ? nut('cnxoa', 'xoa', 'Xoá ở phía tôi') : ''}`; };
export const veLaiChon = () => { if (S.chon) veChon(); };

/* ---------- ghi âm ---------- */
let GA = null; banKhi(() => !!GA);
const ghiAm = async () => {
  if (GA) return; if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) throw new Error('Trình duyệt này không ghi âm được.'); const kieu = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'].find(k => MediaRecorder.isTypeSupported(k)); if (!kieu) throw new Error('Trình duyệt này không ghi âm được.');
  let st; try { st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); } catch (e) { throw new Error(e.name === 'NotAllowedError' ? 'Trình duyệt đang chặn micro. Bấm biểu tượng bên trái thanh địa chỉ để cho phép.' : 'Không thấy micro nào trên máy này.'); }
  const r = new MediaRecorder(st, { mimeType: kieu, audioBitsPerSecond: 48000 }); GA = { r, st, L: [], tu: Date.now(), conv: S.conv, kieu }; r.ondataavailable = e => e.data.size && GA?.L.push(e.data); r.start(500); const ve = () => { if (!GA) return; const s = Math.floor((Date.now() - GA.tu) / 1000), e = $('#ghiam'); if (s >= 300) return dungGhi(true); if (e) $('b', e).textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }; veGhi(); GA.t = setInterval(ve, 250);
};
const veGhi = () => { const f = $('.soan'); if (!f) return; let e = $('#ghiam'); if (!GA) return e?.remove(); if (!e) { e = document.createElement('div'); e.id = 'ghiam'; f.append(e); } e.innerHTML = `<span class="do1" aria-hidden="true"></span><b>0:00</b><span class="grow sm dim">Đang ghi âm, tối đa 5 phút</span><button type="button" class="b" data-a="ghibo">Bỏ</button><button type="button" class="b p" data-a="ghigui">Gửi</button>`; };
const dungGhi = gui => new Promise(ok => { const g = GA; if (!g) return ok(); clearInterval(g.t); const giay = (Date.now() - g.tu) / 1000; g.r.onstop = () => { g.st.getTracks().forEach(t => t.stop()); GA = null; veGhi(); if (gui && giay >= 1) lam(async () => { const b = new Blob(g.L, { type: g.kieu }), t = await fetch(`/api/tailen?ten=${encodeURIComponent(`ghiam.${/mp4/.test(g.kieu) ? 'm4a' : /ogg/.test(g.kieu) ? 'ogg' : 'webm'}`)}`, { method: 'POST', headers: { 'content-type': 'application/octet-stream', 'x-mm': '1' }, body: b }), j = await t.json(); if (!t.ok) throw new Error(j.loi || 'Không tải lên được'); await api('gui', { id: g.conv, tep: [j.id], thoai: Math.round(giay) }); })(); else if (gui) toast('Ghi âm ngắn quá, giữ ít nhất 1 giây.'); ok(); }; g.r.stop(); });
export const boGhi = () => { if (GA) return dungGhi(false); };

export const ANK = {
  phimtat: () => phimTat(),
  mok: () => moK(), kmo: x => { const o = K.L[Number(x)]; if (!o) return; D.close(); if (o.c) return moTin(o.c.id); return H.lenh(o.x[2], o.x[3]); },
  qlmau: () => qlMau(), mausua: x => { const q = MAU.find(q => q.id === Number(x)) || {}; dlg(q.id ? 'Sửa tin nhanh' : 'Thêm tin nhanh', `<form class="gap8" data-f="mau" data-v="${q.id || ''}"><label class="f">Từ gõ tắt, không dấu và không cách<input name="tat" maxlength="20" required autocomplete="off" value="${esc(q.tat || '')}" placeholder="vidu: stk"></label><label class="f">Nội dung<textarea name="chu" rows="5" maxlength="4000" required>${esc(q.chu || '')}</textarea></label>${loi}<div class="row"><button class="b p">Lưu</button><button type="button" class="b" data-a="qlmau">Quay lại</button></div></form>`); $('input', D).focus(); },
  mauxoa: async x => { const q = MAU.find(q => q.id === Number(x)); MAU = (await api('mau/xoa', { id: Number(x) })).ds; await qlMau(); toast(`Đã xoá /${q.tat}.`, () => lam(async () => { MAU = (await api('mau', { tat: q.tat, chu: q.chu })).ds; })()); }, mauzalo: async x => { const r = await api('mau/zalo', { acc: x }); MAU = r.ds; await qlMau(); toast(r.n ? `Đã chép ${r.n} tin nhanh từ ${acc(x).name}.` : 'Zalo không có tin nhanh nào mới.'); },
  mauchon: x => chonMau(Number(x)), chenmau: () => { anMenu(); const x = $('#draft'); x.focus(); x.setRangeText(/(^|\s)$/.test(x.value.slice(0, x.selectionStart)) ? '/' : ' /', x.selectionStart, x.selectionEnd, 'end'); x.dispatchEvent(new Event('input', { bubbles: true })); },
  chontin: x => { anMenu(); chonTin(x.split(' '), true); }, thoichon: () => thoiChon(), ghiam: () => ghiAm(), ghibo: () => dungGhi(false), ghigui: () => dungGhi(true),
  cnchep: async () => { const l = [...CN.values()].sort((a, b) => a.ts - b.ts), n = new Set(l.map(m => m.self ? 'Bạn' : m.who)).size; await chep(l.filter(m => m.text).map(m => (n > 1 ? `${m.self ? 'Bạn' : m.who || S.c.name}: ${m.text}` : m.text)).join('\n')); toast('Đã sao chép.'); thoiChon(); },
  cnsao: async () => { const r = [...CN.keys()], on = [...CN.values()].some(m => !m.sao); await api('sao', { r, on }); toast(on ? `Đã đánh dấu ${r.length} tin, xem lại ở mục Việc.` : 'Đã bỏ đánh dấu.'); thoiChon(); },
};
export const formNhanh = async (k, d, f) => {
  if (k === 'mau') { MAU = (await api('mau', { id: Number(f.dataset.v) || undefined, tat: d.tat, chu: d.chu })).ds; await qlMau(); return true; }
  return false;
};
document.addEventListener('input', e => { if (e.target.id === 'kq') { clearTimeout(K.t); K.t = setTimeout(() => lam(timK)(e.target.value), 130); } });
/* ---------- phím tắt ---------- */
const PHIM = [['Ở mọi nơi', [['Ctrl K', 'Tìm nhanh người, nhóm, trang'], ['Alt ↓', 'Cuộc trò chuyện kế tiếp'], ['Alt ↑', 'Cuộc trò chuyện phía trên'], ['Esc', 'Đóng bảng, menu, thôi chọn']]], ['Trong cuộc trò chuyện', [['Ctrl F', 'Tìm trong cuộc trò chuyện'], ['Enter', 'Gửi'], ['Shift Enter', 'Xuống dòng'], ['↑', 'Sửa tin vừa gửi (Telegram), khi ô gõ đang trống'], ['Ctrl V', 'Dán ảnh, tệp vào để gửi'], ['Ctrl B', 'Đậm'], ['Ctrl I', 'Nghiêng'], ['Ctrl U', 'Gạch chân']]], ['Khi xem ảnh', [['← →', 'Ảnh trước, ảnh sau'], ['Ctrl C', 'Sao chép ảnh'], ['Ctrl S', 'Lưu ảnh về máy']]], ['Khi xem PDF', [['Ctrl F', 'Tìm chữ trong tệp']]]];
export const phimTat = () => dlg('Phím tắt', `<dl class="phim">${PHIM.map(([t, L]) => `<h3>${t}</h3>${L.map(([p, y]) => `<dt>${p.split(' ').map(x => `<kbd>${x}</kbd>`).join('')}</dt><dd>${y}</dd>`).join('')}`).join('')}</dl><p class="sm dim">Bấm chuột phải vào tin, ảnh, tệp, cuộc trò chuyện, việc để ra các thao tác. Trên máy Mac thì dùng phím Cmd thay cho Ctrl.</p>`);
/** Sang cuộc kế trên hoặc dưới, theo đúng thứ tự đang hiện trong danh sách */
const sangCuoc = d => { const L = [...document.querySelectorAll('#rows .it[data-v]')], i = L.findIndex(e => e.dataset.v === S.conv), e = L[i < 0 ? 0 : i + d]; if (!e) return; e.scrollIntoView({ block: 'nearest' }); e.click(); };
document.addEventListener('keydown', e => {
  if (ST && !$('#app').hidden && !D.open && !e.shiftKey && !e.isComposing) {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'f' && $('#cuon') && S.conv && document.activeElement?.id !== 'timq') { e.preventDefault(); return H.lenh('timtrong', '', document.body); }
    if (e.altKey && !e.ctrlKey && !e.metaKey && ['ArrowDown', 'ArrowUp'].includes(e.key) && $('#rows .it')) { e.preventDefault(); return sangCuoc(e.key === 'ArrowDown' ? 1 : -1); }
  }
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'k' && ST && !$('#app').hidden) { e.preventDefault(); return lam(moK)(); }
  if (e.target.id === 'kq') { if (['ArrowDown', 'ArrowUp'].includes(e.key)) { e.preventDefault(); if (K.L.length) K.i = (K.i + (e.key === 'ArrowDown' ? 1 : K.L.length - 1)) % K.L.length; veK(); } else if (e.key === 'Enter') { e.preventDefault(); lam(ANK.kmo)(K.i); } return; }
  if (e.key === 'Escape' && S.chon && !D.open) { e.preventDefault(); thoiChon(); }
});
