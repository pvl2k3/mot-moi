/* Ô tìm của Hộp thư, chia mục như Zalo: Người và nhóm, Tin nhắn, Tệp theo tên, Chữ nằm trong tệp và trong ảnh.
   Mục Tất cả hiện vài kết quả đầu của từng mục, bấm Xem hết thì sang riêng mục đó và cuộn tới đâu lấy tới đó. */
import { $, D, NHAN, S, ST, acc, api, av, avThu, bieu, dam, dauTk, dlg, esc, ic, mb, nut, so, tm } from './chung.js';
import { anMenu, canh } from './chat.js';
import { xemAnh } from './anh.js';
import { chamHD } from './truycap.js';
import { hinhTep } from './loaitep.js';
import { laSdt, mucSo } from './nguoi.js';
import { mucTen } from './bot.js';
import { NHOM, dangTim, datKhoa, datNgoai, mucMenu, qsTim } from './suu.js';
import { moTep } from './xem.js';

const MUC = [['tat', 'Tất cả'], ['nguoi', 'Người'], ['tin', 'Tin nhắn'], ['tep', 'Tệp'], ['chu', 'Trong tệp']], TEN = { nguoi: 'Người và nhóm', tin: 'Tin nhắn', tep: 'Tệp', chu: 'Chữ trong tệp và ảnh' }, HET = { nguoi: 'Xem hết người và nhóm', tin: 'Xem hết tin nhắn', tep: 'Xem hết tệp', chu: 'Xem hết chữ trong tệp' }, DV = { tin: 'tin', tep: 'tệp', chu: 'chỗ' };
const LOAITIN = { chu: 'Tin chữ', anh: 'Ảnh, video', link: 'Link', thoai: 'Tin thoại', thu: 'Thư' }, LOAICHU = { tep: 'Tệp', anh: 'Ảnh' };
/** muc: mục đang xem. d: kết quả của mục Tất cả, hoặc { ds, n, kieu, het, roi } của một mục. khoa: phép tìm mà d là kết quả. roi: xem cả chỗ các chữ nằm rời nhau */
const T = { muc: 'tat', roi: false, khoa: '', d: null, ban: false }; let luot = 0;
const chu = () => S.q.trim(), locNg = () => !!(S.tl.nguoi || S.tl.tu || S.tl.den), khoa = m => `${m.r}${m.i ? `.${m.i}` : ''}`, ai = m => (m.self ? 'Bạn' : m.who || (m.ct === 0 ? m.cn : 'Chưa rõ người'));
const dc = (muc = T.muc) => `q=${encodeURIComponent(chu())}&acc=${S.acc}&muc=${muc}${qsTim(S.tl)}${T.roi ? '&roi=1' : ''}`;
/** Bỏ dở việc tìm: xoá trắng ô tìm, sang trang khác */
export const boTim = () => { T.muc = 'tat'; T.roi = false; T.khoa = ''; T.d = null; luot++; datNgoai([], 'tim'); };

/* ---------- lấy kết quả ---------- */
/** Trả false khi kết quả về trễ, người dùng đã gõ chữ khác. Có tin mới tới mà vẫn đang xem phép tìm cũ thì giữ nguyên danh sách, để dòng không tự nhảy dưới tay. */
export const napTim = async giu => {
  const q = dc(); if (giu && T.d && T.khoa === q) return true; const s = ++luot, e = $('#rows'), t = setTimeout(() => { if (s === luot) e?.classList.add('cho1'); }, 350);
  try { const d = await api(`tim?${q}`); if (s !== luot) return false; T.d = d; T.khoa = q; T.ban = false; ghiMon(); return true; } finally { clearTimeout(t); if (s === luot) e?.classList.remove('cho1'); }
};
const ghiMon = () => { const d = T.d, L = T.muc === 'tat' ? [...d.tep.ds, ...d.chu.ds] : T.muc === 'tep' || T.muc === 'chu' ? d.ds : []; datNgoai(L.map(m => ({ ...m, ten: m.ten || '' })), 'tim'); S.ds = (T.muc === 'tat' ? d.nguoi.ds : T.muc === 'nguoi' ? d.ds : []).filter(x => x.k === 'c'); S.dsHet = true; };
/** Cuộn gần tới đáy thì lấy thêm */
export const themTim = async () => {
  const d = T.d; if (T.ban || !d || T.muc === 'tat' || d.het || !d.ds.length || T.khoa !== dc()) return; T.ban = true; const s = luot, c = d.ds.at(-1);
  try { const x = await api(`tim?${T.khoa}${T.muc === 'tep' ? `&off=${d.ds.length}` : `&truoc=${c.ts}&r=${c.r}`}`); if (s !== luot) return; const co = new Set(d.ds.map(khoa)); d.ds.push(...x.ds.filter(m => !co.has(khoa(m)))); d.het = x.het || !x.ds.length; d.roi = x.roi; ghiMon(); veTim(); } finally { if (s === luot) T.ban = false; }
};

/* ---------- từng dòng ---------- */
const to = s => dam(String(s || ''), S.q, Infinity), dauR = a => (S.acc ? '' : `<span class="tkr" title="${esc(acc(a).name)}">${dauTk(acc(a))}</span>`);
const dong = (x, hinh, ten, gio, phu, a, nutX = '') => `<div class="itw"><button class="it" ${x}>${hinh}<span class="d1"><h3>${ten}</h3><span class="sm dim${nutX ? ' gx' : ''}">${gio}</span></span><span class="d1"><span class="s">${phu}</span><span class="m2">${dauR(a)}</span></span></button>${nutX}</div>`;
const nhomChung = (l, n = l.length) => (l.length ? `Nhóm chung: ${l.map(esc).join(', ')}${n > l.length ? ` và ${so(n - l.length)} nhóm nữa` : ''}` : '');
const oNguoi = x => {
  if (x.k === 'mail') return dong(`data-a="timng" data-v="${esc(x.dc)}" data-n="${esc(x.ten)}" title="Xem mọi thư của người này"`, avThu(x.ten), to(x.ten), x.ts ? tm(x.ts) : '', x.ten === x.dc ? 'Mail' : to(x.dc), x.acc);
  if (x.k === 'ng') return dong(`data-a="xemng" data-v="${esc(`${x.acc} ${x.uid}`)}" data-n="${esc(x.ten)}"`, av({ name: x.ten, anh: x.anh }), to(x.ten), '', x.gz ? `Tên Zalo: ${to(x.gz)}` : nhomChung(x.nhom, x.sn), x.acc);
  const phu = x.gz ? `Tên Zalo: ${to(x.gz)}` : x.sdt ? `<b>${esc(x.sdt)}</b>` : x.type ? (x.sl ? `Nhóm, ${so(x.sl)} người` : 'Nhóm') : x.nhom?.length ? nhomChung(x.nhom) : x.last_ts ? `${x.last_self ? 'Bạn: ' : ''}${esc(bieu(x.last || ''))}` : 'Chưa có tin';
  return dong(`data-a="mo" data-v="${esc(x.id)}"${S.conv === x.id ? ' aria-current="true"' : ''}`, x.type ? av(x) : `<span class="avw" data-tc="${esc(x.id)}">${av(x)}${chamHD(x.id)}</span>`, to(x.name), x.last_ts ? tm(x.last_ts) : '', phu, x.acc, nut('htmenu', 'cham', `Thao tác với ${x.name}`, x.id, ' itm'));
};
const oTin = m => {
  const thu = m.type === 2, chuM = m.nghe ? m.text : m.text || m.name || NHAN[m.kind] || '', x = `data-a="mo" data-v="${esc(m.conv)}" data-r="${m.r}"`;
  if (thu) return dong(x, avThu(m.self ? 'Bạn' : m.who || m.conv_name), m.self ? 'Bạn' : to(m.who || m.conv_name), tm(m.ts), `<b class="td">${to(m.name || m.conv_name)}</b> ${dam(chuM, S.q, m.dau ? Infinity : 24)}`, m.acc);
  return dong(x, av({ name: m.conv_name, type: m.type, anh: m.anh }), esc(m.conv_name), tm(m.ts), `${m.self ? 'Bạn: ' : m.who && !(m.type === 0 && m.who === m.conv_name) ? `${esc(m.who)}: ` : ''}${m.nghe ? `<span class="nghe1">${ic('mic')}</span>` : m.kind === 'photo' || m.kind === 'video' ? `<span class="nghe1">${ic('anh')}</span>` : ''}${m.dau ? esc(bieu(chuM)) : dam(bieu(chuM), S.q, Math.max(4, 32 - Math.min(S.q.length, 16) - (m.self ? 5 : m.type ? (m.who || '').length + 2 : 0)))}`, m.acc); /* cột hẹp: chữ khớp phải nằm trong phần nhìn thấy, sau tên người gửi */
};
const nutToi = m => `<button class="ib tmn" data-a="mo" data-v="${esc(m.conv)}" data-r="${m.r}" aria-label="Tới tin nhắn" title="Tới tin nhắn">${ic('zalo')}</button>`;
const mon = (m, k, a, hinh, ten, duoi) => `<div class="ot" data-k="${khoa(m)}"><button class="otm" data-a="${a}" data-v="${khoa(m)}">${hinh}<span class="grow"><b>${ten}</b>${duoi}</span><span class="tmp1"><span class="sm dim">${tm(m.ts)}</span>${dauR(m.acc)}</span></button><span class="tmx">${nutToi(m)}${m.nhieu ? '' : nut('tmmenu', 'cham', 'Thao tác khác', khoa(m))}</span></div>`;
const phu = (m, dau = '') => `<small class="ph">${[dau, esc(ai(m))].filter(Boolean).join(', ')}${m.ct === 0 && !m.self ? '' : `<span class="cvn">${esc(m.cn)}</span>`}</small>`;
const oTep = m => mon(m, 'tep', 'tmtep', hinhTep(m.ten), to(m.ten), `${phu(m, mb(m.size))}${m.text ? `<small class="dg">${dam(m.text, S.q)}</small>` : ''}`);
const cho = m => (m.trang ? `Trang ${so(m.trang)}` : m.sheet ? `Sheet ${esc(m.sheet)}` : '');
const oChu = m => (m.kind === 'photo' ? mon(m, 'chu', 'tmchu', `<span class="ex co"><img src="/t/${m.r}" loading="lazy" decoding="async" alt=""></span>`, m.text ? esc(bieu(m.text)) : 'Ảnh', `<small class="dg">${dam(m.doan, S.q)}</small>${phu(m)}`) : mon(m, 'chu', 'tmchu', hinhTep(m.nhieu ? m.ten.split(', ')[0] : m.ten), `${esc(m.nhieu ? `Một trong ${m.nhieu} tệp: ${m.ten}` : m.ten)}`, `<small class="dg">${dam(m.doan, S.q)}</small>${phu(m, cho(m))}`));
const O = { nguoi: oNguoi, tin: oTin, tep: oTep, chu: oChu }, khoi = (muc, ds) => (muc === 'tep' || muc === 'chu' ? `<div class="ots tmo">${ds.map(O[muc]).join('')}</div>` : ds.map(O[muc]).join(''));

/* ---------- vẽ ---------- */
const dem = n => (n >= 100 ? '99+' : so(n));
/** Hàng mục dưới ô tìm, đứng đúng chỗ của hàng Tất cả, Chưa đọc, Chờ trả lời */
export const tabTim = () => MUC.map(([k, t]) => `<button data-a="timmuc" data-v="${k}" aria-pressed="${T.muc === k}">${t}</button>`).join('');
/** Nút lọc của mục đang xem. Mục Tất cả chỉ hiện khi đang lọc, cho đỡ tốn chỗ. */
export const locTim = () => {
  if (T.muc === 'nguoi' || (T.muc === 'tat' && !locNg())) return ''; const K = T.muc === 'tep' ? T.d?.kieu?.length > 1 || S.tl.loai ? Object.fromEntries((T.d?.kieu || []).map(k => [k.k, `${NHOM[k.k] || k.k} (${so(k.n)})`])) : null : T.muc === 'tin' ? LOAITIN : T.muc === 'chu' ? LOAICHU : null;
  return dangTim('hop', S.tl, () => ({ acc: S.acc, q: chu(), muc: T.muc, ...(T.roi ? { roi: 1 } : {}) }), () => { T.roi = false; return H1.rows(); }, { kieu: K, duong: 'tim/loc' });
};
/** app.js gắn hàm vẽ lại danh sách vào đây */
export const H1 = { rows: () => {} };
const trong1 = () => {
  const k = chu(), loc = locNg() || S.tl.loai, nut1 = [loc && '<button class="b" data-a="timbo">Bỏ hết lọc</button>', T.muc !== 'tat' && !loc && '<button class="b" data-a="timmuc" data-v="tat">Xem mục Tất cả</button>', S.acc && '<button class="b" data-a="timkhap">Tìm ở mọi tài khoản</button>', ST.ai?.co && `<button class="b" data-a="hoi" data-v="${esc(k)}">${ic('hoi')}Hỏi trợ lý</button>`].filter(Boolean).join('');
  return `<div class="trong2">${ic('tim')}<p>${{ tat: 'Không có gì', nguoi: 'Không có người hay nhóm nào', tin: 'Không có tin nhắn nào', tep: 'Không có tệp nào có tên', chu: 'Không có tệp hay ảnh nào có chữ' }[T.muc]} khớp với <strong>${esc(k)}</strong>${S.acc ? ` trong ${esc(acc(S.acc).name)}` : ''}.</p>${T.muc === 'chu' ? '<p class="sm">App tìm được trong PDF, Word, Excel, PowerPoint, tệp chữ và ảnh có chữ. Bản vẽ CAD và tệp nén thì chưa.</p>' : ''}<div class="row wrap giua2">${nut1}</div></div>`;
};
/** Nội dung danh sách khi đang tìm */
export const trangTim = () => {
  const k = chu(), d = T.d; if (!d) return '<p class="dim top0">Đang tìm<span class="dots"></span></p>'; const sdt = !locNg() && laSdt(k), dauN = locNg() || !['tat', 'nguoi'].includes(T.muc) ? '' : `${mucTen(k)}${sdt ? mucSo(k, { id: S.acc, bo: new Set(S.ds.filter(c => c.sdt === sdt).map(c => c.acc)), ve: () => { if (chu() === k) veTim(); } }) : ''}`;
  if (T.muc === 'tat') {
    const L = ['nguoi', 'tin', 'tep', 'chu'].filter(m => d[m].ds.length); const them = d.mot ? '<p class="sm dim giua1">Gõ thêm chữ để tìm trong tin nhắn và tệp</p>' : ''; if (!L.length) return dauN + (sdt ? '' : them || trong1());
    return dauN + L.map(m => `<section class="tmk"><h2 class="tmh"><button data-a="timmuc" data-v="${m}">${TEN[m]} <span class="dim">(${dem(d[m].n)})</span></button></h2>${khoi(m, d[m].ds)}${d[m].n > d[m].ds.length ? `<button class="tmhet" data-a="timmuc" data-v="${m}">${HET[m]}${ic('vao')}</button>` : d[m].roi ? `<button class="tmhet" data-a="timroi" data-v="${m}">Thêm ${dem(d[m].roi)} ${DV[m]} có đủ chữ, nằm rời nhau${ic('vao')}</button>` : ''}</section>`).join('') + them;
  }
  if (!d.ds.length) return dauN + (sdt && T.muc === 'nguoi' ? '' : trong1()); const roi = T.roi ? '<p class="kq2 sm dim tmr"><span>Đang tính cả chỗ các chữ nằm rời nhau.</span><button class="lk" data-a="timroi">Chỉ xem chỗ liền nhau</button></p>' : d.roi && d.het ? `<p class="kq2 sm dim tmr"><span>Còn ${dem(d.roi)} ${DV[T.muc]} có đủ các chữ này nhưng nằm rời nhau.</span><button class="lk" data-a="timroi" data-v="${T.muc}">Xem luôn</button></p>` : '';
  return `${dauN}<section class="tmk">${T.roi ? roi : ''}${khoi(T.muc, d.ds)}${d.het ? (T.roi ? '' : roi || '') : '<p class="sm dim giua1">Đang lấy thêm</p>'}</section>`;
};
const veTim = () => H1.ve?.();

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

/* ---------- những chữ vừa tìm, nhớ trên máy này ---------- */
const GAN = 'mm.timgan', gan = () => { try { return JSON.parse(localStorage[GAN] || '[]'); } catch { return []; } }, datGan = l => { if (l.length) localStorage[GAN] = JSON.stringify(l.slice(0, 8)); else delete localStorage[GAN]; };
/** Mở một kết quả hoặc bấm Enter mới tính là đã tìm. Mã 4 số mở trò chuyện ẩn thì không bao giờ được nhớ. */
export const nhoGan = () => { const k = chu(); if (k.length < 2 || /^\d{4}$/.test(k)) return; datGan([k, ...gan().filter(x => x.toLowerCase() !== k.toLowerCase())]); };
const veGan = () => { const e = $('#timgan'), l = gan(); if (!e) return; const mo = !$('#q').value.trim() && l.length > 0 && document.activeElement?.id === 'q'; e.hidden = !mo; if (mo) e.innerHTML = `<div class="row"><span class="grow sm dim">Vừa tìm</span><button class="lk sm" data-a="ganhet">Xoá hết</button></div>${l.map(x => `<div class="row"><button class="grow gn1" data-a="ganchon" data-v="${esc(x)}">${ic('gio')}<span>${esc(x)}</span></button>${nut('ganbo', 'x', `Bỏ ${x}`, x)}</div>`).join('')}`; };
export const xoaGan = () => { boTim(); datGan([]); };
document.addEventListener('focusin', e => { if (e.target.id === 'q') veGan(); else if (!e.target.closest?.('#timgan')) { const g = $('#timgan'); if (g) g.hidden = true; } });
document.addEventListener('pointerdown', e => { const g = $('#timgan'); if (!g || g.hidden) return; if (e.target.closest('#timgan')) e.preventDefault(); /* giữ con trỏ ở ô tìm */ else if (e.target.id !== 'q') g.hidden = true; });
document.addEventListener('input', e => { if (e.target.id === 'q') veGan(); });
document.addEventListener('click', e => { if (chu() && e.target.closest('#rows') && e.target.closest('[data-a=mo],[data-a=xemng],[data-a=tmtep],[data-a=tmchu],[data-a=timng]')) nhoGan(); }, true);
/* Phím mũi tên đi từ ô tìm xuống từng kết quả, Enter thì tìm ngay khỏi đợi */
const nutKq = () => [...document.querySelectorAll('#rows .it,#rows .otm,#rows .tmhet,#rows .dbn')];
document.addEventListener('keydown', e => {
  const x = e.target, o = x.id === 'q'; if (o && e.key === 'Enter' && !e.isComposing && chu()) { nhoGan(); return H1.ngay?.(); } if (!['ArrowDown', 'ArrowUp'].includes(e.key) || (!o && !(chu() && x.closest?.('#rows')))) return;
  if (o && !chu()) { const g = $('#timgan'); if (e.key === 'ArrowDown' && g && !g.hidden) { e.preventDefault(); $('.gn1', g)?.focus(); } return; }
  const L = nutKq(), i = L.indexOf(x), j = e.key === 'ArrowDown' ? i + 1 : i - 1; if (o && e.key === 'ArrowUp') return; e.preventDefault(); if (j < 0) return $('#q').focus(); L[j]?.focus(); L[j]?.scrollIntoView({ block: 'nearest' });
});

export const ATM = {
  timmuc: x => { if (T.muc === x) return; T.muc = x; T.roi = false; T.d = null; S.tl.loai = ''; $('#list').scrollTop = 0; veTim(); return H1.rows(); },
  timroi: x => { T.roi = !!x; if (x) T.muc = x; T.d = null; $('#list').scrollTop = 0; veTim(); return H1.rows(); }, timbo: () => { S.tl = {}; return H1.rows(); }, timkhap: () => H1.khap(),
  /** Mọi tin, thư của một người ở mọi nơi. x: mã tài khoản hoặc địa chỉ mail, tên nằm ở data-n hoặc sau dấu cách đầu tiên */
  timng: (x, e) => { anMenu(); if (D.open) D.close(); const i = x.indexOf(' '), k = i > 0 ? x.slice(0, i) : x, ten = (i > 0 ? x.slice(i + 1) : e?.dataset?.n) || k; datKhoa(k, ten); T.muc = 'tin'; T.roi = false; T.d = null; S.tl = { nguoi: k }; return H1.tim(ten); },
  tmtep: k => { const m = timM(k)[0]; if (m) return moTep(m.r, m.i || 0, { ...m, thu: m.ct === 2 }); }, tmchu: k => moChu(k), tmmenu: (k, e) => mucMenu(k, ...canh(e)),
  ganchon: x => { const g = $('#timgan'); if (g) g.hidden = true; return H1.tim(x, true); }, ganbo: x => { datGan(gan().filter(y => y !== x)); $('#q').focus(); veGan(); }, ganhet: () => { datGan([]); $('#q').focus(); veGan(); },
};
