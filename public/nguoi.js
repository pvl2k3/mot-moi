/* Một người trên Zalo hoặc Telegram: bảng thông tin mở khi bấm ảnh đại diện hay tên, và tìm người bằng số điện thoại ngay trong các ô tìm. */
import { $, D, H, S, ST, acc, api, av, dlg, esc, ic, moTin, nut, so, srcl, toast } from './chung.js';
import { anMenu, day, so0, tinCo } from './chat.js';
import { napCot } from './cot.js';
import { suaGhi, veGhi } from './ghinguoi.js';
import { chonNguoi } from './nhom.js';
import { datKhoa, datNgoai, khoi } from './suu.js';
import { H1 as HT } from './timmuc.js';
import { chuTruy } from './truycap.js';

const loi = '<p class="warn" role="alert" hidden></p>', enc = encodeURIComponent, GIOI = ['Nam', 'Nữ'];

/* ---------- tìm bằng số điện thoại ---------- */
/** Gõ đủ một số điện thoại thì trả về dạng 09… hoặc +…, chưa đủ thì rỗng */
export const laSdt = s => { const t = String(s).replace(/[\s.()-]/g, ''), m = /^(?:0|\+?84)([35789]\d{8})$/.exec(t); return m ? `0${m[1]}` : /^\+(?!84)[1-9]\d{8,13}$/.test(t) ? t : ''; };
/** Kết quả đã hỏi: "tài khoản số" → { st: dang | co | khong | loi, u, chu, luc } */
const TS = new Map(); let hTim = 0;
export const xoaTim = () => { TS.clear(); P = null; };
const zaloTim = id => ST.accs.filter(a => a.kind === 'zalo' && a.gui && a.src && (!id || a.id === id));
const hoiSo = async (a, sdt, xong) => {
  const k = `${a} ${sdt}`, o = { st: 'dang', luc: Date.now() }; TS.set(k, o);
  try { o.u = await api('ban/tim', { acc: a, sdt }); o.st = 'co'; } catch (e) { o.st = /^Không có ai dùng Zalo/.test(e.message) ? 'khong' : 'loi'; o.chu = e.message; }
  o.luc = Date.now(); xong();
};
const QH = u => (u.me ? 'Chính mình' : u.ban ? 'Bạn bè' : u.moi ? 'Đang mời mình kết bạn' : u.daGui ? 'Đã gửi lời mời' : 'Chưa kết bạn');
const oSo = (a, sdt, u) => `<div class="dbw"><button class="dbn" data-a="${u.me ? 'xemng' : 'banmo'}" data-v="${a.id} ${u.uid}" data-n="${esc(u.ten)}">${av({ name: u.ten, anh: u.anh }, ' m')}<span class="grow"><b>${esc(u.ten)}</b><small class="dim">${esc(sdt)}, ${QH(u)}</small><small class="dim row">${srcl(a.id)}</small></span></button>${u.me || u.ban || u.daGui ? '' : u.moi ? `<button class="b" data-a="bannhan" data-v="${a.id} ${u.uid}">Đồng ý</button>` : `<button class="b" data-a="bangui" data-v="${a.id} ${u.uid}" data-n="${esc(u.ten)}">Kết bạn</button>`}${nut('xemng', 'nguoi', `Xem thông tin của ${u.ten}`, `${a.id} ${u.uid}`)}</div>`;
/** Mục "Tìm bạn qua số điện thoại" đặt đầu danh sách kết quả. id: chỉ tìm bằng một Zalo. bo: tài khoản đã thấy người này trong danh sách bên dưới. ve: vẽ lại khi có trả lời. */
export const mucSo = (q, { id = '', bo = new Set(), ve }) => {
  const sdt = laSdt(q); clearTimeout(hTim); if (!sdt) return ''; const dau = '<h2 class="sm dim top0">Tìm bạn qua số điện thoại</h2>', L = zaloTim(id).filter(a => !bo.has(a.id)); if (!L.length) return bo.size || (id && acc(id).kind !== 'zalo') ? '' : `<section class="tso">${dau}<p class="sm dim">Cần một Zalo đang nối để tìm bằng số điện thoại.</p></section>`;
  const T = L.map(a => ({ a, o: TS.get(`${a.id} ${sdt}`), noi: a.tt?.st === 'ok' })), can = T.filter(x => x.noi && (!x.o || (x.o.st !== 'dang' && Date.now() - x.o.luc > (x.o.st === 'loi' ? 2e4 : 6e5))));
  // Số nước ngoài không biết gõ hết chưa nên đợi ngừng gõ một lúc rồi mới hỏi
  if (can.length) { const f = () => { for (const x of can) hoiSo(x.a.id, sdt, ve); }; if (sdt[0] === '+') hTim = setTimeout(f, 900); else f(); }
  const xem = T.map(x => ({ ...x, o: x.noi ? TS.get(`${x.a.id} ${sdt}`) || { st: 'dang' } : { st: 'loi', mat: 1, chu: 'Đang nối lại nên chưa tìm được.' } })), khong = xem.filter(x => x.o.st === 'khong');
  return `<section class="tso" aria-live="polite">${dau}${xem.filter(x => x.o.st === 'co').map(x => oSo(x.a, sdt, x.o.u)).join('')}${xem.some(x => x.o.st === 'dang') ? `<p class="sm dim">Đang tìm số ${esc(sdt)} trên Zalo<span class="dots"></span></p>` : ''}${khong.length ? `<p class="sm dim">${khong.length < xem.length ? `${khong.map(x => esc(x.a.name)).join(', ')}: ` : ''}Không có ai dùng Zalo với số ${esc(sdt)}, hoặc người đó không cho tìm bằng số điện thoại.</p>` : ''}${xem.filter(x => x.o.st === 'loi').map(x => `<p class="sm ${x.o.mat ? 'dim' : 'warn'}">${esc(x.a.name)}: ${esc(x.o.chu)}</p>`).join('')}</section>`;
};

/* ---------- bảng thông tin ---------- */
/** P: người đang xem. d: phần app đã biết, z: phần Zalo hoặc Telegram trả lời, zloi: lý do không hỏi được */
let P = null, seq = 0;
const ma = () => `${P.acc} ${P.uid}`, tenP = () => P.z?.ten || P.d?.ten || P.ten || 'Chưa rõ tên';
const nut4 = (a, i, t, v, them = '') => `<button class="to4" data-a="${a}" data-v="${esc(v)}"${them}><span>${ic(i)}</span>${t}</button>`, nutD = (a, i, t, v, d = 0, them = '') => `<button class="b w tr${d ? ' do' : ''}" data-a="${a}" data-v="${esc(v)}"${them}>${ic(i)}${t}</button>`;
const muc = (t, n, h) => `<section class="hsm"><h3>${t}${n ? ` <span class="dim">${so(n)}</span>` : ''}</h3>${h}</section>`;
const ve = () => {
  if (!P || !D.open || D.className !== 'hs') return; const { d, z } = P, a = acc(P.acc), ten = tenP(), zalo = a.kind === 'zalo', me = d?.me || z?.me, lam1 = ST.set.gui && a.gui && !me, anh = z?.anh || d?.anh || P.anh || '', bia = z?.bia || d?.bia, sdt = z?.sdt || d?.sdt || P.sdt, n = d?.nhom, ban = z?.ban, n1 = ` data-n="${esc(ten)}"`, noi = a.tt?.st === 'ok', y = $('.hsc', D)?.scrollTop || 0;
  const vai = n?.vai && (a.kind === 'mess' || (a.kind === 'wx' && n.vai === 1)) ? 'Quản trị viên' : n?.vai === 2 ? 'Trưởng nhóm' : n?.vai === 1 ? 'Phó nhóm' : '', truy = chuTruy(z?.truy);
  const tin = [zalo && z?.zalo && z.zalo !== ten && ['Tên Zalo', esc(z.zalo)], sdt ? ['Điện thoại', `<a href="tel:${esc(sdt)}">${esc(sdt)}</a>`] : z && !me && !z.mess && !z.wx && !z.bot && ['Điện thoại', '<span class="dim">Người này không cho xem</span>'], z?.ma && ['WeChat ID', esc(z.ma)], z?.vung && ['Vùng', esc(z.vung)], z?.tenDung && [z.wx ? 'Tên trên WeChat' : 'Tên người dùng', z.tele ? `@${esc(z.tenDung)}` : esc(z.tenDung)], z && zalo && ['Giới tính', GIOI[z.gioi] || '<span class="dim">Không có</span>'], z && zalo && ['Ngày sinh', esc(z.sinh) || '<span class="dim">Người này không cho xem</span>'], z?.chu && ['Giới thiệu', `<span class="pre">${esc(z.chu)}</span>`], n?.n && ['Trong nhóm này', `${so(n.n)} tin`]].filter(Boolean);
  const quyen = n && zalo && lam1 && n.con ? [n.toi === 2 && !n.vai && ['tvpho', 'sao', 'Đặt làm phó nhóm', P.uid], n.toi === 2 && n.vai === 1 && ['tvpho', 'sao', 'Bỏ quyền phó nhóm', `${P.uid} 0`], n.toi === 2 && ['tvtruong', 'khoa', 'Chuyển quyền trưởng nhóm', P.uid], n.toi > n.vai && ['tvxoa', 'x', 'Xoá khỏi nhóm', P.uid, 1], n.toi > n.vai && ['tvchan', 'chan', 'Chặn khỏi nhóm', P.uid, 1]].filter(Boolean) : [];
  const khac = lam1 && zalo ? [['hsthe', 'chuyen', 'Chia sẻ danh thiếp', ma()], ['hsnhom', 'cong', 'Thêm vào nhóm', ma()], ban && ['hshoi', 'x', 'Huỷ kết bạn', 'huy', 1], z && (z.chan ? ['hslam', 'chan', 'Bỏ chặn', 'bochan'] : ['hshoi', 'chan', 'Chặn người này', 'chan', 1]), ['hsbao', 'co', 'Báo xấu', ma(), 1]].filter(Boolean) : [];
  dlg('Thông tin', `<div class="hsc"><div class="hsd${bia ? '' : ' khong'}">${bia ? `<img class="hsbia" src="/a/${esc(bia)}" alt="">` : ''}<button class="hsav" data-a="hsanh" aria-label="Xem ảnh đại diện lớn"${anh && anh !== 'may' ? '' : ' disabled'}>${av({ name: ten, anh }, ' l')}</button></div>
  <div class="hst"><div class="row"><h2>${esc(ten)}</h2>${lam1 && (zalo || (z?.wx && z.ban)) && noi ? nut('hsten', 'but', 'Đổi tên gợi nhớ', ma()) : ''}</div><span class="sm dim row">${srcl(P.acc)}</span>${vai || truy ? `<span class="sm dim">${[vai, truy].filter(Boolean).join(', ')}</span>` : ''}${z?.chan ? '<span class="sm warn">Đang chặn người này</span>' : z && zalo && !me ? `<span class="sm dim">${QH(z)}</span>` : me ? '<span class="sm dim">Đây là chính mình</span>' : z?.bot ? '<span class="sm dim">Bot</span>' : ''}</div>
  ${me ? '' : `<div class="n4">${a.goi && lam1 ? nut4('hsgoi', 'goi', 'Gọi', ma(), n1) : ''}${z?.ngoai || (a.kind === 'wx' && !(z ? z.nhan : d?.conv)) ? '' : nut4('hsnhan', 'zalo', z?.bot ? 'Mở bot' : 'Nhắn tin', ma())}${z?.tele && z.tenDung ? `<a class="to4" href="https://t.me/${esc(z.tenDung)}" target="_blank" rel="noopener noreferrer"><span>${ic('tele')}</span>Mở Telegram</a>` : ''}${lam1 && zalo && z && !ban ? z.moi ? nut4('bannhan', 'an', 'Đồng ý kết bạn', ma()) : z.daGui ? nut4('banrut', 'thuhoi', 'Rút lời mời', ma()) : nut4('bangui', 'nguoi', 'Kết bạn', ma(), n1) : ''}${n?.con && ST.set.gui && a.gui && !z?.bot ? nut4('hstag', 'but', 'Nhắc tên', P.uid) : ''}${n?.n ? nut4('hstim', 'tim', 'Tin trong nhóm', P.uid) : ''}</div>`}
  ${tin.length ? muc(z?.bot ? 'Thông tin bot' : 'Thông tin cá nhân', 0, `<dl class="hsi">${tin.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`) : ''}${P.zloi ? `<p class="sm ${noi ? 'warn' : 'dim'}">${esc(P.zloi)}</p>` : !z ? `<p class="sm dim">Đang hỏi ${zalo ? 'Zalo' : a.kind === 'mess' ? 'Messenger' : a.kind === 'wx' ? 'WeChat' : 'Telegram'}<span class="dots"></span></p>` : ''}
  ${d?.gc ? muc('Ghi chú riêng', 0, veGhi({ ...d.gc, ten }).replace('data-a="gcsua"', 'data-a="hsgchu"')) : ''}
  ${d?.suu.length ? muc('Ảnh, video đã gửi cho nhau', d.dem, `${khoi('anh', d.suu)}${d.dem > d.suu.length ? `<button class="b w" data-a="hskho" data-v="${esc(d.conv)}">Xem tất cả</button>` : ''}`) : ''}
  ${d?.chung.length ? muc('Nhóm chung', d.chung.length, `<div class="hsg">${(P.het ? d.chung : d.chung.slice(0, 4)).map(g => `<button class="ng" data-a="mo" data-v="${esc(g.id)}">${av({ ...g, type: 1 }, ' m')}<span class="grow">${esc(g.name)}</span></button>`).join('')}${!P.het && d.chung.length > 4 ? `<button class="b w" data-a="hshet">Xem cả ${so(d.chung.length)} nhóm</button>` : ''}</div>`) : ''}
  ${quyen.length ? muc('Quản lý trong nhóm', 0, `<div class="hnut">${quyen.map(x => nutD(...x)).join('')}</div>`) : ''}${khac.length ? muc('Thao tác', 0, `<div class="hnut">${khac.map(x => nutD(...x)).join('')}</div>`) : ''}</div>`, 'hs'); const c = $('.hsc', D); if (c) c.scrollTop = y;
};
/** Mở bảng thông tin. Phần app đã biết hiện ngay, phần còn lại hỏi Zalo rồi điền vào. nhom: đang xem từ nhóm nào. */
export const xemNguoi = async (a, uid, { ten = '', anh = '', nhom = '', sdt = '' } = {}) => {
  anMenu(); const s = ++seq, con = () => s === seq && P && D.open && D.className === 'hs'; P = { acc: a, uid, ten, anh, nhom, sdt }; dlg('Thông tin', '', 'hs'); ve();
  const d = await api(`nguoi?acc=${a}&uid=${enc(uid)}&nhom=${enc(nhom)}`); if (!con()) return; P.d = d; datNgoai(d.suu, 'ng'); if (!d.hoi) P.zloi = `${acc(a).name} đang mất kết nối nên chỉ hiện được phần app đã biết.`; ve(); if (!d.hoi) return;
  if (acc(a).kind === 'zalo' && !d.me) api(`nguoi/chung?acc=${a}&uid=${enc(uid)}`).then(({ chung }) => { if (chung && con() && P.d === d && chung.length !== d.chung.length) { d.chung = chung; ve(); } }, () => { /* giữ phần app đã biết */ });
  try { const z = await api(`nguoi/them?acc=${a}&uid=${enc(uid)}`); if (!con()) return; P.z = z; } catch (e) { if (!con()) return; P.zloi = e.message; } ve();
};
const conv1 = async () => P.d?.conv || (await api('ban/mo', { acc: P.acc, uid: P.uid })).conv;
const tai = () => xemNguoi(P.acc, P.uid, P), hoi = (t, chu, a, v, n) => dlg(t, `<p>${chu}</p><div class="row wrap"><button class="b p do" data-a="${a}" data-v="${v}">${n}</button><button class="b" data-a="hslai">Thôi</button></div>`);
export const AHS = {
  xemng: async (x, e) => {
    const n = e?.dataset?.n || '', i = x.indexOf(' '), nhom = S.c?.type === 1 && S.conv === S.c.id && $('#detail') ? S.conv : '';
    if (i > 0) return xemNguoi(x.slice(0, i), x.slice(i + 1), { ten: n }); if (!S.c || S.c.type === 2) return;
    if (x) return xemNguoi(S.c.acc, x, { ten: n, nhom }); const v = n && nhom ? await api(`nguoi/do?id=${enc(nhom)}&ten=${enc(n)}`) : {}; if (v.uid) return xemNguoi(S.c.acc, v.uid, { ten: n, nhom });
    const tag = e?.dataset && 'tag' in e.dataset, ds = v.ds || []; if (ds.length) return dlg(esc(n), `<p>Trong nhóm có ${ds.length} người từng mang tên này. Bấm vào người cần xem.</p><div>${ds.map(u => `<button class="ng" data-a="xemng" data-v="${esc(u.uid)}" data-n="${esc(u.ten)}">${av({ name: u.ten, anh: u.anh }, ' m')}<span class="grow"><span>${esc(u.ten)}</span>${u.gz ? `<small>Tên khác: ${esc(u.gz)}</small>` : ''}</span></button>`).join('')}</div>`);
    if (n && !tag) datKhoa(`=${n}`, n); dlg(esc(n || 'Chưa rõ tên'), `<p>${!n ? 'Tin này không kèm tên hay tài khoản người gửi nên app không biết ai đã gửi.' : `${tag ? `${S.c.wx ? 'WeChat' : 'Zalo'} chỉ gửi tên này dưới dạng chữ` : 'Tin này chỉ có tên người gửi'}, không kèm tài khoản. Trong nhóm hiện không có ai mang đúng tên đó: có thể người này đã đổi tên hoặc đã rời nhóm.`}</p>${n && !tag ? `<div class="row wrap"><button class="b p" data-a="hstim" data-v="=${esc(n)}">Xem các tin của ${esc(n)}</button></div>` : ''}`);
  },
  /** Danh thiếp trong khung chat: "số tin" rồi việc cần làm (xem, nhan, ban) */
  thiep: async x => {
    const [r, viec] = x.split(' '), m = tinCo(r), a = S.c.acc; if (!m) return; /* danh thiếp cũ chép từ Telegram chỉ còn cái tên: tìm người mang tên đó thay vì báo không được */ if (m.text && !m.x.uid && !(m.x.phone && acc(a).kind === 'zalo')) { toast('Danh thiếp cũ này chỉ còn cái tên, app tìm người tên đó trong hộp thư.'); return HT.tim(m.text, true); } if (viec === 'nhan') { const { conv } = await api('ban/the', { r: m.r, mo: true }); return moTin(conv); }
    const u = await api('ban/the', { r: m.r }), ten = m.text || u.ten || ''; if (viec === 'ban' && !u.ban && !u.daGui && !u.moi) return H.lenh('bangui', `${a} ${u.uid}`, { dataset: { n: ten } }); return xemNguoi(a, u.uid, { ten, anh: m.dth?.anh || u.anh || '', sdt: so0(m.x.phone) });
  },
  hsgchu: () => suaGhi({ ...P.d.gc, ten: tenP() }, tai),
  hslai: () => (P ? tai() : D.close()), hshet: () => { P.het = true; ve(); },
  hsanh: () => { const g = $('.hsav', D), on = g.classList.toggle('to'); g.setAttribute('aria-label', on ? 'Thu nhỏ ảnh đại diện' : 'Xem ảnh đại diện lớn'); },
  hsnhan: async () => { const c = await conv1(); D.close(); moTin(c); }, hsgoi: async () => { const ten = tenP(), anh = P.z?.anh || P.d?.anh, c = await conv1(); D.close(); return H.lenh('goidien', c, { dataset: { n: ten, anh: anh || '' } }); },
  hstag: x => { D.close(); H.lenh('tvtag', x); }, hstim: x => { if (x === P?.uid) datKhoa(x, tenP()); D.close(); H.lenh('timcua', x); }, hskho: x => { D.close(); if (x === S.conv) return H.lenh('xemkho', 'anh'); moTin(x); },
  hsten: () => { const t = tenP(); dlg('Đổi tên gợi nhớ', `<form class="gap8" data-f="hsten"><label class="f">Tên<input name="ten" maxlength="60" required autocomplete="off" value="${esc(t)}"></label><p class="sm dim">Chỉ mình thấy tên này. Trên điện thoại cũng đổi theo.</p>${loi}<div class="row wrap"><button class="b p">Lưu</button><button type="button" class="b" data-a="hslai">Thôi</button></div></form>`); $('input', D).select(); },
  hsnhom: async () => H.lenh('htvaonhom', await conv1()), hsbao: async () => H.lenh('htbao', await conv1()),
  hsthe: async () => { const { acc: a, uid } = P, t = tenP(), d = await api(`danhba?acc=${a}`); return chonNguoi({ t: `Chia sẻ danh thiếp của ${esc(t)}`, mot: true, tim: 'Tìm người hoặc nhóm', ds: [...d.nhom.map(g => ({ uid: g.conv, ten: g.ten, anh: g.anh, phu: 'Nhóm', last: g.last })), ...d.ban.filter(b => b.uid !== uid).map(b => ({ uid: b.conv, ten: b.ten, anh: b.anh, last: b.last }))].sort((x, y) => (y.last || 0) - (x.last || 0)), nut: 'Gửi danh thiếp', xong: async M => { const [id, n] = [...M][0]; const r = await day({ the: uid, ten: n, hien: { the: uid, theTen: t } }, id); D.close(); if (r) toast(`Đang gửi danh thiếp tới ${n}.`); } }); },
  hshoi: x => { const t = esc(tenP()); return x === 'chan' ? hoi(`Chặn ${t}?`, 'Người này không nhắn tin và gọi cho mình trên Zalo được nữa. Bỏ chặn ở ngay bảng này, hoặc trong Danh bạ, mục Danh sách chặn.', 'hslam', 'chan', 'Chặn') : hoi(`Huỷ kết bạn với ${t}?`, 'Tin cũ vẫn còn. Muốn kết bạn lại thì phải gửi lời mời.', 'hslam', 'huy', 'Huỷ kết bạn'); },
  hslam: async x => { await api('ban', { acc: P.acc, uid: P.uid, viec: x }); toast({ chan: 'Đã chặn.', bochan: 'Đã bỏ chặn.', huy: 'Đã huỷ kết bạn.' }[x]); TS.clear(); napCot(); return tai(); },
};
export const formHS = async (k, d) => { if (k !== 'hsten') return false; await api('nguoi/ten', { acc: P.acc, uid: P.uid, ten: d.ten }); toast('Đã đổi tên gợi nhớ.'); napCot(); await tai(); return true; };
/** Kết bạn xong thì quan hệ đã đổi, lần tìm sau phải hỏi lại */
export const quenTim = () => TS.clear();
