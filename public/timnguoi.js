/* Bảng Tìm người trên Zalo: gõ số điện thoại hay tên người dùng, những người vừa tìm nằm sẵn bên dưới. Kèm dòng "Cùng nhóm" dưới tên người lạ. */
import { $, D, acc, api, av, esc, lam, nut, so, toast } from './chung.js';
import { anMenu } from './chuot.js';
import { laSdt, xemNguoi } from './nguoi.js';
import { zaloDung } from './nhom.js';

/** Biết nhau từ đâu: các nhóm chung app đang thấy */
export const cungNhom = u => (u.chung ? `<span class="sm dim">Cùng nhóm ${u.chung.ten.map(esc).join(', ')}${u.chung.n > u.chung.ten.length ? ` và ${so(u.chung.n - u.chung.ten.length)} nhóm khác` : ''}</span>` : '');
/** Tên người dùng Zalo: chữ không dấu, số, dấu chấm, gạch dưới, có ít nhất một chữ cái. Có @ hay không đều được. */
export const laTen = s => { const t = /^@?([a-z\d][\w.]{2,39})$/i.exec(String(s).trim())?.[1]; return t && /[a-z]/i.test(t) ? t : ''; };

/* ---------- trong các ô tìm ---------- */
/** Gõ @ten trong ô tìm. Chỉ hỏi Zalo khi bấm, vì gõ dở cũng ra một tên. */
export const mucTenZ = (q, id = '') => { const t = /^@/.test(q.trim()) && laTen(q), a = id ? acc(id) : zaloDung(); return t && a?.kind === 'zalo' && a.tt?.st === 'ok' ? `<section class="tso"><h2 class="sm dim top0">Tìm trên Zalo</h2><div class="dbw"><button class="dbn" data-a="zten" data-v="${esc(`${a.id} ${t}`)}">${av({ name: t }, ' m')}<span class="grow"><b>@${esc(t)}</b><small class="dim">Tìm người có tên người dùng này</small></span></button></div></section>` : ''; };

/* ---------- bảng Tìm người ---------- */
/** Bàn phím điện thoại mở sẵn dãy số, muốn gõ tên thì bấm đổi */
export const oTim = () => '<label class="f">Số điện thoại hoặc tên người dùng<input name="sdt" type="text" inputmode="tel" autocapitalize="none" spellcheck="false" maxlength="60" required autocomplete="off" placeholder="0903 456 789 hoặc @tennguoidung"></label><button type="button" class="lk tnchu" data-a="tnchu">Gõ tên người dùng</button>';
const veGan = (a, ds) => { const e = $('#timgan', D); if (!e || e.dataset.v !== a) return; e.hidden = !ds.length; e.innerHTML = ds.length ? `<div class="row"><h3 class="grow">Tìm gần đây</h3><button type="button" class="lk" data-a="tgbo" data-v="${a}">Xoá hết</button></div>${ds.map(u => `<div class="dbw"><button type="button" class="dbn" data-a="xemng" data-v="${a} ${esc(u.uid)}" data-n="${esc(u.ten)}">${av({ name: u.ten, anh: u.anh }, ' m')}<span class="grow"><b>${esc(u.ten)}</b><small class="dim">${esc(u.tim)}</small></span></button>${nut('tgbo', 'x', `Bỏ ${u.ten} khỏi danh sách`, `${a} ${u.uid}`)}</div>`).join('')}` : ''; };
export const napGan = lam(async a => veGan(a, (await api(`ban/timgan?acc=${a}`)).ds)), khungGan = a => `<section id="timgan" class="tgan" data-v="${a}" hidden></section>`;
/** Hỏi Zalo bằng thứ vừa gõ, nhớ lại người tìm được */
export const timNg = async (a, chu) => { const t = !laSdt(chu) && laTen(chu), u = await api(t ? 'ban/ten' : 'ban/tim', { acc: a, nho: true, ...(t ? { ten: t } : { sdt: chu }) }); napGan(a); return u; };

export const ATN = {
  tnchu: (x, e) => { const i = $('[name=sdt]', D), chu = i.inputMode === 'tel'; i.inputMode = chu ? 'text' : 'tel'; e.textContent = chu ? 'Gõ số điện thoại' : 'Gõ tên người dùng'; i.focus(); },
  tgbo: async x => { const [a, uid] = x.split(' '); veGan(a, (await api('ban/timgan/xoa', { acc: a, uid })).ds); },
  zten: async x => { anMenu(); const [a, ten] = x.split(' '); toast(`Đang tìm @${ten} trên Zalo.`, null, 20_000); const u = await api('ban/ten', { acc: a, ten, nho: true }); toast('Đã thấy.', null, 900); return xemNguoi(a, u.uid, { ten: u.ten, anh: u.anh }); },
};
