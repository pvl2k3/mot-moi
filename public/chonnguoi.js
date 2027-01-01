/* Hộp chọn người hoặc nhóm, dùng chung cho tạo nhóm, thêm thành viên, gửi danh thiếp, đặt phó nhóm, gắn nhãn cho nhiều cuộc…
   Tìm bằng tên, bằng số điện thoại, dán cả danh sách số; lọc theo nhãn; chọn cả loạt đang hiện. */
import { $, D, DD, ST, api, av, dlg, esc, flat, hangChon, ic, lam, so, toast } from './chung.js';
import { chamThe } from './nhan.js';
import { laSdt, timSo1 } from './nguoi.js';

/** Mỗi lần dán hỏi Zalo nhiều nhất chừng này số, cách nhau một chút, kẻo Zalo khoá việc tìm bằng số của nick */
const SO_NHIEU = 30, NGHI = 700, MOI_LAN = 200;
const loi = '<p class="warn" role="alert" hidden></p>', nghi = ms => new Promise(r => setTimeout(r, ms));
/** Bảng đang mở. chon: Map mã → tên. ds: danh bạ đã nạp. them: người tìm được bằng số mà danh bạ không có. loc: '' | 'n' nhóm | 'b' người | số của nhãn. hien: đang vẽ mấy dòng. so: các số đã hỏi mà không ra ai. */
let CN = null, seq = 0;
export const dangChonNg = () => CN;
/** Mọi số điện thoại có trong một đoạn chữ, giữ thứ tự, bỏ số trùng */
export const cacSo = s => [...new Set([...String(s).matchAll(/(?<!\d)(?:\+?84|0)(?:[\s.()-]{0,2}\d){9}(?!\d)|\+(?!84)[1-9]\d{8,13}(?!\d)/g)].map(m => laSdt(m[0])).filter(Boolean))];
const chuSo = s => String(s).replace(/\D/g, '').replace(/^84(?=\d{3})/, '0');
/** o = { t: tiêu đề, dau: phần trên ô tìm, nut: chữ trên nút hoặc hàm nhận số người, a: lệnh của nút, xong: nhận Map mã → tên,
    acc: lấy danh bạ của nick này, ds: có sẵn danh sách thì khỏi hỏi danh bạ, bo: Set mã không hiện, san: Map đã chọn sẵn,
    mot: chỉ chọn một, it: ít nhất mấy người, nhieu: nhiều nhất mấy người, g: 1 khi chọn nhóm, so: false là không tìm bằng số, phuSo: hiện số điện thoại dưới tên } */
export const chonNguoi = async o => {
  const coSo = !o.ds && o.so !== false, tim = o.tim || (o.ds ? 'Tìm tên' : coSo ? 'Tên, hoặc dán số điện thoại' : 'Tìm trong danh bạ'); CN = { a: 'cnxong', nhieu: 100, ...o, coSo, chon: o.san || new Map(), ds: null, them: [], loc: '', hien: MOI_LAN, so: new Map(), dang: null };
  dlg(o.t, `${o.dau || ''}<div class="find">${ic('tim')}<input id="cnq" type="search" autocomplete="off" aria-label="${tim}" placeholder="${tim}"></div><div class="scroll" id="cnloc" role="group" aria-label="Lọc" hidden></div>${o.mot ? '' : '<div class="dachon" id="cndc" role="group" aria-label="Người đã chọn" hidden></div>'}<div id="ctds"><p class="dim">Đang mở danh bạ</p></div>${o.duoi || ''}${loi}<div class="row"><span class="grow sm dim" id="cnn" role="status"></span><button class="b p" data-a="${CN.a}" disabled>${chuNut(0)}</button></div>`, 'ctd cnd');
  const ma = () => [...CN.chon.keys()].sort().join(), dau = ma(); DD.hoi = () => ma() !== dau && 'Đã chọn mà chưa xong.'; const s = ++seq, d = o.ds ? { ds: o.ds } : await api(`banbe?acc=${o.acc}`); if (s !== seq || !$('#cnq')) return;
  CN.ds = d.ds.filter(u => !o.bo?.has(u.uid) && !(o.acc && u.anh === 'may')); /* Cloud của tôi không phải là người */ veLoc(); veCN();
};
const chuNut = n => (typeof CN.nut === 'function' ? CN.nut(n) : CN.nut);
/** Hàng lọc: chỉ bày thứ thật sự có trong danh sách */
const veLoc = () => {
  const e = $('#cnloc'); if (!e) return; const L = CN.ds, co = new Set(L.flatMap(u => u.the || [])), T = (ST.the || []).filter(t => co.has(t.id)), g = L.some(u => u.g) && L.some(u => !u.g), nut = (v, h) => `<button type="button" class="b" data-a="cnloc" data-v="${v}" aria-pressed="${String(CN.loc) === String(v)}">${h}</button>`;
  e.hidden = !T.length && !g; e.innerHTML = e.hidden ? '' : `${nut('', 'Tất cả')}${g ? nut('b', 'Bạn bè') + nut('n', 'Nhóm') : ''}${T.map(t => nut(t.id, `${chamThe(t)}${esc(t.ten)}`)).join('')}`;
};
const chuO = () => $('#cnq')?.value || '';
/** Những dòng khớp với ô tìm và hàng lọc */
const khop = () => {
  const chu = chuO(), S = CN.coSo ? cacSo(chu) : [], q = flat(chu).trim(), k = /[a-z]/.test(q) ? '' : chuSo(chu), T = [...CN.them, ...CN.ds]; let l = T.filter(u => !CN.loc || (CN.loc === 'n' ? u.g : CN.loc === 'b' ? !u.g : u.the?.includes(Number(CN.loc))));
  if (S.length) return { S, l: l.filter(u => u.so?.some(x => S.includes(x))) };
  return { S, l: l.filter(u => !q || flat(u.ten).split(/\s+/).some((w, i, a) => a.slice(i).join(' ').startsWith(q)) || (k.length > 2 && u.so?.some(x => x.includes(k)))), k: k.length > 2 ? k : '' };
};
const dong = (u, k, S) => { const s = k ? u.so?.find(x => x.includes(k)) : S.length ? u.so?.find(x => S.includes(x)) : CN.phuSo && u.so?.[0], phu = [s, u.phu].filter(Boolean).join(', '); return `<label class="chon"><input type="${CN.mot ? 'radio' : 'checkbox'}" name="cn" data-c="cnchon" data-v="${esc(u.uid)}" data-n="${esc(u.ten)}"${CN.chon.has(u.uid) ? ' checked' : ''}>${av({ name: u.ten, anh: u.anh, type: CN.g || (u.g ? 1 : 0) })}<span class="grow">${esc(u.ten)}${phu ? `<small class="dim">${esc(phu)}</small>` : ''}</span>${(ST.the || []).filter(t => u.the?.includes(t.id)).slice(0, 2).map(chamThe).join('')}</label>`; };
/** Phần tìm bằng số nằm trên danh sách: số nào có trong ô mà chưa thấy trong danh bạ thì hỏi Zalo */
const phanSo = (S, l) => {
  if (!S.length) return ''; const co = new Set(l.flatMap(u => u.so || [])), can = S.filter(x => !co.has(x) && !CN.so.has(x)), khong = S.filter(x => !co.has(x) && CN.so.has(x)); if (S.length === 1 && can.length && !CN.dang) hoiMot(can[0]);
  const ch = khong.map(x => [x, CN.so.get(x)]), K = ch.filter(([, c]) => !c).map(([x]) => x), L = ch.filter(([, c]) => c);
  return `<div class="cnso" aria-live="polite">${CN.dang ? `<p class="sm dim">Đang tìm ${esc(CN.dang)} trên Zalo<span class="dots"></span></p>` : S.length > 1 && can.length ? `<button type="button" class="b w" data-a="cntim">${ic('tim')}Tìm ${so(can.length)} số trên Zalo</button>${can.length > SO_NHIEU ? `<p class="sm dim">Mỗi lần tìm nhiều nhất ${SO_NHIEU} số, bấm thêm lần nữa để tìm tiếp.</p>` : ''}` : ''}${K.length ? `<p class="sm dim">Không có ai dùng Zalo, hoặc không cho tìm bằng số: ${K.map(esc).join(', ')}</p>` : ''}${L.map(([x, c]) => `<p class="sm warn">${esc(x)}: ${esc(c)}</p>`).join('')}</div>`;
};
const veCN = () => {
  if (!CN?.ds || !$('#ctds')) return; const { S, l, k = '' } = khop(), chu = chuO().trim(), ca = !CN.mot && l.length > 1 && (l.length <= CN.nhieu) && (chu || CN.loc || CN.ca), het = ca && l.every(u => CN.chon.has(u.uid)), con = l.length - CN.hien;
  $('#ctds').innerHTML = `${phanSo(S, l)}${ca ? `<button type="button" class="chon ctm cnca" data-a="cnca" data-v="${het ? 0 : 1}"><span class="tich${het ? ' co' : ''}" aria-hidden="true">${het ? ic('an') : ''}</span><span class="grow">${het ? 'Bỏ chọn' : 'Chọn'} cả ${so(l.length)} ${CN.g ? 'nhóm' : CN.loai || 'người'} đang hiện</span></button>` : ''}${l.slice(0, CN.hien).map(u => dong(u, k, S)).join('')}${con > 0 ? `<button type="button" class="b w cnthem" data-a="cnthem">Còn ${so(con)} ${CN.g ? 'nhóm' : CN.loai || 'người'}, bấm để hiện thêm hoặc gõ tên để tìm</button>` : ''}${l.length || S.length ? '' : '<p class="dim">Không có gì khớp.</p>'}`; nutCN();
};
const nutCN = () => {
  hangChon($('#cndc'), [...CN.chon].map(([k, ten]) => { const u = CN.ds.find(u => u.uid === k) || CN.them.find(u => u.uid === k); return [k, ten, av({ name: ten, anh: u?.anh, type: CN.g || (u?.g ? 1 : 0) })]; }), 'cnbochon'); const b = $(`[data-a=${CN.a}]`, D), n = CN.chon.size; if (b) { b.disabled = n < (CN.it || 1); if (typeof CN.nut === 'function') b.textContent = chuNut(n); }
  const e = $('#cnn'); if (e) e.textContent = !n ? '' : CN.mot ? `Đã chọn ${[...CN.chon.values()][0]}` : `Đã chọn ${so(n)} ${CN.g ? 'nhóm' : CN.loai || 'người'}`;
};
const du = () => toast(`Mỗi lần chọn nhiều nhất ${so(CN.nhieu)} ${CN.g ? 'nhóm' : CN.loai || 'người'}.`);

/* ---------- hỏi Zalo bằng số ---------- */
/** Ghi kết quả của một số vào bảng. chon: tìm cả loạt thì chọn luôn người tìm được */
const nhan = (c, sdt, o, chon) => {
  if (o.st === 'loi') { c.so.set(sdt, o.chu); return; } if (o.st !== 'co') { c.so.set(sdt, ''); return; } const u = o.u, uid = String(u.uid); if (u.me) { c.so.set(sdt, 'Đây là số của chính mình.'); return; } if (c.bo?.has(uid)) { c.so.set(sdt, `${u.ten} đã có trong nhóm.`); return; }
  const co = c.ds.find(x => x.uid === uid) || c.them.find(x => x.uid === uid); if (co) co.so = [...new Set([...(co.so || []), sdt])]; else c.them.unshift({ uid, ten: u.ten, anh: u.anh, so: [sdt], phu: u.ban ? '' : 'chưa là bạn' }); if (chon && !c.chon.has(uid) && c.chon.size < c.nhieu) c.chon.set(uid, co?.ten || u.ten);
};
/** Gõ đủ một số thì tự hỏi, khỏi bấm. Số nước ngoài không biết gõ hết chưa nên đợi lâu hơn. */
let hMot = 0; const hoiMot = sdt => { clearTimeout(hMot); const c = CN; hMot = setTimeout(lam(async () => { if (CN !== c || !$('#cnq') || !cacSo(chuO()).includes(sdt)) return; c.dang = sdt; veCN(); const o = await timSo1(c.acc, sdt); c.dang = null; if (CN !== c) return; nhan(c, sdt, o); veCN(); }), sdt[0] === '+' ? 900 : 250); };
const hoiNhieu = async () => {
  const c = CN; if (c.dang) return; const { S, l } = khop(), co = new Set(l.flatMap(u => u.so || [])), L = S.filter(x => !co.has(x) && !c.so.has(x)).slice(0, SO_NHIEU); for (const u of l) if (!c.chon.has(u.uid) && c.chon.size < c.nhieu) c.chon.set(u.uid, u.ten); // người đã có trong danh bạ thì chọn luôn, khỏi hỏi
  try { for (const [i, sdt] of L.entries()) { c.dang = `${i + 1} trên ${L.length} số`; if (CN === c) veCN(); const t = Date.now(), o = await timSo1(c.acc, sdt); if (CN !== c || !$('#cnq')) return; nhan(c, sdt, o, true); if (o.st === 'loi') { toast(`Zalo tạm không cho tìm tiếp, còn ${L.length - i - 1} số chưa hỏi.`, null, 8000); break; } if (Date.now() - t > 60 && i < L.length - 1) await nghi(NGHI); } } finally { c.dang = null; if (CN === c) veCN(); }
};

document.addEventListener('input', e => { if (e.target.id === 'cnq' && CN?.ds) { CN.hien = MOI_LAN; veCN(); } });
/** Ô tìm chỉ có một dòng: chép một cột số từ Excel thì trình duyệt nối các số dính vào nhau, nên tự đổi xuống dòng thành dấu phẩy */
D.addEventListener('paste', e => { if (e.target.id !== 'cnq') return; const t = e.clipboardData?.getData('text/plain') || ''; if (!/[\n\r\t]/.test(t)) return; e.preventDefault(); const i = e.target; i.setRangeText(t.trim().replace(/[\n\r\t]+/g, ', '), i.selectionStart, i.selectionEnd, 'end'); i.dispatchEvent(new Event('input', { bubbles: true })); });

export const ACN = {
  cnloc: x => { CN.loc = x; CN.hien = MOI_LAN; veLoc(); veCN(); $('#ctds').scrollTop = 0; }, cnthem: () => { CN.hien += MOI_LAN; const e = $('#ctds'), y = e.scrollTop; veCN(); e.scrollTop = y; }, cntim: () => hoiNhieu(),
  cnca: x => { const { l } = khop(); if (x === '1') { for (const u of l) { if (CN.chon.size >= CN.nhieu && !CN.chon.has(u.uid)) { du(); break; } CN.chon.set(u.uid, u.ten); } } else for (const u of l) CN.chon.delete(u.uid); const e = $('#ctds'), y = e.scrollTop; veCN(); e.scrollTop = y; },
  cnbochon: x => { CN.chon.delete(x); const e = [...document.querySelectorAll('#ctds [data-c=cnchon]')].find(e => e.dataset.v === x); if (e) e.checked = false; const y = $('#ctds').scrollTop; veCN(); $('#ctds').scrollTop = y; if (matchMedia('(pointer:fine)').matches) $('#cnq').focus(); },
  cnxong: async (x, e) => { e.disabled = true; try { await CN.xong(CN.chon, CN); } finally { e.disabled = false; } },
};
export const CCN = { cnchon: e => { const { v, n } = e.dataset; if (CN.mot) CN.chon.clear(); if (e.checked) { if (!CN.mot && CN.chon.size >= CN.nhieu) { e.checked = false; return du(); } CN.chon.set(v, n); } else CN.chon.delete(v); const b = $('.cnca'); if (b) { const { l } = khop(); if ((b.dataset.v === '0') !== l.every(u => CN.chon.has(u.uid))) { const y = $('#ctds').scrollTop; veCN(); $('#ctds').scrollTop = y; [...document.querySelectorAll('#ctds [data-c=cnchon]')].find(e => e.dataset.v === v)?.focus(); return; } } nutCN(); } };
