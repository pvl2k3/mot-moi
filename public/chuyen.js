/* Gửi tin, ảnh, tệp đang có trong app sang nơi khác mà không phải tải về rồi tải lên lại. Zalo, Telegram, Messenger, WeChat thì chuyển thẳng, giữ đúng loại của tin gốc. Mail thì mở thư mới có sẵn tệp đính kèm, vì thư còn cần tiêu đề. */
import { $, D, DD, S, ST, VELAI, acc, api, av, chuTk, dauTk, dlg, esc, hangChon, ic, lam, toast } from './chung.js';
import { anMenu, guiDuoc, xepCum, xetTep } from './chat.js';
import { CN, thoiChon } from './nhanh.js';
import { maMoi } from './guihong.js';
import { DAI } from './tach.js';
import { chonHop, dungDc, hopGui, soanTep } from './thu.js';

/** Có chỗ nào gửi đi được không, để hiện hay giấu các nút chuyển tiếp */
export const coChuyen = () => ST.set.gui && (guiDuoc().length > 0 || hopGui().length > 0);
export const chuyenDuoc = m => coChuyen() && !m.del && !['poll', 'note', 'other', 'mail', 'call'].includes(m.kind);
/** CT: bảng đang mở. moi: đồ chia sẻ từ app khác vào, chưa có trong app (public/vao.js); tep là các tệp của nó đã lên máy chủ. r: các món, acc: tài khoản đang lọc (null là tất cả), chon: Map nơi đã chọn, khoá là mã cuộc trò chuyện hoặc "mail:địa chỉ". ma: mã của lần chuyển này, rớt mạng rồi bấm Gửi lại thì nơi đã nhận không nhận lần hai */
let CT = null, seq = 0; export const boChuyen = () => { CT = null; }; const laThu = k => k.startsWith('mail:'), enc = encodeURIComponent;
/** Tên tệp của một món nếu tin chứa nó đang nằm trên màn hình */
const tenMon = k => { const [r, i = 0] = String(k).split('/'), m = S.tin?.find(m => m.r === Number(r)); return !m ? '' : m.kind === 'mail' ? m.x.files?.[i]?.name || '' : m.kind === 'file' ? m.x.name || '' : ''; };
/** Hình nhỏ của các ảnh sắp chuyển, để thấy đủ hay thiếu tấm nào trước khi bấm Gửi */
const HIEN = 6, anhCua = rs => rs.map(k => S.tin?.find(m => m.r === Number(k))).filter(m => m?.kind === 'photo' && !m.del), hinhNho = L => (L.length ? `<div class="ctanh">${L.slice(0, HIEN).map(m => `<img src="/v/${m.r}${m.x.pid ? `?${m.x.pid}` : ''}" width="48" height="48" alt="">`).join('')}${L.length > HIEN ? `<span>+${L.length - HIEN}</span>` : ''}</div>` : '');
/** rs: số của tin, "số/thứ tự" cho tệp trong thư, "k…" cho tệp đã đưa cho trợ lý. ten: tên tệp để ghi lên đầu bảng. Bấm từ khung xem ảnh, xem PDF thì gửi xong hay đóng bảng đều quay lại đúng chỗ đang xem. */
export const chuyenTiep = (rs, { ten = '', moi = null } = {}) => {
  const thoi = t => { moi?.dong(); toast(t); }, xem = D.open && VELAI[D.className]?.(), ve = xem?.ve; ten ||= xem?.ten || ''; const L = guiDuoc(), H = hopGui(), A = [...L, ...H]; if (!ST.set.gui) return thoi('Đang tắt gửi tin từ app. Vào Cài đặt, mục Gửi tin từ app để bật.'); if (!A.length) return thoi('Cần một tài khoản đang nối để chuyển tiếp.'); anMenu(); ten ||= rs.length === 1 ? tenMon(rs[0]) : ''; const anh = moi ? [] : anhCua(rs);
  CT = { r: rs, ma: maMoi(), moi, acc: A.length > 1 ? null : A[0], chon: new Map(), hinh: new Map(), nhieu: A.length > 1 }; const chip = (v, h, t) => `<button class="b" data-a="ctacc" data-v="${v}" aria-pressed="${v === (CT.acc?.id || '')}" title="${esc(t)}">${h}</button>`;
  dlg(moi ? moi.tep.length > 1 ? `Gửi ${moi.tep.length} tệp` : moi.tep.length ? 'Gửi tệp' : 'Gửi đoạn chữ' : rs.length > 1 ? `Chuyển tiếp ${rs.length} ${anh.length === rs.length ? 'ảnh' : 'mục'}` : 'Chuyển tiếp', `${hinhNho(anh)}${ten ? `<p class="ctten sm dim">${ic('file')}<span>${esc(ten)}</span></p>` : ''}<div class="find">${ic('tim')}<input id="ctq" type="search" autocomplete="off"></div><div class="dachon" id="ctdc" role="group" aria-label="Người đã chọn" hidden></div>${CT.nhieu ? `<div class="scroll" id="ctacc">${chip('', 'Tất cả', 'Mọi tài khoản')}${A.map(x => chip(x.id, `${dauTk(x)}${esc(chuTk(x))}`, x.name)).join('')}</div>` : ''}<div id="ctds"></div><textarea id="ctchu" rows="1" maxlength="${DAI}" aria-label="Tin nhắn đi kèm" placeholder="Nhập tin nhắn đi kèm">${esc(moi?.chu || '')}</textarea><div class="row"><span class="grow sm dim" id="ctbang" role="status"></span><button class="b p" data-a="ctgui" disabled>Gửi</button></div>`, 'ctd');
  DD.hoi = () => (CT?.chon.size > 0 ? 'Người đã chọn chưa gửi tới.' : ($('#ctchu')?.value.trim() || '') !== (moi?.chu || '').trim() && 'Tin nhắn đi kèm chưa gửi.'); DD.dong = () => { CT = null; moi?.dong(); ve?.(); }; D.duoi = !!ve; doiO(); if (matchMedia('(pointer:fine)').matches) $('#ctq').focus(); nap('');
};
const doiO = () => { const a = CT.acc, t = a?.kind === 'mail' ? 'Tìm người nhận thư, hoặc gõ địa chỉ mail' : hopGui().length && !a ? 'Tìm người, nhóm, địa chỉ mail' : 'Tìm người hoặc nhóm', e = $('#ctq'); e.placeholder = t; e.setAttribute('aria-label', t); $('#ctbang').textContent = a ? `Gửi bằng ${a.name}` : ''; };
const o1 = (k, ten, hinh, phu, dau) => { CT.hinh.set(k, hinh); return `<label class="chon"><input type="checkbox" data-c="ctchon" data-v="${esc(k)}" data-n="${esc(ten)}"${CT.chon.has(k) ? ' checked' : ''}>${hinh}<span class="grow">${esc(ten)}${phu ? `<small class="dim">${esc(phu)}</small>` : ''}</span>${dau}</label>`; };
const nap = lam(async q => {
  const s = ++seq, t = CT, k = q.trim(), a = t.acc, thu = a?.kind === 'mail', N = thu ? [] : a ? [a] : guiDuoc(), H = thu ? [a] : a ? [] : hopGui(), lay = async (x, them = '') => (await api(`convs?acc=${x.id}${them}`)).convs, dau = x => (a || !t.nhieu ? '' : `<span class="tkr" title="${esc(x.name)}">${dauTk(x)}</span>`);
  const [C, M] = await Promise.all([Promise.all(N.map(async x => (k ? lay(x, `&q=${enc(k)}`) : a ? [...await lay(x), ...await lay(x, '&tab=danhba')] : lay(x)))), H.length && (k || a) ? api(`thu/goiy?acc=${a ? a.id : ''}&q=${enc(k)}&n=${a ? 30 : 6}`).then(d => d.ds) : []]);
  if (s !== seq || CT !== t || !$('#ctds')) return; const L = (N.length > 1 ? C.flat().sort((x, y) => y.last_ts - x.last_ts) : C.flat()).filter(c => c.kenh !== 1).slice(0, 80), go = H.length && dungDc(k) && !M.some(v => v.dc === k.toLowerCase()) ? [{ ten: '', dc: k.toLowerCase() }] : [], T = [...go, ...M], h = thu ? a : H[0];
  $('#ctds').innerHTML = `${H.length && !k ? `<button type="button" class="chon ctm" data-a="ctthu"><span class="av" aria-hidden="true">${ic('mail')}</span><span class="grow">Soạn thư mới<small class="dim">Đính kèm sẵn, điền người nhận sau</small></span></button>` : ''}${L.map(c => o1(c.id, c.name, av(c), '', dau(acc(c.acc)))).join('')}${T.map(v => o1(`mail:${v.dc}`, v.ten || v.dc, av({ name: v.ten || v.dc }), v.ten ? v.dc : 'Gửi qua mail', dau(h))).join('')}` || '<p class="dim">Không thấy ai khớp.</p>'; $('#ctds').scrollTop = 0;
});
/** Đồ từ app khác chia sẻ vào: chọn nơi gửi như chuyển tiếp, bấm Gửi mới đưa tệp lên. moi: { tep: [{ ten, size }], chu, len(bao): đưa lên, trả các tệp đã lên, dong(): đóng bảng } */
export const guiMoi = moi => chuyenTiep([], { moi, ten: !moi.tep.length ? '' : moi.tep.length > 1 ? `${moi.tep[0].ten} và ${moi.tep.length - 1} tệp khác` : moi.tep[0].ten });
/** Gửi tệp vừa lên tới từng nơi. Mỗi nơi cần một bản riêng vì gửi xong là máy chủ dọn. Bản của ai giữ cho người đó tới khi đóng bảng: nơi đầu nhận rồi mà mất trả lời thì bấm Gửi lại, nơi sau vẫn còn bản để đi. Nơi nào gửi rồi thì bỏ chọn, để bấm Gửi lại không bị trùng. Đã sửa chữ thì là lượt mới, giữ mã cũ là chữ mới bị coi như gửi rồi. */
const guiTep = async (t, c, chu, thu) => {
  if (t.chu !== undefined && t.chu !== chu) t.ma = maMoi(); t.chu = chu; const B = t.ban ||= new Map(), K = [...c.map(([k]) => k), ...(thu ? ['thu'] : [])].filter(k => !B.has(k)), dau = !B.size, n = K.length - dau;
  if (t.tep.length && K.length) { const D = [...(n ? (await api('tailen/them', { id: (dau ? t.tep : [...B.values()].at(-1)).map(f => f.id), n })).tep : []), ...(dau ? [t.tep] : [])]; K.forEach((k, i) => B.set(k, D[i])); }
  for (const [k, ten] of c) { try { await api('gui', { id: k, text: chu, tep: (B.get(k) || []).map(f => f.id), ma: t.ma }); } catch (e) { nap($('#ctq')?.value || ''); throw new Error(`Chưa gửi được tới ${ten}: ${e.message}`); } t.chon.delete(k); }
  return B.get('thu') || [];
};
const chia = () => { const l = [...CT.chon]; return [l.filter(([k]) => !laThu(k)), l.filter(([k]) => laThu(k))]; };
const capNut = () => { hangChon($('#ctdc'), [...CT.chon].map(([k, ten]) => [k, ten, CT.hinh.get(k) || av({ name: ten })]), 'ctbochon'); const b = $('[data-a=ctgui]'), [c, m] = chia(); b.disabled = !CT.chon.size; b.textContent = !CT.chon.size ? 'Gửi' : !m.length ? `Gửi tới ${c.length} nơi` : c.length ? `Gửi ${c.length} nơi rồi soạn thư` : 'Soạn thư'; };
/** thuMoi: bấm Soạn thư mới nên chưa có người nhận. Tệp cho thư lấy trước, nặng quá thì báo ngay lúc chưa gửi đi đâu. */
const gui = async (thuMoi = false) => {
  const t = CT, [c, m] = chia(), chu = $('#ctchu').value.trim(), bang = $('#ctbang'), nut = $('[data-a=ctgui]'), h = setTimeout(() => { if (CT === t) bang.textContent = 'Đang lấy tệp, đợi chút'; }, 900); if (t.dang) return; t.dang = nut.disabled = true;
  try {
    if (t.moi) { for (const f of t.moi.tep) for (const [k, ten] of t.chon) { const loi = !laThu(k) && xetTep({ name: f.ten, size: f.size > 0 ? f.size : 1 }, acc(k.split(':')[0])); if (loi) throw new Error(c.length > 1 ? `${ten}: ${loi}` : loi); } t.tep ||= await t.moi.len(s => { clearTimeout(h); if (CT === t) bang.textContent = s; }); if (CT !== t) return; bang.textContent = 'Đang gửi'; }
    const hop = (m.length || thuMoi) && (t.acc?.kind === 'mail' ? t.acc.id : t.hop && hopGui().some(a => a.id === t.hop) ? t.hop : chonHop()), kem = t.moi ? { tep: await guiTep(t, c, chu, !!hop), chu: '' } : hop && await api('keptu', { acc: hop, r: t.r }); if (c.length && !t.moi) await api('chuyen', { r: t.r, toi: c.map(([k]) => k), chu, ma: t.ma }); if (CT !== t) return; thoiChon();
    if (hop) DD.dong = () => { CT = null; t.moi?.dong(); }; D.close(); if (c.length) toast(`Đang ${t.moi ? 'gửi' : 'chuyển tiếp'} tới ${c.length > 2 ? `${c[0][1]}, ${c[1][1]} và ${c.length - 2} nơi khác` : c.map(x => x[1]).join(' và ')}.`);
    if (hop) await soanTep({ acc: hop, toi: m.map(([k, ten]) => ({ dc: k.slice(5), ten: ten === k.slice(5) ? '' : ten })), tep: kem.tep, chu: [chu, kem.chu].filter(Boolean).join('\n\n') });
  } finally { clearTimeout(h); t.dang = false; if (CT === t) { doiO(); capNut(); } }
};
document.addEventListener('input', e => { if (e.target.id !== 'ctq' || !CT) return; clearTimeout(CT.t); CT.t = setTimeout(() => CT && nap(e.target.value), 220); });
export const ACT = {
  chuyentiep: x => chuyenTiep(x.split(' ').map(k => (/^\d+$/.test(k) ? Number(k) : k))), cnchuyen: () => { const T = xepCum(S.tin).map(m => m.r); return chuyenTiep([...CN.keys()].sort((a, b) => T.indexOf(a) - T.indexOf(b))); }, ctbochon: x => { CT.chon.delete(x); const e = [...document.querySelectorAll('#ctds [data-c=ctchon]')].find(e => e.dataset.v === x); if (e) e.checked = false; capNut(); if (matchMedia('(pointer:fine)').matches) $('#ctq').focus(); }, ctgui: () => gui(), ctthu: () => gui(true),
  ctacc: x => { CT.acc = x ? acc(x) : null; if (CT.acc?.kind === 'mail') CT.hop = x; for (const b of document.querySelectorAll('#ctacc .b')) b.setAttribute('aria-pressed', b.dataset.v === x); doiO(); return nap($('#ctq').value); },
};
export const CCT = { ctchon: e => { const { v, n } = e.dataset; if (e.checked) CT.chon.set(v, n); else CT.chon.delete(v); if (CT.chon.size > 20) { CT.chon.delete(v); e.checked = false; toast('Mỗi lần chuyển tiếp tối đa 20 nơi.'); } capNut(); } };
