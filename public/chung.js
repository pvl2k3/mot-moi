/* Phần dùng chung: tiện ích, gọi máy chủ, hộp thoại. Mọi chữ lấy từ tin nhắn đều qua esc() trước khi vào HTML. */
import { VE, doiMa, veV } from './bieu.js';
import { linkZalo, tachDoan } from './doan.js';
import { canhBao, thoiCanh } from './neche.js';
export const $ = (s, r = document) => r.querySelector(s), MAIN = $('#main');
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const p2 = n => String(n).padStart(2, '0'), so = n => Number(n || 0).toLocaleString('vi-VN');
export const hm = x => { x = new Date(x); return p2(x.getHours()) + ':' + p2(x.getMinutes()); }, dm = x => { x = new Date(x); return p2(x.getDate()) + '/' + p2(x.getMonth() + 1); }, dmy = x => dm(x) + '/' + new Date(x).getFullYear();
export const THU = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
export const day0 = x => { x = new Date(x); x.setHours(0, 0, 0, 0); return +x; }, back = x => Math.round((day0(Date.now()) - day0(x)) / 864e5);
export const nam = x => new Date(x).getFullYear() === new Date().getFullYear() ? dm(x) : dmy(x);
export const tm = x => { const b = back(x); return b <= 0 ? hm(x) : b === 1 ? 'Hôm qua' : nam(x); }, tmf = x => { const b = back(x); return (b <= 0 ? '' : b === 1 ? 'Hôm qua ' : nam(x) + ' ') + hm(x); };
export const cho = x => { const m = Math.max(1, Math.round((Date.now() - x) / 6e4)); return m < 60 ? m + ' phút' : m < 1440 ? Math.round(m / 60) + ' giờ' : Math.round(m / 1440) + ' ngày'; };
export const mb = b => !b ? '' : b < 1048576 ? Math.max(1, Math.round(b / 1024)) + ' KB' : b < 1073741824 ? (b / 1048576).toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + ' MB' : (b / 1073741824).toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + ' GB';
/** Chữ của tin: link bấm được, mã biểu cảm của Zalo thành hình */
/** dai: chữ của liên kết dài hơn mức này thì cắt bớt, bấm vào vẫn mở đúng địa chỉ đầy đủ. conv: cuộc trò chuyện chứa chữ này, để biết có phải mã biểu cảm của Zalo không */
export const link = (s, dai = 0, conv = '') => tachDoan(s).map(({ k, t, v }) => { if (k === 'chu') return bieuH(t, conv); if (k === 'so') return `<a href="tel:${v}" data-a="sdt" data-v="${v}">${esc(t)}</a>`; if (k === 'mail') return `<a href="mailto:${esc(t)}" data-a="mailtoi">${esc(t)}</a>`; const goc = v.slice(0, v.length - t.length) /* "http://" của địa chỉ viết trần */, u = esc(t); let n = u.length, d; while ((d = /(?:&quot;|&#39;|&gt;|[.,;:!?)\]])$/.exec(u.slice(Math.max(0, n - 6), n)))) n -= d[0].length; const h = u.slice(0, n), c = u.slice(n); return `<a${linkZalo(goc + h) ? ' data-a="zlink"' : ''} href="${goc}${h}" target="_blank" rel="noopener noreferrer"${dai && h.length > dai ? ` title="${h}"` : ''}>${dai && h.length > dai ? `${h.slice(0, dai).replace(/&[^;]*$/, '')}…` : h}</a>${c}`; }).join('');
/** Mã biểu cảm thành hình, còn là chữ thường, chưa qua esc */
export const bieu = (s, conv = '') => doiMa(s, conv);
/** Như bieu nhưng ra HTML đã qua esc, có cả hình tự vẽ */
export const bieuH = (s, conv = '') => esc(doiMa(s, conv, VE)).replaceAll(VE, veV);
const I = {
  may: '<path d="M7.500 18.500a4 4 0 0 1-.6-7.950 5.500 5.500 0 0 1 10.500-1.050 4.500 4.500 0 0 1-.4 9z"/>',
  acong: '<circle cx="12" cy="12" r="3.800"/><path d="M15.800 8.200v5a2.600 2.600 0 0 0 4.700 1.500A8.500 8.500 0 1 0 17 19"/>', vitri: '<path d="M12 21s6.500-5.700 6.500-11a6.500 6.500 0 0 0-13 0C5.500 15.300 12 21 12 21z"/><circle cx="12" cy="10" r="2.400"/>',
  trang: '<path d="M19.5 14.500A8 8 0 0 1 9.500 4.500a8 8 0 1 0 10 10z"/>',
  mayt: '<path d="M12 16.500H4v-11h15V8M8 20h4M10 16.500V20"/><path d="M14.500 10.500H20.500V20.500H14.500zM17 18h1"/>',
  nay: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/>', thu: '<path d="M4 13 6.5 5h11L20 13v6H4z"/><path d="M4 13h5l1 2.5h4l1-2.5h5"/>',
  mat: '<path d="M3 12s3.400-6 9-6 9 6 9 6-3.400 6-9 6-9-6-9-6z"/><circle cx="12" cy="12" r="2.600"/>', kenh: '<path d="M4 10v4h3l8 4.500V5.500L7 10z"/><path d="M18 9.500a3.500 3.500 0 0 1 0 5M7.500 14.500 9 19h2"/>',
  ttin: '<circle cx="12" cy="12" r="8.500"/><path d="M12 11.500v4.500"/><path d="M12 8.200h.01" stroke-width="2.400"/>', hoi: '<path d="M4 5h16v11H11l-4.5 4V16H4z"/><path d="M9.8 9.2a2.2 2.2 0 1 1 2.9 2.1c-.5.2-.7.5-.7 1M12 13.9v.1"/>', cai: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  bong: '<circle cx="10.500" cy="10" r="6.500"/><path d="M8 9h5M8 11.500h3"/><circle cx="18.300" cy="18" r="2.200"/>', zalo: '<path d="M4 5h16v11H11l-4.5 4V16H4z"/>', mess: '<path d="M12 4c-4.700 0-8.300 3.300-8.300 7.600 0 2.300 1 4.300 2.800 5.700v3.400l3-1.700c.8.200 1.600.3 2.500.3 4.700 0 8.300-3.400 8.300-7.700S16.700 4 12 4z"/><path d="m7.500 13.700 3-3.300 2.600 2 3.400-2.300-3 3.300-2.600-2z"/>', wx: '<path d="M9.500 4C5.900 4 3 6.400 3 9.400c0 1.700.9 3.200 2.400 4.200l-.6 2 2.300-1.200c.8.200 1.600.3 2.400.3"/><path d="M16 9.400c-3.100 0-5.500 2-5.500 4.600s2.400 4.600 5.500 4.600c.7 0 1.300-.1 1.900-.3l1.900 1-.5-1.700c1-.8 1.700-2.100 1.700-3.600 0-2.600-2.300-4.600-5-4.600z"/><path d="M9.500 14.700C9.400 11 12.300 8.900 16 9.400 15.300 6.300 12.700 4 9.500 4M7.200 8h.01M11.600 8h.01M14.200 13h.01M17.800 13h.01"/>', tele: '<path d="M20 5 3.5 11.500l5 2L18 7l-7 8 5.500 4z"/><path d="m8.500 13.500 1 5.500 2.300-3.300"/>', mail: '<path d="M3.5 6h17v12h-17z"/><path d="m4 7 8 6 8-6"/>', tim: '<circle cx="11" cy="11" r="6"/><path d="m16 16 4 4"/>', lui: '<path d="M15 5l-7 7 7 7"/>', vao: '<path d="m9 5 7 7-7 7"/>',
  gio: '<circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/>', file: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/>', khoa: '<path d="M6 11h12v9H6z"/><path d="M9 11V8a3 3 0 0 1 6 0v3"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>',
  cot: '<path d="M4 5h16v14H4zM14.5 5v14"/>', traloi: '<path d="M10 6 4.5 11.5 10 17"/><path d="M5 11.5h8a6.5 6.5 0 0 1 6.5 6.5"/>', traloihet: '<path d="M7.5 6.5l-5 5 5 5"/><path d="M13 6.5l-5 5 5 5"/><path d="M8.5 11.5h6a6 6 0 0 1 6 6"/>', chuyen: '<path d="m14 6 5.5 5.5L14 17"/><path d="M19 11.5h-8A6.5 6.5 0 0 0 4.5 18"/>', cham: '<path d="M6 12h.01M12 12h.01M18 12h.01" stroke-width="3"/>',
  cuoi: '<circle cx="12" cy="12" r="8.2"/><path d="M8.7 14.2a4 4 0 0 0 6.6 0M9.3 9.6v.2M14.7 9.6v.2"/>', dan: '<path d="M19.5 13V6.5a2 2 0 0 0-2-2h-11a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2H13z"/><path d="M19.5 13H15a2 2 0 0 0-2 2v4.5M8.8 9.5v.2M15 9.5v.2"/>', anh: '<path d="M4 5h16v14H4z"/><circle cx="9" cy="10" r="1.6"/><path d="m4.5 18 5-4.5 3 2.5 3.5-3.5 4 4"/>', kep: '<path d="m18.5 11.5-6.8 6.8a4 4 0 0 1-5.7-5.7l7.4-7.4a2.7 2.7 0 0 1 3.8 3.8l-7.2 7.2a1.3 1.3 0 0 1-1.9-1.9l6.3-6.3"/>',
  gui: '<path d="m4.5 5 15.5 7-15.5 7 2.5-7z"/><path d="M7 12h6"/>', ghim: '<path d="M9 4h6l-.7 6 2.7 3H7l2.7-3z"/><path d="M12 13v7"/>', chuong: '<path d="M6.5 16V11a5.5 5.5 0 0 1 11 0v5l1.5 2H5z"/><path d="M10.5 20.5h3"/>', tat: '<path d="M8 7.3A5.5 5.5 0 0 1 17.5 11v4M6.5 11v5L5 18h12M10.5 20.5h3M4.5 4.5l15 15"/>',
  ketban: '<circle cx="9.5" cy="8.5" r="3.3"/><path d="M3.5 19a6 6 0 0 1 12 0"/><path d="M18.5 8v6M15.5 11h6"/>', baoht: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 7.8v.2"/>',
  lahoi: '<circle cx="9" cy="8.500" r="3.200"/><path d="M3 19a6 6 0 0 1 11-3.300"/><path d="M16.200 11.700a2.200 2.200 0 1 1 2.900 2.100c-.5.2-.7.5-.7 1.100M18.400 18.300v.1"/>', nguoi: '<circle cx="9.5" cy="9" r="3"/><path d="M3.8 18.5a5.7 5.7 0 0 1 11.4 0M15.5 6.3a3 3 0 0 1 0 5.4M17 13.6a5.7 5.7 0 0 1 3.3 4.9"/>', xuong: '<path d="M12 5v13M6.5 12.5 12 18l5.5-5.5"/>', len: '<path d="M12 20V5M6 11l6-6 6 6"/>', lien: '<path d="M10.5 13.5a3.5 3.5 0 0 0 5 0l3-3a3.5 3.5 0 0 0-5-5l-1 1"/><path d="M13.5 10.5a3.5 3.5 0 0 0-5 0l-3 3a3.5 3.5 0 0 0 5 5l1-1"/>', but: '<path d="m5 19 .8-3.6L16 5.2l2.8 2.8L8.6 18.2z"/>',
  chep: '<path d="M9 9h10v11H9z"/><path d="M15 9V4H5v11h4"/>', tai: '<path d="M12 4.5v10M7.5 10.5l4.5 4.5 4.5-4.5M5 19.5h14"/>', thuhoi: '<path d="M5 5v5h5"/><path d="M5.5 10A7.2 7.2 0 1 1 5 14"/>', sao: '<path d="M12 4.5 13.8 10l5.7 2-5.7 2L12 19.5 10.2 14l-5.7-2 5.7-2z"/>', bang: '<path d="M5 4h14v16H5zM8.5 9h7M8.5 12.5h7M8.5 16h4"/>', an: '<path d="M5 12.5 10 17.5 19.5 7"/>',
  dung: '<rect fill="currentColor" x="6.500" y="6.500" width="11" height="11" rx="2"/>', muc: '<path d="M3.500 18.500V6H9.500l2 2.500h9v10z"/>', chiase: '<circle cx="6.500" cy="12" r="2.300"/><circle cx="16.500" cy="6" r="2.300"/><circle cx="16.500" cy="18" r="2.300"/><path d="m8.600 10.800 5.900-3.600M8.600 13.200l5.900 3.600"/>', ngoai: '<path d="M10.500 5H4.500v14.500H19v-6"/><path d="M14 4.500h5.500V10M19 5l-8 8"/>', viec: '<path d="M4.5 5h15v14.5h-15z"/><path d="m8 12.2 2.8 2.8L16 9.5"/>', chuanh: '<path d="M4 8V4.5h3.5M16.5 4.5H20V8M20 16v3.5h-3.5M7.5 19.5H4V16"/><path d="M8.5 9h7M12 9v6.5"/>', dich: '<path d="M4 6.5h9M8.5 4.5v2M11 6.5c-.8 3.6-3 6-6.5 7.5M6 9.5c1.2 2 3 3.4 5.5 4.3"/><path d="m11.5 20 4-9.5 4 9.500M13 17h5"/>', cong: '<path d="M12 5v14M5 12h14"/>', tru: '<path d="M5 12h14"/>', xoay: '<path d="M19.5 5v5h-5"/><path d="M19 10a7.5 7.5 0 1 0 .5 4"/>',
  bphim: '<rect x="3.500" y="6" width="17" height="12" rx="2.500"/><path d="M7 9.700v.1M10.300 9.700v.1M13.700 9.700v.1M17 9.700v.1M8.500 14.300h7"/>', tia: '<path d="M13 3.5 6 13.500h5l-1 7 7.5-10.500H12z"/>', the: '<path d="M4 4.500h8l8 8-7.5 7.5-8.5-8z"/><path d="M8.3 8.600v.1"/>', dau: '<path d="M7 4.500h10v15.500l-5-4-5 4z"/>', xoa: '<path d="M5 7h14M9.5 7V4.500h5V7M7 7l.8 12.500h8.400L17 7M10.5 10.500v5.500M13.5 10.500v5.5"/>', thoat: '<path d="M13 4.500H5v15h8M10 12h10M16.5 8.5 20 12l-3.5 3.5"/>', chan: '<circle cx="12" cy="12" r="8"/><path d="m6.5 6.5 11 11"/>', co: '<path d="M6 20.500V4.500h11.500l-2.500 4 2.500 4H6"/>', dba: '<path d="M6.500 4h12v16h-12zM4.500 8h3M4.500 12h3M4.500 16h3"/><circle cx="12.800" cy="10" r="2"/><path d="M9.500 16a3.300 3.300 0 0 1 6.600 0"/>',
  goi: '<path d="M8.200 4.500H5.500a1 1 0 0 0-1 1.100A14.500 14.500 0 0 0 18.400 19.500a1 1 0 0 0 1.100-1v-2.700a1 1 0 0 0-.8-1l-2.900-.6a1 1 0 0 0-1 .4l-.9 1.200a11.500 11.500 0 0 1-5.700-5.700l1.200-.9a1 1 0 0 0 .4-1l-.6-2.900a1 1 0 0 0-1-.8z"/>', mic: '<path d="M9.5 6.500a2.5 2.5 0 0 1 5 0v5a2.5 2.5 0 0 1-5 0z"/><path d="M6.5 11.500a5.5 5.5 0 0 0 11 0M12 17v3.5"/>', loa: '<path d="M4 9.500h3.500L12 5.500v13l-4.500-4H4z"/><path d="M15.500 9a4 4 0 0 1 0 6M18 6.500a7.500 7.500 0 0 1 0 11"/>', cup: '<path d="M3.500 14.500c0-6.500 17-6.500 17 0v1.500a1 1 0 0 1-1 1h-2.700a1 1 0 0 1-1-.8l-.5-2.200a13 13 0 0 0-6.600 0l-.5 2.200a1 1 0 0 1-1 .8H4.500a1 1 0 0 1-1-1z"/>', mictat: '<path d="M9.500 9V6.500a2.500 2.500 0 0 1 5 0V11M6.500 11.500a5.500 5.500 0 0 0 9 4.200M17.500 11.500c0 .6-.1 1.100-.2 1.600M12 17v3.500M4.500 4.500l15 15"/>', ghiam: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.500" fill="currentColor"/>', cvl: '<path d="m6.500 14.500 5.500-5.500 5.500 5.500"/>', cvx: '<path d="m6.500 9.500 5.500 5.500 5.500-5.500"/>', aa: '<path d="m3.5 18 5-12 5 12M5.3 14h6.4"/><path d="M20 11v7M20 14.500a2.7 2.7 0 1 1-5.4 0 2.7 2.7 0 0 1 5.4 0z"/>', kho: '<path d="M4 4.500h16V9H4zM5.5 9v10.500h13V9M10 13h4"/>', loc: '<path d="M4 6h16M7 12h10M10 18h4"/>', phat: '<path d="M8 5.500v13l10.500-6.500z"/>', tam: '<path d="M8.500 6v12M15.500 6v12"/>', sapx: '<path d="M7.500 5v14M4 15.500 7.500 19 11 15.500M16.500 19V5M13 8.500 16.500 5 20 8.500"/>', rongra: '<path d="M14 4.500h5.500V10M19.500 4.500 13 11M10 19.500H4.500V14M4.500 19.500 11 13"/>', lich: '<path d="M4.500 6h15v13.500h-15zM4.500 10.500h15M8.500 3.500V7M15.500 3.500V7"/>', chonn: '<circle cx="12" cy="12" r="8"/><path d="m8.500 12.200 2.500 2.500 4.700-5"/>', khan: '<path d="M12 5v9M12 18.500v.1"/>',
  banh: '<path d="M4.500 20v-6.500a1.500 1.500 0 0 1 1.500-1.500h12a1.500 1.500 0 0 1 1.500 1.500V20M3 20h18"/><path d="M4.500 16c1.250 0 1.250 1.200 2.500 1.200S8.250 16 9.500 16s1.250 1.200 2.500 1.200 1.250-1.200 2.500-1.200 1.250 1.200 2.500 1.200 1.250-1.200 2.500-1.200M12 12V8.500M12 5.800v-.6"/>',
  qr: '<path d="M4.500 4.500h5.500v5.500H4.500zM14 4.500h5.500v5.500H14zM4.500 14h5.500v5.500H4.500z"/><path d="M14 14h2.500v2.500H14zM19.500 14v2.500M19.500 19.500H17M14 19.500v.01"/>', nganhang: '<path d="M4 9.500 12 4.500l8 5v1H4z"/><path d="M6.500 13v4M10.200 13v4M13.800 13v4M17.500 13v4M4 19.500h16"/>', chup: '<path d="M4 8V4.500h3.500M16.500 4.500H20V8M20 16v3.500h-3.500M7.500 19.500H4V16"/><circle cx="12" cy="12" r="3.200"/>', gach: '<path d="M10 7h10M10 12h10M10 17h10"/><path d="M5 7h.01M5 12h.01M5 17h.01" stroke-width="3"/>', danhso: '<path d="M10.500 7H20M10.500 12H20M10.500 17H20M4.200 6.200 5.500 5.300V9.500M4 13.600c.2-.8 2.300-.9 2.300.4 0 .9-1.300 1.500-2.300 2.700h2.500"/>', xoakieu: '<path d="M6.500 5.500h12M12.500 5.500 10 18.500M14.500 14l5 5M19.500 14l-5 5"/>', cat: '<path d="M7 3.500V17h13.500M3.500 7H17v13.500"/>', muiten: '<path d="M5 19 18.500 5.500M10 5.500h8.500V14"/>', khung: '<path d="M4.500 6h15v12h-15z"/>', tron: '<ellipse cx="12" cy="12" rx="8" ry="6.500"/>', lammo: '<path d="M4.500 4.500h5v5h-5zM14.500 4.500h5v5h-5zM9.500 9.500h5v5h-5zM4.500 14.500h5v5h-5zM14.500 14.500h5v5h-5z"/>', hoantac: '<path d="M8.500 5 4 9.500 8.500 14"/><path d="M4.500 9.500H14a5 5 0 0 1 0 10h-3.500"/>', lamlai: '<path d="M15.500 5 20 9.500 15.500 14"/><path d="M19.500 9.500H10a5 5 0 0 0 0 10h3.500"/>',
};
export const veQR = (q, ten) => `<svg class="qr2" viewBox="-3 -3 ${q.n + 6} ${q.n + 6}" role="img" aria-label="${ten}"><path d="${q.d}"/></svg>`;
export const ic = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;
/** Nút chỉ có hình, chữ hiện khi rê chuột và cho máy đọc màn hình */
export const nut = (a, i, chu, x = '', k = '') => `<button type="button" class="ib${k}" data-a="${a}"${x !== '' ? ` data-v="${esc(x)}"` : ''} aria-label="${esc(chu)}" title="${esc(chu)}">${ic(i)}</button>`;

/* ---------- gọi máy chủ ---------- */
/** Các việc mà app.js đảm nhận, để những phần khác gọi được */
export const H = { hetPhien: () => {}, biKhoa: () => {}, lenh: () => {}, veLai: () => {}, locLai: () => {} };
/** cat: tín hiệu dừng, cho việc nào không muốn đợi mãi. Máy chủ vẫn làm tiếp, chỉ trang thôi đợi. */
export const api = async (k, body, cat) => {
  const r = await fetch('/api/' + k, body === undefined ? {} : { signal: cat, method: 'POST', headers: { 'content-type': 'application/json', 'x-mm': '1' }, body: JSON.stringify(body) }).catch(() => { if (cat?.aborted) throw new Error('Máy chủ chưa làm xong, app sẽ tự hỏi lại.'); H.hongMang?.(); throw new Error('Không nối được máy chủ. Kiểm tra mạng rồi thử lại.'); });
  const j = await r.json().catch(() => ({})); if (r.status === 401 && k !== 'vao') { H.hetPhien(); throw new Error('Phiên đã hết, đăng nhập lại'); } if (r.status === 423) H.biKhoa(); /* app đang khoá, xem khoaman.js */ if (!r.ok) throw Object.assign(new Error(j.loi || ([502, 503, 504].includes(r.status) ? 'Máy chủ chưa trả lời, có thể đang khởi động lại. Đợi chút rồi thử lại.' : 'Máy chủ gặp lỗi')), { st: r.status }); return j;
};
export const lam = f => (...a) => Promise.resolve().then(() => f(...a)).catch(e => e.st === 423 || toast(e.message, null, 0, e.st === 403 && /^Đang tắt gửi tin/.test(e.message) ? ['Cài đặt', () => { if (D.open) D.close(); H.go('caidat-nhantin~gui'); }] : null));
/** Hỏi trợ lý, chữ chảy về dần vào m = { text, tt, src }; ve() được gọi sau mỗi đợt */
export const hoiAI = async (body, m, ve) => {
  const C = new AbortController(), MAT = () => { m.mang = true; return new Error(m.so || body.theo ? `Mất kết nối giữa chừng. ${body.conv ? 'Câu trả lời sẽ nằm ở mục Trợ lý.' : 'Có mạng lại là em hiện tiếp.'}` : 'Không nối được máy chủ. Kiểm tra mạng rồi bấm Hỏi lại.'); }; let im = 0; const con = () => { clearTimeout(im); im = setTimeout(() => C.abort(), 60_000); }; /* máy chủ gửi nhịp 20 giây một lần, im lâu là đường đã chết */ m.ngung = () => C.abort(); con();
  try {
    const r = await fetch('/api/hoi', { method: 'POST', headers: { 'content-type': 'application/json', 'x-mm': '1' }, body: JSON.stringify(body), signal: C.signal }).catch(() => { throw MAT(); }); if (!r.ok && (body.theo || r.status > 501)) throw MAT(); if (!r.ok) throw new Error((await r.json().catch(() => ({}))).loi || 'Máy chủ gặp lỗi');
    const rd = r.body.pipeThrough(new TextDecoderStream()).getReader(); let b = '', xong = false; for (;;) { const { value, done } = await rd.read().catch(() => ({ done: true })); if (done) break; con(); b += value; let i; while ((i = b.indexOf('\n\n')) >= 0) { const l = b.slice(0, i); b = b.slice(i + 2); if (!l.startsWith('data: ')) continue; const { t, d } = JSON.parse(l.slice(6)); if (t === 'so') { m.so = d; if (m.dung) api('chat/dung', { so: d }).catch(m.ngung); } else if (t === 'tt') m.tt = d; else if (t === 'chu') { m.tt = ''; m.text += d; } else if (t === 'xoa') m.text = ''; else if (t === 'xong') { m.tt = ''; m.text = d.text; m.src = d.src; xong = true; if (d.dung && !d.text) { m.text = 'Đã dừng.'; m.hong = true; } } else if (t === 'loi') { m.tt = ''; m.text = d; m.hong = xong = true; } } ve(); } if (!xong) throw MAT();
  } catch (e) { m.tt = ''; if (m.dung && m.mang) { m.hong = !m.text; m.text ||= 'Đã dừng.'; return; } m.hong = !(m.mang && (m.so || body.theo)); m.text = (m.text ? m.text + '\n\n' : '') + e.message; } finally { clearTimeout(im); m.het = true; }
};
/** Bấm Dừng: máy chủ thôi trả lời và cất phần chữ đã có. Chưa kịp biết số của câu hỏi thì đợi, không nối được thì bỏ đường này. */
export const dungHoi = async m => { if (!m || m.dung) return; m.dung = true; if (m.so) return api('chat/dung', { so: m.so }).catch(m.ngung); setTimeout(() => m.het || m.so || m.ngung?.(), 3000); };

/* ---------- trạng thái ---------- */
export let ST = null; export const setST = v => { ST = v; };
export const S = { acc: '', tab: 'all', the: [], la: false, dich: new Map(), chon: false, q: '', tim: false, conv: null, nhay: 0, ds: [], tin: [], cho: [], den: null, het: false, chat: null, hoiCho: '', tl: {}, vt: 'viec' };
/** Hai câu trả lời về lệch thứ tự thì giữ số đếm sau (t là lúc máy chủ đếm). Lệch quá một phút là đồng hồ máy chủ vừa chỉnh lại, khi đó lấy cái vừa về. */
export const demSau = (cu, moi) => (!moi || (cu?.t > moi.t && cu.t - moi.t < 6e4) ? cu : moi);
export const soThuHong = () => Object.values(ST?.thuDau?.hong || {}).reduce((a, b) => a + b, 0);
export const napST = async () => { const v = await api('state'); v.dem = demSau(ST?.dem, v.dem); ST = v; H.xetBan?.(ST.ban); };
export const acc = id => ST?.accs.find(a => a.id === id) || { id, name: id, tu: id, kind: { m: 'mail', t: 'tele', f: 'mess', w: 'wx' }[String(id)[0]] || 'zalo' }, goi = () => ST.set.goi;
/** Hiện thông báo của máy. Điện thoại Android chỉ cho hiện qua service worker, chỗ khác thì hiện thẳng. u là chỗ mở ra khi bấm. */
export const hienTB = async (t, o, u) => {
  const r = await navigator.serviceWorker?.getRegistration().catch(() => null); if (r?.active) return r.showNotification(t, { icon: 'icon-192.png', ...o, data: { u } });
  const n = new Notification(t, { icon: 'icon.svg', ...o, data: { u } }); n.onclick = () => { focus(); denBao(u); n.close(); }; // data.u: app Windows đọc để biết bấm vào thì mở đâu
};
/** Bấm vào thông báo thì phải thấy ngay chỗ đó: khung xem ảnh, bảng đang che thì đóng. Bảng còn gì chưa lưu hay đang chờ quét mã thì giữ lại và nói rõ. */
export const denBao = u => {
  u ||= 'viec'; if (!ST || $('#app').hidden) return history.replaceState(history.state, '', '#' + encodeURIComponent(u)); // chưa vào app thì để dành, vào xong là mở
  S.xem = false; if (u === 'danhba') H.truocLm?.(); /* bấm từ thông báo có lời mời kết bạn */ H.go(u); if (!D.open) return; const c = doDang() || (D.querySelector('[data-giu]') && 'Bảng này đang chờ.'); if (c) { nhun(); return toast(`${c} Chỗ cần xem đang mở sẵn phía sau, đóng bảng là thấy.`, null, 9000); }
  const het = () => { const duoi = D.duoi; D.addEventListener('close', () => { if (D.open && (duoi || VELAI[D.className])) het(); }, { once: true }); D.close(); }; het(); // bảng mở đè lên bảng khác, như chuyển tiếp đè lên khung xem ảnh, thì đóng xong bảng dưới tự hiện lại, đóng luôn
};
/** H.hashCho: trang vừa bấm mở mà lịch sử còn đang rút bước cũ, xem lui.js */
export const hash = () => H.hashCho ?? decodeURIComponent(location.hash.slice(1));
export const moTin = (c, r) => H.go(`tin-${c}${r ? '~' + r : ''}`);
export const NHAN = { photo: 'Ảnh', file: 'Tệp', video: 'Video', voice: 'Tin thoại', loc: 'Vị trí', poll: 'Bình chọn', note: 'Nhắc hẹn', card: 'Danh thiếp', sticker: 'Nhãn dán', call: 'Cuộc gọi', other: 'Tin dạng khác' };
const avt = c => { const w = c.name.replace(/[^\p{L}\p{N}\s]/gu, ' ').trim().split(/\s+/); return esc((w.at(-1)?.[0] || '?').toUpperCase()); };
const avh = a => `<img src="/a/${esc(a)}" alt="" loading="lazy" decoding="async">`;
/** Dấu nhận ra một tài khoản của mình: ảnh của nick Zalo, máy bay của Telegram, bong bóng tia chớp của Messenger, hai bong bóng của WeChat, phong bì của mail (mỗi hộp một màu, đặt ảnh rồi thì hiện ảnh). Chủ không muốn đánh số 1, 2. */
/** Phải quét mã hay gõ lại mật khẩu thì tin mới về tiếp */
export const canVao = a => !!a && (!!a.mat || !!(a.tt?.can || a.tt?.khac || a.tt?.hetQR));
/** Nút để một tài khoản đang hỏng nhận tin lại: [việc, chữ]. Nối lại là dùng phiên hay mật khẩu cũ. Bot giữ đăng nhập thì app không làm gì được. */
export const nutNoi = a => (a.src === 'bot' ? [] : !a.src ? [['noi', 'Đăng nhập lại']] : [...(canVao(a) ? [['noi', 'Đăng nhập lại']] : []), ...(!a.mat && ['dut', 'loi'].includes(a.tt?.st) ? [['noilai', 'Nối lại']] : [])]);
export const dauTk = (a, k = '') => { const anh = a.anh && (!['tele', 'mess', 'wx'].includes(a.kind) || ST.accs.filter(b => b.kind === a.kind && b.src).length > 1); return `<span class="dtk ${a.kind}${a.kind === 'mail' && !anh ? ` sac${a.id.slice(1)}` : ''}${k}" aria-hidden="true">${anh ? avt({ name: a.who || a.tu }) + avh(a.anh) : a.kind === 'zalo' ? avt({ name: a.who || 'Z' }) : ic(a.kind)}</span>`; };
/** Dấu kèm một chữ: Zalo, Telegram, Gmail, Mail. Tên đầy đủ hiện khi rê chuột. Hai hộp thư cùng chữ mà chưa có ảnh thì phải ghi luôn địa chỉ mới phân biệt được. */
export const chuTk = a => (!a.anh && ST.accs.some(b => b.id !== a.id && b.src && b.tu === a.tu) ? a.name : a.tu), srcl = id => { const a = acc(id); return `<span class="stk1" title="${esc(a.name)}">${dauTk(a)}<span>${esc(chuTk(a))}</span></span>`; };
/** Dấu nhỏ cho biết cuộc này của tài khoản nào. Đang lọc đúng tài khoản đó thì ẩn, vì đã biết rồi. anTkc chạy lại mỗi khi đổi bộ lọc. */
/** Hàng những người đã chọn, dưới ô tìm của bảng chuyển tiếp và bảng chọn người: đang tìm người khác vẫn thấy ai đã nằm trong danh sách. L: [mã, tên, hình], bấm vào là bỏ (việc a). Vừa thêm thì cuộn tới người mới. */
export const hangChon = (e, L, a) => { if (!e) return; const n = e.children.length; e.hidden = !L.length; e.innerHTML = L.map(([k, ten, hinh]) => `<button type="button" data-a="${a}" data-v="${esc(k)}" title="Bỏ ${esc(ten)}" aria-label="Bỏ ${esc(ten)}">${hinh}<span>${esc(ten)}</span>${ic('x')}</button>`).join(''); if (L.length > n) e.scrollTo(e.scrollWidth, e.scrollHeight); };
export const tkc = id => { const t = esc(acc(id).name); return `<span class="tkc" data-tk="${id}" role="img" aria-label="${t}" title="${t}"${S.acc === id ? ' hidden' : ''}>${dauTk(acc(id))}</span>`; }, anTkc = () => { for (const e of document.querySelectorAll('.tkc')) e.hidden = S.acc === e.dataset.tk; };
/** Ảnh đại diện. c.anh: đường dẫn, hoặc mảng ảnh thành viên của nhóm không đặt ảnh, hoặc 'may' là Cloud của tôi */
/** Thư thì ảnh đại diện lấy chữ cái của người gửi, không lấy chữ của tiêu đề */
export const avThu = (ten, k) => { const t = ten.replace(/^Tới /, '').split('@')[0]; let n = 0; for (const c of t.toLowerCase()) n = (n * 31 + c.codePointAt(0)) % 9973; return av({ name: t }, `${k || ''} mau${n % 8}`); };
export const av = (c, k = '') => (c.anh === 'may' ? `<span class="av cloud${k}" aria-hidden="true">${ic('may')}</span>` : `<span class="av${c.type ? ' g' : ''}${k}" aria-hidden="true">${avt(c)}${Array.isArray(c.anh) ? `<span class="ghep ghep${c.anh.length}">${c.anh.map(avh).join('')}</span>` : c.anh ? avh(c.anh) : ''}</span>`);
export const sw = (id, on, l, x = '') => `<input type="checkbox" role="switch" class="sw" id="${id}" data-c="${id.split('-')[0]}" data-v="${esc(x)}"${on ? ' checked' : ''} aria-label="${esc(l)}">`;
/** Phần giải thích dài của một dòng cài đặt, gập sẵn. k: tên riêng của chỗ đó, trang vẽ lại thì chỗ đang mở vẫn mở */
const MOX = new Set(); document.addEventListener('toggle', e => { const k = e.target.dataset?.d; if (k) MOX[e.target.open ? 'add' : 'delete'](k); }, true);
export const xemThem = (k, h, t = 'Xem thêm') => `<details class="xthem" data-d="${k}"${MOX.has(k) ? ' open' : ''}><summary>${t}</summary>${h}</details>`;
export const flat = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
/** In đậm các từ khớp với câu tìm, không phân biệt dấu. truoc: chừa mấy chữ trước chỗ khớp đầu tiên, Infinity thì giữ trọn câu */
export const dam = (s, q, truoc = 24) => { s = s.normalize('NFC').replace(/\s+/g, ' '); const w0 = flat(q).split(/[^\p{L}\p{N}]+/u).filter(Boolean), w1 = w0.filter(x => x.length > 1), w = w1.length ? w1 : w0, f = [...s].map(flat), pos = []; let t = ''; f.forEach((c, i) => { for (const ch of c) { pos.push(i); t += ch; } }); const on = new Set(), lien = w0.length > 1 ? [...t.matchAll(new RegExp(`(?<![\\p{L}\\p{N}])${w0.join('[^\\p{L}\\p{N}]+')}`, 'gu'))] : []; for (const m of lien) for (let j = m.index; j < m.index + m[0].length; j++) on.add(pos[j]); if (!on.size) for (const k of w) for (let i = t.indexOf(k); i >= 0; i = t.indexOf(k, i + 1)) if (!i || !/[\p{L}\p{N}]/u.test(t[i - 1])) for (let j = i; j < i + k.length; j++) on.add(pos[j]); const M = on.size ? Math.min(...on) : 0, S1 = [...s]; let dau = Math.max(0, M - truoc); if (dau) for (let i = dau; i < M; i++) if (S1[i - 1] === ' ') { dau = i; break; } let o = dau ? '…' : '', b = false; [...s].forEach((c, i) => { if (i < dau) return; if (on.has(i) !== b) { o += b ? '</b>' : '<b>'; b = !b; } o += esc(c); }); return o + (b ? '</b>' : ''); };
/** Hạn của việc */
export const han = d => { if (!d) return ''; const t = Date.parse(d + 'T00:00:00'), b = back(t); return Number.isNaN(b) ? esc(d) : b > 0 ? `Quá hạn ${b} ngày` : b === 0 ? 'Hạn hôm nay' : b === -1 ? 'Hạn ngày mai' : `Hạn ${nam(t)}`; };
/** Câu trả lời của trợ lý: số trong ngoặc vuông thành nút mở tin gốc */
export const chuTL = m => { const S1 = new Map((m.src || []).map(s => [s.i, s])); return link(m.text).replace(/\[([\d,\s]+)\]/g, (a, l) => l.split(',').map(n => { const s = S1.get(Number(n)); return s ? `<button class="cite" data-a="mo" data-v="${esc(s.conv)}" data-r="${s.r}" aria-label="Mở tin của ${esc(s.who)} trong ${esc(s.ten)}">${s.i}</button>` : ''; }).join('')); };

/* ---------- hộp thoại, thông báo ---------- */
export const D = $('#dlg'); let tid = 0, undo = null;
/** dong: việc cần làm khi hộp thoại đóng, chỉ dùng một lần. hoi: bảng đang có gì chưa lưu thì trả câu báo, dùng cho bảng vẽ và bảng chọn người */
export const DD = { dong: null, hoi: null }; let ngoai = false, moLuc = 0;
/** Lớp nổi: menu, thông báo, thẻ nhắc việc. Bảng modal đang mở thì mọi thứ nằm ngoài bảng đều trơ ra, thấy mà không bấm được, nên lúc đó lớp nổi phải nằm trong bảng. */
const NOI = new Set(); export const noi = e => { NOI.add(e); const k = (D.open && D.firstElementChild) || document.body; if (e.parentNode === k) return; const mo = e.matches(':popover-open'); k.append(e); if (mo) e.showPopover(); };
/** Ruột bảng sắp bị thay hay xoá: đưa lớp nổi ra ngoài trước kẻo mất theo, rồi hiện lại cái nào đang hiện. Menu thì thôi, vì nó thuộc về ruột cũ. */
const giuNoi = f => { for (const e of NOI) if (e.id === 'menu' && e.matches(':popover-open')) e.hidePopover(); const L = [...NOI].filter(e => e.id !== 'menu' && e.matches(':popover-open')); for (const e of NOI) if (D.contains(e)) document.body.append(e); f(); for (const e of L) { noi(e); if (!e.matches(':popover-open')) e.showPopover(); } };
/** Đặt nội dung bảng rồi mở. k: lớp kiểu dáng */
export const moBang = (k, h) => giuNoi(() => { if (!D.open) D.cuoc = S.conv; else if (D.className !== k) D.dispatchEvent(new Event('thaybang')); D.className = k; D.duoi = false; DD.hoi = null; ngoai = false; moLuc = Date.now(); D.innerHTML = h; if (!D.open) D.showModal(); });
/** Bảng gửi vào cuộc đang mở (hẹn giờ, bình chọn, ghi chú) mà cuộc đã đổi phía sau, vì bấm vào thông báo hay nút lùi: không gửi, kẻo sang nhầm người */
/** Zalo trả lời chậm thì lúc vẽ lại, bảng vừa bấm có khi đã đóng hay đã nhường chỗ cho bảng khác đang gõ dở. Gọi lúc bấm, trả hàm hỏi: còn vẽ vào được không. */
export const conBang = e => { if (!e || e === document.body) return () => true; const trong = D.contains(e); return () => (trong ? D.open && e.isConnected : !D.open); };
export const dungCuoc = () => { if (D.open && D.cuoc !== S.conv) throw new Error('Bảng này mở từ một cuộc trò chuyện khác nên chưa gửi. Mở lại đúng cuộc đó rồi làm lại.'); };
export const dlg = (h, b, k = '') => moBang(k, `<div><div class="row"><h2 id="dlgh" class="grow">${h}</h2><button class="b q" data-a="dong" aria-label="Đóng">${ic('x')}</button></div>${b}</div>`);
/* Bấm ra ngoài bảng. Bảng đang nhập thì lỡ tay bấm hay kéo chuột ra ngoài không được tắt, còn bảng chỉ để xem thì phải tắt được.
   Giữ lại khi: có ô gõ chữ hay ô chọn, đã tích hay chọn gì mà chưa bấm nút, hoặc nội dung mang dấu data-giu (tắt là mất, như mã QR đang chờ quét, mã chỉ hiện một lần). Còn lại thì tắt.
   Cả lúc nhấn lẫn lúc thả đều phải ở ngoài, và bảng mở được một lúc rồi, để người quen bấm đúp không làm bảng vừa hiện đã tắt. */
const O_NHAP = 'input:not([type=search],[type=hidden],[type=checkbox],[type=radio],[readonly],[data-c]),textarea:not([readonly]),select:not([data-c])', nhun = () => { if (!matchMedia('(prefers-reduced-motion:reduce)').matches) D.animate([{ scale: 1 }, { scale: 1.015 }, { scale: 1 }], 180); };
/** Bảng còn gì chưa lưu không. Công tắc và ô có data-c thì bấm là lưu ngay nên không tính. */
export { nhun };
export const doDang = () => DD.hoi?.() || ([...D.querySelectorAll('input:not([type=search],[type=hidden],[data-c]),textarea,select:not([data-c]),[contenteditable]')].some(x => !x.closest('[popover]') && (x.matches('select,[contenteditable]') ? x.daSua : ['checkbox', 'radio'].includes(x.type) ? x.checked !== x.defaultChecked : x.value !== x.defaultValue)) && 'Bảng còn chữ chưa lưu.');
D.addEventListener('input', e => { const x = e.target.closest?.('select,[contenteditable]'); if (x) x.daSua = true; }); // ô chọn và ô chữ có kiểu không tự nhớ lúc mở là gì, nên ghi lại khi có người sửa
const giuBang = () => !['pic', 'pdf'].includes(D.className) && ([...D.querySelectorAll(`[data-giu],${O_NHAP}`)].some(x => !x.closest('[popover]')) || !!doDang());
/** Viền trong của bảng cũng tính là D, nên phải so toạ độ mới biết là ở ngoài thật */
const oNgoai = e => { if (e.target !== D) return false; const r = D.getBoundingClientRect(); return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom; };
/* Khung xem ảnh, phim, PDF chiếm gần hết màn hình nên bên ngoài không còn chỗ mà bấm. Chỗ nào trống quanh hình đang hiện thì bấm vào là tắt, như Zalo.
   KHUNG[lớp của bảng](e) trả true nếu điểm đó có nội dung. Nút, chữ thì tính chung ở đây, chừa thêm một viền để bấm hụt nút không làm tắt. */
export const KHUNG = {};
/** Khung xem ghi cách mở lại chính nó: VELAI[lớp của bảng]() trả { ve, ten }. Bảng khác mở đè lên rồi đóng thì quay về chỗ đang xem. */
export const VELAI = {};
const trung = (e, o, le) => { for (const r of o.getClientRects()) if (r.width && e.clientX >= r.left - le && e.clientX <= r.right + le && e.clientY >= r.top - le && e.clientY <= r.bottom + le) return true; return false; };
const choTrong = e => {
  const co = KHUNG[D.className]; if (!co || !D.contains(e.target) || oNgoai(e) || e.target.closest('button,a,input,label,select,textarea,video,audio,img,iframe,form,[popover]')) return false;
  for (const x of D.querySelectorAll('button,input,a')) if (trung(e, x, 14)) return false;
  for (const x of D.querySelectorAll('#dlgh,#dlgh+.sm,.xl:not([hidden])')) { const r = document.createRange(); r.selectNodeContents(x); if (trung(e, r, 10)) return false; }
  return !co(e);
};
/** Lần nhấn đang theo dõi trong khung xem. Kéo ảnh, chụm hai ngón, đang bôi chọn chữ hay đang gõ dở ô nào đó thì lần bấm ấy không phải để tắt. */
let nhan = null; const cham = new Set();
D.addEventListener('pointerdown', e => { ngoai = oNgoai(e); cham.add(e.pointerId); nhan = cham.size === 1 && choTrong(e) ? { x: e.clientX, y: e.clientY, ban: !!String(getSelection()) || !!document.activeElement?.matches('#dlg input') } : null; });
for (const k of ['pointerup', 'pointercancel']) addEventListener(k, e => { cham.delete(e.pointerId); if (k === 'pointercancel') nhan = null; }, true);
/** Người quen bấm đúp thì cú thứ hai rơi xuống trang bên dưới, nên vừa tắt bảng xong thì bỏ qua thêm một chút */
let tatLuc = 0; const tatNgoai = () => { tatLuc = Date.now(); D.close(); }; for (const k of ['click', 'dblclick']) document.addEventListener(k, e => { if (e.isTrusted && !D.open && Date.now() - tatLuc < 300) { e.preventDefault(); e.stopPropagation(); } }, true);
D.addEventListener('click', e => {
  const o = ngoai, n = nhan; ngoai = false; nhan = null; if (Date.now() - moLuc < 400) return;
  if (n && Math.hypot(e.clientX - n.x, e.clientY - n.y) < 7 && choTrong(e)) { if (n.ban) { getSelection().removeAllRanges(); return document.activeElement?.blur?.(); } return tatNgoai(); }
  if (!o || !oNgoai(e)) return; if (giuBang()) nhun(); else tatNgoai();
});
/** Đang gõ dở mà lỡ nhấn Esc thì giữ bảng lại, nhấn Esc lần nữa ngay sau đó mới tắt */
let escLuc = 0; D.addEventListener('cancel', e => { const c = e.target === D && doDang(); if (!c || Date.now() - escLuc < 4000) return; e.preventDefault(); escLuc = Date.now(); nhun(); toast(`${c} ${matchMedia('(pointer:coarse)').matches ? 'Lùi' : 'Nhấn Esc'} lần nữa để bỏ.`); });
D.addEventListener('close', () => { if (D.open) return; if (escLuc) { escLuc = 0; anToast(); } const f = DD.dong; DD.dong = DD.hoi = null; f?.(); if (D.open) return; giuNoi(() => { D.innerHTML = ''; }); D.nhac = D.nhoMail = null; const x = document.activeElement; if (x?.matches('input,textarea') && getSelection().anchorNode !== x.parentNode) { x.blur(); x.focus({ preventScroll: true }); } /* xoá ô vừa gõ trong bảng thì Chromium lấy lại tiêu điểm cho ô cũ mà quên con trỏ, phím gõ tiếp rơi mất */ });
/** Chép chữ. Trình duyệt chặn đường mới (trang không https, cửa sổ mất tiêu điểm) thì đi đường cũ. */
export const chep = async t => {
  try { await navigator.clipboard.writeText(t); return; } catch { /* thử đường cũ */ }
  const o = document.createElement('textarea'); o.value = t; o.className = 'chepo'; (D.open ? D : document.body).append(o); o.select(); let duoc = false; try { duoc = document.execCommand('copy'); } catch { /* báo ở dưới */ } o.remove();
  if (!duoc) throw new Error('Trình duyệt chưa cho chép. Bấm lại lần nữa, hoặc bôi đen rồi nhấn Ctrl+C.');
};
/** phu: thêm một nút nữa, [chữ, việc] */
/** Bấm Huỷ mà không huỷ được: cho là vẫn đang dừng, loi là dừng rồi mà không rõ tin đã đi chưa */
export const chuaHuy = r => (r.cho ? 'Đang dừng, chưa xong. Kết quả sẽ hiện ngay ở tin này.' : r.loi || 'Tin đã gửi, không huỷ được nữa.');
export const toast = (x, fn, ms, phu) => { clearTimeout(tid); undo = fn || null; const e = $('#toast'); e.phu = phu?.[1]; e.innerHTML = `<span>${esc(x)}</span>${phu ? `<button data-a="phu">${esc(phu[0])}</button>` : ''}${fn ? '<button data-a="undo">Hoàn tác</button>' : '<span></span>'}`; e.hidden = false; if (e.matches(':popover-open')) e.hidePopover(); noi(e); e.showPopover(); /* hiện lại để luôn nằm trên bảng đang mở */ canhBao(e); tid = setTimeout(anToast, ms || (fn ? 9000 : 4500)); };
export const anToast = () => { thoiCanh(); const e = $('#toast'); if (e.matches(':popover-open')) e.hidePopover(); e.hidden = true; const f = undo; undo = null; return f; };
