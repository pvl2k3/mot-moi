/* Quản lý nhóm Zalo: duyệt người xin vào, trưởng nhóm và phó nhóm, xoá hay chặn nhiều người một lần, link mời kèm mã QR. */
import { $, D, H, S, ST, api, av, conBang, dlg, esc, ic, lam, so, toast, veQR } from './chung.js';
import { chonNguoi, dangChonNg } from './chonnguoi.js';
import { guiMoi } from './chuyen.js';
import { napCot, thanhVien } from './cot.js';

const enc = encodeURIComponent, TEN = 'Chưa rõ tên', gom = L => (L.length > 3 ? `${L.slice(0, 2).join(', ')} và ${L.length - 2} người khác` : L.join(', ')), ngui = n => (n > 1 ? `${so(n)} người` : 'người này');
const xem = (v, phu = '') => `<button type="button" class="ng" data-a="xemng" data-v="${esc(v.uid)}" data-n="${esc(v.name || '')}">${av({ name: v.name || '?', anh: v.anh }, ' m')}<span class="grow"><span>${v.me ? 'Bạn' : esc(v.name || TEN)}</span>${phu}</span></button>`;

/* ---------- người xin vào nhóm ---------- */
/** CHO: danh sách đang hiện. HOI: lần gần nhất hỏi Zalo số người đang đợi của từng nhóm */
let CHO = null, DUYET = 0; const HOI = {}, LAU = 18e4;
/** Mở cột thông tin của nhóm mình quản lý thì hỏi số người đang đợi, ba phút hỏi một lần */
export const demCho = async id => { if (Date.now() - (HOI[id] || 0) < LAU) return null; HOI[id] = Date.now(); return (await api(`nhom/cho?id=${enc(id)}`)).ds.length; };
const chonCho = () => [...D.querySelectorAll('#chods [data-c=chochon]:checked')].map(e => e.dataset.v);
const nutCho = () => { const n = chonCho().length, L = CHO.ds.length, chu = n && n < L ? ngui(n).replace('người này', '1 người') : L > 1 ? `tất cả ${so(L)} người` : ''; for (const [v, t] of [[1, 'Duyệt'], [0, 'Từ chối']]) { const b = $(`[data-a=nhomduyet][data-v="* ${v}"]`, D); if (b) b.textContent = `${t} ${chu}`.trim(); } const c = $('[data-c=choca]', D); if (c) { c.checked = n === L; c.indeterminate = n > 0 && n < L; } };
const veCho = () => {
  const L = CHO.ds, nhieu = L.length > 1; dlg(`Người xin vào nhóm${L.length ? ` <span class="dim">${so(L.length)}</span>` : ''}`, L.length ? `${nhieu ? '<label class="chon ck"><input type="checkbox" data-c="choca"><span>Chọn tất cả</span></label>' : ''}<div class="scroll2" id="chods">${L.map(u => `<div class="cho1">${nhieu ? `<input type="checkbox" data-c="chochon" data-v="${esc(u.uid)}" aria-label="Chọn ${esc(u.name || TEN)}">` : ''}${xem(u, u.tra ? `<small class="pre">${esc(u.tra)}</small>` : '')}<span class="mnut"><button class="b p" data-a="nhomduyet" data-v="${esc(u.uid)} 1">Duyệt</button><button class="b" data-a="nhomduyet" data-v="${esc(u.uid)} 0">Từ chối</button></span></div>`).join('')}</div>${nhieu ? '<div class="row wrap"><button class="b p" data-a="nhomduyet" data-v="* 1"></button><button class="b" data-a="nhomduyet" data-v="* 0"></button></div>' : ''}` : '<p class="dim">Không có ai đang đợi duyệt.</p>', 'qln'); if (nhieu) nutCho();
};
const moCho = async () => { const id = S.conv; CHO = { id, ds: [] }; const { ds } = await api(`nhom/cho?id=${enc(id)}`); if (id !== S.conv) return; CHO = { id, ds }; HOI[id] = Date.now(); veCho(); };
/** Vừa có người xin vào, hoặc máy khác vừa duyệt */
export const nhanCho = d => { delete HOI[d.conv]; if (d.conv !== S.conv) return; napCot(); const xem = () => !DUYET && D.open && $('#chods', D) && CHO?.id === d.conv && !chonCho().length; if (xem()) lam(async () => { const { ds } = await api(`nhom/cho?id=${enc(d.conv)}`); if (!xem()) return; CHO = { id: d.conv, ds }; veCho(); })(); };

/* ---------- link mời, mã QR ---------- */
/** LK: link đang hiện, kèm mã và tên của đúng nhóm có link đó. Các nút trong bảng làm theo LK chứ không theo cuộc đang mở. */
let LK = null;
const veLink = r => { LK = r; const co = r.vai > 0; dlg('Link mời vào nhóm', r.bat ? `${r.qr ? `<div class="lkn">${veQR(r.qr, 'Mã QR mời vào nhóm')}<b>${esc(r.ten)}</b></div>` : ''}<p class="code nho">${esc(r.link)}</p><p class="sm dim">Ai có link hoặc quét mã này đều xin vào nhóm được.</p><div class="row wrap"><button class="b p" data-a="chepgt" data-v="${esc(r.link)}">${ic('chep')}Sao chép link</button><button class="b" data-a="nhomlkgui">${ic('chuyen')}Gửi cho người khác</button>${r.qr && navigator.clipboard?.write && window.ClipboardItem ? `<button class="b" data-a="nhomlkqr">${ic('anh')}Sao chép ảnh mã QR</button>` : ''}${co ? `<button class="b" data-a="nhomlkdoi">${ic('xoay')}Đổi link</button><button class="b" data-a="nhomlink" data-v="0">Tắt link</button>` : ''}</div>` : `<p>Nhóm đang tắt link mời.</p>${co ? '<div><button class="b p" data-a="nhomlink" data-v="1">Bật link mời</button></div>' : '<p class="sm dim">Trưởng nhóm hoặc phó nhóm bật thì mới có link.</p>'}`, 'qln'); };
/** Ảnh mã QR kèm tên nhóm, nền trắng, để dán vào chỗ khác */
const anhQR = (q, ten) => { const o = Math.floor(720 / (q.n + 8)), c = q.n * o, W = c + 8 * o, H = W + 70, k = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = k.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.save(); g.translate(4 * o, 4 * o); g.scale(o, o); g.fillStyle = '#000'; g.fill(new Path2D(q.d)); g.restore(); g.fillStyle = '#111'; g.font = '600 30px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(ten, W / 2, W + 14, W - 40); return new Promise((ok, ko) => k.toBlob(b => (b ? ok(b) : ko(new Error('Không vẽ được mã QR.'))), 'image/png')); };

/* ---------- trưởng nhóm, phó nhóm ---------- */
/** nua: xem conBang, bảng vừa bấm không còn thì thôi vẽ */
const veVai = async (moi = false, nua = () => true) => {
  const id = S.conv; if (moi) await new Promise(r => setTimeout(r, 50)); const tv = await thanhVien(id, moi); if (id !== S.conv || !nua()) return; const toi = tv.find(v => v.me)?.vai || 0, T = tv.filter(v => v.vai === 2), P = tv.filter(v => v.vai === 1), con = tv.some(v => !v.vai && !v.me);
  dlg('Trưởng nhóm và phó nhóm', `<div class="scroll2"><section><h3>Trưởng nhóm</h3>${T.map(v => xem(v)).join('') || '<p class="sm dim">Chưa rõ.</p>'}</section><section><h3>Phó nhóm <span class="dim">${so(P.length)}</span></h3>${P.map(v => `<div class="cho1">${xem(v)}${toi === 2 ? `<button class="b" data-a="nhombopho" data-v="${esc(v.uid)}">Bỏ quyền</button>` : ''}</div>`).join('') || '<p class="sm dim">Nhóm chưa có phó nhóm.</p>'}</section></div>${toi === 2 && ST.set.gui ? `<div class="row wrap">${con ? `<button class="b p" data-a="nhompho">${ic('cong')}Thêm phó nhóm</button>` : ''}<button class="b" data-a="nhomtruong">${ic('khoa')}Chuyển quyền trưởng nhóm</button></div>` : '<p class="sm dim">Chỉ trưởng nhóm đặt hay bỏ được phó nhóm.</p>'}`, 'qln');
};
/** Danh sách thành viên để chọn. loc: ai được hiện */
const tvChon = async loc => { const tv = await thanhVien(S.conv), toi = tv.find(v => v.me)?.vai || 0; return tv.filter(v => v.uid && !v.me && loc(v, toi)).map(v => ({ uid: v.uid, ten: v.name || TEN, anh: v.anh, phu: v.vai === 2 ? 'Trưởng nhóm' : v.vai ? 'Phó nhóm' : '' })); };
const lamXong = async (e, f) => { e.disabled = true; try { await f([...dangChonNg().chon.keys()], [...dangChonNg().chon.values()]); } finally { e.disabled = false; } };

export const AQL = {
  nhomcho: () => moCho(),
  nhomduyet: async (x, e) => {
    const [ai, k] = x.split(' '), on = k === '1', id = S.conv, L = ai === '*' ? (chonCho().length ? chonCho() : CHO.ds.map(u => u.uid)) : [ai], B = [...D.querySelectorAll('[data-a=nhomduyet]')]; for (const b of B) b.disabled = true; DUYET++;
    try { const r = await api('nhom/duyet', { id, uids: L, on }), h = r.hong || [], n = L.length - h.length; toast([n ? `Đã ${on ? 'duyệt' : 'từ chối'}${L.length > 1 ? ` ${so(n)} người` : ''}.` : '', h.length ? `Chưa xong với ${gom(h.map(v => `${v.ten} (${v.ly})`))}.` : ''].filter(Boolean).join(' '), null, h.length ? 9000 : undefined); if (CHO?.id === id) CHO.ds = CHO.ds.filter(u => !L.includes(u.uid)); napCot(); if (id === S.conv && D.open && e.isConnected) CHO.ds.length ? veCho() : D.close(); } finally { DUYET--; for (const b of B) b.disabled = false; }
  },
  nhomlink: async (x, e) => {
    const con = conBang(e), id = S.conv, ten = S.c.name, r = x ? await api('nhom/link', { id, on: x === '1' }) : await api(`nhom/link?id=${enc(id)}`); if (con() && id === S.conv) veLink({ ...r, id, ten }); if (x === '0') toast(`Đã tắt link mời${id === S.conv ? '' : ` của nhóm ${ten}`}. Link cũ không dùng được nữa.`);
  },
  nhomlkdoi: () => dlg('Đổi link mời?', '<p>Link và mã QR cũ hết dùng được, kể cả với người đã nhận mà chưa vào. Nhóm có link mới.</p><div class="row wrap"><button class="b p" data-a="nhomlkdoi2">Đổi link</button><button class="b" data-a="nhomlink">Thôi</button></div>', 'qln'), nhomlkdoi2: async (x, e) => { const con = conBang(e), { id, ten } = LK, r = await api('nhom/link', { id, on: 'doi' }); if (con()) veLink({ ...r, id, ten }); toast('Đã đổi link mời.'); },
  nhomlkgui: () => { const t = `Mời vào nhóm ${LK.ten}: ${LK.link}`; guiMoi({ tep: [], chu: t, len: async () => [], dong: () => {} }); }, nhomlkqr: async () => { const b = anhQR(LK.qr, LK.ten); b.catch(() => {}); await navigator.clipboard.write([new ClipboardItem({ 'image/png': b })]); toast('Đã sao chép ảnh mã QR.'); },
  nhomvai: (x, e) => veVai(false, conBang(e)), nhompho: async () => chonNguoi({ t: 'Thêm phó nhóm', ds: await tvChon(v => !v.vai), nhieu: 20, a: 'nhompho2', nut: n => (n > 1 ? `Đặt ${n} người làm phó nhóm` : 'Đặt làm phó nhóm') }),
  nhompho2: (x, e) => lamXong(e, async (uids, ten) => { const con = conBang(e); await api('nhom/pho', { id: S.conv, uids, on: true }); toast(`Đã đặt ${gom(ten)} làm phó nhóm.`); napCot(); await veVai(true, con); }), nhombopho: async (x, e) => { const con = conBang(e); e.disabled = true; try { await api('nhom/pho', { id: S.conv, uids: [x], on: false }); toast('Đã bỏ quyền phó nhóm.'); napCot(); await veVai(true, con); } finally { e.disabled = false; } },
  nhomtruong: async () => chonNguoi({ t: 'Chuyển quyền trưởng nhóm', ds: await tvChon(() => true), mot: true, a: 'nhomtruong2', nut: 'Chọn' }), nhomtruong2: () => H.lenh('tvtruong', [...dangChonNg().chon.keys()][0]),
  nhomxoa: async () => { const ds = await tvChon((v, toi) => toi > v.vai); if (!ds.length) return toast('Không có ai mình xoá được.'); return chonNguoi({ t: 'Xoá thành viên', ds, nhieu: 50, a: 'nhomxoa2', nut: n => (n > 1 ? `Xoá ${n} người` : 'Xoá khỏi nhóm'), duoi: '<label class="chon ck"><input type="checkbox" id="nxchan"><span>Chặn luôn, không cho vào lại<small class="dim">Bỏ chặn ở mục Thành viên bị chặn.</small></span></label>' }); },
  nhomxoa2: (x, e) => lamXong(e, async (uids, ten) => { const chan = $('#nxchan').checked, r = await api(chan ? 'nhom/chan' : 'nhom/xoa', { id: S.conv, uids, on: chan || undefined }); D.close(); const con = r.loi || []; toast(con.length ? `Chưa xoá được ${gom(con)}, những người khác đã ra khỏi nhóm.` : `Đã ${chan ? 'chặn' : 'xoá'} ${gom(ten)} khỏi nhóm.`, null, con.length ? 9000 : undefined); napCot(); }),
  nhomchanthem: async () => { const ds = await tvChon((v, toi) => toi > v.vai); if (!ds.length) return toast('Không có ai mình chặn được.'); return chonNguoi({ t: 'Chặn thành viên', ds, nhieu: 50, a: 'nhomchan2', nut: n => (n > 1 ? `Chặn ${n} người` : 'Chặn khỏi nhóm'), duoi: '<p class="sm dim">Người bị chặn ra khỏi nhóm và không vào lại được, kể cả khi có link.</p>' }); }, nhomchan2: (x, e) => lamXong(e, async (uids, ten) => { await api('nhom/chan', { id: S.conv, uids, on: true }); toast(`Đã chặn ${gom(ten)} khỏi nhóm.`); napCot(); await H.lenh('nhomchan'); }),
};
export const CQL = { chochon: () => nutCho(), choca: e => { for (const o of D.querySelectorAll('#chods [data-c=chochon]')) o.checked = e.checked; nutCho(); } };
