// Chuẩn hoá chữ và nội dung tin Zalo. Không phụ thuộc gì ngoài Node.
import { chuRong } from '../public/kieu.js';
export { chuRong, dinhDang } from '../public/kieu.js'; // trình duyệt cũng dùng để vẽ ô xem trước, nên chỉ có một bản
/** Từ gõ tắt của tin nhanh: không dấu, chỉ chữ và số, tối đa 20 ký tự */
export const tuTat = s => flat(s).replace(/[^a-z0-9]+/g, '').slice(0, 20);
export const flat = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
export const words = s => flat(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
export const TZ = 'Asia/Ho_Chi_Minh';
const F = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
export const parts = ts => Object.fromEntries(F.formatToParts(new Date(ts)).map(p => [p.type, p.value]));
export const gio = ts => { const p = parts(ts); return `${p.day}/${p.month}/${p.year} ${p.hour}:${p.minute}`; };
export const ngay = ts => { const p = parts(ts); return `${p.year}-${p.month}-${p.day}`; };
/** Giờ kèm thứ, để trợ lý tính được "thứ 3 tuần sau" là ngày nào */
/** Hai tài khoản cùng ở một nhóm thì mỗi tin nằm trong kho hai lần: giữ một, ưu tiên bản ghi là chính chủ gửi. Thứ tự giữ nguyên. */
export const motBan = L => { const M = new Map(); for (const m of L) { const k = `${Math.floor(m.ts / 1000)}|${m.kind}|${m.text}`, c = M.get(k); if (!c) M.set(k, [m]); else { const i = c.findIndex(x => x.conv.split(':')[0] !== m.conv.split(':')[0] && x.conv.split(':')[1] === m.conv.split(':')[1] && (x.self || m.self || x.who === m.who)); if (i < 0) c.push(m); else if (m.self && !c[i].self) c[i] = m; } } const giu = new Set([...M.values()].flat()); return L.filter(m => giu.has(m)); };
export const gioThu = ts => `${['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'][new Date(ts + 7 * 36e5).getUTCDay()]} ${gio(ts)}`;
/** 'YYYY-MM-DD' (giờ Việt Nam) → mốc ms đầu ngày; sai dạng thì null */
export const mocNgay = s => /^\d{4}-\d{2}-\d{2}$/.test(s ?? '') && !Number.isNaN(Date.parse(s + 'T00:00:00+07:00')) ? Date.parse(s + 'T00:00:00+07:00') : null;

export const httpUrl = u => { try { const x = new URL(String(u)); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch { return ''; } };
const json = s => { if (s && typeof s === 'object') return s; try { return JSON.parse(s) ?? {}; } catch { return {}; } };
const num = n => Number(n) > 0 ? Number(n) : undefined;
const clean = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== '' && v !== null));

/** Mã người của Zalo dài 18, 19 chữ số, đọc thành số là sai mấy chữ cuối: bọc lại thành chữ rồi mới đọc */
const jsonLon = s => { if (typeof s !== 'string') return json(s); try { return JSON.parse(s.replace(/"(?:[^"\\]|\\.)*"|\d{16,}/g, x => (x[0] === '"' ? x : `"${x}"`))) ?? {}; } catch { return json(s); } };
/** Dòng thông báo của hệ thống (ai ghim tin, ai vào nhóm, đổi tên...), không phải lời của người nào: không có người gửi, không tính chưa đọc. x: đối tượng hay chuỗi JSON đều được. Thẻ của Zalo (the) là tin thật của Zalo gửi nên không tính vào đây. */
export const laBao = m => { if (!m || (m.kind !== 'other' && m.kind !== 'note')) return false; const x = typeof m.x === 'string' ? json(m.x) : m.x || {}; return !!x.ht && !x.the; };

/** content + msgType của Zalo → { kind, text, x } để lưu và hiển thị. ngu (Ten.ngu): ai gửi và cách gọi tên, để câu thông báo ghi tên chủ đặt, việc của chính chủ thì ghi "Bạn". */
export function docTin(content, type = '', ngu = {}) {
  type = String(type || '');
  if (typeof content === 'string') return type === 'chat.sticker' && !content.trim() ? { kind: 'sticker', text: '', x: {} } : chuRong(content) ? { kind: 'other', text: '', x: clean({ type }) } : { kind: 'text', text: content, x: {} };
  const c = content && typeof content === 'object' ? content : {};
  const p = json(c.params), title = String(c.title ?? '').trim(), desc = typeof c.description === 'string' ? c.description.trim() : '';
  const href = httpUrl(c.href), thumb = httpUrl(c.thumb);
  if (type === 'chat.photo' || type === 'chat.gif') {
    return { kind: 'photo', text: title || desc, x: clean({ href: httpUrl(p.hd) || href || thumb, alt: href, thumb, w: num(p.width), h: num(p.height), goc: Number(p.is_original) === 1 ? 1 : undefined }) };
  }
  if (type === 'share.file') return { kind: 'file', text: title, x: clean({ href, name: title || 'Tệp', size: num(p.fileSize) }) };
  if (type === 'chat.video.msg') return { kind: 'video', text: title || desc, x: clean({ href, thumb, size: num(p.fileSize), dur: num(p.duration) }) };
  if (type === 'chat.voice') return { kind: 'voice', text: '', x: clean({ href: httpUrl(p.m4a) || href, dur: num(p.duration) }) };
  if (type === 'chat.sticker') return { kind: 'sticker', text: '', x: num(c.id) ? { sid: num(c.id), cat: Number(c.catId) || 0, st: num(c.type) || 7 } : {} };
  if (type === 'chat.location.new') {
    const lat = Number(p.latitude ?? p.lat), lon = Number(p.longitude ?? p.lon ?? p.lng);
    const co = coSo(p.latitude ?? p.lat) && coSo(p.longitude ?? p.lon ?? p.lng) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180, dc = title && desc && desc !== title ? desc.slice(0, 300) : ''; return { kind: 'loc', text: title || desc || 'Vị trí', x: clean({ url: href || (co ? `https://www.google.com/maps?q=${lat},${lon}` : ''), td: co ? `${lat},${lon}` : '', mota: dc, hinh: httpUrl(p.thumb) || thumb }) };
  }
  if (type === 'group.poll' && !['vote', 'update', 'close'].includes(c.action)) return { kind: 'poll', text: String(p.question ?? title ?? ''), x: clean({ pid: num(p.pollId) }) };
  if (type === 'group.poll' || (!type && POLL[c.action] && num(p.pollId))) return baoPoll(c, p, title, ngu);
  if (type === 'chat.ecard') return { kind: 'note', text: [title, desc].filter(Boolean).join('\n'), x: clean({ ht: 1, hid: maHen(p) }) };
  if (type === 'chat.recommended') {
    if (/user/.test(String(c.action))) { // danh thiếp: mã người nằm ngay ở params (đọc thành chữ, đọc thành số là sai mấy chữ số cuối), thumb là ảnh đại diện
      const d = json(c.description), uid = String(c.params ?? '').trim(); return { kind: 'card', text: title, x: clean({ phone: ['string', 'number'].includes(typeof d.phone) ? String(d.phone) : '', uid: /^\d{5,}$/.test(uid) ? uid : '', hinh: thumb }) };
    }
    if (/call/.test(String(c.action))) { // nhật ký cuộc gọi: Zalo gửi như một link không có địa chỉ
      const nho = /miss/.test(c.action) || !(Number(p.duration) > 0), di = Number(p.isCaller) === 1, giay = Math.round(Number(p.duration)) || 0;
      return { kind: 'call', text: `${Number(p.calltype) === 1 ? 'Cuộc gọi video' : 'Cuộc gọi'} ${nho ? (di ? 'đi, không ai nghe' : 'nhỡ') : `${di ? 'đi' : 'đến'}, ${giay < 60 ? `${giay} giây` : `${Math.floor(giay / 60)} phút${giay % 60 ? ` ${giay % 60} giây` : ''}`}`}`, x: clean({ dur: giay * 1000 || undefined, di: di ? 1 : 0, nho: nho ? 1 : undefined }) };
    }
    const xem = typeof p.mediaTitle === 'string' ? p.mediaTitle.trim() : '';
    return { kind: 'link', text: title || desc || xem || href, x: clean({ url: href, name: xem, mota: desc && desc !== title && desc !== href && desc !== xem ? desc.slice(0, 300) : '', hinh: thumb, src: typeof p.src === 'string' ? p.src.slice(0, 80) : '' }) };
  }
  if (type === 'chat.delete' || type === 'chat.undo') return { kind: 'undo', text: '', x: {} };
  if (c.action === 'msginfo.actionlist' || (c.action === 'show.profile' && (title || desc))) { const t = cauBao(c, title || desc, ngu); if (t) return { kind: 'other', text: t, x: { ht: 1 } }; } // tin mới thì Zalo ghi loại là webchat như tin chữ, chỉ khác ở action
  if (type !== 'webchat') { const t = theoHinh(c, p, href, thumb, title || desc, type); if (t) return t; }
  const text = title || desc || (typeof c.msg === 'string' ? c.msg : '');
  if (!chuRong(text)) return { kind: 'text', text, x: clean({ url: href, st: kieuChu(p.styles, text.length) }) };
  return { kind: 'other', text: '', x: clean({ url: href, type }) };
}

/** Câu thông báo của Zalo có chỗ trống %1$s, tên nằm ở danh sách kèm theo. Loại 1 là giờ. ten(mã, tên Zalo): tên hiện trong app. */
const dien = (s, L, ten = (u, d) => d) => String(s ?? '').replace(/%(\d+)\$s/g, (a, i, vt) => { const h = json(L)?.[i - 1]; if (!h) return ''; if (Number(h.type) === 1 && num(h.ts)) return gio(Number(h.ts)); const d = String(h.dpn ?? ''), t = ten(String(h.uid ?? ''), d); return t === 'Bạn' ? (vt ? 'bạn' : t) : Number(h.ignoreNickname) === 1 ? d : t || d; }).replace(/[ \t]+/g, ' ').trim(), viet = m => (typeof m === 'string' ? m : m?.vi || m?.en || '');
/** Câu có sẵn của Zalo ghi tên thật của chủ tài khoản ở đầu: việc của chính mình thì đổi thành "Bạn" */
export const xungBan = (t, ngu) => (ngu.minh && ngu.tenMinh && t.startsWith(`${ngu.tenMinh} `) ? `Bạn${t.slice(ngu.tenMinh.length)}` : t);
/** Câu thông báo: ghép từ mẫu câu và mã từng người để gọi đúng tên, thiếu mẫu thì lấy câu Zalo viết sẵn */
function cauBao(c, chu, ngu) {
  const p = jsonLon(c.params), m = viet(p.msg), L = [].concat(json(p.highLightsV2)), du = m && [...m.matchAll(/%(\d+)\$s/g)].every(k => { const h = L[k[1] - 1]; return h && (String(h.dpn ?? '').trim() || ngu.ten?.(String(h.uid ?? ''), '') || (Number(h.type) === 1 && num(h.ts))); }); chu = chu.replace(/^[\uFFFC\s]+/, '');
  return (du && dien(m, L, ngu.ten)) || xungBan(chu, ngu) || dien(m, L, ngu.ten);
}
/** Ai làm gì với bình chọn. Tạo và chia sẻ thì vẫn là tấm bình chọn, còn lại là một dòng thông báo như Zalo. */
const POLL = { create: 'tạo', share: 'chia sẻ', vote: 'đã tham gia bình chọn', update: 'đã thêm lựa chọn vào bình chọn', close: 'đã đóng bình chọn' };
function baoPoll(c, p, title, ngu) {
  const hoi = String(p.question ?? title ?? '').trim(), x = clean({ pid: num(p.pollId) }); if (c.action === 'create' || c.action === 'share') return { kind: 'poll', text: hoi || 'Bình chọn của nhóm', x };
  const l = jsonLon(c.params), u = String(l.uid ?? ''), ai = ngu.minh ? 'Bạn' : (/^\d{5,}$/.test(u) && ngu.ten?.(u, String(p.dName ?? ''))) || ngu.ai || String(p.dName ?? '') || 'Có người';
  return { kind: 'other', text: `${ai} ${POLL[c.action]}${hoi && hoi !== 'Bình chọn của nhóm' ? `: ${hoi}` : ''}`, x: { ...x, ht: 1 } };
}
/** Tên máy chủ của Zalo cho biết thứ cất ở đó: ảnh, video, ghi âm hay tệp. 'zalo' là của Zalo mà không rõ loại, rỗng là web khác. */
const choZalo = u => { const m = /^https:\/\/([\w.-]*?)\.?(zdn\.vn|zadn\.vn|dlfl\.vn|dlfl\.me|dlmd\.me|dlmd\.vn)\//.exec(u); return !m ? '' : /^(video|f\d+-zvc)/.test(m[1]) ? 'video' : /voice/.test(m[1]) ? 'voice' : /photo/.test(m[1]) ? 'photo' : m[2].startsWith('dlfl') ? 'file' : /^f\d+-zpc/.test(m[1]) ? 'photo' : 'zalo'; };
/** Mã nhắc hẹn giấu trong thẻ "đã tạo nhắc hẹn". Zalo không nói rõ nó nằm ở đâu nên tìm theo tên khoá, xuống tối đa 5 lớp; không thấy thì thôi, app dò theo nội dung. */
function maHen(o, sau = 0) {
  if (typeof o === 'string') { if (!/^\s*[{[]/.test(o) || o.length > 2e4) return undefined; try { o = JSON.parse(o); } catch { return undefined; } }
  if (!o || typeof o !== 'object' || sau > 5) return undefined;
  for (const [k, v] of Object.entries(o)) if (/^(reminder_?id|topic_?id|event_?id)$/i.test(k) && /^[\w-]{3,40}$/.test(String(v ?? ''))) return String(v);
  for (const v of Object.values(o).slice(0, 60)) { const m = maHen(v, sau + 1); if (m) return m; } return undefined;
}
const DUOIANH = /\.(jpe?g|png|webp|gif|jxl)(\?|$)/i, coSo = v => v !== undefined && v !== null && v !== '' && Number.isFinite(Number(v));
/** Tin không có tên loại (lấy từ điện thoại) hoặc loại hiếm: nhìn vào các trường Zalo gửi kèm mà đoán */
function theoHinh(c, p, href, thumb, chu, type) {
  chu = chu.replace(/^[\uFFFC\s]+/, ''); const viec = String(c.action || '');
  if (/^recomm\w*\./.test(viec) || ((c.type === 'l.a.header.only' || viec === 'action.open.inapp') && href)) return docTin(c, 'chat.recommended'); // Zalo viết là "recommened"
  if (p.custom_message !== undefined && p.original_type !== undefined) return { kind: 'undo', text: '', x: {} }; // trưởng nhóm hoặc người gửi đã xoá tin này
  if (/^(1|true)$/.test(String(p.is_deleted)) && !href) return { kind: 'undo', text: '', x: {} }; // điện thoại chỉ còn dấu của tin đã thu hồi
  const nen = o => { const u = httpUrl(json(o).data_url); return /^https:\/\/([\w-]+\.)*(zadn|zdn)\.vn\//.test(u) ? u : ''; }, zi = nen(p.pcItem) || nen(p.item), vi = json(p.customMsg).msg;
  if (zi || vi) { // thẻ Zalo vẽ sẵn: trong tin chỉ có tên thẻ, nội dung nằm ở zi, lib/the-zalo.mjs tải về đọc
    const nh = viec === 'zinstant.bankcard', t = dien(viet(vi) || chu, json(p.customMsg).highLightsV2); return { kind: 'other', text: nh ? 'Tài khoản ngân hàng' : t, x: clean({ zi, the: nh ? 'nh' : 'tb', ht: !nh && !zi && t && t.length < 240 ? 1 : undefined }) };
  }
  if (c.catId !== undefined && num(c.id) && !chu) return { kind: 'sticker', text: '', x: { sid: num(c.id), cat: Number(c.catId) || 0, st: num(c.type) || 7 } };
  const raw = httpUrl(p.rawUrl), hd = httpUrl(p.hd), may = choZalo(href), dur = num(p.duration), co = num(p.width) && num(p.height), anh = DUOIANH.test(href) || may === 'photo', ten = /\.[a-z][a-z0-9]{1,4}$/i.test(chu) && !DUOIANH.test(chu); // ten: chữ đi kèm là tên một tệp không phải ảnh
  const tep = () => ({ kind: 'file', text: chu, x: clean({ href, name: chu || 'Tệp', size: num(p.fileSize) }) });
  if (href && !raw && !hd && (p.fileExt || (may === 'file' && !co && !dur && !num(p.video_width) && (chu || !anh)))) return tep();
  if (httpUrl(p.m4a) || may === 'voice' || (href && !thumb && dur && /\.(aac|m4a|amr)(\?|$)/i.test(href))) return { kind: 'voice', text: '', x: clean({ href: httpUrl(p.m4a) || href, dur }) };
  if (!may && !raw && !hd && coSo(p.latitude ?? p.lat) && coSo(p.longitude ?? p.lon ?? p.lng)) return docTin(c, 'chat.location.new');
  if (!href && !viec && num(p.pollId)) return { kind: 'poll', text: String(p.question || chu || 'Bình chọn của nhóm'), x: { pid: num(p.pollId) } };
  // Video cũng có ảnh nhỏ, có rộng và cao như ảnh, nên phải xét trước ảnh
  if (href && (may === 'video' || num(p.video_width) || (dur && !anh && !raw && !hd && (num(p.fileSize) || co || httpUrl(p.thumb_url_to_renew))))) return { kind: 'video', text: chu, x: clean({ href, thumb, size: num(p.fileSize), dur }) };
  if (raw || hd || (href && ((anh && (co || !chu || (may && !ten))) || (thumb && co)))) return { kind: 'photo', text: chu, x: clean({ href: hd || raw || href || thumb, alt: href, thumb, w: num(p.width), h: num(p.height), goc: Number(p.is_original) === 1 ? 1 : undefined }) };
  if (href && (num(p.fileSize) || (may && ten))) return tep();
  if (!type && href && !viec && !may && !anh) return docTin(c, 'chat.recommended'); // chỉ có một địa chỉ web và cái tên: link
  return null;
}

const CAN = { photo: 'href', video: 'href', voice: 'href', file: 'href', sticker: 'sid', loc: 'url', link: 'url', poll: 'pid' };
/** Tin đã ra đúng kiểu và có đủ thứ để mở xem chưa: ảnh phải có địa chỉ, nhãn dán phải có số... */
export const duKieu = ({ kind, x }) => kind !== 'text' && kind !== 'other' && (!CAN[kind] || !!x?.[CAN[kind]]);
/** Đọc lại một tin đã cất, bản mới có rõ hơn hẳn bản cũ không. Chỉ đổi từ chỗ chưa ra kiểu sang kiểu rõ, không đụng tin đã đúng, không để mất chữ. cu, moi: { kind, text, x } */
export function roHon(cu, moi) {
  const x = cu.x || {}, k = cu.kind, m = moi.kind, gon = s => String(s ?? '').replace(/^[\uFFFC\s]+/, '').trim(); if (!duKieu(moi) || moi.x?.ht || x.nh || x.sua || x.zi || x.mat || x.ht || x.the || x.kin) return false;
  if (m !== 'call' && !gon(moi.text).includes(gon(cu.text))) return false;
  if (k === 'text' || k === 'other') return true; if (k !== 'photo' && k !== 'video' && k !== 'sticker') return false;
  if (!x.href && !x.alt && !x.thumb && !x.sid) return true; // cất là ảnh mà không có ảnh nào để mở
  return k !== 'sticker' && k !== m && (m === 'voice' || m === 'video') && ([x.href, x.alt].includes(moi.x.href) || choZalo(x.href || '') === m); // ghi âm từng thành video, video từng thành ảnh: vẫn là địa chỉ đó
}

/** Mã cảm xúc của Zalo → hình */
import { MA as CX } from '../public/bieu.js'; export { CX }; // cảm xúc và biểu cảm trong chữ dùng chung một bảng
const TUNG = new Intl.Segmenter('vi', { granularity: 'grapheme' }), HINH1 = /^(?:\p{Extended_Pictographic}[\p{Extended_Pictographic}\p{Emoji_Modifier}\u200d\ufe0e\ufe0f\u{e0020}-\u{e007f}]*|\p{Regional_Indicator}{2}|[0-9#*]\ufe0f?\u20e3)$/u;
/** Hình của một cảm xúc đã lưu: mã của Zalo, hoặc "e:" kèm hình. Đây là chữ máy người khác gửi tới nên chỉ nhận đúng một hình, chữ lạ thì hiện mặt cười, để không có gì ngoài hình lọt vào trang. */
export const hinhCx = s => { s = String(s ?? ''); if (Object.hasOwn(CX, s)) return CX[s]; const i = s.startsWith('e:') ? TUNG.segment(s.slice(2, 66))[Symbol.iterator]().next().value?.segment || '' : ''; return i.length <= 40 && HINH1.test(i) ? i : '🙂'; };
/** Cảm xúc trước khi ghi vào kho: mã của Zalo thì để nguyên, kể cả mã app chưa biết, nhưng bỏ ký tự điều khiển và cắt ngắn. Có thả thì không bao giờ ra chữ trống, vì trống là gỡ. */
export const gonCx = s => { s = String(s ?? ''); return !s ? '' : s.startsWith('e:') ? `e:${hinhCx(s)}` : [...s.slice(0, 200).replace(/\p{Cc}/gu, '')].slice(0, 32).join('') || '?'; };

/** Rộng và cao của ảnh JPEG, PNG, WebP, GIF, đọc từ phần đầu tệp. Không nhận ra thì trả null. */
export function coAnh(b) {
  if (b.length < 30) return null;
  if (b.readUInt32BE(0) === 0x89504e47) return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
  if (b.toString('latin1', 0, 3) === 'GIF') return { width: b.readUInt16LE(6), height: b.readUInt16LE(8) };
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') {
    const k = b.toString('latin1', 12, 16);
    if (k === 'VP8X') return { width: b.readUIntLE(24, 3) + 1, height: b.readUIntLE(27, 3) + 1 };
    if (k === 'VP8L') { const n = b.readUInt32LE(21); return { width: (n & 0x3fff) + 1, height: ((n >>> 14) & 0x3fff) + 1 }; }
    return { width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff };
  }
  if (b.readUInt16BE(0) !== 0xffd8) return null;
  let i = 2, xoay = false;
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) { i++; continue; }
    const m = b[i + 1]; if (m === 0xff || m === 0 || (m >= 0xd0 && m <= 0xd8)) { i += m === 0xff ? 1 : 2; continue; }
    const n = b.readUInt16BE(i + 2);
    if (m === 0xe1 && b.toString('latin1', i + 4, i + 8) === 'Exif') xoay = huongExif(b.subarray(i + 10, i + 2 + n)) >= 5;
    if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) { const h = b.readUInt16BE(i + 5), w = b.readUInt16BE(i + 7); return xoay ? { width: h, height: w } : { width: w, height: h }; }
    i += 2 + n;
  }
  return null;
}
/** Chiều xoay ghi trong phần đầu tệp JPEG, 1 là để nguyên */
export function huongAnh(b) { const i = b.length > 12 && b.readUInt16BE(0) === 0xffd8 ? b.subarray(0, 131072).indexOf('Exif\0\0', 2, 'latin1') : -1; return i < 0 ? 1 : huongExif(b.subarray(i + 6)); }
/** Ảnh chụp dọc trên điện thoại ghi chiều xoay trong Exif, từ 5 tới 8 là nằm ngang so với khung */
function huongExif(t) {
  try {
    const le = t.toString('latin1', 0, 2) === 'II', u16 = o => (le ? t.readUInt16LE(o) : t.readUInt16BE(o)), d = le ? t.readUInt32LE(4) : t.readUInt32BE(4);
    for (let k = 0, n = u16(d); k < n; k++) { const o = d + 2 + k * 12; if (u16(o) === 0x112) return u16(o + 8); }
  } catch { /* Exif hỏng thì coi như không xoay */ }
  return 1;
}

const NHAN = { photo: 'Ảnh', file: 'Tệp', video: 'Video', voice: 'Tin thoại', sticker: 'Nhãn dán', loc: 'Vị trí', poll: 'Bình chọn', note: 'Nhắc hẹn', card: 'Danh thiếp', call: 'Cuộc gọi', undo: 'Tin đã thu hồi', other: 'Tin dạng khác' };
/** Một dòng tóm tắt cho danh sách và cho trợ lý */
export const mot = m => {
  const t = (m.text || '').replace(/\s+/g, ' ').trim(), n = NHAN[m.kind];
  if (m.kind === 'text' || m.kind === 'link' || m.kind === 'mail' || m.kind === 'call' || (m.kind === 'other' && t)) return t;
  return n ? (t ? `[${n}] ${t}` : `[${n}]`) : t;
};
/** Khung trích dẫn trong tin Zalo. Giữ mã (g) và giờ gửi (t) của tin gốc để bấm vào là tới đúng tin: tin gốc là ảnh hay nhãn dán thì không có chữ nào để dò. */
const TRICH = { 31: 'voice', 32: 'photo', 36: 'sticker', 38: 'link', 43: 'loc', 44: 'video', 46: 'file', 49: 'photo' };
export const khungTrich = (q, minh) => {
  const dau = q.attach === undefined ? q : json(q.attach), g = String(q.globalMsgId ?? q.msgId ?? ''), t = Number(q.ts), msg = typeof q.msg === 'string' && q.msg.trim() ? q.msg : typeof dau.title === 'string' ? dau.title : '';
  const u = String(q.ownerId ?? q.uid ?? ''); return { who: minh ? 'Bạn' : q.fromD || q.name || '', ...(!minh && /^\d{5,}$/.test(u) ? { u } : {}), text: msg.slice(0, 300), ...(/^[1-9]\d*$/.test(g) ? { g } : {}), ...(t > 1e12 ? { t } : {}), ...(TRICH[q.cliMsgType] ? { k: TRICH[q.cliMsgType] } : {}) };
};
/** Tên gọi một tài khoản đã nối: chữ ngắn theo nền tảng, và tên đầy đủ kèm người hoặc địa chỉ */
const HANG_THU = { 'gmail.com': 'Gmail', 'googlemail.com': 'Gmail', 'outlook.com': 'Outlook', 'hotmail.com': 'Outlook', 'live.com': 'Outlook', 'yahoo.com': 'Yahoo', 'yahoo.com.vn': 'Yahoo', 'icloud.com': 'iCloud' };
export const tuTk = a => ({ zalo: 'Zalo', tele: 'Telegram', mess: 'Messenger', wx: 'WeChat' }[a.kind] || HANG_THU[String(a.who || '').split('@')[1]?.toLowerCase()] || 'Mail');
export const tenTk = a => `${tuTk(a)} ${a.who || (a.src ? '' : 'chưa nối')}`.trim();
/** Chuỗi đem đi lập chỉ mục tìm kiếm */
export const timDuoc = (m, x = {}) => { const s = flat([m.text, x.name && x.name !== m.text ? x.name : '', x.sub, ...(x.files || []).map(f => f.name)].filter(Boolean).join(' ')); return x.hz ? rai(s) : s; };
/** Chữ Hán viết liền cả câu không có khoảng trắng nên bộ tìm coi là một từ. Tin WeChat có chữ Hán (x.hz) thì trải từng chữ ra, để gõ một hai chữ ở giữa câu cũng tìm thấy. */
const HAN = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/gu; export const coHan = s => new RegExp(HAN, 'u').test(s || ''), rai = s => s.replace(HAN, ' $& ');
/** Một từ đã gõ thành cụm tìm của FTS5. dai: tìm cả từ bắt đầu bằng chữ này. */
export const cumTim = (x, dai) => { const c = `"${x}"${dai ? '*' : ''}`; return coHan(x) ? `("${x}"* OR "${words(rai(x)).join(' ')}")` : c; };

/** Kiểu chữ của Zalo mà app hiểu: đậm, nghiêng, gạch chân, gạch ngang, màu, cỡ chữ, gạch đầu dòng (lst_1), đánh số (lst_2), thụt lề */
const KIEU = /^(b|i|u|s|c_[0-9a-f]{6}|f_\d{1,2}|lst_[12]|ind_\d{1,3})$/;
/** Kiểu chữ Zalo gửi kèm tin: [vị trí, độ dài, kiểu] */
const kieuChu = (l, n) => { const o = (Array.isArray(l) ? l : []).slice(0, 300).flatMap(s => String(s?.st || '').split(',').map(k => [Number(s.start), Number(s.len), k.trim()])).filter(([a, b, k]) => a >= 0 && b > 0 && a < n && KIEU.test(k)); return o.length ? o : undefined; };
/** Kiểu chữ người dùng chọn trong ô soạn: bỏ mục lạ, cắt phần thừa. trong: giữ cả dòng danh sách còn trống, dùng cho nháp */
export const locKieu = (l, n, trong = false) => (Array.isArray(l) ? l : []).slice(0, 5000).map(x => [Math.trunc(Number(x?.[0])), Math.trunc(Number(x?.[1])), String(x?.[2])]).filter(([a, b, k]) => a >= 0 && KIEU.test(k) && (b > 0 && a < n || trong && b === 0 && a <= n && k.startsWith('lst_'))).map(([a, b, k]) => [a, Math.min(b, n - a), k]);
