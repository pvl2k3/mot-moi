// Chuẩn hoá chữ và nội dung tin Zalo. Không phụ thuộc gì ngoài Node.
export { cat as catKieu, dinhDang } from '../public/kieu.js'; // trình duyệt cũng dùng để vẽ ô xem trước, nên chỉ có một bản
export const flat = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
export const words = s => flat(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
export const TZ = 'Asia/Ho_Chi_Minh';
const F = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
export const parts = ts => Object.fromEntries(F.formatToParts(new Date(ts)).map(p => [p.type, p.value]));
export const gio = ts => { const p = parts(ts); return `${p.day}/${p.month}/${p.year} ${p.hour}:${p.minute}`; };
export const ngay = ts => { const p = parts(ts); return `${p.year}-${p.month}-${p.day}`; };
/** 'YYYY-MM-DD' (giờ Việt Nam) → mốc ms đầu ngày; sai dạng thì null */
export const mocNgay = s => /^\d{4}-\d{2}-\d{2}$/.test(s ?? '') && !Number.isNaN(Date.parse(s + 'T00:00:00+07:00')) ? Date.parse(s + 'T00:00:00+07:00') : null;

export const httpUrl = u => { try { const x = new URL(String(u)); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch { return ''; } };
const json = s => { if (s && typeof s === 'object') return s; try { return JSON.parse(s) ?? {}; } catch { return {}; } };
const num = n => Number(n) > 0 ? Number(n) : undefined;
const clean = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== '' && v !== null));

/** content + msgType của Zalo → { kind, text, x } để lưu và hiển thị */
export function docTin(content, type = '') {
  type = String(type || '');
  if (typeof content === 'string') return { kind: 'text', text: content, x: {} };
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
    return { kind: 'loc', text: title || desc || 'Vị trí', x: clean({ url: href || (Number.isFinite(lat) && Number.isFinite(lon) ? `https://www.google.com/maps?q=${lat},${lon}` : '') }) };
  }
  if (type === 'group.poll') return { kind: 'poll', text: String(p.question ?? title ?? ''), x: clean({ pid: num(p.pollId), viec: { vote: 'vote', close: 'close', update: 'update' }[c.action] }) };
  if (type === 'chat.ecard') return { kind: 'note', text: [title, desc].filter(Boolean).join('\n'), x: {} };
  if (type === 'chat.recommended') {
    if (/user/.test(String(c.action))) { const d = json(c.description); return { kind: 'card', text: title, x: clean({ phone: typeof d.phone === 'string' ? d.phone : '', uid: /^\d{5,}$/.test(d.gUid) ? d.gUid : '' }) }; }
    if (/call/.test(String(c.action))) { // nhật ký cuộc gọi: Zalo gửi như một link không có địa chỉ
      const nho = /miss/.test(c.action) || !(Number(p.duration) > 0), di = Number(p.isCaller) === 1, giay = Math.round(Number(p.duration)) || 0;
      return { kind: 'call', text: `${Number(p.calltype) === 1 ? 'Cuộc gọi video' : 'Cuộc gọi'} ${nho ? (di ? 'đi, không ai nghe' : 'nhỡ') : `${di ? 'đi' : 'đến'}, ${giay < 60 ? `${giay} giây` : `${Math.floor(giay / 60)} phút${giay % 60 ? ` ${giay % 60} giây` : ''}`}`}`, x: clean({ dur: giay * 1000 || undefined, di: di ? 1 : 0, nho: nho ? 1 : undefined }) };
    }
    const xem = typeof p.mediaTitle === 'string' ? p.mediaTitle.trim() : '';
    return { kind: 'link', text: title || desc || xem || href, x: clean({ url: href, name: xem, mota: desc && desc !== title && desc !== href && desc !== xem ? desc.slice(0, 300) : '', hinh: thumb, src: typeof p.src === 'string' ? p.src.slice(0, 80) : '' }) };
  }
  if (type === 'chat.delete' || type === 'chat.undo') return { kind: 'undo', text: '', x: {} };
  const text = title || desc || (typeof c.msg === 'string' ? c.msg : '');
  if (text) return { kind: 'text', text, x: clean({ url: href, st: kieuChu(p.styles, text.length) }) };
  return { kind: 'other', text: '', x: clean({ url: href, type }) };
}

/** Mã cảm xúc của Zalo → hình */
export const CX = { '/-heart': '❤️', '/-strong': '👍', ':>': '😆', ':o': '😮', ':-((': '😭', ':-h': '😡', ':-*': '😘', ":')": '😂', '/-shit': '💩', '/-rose': '🌹', '/-break': '💔', '/-weak': '👎', ';xx': '🥰', ';-/': '😕', ';-)': '😉', '/-fade': '🥀', '/-li': '☀️', '/-bd': '🎂', '/-bome': '💣', '/-ok': '👌', '/-v': '✌️', '/-thanks': '🙏', '/-punch': '👊', '/-share': '🎁', '_()_': '🙏', '/-no': '🙅', '/-bad': '👎', '/-loveu': '🤟', '--b': '😞', ':((': '😢', 'x-)': '😎', '8-)': '🤓', ';-d': '😁', 'b-)': '😎', ':--|': '😐', 'p-(': '☹️', ':-bye': '👋', '|-)': '😴', ':wipe': '😅', ':-dig': '🤔', '&-(': '😖', ':handclap': '👏', '>-|': '😠', ';-x': '🤐', ':-o': '😲', ';-s': '😳', ';-a': '😨', ':-<': '😥', ':))': '😄', '$-)': '🤑', '/-beer': '🍻' };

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
    if (m === 0xe1 && b.toString('latin1', i + 4, i + 8) === 'Exif') xoay = xoayExif(b.subarray(i + 10, i + 2 + n));
    if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) { const h = b.readUInt16BE(i + 5), w = b.readUInt16BE(i + 7); return xoay ? { width: h, height: w } : { width: w, height: h }; }
    i += 2 + n;
  }
  return null;
}
/** Ảnh chụp dọc trên điện thoại ghi chiều xoay trong Exif, từ 5 tới 8 là nằm ngang so với khung */
function xoayExif(t) {
  try {
    const le = t.toString('latin1', 0, 2) === 'II', u16 = o => (le ? t.readUInt16LE(o) : t.readUInt16BE(o)), d = le ? t.readUInt32LE(4) : t.readUInt32BE(4);
    for (let k = 0, n = u16(d); k < n; k++) { const o = d + 2 + k * 12; if (u16(o) === 0x112) return u16(o + 8) >= 5; }
  } catch { /* Exif hỏng thì coi như không xoay */ }
  return false;
}

const NHAN = { photo: 'Ảnh', file: 'Tệp', video: 'Video', voice: 'Tin thoại', sticker: 'Nhãn dán', loc: 'Vị trí', poll: 'Bình chọn', note: 'Nhắc hẹn', card: 'Danh thiếp', call: 'Cuộc gọi', undo: 'Tin đã thu hồi', other: 'Tin dạng khác' };
/** Một dòng tóm tắt cho danh sách và cho trợ lý */
export const mot = m => {
  const t = (m.text || '').replace(/\s+/g, ' ').trim(), n = NHAN[m.kind];
  if (m.kind === 'text' || m.kind === 'link' || m.kind === 'mail' || m.kind === 'call') return t;
  return n ? (t ? `[${n}] ${t}` : `[${n}]`) : t;
};
/** Chuỗi đem đi lập chỉ mục tìm kiếm */
export const timDuoc = (m, x = {}) => flat([m.text, x.name && x.name !== m.text ? x.name : '', x.sub, ...(x.files || []).map(f => f.name)].filter(Boolean).join(' '));

/** Kiểu chữ của Zalo mà app hiểu: đậm, nghiêng, gạch chân, gạch ngang, màu, cỡ chữ, gạch đầu dòng (lst_1), đánh số (lst_2), thụt lề */
const KIEU = /^(b|i|u|s|c_[0-9a-f]{6}|f_\d{1,2}|lst_[12]|ind_\d{1,3})$/;
/** Kiểu chữ Zalo gửi kèm tin: [vị trí, độ dài, kiểu] */
const kieuChu = (l, n) => { const o = (Array.isArray(l) ? l : []).slice(0, 300).flatMap(s => String(s?.st || '').split(',').map(k => [Number(s.start), Number(s.len), k.trim()])).filter(([a, b, k]) => a >= 0 && b > 0 && a < n && KIEU.test(k)); return o.length ? o : undefined; };
/** Kiểu chữ người dùng chọn trong ô soạn: bỏ mục lạ, cắt phần thừa. trong: giữ cả dòng danh sách còn trống, dùng cho nháp */
export const locKieu = (l, n, trong = false) => (Array.isArray(l) ? l : []).slice(0, 300).map(x => [Math.trunc(Number(x?.[0])), Math.trunc(Number(x?.[1])), String(x?.[2])]).filter(([a, b, k]) => a >= 0 && KIEU.test(k) && (b > 0 && a < n || trong && b === 0 && a <= n && k.startsWith('lst_'))).map(([a, b, k]) => [a, Math.min(b, n - a), k]);
