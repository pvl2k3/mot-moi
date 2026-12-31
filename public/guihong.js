/* Sổ các tin bấm gửi ở máy này mà máy chủ chưa nhận. Mỗi lần gửi có một mã, máy chủ nhớ mã đó nên gửi lại mấy lần cũng chỉ thành một tin.
   Tin nằm trong sổ từ lúc bắt đầu gửi tới lúc máy chủ nhận, có cất trong trình duyệt: rớt mạng hay tải lại trang thì vẫn còn đúng trong cuộc của nó, kèm Gửi lại và Bỏ, không đụng tới câu đang gõ. */
import { $, H, S, ST, api, bieuH, denBao, hienTB, lam, toast } from './chung.js';
import { themMoi, veDS } from './chat.js';
import { choBao, veRows } from './app.js';
import { dangKhoa } from './khoaman.js';

const KHOA = 'mm.guido';
/** { id, ma, conv, st, text, x: phần để vẽ, b: phần gửi cho máy chủ, F: tệp, goi(), err, ten, kin }
    st: 'len' tệp đang lên máy chủ, 'di' đang gửi, 'hong' chưa gửi được, 'giu' ghi âm chờ bấm Gửi.
    cat: đã cất trong trình duyệt, tải lại trang vẫn còn. ngo: mất câu trả lời nên chưa chắc là máy chủ chưa nhận. */
export const DOI = [];
let lan = 0; export const soMoi = () => `w${++lan}`, maMoi = () => [...crypto.getRandomValues(new Uint8Array(12))].map(n => n.toString(16).padStart(2, '0')).join('');
const doc = () => { try { return JSON.parse(localStorage[KHOA] || '[]'); } catch { return []; } };
const ghi = (ma, moi) => { try { const l = doc().filter(d => d.ma !== ma); if (moi) l.push(moi); if (l.length) localStorage[KHOA] = JSON.stringify(l); else delete localStorage[KHOA]; return !!moi; } catch { return false; /* trình duyệt hết chỗ: tin chỉ còn trong trang, trang sẽ hỏi trước khi đóng */ } };
/** Cất một tin. Tệp còn chưa lên máy chủ thì không cất được. */
export const catDoi = d => { d.cat = !!d.b && ghi(d.ma, { ma: d.ma, conv: d.conv, st: d.st, b: d.b, x: d.x, err: d.err, sua: d.sua, ten: d.ten, kin: d.kin }); };
export const veDoi = conv => { if (S.c?.id === conv) veDS(); if (H.here() === 'hopthu') veRows(); };
export const boDoi = d => { const i = DOI.indexOf(d); if (i >= 0) DOI.splice(i, 1); if (d.ma) ghi(d.ma); };
export const xoaDoi = () => { DOI.length = 0; delete localStorage[KHOA]; };
const nap = l => { for (const d of l) if (!DOI.some(x => x.ma === d.ma)) DOI.push({ ...d, id: soMoi(), text: d.b.text || '', thoai: d.b.thoai, F: [], cat: true, ngo: d.st !== 'giu' }); };
/** Trang nào cũng ghi chung một sổ: tab kia gửi được rồi thì tab này cũng bỏ, tab kia có tin hỏng thì tab này cũng thấy */
addEventListener('storage', e => { if (e.key && e.key !== KHOA) return; const l = doc(), co = new Set(l.map(d => d.ma)), C = new Set(); for (const d of [...DOI]) if (d.cat && d.st !== 'di' && !co.has(d.ma)) { DOI.splice(DOI.indexOf(d), 1); C.add(d.conv); } const n = DOI.length; nap(l.filter(d => d.st !== 'di')); for (const d of DOI.slice(n)) C.add(d.conv); if (ST) for (const c of C) veDoi(c); hoiSo(); });

/* ---------- hỏi lại máy chủ ---------- */
let hHoi = 0, luot = 0;
/** Đứt mạng lúc đợi trả lời thì có khi tin đã tới máy chủ: hỏi lại các mã còn ngờ, mã nào máy chủ có rồi thì bỏ khỏi sổ. Chưa nối được thì hỏi tiếp, thưa dần. */
export const hoiSo = () => {
  clearTimeout(hHoi); if (!DOI.some(d => d.ngo)) { luot = 0; return; }
  hHoi = setTimeout(async () => {
    const L = DOI.filter(d => d.ngo), xong = co => { luot = 0; for (const d of L) { if (d.st === 'di' && !d.cu) continue; d.ngo = false; if (co[d.ma]) { boDoi(d); if (d.conv === S.conv) lam(themMoi)(); /* lúc rớt mạng trang có thể đã lỡ tin này: lấy về kẻo nó biến khỏi khung */ } else if (d.st === 'di') { d.st = 'hong'; catDoi(d); } } for (const c of new Set(L.map(d => d.conv))) veDoi(c); };
    try { if (!ST || $('#app').hidden) throw new Error('chưa vào app'); xong((await api('gui/co', { ds: L.map(d => ({ conv: d.conv, ma: d.ma })) })).co); } catch (e) { if (e.st === 404) return xong({}); /* máy chủ bản cũ chưa biết mã */ luot++; hoiSo(); }
  }, luot ? Math.min(30_000, 700 * 2 ** luot) : 300);
};
addEventListener('online', () => { luot = 0; hoiSo(); });
nap(doc()); for (const d of DOI) if (d.st === 'di') Object.assign(d, { cu: true, err: 'Trang bị tải lại giữa lúc đang gửi.' }); hoiSo();

/* ---------- báo tin hỏng ---------- */
/** Chữ ngắn của một tin trong sổ, để hiện ở dòng ngoài danh sách */
const chuNgan = d => d.text || (d.x?.thoai || d.thoai ? 'Tin thoại' : d.x?.tep?.[0]?.name || 'Tin');
/** Dấu đỏ ở dòng của cuộc này ngoài danh sách, như chữ Nháp: tin chưa gửi được, ghi âm còn chờ bấm Gửi */
export const dauHong = c => { const L = DOI.filter(d => d.conv === c.id), h = L.findLast(d => d.st === 'hong'), g = L.findLast(d => d.st === 'giu'), t = h ? chuNgan(h) : c.hong; return t ? `<em class="nhp">Chưa gửi được:</em> ${bieuH(t, c.id)}` : g ? `<em class="nhp">Chưa gửi:</em> Ghi âm ${phut(g.thoai)}` : ''; };
export const phut = s => `${Math.floor(s / 60)}:${String(Math.floor(s) % 60).padStart(2, '0')}`;
/** Báo một tin chưa gửi được: đang mở đúng cuộc đó thì dòng đỏ trong cuộc đã nói rồi. Trang đang khuất thì hiện thông báo của máy như có tin mới. Trò chuyện đang ẩn thì không nói tên, không chép chữ. da: trong trang đã có chỗ khác báo rồi. */
export const baoHong = ({ conv, ten, kin, loi, the, da }) => {
  if (dangKhoa()) { if (choBao()) hienTB('Một mối', { body: 'Có tin chưa gửi được. Mở khoá để xem.', tag: 'guikhoa' }, 'hopthu'); return; }
  const t = kin ? 'Có tin chưa gửi được trong một trò chuyện đã ẩn.' : `Chưa gửi được tới ${ten}: ${loi}`;
  if (!da && (S.bds || S.conv !== conv || H.here() !== 'hopthu')) toast(t, null, 12_000, kin ? null : ['Mở', () => denBao(`tin-${conv}`)]);
  if (choBao() && (document.hidden || !document.hasFocus())) hienTB(kin ? 'Có tin chưa gửi được' : `Chưa gửi được tới ${ten}`, { body: kin ? 'Tin nằm trong một trò chuyện đã ẩn.' : loi, tag: kin ? 'guian' : `gui${the}` }, kin ? 'hopthu' : `tin-${conv}`);
};
/** Người nhận của một cuộc, để câu báo gọi đúng tên. tl: thư đang trả lời, người nhận của nó có khi không phải người của thư cuối */
export const nguoiNhan = (id, ten = 'người này', tl) => { const c = (S.c?.id === id && S.c) || S.ds.find(c => c.id === id) || {}, r = S.ds.find(c => c.id === id); return c.kin ? { kin: 1 } : { ten: tl?.toi?.map(v => v.ten || v.dc).join(', ') || (c.type === 2 && r?.khach?.replace(/^Tới /, '')) || c.name || ten }; };
