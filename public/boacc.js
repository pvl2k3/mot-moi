/* Xoá một tài khoản không dùng nữa khỏi app: giữ tin cũ (đưa lại được) hoặc xoá hẳn cả tin. Phần máy chủ ở lib/bo-acc.mjs. */
import { D, H, S, ST, acc, api, dauTk, dlg, esc, napST, nut, so, toast } from './chung.js';
import { boNhan } from './nhan.js';
import { coKho } from './tele.js';
import { roiCuoc } from './lui.js';

const LOAI = { zalo: 'Zalo', mail: 'hộp thư gốc', tele: 'Telegram', mess: 'Messenger', wx: 'WeChat' }, loi = '<p class="warn" role="alert" hidden></p>';
const coGi = x => [x.cuoc && `${so(x.cuoc)} cuộc trò chuyện`, x.tin && `${so(x.tin)} tin`].filter(Boolean).join(', ');
/** Bản nằm trên Telegram thì app không gỡ. Chuyện riêng trên Messenger không bao giờ đưa lên đó nên khỏi nhắc. */
const conLai = kind => `Tin bên ${LOAI[kind]} không bị đụng tới.${coKho() && kind !== 'mess' ? ' Ảnh, tệp đã cất lên kênh Telegram thì vẫn nằm ở đó, muốn bỏ thì xoá trong Telegram.' : ''}${kind === 'wx' ? ' PC chạy phần nối WeChat vẫn giữ một bản trong thư mục mot-moi-wechat.' : ''}`;
/** Nút xoá ở mỗi dòng tài khoản. Nick do bot giữ thì app không có quyền xoá. */
export const nutBo = a => (a.src === 'bot' || a.tt?.vao ? '' : nut('botk', 'xoa', `Xoá ${a.name} khỏi app`, a.id));
/** Tài khoản vừa xoá mà đang được chọn, hay đang mở một cuộc của nó, thì thôi không giữ nữa */
export const soatBA = () => {
  if (S.acc && !ST.accs.some(a => a.id === S.acc)) { S.acc = ''; boNhan(); }
  if (S.conv && !ST.accs.some(a => S.conv.startsWith(`${a.id}:`))) { S.tuMo = null; S.conv = null; S.c = null; if (H.here() === 'hopthu') roiCuoc('hopthu'); }
};
const xong = async chu => { D.close(); await napST(); soatBA(); if (H.here() === 'caidat') await H.caidat(true); toast(chu); };
const hoi = async id => {
  const a = acc(id); if (a.giu) return dlg(`Chưa xoá được ${esc(a.name)}`, '<p>Tài khoản Telegram này đang giữ kho dữ liệu: ảnh, tệp và bản lưu tin của mọi tài khoản khác. Xoá nó thì mở lại tệp cũ không được nữa, nên app không cho xoá.</p><div class="row"><button class="b" data-a="dong">Đóng</button></div>');
  const x = await api(`acc/xem?acc=${id}`); if (!a.src && !x.tin) { await api('acc/bo', { acc: id }); return xong(`Đã xoá ${a.name}.`); }
  const them = [x.hen && `${so(x.hen)} tin đang hẹn giờ của tài khoản này sẽ bị huỷ.`, x.viec && `${so(x.viec)} việc lấy từ các cuộc đó cũng ẩn theo.`].filter(Boolean).join(' ');
  dlg(`Xoá ${esc(a.name)} khỏi app?`, `<form class="gap8" data-f="boacc" data-v="${id}">${a.src ? '<p>Tài khoản đang nối. App sẽ ngắt trước rồi mới xoá.</p>' : ''}<fieldset class="lcr"><legend class="sm">Tin cũ thì sao${x.tin ? ` (${coGi(x)})` : ''}</legend><label class="chon ck"><input type="radio" name="kieu" value="cat" checked><span>Giữ lại<small class="dim">Tài khoản và các cuộc trò chuyện của nó không hiện ở đâu trong app nữa. Muốn xem lại thì vào đây bấm Đưa lại.</small></span></label><label class="chon ck"><input type="radio" name="kieu" value="xoa"><span>Xoá luôn tin và tệp<small class="dim">Mất hẳn khỏi app, không lấy lại được.</small></span></label></fieldset>${them ? `<p class="sm dim">${them}</p>` : ''}${loi}<div class="row wrap"><button class="b p do">Xoá tài khoản</button><button type="button" class="b" data-a="dong">Thôi</button></div></form>`);
};
/** Hỏi lần nữa: xoá tin là việc không quay lại được */
const hoiHan = (id, kind, ten, x) => dlg('Xoá hẳn, không lấy lại được', `<form class="gap8" data-f="boaccx" data-v="${id}"><p>${coGi(x) || 'Mọi tin'} của <strong>${esc(ten)}</strong> sẽ mất khỏi app, kể cả ảnh, tệp, ghi chú và việc lấy từ đó.</p><p class="sm dim">${conLai(kind)}</p>${loi}<div class="row wrap"><button class="b p do">Xoá hẳn</button><button type="button" class="b" data-a="dong">Thôi</button></div></form>`);
/** Cuối mục Tài khoản: những tài khoản đã xoá khỏi danh sách mà còn giữ tin */
export const mucDaBo = () => (ST.cat?.length ? `<details class="dabo"${S.moBo ? ' open' : ''}><summary>Đã xoá khỏi danh sách (${ST.cat.length})</summary>${ST.cat.map(a => `<div class="opt tk"><span class="row">${dauTk({ id: a.id, kind: a.kind, tu: a.ten, who: a.ten }, ' l')}<span>${esc(a.ten)}<small>${a.xoa ? `Đang xoá hẳn${a.n ? `, còn ${so(a.n)} tin` : ''}` : `Còn giữ ${so(a.n)} tin`}</small></span></span><span class="row">${a.xoa ? '' : `<button class="b" data-a="duatk" data-v="${a.id}">Đưa lại</button>${nut('xoahan', 'xoa', `Xoá hẳn tin của ${a.ten}`, a.id)}`}</span></div>`).join('')}</details>` : '');
document.addEventListener('toggle', e => { if (e.target.matches?.('.dabo')) S.moBo = e.target.open; }, true);
export const ABA = {
  botk: x => hoi(x), duatk: async x => { const t = ST.cat.find(a => a.id === x)?.ten || ''; await api('acc/dua', { acc: x }); await xong(`Đã đưa ${t} lại vào danh sách.`); },
  xoahan: async x => { const a = ST.cat.find(a => a.id === x); if (a) hoiHan(x, a.kind, a.ten, await api(`acc/xem?acc=${x}`)); },
};
export const formBA = async (k, d, f) => {
  if (k === 'boacc') { const id = f.dataset.v, a = acc(id); if (d.kieu === 'xoa') { hoiHan(id, a.kind, a.name, await api(`acc/xem?acc=${id}`)); return true; } await api('acc/bo', { acc: id, kieu: 'cat' }); await xong(`Đã xoá ${a.name} khỏi danh sách. Tin cũ vẫn còn, xem ở cuối mục Tài khoản.`); return true; }
  if (k === 'boaccx') { const id = f.dataset.v, t = ST.cat?.find(a => a.id === id)?.ten || acc(id).name; await api('acc/bo', { acc: id, kieu: 'xoa' }); await xong(`Đang xoá hẳn ${t}.`); return true; }
  return false;
};
