/* Ô tìm của Hộp thư, chia mục như Zalo: Người và nhóm, Tin nhắn, Tệp theo tên, Chữ nằm trong tệp và trong ảnh.
   Mục Tất cả hiện vài kết quả đầu của từng mục, bấm Xem hết thì sang riêng mục đó và cuộn tới đâu lấy tới đó.
   Chưa gõ gì thì là trang tìm như Zalo: người và nhóm vừa tìm, hai nút lọc tin nhắn. */
import { $, D, NHAN, S, ST, acc, api, av, avThu, bieu, bieuH, dam, dauTk, dlg, esc, flat, ic, lam, mb, nut, so, tm, toast } from './chung.js';
import { anMenu, canh, nhoCuoc } from './chat.js';
import { xemAnh } from './anh.js';
import { chamHD } from './truycap.js';
import { hinhTep } from './loaitep.js';
import { laSdt, mucSo } from './nguoi.js';
import { mucTenZ } from './timnguoi.js';
import { mucTen } from './bot.js';
import { NHOM, dangTim, datKhoa, datNgoai, mucMenu, qsTim } from './suu.js';
import { moTep } from './xem.js';
import { BONG, khop } from './lui.js';
import { moMenu } from './chuot.js';

const MUC = [['tat', 'Tất cả'], ['nguoi', 'Người'], ['tin', 'Tin nhắn'], ['tep', 'Tệp'], ['chu', 'Trong tệp']], TEN = { nguoi: 'Người và nhóm', tin: 'Tin nhắn', tep: 'Tệp', chu: 'Chữ trong tệp và ảnh' }, HET = { nguoi: 'Xem hết người và nhóm', tin: 'Xem hết tin nhắn', tep: 'Xem hết tệp', chu: 'Xem hết chữ trong tệp' }, DV = { tin: 'tin', tep: 'tệp', chu: 'chỗ' };
const LOAITIN = { chu: 'Tin chữ', anh: 'Ảnh, video', link: 'Link', thoai: 'Tin thoại', thu: 'Thư' }, LOAICHU = { tep: 'Tệp', anh: 'Ảnh' };
/** muc: mục đang xem. d: kết quả của mục Tất cả, hoặc { ds, n, kieu, het, roi } của một mục. khoa: phép tìm mà d là kết quả. roi: xem cả chỗ các chữ nằm rời nhau */
const T = { muc: 'tat', roi: false, khoa: '', d: null, ban: false, gap: null }; let luot = 0;
const LOC2 = [['nhac', '', 'Nhắc tên'], ['cam', 'cuoi', 'Cảm xúc']]; /** Đang xem tin nhắc tên mình hay tin được thả cảm xúc */ export const dangLoc = () => T.muc === 'nhac' || T.muc === 'cam';
const chu = () => S.q.trim(), locNg = () => !!(S.tl.nguoi || S.tl.tu || S.tl.den), khoa = m => `${m.r}${m.i ? `.${m.i}` : ''}`, ai = m => (m.self ? 'Bạn' : m.who || (m.ct === 0 ? m.cn : 'Chưa rõ người'));
const dc = (muc = T.muc) => `q=${encodeURIComponent(chu())}&acc=${S.acc}&muc=${muc}${qsTim(S.tl)}${T.roi ? '&roi=1' : ''}`;
/** Bỏ dở việc tìm: xoá trắng ô tìm, sang trang khác */
export const boTim = () => { T.muc = 'tat'; T.roi = false; T.khoa = ''; T.d = null; luot++; clearTimeout(hen); clearTimeout(henYen); $('#rows')?.classList.remove('cho1'); datNgoai([], 'tim'); };

/* ---------- lấy kết quả ---------- */
/* Gõ tới đâu ra tới đó. Người và nhóm: lấy ngay từ danh sách đang có trên máy, rồi máy chủ bù phần còn lại. Tin nhắn, tệp: vào ngay sau.
   Mỗi lần gõ thêm chữ, kết quả đang hiện mà còn khớp thì ở lại tại chỗ, không xoá trắng rồi vẽ lại. */
const TRANG = Math.random().toString(36).slice(2, 12), NHO = new Map(), KHONG = () => ({ n: 0, ds: [] }), PHAN = ['tin', 'tep', 'chu'];
let hen = 0, henYen = 0, yen = true, hoiN = null, GOC = null, lua = 0; // lua: tăng mỗi lần kho đổi, câu trả lời hỏi từ trước lúc đó thì không được nhớ
const tuCua = q => flat(q).split(/[^\p{L}\p{N}]+/u).filter(Boolean), phang = t => ` ${tuCua(t).join(' ')}`;
/** Danh sách trò chuyện lúc chưa tìm: vừa để lọc tên ngay trên máy, vừa để xoá trắng ô tìm là thấy lại liền. Danh sách trò chuyện ẩn thì không giữ. */
export const giuGoc = (khoa, g) => { GOC = khoa.split('|')[1] === 'kin' || !g.ds.length ? null : { khoa, ...g }; };
/** Kho vừa đổi: kết quả đã nhớ không còn đúng. het: có cuộc vừa ẩn, vừa xoá ở máy khác thì danh sách giữ lại cũng bỏ */
export const quenKq = het => { lua++; NHO.clear(); if (!het) return; if (GOC) GOC = { khoa: GOC.khoa, y: GOC.y, n: GOC.n ?? GOC.ds.length, ds: [] }; /* danh sách giữ lại đã cũ, chỉ nhớ chỗ đang xem */ if (!$('#inbox')) { BIET = null; luotG++; } clearTimeout(henG); henG = setTimeout(() => $('#inbox') && napGan().catch(() => {}), 250); };
export const layGoc = khoa => { const g = GOC; GOC = null; return g?.khoa === khoa ? g : null; };
const tenSan = k => {
  const w = tuCua(k).map(x => ` ${x}`), gon = w.join(''); if (!w.length || !GOC) return []; const L = []; for (const c of [...GOC.ds, ...(GOC.db || [])]) { if (c.type > 1 || c.kin || (S.acc && c.acc !== S.acc)) continue; const f = phang(c.name); if (w.every(x => f.includes(x))) L.push([f === gon && c.last_ts ? 0 : c.last_ts ? 1 : 2, c]); }
  return L.sort((a, b) => a[0] - b[0] || b[1].last_ts - a[1].last_ts).slice(0, 4).map(([, c]) => ({ ...c, k: 'c' }));
};
const conKhop = (m, w) => { const f = phang([m.text, m.name, m.who, m.conv_name, m.ten, m.doan, m.cn].filter(Boolean).join(' ')); return w.every(x => f.includes(` ${x}`)); };
/** Thứ hiện ngay lúc vừa gõ, chưa cần hỏi máy chủ */
const tamHien = k => { // chỉ mang sang khi vẫn đang lọc y như cũ, và chỉ những dòng của tài khoản đang xem
  const loc = `${qsTim(S.tl)}|${T.roi}`, cu = T.d?.nguoi && T.d.loc === loc && (!T.d.acc || T.d.acc === S.acc) ? T.d : null, cung = m => !S.acc || m.acc === S.acc, moi = flat(k), truoc = cu ? flat(cu.q) : '', w = tuCua(k), hep = cu && moi.startsWith(truoc), rong = cu && !hep && truoc.startsWith(moi), d = { q: k, acc: S.acc, loc, cho: true, choN: true, nguoi: KHONG() }, co = new Set(), N = [];
  if (!locNg()) for (const x of [...tenSan(k), ...(hep || rong ? cu.nguoi.ds.filter(x => { const f = phang([x.name, x.ten, x.dc, x.gz].filter(Boolean).join(' ')); return cung(x) && w.every(y => f.includes(` ${y}`)); }) : [])]) { const i = x.k === 'c' ? x.id : `${x.acc} ${x.uid || x.dc}`; if (!co.has(i)) { co.add(i); N.push(x); } } d.nguoi.ds = N.slice(0, 4); d.nguoi.n = d.nguoi.ds.length; const mot = w.join('').length < 2 && !S.tl.nguoi;
  for (const p of PHAN) { d[p] = KHONG(); if (!mot && (hep || rong)) d[p].ds = cu[p].ds.filter(m => cung(m) && (rong || conKhop(m, w))); d[p].n = d[p].ds.length; } return d;
};
/** Đang gõ dở một từ thì đợi thêm chút: chữ cuối mới có một ký tự thì gần như tin nào cũng khớp, tìm vừa lâu vừa vô ích */
const doiGo = k => { const w = tuCua(k), n = (w.at(-1) || '').length; return w.length > 1 && n < 2 ? 260 : n < 3 ? 130 : 50; };
const nhoKq = (q, d, l) => { if (l !== lua || /^\d{4}$/.test(chu())) return; NHO.delete(q); NHO.set(q, { luc: Date.now(), d }); if (NHO.size > 40) NHO.delete(NHO.keys().next().value); };
const nguoiVe = async (s, q) => { // mỗi lúc chỉ một câu hỏi tên trên đường: mạng chậm thì bỏ qua mấy chữ ở giữa, hỏi thẳng chữ mới nhất
  if (hoiN) { await Promise.race([hoiN.catch(() => {}), new Promise(r => setTimeout(r, 1500))]); if (s !== luot) return null; } const p = hoiN = api(`tim?${q}&chi=nguoi`); try { return await p; } finally { if (hoiN === p) hoiN = null; }
};
/** App vừa bật lại nên sổ người viết mail chưa dựng xong: lát nữa hỏi lại phần người, xong mới nhớ kết quả */
const buNguoi = async (s, q, d, l) => { while (d.chua) { await new Promise(r => setTimeout(r, 1200)); const x = s === luot && await nguoiVe(s, q).catch(() => null); if (!x || s !== luot) return; d.nguoi = x.nguoi; d.chua = x.chua; ghiMon(); veTim(); } nhoKq(q, d, l); };
const haiPhan = async (s, k, q, go) => {
  const d = T.d, tu = tuCua(k).join('').length, mot = tu < 2 && !S.tl.nguoi, ten = locNg() ? Promise.resolve({ nguoi: KHONG(), mot: mot && tu > 0 }) : nguoiVe(s, q), l = lua; let loiN = null;
  const N = ten.then(x => { if (!x || s !== luot) return; d.nguoi = x.nguoi; d.mot = x.mot; d.chua = x.chua; d.choN = false; if (x.mot) d.cho = false; ghiMon(); veTim(); }, e => { loiN = e; if (s === luot) { d.choN = false; veTim(); } });
  if (go) await new Promise(r => { clearTimeout(hen); hen = setTimeout(r, doiGo(k)); T.gap = r; }); if (s !== luot) return false; let M;
  if (!mot) try { M = await api(`tim?${q}&chi=tin&ma=${TRANG}.${s}`); } catch (e) { if (s === luot) { d.cho = false; d.hong = e.message; veTim(); } throw e; }
  await Promise.race([N, new Promise(r => setTimeout(r, 500))]); if (s !== luot) return false; if (M?.cu) { d.cho = false; d.hong = 'cu'; veTim(); return false; } /* không thể xảy ra, nhưng có thì phải bấm tìm lại được chứ không đứng đợi hoài */ for (const p of PHAN) d[p] = M ? M[p] : KHONG(); d.cho = false; ghiMon(); veTim(); await N; if (loiN) throw loiN; if (s === luot) { if (d.chua) buNguoi(s, q, d, l); else nhoKq(q, d, l); } return true;
};
/** go: đang gõ. giu: có tin mới tới mà vẫn đang xem phép tìm cũ thì giữ nguyên danh sách, để dòng không tự nhảy dưới tay. Trả false khi người dùng đã gõ chữ khác. */
export const napTim = async (giu, go) => {
  if (chu() && dangLoc()) boTim(); const q = dc(), k = chu(), e = $('#rows'); if (giu) quenKq(); if (T.d && T.khoa === q && (giu || go)) { veTim(); return true; } if (T.d?.cho && T.khoa === q) { T.gap?.(); return true; }
  const s = ++luot; T.khoa = q; T.ban = false; yen = !go; clearTimeout(henYen); if (go) mucSo('', {}); /* số gõ dở lúc nãy thì khỏi hỏi Zalo nữa */ if (go) henYen = setTimeout(() => { yen = true; if (s === luot && dauSo()) veTim(); }, 260);
  if (T.muc === 'tat') { e?.classList.remove('cho1'); const c = NHO.get(q); if (c && Date.now() - c.luc < 6e4) { T.d = c.d; ghiMon(); veTim(); return true; } T.d = tamHien(k); ghiMon(); veTim(); return haiPhan(s, k, q, go); }
  if (T.d?.nguoi) T.d = null; if (!T.d) veTim(); T.ban = true; const t = setTimeout(() => { if (s === luot) e?.classList.add('cho1'); }, 200);
  try { if (go && T.muc !== 'nguoi') { await new Promise(r => { clearTimeout(hen); hen = setTimeout(r, doiGo(k)); }); if (s !== luot) return false; } const d = await api(`tim?${q}&ma=${TRANG}.${s}`); if (s !== luot || d.cu) return false; T.d = d; d.q = k; ghiMon(); veTim(); if (d.chua) setTimeout(() => { if (s === luot && T.khoa === q) { T.khoa = ''; napTim(true).catch(() => {}); } }, 1200); return true; } catch (x) { if (s === luot) T.khoa = ''; throw x; } finally { clearTimeout(t); if (s === luot) { T.ban = false; e?.classList.remove('cho1'); } }
};
/** Kết quả đang giữ đúng là của chữ và bộ lọc này, chưa có tin mới nào làm nó cũ đi */
export const conKq = () => !!T.d && !T.d.cho && !T.ban && T.khoa === dc();
/** Vừa ẩn một cuộc trò chuyện thì bỏ ngay những dòng của nó đang hiện trong kết quả */
export const boCuoc = id => { quenKq(); boBiet(id); const { d } = T, con = l => l.filter(m => (m.k === 'c' ? m.id : m.conv) !== id); if (GOC) for (const x of ['ds', 'db']) GOC[x] = (GOC[x] || []).filter(c => c.id !== id); if (!d) return; for (const x of d.nguoi ? [d.nguoi, d.tin, d.tep, d.chu] : [d]) x.ds = con(x.ds); luot++; T.khoa = ''; T.ban = false; if (d.nguoi) d.cho = d.choN = true; else if (!d.ds.length) T.d = null; if (T.d) ghiMon(); veTim(); }; // số đếm không còn đúng: lần rows() ngay sau đó tìm lại từ đầu
const ghiMon = () => { const d = T.d, L = T.muc === 'tat' ? [...d.tep.ds, ...d.chu.ds] : T.muc === 'tep' || T.muc === 'chu' ? d.ds : []; datNgoai(L.map(m => ({ ...m, ten: m.ten || '' })), 'tim'); S.ds = (T.muc === 'tat' ? d.nguoi.ds : T.muc === 'nguoi' ? d.ds : []).filter(x => x.k === 'c'); S.dsHet = true; };
/** Cuộn gần tới đáy thì lấy thêm */
export const themTim = async () => {
  const d = T.d; if (T.ban || !d || T.muc === 'tat' || d.het || !d.ds.length || T.khoa !== dc()) return; T.ban = true; const s = luot, c = d.ds.at(-1);
  try { const x = await api(`tim?${T.khoa}${T.muc === 'tep' ? `&off=${d.ds.length}` : `&truoc=${c.ts}&r=${c.r}`}&ma=${TRANG}.${s}`); if (s !== luot || x.cu) return; const co = new Set(d.ds.map(khoa)); d.ds.push(...x.ds.filter(m => !co.has(khoa(m)))); d.het = x.het || !x.ds.length; d.roi = x.roi; ghiMon(); veTim(); } finally { if (s === luot) T.ban = false; }
};

/* ---------- từng dòng ---------- */
const to = s => dam(String(s || ''), S.q, Infinity), dauR = a => (S.acc ? '' : `<span class="tkr" title="${esc(acc(a).name)}">${dauTk(acc(a))}</span>`);
const dong = (x, hinh, ten, gio, phu, a, nutX = '') => `<div class="itw"><button class="it" ${x}>${hinh}<span class="d1"><h3>${ten}</h3><span class="sm dim${nutX ? ' gx' : ''}">${gio}</span></span><span class="d1"><span class="s">${phu}</span><span class="m2">${dauR(a)}</span></span></button>${nutX}</div>`;
const nhomChung = (l, n = l.length) => (l.length ? `Nhóm chung: ${l.map(esc).join(', ')}${n > l.length ? ` và ${so(n - l.length)} nhóm nữa` : ''}` : '');
const oNguoi = x => {
  const gc = x.gc ? `Ghi chú: ${to(x.gc)}` : '';
  if (x.k === 'mail') return dong(`data-a="timng" data-v="${esc(x.dc)}" data-n="${esc(x.ten)}" title="Xem mọi thư của người này"`, avThu(x.ten), to(x.ten), x.ts ? tm(x.ts) : '', gc || (x.ten === x.dc ? 'Mail' : to(x.dc)), x.acc);
  if (x.k === 'ng') return dong(`data-a="xemng" data-v="${esc(`${x.acc} ${x.uid}`)}" data-n="${esc(x.ten)}"`, av({ name: x.ten, anh: x.anh }), to(x.ten), '', gc || (x.gz ? `Tên Zalo: ${to(x.gz)}` : nhomChung(x.nhom, x.sn)), x.acc);
  const phu = gc ? gc : x.gz ? `Tên Zalo: ${to(x.gz)}` : x.sdt ? `<b>${esc(x.sdt)}</b>${x.giu ? ', số app đã lưu' : ''}` : x.type ? (x.sl ? `Nhóm, ${so(x.sl)} người` : 'Nhóm') : x.nhom?.length ? nhomChung(x.nhom) : x.last_ts ? `${x.last_self ? 'Bạn: ' : ''}${bieuH(x.last || '', x.id)}` : 'Chưa có tin';
  return dong(`data-a="mo" data-v="${esc(x.id)}"${S.conv === x.id ? ' aria-current="true"' : ''}`, x.type ? av(x) : `<span class="avw" data-tc="${esc(x.id)}">${av(x)}${chamHD(x.id)}</span>`, to(x.name), x.last_ts ? tm(x.last_ts) : '', phu, x.acc, nut('htmenu', 'cham', `Thao tác với ${x.name}`, x.id, ' itm'));
};
/** Tin của mình được thả cảm xúc: hình và số lượt đứng trước chữ của tin */
const thaCx = l => { const L = l.filter(c => c.n > c.me), n = L.reduce((a, c) => a + c.n - c.me, 0); return `<span class="cx1" title="${esc(L.map(c => `${c.i} ${c.ai.filter((_, k) => !(c.me && !k)).join(', ')}`).join('\n'))}">${L.slice(0, 3).map(c => esc(c.i)).join('')}${n > 1 ? ` ${so(n)}` : ''}</span>`; };
const oTin = m => {
  const thu = m.type === 2, tk = m.nh || S.q, chuM = m.nghe ? m.text : m.text || m.name || NHAN[m.kind] || '', x = `data-a="mo" data-v="${esc(m.conv)}" data-r="${m.r}"`;
  if (thu) return dong(x, avThu(m.self ? 'Bạn' : m.who || m.conv_name), m.self ? 'Bạn' : to(m.who || m.conv_name), tm(m.ts), `<b class="td">${to(m.name || m.conv_name)}</b> ${dam(chuM, S.q, m.dau ? Infinity : 24)}`, m.acc);
  return dong(x, av({ name: m.conv_name, type: m.type, anh: m.anh }), esc(m.conv_name), tm(m.ts), `${m.cx ? thaCx(m.cx) : m.self ? 'Bạn: ' : m.who && !(m.type === 0 && m.who === m.conv_name) ? `${esc(m.who)}: ` : ''}${m.nghe ? `<span class="nghe1">${ic('mic')}</span>` : m.kind === 'photo' || m.kind === 'video' ? `<span class="nghe1">${ic('anh')}</span>` : ''}${m.dau ? bieuH(chuM, m.conv) : dam(bieu(chuM, m.conv), tk, Math.max(4, 32 - Math.min(tk.length, 16) - (m.self ? 5 : m.type ? (m.who || '').length + 2 : 0)))}`, m.acc); /* cột hẹp: chữ khớp phải nằm trong phần nhìn thấy, sau tên người gửi */
};
const nutToi = m => `<button class="ib tmn" data-a="mo" data-v="${esc(m.conv)}" data-r="${m.r}" aria-label="Tới tin nhắn" title="Tới tin nhắn">${ic('zalo')}</button>`;
const mon = (m, k, a, hinh, ten, duoi) => `<div class="ot" data-k="${khoa(m)}"><button class="otm" data-a="${a}" data-v="${khoa(m)}">${hinh}<span class="grow"><b>${ten}</b>${duoi}</span><span class="tmp1"><span class="sm dim">${tm(m.ts)}</span>${dauR(m.acc)}</span></button><span class="tmx">${nutToi(m)}${m.nhieu ? '' : nut('tmmenu', 'cham', 'Thao tác khác', khoa(m))}</span></div>`;
const phu = (m, dau = '') => `<small class="ph">${[dau, esc(ai(m))].filter(Boolean).join(', ')}${m.ct === 0 && !m.self ? '' : `<span class="cvn">${esc(m.cn)}</span>`}</small>`;
const oTep = m => mon(m, 'tep', 'tmtep', hinhTep(m.ten), to(m.ten), `${phu(m, mb(m.size))}${m.text ? `<small class="dg">${dam(m.text, S.q)}</small>` : ''}`);
const cho = m => (m.trang ? `Trang ${so(m.trang)}` : m.sheet ? `Sheet ${esc(m.sheet)}` : '');
const oChu = m => (m.kind === 'photo' ? mon(m, 'chu', 'tmchu', `<span class="ex co"><img src="/t/${m.r}" loading="lazy" decoding="async" alt=""></span>`, m.text ? bieuH(m.text, m.conv) : 'Ảnh', `<small class="dg">${dam(m.doan, S.q)}</small>${phu(m)}`) : mon(m, 'chu', 'tmchu', hinhTep(m.nhieu ? m.ten.split(', ')[0] : m.ten), `${esc(m.nhieu ? `Một trong ${m.nhieu} tệp: ${m.ten}` : m.ten)}`, `<small class="dg">${dam(m.doan, S.q)}</small>${phu(m, cho(m))}`));
const O = { nguoi: oNguoi, tin: oTin, tep: oTep, chu: oChu }, khoi = (muc, ds) => (muc === 'tep' || muc === 'chu' ? `<div class="ots tmo">${ds.map(O[muc]).join('')}</div>` : ds.map(O[muc]).join(''));

/* ---------- vẽ ---------- */
const dem = n => (n >= 100 ? '99+' : so(n));
/** Hàng mục dưới ô tìm, đứng đúng chỗ của hàng Tất cả, Chưa đọc, Chờ trả lời */
export const tabTim = () => MUC.map(([k, t]) => `<button data-a="timmuc" data-v="${k}" aria-pressed="${T.muc === k}">${t}</button>`).join('');
/** Nút lọc của mục đang xem. Mục Tất cả chỉ hiện khi đang lọc, cho đỡ tốn chỗ. */
export const locTim = () => {
  if (T.muc === 'nguoi' || dangLoc() || (T.muc === 'tat' && !locNg())) return ''; const K = T.muc === 'tep' ? T.d?.kieu?.length > 1 || S.tl.loai ? Object.fromEntries((T.d?.kieu || []).map(k => [k.k, `${NHOM[k.k] || k.k} (${so(k.n)})`])) : null : T.muc === 'tin' ? LOAITIN : T.muc === 'chu' ? LOAICHU : null;
  return dangTim('hop', S.tl, () => ({ acc: S.acc, q: chu(), muc: T.muc, ...(T.roi ? { roi: 1 } : {}) }), () => { T.roi = false; return H1.rows(); }, { kieu: K, duong: 'tim/loc' });
};
/** app.js gắn hàm vẽ lại danh sách vào đây. sach: xoá trắng chữ và bộ lọc */
export const H1 = { rows: () => {}, sach: () => {} };
const trong1 = () => {
  const k = chu(), loc = locNg() || S.tl.loai, nut1 = [loc && '<button class="b" data-a="timbo">Bỏ hết lọc</button>', T.muc !== 'tat' && !loc && '<button class="b" data-a="timmuc" data-v="tat">Xem mục Tất cả</button>', S.acc && '<button class="b" data-a="timkhap">Tìm ở mọi tài khoản</button>', ST.ai?.co && `<button class="b" data-a="hoi" data-v="${esc(k)}">${ic('hoi')}Hỏi trợ lý</button>`].filter(Boolean).join('');
  return `<div class="trong2">${ic('tim')}<p>${{ tat: 'Không có gì', nguoi: 'Không có người hay nhóm nào', tin: 'Không có tin nhắn nào', tep: 'Không có tệp nào có tên', chu: 'Không có tệp hay ảnh nào có chữ' }[T.muc]} khớp với <strong>${esc(k)}</strong>${S.acc ? ` trong ${esc(acc(S.acc).name)}` : ''}.</p>${T.muc === 'chu' ? '<p class="sm">App tìm được trong PDF, Word, Excel, PowerPoint, tệp chữ và ảnh có chữ. Bản vẽ CAD và tệp nén thì chưa.</p>' : ''}<div class="row wrap giua2">${nut1}</div></div>`;
};
const CHO = '<p class="dim top0 tmcho" role="status">Đang tìm<span class="dots"></span></p>';
/** Ô nối tới số điện thoại, tên Telegram: phải hỏi ra ngoài nên đợi gõ xong mới hỏi */
const dauSo = () => !locNg() && ['tat', 'nguoi'].includes(T.muc) && (laSdt(chu()) || mucTen(chu()) || mucTenZ(chu(), S.acc));
/** Nội dung danh sách khi đang tìm */
export const trangTim = () => {
  const k = chu(), d = T.d; if (!k) return dangLoc() ? trangLoc() : trangGan(); if (!d) return CHO; const sdt = !locNg() && laSdt(k), dauN = !yen || d.q !== k || d.choN || locNg() || !['tat', 'nguoi'].includes(T.muc) ? '' : `${mucTen(k)}${mucTenZ(k, S.acc)}${sdt ? mucSo(k, { id: S.acc, bo: new Set(S.ds.filter(c => c.sdt === sdt && !c.giu).map(c => c.acc)), co: new Set(S.ds.filter(c => c.sdt === sdt).map(c => c.id)), ve: () => { if (chu() === k) veTim(); } }) : ''}`;
  if (T.muc === 'tat') {
    const L = ['nguoi', 'tin', 'tep', 'chu'].filter(m => d[m].ds.length), dang = m => (m === 'nguoi' ? d.choN : d.cho || !!d.hong); // dang: máy chủ chưa trả lời thì chưa biết có bao nhiêu
    const them = d.mot ? '<p class="sm dim giua1">Gõ thêm chữ để tìm trong tin nhắn và tệp</p>' : d.hong ? '<p class="sm dim giua1">Chưa tìm được trong tin nhắn và tệp. <button class="lk" data-a="timlai">Tìm lại</button></p>' : d.cho ? CHO : ''; if (!L.length) return dauN + (sdt && !d.cho ? (yen && !d.choN ? '' : CHO) : them || (d.choN || d.chua ? CHO : trong1()));
    return dauN + L.map(m => `<section class="tmk"><h2 class="tmh"><button data-a="timmuc" data-v="${m}">${TEN[m]}${dang(m) ? '' : ` <span class="dim">(${dem(d[m].n)})</span>`}</button></h2>${khoi(m, d[m].ds)}${dang(m) ? '' : d[m].n > d[m].ds.length ? `<button class="tmhet" data-a="timmuc" data-v="${m}">${HET[m]}${ic('vao')}</button>` : d[m].roi ? `<button class="tmhet" data-a="timroi" data-v="${m}">Thêm ${dem(d[m].roi)} ${DV[m]} có đủ chữ, nằm rời nhau${ic('vao')}</button>` : ''}</section>`).join('') + them;
  }
  if (!d.ds.length) return dauN + (sdt && T.muc === 'nguoi' ? (d.q === k ? '' : CHO) : d.chua ? CHO : trong1()); const roi = T.roi ? '<p class="kq2 sm dim tmr"><span>Đang tính cả chỗ các chữ nằm rời nhau.</span><button class="lk" data-a="timroi">Chỉ xem chỗ liền nhau</button></p>' : d.roi && d.het ? `<p class="kq2 sm dim tmr"><span>Còn ${dem(d.roi)} ${DV[T.muc]} có đủ các chữ này nhưng nằm rời nhau.</span><button class="lk" data-a="timroi" data-v="${T.muc}">Xem luôn</button></p>` : '';
  return `${dauN}<section class="tmk">${T.roi ? roi : ''}${khoi(T.muc, d.ds)}${d.het ? (T.roi ? '' : roi || '') : '<p class="sm dim giua1">Đang lấy thêm</p>'}</section>`;
};
const veTim = () => { if (chu() || S.tim) H1.ve?.(); };
/** Vẽ kết quả vào danh sách. Không có gì đổi thì để yên cho khỏi nháy hình; đang đi bằng phím mũi tên thì giữ đúng dòng đang đứng. */
let phim = false; for (const x of ['keydown', 'pointerdown']) document.addEventListener(x, () => { phim = x === 'keydown'; }, { capture: true, passive: true });
export const veKq = e => {
  const h = trangTim(); if (e.firstElementChild?.kq === h) return; const x = document.activeElement, o = e.contains(x) && x.dataset ? [x.dataset.a, x.dataset.v, x.dataset.r].join('|') : null; e.innerHTML = h; if (e.firstElementChild) e.firstElementChild.kq = h;
  if (o !== null) (nutKq().find(y => [y.dataset.a, y.dataset.v, y.dataset.r].join('|') === o) || (phim && $('#q')))?.focus?.({ preventScroll: true });
};

/* ---------- mở kết quả ---------- */
const timM = k => (T.muc === 'tat' ? [...(T.d?.tep.ds || []), ...(T.d?.chu.ds || [])] : T.d?.ds || []).filter(m => khoa(m) === k), chuM = k => timM(k).find(m => m.doan !== undefined), dsChu = () => (T.muc === 'tat' ? T.d.chu.ds : T.d.ds);
/** Word, Excel, PowerPoint: app chưa vẽ được tệp, nên cho xem ngay mọi chỗ khớp, cần thì mới mở bằng phần mềm của máy */
const moCho = async m => {
  const q = chu(), d = await api(`tim/cho?r=${m.r}&q=${encodeURIComponent(q)}`), bang = d.ds.some(x => x.sheet !== undefined); let truoc = '';
  const muc = x => { const t = x.sheet !== undefined ? `Sheet ${esc(x.sheet)}` : x.trang ? `Trang ${so(x.trang)}` : ''; if (t === truoc) return ''; truoc = t; return t ? `<h3 class="sm dim">${t}</h3>` : ''; };
  dlg(esc(m.ten), `<p class="sm dim">${d.lien ? `${so(d.n)} chỗ có “${esc(q)}”` : `Không có chỗ nào viết liền “${esc(q)}”. ${so(d.ds.length)} chỗ có các chữ này`}${d.n > d.ds.length && d.ds.length >= 40 ? `, hiện ${so(d.ds.length)} chỗ đầu` : ''}. ${esc(ai(m))} gửi ${esc(tm(m.ts))}, ${esc(m.cn)}.</p><div class="tcd${bang ? ' bang1' : ''}" data-xem>${d.ds.map(x => `${muc(x)}<p>${dam(x.doan, q, Infinity)}</p>`).join('')}</div><div class="row wrap"><button class="b p" data-a="tmtep" data-v="${khoa(m)}">${ic('file')}Mở tệp</button><button class="b" data-a="mo" data-v="${esc(m.conv)}" data-r="${m.r}">${ic('zalo')}Tới tin nhắn</button></div>`, 'tcho');
};
const moChu = k => {
  const m = chuM(k); if (!m) return; const q = chu();
  if (m.kind === 'photo') { const l = dsChu().filter(x => x.kind === 'photo'); return xemAnh(m.r, l.map(x => ({ ...x, i: undefined })), { tim: q }, {}); }
  if (m.nhieu) return H1.mo(m.conv, m.r); if (/\.pdf$/i.test(m.ten)) return moTep(m.r, m.i || 0, { ...m, trang: m.trang || 1, tim: m.khop, thu: m.ct === 2 }); return moCho(m);
};

/* ---------- trang tìm lúc chưa gõ chữ: người và nhóm vừa tìm, lọc tin nhắn ---------- */
/* Bấm vào ô tìm thì cả cột danh sách thành trang tìm như Zalo, S.tim là đang mở. Đóng bằng nút Đóng, Esc hay nút lùi đều qua dongTim.
   Máy này chỉ nhớ mã cuộc trò chuyện, tên và ảnh hỏi lại máy chủ mỗi lần mở, nên cuộc vừa ẩn không bao giờ còn tên ở đây. Riêng người viết mail thì nhớ { dc, ten, acc }. */
const GAN = 'mm.vuatim', TOI_GAN = 30, HIEN_GAN = 10, khoaG = x => (typeof x === 'string' ? x : `mail ${x.dc}`), gan = () => { try { const l = JSON.parse(localStorage[GAN] || '[]'); return Array.isArray(l) ? l : []; } catch { return []; } }, datGan = l => { if (l.length) localStorage[GAN] = JSON.stringify(l.slice(0, TOI_GAN)); else delete localStorage[GAN]; };
const nhoGan = x => { datGan([x, ...gan().filter(y => khoaG(y) !== khoaG(x))]); if (typeof x === 'string' && !BIET?.has(x)) napGan().catch(() => {}); /* người mới vào danh sách thì hỏi tên ngay, xoá chữ tìm là thấy */ }; let BIET = null, luotG = 0, henG = 0, hongG = false, dangDoi = null; // BIET: mã → cuộc trò chuyện, theo câu trả lời gần nhất của máy chủ
const boBiet = id => { BIET?.delete(id); const l = gan(), c = l.filter(x => x !== id); if (c.length < l.length) datGan(c); };
/** Hỏi tên và ảnh của những cuộc đang nhớ. Gọi sẵn lúc mở Hộp thư để bấm vào ô tìm là có liền. */
export const napGan = async () => {
  await (dangDoi ??= doiGan().finally(() => { dangDoi = null; })); const s = ++luotG, ids = gan().filter(x => typeof x === 'string'), d = ids.length ? await api(`tim/gan?ids=${encodeURIComponent(JSON.stringify(ids))}`).catch(e => { if (s === luotG && !BIET) { hongG = true; veTim(); } throw e; }) : { ds: [] }; if (s !== luotG) return; hongG = false; BIET = new Map(d.ds.map(c => [c.id, c])); nhoCuoc(d.ds); veTim();
};
/** Bản trước nhớ chữ đã gõ. Chữ nào chỉ đúng một người hay một nhóm mang tên đó thì đổi thành người đó, còn lại bỏ, không đoán. Làm một lần. */
const doiGan = async () => {
  const cu = localStorage['mm.timgan']; if (cu === undefined) return; let W, hong = false; try { W = JSON.parse(cu); } catch { delete localStorage['mm.timgan']; return; } const o = [];
  for (const w of Array.isArray(W) ? W.slice(0, 8) : []) { const k = tuCua(String(w)), d = k.length && await api(`tim?q=${encodeURIComponent(w)}&muc=nguoi`).catch(() => { hong = true; return null; }), l = (d?.ds || []).filter(x => x.k === 'c' && k.every(y => tuCua(x.name).includes(y))); if (l.length === 1 && !o.includes(l[0].id)) o.push(l[0].id); }
  if (localStorage['mm.timgan'] === undefined) return; /* vừa đăng xuất */ if (!hong) delete localStorage['mm.timgan']; /* máy chủ chưa trả lời thì lần sau làm lại */ const co = gan(); datGan([...co, ...o.filter(x => !co.includes(x))]);
};
/** Đang ở trang tìm mà chưa gõ gì, chưa lọc gì */
const trongO = () => S.tim && !chu() && !dangLoc();
/** Mở, đóng trang tìm: đổi khung ngay, rồi mới vẽ danh sách */
export const khungTim = () => { const e = $('#inbox'); if (!e || e.classList.contains('tim') === !!S.tim) return; e.classList.toggle('tim', !!S.tim); if (!S.tim && document.activeElement === $('#q')) $('#q').blur(); khop(); };
export const moTim = () => { if (S.tim) return; S.tim = true; khungTim(); const p = H1.rows(); napGan().catch(() => {}); return p; };
let vuaDong = 0; document.addEventListener('click', e => { if (Date.now() - vuaDong < (e.detail > 1 ? 700 : 350) && (e.target.closest('#list .top') || (e.detail > 1 && e.target.closest('#rows')))) { e.stopPropagation(); e.preventDefault(); } }, true); // bấm đúp nút Đóng hay một người vừa tìm: cú thứ hai không được rơi vào nút +, vào cuộc khác vừa hiện ra ngay chỗ đó
export const dongTim = () => { if (!S.tim) return; S.tim = false; vuaDong = Date.now(); H1.sach(); khungTim(); $('#q')?.blur(); return H1.rows(); };
/** Lớp của nút lùi. Điện thoại đang mở một cuộc thì trang tìm nằm khuất phía sau, không tính. S.tim là 'trang' khi đi từ chỗ khác tới (Mọi tin người này gửi): lùi thì về chỗ đó luôn, S.timE là bước của trang tìm. */
export const lopTim = [() => (S.tim && (S.tim !== 'trang' || (history.state?.e ?? 0) < S.timE) && $('#inbox') && (BONG ? S.bds === true : innerWidth >= 900 || !S.conv) ? 1 : 0), () => { const p = dongTim(); lam(() => p)(); /* đóng xong ngay, không bắt nút lùi đợi mạng */ }];
const oGan = x => {
  const k = khoaG(x), c = typeof x === 'string' ? BIET?.get(x) : x, thu = c.type === 2, ten = thu ? c.khach || c.name : c.name || c.ten, a = c.acc;
  return `<div class="itw gan1"><button class="it" data-a="ganmo" data-v="${esc(k)}">${thu || c.dc ? avThu(ten) : av(c)}<span class="gnt"><h3>${esc(ten)}</h3>${thu ? `<span class="sm dim">${esc(c.name)}</span>` : ''}</span>${dauR(a)}</button>${nut('ganbo', 'x', `Bỏ ${ten} khỏi tìm gần đây`, k)}</div>`;
};
const chipLoc = () => (S.acc && acc(S.acc).kind === 'mail' ? '' : `<div class="lcn" role="group" aria-label="Lọc tin nhắn">${LOC2.map(([k, i, t]) => `<button class="b" data-a="timloc" data-v="${k}" aria-pressed="${T.muc === k}">${i ? ic(i) : '<b aria-hidden="true">@</b>'}${t}</button>`).join('')}</div>`);
const hopG = x => x.accs || [x.acc]; // người viết mail: mọi hộp thư có thư của người đó
const trangGan = () => {
  const c = chipLoc(), cho = !BIET && gan().some(x => typeof x === 'string'), L = gan().filter(x => (typeof x === 'string' ? BIET?.has(x) : ST.accs.some(a => hopG(x).includes(a.id))) && (!S.acc || (typeof x === 'string' ? BIET.get(x).acc === S.acc : hopG(x).includes(S.acc)))).slice(0, HIEN_GAN);
  return `<section class="gns"><h2 class="gnh gnx"><span class="grow">Tìm gần đây</span>${L.length ? '<button type="button" class="b q" data-a="ganhet">Xoá hết</button>' : ''}</h2>${L.map(oGan).join('')}${cho ? `<p class="sm dim gn0">${hongG ? 'Chưa tải được danh sách này, mạng đang chập chờn.' : 'Đang tải<span class="dots"></span>'}</p>` : L.length ? '' : '<p class="sm dim gn0">Người và nhóm mở từ ô tìm sẽ nằm ở đây.</p>'}</section>${c ? `<section class="gns"><h2 class="gnh">Lọc tin nhắn</h2>${c}</section>` : ''}`;
};
const trangLoc = () => {
  const d = T.d, dau = `<section class="gns">${chipLoc()}</section>`; if (!d) return dau + CHO; if (d.ds.length) return `${dau}<section class="tmk">${d.ds.map(oTin).join('')}${d.het ? '' : '<p class="sm dim giua1">Đang lấy thêm</p>'}</section>`;
  return `${dau}<div class="trong2">${ic(T.muc === 'cam' ? 'cuoi' : 'nguoi')}<p>${T.muc === 'cam' ? 'Chưa có tin nào của bạn được thả cảm xúc' : 'Chưa có tin nhóm nào nhắc tên bạn'}${S.acc ? ` trong ${esc(acc(S.acc).name)}` : ''}.</p></div>`;
};
let amLuc = 0; document.addEventListener('focusin', e => { if (e.target.id === 'q') { moTim(); if (Date.now() - amLuc > 6e4) { amLuc = Date.now(); api('tim/am').catch(() => {}); } /* đọc sẵn mục lục trong lúc còn chưa gõ */ } else if (trongO() && !NGOAI(e.target)) dongTim(); });
/* Chưa gõ gì mà bấm sang chỗ khác thì trang tìm tự đóng, danh sách trò chuyện hiện lại. Đã có kết quả hay đang lọc thì để yên. */
const NGOAI = e => e.closest?.('#list,#menu,#toast,dialog'); document.addEventListener('pointerdown', e => { if (trongO() && !NGOAI(e.target)) dongTim(); }, true); document.addEventListener('click', e => { if (e.target.id === 'q') moTim(); }); // Safari bấm nút không lấy con trỏ khỏi ô tìm, nên chạm lại ô tìm có khi không còn focusin
/** Mở một cuộc trò chuyện, một người từ kết quả thì nhớ lại. Người chưa nhắn lần nào thì nhớ luôn mã cuộc trò chuyện sẽ có. Tin của một người viết mail thì đã nhớ người đó rồi. */
document.addEventListener('click', e => {
  const b = S.tim && chu() && e.target.closest('#rows') && e.target.closest('[data-a=mo],[data-a=xemng],[data-a=timng]'); if (!b) return; const { a, v, n } = b.dataset;
  if (a === 'timng') { const x = [...(T.d?.nguoi?.ds || []), ...(T.d?.ds || [])].find(x => x.dc === v); nhoGan({ dc: v, ten: n || v, acc: x?.acc || S.acc, ...(x?.accs?.length > 1 && { accs: x.accs }) }); } else if (a === 'xemng') nhoGan(v.replace(' ', ':0:')); else if (!(S.tl.nguoi && /^m\d+:/.test(v))) nhoGan(v);
}, true);
/* Phím mũi tên đi từ ô tìm xuống từng dòng, Enter thì tìm ngay khỏi đợi, Esc thì đóng trang tìm */
const nutKq = () => [...document.querySelectorAll('#rows .it,#rows .otm,#rows .tmhet,#rows .dbn,#rows .lcn button')];
document.addEventListener('keydown', e => {
  const x = e.target, o = x.id === 'q'; if (!S.tim || e.isComposing) return; if (e.key === 'Escape') { if (D.open || moMenu() || S.chon || !(x === document.body || x.closest?.('#list'))) return; e.preventDefault(); return dongTim(); }
  if (o && e.key === 'Enter' && chu()) return H1.ngay?.(); if (!['ArrowDown', 'ArrowUp'].includes(e.key) || (!o && !x.closest?.('#rows'))) return;
  const L = nutKq(), i = L.indexOf(x), j = e.key === 'ArrowDown' ? i + 1 : i - 1; if (o && e.key === 'ArrowUp') return; e.preventDefault(); if (j < 0) return $('#q').focus(); L[j]?.focus(); L[j]?.scrollIntoView({ block: 'nearest' });
});
export const xoaGan = () => { boTim(); S.tim = false; S.q = ''; BIET = null; luotG++; clearTimeout(henG); datGan([]); delete localStorage['mm.timgan']; };

export const ATM = {
  timlai: () => { T.khoa = ''; return H1.rows(); }, timmuc: x => { if (T.muc === x) return; const cu = T.d?.[x]; T.muc = x; T.roi = false; T.d = cu?.ds?.length ? { ds: [...cu.ds], het: false } : null; /* mấy dòng đang thấy thì hiện tiếp trong lúc lấy phần còn lại */ S.tl.loai = ''; $('#list').scrollTop = 0; veTim(); return H1.rows(); },
  timroi: x => { T.roi = !!x; if (x) T.muc = x; T.d = null; $('#list').scrollTop = 0; veTim(); return H1.rows(); }, timbo: () => { S.tl = {}; return H1.rows(); }, timkhap: () => H1.khap(),
  /** Mọi tin, thư của một người ở mọi nơi. x: mã tài khoản hoặc địa chỉ mail, tên nằm ở data-n hoặc sau dấu cách đầu tiên */
  timng: (x, e) => { anMenu(); if (D.open) D.close(); const i = x.indexOf(' '), k = i > 0 ? x.slice(0, i) : x, ten = (i > 0 ? x.slice(i + 1) : e?.dataset?.n) || k; datKhoa(k, ten); T.muc = 'tin'; T.roi = false; T.d = null; S.tl = { nguoi: k }; return H1.tim(ten); },
  tmtep: k => { const m = timM(k)[0]; if (m) return moTep(m.r, m.i || 0, { ...m, thu: m.ct === 2 }); }, tmchu: k => moChu(k), tmmenu: (k, e) => mucMenu(k, ...canh(e)),
  ganhet: () => { const cu = gan(), hopA = x => !S.acc || (typeof x === 'string' ? x.split(':')[0] === S.acc : hopG(x).includes(S.acc)); datGan(cu.filter(x => !hopA(x))); veTim(); toast('Đã xoá danh sách tìm gần đây.', () => { const co = gan(), k = new Set(co.map(khoaG)); datGan([...co, ...cu.filter(x => !k.has(khoaG(x)))]); BIET = null; napGan().catch(() => {}); veTim(); }); },
  dongtim: () => dongTim(), ganbo: k => { datGan(gan().filter(x => khoaG(x) !== k)); veTim(); }, timloc: x => { T.muc = T.muc === x ? 'tat' : x; T.d = null; T.khoa = ''; T.ban = false; luot++; $('#rows').classList.remove('cho1'); $('#list').scrollTop = 0; veTim(); return H1.rows(); },
  /** Mở lại một người vừa tìm: lên đầu danh sách, trang tìm đóng lại */
  ganmo: k => { const x = gan().find(x => khoaG(x) === k); if (!x) return; nhoGan(x); if (typeof x !== 'string') return ATM.timng(x.dc, { dataset: { n: x.ten } }); dongTim(); return H1.mo(x); },
};
