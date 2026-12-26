/* Việc và nhắc hẹn: màn hình Việc, hộp đặt nhắc từ một tin, thẻ báo khi tới giờ, tin hẹn giờ gửi, tin đánh dấu. */
import { $, D, H, MAIN, NHAN, S, ST, THU, api, av, back, bieu, bieuH, chuaHuy, day0, dlg, dm, esc, goi, hash, hm, ic, lam, napST, noi, nut, p2, so, tm, tmf, toast, hienTB } from './chung.js';
import { docGio, docViec } from './gio.js';
import { dauViec, trangViec } from './viec.js';

export const LAP = { '': 'Không lặp', ngay: 'Hằng ngày', lamviec: 'Thứ Hai tới thứ Bảy', tuan: 'Hằng tuần', thang: 'Hằng tháng' };
const phut = t => Math.ceil(t / 6e4) * 6e4, luc = (n, h, m = 0) => { const d = new Date(); d.setDate(d.getDate() + n); d.setHours(h, m, 0, 0); return +d; }, thu2 = () => luc((8 - new Date().getDay()) % 7 || 7, 8);
/** Giờ hẹn đọc cho dễ: "9:00 hôm nay", "8:00 ngày mai", "8:00 Thứ Sáu 25/12" */
export const hen = t => { const b = back(t); return `${hm(t)} ${b === 0 ? 'hôm nay' : b === -1 ? 'ngày mai' : b === 1 ? 'hôm qua' : `${THU[new Date(t).getDay()]} ${dm(t)}${new Date(t).getFullYear() === new Date().getFullYear() ? '' : `/${new Date(t).getFullYear()}`}`}`; };
const oNgay = t => { const d = new Date(t); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}`; };
/** Mấy giờ hay dùng, bỏ giờ đã qua */
export const GIO = () => { const n = Date.now(), h = new Date().getHours(); return [['30 phút nữa', phut(n + 18e5)], ['1 giờ nữa', phut(n + 36e5)], h < 13 ? ['Chiều nay 14:00', luc(0, 14)] : null, h < 18 ? ['Tối nay 19:00', luc(0, 19)] : null, ['Sáng mai 8:00', luc(1, 8)], ['Thứ Hai 8:00', thu2()]].filter(x => x && x[1] > n); };
/** Đọc lại ngày giờ bằng chữ, vì ô ngày của trình duyệt có máy hiện tháng trước ngày */
export const docHen = t => (t ? `${THU[new Date(t).getDay()]} ngày ${dm(t)}, lúc ${hm(t)}` : '');
/** Ô chọn giờ dùng chung cho nhắc việc và hẹn gửi */
export const oGio = (at, batBuoc) => `<div class="cg"><div class="row wrap cgn">${GIO().map(([t, v]) => `<button type="button" class="b" data-a="chongio" data-v="${v}">${t}</button>`).join('')}</div><label class="f">Ngày giờ<input type="datetime-local" name="at" value="${at ? oNgay(at) : ''}"${batBuoc ? ' required' : ''}></label><p class="sm dim nghen">${at ? docHen(at) : ''}</p></div>`;
const docLai = f => { const p = f?.querySelector('.nghen'); if (p) p.textContent = docHen(layGio(f.at.value)); }, datGio = (f, t) => { f.at.value = oNgay(t); docLai(f); };
export const layGio = s => (s ? new Date(s).getTime() : 0);

/* ---------- đặt nhắc ---------- */
/** o = { id, chu, ghi, at, lap, cho, r, conv, ten, tin } */
export const moNhac = o => {
  const rieng = o.conv && (o.type ?? S.c?.type) === 0;
  dlg(o.id ? 'Sửa việc' : 'Nhắc việc', `<form class="gap8 nhacf" data-f="nhacviec">${o.tin ? `<div class="tl">${ic('zalo')}<span class="grow"><b>${esc(o.ten || '')}</b><span>${esc(o.tin)}</span></span></div>` : ''}<label class="f">Việc cần nhắc<input name="chu" maxlength="300" required autocomplete="off" value="${esc(o.chu || '')}" placeholder="Ví dụ: 9h mai gọi lại nhà cung cấp"></label>${oGio(o.at)}
  <div class="hai"><label class="f">Lặp lại<select name="lap">${Object.entries(LAP).map(([k, t]) => `<option value="${k}"${k === (o.lap || '') ? ' selected' : ''}>${t}</option>`).join('')}</select></label>${o.conv ? `<label class="chon ck"><input type="checkbox" name="cho" value="1"${o.cho ? ' checked' : ''}><span>Chỉ nhắc nếu ${rieng ? 'người này' : 'cuộc trò chuyện này'} chưa có tin trả lời</span></label>` : ''}</div>
  <label class="f">Ghi thêm<textarea name="ghi" rows="2" maxlength="2000">${esc(o.ghi || '')}</textarea></label><p class="warn" role="alert" hidden></p><div class="row wrap"><button class="b p">Lưu</button>${o.id ? `<button type="button" class="b" data-a="nvxoa" data-v="${o.id}">Xoá việc</button>` : ''}<button type="button" class="b" data-a="dong">Thôi</button></div></form>`);
  D.nhac = o; const i = $('input[name=chu]', D); i.focus(); if (!o.id && !o.tin) return; i.setSelectionRange(i.value.length, i.value.length);
};
/** Từ một tin: tự lấy giờ viết trong tin làm giờ nhắc */
export const nhacTin = (m, c = S.c) => { const chu = (bieu(m.text, c.id) || m.chu || NHAN[m.kind] || '').replace(/\s+/g, ' ').trim(), g = docGio(m.kind === 'voice' ? m.chu || '' : m.text, Math.max(m.ts, Date.now() - 6 * 36e5)); moNhac({ r: m.r, conv: c.id, type: c.type, ten: `${m.self ? 'Bạn' : m.who || c.name}, ${tmf(m.ts)}`, tin: chu.slice(0, 160), chu: (m.kind === 'photo' || m.kind === 'file' || m.kind === 'video' ? `Xem lại ${NHAN[m.kind].toLowerCase()}${m.x?.name ? ` ${m.x.name}` : ''} của ${m.self ? 'mình' : m.who || c.name}` : chu).slice(0, 120), at: g && g.at > Date.now() ? g.at : GIO()[1][1] }); };

/* ---------- màn hình Việc, thẻ Nhắc hẹn ---------- */
let V = null; export const xoaViec = () => { V = null; };
const viecRow = v => `<li class="nv${v.qua ? ' qua' : ''}${v.st === 'xong' ? ' xg' : ''}"><button class="tron" data-a="nvxong" data-v="${v.id}${v.st === 'xong' ? ' 0' : ''}" aria-label="${v.st === 'xong' ? 'Mở lại việc này' : 'Đánh dấu xong'}" title="${v.st === 'xong' ? 'Mở lại' : 'Xong'}">${ic('an')}</button><button class="grow nd" data-a="nvsua" data-v="${v.id}"><h3>${esc(v.chu)}</h3>${v.at && v.st !== 'xong' ? `<span class="sm ${v.qua ? 'han' : 'dim'}">${v.qua ? 'Quá giờ, hẹn ' : ''}${hen(v.at)}${v.lap ? `, ${LAP[v.lap].toLowerCase()}` : ''}${v.cho ? ', nếu chưa ai trả lời' : ''}</span>` : ''}${v.st === 'xong' ? `<span class="sm dim">Xong ${tmf(v.xong)}${v.ly ? `, ${esc(v.ly.toLowerCase())}` : ''}</span>` : ''}${v.ghi ? `<span class="sm dim">${esc(v.ghi)}</span>` : ''}${v.tin ? `<span class="sm dim mot">${esc(v.tin)}</span>` : ''}</button>${v.conv ? `<button class="src" data-a="mo" data-v="${esc(v.conv)}"${v.r ? ` data-r="${v.r}"` : ''}>${ic(v.type === 2 ? 'mail' : 'zalo')}${esc(v.ten || 'Mở tin')}</button>` : ''}</li>`;
export const henRow = h => `<li class="nv"><span class="tron tinh">${ic('gio')}</span><div class="grow nd"><h3>${esc(h.text || (h.x.dan ? 'Nhãn dán' : `${(h.x.tep || []).length} tệp đính kèm`))}</h3><span class="sm dim">Tự gửi lúc ${hen(h.at)}${h.text && h.x.tep?.length ? `, kèm ${h.x.tep.length} tệp` : ''}</span><button class="src" data-a="mo" data-v="${esc(h.conv)}">${ic(h.type === 2 ? 'mail' : 'zalo')}${esc(h.ten)}</button></div><span class="row wrap">${nut('hendoi', 'gio', 'Đổi giờ', `${h.id} ${h.at}`)}${nut('hengui', 'gui', 'Gửi ngay', h.id)}${nut('henhuy', 'x', 'Huỷ, không gửi', h.id)}</span></li>`;
const saoRow = m => `<li><button class="l" data-a="mo" data-v="${esc(m.conv)}" data-r="${m.r}">${av({ name: m.conv_name, type: m.type, anh: m.anh }, ' m')}<span class="grow"><h3>${esc(m.conv_name)}</h3><span class="sm dim mot">${m.self ? 'Bạn' : esc(m.who)}: ${bieuH(m.text, m.conv)}</span></span><span class="sm dim">${tm(m.ts)}</span></button></li>`;
const nhom = (id, t, l, mo = true, f = viecRow) => (l.length ? `<details id="d-${id}"${mo ? ' open' : ''}><summary>${t} <span class="dim">${so(l.length)}</span></summary><ul class="nvl">${l.map(f).join('')}</ul></details>` : '');
export const viec = async giu => {
  if (!giu && !V) MAIN.innerHTML = '<p class="pad pb12 dim">Đang mở</p>'; const [n, s] = await Promise.all([api('nv'), api('sao')]); V = { ...n, sao: s.ds }; if (hash() !== 'viec' || S.vt !== 'nhac') return;
  const y = MAIN.scrollTop, cu = giu && $('.vv') ? new Map([...MAIN.querySelectorAll('details')].map(d => [d.id, d.open])) : null, f = $('#nvq'), chu = f?.value || '', co = document.activeElement === f, mai = day0(Date.now()) + 864e5;
  const L = V.ds, qua = L.filter(v => v.qua), nay = L.filter(v => v.at && !v.qua && v.at < mai), sau = L.filter(v => v.at >= mai), khong = L.filter(v => !v.at);
  MAIN.innerHTML = `<div class="pad"><div class="view vv">${dauViec('nhac', `<span class="sm dim">${ST.nhan.viec ? 'Tới giờ app báo trên màn hình đang mở, không mở thì nhắn qua Telegram.' : `Tới giờ app báo trên màn hình đang mở.${ST.nhan.co ? ' Muốn báo cả khi không mở app thì bật Telegram trong Cài đặt.' : ''}`}</span>`)}<form data-f="nvnhanh" class="nvf"><input id="nvq" name="q" maxlength="300" autocomplete="off" aria-label="Thêm việc" placeholder="Thêm việc, ví dụ: 9h mai gọi bên cáp chốt giá"><button class="b p">Thêm</button><span class="sm" id="nvg" role="status"></span></form>
  <div class="cols"><section>${L.length || V.hen.length ? '' : `<p class="dim pb12">Chưa có việc nào. Gõ ở trên, hoặc mở một tin rồi chọn Nhắc ${esc(goi())} việc này.</p>`}${nhom('qua', 'Quá giờ', qua)}${nhom('nay', 'Hôm nay', nay)}${nhom('sau', 'Sắp tới', sau)}${nhom('khong', 'Chưa đặt giờ', khong)}${nhom('xong', 'Đã xong', V.xong, false)}</section>
  <div class="side"><section>${nhom('hen', 'Tin hẹn giờ gửi', V.hen, true, henRow) || '<h2>Tin hẹn giờ gửi</h2><p class="sm dim">Chưa hẹn tin nào. Lúc soạn tin, bấm biểu tượng dấu cộng rồi chọn Hẹn giờ gửi.</p>'}</section><section><h2>Tin đánh dấu</h2>${V.sao.length ? `<ul class="lines">${V.sao.map(saoRow).join('')}</ul>` : '<p class="sm dim">Chưa đánh dấu tin nào.</p>'}</section></div></div></div></div>`;
  if (cu) for (const [id, o] of cu) { const d = document.getElementById(id); if (d) d.open = o; } if (giu) MAIN.scrollTop = y; const g = $('#nvq'); g.value = chu; if (co) g.focus(); xemGio(); if (!giu && !matchMedia('(pointer:coarse)').matches) g.focus({ preventScroll: true });
};
const xemGio = () => { const e = $('#nvg'), q = $('#nvq'); if (!e || !q) return; const v = q.value.trim() ? docViec(q.value) : null; e.innerHTML = !v ? '' : v.at ? `<span class="due">${ic('gio')}Nhắc lúc ${hen(v.at)}</span>` : '<span class="dim">Chưa thấy giờ trong câu, việc sẽ nằm ở mục Chưa đặt giờ.</span>'; };
document.addEventListener('input', e => {
  if (e.target.id === 'nvq') xemGio();
  if (e.target.name === 'at') docLai(e.target.form);
  // Trong hộp đặt nhắc mới: gõ giờ vào tên việc thì ô ngày giờ đổi theo, cho tới khi người dùng tự chọn giờ
  const f = e.target.closest?.('form[data-f=nhacviec]'); if (!f || !D.nhac || D.nhac.id) return; if (e.target.name === 'at') D.nhac.tay = true; else if (e.target.name === 'chu' && !D.nhac.tay) { const g = docGio(e.target.value); if (g) datGio(f, g.at); }
});

/* ---------- thẻ báo tới giờ ---------- */
const B = document.createElement('div'); B.id = 'baov'; B.setAttribute('role', 'alert'); B.popover = 'manual'; document.body.append(B); let L = [];
const veBao = () => {
  const mo = B.matches(':popover-open'); if (!L.length) { if (mo) B.hidePopover(); B.innerHTML = ''; return; }
  B.innerHTML = L.slice(0, 3).map(v => `<article class="bv"><div class="row"><span class="due grow">${ic('gio')}${hen(v.at)}</span>${nut('bvdong', 'x', 'Đóng, việc vẫn còn trong mục Việc', v.id)}</div><h3>${esc(v.chu)}</h3>${v.cho ? '<p class="sm dim">Họ vẫn chưa trả lời.</p>' : ''}${v.ghi ? `<p class="sm dim">${esc(v.ghi)}</p>` : ''}${v.ten ? `<p class="sm dim">${esc(v.ten)}${v.tin ? `: ${esc(v.tin)}` : ''}</p>` : ''}<div class="row wrap"><button class="b p" data-a="nvxong" data-v="${v.id}">Xong</button><button class="b" data-a="bvsau" data-v="${v.id}">Nhắc lại sau</button>${v.conv ? `<button class="b" data-a="mo" data-v="${esc(v.conv)}"${v.r ? ` data-r="${v.r}"` : ''}>Mở tin</button>` : ''}</div></article>`).join('') + (L.length > 3 ? `<button class="b" data-a="nhachen">Còn ${L.length - 3} việc nữa</button>` : '');
  if (mo) B.hidePopover(); noi(B); B.showPopover(); // hiện lại để luôn nằm trên hộp thoại đang mở
};
const boBao = id => { L = L.filter(v => v.id !== Number(id)); veBao(); };
export const denGio = (ds, may) => { for (const v of ds) { L = L.filter(x => x.id !== v.id); L.unshift(v); if (may?.()) hienTB(`Nhắc việc: ${v.chu}`, { body: [v.ten, v.ghi].filter(Boolean).join('\n'), tag: `nv${v.id}`, requireInteraction: true }, v.conv ? `tin-${v.conv}${v.r ? `~${v.r}` : ''}` : 'viec'); } veBao(); };
/** Mở app lên thì báo lại những việc đã tới giờ trong lúc app đóng */
export const quaGio = async () => { const bo = new Set(JSON.parse(sessionStorage['mm.bv'] || '[]')), l = (await api('nv')).ds.filter(v => v.qua && !bo.has(`${v.id}:${v.at}`)); L = l.reverse(); veBao(); };
export const capNhatBao = ds => { const m = new Map(ds.map(v => [v.id, v])); L = L.filter(v => m.get(v.id)?.qua); veBao(); };

export const gioNhac = async x => { const [id, at] = x.split(' ').map(Number); await api('nv/hoan', { id, at }); boBao(id); toast(`Sẽ nhắc lại lúc ${hen(at)}.`); };
export const ANV = menu => ({
  nvxong: async x => { const [id, on] = x.split(' '), r = await api('nv/xong', { id: Number(id), on: on !== '0' }); boBao(id); if (on === '0') return; if (r.ke) toast(`Xong. Lần tới nhắc lúc ${hen(r.ke)}.`, () => lam(async () => { await api('nv', { id: Number(id), at: r.cu }).catch(() => {}); })()); else toast('Đã xong.', () => lam(() => api('nv/xong', { id: Number(id), on: false }))()); },
  nvsua: x => { const v = [...(V?.ds || []), ...(V?.xong || []), ...(S.nv || [])].find(v => v.id === Number(x)); if (v) moNhac({ ...v, tin: v.tin, ten: v.ten }); }, nvxoa: async x => { const { v } = await api('nv/xoa', { id: Number(x) }); D.close(); boBao(x); toast('Đã xoá việc.', () => lam(() => api('nv', { ...v, id: undefined, at: v.at > Date.now() ? v.at : 0, lap: v.at > Date.now() ? v.lap : '', cho: v.at > Date.now() && !!v.cho }))()); },
  nhachen: () => { S.vt = 'nhac'; H.go('viec'); }, bvdong: x => { const v = L.find(v => v.id === Number(x)); if (v) sessionStorage['mm.bv'] = JSON.stringify([...JSON.parse(sessionStorage['mm.bv'] || '[]'), `${v.id}:${v.at}`].slice(-100)); boBao(x); }, bvsau: (x, e) => menu([['10 phút nữa', phut(Date.now() + 6e5)], ...GIO()].map(([t, at]) => ['bvsau2', 'gio', t, `${x} ${at}`]), e.getBoundingClientRect().left, e.getBoundingClientRect().bottom + 6), bvsau2: x => gioNhac(x),
  chongio: (x, e) => { const f = e.closest('form'); datGio(f, Number(x)); if (D.nhac) D.nhac.tay = true; f.querySelectorAll('.cgn .b').forEach(b => b.setAttribute('aria-pressed', b === e)); },
  themnhac: () => moNhac({ conv: S.conv, ten: S.c.name, tin: 'Nhắc về cuộc trò chuyện này', chu: `Nhắn lại ${S.c.name}`, at: GIO()[1][1] }),
  hendoi: x => { const [id, at] = x.split(' ').map(Number); dlg('Đổi giờ gửi', `<form class="gap8" data-f="hendoi" data-v="${id}">${oGio(at, true)}<p class="warn" role="alert" hidden></p><div class="row"><button class="b p">Lưu</button><button type="button" class="b" data-a="dong">Thôi</button></div></form>`); D.nhac = null; },
  hengui: async x => { await api('hen/doi', { id: Number(x) }); toast('Đang gửi.'); if (hash() === 'viec') await trangViec(true); }, henhuy: async x => { const r = await api('gui/huy', { id: Number(x) }); toast(r.ok ? 'Đã huỷ, tin sẽ không gửi.' : chuaHuy(r)); if (hash() === 'viec') await trangViec(true); },
});
/** Các biểu mẫu của phần này, trả true nếu đã xử lý */
export const formNhac = async (k, d, f) => {
  if (k === 'nhacviec') { const o = D.nhac, at = layGio(d.at), v = await api('nv', { id: o.id, r: o.r, conv: o.conv, chu: d.chu, ghi: d.ghi, at, lap: d.lap, cho: !!d.cho }); D.close(); toast(v.at ? `Sẽ nhắc lúc ${hen(v.at)}.` : 'Đã thêm vào mục Việc.'); return true; }
  if (k === 'nvnhanh') { const v = docViec(d.q || ''); if (!v.chu) { toast('Chưa ghi việc cần làm.'); return true; } f.reset(); xemGio(); const r = await api('nv', v); toast(r.at ? `Sẽ nhắc lúc ${hen(r.at)}.` : 'Đã thêm việc.', () => lam(() => api('nv/xoa', { id: r.id }))()); return true; }
  if (k === 'hendoi') { await api('hen/doi', { id: Number(f.dataset.v), at: layGio(d.at) }); D.close(); toast(`Sẽ gửi lúc ${hen(layGio(d.at))}.`); if (hash() === 'viec') await trangViec(true); return true; } return false;
};
export const napNV = lam(async () => { await napST(); if (hash() === 'viec' && S.vt === 'nhac') await viec(true); });
export const nhanViec = () => ST.nv?.qua || 0;
