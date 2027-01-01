/* Nhãn phân loại, làm theo nhãn của Zalo: nút Nhãn cạnh Chưa đọc, lọc nhiều nhãn một lúc, tin từ người lạ, gắn nhãn cho cuộc trò chuyện, quản lý nhãn. */
import { $, D, H, S, ST, acc, api, dauTk, dlg, esc, ic, lam, napST, nut, so, toast } from './chung.js';
import { veDau } from './chat.js';
import { ganNhanMoi } from './chonht.js';
import { anMenu, bang, canh, moMenu, noiMo } from './chuot.js';
import { dangSap, thoiSap, xepThe } from './nhands.js';

/** Tám màu của Zalo, đúng thứ tự trong bảng chọn của họ */
const MAU = [['#D91B1B', 'Đỏ'], ['#F31BC8', 'Hồng'], ['#FF6905', 'Cam'], ['#FAC000', 'Vàng'], ['#4BC377', 'Lục'], ['#2AC5BB', 'Xanh ngọc'], ['#0068FF', 'Xanh dương'], ['#6F3FCF', 'Tím']];
const HINH = '<path d="M3.500 7A2.500 2.500 0 0 1 6 4.500h8.300a2.500 2.500 0 0 1 2 1l3.900 5a2.500 2.500 0 0 1 0 3l-3.900 5a2.500 2.500 0 0 1-2 1H6A2.500 2.500 0 0 1 3.500 17z"';
export const theCua = id => ST.the?.find(t => t.id === id), dsThe = l => (l || []).map(theCua).filter(Boolean);
export const chamThe = t => `<svg class="nhi" viewBox="0 0 24 24" aria-hidden="true">${HINH} fill="${esc(t.hex)}"/></svg>`, nhanRong = '<svg class="nhi" viewBox="0 0 24 24" aria-hidden="true">' + HINH + ' fill="none" stroke="currentColor" stroke-width="1.700"/></svg>';
/** Nhãn đứng trước dòng tin cuối trong danh sách, như Zalo */
export const nhanDong = l => { const t = dsThe(l); return t.length ? `<span class="nhs" role="img" aria-label="Nhãn ${esc(t.map(x => x.ten).join(', '))}" title="${esc(t.map(x => x.ten).join(', '))}">${t.slice(0, 3).map(chamThe).join('')}</span>` : ''; };
/** Nhãn ngay dưới tên ở đầu khung trò chuyện, bấm vào để gắn hay đổi */
export const nhanDau = c => { const t = dsThe(c.the), ten = t.map(x => x.ten).join(', '); return `<button type="button" class="nhd" data-a="gankthe" data-v="${esc(c.id)}" aria-label="${esc(ten ? `Nhãn ${ten}, bấm để đổi` : 'Gắn nhãn')}" title="${ten ? 'Đổi nhãn' : 'Gắn nhãn'}">${t.length ? `${t.slice(0, 3).map(chamThe).join('')}<span>${esc(ten)}</span>` : nhanRong}</button>`; };
const veNhanDau = () => { const e = $('.dh .nhd'), t = document.createElement('template'); if (!e || !S.c) return; t.innerHTML = nhanDau(S.c); if (t.innerHTML !== e.outerHTML) e.replaceWith(t.content); };
const LA = 'Tin từ người lạ', coZalo = a => ST.accs.some(x => x.kind === 'zalo' && x.src && (!a || x.id === a)), laZalo = id => acc(id.split(':')[0])?.kind === 'zalo' && !id.includes(':2:');

/* ---------- lọc ---------- */
export const dangNhan = () => S.the.length > 0 || S.la, boNhan = () => { S.the = []; S.la = false; };
/** Chuyển sang xem một tài khoản: bỏ lọc những nhãn mà tài khoản đó không có, kẻo danh sách trống */
export const nhanTheoAcc = a => { if (!a) return; S.the = S.the.filter(i => { const t = theCua(i); return t && (!coZalo(a) || !t.acc.length || t.acc.includes(a)); }); if (!coZalo(a)) S.la = false; };
/** Phần đuôi của câu hỏi danh sách. Nhãn vừa bị xoá ở máy khác thì bỏ khỏi bộ lọc luôn, kẻo danh sách trống mà không hiểu vì sao. */
export const cauNhan = () => { S.the = S.the.filter(theCua); return `&the=${S.the.join(',')}${S.la ? '&la=1' : ''}`; };
/** Danh sách đang xem là của tài khoản nào, lọc nhãn nào: gửi kèm khi đánh dấu đã đọc để máy chủ đếm lại đúng danh sách đó */
export const cauDS = () => `acc=${S.acc}${cauNhan()}`;
/** Nút Nhãn nằm bên phải hàng Tất cả, Chưa đọc */
export const nutNhan = () => { return `<button type="button" class="nhb${dangNhan() ? ' on' : ''}" data-a="nhanloc" aria-haspopup="menu" aria-expanded="${P?.k === 'loc'}" title="Lọc theo nhãn">${nhanRong}<span>Nhãn</span><i class="mui" aria-hidden="true"></i></button>`; };
const chip = (hinh, chu, a, v = '') => `<span class="nl on"><button type="button" data-a="nhanloc">${hinh}<span>${esc(chu)}</span></button><button type="button" data-a="${a}" data-v="${v}" aria-label="Bỏ lọc ${esc(chu)}" title="Bỏ lọc">${ic('x')}</button></span>`;
/** Hàng cho biết đang lọc bằng gì, mỗi thứ bỏ riêng được. them: [biểu tượng, chữ] của mục như Lưu trữ, Có nhắc tên */
export const hangLoc = them => { const l = [...(them ? [`<span class="nl on"><span class="nlc">${ic(them[0])}<span>${esc(them[1])}</span></span><button type="button" data-a="tab" data-v="all" aria-label="Bỏ lọc ${esc(them[1])}" title="Bỏ lọc">${ic('x')}</button></span>`] : []), ...dsThe(S.the).map(t => chip(chamThe(t), t.ten, 'nhloc', t.id)), ...(S.la ? [chip(ic('lahoi'), LA, 'nhloc', 'la')] : [])]; return l.length > 1 ? `${l.join('')}<button type="button" class="b q nlb" data-a="nhbo">Bỏ hết</button>` : l.join(''); };

/* ---------- bảng nổi ---------- */
/** P: bảng đang mở, k là 'loc' (bảng lọc) hoặc 'gan' (gắn nhãn cho cuộc id). DEM: số cuộc của từng nhãn trong tài khoản đang xem. */
let P = null, DEM = null, dong = 0;
const mucN = (vai, dang, a, v, trong, duoi = '') => `<button type="button" role="${vai}" aria-checked="${!!dang}" data-a="${a}" data-v="${esc(v)}">${trong}${duoi}</button>`;
const tich = (dang, tron) => `<i class="tich${tron ? ' tron' : ''}${dang ? ' co' : ''}" aria-hidden="true">${dang && !tron ? ic('an') : ''}</i>`;
/** Nhãn nào hiện trong bảng lọc: đang xem một nick Zalo thì đủ nhãn của nick đó như Zalo; xem chung thì bỏ nhãn Zalo chưa gắn cho ai, kẻo mỗi nick thêm vào là dài thêm sáu dòng trống */
const hienLoc = (t, n) => S.the.includes(t.id) || n > 0 || (S.acc && coZalo(S.acc) ? t.acc.includes(S.acc) : !t.acc.length);
const veLoc = () => { const d = DEM?.acc === S.acc ? DEM : null, sn = t => d?.ds.get(t.id) ?? (S.acc ? 0 : t.n), L = ST.the.filter(t => hienLoc(t, sn(t))), dem = n => (n === undefined ? '' : `<small>${so(n)}</small>`); return `<h3>Theo trạng thái</h3>${[['all', 'Tất cả'], ['chuadoc', 'Chưa đọc']].map(([k, t]) => mucN('menuitemradio', S.tab === k, 'nhtt', k, `${tich(S.tab === k, true)}<span>${t}</span>`)).join('')}<hr><h3>Theo nhãn${dangNhan() ? '<button type="button" data-a="nhbo">Bỏ chọn</button>' : ''}</h3>${L.map(t => { const c = S.the.includes(t.id); return mucN('menuitemcheckbox', c, 'nhloc', t.id, `${tich(c)}${chamThe(t)}<span>${esc(t.ten)}</span>`, dem(sn(t))); }).join('') || `<p class="sm dim">${ST.the.length ? 'Chưa gắn nhãn cho cuộc nào.' : 'Chưa có nhãn nào.'}</p>`}${coZalo(S.acc) ? mucN('menuitemcheckbox', S.la, 'nhloc', 'la', `${tich(S.la)}${ic('lahoi')}<span>${LA}</span>`, dem(d?.la)) : ''}<hr><button type="button" role="menuitem" data-a="qlthe">${ic('cai')}<span>Quản lý nhãn</span></button>`; };
/** Cuộc Zalo thì chỉ bày nhãn của nick đó và nhãn riêng của app, như bên Zalo */
const hienGan = p => { const a = p.id.split(':')[0]; return ST.the.filter(t => !p.mot || !t.acc.length || t.acc.includes(a) || p.co.includes(t.id)); };
const veGan = p => `<h3>Gắn nhãn</h3>${hienGan(p).map(t => { const c = p.co.includes(t.id); return mucN(p.mot ? 'menuitemradio' : 'menuitemcheckbox', c, 'thegan', `${t.id} ${c ? 0 : 1} ${p.id}`, `${chamThe(t)}<span>${esc(t.ten)}</span>`, c ? ic('an') : ''); }).join('')}${hienGan(p).length ? '<hr>' : ''}<button type="button" role="menuitem" data-a="thesua" data-v=" ${esc(p.id)}">${ic('cong')}<span>Thêm nhãn mới</span></button>${ST.the.length ? `<button type="button" role="menuitem" data-a="qlthe">${ic('cai')}<span>Quản lý nhãn</span></button>` : ''}`;
const ve = p => (p.k === 'loc' ? veLoc() : veGan(p)), mo = (p, x, y) => { bang(ve(p), x, y, 'nhm'); P = p; $('#menu').setAttribute('role', 'menu'); $('.nhb')?.setAttribute('aria-expanded', String(p.k === 'loc')); };
/** Vẽ lại bảng đang mở mà không làm mất chỗ đang chọn bằng bàn phím */
const veBang = () => { const m = $('#menu'); if (!P || !moMenu() || m.className !== 'nhm') return; const f = m.contains(document.activeElement) ? document.activeElement.dataset : null, y = m.scrollTop; m.innerHTML = ve(P); m.scrollTop = y; if (f) (m.querySelector(`[data-a="${f.a}"][data-v="${CSS.escape(f.v || '')}"]`) || m.querySelector('button'))?.focus(); };
$('#menu').addEventListener('beforetoggle', e => { if (e.newState !== 'closed' || !P) return; dong = P.k === 'loc' ? Date.now() : 0; P = null; $('.nhb')?.setAttribute('aria-expanded', 'false'); });
addEventListener('keydown', e => { if (!P || !moMenu() || !['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return; e.preventDefault(); e.stopPropagation(); const l = [...$('#menu').querySelectorAll('button')], i = l.indexOf(document.activeElement); l[{ Home: 0, End: l.length - 1, ArrowDown: (i + 1) % l.length, ArrowUp: (i > 0 ? i : l.length) - 1 }[e.key]]?.focus(); }, true);
const napDem = async () => { const a = S.acc, r = await api(`the?acc=${a}`); DEM = { acc: a, ds: new Map(r.ds.map(t => [t.id, t.n])), la: r.la }; veBang(); };
/** Có dữ liệu mới từ máy chủ: bảng lọc và hộp quản lý đang mở thì vẽ lại */
export const nhanMoi = () => { if (P?.k === 'loc') lam(napDem)(); veNhanDau(); if (D.open && $('#nhql', D)) veQL(); };
const loc = () => { $('#list')?.scrollTo(0, 0); veBang(); return H.locLai(); };
/** Đang xem trò chuyện ẩn mà lọc nhãn thì khoá lại rồi mới lọc ở danh sách chung */
const khoiAn = async () => { if (S.tab === 'kin') await H.lenh('tab', 'all'); };

/* ---------- gắn ---------- */
const xemGan = r => (r.cho ? (ST.set.gui ? ' Zalo đang mất kết nối, nối lại là app gắn bên đó.' : ' App đang tắt gửi tin nên bên Zalo chưa đổi.') : '');
const gan = async (id, the, on) => { const r = await api('the/gan', { id, the, on }), c = S.ds.find(c => c.id === id); if (c) c.the = r.ds; if (S.c?.id === id) S.c.the = r.ds; veDau(); H.veLai(); return r; };
const ganBao = async (id, the, on, cu) => { const r = await gan(id, the, on), t = theCua(the), z = laZalo(id), lai = z && cu[0] && cu[0] !== the ? [cu[0], true] : [the, !on]; toast(`${on ? `Đã gắn nhãn ${t.ten}.` : `Đã bỏ nhãn ${t.ten}.`}${z ? xemGan(r) : ''}`, () => lam(() => gan(id, ...lai))()); };

/* ---------- quản lý ---------- */
const noiCo = t => t.acc.map(a => (ST.accs.filter(b => b.kind === 'zalo' && b.src).length > 1 ? acc(a).name : 'Zalo')).join(' và ');
export const veQL = () => {
  const L = xepThe(), x = dangSap() && L.length > 1, khoa = (h, k) => (k ? h.replace('<button', '<button disabled') : h), y = $('#nhql', D) ? D.scrollTop : 0;
  dlg('Quản lý nhãn', `${L.length ? `<ul class="lines" id="nhql">${L.map((t, i) => `<li class="moi">${chamThe(t)}<button type="button" class="grow nhmo" data-a="nhmo" data-v="${t.id}" title="Xem các cuộc trong nhãn này"><b>${esc(t.ten)}</b><small class="dim">${so(t.n)} cuộc trò chuyện${coZalo() && !t.acc.length ? ', chỉ có trong app' : ''}</small></button>${t.acc.map(a => `<span class="nhtk" role="img" aria-label="${esc(acc(a).name)}" title="Có trên ${esc(acc(a).name)}">${dauTk(acc(a))}</span>`).join('')}${x ? khoa(nut('nhdoi', 'len', `Đưa nhãn ${t.ten} lên`, `${t.id} -1`), !i) + khoa(nut('nhdoi', 'xuong', `Đưa nhãn ${t.ten} xuống`, `${t.id} 1`), i === L.length - 1) : nut('thesua', 'but', `Sửa nhãn ${t.ten}`, t.id) + nut('thexoa', 'xoa', `Xoá nhãn ${t.ten}`, t.id)}</li>`).join('')}</ul>` : '<p class="dim" id="nhql">Chưa có nhãn nào. Ví dụ: Khách hàng, Nhà cung cấp, Gia đình.</p>'}<p class="sm dim">${L.length ? 'Bấm vào tên nhãn để xem, thêm hay bớt cuộc trò chuyện. ' : ''}${coZalo() ? 'Nhãn đi chung với Zalo: đổi ở đây thì điện thoại đổi theo và ngược lại. Mỗi cuộc trò chuyện Zalo chỉ mang một nhãn, tối đa 15 nhãn.' : 'Gắn nhãn để tìm lại nhanh những cuộc trò chuyện cùng loại.'}</p><div class="row wrap"><button class="b p" data-a="thesua">${ic('cong')}Thêm nhãn</button>${L.length > 1 ? `<button class="b" data-a="nhxep">${x ? 'Xong' : 'Đổi thứ tự'}</button>` : ''}</div>`); if (y) D.scrollTop = y;
};
const quanLy = async () => { anMenu(); thoiSap(); await napST(); veQL(); };
const loi = '<p class="warn" role="alert" hidden></p>';
/** gan: tạo xong thì gắn luôn cho cuộc này */
const suaNhan = (t, gan = '') => { const hex = (t.hex || MAU[6][0]).toUpperCase(), M = MAU.some(([h]) => h === hex) ? MAU : [...MAU, [hex, 'Màu đang dùng']]; dlg(t.id ? 'Sửa nhãn' : 'Thêm nhãn', `<form class="gap8" data-f="the" data-v="${t.id || ''} ${esc(gan)}"><label class="f">Tên nhãn<input name="ten" maxlength="30" required autocomplete="off" value="${esc(t.ten || '')}"></label><fieldset class="mauc nhc"><legend class="sm">Màu</legend>${M.map(([h, n]) => `<label title="${n}"><input type="radio" name="hex" value="${h}" aria-label="${n}"${h === hex ? ' checked' : ''}>${chamThe({ hex: h })}</label>`).join('')}</fieldset>${t.acc?.length ? `<p class="sm dim">Nhãn này cũng đổi trên ${esc(noiCo(t))}.</p>` : ''}${loi}<div class="row"><button class="b p">Lưu</button><button type="button" class="b" data-a="${gan ? 'dong' : 'qlthe'}">${gan ? 'Thôi' : 'Quay lại'}</button></div></form>`); $('input', D).focus(); };
/** Tên nhãn để so: khác dấu là nhãn khác, chỉ bỏ qua hoa thường */
const goTen = s => String(s).normalize('NFC').replace(/\s+/g, ' ').trim().toLowerCase();
export const formNhan = async (k, d, f) => { if (k !== 'the') return false; const [id, ...c] = f.dataset.v.split(' '), conv = c.join(' '), san = conv && ST.the.find(t => goTen(t.ten) === goTen(d.ten)), r = san ? { id: san.id, ds: ST.the } : await api('the', { id: Number(id) || undefined, ten: d.ten, hex: d.hex }); ST.the = r.ds; if (conv === '*') { D.close(); await ganNhanMoi(r.id); } else if (conv) { D.close(); await ganBao(conv, r.id, true, S.ds.find(x => x.id === conv)?.the || []); } else veQL(); veDau(); H.veLai(); return true; };

export const ANH = {
  nhanloc: async (x, e) => { if (Date.now() - dong < 400 && e.closest('.nhb')) { dong = 0; return; } const p = e.closest('#menu') ? noiMo() : canh(e); if (S.acc && DEM?.acc !== S.acc) await napDem(); mo({ k: 'loc' }, ...p); return napDem(); },
  nhtt: async x => { await khoiAn(); S.tab = x; return loc(); }, nhbo: () => { boNhan(); if (['goi', 'luutru'].includes(S.tab)) S.tab = 'all'; return loc(); },
  nhloc: async x => { await khoiAn(); if (x === 'la') S.la = !S.la; else { const t = Number(x); S.the = S.the.includes(t) ? S.the.filter(i => i !== t) : [...S.the, t]; } return loc(); },
  gankthe: async (x, e) => { const id = x || S.conv, p = e.closest('#menu') ? noiMo() : canh(e); anMenu(); const c = S.ds.find(c => c.id === id) || (S.c?.id === id && S.c); let co = c && c.the; if (!c) co = (await api(`tt?id=${encodeURIComponent(id)}`)).the; mo({ k: 'gan', id, co: co || [], mot: laZalo(id) }, ...p); },
  thegan: async x => { const [t, on, ...id] = x.split(' '), cu = P?.co || []; anMenu(); await ganBao(id.join(' '), Number(t), on === '1', cu); },
  qlthe: () => quanLy(), thesua: x => { anMenu(); const [id, ...c] = String(x).split(' '); suaNhan(theCua(Number(id)) || {}, c.join(' ')); },
  thexoa: x => { const t = theCua(Number(x)); if (t) dlg(`Xoá nhãn ${esc(t.ten)}?`, `<p>${t.n ? `${so(t.n)} cuộc trò chuyện sẽ mất nhãn này.` : 'Nhãn này chưa gắn cho ai.'}${t.acc.length ? ` Trên ${esc(noiCo(t))} cũng mất, kể cả trên điện thoại.` : ''} Tin nhắn không bị ảnh hưởng.</p><div class="row"><button class="b p" data-a="thexoa2" data-v="${t.id}">Xoá nhãn</button><button class="b" data-a="qlthe">Thôi</button></div>`); },
  thexoa2: async x => { const r = await api('the/xoa', { id: Number(x) }); ST.the = r.ds; S.the = S.the.filter(i => i !== Number(x)); veQL(); await H.locLai(); veDau(); H.veLai(); },
};
