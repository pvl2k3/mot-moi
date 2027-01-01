/* Sinh nhật bạn bè trên Zalo: dòng nhắc ở đầu Hộp thư, phần Sinh nhật trong trang Hôm nay, mục Sinh nhật trong Danh bạ.
   Bấm Gửi lời chúc thì app mở cuộc trò chuyện và điền sẵn một câu vào ô soạn, chủ sửa rồi tự bấm gửi. App không bao giờ tự gửi. */
import { $, D, S, ST, acc, av, dauTk, dlg, esc, ic, moTin, nut, so, toast } from './chung.js';
import { N, chen } from './chat.js';
import { dangNhan } from './nhan.js';

const CHUC = 'Chúc mừng sinh nhật! Chúc luôn mạnh khoẻ, gia đình hạnh phúc, công việc thuận lợi.';
/** Nhớ theo ngày, riêng máy này: ai đã bấm chúc, và có bấm bỏ dòng nhắc chưa. Sang ngày khác thì tính lại từ đầu. */
const O = 'mm.sinhnhat', nay = () => new Date().toDateString(), nho = () => { try { const x = JSON.parse(localStorage[O] || '{}'); return x.d === nay() && Array.isArray(x.l) ? x : { d: nay(), l: [] }; } catch { return { d: nay(), l: [] }; } }, ghi = x => { localStorage[O] = JSON.stringify(x); };
export const xoaSN = () => { delete localStorage[O]; };
const conLai = () => { const x = nho(); return x.thoi ? [] : (ST.sinh || []).filter(u => (!S.acc || u.acc === S.acc) && !x.l.includes(u.conv)); };
const nhieuNick = () => ST.accs.filter(a => a.kind === 'zalo' && a.src).length > 1;
const cacTen = l => { const T = l.slice(0, l.length > 3 ? 2 : 3).map(u => `<b>${esc(u.ten)}</b>`); return l.length > 3 ? `${T.join(', ')} và ${so(l.length - 2)} người nữa` : T.join(', ').replace(/, (<b>[^,]*<\/b>)$/, ' và $1'); };
/** Dòng nhắc ở đầu Hộp thư, chỉ ở danh sách chung, khi không lọc gì */
export const nhacSN = () => { const l = S.tab === 'all' && !dangNhan() ? conLai() : []; return l.length ? `<div class="nhac snh"><p>${ic('banh')}<span>Hôm nay là sinh nhật ${cacTen(l)}.</span></p><span class="row"><button class="b p" data-a="snxem">Gửi lời chúc</button><button class="b" data-a="snthoi">Bỏ qua</button></span></div>` : ''; };
export const chuCon = u => (u.con === 0 ? 'hôm nay' : u.con === 1 ? 'ngày mai' : `còn ${so(u.con)} ngày`);
/** Một người trong danh sách sinh nhật. da: hôm nay đã bấm chúc rồi */
export const oSN = u => { const da = u.con === 0 && nho().l.includes(u.conv); return `<li class="moi snd"><button type="button" class="ng" data-a="xemng" data-v="${esc(`${u.acc} ${u.uid}`)}" data-n="${esc(u.ten)}">${av({ name: u.ten, anh: u.anh }, ' m')}<span class="grow"><b>${esc(u.ten)}</b><small class="dim">${u.ngay}${u.con === 0 ? '' : `, ${chuCon(u)}`}${da ? ', đã mở để chúc' : ''}</small></span>${nhieuNick() ? dauTk(acc(u.acc)) : ''}</button>${u.con === 0 ? `<button type="button" class="b${da ? '' : ' p'}" data-a="snchuc" data-v="${esc(u.conv)}">Gửi lời chúc</button>` : nut('mo', 'zalo', `Nhắn tin cho ${u.ten}`, u.conv)}</li>`; };
/** Phần Sinh nhật ở trang Hôm nay: người hôm nay đứng đầu, rồi tới một tuần sắp tới */
export const homSN = l => (l?.length ? `<section class="snhom"><div class="hngh"><h2>Sinh nhật</h2><button class="b q" data-a="snhet">Xem hết</button></div><ul class="lines">${l.slice(0, 6).map(oSN).join('')}</ul>${l.length > 6 ? `<p class="sm dim">Còn ${so(l.length - 6)} người trong tuần này.</p>` : ''}</section>` : '');
const THANG = n => `Tháng ${n}`;
/** Mục Sinh nhật trong Danh bạ: hôm nay, 7 ngày tới, rồi theo từng tháng */
export const dsSN = l => {
  const n = new Date(), G = [['Hôm nay', l.filter(u => u.con === 0)], ['Bảy ngày tới', l.filter(u => u.con > 0 && u.con <= 7)]], M = new Map(), th = u => { const d = new Date(n.getFullYear(), n.getMonth(), n.getDate() + u.con); return `${d.getMonth() + 1}/${d.getFullYear()}`; };
  for (const u of l) if (u.con > 7) { const k = th(u); M.has(k) || M.set(k, []); M.get(k).push(u); } for (const [k, x] of M) { const [t, y] = k.split('/').map(Number); G.push([`${THANG(t)}${y !== n.getFullYear() ? ` năm ${y}` : ''}`, x]); }
  return G.filter(g => g[1].length).map(([t, x]) => `<section><h3>${t} <span class="dim">${so(x.length)}</span></h3><ul class="lines">${x.map(oSN).join('')}</ul></section>`).join('');
};

/** Mở cuộc trò chuyện rồi điền lời chúc vào ô soạn, khi ô đó còn trống. Người dùng chuyển sang cuộc khác giữa chừng thì thôi. */
let luot = 0;
const chuc = async id => {
  const l = ++luot, x = nho(); if (!x.l.includes(id)) { x.l.push(id); ghi(x); } if (D.open) D.close(); moTin(id); const t = Date.now(); let da = false;
  for (;;) { if (l !== luot || Date.now() - t > 9000) return; if (S.conv === id) da = true; else if (da) return; const o = $('#draft'); if (da && o && !S.tai && S.c?.id === id && $('#detail')?.cuoc === id && N(id).doan === undefined) { if (o.value.trim()) return toast('Ô soạn đang có chữ gõ dở nên app không điền lời chúc.'); o.focus({ preventScroll: true }); chen(CHUC); o.setSelectionRange(o.value.length, o.value.length); return toast('Đã điền sẵn lời chúc. Sửa lại cho hợp rồi bấm gửi.'); } await new Promise(r => setTimeout(r, 60)); }
};
export const ASN = ({ xemMuc, veLai }) => ({
  snchuc: id => chuc(id), snthoi: () => { const x = nho(); ghi({ ...x, thoi: 1 }); veLai(); toast('Đã bỏ qua lời nhắc hôm nay. Xem lại ở Danh bạ, mục Sinh nhật.', () => { ghi({ ...nho(), thoi: 0 }); veLai(); }); },
  snxem: () => { const l = conLai(); if (l.length === 1) return chuc(l[0].conv); dlg('Sinh nhật hôm nay', `<ul class="lines">${l.map(oSN).join('')}</ul><p class="sm dim">App chỉ điền sẵn lời chúc vào ô soạn, bạn xem lại rồi tự bấm gửi.</p>`); },
  snhet: () => xemMuc('sinh'),
});
