/* Một cuộc trò chuyện: khung tin, thanh soạn, xem ảnh, chuyển tiếp. Cột thông tin nằm ở cot.js. */
import { $, D, H, S, ST, THU, acc, api, av, back, bieu, chep, day0, dlg, dmy, esc, flat, hm, ic, lam, link, mb, moTin, nut, so, srcl, tmf, toast } from './chung.js';
import { HINH, NHANH } from './bieu.js';
import { xemAnh } from './anh.js';
import { chuaCo, layTep, moTep, taiTep } from './xem.js';
import { TIENG, dich, dich1, sangGi, tiengGi } from './dich.js';
import { hen, layGio, nhacTin, oGio } from './nhac.js';
import { chonThe } from './nhom.js';
import { CN, anMau, boGhi, chonTin, goiMau, phimMau, thoiChon, veLaiChon } from './nhanh.js';
import { chuaCu, doi, nav, veRows } from './app.js';
import { bangLai, cot, moCot, napCot, thanhVien } from './cot.js';
import { chuRoi, dieuKhien, ghimCua, napGhim, veGhim } from './hoithoai.js';
import { MAU, batGo, cat, dat, dinhDang, dongCua, du, lopCua, theo, xoaKieu } from './kieu.js';
import { dayLen, thoi } from './tailen.js';
import { chupManHinh, coChup, veAnh } from './ve.js';
import { menuGhi, veGoi } from './ghiam.js';

let dSeq = 0, dConv = null; const nhap = {}, MOI = () => ({ chu: '', st: [], trich: null, tep: [], tag: [], khan: 0 });
const N = (id = S.conv) => nhap[id] ??= MOI();
export const xoaNhap = () => { for (const k in nhap) delete nhap[k]; };
/** Nháp chữ lưu trên máy chủ để sang máy khác vẫn thấy. Tệp đính kèm dở thì chỉ nằm ở máy này. */
const hNhap = {}, luuNhap = (id = S.conv, ngay = false) => { clearTimeout(hNhap[id]); const f = () => { const n = N(id), c = S.ds.find(c => c.id === id); if (c) c.nhap = n.chu.trim().slice(0, 120) || undefined; api('nhap', { id, chu: n.chu, st: n.st, trich: n.trich, tag: n.tag }).catch(() => {}); }; if (ngay) f(); else hNhap[id] = setTimeout(f, 700); };
/** Có được gửi và thao tác trên Zalo từ cuộc trò chuyện này không */
export const duocGui = (c = S.c) => !!c?.gui && ST.set.gui;
/** Tên nền tảng của cuộc trò chuyện đang mở, để câu chữ không nói nhầm */
const NEN = (c = S.c) => (c.tg ? 'Telegram' : 'Zalo');
const cham = matchMedia('(pointer:coarse)');

/* ---------- vẽ tin ---------- */
export const nutXong = c => c.last_ts && (c.type !== 1 ? !c.last_self : c.goi) ? `<button class="b" data-a="xong" data-v="${c.xong >= (c.type === 1 ? c.goi : c.last_ts) ? '' : 1}">${c.xong >= (c.type === 1 ? c.goi : c.last_ts) ? 'Đưa lại vào Chờ trả lời' : 'Không cần trả lời'}</button>` : '';
export const phu = c => c.type === 1 && c.tv ? `${so(c.tv)} thành viên` : `${so(c.n)} tin`;
/** Ảnh đại diện bấm được, mở bảng thông tin của người đó. Cloud của tôi và nhóm thì để yên. */
export const avNg = (o, uid, ten, k = '') => (o.anh === 'may' || o.type ? av(o, k) : `<button type="button" class="avb" data-a="xemng" data-v="${esc(uid || '')}" data-n="${esc(ten)}" aria-label="Xem thông tin của ${esc(ten)}" title="Xem thông tin">${av(o, k)}</button>`);
/** Mã người của một cuộc trò chuyện riêng */
export const uidR = c => (c.type === 0 ? c.id.split(':')[2] : '');
const dau = c => `<header class="dh"><button class="back" data-a="go" data-v="hopthu" aria-label="Về danh sách">${ic('lui')}</button>${c.type === 2 ? '' : avNg(c, uidR(c), c.name)}<div class="grow"><h1>${esc(c.name)}</h1><span class="sm dim row">${srcl(c.acc)}<span>${phu(c)}</span>${c.tat ? `<span class="tatb">${ic('tat')}Đã tắt thông báo</span>` : ''}</span></div>${nutXong(c)}${c.type === 0 && acc(c.acc).goi ? nut('goidien', 'goi', 'Gọi thoại', c.id) : ''}${nut('timtrong', 'tim', 'Tìm trong cuộc trò chuyện')}${nut('htmenu', 'cham', 'Thao tác với cuộc trò chuyện')}${nut('cot', 'cot', 'Thông tin cuộc trò chuyện')}</header>`;
export const veDau = () => { const e = $('.dh'), d = $('#draft'); if (e) e.outerHTML = dau(S.c); if (d) d.placeholder = moiSoan(S.c); };
const moiSoan = c => (c.type !== 2 ? `Nhập tin nhắn tới ${c.name}` : 'Viết trả lời');
/** Ảnh, phim, tiếng không mở được: hỏi máy chủ cho rõ lý do, chỉ trục trặc tạm thời thì cho thử lại */
const lyDoMat = async (e, m) => { const o = document.createElement('div'); o.className = 'lost'; o.innerHTML = `<span>Chưa mở được ${{ photo: 'ảnh', video: 'video', voice: 'tin thoại' }[m.kind] || 'tệp'} này.</span>${lienTele(m)}`; e.replaceWith(o); let lai = true; try { await layTep(`${m.r}/0`, { bao: t => { if (t) o.firstChild.textContent = t; } }); o.firstChild.textContent = m.kind === 'photo' ? 'Trình duyệt không hiện được dạng ảnh này.' : 'Trình duyệt không phát được tệp này.'; o.insertAdjacentHTML('beforeend', `<button class="lk" data-a="tai1" data-v="${m.r}">Tải về</button>`); lai = false; } catch (x) { o.firstChild.textContent = x.message; lai = x.st !== 404; } if (lai) o.insertAdjacentHTML('beforeend', `<button class="lk" data-a="thulai" data-v="${m.r}">Thử lại</button>`); };
const lienTele = m => (m.tele ? `<a href="${esc(m.tele)}" target="_blank" rel="noopener noreferrer">Mở trong Telegram</a>` : '');
export const tep = (r, i, f) => `<button class="file" data-a="tep" data-v="${r}/${i}">${ic('file')}<span>${esc(f.name)}${f.size || f.phu || chuaCo(f.st) ? `<small>${[mb(f.size), f.phu, chuaCo(f.st, f.size, f.thu)].filter(Boolean).join('. ')}</small>` : ''}</span></button>`;
const toi = () => acc(S.c.acc).who;
/** Tên có thể được nhắc trong nhóm đang mở: mình, @All và những người có tin đang hiện. Tên dài xét trước để "@Bình Kho" không bị cắt thành "@Bình". */
let nhacCu = null; const nhacAi = ten => { if (nhacCu?.t === S.tin && nhacCu.n === S.tin.length && nhacCu.ten === ten) return nhacCu.L; const M = new Map(); for (const m of S.tin) if (!m.self && m.u && m.who?.length > 1) M.set(`@${m.who}`, m.u); M.set('@All', ''); if (ten) M.set(`@${ten}`, ''); const L = [...M].sort((a, b) => b[0].length - a[0].length); nhacCu = { t: S.tin, n: S.tin.length, ten, L }; return L; };
/** Chữ của tin, tô chỗ nhắc tên. Zalo cho sẵn vị trí thì theo vị trí, không thì dò theo tên */
const chu = m => {
  const t = m.text, ten = toi(); let V = (m.x.tag || []).filter(([p, n]) => t[p] === '@' && p + n <= t.length);
  if (!V.length && S.c.type === 1 && t.includes('@')) for (const [k, u] of nhacAi(ten)) for (let p = t.indexOf(k); p >= 0; p = t.indexOf(k, p + k.length)) if (!V.some(([a, n]) => p >= a && p < a + n) && !/^[\p{L}\p{N}]/u.test(t.slice(p + k.length))) V.push([p, k.length, u]);
  // Đậm, nghiêng, màu, cỡ chữ: cắt chữ tại các mốc đổi kiểu
  const S0 = ['text', 'photo'].includes(m.kind) && Array.isArray(m.x.st) ? m.x.st : [], K = S0.filter(([p, , k]) => lopCua(k) && p < t.length), cat = (a, b) => { if (!K.length) return link(t.slice(a, b)); const M = [...new Set([a, b, ...K.flatMap(([p, n]) => [p, p + n]).filter(x => x > a && x < b)])].sort((x, y) => x - y); return M.slice(1).map((z, i) => { const c = [...new Set(K.filter(([p, n]) => p <= M[i] && p + n >= z).map(k => lopCua(k[2])))], h = link(t.slice(M[i], z)); return c.length ? `<span class="${c.join(' ')}">${h}</span>` : h; }).join(''); };
  V.sort((a, b) => a[0] - b[0]); const ve = (a, b) => { const o = []; let i = a; for (const [p, n, u] of V) { if (p < i || p + n > b) continue; const s = t.slice(p, p + n), toi1 = s === '@All' || s === `@${ten}`; o.push(cat(i, p), `<span class="tag${toi1 ? ' toi' : ''}"${toi1 || !u && S.c.type !== 1 ? '' : ` data-a="xemng" data-v="${esc(u || '')}" data-n="${esc(s.slice(1))}"`}>${esc(s)}</span>`); i = p + n; } o.push(cat(i, b)); return o.join(''); };
  const L = S0.filter(k => /^(lst|ind)_/.test(k[2])); if (!L.length) return ve(0, t.length);
  // Gạch đầu dòng, đánh số, thụt lề: mỗi dòng một khối. Các dòng thường liền nhau gộp lại như cũ.
  const o = []; let so = 0, tu = -1; const xa = b => { if (tu >= 0) o.push(ve(tu, b)); tu = -1; }; for (const [a, b] of dongCua(t)) { const k = L.filter(([p, n]) => p <= a && p + n >= Math.max(b, a + 1)).map(x => x[2]), l = k.find(x => x[0] === 'l'), r = Math.min(6, Math.round(Number(k.find(x => x[0] === 'i')?.slice(4) || 0) / 10)); if (!k.length) { so = 0; if (tu < 0) tu = a; continue; } xa(a - 1); so = l === 'lst_2' ? so + 1 : 0; o.push(`<span class="dl${r ? ` t${r}` : ''}">${l ? `<i>${l === 'lst_2' ? `${so}.` : '•'}</i>` : ''}<span>${ve(a, b)}</span></span>`); } xa(t.length); return o.join('');
};
const chiHinh = t => { const s = bieu(t).trim(); return s.length <= 16 && /\p{Extended_Pictographic}/u.test(s) && /^(?:\p{Extended_Pictographic}|\p{Emoji_Modifier}|\u200d|\ufe0f|\s)+$/u.test(s); };
const trich = m => m.reply ? `<button class="q" data-a="tingoc" data-v="${m.r}"><b>${esc(m.reply.who || 'Trả lời')}</b><span>${esc(bieu(m.reply.text) || 'Ảnh, tệp hoặc nhãn dán')}</span></button>` : '';
/** Nội dung một tin. gio: chữ giờ đặt được vào trong bong bóng */
const than = (m, gio = '') => {
  const x = m.x, q = trich(m), B = (h, k = '') => `<div class="bub${k}${m.del ? ' gone' : ''}">${q}${h}${gio}</div>`, Q = q ? `<div class="bub">${q}</div>` : '';
  switch (m.kind) {
    case 'file': return Q + tep(m.r, 0, { name: x.name || m.text || 'Tệp', size: x.size, st: m.tep?.[0]?.st });
    case 'video': return `${Q}${S.phat?.has(m.r) ? `<video controls preload="metadata" src="/f/${m.r}" data-r="${m.r}"></video>` : `<button class="vid" data-a="phatv" data-v="${m.r}" aria-label="Phát video"><img src="/t/${m.r}" loading="lazy" decoding="async" alt=""><span class="nph">${ic('phat')}</span><small hidden></small></button>`}${m.text ? `<div class="bub">${chu(m)}</div>` : ''}`;
    case 'voice': return `<div class="bub thoai">${q}<div class="row"><audio controls preload="none" src="/f/${m.r}" data-r="${m.r}"></audio><button class="lk" data-a="tocdo" title="Tốc độ phát">${tocDo()}x</button></div>${m.chu ? `<p>${esc(m.chu)}</p>` : S.cam?.has(m.r) ? '<p class="sm dim">Không nghe ra lời nói.</p>' : ST.soi?.coTieng ? `<button class="lk" data-a="thoaichu" data-v="${m.r}"${S.nghe?.has(m.r) ? ' disabled' : ''}>${S.nghe?.has(m.r) ? 'Đang nghe, thường mất chừng một phút' : 'Chuyển thành chữ'}</button>` : ''}${gio}</div>`;
    case 'link': return B(`${x.hinh && /^https?:/.test(x.url || '') ? `<a class="lkh" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer"><img src="/t/${m.r}" loading="lazy" decoding="async" alt=""></a>` : ''}${link(m.text)}${x.mota ? `\n<span class="sm dim">${esc(x.mota)}</span>` : ''}${x.url && !m.text.includes(x.url) ? `\n${link(x.url)}` : ''}`);
    case 'call': return veGoi(m, gio, `<button class="lk" data-a="tocdo" title="Tốc độ phát">${tocDo()}x</button>`);
    case 'loc': return B(`Vị trí: ${esc(m.text)}${x.url ? `<br><a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">Mở bản đồ</a>` : ''}`);
    case 'card': return B(`<span class="sm dim">Danh thiếp</span>\n<b>${esc(m.text)}</b>${x.phone ? `\n${esc(x.phone)}` : ''}${x.uid && S.c.qr ? `<button class="b w" data-a="xemng" data-v="${esc(x.uid)}" data-n="${esc(m.text)}">Xem người này</button>` : ''}`);
    case 'poll': return B(x.viec === 'vote' ? `<span class="dim">Đã chọn trong bình chọn</span> ${esc(m.text)}` : `<span class="sm dim">${x.viec === 'close' ? 'Bình chọn đã đóng' : 'Bình chọn'}</span>\n<b>${esc(m.text)}</b>${x.pid && S.c.qr ? `<button class="b w" data-a="xempoll" data-v="${Number(x.pid)}">Xem và chọn</button>` : ''}`);
    case 'note': return B(`<span class="sm dim">Nhắc hẹn trên Zalo</span>\n<b>${esc(m.text)}</b>`);
    case 'sticker': return x.sid ? `${Q}<img class="dan" src="/s/${Number(x.sid)}" width="130" height="130" loading="lazy" decoding="async" alt="Nhãn dán">` : S.c.tg && m.text ? `${Q}<div class="to">${esc(m.text)}</div>` : B('<span class="dim">Nhãn dán</span>');
    case 'mail': return `<div class="bub"><strong>${esc(x.sub)}</strong><br><span class="sm dim">${m.self ? `Tới ${esc((x.to || []).join(', '))}` : `Từ ${esc(x.from)}`}</span>\n\n${link(m.text)}</div>${(x.files || []).map((f, i) => tep(m.r, i, { ...f, thu: true, st: m.tep?.find(z => z.i === i)?.st })).join('')}`;
    case 'other': return m.text ? B(chu(m)) : B(`<span class="dim">Tin dạng này xem trong ${NEN()}</span>`);
    default: return m.reply || !chiHinh(m.text) ? B(chu(m)) : `<div class="to">${link(m.text)}</div>`;
  }
};
/** Tốc độ phát tin thoại, nhớ cho lần sau */
const tocDo = () => { const t = Number(localStorage['mm.toc']); return [1, 1.5, 2].includes(t) ? t : 1; };
document.addEventListener('play', e => { if (e.target.tagName === 'AUDIO') { e.target.playbackRate = tocDo(); document.querySelectorAll('audio').forEach(a => a !== e.target && a.pause()); } }, true);
/** Bản dịch nằm ngay dưới tin */
const duoi = m => { const d = S.dich.get(m.r); return !d ? '' : `<div class="bub dc"><span class="sm dim">${d.dang ? 'Đang dịch' : `Dịch sang ${TIENG[d.sang].toLowerCase()}`}</span>${d.dang ? '' : `${link(d.d)}<button class="lk" data-a="andich" data-v="${m.r}">Ẩn bản dịch</button>`}</div>`; };
/** Kích thước đã thu cho vừa khung 420 × 400, để giữ chỗ trước khi ảnh tải xong */
const khung = (w, h) => { w = Number(w); h = Number(h); if (!(w > 0 && h > 0)) return ''; const k = Math.min(1, 420 / w, 400 / h); return ` width="${Math.round(w * k)}" height="${Math.round(h * k)}"`; };
const TRONG = new Set(['call', 'text', 'link', 'loc', 'card', 'poll', 'note', 'voice']);
const khac = (a, b) => a.self !== b.self || a.who !== b.who || b.ts - a.ts > 3e5;
const chip = l => l.filter(m => m.cx).map(m => { const n = m.cx.reduce((a, c) => a + c.n, 0); return `<button class="cx${m.cx.some(c => c.me) ? ' me' : ''}" data-a="aicx" data-v="${m.r}" aria-label="${n} cảm xúc, xem ai đã thả" title="${esc(m.cx.map(c => `${c.i} ${c.ai.slice(0, 8).join(', ')}`).join('\n'))}">${m.cx.slice(0, 3).map(c => c.i).join('')}${n > 1 ? `<span>${n}</span>` : ''}</button>`; }).join('');
const daToi = () => { const d = S.den; if (!d) return ''; if (S.c.type === 1) return d.xem ? d.ai.length === d.xem ? `${d.ai.join(', ')} đã xem` : `${d.xem} người đã xem` : 'Đã gửi'; return d.xem ? 'Đã xem' : d.nhan ? 'Đã nhận' : 'Đã gửi'; };
export const NGAY = t => back(t) === 0 ? 'Hôm nay' : back(t) === 1 ? 'Hôm qua' : `${THU[new Date(t).getDay()]}, ${dmy(t)}`;
const muc = () => {
  const o = [], T = S.tin.filter(m => !m.x.an), mail = S.c.type === 2; let d = 0, truoc = null;
  for (let i = 0; i < T.length;) {
    const m = T[i], g = [m]; if (day0(m.ts) !== d) { d = day0(m.ts); o.push({ k: `d${d}`, cls: 'day', a: NGAY(m.ts) }); truoc = null; } if (m.r === S.vach) { o.push({ k: 'vach', cls: 'vach', a: 'Tin chưa đọc' }); truoc = null; }
    if (m.kind === 'photo' && !m.del) for (let k; (k = T[i + g.length])?.kind === 'photo' && !k.del && !k.reply && k.self === m.self && k.who === m.who && k.ts - g.at(-1).ts < 12e4 && !g.at(-1).text && k.r !== S.vach && day0(k.ts) === d;) g.push(k);
    i += g.length; const cuoi = g.at(-1), sau = T[i], mo = !truoc || khac(truoc, m), het = !sau || khac(cuoi, sau) || day0(sau.ts) !== d || sau.r === S.vach, ai = m.who || (S.c.type === 1 ? 'Chưa rõ tên' : S.c.name), gio = `<small class="gio" title="${esc(tmf(cuoi.ts))}">${hm(cuoi.ts)}</small>`, anh = m.kind === 'photo', trongBong = TRONG.has(m.kind) && !(m.kind === 'text' && !m.reply && chiHinh(m.text));
    const ch = anh ? g.find(x => x.text) : null, noi = anh ? `${m.reply ? `<div class="bub">${trich(m)}</div>` : ''}<div class="pics n${Math.min(3, g.length)}">${g.map(x => `<button data-a="pic" data-v="${x.r}" aria-label="Mở ảnh"><img loading="lazy" decoding="async" src="/v/${x.r}" data-r="${x.r}"${khung(x.x.w, x.x.h)} alt="Ảnh gửi lúc ${hm(x.ts)}">${x.x.goc ? '<span class="agoc" title="Ảnh gốc, giữ nguyên chất lượng">Gốc</span>' : ''}</button>`).join('')}</div>${ch ? `<div class="bub">${chu(ch)}</div>` : ''}` : than(m, het && trongBong ? gio : '');
    const co = g.some(x => x.sao || x.nv) ? `<span class="gio dd">${g.some(x => x.sao) ? `${ic('dau')}Đã đánh dấu` : ''}${g.some(x => x.nv) ? `${ic('gio')}Có nhắc việc` : ''}</span>` : '', dc = g.map(duoi).join('');
    const dd = !sau && m.self && !cuoi.x.hong && !S.cho.some(x => x.st !== 'hen') && !S.conMoi && !mail ? daToi() : '';
    o.push({
      k: `m${m.r}`, r: g.map(x => x.r).join(' '), cls: `t${m.self ? ' me' : ''}${mo ? ' mo' : ''}${g.some(x => x.r === S.nhay) ? ' hit' : ''}`,
      a: mail ? `<div class="n"><span class="sm dim">${m.self ? 'Bạn' : esc(ai)}, ${tmf(m.ts)}</span>${noi}${dc}${co}</div>` : `${m.self ? '' : `<span class="cot">${mo ? avNg({ name: ai, anh: m.anh || (S.c.type ? '' : S.c.anh) }, m.u || uidR(S.c), m.who || (S.c.type ? '' : S.c.name)) : ''}</span>`}<div class="n">${mo && !m.self && S.c.type === 1 ? `<span class="ten" data-a="xemng" data-v="${esc(m.u || '')}" data-n="${esc(m.who || '')}">${esc(ai)}</span>` : ''}${m.x.ct ? `<span class="ctu sm dim">${ic('chuyen')}${m.x.ct === '1' ? 'Tin chuyển tiếp' : `Chuyển tiếp từ ${esc(m.x.ct)}`}</span>` : ''}<div class="hang">${noi}</div>${dc}</div>`,
      b: mail ? '' : `${chip(g)}${co}${cuoi.x.sua && !m.del ? '<span class="gio">Đã sửa</span>' : ''}${g.some(x => x.x.hong) ? '<span class="gio warn">Bot báo chưa gửi được, xem lại trong Telegram</span>' : ''}${m.x.khan ? `<span class="gio warn">${m.x.khan === 2 ? 'Khẩn' : 'Quan trọng'}</span>` : ''}${m.del ? `<span class="gio">${m.self ? 'Bạn' : 'Người gửi'} đã thu hồi tin này</span>` : ''}${het && !trongBong ? gio : ''}${dd ? `<span class="gio toi">${esc(dd)}</span>` : ''}`,
    }); truoc = cuoi;
  }
  for (const g of [...S.cho, ...DOI.filter(d => d.conv === S.conv)]) {
    const x = g.x || {}, F = x.tep || [], anh = F.filter(f => f.anh), khacF = F.filter(f => !f.anh);
    const con = g.het ? Math.max(0, Math.ceil((g.het - Date.now()) / 1000)) : 0;
    o.push({
      k: `g${g.id}`, cls: `t me cho${['loi', 'hong'].includes(g.st) ? ' hong' : g.st === 'hen' ? ' hg' : ''}`,
      a: `<div class="n"><div class="hang">${x.dan ? `<img class="dan" src="/s/${Number(x.dan.id)}" width="130" height="130" alt="Nhãn dán">` : ''}${x.gif ? `<div class="pics n1"><span><img src="/g/${esc(x.gif.id)}"${khung(x.gif.w, x.gif.h)} alt="Ảnh động"></span></div>` : ''}${x.the ? `<div class="bub">Danh thiếp: ${esc(x.theTen || '')}</div>` : ''}${g.text || x.trichChu ? `<div class="bub">${x.trichChu ? `<div class="q"><span>${esc(x.trichChu)}</span></div>` : ''}${chu({ kind: 'text', text: bieuKieu(g.text, x.st).text, x: { st: bieuKieu(g.text, x.st).st } })}</div>` : ''}${anh.length ? `<div class="pics n${Math.min(3, anh.length)}">${anh.map(f => `<span><img src="${esc(f.xem || `/u/${f.id}`)}"${khung(f.w, f.h)} alt="${esc(f.name)}"></span>`).join('')}</div>` : ''}${khacF.map(f => `<div class="file">${ic(x.thoai ? 'mic' : 'file')}<span>${x.thoai ? 'Tin thoại' : esc(f.name)}<small>${mb(f.size)}</small></span></div>`).join('')}</div></div>`,
      b: g.st === 'loi' ? `<span class="warn sm">Chưa gửi được: ${esc(g.err || 'lỗi không rõ')}</span><button class="lk" data-a="guilai" data-v="${g.id}">Gửi lại</button><button class="lk" data-a="guibo" data-v="${g.id}">Bỏ</button>` : g.st === 'cho' && con ? `<span class="gio">Gửi sau ${con} giây</span><button class="lk" data-a="guihuy" data-v="${g.id}">Huỷ</button>` : g.st === 'hen' ? `<span class="gio dd">${ic('gio')}Tự gửi lúc ${hen(g.at)}</span><button class="lk" data-a="hendoi" data-v="${g.id} ${g.at}">Đổi giờ</button><button class="lk" data-a="hengui" data-v="${g.id}">Gửi ngay</button><button class="lk" data-a="guihuy" data-v="${g.id}">Huỷ</button>` : g.st === 'len' ? `<span class="gio tien">${tienLen(g)}</span><button class="lk" data-a="doihuy" data-v="${g.id}">Huỷ</button>` : g.st === 'hong' ? `<span class="warn sm">Chưa gửi được: ${esc(g.err || 'lỗi không rõ')}</span><button class="lk" data-a="doilai" data-v="${g.id}">Thử lại</button><button class="lk" data-a="doihuy" data-v="${g.id}">Bỏ</button>` : g.tien?.[1] ? `<span class="gio tien">${g.tien[0] >= g.tien[1] ? `${NEN()} đang ghép tệp` : `Đang gửi lên ${NEN()} ${Math.floor(g.tien[0] / g.tien[1] * 100)}%, ${mb(g.tien[0]) || '0 MB'} trên ${mb(g.tien[1])}`}<progress max="${g.tien[1]}" value="${g.tien[0]}"></progress></span>${g.tien[0] < g.tien[1] ? `<button class="lk" data-a="guihuy" data-v="${g.id}">Huỷ</button>` : ''}` : '<span class="gio">Đang gửi</span>',
    });
  }
  return o;
};
/** Đang nghe dở mà dòng đó vẽ lại, ví dụ chữ của cuộc gọi vừa xong, thì giữ nguyên máy phát */
const giuTieng = (o, n) => { const m = [...o.querySelectorAll('audio')].find(a => a.getAttribute('src') === n.getAttribute('src')); if (m) { m.replaceWith(n); if (n.paused) n.play().catch(() => {}); } };
/** Chỉ đụng vào những tin có đổi, để ảnh và video đang xem không bị nạp lại */
const va = (ul, L) => {
  const giu = new Set(L.map(x => x.k)), cu = new Map(); for (const e of [...ul.children]) giu.has(e.dataset.k) ? cu.set(e.dataset.k, e) : e.remove(); let p = ul.firstElementChild;
  for (const x of L) {
    let e = cu.get(x.k); const hai = x.b !== undefined; if (!e) { e = document.createElement('li'); e.dataset.k = x.k; if (hai) e.innerHTML = '<div class="k"></div><div class="cn"></div>'; }
    if (e.className !== x.cls) e.className = x.cls; if (x.r && e.dataset.r !== x.r) e.dataset.r = x.r;
    if (e.va !== x.a) { const o = hai ? e.firstElementChild : e, n = [...o.querySelectorAll('audio')].find(a => !a.paused); o.innerHTML = x.a; e.va = x.a; if (n) giuTieng(o, n); } if (hai && e.vb !== x.b) { e.lastElementChild.innerHTML = x.b; e.vb = x.b; }
    if (p === e) p = p.nextElementSibling; else ul.insertBefore(e, p);
  }
};
const trongTin = () => { const a = acc(S.c.acc), g = S.c.type === 1; return `<p>${g ? S.c.cuHon ? 'Đang lấy tin gần đây của nhóm.' : `${NEN()} không trả về tin nào của nhóm này.` : S.c.tg && S.c.cuHon ? 'Đang lấy tin gần đây.' : 'App chưa có tin nào với người này.'}</p>${chuaCu(a) && !(g && S.c.cuHon) ? `<p class="sm dim">Tin cũ nằm trong điện thoại, lấy một lần là về hết các cuộc trò chuyện.</p><button class="b" data-a="laycu" data-v="${a.id}">Lấy tin cũ</button>` : ''}`; };
export const veDS = () => { const u = $('.ms'); if (!u) return; va(u, S.tin.length || S.cho.length || DOI.some(d => d.conv === S.conv) ? muc() : [{ k: 'trong', cls: 'trong', a: trongTin() }]); $('#detail [data-a=cu]').hidden = !S.tin.length || (S.het && !S.c.cuHon); veXuong(); henCho(); veLaiChon(); tuDich(); };
let demCho = 0; const henCho = () => { clearTimeout(demCho); if (S.cho.some(g => g.st === 'cho' && g.het > Date.now())) demCho = setTimeout(veDS, 1000); };
/** Tự dịch tin nước ngoài: chỉ chạy khi trình duyệt có sẵn máy dịch, nên không tốn lượt trợ lý */
export const tuDichDuoc = 'Translator' in self, tuDichO = id => (localStorage['mm.tudich'] || '').split(' ').includes(id);
let dangTu = false; const tuDich = () => { if (dangTu || !tuDichDuoc || !tuDichO(S.conv)) return; const d = dich1(), L = S.tin.slice(-40).filter(m => !m.self && !m.del && m.text && ['text', 'photo', 'mail', 'link'].includes(m.kind) && !S.dich.has(m.r) && !S.boDich?.has(m.r) && ![d, ''].includes(tiengGi(m.text))); if (!L.length) return; dangTu = true; dichTin(L.map(m => m.r), d, true).catch(() => { for (const m of L) (S.boDich ??= new Set()).add(m.r); }).finally(() => { dangTu = false; }); };
const chuCua = m => (m.kind === 'call' && m.chu ? `${m.text}\n${m.chu}` : m.text || m.chu || '');
const dichTin = async (rs, sang, chiMay = false) => { const id = S.conv, L = rs.map(tinCo).filter(m => m && chuCua(m)); if (!L.length) return toast('Tin này không có chữ để dịch.'); const T = L.map(m => bieu(chuCua(m))), s = sang || sangGi(T); for (const m of L) S.dich.set(m.r, { dang: true }); veDS(); try { const d = await dich(T, { sang: s, conv: id, chiMay }); L.forEach((m, i) => (d[i] === T[i] ? S.dich.delete(m.r) : S.dich.set(m.r, { d: d[i], sang: s }))); if (!sang && L.every((m, i) => d[i] === T[i])) toast('Tin này đã đúng tiếng cần dịch.'); } catch (e) { for (const m of L) S.dich.delete(m.r); throw e; } finally { if (S.conv === id) veDS(); } };
const nhanCho = l => (l || []).map(g => ({ ...g, het: g.st === 'cho' ? Date.now() + g.con : 0 }));

/* ---------- mở và cập nhật ---------- */
const C = () => $('#cuon');
export const detail = async giu => {
  const s = ++dSeq, id = S.conv; if (giu && dConv === id && S.tin.length && !S.nhay) return themMoi();
  // Cuộc trò chuyện đang ẩn mà chưa gõ mã, hoặc không còn nữa, thì về danh sách
  const d = await api(`conv?id=${encodeURIComponent(id)}${S.nhay ? `&quanh=${S.nhay}` : ''}`).catch(e => { if ([403, 404].includes(e.st) && S.conv === id) { S.tuMo = null; S.conv = null; H.go('hopthu'); } throw e; }); if (s !== dSeq || !$('#detail')) return; const doiNoi = dConv !== id; if (doiNoi) { S.dich.clear(); thoiChon(); boGhi(); anMau(); } dConv = id; anMenu(); if (d.nhap && !nhap[id]) nhap[id] = { ...MOI(), chu: d.nhap.chu || '', st: d.nhap.st || [], trich: d.nhap.trich || null, tag: d.nhap.tag || [] }; S.go = null; S.duoi = 0; S.c = d.conv; S.tin = d.tin; S.cho = nhanCho(d.cho); S.den = d.den; S.het = d.tin.length < (S.nhay ? 5 : 60); S.conMoi = d.conMoi;
  S.vai = 0; if (S.c.type === 1 && (S.c.qr || S.c.tg)) thanhVien(id).catch(() => {}); S.vach = 0; if (d.conv.unread && !S.nhay) { let n = d.conv.unread, r = 0; for (const m of [...d.tin].reverse()) if (!m.self) { r = m.r; if (!--n) break; } if (!n && r !== d.tin[0]?.r) S.vach = r; }
  $('#detail').innerHTML = `${dau(d.conv)}<div id="ghimb" hidden></div><div class="giua"><div id="cuon" tabindex="-1"><button class="b more" data-a="cu" hidden>Xem tin cũ hơn</button><ul class="ms${d.conv.type === 2 ? ' mail' : ''}"></ul></div><button class="xuong" data-a="xuong" hidden></button><div class="tha" hidden>Thả vào đây để gửi</div></div><div id="go" class="sm dim" role="status"></div>${soan(d.conv)}`; giuDay.disconnect(); giuDay.observe($('.ms')); giuDay.observe(C()); S.day = !S.nhay;
  C().addEventListener('scroll', cuon, { passive: true }); veDS(); veSoan(); lam(napGhim)(giu || !doiNoi); S.neo = true; neo();
  if (!S.tin.length && d.conv.cuHon) lam(async () => { try { S.c.cuHon = !(await api('cuhon', { id })).het; } catch (x) { S.c.cuHon = false; throw x; } finally { if (S.conv === id) { const n = await api(`conv?id=${encodeURIComponent(id)}`); if (S.conv === id) { S.c = n.conv; S.tin = n.tin; veDau(); veDS(); S.neo = true; neo(); } } } })();
  document.querySelectorAll('#rows .it').forEach(b => (b.dataset.v === id ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
  if ((doiNoi || (S.nhay && !giu)) && innerWidth < 1240) S.cotMo = false; moCot(); if (!S.xem) { daDoc(); if (!S.nhay && !cham.matches) $('#draft')?.focus({ preventScroll: true }); }
};
const daDoc = () => { const id = S.conv; if (!S.c?.unread || document.hidden) return; S.c.unread = 0; api('conv', { id, doc: true }).then(r => { ST.dem = r.dem; const c = S.ds.find(c => c.id === id); if (c) c.unread = 0; nav(); veRows(); }).catch(() => {}); };
/** Vạch tin chưa đọc nằm quá xa thì dừng ở vạch, không thì xuống tin mới nhất. Ảnh tải xong làm trang dài ra nên giữ chỗ cho tới khi người dùng tự cuộn. */
const neo = () => { const e = C(); if (!e || !S.neo) return; const h = S.nhay && $('.ms .hit', e); if (h) return h.scrollIntoView({ block: 'center' }); e.scrollTop = e.scrollHeight; const v = $('.vach', e); if (v) { const a = v.getBoundingClientRect().top - e.getBoundingClientRect().top; if (a < 0) e.scrollTop += a - 48; } };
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
      const M = new Map(S.tin.map(m => [m.r, m])), moi = d.tin.filter(m => !M.has(m.r)), day = e.scrollTop + e.clientHeight > e.scrollHeight - 160; for (const m of d.tin) M.set(m.r, m); const cu = S.c; S.c = { ...d.conv, cuHon: cu.cuHon && d.conv.cuHon }; S.conMoi = d.conMoi; S.tin = [...M.values()].sort((a, b) => a.ts - b.ts || a.r - b.r); S.cho = nhanCho(d.cho); S.den = d.den;
      if (moi.some(m => m.self)) S.vach = 0; const khach = moi.filter(m => !m.self).length; if (khach) { S.go = null; veGo(); } if (day) { veDS(); if (!S.nhay || moi.length) e.scrollTop = e.scrollHeight; } else { S.duoi += khach; giuCho(veDS); }
      if (JSON.stringify([cu.name, cu.n, cu.tv, cu.tat, cu.goi, cu.last_self, cu.xong, cu.anh]) !== JSON.stringify([S.c.name, S.c.n, S.c.tv, S.c.tat, S.c.goi, S.c.last_self, S.c.xong, S.c.anh])) veDau(); if (cu.xoa !== S.c.xoa) veGhim(); if (cu.gui !== S.c.gui || !!cu.roi !== !!S.c.roi) veSoanLai();
      if (moi.some(m => ['photo', 'video', 'file', 'link', 'mail'].includes(m.kind) || /https?:/.test(m.text))) napCot(); if (!S.xem) daDoc();
    } while (S.lanNua);
  } finally { S.dangMoi = false; }
};
const cuon = e => { const x = e.target; S.day = x.scrollHeight - x.scrollTop - x.clientHeight < 80; if (x.scrollTop < 300 && !S.het && S.tin.length) cuHon(); else if (S.conMoi && x.scrollTop + x.clientHeight > x.scrollHeight - 300) lam(themMoi)(); veXuong(); };
const veXuong = () => { const e = C(), b = $('.xuong'); if (!b) return; const xa = e.scrollHeight - e.scrollTop - e.clientHeight; if (xa < 60) S.duoi = 0; b.hidden = !(S.conMoi || xa > 500 || S.duoi); const t = S.duoi ? `${S.duoi} tin mới` : ''; if (b.dataset.t !== t) { b.dataset.t = t; b.innerHTML = `${ic('xuong')}${t ? `<span>${t}</span>` : ''}`; b.setAttribute('aria-label', t || 'Xuống tin mới nhất'); } };
const veGo = () => { const e = $('#go'); if (e) e.textContent = S.go ? `${S.go} đang soạn tin` : ''; };
/** Sự kiện từ máy chủ cho cuộc trò chuyện đang mở */
export const SK = {
  ghimtin: d => { if (d.conv === S.conv) lam(napGhim)(true); bangLai(); },
  sua: lam(async d => { if (d.conv !== S.conv || !S.tin.some(m => m.r === d.r)) return; const j = await api(`tin?id=${encodeURIComponent(d.conv)}&r=${d.r}`); if (d.conv !== S.conv || (!j.tin[0] && !S.c.tg)) return; S.tin = S.tin.map(m => (m.r === d.r ? j.tin[0] : m)).filter(Boolean).sort((a, b) => a.ts - b.ts || a.r - b.r); const e = C(), day = e.scrollTop + e.clientHeight > e.scrollHeight - 60; veDS(); if (day) e.scrollTop = e.scrollHeight; }),
  den: d => { if (d.conv === S.conv) { S.den = d.den; veDS(); } },
  go: d => { if (d.conv !== S.conv) return; S.go = d.ai || 'Có người'; veGo(); clearTimeout(S.goT); S.goT = setTimeout(() => { S.go = null; veGo(); }, 6000); },
  gui: d => { if (d.st === 'tien') { const g = d.conv === S.conv && S.cho.find(g => g.id === d.id); if (g) { g.st = 'dang'; g.tien = [d.n, d.tong]; veDS(); } return; } if (d.conv === S.conv) lam(themMoi)(); else if (d.st === 'loi') toast(`Chưa gửi được: ${d.loi}`, null, 9000); },
};

/* ---------- thanh soạn tin ---------- */
const soan = c => {
  if (c.roi) return `<footer class="soan xem"><span class="grow sm dim">${chuRoi(c)}${c.roi.ts && c.roi.ly !== 'khong' ? ` ${tmf(c.roi.ts)}` : ''}, chỉ còn xem lại tin cũ.</span>${dieuKhien(c) && ST.set.gui ? `<button class="b" data-a="htxoa" data-v="${esc(c.id)}">Xoá hội thoại</button>` : ''}</footer>`;
  if (!c.gui) return `<footer class="soan xem"><span class="grow sm dim">${esc(acc(c.acc).name)} lấy tin qua bot, bot chưa mở cổng cho app nên ở đây chỉ xem.</span>${c.tele ? `<a class="b" href="${esc(c.tele)}" target="_blank" rel="noopener noreferrer">Trả lời trong Telegram</a>` : ''}</footer>`;
  if (!ST.set.gui) return '<footer class="soan xem"><span class="grow sm dim">Đang tắt gửi tin từ app.</span><button class="b p" data-a="batgui">Bật gửi tin</button></footer>';
  const z = c.type !== 2; return `<footer class="soan"><div class="thanh">${z && !c.tg ? nut('bangdan', 'dan', 'Nhãn dán') : ''}${nut('chonanh', 'anh', 'Gửi ảnh')}${nut('chontep', 'kep', 'Gửi tệp')}${coChup ? nut('chupmh', 'chup', 'Chụp màn hình, vẽ rồi gửi') : ''}${nut('banghinh', 'cuoi', 'Biểu cảm')}${c.type === 1 ? '<button type="button" class="ib" data-a="nhacten" aria-label="Nhắc tên thành viên" title="Nhắc tên thành viên"><b>@</b></button>' : ''}${z ? nut('kieuchu', 'aa', c.tg ? 'Định dạng chữ: đậm, nghiêng, gạch chân' : 'Định dạng chữ: đậm, màu, cỡ chữ, gạch đầu dòng') : ''}${z && window.MediaRecorder ? nut('ghiam', 'mic', 'Ghi âm') : ''}${nut('themsoan', 'cong', z && !c.tg ? 'Hẹn giờ gửi, tin nhanh, danh thiếp, bình chọn' : 'Hẹn giờ gửi, tin nhanh')}<span id="tts" class="sm dim"></span></div><div id="trich"></div><div id="kem"></div>${z ? `<div id="xemkieu" hidden></div>${thanhKieu(c)}` : ''}<div class="viet"><div id="goiten" hidden></div><textarea id="draft" rows="1" aria-label="Soạn tin" placeholder="${esc(moiSoan(c))}"></textarea><button type="button" id="nutgui"></button></div><input type="file" id="ftep" multiple hidden></footer>`;
};
const veSoanLai = () => { const f = $('.soan'); if (!f || !S.c) return; f.outerHTML = soan(S.c); veSoan(); };
export const ttSoan = () => { const e = $('#tts'); if (!e) return; const a = acc(S.c.acc), n = S.c.type === 2 ? 10 : ST.set.guiCho; e.innerHTML = a.kind !== 'mail' && a.tt?.st !== 'ok' ? `<span class="warn">${esc(a.name)} đang mất kết nối, chưa gửi được.</span> <button class="lk" data-a="${a.kind === 'tele' && (a.mat || !a.src) ? 'noi' : 'noilai'}" data-v="${a.id}">${a.mat ? 'Đăng nhập lại' : 'Nối lại'}</button>` : n ? `Gửi sau ${n} giây, trong lúc đó còn huỷ được` : ''; };
const veSoan = () => {
  const x = $('#draft'), n = N(); if (!x) return; if (x.value !== n.chu) { x.value = n.chu; B.go = []; B.noi = null; } ttSoan(); veKieu();
  $('#trich').innerHTML = (n.khan ? `<div class="tl kh">${ic('khan')}<span class="grow"><b>${n.khan === 2 ? 'Tin khẩn' : 'Tin quan trọng'}</b><span>Zalo báo nổi bật hơn cho người nhận.</span></span>${nut('khan', 'x', 'Bỏ', '0')}</div>` : '') + (n.trich ? `<div class="tl">${ic('traloi')}<span class="grow"><b>Trả lời ${esc(n.trich.ai)}</b><span>${esc(n.trich.chu)}</span></span>${nut('botrich', 'x', 'Bỏ trích dẫn')}</div>` : ''); veKem(); veNutGui(); cao();
};
const veKem = () => { const n = N(), e = $('#kem'); if (e) e.innerHTML = n.tep.map(t => `<div class="kt" data-k="${t.k}">${t.xem ? `<img src="${esc(t.xem)}" alt="">` : ic('file')}<span class="grow"><span>${esc(t.name)}</span><small${t.hong ? ' class="warn"' : ''}>${ttTep(t)}</small></span>${t.hong ? nut('lenlai', 'xoay', `Tải lại ${t.name}`, t.k) : ''}${VEDUOC.test(t.name) && !t.dang && !t.hong ? nut('vekem', 'but', `Vẽ lên ${t.name}`, t.k) : ''}${nut('bokem', 'x', `Bỏ ${t.name}`, t.k)}</div>`).join(''); };
const veNutGui = () => { const b = $('#nutgui'), n = N(); if (!b) return; const rong = !$('#draft').value.trim() && !n.tep.length, k = rong && S.c.type !== 2 ? 'like' : 'gui'; if (b.dataset.a === k) return; b.dataset.a = k; b.className = k === 'gui' ? 'ib p' : 'ib lon'; b.innerHTML = k === 'gui' ? ic('gui') : '👍'; const t = k === 'gui' ? 'Gửi' : 'Gửi nhanh 👍'; b.title = t; b.setAttribute('aria-label', t); };
const cao = () => { const x = $('#draft'); if (!x) return; x.style.height = 'auto'; x.style.height = Math.min(x.scrollHeight + 2, innerHeight * .36) + 'px'; };
const chen = t => { const x = $('#draft'); if (!x) return; x.setRangeText(t, x.selectionStart, x.selectionEnd, 'end'); daGo(); };
let lanGo = 0;
const daGo = () => { const x = $('#draft'), n = N(); n.st = theo(B, n.st, n.chu, x.value, x.selectionStart); n.chu = x.value; veKieu(); veNutGui(); cao(); luuNhap(); if (S.c.tg && duocGui() && N().chu.trim() && Date.now() - lanGo > 5000) { lanGo = Date.now(); api('go', { id: S.conv }).catch(() => {}); } };
/* Kiểu chữ: bôi đen rồi bấm thì đổi phần đó, không bôi đen thì áp cho chữ sắp gõ. Ô soạn chỉ hiện chữ thường nên có thêm ô xem trước. */
const B = { go: [], noi: null }, bieuKieu = (t, st) => dinhDang(t || '', st || []);
const KN = [['b', '<b>B</b>', 'Đậm, Ctrl+B'], ['i', '<i>I</i>', 'Nghiêng, Ctrl+I'], ['u', '<u>U</u>', 'Gạch chân, Ctrl+U'], ['s', '<s>S</s>', 'Gạch ngang']];
const thanhKieu = c => { const o = ([k, h, t]) => `<button type="button" class="ib" data-a="kieu" data-v="${k}" aria-label="${t}" title="${t}" aria-pressed="false">${h}</button>`; return `<div id="dinhdang" role="toolbar" aria-label="Định dạng chữ"${localStorage['mm.dd'] === '1' ? '' : ' hidden'}>${KN.map(o).join('')}${c.tg ? '' : `<hr>${Object.entries(MAU).map(([k, [t, l]]) => o([k, `<span class="mau ${l}"></span>`, `Chữ ${t.toLowerCase()}`])).join('')}<hr>${o(['f_13', '<small>A</small>', 'Chữ nhỏ'])}${o(['f_18', '<big>A</big>', 'Chữ lớn'])}<hr>${o(['lst_1', ic('gach'), 'Gạch đầu dòng'])}${o(['lst_2', ic('danhso'), 'Đánh số'])}`}<hr>${o(['xoa', ic('xoakieu'), 'Bỏ định dạng'])}</div>`; };
const veKieu = () => {
  const e = $('#xemkieu'), n = N(), x = $('#draft'); if (!e) return; const k = bieuKieu(n.chu, n.st); e.hidden = !k.st.length || !n.chu.trim(); if (!e.hidden) e.innerHTML = `<span class="sm dim">Người nhận sẽ thấy</span><div>${chu({ kind: 'text', text: k.text, x: { st: k.st } })}</div>`;
  const a = x.selectionStart, b = x.selectionEnd, D = dongCua(n.chu).filter(([p, q]) => q >= a && p <= b); for (const y of document.querySelectorAll('#dinhdang [data-v]')) { const v = y.dataset.v; y.setAttribute('aria-pressed', v !== 'xoa' && (v.startsWith('lst_') ? D.every(d => n.st.some(s => s[2] === v && s[0] === d[0])) : b > a ? du(n.st, a, b, v) : B.go.includes(v))); }
};
const datKieu = k => {
  const x = $('#draft'), n = N(); if (!x || S.c.type === 2) return; x.focus(); const a = x.selectionStart, b = x.selectionEnd;
  if (k === 'xoa') { B.go = []; n.st = a === b ? [] : xoaKieu(n.st, n.chu, a, b); } else if (k.startsWith('lst_') || b > a) n.st = dat(n.st, n.chu, a, b, k); else B.go = batGo(B.go, k); veKieu(); luuNhap();
};
document.addEventListener('selectionchange', () => { if (document.activeElement?.id === 'draft' && $('#dinhdang:not([hidden])')) veKieu(); });
/** Trả tin vừa huỷ về ô soạn, đứng trước phần đang gõ dở */
const traLai = (id, chu, st) => { const n = N(id), dau = chu ? chu + (n.chu ? '\n' : '') : ''; n.st = [...(st || []), ...n.st.map(([a, b, k]) => [a + dau.length, b, k])]; n.chu = dau + n.chu; luuNhap(id); };
let lanTam = 0;
const day = async (o, id = S.conv) => {
  if (id !== S.conv || o.at) return api('gui', { id, ...o, hien: undefined }); if (S.conMoi) { S.nhay = 0; history.replaceState(null, '', '#' + encodeURIComponent(`tin-${id}`)); dConv = null; await detail(); }
  const { hien = {}, ...g } = o, t = { id: `t${++lanTam}`, text: g.text || '', st: 'dang', x: hien }; S.cho.push(t); S.vach = 0; veDS(); C().scrollTop = C().scrollHeight;
  try { t.id = (await api('gui', { id, ...g })).id; } catch (e) { S.cho = S.cho.filter(x => x !== t); if (S.conv === id) veDS(); throw e; }
};
const guiDi = async at => {
  const id = S.conv, n = N(), tho = $('#draft').value, t = tho.trim(), st = cat(n.st, tho.length - tho.trimStart().length, t.length), F = n.tep; if (F.some(x => x.hong)) return toast('Có tệp chưa tải lên được. Bấm tải lại hoặc bỏ ra rồi gửi.'); if (!t && !F.length) return; if (n.trich && !t) return toast('Trả lời kèm trích dẫn thì cần viết thêm chữ.');
  nhap[id] = MOI(); B.go = []; B.noi = null; veSoan(); luuNhap(id, true); if (!at) $('#draft').focus({ preventScroll: true });
  const goi = () => ({ at, khan: n.khan || undefined, text: t, st: st.length ? st : undefined, trich: n.trich?.r, tag: n.tag.filter(x => t.includes(`@${x.ten}`)), tep: F.map(x => x.id), hien: { st, trichChu: n.trich ? `${n.trich.ai}: ${n.trich.chu}` : '', tep: F.map(x => ({ id: x.id, name: x.name, size: x.size, anh: x.anh, w: x.w, h: x.h })) } });
  // Tệp còn đang lên máy chủ thì tin nằm chờ ở dưới cùng, lên xong là tự đi, trong lúc đó vẫn nhắn tiếp được
  if (F.some(x => x.dang)) { DOI.push({ id: `w${++kn}`, conv: id, st: 'len', text: t, F, goi, n: { ...n, chu: tho }, get x() { return { ...goi().hien, tep: F.map(x => ({ id: x.id, name: x.name, size: x.size, anh: !!x.xem, xem: x.xem, w: x.w, h: x.h })) }; } }); veDS(); C().scrollTop = C().scrollHeight; return 'doi'; }
  try { await day(goi()); for (const x of F) if (x.xem) URL.revokeObjectURL(x.xem); } catch (e) { nhap[id] = { ...n, chu: tho }; luuNhap(id); if (S.conv === id) veSoan(); throw e; }
};

/* ---------- đính kèm ---------- */
let kn = 0; const MB = 1048576, MAX = 100 * MB, TO = 32 * MB, VEDUOC = /\.(jpe?g|png|webp)$/i;
/** Tin đã bấm gửi mà tệp còn đang lên máy chủ: { id, conv, st: 'len' | 'hong', F: tệp, goi() } */
const DOI = [];
/** Tệp nhỏ và tệp lớn đi hai hàng, để ảnh gửi sau không phải đợi tệp lớn lên xong */
const hangTai = { nho: Promise.resolve(), to: Promise.resolve() };
const ttTep = t => (t.hong ? esc(t.hong) : t.dang ? t.dut ? `Mất mạng ở ${t.pt || 0}%, đang thử lại` : `Đang tải lên ${t.pt || 0}%${t.size > TO ? ` của ${mb(t.size)}` : ''}` : mb(t.size));
const tienLen = g => { const n = g.F.reduce((a, t) => a + (t.dang ? t.co || 0 : t.size), 0), T = g.F.reduce((a, t) => a + t.size, 0); return `${g.F.some(t => t.dut) ? 'Mất mạng, đang thử lại.' : 'Đang tải lên máy chủ'} ${Math.floor(n / T * 100)}%, ${mb(n) || '0 MB'} trên ${mb(T)}<progress max="${T}" value="${n}"></progress>`; };
/** Tệp này tài khoản đang mở có gửi được không */
const xetTep = f => { const a = acc(S.c.acc), m = a.muc || { mb: 100, cam: [] }, duoi = /\.([^.]+)$/.exec(f.name)?.[1].toLowerCase(); return !f.size ? `${f.name} là thư mục hoặc tệp trống nên không gửi được.` : f.size > m.mb * MB ? `${f.name} nặng ${mb(f.size)}, ${a.kind === 'mail' ? 'app chỉ gửi mail kèm tệp' : a.kind === 'tele' ? 'Telegram chỉ cho gửi' : 'Zalo chỉ cho nick này gửi'} tới ${mb(m.mb * MB)}.` : m.cam?.includes(duoi) ? `Zalo không nhận tệp .${duoi}. Nén thành .zip rồi gửi lại.` : ''; };
const taiLen = (files, id = S.conv) => {
  const n = N(id); if (!duocGui()) return; for (const f of files) {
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
export const doiTep = (accept, cb) => { const f = document.createElement('input'); f.type = 'file'; f.accept = accept; f.addEventListener('change', lam(async () => { const t = f.files[0]; if (!t) return; if (t.size > MAX) throw new Error('Tệp lớn hơn 100 MB.'); const r = await fetch(`/api/tailen?ten=${encodeURIComponent(t.name)}`, { method: 'POST', headers: { 'content-type': 'application/octet-stream', 'x-mm': '1' }, body: t }), j = await r.json(); if (!r.ok) throw new Error(j.loi || 'Không tải lên được'); await cb(j); })); f.click(); };

/* ---------- nhắc tên ---------- */
let GT = null;
const timTen = async () => {
  const x = $('#draft'), e = $('#goiten'); if (!x || S.c.type !== 1) return; const t = x.value.slice(0, x.selectionStart), m = /(?:^|\s)@([^@\n]{0,30})$/.exec(t); if (!m) return anTen();
  const id = S.conv, ds = await thanhVien(id); if (id !== S.conv || $('#draft') !== x) return; const k = flat(m[1]), L = [...(S.c.tg ? [] : [{ uid: '-1', name: 'All', phu: 'Báo cho cả nhóm' }]), ...ds.filter(v => v.name && !v.me)].filter(v => !k || flat(v.name).split(/\s+/).some((w, i, a) => a.slice(i).join(' ').startsWith(k))).slice(0, 7); if (!L.length) return anTen();
  GT = { L, i: 0, tu: t.length - m[1].length - 1, den: t.length }; veTen(); e.hidden = false;
};
const veTen = () => { $('#goiten').innerHTML = GT.L.map((v, i) => `<button type="button" data-a="chonten" data-v="${i}"${i === GT.i ? ' aria-current="true"' : ''}>${av({ name: v.name, anh: v.anh }, ' s')}<span>${esc(v.name)}${v.phu ? ` <small class="dim">${v.phu}</small>` : ''}</span></button>`).join(''); };
const anTen = () => { GT = null; const e = $('#goiten'); if (e) e.hidden = true; };
const chonTen = i => { const v = GT?.L[i], x = $('#draft'); if (!v) return; x.setRangeText(`@${v.name} `, GT.tu, GT.den, 'end'); const n = N(); if (!n.tag.some(t => t.uid === v.uid)) n.tag.push({ uid: v.uid, ten: v.name }); anTen(); x.focus(); daGo(); };
export const chenTag = (uid, ten) => { const x = $('#draft'); if (!x) return; x.focus(); const n = N(); if (!n.tag.some(t => t.uid === uid)) n.tag.push({ uid, ten }); chen(`${/(^|\s)$/.test(x.value.slice(0, x.selectionStart)) ? '' : ' '}@${ten} `); };

/* ---------- bảng nổi: menu, nhãn dán, biểu cảm ---------- */
const M = document.createElement('div'); M.id = 'menu'; M.popover = 'auto'; document.body.append(M);
export const anMenu = () => { if (M.matches(':popover-open')) M.hidePopover(); };
/** Mở bảng nổi cạnh điểm x,y, tự lùi vào nếu chạm mép màn hình */
export const bang = (h, x, y, k = '', tren = false) => { anMenu(); M.className = k; M.innerHTML = h; M.showPopover(); const w = M.offsetWidth, c = M.offsetHeight; M.style.left = `${Math.max(8, Math.min(x, innerWidth - w - 8))}px`; M.style.top = `${Math.max(8, Math.min(tren ? y - c - 8 : y, innerHeight - c - 8))}px`; };
export const menu = (L, x, y, dau = '', tren = false) => bang(dau + L.filter(Boolean).filter((m, i, l) => m !== '-' || (i && l[i - 1] !== '-' && l.slice(i).some(x => x !== '-'))).map(m => (m === '-' ? '<hr>' : muc1(m))).join(''), x, y, '', tren);
const muc1 = ([a, i, t, v = '', k = '']) => `<button data-a="${a}" data-v="${esc(v)}"${k ? ` class="${k}"` : ''}>${ic(i)}<span>${esc(t)}</span></button>`;
export const canh = e => { const r = e.getBoundingClientRect(); return [r.left, r.bottom + 6]; };
export function tinCo(r) { return S.tin.find(m => m.r === Number(r)); }
const hangCx = m => m?.g && duocGui() && !m.del ? `<div class="nhanh">${NHANH.map(([k, i]) => `<button data-a="tha" data-v="${m.r} ${esc(k)}" aria-label="Thả ${i}">${i}</button>`).join('')}${m.cx?.some(c => c.me) ? nut('tha', 'x', 'Gỡ cảm xúc của mình', `${m.r} `) : ''}</div>` : '';
/** Các tài khoản nhắn tin đang gửi được, tài khoản của cuộc trò chuyện đang mở đứng đầu */
const guiDuoc = () => ST.accs.filter(a => a.kind !== 'mail' && a.gui && a.tt?.st === 'ok').sort((a, b) => (b.id === S.c?.acc) - (a.id === S.c?.acc));
export const coGui = () => ST.set.gui && guiDuoc().length > 0;
const GHIMDUOC = new Set(['text', 'photo', 'file', 'video', 'voice', 'sticker']);
const menuTin = (r, x, y) => {
  const m = tinCo(r); if (!m) return; const tepM = ['photo', 'file', 'video', 'voice'].includes(m.kind), z = m.g && duocGui() && S.c.type !== 2, quyen = S.c.type === 1 && S.vai > 0 && !S.c.tg, conAnh = m.kind === 'photo' && !m.del && ST.soi?.coAnh;
  menu([m.g && duocGui() && !m.del && ['traloi', 'traloi', 'Trả lời', r], chuCua(m) && ['chepchu', 'chep', 'Sao chép chữ', r], m.kind === 'photo' && ['chepanh', 'chep', 'Sao chép ảnh', r], m.kind === 'photo' && !m.del && duocGui() && ['vetin', 'but', 'Vẽ lên ảnh rồi gửi', r], conAnh && ['chuanh', 'chuanh', 'Chọn chữ trong ảnh', r], conAnh && ['dichanh', 'dich', 'Dịch chữ trong ảnh', r], chuCua(m) && (S.dich.has(m.r) ? ['andich', 'dich', 'Ẩn bản dịch', r] : ['dichtin', 'dich', 'Dịch', r]), m.kind === 'voice' && !m.chu && ST.soi?.coTieng && ['thoaichu', 'mic', 'Chuyển thành chữ', r], ['nhactin', 'gio', `Nhắc ${ST.set.goi} việc này`, r], ['danhdau', 'dau', m.sao ? 'Bỏ đánh dấu' : 'Đánh dấu', r], S.c.qr && S.c.type < 2 && duocGui() && (ghimCua(m.r) ? ['ghimbo', 'ghim', 'Bỏ ghim ở đầu', ghimCua(m.r)] : m.g && !m.del && GHIMDUOC.has(m.kind) && ['ghimt', 'ghim', 'Ghim lên đầu', r]), coGui() && !m.del && !['poll', 'note', 'other', 'mail'].includes(m.kind) && ['chuyentiep', 'chuyen', 'Chuyển tiếp', r], tepM && ['tai1', 'tai', 'Tải về', r], m.tele && ['motele', 'gui', 'Mở trong Telegram', m.tele], ['chontin', 'an', 'Chọn nhiều tin', r], z && !m.del && !(S.c.tg && S.c.type === 1 && /:-100\d+$/.test(S.conv)) && ['xoaminh', 'xoa', 'Xoá ở phía tôi', r, 'do'], z && quyen && !m.self && !m.del && ['xoachung', 'xoa', 'Xoá với cả nhóm', r, 'do'], m.self && m.g && duocGui() && !m.del && ['thuhoi', 'thuhoi', 'Thu hồi với mọi người', r, 'do'], ...menuGhi(m)], x, y, hangCx(m));
};
let danNho = {}; const DAN = ['Xin chào', 'Cảm ơn', 'OK', 'Đã nhận', 'Vui', 'Yêu', 'Buồn', 'Giận', 'Mệt', 'Chúc mừng', 'Ngủ ngon', 'Đi làm'];
const danGan = () => { try { return JSON.parse(localStorage['mm.dan'] || '[]'); } catch { return []; } };
const veDan = l => l.map(s => `<button data-a="guidan" data-v="${s.id} ${s.cate} ${s.type}" aria-label="Gửi nhãn dán"><img src="/s/${s.id}" width="78" height="78" loading="lazy" decoding="async" alt=""></button>`).join('');
/** Hai thẻ đầu bảng: nhãn dán và ảnh động */
const hai = k => `<div class="hai" role="tablist">${[['dan', 'Nhãn dán'], ['gif', 'Ảnh động']].map(([v, t]) => `<button role="tab" data-a="danhai" data-v="${v}" aria-selected="${v === k}">${t}</button>`).join('')}</div>`;
const GI = { q: '', tu: 0, ds: new Map(), s: 0 };
const veGif = l => l.map(g => `<button data-a="guigif" data-v="${esc(g.id)}" aria-label="Gửi ảnh động"><img src="/g/${esc(g.id)}"${g.w && g.h ? ` width="${g.w}" height="${g.h}"` : ''} loading="lazy" decoding="async" alt=""></button>`).join('');
const timGif = async (q, them = false) => {
  const s = ++GI.s, e = $('#gifds'); if (!e) return; if (!them) { Object.assign(GI, { q, tu: 0 }); e.innerHTML = '<p class="dim">Đang tìm</p>'; } $('[data-a=gifthem]', e)?.setAttribute('disabled', '');
  let r; try { r = await api(`gif?acc=${S.c.acc}&q=${encodeURIComponent(q)}&tu=${GI.tu}`); } catch (x) { if (s === GI.s && e.isConnected) { if (them) $('[data-a=gifthem]', e)?.removeAttribute('disabled'); else e.innerHTML = `<p class="warn">${esc(x.message)}</p>`; } if (them) throw x; return; }
  if (s !== GI.s || !e.isConnected) return; for (const g of [...r.gan, ...r.ds]) GI.ds.set(g.id, g); GI.tu += r.ds.length; const nut2 = r.con && r.ds.length ? '<button class="b w" data-a="gifthem">Xem thêm</button>' : '';
  if (!them) e.innerHTML = `${r.gan.length ? `<h3 class="sm dim">Vừa gửi</h3><div class="gifs">${veGif(r.gan)}</div><h3 class="sm dim">Đang được dùng nhiều</h3>` : ''}${r.ds.length ? `<div class="gifs" id="gifl">${veGif(r.ds)}</div>` : '<p class="dim">Không có ảnh động nào khớp.</p>'}${nut2}`; else { $('[data-a=gifthem]', e)?.remove(); $('#gifl').insertAdjacentHTML('beforeend', veGif(r.ds)); e.insertAdjacentHTML('beforeend', nut2); }
};
let danSeq = 0; const timDan = async q => { const s = ++danSeq, e = $('#dands'); if (!e) return; if (!q) { const g = danGan(); if (g.length) { e.innerHTML = veDan(g); return; } q = DAN[0]; } document.querySelectorAll('#menu .chd').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === q)); e.innerHTML = '<p class="dim">Đang tìm</p>'; const a = S.c.acc; try { danNho[a + q] ??= (await api(`dan?acc=${a}&q=${encodeURIComponent(q)}`)).ds; } catch (x) { if (s === danSeq) e.innerHTML = `<p class="warn">${esc(x.message)}</p>`; return; } if (s === danSeq && e.isConnected) e.innerHTML = danNho[a + q].length ? veDan(danNho[a + q]) : '<p class="dim">Không có nhãn dán nào khớp.</p>'; };

/* ---------- chuyển tiếp ---------- */
let CT = null, ctSeq = 0;
export const chuyenTiep = rs => { const L = guiDuoc(), a = L[0]; if (!a) return toast('Cần một Zalo hoặc Telegram đang nối để chuyển tiếp.'); anMenu(); CT = { r: rs, acc: a, chon: new Map(), ds: [] }; dlg(rs.length > 1 ? `Chuyển tiếp ${rs.length} tin` : 'Chuyển tiếp', `<div class="find">${ic('tim')}<input id="ctq" type="search" autocomplete="off" aria-label="Tìm người hoặc nhóm" placeholder="Tìm người hoặc nhóm"></div>${L.length > 1 ? `<div class="row wrap" id="ctacc">${L.map(x => `<button class="b" data-a="ctacc" data-v="${x.id}" aria-pressed="${x === a}">${esc(x.name)}</button>`).join('')}</div>` : ''}<div id="ctds"></div><div class="row"><span class="grow sm dim" id="ctbang">Gửi bằng ${esc(a.name)}${a.who ? `, ${esc(a.who)}` : ''}</span><button class="b p" data-a="ctgui" disabled>Gửi</button></div>`); napCT(''); };
const napCT = lam(async q => { const s = ++ctSeq, k = q.trim(), P = `convs?acc=${CT.acc.id}`, l = k ? (await api(`${P}&q=${encodeURIComponent(k)}`)).convs : (await Promise.all([api(P), api(`${P}&tab=danhba`)])).flatMap(d => d.convs).slice(0, 80); if (s !== ctSeq || !$('#ctds')) return; $('#ctds').innerHTML = l.length ? l.map(c => `<label class="chon"><input type="checkbox" data-c="ctchon" data-v="${esc(c.id)}" data-n="${esc(c.name)}"${CT.chon.has(c.id) ? ' checked' : ''}>${av(c)}<span>${esc(c.name)}</span></label>`).join('') : '<p class="dim">Không thấy ai khớp.</p>'; });

/* ---------- xử lý bấm ---------- */
const ANHS = () => S.tin.filter(m => (m.kind === 'photo' || m.kind === 'video') && !m.x.an), hoiXoa = rs => dlg(rs.length > 1 ? `Xoá ${rs.length} tin ở phía tôi?` : 'Xoá tin này ở phía tôi?', `<p>Tin biến mất trên ${NEN()} của mình, người khác vẫn thấy.</p><div class="row"><button class="b p" data-a="xoaminh2" data-v="${rs.join(' ')}">Xoá</button><button class="b" data-a="dong">Thôi</button></div>`);
const THEM = c => { const z = c.type !== 2 && !c.tg, g = c.type === 1 && !c.tg, n = N(); return [['hengio', 'gio', 'Hẹn giờ gửi'], ['chenmau', 'tia', 'Tin nhắn nhanh'], ['dichsoan', 'dich', 'Dịch tin đang soạn'], z && ['guithe', 'nguoi', 'Gửi danh thiếp'], z && ['guinh', 'the', 'Gửi tài khoản ngân hàng'], g && ['taopoll', 'bang', 'Tạo bình chọn'], g && ['taoghichu', 'but', 'Tạo ghi chú nhóm'], z && ['taohen', 'chuong', 'Nhắc hẹn trên Zalo'], z && ['khan', 'khan', n.khan === 1 ? 'Bỏ quan trọng' : 'Gửi kiểu quan trọng', n.khan === 1 ? '0' : '1'], z && ['khan', 'khan', n.khan === 2 ? 'Bỏ khẩn' : 'Gửi kiểu khẩn', n.khan === 2 ? '0' : '2'], ['themnhac', 'viec', `Nhắc ${ST.set.goi} về cuộc trò chuyện này`]]; };
const CHEP = t => chep(t).then(() => toast('Đã sao chép.'));
export const AC = {
  cu: () => cuHon(), xuong: () => { if (S.conMoi) { S.nhay = 0; dConv = null; return hashVe(); } C().scrollTo({ top: C().scrollHeight, behavior: 'smooth' }); },
  pic: x => xemAnh(x, ANHS()),
  tep: x => { const [r, i] = x.split('/'), m = tinCo(r); return moTep(r, i, { ...m, conv: S.conv, thu: m?.kind === 'mail' }); }, tai1: x => { anMenu(); return taiTep(...x.split('/')); }, thulai: () => { for (const e of $('.ms').children) if ($('.lost', e)) e.va = null; veDS(); },
  phatv: async (x, e) => { const s = $('small', e), id = S.conv; e.disabled = true; try { await layTep(`${x}/0`, { bao: t => { s.hidden = !t; s.textContent = t; }, con: () => S.conv === id }); if (S.conv !== id) return; (S.phat ??= new Set()).add(Number(x)); veDS(); $(`.ms video[data-r="${x}"]`)?.play().catch(() => {}); /* trình duyệt chưa cho tự phát thì còn nút phát */ } finally { e.disabled = false; } },
  gui: () => guiDi(), like: () => day({ text: '/-strong' }),
  guihuy: async x => { const id = S.conv, r = await api('gui/huy', { id: Number(x) }); if (!r.ok) return toast('Tin đã gửi, không huỷ được nữa.'); traLai(id, r.text, r.st); const n = N(id); n.tep.push(...r.tep.map(t => ({ ...t, k: ++kn, xem: t.anh ? `/u/${t.id}` : '' }))); if (S.conv === id) { S.cho = S.cho.filter(g => g.id !== Number(x)); veDS(); veSoan(); } toast('Đã huỷ, tin chưa gửi.'); },
  doihuy: x => { const i = DOI.findIndex(d => d.id === x), d = DOI[i]; if (!d) return; DOI.splice(i, 1); const n = N(d.conv); if (d.st === 'len') { traLai(d.conv, d.text, d.goi().st); n.tep.push(...d.F); if (S.conv === d.conv) veSoan(); toast('Đã huỷ, tin nằm lại trong ô soạn.'); } else for (const t of d.F) { thoi(t); if (t.xem.startsWith('blob:')) URL.revokeObjectURL(t.xem); } veDS(); },
  doilai: x => { const d = DOI.find(d => d.id === x); if (!d) return; d.st = 'len'; for (const t of d.F) if (t.hong) tai(t.f, t, d.conv); veDS(); xetDoi(); }, lenlai: x => { const t = N().tep.find(t => t.k === Number(x)); if (t?.f) { tai(t.f, t, S.conv); veKem(); } },
  vekem: async x => { const id = S.conv, t = N().tep.find(t => t.k === Number(x)); if (!t) return; const b = await veAnh(t.xem, { ten: t.name }); if (b) themAnh(b, t.name.replace(/\.\w+$/, b.type === 'image/png' ? '.png' : '.jpg'), id, t.k); },
  chupmh: async () => { const id = S.conv, h = await chupManHinh(); if (!h) return; const b = await veAnh(h, { ten: 'Ảnh chụp màn hình' }); if (b) themAnh(b, tenAnh('chup-man-hinh', b.type === 'image/png' ? 'png' : 'jpg'), id); },
  vetin: async x => { anMenu(); const id = S.conv; await layTep(`${x}/0`); const b = await veAnh(`/f/${x}`, { ten: 'Ảnh trong tin' }); if (b) themAnh(b, tenAnh('anh', b.type === 'image/png' ? 'png' : 'jpg'), id); },
  guilai: x => api('gui/lai', { id: Number(x) }), guibo: x => api('gui/bo', { id: Number(x) }), batgui: async () => { await doi({ gui: true }); veSoanLai(); veDS(); },
  chonanh: () => { const f = $('#ftep'); f.accept = 'image/*'; f.click(); }, chontep: () => { const f = $('#ftep'); f.accept = ''; f.click(); },
  bokem: x => { const n = N(), t = n.tep.find(t => t.k === Number(x)); if (!t) return; thoi(t); n.tep = n.tep.filter(y => y !== t); if (t.xem.startsWith('blob:')) URL.revokeObjectURL(t.xem); veKem(); veNutGui(); }, botrich: () => { N().trich = null; veSoan(); luuNhap(); $('#draft').focus(); },
  traloi: x => { anMenu(); const m = tinCo(x); if (!m || !m.g || !duocGui()) return; N().trich = { r: m.r, ai: m.self ? 'chính mình' : m.who || S.c.name, chu: (bieu(m.text) || 'Ảnh, tệp hoặc nhãn dán').slice(0, 160) }; veSoan(); $('#draft').focus(); },
  tingoc: async x => { const j = await api(`goc?id=${encodeURIComponent(S.conv)}&r=${x}`); if (!j.r) return toast('App không có tin gốc này.'); moTin(S.conv, j.r); },
  nhacten: () => { const x = $('#draft'); x.focus(); chen(/(^|\s)$/.test(x.value.slice(0, x.selectionStart)) ? '@' : ' @'); return timTen(); }, chonten: x => chonTen(Number(x)),
  bangdan: (x, e) => { const g = acc(S.c.acc).gif, [dl, dt] = [e.getBoundingClientRect().left, e.getBoundingClientRect().top]; if (g && localStorage['mm.dang'] === 'gif' && x !== 'dan') return AC.banggif('', e); bang(`${g ? hai('dan') : ''}<div class="find">${ic('tim')}<input id="danq" type="search" autocomplete="off" aria-label="Tìm nhãn dán" placeholder="Tìm nhãn dán"></div><div class="scroll">${danGan().length ? '<button class="b chd" data-a="danloai" data-v="" aria-pressed="true">Vừa dùng</button>' : ''}${DAN.map(t => `<button class="b chd" data-a="danloai" data-v="${t}">${t}</button>`).join('')}</div><div id="dands"></div>`, dl, dt, 'dans', true); return timDan(''); },
  banggif: (x, e) => { const r = e.getBoundingClientRect(); bang(`${hai('gif')}<div class="find">${ic('tim')}<input id="gifq" type="search" autocomplete="off" aria-label="Tìm ảnh động" placeholder="Tìm ảnh động, gõ tiếng Việt được"></div><div id="gifds"></div>`, r.left, r.top, 'dans', true); return timGif(''); },
  danhai: x => { localStorage['mm.dang'] = x; const e = $('[data-a=bangdan]'); return x === 'gif' ? AC.banggif('', e) : AC.bangdan('dan', e); }, gifthem: () => timGif(GI.q, true), guigif: x => { const g = GI.ds.get(x); if (!g) return; anMenu(); return day({ gif: x, hien: { gif: g } }); },
  danloai: x => { $('#danq').value = ''; if (!x) document.querySelectorAll('#menu .chd').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === '')); return timDan(x); }, guidan: x => { const [id, cate, type] = x.split(' ').map(Number), d = { id, cate, type }; anMenu(); localStorage['mm.dan'] = JSON.stringify([d, ...danGan().filter(s => s.id !== id)].slice(0, 24)); return day({ dan: d, hien: { dan: d } }); },
  banghinh: (x, e) => bang(HINH.map(([t, l]) => `<h3 class="sm dim">${t}</h3><div class="hinh">${l.map(i => `<button data-a="chenhinh" data-v="${i}">${i}</button>`).join('')}</div>`).join(''), e.getBoundingClientRect().left, e.getBoundingClientRect().top, 'hinhs', true), chenhinh: x => chen(x),
  menutin: (x, e) => menuTin(e.closest('.t').dataset.nham || e.closest('.t').dataset.r.split(' ').at(-1), ...canh(e)), thacx: (x, e) => { const m = tinCo(e.closest('.t').dataset.nham || e.closest('.t').dataset.r.split(' ').at(-1)); bang(hangCx(m), ...canh(e)); }, tlnhanh: (x, e) => AC.traloi(e.closest('.t').dataset.nham || e.closest('.t').dataset.r.split(' ').at(-1)),
  tha: x => { anMenu(); const i = x.indexOf(' '); return api('cx', { r: Number(x.slice(0, i)), icon: x.slice(i + 1) }); }, aicx: x => { const m = tinCo(x); if (m?.cx) dlg('Cảm xúc', `<ul class="lines">${m.cx.map(c => `<li><div class="v"><h3>${c.i} ${c.n}</h3><p>${esc(c.ai.join(', '))}</p></div></li>`).join('')}</ul>`); },
  chepchu: x => { anMenu(); return CHEP(bieu(chuCua(tinCo(x)))); }, chuanh: x => { anMenu(); xemAnh(x, ANHS(), 'chu'); }, dichanh: x => { anMenu(); xemAnh(x, ANHS(), 'dich'); }, dichtin: x => { anMenu(); return dichTin([x]); }, andich: x => { anMenu(); S.dich.delete(Number(x)); (S.boDich ??= new Set()).add(Number(x)); veDS(); },
  tocdo: () => { const t = { 1: 1.5, 1.5: 2, 2: 1 }[tocDo()]; localStorage['mm.toc'] = t; document.querySelectorAll('audio').forEach(a => { a.playbackRate = t; }); document.querySelectorAll('[data-a=tocdo]').forEach(b => { b.textContent = `${t}x`; }); for (const e of $('.ms').children) if ($('audio', e)) e.va = null; }, thoaichu: async x => { anMenu(); const r = Number(x); (S.nghe ??= new Set()).add(r); veDS(); try { const { chu } = await api('thoai/chu', { r }), m = tinCo(r); if (chu) { if (m) m.chu = chu; } else (S.cam ??= new Set()).add(r); } finally { S.nghe.delete(r); veDS(); } },
  nhactin: x => { anMenu(); nhacTin(tinCo(x)); }, danhdau: async x => { anMenu(); const m = tinCo(x); await api('sao', { r: [m.r], on: !m.sao }); toast(m.sao ? 'Đã bỏ đánh dấu.' : 'Đã đánh dấu, xem lại ở mục Việc.'); }, xoaminh: x => { anMenu(); hoiXoa([x]); }, xoaminh2: async x => { await api('xoaminh', { r: x.split(' ').map(Number) }); D.close(); thoiChon(); toast('Đã xoá ở phía mình.'); }, xoachung: x => { anMenu(); dlg('Xoá tin này với cả nhóm?', `<p>Không ai trong nhóm còn thấy tin này.</p><div class="row"><button class="b p" data-a="xoachung2" data-v="${x}">Xoá</button><button class="b" data-a="dong">Thôi</button></div>`); }, xoachung2: async x => { await api('xoachung', { r: Number(x) }); D.close(); toast('Đã xoá với cả nhóm.'); },
  themsoan: (x, e) => { const r = e.getBoundingClientRect(); menu(THEM(S.c), r.left, r.top, '', true); }, kieuchu: () => { const e = $('#dinhdang'), mo = e.hidden; e.hidden = !mo; localStorage['mm.dd'] = mo ? '1' : '0'; $('[data-a=kieuchu]').setAttribute('aria-pressed', mo); if (mo) veKieu(); $('#draft').focus(); }, kieu: x => datKieu(x),
  khan: x => { anMenu(); N().khan = Number(x); veSoan(); $('#draft').focus(); }, guithe: () => { anMenu(); const id = S.conv; return chonThe(async uid => { await api('gui', { id, the: uid }); toast('Đang gửi danh thiếp.'); }); },
  hengio: () => { anMenu(); if (!$('#draft').value.trim() && !N().tep.length) return toast('Soạn tin trước rồi mới hẹn giờ.'); dlg('Hẹn giờ gửi', `<form class="gap8" data-f="hengio"><p class="sm dim">App tự gửi tới ${esc(S.c.name)} đúng giờ, kể cả khi đã tắt máy này.</p>${oGio(0, true)}<p class="warn" role="alert" hidden></p><div class="row"><button class="b p">Hẹn gửi</button><button type="button" class="b" data-a="dong">Thôi</button></div></form>`); },
  dichsoan: () => { anMenu(); if (!$('#draft').value.trim()) return toast('Soạn tin trước rồi mới dịch.'); dlg('Dịch tin đang soạn', `<div class="row wrap">${Object.entries(TIENG).map(([k, t]) => `<button class="b" data-a="dichsoan2" data-v="${k}">${t}</button>`).join('')}</div>`); }, dichsoan2: async x => { D.close(); const id = S.conv, cu = N().chu; toast('Đang dịch', null, 60_000); const [d] = await dich([cu], { sang: x, conv: id }); if (S.conv !== id || N().chu !== cu) return; const kc = N().st; Object.assign(N(), { chu: d, st: [] }); veSoan(); luuNhap(); $('#draft').focus(); toast(`Đã dịch sang ${TIENG[x].toLowerCase()}, xem lại rồi gửi.`, () => { if (S.conv === id) { Object.assign(N(), { chu: cu, st: kc }); veSoan(); luuNhap(); } }); }, chepanh: async x => { anMenu(); await layTep(`${x}/0`); const b = await createImageBitmap(await (await fetch(`/f/${x}`)).blob()), k = document.createElement('canvas'); k.width = b.width; k.height = b.height; k.getContext('2d').drawImage(b, 0, 0); await navigator.clipboard.write([new ClipboardItem({ 'image/png': new Promise(ok => k.toBlob(ok, 'image/png')) })]); toast('Đã sao chép ảnh.'); },
  motele: x => { anMenu(); open(x, '_blank', 'noopener,noreferrer'); }, thuhoi: x => { anMenu(); dlg('Thu hồi tin này?', `<p>Tin biến mất ở máy của mọi người trong cuộc trò chuyện. ${S.c.tg ? 'App cũng xoá theo.' : 'App vẫn giữ lại chữ đã gửi.'}</p><div class="row"><button class="b p" data-a="thuhoi2" data-v="${x}">Thu hồi</button><button class="b" data-a="dong">Thôi</button></div>`); }, thuhoi2: async x => { D.close(); await api('thuhoi', { r: Number(x) }); toast('Đã thu hồi.'); },
  chuyentiep: x => chuyenTiep([Number(x)]), ctacc: x => { CT.acc = acc(x); document.querySelectorAll('#ctacc .b').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === x)); $('#ctbang').textContent = `Gửi bằng ${CT.acc.name}${CT.acc.who ? `, ${CT.acc.who}` : ''}`; return napCT($('#ctq').value); }, cnchuyen: () => chuyenTiep([...CN.values()].sort((a, b) => a.ts - b.ts).map(m => m.r)), cndich: async () => { const l = [...CN.keys()]; thoiChon(); await dichTin(l); }, cnxoa: () => hoiXoa([...CN.keys()]), ctgui: async (x, e) => { e.disabled = true; try { await api('chuyen', { r: CT.r, toi: [...CT.chon.keys()] }); thoiChon(); const n = [...CT.chon.values()]; D.close(); toast(`Đang chuyển tiếp tới ${n.length > 2 ? `${n.length} nơi` : n.join(' và ')}.`); } finally { e.disabled = false; } },
  cot: () => { S.cotMo = !S.cotMo; if (innerWidth >= 1240) localStorage['mm.cot'] = S.cotMo ? '1' : '0'; moCot(); }, timtrong: () => cot('tim'),
};
const hashVe = () => { const h = encodeURIComponent(`tin-${S.conv}`); if (location.hash.slice(1) === h) return detail(); location.hash = h; };
export const CC = { ctchon: e => { if (e.checked) CT.chon.set(e.dataset.v, e.dataset.n); else CT.chon.delete(e.dataset.v); if (CT.chon.size > 20) { CT.chon.delete(e.dataset.v); e.checked = false; toast('Mỗi lần chuyển tiếp tối đa 20 nơi.'); } const b = $('[data-a=ctgui]'); b.disabled = !CT.chon.size; b.textContent = CT.chon.size ? `Gửi tới ${CT.chon.size} nơi` : 'Gửi'; } };

/* ---------- chuột, chạm, phím ---------- */
const TB = document.createElement('div'); TB.className = 'tb';
document.addEventListener('pointerover', e => {
  if (e.pointerType !== 'mouse') return; const h = e.target.closest?.('#cuon .t .hang'), t = h?.closest('.t'); if (!t || !t.dataset.r) return; const p = e.target.closest('.pics [data-v]')?.dataset.v; if (p) t.dataset.nham = p; else if (!e.target.closest('.tb')) delete t.dataset.nham; if (TB.parentNode === h) return;
  const m = tinCo(t.dataset.r.split(' ').at(-1)), g = m?.g && duocGui() && !m.del; TB.innerHTML = `${g ? nut('tlnhanh', 'traloi', 'Trả lời') + nut('thacx', 'cuoi', 'Thả cảm xúc') : ''}${nut('menutin', 'cham', 'Thao tác khác')}`; h.append(TB);
});
const nhamTin = e => { const t = e.target.closest?.('#cuon .t[data-r]'); if (!t || !e.target.closest('.hang')) return 0; return e.target.closest('.pics [data-v]')?.dataset.v || t.dataset.r.split(' ').at(-1); };
document.addEventListener('contextmenu', e => { const r = nhamTin(e); if (!r || e.target.closest('a') || (e.pointerType === 'mouse' && String(getSelection()))) return; e.preventDefault(); if (!M.matches(':popover-open')) menuTin(r, e.clientX, e.clientY); });
// iPhone không có sự kiện nhấn giữ nên tự đếm giờ
let giuT = 0, giuBo = false; document.addEventListener('touchstart', e => { giuBo = false; const r = nhamTin(e), p = e.touches[0]; clearTimeout(giuT); if (r && e.touches.length === 1) giuT = setTimeout(() => { giuBo = true; menuTin(r, p.clientX, p.clientY); }, 480); }, { passive: true }); for (const k of ['touchmove', 'touchcancel', 'touchend']) document.addEventListener(k, e => { clearTimeout(giuT); if (k === 'touchend' && giuBo && e.cancelable) e.preventDefault(); }, { passive: false });
// Đang chọn nhiều tin thì bấm vào đâu trên tin cũng là chọn
document.addEventListener('click', e => { if (!S.chon) return; const r = nhamTin(e) || e.target.closest?.('#cuon .t[data-r]')?.dataset.r.split(' ').at(-1); if (!r) return; e.preventDefault(); e.stopPropagation(); chonTin(r); }, true);
export const formSoan = async (k, d) => { if (k !== 'hengio') return false; const at = layGio(d.at); if (!(at > Date.now())) throw new Error('Giờ gửi phải sau lúc này'); const doi = await guiDi(at); D.close(); toast(doi === 'doi' ? `Tệp lên xong thì app đặt lịch gửi lúc ${hen(at)}, đừng tắt trang trước lúc đó.` : `Sẽ gửi lúc ${hen(at)}.`); return true; };
document.addEventListener('pointerdown', e => { if (S.xem && e.target.closest('#detail')) { S.xem = false; daDoc(); } });
document.addEventListener('input', e => { const x = e.target; if (x.id === 'draft') { daGo(); lam(timTen)(); lam(goiMau)(x); } else if (x.id === 'ctq') { clearTimeout(CT.t); CT.t = setTimeout(() => napCT(x.value), 220); } else if (x.id === 'danq') { clearTimeout(danT); danT = setTimeout(() => timDan(x.value.trim()), 350); } else if (x.id === 'gifq') { clearTimeout(danT); danT = setTimeout(() => timGif(x.value.trim()), 350); } });
// Bấm thanh định dạng thì ô soạn không mất chỗ đang bôi đen
document.addEventListener('mousedown', e => { if (e.target.closest?.('#dinhdang')) e.preventDefault(); }); let danT = 0;
document.addEventListener('change', e => { if (e.target.id === 'ftep') { taiLen([...e.target.files]); e.target.value = ''; } });
document.addEventListener('keydown', e => {
  if (e.target.id !== 'draft' || e.isComposing) return; if (phimMau(e)) return e.preventDefault(); const kk = (e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && { b: 'b', i: 'i', u: 'u' }[e.key.toLowerCase()]; if (kk && S.c.type !== 2) { e.preventDefault(); return datKieu(kk); }
  if (GT) { if (['ArrowDown', 'ArrowUp'].includes(e.key)) { e.preventDefault(); GT.i = (GT.i + (e.key === 'ArrowDown' ? 1 : GT.L.length - 1)) % GT.L.length; return veTen(); } if (['Enter', 'Tab'].includes(e.key)) { e.preventDefault(); return chonTen(GT.i); } if (e.key === 'Escape') { e.preventDefault(); return anTen(); } }
  if (e.key === 'Escape' && N().trich) { N().trich = null; return veSoan(); } if (e.key === 'Enter' && (e.ctrlKey || e.metaKey || (!e.shiftKey && !cham.matches && S.c.type !== 2))) { e.preventDefault(); lam(guiDi)(); }
});
document.addEventListener('paste', e => { if (!$('#draft') || !duocGui() || D.open || (e.target.matches?.('input,textarea') && e.target.id !== 'draft')) return; const F = [...(e.clipboardData?.files || [])]; if (!F.length || e.clipboardData.types.includes('text/plain')) return; e.preventDefault(); taiLen(F.map(f => /^image\.\w+$/.test(f.name) ? new File([f], tenAnh('anh', f.name.slice(6)), { type: f.type }) : f)); });
const coTep = e => $('#draft') && duocGui() && !D.open && e.dataTransfer?.types.includes('Files'); let thaT = 0;
document.addEventListener('dragover', e => { if (!e.dataTransfer?.types.includes('Files')) return; e.preventDefault(); const o = coTep(e) && e.target.closest('#detail'); e.dataTransfer.dropEffect = o ? 'copy' : 'none'; const t = $('.tha'); if (!t) return; t.hidden = !o; clearTimeout(thaT); thaT = setTimeout(() => { t.hidden = true; }, 400); });
document.addEventListener('drop', e => { if (!e.dataTransfer?.types.includes('Files')) return; e.preventDefault(); const t = $('.tha'); if (t) t.hidden = true; if (coTep(e) && e.target.closest('#detail')) taiLen([...e.dataTransfer.files]); });
document.addEventListener('error', e => { const x = e.target; if (x.tagName !== 'IMG' && x.tagName !== 'VIDEO' && x.tagName !== 'AUDIO') return; if (x.closest('.av')) return x.remove(); if (x.closest('.xk')) { if (x.classList.contains('xh')) x.remove(); return; } if (x.closest('.vid')) return x.remove(); if (x.classList.contains('dan')) { x.outerHTML = '<div class="bub dim">Nhãn dán</div>'; return; } if (x.closest('.lkh')) return x.closest('.lkh').remove(); if (x.closest('.oa')) { const o = x.closest('.oa'); o.classList.add('mat'); x.outerHTML = o.dataset.kind === 'video' ? ic('phat') : `${ic('anh')}<small>Chưa có ảnh</small>`; return; } if (x.closest('.ex')) { const o = x.closest('.ex'); o.className = `ex ${o.dataset.k}`; o.textContent = o.dataset.e; return; } if (x.closest('#dands,#gifds')) return x.closest('button').remove(); if (x.dataset.r) { const m = tinCo(x.dataset.r); if (m) lyDoMat(x.closest('button') || x, m); } }, true);
