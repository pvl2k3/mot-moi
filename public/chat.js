/* Một cuộc trò chuyện: khung tin, thanh soạn, xem ảnh. Cột thông tin nằm ở cot.js, chuyển tiếp nằm ở chuyen.js. */
import { $, D, H, NHAN, S, ST, THU, acc, anToast, api, av, back, canVao, nutNoi, bieu, bieuH, chep, chuaHuy, day0, dlg, dmy, esc, flat, hash, hm, ic, lam, link, mb, moTin, nut, so, tkc, tmf, toast } from './chung.js';
import { HINH, NHANH, doiMa } from './bieu.js';
import { xemAnh } from './anh.js';
import { coCuaRoi } from './cuaxem.js';
import { chipCx } from './camxuc.js';
import { anMenu, bang, canh, menu } from './chuot.js';
import { datGoi } from './neche.js';
import { bangChu, dichRieng, moMenuTin } from './menutin.js';
import { BONG, di, khop, roiCuoc } from './lui.js';
import { chuaCo, docLai, layTep, moTep, taiTep } from './xem.js';
import { ADC, dichSoan, dichTin, duoi, duoiNhom, giuDich, nhanNho, trongMan, tuDich, tuNhap, veGiu, veNutDich, vietSang } from './dichtin.js';
import { baoChu, boTam, chuThoai, conCho, quenHong, xinChu } from './thoaichu.js';
import { hen, layGio, nhacTin, oGio } from './nhac.js';
import { chonThe } from './nhom.js';
import { luuTheNH, nhChen } from './nganhang.js';
import { cauDS, nhanDau } from './nhan.js';
import { CN, anMau, catGhi, chonCum, dangGhi, goiMau, phimMau, thoiChon, veGhi, veLaiChon, vuaGhi } from './nhanh.js';
import { DOI, baoHong, boDoi, catDoi, hoiSo, maMoi, nguoiNhan, phut, soMoi, veDoi, xoaDoi } from './guihong.js';
import { chuaCu, doi, nav, nhanDem, rows, veRows } from './app.js';
import { baoThieu } from './thieu.js';
import { bamTep, banKhi } from './banmoi.js';
import { camSan, catSan, hetCam, layMoi, laySan, soDoi, xoaSan } from './cuocnho.js';
import { chuaKhoa, khiMo, matNeuRa } from './khoaman.js';
import { hoiTC, truyCua } from './truycap.js';
import { bangLai, cot, kinMs, moCot, moTT, napCot, thanhVien, veCot } from './cot.js';
import { chuRoi, dieuKhien, ghimSan, napGhim, veGhim } from './hoithoai.js';
import { mayPhat, nutToc, tocDo, vePhat } from './phat.js';
import { MAU, batGo, cat, chuRong, dat, dinhDang, dongCua, du, lopCua, theo, xoaKieu } from './kieu.js';
import { dayLen, thoi } from './tailen.js';
import { DAI, MUC, chia, tach, vua } from './tach.js';
import { KIN_AI, META_AI, mucGoi, timGoi, trongLink, tuGoi, vuongIm, xepGoi } from './goims.js';
import { TEN_CHUP, chupVe, coChup, veAnh } from './ve.js';
import { veGoi } from './ghiam.js';
import { dangSoan, moNhap, nhacTep, soanTu, thuGui } from './thu.js';
import { ADOC, chonMo, ganKhung, than1 } from './docthu.js';
import { hinhTep } from './loaitep.js';
import { moThuMuc, nutTep } from './taive.js';
import { chuyenDuoc, coChuyen } from './chuyen.js';
import { danBang } from './danbang.js';
import { layKho } from './laykho.js';
import { anGoiDan, danCho, danHong, danTin, giuGoi, goiDan, phimDan } from './nhandan.js';
import { chanBot, epTraLoi, ganTme, gioiThieu, kieuBot, linkTg, nutBan, veBot } from './bot.js';
import { moVietLai } from './vietlai.js';

let dSeq = 0, dConv = null; const nhap = {}, MOI = () => ({ chu: '', st: [], trich: null, tep: [], tag: [], khan: 0, tca: false, tl: null, goc: '', ts: 0 });
export const N = (id = S.conv) => nhap[id] ??= MOI();
/** Ô trả lời nhanh dưới thư: có chữ hay tệp rồi thì gắn chặt với thư đang ghi ở dòng "Tới" (n.tl), thư khác có về cũng không đổi người nhận. Chưa viết gì thì đi theo thư vừa về. */
/* Máy chủ bản cũ (đang lên bản mới hay vừa quay về bản trước) không biết tới số thư, nó luôn gửi cho thư cuối, nên lúc đó dòng "Tới" cũng phải theo thư cuối */
const coTl = () => !!S.nhan && ('ai' in S.nhan || 'self' in S.nhan), tlDang = () => (S.nhan && !coTl() ? S.nhan : nhap[S.c?.id]?.tl /* không gọi N(): đang đổi cuộc mà tạo sẵn ô trống cho cuộc mới thì nháp trên máy chủ của nó không hiện ra */ || S.nhan), buocTl = () => { const n = N(); if (!n.tl && coTl() && S.c?.type === 2 && S.c.id === S.conv && S.nhan?.r && (n.chu.trim() || n.tep.length)) n.tl = S.nhan; };
export const xoaNhap = () => { for (const k in nhap) delete nhap[k]; BIET.clear(); xoaSan(); xoaDoi(); };
/** Nháp chữ lưu trên máy chủ để sang máy khác vẫn thấy. Tệp đính kèm dở thì chỉ nằm ở máy này. doan: xem nhanNhap, còn đang đợi nháp của máy chủ thì chưa ghi, kẻo đè mất nháp gõ ở máy khác. */
/* n.ts, n.goc: giờ lưu và chữ của bản đang trùng với máy chủ. n.cho: đang đợi lưu, n.gui: đang lưu, n.luc: lần lưu cuối xong lúc nào. MAY: riêng từng trang, để máy chủ biết nháp nào của ai. */
const MAY = Math.random().toString(36).slice(2) + Date.now().toString(36); let soLuu = 0;
const hNhap = {}, noNhap = new Set(); export const luuNhap = (id = S.conv, ngay = false) => { clearTimeout(hNhap[id]); const f = () => { const n = N(id), c = S.ds.find(c => c.id === id); n.cho = false; if (n.sua) return; if (n.doan !== undefined) { if (S.conv === id) { n.cho = true; hNhap[id] = setTimeout(f, 700); return; } n.tu = n.doan || undefined; /* giữ tới khi lưu được: lần lưu hỏng thì lần sau vẫn phải nói là viết tiếp từ câu nào */ delete n.doan; } const chu = n.chu, stt = ++soLuu; n.gui = (n.gui || 0) + 1; if (c) c.nhap = n.chu.trim().slice(0, 120) || undefined; api('nhap', { id, chu: n.chu, st: n.st, trich: n.trich, tag: n.tag, dich: n.dich && { cu: n.dich.cu, st: n.dich.st, sang: n.dich.sang, ra: n.dich.ra }, tl: n.tl?.r, tca: n.tca || undefined, may: MAY, so: stt, ts: n.ts, tu: n.tu }).then(r => { if (stt > (n.stt || 0)) { n.tu = undefined; n.stt = stt; n.goc = chu; n.ts = r.ts ?? n.ts; } }).finally(() => { n.gui--; n.luc = Date.now(); }).catch(e => { if (e.st === 423) noNhap.add(id); /* vừa gõ xong thì cửa sổ kia bấm khoá: mở khoá rồi cất lại */ if (e.st < 500 || $('#app').hidden) return; clearTimeout(hNhap[id]); hNhap[id] = setTimeout(() => nhap[id] && !$('#app').hidden && f(), 4000); /* bỏ luôn thì tải lại trang là mất chữ, hoặc câu đã gửi hiện lại trong ô soạn như chưa gửi */ }); }; if (ngay) f(); else { N(id).cho = true; hNhap[id] = setTimeout(f, 700); } };
/** Nháp này y hệt bản đã lưu, không có gì gõ thêm ở máy này */
const sach = n => !n.sua && !n.cho && !n.gui && n.doan === undefined && !n.tep.length && n.chu === n.goc;
/** Có được gửi và thao tác trên Zalo từ cuộc trò chuyện này không */
export const duocGui = (c = S.c) => !!c?.gui && ST.set.gui;
/** Telegram cho sửa tin mình gửi trong 48 giờ đầu; Tin nhắn đã lưu thì lúc nào cũng được */
export const suaDuoc = (m, c = S.c) => !!m && m.self && !m.del && !!c.tg && duocGui(c) && !!m.g && !m.x.ct && !m.x.mk && (m.kind === 'text' || (['photo', 'file', 'video'].includes(m.kind) && !!m.text)) && (Date.now() - m.ts < 1728e5 || acc(c.acc).may === c.id);
/** Tên nền tảng của cuộc trò chuyện đang mở, để câu chữ không nói nhầm */
export const NEN = (c = S.c) => (c.tg ? 'Telegram' : c.ms ? 'Messenger' : c.wx ? 'WeChat' : 'Zalo');
const cham = matchMedia('(pointer:coarse)');

/* ---------- vẽ tin ---------- */
/** Cuộc này đang chờ mình trả lời (1), đã bỏ khỏi Chờ trả lời (0), hay không có gì để trả lời (null) */
export const canXong = c => (c.last_ts && !c.bot && !c.kenh && (c.type !== 1 ? !c.last_self : c.goi) ? Number(!(c.xong >= (c.type === 1 ? c.goi : c.last_ts))) : null), chuXong = k => (k ? 'Không cần trả lời' : 'Đưa lại vào Chờ trả lời');
export const nutXong = c => { const k = canXong(c); return k === null ? '' : `<button class="b" data-a="xong" data-v="${k || ''}">${chuXong(k)}</button>`; };
/** c.kenh: 1 là kênh Telegram chỉ đọc, 2 là kênh mình đăng bài được. Bài trong kênh là lời của kênh, không phải của một người. */
const nhieuNg = c => c.type === 1 && !c.kenh;
/** Số lớn viết gọn như các app: 1,2K, 3,4M */
const gon = n => (n < 1000 ? so(n) : `${(n < 1e6 ? n / 1e3 : n / 1e6).toFixed(1).replace('.0', '').replace('.', ',')}${n < 1e6 ? 'K' : 'M'}`);
export const phu = c => c.kenh ? (c.theo ? `${so(c.theo)} người theo dõi` : 'Kênh Telegram') : c.type === 1 && (c.tv || S.tai) ? (c.tv ? `${so(c.tv)} thành viên` : '') : c.type === 2 ? (c.n > 1 ? `${so(c.n)} thư` : '') : `${so(c.n)} tin`;
/** Ảnh đại diện bấm được, mở bảng thông tin của người đó. Cloud của tôi và nhóm thì để yên. */
export const avNg = (o, uid, ten, k = '') => (o.anh === 'may' || o.type ? av(o, k) : `<button type="button" class="avb" data-a="xemng" data-v="${esc(uid || '')}" data-n="${esc(ten)}" aria-label="Xem thông tin của ${esc(ten)}" title="Xem thông tin">${av(o, k)}</button>`);
/** Mã người của một cuộc trò chuyện riêng */
export const uidR = c => (c.type === 0 ? c.id.split(':')[2] : '');
/** Ảnh và tên ở đầu cuộc trò chuyện. Ảnh của một người thì mở thông tin người đó, còn lại mở cột thông tin bên phải. */
const chuCot = c => (c.kenh ? 'Xem thông tin kênh' : c.type === 1 ? 'Xem thông tin nhóm' : c.type === 2 ? 'Xem thông tin thư' : 'Xem thông tin cuộc trò chuyện');
const dauAv = c => (c.type || c.anh === 'may' ? `<button type="button" class="avb${c.type === 1 ? ' avn' : ''}" data-a="mocot" aria-label="${chuCot(c)}" title="${chuCot(c)}">${av(c)}</button>` : avNg(c, uidR(c), c.name));
const LUI = BONG ? `<button class="back" data-a="bongds" aria-label="Xem và tìm trò chuyện khác" title="Xem và tìm trò chuyện khác">${ic('lui')}</button>` : `<button class="back" data-a="luive" aria-label="Quay lại">${ic('lui')}</button>`;
const dau = c => S.tai && !c.name ? `<header class="dh">${LUI}<div class="grow"><h1 class="dim">Cuộc trò chuyện</h1></div></header>` : `<header class="dh${c.type === 2 ? ' dhth' : ''}">${LUI}${c.type === 2 ? '' : dauAv(c)}<div class="grow"><h1><button type="button" class="h1b" data-a="mocot" title="${chuCot(c)}">${esc(c.name)}</button></h1><span class="sm dim row">${tkc(c.acc)}<span id="tcap">${truyCua(c)}</span>${c.cty ? `<span class="ctyd" title="${esc(c.cty)}">${esc(c.cty)}</span>` : ''}${c.type === 1 ? `<button type="button" class="h1b" data-a="${c.tv ? 'motv' : 'mocot'}" title="${c.tv ? 'Xem danh sách thành viên' : chuCot(c)}">${c.kenh && c.theo ? `${gon(c.theo)} theo dõi` : phu(c)}</button>` : c.type ? `<span>${phu(c)}</span>` : c.bot ? '<span>bot</span>' : ''}${nhanDau(c)}${c.tat ? `<span class="tatb" title="Đã tắt thông báo">${ic('tat')}<span>Đã tắt thông báo</span></span>` : ''}</span></div>${dangCho() ? '' : nutXong(c)}${c.type === 0 && acc(c.acc).goi ? nut('goidien', 'goi', 'Gọi thoại', c.id) : ''}${c.moi && !c.rac ? nut('mailrac', 'xoa', 'Xoá thư', c.id) : ''}${nut('timtrong', 'tim', 'Tìm trong cuộc trò chuyện')}${nut('htmenu', 'cham', 'Thao tác với cuộc trò chuyện')}${nut('cot', 'cot', 'Thông tin cuộc trò chuyện')}</header>`;
export const veDau = () => { const e = S.c && $('.dh'), d = S.c && $('#draft'); if (e) e.outerHTML = dau(S.c); if (d && d.placeholder !== moiSoan(S.c)) { d.placeholder = moiSoan(S.c); cao(); } };
const moiSoan = c => (c.kb?.goi ? c.kb.goi : c.type !== 2 ? `Nhập tin nhắn tới ${c.name}` : tlDang()?.toi?.length ? `Trả lời ${tlDang().toi.map(v => v.ten || (v.dc.length > 32 ? tlDang().ai || v.dc.split('@')[1] : v.dc)).join(', ')}` : 'Viết trả lời nhanh');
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
const theNH = m => { const n = m.x.nh; return `<div class="nhc"><div class="nhc1"><span class="sm dim">${n.ten ? `Ngân hàng ${esc(n.ten)}` : 'Tài khoản ngân hàng'}</span><b class="stk">${esc(n.stk)}</b>${n.chu ? `<span>${esc(n.chu)}</span>` : ''}<span class="nhc2"><button class="lk" data-a="chepstk" data-v="${esc(n.stk)}">${ic('chep')}Chép số</button><button class="lk" data-a="nkluut" data-v="${m.r}" title="Lưu vào danh sách tài khoản ngân hàng của bạn">${ic('dau')}Lưu lại</button></span></div>${n.qr ? `<button class="nhq" data-a="qrnh" data-v="${m.r}" title="Phóng to mã QR"><img src="/q/${m.r}" width="96" height="96" loading="lazy" decoding="async" alt="Mã QR chuyển khoản"></button>` : ''}</div>`; };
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
const RONG = () => `<span class="dim">${NEN()} gửi tin này mà không kèm nội dung nào để hiện</span>`;
/** Nội dung một tin. gio: chữ giờ đặt được vào trong bong bóng */
const than = (m, gio = '') => {
  const x = m.x, q = trich(m), B = (h, k = '') => `<div class="bub${k}${m.del ? ' gone' : ''}">${q}${h}${gio}</div>`, Q = q ? `<div class="bub qle">${q}</div>` : '';
  switch (m.kind) {
    case 'file': return chung(q, tep(m.r, 0, { name: x.name || m.text || 'Tệp', size: x.size, st: m.tep?.[0]?.st, that: m.tep?.[0]?.name }), chuKem(m) && chu(m), gio, ' tf');
    case 'video': return chung(q, S.phat?.has(m.r) ? `<video controls preload="metadata" src="/f/${m.r}" data-r="${m.r}"></video>` : `<button class="vid" data-a="phatv" data-v="${m.r}" aria-label="Phát video"><img src="/t/${m.r}${x.pid ? `?${x.pid}` : ''}" loading="lazy" decoding="async" alt=""><span class="nph">${ic('phat')}</span><small hidden></small></button>`, m.text && chu(m), gio);
    case 'voice': return `<div class="bub thoai">${q}<div class="row">${mayPhat(`/f/${m.r}`, { r: m.r, dur: x.dur })}${nutToc()}</div>${m.text ? `<p>${chu(m)}</p>` : ''}${chuThoai(m)}${gio}</div>`;
    case 'link': return B(`${x.hinh && /^https?:/.test(x.url || '') ? `<a class="lkh" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer"><img src="/t/${m.r}" loading="lazy" decoding="async" alt=""></a>` : ''}${link(m.text)}${x.mota ? `\n<span class="sm dim">${esc(x.mota)}</span>` : ''}${x.url && !m.text.includes(x.url) ? `\n${link(x.url)}` : ''}`);
    case 'call': return veGoi(m, gio);
    case 'loc': return B(`Vị trí: ${esc(m.text)}${/^https?:/i.test(x.url || '') ? `<br><a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">Mở bản đồ</a>` : ''}`);
    case 'card': return B(danhThiep(m));
    case 'poll': return B(x.viec === 'vote' ? `<span class="dim">Đã chọn trong bình chọn</span> ${esc(m.text)}` : `<span class="sm dim">${x.viec === 'close' ? 'Bình chọn đã đóng' : 'Bình chọn'}</span>\n<b>${esc(m.text)}</b>${x.pid && S.c.qr ? `<button class="b w" data-a="xempoll" data-v="${Number(x.pid)}">Xem và chọn</button>` : ''}`);
    case 'note': return B(`<span class="sm dim">Nhắc hẹn trên Zalo</span>\n<b>${esc(m.text)}</b>`);
    case 'sticker': { const h = danTin(m); return h ? `${Q}${h}` : m.text ? `${Q}<div class="to">${esc(m.text)}</div>` : B('<span class="dim">Nhãn dán</span>'); }
    case 'mail': return than1(m, { nhieu: S.tin.length > 1, gui: duocGui() });
    case 'other': return x.nh ? B(theNH(m)) : x.the === 'nh' ? B(`<b>Tài khoản ngân hàng</b>\n<span class="sm dim">${x.mat ? 'Zalo đã xoá nội dung thẻ này trên máy chủ, app không lấy lại được. Mở Zalo trên điện thoại để xem.' : 'Đang lấy số tài khoản từ Zalo'}</span>`) : m.text ? B(chu(m)) : B(RONG());
    default: return m.kind === 'text' && chuRong(m.text) && NEN() === 'Zalo' ? B(RONG()) : m.reply || !chiHinh(m.text) ? B(chu(m)) : `<div class="to">${link(m.text, 0, S.conv)}</div>`;
  }
};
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
/** Thư này đang có bản trả lời viết dở. Nháp đang hẹn giờ hay gửi hỏng thì cuối cuộc đã có dòng riêng. */
const nhapCuoc = () => { const co = new Set(); return (ST?.thuDau?.tl || []).filter(d => d.conv === S.c.id && !d.st && !co.has(d.r) && co.add(d.r) && !dangSoan(d.id)); };
const nhapTl = r => { const d = nhapCuoc().find(d => d.r === r); return d && { k: `nt${r}`, cls: 'thnt', a: `${ic('but')}<span class="grow mot">Thư trả lời đang viết dở${d.chu ? `<span class="dim">: ${esc(d.chu)}</span>` : ''}</span><button class="lk" data-a="thmo" data-v="${esc(d.id)}">Mở tiếp</button>` }; };
S.veNhapThu = () => { if (S.c?.type === 2 && !S.tai && $('.ms')) veDS(); };
const muc = () => {
  const o = [], T = xepCum(S.tin.filter(m => !m.x.an)), mail = S.c.type === 2, nhay = S.vachO?.r === S.nhay ? 0 : S.nhay /* nhảy tới tin chưa đọc thì đã có vạch, khỏi viền */; let d = 0, truoc = null, iv = T.findIndex(m => m.r === S.vach); while (iv > 0 && T[iv].bo && T[iv - 1].bo === T[iv].bo && motNg(T[iv - 1], T[iv])) iv--; const vach = T[iv]?.r; // vạch "Tin chưa đọc" đứng trước cả cụm, không cắt đôi cụm
  for (let i = 0; i < T.length;) {
    const m = T[i], g = [m]; if (mail) { i++; const nh = nhapTl(m.r); if (nh) o.push(nh); const mo = T.length < 2 || S.moT.has(m.r); o.push({ k: `m${m.r}`, r: m.r, cls: `t thu${m.self ? ' me' : ''}${mo ? '' : ' gon'}${m.r === nhay ? ' hit' : ''}`, a: than(m, ''), b: mo ? `${(m.x.files || []).length ? `<div class="tepth">${m.x.files.map((f, i) => tep(m.r, i, { ...f, thu: true, st: m.tep?.find(z => z.i === i)?.st, that: m.tep?.find(z => z.i === i)?.name })).join('')}</div>` : ''}${duoi(m)}${m.sao || m.nv ? `<span class="gio dd">${m.sao ? `${ic('dau')}Đã đánh dấu` : ''}${m.nv ? `${ic('gio')}Có nhắc việc` : ''}</span>` : ''}` : '' }); continue; }
    if (day0(m.ts) !== d) { d = day0(m.ts); o.push({ k: `d${d}`, cls: 'day', a: `<button data-a="denngay" data-v="${d}" title="Đi tới ngày khác">${NGAY(m.ts)}</button>` }); truoc = null; } if (m.r === vach) { o.push({ k: 'vach', cls: 'vach', a: 'Tin chưa đọc' }); truoc = null; }
    if (m.x.ht && (m.kind === 'other' || m.kind === 'note')) { i++; o.push({ k: `m${m.r}`, r: m.r, cls: `hth${m.r === nhay ? ' hit' : ''}`, a: dongBao(m) }); truoc = null; continue; } // Zalo báo ai vào nhóm, ai ghim tin: không phải lời người nào nói
    if (m.kind === 'photo' && !m.del) for (let k; (k = T[i + g.length])?.kind === 'photo' && !k.del && (!k.reply || k.reply.g === m.reply?.g) && motNg(k, m) && cungBo(g.at(-1), k) && k.r !== vach && day0(k.ts) === d;) g.push(k);
    if (new Set(g.map(x => x.text).filter(Boolean)).size > 1) g.length = 1; // mỗi ảnh một câu riêng thì để riêng từng ảnh
    i += g.length; const cuoi = g.at(-1), sau = T[i], mo = !truoc || khac(truoc, m), het = !!S.c.kenh || !sau || khac(cuoi, sau) || day0(sau.ts) !== d || sau.r === vach, ai = m.who || (nhieuNg(S.c) ? 'Chưa rõ tên' : S.c.name), gio = `<small class="gio" title="${esc(tmf(cuoi.ts))}">${S.c.kenh ? kyXem(cuoi) : ''}${hm(cuoi.ts)}</small>`, anh = m.kind === 'photo', ch = anh ? g.find(x => x.text) : null, trongBong = !!ch || chuKem(m) || (TRONG.has(m.kind) && !(m.kind === 'text' && !m.reply && chiHinh(m.text)));
    const noi = anh ? chung(trich(m), `<div class="pics n${Math.min(3, g.length)}">${g.map(x => `<button data-a="pic" data-v="${x.r}" aria-label="Mở ảnh"><img loading="lazy" decoding="async" src="/v/${x.r}${x.x.pid ? `?${x.x.pid}` : ''}" data-r="${x.r}"${khung(x.x.w, x.x.h)} alt="Ảnh gửi lúc ${hm(x.ts)}">${x.x.goc ? '<span class="agoc" title="Ảnh gốc, giữ nguyên chất lượng">Gốc</span>' : ''}</button>`).join('')}</div>`, ch && chu(ch), het ? gio : '') : than(m, het && trongBong ? gio : '');
    const co = g.some(x => x.sao || x.nv) ? `<span class="gio dd">${g.some(x => x.sao) ? `${ic('dau')}Đã đánh dấu` : ''}${g.some(x => x.nv) ? `${ic('gio')}Có nhắc việc` : ''}</span>` : '', dc = duoiNhom(g);
    const dd = m.self && !S.c.kenh && !T.slice(i).some(x => !laBao(x)) && !cuoi.x.hong && !S.cho.some(x => x.st !== 'hen') && !S.conMoi ? daToi() : '';
    o.push({
      k: `m${Math.min(...g.map(x => x.r))}`, r: g.map(x => x.r).join(' '), cls: `t${m.self ? ' me' : ''}${mo ? ' mo' : ''}${g.some(x => x.r === nhay) ? ' hit' : ''}`,
      a: `${m.self ? '' : `<span class="cot">${!mo ? '' : S.c.kenh ? dauAv(S.c) : avNg({ name: ai, anh: m.anh || (S.c.type ? '' : S.c.anh) }, m.u || uidR(S.c), m.who || (S.c.type ? '' : S.c.name))}</span>`}<div class="n">${mo && !m.self && nhieuNg(S.c) ? `<span class="ten" data-a="xemng" data-v="${esc(m.u || '')}" data-n="${esc(m.who || '')}">${esc(ai)}</span>` : ''}${m.x.ct ? `<span class="ctu sm dim">${ic('chuyen')}${m.x.ct === '1' ? 'Tin chuyển tiếp' : `Chuyển tiếp từ ${esc(m.x.ct)}`}</span>` : ''}<div class="hang">${noi}${COTEP.has(m.kind) && chuyenDuoc(m) ? nut('chuyentiep', 'chuyen', g.length > 1 ? `Chuyển tiếp cả ${g.length} ảnh` : 'Chuyển tiếp', g.map(x => x.r).join(' '), ' cts') : ''}</div>${g.map(nutBan).join('')}${dc}</div>`,
      b: `${chipCx(g)}${co}${cuoi.x.sua && !m.del ? '<span class="gio">Đã sửa</span>' : ''}${g.some(x => x.x.hong) ? '<span class="gio warn">Bot báo chưa gửi được, xem lại trong Telegram</span>' : ''}${m.x.khan ? `<span class="gio warn">${m.x.khan === 2 ? 'Khẩn' : 'Quan trọng'}</span>` : ''}${m.del ? `<span class="gio">${m.self ? 'Bạn' : 'Người gửi'} đã thu hồi tin này</span>` : ''}${het && !trongBong ? gio : ''}${S.c.kenh ? binhLuan(g) : ''}${dd ? `<span class="gio toi">${dd}</span>` : ''}`,
    }); truoc = cuoi;
  }
  if (mail) for (const d of nhapCuoc()) if (!T.some(m => m.r === d.r)) o.push(nhapTl(d.r)); // thư cũ hơn phần đang tải
  for (const g of [...S.cho, ...DOI.filter(d => d.conv === S.c.id && !(d.st === 'di' && d.b.at) && !(d.ma && S.cho.some(x => x.x?.ma === d.ma)))]) {
    const x = g.x || {}, F = x.tep || [], anh = F.filter(f => f.anh), khacF = F.filter(f => !f.anh);
    const con = g.het ? Math.max(0, Math.ceil((g.het - Date.now()) / 1000)) : 0, tr = x.trichChu ? `<div class="q"><span>${esc(x.trichChu)}</span></div>` : '', k1 = bieuKieu(g.text, x.st), P = g.text ? chia(k1.text, k1.st, x.tag, mucGui()) : [], cc = g.text ? chu({ kind: 'text', text: k1.text, x: { st: k1.st } }) : '', bong = P.length > 1 ? P.map((p, i) => `<div class="bub">${i ? '' : tr}${chu({ kind: 'text', text: p.text, x: { st: p.st } })}</div>`).join('') : cc || tr ? `<div class="bub">${tr}${cc}</div>` : '';
    // Chữ có đi chung với ảnh hay tệp không: Telegram và Messenger luôn có, Zalo chỉ khi gửi đúng một ảnh, WeChat thì không bao giờ. Khung chờ phải giống hệt cái người nhận sẽ thấy.
    const gop = F.length > 0 && !x.thoai && P.length < 2 && (S.c.ms || (S.c.tg ? g.text.length <= 1000 : S.c.type !== 2 && !S.c.wx && anh.length === 1 && !khacF.length && !tr)), hA = anh.length ? `<div class="pics n${Math.min(3, anh.length)}">${anh.map(f => `<span><img src="${esc(f.xem || `/u/${f.id}`)}"${khung(f.w, f.h)} alt="${esc(f.name)}"></span>`).join('')}</div>` : '', hF = khacF.map(f => (x.thoai && g.F?.[0]?.nghe ? `<div class="bub thoai"><div class="row">${mayPhat(g.F[0].nghe, { dur: x.thoai * 1000 })}</div></div>` : `<div class="file">${x.thoai ? ic('mic') : hinhTep(f.name)}<span>${x.thoai ? 'Tin thoại' : esc(f.name)}<small>${x.thoai ? phut(x.thoai) : mb(f.size)}</small></span></div>`));
    o.push({
      k: `g${g.id}`, cls: `t me cho${['loi', 'hong'].includes(g.st) ? ' hong' : ['hen', 'giu'].includes(g.st) ? ' hg' : ''}`,
      a: `<div class="n"><div class="hang">${x.dan ? danCho(x.dan) : ''}${x.gif ? `<div class="pics n1"><span><img src="/g/${esc(x.gif.id)}"${khung(x.gif.w, x.gif.h)} alt="Ảnh động"></span></div>` : ''}${x.the ? `<div class="bub">Danh thiếp: ${esc(x.theTen || '')}</div>` : ''}${gop ? (hA ? chung(tr, hA, cc) : chung(tr, hF.shift(), cc, '', ' tf')) : `${bong}${hA}`}${hF.join('')}</div></div>`,
      b: g.st === 'loi' ? `<span class="warn sm">Chưa gửi được: ${esc(g.err || 'lỗi không rõ')}</span><button class="lk" data-a="guilai" data-v="${g.id}">Gửi lại</button>${x.trichChu ? `<button class="lk" data-a="guilai" data-v="${g.id} khong">Gửi không trích dẫn</button>` : ''}<button class="lk" data-a="guibo" data-v="${g.id}">Bỏ</button>` : g.st === 'cho' && con ? `<span class="gio">Gửi sau ${con} giây</span><button class="lk" data-a="guihuy" data-v="${g.id}">Huỷ</button>` : g.st === 'hen' ? `<span class="gio dd">${ic('gio')}Tự gửi lúc ${hen(g.at)}</span><button class="lk" data-a="hendoi" data-v="${g.id} ${g.at}">Đổi giờ</button><button class="lk" data-a="hengui" data-v="${g.id}">Gửi ngay</button><button class="lk" data-a="guihuy" data-v="${g.id}">Huỷ</button>` : g.st === 'len' ? `<span class="gio tien">${tienLen(g)}</span><button class="lk" data-a="doihuy" data-v="${g.id}">Huỷ</button>` : g.st === 'hong' ? `<span class="warn sm">Chưa ${g.b?.at ? 'hẹn gửi' : 'gửi'} được: ${esc(g.err || 'lỗi không rõ')}</span><button class="lk" data-a="doilai" data-v="${g.id}">Gửi lại</button>${g.sua ? `<button class="lk" data-a="doisua" data-v="${g.id}">Sửa</button>` : ''}<button class="lk" data-a="doihuy" data-v="${g.id}">Bỏ</button>` : g.st === 'giu' ? `<span class="gio dd">${ic('mic')}Ghi âm chưa gửi</span><button class="lk" data-a="doilai" data-v="${g.id}">Gửi</button><button class="lk" data-a="doihuy" data-v="${g.id}">Bỏ</button>` : g.tien?.[2] ? `<span class="gio">Đang gửi${g.tien[0] < g.tien[1] ? ` phần ${g.tien[0] + 1} trên ${g.tien[1]}` : ''}</span>${g.tien[0] < g.tien[1] - 1 ? `<button class="lk" data-a="guihuy" data-v="${g.id}">Dừng</button>` : ''}` : g.tien?.[1] ? `<span class="gio tien">${g.tien[0] >= g.tien[1] ? `${NEN()} đang ghép tệp` : `Đang gửi lên ${NEN()} ${Math.floor(g.tien[0] / g.tien[1] * 100)}%, ${mb(g.tien[0]) || '0 MB'} trên ${mb(g.tien[1])}`}<progress max="${g.tien[1]}" value="${g.tien[0]}"></progress></span>${g.tien[0] < g.tien[1] ? `<button class="lk" data-a="guihuy" data-v="${g.id}">Huỷ</button>` : ''}` : '<span class="gio">Đang gửi</span>',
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
/** S.tai: tin của cuộc này chưa về. tai là đang tải, cham là đợi lâu, loi là tải hỏng và đang tự thử lại. san: đang hiện tạm bản giữ sẵn (cuocnho.js), câu trả lời của máy chủ chưa về nên chưa tính là đã đọc, chưa ghi nháp. */
const dangCho = () => S.tai && S.tai !== 'san';
const choTin = () => { const t = S.c.type === 2 ? 'thư' : 'tin'; return S.tai === 'tai' ? `<p class="dim dangtai">Đang tải ${t}<span class="dots"></span></p>` : `<p>${S.tai === 'loi' ? `Chưa tải được ${t}.` : `Mạng chậm, vẫn đang tải ${t}.`}</p><button class="b" data-a="molai">Thử lại</button>`; };
const trongTin = () => { if (dangCho()) return choTin(); const a = acc(S.c.acc), g = S.c.type === 1; if (S.c.kenh) return `<p>${S.c.cuHon ? 'Đang lấy bài gần đây của kênh.' : 'Kênh này chưa có bài nào.'}</p>`; if (S.c.bot && !S.c.cuHon) return gioiThieu(S.c); return `<p>${g ? S.c.cuHon ? 'Đang lấy tin gần đây của nhóm.' : `${NEN()} không trả về tin nào của nhóm này.` : (S.c.tg || S.c.ms || S.c.wx) && S.c.cuHon ? 'Đang lấy tin gần đây.' : 'App chưa có tin nào với người này.'}</p>${chuaCu(a) && !(g && S.c.cuHon) ? `<p class="sm dim">Tin cũ nằm trong điện thoại, lấy một lần là về hết các cuộc trò chuyện.</p><button class="b" data-a="laycu" data-v="${a.id}">Lấy tin cũ</button>` : ''}`; };
export const veDS = () => { const u = $('.ms'); if (!u) return; const co = S.tin.length || S.cho.length || DOI.some(d => d.conv === S.c.id); va(u, [...(dangCho() || !co ? [{ k: 'trong', cls: 'trong', a: trongTin() }] : []), ...(co ? muc() : [])]); $('#detail [data-a=cu]').hidden = !S.tin.length || (S.het && !S.c.cuHon); if (S.c.type !== 2) xepTep(); veXuong(); henCho(); veLaiChon(); tuDich(); tuNghe(); if (S.c.type === 2) ganKhung(); };
/** Tin thoại đang nằm trên màn hình mà chưa có chữ thì tự chép, tin dưới cùng trước */
let hNghe = 0, ngheCuoc = ''; const tuNghe = () => { clearTimeout(hNghe); if (S.conv !== ngheCuoc) { ngheCuoc = S.conv; boTam(); } if (S.tai || !conCho(S.tin)) return xinChu('chat', []); hNghe = setTimeout(() => { const id = S.conv, M = new Map(S.tin.map(m => [m.r, m])); if (id && !S.tai && S.c?.id === id) xinChu('chat', trongMan().map(r => M.get(r))); }, 80); };
document.addEventListener('thoaico', e => { const { r, chu } = e.detail, m = S.tin.find(m => m.r === r); if (!m) return; if (chu) m.chu ||= chu; veGiu(); });
document.addEventListener('thoailai', () => S.c && tuNghe());
let demCho = 0; const henCho = () => { clearTimeout(demCho); if (S.cho.some(g => g.st === 'cho' && g.het > Date.now())) demCho = setTimeout(veDS, 1000); };
export const chuCua = m => (m.kind === 'call' && m.chu ? `${m.text}\n${m.chu}` : m.kind === 'card' && m.x.phone ? `${m.text}\n${so0(m.x.phone)}` : m.text || m.chu || '');
const nhanCho = l => (l || []).map(g => { const d = g.x?.ma && DOI.find(d => d.ma === g.x.ma && d.st === 'hong'); if (d) boDoi(d); /* tưởng hỏng mà máy chủ đã nhận */ return { ...g, het: g.st === 'cho' ? Date.now() + g.con : 0 }; });

/* ---------- mở và cập nhật ---------- */
const C = () => $('#cuon');
/** Những cuộc máy này đã biết tên, ảnh: người vừa tìm và các lần mở trước. Cuộc đang ẩn thì không nhớ. */
const BIET = new Map(); export const nhoCuoc = l => { for (const c of l) c.kin ? (BIET.delete(c.id), camSan(c.id)) : (BIET.set(c.id, c), hetCam(c.id)); };
export const cuocBiet = id => { const c = S.ds.find(c => c.id === id) || S.db?.find(c => c.id === id) || BIET.get(id), [a, t] = id.split(':'), k = acc(a), gui = !!k.gui && !c?.roi && c?.kenh !== 1; return { name: '', aai: k.ai, ...c, id, acc: a, type: Number(t), gui, qr: k.kind === 'zalo' && gui, tg: k.kind === 'tele', ms: k.kind === 'mess' || undefined, wx: k.kind === 'wx' || undefined }; };
/** Dựng khung cho S.c. Ô soạn đang đúng dạng thì để nguyên, chỉ thay phần trên nó, kẻo mất con trỏ và chữ đang bỏ dấu dở.
    Tin chưa về mà chưa chắc ô soạn có dạng gì (thư, bot, nhóm đã rời, chưa có trong danh sách, nháp dài mới biết khúc đầu) thì chưa hiện ô soạn. */
const dungKhung = () => {
  const c = S.c, e = $('#detail'), k = S.tai && (c.type === 2 || !c.name || N().doan?.length >= 120) ? '' : kieuSoan(c), f = $('.soan', e), giu = !!k && f?.kieu === k;
  if (giu) { while (f.previousSibling) f.previousSibling.remove(); $('#draft').placeholder = moiSoan(c); } else { e.innerHTML = k || !S.tai ? soan(c) : ''; if (k) $('.soan', e).kieu = k; }
  e.insertAdjacentHTML('afterbegin', `${dau(c)}<div id="ghimb" hidden></div><div id="thieub">${baoThieu(c)}</div><div class="giua"><div id="cuon" tabindex="-1"><button class="b more" data-a="cu" hidden>${c.type === 2 ? 'Xem thư cũ hơn' : 'Xem tin cũ hơn'}</button>${c.type === 2 ? `<h2 class="tdth">${esc(c.name)}</h2>` : ''}<ul class="ms${c.type === 2 ? ' mail' : ''}"></ul></div><button class="xuong" data-a="xuong" hidden></button><button class="chuad" data-a="toidau" hidden></button><div id="go" role="status"></div><div class="tha" hidden>Thả vào đây để gửi</div></div>`);
  C().dau0 = dau(c); S.kBot = kieuBot(c); giuDay.disconnect(); giuDay.observe($('.ms')); giuDay.observe(C()); doSoan.disconnect(); if ($('.soan', e)) doSoan.observe($('.soan', e)); S.day = !S.nhay && c.type !== 2; C().addEventListener('scroll', cuon, { passive: true }); veDS(); veSoan();
};
/** Đang hiện bản giữ sẵn mà câu trả lời của máy chủ vừa về: chỉ vá chỗ có đổi. Dựng lại cả khung thì ảnh nháy một cái, và mất chỗ đang cuộn. */
const vaKhung = () => {
  const c = S.c, e = C(), f = $('.soan'); if (!e || !f) return dungKhung(); const h = dau(c), b = baoThieu(c), t = $('#thieub'); if (e.dau0 !== h) { veDau(); e.dau0 = h; } if (t.vb !== b) { t.innerHTML = b; t.vb = b; }
  if (S.neo || S.day) veDS(); else giuCho(veDS); if (S.day && !S.neo) e.scrollTop = e.scrollHeight; veSoanLai();
};
/** Đổ một câu trả lời của GET conv vào khung đang mở. gui: tin vừa gửi trong lúc còn đợi. */
const nhanTin = (id, d, gui = []) => {
  S.go = null; S.duoi = 0; S.c = d.conv; S.tin = d.tin; S.cho = nhanCho(d.cho); for (const g of gui) if (!S.cho.some(x => x.id === g.id || (g.x?.ma && x.x?.ma === g.x.ma))) S.cho.push(g); S.den = d.den; S.nhan = d.nhan; S.het = d.tin.length < (S.nhay ? 5 : 60); S.conMoi = d.conMoi;
  S.vach = 0; if (d.conv.unread && !S.nhay) { let n = d.conv.unread, r = 0; for (const m of [...d.tin].reverse()) if (!m.self && !laBao(m)) { r = m.r; if (!--n) break; } if (!n && (r !== d.tin[0]?.r || S.c.type === 2)) S.vach = r; } if (S.nhay && S.vachO?.conv === id && S.vachO.r === S.nhay) S.vach = S.nhay; S.dau = !S.nhay && !S.vach && !S.het && d.dau ? { r: d.dau, n: d.conv.unread } : null; S.moT = chonMo(S.tin, S.vach, S.nhay);
};
/** Rời một cuộc: cất phần tin cuối lại, lát nữa quay về là có ngay. Đang xem một đoạn tin cũ ở xa thì không cất. */
const catCu = () => { const c = S.c; if (c && dConv === c.id && !S.tai && !S.conMoi && S.tin.length) catSan(c.id, { conv: { ...c }, tin: S.tin.slice(-60), den: S.den, cho: [], conMoi: false }); };
/** Vừa chọn cuộc khác: đổi ngay tên, ảnh và ô soạn sang đúng người đó bằng phần đã có trong máy, tin về sau. #detail.cuoc là cuộc mà khung đang hiện thuộc về, mọi thứ gửi đi đều soi theo nó (cuocGui).
    chon: người dùng vừa bấm mở, nên phím Enter còn dư của lần bấm đó không được tính là gửi. */
export const khungMoi = chon => {
  const e = $('#detail'), id = S.conv; if (!e || !id) return; if (chon) khoaEnter = Date.now(); e.inert = false;
  const khac = e.cuoc !== id || S.c?.id !== id, c = cuocBiet(id); if (!khac && !(S.tai && !S.c.name && c.name)) return; // vẫn cuộc đó thì thôi, trừ khi vừa biết thêm tên
  let k = null; if (khac) { ngheCuoc = ''; catCu(); k = !S.nhay && laySan(id); anMenu(); S.dich.clear(); thoiChon(); catGhi(id); anMau(); anGoiDan(); anTen(); e.cuoc = id; dSeq++; dConv = null; moLuc = khoaEnter = Date.now(); lanLai = 0; Object.assign(S, { tin: [], cho: [], den: null, nhan: null, go: null, duoi: 0, vach: 0, vai: 0, het: true, conMoi: false, dau: null, moT: new Set(), tai: 'tai' }); if (innerWidth < 1240) S.cotMo = false; } else if (nhap[id]?.doan === '' && !nhap[id].chu) delete nhap[id];
  S.c = c; if (k) { nhanTin(id, { ...k, conv: { ...k.conv, cuHon: false }, cho: [] }); const n = Math.ceil(innerHeight / 34), v = S.vach ? S.tin.findIndex(m => m.r === S.vach) - 1 : S.tin.length; S.tin = S.tin.slice(Math.max(0, Math.min(S.tin.length - n, v))); /* chỉ dựng đủ kín màn hình cho nhanh, phần trên thêm vào lúc trượt xong */ S.het = true; /* chưa cho lấy tin cũ hơn, kẻo câu trả lời sắp về đè mất */ S.tai = 'san'; vaLuc = performance.now() + (BONG && !document.hidden && !matchMedia('(prefers-reduced-motion:reduce)').matches ? 330 : 0); } const n0 = nhap[id]; if (khac && n0?.chu && sach(n0) && (n0.luc || 0) < S.dsTu /* danh sách hỏi trước lúc nháp này lưu xong thì chưa biết có nó */ && S.ds.some(x => x.id === id) && (c.nhap || '').trim() !== n0.chu.trim().slice(0, 120).trim()) delete nhap[id]; /* máy khác đã gửi hay đã sửa câu này */ nhap[id] ??= { ...MOI(), chu: c.nhap?.length < 120 ? c.nhap : '', doan: c.nhap || '' }; e.innerHTML = ''; if (!S.tuMo) $('#inbox').classList.add('open'); dungKhung(); // hiện khung trước: ô soạn còn ẩn thì đo ra cao 0, nháp mấy dòng chỉ thấy một
  if (k) { $('#thieub').vb = baoThieu(S.c); ghimSan(id); S.neo = true; neo(); }
  document.querySelectorAll('#rows .it').forEach(b => (b.dataset.v === id ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
  if (S.c.name) moCot(); else { $('#cot').innerHTML = ''; if (!S.cotMo) $('#inbox').classList.remove('cotmo'); khop(); }
  if (!S.xem && !S.nhay && !cham.matches && !D.open && (khac || !dangGo())) { document.activeElement?.blur?.(); $('#draft')?.focus({ preventScroll: true }); }
};
const dangGo = () => !!document.activeElement?.matches('input,textarea,[contenteditable]');
/** Khung và cuộc đang mở mà lệch nhau thì không gửi gì hết, thà bấm lại còn hơn gửi nhầm người */
export const cuocGui = () => { const id = S.conv; if (!id || $('#detail')?.cuoc !== id || S.c?.id !== id) throw new Error('Đang chuyển cuộc trò chuyện, gửi lại giúp.'); return id; };
/** Nháp trên máy chủ về sau khi ô soạn đã hiện. n.doan: khúc chữ đã điền sẵn lúc chưa hỏi máy chủ. Chưa ai gõ gì thì lấy nháp của máy chủ, đã gõ rồi thì chữ đang gõ là chính, không bao giờ đè lên. */
const nhanNhap = (id, d) => {
  const n = nhap[id], g = n?.doan; if (g === undefined) return; delete n.doan; n.goc = d?.chu || ''; n.ts = d?.ts || 0; const m = { chu: d?.chu || '', st: d?.st || [], trich: d?.trich || null, tag: d?.tag || [], tl: d?.tl || null, tca: !!d?.tca, dich: tuNhap(d) }, dai = g.length >= 120 && !n.chu;
  if (dai || n.chu === g) { if (m.chu !== n.chu) khoaEnter = Date.now(); Object.assign(n, { chu: m.chu, st: n.st.length ? n.st : m.st, trich: m.trich, tag: m.tag, tl: m.tl, tca: m.tca, dich: m.dich }); return; }
  if (m.chu.trim() === g.trim()) { n.st = [...(m.st.length ? theo({ go: [], noi: null }, m.st, m.chu, n.chu, n.chu.length) : []), ...n.st]; n.trich ??= m.trich; n.tl ??= m.tl; n.dich ??= m.dich; n.tag.push(...m.tag); return; }
  n.ts = 0; /* câu vừa gõ là câu khác, nháp kia vẫn của máy kia */ if (m.chu.trim() && m.chu.trim() !== n.chu.trim()) toast('Cuộc này còn một tin nháp viết từ trước.', null, 9000, ['Chèn vào', () => { traLai(id, m.chu, m.st); if (S.conv === id) veSoan(); }]);
};
/** Máy khác vừa lưu, gửi hay xoá nháp của cuộc này (d: nháp trên máy chủ, hỏi lúc t0). Ô soạn chưa gõ gì thêm thì theo bản mới; đang gõ thì để yên, chữ ở đây là chính.
    moi: vừa mở cuộc. Không phải vừa mở mà con trỏ đang nằm trong ô thì không tự đổ chữ vào; riêng câu máy khác đã gửi (thấy đúng câu đó trong cuộc) thì dọn khi để yên một lúc, kẻo bấm Gửi là họ nhận hai lần. Máy khác chỉ xoá nháp thì chữ ở đây vẫn để nguyên. */
let lucGo = 0; for (const k of ['input', 'keydown', 'pointerdown']) document.addEventListener(k, e => { if (e.target.id === 'draft') lucGo = Date.now(); }, true);
const theoNhap = (id, d, t0, moi) => {
  const n = nhap[id], ts = d?.ts || 0; if (!n || !sach(n) || n.luc >= t0 || ts === n.ts || (n.chu.trim() && d?.kia?.ts === n.ts) /* nháp ở đây vẫn còn trên máy chủ, máy kia chỉ gõ thêm một câu khác */) return; const chu = d?.chu || '';
  if (!moi && S.conv === id && document.activeElement?.id === 'draft' && document.hasFocus() && chu !== n.chu && (chu || Date.now() - lucGo < 20_000 || ![...S.cho, ...S.tin.slice(-20).filter(m => m.self && m.ts > n.ts)].some(m => m.text?.trim() === n.chu.trim()))) return;
  const nhu = chu === n.chu; Object.assign(n, { chu, goc: chu, ts, st: d?.st || [], trich: d?.trich || null, tag: d?.tag || [], tl: d?.tl || (chu ? null : n.tl), tca: !!d?.tca, dich: tuNhap(d) }); const c = S.ds.find(c => c.id === id); if (c) c.nhap = chu.trim().slice(0, 120) || undefined; if (nhu) return; khoaEnter = Date.now(); if (S.conv === id && S.c?.id === id && !S.tai) { veSoan(); anGoiDan(); }
};
/* Chưa tải được tin: nói ngắn trong khung rồi tự thử lại, có mạng lại hay vừa quay lại trang thì thử ngay */
let moLuc = 0, khoaEnter = 0, hLai = 0, lanLai = 0, lo = false, dNhay = 0 /* cuộc đang hiện được mở quanh tin nào */;
/** Khung vừa mở bằng bản giữ sẵn đã lên hình và trượt xong chưa */
let vaLuc = 0; const xongHinh = () => new Promise(ok => { const c = vaLuc - performance.now(); if (c > 0) return setTimeout(ok, c); setTimeout(ok, 120); requestAnimationFrame(() => setTimeout(ok)); });
const taiLai = () => { if (S.tai && S.conv && $('#detail')?.cuoc === S.conv && !document.hidden && !$('#app').hidden) lam(detail)(); };
addEventListener('online', taiLai); document.addEventListener('visibilitychange', taiLai);
// Bấm đúp vào một dòng của danh sách: cú sau rơi đúng chỗ đó trên khung vừa hiện, trúng 👍 hay nút gọi thì thành gửi nhầm
/** Khung chat vừa lộ ra lại sau khi đóng danh sách của bong bóng: cú bấm thứ hai của một lần bấm đúp cũng đừng rơi vào đó */ let moTre = 0; export const vuaHien = tre => { moLuc = Date.now(); if (tre) moTre = moLuc; };
let bamT = null; document.addEventListener('click', e => { const t = Date.now(), b = bamT; bamT = { t, x: e.clientX, y: e.clientY }; if (e.isTrusted && b && moLuc >= b.t && (t - b.t < 400 || t - moTre < 400) && Math.hypot(e.clientX - b.x, e.clientY - b.y) < 24 && e.target.closest?.('#detail') && !e.target.closest('.back')) { e.preventDefault(); e.stopPropagation(); } }, true);
export const detail = async giu => {
  khungMoi(); const s = ++dSeq, id = S.conv; if (giu && dConv === id && dNhay === S.nhay) { // đang mở đúng cuộc này rồi thì chỉ thêm phần mới, không dựng lại khung, không kéo khỏi chỗ đang đọc
    if (S.napCu) { S.napCu = false; await napCu(id); } await themMoi(); if (S.conv === id && dConv === id && !S.tin.length && S.cuLoi) { S.c.cuHon = true; veDS(); lam(layDau)(id); } return;
  }
  S.napCu = S.cuLoi = false; lo = false; if (S.tai) { clearTimeout(hLai); hLai = setTimeout(() => { if (S.tai === 'tai') { S.tai = 'cham'; veDS(); } }, 8000); } let d; const x = S.nhay ? null : layMoi(id), t0 = x?.luc || Date.now();
  try { d = (await x?.p) || (await api(`conv?id=${encodeURIComponent(id)}${S.nhay ? `&quanh=${S.nhay}` : ''}`)); } catch (e) {
    // Cuộc trò chuyện đang ẩn mà chưa gõ mã, hoặc không còn nữa, thì về danh sách
    if ([403, 404].includes(e.st) && S.conv === id) { BIET.delete(id); camSan(id); S.tuMo = null; S.conv = null; roiCuoc('hopthu'); throw e; } if (s !== dSeq || S.conv !== id) return; if (!S.tai) throw e;
    if (S.tai !== 'san') S.tai = 'loi'; veDS(); clearTimeout(hLai); hLai = setTimeout(taiLai, Math.min(30, 2 ** ++lanLai) * 1000); return;
  }
  if (s === dSeq && S.tai === 'san') { /* máy yếu mà vá ngay giữa lúc khung đang trượt thì hình khựng lại. Đợi mà cuộc vừa có gì đổi, ví dụ mới thả cảm xúc, thì hỏi lại kẻo vá bằng bản cũ hơn cái đang hiện. */
    const n = soDoi(); await xongHinh(); if (s === dSeq && S.conv === id && n !== soDoi()) d = await api(`conv?id=${encodeURIComponent(id)}`).catch(() => d);
  }
  if (s !== dSeq || S.conv !== id || !$('#detail')) return; const doiNoi = dConv !== id, san = S.tai === 'san', gui = S.tai ? S.cho : []; if (!S.tai) anMenu(); clearTimeout(hLai); lanLai = 0; theoNhap(id, d.nhap, t0, doiNoi); nhanNhap(id, d.nhap); if (doiNoi && nhap[id]?.tl && !nhap[id].chu.trim() && !nhap[id].tep.length) nhap[id].tl = null; dConv = id; dNhay = S.nhay; S.tai = ''; nhoCuoc([d.conv]);
  nhanTin(id, d, gui); S.vai = 0; if (nhieuNg(S.c) && (S.c.qr || S.c.tg || S.c.ms || S.c.wx)) thanhVien(id).catch(() => {});
  if (san) vaKhung(); else { dungKhung(); S.neo = true; if (BONG && doiNoi) $('.ms').classList.add('hienra'); /* đợi cuộn xong mới hiện dần, xem app.css */ } xetBot(); lam(napGhim)(giu || !doiNoi || san); neo(); if (S.nhay && !giu && S.tin.some(m => m.r === S.nhay && m.x.an)) toast('Tin này đã xoá ở phía mình nên khung chat không còn hiện.', null, 6000);
  if (!S.tin.length && d.conv.cuHon) lam(layDau)(id);
  hoiTC(); if (S.nhay && !giu && innerWidth < 1240) S.cotMo = false; moCot(); if (doiNoi) veCot(); if (!S.xem) { daDoc(); if (!S.nhay && !cham.matches && !dangGo()) $('#draft')?.focus({ preventScroll: true }); }
  const v = S.sauMo; S.sauMo = null; if (v?.conv === id && Date.now() - v.luc < 20_000) lam(v.f)(); if (lo || gui.length) lam(themMoi)();
};
/** Cuộc chưa có tin nào mà nền tảng còn tin gần đây thì xin về */
const layDau = async id => { S.cuLoi = false; try { S.c.cuHon = !(await api('cuhon', { id })).het; } catch (x) { if (S.conv === id) { S.c.cuHon = false; S.cuLoi = true; } throw x; } finally { if (S.conv === id) { const n = await api(`conv?id=${encodeURIComponent(id)}`); if (S.conv === id) { S.c = n.conv; S.tin = n.tin; veDau(); veDS(); xetBot(); S.neo = true; neo(); } } } };
/** App vừa nhập xong một loạt tin cũ: tin đó nằm xen giữa hay trước những tin đang hiện, nên đọc lại cả đoạn đang mở. Khung, ô soạn và chỗ đang đọc để yên. */
const napCu = async id => {
  const T = S.tin, xa = S.conMoi, L = []; if (!T.length) return; let k = xa ? `&quanh=${T[0].r}` : ''; // còn tin mới hơn chưa lấy thì đi từ đầu đoạn xuống, không thì đi từ tin cuối ngược lên
  for (let i = 0; i < 8; i++) { const { tin: d } = await api(`conv?id=${encodeURIComponent(id)}${k}`), m = d.at(xa ? -1 : 0); if (S.conv !== id || dConv !== id || !C()) return; L.push(...d); if (!m || (xa ? m.ts >= T.at(-1).ts : d.length < 60 || m.ts < T[0].ts)) break; k = `&${xa ? 'sau' : 'truoc'}=${m.r}`; }
  const M = new Map(S.tin.map(m => [m.r, m])); if (L.every(m => M.has(m.r))) return; for (const m of L) M.set(m.r, m); const l = [...M.values()].sort((a, b) => a.ts - b.ts || a.r - b.r), day = S.day; S.het = false; giuCho(() => { S.tin = l; veDS(); }); if (day) C().scrollTop = C().scrollHeight;
};
export const daDoc = () => { const id = S.conv; if (document.hidden || S.bds /* danh sách đang che hết khung chat, xem bongds.js */) return; BONG?.doc?.(id); /* tin đã hiện ra thật thì bong bóng mới được xoá số */ if (!S.c?.unread) return; S.c.unread = 0; const ds = cauDS(); api('conv', { id, doc: true, ds }).then(r => { const c = S.ds.find(c => c.id === id); if (c) c.unread = 0; nhanDem(r, ds); }).catch(() => {}); };
/** Vạch tin chưa đọc nằm quá xa thì dừng ở vạch, không thì xuống tin mới nhất. Ảnh tải xong làm trang dài ra nên giữ chỗ cho tới khi người dùng tự cuộn. */
export const neo = () => { const e = C(); if (!e || !S.neo) return; const v0 = S.nhay && S.vachO?.r === S.nhay && $('.vach', e); if (v0) { e.scrollTop += v0.getBoundingClientRect().top - e.getBoundingClientRect().top - 6; return; } if (S.c.type === 2) { const L = [...$('.ms', e).children]; let i = S.nhay ? L.findIndex(x => x.classList.contains('hit')) : L.findIndex(x => x.classList.contains('thu') && !x.classList.contains('gon')); if (L[i - 1]?.classList.contains('thnt')) i--; /* dòng thư đang viết dở nằm ngay trên thư, đừng cuộn khuất nó */ e.scrollTop = i > 0 ? e.scrollTop + L[i].getBoundingClientRect().top - e.getBoundingClientRect().top - 6 : 0; S.neoY = e.scrollTop; return; } const h = S.nhay && $('.ms .hit', e); if (h) return h.scrollIntoView({ block: 'center' }); e.scrollTop = e.scrollHeight; const v = $('.vach', e); if (v) { const a = v.getBoundingClientRect().top - e.getBoundingClientRect().top; if (a < 0) e.scrollTop += a - 48; } };
/** Đang ở cuối thì vẫn ở cuối khi ảnh tải xong hoặc ô soạn tin cao lên */
/** Chiều cao ô soạn, để khung soạn thư nổi đứng ngay trên nó (app.css, --soan) */
const doSoan = new ResizeObserver(([m]) => document.documentElement.style.setProperty('--soan', `${Math.round(m.borderBoxSize[0].blockSize)}px`));
const giuDay = new ResizeObserver(() => { const e = C(); if (e && S.c?.type !== 2) xepTep(); if (e && S.day && !S.nhay) e.scrollTop = e.scrollHeight; });
for (const k of ['wheel', 'touchmove', 'pointerdown', 'keydown']) document.addEventListener(k, () => { S.neo = false; S.dangXuong = null; }, { passive: true, capture: true });
document.addEventListener('load', e => { if (e.target.tagName === 'IMG' && e.target.closest('#cuon')) neo(); }, true);
/** Bấm nút xuống cuối. Đang cuộn mà có tin nào vẽ lại (tin thoại vừa ra chữ chẳng hạn) thì cuộn tiếp cho tới cuối, xem giuCho; không thì khung chat đứng khựng giữa chừng. */
const cuonCuoi = () => { S.dangXuong = { id: S.conv, den: Date.now() + 3000 }; C().scrollTo({ top: C().scrollHeight, behavior: 'smooth' }); };
/** Thêm tin ở trên hoặc dưới mà chỗ đang đọc đứng yên */
export const giuCho = f => { const e = C(); if (S.dangXuong?.id === S.conv && Date.now() < S.dangXuong.den) { f(); return cuonCuoi(); } const y = e.getBoundingClientRect().top, m = [...$('.ms', e).children].find(x => x.dataset.r && x.getBoundingClientRect().bottom > y), a = m?.getBoundingClientRect().top; f(); if (m?.isConnected) e.scrollTop += m.getBoundingClientRect().top - a; };
export const cuHon = lam(async () => { if (S.dangCu) return; S.dangCu = true; S.neo = false; const id = S.conv; try { if (S.het) { if (!S.c.cuHon) return; const r = await api('cuhon', { id }); S.c.cuHon = !r.het; } const d = await api(`conv?id=${encodeURIComponent(id)}&truoc=${S.tin[0]?.r || 0}`); if (id !== S.conv || !C()) return; S.het = d.tin.length < 60; if (S.dau && d.tin.some(m => m.r === S.dau.r)) S.vach = S.dau.r; giuCho(() => { S.tin = [...d.tin, ...S.tin]; veDS(); }); } finally { S.dangCu = false; } });
/** Lấy lại vài tin cuối cùng với tin mới, nên tin đến lệch giờ hoặc vừa đổi cũng không sót */
export const themMoi = async () => {
  if (S.dangMoi) { S.lanNua = true; return; } S.dangMoi = true;
  try {
    do {
      S.lanNua = false; const id = S.conv; if (!id || dConv !== id || !C()) { lo = true; return; } const l = S.tin.at(-6), t0 = Date.now(), d = await api(`conv?id=${encodeURIComponent(id)}${l ? `&sau=${l.r}` : ''}`), e = C(); if (id !== S.conv || dConv !== id || !e) continue; // đã sang cuộc khác: cuộc đó vừa có tin trong lúc đợi thì vòng nữa mà lấy
      const M = new Map(S.tin.map(m => [m.r, m])), moi = d.tin.filter(m => !M.has(m.r)), day = e.scrollTop + e.clientHeight > e.scrollHeight - 160; for (const m of d.tin) M.set(m.r, giuDich(M.get(m.r), m)); const cu = S.c; if (JSON.stringify(cu.dich) !== JSON.stringify(d.conv.dich)) nhanNho(id, d.conv.dich); S.c = { ...d.conv, cuHon: cu.cuHon && d.conv.cuHon }; const xa = S.conMoi /* dưới còn một đoạn chưa lấy: đang ở cuối phần đã lấy chứ chưa phải cuối cuộc */; if (!l) S.het = d.tin.length < 60; S.conMoi = d.conMoi; S.tin = [...M.values()].sort((a, b) => a.ts - b.ts || a.r - b.r); S.cho = nhanCho(d.cho); S.den = d.den; theoNhap(id, d.nhap, t0); buocTl(); if (S.nhan && d.nhan && d.nhan.r !== S.nhan.r && !d.nhan.self && !N().chu.trim() && !N().tep.length) N().tl = null; S.nhan = d.nhan;
      if (moi.some(m => m.self)) S.vach = 0; const khach = moi.filter(m => !m.self && !laBao(m)).length; if (khach) { S.go = null; veGo(); } if (S.c.type === 2) { S.neo = false; for (const m of moi) S.moT.add(m.r); S.duoi += khach; giuCho(veDS); if (moi.some(m => m.self)) toiCuoi(); } else if (day && !xa) { veDS(); if (!S.nhay || moi.length) e.scrollTop = e.scrollHeight; } else { if (!xa) S.duoi += khach; giuCho(veDS); }
      if (JSON.stringify([cu.name, cu.n, cu.tv, cu.tat, cu.goi, cu.last_self, cu.xong, cu.anh, !!cu.bot, cu.the, cu.theo, cu.cty]) !== JSON.stringify([S.c.name, S.c.n, S.c.tv, S.c.tat, S.c.goi, S.c.last_self, S.c.xong, S.c.anh, !!S.c.bot, S.c.the, S.c.theo, S.c.cty])) veDau(); if (cu.xoa !== S.c.xoa) veGhim(); veNhan(); if (cu.gui !== S.c.gui || !!cu.roi !== !!S.c.roi) veSoanLai(); else xetBot(); if (cu.kb?.goi !== S.c.kb?.goi) veDau();
      if (moi.some(m => ['photo', 'video', 'file', 'link', 'mail'].includes(m.kind) || /https?:/.test(m.text))) napCot(); if (!S.xem) daDoc();
    } while (S.lanNua);
  } finally { S.dangMoi = false; }
};
S.neoThu = () => { neo(); veXuong(); };
const cuon = e => { const x = e.target, thu = S.c.type === 2; if (thu && S.neo && Math.abs(x.scrollTop - S.neoY) > 3) S.neo = false; S.day = !thu && x.scrollHeight - x.scrollTop - x.clientHeight < 80; if (S.day) S.dangXuong = null; if (x.scrollTop < 300 && !S.het && S.tin.length && !(S.dangXuong?.den > Date.now())) cuHon(); else if (S.conMoi && x.scrollTop + x.clientHeight > x.scrollHeight - 300) lam(themMoi)(); veXuong(); tuDich(250); tuNghe(); };
/** Nút "95 tin chưa đọc" khi tin chưa đọc đầu tiên nằm ngoài phần đã lấy. Tự cuộn tới đó rồi thì nút tự mất. */
const veDocTiep = e => { const b = $('.chuad'); if (!b) return; if (S.dau && S.vach === S.dau.r) { const v = $('.vach', e); if (v && v.getBoundingClientRect().bottom > e.getBoundingClientRect().top) S.dau = null; } b.hidden = !S.dau; const t = S.dau ? `${so(S.dau.n)} tin chưa đọc` : ''; if (t && b.dataset.t !== t) { b.dataset.t = t; b.innerHTML = `${ic('xuong')}<span>${t}</span>`; b.title = 'Tới tin chưa đọc đầu tiên'; } };
/** Nút xuống cuối nằm đè lên góc dưới khung chat. Cuộn xong mà nó trúng nút Mở thư mục, Tải về của một khung tệp thì nhích lên khỏi hàng nút đó. Nút Chuyển tiếp cạnh tin trên điện thoại, nút của bình chọn, danh thiếp cũng vậy. */
let hNe = 0; const neXuong = () => { clearTimeout(hNe); hNe = setTimeout(() => {
  const b = $('.xuong'), e = C(); if (!b || !e) return; const G = b.offsetParent?.getBoundingClientRect(); if (b.hidden || !G) return void (b.style.translate = ''); const x1 = G.left + b.offsetLeft - 4, x2 = x1 + b.offsetWidth + 8, cao = b.offsetHeight, y0 = G.top + b.offsetTop; let y = y0;
  for (const r of [...e.querySelectorAll('.hang .ntp,.hang .cts,.hang .bub .b')].map(n => { const r = n.getBoundingClientRect(); return { l: r.left - (n.closest('.nuttr') ? 140 : 0), r: r.right, t: r.top, b: r.bottom }; }).filter(r => r.r > x1 && r.l < x2 && r.r > r.l).sort((a, b) => b.b - a.b)) if (r.t < y + cao + 2 && r.b > y - 2) y = r.t - cao - 4;
  if (y0 - y > 240 || y < G.top + 56) y = y0; b.style.translate = y === y0 ? '' : `0 ${Math.round(y - y0)}px`; // cả chồng tệp liền nhau thì thôi, cuộn thêm một chút là thấy
}, 120); };
const veXuong = () => { const e = C(), b = $('.xuong'); if (!b) return; veDocTiep(e); const xa = e.scrollHeight - e.scrollTop - e.clientHeight; if (xa < 60 && !$('.tgoc:empty,.tgoc.dang', e)) S.duoi = 0; b.hidden = !(S.conMoi || (xa > 500 && S.c.type !== 2) || S.duoi); const t = S.duoi ? `${S.duoi} ${S.c.type === 2 ? 'thư' : 'tin'} mới` : ''; if (b.dataset.t !== t) { b.dataset.t = t; b.innerHTML = `${ic('xuong')}${t ? `<span>${t}</span>` : ''}`; b.setAttribute('aria-label', t || 'Xuống tin mới nhất'); } neXuong(); };
/** Thư mới về dưới cùng thì cuộn tới đầu thư đó, không xuống cuối thư */
const toiCuoi = () => $('.ms', C()).lastElementChild?.scrollIntoView({ block: 'start', behavior: 'smooth' });
/** Viên nhỏ "… đang soạn tin" nổi trên chỗ trống dưới tin cuối, hiện hay tắt đều không đẩy tin nhắn. S.go: tên người đang gõ và hẹn giờ tắt của từng người. */
const veGo = () => { const e = $('#go'); if (!e) return; const L = [...(S.go?.keys() || [])], t = L.length > 2 ? `${L[0]} và ${L.length - 1} người khác` : L.join(', '), m = t ? `<b>${esc(t)}</b><span>đang soạn tin</span><i aria-hidden="true"></i><i aria-hidden="true"></i><i aria-hidden="true"></i>` : ''; if (e.dataset.t !== t) { e.dataset.t = t; e.innerHTML = m; } };
/** Dấu “Chưa gửi được” ngoài danh sách theo kịp hàng gửi: vừa hỏng thì hiện, gửi lại hay bỏ thì hỏi máy chủ xem cuộc đó còn tin hỏng nào khác không */
let hHong = 0; const veLaiHong = d => { for (const x of DOI) if (x.conv === d.conv && x.st === 'hong' && x.b) { x.ngo = true; hoiSo(); } if (d.st !== 'loi' && !(['cho', 'bo', 'huy'].includes(d.st) && S.ds.some(c => c.id === d.conv && c.hong))) return; clearTimeout(hHong); hHong = setTimeout(() => { if (H.here() === 'hopthu') lam(rows)(true); }, 200); };
let hNhapKia = 0, hNhapDs = 0, hThoai = 0;
/** Sự kiện từ máy chủ cho cuộc trò chuyện đang mở */
export const SK = {
  ghimtin: d => { if (d.conv === S.conv) lam(napGhim)(true); bangLai(); },
  sua: lam(async d => { if (S.ds.some(c => c.id === d.conv && c.last === '[Tin thoại]')) { clearTimeout(hThoai); hThoai = setTimeout(lam(rows), 300, true); } /* tin thoại cuối vừa có chữ: danh sách hiện luôn lời nói */ if (d.conv !== S.conv || !S.tin.some(m => m.r === d.r)) return; const j = await api(`tin?id=${encodeURIComponent(d.conv)}&r=${d.r}`); if (d.conv !== S.conv || (!j.tin[0] && !S.c.tg && !S.c.ms && !S.c.wx && !S.tin.find(m => m.r === d.r).x?.kin)) return; S.tin = S.tin.map(m => (m.r === d.r ? giuDich(m, j.tin[0]) : m)).filter(Boolean).sort((a, b) => a.ts - b.ts || a.r - b.r); const e = C(), day = e.scrollTop + e.clientHeight > e.scrollHeight - 60; if (!day) return giuCho(veDS); veDS(); e.scrollTop = e.scrollHeight; }),
  bot: d => { if (d.conv === S.conv) lam(themMoi)(); }, dich: d => nhanNho(d.conv, d.nho),
  nhap: d => { if (d.may === MAY) return; if (d.conv === S.conv) { clearTimeout(hNhapKia); hNhapKia = setTimeout(lam(themMoi), 300); } clearTimeout(hNhapDs); hNhapDs = setTimeout(() => { if (H.here() === 'hopthu' && !document.hidden) lam(rows)(true); }, 1500); },
  den: d => { if (d.conv === S.conv) { S.den = d.den; veDS(); } },
  go: d => { if (d.conv !== S.conv) return; const k = d.ai || 'Có người', M = S.go ||= new Map(); clearTimeout(M.get(k)); M.set(k, setTimeout(() => { M.delete(k); veGo(); }, 6000)); veGo(); },
  gui: d => { if (d.st === 'tien') { const g = d.conv === S.conv && S.cho.find(g => g.id === d.id); if (g) { g.st = 'dang'; g.tien = [d.n, d.tong, d.phan]; veDS(); } return; } const da = thuGui(d); if (d.conv === S.conv) lam(themMoi)(); if (d.st === 'loi') baoHong({ ...d, ...(d.ten || d.kin ? {} : nguoiNhan(d.conv)), the: d.id, da }); veLaiHong(d); },
};

/* ---------- thanh soạn tin ---------- */
const soan = c => {
  if (c.roi) return `<footer class="soan xem"><span class="grow sm dim">${chuRoi(c)}${c.roi.ts && c.roi.ly !== 'khong' ? ` ${tmf(c.roi.ts)}` : ''}, chỉ còn xem lại tin cũ.</span>${dieuKhien(c) && ST.set.gui ? `<button class="b" data-a="htxoa" data-v="${esc(c.id)}">Xoá hội thoại</button>` : ''}</footer>`;
  if (c.kenh === 1) return `<footer class="soan xem"><span class="grow sm dim">Kênh này chỉ quản trị viên đăng bài.</span>${ST.set.gui ? '' : '<button class="b" data-a="batgui">Bật gửi tin</button>'}<button class="b" data-a="tatbao" data-v="${esc(c.id)}">${ic(c.tat ? 'chuong' : 'tat')}${c.tat ? 'Bật thông báo' : 'Tắt thông báo'}</button></footer>`;
  if (!c.gui) return `<footer class="soan xem"><span class="grow sm dim">${esc(acc(c.acc).name)} lấy tin qua bot, bot chưa mở cổng cho app nên ở đây chỉ xem.</span>${c.tele ? `<a class="b" href="${esc(c.tele)}" target="_blank" rel="noopener noreferrer">Trả lời trong Telegram</a>` : ''}</footer>`;
  if (!ST.set.gui) return '<footer class="soan xem"><span class="grow sm dim">Đang tắt gửi tin từ app.</span><button class="b p" data-a="batgui">Bật gửi tin</button></footer>';
  const cb = chanBot(c); if (cb) return cb;
  const z = c.type !== 2, zl = z && !c.tg && !c.ms && !c.wx; return `<footer class="soan${z ? '' : ' soanth'}">${z ? '<div id="dangoi" hidden></div>' : '<div id="tts" class="ttm" hidden></div><div id="thnut"></div><div id="thmoi" hidden></div>'}<div class="thanh">${z ? nut('bangdan', 'dan', 'Nhãn dán') : ''}${z ? nut('chonanh', 'anh', 'Gửi ảnh') : ''}${nut('chontep', 'kep', 'Gửi tệp')}${coChup ? nut('chupmh', 'chup', TEN_CHUP) : ''}${nut('banghinh', 'cuoi', 'Biểu cảm')}${nhieuNg(c) || (c.ms && mucGoi(c, false, '').length) ? (t => `<button type="button" class="ib" data-a="nhacten" aria-label="${t}" title="${t}"><b>@</b></button>`)(c.type === 1 ? 'Nhắc tên thành viên' : 'Hỏi Meta AI, gửi im lặng') : ''}${z && !c.ms && !c.wx ? nut('kieuchu', 'aa', c.tg ? 'Định dạng chữ: đậm, nghiêng, gạch chân' : 'Định dạng chữ: đậm, màu, cỡ chữ, gạch đầu dòng') : ''}${z && !c.ms && window.MediaRecorder ? nut('ghiam', 'mic', 'Ghi âm') : ''}${nut('themsoan', 'cong', zl ? 'Tệp từ Kho, hẹn giờ gửi, tin nhanh, danh thiếp, bình chọn' : c.wx ? 'Tệp từ Kho, hẹn giờ gửi, tin nhanh, danh thiếp' : 'Tệp từ Kho, hẹn giờ gửi, tin nhanh')}${c.tg ? '<span id="bbp"></span>' : ''}${z ? '<span id="tts" class="sm dim"></span>' : '<span id="thnh" class="grow"></span>'}</div><div id="trich"></div><div id="kem"></div><div id="dichs"></div>${z ? `<div id="xemkieu" hidden></div>${c.wx ? '' : thanhKieu(c)}` : ''}<div class="viet"><div id="goiten" hidden></div>${c.tg ? '<span id="bmn"></span>' : ''}<textarea id="draft" rows="1" aria-label="Soạn tin" placeholder="${esc(moiSoan(c))}"></textarea><button type="button" id="nutdich" data-a="dichgui" hidden></button><button type="button" id="nutgui"></button></div>${c.tg ? '<div id="bphim" hidden></div>' : ''}<input type="file" id="ftep" multiple hidden></footer>`;
};
/** Dạng ô soạn: hai lần vẽ cùng dạng thì khỏi dựng lại. Rỗng là chỉ xem, không có ô gõ. */
const kieuSoan = c => (c.roi || !c.gui || !ST.set.gui || kieuBot(c) ? '' : `${c.type}${c.kenh ? 'k' : ''}${c.tg ? 't' : c.ms ? 'f' : c.wx ? 'w' : ''}`);
export const veSoanLai = () => { const f = $('.soan'); if (!f || !S.c || S.tai) return; const k = kieuSoan(S.c); S.kBot = kieuBot(S.c); if (!k || f.kieu !== k) { f.outerHTML = soan(S.c); $('.soan').kieu = k; } veSoan(); };
/** Tin đầu tiên vừa về, bot vừa bị chặn hay đổi bàn phím: đổi dạng ô soạn thì vẽ lại, không thì chỉ vẽ phần của bot */
const xetBot = () => { if (!S.c?.tg) return; if (S.kBot !== kieuBot(S.c)) return veSoanLai(); if (epTraLoi(N)) veSoan(); else { veBot(); cao(); } };
/** Mức một tin của tài khoản đang mở, mail thì không tách */
const mucGui = () => (S.c.type === 2 ? null : MUC[S.c.acc[0]]);
/** Tin đang soạn sẽ đi thành mấy tin */
const soPhan = () => { const t = N().chu.trim(), m = mucGui(); return !t || N().sua || vua(t, m) ? 1 : tach(bieuKieu(t).text, m).length; };
export const ttSoan = () => { const e = $('#tts'); if (!e) return; const a = acc(S.c.acc), n = S.c.type === 2 ? 10 : ST.set.guiCho, p = soPhan(), mail = a.kind === 'mail', N1 = nutNoi(a), hong = mail ? !a.src || canVao(a) : a.tt?.st !== 'ok'; if (mail) { e.hidden = !hong; if (!hong) return e.replaceChildren(); } e.innerHTML = hong ? `<span class="warn">${esc(a.name)} ${!a.src ? 'đang ngắt, chưa gửi được.' : mail ? 'chưa đăng nhập được, thư mới chưa về.' : canVao(a) ? 'đã bị đăng xuất, chưa gửi được.' : 'đang mất kết nối, chưa gửi được.'}</span>${(N1.length || a.src === 'bot' ? N1 : [['noilai', 'Nối lại']]).map(([k, t]) => ` <button class="lk" data-a="${k}" data-v="${a.id}">${t}</button>`).join('')}` : p > 1 ? `Tin dài, sẽ gửi thành ${so(p)} tin` : n ? `Gửi sau ${n} giây, trong lúc đó còn huỷ được` : ''; };
/** Trả lời nhanh ở dưới thì thư đi tới ai. Có người cùng nhận thì cho chọn trả lời hết hay chỉ người gửi. */
const veNhan = () => { buocTl(); const e = $('#thnh'), nh = tlDang(), { toi, cc } = nh || {}; if (!e || !toi) return; const moi = S.nhan?.r && S.nhan.r !== nh.r, M = $('#thmoi'), H = !moi || (S.nhan.self && !nh.mat) ? '' : `<span class="mot sm">${nh.mat ? 'Thư đang trả lời đã bị xoá' : `Có thư mới của <b>${esc(S.nhan.ai || 'người gửi')}</b>`}</span><button type="button" class="lk" data-a="thdoitl">${nh.mat ? 'Trả lời thư cuối' : 'Trả lời thư này'}</button>`; if (M && M.innerHTML !== H) M.innerHTML = H; M && (M.hidden = !H); $('#draft').placeholder = moiSoan(S.c); const n = N(), ten = v => v.ten || v.dc; const cuoi = S.tin.findLast(m => m.kind === 'mail')?.r, B = $('#thnut'); if (B) { B.innerHTML = cuoi ? [['thtl', 'traloi', 'Trả lời'], S.nhan?.cc.length && ['thtca', 'traloihet', 'Trả lời tất cả'], ['thct', 'chuyen', 'Chuyển tiếp']].filter(Boolean).map(([a, i, t]) => `<button type="button" class="b" data-a="${a}" data-v="${cuoi}">${ic(i)}<span>${t}</span></button>`).join('') : ''; B.parentElement.classList.toggle('conhap', !!(n.chu || n.tep.length)); } e.innerHTML = `<span class="mot sm dim" title="${esc([...toi, ...(n.tca ? cc : [])].map(v => v.dc).join(', '))}">Tới ${esc(toi.map(ten).join(', ') || 'thư đã bị xoá')}${n.tca && cc.length ? ` và ${cc.length} người` : ''}</span>${cc.length ? `<button type="button" class="b chd" data-a="thtcn" aria-pressed="${!!n.tca}" title="${esc(cc.map(v => v.dc).join(', '))}">Trả lời tất cả (${toi.length + cc.length})</button>` : ''}${nut('thmr', 'rongra', 'Mở khung soạn lớn')}`; };
export const veSoan = () => {
  const x = $('#draft'), n = N(); if (!x) return; if (n.sua || n.trich || n.tep.length) anGoiDan(); veNhan(); veBot(); if (x.value !== n.chu) { x.value = n.chu; B.go = []; B.noi = null; } ttSoan(); veKieu();
  $('#trich').innerHTML = (n.khan ? `<div class="tl kh">${ic('khan')}<span class="grow"><b>${n.khan === 2 ? 'Tin khẩn' : 'Tin quan trọng'}</b><span>Zalo báo nổi bật hơn cho người nhận.</span></span>${nut('khan', 'x', 'Bỏ', '0')}</div>` : '') + (n.sua ? `<div class="tl">${ic('but')}<span class="grow"><b>Sửa tin</b><span>${esc(n.sua.chu)}</span></span>${nut('thoisua', 'x', 'Thôi sửa')}</div>` : '') + (n.trich ? `<div class="tl">${ic('traloi')}${n.trich.anh ? `<img src="/t/${n.trich.r}" alt="">` : ''}<span class="grow"><b>Trả lời ${esc(n.trich.ai)}</b><span>${esc(n.trich.chu)}</span></span>${nut('botrich', 'x', 'Bỏ trích dẫn')}</div>` : ''); veKem(); veNutGui(); veNutDich(); cao(); veGhi();
};
const veKem = () => { buocTl(); const n = N(), e = $('#kem'); if (n.tep.length) anGoiDan(); if (e) e.innerHTML = n.tep.map(t => `<div class="kt" data-k="${t.k}">${t.xem ? `<img src="${esc(t.xem)}" alt="">` : hinhTep(t.name, ' nho')}<span class="grow"><span>${esc(t.name)}</span><small${t.hong ? ' class="warn"' : ''}>${ttTep(t)}</small></span>${t.hong ? nut('lenlai', 'xoay', `Tải lại ${t.name}`, t.k) : ''}${VEDUOC.test(t.name) && !t.dang && !t.hong ? nut('vekem', 'but', `Vẽ lên ${t.name}`, t.k) : ''}${nut('bokem', 'x', `Bỏ ${t.name}`, t.k)}</div>`).join(''); };
const veNutGui = () => { const b = $('#nutgui'), n = N(); if (!b) return; const rong = !$('#draft').value.trim() && !n.tep.length, k = rong && !n.sua && S.c.type !== 2 && !S.c.bot ? 'like' : 'gui'; if (b.dataset.a === k) return; b.dataset.a = k; b.className = k === 'gui' ? 'ib p' : 'ib lon'; b.innerHTML = k === 'gui' ? ic('gui') : '👍'; const t = k === 'gui' ? 'Gửi' : 'Gửi nhanh 👍'; b.title = t; b.setAttribute('aria-label', t); };
const cao = () => { const x = $('#draft'); if (!x) return; x.style.height = 'auto'; x.style.height = Math.min(x.scrollHeight + 2, innerHeight * .36) + 'px'; };
const chen = t => { const x = $('#draft'); if (!x) return; x.setRangeText(t, x.selectionStart, x.selectionEnd, 'end'); daGo(); lam(goiDan)(N(), false); };
/** Dọn ô soạn: chữ, kiểu chữ, tên đã nhắc. Nhãn dán chọn từ dải gợi ý thay cho chữ vừa gõ nên chữ phải đi. */
export const xoaChu = () => { Object.assign(N(), { chu: '', st: [], tag: [] }); B.go = []; B.noi = null; luuNhap(S.conv, true); veSoan(); };
let lanGo = 0;
const daGo = () => { const x = $('#draft'), n = N(); n.st = theo(B, n.st, n.chu, x.value, x.selectionStart); n.chu = x.value; buocTl(); veKieu(); veNutGui(); veNutDich(); cao(); luuNhap(); if (S.c.type !== 2) ttSoan(); if ((S.c.tg || S.c.ms || S.c.wx) && duocGui() && N().chu.trim() && Date.now() - lanGo > 5000) { lanGo = Date.now(); api('go', { id: S.conv }).catch(() => {}); } };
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
const traLai = (id, chu, st) => { thoiSua(id); /* đang sửa một tin cũ thì thôi: chữ chưa gửi mà nằm lẫn vào đó là ghi đè lên tin khách đã đọc, hoặc mất khi thôi sửa */ const n = N(id), dau = chu ? chu + (n.chu ? '\n' : '') : ''; if (dau) delete n.dich; /* câu gốc cũ không còn khớp với cả hai đoạn */ n.st = [...(st || []), ...n.st.map(([a, b, k]) => [a + dau.length, b, k])]; n.chu = dau + n.chu; luuNhap(id); };
/** Ô trả lời nhanh đang viết dở cho một thư khác: chữ vừa huỷ mà dồn vào đó là lời nói với người này đi tới người kia */
const khacTl = (id, tl) => { const n = nhap[id]; return !!tl && !!n?.tl && n.tl.r !== tl.r && (!!n.chu.trim() || n.tep.length > 0); };
/** Đưa một tin trong sổ về ô soạn của cuộc đó để sửa. Ô soạn đang trả lời một thư khác thì mở ở khung riêng, trả về true. */
const traO = async d => {
  const { b, x, conv: id } = d, tl = x.tl; if (tl && !tl.mat && khacTl(id, tl)) { try { await soanTu(tl.r, b.tca ? 'tca' : 'tl', b.text, x.tep || []); } catch { throw new Error('Đang viết dở một thư khác. Gửi xong thư đó rồi bấm Sửa lại.'); } boDoi(d); veDoi(id); toast('Ô dưới đang trả lời thư khác nên thư này mở ở khung riêng.', null, 8000); return true; }
  const i = String(x.trichChu || '').indexOf(': '), n = N(id); boDoi(d); if (tl) n.tl = tl; traLai(id, b.text, b.st); n.tag = [...(b.tag || []), ...n.tag]; if (b.trich) n.trich ??= { r: b.trich, ai: x.trichChu.slice(0, i), chu: x.trichChu.slice(i + 2) }; n.khan ||= b.khan; n.tca ||= b.tca; n.tep.push(...(x.tep || []).map(t => ({ ...t, k: ++kn, xem: t.anh ? `/u/${t.id}` : '' }))); veDoi(id); if (S.conv === id) { veSoan(); $('#draft')?.focus({ preventScroll: true }); }
};
const oTrong = id => { const n = N(id); return !n.chu.trim() && !n.tep.length && !n.trich && !n.sua; }, HET_GIO = 45_000;
/** Gửi một tin tới cuộc id. Chưa chắc máy chủ đã nhận (rớt mạng, máy chủ lỗi) thì tin nằm lại trong cuộc đó kèm Gửi lại, trả false chứ không báo lỗi.
    Máy chủ từ chối hẳn thì báo lỗi, tra() đưa chữ về ô soạn. Ô soạn đang có câu khác, hay đã sang cuộc khác, thì tin cũng nằm lại trong cuộc của nó. */
export const day = ({ hien = {}, tra, ten, ma = maMoi(), ...b }, id = cuocGui()) => { const d = { id: soMoi(), ma, conv: id, text: b.text || '', x: hien, b, F: [], ...nguoiNhan(id, ten, hien.tl) }; DOI.push(d); return guiSo(d, tra); };
/** giu: hỏng kiểu gì cũng để tin trong sổ, dùng khi gửi lại */
const guiSo = async (d, tra, giu = false) => {
  const id = d.conv, xem = () => S.conv === id && !!C(), cu = d.st; let t; Object.assign(d, { st: 'di', err: '', ngo: false, sua: false }); catDoi(d); if (cu) veDoi(id);
  try {
    if (xem() && !d.b.at) { if (S.conMoi) { S.nhay = 0; history.replaceState(history.state, '', '#' + encodeURIComponent(`tin-${id}`)); dConv = null; await detail(); } if (xem()) { S.cho.push(t = { id: d.id, text: d.text, st: 'dang', x: { ...d.x, ma: d.ma } }); S.vach = 0; veDS(); C().scrollTop = C().scrollHeight; } }
    const p = api('gui', { id, ...d.b, ma: d.ma }); p.then(() => { if (DOI.includes(d) && d.st === 'hong') { boDoi(d); veDoi(id); } }, () => {}); // trả lời trễ hơn mức đợi
    const r = await Promise.race([p, new Promise((_, ko) => setTimeout(ko, HET_GIO, new Error('Máy chủ chưa trả lời.')))]); boDoi(d); if (r.nhac) toast(r.nhac, null, 9000); if (t) t.id = r.id; if (r.cu && xem()) lam(themMoi)(); if (cu) veDoi(id); return r;
  } catch (e) {
    S.cho = S.cho.filter(x => x !== t); const chac = e.st >= 400 && e.st < 500 && ![401, 408, 429].includes(e.st); if (e.st === 409 && d.x.tl) d.x = { ...d.x, tl: { ...d.x.tl, mat: true } }; // thư đang trả lời đã bị xoá
    if (chac && !giu && (!tra || (xem() && oTrong(id)))) { boDoi(d); veDoi(id); tra?.(e); throw e; }
    Object.assign(d, { st: 'hong', err: chac ? e.message : e.message.split(/\.(?: |$)/)[0], ngo: !chac, sua: chac && !d.thoai && !!(d.text || d.x.tep?.length) }); catDoi(d); veDoi(id); if (xem()) C().scrollTop = C().scrollHeight; baoHong({ ...d, loi: d.err, the: d.ma }); hoiSo(); return false;
  }
};
/** Đoạn vừa ghi âm nằm trong cuộc của nó như một tin riêng: gui thì đưa lên luôn, không thì chờ bấm Gửi. Bản ghi giữ trong trang tới khi máy chủ nhận. */
export const themGhi = (conv, f, ten, giay, ai, gui) => { const h = id => ({ thoai: giay, tep: [{ id, name: ten, size: f.size }] }), d = { id: soMoi(), ma: maMoi(), conv, st: 'giu', text: '', thoai: giay, F: [{ k: ++kn, name: ten, size: f.size, xem: '', giu: f, nghe: URL.createObjectURL(f) }], x: h(), goi: () => ({ tep: [d.F[0].id], thoai: giay, hien: h(d.F[0].id) }), ...ai }; DOI.push(d); if (gui) AC.doilai(d.id); veDoi(conv); if (S.conv === conv && C()) C().scrollTop = C().scrollHeight; };
/** Đang sửa một tin đã gửi: ô soạn hiện chữ cũ, chữ đang gõ dở cất trong sua.cu để trả lại khi xong */
const thoiSua = (id = S.conv) => { const n = nhap[id]; if (!n?.sua) return; Object.assign(n, n.sua.cu, { sua: undefined }); if (id === S.conv) veSoan(); };
const suaTin = x => { const m = tinCo(x), c = cuaTin(x); if (!m) return; moRoi(c.id, () => { const n = N(); if (n.tep.length) return toast('Đang có tệp chờ gửi. Gửi hoặc bỏ tệp ra rồi sửa tin.'); const cu = n.sua ? n.sua.cu : { chu: n.chu, st: n.st, tag: n.tag, trich: n.trich, dich: n.dich }; Object.assign(n, { dich: undefined, chu: m.text, st: structuredClone(m.x.st || []), tag: [], trich: null, sua: { r: m.r, chu: bieu(m.text, S.conv).slice(0, 160), anh: m.kind !== 'text', cu } }); veSoan(); const d = $('#draft'); d.focus(); d.setSelectionRange(d.value.length, d.value.length); }); };
const guiSua = async () => { const id = S.conv, n = N(), { r, anh } = n.sua, tho = $('#draft').value, t = tho.trim(); if (!t && !anh) return toast('Tin không được để trống. Muốn bỏ tin thì bấm Thu hồi.'); const b = { r, text: t, st: cat(n.st, tho.length - tho.trimStart().length, t.length), tag: n.tag.filter(x => t.includes(`@${x.ten}`)) }; await api('suatin', b);
  // Máy chủ chưa trả lời mà đã gõ câu kế tiếp, hay đã bấm sửa tin khác: phần đó còn nguyên
  if (n.sua?.r === r) { const g = n.chu === tho ? '' : n.chu.slice(n.chu.startsWith(tho) ? tho.length : 0).trim(); thoiSua(id); if (g) traLai(id, g); if (S.conv === id) { veSoan(); $('#draft').focus({ preventScroll: true }); } } toast('Đã sửa tin.');
};
const guiDi = async (at, chac = false) => {
  const id = cuocGui(), n = N(); if (n.dangDich?.cu === n.chu) return toast('Đang dịch, đợi chữ đổi xong rồi gửi. Muốn gửi nguyên câu này thì bấm nút dịch lần nữa để thôi dịch.', null, 7000), 'hong'; if (n.sua) return guiSua(); if (n.doan) throw new Error('Đang tải phần còn lại của tin nháp, đợi một chút rồi gửi.');
  const tho = $('#draft').value, t = tho.trim(), st = cat(n.st, tho.length - tho.trimStart().length, t.length), F = n.tep; if (F.some(x => x.hong)) return toast('Có tệp chưa tải lên được. Bấm tải lại hoặc bỏ ra rồi gửi.'), 'hong'; if (!t && !F.length) return 'hong'; if (n.trich && !t) return toast('Trả lời kèm trích dẫn thì cần viết thêm chữ.'), 'hong';
  if (t.length > DAI && S.c.type !== 2) return toast(`Mỗi lượt gửi được tới ${so(DAI)} chữ, tin này ${so(t.length)} chữ. Gửi thành tệp giúp.`, null, 9000), 'hong';
  if (S.c.ms) { n.tag.push(...tuGoi(S.c, t, n.tag)); const im = vuongIm(t, n.tag, F.length); if (im) return toast(im, null, 9000), 'hong'; }
  if (S.c.type === 2 && !F.length && !chac && nhacTep(t)) { toast('Thư nhắc tới tệp đính kèm mà chưa kèm tệp nào.', null, 9000, ['Vẫn gửi', async () => { if (cuocGui() === id && await guiDi(at, true) !== 'hong' && at) toast(`Sẽ gửi lúc ${hen(at)}.`); }]); return 'hong'; }
  if (S.c.type === 2) n.tl ??= S.nhan; delete n.doan; nhap[id] = { ...MOI(), ts: n.ts, goc: n.goc, tl: n.tl /* viết tiếp ngay sau khi gửi thì vẫn là nói với người đó */ }; B.go = []; B.noi = null; veSoan(); luuNhap(id, true); if (!at) { giuGoi(); $('#draft').focus({ preventScroll: true }); }
  const goi = () => ({ at, khan: n.khan || undefined, text: t, st: st.length ? st : undefined, trich: n.trich?.r, tag: n.tag.filter(x => t.includes(`@${x.ten}`)), tca: n.tca || undefined, tl: n.tl?.r, tep: F.map(x => x.id), hien: { st, tag: n.tag, trichChu: n.trich ? `${n.trich.ai}: ${n.trich.chu}` : '', tl: n.tl || undefined, tep: F.map(x => ({ id: x.id, name: x.name, size: x.size, anh: x.anh, w: x.w, h: x.h })) } });
  // Tệp còn đang lên máy chủ thì tin nằm chờ ở dưới cùng, lên xong là tự đi, trong lúc đó vẫn nhắn tiếp được
  if (F.some(x => x.dang)) { DOI.push({ id: soMoi(), ma: maMoi(), conv: id, ...nguoiNhan(id, undefined, n.tl), st: 'len', text: t, F, goi, n: { ...n, chu: tho }, get x() { return { ...goi().hien, tep: F.map(x => ({ id: x.id, name: x.name, size: x.size, anh: !!x.xem, xem: x.xem, w: x.w, h: x.h })) }; } }); veDS(); C().scrollTop = C().scrollHeight; return 'doi'; }
  const r = await day({ ...goi(), tra: e => { nhap[id] = { ...n, chu: tho, cho: false, gui: 0, ...(e.st === 409 && n.tl ? { tl: { ...n.tl, mat: true } } : {}) }; luuNhap(id); veSoan(); } }, id); for (const x of F) if (x.xem) URL.revokeObjectURL(x.xem); if (!r) return 'hong';
};

/* ---------- đính kèm ---------- */
let kn = 0; const MB = 1048576, MAX = 100 * MB, TO = 32 * MB, VEDUOC = /\.(jpe?g|png|webp)$/i;
// Trang chưa được tự tải lại khi đang chọn tin, còn tệp hay tin chưa gửi xong, đang đọc tin cũ. Chữ gõ dở đã cất trên máy chủ nên trang đang ẩn thì tải lại được.
/* Tin gửi hỏng hay ghi âm chờ bấm Gửi nằm yên trong sổ, khoá app không làm mất */
chuaKhoa(() => DOI.some(d => ['di', 'len'].includes(d.st)) || Object.values(nhap).some(n => n.tep.some(t => t.dang)));
khiMo(() => { const L = [...noNhap]; noNhap.clear(); for (const id of L) if (nhap[id]) luuNhap(id, true); }); matNeuRa(() => DOI.filter(d => !d.cat).length + Object.entries(nhap).filter(([id, n]) => n.tep.length || (noNhap.has(id) && n.chu.trim())).length);
banKhi((an, nang) => S.chon || Object.values(nhap).some(n => n.sua || (n.doan === undefined && n.chu.trim() && n.chu !== n.goc)) /* đang sửa một tin, hay chữ gõ dở chưa cất được lên máy chủ: tải lại là mất, kể cả khi trang đang ẩn. Còn doan là chữ lấy sẵn từ máy chủ, chưa hỏi xong nên chưa có goc để so. */ || DOI.some(d => !d.cat || d.st === 'di') || Object.values(nhap).some(n => n.tep.length || (n.doan !== undefined && n.chu.trim() && n.chu !== n.doan) /* gõ lúc tin chưa tải xong thì chưa cất */ || (!an && n.chu.trim() && n === nhap[S.conv])) || (!nang && !!S.conv && !!$('#cuon') && S.day === false)); // đang đọc tin cũ: tải lại chỉ mất chỗ đang đọc, không mất gì khác
/** Tệp nhỏ và tệp lớn đi hai hàng, để ảnh gửi sau không phải đợi tệp lớn lên xong */
const hangTai = { nho: Promise.resolve(), to: Promise.resolve() };
const ttTep = t => (t.hong ? esc(t.hong) : t.dang ? t.dut ? `Mất mạng ở ${t.pt || 0}%, đang thử lại` : `Đang tải lên ${t.pt || 0}%${t.size > TO ? ` của ${mb(t.size)}` : ''}` : mb(t.size));
const tienLen = g => { if (g.thoai) return g.F.some(t => t.dut) ? 'Mất mạng, đang thử lại' : 'Đang gửi'; const n = g.F.reduce((a, t) => a + (t.dang ? t.co || 0 : t.size), 0), T = g.F.reduce((a, t) => a + t.size, 0); return `${g.F.some(t => t.dut) ? 'Mất mạng, đang thử lại.' : 'Đang tải lên máy chủ'} ${Math.floor(n / T * 100)}%, ${mb(n) || '0 MB'} trên ${mb(T)}<progress max="${T}" value="${n}"></progress>`; };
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
    if (t.bo) return; try { Object.assign(t, await dayLen(f, t, (n, dut) => { t.co = n; t.dut = dut; t.pt = Math.floor(n / f.size * 100); veTai(t, id); }), { dang: false, dut: false, f: null }); } catch (e) { if (e.bo) return; Object.assign(t, { dang: false, dut: false, hong: e.message || 'không tải lên được' }); if (!DOI.some(d => d.F.includes(t))) toast(`${t.name}: ${t.hong}`, null, 7000); }
    if (S.conv === id) { veKem(); veNutGui(); } xetDoi();
  });
};
/** Tệp vừa lên xong: tin nào đủ tệp rồi thì gửi */
const xetDoi = () => { for (const d of [...DOI]) { if (d.st !== 'len' || d.F.some(t => t.dang)) continue; const h = d.F.find(t => t.hong); if (h) { d.st = 'hong'; d.err = d.thoai ? h.hong : `${h.name}: ${h.hong}`; baoHong({ ...d, loi: d.err, the: d.ma }); } else { const { hien, ...b } = d.goi(); Object.defineProperty(d, 'x', { value: hien, writable: true }); d.b = b; guiSo(d, null, true).then(ok => ok && thaHinh(d)); } veDoi(d.conv); } };
/** Tin đã đi hay đã bỏ thì trả lại chỗ nhớ của ảnh, ghi âm */
const thaHinh = d => { for (const t of d.F) for (const u of [t.xem, t.nghe]) if (u?.startsWith('blob:')) URL.revokeObjectURL(u); };
addEventListener('beforeunload', e => { if (dangGhi() || DOI.some(d => !d.cat) || Object.values(nhap).some(n => n.tep.some(t => t.dang))) e.preventDefault(); });
/** Chèn chữ vào chỗ con trỏ của ô soạn, đứng riêng một dòng, kèm vài ảnh. Dùng cho số tài khoản ngân hàng gửi qua nơi không có thẻ của Zalo. */
nhChen((t, F) => { const x = $('#draft'); if (!x || !duocGui()) return; x.blur(); x.focus({ preventScroll: true }); /* bảng vừa đóng thì Chromium quên con trỏ, phải vào lại ô mới nhớ */ const a = x.value.slice(0, x.selectionStart), b = x.value.slice(x.selectionEnd); chen(`${a && !a.endsWith('\n') ? '\n' : ''}${t}${b && !b.startsWith('\n') ? '\n' : ''}`); if (F.length) taiLen(F); });
/** Đưa ảnh vừa vẽ vào đúng chỗ của tệp cũ, hoặc thêm mới */
const themAnh = (b, ten, id, k = 0) => { const n = N(id), f = new File([b], ten, { type: b.type }), i = n.tep.findIndex(t => t.k === k); if (i < 0) return taiLen([f], id); const cu = n.tep[i], t = { k: ++kn, name: ten, size: b.size, xem: URL.createObjectURL(b) }; n.tep[i] = t; if (cu.xem.startsWith('blob:')) URL.revokeObjectURL(cu.xem); tai(f, t, id); if (S.conv === id) { veKem(); veNutGui(); } };
/** Đưa ảnh vừa chụp vào ô soạn của cuộc id */
export const themChup = (b, id = S.conv) => { themAnh(b, tenAnh('chup-man-hinh', b.type === 'image/png' ? 'png' : 'jpg'), id); if (S.conv === id && !D.open) $('#draft')?.focus({ preventScroll: true }); };
const tenAnh = (dau, duoi) => { const n = new Date(); return `${dau}-${dmy(n).replaceAll('/', '-')}-${hm(n).replace(':', 'h')}.${duoi}`; };

/** Chọn một tệp rồi đưa lên máy chủ, dùng cho đổi ảnh nhóm */
export const doiTep = (accept, cb) => { const f = document.createElement('input'); f.type = 'file'; f.accept = accept; f.addEventListener('change', lam(async () => { const t = f.files[0]; if (!t) return; if (t.size > MAX) throw new Error('Tệp lớn hơn 100 MB.'); const r = await fetch(`/api/tailen?ten=${encodeURIComponent(t.name)}`, { method: 'POST', headers: { 'content-type': 'application/octet-stream', 'x-mm': '1' }, body: t }), j = await r.json(); if (!r.ok) throw new Error(j.loi || 'Không tải lên được'); await cb(j); })); bamTep(f); };

/* ---------- nhắc tên ---------- */
let GT = null;
const trung = (ten, k) => flat(ten).split(/\s+/).some((w, i, a) => a.slice(i).join(' ').startsWith(k));
const timTen = async () => {
  const x = $('#draft'), e = $('#goiten'); if (!x || (S.c.type !== 1 && !S.c.ms)) return; const t = x.value.slice(0, x.selectionStart), m = /(?:^|\s)@([^@\n]{0,30})$/.exec(t); if (!m) return anTen();
  const id = S.conv, ds = await thanhVien(id); if (id !== S.conv || $('#draft') !== x) return; const k = flat(m[1]), ms = S.c.ms ? mucGoi(S.c, kinMs(id), k) : [], L = xepGoi(ms, [...(S.c.tg || S.c.ms || (S.c.wx && !ds.find(v => v.me)?.vai) /* WeChat chỉ cho trưởng nhóm và quản trị viên nhắc cả nhóm */ ? [] : [{ uid: '-1', name: 'All', phu: 'Báo cho cả nhóm' }]), ...ds.filter(v => v.name && !v.me && !(S.c.ms && v.uid === META_AI))].map(v => (!k || trung(v.name, k) ? v : v.gz && trung(v.gz, k) ? { ...v, phu: `Tên Zalo: ${esc(v.gz)}` } : null)).filter(Boolean), m[1]).slice(0, S.c.ms ? 50 : 7); if (!L.length) return anTen();
  GT = { L, i: 0, tu: t.length - m[1].length - 1, den: t.length }; veTen(); e.hidden = false; datGoi();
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
export const moRoi = (conv, f) => { if (D.open) D.close(); if (!S.bds && S.conv === conv && dConv === conv && C()) return f(); S.sauMo = { conv, f, luc: Date.now() }; S.xem = false; moTin(conv); };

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
const THEM = c => { const z = c.type !== 2 && !c.tg && !c.ms && !c.wx, g = z && c.type === 1, n = N(); return [['laykho', 'kho', 'Lấy tệp từ Kho'], ['hengio', 'gio', 'Hẹn giờ gửi'], ['chenmau', 'tia', 'Tin nhắn nhanh'], ['vietlai', 'sao', 'Viết lại tin đang soạn'], ['dichsoan', 'dich', 'Dịch tin đang soạn'], (z || c.wx) && ['guithe', 'nguoi', 'Gửi danh thiếp'], ['guinh', 'nganhang', z ? 'Gửi tài khoản ngân hàng' : 'Chèn tài khoản ngân hàng'], g && ['taopoll', 'bang', 'Tạo bình chọn'], g && ['taoghichu', 'but', 'Tạo ghi chú nhóm'], z && ['taohen', 'chuong', 'Nhắc hẹn trên Zalo'], z && ['khan', 'khan', n.khan === 1 ? 'Bỏ quan trọng' : 'Gửi kiểu quan trọng', n.khan === 1 ? '0' : '1'], z && ['khan', 'khan', n.khan === 2 ? 'Bỏ khẩn' : 'Gửi kiểu khẩn', n.khan === 2 ? '0' : '2'], ['themnhac', 'viec', `Nhắc ${ST.set.goi} về cuộc trò chuyện này`]]; };
/** Mở tấm r trong khung xem: lật được các ảnh của khung chat đang mở, còn ảnh nằm ngoài thì chỉ mình nó */
const moAnh = (r, viec) => { if (trongKhung(r)) return xemAnh(r, ANHS(), viec); const { m, c } = NGOAI.get(Number(r)) || {}; if (m) xemAnh(r, [{ ...m, conv: c.id, cn: c.name }], viec, {}); };
/** Chép ảnh vào bộ nhớ tạm. Safari chỉ cho chép ngay trong cú bấm nên phải đưa lời hứa chứ không đợi tải xong. */
const chepAnh = async x => {
  const k = x.includes('/') ? x : `${x}/0`, lay = async () => { await layTep(k); const b = await createImageBitmap(await (await fetch(`/f/${k}`)).blob()), v = document.createElement('canvas'); v.width = b.width; v.height = b.height; v.getContext('2d').drawImage(b, 0, 0); return new Promise((ok, ko) => v.toBlob(p => (p ? ok(p) : ko(new Error('Không chép được ảnh này.'))), 'image/png')); };
  if (!navigator.clipboard?.write || !window.ClipboardItem) throw new Error('Trình duyệt này không cho chép ảnh, bấm Lưu về máy.'); const L = lay(); L.catch(() => {}); try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': L })]); } catch (e) { await L; if (e.name !== 'NotAllowedError') throw e; toast('Bấm vào app một cái rồi chép lại ảnh.', null, 7000, ['Chép ảnh', () => chepAnh(x)]); return; } toast('Đã sao chép ảnh.');
};
const CHEP = t => chep(t).then(() => toast('Đã sao chép.'));
let lucGui = 0;
export const AC = {
  ...ADOC(() => veDS()),
  molai: () => { S.tai = 'tai'; lanLai = 0; veDS(); return detail(); }, cu: () => cuHon(), toidau: () => { const r = S.dau?.r; if (!r) return; S.vachO = { conv: S.conv, r }; if (!S.tin.some(m => m.r === r)) return moTin(S.conv, r); S.vach = r; S.dau = null; veDS(); S.neo = false; const e = C(), v = $('.vach', e); if (v) e.scrollTop += v.getBoundingClientRect().top - e.getBoundingClientRect().top - 6; }, xuong: () => { if (S.conMoi) { S.nhay = 0; dConv = null; return hashVe(); } if (S.c.type === 2) { S.duoi = 0; veXuong(); return toiCuoi(); } cuonCuoi(); },
  pic: x => xemAnh(x, ANHS()),
  tep: x => { const [r, i] = x.split('/'), m = tinCo(r); return moTep(r, i, { ...m, conv: S.conv, thu: m?.kind === 'mail' }); }, tai1: x => { anMenu(); return taiTep(...x.split('/')); }, tepmuc1: x => { anMenu(); return moThuMuc(x); }, thulai: () => { for (const e of $('.ms').children) if ($('.lost', e)) e.va = null; veDS(); },
  phatv: async (x, e) => { if (coCuaRoi()) return xemAnh(x, ANHS()); /* app máy tính: phim mở ở cửa sổ rời như ảnh, kéo qua màn hình khác được */ const s = $('small', e), id = S.conv; e.disabled = true; try { await layTep(`${x}/0`, { bao: t => { s.hidden = !t; s.textContent = t; }, con: () => S.conv === id }); if (S.conv !== id) return; (S.phat ??= new Set()).add(Number(x)); veDS(); $(`.ms video[data-r="${x}"]`)?.play().catch(() => {}); /* trình duyệt chưa cho tự phát thì còn nút phát */ } finally { e.disabled = false; } },
  gui: () => vuaGhi() || (lucGui = Date.now(), guiDi().catch(e => { lucGui = 0; throw e; })), like: () => vuaGhi() || Date.now() - lucGui < 700 /* bấm đúp nút Gửi: gửi xong nút đã đổi thành hình ngón cái */ || day({ text: '/-strong' }),
  guihuy: async x => { const id = S.conv, r = await api('gui/huy', { id: Number(x) }); if (!r.ok) return toast(chuaHuy(r)); if (r.thu) return moNhap(r.thu); if (r.thoai) { const d = { id: soMoi(), ma: maMoi(), conv: id, st: 'giu', huyLuc: Date.now(), text: '', thoai: r.thoai, F: [], b: { tep: r.tep.map(t => t.id), thoai: r.thoai }, x: { thoai: r.thoai, tep: r.tep }, ...nguoiNhan(id) }; DOI.push(d); catDoi(d); S.cho = S.cho.filter(g => g.id !== Number(x)); veDoi(id); return toast('Đã huỷ, ghi âm chưa gửi.'); } let lan = ''; if (r.tl && !r.tl.mat && khacTl(id, r.tl)) try { await soanTu(r.tl.r, r.tca ? 'tca' : 'tl', r.text, r.tep); return toast('Đã huỷ, thư chưa gửi. Ô dưới đang trả lời thư khác nên thư này mở ở khung riêng.', null, 8000); } catch { lan = 'Đã huỷ. Ô soạn đang có chữ của hai thư, xem lại dòng Tới trước khi gửi.'; }
    if (r.tl) N(id).tl = r.tl; traLai(id, r.text, r.st); const n = N(id); if (r.tca) n.tca = true; if (r.tag) n.tag = [...r.tag, ...n.tag]; n.trich ??= r.trich || null; n.khan ||= r.khan; n.tep.push(...r.tep.map(t => ({ ...t, k: ++kn, xem: t.anh ? `/u/${t.id}` : '' }))); if (S.conv === id) { S.cho = S.cho.filter(g => g.id !== Number(x)); veDS(); veSoan(); } toast(r.da ? `Đã dừng sau ${r.da} tin. Phần chưa gửi nằm lại trong ô soạn.` : lan || 'Đã huỷ, tin chưa gửi.', null, lan ? 9000 : undefined); },
  doihuy: x => { const d = DOI.find(d => d.id === x); if (!d || Date.now() - d.huyLuc < 700 /* bấm đúp Huỷ: chỗ đó vừa đổi thành nút Bỏ */) return; if (d.st === 'len' && d.thoai) { const [t] = d.F; thoi(t); d.F = [{ ...t, dang: false, hong: '' }]; d.st = 'giu'; d.huyLuc = Date.now(); veDoi(d.conv); return toast('Đã huỷ, ghi âm chưa gửi.'); } if (d.st === 'len' && khacTl(d.conv, d.n.tl)) { d.st = 'hong'; d.err = 'đã bấm dừng'; d.huyLuc = Date.now(); return veDoi(d.conv); } boDoi(d); const n = N(d.conv); if (d.st === 'len') { if (d.n.tl) n.tl = d.n.tl; traLai(d.conv, d.text, d.goi().st); n.tag = [...d.n.tag, ...n.tag]; n.trich ??= d.n.trich; n.khan ||= d.n.khan; n.tep.push(...d.F); if (S.conv === d.conv) veSoan(); toast('Đã huỷ, tin nằm lại trong ô soạn.'); } else { for (const t of d.F) thoi(t); toast(d.ngo ? 'Đã bỏ. Nếu tin đã kịp tới máy chủ trước lúc rớt mạng thì vẫn đi.' : d.thoai ? 'Đã bỏ ghi âm.' : 'Đã bỏ tin chưa gửi.', () => { DOI.push(d); catDoi(d); veDoi(d.conv); hoiSo(); }); setTimeout(() => { if (!DOI.includes(d)) thaHinh(d); }, 10_000); } veDoi(d.conv); }, doisua: x => { const d = DOI.find(d => d.id === x); return d && traO(d); },
  doilai: x => { const d = DOI.find(d => d.id === x); if (!d || !['hong', 'giu'].includes(d.st)) return; if (d.b?.at && d.b.at < Date.now() + 3e4 && !d.ngo /* chưa chắc máy chủ đã nhận thì hỏi lại đúng mã cũ, có khi tin đã đi đúng giờ rồi */) return traO(d).then(k => k || toast('Giờ hẹn đã qua nên tin về lại ô soạn, chưa gửi.', null, 7000)); if (d.b && !d.F.some(t => t.giu)) return guiSo(d, null, true); d.st = 'len'; d.F = d.F.map(t => (t.giu ? { ...t } : t)); for (const t of d.F) if (t.hong || t.giu) tai(t.giu || t.f, t, d.conv); veDoi(d.conv); xetDoi(); }, lenlai: x => { const t = N().tep.find(t => t.k === Number(x)); if (t?.f) { tai(t.f, t, S.conv); veKem(); } },
  vekem: async x => { const id = S.conv, t = N().tep.find(t => t.k === Number(x)); if (!t) return; const b = await veAnh(t.xem, { ten: t.name }); if (b) themAnh(b, t.name.replace(/\.\w+$/, b.type === 'image/png' ? '.png' : '.jpg'), id, t.k); },
  chupmh: async x => { const id = S.conv, b = await chupVe(x); if (b) themChup(b, id); },
  vetin: async x => { const [r] = x.split('/'), c = cuaTin(r); await layTep(x.includes('/') ? x : `${x}/0`); const b = await veAnh(`/f/${x}`, { ten: 'Ảnh trong tin' }); if (b) moRoi(c.id, () => themAnh(b, tenAnh('anh', b.type === 'image/png' ? 'png' : 'jpg'), c.id)); },
  guilai: x => { const [id, k] = x.split(' '); return api('gui/lai', { id: Number(id), khongTrich: k === 'khong' || undefined }); }, guibo: async x => { if ((await api('gui/bo', { id: Number(x) })).thu) toast('Thư còn nằm trong Thư nháp.'); }, batgui: async () => { await doi({ gui: true }); veSoanLai(); veDS(); },
  chonanh: () => { const f = $('#ftep'); f.accept = 'image/*'; f.click(); }, chontep: () => { const f = $('#ftep'); f.accept = ''; f.click(); },
  bokem: x => { const n = N(), t = n.tep.find(t => t.k === Number(x)); if (!t) return; thoi(t); n.tep = n.tep.filter(y => y !== t); if (t.xem.startsWith('blob:')) URL.revokeObjectURL(t.xem); veKem(); veNutGui(); }, botrich: () => { N().trich = null; veSoan(); luuNhap(); $('#draft').focus(); },
  traloi: x => { anMenu(); const m = tinCo(x), c = cuaTin(x); if (!m || !duocGui(c)) return; if (!m.g && !m.tl) return thieuMa('trả lời kèm trích dẫn', c); moRoi(c.id, () => { thoiSua(); N().trich = { r: m.r, ai: m.self ? 'chính mình' : m.who || c.name, chu: (bieu(chuTag(m), c.id) || (m.kind === 'photo' && m.x.gif ? 'Ảnh động' : NHAN[m.kind]) || 'Tin').slice(0, 160), anh: (m.kind === 'photo' || m.kind === 'video') && !m.del ? 1 : undefined }; veSoan(); $('#draft').focus(); }); },
  tingoc: async x => { const j = await api(`goc?id=${encodeURIComponent(S.conv)}&r=${x}`); if (j.r) return moTin(S.conv, j.r); if (j.thu) return toast('Tin gốc đã bị thu hồi.'); toast(j.t ? `App chưa có tin gốc này, tin đó gửi ${tmf(j.t)}.` : 'Tin trích dẫn cũ này không ghi mã tin gốc nên app không tìm được.', null, 7000, j.gan ? ['Xem quanh lúc đó', () => moTin(S.conv, j.gan)] : undefined); },
  nhacten: () => { const x = $('#draft'); x.focus(); chen(/(^|\s)$/.test(x.value.slice(0, x.selectionStart)) ? '@' : ' @'); return timTen(); }, chonten: x => chonTen(Number(x)),
  aixem: async () => { const id = S.conv, d = await api(`daxem?id=${encodeURIComponent(id)}`), L = l => `<ul class="lines">${l.map(x => `<li class="moi">${av({ name: x.ten || '?', anh: x.anh || '' }, ' m')}<span class="grow">${esc(x.ten || 'Chưa rõ tên')}</span></li>`).join('')}</ul>`; if (S.conv === id) dlg('Tin cuối của bạn', `<h3>Đã xem (${d.ng.length})</h3>${L(d.ng)}${d.toi?.length ? `<h3>Đã nhận, chưa xem (${d.toi.length})</h3>${L(d.toi)}` : ''}`); },
  thtcn: () => { const n = N(); n.tca = !n.tca; veNhan(); if (n.chu.trim()) luuNhap(); $('#draft').focus(); }, thdoitl: () => { const n = N(); n.tl = S.nhan; veNhan(); if (n.chu.trim()) luuNhap(); $('#draft').focus(); },
  thmr: async () => { const id = S.conv, n = N(), d = tlDang(); if (n.tep.some(t => t.dang)) return toast('Đợi tệp tải lên xong rồi mở.'); await soanTu(d.r, n.tca ? 'tca' : 'tl', n.chu, n.tep.filter(t => t.id).map(({ id, name, size, anh }) => ({ id, name, size, anh }))); nhap[id] = MOI(); luuNhap(id, true); if (S.conv === id) veSoan(); },
  banghinh: (x, e) => bang(HINH.map(([t, l]) => `<h3 class="sm dim">${t}</h3><div class="hinh">${l.map(i => `<button data-a="chenhinh" data-v="${i}">${i}</button>`).join('')}</div>`).join(''), e.getBoundingClientRect().left, e.getBoundingClientRect().top, 'hinhs', true), chenhinh: x => chen(x),
  menutin: (x, e) => { const L = cumCua(e); return moMenuTin(dauCum(L), ...canh(e), { bo: L, ca: true }); }, thacx: (x, e) => { const m = tinCo(cuoiCum(cumCua(e))); if (!m?.g) return thieuMa('thả cảm xúc'); bang(hangCx(m), ...canh(e)); }, tlnhanh: (x, e) => AC.traloi(dauCum(cumCua(e))),
  tha: x => { anMenu(); const i = x.indexOf(' '); return api('cx', { r: Number(x.slice(0, i)), icon: x.slice(i + 1) }); },
  nkluut: x => { const m = tinCo(x), n = m?.x.nh; return n && luuTheNH({ ...n, bin: /A00000072701\d\d0006(\d{6})/.exec(n.qr || '')?.[1] }); },
  chepstk: async x => { await chep(x); toast(`Đã chép số tài khoản ${x}.`); }, qrnh: x => { const m = tinCo(x), n = m.x.nh; dlg('Quét để chuyển khoản', `<img class="qr2" src="/q/${m.r}" alt="Mã QR chuyển khoản"><p class="nhg"><b class="stk">${esc(n.stk)}</b><br>${esc([n.ten && `Ngân hàng ${n.ten}`, n.chu].filter(Boolean).join(', '))}</p><p class="sm dim">Mở app ngân hàng trên điện thoại, chọn quét mã QR. Xem lại tên người nhận trước khi chuyển.</p>`); },
  chepchu: x => { anMenu(); return CHEP(chuCua(tinCo(x))); }, chuanh: x => moAnh(x, 'chu'), dichanh: x => moAnh(x, 'dich'), dichtin: x => (trongKhung(x) ? dichTin([x]) : dichRieng(chuCua(tinCo(x)), cuaTin(x).id)),
  tocdo: () => { const t = { 1: 1.5, 1.5: 2, 2: 1 }[tocDo()]; localStorage['mm.toc'] = t; document.querySelectorAll('audio').forEach(a => { a.playbackRate = t; }); document.querySelectorAll('[data-a=tocdo]').forEach(b => { b.textContent = `${t}x`; }); for (const e of $('.ms')?.children || []) if ($('audio', e)) e.va = null; }, thoaichu: async x => { const r = Number(x); quenHong(r); if (!trongKhung(x)) { toast('Đang nghe để chép ra chữ', null, 120_000); const { chu } = await api('thoai/chu', { r }); anToast(); if (!chu) (S.cam ??= new Set()).add(r); baoChu(r, chu); return chu ? bangChu('Chữ trong tin thoại', chu) : toast('Không nghe ra chữ nào trong tin thoại này.'); } (S.nghe ??= new Set()).add(r); veDS(); let chu = ''; try { ({ chu } = await api('thoai/chu', { r })); if (!chu) (S.cam ??= new Set()).add(r); } finally { S.nghe.delete(r); baoChu(r, chu); } },
  nhactin: x => nhacTin(tinCo(x), cuaTin(x)), danhdau: async x => { anMenu(); const L = x.split(' ').map(tinCo), co = L.filter(m => m.sao); await api('sao', { r: (co.length ? co : L.slice(0, 1)).map(m => m.r), on: !co.length }); toast(co.length ? 'Đã bỏ đánh dấu.' : 'Đã đánh dấu, xem lại ở mục Việc.'); }, xoaminh: x => { anMenu(); xoaPhiaToi(x); }, xoaminh2: async x => { await api('xoaminh', { r: x.split(' ').map(Number) }); D.close(); thoiChon(); toast('Đã xoá ở phía mình.'); }, xoachung: x => { anMenu(); hoiXoa(x, 'xoachung2', 'Xoá $ với cả nhóm?', 'Không ai trong nhóm còn thấy nữa.', 'Xoá'); }, xoachung2: async x => { await api('xoachung', { r: x.split(' ').map(Number) }); D.close(); toast('Đã xoá với cả nhóm.'); },
  themsoan: (x, e) => { const r = e.getBoundingClientRect(); menu(THEM(S.c), r.left, r.top, '', true); }, kieuchu: () => { const e = $('#dinhdang'), mo = e.hidden; e.hidden = !mo; localStorage['mm.dd'] = mo ? '1' : '0'; $('[data-a=kieuchu]').setAttribute('aria-pressed', mo); if (mo) veKieu(); $('#draft').focus(); }, kieu: x => datKieu(x),
  khan: x => { anMenu(); N().khan = Number(x); veSoan(); $('#draft').focus(); }, guithe: () => { anMenu(); const id = S.conv; return chonThe(async (uid, ten) => { if (await day({ the: uid, hien: { the: uid, theTen: ten } }, id)) toast('Đang gửi danh thiếp.'); }); },
  laykho: () => { const id = S.conv, n = N(id); if (!duocGui()) return; if (n.sua) { anMenu(); return toast('Đang sửa tin. Bấm Gửi để xong, hoặc bấm X để thôi, rồi gửi tệp.'); } return layKho({ acc: S.c.acc, con: 20 - n.tep.length, xong: L => { n.tep.push(...L.map(t => ({ ...t, k: ++kn, xem: t.anh ? `/u/${t.id}` : '' }))); if (S.conv === id) { veKem(); veNutGui(); $('#draft')?.focus({ preventScroll: true }); } } }); },
  hengio: () => { anMenu(); if (!$('#draft').value.trim() && !N().tep.length) return toast('Soạn tin trước rồi mới hẹn giờ.'); dlg('Hẹn giờ gửi', `<form class="gap8" data-f="hengio"><p class="sm dim">App tự gửi tới ${esc(S.c.name)} đúng giờ, kể cả khi đã tắt máy này.</p>${oGio(0, true)}<p class="warn" role="alert" hidden></p><div class="row"><button class="b p">Hẹn gửi</button><button type="button" class="b" data-a="dong">Thôi</button></div></form>`); },
  vietlai: () => { anMenu(); const id = cuocGui(), n = N(id), cu = n.chu, kc = n.st; if (n.doan) throw new Error('Đang tải phần còn lại của tin nháp, đợi một chút rồi bấm lại.'); if (!cu.trim()) return toast('Soạn tin trước rồi mới nhờ viết lại.');
    // Bản mới chỉ được vào đúng ô soạn của cuộc này, và chỉ khi ô đó còn nguyên chữ lúc bấm
    const con = chu => S.conv === id && $('#detail')?.cuoc === id && N(id) === n && n.chu === chu, dat = (chu, st) => { Object.assign(n, { chu, st }); veSoan(); luuNhap(id); $('#draft')?.focus(); };
    moVietLai({ chu: cu.trim(), gui: { conv: id, nhac: n.tag.map(x => x.ten).filter(x => cu.includes(`@${x}`)) }, xet: () => { if (!con(cu)) throw new Error('Ô soạn vừa đổi hoặc đã sang cuộc trò chuyện khác nên chưa thay. Chép bản mới ra rồi dán vào giúp.'); }, dung: d => { dat(d, []); toast('Đã thay bản mới, xem lại rồi gửi.', () => (con(d) && !n.sua ? dat(cu, kc) : toast('Ô soạn đã đổi sau khi thay nên không hoàn tác được nữa.'))); } }); },
  ...ADC, chepanh: x => chepAnh(x),
  suatin: x => { anMenu(); suaTin(x); }, thoisua: () => { thoiSua(); $('#draft')?.focus(); }, motele: x => { anMenu(); open(x, '_blank', 'noopener,noreferrer'); }, thuhoi: x => { anMenu(); const c = cuaTin(x.split(/[ |]/)[0]); hoiXoa(x, 'thuhoi2', 'Thu hồi $?', `Tin biến mất ở máy của mọi người trong cuộc trò chuyện. ${c.tg || c.ms || c.wx ? 'App cũng xoá theo.' : 'App vẫn giữ lại chữ đã gửi.'}`, 'Thu hồi'); }, thuhoi2: async x => { D.close(); const r = x.split(' ').map(Number); await api('thuhoi', { r }); toast(r.length > 1 ? `Đã thu hồi cả ${r.length} ảnh.` : 'Đã thu hồi.'); },
  denngay: x => { anMenu(); const h = day0(Date.now()), iso = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }, nut1 = (t, chu) => `<button type="button" class="b" data-a="toingay" data-v="${t}">${chu}</button>`; dlg('Đi tới ngày', `<form class="gap8" data-f="toingay"><div class="hr"><input type="date" name="ngay" required data-c="toingay" max="${iso(h)}" value="${iso(Number(x) || h)}" aria-label="Ngày"><button class="b p">Đi tới</button></div></form><div class="row wrap">${nut1(h - 7 * 864e5, 'Tuần trước')}${nut1(h - 30 * 864e5, 'Tháng trước')}${nut1(h - 365 * 864e5, 'Năm trước')}${nut1(1, 'Tin đầu tiên')}</div>`); }, toingay: x => toiNgay(Number(x)), cndich: async () => { const l = [...CN.keys()]; thoiChon(); await dichTin(l); }, cnxoa: () => xoaPhiaToi([...CN.keys()].join(' ')), 
  cot: () => { S.cotMo = !S.cotMo; if (innerWidth >= 1240) localStorage['mm.cot'] = S.cotMo ? '1' : '0'; moCot(); }, luive: () => roiCuoc(), mocot: () => moTT(), timtrong: () => cot('tim'),
};
const hashVe = () => { const h = `tin-${S.conv}`; if (hash() === h) return detail(); di(h); };
/** Nhảy tới tin đầu tiên của một ngày trong cuộc trò chuyện đang mở */
const toiNgay = async t => { const id = S.conv, m = await api(`toingay?id=${encodeURIComponent(id)}&t=${t}`); if (D.open) D.close(); if (!m.r) return toast('Cuộc trò chuyện này chưa có tin nào.'); if (t > 1 && m.ts < t) toast('Từ ngày đó tới nay không có tin nào, đang ở tin mới nhất.'); else if (t > 1 && day0(m.ts) !== day0(t)) toast(`Ngày đó không có tin, đang ở ${NGAY(m.ts).toLowerCase()}.`); moTin(id, m.r); };

/* ---------- chuột, chạm, phím ---------- */
/** Thanh nút nhỏ hiện ra khi rê chuột vào một tin. Bình thường nằm ngay bên cạnh tin: app.css chừa sẵn chỗ đó, nên nó không bao giờ đè lên chữ, ảnh hay nút của tin.
    Khung tệp thì được rộng hơn: tên ngắn, bên cạnh còn chỗ thì thanh nút nằm ngoài; tên dài, bên cạnh hết chỗ thì khung mang lớp nuttr, thanh nút vào hàng dưới của khung, đứng trước nút Mở thư mục và Tải về, chỗ đó cũng chừa sẵn. */
const TB = document.createElement('div'), RETB = matchMedia('(hover:hover) and (pointer:fine),(any-pointer:fine) and (min-width:700px)') /* phải khớp với app.css */;
/** Chỗ còn trống bên cạnh một tin, phía thanh nút sẽ nằm */
const choBen = h => { const c = C(), k = c.getBoundingClientRect(), b = h.getBoundingClientRect(), l = k.left + c.clientLeft; return h.closest('.t.me') ? b.left - l : l + c.clientWidth - b.right; };
/** Tệp chưa có trên máy: lát nữa có thì khung rộng thêm nút Mở thư mục và câu "Đã có trên máy", tính trước để lúc đó khung khỏi đổi dáng */
const seRong = f => { if (!window.MotMoiPC || $('[data-a=tepmuc]', f)) return 0; const s = $('small', f); if (!s) return 34; const g = document.createRange(); g.selectNodeContents(s); return 34 + Math.max(0, g.getBoundingClientRect().width + 8 * parseFloat(getComputedStyle(s).fontSize) - s.offsetWidth); };
/** Đo những khung tệp chưa đo ở bề ngang và cỡ chữ này. Đo cả loạt rồi mới đổi lớp, trình duyệt chỉ phải dàn trang một lần. */
const xepTep = () => {
  const c = C(), w = c?.clientWidth; if (!w) return; if (TB.w !== w) { TB.w = w; TB.remove(); } /* vừa mở cột hay kéo cửa sổ: thanh nút đang nằm theo chỗ cũ */ if (!RETB.matches) return; const k = `${w} ${document.documentElement.style.getPropertyValue('--co')}`, F = [...c.querySelectorAll('.hang .fm')].filter(f => f.do !== k); if (!F.length) return;
  for (const f of F) f.classList.remove('nuttr'); const can = ($('#detail').clientWidth <= 480 ? 66 : S.c.wx ? 98 : 130) + 10, L = F.map(f => choBen(f.closest('.hang')) - seRong(f) < can); F.forEach((f, i) => { f.do = k; f.classList.toggle('nuttr', L[i]); });
};
/** Tin cao quá khung nhìn thì chân tin nằm khuất bên dưới: kéo thanh nút lên chỗ còn thấy, và lên trên nút xuống cuối nếu trùng chỗ */
const nangTB = h => { if (TB.parentNode !== h) return; const b = TB.getBoundingClientRect(), x = $('.xuong'), q = x && !x.hidden && x.getBoundingClientRect(), y = q && b.right > q.left && b.left < q.right ? q.top : C().getBoundingClientRect().bottom; TB.style.bottom = `${Math.max(0, Math.min(h.offsetHeight - b.height, h.getBoundingClientRect().bottom - y + 6))}px`; };
document.addEventListener('pointerover', e => {
  if (e.pointerType !== 'mouse') return; const h = e.target.closest?.('#cuon .t .hang'), t = h?.closest('.t'); if (!t || !t.dataset.r) return; if (h.contains(TB)) return nangTB(h);
  const L = t.dataset.r.split(' '), m = tinCo(dauCum(L)), g = hoiDuoc(m); TB.innerHTML = `${g ? nut('tlnhanh', 'traloi', 'Trả lời') : ''}${(g || (S.c.kenh && m?.g && !m.del && thaDuoc(S.c))) && !S.c.wx ? nut('thacx', 'cuoi', 'Thả cảm xúc') : ''}${m && chuyenDuoc(m) ? nut('chuyentiep', 'chuyen', L.length > 1 ? `Chuyển tiếp cả ${L.length} ảnh` : 'Chuyển tiếp', t.dataset.r) : ''}${nut('menutin', 'cham', 'Thao tác khác')}`;
  TB.className = 'tb'; TB.style.bottom = ''; const f = $('.fm.nuttr', h); if (f) return $('.ntp', f).before(TB); h.append(TB); if (choBen(h) >= TB.offsetWidth + 7) return nangTB(h); const f1 = $('.fm', h); if (f1) { f1.classList.add('nuttr'); return $('.ntp', f1).before(TB); }
  TB.classList.add('gon'); if (choBen(h) < TB.offsetWidth + 7) TB.remove(); else nangTB(h); // hiếm lắm mới tới đây, ví dụ cắm chuột vào điện thoại: bớt còn hai nút, vẫn không đủ chỗ thì thôi, bấm chuột phải vẫn có đủ
});
// Đang chọn nhiều tin thì bấm vào đâu trên tin cũng là chọn
document.addEventListener('click', e => { if (!S.chon) return; const t = e.target.closest?.('#cuon .t[data-r]'); if (!t?.dataset.r) return; e.preventDefault(); e.stopPropagation(); chonCum(t.dataset.r.split(' '), e.target.closest('.pics [data-v]')?.dataset.v); }, true);
export const formSoan = async (k, d) => { if (k === 'toingay') { const t = new Date(`${d.ngay}T00:00:00`).getTime(); if (!(t > 0)) throw new Error('Chọn một ngày đã'); await toiNgay(t); return true; } if (k !== 'hengio') return false; const at = layGio(d.at); if (!(at > Date.now())) throw new Error('Giờ gửi phải sau lúc này'); const doi = await guiDi(at); D.close(); if (doi !== 'hong') toast(doi === 'doi' ? `Tệp lên xong thì app đặt lịch gửi lúc ${hen(at)}, đừng tắt trang trước lúc đó.` : `Sẽ gửi lúc ${hen(at)}.`); return true; };
document.addEventListener('pointerdown', e => { if (S.xem && e.target.closest('#detail')) { S.xem = false; daDoc(); } });
document.addEventListener('input', e => { const x = e.target; if (x.id === 'draft') { khoaEnter = 0; if (x.value.trim()) x.closest('.soanth')?.classList.add('conhap'); /* xoay ngang xoay dọc thì ô đang gõ vẫn còn */ daGo(); lam(timTen)(); lam(goiMau)(x); lam(goiDan)(N(), !!GT || $('#goiten')?.hidden === false); } else if (x.id === 'ctchu') { x.style.height = 'auto'; x.style.height = `${Math.min(x.scrollHeight + 2, 118)}px`; } });
// Bấm thanh định dạng thì ô soạn không mất chỗ đang bôi đen
document.addEventListener('mousedown', e => { if (e.target.closest?.('#dinhdang')) e.preventDefault(); });
document.addEventListener('change', e => { if (e.target.id === 'ftep') { taiLen([...e.target.files]); e.target.value = ''; } });
document.addEventListener('keydown', e => {
  if (e.target.id !== 'draft' || e.isComposing) return; if (phimMau(e) || (!GT && phimDan(e))) return e.preventDefault(); const kk = (e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && { b: 'b', i: 'i', u: 'u' }[e.key.toLowerCase()]; if (kk && S.c.type !== 2) { e.preventDefault(); return datKieu(kk); }
  if (GT) { if (['ArrowDown', 'ArrowUp'].includes(e.key)) { e.preventDefault(); GT.i = (GT.i + (e.key === 'ArrowDown' ? 1 : GT.L.length - 1)) % GT.L.length; return veTen(); } if (['Enter', 'Tab'].includes(e.key)) { e.preventDefault(); return chonTen(GT.i); } if (e.key === 'Escape') { e.preventDefault(); return anTen(); } }
  if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && e.code === 'KeyT' && vietSang(S.c)) { e.preventDefault(); return lam(dichSoan)(vietSang(S.c)); }
  if (e.key === 'Escape' && N().sua) return thoiSua(); if (e.key === 'ArrowUp' && !e.target.value && !e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey && !N().sua) { const m = S.tin.findLast(m => suaDuoc(m)); if (m) { e.preventDefault(); return suaTin(m.r); } }
  if (e.key === 'Escape' && N().trich) { N().trich = null; return veSoan(); } if (e.key === 'Enter' && (e.ctrlKey || e.metaKey || (!e.shiftKey && !cham.matches && S.c.type !== 2))) { e.preventDefault(); if (!e.repeat && Date.now() - khoaEnter > 500) lam(guiDi)(); }
});
/** Bảng vừa dán: danbang.js hỏi hình hay chữ, ở đây lo phần đưa vào ô soạn */
const oBang = () => { const id = S.conv, goc = nhap[id]; let n = null; return { cu: () => nhap[id] === goc, con: () => S.conv === id && $('#detail')?.cuoc === id && !!$('#draft') && duocGui() && !nhap[id]?.sua, gan: b => { const c = kn; n = N(id); taiLen([new File([b], tenAnh('bang', 'png'), { type: 'image/png' })], id); return kn > c ? kn : 0; }, bo: k => { if (N(id) !== n && !N(id).tep.some(t => t.k === k)) return false; AC.bokem(k); return true; } }; }; // gửi xong là ô soạn mang bản nháp mới; còn bản cũ mà không thấy hình thì người dùng vừa tự gỡ
document.addEventListener('paste', e => { if (!$('#draft') || !duocGui() || D.open || (e.target.matches?.('input,textarea') && e.target.id !== 'draft')) return; if (!nhap[S.conv]?.sua && !e.target.isContentEditable && danBang(e, oBang())) return; const F = [...(e.clipboardData?.files || [])]; if (!F.length || e.clipboardData.types.includes('text/plain')) return; e.preventDefault(); taiLen(F.map(f => /^image\.\w+$/.test(f.name) ? new File([f], tenAnh('anh', f.name.slice(6)), { type: f.type }) : f)); });
const coTep = e => $('#draft') && duocGui() && !D.open && e.dataTransfer?.types.includes('Files'); let thaT = 0;
document.addEventListener('dragover', e => { if (!e.dataTransfer?.types.includes('Files')) return; e.preventDefault(); const o = coTep(e) && e.target.closest('#detail'); e.dataTransfer.dropEffect = o ? 'copy' : 'none'; const t = $('.tha'); if (!t) return; t.hidden = !o; clearTimeout(thaT); thaT = setTimeout(() => { t.hidden = true; }, 400); });
document.addEventListener('drop', e => { if (!e.dataTransfer?.types.includes('Files')) return; e.preventDefault(); const t = $('.tha'); if (t) t.hidden = true; if (coTep(e) && e.target.closest('#detail')) taiLen([...e.dataTransfer.files]); });
document.addEventListener('error', e => { const x = e.target; if (x.tagName !== 'IMG' && x.tagName !== 'VIDEO' && x.tagName !== 'AUDIO') return; if (x.closest('.av')) return x.remove(); if (x.closest('.xk')) { if (x.classList.contains('xh')) x.remove(); return; } if (x.closest('.vid')) return x.remove(); if (x.closest('.qh')) { x.closest('.qh').classList.remove('qh'); return x.remove(); } if (x.classList.contains('dan')) return danHong(x); if (x.closest('.gbc')) return x.remove(); if (x.classList.contains('gbh')) { x.outerHTML = '<p>Zalo không còn giữ ảnh này.</p>'; return; } if (x.closest('#danbo')) { x.outerHTML = ic('dan'); return; } if (x.closest('.tl')) return x.remove(); if (x.closest('.xs')) { x.outerHTML = ic(x.dataset.kind === 'video' ? 'phat' : 'anh'); return; } if (x.closest('.lkh')) return x.closest('.lkh').remove(); if (x.closest('.oa')) { const o = x.closest('.oa'); o.classList.add('mat'); x.outerHTML = o.dataset.kind === 'video' ? ic('phat') : `${ic('anh')}<small>Chưa có ảnh</small>`; return; } if (x.closest('.ex')) { const o = x.closest('.ex'); if (o.dataset.ten) { o.outerHTML = hinhTep(o.dataset.ten); return; } o.className = `ex ${o.dataset.k}`; o.textContent = o.dataset.e; return; } if (x.closest('#dands,#gifds,#dangoi')) return x.closest('button').remove(); if (x.dataset.r) { const m = tinCo(x.dataset.r); if (m) lyDoMat(x.closest('button,.pt') || x, m); } }, true);
