/* Menu chuột phải (điện thoại: nhấn giữ) cho mọi thứ trong app: tin, ảnh, phim, tệp, link, chữ đang bôi đen, cuộc trò chuyện, người, việc, thư.
   Cách mở và đóng menu nằm ở chuot.js. Việc của từng mục nằm ở chỗ của nó (chat.js, suu.js...), ở đây chỉ quyết định dòng nào có mục gì. */
import { D, H, NHAN, S, ST, acc, anToast, api, bieu, chep, dlg, dmy, esc, hm, ic, lam, mb, moTin, so, toast } from './chung.js';
import { tvCo } from './cot.js';
import { anMenu, bang, chuotChu, chuotPhai, menu } from './chuot.js';
import { dangXem } from './anh.js';
import { GHIMDUOC, chuCua, duocGui, guiDuoc, hangCx, hoiDuoc, layTin, suaDuoc } from './chat.js';
import { TIENG, dich, sangGi } from './dich.js';
import { menuGhi } from './ghiam.js';
import { ghimCua, menuHT } from './hoithoai.js';
import { themKem } from './kemhoi.js';
import { chonTin } from './nhanh.js';
import { menuTV } from './nhom.js';
import { mucMenu, taiNhieu } from './suu.js';
import { CHIA, coMay, hoiCho } from './taive.js';
import { chiaTep, laTin, layTep, pdfXem, taiTep } from './xem.js';
import { chuyenDuoc, coChuyen } from './chuyen.js';

/* ---------- bảng nhỏ hiện thông tin ---------- */
/** Đang xem ảnh thì hiện đè lên ảnh, không thì hiện thành bảng giữa màn hình */
const hienBang = (t, h) => { if (!D.open) return dlg(t, `<div class="ttb0">${h}</div>`); const w = Math.min(420, innerWidth - 16); bang(`<div class="row"><h2 class="grow">${t}</h2><button class="b q" data-a="anbang" aria-label="Đóng">${ic('x')}</button></div>${h}`, (innerWidth - w) / 2, innerHeight * .18, 'ttb'); };
/** Một đoạn chữ kèm nút chép, dùng cho bản dịch và chữ của tin thoại khi tin không nằm trong khung chat đang mở */
export const bangChu = (t, chu) => hienBang(t, `<p class="pre chub">${esc(chu)}</p><div class="row"><button class="b" data-a="chepbang">${ic('chep')}Sao chép</button></div>`);
export const dichRieng = async (chu, conv, sang) => { const s = sang || sangGi([chu]); toast('Đang dịch', null, 60_000); const [d] = await dich([bieu(chu)], { sang: s, conv }); anToast(); if (d === bieu(chu)) return toast('Đoạn này đã đúng tiếng cần dịch.'); bangChu(`Bản dịch ${TIENG[s].toLowerCase()}`, d); };
const THU = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'], ngay = t => { const d = new Date(t); return `${THU[d.getDay()]} ngày ${dmy(t)}, ${hm(t)}:${String(d.getSeconds()).padStart(2, '0')}`; }, dai = ms => { const s = Math.round(ms / 1000); return `${Math.floor(s / 60)} phút ${s % 60} giây`.replace(/^0 phút /, ''); };
const chiTiet = async r => {
  const { m, c } = await layTin(r), x = m.x || {}, ten = l => l.map(n => esc(n.ten || 'Chưa rõ tên')).join(', '), xem = m.self && c.type < 2 && !m.del ? await api(`daxem?id=${encodeURIComponent(c.id)}&r=${m.r}`).catch(() => null) : null;
  const h = [['Người gửi', esc(m.self ? 'Bạn' : m.who || x.from || c.name)], ['Gửi lúc', ngay(m.ts)], [c.type === 1 ? 'Trong nhóm' : c.type === 2 ? 'Tiêu đề thư' : 'Trò chuyện với', esc(c.name)], ['Tài khoản', esc(acc(c.acc).name)], ['Loại', esc({ text: 'Tin chữ', mail: 'Thư', link: 'Link' }[m.kind] || NHAN[m.kind] || 'Tin khác')],
    x.name && ['Tên tệp', esc(x.name)], x.size > 0 && ['Dung lượng', mb(x.size)], x.w > 0 && x.h > 0 && ['Kích thước', `${so(Math.round(x.w))} x ${so(Math.round(x.h))} điểm ảnh`], x.goc && ['Chất lượng', 'Ảnh gốc'], x.dur > 0 && ['Độ dài', dai(x.dur)],
    x.ct && ['Chuyển tiếp từ', x.ct === '1' ? 'Tin khác' : esc(x.ct)], x.sua && ['Đã sửa', 'Có'], m.del && ['Đã thu hồi', 'Có'], m.cx?.length && ['Cảm xúc', m.cx.map(o => `${esc(o.i)} ${esc(o.ai.join(', '))}`).join('<br>')], xem?.ng?.length && [`Đã xem (${xem.ng.length})`, ten(xem.ng)], xem?.toi?.length && [`Đã nhận (${xem.toi.length})`, ten(xem.toi)], x.files?.length && ['Tệp kèm', x.files.map(f => `${esc(f.name)}${f.size ? ` (${mb(f.size)})` : ''}`).join('<br>')]].filter(Boolean);
  hienBang('Chi tiết tin', `<dl class="ctt">${h.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`);
};

/* ---------- việc dùng chung ---------- */
const HINH = /\.(png|jpe?g|jfif|gif|webp|bmp)$/i, kemTep = new Set(['photo', 'file', 'video', 'voice']), chamTay = matchMedia('(pointer:coarse)').matches;
const coChiaWeb = chamTay && (() => { try { return !!navigator.canShare?.({ files: [new File(['a'], 'a.jpg', { type: 'image/jpeg' })] }); } catch { return false; } })();
/** App cài trên điện thoại từ bản 1.0.2 thì dùng thẳng bảng chia sẻ của máy, trình duyệt thì dùng của trình duyệt */
const coChia = CHIA || coChiaWeb;
/** Lấy nguyên tệp của một tin về trang */
const layFile = async k => { const j = await layTep(k), b = await (await fetch(`/f/${k}`)).blob(); return new File([b], j.ten || 'tep', { type: b.type }); };
/** Gửi tệp sang app khác trên điện thoại. iPhone chỉ cho mở bảng chia sẻ ngay trong cú bấm, tệp lấy lâu thì phải bấm thêm một lần. */
const chiaSe = async (...K) => { const f = []; for (const k of K) f.push(await layFile(k)); const mo = () => navigator.share({ files: f }).catch(e => { if (e.name === 'NotAllowedError') toast('Tệp lấy về xong rồi.', null, 15_000, ['Chia sẻ', mo]); else if (e.name !== 'AbortError') throw e; }); return mo(); };
/** Lưu cả bộ ảnh: từng tấm một như Zalo, không gom zip. iPhone thì đưa cả bộ vào bảng chia sẻ để cất thẳng vào Ảnh. */
const luuBo = async L => {
  if (L.length > 30) return taiNhieu(L.map(r => ({ r: Number(r) }))); if (coChiaWeb && /iP(hone|ad)/.test(navigator.userAgent)) { toast('Đang lấy ảnh về.', null, 60_000); return chiaSe(...L.map(r => `${r}/0`)); }
  if (!await hoiCho(L.map(r => ({ k: `${r}/0` })))) return; for (const r of L) { await taiTep(r, 0, '', true); await new Promise(x => setTimeout(x, 400)); } toast(`Đang tải về ${L.length} ảnh.`);
};
/** Cất tin vào Cloud của tôi, hoặc Tin nhắn đã lưu của Telegram: cùng tài khoản nếu có, không thì tài khoản Zalo đầu tiên đang nối */
const mayCua = c => { const l = guiDuoc().filter(a => a.may); return l.find(a => a.id === c?.acc) || l.find(a => a.kind === 'zalo'); };
const luuMay = async r => { const a = mayCua((await layTin(r)).c); if (!a) return; await api('chuyen', { r: [Number(r)], toi: [a.may], chu: '' }); toast(`Đang lưu vào ${a.kind === 'tele' ? 'Tin nhắn đã lưu của Telegram' : a.kind === 'wx' ? 'Truyền tệp của WeChat' : 'Cloud của tôi'}.`, null, 6000, ['Mở xem', () => { if (D.open) D.close(); moTin(a.may); }]); };
/** Đưa tin sang ô hỏi trợ lý: tệp thì đính kèm, chữ thì chép vào, người dùng gõ tiếp câu hỏi */
const hoiVe = async (r, k) => { const { m, c } = await layTin(r), ai = m.self ? 'mình' : m.who || c.name, luc = `${hm(m.ts)} ngày ${dmy(m.ts)}`, f = k ? await layFile(k) : null; if (D.open) D.close(); S.soanHoi = f ? `Tệp này ${ai} gửi trong ${c.name} lúc ${luc}. ` : `Tin của ${ai} trong ${c.name} lúc ${luc}: "${bieu(chuCua(m)).replace(/\s+/g, ' ').slice(0, 500)}". `; if (f) themKem([f]); H.go('troly'); };
/** Bên trong khung nội dung của thư: chữ đang bôi, liên kết, ảnh rồi tới việc của cả thư. Khung là trang riêng nên docthu.js gọi vào đây, kèm chỗ con trỏ đã đổi sang trang ngoài. */
H.phaiThu = (e, d, r, x, y) => {
  const t = String(d.getSelection() || '').trim(), a = e.target.closest?.('a[href]'), u = a?.getAttribute('href') || '', web = /^https?:/i.test(u), g = e.target.closest?.('img'), hinh = g?.naturalWidth > 40 && g, m = S.tin.find(m => m.r === r); if (!m) return false;
  const png = () => new Promise((ok, ko) => { const v = document.createElement('canvas'); v.width = hinh.naturalWidth; v.height = hinh.naturalHeight; v.getContext('2d').drawImage(hinh, 0, 0); v.toBlob(b => (b ? ok(b) : ko(new Error('Không lấy được ảnh này.'))), 'image/png'); });
  const them = [t && ['cheplink', 'chep', 'Sao chép', t], t && ['dichdoan', 'dich', 'Dịch đoạn này', t], t && ['timchu', 'tim', `Tìm "${t.replace(/\s+/g, ' ').slice(0, 24)}${t.length > 24 ? '…' : ''}"`, t.slice(0, 120)], t && aiDuoc(S.c) && ['hoichu', 'hoi', 'Hỏi trợ lý về đoạn này', t.slice(0, 900)], t && a && '-',
    a && [() => a.click(), 'vao', web ? 'Mở link' : 'Soạn thư tới địa chỉ này'], a && ['cheplink', 'lien', web ? 'Sao chép link' : 'Sao chép địa chỉ', web ? a.href : a.title || u], hinh && (t || a) && '-',
    hinh && navigator.clipboard?.write && window.ClipboardItem && [() => { const b = png(); b.catch(() => {}); return navigator.clipboard.write([new ClipboardItem({ 'image/png': b })]).then(() => toast('Đã sao chép ảnh.')); }, 'chep', 'Sao chép ảnh'], hinh && [async () => { const l = document.createElement('a'); l.href = URL.createObjectURL(await png()); l.download = `anh-trong-thu-${r}.png`; l.click(); setTimeout(() => URL.revokeObjectURL(l.href), 60_000); }, 'tai', 'Lưu ảnh về máy']];
  menu(mucTin(m, S.c, true, { them: them.filter(Boolean) }), x, y); return true;
};
/** Trợ lý có được đọc cuộc trò chuyện này không */
const aiDuoc = c => !!(ST.ai?.co && c?.ai && c.aai);

/* ---------- menu của một tin ---------- */
/** k: "r/i" của tệp đang trỏ vào. kieu: loại của tệp đó. them: mục riêng của nơi mở menu. xem: đang ở trong khung xem ảnh, PDF. ngoai: mở từ chỗ khác khung chat. */
const mucTin = (m, c, trong, { k, kieu, them = [], xem = null, link = null, ngoai = false, bo = null } = {}) => {
  const { r } = m, mail = c.type === 2, dg = duocGui(c), tep = mail && k ? (HINH.test(m.x.files?.[k.split('/')[1]]?.name || '') ? 'photo' : 'file') : kieu || (kemTep.has(m.kind) ? m.kind : ''), K = k || `${r}/0`, anh = tep === 'photo' && !m.del, chu = !mail && chuCua(m), tenTep = m.kind === 'file' && chu && chu === m.x.name, z = m.g && dg && !mail, vai = c.id === S.conv ? S.vai : c.vai || 0, quyen = c.type === 1 && vai > 0 && !c.tg && !c.ms && !c.wx;
  const chuyen = chuyenDuoc(m), may = chuyen && mayCua(c), coAnh = anh && ST.soi?.coAnh, dau = !xem || laTin(String(r)), tepDuoc = tep && !m.del;
  return [...them, them.length && '-',
    mail && dg && ['thtl', 'traloi', 'Trả lời', r], mail && dg && ['thtca', 'traloihet', 'Trả lời tất cả', r], mail && dg && ['thct', 'chuyen', 'Chuyển tiếp thư', r],
    mail && k && !m.del && coChuyen() && ['chuyentiep', 'chuyen', 'Chuyển tiếp tệp này', k], hoiDuoc(m, c) && ['traloi', 'traloi', 'Trả lời', r], chuyen && ['chuyentiep', 'chuyen', 'Chuyển tiếp', r], may && may.may !== c.id && ['luumay', 'may', may.kind === 'tele' ? 'Lưu vào Tin nhắn đã lưu' : may.kind === 'wx' ? 'Lưu vào Truyền tệp của WeChat' : 'Lưu vào Cloud của tôi', r], suaDuoc(m, c) && ['suatin', 'but', m.kind === 'text' ? 'Sửa tin' : 'Sửa lời nhắn', r], '-',
    chu && ['chepchu', 'chep', tenTep ? 'Sao chép tên tệp' : anh ? 'Sao chép lời nhắn' : 'Sao chép chữ', r], chu && !tenTep && chamTay && ['doanchu', 'chuanh', 'Chọn một đoạn chữ', r], link && ['cheplink', 'lien', 'Sao chép link', link], anh && ['chepanh', 'chep', 'Sao chép ảnh', K], tepDuoc && ['tai1', 'tai', anh ? 'Lưu ảnh về máy' : 'Lưu về máy', K], !xem && trong && anh && bo?.length > 1 && ['taibo', 'tai', `Lưu cả ${bo.length} ảnh`, bo.join(' ')], tepDuoc && coMay(K) && ['tepmuc1', 'muc', 'Mở thư mục', K], tepDuoc && coChia && ['chiase', 'chiase', 'Chia sẻ sang app khác', K], '-',
    anh && !mail && dg && ['vetin', 'but', 'Vẽ lên ảnh rồi gửi', K], ...(xem ? xem.anh ? [['anhchu', 'chuanh', xem.che === 'chu' ? 'Thôi chọn chữ' : 'Chọn chữ trong ảnh'], xem.dong && ['anhchep', 'chep', 'Sao chép hết chữ trong ảnh'], ['anhdich', 'dich', xem.che === 'dich' ? 'Thôi dịch chữ' : 'Dịch chữ trong ảnh']] : [] : [coAnh && !mail && ['chuanh', 'chuanh', 'Chọn chữ trong ảnh', r], coAnh && !mail && ['dichanh', 'dich', 'Dịch chữ trong ảnh', r]]),
    chu && !tenTep && m.kind !== 'call' && (trong && S.dich.has(m.r) ? ['andich', 'dich', 'Ẩn bản dịch', r] : ['dichtin', 'dich', anh ? 'Dịch lời nhắn' : 'Dịch', r]), m.kind === 'voice' && !m.chu && ST.soi?.coTieng && ['thoaichu', 'mic', 'Chuyển thành chữ', r], !m.del && aiDuoc(c) && (chu || (tepDuoc && tep !== 'video')) && ['hoive', 'hoi', 'Hỏi trợ lý về tin này', tepDuoc && tep !== 'video' ? `${r} ${K}` : r], '-',
    trong && c.qr && !mail && dg && (ghimCua(m.r) ? ['ghimbo', 'ghim', 'Bỏ ghim ở đầu', ghimCua(m.r)] : m.g && !m.del && GHIMDUOC.has(m.kind) && ['ghimt', 'ghim', 'Ghim lên đầu', r]), dau && ['danhdau', 'dau', m.sao ? 'Bỏ đánh dấu' : 'Đánh dấu', r], ['nhactin', 'gio', `Nhắc ${ST.set.goi} việc này`, r], trong && !xem && !ngoai && !mail && ['chontin', 'chonn', 'Chọn nhiều tin', r], ['chitiet', 'ttin', 'Xem chi tiết', r],
    m.tele && ['motele', 'tele', 'Mở trong Telegram', m.tele], (!trong || xem || ngoai) && ['mo', 'zalo', mail ? 'Xem trong thư' : 'Xem trong cuộc trò chuyện', `${c.id}~${r}`], c.type === 1 && !m.self && m.u && c.id === S.conv && !xem && !(c.wx && tvCo(m.u)?.nhan === false) && ['tvnhan', 'nguoi', `Nhắn riêng ${m.who || 'người này'}`, m.u], '-',
    z && !c.ms && !c.wx && !m.del && !(c.tg && c.type === 1 && /:-100\d+$/.test(c.id)) && ['xoaminh', 'xoa', 'Xoá ở phía tôi', r, 'do'], z && quyen && !m.self && !m.del && ['xoachung', 'xoa', 'Xoá với cả nhóm', r, 'do'], m.self && m.g && dg && !mail && !m.del && ['thuhoi', 'thuhoi', 'Thu hồi với mọi người', r, 'do'], ...menuGhi(m)];
};
/** Mở menu cho tin r. Tin không nằm trong khung chat đang mở thì hỏi máy chủ trước. */
export const moMenuTin = async (r, x, y, o = {}) => { const { m, c, trong } = await layTin(r); menu(mucTin(m, c, trong, o), x, y, hangCx(m, c)); };
const tinO = (r, x, y, o) => lam(moMenuTin)(r, x, y, o);

/* ---------- đăng ký ---------- */
/** Các nút sẵn có trong một dòng đổi thành mục của menu, để chuột phải làm được đúng những gì dòng đó cho làm */
const NHAN_NUT = { hnchon: 'Xem chi tiết', hnsua: 'Sửa, đổi giờ', nvsua: 'Sửa việc này', ghimmo: 'Xem tin ghim', thumo: 'Mở thư này', hkxem: 'Xem tệp' };
const mucNut = e => [...e.querySelectorAll('button[data-a]:not(:disabled)')].filter(b => !b.closest('.hnct,.ntp') && b.dataset.a !== 'mo').map(b => { const t = NHAN_NUT[b.dataset.a] || b.title || b.getAttribute('aria-label') || b.textContent.trim(); return t && [() => b.click(), b.querySelector('svg')?.outerHTML || 'vao', t.slice(0, 70), '', /^(Xoá|Bỏ,|Gỡ|Huỷ|Chặn)/.test(t) ? 'do' : '']; });
const moO = (e, chon = '[data-a=mo]') => { const b = e.matches(chon) ? e : e.querySelector(chon); return b && [() => b.click(), b.dataset.r ? 'vao' : 'zalo', b.dataset.r ? 'Mở tin gốc' : 'Mở cuộc trò chuyện']; };
const chuDong = e => { const c = e.cloneNode(true); c.querySelectorAll('button.ib,.tron,svg,.hnx,.nh,style').forEach(x => x.remove()); return (e.querySelector('h3,b')?.innerText || c.textContent).replace(/\s+/g, ' ').trim(); }, chepDong = e => { const t = chuDong(e); return t && [() => chep(t).then(() => toast('Đã sao chép.')), 'chep', 'Sao chép nội dung']; };
/** Nút ba chấm của dòng đã có menu riêng: mở đúng menu đó tại chỗ con trỏ */
const taiCho = (x, y) => ({ dataset: {}, getBoundingClientRect: () => ({ left: x, right: x, top: y, bottom: y - 6 }) }), nhuNut = (b, x, y) => H.lenh(b.dataset.a, b.dataset.v, Object.assign(taiCho(x, y), { dataset: b.dataset }));

// Khung xem ảnh, phim, tệp
chuotPhai('.xk', (e, { x, y, e: ev, giu }) => {
  const X = dangXem(); if (!X) return false; if (giu && ev.target.closest('.xc.chu span,.xc.dich span')) return false; // đang nhấn giữ vào chữ để chọn thì nhường cho máy
  const P = [X.anh && ['anhxoay', 'xoay', 'Xoay ảnh']]; if (laTin(String(X.m.r))) return tinO(X.m.r, x, y, { k: X.k, kieu: X.m.kind, xem: X, them: [] });
  menu([X.anh && ['chepanh', 'chep', 'Sao chép ảnh', X.k], ['tai1', 'tai', X.anh ? 'Lưu ảnh về máy' : 'Lưu về máy', X.k], coMay(X.k) && ['tepmuc1', 'muc', 'Mở thư mục', X.k], coChia && ['chiase', 'chiase', 'Chia sẻ sang app khác', X.k], '-', X.anh && ['anhchu', 'chuanh', X.che === 'chu' ? 'Thôi chọn chữ' : 'Chọn chữ trong ảnh'], X.dong && ['anhchep', 'chep', 'Sao chép hết chữ trong ảnh'], X.anh && ['anhdich', 'dich', X.che === 'dich' ? 'Thôi dịch chữ' : 'Dịch chữ trong ảnh'], ...P], x, y);
});
// Khung xem PDF: thư mục, in, tìm; tin chứa tệp thì thêm trả lời, chuyển tiếp
chuotPhai('.pk', (e, { x, y }) => { const V = pdfXem(); if (!V) return false; const them = [['pdftim', 'tim', 'Tìm trong tệp'], ['pdfxoay', 'xoay', 'Xoay trang'], ['pdfvua', 'thu', 'Vừa màn hình']]; if (laTin(String(V.r))) return tinO(V.r, x, y, { k: `${V.r}/${V.i}`, kieu: 'file', xem: { anh: false }, them }); menu([...them, '-', ['tai1', 'tai', 'Lưu về máy', `${V.r}/${V.i}`], coMay(`${V.r}/${V.i}`) && ['tepmuc1', 'muc', 'Mở thư mục', `${V.r}/${V.i}`]], x, y); });
// Tin trong khung chat. Một khung nhiều ảnh thì tính đúng tấm đang trỏ vào.
chuotPhai('#cuon .t[data-r]', (t, { x, y, e }) => {
  const d = e.target, tep = d.closest?.('.tepth [data-v]')?.dataset.v; if (!d.closest?.('.hang,.tepth,.thu1,.thgon,.cn')) return false; const L = t.dataset.r.split(' '), r = d.closest?.('.pics [data-v]')?.dataset.v || L.at(-1); if (S.chon) return chonTin(r);
  if (tep && /^\d+\/\d+$/.test(tep)) return tinO(tep.split('/')[0], x, y, { k: tep, kieu: 'file' }); return tinO(r, x, y, { bo: L });
});
chuotPhai('#cuon .t.cho', (t, { x, y }) => { const L = mucNut(t); if (!L.length) return false; menu([...L, '-', chepDong(t.querySelector('.hang') || t)], x, y); });
// Link và địa chỉ mail trong chữ: mục của link đứng trước, sau đó là mục của tin
chuotPhai('a[href^="http"],a[href^="mailto:"],a[href^="tel:"]', (a, { x, y }) => {
  if (a.dataset.lk) return false; const u = a.getAttribute('href'), web = u.startsWith('http'), v = web ? a.href : decodeURIComponent(u.replace(/^\w+:/, '').split('?')[0]), them = [[() => a.click(), 'vao', web ? 'Mở link' : u.startsWith('tel') ? 'Gọi số này' : 'Soạn thư tới địa chỉ này'], ['cheplink', 'lien', web ? 'Sao chép link' : u.startsWith('tel') ? 'Sao chép số' : 'Sao chép địa chỉ', v]], t = a.closest('#cuon .t[data-r]');
  if (t) return tinO(t.dataset.r.split(' ').at(-1), x, y, { them }); menu(them, x, y);
});
// Cuộc trò chuyện trong Hộp thư, ở Hôm nay, trong danh bạ; kết quả tìm và mọi nút dẫn tới một tin thì ra menu của tin đó
chuotPhai('[data-a=mo][data-r]', (b, { x, y }) => { if (b.closest('#cuon .t[data-r],.hncl>li')) return false; return tinO(b.dataset.r, x, y, { ngoai: true }); });
chuotPhai('.hncl>li', (li, { x, y }) => { const b = li.querySelector('[data-a=mo]'); if (!b) return false; lam(menuHT)(b.dataset.v, x, y, [moO(li), ...mucNut(li), '-']); });
chuotPhai('.dbw', (e, { x, y }) => { const b = e.querySelector('[data-a=dbban],[data-a=htmenu]'); if (b) return nhuNut(b, x, y); const L = mucNut(e); if (!L.length) return false; menu(L, x, y); });
chuotPhai('[data-a=mo][data-v]:not([data-r])', (b, { x, y }) => (b.dataset.v.includes('~') ? tinO(b.dataset.v.split('~')[1], x, y) : lam(menuHT)(b.dataset.v, x, y)));
chuotPhai('#detail .dh', (e, { x, y }) => { if (S.conv) lam(menuHT)(S.conv, x, y); });
// Người trong nhóm
chuotPhai('#cuon .avb[data-v],#cuon .ten[data-v]', (e, { x, y }) => { if (S.c?.type !== 1 || !e.dataset.v) return false; lam(menuTV)(e.dataset.v, [x, y]); });
chuotPhai('.ngw', (e, { x, y }) => { const b = e.querySelector('[data-a=tvmenu]'); if (!b) return false; nhuNut(b, x, y); });
// Kho ảnh, tệp, link
chuotPhai('.oa,.ot', (e, { x, y }) => { const k = e.closest('.suu,.cb,#rows') && (e.dataset.k || e.dataset.v); if (!k) return false; return mucMenu(k, x, y); });
// Tệp trong câu hỏi, câu trả lời của trợ lý và tệp đang chờ gửi
chuotPhai('[data-a=hkanhtin],[data-a=hktin]', (b, { x, y }) => { const [r, i = 0] = b.dataset.v.split('/'); return tinO(r, x, y, { k: `${r}/${i}`, kieu: b.dataset.a === 'hktin' ? 'file' : undefined }); });
chuotPhai('[data-a=hkxem]', (b, { x, y }) => { const k = `k${b.dataset.v}/0`, anh = !!b.querySelector('img:not(.ht)') && !b.closest('.file'); menu([[() => b.click(), anh ? 'anh' : 'file', 'Mở xem'], anh && ['chepanh', 'chep', 'Sao chép ảnh', k], ['tai1', 'tai', 'Lưu về máy', k], coMay(k) && ['tepmuc1', 'muc', 'Mở thư mục', k]], x, y); });
chuotPhai('#talk .a,#talk .uh', (e, { x, y }) => { if (!S.chat?.length) return false; const p = e.querySelector(':scope>p:not(.dim)'), t = p?.innerText.trim(); if (!t) return false; menu([['cheplink', 'chep', e.matches('.uh') ? 'Sao chép câu hỏi' : 'Sao chép câu trả lời', t], e.matches('.uh') ? ['hoi', 'xoay', 'Hỏi lại câu này', t] : ['dichdoan', 'dich', 'Dịch', t]], x, y); });
// Việc, nhắc hẹn, tin ghim, tệp đang chờ, lời mời: lấy đúng các nút của dòng đó
chuotPhai('.hnv,.vc,.vn,.nv,.gb,.kt,.moi', (e, { x, y }) => { const L = mucNut(e), mo = e.dataset.mo ? [() => { if (D.open) D.close(); moTin(...e.dataset.mo.split('~')); }, 'zalo', e.dataset.mo.includes('~') ? 'Mở tin gốc' : 'Mở cuộc trò chuyện'] : moO(e); if (!L.length && !mo) return false; menu([mo, ...L, '-', !e.matches('.kt') && chepDong(e)], x, y); });
chuotPhai('[data-a=src][data-v]', (b, { x, y }) => { const id = b.dataset.v; if (!id) return false; const a = acc(id), n = ST.dem.tk?.[id]; menu([['src', 'thu', `Xem riêng ${a.name}`, id], n && ['dochet', 'an', `Đánh dấu ${so(n)} cuộc đã đọc`, id], '-', ['go', 'cai', 'Cài đặt tài khoản', 'caidat']], x, y); });
// Chữ đang bôi đen
chuotChu((t, { x, y, e }) => {
  const h = e.target.closest?.('#cuon .t[data-r]'), r = h?.dataset.r.split(' ').at(-1), m = r && S.tin.find(m => m.r === Number(r)), ngan = t.replace(/\s+/g, ' ').slice(0, 24);
  menu([['cheplink', 'chep', 'Sao chép', t], ['dichdoan', 'dich', 'Dịch đoạn này', t], ['timchu', 'tim', `Tìm "${ngan}${t.length > 24 ? '…' : ''}"`, t.slice(0, 120)], ST.ai?.co && (!m || aiDuoc(S.c)) && ['hoichu', 'hoi', 'Hỏi trợ lý về đoạn này', t.slice(0, 900)], m && '-', m && [() => tinO(r, x, y), 'cham', 'Thao tác với cả tin']], x, y);
});

/* ---------- xử lý bấm ---------- */
export const AMT = {
  anbang: () => anMenu(), chepbang: async (x, e) => { await chep(e.closest('#menu,#dlg').querySelector('.chub').textContent); toast('Đã sao chép.'); }, cheplink: async x => { await chep(x); toast('Đã sao chép.'); },
  dochet: async x => { const r = await api('dochet', { acc: x }); ST.dem = r.dem; H.veLai(); if (!r.n) return toast('Không còn cuộc nào chưa đọc.'); toast(`Đã đánh dấu ${so(r.n)} cuộc là đã đọc.`, lam(async () => { ST.dem = (await api('dochet', { lai: r.cu })).dem; H.veLai(); })); }, taibo: x => luuBo(x.split(' ')),
  doanchu: async r => { const { m } = await layTin(r); bangChu('Nhấn giữ vào chữ để chọn', bieu(chuCua(m))); }, chitiet: x => chiTiet(x), luumay: x => luuMay(x), chiase: x => (CHIA ? chiaTep(x) : chiaSe(x)), hoive: x => hoiVe(...x.split(' ')), dichdoan: x => dichRieng(x, S.conv || undefined),
  timchu: x => { if (D.open) D.close(); getSelection().removeAllRanges(); return H.lenh('timtatca', x.replace(/\s+/g, ' ').trim()); }, hoichu: x => { if (D.open) D.close(); getSelection().removeAllRanges(); S.soanHoi = `"${x.replace(/\s+/g, ' ')}". `; H.go('troly'); },
};
