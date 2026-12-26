/* Một cuộc trò chuyện: khung tin, thanh soạn, xem ảnh. Cột thông tin nằm ở cot.js, chuyển tiếp nằm ở chuyen.js. */
import { $, D, H, NHAN, S, ST, THU, acc, anToast, api, av, back, bieu, bieuH, chep, chuaHuy, day0, dlg, dmy, esc, flat, hm, ic, lam, link, mb, moTin, nut, so, tkc, tmf, toast } from './chung.js';
import { HINH, NHANH, doiMa } from './bieu.js';
import { xemAnh } from './anh.js';
import { chipCx } from './camxuc.js';
import { anMenu, bang, canh, menu } from './chuot.js';
import { bangChu, dichRieng, moMenuTin } from './menutin.js';
import { chuaCo, docLai, layTep, moTep, taiTep } from './xem.js';
import { TIENG, dich, dich1, sangGi, tiengGi } from './dich.js';
import { hen, layGio, nhacTin, oGio } from './nhac.js';
import { chonThe } from './nhom.js';
import { nhanDau } from './nhan.js';
import { CN, anMau, boGhi, chonCum, goiMau, phimMau, thoiChon, veLaiChon } from './nhanh.js';
import { chuaCu, doi, nav, veRows } from './app.js';
import { baoThieu } from './thieu.js';
import { bamTep, banKhi } from './banmoi.js';
import { hoiTC, truyCua } from './truycap.js';
import { bangLai, cot, kinMs, moCot, moTT, napCot, thanhVien } from './cot.js';
import { chuRoi, dieuKhien, napGhim, veGhim } from './hoithoai.js';
import { mayPhat, nutToc, tocDo, vePhat } from './phat.js';
import { MAU, batGo, cat, dat, dinhDang, dongCua, du, lopCua, theo, xoaKieu } from './kieu.js';
import { dayLen, thoi } from './tailen.js';
import { DAI, MUC, chia, tach, vua } from './tach.js';
import { KIN_AI, META_AI, mucGoi, timGoi, trongLink, tuGoi, vuongIm, xepGoi } from './goims.js';
import { chupManHinh, coChup, veAnh } from './ve.js';
import { veGoi } from './ghiam.js';
import { moNhap, soanTu, thuGui } from './thu.js';
import { ADOC, chonMo, ganKhung, than1 } from './docthu.js';
import { hinhTep } from './loaitep.js';
import { moThuMuc, nutTep } from './taive.js';
import { chuyenDuoc, coChuyen } from './chuyen.js';
import { layKho } from './laykho.js';
import { anGoiDan, danCho, danHong, danTin, giuGoi, goiDan, phimDan } from './nhandan.js';
import { chanBot, epTraLoi, ganTme, gioiThieu, kieuBot, linkTg, nutBan, veBot } from './bot.js';

let dSeq = 0, dConv = null; const nhap = {}, MOI = () => ({ chu: '', st: [], trich: null, tep: [], tag: [], khan: 0, tca: false });
const N = (id = S.conv) => nhap[id] ??= MOI();
export const xoaNhap = () => { for (const k in nhap) delete nhap[k]; };
/** Nháp chữ lưu trên máy chủ để sang máy khác vẫn thấy. Tệp đính kèm dở thì chỉ nằm ở máy này. */
const hNhap = {}, luuNhap = (id = S.conv, ngay = false) => { clearTimeout(hNhap[id]); const f = () => { const n = N(id), c = S.ds.find(c => c.id === id); if (n.sua) return; if (c) c.nhap = n.chu.trim().slice(0, 120) || undefined; api('nhap', { id, chu: n.chu, st: n.st, trich: n.trich, tag: n.tag }).catch(() => {}); }; if (ngay) f(); else hNhap[id] = setTimeout(f, 700); };
/** Có được gửi và thao tác trên Zalo từ cuộc trò chuyện này không */
export const duocGui = (c = S.c) => !!c?.gui && ST.set.gui;
/** Telegram cho sửa tin mình gửi trong 48 giờ đầu; Tin nhắn đã lưu thì lúc nào cũng được */
export const suaDuoc = (m, c = S.c) => !!m && m.self && !m.del && !!c.tg && duocGui(c) && !!m.g && !m.x.ct && !m.x.mk && (m.kind === 'text' || (['photo', 'file', 'video'].includes(m.kind) && !!m.text)) && (Date.now() - m.ts < 1728e5 || acc(c.acc).may === c.id);
/** Tên nền tảng của cuộc trò chuyện đang mở, để câu chữ không nói nhầm */
export const NEN = (c = S.c) => (c.tg ? 'Telegram' : c.ms ? 'Messenger' : c.wx ? 'WeChat' : 'Zalo');
const cham = matchMedia('(pointer:coarse)');

/* ---------- vẽ tin ---------- */
export const nutXong = c => c.last_ts && !c.bot && !c.kenh && (c.type !== 1 ? !c.last_self : c.goi) ? `<button class="b" data-a="xong" data-v="${c.xong >= (c.type === 1 ? c.goi : c.last_ts) ? '' : 1}">${c.xong >= (c.type === 1 ? c.goi : c.last_ts) ? 'Đưa lại vào Chờ trả lời' : 'Không cần trả lời'}</button>` : '';
/** c.kenh: 1 là kênh Telegram chỉ đọc, 2 là kênh mình đăng bài được. Bài trong kênh là lời của kênh, không phải của một người. */
const nhieuNg = c => c.type === 1 && !c.kenh;
/** Số lớn viết gọn như các app: 1,2K, 3,4M */
const gon = n => (n < 1000 ? so(n) : `${(n < 1e6 ? n / 1e3 : n / 1e6).toFixed(1).replace('.0', '').replace('.', ',')}${n < 1e6 ? 'K' : 'M'}`);
export const phu = c => c.kenh ? (c.theo ? `${so(c.theo)} người theo dõi` : 'Kênh Telegram') : c.type === 1 && c.tv ? `${so(c.tv)} thành viên` : c.type === 2 ? (c.n > 1 ? `${so(c.n)} thư` : '') : `${so(c.n)} tin`;
/** Ảnh đại diện bấm được, mở bảng thông tin của người đó. Cloud của tôi và nhóm thì để yên. */
export const avNg = (o, uid, ten, k = '') => (o.anh === 'may' || o.type ? av(o, k) : `<button type="button" class="avb" data-a="xemng" data-v="${esc(uid || '')}" data-n="${esc(ten)}" aria-label="Xem thông tin của ${esc(ten)}" title="Xem thông tin">${av(o, k)}</button>`);
/** Mã người của một cuộc trò chuyện riêng */
export const uidR = c => (c.type === 0 ? c.id.split(':')[2] : '');
/** Ảnh và tên ở đầu cuộc trò chuyện. Ảnh của một người thì mở thông tin người đó, còn lại mở cột thông tin bên phải. */
const chuCot = c => (c.kenh ? 'Xem thông tin kênh' : c.type === 1 ? 'Xem thông tin nhóm' : c.type === 2 ? 'Xem thông tin thư' : 'Xem thông tin cuộc trò chuyện');
const dauAv = c => (c.type || c.anh === 'may' ? `<button type="button" class="avb${c.type === 1 ? ' avn' : ''}" data-a="mocot" aria-label="${chuCot(c)}" title="${chuCot(c)}">${av(c)}</button>` : avNg(c, uidR(c), c.name));
const dau = c => `<header class="dh${c.type === 2 ? ' dhth' : ''}"><button class="back" data-a="go" data-v="hopthu" aria-label="Về danh sách">${ic('lui')}</button>${c.type === 2 ? '' : dauAv(c)}<div class="grow"><h1><button type="button" class="h1b" data-a="mocot" title="${chuCot(c)}">${esc(c.name)}</button></h1><span class="sm dim row"><span id="tcap">${truyCua(c)}</span>${tkc(c.acc)}${c.type === 1 ? `<button type="button" class="h1b" data-a="${c.tv ? 'motv' : 'mocot'}" title="${c.tv ? 'Xem danh sách thành viên' : chuCot(c)}">${c.kenh && c.theo ? `${gon(c.theo)} theo dõi` : phu(c)}</button>` : c.type ? `<span>${phu(c)}</span>` : c.bot ? '<span>bot</span>' : ''}${nhanDau(c)}${c.tat ? `<span class="tatb">${ic('tat')}Đã tắt thông báo</span>` : ''}</span></div>${nutXong(c)}${c.type === 0 && acc(c.acc).goi ? nut('goidien', 'goi', 'Gọi thoại', c.id) : ''}${c.moi && !c.rac ? nut('mailrac', 'xoa', 'Xoá thư', c.id) : ''}${nut('timtrong', 'tim', 'Tìm trong cuộc trò chuyện')}${nut('htmenu', 'cham', 'Thao tác với cuộc trò chuyện')}${nut('cot', 'cot', 'Thông tin cuộc trò chuyện')}</header>`;
export const veDau = () => { const e = S.c && $('.dh'), d = S.c && $('#draft'); if (e) e.outerHTML = dau(S.c); if (d && d.placeholder !== moiSoan(S.c)) { d.placeholder = moiSoan(S.c); cao(); } };
const moiSoan = c => (c.kb?.goi ? c.kb.goi : c.type !== 2 ? `Nhập tin nhắn tới ${c.name}` : S.nhan?.toi?.length ? `Trả lời ${S.nhan.toi.map(v => v.ten || (v.dc.length > 32 ? S.tin.findLast(m => !m.self)?.who || v.dc.split('@')[1] : v.dc)).join(', ')}` : 'Viết trả lời nhanh');
/** Ảnh, phim, tiếng không mở được: hỏi máy chủ cho rõ lý do, chỉ trục trặc tạm thời thì cho thử lại */
const lyDoMat = async (e, m) => { const o = document.createElement('div'); o.className = 'lost'; o.innerHTML = `<span>Chưa mở được ${{ photo: 'ảnh', video: 'video', voice: 'tin thoại' }[m.kind] || 'tệp'} này.</span>${lienTele(m)}`; e.replaceWith(o); let lai = true; try { await layTep(`${m.r}/0`, { bao: t => { if (t) o.firstChild.textContent = t; } }); const g = m.kind === 'photo' && (e.matches('img') ? e : $('img[data-r]', e)); if (g && await docLai(g.src)) { g.src = g.getAttribute('src'); o.replaceWith(e); return; } o.firstChild.textContent = m.kind === 'photo' ? 'Trình duyệt không hiện được dạng ảnh này.' : 'Trình duyệt không phát được tệp này.'; o.insertAdjacentHTML('beforeend', `<button class="lk" data-a="tai1" data-v="${m.r}">Tải về</button>`); lai = false; } catch (x) { o.firstChild.textContent = x.message; lai = x.st !== 404; } if (lai) o.insertAdjacentHTML('beforeend', `<button class="lk" data-a="thulai" data-v="${m.r}">Thử lại</button>`); };
const lienTele = m => (m.tele ? `<a href="${esc(m.tele)}" target="_blank" rel="noopener noreferrer">Mở trong Telegram</a>` : '');
export const tep = (r, i, f) => `<div class="file fm"><button class="fm1" data-a="tep" data-v="${r}/${i}">${hinhTep(f.name)}<span>${esc(f.name)}${f.size || f.phu || chuaCo(f.st) ? `<small>${[mb(f.size), f.phu, chuaCo(f.st, f.size, f.thu)].filter(Boolean).join('. ')}</small>` : ''}</span></button>${f.thu && coChuyen() ? nut('chuyentiep', 'chuyen', 'Chuyển tiếp', `${r}/${i}`) : ''}${nutTep(`${r}/${i}`, f.name, '', f.that)}</div>`;
const toi = () => acc(S.c.acc).who;
/** Tên có thể được nhắc trong nhóm đang mở: mình, @All và những người có tin đang hiện. Tên dài xét trước để "@Bình Kho" không bị cắt thành "@Bình". */
let nhacCu = null; const nhacAi = ten => { if (nhacCu?.t === S.tin && nhacCu.n === S.tin.length && nhacCu.ten === ten) return nhacCu.L; const M = new Map(); for (const m of S.tin) if (!m.self && m.u && m.who?.length > 1) M.set(`@${m.who}`, m.u); if (!S.c.ms) M.set('@All', ''); if (ten) M.set(`@${ten}`, ''); const L = [...M].sort((a, b) => b[0].length - a[0].length); nhacCu = { t: S.tin, n: S.tin.length, ten, L }; return L; };
/** Chữ của tin, chỗ nhắc tên thì theo tên mình đặt, để xem trước ở nơi không tô được */
const chuTag = m => [...(S.c.tg ? [] : m.x?.tag || [])].filter(t => t[3]).sort((a, b) => b[0] - a[0]).reduce((s, [p, n, , ten]) => `${s.slice(0, p)}@${ten}${s.slice(p + n)}`, m.text || '');
/** Chữ của tin, tô chỗ nhắc tên. Máy chủ cho sẵn vị trí, mã người và tên mình đặt cho họ (x.tag: [chỗ, độ dài, mã, tên mình đặt]), không có thì dò theo tên */
const chu = m => {
  const t = m.text, ten = toi(), tg = !!S.c.tg; let V = (m.x.tag || []).filter(([p, n, u]) => (t[p] === '@' || (tg && u)) && p + n <= t.length);
  // Telegram: @tên là tên thật của một tài khoản nên bấm vào là mở đúng người, bot hay nhóm đó. Link giấu dưới chữ, lệnh của bot, chữ bấm để chép cũng tính ở đây.
  if (tg) { V = V.map(([p, n, u]) => [p, n, u, u ? '' : /^@[a-z]\w{3,31}$/i.test(t.slice(p, p + n)) ? 'ten' : '']); const trong = (p, n) => !V.some(([a, k]) => p < a + k && a < p + n); for (const [p, n, k, u] of m.x.lk || []) if (p + n <= t.length && trong(p, n)) V.push([p, n, u, k]); if (t.includes('@')) for (const x of t.matchAll(/(?<![\w@/.-])@[a-z]\w{3,31}(?![\w@-]|\.\w)/gi)) if (trong(x.index, x[0].length)) V.push([x.index, x[0].length, '', 'ten']); }
  else if (t.includes('@') && (S.c.type === 1 || S.c.ms)) {
    const co = V.length, trong = (p, n) => !V.some(([a, d]) => p < a + d && a < p + n); if (S.c.ms) for (const g of timGoi(S.c, t)) if (trong(g.vt, g.dai)) V.push([g.vt, g.dai, g.uid === META_AI ? g.uid : '', '', g.loai]);
    if (!co && S.c.type === 1) for (const [k, u] of nhacAi(ten)) for (let p = t.indexOf(k); p >= 0; p = t.indexOf(k, p + k.length)) if (trong(p, k.length) && !/^[\p{L}\p{N}]/u.test(t.slice(p + k.length)) && !trongLink(t, p)) V.push([p, k.length, u]);
  }
  // Đậm, nghiêng, màu, cỡ chữ: cắt chữ tại các mốc đổi kiểu
  const S0 = (tg || ['text', 'photo'].includes(m.kind)) && Array.isArray(m.x.st) ? m.x.st : [], L0 = s => (tg ? ganTme(link(s)) : link(s, 0, S.conv)), K = S0.filter(([p, , k]) => lopCua(k) && p < t.length), cat = (a, b, L1 = L0) => { if (!K.length) return L1(t.slice(a, b)); const M = [...new Set([a, b, ...K.flatMap(([p, n]) => [p, p + n]).filter(x => x > a && x < b)])].sort((x, y) => x - y); return M.slice(1).map((z, i) => { const c = [...new Set(K.filter(([p, n]) => p <= M[i] && p + n >= z).map(k => lopCua(k[2])))], h = L1(t.slice(M[i], z)); return c.length ? `<span class="${c.join(' ')}">${h}</span>` : h; }).join(''); };
  V.sort((a, b) => a[0] - b[0]); const ve = (a, b) => { const o = []; let i = a; for (const [p, n, u, k, gm] of V) { if (p < i || p + n > b) continue; const s = t.slice(p, p + n), goi = !tg && k ? `@${k}` : s, toi1 = s === '@All' || (S.c.wx && ['@all', '@所有人'].includes(s)) || gm === 'nhom' || s === `@${ten}` || (k === 'ten' && s.toLowerCase() === `@${S.c.tgu}`.toLowerCase()); if (tg && k) { const h = cat(p, p + n, esc); o.push(cat(i, p), k === 'a' ? linkTg(u, s).replace(/>[^<]*<\/a>$/, () => `>${h}</a>`) : k === 'c' ? `<code class="cchep" data-a="tgchep" title="Bấm để chép">${h}</code>` : `<span class="tag${toi1 ? ' toi' : ''}"${toi1 ? '' : ` data-a="${k === 'l' ? 'botlenh' : 'tgten'}" data-v="${esc(k === 'l' ? s : s.slice(1))}"`}>${h}</span>`); i = p + n; continue; } o.push(cat(i, p), `<span class="tag${toi1 ? ' toi' : ''}"${toi1 || !u && (S.c.type !== 1 || gm) ? '' : ` data-a="xemng" data-v="${esc(u || '')}" data-n="${esc(goi.slice(1))}" data-tag`}>${esc(goi)}</span>`); i = p + n; } o.push(cat(i, b)); return o.join(''); };
  const L = S0.filter(k => /^(lst|ind)_/.test(k[2])); if (!L.length) return ve(0, t.length);
  // Gạch đầu dòng, đánh số, thụt lề: mỗi dòng một khối. Các dòng thường liền nhau gộp lại như cũ.
  const o = []; let so = 0, tu = -1; const xa = b => { if (tu >= 0) o.push(ve(tu, b)); tu = -1; }; for (const [a, b] of dongCua(t)) { const k = L.filter(([p, n]) => p <= a && p + n >= Math.max(b, a + 1)).map(x => x[2]), l = k.find(x => x[0] === 'l'), r = Math.min(6, Math.round(Number(k.find(x => x[0] === 'i')?.slice(4) || 0) / 10)); if (!k.length) { so = 0; if (tu < 0) tu = a; continue; } xa(a - 1); so = l === 'lst_2' ? so + 1 : 0; o.push(`<span class="dl${r ? ` t${r}` : ''}">${l ? `<i>${l === 'lst_2' ? `${so}.` : '•'}</i>` : ''}<span>${ve(a, b)}</span></span>`); } xa(t.length); return o.join('');
};
const chiHinh = t => { const s = doiMa(t, S.conv, '🙂').trim(); return s.length <= 16 && /\p{Extended_Pictographic}/u.test(s) && /^(?:\p{Extended_Pictographic}|\p{Emoji_Modifier}|\u200d|\ufe0f|\s)+$/u.test(s); };
/** Khung trích dẫn, như Zalo: tin gốc là ảnh hay video thì có ảnh nhỏ, là tệp thì có biểu tượng và tên tệp */
const trich = m => {
  const q = m.reply; if (!q) return ''; const hinh = q.r && (q.k === 'photo' || q.k === 'video') ? `<img src="/t/${q.r}" loading="lazy" decoding="async" alt="">` : q.k === 'file' ? hinhTep(q.text, ' nho') : '';
  return `<button class="q${hinh ? ' qh' : ''}" data-a="tingoc" data-v="${m.r}">${hinh}<b>${esc(q.who || 'Trả lời')}</b><span>${q.k === 'undo' ? 'Tin đã thu hồi' : bieuH(q.text, S.conv) || NHAN[q.k] || 'Ảnh, tệp hoặc nhãn dán'}</span></button>`;
};
/** Thẻ tài khoản ngân hàng: số để chép và mã QR để quét, giống trên Zalo */
const theNH = m => { const n = m.x.nh; return `<div class="nhc"><div class="nhc1"><span class="sm dim">${n.ten ? `Ngân hàng ${esc(n.ten)}` : 'Tài khoản ngân hàng'}</span><b class="stk">${esc(n.stk)}</b>${n.chu ? `<span>${esc(n.chu)}</span>` : ''}<button class="lk" data-a="chepstk" data-v="${esc(n.stk)}">${ic('chep')}Chép số tài khoản</button></div>${n.qr ? `<button class="nhq" data-a="qrnh" data-v="${m.r}" title="Phóng to mã QR"><img src="/q/${m.r}" width="96" height="96" loading="lazy" decoding="async" alt="Mã QR chuyển khoản"></button>` : ''}</div>`; };
/** Ảnh, video, tệp có chữ kèm hoặc đang trả lời ai thì nằm chung một khung như Zalo và Telegram: trích dẫn, hình, rồi chữ. Nhìn vào là biết chữ đó đi cùng hình, còn tin nhắn riêng thì là một bong bóng khác. */
const chung = (q, hinh, ch, gio = '', k = '') => (q || ch ? `<div class="bub co${k}">${q}${hinh}${ch ? `<div class="cap">${ch}${gio}</div>` : ''}</div>` : hinh);
/** Chữ người gửi viết kèm tệp hoặc video. Zalo để tên tệp ở đúng chỗ này nên phải loại ra. */
const chuKem = m => (m.kind === 'video' || m.kind === 'voice' ? !!m.text : m.kind === 'file' && !!m.text && !(m.x.name || m.text).includes(m.text));
/** Hai ảnh liền nhau có phải gửi chung một lượt không. Không biết mã bộ (tin rất cũ) thì đoán theo giờ, và ảnh có chữ kèm luôn đứng riêng. */
const cungBo = (a, b) => (a.bo !== undefined || b.bo !== undefined ? !!a.bo && a.bo === b.bo : S.c.tg ? Math.floor(a.ts / 1000) === Math.floor(b.ts / 1000) : b.ts - a.ts < 12e4 && !a.text && !b.text);
/** Đưa các ảnh cùng cụm về nằm liền nhau, đúng thứ tự người gửi đã xếp, cụm đứng ở chỗ tấm tới trước nhất. Ảnh tới nơi hay lệch giờ, xếp theo giờ thì nhiều cụm bị đảo, có tin khác chen giữa thì một cụm vỡ đôi. */
export const xepCum = T => { const C = new Map(), o = []; for (const m of T) { const bo = m.kind === 'photo' && !m.del && m.bo, c = bo && C.get(bo); if (c && motNg(m, c[0]) && m.ts - c[0].ts < 6e5 && day0(m.ts) === day0(c[0].ts)) { c.push(m); continue; } const l = [m]; o.push(l); if (bo) C.set(bo, l); } return o.flatMap(l => (l.length > 1 && l.every(m => m.bt !== undefined) ? l.sort((a, b) => a.bt - b.bt) : l)); };
/** Số Việt Nam Zalo ghi dạng 84903… thì viết lại 0903… */
export const so0 = s => String(s || '').replace(/^\+?84(?=\d{9}$)/, '0');
/** Danh thiếp: bấm vào tên hay ảnh thì mở trang của người đó, hai nút dưới để nhắn tin và kết bạn ngay */
const danhThiep = m => {
  const d = m.dth || {}, a = acc(S.c.acc), sdt = so0(m.x.phone), z = a.kind === 'zalo', mo = m.x.uid || (z && m.x.phone), ten = m.text || 'Chưa rõ tên', nut1 = (k, chu) => `<button class="b" data-a="thiep" data-v="${m.r} ${k}">${chu}</button>`;
  return `<div class="dth"><button class="dth1" data-a="thiep" data-v="${m.r} xem" aria-label="Danh thiếp của ${esc(ten)}, xem thông tin">${av({ name: ten, anh: d.anh })}<span><small>Danh thiếp</small><b>${esc(ten)}</b>${sdt ? `<small class="dths">${esc(sdt)}</small>` : ''}</span></button>${mo && !d.me ? `<div class="dth2">${nut1('nhan', 'Nhắn tin')}${z && ST.set.gui && a.gui && !d.ban ? nut1('ban', 'Kết bạn') : ''}</div>` : ''}</div>`;
};
/** Nội dung một tin. gio: chữ giờ đặt được vào trong bong bóng */
const than = (m, gio = '') => {
  const x = m.x, q = trich(m), B = (h, k = '') => `<div class="bub${k}${m.del ? ' gone' : ''}">${q}${h}${gio}</div>`, Q = q ? `<div class="bub qle">${q}</div>` : '';
  switch (m.kind) {
    case 'file': return chung(q, tep(m.r, 0, { name: x.name || m.text || 'Tệp', size: x.size, st: m.tep?.[0]?.st, that: m.tep?.[0]?.name }), chuKem(m) && chu(m), gio, ' tf');
    case 'video': return chung(q, S.phat?.has(m.r) ? `<video controls preload="metadata" src="/f/${m.r}" data-r="${m.r}"></video>` : `<button class="vid" data-a="phatv" data-v="${m.r}" aria-label="Phát video"><img src="/t/${m.r}${x.pid ? `?${x.pid}` : ''}" loading="lazy" decoding="async" alt=""><span class="nph">${ic('phat')}</span><small hidden></small></button>`, m.text && chu(m), gio);
    case 'voice': return `<div class="bub thoai">${q}<div class="row">${mayPhat(`/f/${m.r}`, { r: m.r, dur: x.dur })}${nutToc()}</div>${m.text ? `<p>${chu(m)}</p>` : ''}${m.chu ? `<p>${esc(m.chu)}</p>` : S.cam?.has(m.r) ? '<p class="sm dim">Không nghe ra lời nói.</p>' : ST.soi?.coTieng ? `<button class="lk" data-a="thoaichu" data-v="${m.r}"${S.nghe?.has(m.r) ? ' disabled' : ''}>${S.nghe?.has(m.r) ? 'Đang nghe, thường mất chừng một phút' : 'Chuyển thành chữ'}</button>` : ''}${gio}</div>`;
    case 'link': return B(`${x.hinh && /^https?:/.test(x.url || '') ? `<a class="lkh" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer"><img src="/t/${m.r}" loading="lazy" decoding="async" alt=""></a>` : ''}${link(m.text)}${x.mota ? `\n<span class="sm dim">${esc(x.mota)}</span>` : ''}${x.url && !m.text.includes(x.url) ? `\n${link(x.url)}` : ''}`);
    case 'call': return veGoi(m, gio);
    case 'loc': return B(`Vị trí: ${esc(m.text)}${x.url ? `<br><a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">Mở bản đồ</a>` : ''}`);
    case 'card': return B(danhThiep(m));
    case 'poll': return B(x.viec === 'vote' ? `<span class="dim">Đã chọn trong bình chọn</span> ${esc(m.text)}` : `<span class="sm dim">${x.viec === 'close' ? 'Bình chọn đã đóng' : 'Bình chọn'}</span>\n<b>${esc(m.text)}</b>${x.pid && S.c.qr ? `<button class="b w" data-a="xempoll" data-v="${Number(x.pid)}">Xem và chọn</button>` : ''}`);
    case 'note': return B(`<span class="sm dim">Nhắc hẹn trên Zalo</span>\n<b>${esc(m.text)}</b>`);
    case 'sticker': { const h = danTin(m); return h ? `${Q}${h}` : m.text ? `${Q}<div class="to">${esc(m.text)}</div>` : B('<span class="dim">Nhãn dán</span>'); }
    case 'mail': return than1(m, { nhieu: S.tin.length > 1, gui: duocGui() });
    case 'other': return x.nh ? B(theNH(m)) : x.the === 'nh' ? B(`<b>Tài khoản ngân hàng</b>\n<span class="sm dim">${x.mat ? 'Zalo đã xoá nội dung thẻ này trên máy chủ, app không lấy lại được. Mở Zalo trên điện thoại để xem.' : 'Đang lấy số tài khoản từ Zalo'}</span>`) : m.text ? B(chu(m)) : B(`<span class="dim">${NEN()} gửi tin này mà không kèm nội dung nào để hiện</span>`);
    default: return m.reply || !chiHinh(m.text) ? B(chu(m)) : `<div class="to">${link(m.text, 0, S.conv)}</div>`;
  }
};
/** Bản dịch nằm ngay dưới tin */
const duoi = m => { const d = S.dich.get(m.r); return !d ? '' : `<div class="bub dc"><span class="sm dim">${d.dang ? 'Đang dịch' : `Dịch sang ${TIENG[d.sang].toLowerCase()}`}</span>${d.dang ? '' : `${link(d.d, 0, S.conv)}<button class="lk" data-a="andich" data-v="${m.r}">Ẩn bản dịch</button>`}</div>`; };
/** Kích thước đã thu cho vừa khung 420 × 400, để giữ chỗ trước khi ảnh tải xong */
const khung = (w, h) => { w = Number(w); h = Number(h); if (!(w > 0 && h > 0)) return ''; const k = Math.min(1, 420 / w, 400 / h); return ` width="${Math.round(w * k)}" height="${Math.round(h * k)}"`; };
/** Những tin mang tệp: trên điện thoại có sẵn nút chuyển tiếp ở cạnh, như Zalo. Máy tính thì nút nằm trong thanh hiện ra khi rê chuột. */
const COTEP = new Set(['photo', 'file', 'video', 'voice']);
const TRONG = new Set(['other', 'call', 'text', 'link', 'loc', 'card', 'poll', 'note', 'voice']);
/** Dưới một bài trong kênh: ai ký tên, bao nhiêu lượt xem, số bình luận. Bình luận nằm trong một nhóm khác nên mở bằng Telegram. */
const kyXem = m => `${m.x.ky ? `<span class="kyt">${esc(m.x.ky)}</span>` : ''}${m.x.xm ? `<span class="xm" title="${so(m.x.xm)} lượt xem">${ic('mat')}${gon(m.x.xm)}</span>` : ''}`;
const binhLuan = g => { const m = g.find(x => x.x.bl !== undefined && x.lt); return m ? `<a class="lk" href="${esc(m.lt)}" target="_blank" rel="noopener noreferrer" title="Mở phần bình luận trong Telegram">${m.x.bl ? `${so(m.x.bl)} bình luận` : 'Bình luận'}</a>` : ''; };
const motNg = (a, b) => a.self === b.self && (a.u && b.u ? a.u === b.u : a.who === b.who), khac = (a, b) => !motNg(a, b) || b.ts - a.ts > 3e5;
/** Dòng nhỏ dưới tin cuối của mình. Trong nhóm thì hiện tên hay ảnh người đã xem là do Cài đặt, bấm vào thì ra đủ danh sách. */
const daToi = () => {
  const d = S.den; if (!d) return ''; if (S.c.type !== 1) return d.xem ? 'Đã xem' : d.nhan ? 'Đã nhận' : 'Đã gửi'; if (!d.xem) return 'Đã gửi';
  const chu = d.ai.length === d.xem ? `${d.ai.join(', ')} đã xem` : `${d.xem} người đã xem`, A = ST.set.daxem === 'anh' ? d.ng.filter(x => x.ten).slice(0, 8) : [], du = d.xem - A.length;
  return `<button type="button" class="dxem" data-a="aixem" title="${esc(chu)}" aria-label="${esc(chu)}. Xem danh sách">${A.length ? `${A.map(x => av({ name: x.ten, anh: x.anh || '' }, ' xs')).join('')}${du > 0 ? `<span>+${du}</span>` : ''}` : esc(chu)}</button>`;
};
export const NGAY = t => back(t) === 0 ? 'Hôm nay' : back(t) === 1 ? 'Hôm qua' : `${THU[new Date(t).getDay()]}, ${dmy(t)}`;
/** Dòng thông báo của hệ thống, nằm giữa khung chat để khỏi lẫn với lời người khác. Hình nhỏ ở đầu theo việc được báo. */
export const laBao = m => !!m.x.ht && !m.x.the && (m.kind === 'other' || m.kind === 'note');
const HBAO = [[/(^|\s)(ghim|pinned|unpinned)(\s|$)/i, 'ghim'], [/bình chọn/i, 'bang'], [/kết bạn|friend/i, 'ketban'], [/⏰|nhắc hẹn|sinh nhật|reminder|birthday/i, 'gio'], [/tên nhóm|đổi tên/i, 'but'], [/ảnh (nhóm|đại diện|bìa)|hình nền/i, 'anh'], [/nhóm|thành viên|group/i, 'nguoi']];
const dongBao = m => { const t = m.text.replace(/^⏰\s*/, ''), h = HBAO.find(([r]) => r.test(m.text.slice(0, 160)))?.[1] || 'baoht', s = `${ic(h)}<span>${bieuH(t, S.conv)}</span>`; return m.x.pid && S.c.qr ? `<button type="button" data-a="xempoll" data-v="${Number(m.x.pid)}" title="${esc(tmf(m.ts))}. Bấm để xem bình chọn">${s}</button>` : `<span title="${esc(tmf(m.ts))}">${s}</span>`; };
const muc = () => {
  const o = [], T = xepCum(S.tin.filter(m => !m.x.an)), mail = S.c.type === 2; let d = 0, truoc = null, iv = T.findIndex(m => m.r === S.vach); while (iv > 0 && T[iv].bo && T[iv - 1].bo === T[iv].bo && motNg(T[iv - 1], T[iv])) iv--; const vach = T[iv]?.r; // vạch "Tin chưa đọc" đứng trước cả cụm, không cắt đôi cụm
  for (let i = 0; i < T.length;) {
    const m = T[i], g = [m]; if (mail) { i++; const mo = T.length < 2 || S.moT.has(m.r); o.push({ k: `m${m.r}`, r: m.r, cls: `t thu${m.self ? ' me' : ''}${mo ? '' : ' gon'}${m.r === S.nhay ? ' hit' : ''}`, a: than(m, ''), b: mo ? `${(m.x.files || []).length ? `<div class="tepth">${m.x.files.map((f, i) => tep(m.r, i, { ...f, thu: true, st: m.tep?.find(z => z.i === i)?.st, that: m.tep?.find(z => z.i === i)?.name })).join('')}</div>` : ''}${duoi(m)}${m.sao || m.nv ? `<span class="gio dd">${m.sao ? `${ic('dau')}Đã đánh dấu` : ''}${m.nv ? `${ic('gio')}Có nhắc việc` : ''}</span>` : ''}` : '' }); continue; }
    if (day0(m.ts) !== d) { d = day0(m.ts); o.push({ k: `d${d}`, cls: 'day', a: `<button data-a="denngay" data-v="${d}" title="Đi tới ngày khác">${NGAY(m.ts)}</button>` }); truoc = null; } if (m.r === vach) { o.push({ k: 'vach', cls: 'vach', a: 'Tin chưa đọc' }); truoc = null; }
    if (m.x.ht && (m.kind === 'other' || m.kind === 'note')) { i++; o.push({ k: `m${m.r}`, r: m.r, cls: `hth${m.r === S.nhay ? ' hit' : ''}`, a: dongBao(m) }); truoc = null; continue; } // Zalo báo ai vào nhóm, ai ghim tin: không phải lời người nào nói
    if (m.kind === 'photo' && !m.del) for (let k; (k = T[i + g.length])?.kind === 'photo' && !k.del && (!k.reply || k.reply.g === m.reply?.g) && motNg(k, m) && cungBo(g.at(-1), k) && k.r !== vach && day0(k.ts) === d;) g.push(k);
    if (new Set(g.map(x => x.text).filter(Boolean)).size > 1) g.length = 1; // mỗi ảnh một câu riêng thì để riêng từng ảnh
    i += g.length; const cuoi = g.at(-1), sau = T[i], mo = !truoc || khac(truoc, m), het = !!S.c.kenh || !sau || khac(cuoi, sau) || day0(sau.ts) !== d || sau.r === vach, ai = m.who || (nhieuNg(S.c) ? 'Chưa rõ tên' : S.c.name), gio = `<small class="gio" title="${esc(tmf(cuoi.ts))}">${S.c.kenh ? kyXem(cuoi) : ''}${hm(cuoi.ts)}</small>`, anh = m.kind === 'photo', ch = anh ? g.find(x => x.text) : null, trongBong = !!ch || chuKem(m) || (TRONG.has(m.kind) && !(m.kind === 'text' && !m.reply && chiHinh(m.text)));
    const noi = anh ? chung(trich(m), `<div class="pics n${Math.min(3, g.length)}">${g.map(x => `<button data-a="pic" data-v="${x.r}" aria-label="Mở ảnh"><img loading="lazy" decoding="async" src="/v/${x.r}${x.x.pid ? `?${x.x.pid}` : ''}" data-r="${x.r}"${khung(x.x.w, x.x.h)} alt="Ảnh gửi lúc ${hm(x.ts)}">${x.x.goc ? '<span class="agoc" title="Ảnh gốc, giữ nguyên chất lượng">Gốc</span>' : ''}</button>`).join('')}</div>`, ch && chu(ch), het ? gio : '') : than(m, het && trongBong ? gio : '');
    const co = g.some(x => x.sao || x.nv) ? `<span class="gio dd">${g.some(x => x.sao) ? `${ic('dau')}Đã đánh dấu` : ''}${g.some(x => x.nv) ? `${ic('gio')}Có nhắc việc` : ''}</span>` : '', dc = g.map(duoi).join('');
    const dd = m.self && !S.c.kenh && !T.slice(i).some(x => !laBao(x)) && !cuoi.x.hong && !S.cho.some(x => x.st !== 'hen') && !S.conMoi ? daToi() : '';
    o.push({
      k: `m${Math.min(...g.map(x => x.r))}`, r: g.map(x => x.r).join(' '), cls: `t${m.self ? ' me' : ''}${mo ? ' mo' : ''}${g.some(x => x.r === S.nhay) ? ' hit' : ''}`,
      a: `${m.self ? '' : `<span class="cot">${!mo ? '' : S.c.kenh ? dauAv(S.c) : avNg({ name: ai, anh: m.anh || (S.c.type ? '' : S.c.anh) }, m.u || uidR(S.c), m.who || (S.c.type ? '' : S.c.name))}</span>`}<div class="n">${mo && !m.self && nhieuNg(S.c) ? `<span class="ten" data-a="xemng" data-v="${esc(m.u || '')}" data-n="${esc(m.who || '')}">${esc(ai)}</span>` : ''}${m.x.ct ? `<span class="ctu sm dim">${ic('chuyen')}${m.x.ct === '1' ? 'Tin chuyển tiếp' : `Chuyển tiếp từ ${esc(m.x.ct)}`}</span>` : ''}<div class="hang">${noi}${COTEP.has(m.kind) && chuyenDuoc(m) ? nut('chuyentiep', 'chuyen', g.length > 1 ? `Chuyển tiếp cả ${g.length} ảnh` : 'Chuyển tiếp', g.map(x => x.r).join(' '), ' cts') : ''}</div>${g.map(nutBan).join('')}${dc}</div>`,
      b: `${chipCx(g)}${co}${cuoi.x.sua && !m.del ? '<span class="gio">Đã sửa</span>' : ''}${g.some(x => x.x.hong) ? '<span class="gio warn">Bot báo chưa gửi được, xem lại trong Telegram</span>' : ''}${m.x.khan ? `<span class="gio warn">${m.x.khan === 2 ? 'Khẩn' : 'Quan trọng'}</span>` : ''}${m.del ? `<span class="gio">${m.self ? 'Bạn' : 'Người gửi'} đã thu hồi tin này</span>` : ''}${het && !trongBong ? gio : ''}${S.c.kenh ? binhLuan(g) : ''}${dd ? `<span class="gio toi">${dd}</span>` : ''}`,
    }); truoc = cuoi;
  }
  for (const g of [...S.cho, ...DOI.filter(d => d.conv === S.conv)]) {
    const x = g.x || {}, F = x.tep || [], anh = F.filter(f => f.anh), khacF = F.filter(f => !f.anh);
    const con = g.het ? Math.max(0, Math.ceil((g.het - Date.now()) / 1000)) : 0, tr = x.trichChu ? `<div class="q"><span>${esc(x.trichChu)}</span></div>` : '', k1 = bieuKieu(g.text, x.st), P = g.text ? chia(k1.text, k1.st, x.tag, mucGui()) : [], cc = g.text ? chu({ kind: 'text', text: k1.text, x: { st: k1.st } }) : '', bong = P.length > 1 ? P.map((p, i) => `<div class="bub">${i ? '' : tr}${chu({ kind: 'text', text: p.text, x: { st: p.st } })}</div>`).join('') : cc || tr ? `<div class="bub">${tr}${cc}</div>` : '';
    // Chữ có đi chung với ảnh hay tệp không: Telegram và Messenger luôn có, Zalo chỉ khi gửi đúng một ảnh, WeChat thì không bao giờ. Khung chờ phải giống hệt cái người nhận sẽ thấy.
    const gop = F.length > 0 && !x.thoai && P.length < 2 && (S.c.ms || (S.c.tg ? g.text.length <= 1000 : S.c.type !== 2 && !S.c.wx && anh.length === 1 && !khacF.length && !tr)), hA = anh.length ? `<div class="pics n${Math.min(3, anh.length)}">${anh.map(f => `<span><img src="${esc(f.xem || `/u/${f.id}`)}"${khung(f.w, f.h)} alt="${esc(f.name)}"></span>`).join('')}</div>` : '', hF = khacF.map(f => `<div class="file">${x.thoai ? ic('mic') : hinhTep(f.name)}<span>${x.thoai ? 'Tin thoại' : esc(f.name)}<small>${mb(f.size)}</small></span></div>`);
    o.push({
      k: `g${g.id}`, cls: `t me cho${['loi', 'hong'].includes(g.st) ? ' hong' : g.st === 'hen' ? ' hg' : ''}`,
      a: `<div class="n"><div class="hang">${x.dan ? danCho(x.dan) : ''}${x.gif ? `<div class="pics n1"><span><img src="/g/${esc(x.gif.id)}"${khung(x.gif.w, x.gif.h)} alt="Ảnh động"></span></div>` : ''}${x.the ? `<div class="bub">Danh thiếp: ${esc(x.theTen || '')}</div>` : ''}${gop ? (hA ? chung(tr, hA, cc) : chung(tr, hF.shift(), cc, '', ' tf')) : `${bong}${hA}`}${hF.join('')}</div></div>`,
      b: g.st === 'loi' ? `<span class="warn sm">Chưa gửi được: ${esc(g.err || 'lỗi không rõ')}</span><button class="lk" data-a="guilai" data-v="${g.id}">Gửi lại</button>${x.trichChu ? `<button class="lk" data-a="guilai" data-v="${g.id} khong">Gửi không trích dẫn</button>` : ''}<button class="lk" data-a="guibo" data-v="${g.id}">Bỏ</button>` : g.st === 'cho' && con ? `<span class="gio">Gửi sau ${con} giây</span><button class="lk" data-a="guihuy" data-v="${g.id}">Huỷ</button>` : g.st === 'hen' ? `<span class="gio dd">${ic('gio')}Tự gửi lúc ${hen(g.at)}</span><button class="lk" data-a="hendoi" data-v="${g.id} ${g.at}">Đổi giờ</button><button class="lk" data-a="hengui" data-v="${g.id}">Gửi ngay</button><button class="lk" data-a="guihuy" data-v="${g.id}">Huỷ</button>` : g.st === 'len' ? `<span class="gio tien">${tienLen(g)}</span><button class="lk" data-a="doihuy" data-v="${g.id}">Huỷ</button>` : g.st === 'hong' ? `<span class="warn sm">Chưa gửi được: ${esc(g.err || 'lỗi không rõ')}</span><button class="lk" data-a="doilai" data-v="${g.id}">Thử lại</button><button class="lk" data-a="doihuy" data-v="${g.id}">Bỏ</button>` : g.tien?.[2] ? `<span class="gio">Đang gửi${g.tien[0] < g.tien[1] ? ` phần ${g.tien[0] + 1} trên ${g.tien[1]}` : ''}</span>${g.tien[0] < g.tien[1] - 1 ? `<button class="lk" data-a="guihuy" data-v="${g.id}">Dừng</button>` : ''}` : g.tien?.[1] ? `<span class="gio tien">${g.tien[0] >= g.tien[1] ? `${NEN()} đang ghép tệp` : `Đang gửi lên ${NEN()} ${Math.floor(g.tien[0] / g.tien[1] * 100)}%, ${mb(g.tien[0]) || '0 MB'} trên ${mb(g.tien[1])}`}<progress max="${g.tien[1]}" value="${g.tien[0]}"></progress></span>${g.tien[0] < g.tien[1] ? `<button class="lk" data-a="guihuy" data-v="${g.id}">Huỷ</button>` : ''}` : '<span class="gio">Đang gửi</span>',
    });
  }
  return o;
};
/** Đang nghe dở mà dòng đó vẽ lại, ví dụ chữ của cuộc gọi vừa xong, thì giữ nguyên máy phát */
const giuTieng = (o, n) => { const m = [...o.querySelectorAll('audio')].find(a => a.getAttribute('src') === n.getAttribute('src')); if (!m) return; const chay = !n.paused; m.replaceWith(n); if (chay && n.paused) n.play().catch(() => {}); vePhat(n); };
/** Chỉ đụng vào những tin có đổi, để ảnh và video đang xem không bị nạp lại */
const va = (ul, L) => {
  const giu = new Set(L.map(x => x.k)), cu = new Map(); for (const e of [...ul.children]) giu.has(e.dataset.k) ? cu.set(e.dataset.k, e) : e.remove(); let p = ul.firstElementChild;
  for (const x of L) {
    let e = cu.get(x.k); const hai = x.b !== undefined; if (!e) { e = document.createElement('li'); e.dataset.k = x.k; if (hai) e.innerHTML = '<div class="k"></div><div class="cn"></div>'; }
    if (e.className !== x.cls) e.className = x.cls; if (x.r && e.dataset.r !== x.r) e.dataset.r = x.r;
    if (e.va !== x.a) { const o = hai ? e.firstElementChild : e, n = [...o.querySelectorAll('audio')].find(a => !a.paused || a.currentTime > 0); o.innerHTML = x.a; e.va = x.a; if (n) giuTieng(o, n); } if (hai && e.vb !== x.b) { e.lastElementChild.innerHTML = x.b; e.vb = x.b; }
    if (p === e) p = p.nextElementSibling; else ul.insertBefore(e, p);
  }
};
const trongTin = () => { const a = acc(S.c.acc), g = S.c.type === 1; if (S.c.kenh) return `<p>${S.c.cuHon ? 'Đang lấy bài gần đây của kênh.' : 'Kênh này chưa có bài nào.'}</p>`; if (S.c.bot && !S.c.cuHon) return gioiThieu(S.c); return `<p>${g ? S.c.cuHon ? 'Đang lấy tin gần đây của nhóm.' : `${NEN()} không trả về tin nào của nhóm này.` : (S.c.tg || S.c.ms || S.c.wx) && S.c.cuHon ? 'Đang lấy tin gần đây.' : 'App chưa có tin nào với người này.'}</p>${chuaCu(a) && !(g && S.c.cuHon) ? `<p class="sm dim">Tin cũ nằm trong điện thoại, lấy một lần là về hết các cuộc trò chuyện.</p><button class="b" data-a="laycu" data-v="${a.id}">Lấy tin cũ</button>` : ''}`; };
export const veDS = () => { const u = $('.ms'); if (!u) return; va(u, S.tin.length || S.cho.length || DOI.some(d => d.conv === S.conv) ? muc() : [{ k: 'trong', cls: 'trong', a: trongTin() }]); $('#detail [data-a=cu]').hidden = !S.tin.length || (S.het && !S.c.cuHon); veXuong(); henCho(); veLaiChon(); tuDich(); if (S.c.type === 2) ganKhung(); };
let demCho = 0; const henCho = () => { clearTimeout(demCho); if (S.cho.some(g => g.st === 'cho' && g.het > Date.now())) demCho = setTimeout(veDS, 1000); };
/** Tự dịch tin nước ngoài: chỉ chạy khi trình duyệt có sẵn máy dịch, nên không tốn lượt trợ lý */
export const tuDichDuoc = 'Translator' in self, tuDichO = id => (localStorage['mm.tudich'] || '').split(' ').includes(id);
let dangTu = false; const tuDich = () => { if (dangTu || !tuDichDuoc || !tuDichO(S.conv)) return; const d = dich1(), L = S.tin.slice(-40).filter(m => !m.self && !m.del && m.text && ['text', 'photo', 'mail', 'link'].includes(m.kind) && !S.dich.has(m.r) && !S.boDich?.has(m.r) && ![d, ''].includes(tiengGi(m.text))); if (!L.length) return; dangTu = true; dichTin(L.map(m => m.r), d, true).catch(() => { for (const m of L) (S.boDich ??= new Set()).add(m.r); }).finally(() => { dangTu = false; }); };
export const chuCua = m => (m.kind === 'call' && m.chu ? `${m.text}\n${m.chu}` : m.kind === 'card' && m.x.phone ? `${m.text}\n${so0(m.x.phone)}` : m.text || m.chu || '');
const dichTin = async (rs, sang, chiMay = false) => { const id = S.conv, L = rs.map(tinCo).filter(m => m && chuCua(m)); if (!L.length) return toast('Tin này không có chữ để dịch.'); const T = L.map(m => bieu(chuCua(m), id)), s = sang || sangGi(T); for (const m of L) S.dich.set(m.r, { dang: true }); veDS(); try { const d = await dich(T, { sang: s, conv: id, chiMay }); L.forEach((m, i) => (d[i] === T[i] ? S.dich.delete(m.r) : S.dich.set(m.r, { d: d[i], sang: s }))); if (!sang && L.every((m, i) => d[i] === T[i])) toast('Tin này đã đúng tiếng cần dịch.'); } catch (e) { for (const m of L) S.dich.delete(m.r); throw e; } finally { if (S.conv === id) veDS(); } };
const nhanCho = l => (l || []).map(g => ({ ...g, het: g.st === 'cho' ? Date.now() + g.con : 0 }));

/* ---------- mở và cập nhật ---------- */
const C = () => $('#cuon');
export const detail = async giu => {
  const s = ++dSeq, id = S.conv; if (giu && dConv === id && S.tin.length && !S.nhay) return themMoi();
  // Cuộc trò chuyện đang ẩn mà chưa gõ mã, hoặc không còn nữa, thì về danh sách
  const d = await api(`conv?id=${encodeURIComponent(id)}${S.nhay ? `&quanh=${S.nhay}` : ''}`).catch(e => { if ([403, 404].includes(e.st) && S.conv === id) { S.tuMo = null; S.conv = null; H.go('hopthu'); } throw e; }); if (s !== dSeq || !$('#detail')) return; const doiNoi = dConv !== id; if (doiNoi) { S.dich.clear(); thoiChon(); boGhi(); anMau(); anGoiDan(); } dConv = id; anMenu(); if (d.nhap && !nhap[id]) nhap[id] = { ...MOI(), chu: d.nhap.chu || '', st: d.nhap.st || [], trich: d.nhap.trich || null, tag: d.nhap.tag || [] }; S.go = null; S.duoi = 0; S.c = d.conv; S.tin = d.tin; S.cho = nhanCho(d.cho); S.den = d.den; S.nhan = d.nhan; S.het = d.tin.length < (S.nhay ? 5 : 60); S.conMoi = d.conMoi;
  S.vai = 0; if (nhieuNg(S.c) && (S.c.qr || S.c.tg || S.c.ms || S.c.wx)) thanhVien(id).catch(() => {}); S.vach = 0; if (d.conv.unread && !S.nhay) { let n = d.conv.unread, r = 0; for (const m of [...d.tin].reverse()) if (!m.self && !laBao(m)) { r = m.r; if (!--n) break; } if (!n && (r !== d.tin[0]?.r || S.c.type === 2)) S.vach = r; } S.moT = chonMo(S.tin, S.vach, S.nhay);
  $('#detail').innerHTML = `${dau(d.conv)}<div id="ghimb" hidden></div><div id="thieub">${baoThieu(d.conv)}</div><div class="giua"><div id="cuon" tabindex="-1"><button class="b more" data-a="cu" hidden>${d.conv.type === 2 ? 'Xem thư cũ hơn' : 'Xem tin cũ hơn'}</button>${d.conv.type === 2 ? `<h2 class="tdth">${esc(d.conv.name)}</h2>` : ''}<ul class="ms${d.conv.type === 2 ? ' mail' : ''}"></ul></div><button class="xuong" data-a="xuong" hidden></button><div id="go" role="status"></div><div class="tha" hidden>Thả vào đây để gửi</div></div>${soan(d.conv)}`; S.kBot = kieuBot(d.conv); giuDay.disconnect(); giuDay.observe($('.ms')); giuDay.observe(C()); S.day = !S.nhay && d.conv.type !== 2;
  C().addEventListener('scroll', cuon, { passive: true }); veDS(); veSoan(); xetBot(); lam(napGhim)(giu || !doiNoi); S.neo = true; neo();
  if (!S.tin.length && d.conv.cuHon) lam(async () => { try { S.c.cuHon = !(await api('cuhon', { id })).het; } catch (x) { S.c.cuHon = false; throw x; } finally { if (S.conv === id) { const n = await api(`conv?id=${encodeURIComponent(id)}`); if (S.conv === id) { S.c = n.conv; S.tin = n.tin; veDau(); veDS(); xetBot(); S.neo = true; neo(); } } } })();
  hoiTC(); document.querySelectorAll('#rows .it').forEach(b => (b.dataset.v === id ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
  if ((doiNoi || (S.nhay && !giu)) && innerWidth < 1240) S.cotMo = false; moCot(); if (!S.xem) { daDoc(); if (!S.nhay && !cham.matches) $('#draft')?.focus({ preventScroll: true }); }
  const v = S.sauMo; S.sauMo = null; if (v?.conv === id && Date.now() - v.luc < 20_000) lam(v.f)();
};
const daDoc = () => { const id = S.conv; if (!S.c?.unread || document.hidden) return; S.c.unread = 0; api('conv', { id, doc: true }).then(r => { ST.dem = r.dem; const c = S.ds.find(c => c.id === id); if (c) c.unread = 0; nav(); veRows(); }).catch(() => {}); };
/** Vạch tin chưa đọc nằm quá xa thì dừng ở vạch, không thì xuống tin mới nhất. Ảnh tải xong làm trang dài ra nên giữ chỗ cho tới khi người dùng tự cuộn. */
const neo = () => { const e = C(); if (!e || !S.neo) return; if (S.c.type === 2) { const L = [...$('.ms', e).children], i = S.nhay ? L.findIndex(x => x.classList.contains('hit')) : L.findIndex(x => x.classList.contains('thu') && !x.classList.contains('gon')); e.scrollTop = i > 0 ? e.scrollTop + L[i].getBoundingClientRect().top - e.getBoundingClientRect().top - 6 : 0; S.neoY = e.scrollTop; return; } const h = S.nhay && $('.ms .hit', e); if (h) return h.scrollIntoView({ block: 'center' }); e.scrollTop = e.scrollHeight; const v = $('.vach', e); if (v) { const a = v.getBoundingClientRect().top - e.getBoundingClientRect().top; if (a < 0) e.scrollTop += a - 48; } };
/** Đang ở cuối thì vẫn ở cuối khi ảnh tải xong hoặc ô soạn tin cao lên */
const giuDay = new ResizeObserver(() => { const e = C(); if (e && S.day && !S.nhay) e.scrollTop = e.scrollHeight; });
for (const k of ['wheel', 'touchmove', 'pointerdown', 'keydown']) document.addEventListener(k, () => { S.neo = false; }, { passive: true, capture: true });
document.addEventListener('load', e => { if (e.target.tagName === 'IMG' && e.target.closest('#cuon')) neo(); }, true);
/** Thêm tin ở trên hoặc dưới mà chỗ đang đọc đứng yên */
const giuCho = f => { const e = C(), y = e.getBoundingClientRect().top, m = [...$('.ms', e).children].find(x => x.dataset.r && x.getBoundingClientRect().bottom > y), a = m?.getBoundingClientRect().top; f(); if (m?.isConnected) e.scrollTop += m.getBoundingClientRect().top - a; };
export const cuHon = lam(async () => { if (S.dangCu) return; S.dangCu = true; S.neo = false; const id = S.conv; try { if (S.het) { if (!S.c.cuHon) return; const r = await api('cuhon', { id }); S.c.cuHon = !r.het; } const d = await api(`conv?id=${encodeURIComponent(id)}&truoc=${S.tin[0]?.r || 0}`); if (id !== S.conv || !C()) return; S.het = d.tin.length < 60; giuCho(() => { S.tin = [...d.tin, ...S.tin]; veDS(); }); } finally { S.dangCu = false; } });
/** Lấy lại vài tin cuối cùng với tin mới, nên tin đến lệch giờ hoặc vừa đổi cũng không sót */
export const themMoi = async () => {
  if (S.dangMoi) { S.lanNua = true; return; } S.dangMoi = true;
  try {
    do {
      S.lanNua = false; const id = S.conv; if (!id || dConv !== id || !C()) return; const l = S.tin.at(-6), d = await api(`conv?id=${encodeURIComponent(id)}${l ? `&sau=${l.r}` : ''}`), e = C(); if (id !== S.conv || dConv !== id || !e) return;
      const M = new Map(S.tin.map(m => [m.r, m])), moi = d.tin.filter(m => !M.has(m.r)), day = e.scrollTop + e.clientHeight > e.scrollHeight - 160; for (const m of d.tin) M.set(m.r, m); const cu = S.c; S.c = { ...d.conv, cuHon: cu.cuHon && d.conv.cuHon }; S.conMoi = d.conMoi; S.tin = [...M.values()].sort((a, b) => a.ts - b.ts || a.r - b.r); S.cho = nhanCho(d.cho); S.den = d.den; S.nhan = d.nhan;
      if (moi.some(m => m.self)) S.vach = 0; const khach = moi.filter(m => !m.self && !laBao(m)).length; if (khach) { S.go = null; veGo(); } if (S.c.type === 2) { S.neo = false; for (const m of moi) S.moT.add(m.r); S.duoi += khach; giuCho(veDS); if (moi.some(m => m.self)) toiCuoi(); } else if (day) { veDS(); if (!S.nhay || moi.length) e.scrollTop = e.scrollHeight; } else { S.duoi += khach; giuCho(veDS); }
      if (JSON.stringify([cu.name, cu.n, cu.tv, cu.tat, cu.goi, cu.last_self, cu.xong, cu.anh, !!cu.bot, cu.the, cu.theo]) !== JSON.stringify([S.c.name, S.c.n, S.c.tv, S.c.tat, S.c.goi, S.c.last_self, S.c.xong, S.c.anh, !!S.c.bot, S.c.the, S.c.theo])) veDau(); if (cu.xoa !== S.c.xoa) veGhim(); veNhan(); if (cu.gui !== S.c.gui || !!cu.roi !== !!S.c.roi) veSoanLai(); else xetBot(); if (cu.kb?.goi !== S.c.kb?.goi) veDau();
      if (moi.some(m => ['photo', 'video', 'file', 'link', 'mail'].includes(m.kind) || /https?:/.test(m.text))) napCot(); if (!S.xem) daDoc();
    } while (S.lanNua);
  } finally { S.dangMoi = false; }
};
S.neoThu = () => { neo(); veXuong(); };
const cuon = e => { const x = e.target, thu = S.c.type === 2; if (thu && S.neo && Math.abs(x.scrollTop - S.neoY) > 3) S.neo = false; S.day = !thu && x.scrollHeight - x.scrollTop - x.clientHeight < 80; if (x.scrollTop < 300 && !S.het && S.tin.length) cuHon(); else if (S.conMoi && x.scrollTop + x.clientHeight > x.scrollHeight - 300) lam(themMoi)(); veXuong(); };
const veXuong = () => { const e = C(), b = $('.xuong'); if (!b) return; const xa = e.scrollHeight - e.scrollTop - e.clientHeight; if (xa < 60 && !$('.tgoc:empty,.tgoc.dang', e)) S.duoi = 0; b.hidden = !(S.conMoi || (xa > 500 && S.c.type !== 2) || S.duoi); const t = S.duoi ? `${S.duoi} ${S.c.type === 2 ? 'thư' : 'tin'} mới` : ''; if (b.dataset.t !== t) { b.dataset.t = t; b.innerHTML = `${ic('xuong')}${t ? `<span>${t}</span>` : ''}`; b.setAttribute('aria-label', t || 'Xuống tin mới nhất'); } };
/** Thư mới về dưới cùng thì cuộn tới đầu thư đó, không xuống cuối thư */
const toiCuoi = () => $('.ms', C()).lastElementChild?.scrollIntoView({ block: 'start', behavior: 'smooth' });
/** Viên nhỏ "… đang soạn tin" nổi trên chỗ trống dưới tin cuối, hiện hay tắt đều không đẩy tin nhắn. S.go: tên người đang gõ và hẹn giờ tắt của từng người. */
const veGo = () => { const e = $('#go'); if (!e) return; const L = [...(S.go?.keys() || [])], t = L.length > 2 ? `${L[0]} và ${L.length - 1} người khác` : L.join(', '), m = t ? `<b>${esc(t)}</b><span>đang soạn tin</span><i aria-hidden="true"></i><i aria-hidden="true"></i><i aria-hidden="true"></i>` : ''; if (e.dataset.t !== t) { e.dataset.t = t; e.innerHTML = m; } };
/** Sự kiện từ máy chủ cho cuộc trò chuyện đang mở */
export const SK = {
  ghimtin: d => { if (d.conv === S.conv) lam(napGhim)(true); bangLai(); },
  sua: lam(async d => { if (d.conv !== S.conv || !S.tin.some(m => m.r === d.r)) return; const j = await api(`tin?id=${encodeURIComponent(d.conv)}&r=${d.r}`); if (d.conv !== S.conv || (!j.tin[0] && !S.c.tg && !S.c.ms && !S.c.wx && !S.tin.find(m => m.r === d.r).x?.kin)) return; S.tin = S.tin.map(m => (m.r === d.r ? j.tin[0] : m)).filter(Boolean).sort((a, b) => a.ts - b.ts || a.r - b.r); const e = C(), day = e.scrollTop + e.clientHeight > e.scrollHeight - 60; veDS(); if (day) e.scrollTop = e.scrollHeight; }),
  bot: d => { if (d.conv === S.conv) lam(themMoi)(); },
  den: d => { if (d.conv === S.conv) { S.den = d.den; veDS(); } },
  go: d => { if (d.conv !== S.conv) return; const k = d.ai || 'Có người', M = S.go ||= new Map(); clearTimeout(M.get(k)); M.set(k, setTimeout(() => { M.delete(k); veGo(); }, 6000)); veGo(); },
  gui: d => { if (d.st === 'tien') { const g = d.conv === S.conv && S.cho.find(g => g.id === d.id); if (g) { g.st = 'dang'; g.tien = [d.n, d.tong, d.phan]; veDS(); } return; } const da = thuGui(d); if (d.conv === S.conv) lam(themMoi)(); else if (d.st === 'loi' && !da) toast(`Chưa gửi được: ${d.loi}`, null, 9000); },
};

/* ---------- thanh soạn tin ---------- */
const soan = c => {
  if (c.roi) return `<footer class="soan xem"><span class="grow sm dim">${chuRoi(c)}${c.roi.ts && c.roi.ly !== 'khong' ? ` ${tmf(c.roi.ts)}` : ''}, chỉ còn xem lại tin cũ.</span>${dieuKhien(c) && ST.set.gui ? `<button class="b" data-a="htxoa" data-v="${esc(c.id)}">Xoá hội thoại</button>` : ''}</footer>`;
  if (c.kenh === 1) return `<footer class="soan xem"><span class="grow sm dim">Kênh này chỉ quản trị viên đăng bài.</span>${ST.set.gui ? '' : '<button class="b" data-a="batgui">Bật gửi tin</button>'}<button class="b" data-a="tatbao" data-v="${esc(c.id)}">${ic(c.tat ? 'chuong' : 'tat')}${c.tat ? 'Bật thông báo' : 'Tắt thông báo'}</button></footer>`;
  if (!c.gui) return `<footer class="soan xem"><span class="grow sm dim">${esc(acc(c.acc).name)} lấy tin qua bot, bot chưa mở cổng cho app nên ở đây chỉ xem.</span>${c.tele ? `<a class="b" href="${esc(c.tele)}" target="_blank" rel="noopener noreferrer">Trả lời trong Telegram</a>` : ''}</footer>`;
  if (!ST.set.gui) return '<footer class="soan xem"><span class="grow sm dim">Đang tắt gửi tin từ app.</span><button class="b p" data-a="batgui">Bật gửi tin</button></footer>';
  const cb = chanBot(c); if (cb) return cb;
  const z = c.type !== 2, zl = z && !c.tg && !c.ms && !c.wx; return `<footer class="soan${z ? '' : ' soanth'}">${z ? '<div id="dangoi" hidden></div>' : '<div id="thnut"></div>'}<div class="thanh">${z ? nut('bangdan', 'dan', 'Nhãn dán') : ''}${z ? nut('chonanh', 'anh', 'Gửi ảnh') : ''}${nut('chontep', 'kep', 'Gửi tệp')}${coChup ? nut('chupmh', 'chup', 'Chụp màn hình, vẽ rồi gửi') : ''}${nut('banghinh', 'cuoi', 'Biểu cảm')}${nhieuNg(c) || (c.ms && mucGoi(c, false, '').length) ? (t => `<button type="button" class="ib" data-a="nhacten" aria-label="${t}" title="${t}"><b>@</b></button>`)(c.type === 1 ? 'Nhắc tên thành viên' : 'Hỏi Meta AI, gửi im lặng') : ''}${z && !c.ms && !c.wx ? nut('kieuchu', 'aa', c.tg ? 'Định dạng chữ: đậm, nghiêng, gạch chân' : 'Định dạng chữ: đậm, màu, cỡ chữ, gạch đầu dòng') : ''}${z && !c.ms && window.MediaRecorder ? nut('ghiam', 'mic', 'Ghi âm') : ''}${nut('themsoan', 'cong', zl ? 'Tệp từ Kho, hẹn giờ gửi, tin nhanh, danh thiếp, bình chọn' : c.wx ? 'Tệp từ Kho, hẹn giờ gửi, tin nhanh, danh thiếp' : 'Tệp từ Kho, hẹn giờ gửi, tin nhanh')}${c.tg ? '<span id="bbp"></span>' : ''}${z ? '<span id="tts" class="sm dim"></span>' : '<span id="thnh" class="grow"></span>'}</div><div id="trich"></div><div id="kem"></div>${z ? `<div id="xemkieu" hidden></div>${c.wx ? '' : thanhKieu(c)}` : ''}<div class="viet"><div id="goiten" hidden></div>${c.tg ? '<span id="bmn"></span>' : ''}<textarea id="draft" rows="1" aria-label="Soạn tin" placeholder="${esc(moiSoan(c))}"></textarea><button type="button" id="nutgui"></button></div>${c.tg ? '<div id="bphim" hidden></div>' : ''}<input type="file" id="ftep" multiple hidden></footer>`;
};
export const veSoanLai = () => { const f = $('.soan'); if (!f || !S.c) return; f.outerHTML = soan(S.c); S.kBot = kieuBot(S.c); veSoan(); };
/** Tin đầu tiên vừa về, bot vừa bị chặn hay đổi bàn phím: đổi dạng ô soạn thì vẽ lại, không thì chỉ vẽ phần của bot */
const xetBot = () => { if (!S.c?.tg) return; if (S.kBot !== kieuBot(S.c)) return veSoanLai(); if (epTraLoi(N)) veSoan(); else { veBot(); cao(); } };
/** Mức một tin của tài khoản đang mở, mail thì không tách */
const mucGui = () => (S.c.type === 2 ? null : MUC[S.c.acc[0]]);
/** Tin đang soạn sẽ đi thành mấy tin */
const soPhan = () => { const t = N().chu.trim(), m = mucGui(); return !t || N().sua || vua(t, m) ? 1 : tach(bieuKieu(t).text, m).length; };
export const ttSoan = () => { const e = $('#tts'); if (!e) return; const a = acc(S.c.acc), n = S.c.type === 2 ? 10 : ST.set.guiCho, p = soPhan(); e.innerHTML = a.kind !== 'mail' && a.tt?.st !== 'ok' ? `<span class="warn">${esc(a.name)} đang mất kết nối, chưa gửi được.</span> <button class="lk" data-a="${['tele', 'mess', 'wx'].includes(a.kind) && (a.mat || !a.src) ? 'noi' : 'noilai'}" data-v="${a.id}">${a.mat ? 'Đăng nhập lại' : 'Nối lại'}</button>` : p > 1 ? `Tin dài, sẽ gửi thành ${so(p)} tin` : n ? `Gửi sau ${n} giây, trong lúc đó còn huỷ được` : ''; };
/** Trả lời nhanh ở dưới thì thư đi tới ai. Có người cùng nhận thì cho chọn trả lời hết hay chỉ người gửi. */
const veNhan = () => { const e = $('#thnh'), { toi, cc } = S.nhan || {}; if (!e || !toi) return; $('#draft').placeholder = moiSoan(S.c); const n = N(), ten = v => v.ten || v.dc; const cuoi = S.tin.findLast(m => m.kind === 'mail')?.r, B = $('#thnut'); if (B) { B.innerHTML = cuoi ? [['thtl', 'traloi', 'Trả lời'], cc.length && ['thtca', 'traloihet', 'Trả lời tất cả'], ['thct', 'chuyen', 'Chuyển tiếp']].filter(Boolean).map(([a, i, t]) => `<button type="button" class="b" data-a="${a}" data-v="${cuoi}">${ic(i)}<span>${t}</span></button>`).join('') : ''; B.parentElement.classList.toggle('conhap', !!(n.chu || n.tep.length)); } e.innerHTML = `<span class="mot sm dim" title="${esc([...toi, ...(n.tca ? cc : [])].map(v => v.dc).join(', '))}">Tới ${esc(toi.map(ten).join(', '))}${n.tca && cc.length ? ` và ${cc.length} người` : ''}</span>${cc.length ? `<button type="button" class="b chd" data-a="thtcn" aria-pressed="${!!n.tca}" title="${esc(cc.map(v => v.dc).join(', '))}">Trả lời tất cả (${toi.length + cc.length})</button>` : ''}${nut('thmr', 'rongra', 'Mở khung soạn lớn')}`; };
const veSoan = () => {
  const x = $('#draft'), n = N(); if (!x) return; if (n.sua || n.trich || n.tep.length) anGoiDan(); veNhan(); veBot(); if (x.value !== n.chu) { x.value = n.chu; B.go = []; B.noi = null; } ttSoan(); veKieu();
  $('#trich').innerHTML = (n.khan ? `<div class="tl kh">${ic('khan')}<span class="grow"><b>${n.khan === 2 ? 'Tin khẩn' : 'Tin quan trọng'}</b><span>Zalo báo nổi bật hơn cho người nhận.</span></span>${nut('khan', 'x', 'Bỏ', '0')}</div>` : '') + (n.sua ? `<div class="tl">${ic('but')}<span class="grow"><b>Sửa tin</b><span>${esc(n.sua.chu)}</span></span>${nut('thoisua', 'x', 'Thôi sửa')}</div>` : '') + (n.trich ? `<div class="tl">${ic('traloi')}${n.trich.anh ? `<img src="/t/${n.trich.r}" alt="">` : ''}<span class="grow"><b>Trả lời ${esc(n.trich.ai)}</b><span>${esc(n.trich.chu)}</span></span>${nut('botrich', 'x', 'Bỏ trích dẫn')}</div>` : ''); veKem(); veNutGui(); cao();
};
const veKem = () => { const n = N(), e = $('#kem'); if (n.tep.length) anGoiDan(); if (e) e.innerHTML = n.tep.map(t => `<div class="kt" data-k="${t.k}">${t.xem ? `<img src="${esc(t.xem)}" alt="">` : hinhTep(t.name, ' nho')}<span class="grow"><span>${esc(t.name)}</span><small${t.hong ? ' class="warn"' : ''}>${ttTep(t)}</small></span>${t.hong ? nut('lenlai', 'xoay', `Tải lại ${t.name}`, t.k) : ''}${VEDUOC.test(t.name) && !t.dang && !t.hong ? nut('vekem', 'but', `Vẽ lên ${t.name}`, t.k) : ''}${nut('bokem', 'x', `Bỏ ${t.name}`, t.k)}</div>`).join(''); };
const veNutGui = () => { const b = $('#nutgui'), n = N(); if (!b) return; const rong = !$('#draft').value.trim() && !n.tep.length, k = rong && !n.sua && S.c.type !== 2 && !S.c.bot ? 'like' : 'gui'; if (b.dataset.a === k) return; b.dataset.a = k; b.className = k === 'gui' ? 'ib p' : 'ib lon'; b.innerHTML = k === 'gui' ? ic('gui') : '👍'; const t = k === 'gui' ? 'Gửi' : 'Gửi nhanh 👍'; b.title = t; b.setAttribute('aria-label', t); };
const cao = () => { const x = $('#draft'); if (!x) return; x.style.height = 'auto'; x.style.height = Math.min(x.scrollHeight + 2, innerHeight * .36) + 'px'; };
const chen = t => { const x = $('#draft'); if (!x) return; x.setRangeText(t, x.selectionStart, x.selectionEnd, 'end'); daGo(); lam(goiDan)(N(), false); };
/** Dọn ô soạn: chữ, kiểu chữ, tên đã nhắc. Nhãn dán chọn từ dải gợi ý thay cho chữ vừa gõ nên chữ phải đi. */
export const xoaChu = () => { Object.assign(N(), { chu: '', st: [], tag: [] }); B.go = []; B.noi = null; luuNhap(S.conv, true); veSoan(); };
let lanGo = 0;
const daGo = () => { const x = $('#draft'), n = N(); n.st = theo(B, n.st, n.chu, x.value, x.selectionStart); n.chu = x.value; veKieu(); veNutGui(); cao(); luuNhap(); if (S.c.type !== 2) ttSoan(); if ((S.c.tg || S.c.ms || S.c.wx) && duocGui() && N().chu.trim() && Date.now() - lanGo > 5000) { lanGo = Date.now(); api('go', { id: S.conv }).catch(() => {}); } };
/* Kiểu chữ: bôi đen rồi bấm thì đổi phần đó, không bôi đen thì áp cho chữ sắp gõ. Ô soạn chỉ hiện chữ thường nên có thêm ô xem trước. */
const B = { go: [], noi: null }, bieuKieu = (t, st) => dinhDang(t || '', st || []);
const KN = [['b', '<b>B</b>', 'Đậm, Ctrl+B'], ['i', '<i>I</i>', 'Nghiêng, Ctrl+I'], ['u', '<u>U</u>', 'Gạch chân, Ctrl+U'], ['s', '<s>S</s>', 'Gạch ngang']];
const thanhKieu = c => { const o = ([k, h, t]) => `<button type="button" class="ib" data-a="kieu" data-v="${k}" aria-label="${t}" title="${t}" aria-pressed="false">${h}</button>`; return `<div id="dinhdang" role="toolbar" aria-label="Định dạng chữ"${localStorage['mm.dd'] === '1' ? '' : ' hidden'}>${KN.map(o).join('')}${c.tg ? '' : `<hr>${Object.entries(MAU).map(([k, [t, l]]) => o([k, `<span class="mau ${l}"></span>`, `Chữ ${t.toLowerCase()}`])).join('')}<hr>${o(['f_13', '<small>A</small>', 'Chữ nhỏ'])}${o(['f_18', '<big>A</big>', 'Chữ lớn'])}<hr>${o(['lst_1', ic('gach'), 'Gạch đầu dòng'])}${o(['lst_2', ic('danhso'), 'Đánh số'])}`}<hr>${o(['xoa', ic('xoakieu'), 'Bỏ định dạng'])}</div>`; };
const veKieu = () => {
  const e = $('#xemkieu'), n = N(), x = $('#draft'); if (!e) return; const k = bieuKieu(n.chu, n.st); e.hidden = !k.st.length || !n.chu.trim(); if (!e.hidden) e.innerHTML = `<span class="sm dim">Người nhận sẽ thấy</span><div>${chu({ kind: 'text', text: k.text, x: { st: k.st } })}</div>`;
  const a = x.selectionStart, b = x.selectionEnd, D = dongCua(n.chu).filter(([p, q]) => q >= a && p <= b); for (const y of document.querySelectorAll('#dinhdang [data-v]')) { const v = y.dataset.v; y.setAttribute('aria-pressed', v !== 'xoa' && (v.startsWith('lst_') ? D.every(d => n.st.some(s => s[2] === v && s[0] === d[0])) : b > a ? du(n.st, a, b, v) : B.go.includes(v))); }
};
const datKieu = k => {
  const x = $('#draft'), n = N(); if (!x || S.c.type === 2 || S.c.wx /* WeChat không có chữ đậm, nghiêng */) return; x.focus(); const a = x.selectionStart, b = x.selectionEnd;
  if (k === 'xoa') { B.go = []; n.st = a === b ? [] : xoaKieu(n.st, n.chu, a, b); } else if (k.startsWith('lst_') || b > a) n.st = dat(n.st, n.chu, a, b, k); else B.go = batGo(B.go, k); veKieu(); luuNhap();
};
document.addEventListener('selectionchange', () => { if (document.activeElement?.id === 'draft' && $('#dinhdang:not([hidden])')) veKieu(); });
/** Trả tin vừa huỷ về ô soạn, đứng trước phần đang gõ dở */
const traLai = (id, chu, st) => { const n = N(id), dau = chu ? chu + (n.chu ? '\n' : '') : ''; n.st = [...(st || []), ...n.st.map(([a, b, k]) => [a + dau.length, b, k])]; n.chu = dau + n.chu; luuNhap(id); };
let lanTam = 0;
export const day = async (o, id = S.conv) => {
  const xong = k => { if (k.nhac) toast(k.nhac, null, 9000); return k; }; if (id !== S.conv || o.at) return xong(await api('gui', { id, ...o, hien: undefined })); if (S.conMoi) { S.nhay = 0; history.replaceState(null, '', '#' + encodeURIComponent(`tin-${id}`)); dConv = null; await detail(); }
  const { hien = {}, ...g } = o, t = { id: `t${++lanTam}`, text: g.text || '', st: 'dang', x: hien }; S.cho.push(t); S.vach = 0; veDS(); C().scrollTop = C().scrollHeight;
  try { t.id = xong(await api('gui', { id, ...g })).id; } catch (e) { S.cho = S.cho.filter(x => x !== t); if (S.conv === id) veDS(); throw e; }
};
/** Đang sửa một tin đã gửi: ô soạn hiện chữ cũ, chữ đang gõ dở cất trong sua.cu để trả lại khi xong */
const thoiSua = (id = S.conv) => { const n = nhap[id]; if (!n?.sua) return; Object.assign(n, n.sua.cu, { sua: undefined }); if (id === S.conv) veSoan(); };
const suaTin = x => { const m = tinCo(x), c = cuaTin(x); if (!m) return; moRoi(c.id, () => { const n = N(); if (n.tep.length) return toast('Đang có tệp chờ gửi. Gửi hoặc bỏ tệp ra rồi sửa tin.'); const cu = n.sua ? n.sua.cu : { chu: n.chu, st: n.st, tag: n.tag, trich: n.trich }; Object.assign(n, { chu: m.text, st: structuredClone(m.x.st || []), tag: [], trich: null, sua: { r: m.r, chu: bieu(m.text, S.conv).slice(0, 160), anh: m.kind !== 'text', cu } }); veSoan(); const d = $('#draft'); d.focus(); d.setSelectionRange(d.value.length, d.value.length); }); };
const guiSua = async () => { const id = S.conv, n = N(), { r, anh } = n.sua, tho = $('#draft').value, t = tho.trim(); if (!t && !anh) return toast('Tin không được để trống. Muốn bỏ tin thì bấm Thu hồi.'); const b = { r, text: t, st: cat(n.st, tho.length - tho.trimStart().length, t.length), tag: n.tag.filter(x => t.includes(`@${x.ten}`)) }; await api('suatin', b); thoiSua(id); if (S.conv === id) $('#draft').focus({ preventScroll: true }); toast('Đã sửa tin.'); };
const guiDi = async at => {
  if (N().sua) return guiSua();
  const id = S.conv, n = N(), tho = $('#draft').value, t = tho.trim(), st = cat(n.st, tho.length - tho.trimStart().length, t.length), F = n.tep; if (F.some(x => x.hong)) return toast('Có tệp chưa tải lên được. Bấm tải lại hoặc bỏ ra rồi gửi.'); if (!t && !F.length) return; if (n.trich && !t) return toast('Trả lời kèm trích dẫn thì cần viết thêm chữ.');
  if (t.length > DAI && S.c.type !== 2) return toast(`Mỗi lượt gửi được tới ${so(DAI)} chữ, tin này ${so(t.length)} chữ. Gửi thành tệp giúp.`, null, 9000);
  if (S.c.ms) { n.tag.push(...tuGoi(S.c, t, n.tag)); const im = vuongIm(t, n.tag, F.length); if (im) return toast(im, null, 9000); }
  nhap[id] = MOI(); B.go = []; B.noi = null; veSoan(); luuNhap(id, true); if (!at) { giuGoi(); $('#draft').focus({ preventScroll: true }); }
  const goi = () => ({ at, khan: n.khan || undefined, text: t, st: st.length ? st : undefined, trich: n.trich?.r, tag: n.tag.filter(x => t.includes(`@${x.ten}`)), tca: n.tca || undefined, tep: F.map(x => x.id), hien: { st, tag: n.tag, trichChu: n.trich ? `${n.trich.ai}: ${n.trich.chu}` : '', tep: F.map(x => ({ id: x.id, name: x.name, size: x.size, anh: x.anh, w: x.w, h: x.h })) } });
  // Tệp còn đang lên máy chủ thì tin nằm chờ ở dưới cùng, lên xong là tự đi, trong lúc đó vẫn nhắn tiếp được
  if (F.some(x => x.dang)) { DOI.push({ id: `w${++kn}`, conv: id, st: 'len', text: t, F, goi, n: { ...n, chu: tho }, get x() { return { ...goi().hien, tep: F.map(x => ({ id: x.id, name: x.name, size: x.size, anh: !!x.xem, xem: x.xem, w: x.w, h: x.h })) }; } }); veDS(); C().scrollTop = C().scrollHeight; return 'doi'; }
  try { await day(goi()); for (const x of F) if (x.xem) URL.revokeObjectURL(x.xem); } catch (e) { nhap[id] = { ...n, chu: tho }; luuNhap(id); if (S.conv === id) veSoan(); throw e; }
};

/* ---------- đính kèm ---------- */
let kn = 0; const MB = 1048576, MAX = 100 * MB, TO = 32 * MB, VEDUOC = /\.(jpe?g|png|webp)$/i;
/** Tin đã bấm gửi mà tệp còn đang lên máy chủ: { id, conv, st: 'len' | 'hong', F: tệp, goi() } */
const DOI = [];
// Trang chưa được tự tải lại khi đang chọn tin, còn tệp hay tin chưa gửi xong, đang đọc tin cũ. Chữ gõ dở đã cất trên máy chủ nên trang đang ẩn thì tải lại được.
banKhi(an => S.chon || DOI.length > 0 || Object.values(nhap).some(n => n.tep.length || (!an && n.chu.trim() && n === nhap[S.conv])) || (!!S.conv && !!$('#cuon') && S.day === false));
/** Tệp nhỏ và tệp lớn đi hai hàng, để ảnh gửi sau không phải đợi tệp lớn lên xong */
const hangTai = { nho: Promise.resolve(), to: Promise.resolve() };
const ttTep = t => (t.hong ? esc(t.hong) : t.dang ? t.dut ? `Mất mạng ở ${t.pt || 0}%, đang thử lại` : `Đang tải lên ${t.pt || 0}%${t.size > TO ? ` của ${mb(t.size)}` : ''}` : mb(t.size));
const tienLen = g => { const n = g.F.reduce((a, t) => a + (t.dang ? t.co || 0 : t.size), 0), T = g.F.reduce((a, t) => a + t.size, 0); return `${g.F.some(t => t.dut) ? 'Mất mạng, đang thử lại.' : 'Đang tải lên máy chủ'} ${Math.floor(n / T * 100)}%, ${mb(n) || '0 MB'} trên ${mb(T)}<progress max="${T}" value="${n}"></progress>`; };
/** Tệp này tài khoản đang mở có gửi được không */
export const xetTep = (f, a = acc(S.c.acc)) => { const m = a.muc || { mb: 100, cam: [] }, duoi = /\.([^.]+)$/.exec(f.name)?.[1].toLowerCase(); return !f.size ? `${f.name} là thư mục hoặc tệp trống nên không gửi được.` : f.size > m.mb * MB ? `${f.name} nặng ${mb(f.size)}, ${a.kind === 'mail' ? 'mỗi thư chỉ kèm được' : a.kind === 'tele' ? 'Telegram chỉ cho gửi' : a.kind === 'mess' ? 'Messenger chỉ cho gửi' : a.kind === 'wx' ? 'WeChat chỉ cho gửi' : 'Zalo chỉ cho nick này gửi'} tới ${mb(m.mb * MB)}.` : m.cam?.includes(duoi) ? `Zalo không nhận tệp .${duoi}. Nén thành .zip rồi gửi lại.` : ''; };
const taiLen = (files, id = S.conv) => {
  const n = N(id); if (!duocGui()) return; if (n.sua) return toast('Đang sửa tin. Bấm Gửi để xong, hoặc bấm X để thôi, rồi gửi tệp.'); for (const f of files) {
    if (n.tep.length >= 20) { toast('Mỗi lần gửi tối đa 20 tệp.'); break; } const loi = xetTep(f); if (loi) { toast(loi, null, 7000); continue; }
    const t = { k: ++kn, name: f.name, size: f.size, xem: /^image\/(jpeg|png|webp|gif)$/.test(f.type) ? URL.createObjectURL(f) : '' }; n.tep.push(t); tai(f, t, id);
  } if (S.conv === id) { veKem(); veNutGui(); $('#draft')?.focus({ preventScroll: true }); }
};
let hVe = 0; const veTai = (t, id) => { if (S.conv !== id) return; const e = $(`#kem [data-k="${t.k}"] small`); if (e) { e.innerHTML = ttTep(t); return; } if (!hVe) hVe = setTimeout(() => { hVe = 0; for (const d of DOI) if (d.conv === S.conv) { const x = $(`.ms > [data-k="g${d.id}"] .tien`); if (x && d.st === 'len') x.innerHTML = tienLen(d); } }, 250); };
const tai = (f, t, id) => {
  Object.assign(t, { f, dang: true, pt: 0, co: 0, hong: '', bo: false }); const h = f.size > TO ? 'to' : 'nho'; hangTai[h] = hangTai[h].then(async () => {
    if (t.bo) return; try { Object.assign(t, await dayLen(f, t, (n, dut) => { t.co = n; t.dut = dut; t.pt = Math.floor(n / f.size * 100); veTai(t, id); }), { dang: false, dut: false, f: null }); } catch (e) { if (e.bo) return; Object.assign(t, { dang: false, dut: false, hong: e.message || 'không tải lên được' }); toast(`${t.name}: ${t.hong}`, null, 7000); }
    if (S.conv === id) { veKem(); veNutGui(); } xetDoi();
  });
};
/** Tệp vừa lên xong: tin nào đủ tệp rồi thì gửi */
const xetDoi = () => { for (const d of [...DOI]) { if (d.st !== 'len' || d.F.some(t => t.dang)) continue; const h = d.F.find(t => t.hong); if (h) { d.st = 'hong'; d.err = `${h.name}: ${h.hong}`; } else { DOI.splice(DOI.indexOf(d), 1); day(d.goi(), d.conv).then(() => { for (const t of d.F) if (t.xem.startsWith('blob:')) URL.revokeObjectURL(t.xem); }).catch(e => { DOI.push(d); Object.assign(d, { st: 'hong', err: e.message }); if (S.conv === d.conv) veDS(); else toast(`Chưa gửi được: ${e.message}`, null, 9000); }); } if (S.conv === d.conv) veDS(); } };
addEventListener('beforeunload', e => { if (DOI.length || Object.values(nhap).some(n => n.tep.some(t => t.dang))) e.preventDefault(); });
/** Đưa ảnh vừa vẽ vào đúng chỗ của tệp cũ, hoặc thêm mới */
const themAnh = (b, ten, id, k = 0) => { const n = N(id), f = new File([b], ten, { type: b.type }), i = n.tep.findIndex(t => t.k === k); if (i < 0) return taiLen([f], id); const cu = n.tep[i], t = { k: ++kn, name: ten, size: b.size, xem: URL.createObjectURL(b) }; n.tep[i] = t; if (cu.xem.startsWith('blob:')) URL.revokeObjectURL(cu.xem); tai(f, t, id); if (S.conv === id) { veKem(); veNutGui(); } };
const tenAnh = (dau, duoi) => { const n = new Date(); return `${dau}-${dmy(n).replaceAll('/', '-')}-${hm(n).replace(':', 'h')}.${duoi}`; };

/** Chọn một tệp rồi đưa lên máy chủ, dùng cho đổi ảnh nhóm */
export const doiTep = (accept, cb) => { const f = document.createElement('input'); f.type = 'file'; f.accept = accept; f.addEventListener('change', lam(async () => { const t = f.files[0]; if (!t) return; if (t.size > MAX) throw new Error('Tệp lớn hơn 100 MB.'); const r = await fetch(`/api/tailen?ten=${encodeURIComponent(t.name)}`, { method: 'POST', headers: { 'content-type': 'application/octet-stream', 'x-mm': '1' }, body: t }), j = await r.json(); if (!r.ok) throw new Error(j.loi || 'Không tải lên được'); await cb(j); })); bamTep(f); };

/* ---------- nhắc tên ---------- */
let GT = null;
const trung = (ten, k) => flat(ten).split(/\s+/).some((w, i, a) => a.slice(i).join(' ').startsWith(k));
const timTen = async () => {
  const x = $('#draft'), e = $('#goiten'); if (!x || (S.c.type !== 1 && !S.c.ms)) return; const t = x.value.slice(0, x.selectionStart), m = /(?:^|\s)@([^@\n]{0,30})$/.exec(t); if (!m) return anTen();
  const id = S.conv, ds = await thanhVien(id); if (id !== S.conv || $('#draft') !== x) return; const k = flat(m[1]), ms = S.c.ms ? mucGoi(S.c, kinMs(id), k) : [], L = xepGoi(ms, [...(S.c.tg || S.c.ms || (S.c.wx && !ds.find(v => v.me)?.vai) /* WeChat chỉ cho trưởng nhóm và quản trị viên nhắc cả nhóm */ ? [] : [{ uid: '-1', name: 'All', phu: 'Báo cho cả nhóm' }]), ...ds.filter(v => v.name && !v.me && !(S.c.ms && v.uid === META_AI))].map(v => (!k || trung(v.name, k) ? v : v.gz && trung(v.gz, k) ? { ...v, phu: `Tên Zalo: ${esc(v.gz)}` } : null)).filter(Boolean), m[1]).slice(0, S.c.ms ? 50 : 7); if (!L.length) return anTen();
  GT = { L, i: 0, tu: t.length - m[1].length - 1, den: t.length }; veTen(); e.hidden = false;
};
const veTen = () => { $('#goiten').innerHTML = GT.L.map((v, i) => `<button type="button" data-a="chonten" data-v="${i}"${i === GT.i ? ' aria-current="true"' : ''}>${v.hinh ? `<span class="av s">${ic(v.hinh)}</span>` : av({ name: v.name, anh: v.anh }, ' s')}<span>${esc(v.name)}${v.phu ? ` <small class="dim">${v.phu}</small>` : ''}</span></button>`).join(''); $('#goiten [aria-current]')?.scrollIntoView({ block: 'nearest' }); };
const anTen = () => { GT = null; const e = $('#goiten'); if (e) e.hidden = true; };
const chonTen = i => { const v = GT?.L[i], x = $('#draft'); if (!v) return; if (v.tat) { anTen(); x.focus(); return toast(KIN_AI, null, 9000); } x.setRangeText(`@${v.name} `, GT.tu, GT.den, 'end'); const n = N(); if (!n.tag.some(t => t.uid === v.uid)) n.tag.push({ uid: v.uid, ten: v.name }); anTen(); x.focus(); daGo(); };
export const chenTag = (uid, ten) => { const x = $('#draft'); if (!x) return; x.focus(); const n = N(); if (!n.tag.some(t => t.uid === uid)) n.tag.push({ uid, ten }); chen(`${/(^|\s)$/.test(x.value.slice(0, x.selectionStart)) ? '' : ' '}@${ten} `); };

/* ---------- tin đang được thao tác ---------- */
/** Tin nằm ngoài khung đang mở (trong kho, kết quả tìm, ảnh mở từ Hôm nay), giữ kèm cuộc trò chuyện của nó để menu làm việc được mà khỏi phải mở cuộc đó ra */
const NGOAI = new Map(), trongKhung = r => !!S.conv && S.c?.id === S.conv && !!C() && S.tin.some(m => m.r === Number(r));
export function tinCo(r) { r = Number(r); return (trongKhung(r) ? null : NGOAI.get(r)?.m) || S.tin.find(m => m.r === r); }
/** Cuộc trò chuyện chứa tin r */
export const cuaTin = r => (trongKhung(r) ? S.c : NGOAI.get(Number(r))?.c || S.c);
/** Lấy tin r để thao tác. Tin ngoài khung thì lần nào cũng hỏi lại máy chủ, vì có thể vừa bị thu hồi hay vừa đánh dấu. */
export const layTin = async r => { r = Number(r); if (trongKhung(r)) return { m: tinCo(r), c: S.c, trong: true }; const { conv: c, tin: [m] } = await api(`tin?r=${r}&c=1`); if (!m) throw new Error('Tin này không còn trong app.'); NGOAI.delete(r); NGOAI.set(r, { m, c }); if (NGOAI.size > 40) NGOAI.delete(NGOAI.keys().next().value); return { m, c, trong: false }; };
/** Mở cuộc trò chuyện rồi làm tiếp việc f trong đó. Đang mở sẵn thì làm luôn. */
export const moRoi = (conv, f) => { if (D.open) D.close(); if (S.conv === conv && S.c?.id === conv && C()) return f(); S.sauMo = { conv, f, luc: Date.now() }; S.xem = false; moTin(conv); };

/** Loại tin mà chính Zalo cũng không cho trả lời */
const KHTL = new Set(['call', 'note', 'other', 'undo', 'poll']);
/** Có hiện nút trả lời, thả cảm xúc không. Tin Zalo cũ thiếu mã gốc thì nút vẫn còn: phần lớn trả lời được (tl), phần không được thì bấm vào nói rõ vì sao, chứ đừng để nút tự mất. */
export const hoiDuoc = (m, c = S.c) => !!m && !m.del && duocGui(c) && c.type !== 2 && (!!m.g || (acc(c.acc).kind === 'zalo' && !KHTL.has(m.kind)));
const thieuMa = (viec, c = S.c) => { const a = acc(c.acc), cu = a.cu && a.tt?.st === 'ok'; toast(`Tin này vào app trước 23/12 nên thiếu mã của Zalo, chưa ${viec} được.${cu ? ' Lấy lại tin cũ từ điện thoại một lần là được.' : ''}`, null, 9000, cu ? ['Lấy tin cũ', () => H.lenh('laycu', a.id)] : undefined); };
/** Người theo dõi kênh không gửi tin được nhưng vẫn thả cảm xúc được */
const thaDuoc = c => (c.kenh ? !c.roi && ST.set.gui : duocGui(c));
export const hangCx = (m, c = S.c) => m?.g && thaDuoc(c) && c.type !== 2 && !c.wx /* WeChat không có thả cảm xúc vào tin */ && !m.del ? `<div class="nhanh">${NHANH.map(([k, i]) => `<button data-a="tha" data-v="${m.r} ${esc(k)}" aria-label="Thả ${i}">${i}</button>`).join('')}${m.cx?.some(c => c.me) ? nut('tha', 'x', 'Gỡ cảm xúc của mình', `${m.r} `) : ''}</div>` : '';
export { anMenu, bang, canh, menu } from './chuot.js';
/** Các tài khoản nhắn tin đang gửi được, tài khoản của cuộc trò chuyện đang mở đứng đầu */
export const guiDuoc = () => ST.accs.filter(a => a.kind !== 'mail' && a.gui && a.tt?.st === 'ok').sort((a, b) => (b.id === S.c?.acc) - (a.id === S.c?.acc));
export const GHIMDUOC = new Set(['text', 'photo', 'file', 'video', 'voice', 'sticker']);

/* ---------- xử lý bấm ---------- */
const ANHS = () => xepCum(S.tin).filter(m => (m.kind === 'photo' || m.kind === 'video') && !m.x.an);
/** Hỏi lại trước khi xoá hay thu hồi. x: "r" là một tin, "r1 r2" là nhiều tin, "r|r1 r2" là đang trỏ vào một ảnh của cụm r1 r2: cho chọn ảnh đó hay cả cụm. cau: câu hỏi, chỗ có $ là thứ bị xoá. */
const hoiXoa = (x, a, cau, loi, chu) => { const [mot, cum] = x.split('|'), L = (cum || mot).split(' '), n = L.length, b = (v, t, p) => `<button class="b${p ? ' p' : ''}" data-a="${a}" data-v="${v}">${t}</button>`; dlg(cau.replace('$', cum ? 'ảnh nào' : n > 1 ? `${n} ${L.every(r => tinCo(r)?.kind === 'photo') ? 'ảnh' : 'tin'}` : 'tin này'), `<p>${loi}</p><div class="row wrap">${cum ? b(mot, 'Chỉ ảnh này', 1) + b(cum, `Cả ${n} ảnh`) : b(mot, chu, 1)}<button class="b" data-a="dong">Thôi</button></div>`); }, xoaPhiaToi = x => hoiXoa(x, 'xoaminh2', 'Xoá $ ở phía tôi?', `Tin biến mất trên ${NEN(cuaTin(x.split(/[ |]/)[0]))} của mình, người khác vẫn thấy.`, 'Xoá');
/** Nút cạnh một cụm ảnh tính cho cả cụm: trả lời thì trích tấm đầu, cảm xúc thì đặt ở tấm cuối */
const cumCua = e => e.closest('.t').dataset.r.split(' '), dauCum = L => L.find(r => tinCo(r)?.g) || L[0]; export const cuoiCum = L => L.findLast(r => tinCo(r)?.g) || L.at(-1);
const THEM = c => { const z = c.type !== 2 && !c.tg && !c.ms && !c.wx, g = z && c.type === 1, n = N(); return [['laykho', 'kho', 'Lấy tệp từ Kho'], ['hengio', 'gio', 'Hẹn giờ gửi'], ['chenmau', 'tia', 'Tin nhắn nhanh'], ['dichsoan', 'dich', 'Dịch tin đang soạn'], (z || c.wx) && ['guithe', 'nguoi', 'Gửi danh thiếp'], z && ['guinh', 'the', 'Gửi tài khoản ngân hàng'], g && ['taopoll', 'bang', 'Tạo bình chọn'], g && ['taoghichu', 'but', 'Tạo ghi chú nhóm'], z && ['taohen', 'chuong', 'Nhắc hẹn trên Zalo'], z && ['khan', 'khan', n.khan === 1 ? 'Bỏ quan trọng' : 'Gửi kiểu quan trọng', n.khan === 1 ? '0' : '1'], z && ['khan', 'khan', n.khan === 2 ? 'Bỏ khẩn' : 'Gửi kiểu khẩn', n.khan === 2 ? '0' : '2'], ['themnhac', 'viec', `Nhắc ${ST.set.goi} về cuộc trò chuyện này`]]; };
/** Mở tấm r trong khung xem: lật được các ảnh của khung chat đang mở, còn ảnh nằm ngoài thì chỉ mình nó */
const moAnh = (r, viec) => { if (trongKhung(r)) return xemAnh(r, ANHS(), viec); const { m, c } = NGOAI.get(Number(r)) || {}; if (m) xemAnh(r, [{ ...m, conv: c.id, cn: c.name }], viec, {}); };
/** Chép ảnh vào bộ nhớ tạm. Safari chỉ cho chép ngay trong cú bấm nên phải đưa lời hứa chứ không đợi tải xong. */
const chepAnh = async x => {
  const k = x.includes('/') ? x : `${x}/0`, lay = async () => { await layTep(k); const b = await createImageBitmap(await (await fetch(`/f/${k}`)).blob()), v = document.createElement('canvas'); v.width = b.width; v.height = b.height; v.getContext('2d').drawImage(b, 0, 0); return new Promise((ok, ko) => v.toBlob(p => (p ? ok(p) : ko(new Error('Không chép được ảnh này.'))), 'image/png')); };
  if (!navigator.clipboard?.write || !window.ClipboardItem) throw new Error('Trình duyệt này không cho chép ảnh, bấm Lưu về máy.'); const L = lay(); L.catch(() => {}); try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': L })]); } catch (e) { await L; if (e.name !== 'NotAllowedError') throw e; toast('Bấm vào app một cái rồi chép lại ảnh.', null, 7000, ['Chép ảnh', () => chepAnh(x)]); return; } toast('Đã sao chép ảnh.');
};
const CHEP = t => chep(t).then(() => toast('Đã sao chép.'));
export const AC = {
  ...ADOC(() => veDS()),
  cu: () => cuHon(), xuong: () => { if (S.conMoi) { S.nhay = 0; dConv = null; return hashVe(); } if (S.c.type === 2) { S.duoi = 0; veXuong(); return toiCuoi(); } C().scrollTo({ top: C().scrollHeight, behavior: 'smooth' }); },
  pic: x => xemAnh(x, ANHS()),
  tep: x => { const [r, i] = x.split('/'), m = tinCo(r); return moTep(r, i, { ...m, conv: S.conv, thu: m?.kind === 'mail' }); }, tai1: x => { anMenu(); return taiTep(...x.split('/')); }, tepmuc1: x => { anMenu(); return moThuMuc(x); }, thulai: () => { for (const e of $('.ms').children) if ($('.lost', e)) e.va = null; veDS(); },
  phatv: async (x, e) => { const s = $('small', e), id = S.conv; e.disabled = true; try { await layTep(`${x}/0`, { bao: t => { s.hidden = !t; s.textContent = t; }, con: () => S.conv === id }); if (S.conv !== id) return; (S.phat ??= new Set()).add(Number(x)); veDS(); $(`.ms video[data-r="${x}"]`)?.play().catch(() => {}); /* trình duyệt chưa cho tự phát thì còn nút phát */ } finally { e.disabled = false; } },
  gui: () => guiDi(), like: () => day({ text: '/-strong' }),
  guihuy: async x => { const id = S.conv, r = await api('gui/huy', { id: Number(x) }); if (!r.ok) return toast(chuaHuy(r)); if (r.thu) return moNhap(r.thu); traLai(id, r.text, r.st); const n = N(id); if (r.tca) n.tca = true; if (r.tag) n.tag = [...r.tag, ...n.tag]; n.trich ??= r.trich || null; n.khan ||= r.khan; n.tep.push(...r.tep.map(t => ({ ...t, k: ++kn, xem: t.anh ? `/u/${t.id}` : '' }))); if (S.conv === id) { S.cho = S.cho.filter(g => g.id !== Number(x)); veDS(); veSoan(); } toast(r.da ? `Đã dừng sau ${r.da} tin. Phần chưa gửi nằm lại trong ô soạn.` : 'Đã huỷ, tin chưa gửi.'); },
  doihuy: x => { const i = DOI.findIndex(d => d.id === x), d = DOI[i]; if (!d) return; DOI.splice(i, 1); const n = N(d.conv); if (d.st === 'len') { traLai(d.conv, d.text, d.goi().st); n.tag = [...d.n.tag, ...n.tag]; n.trich ??= d.n.trich; n.khan ||= d.n.khan; n.tep.push(...d.F); if (S.conv === d.conv) veSoan(); toast('Đã huỷ, tin nằm lại trong ô soạn.'); } else for (const t of d.F) { thoi(t); if (t.xem.startsWith('blob:')) URL.revokeObjectURL(t.xem); } veDS(); },
  doilai: x => { const d = DOI.find(d => d.id === x); if (!d) return; d.st = 'len'; for (const t of d.F) if (t.hong) tai(t.f, t, d.conv); veDS(); xetDoi(); }, lenlai: x => { const t = N().tep.find(t => t.k === Number(x)); if (t?.f) { tai(t.f, t, S.conv); veKem(); } },
  vekem: async x => { const id = S.conv, t = N().tep.find(t => t.k === Number(x)); if (!t) return; const b = await veAnh(t.xem, { ten: t.name }); if (b) themAnh(b, t.name.replace(/\.\w+$/, b.type === 'image/png' ? '.png' : '.jpg'), id, t.k); },
  chupmh: async () => { const id = S.conv, h = await chupManHinh(); if (!h) return; const b = await veAnh(h, { ten: 'Ảnh chụp màn hình' }); if (b) themAnh(b, tenAnh('chup-man-hinh', b.type === 'image/png' ? 'png' : 'jpg'), id); },
  vetin: async x => { const [r] = x.split('/'), c = cuaTin(r); await layTep(x.includes('/') ? x : `${x}/0`); const b = await veAnh(`/f/${x}`, { ten: 'Ảnh trong tin' }); if (b) moRoi(c.id, () => themAnh(b, tenAnh('anh', b.type === 'image/png' ? 'png' : 'jpg'), c.id)); },
  guilai: x => { const [id, k] = x.split(' '); return api('gui/lai', { id: Number(id), khongTrich: k === 'khong' || undefined }); }, guibo: async x => { if ((await api('gui/bo', { id: Number(x) })).thu) toast('Thư còn nằm trong Thư nháp.'); }, batgui: async () => { await doi({ gui: true }); veSoanLai(); veDS(); },
  chonanh: () => { const f = $('#ftep'); f.accept = 'image/*'; f.click(); }, chontep: () => { const f = $('#ftep'); f.accept = ''; f.click(); },
  bokem: x => { const n = N(), t = n.tep.find(t => t.k === Number(x)); if (!t) return; thoi(t); n.tep = n.tep.filter(y => y !== t); if (t.xem.startsWith('blob:')) URL.revokeObjectURL(t.xem); veKem(); veNutGui(); }, botrich: () => { N().trich = null; veSoan(); luuNhap(); $('#draft').focus(); },
  traloi: x => { anMenu(); const m = tinCo(x), c = cuaTin(x); if (!m || !duocGui(c)) return; if (!m.g && !m.tl) return thieuMa('trả lời kèm trích dẫn', c); moRoi(c.id, () => { thoiSua(); N().trich = { r: m.r, ai: m.self ? 'chính mình' : m.who || c.name, chu: (bieu(chuTag(m), c.id) || (m.kind === 'photo' && m.x.gif ? 'Ảnh động' : NHAN[m.kind]) || 'Tin').slice(0, 160), anh: (m.kind === 'photo' || m.kind === 'video') && !m.del ? 1 : undefined }; veSoan(); $('#draft').focus(); }); },
  tingoc: async x => { const j = await api(`goc?id=${encodeURIComponent(S.conv)}&r=${x}`); if (j.r) return moTin(S.conv, j.r); if (j.thu) return toast('Tin gốc đã bị thu hồi.'); toast(j.t ? `App chưa có tin gốc này, tin đó gửi ${tmf(j.t)}.` : 'Tin trích dẫn cũ này không ghi mã tin gốc nên app không tìm được.', null, 7000, j.gan ? ['Xem quanh lúc đó', () => moTin(S.conv, j.gan)] : undefined); },
  nhacten: () => { const x = $('#draft'); x.focus(); chen(/(^|\s)$/.test(x.value.slice(0, x.selectionStart)) ? '@' : ' @'); return timTen(); }, chonten: x => chonTen(Number(x)),
  aixem: async () => { const id = S.conv, d = await api(`daxem?id=${encodeURIComponent(id)}`), L = l => `<ul class="lines">${l.map(x => `<li class="moi">${av({ name: x.ten || '?', anh: x.anh || '' }, ' m')}<span class="grow">${esc(x.ten || 'Chưa rõ tên')}</span></li>`).join('')}</ul>`; if (S.conv === id) dlg('Tin cuối của bạn', `<h3>Đã xem (${d.ng.length})</h3>${L(d.ng)}${d.toi?.length ? `<h3>Đã nhận, chưa xem (${d.toi.length})</h3>${L(d.toi)}` : ''}`); },
  thtcn: () => { N().tca = !N().tca; veNhan(); $('#draft').focus(); },
  thmr: async () => { const id = S.conv, n = N(), d = S.nhan; if (n.tep.some(t => t.dang)) return toast('Đợi tệp tải lên xong rồi mở.'); await soanTu(d.r, n.tca ? 'tca' : 'tl', n.chu, n.tep.filter(t => t.id).map(({ id, name, size, anh }) => ({ id, name, size, anh }))); nhap[id] = MOI(); luuNhap(id, true); if (S.conv === id) veSoan(); },
  banghinh: (x, e) => bang(HINH.map(([t, l]) => `<h3 class="sm dim">${t}</h3><div class="hinh">${l.map(i => `<button data-a="chenhinh" data-v="${i}">${i}</button>`).join('')}</div>`).join(''), e.getBoundingClientRect().left, e.getBoundingClientRect().top, 'hinhs', true), chenhinh: x => chen(x),
  menutin: (x, e) => { const L = cumCua(e); return moMenuTin(dauCum(L), ...canh(e), { bo: L, ca: true }); }, thacx: (x, e) => { const m = tinCo(cuoiCum(cumCua(e))); if (!m?.g) return thieuMa('thả cảm xúc'); bang(hangCx(m), ...canh(e)); }, tlnhanh: (x, e) => AC.traloi(dauCum(cumCua(e))),
  tha: x => { anMenu(); const i = x.indexOf(' '); return api('cx', { r: Number(x.slice(0, i)), icon: x.slice(i + 1) }); },
  chepstk: async x => { await chep(x); toast(`Đã chép số tài khoản ${x}.`); }, qrnh: x => { const m = tinCo(x), n = m.x.nh; dlg('Quét để chuyển khoản', `<img class="qr2" src="/q/${m.r}" alt="Mã QR chuyển khoản"><p class="nhg"><b class="stk">${esc(n.stk)}</b><br>${esc([n.ten && `Ngân hàng ${n.ten}`, n.chu].filter(Boolean).join(', '))}</p><p class="sm dim">Mở app ngân hàng trên điện thoại, chọn quét mã QR. Xem lại tên người nhận trước khi chuyển.</p>`); },
  chepchu: x => { anMenu(); return CHEP(chuCua(tinCo(x))); }, chuanh: x => moAnh(x, 'chu'), dichanh: x => moAnh(x, 'dich'), dichtin: x => (trongKhung(x) ? dichTin([x]) : dichRieng(chuCua(tinCo(x)), cuaTin(x).id)), andich: x => { anMenu(); S.dich.delete(Number(x)); (S.boDich ??= new Set()).add(Number(x)); veDS(); },
  tocdo: () => { const t = { 1: 1.5, 1.5: 2, 2: 1 }[tocDo()]; localStorage['mm.toc'] = t; document.querySelectorAll('audio').forEach(a => { a.playbackRate = t; }); document.querySelectorAll('[data-a=tocdo]').forEach(b => { b.textContent = `${t}x`; }); for (const e of $('.ms')?.children || []) if ($('audio', e)) e.va = null; }, thoaichu: async x => { const r = Number(x); if (!trongKhung(x)) { toast('Đang nghe để chép ra chữ', null, 120_000); const { chu } = await api('thoai/chu', { r }); anToast(); return chu ? bangChu('Chữ trong tin thoại', chu) : toast('Không nghe ra chữ nào trong tin thoại này.'); } (S.nghe ??= new Set()).add(r); veDS(); try { const { chu } = await api('thoai/chu', { r }), m = tinCo(r); if (chu) { if (m) m.chu = chu; } else (S.cam ??= new Set()).add(r); } finally { S.nghe.delete(r); veDS(); } },
  nhactin: x => nhacTin(tinCo(x), cuaTin(x)), danhdau: async x => { anMenu(); const L = x.split(' ').map(tinCo), co = L.filter(m => m.sao); await api('sao', { r: (co.length ? co : L.slice(0, 1)).map(m => m.r), on: !co.length }); toast(co.length ? 'Đã bỏ đánh dấu.' : 'Đã đánh dấu, xem lại ở mục Việc.'); }, xoaminh: x => { anMenu(); xoaPhiaToi(x); }, xoaminh2: async x => { await api('xoaminh', { r: x.split(' ').map(Number) }); D.close(); thoiChon(); toast('Đã xoá ở phía mình.'); }, xoachung: x => { anMenu(); hoiXoa(x, 'xoachung2', 'Xoá $ với cả nhóm?', 'Không ai trong nhóm còn thấy nữa.', 'Xoá'); }, xoachung2: async x => { await api('xoachung', { r: x.split(' ').map(Number) }); D.close(); toast('Đã xoá với cả nhóm.'); },
  themsoan: (x, e) => { const r = e.getBoundingClientRect(); menu(THEM(S.c), r.left, r.top, '', true); }, kieuchu: () => { const e = $('#dinhdang'), mo = e.hidden; e.hidden = !mo; localStorage['mm.dd'] = mo ? '1' : '0'; $('[data-a=kieuchu]').setAttribute('aria-pressed', mo); if (mo) veKieu(); $('#draft').focus(); }, kieu: x => datKieu(x),
  khan: x => { anMenu(); N().khan = Number(x); veSoan(); $('#draft').focus(); }, guithe: () => { anMenu(); const id = S.conv; return chonThe(async uid => { await api('gui', { id, the: uid }); toast('Đang gửi danh thiếp.'); }); },
  laykho: () => { const id = S.conv, n = N(id); if (!duocGui()) return; if (n.sua) { anMenu(); return toast('Đang sửa tin. Bấm Gửi để xong, hoặc bấm X để thôi, rồi gửi tệp.'); } return layKho({ acc: S.c.acc, con: 20 - n.tep.length, xong: L => { n.tep.push(...L.map(t => ({ ...t, k: ++kn, xem: t.anh ? `/u/${t.id}` : '' }))); if (S.conv === id) { veKem(); veNutGui(); $('#draft')?.focus({ preventScroll: true }); } } }); },
  hengio: () => { anMenu(); if (!$('#draft').value.trim() && !N().tep.length) return toast('Soạn tin trước rồi mới hẹn giờ.'); dlg('Hẹn giờ gửi', `<form class="gap8" data-f="hengio"><p class="sm dim">App tự gửi tới ${esc(S.c.name)} đúng giờ, kể cả khi đã tắt máy này.</p>${oGio(0, true)}<p class="warn" role="alert" hidden></p><div class="row"><button class="b p">Hẹn gửi</button><button type="button" class="b" data-a="dong">Thôi</button></div></form>`); },
  dichsoan: () => { anMenu(); if (!$('#draft').value.trim()) return toast('Soạn tin trước rồi mới dịch.'); dlg('Dịch tin đang soạn', `<div class="row wrap">${Object.entries(TIENG).map(([k, t]) => `<button class="b" data-a="dichsoan2" data-v="${k}">${t}</button>`).join('')}</div>`); }, dichsoan2: async x => { D.close(); const id = S.conv, cu = N().chu; toast('Đang dịch', null, 60_000); const [d] = await dich([cu], { sang: x, conv: id }); if (S.conv !== id || N().chu !== cu) return; const kc = N().st; Object.assign(N(), { chu: d, st: [] }); veSoan(); luuNhap(); $('#draft').focus(); toast(`Đã dịch sang ${TIENG[x].toLowerCase()}, xem lại rồi gửi.`, () => { if (S.conv === id) { Object.assign(N(), { chu: cu, st: kc }); veSoan(); luuNhap(); } }); }, chepanh: x => chepAnh(x),
  suatin: x => { anMenu(); suaTin(x); }, thoisua: () => { thoiSua(); $('#draft')?.focus(); }, motele: x => { anMenu(); open(x, '_blank', 'noopener,noreferrer'); }, thuhoi: x => { anMenu(); const c = cuaTin(x.split(/[ |]/)[0]); hoiXoa(x, 'thuhoi2', 'Thu hồi $?', `Tin biến mất ở máy của mọi người trong cuộc trò chuyện. ${c.tg || c.ms || c.wx ? 'App cũng xoá theo.' : 'App vẫn giữ lại chữ đã gửi.'}`, 'Thu hồi'); }, thuhoi2: async x => { D.close(); const r = x.split(' ').map(Number); await api('thuhoi', { r }); toast(r.length > 1 ? `Đã thu hồi cả ${r.length} ảnh.` : 'Đã thu hồi.'); },
  denngay: x => { anMenu(); const h = day0(Date.now()), iso = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }, nut1 = (t, chu) => `<button type="button" class="b" data-a="toingay" data-v="${t}">${chu}</button>`; dlg('Đi tới ngày', `<form class="gap8" data-f="toingay"><div class="hr"><input type="date" name="ngay" required data-c="toingay" max="${iso(h)}" value="${iso(Number(x) || h)}" aria-label="Ngày"><button class="b p">Đi tới</button></div></form><div class="row wrap">${nut1(h - 7 * 864e5, 'Tuần trước')}${nut1(h - 30 * 864e5, 'Tháng trước')}${nut1(h - 365 * 864e5, 'Năm trước')}${nut1(1, 'Tin đầu tiên')}</div>`); }, toingay: x => toiNgay(Number(x)), cndich: async () => { const l = [...CN.keys()]; thoiChon(); await dichTin(l); }, cnxoa: () => xoaPhiaToi([...CN.keys()].join(' ')), 
  cot: () => { S.cotMo = !S.cotMo; if (innerWidth >= 1240) localStorage['mm.cot'] = S.cotMo ? '1' : '0'; moCot(); }, mocot: () => moTT(), timtrong: () => cot('tim'),
};
const hashVe = () => { const h = encodeURIComponent(`tin-${S.conv}`); if (location.hash.slice(1) === h) return detail(); location.hash = h; };
/** Nhảy tới tin đầu tiên của một ngày trong cuộc trò chuyện đang mở */
const toiNgay = async t => { const id = S.conv, m = await api(`toingay?id=${encodeURIComponent(id)}&t=${t}`); if (D.open) D.close(); if (!m.r) return toast('Cuộc trò chuyện này chưa có tin nào.'); if (t > 1 && m.ts < t) toast('Từ ngày đó tới nay không có tin nào, đang ở tin mới nhất.'); else if (t > 1 && day0(m.ts) !== day0(t)) toast(`Ngày đó không có tin, đang ở ${NGAY(m.ts).toLowerCase()}.`); moTin(id, m.r); };

/* ---------- chuột, chạm, phím ---------- */
const TB = document.createElement('div'); TB.className = 'tb';
document.addEventListener('pointerover', e => {
  if (e.pointerType !== 'mouse') return; const h = e.target.closest?.('#cuon .t .hang'), t = h?.closest('.t'); if (!t || !t.dataset.r) return; if (TB.parentNode === h) return;
  const L = t.dataset.r.split(' '), m = tinCo(dauCum(L)), g = hoiDuoc(m); TB.innerHTML = `${g ? nut('tlnhanh', 'traloi', 'Trả lời') : ''}${(g || (S.c.kenh && m?.g && !m.del && thaDuoc(S.c))) && !S.c.wx ? nut('thacx', 'cuoi', 'Thả cảm xúc') : ''}${m && chuyenDuoc(m) ? nut('chuyentiep', 'chuyen', L.length > 1 ? `Chuyển tiếp cả ${L.length} ảnh` : 'Chuyển tiếp', t.dataset.r) : ''}${nut('menutin', 'cham', 'Thao tác khác')}`; h.append(TB); TB.classList.remove('tr'); const b = TB.getBoundingClientRect(), k = $('#cuon').getBoundingClientRect(); TB.classList.toggle('tr', b.right > k.right - 4 || b.left < k.left + 4); // khung hẹp, bên cạnh hết chỗ thì nằm vào góc trong, khỏi bị cắt mất nút
});
// Đang chọn nhiều tin thì bấm vào đâu trên tin cũng là chọn
document.addEventListener('click', e => { if (!S.chon) return; const t = e.target.closest?.('#cuon .t[data-r]'); if (!t?.dataset.r) return; e.preventDefault(); e.stopPropagation(); chonCum(t.dataset.r.split(' '), e.target.closest('.pics [data-v]')?.dataset.v); }, true);
export const formSoan = async (k, d) => { if (k === 'toingay') { const t = new Date(`${d.ngay}T00:00:00`).getTime(); if (!(t > 0)) throw new Error('Chọn một ngày đã'); await toiNgay(t); return true; } if (k !== 'hengio') return false; const at = layGio(d.at); if (!(at > Date.now())) throw new Error('Giờ gửi phải sau lúc này'); const doi = await guiDi(at); D.close(); toast(doi === 'doi' ? `Tệp lên xong thì app đặt lịch gửi lúc ${hen(at)}, đừng tắt trang trước lúc đó.` : `Sẽ gửi lúc ${hen(at)}.`); return true; };
document.addEventListener('pointerdown', e => { if (S.xem && e.target.closest('#detail')) { S.xem = false; daDoc(); } });
document.addEventListener('input', e => { const x = e.target; if (x.id === 'draft') { daGo(); lam(timTen)(); lam(goiMau)(x); lam(goiDan)(N(), !!GT || $('#goiten')?.hidden === false); } else if (x.id === 'ctchu') { x.style.height = 'auto'; x.style.height = `${Math.min(x.scrollHeight + 2, 118)}px`; } });
// Bấm thanh định dạng thì ô soạn không mất chỗ đang bôi đen
document.addEventListener('mousedown', e => { if (e.target.closest?.('#dinhdang')) e.preventDefault(); });
document.addEventListener('change', e => { if (e.target.id === 'ftep') { taiLen([...e.target.files]); e.target.value = ''; } });
document.addEventListener('keydown', e => {
  if (e.target.id !== 'draft' || e.isComposing) return; if (phimMau(e) || (!GT && phimDan(e))) return e.preventDefault(); const kk = (e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && { b: 'b', i: 'i', u: 'u' }[e.key.toLowerCase()]; if (kk && S.c.type !== 2) { e.preventDefault(); return datKieu(kk); }
  if (GT) { if (['ArrowDown', 'ArrowUp'].includes(e.key)) { e.preventDefault(); GT.i = (GT.i + (e.key === 'ArrowDown' ? 1 : GT.L.length - 1)) % GT.L.length; return veTen(); } if (['Enter', 'Tab'].includes(e.key)) { e.preventDefault(); return chonTen(GT.i); } if (e.key === 'Escape') { e.preventDefault(); return anTen(); } }
  if (e.key === 'Escape' && N().sua) return thoiSua(); if (e.key === 'ArrowUp' && !e.target.value && !e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey && !N().sua) { const m = S.tin.findLast(m => suaDuoc(m)); if (m) { e.preventDefault(); return suaTin(m.r); } }
  if (e.key === 'Escape' && N().trich) { N().trich = null; return veSoan(); } if (e.key === 'Enter' && (e.ctrlKey || e.metaKey || (!e.shiftKey && !cham.matches && S.c.type !== 2))) { e.preventDefault(); lam(guiDi)(); }
});
document.addEventListener('paste', e => { if (!$('#draft') || !duocGui() || D.open || (e.target.matches?.('input,textarea') && e.target.id !== 'draft')) return; const F = [...(e.clipboardData?.files || [])]; if (!F.length || e.clipboardData.types.includes('text/plain')) return; e.preventDefault(); taiLen(F.map(f => /^image\.\w+$/.test(f.name) ? new File([f], tenAnh('anh', f.name.slice(6)), { type: f.type }) : f)); });
const coTep = e => $('#draft') && duocGui() && !D.open && e.dataTransfer?.types.includes('Files'); let thaT = 0;
document.addEventListener('dragover', e => { if (!e.dataTransfer?.types.includes('Files')) return; e.preventDefault(); const o = coTep(e) && e.target.closest('#detail'); e.dataTransfer.dropEffect = o ? 'copy' : 'none'; const t = $('.tha'); if (!t) return; t.hidden = !o; clearTimeout(thaT); thaT = setTimeout(() => { t.hidden = true; }, 400); });
document.addEventListener('drop', e => { if (!e.dataTransfer?.types.includes('Files')) return; e.preventDefault(); const t = $('.tha'); if (t) t.hidden = true; if (coTep(e) && e.target.closest('#detail')) taiLen([...e.dataTransfer.files]); });
document.addEventListener('error', e => { const x = e.target; if (x.tagName !== 'IMG' && x.tagName !== 'VIDEO' && x.tagName !== 'AUDIO') return; if (x.closest('.av')) return x.remove(); if (x.closest('.xk')) { if (x.classList.contains('xh')) x.remove(); return; } if (x.closest('.vid')) return x.remove(); if (x.closest('.qh')) { x.closest('.qh').classList.remove('qh'); return x.remove(); } if (x.classList.contains('dan')) return danHong(x); if (x.closest('.gbc')) return x.remove(); if (x.classList.contains('gbh')) { x.outerHTML = '<p>Zalo không còn giữ ảnh này.</p>'; return; } if (x.closest('#danbo')) { x.outerHTML = ic('dan'); return; } if (x.closest('.tl')) return x.remove(); if (x.closest('.xs')) { x.outerHTML = ic(x.dataset.kind === 'video' ? 'phat' : 'anh'); return; } if (x.closest('.lkh')) return x.closest('.lkh').remove(); if (x.closest('.oa')) { const o = x.closest('.oa'); o.classList.add('mat'); x.outerHTML = o.dataset.kind === 'video' ? ic('phat') : `${ic('anh')}<small>Chưa có ảnh</small>`; return; } if (x.closest('.ex')) { const o = x.closest('.ex'); if (o.dataset.ten) { o.outerHTML = hinhTep(o.dataset.ten); return; } o.className = `ex ${o.dataset.k}`; o.textContent = o.dataset.e; return; } if (x.closest('#dands,#gifds,#dangoi')) return x.closest('button').remove(); if (x.dataset.r) { const m = tinCo(x.dataset.r); if (m) lyDoMat(x.closest('button,.pt') || x, m); } }, true);
