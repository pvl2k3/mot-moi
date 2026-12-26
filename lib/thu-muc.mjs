// Thư mục trò chuyện của Telegram (All, Unread, Bot...): đọc đúng danh sách và thứ tự người dùng đã xếp bên Telegram, rồi xét cuộc nào nằm trong thư mục nào theo luật của Telegram.
import { dangAn, dangTat } from './kho.mjs';

const CO = ['contacts', 'nonContacts', 'groups', 'broadcasts', 'bots', 'excludeMuted', 'excludeRead', 'excludeArchived'];
/** Danh sách thư mục Telegram trả về. id 0 là mục Tất cả. so: đổi một địa chỉ của Telegram ra mã trong app, địa chỉ của chính mình thì có mã riêng. */
export const docThuMuc = (r, so) => {
  const l = (Array.isArray(r) ? r : r?.filters || []).map(f => { if (/Default$/.test(f?.className || '')) return { id: 0 }; const ten = String(f?.title?.text ?? f?.title ?? '').trim(); return f?.id && ten ? { id: Number(f.id), ten: ten.slice(0, 40), co: CO.filter(k => f[k]), ghim: ma(f.pinnedPeers, so), gom: ma(f.includePeers, so), bo: ma(f.excludePeers, so) } : null; }).filter(Boolean);
  return !l.length || l.some(f => !f.id) ? l : [{ id: 0 }, ...l];
};
const ma = (l, so) => [...new Set((l || []).map(so).filter(Boolean))];
/** Cuộc c có nằm trong thư mục f không. Cuộc được thêm tay hay được ghim trong thư mục thì luôn nằm trong đó, cuộc còn lại xét theo loại rồi mới tới tắt thông báo, đã đọc, lưu trữ. */
export const thuoc = (f, c) => !f.bo.includes(c.zid) && (f.gom.includes(c.zid) || f.ghim.includes(c.zid) || (f.co.includes(c.loai) && (!f.co.includes('excludeMuted') || !c.tat || c.goi) && (!f.co.includes('excludeRead') || c.chua || c.goi) && (!f.co.includes('excludeArchived') || !c.an)));
/** mo: cuộc đang mở, vừa đọc xong thì vẫn giữ trong danh sách tới khi mở cuộc khác, như bên Telegram */
const cuoc = (kho, acc, mo = '') => {
  const bot = new Set(kho.q('SELECT k FROM kv WHERE k>=? AND k<?').all(`bot:${acc}:`, `bot:${acc};`).map(x => x.k.slice(4))), kenh = new Set(kho.q('SELECT k FROM kv WHERE k>=? AND k<?').all(`kenh:${acc}:`, `kenh:${acc};`).map(x => x.k.slice(5))), quen = new Set(kho.get(`${acc}.lh`) || []);
  return kho.q('SELECT id,zid,type,unread,goi,tat,an,last_ts FROM conv WHERE acc=? AND kin=0').all(acc).map(c => ({ id: c.id, zid: c.zid, ts: c.last_ts, loai: kenh.has(c.id) ? 'broadcasts' : c.type ? 'groups' : bot.has(c.id) ? 'bots' : quen.has(c.zid) ? 'contacts' : 'nonContacts', that: c.unread > 0, chua: c.unread > 0 || c.id === mo, goi: c.goi > 0, tat: !!dangTat(c.tat), an: dangAn(c.an, c.last_ts, c.tat) }));
};
/** Các thư mục kèm số cuộc chưa đọc trong từng thư mục. tat: số của mục Tất cả. */
export const dsTM = (kho, acc, { tat = 0, loc = null } = {}) => { const l = kho.get(`${acc}.tm`) || []; if (l.length < 2) return []; const L = loc && new Set(loc), C = cuoc(kho, acc).filter(c => c.that && (!L || L.has(c.id))); return l.map(f => (f.id ? { id: f.id, ten: f.ten, n: C.filter(c => thuoc(f, c)).length } : { id: 0, n: tat })); };
/** Những cuộc trong một thư mục: ghim là các cuộc ghim riêng trong thư mục đó, đúng thứ tự. Không còn thư mục này thì trả null. */
export const trongTM = (kho, acc, id, { loc = null, mo = '' } = {}) => {
  const f = id > 0 && (kho.get(`${acc}.tm`) || []).find(f => f.id === id); if (!f) return null; const L = loc && new Set(loc), C = cuoc(kho, acc, mo).filter(c => (!L || L.has(c.id)) && thuoc(f, c)), theo = new Map(C.map(c => [c.zid, c.id])), ghim = f.ghim.map(z => theo.get(z)).filter(Boolean);
  return { ghim, ids: C.filter(c => c.ts > 0 && !ghim.includes(c.id)).map(c => c.id) };
};
