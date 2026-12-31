/* Telegram: bấm @tên, link t.me, và chat với bot. Bot thì có nút Bắt đầu, nút dưới từng tin, bàn phím riêng, danh sách lệnh.
   Việc nào Telegram chỉ cho làm trong app của họ (mini app, trả tiền, trò chơi) thì đưa link mở đúng chỗ đó bên Telegram. */
import { $, D, H, S, ST, anToast, api, av, chep, dlg, esc, ic, moTin, nut, so, toast } from './chung.js';
import { anMenu, day, menu, themMoi, tinCo, veDS, veSoanLai } from './chat.js';
import { TME, docTme } from './lientg.js';
import { xemNguoi } from './nguoi.js';

const TEN = /^@?[a-z]\w{3,31}$/i, BAM = new Set(), START = new Map(), CAT = new Map(), DAEP = new Set();
const trang = (u, chu = 'Mở trong Telegram', k = 'b') => `<a class="${k}" href="${esc(u)}" target="_blank" rel="noopener noreferrer">${chu}</a>`, ngoai = u => open(u, '_blank', 'noopener,noreferrer');
export const xoaBot = () => { for (const x of [BAM, START, CAT, DAEP]) x.clear(); };

/* ---------- mở theo tên hoặc link ---------- */
/** Tài khoản Telegram đang xem, hoặc tài khoản Telegram đầu tiên đang nối */
const tkTele = () => (S.c?.tg && S.conv ? S.c.acc : (ST.accs.find(a => a.kind === 'tele' && a.id === S.acc && a.tt?.st === 'ok') || ST.accs.find(a => a.kind === 'tele' && a.tt?.st === 'ok'))?.id);
let luot = 0;
const moTen = async (a, o, el) => {
  const s = ++luot, nhom = S.c?.type === 1 ? S.conv : '', cho = setTimeout(() => s === luot && toast(o.ten ? `Đang tìm @${o.ten} trên Telegram` : 'Đang mở', null, 20_000), 500); el?.setAttribute?.('aria-busy', 'true'); let r;
  try { r = await api('tele/mo', { acc: a, ten: o.ten, zid: o.zid, tin: o.tin }); } catch (e) { if (s === luot) toast(e.message, null, 8000, /không có tài khoản nào|không đúng dạng/.test(e.message) || !o.ten ? undefined : ['Mở trong Telegram', () => ngoai(`https://t.me/${o.ten}`)]); return; } finally { clearTimeout(cho); el?.removeAttribute?.('aria-busy'); }
  if (s !== luot) return; const t = $('#toast'); if (!t.hidden && /^Đang (tìm|mở)/.test(t.textContent)) anToast();
  if (r.k === 'nguoi') return xemNguoi(a, r.uid, { ten: r.ten, nhom });
  if (r.conv) { if (D.open) D.close(); S.xem = false; if (o.start) START.set(r.conv, o.start); if (!S.bds && S.conv === r.conv && !r.tin) return veSoanLai(); moTin(r.conv, r.tin); if (o.tin && !r.tin) toast('App chưa có đúng tin mà link này chỉ tới.', null, 9000, o.ten ? ['Mở trong Telegram', () => ngoai(`https://t.me/${o.ten}/${o.tin}`)] : undefined); return; }
  const link = r.un ? `https://t.me/${r.un}${o.tin ? `/${o.tin}` : ''}` : o.url || '', nhomMoi = r.k === 'nhom', kenh = r.k === 'kenh';
  dlg(kenh ? 'Kênh Telegram' : nhomMoi ? 'Nhóm Telegram' : 'Mở bằng Telegram', `<div class="tgg">${av({ name: r.ten, type: 1 }, ' l')}<div><h3>${esc(r.ten)}</h3><span class="sm dim">${[r.un && `@${esc(r.un)}`, r.n && `${so(r.n)} ${kenh ? 'người theo dõi' : 'thành viên'}`].filter(Boolean).join(', ')}</span></div></div>${r.mota ? `<p class="pre">${esc(r.mota)}</p>` : ''}<p class="sm dim">${esc(r.ly || (kenh ? 'Tài khoản của bạn chưa theo dõi kênh này. Theo dõi rồi thì đọc bài ngay trong app.' : r.duyet ? 'Nhóm này phải đợi quản trị viên duyệt.' : 'Tài khoản của bạn chưa ở trong nhóm này.'))}</p><div class="row wrap">${(nhomMoi || kenh) && ST.set.gui ? `<button class="b p" data-a="tgvao" data-v="${a} ${esc(r.un)}">${r.duyet ? `Xin vào ${kenh ? 'kênh' : 'nhóm'}` : kenh ? 'Theo dõi' : 'Vào nhóm'}</button>` : ''}${link ? trang(link) : ''}</div>`, 'tgd');
};
/** Mở một link: của Telegram thì mở trong app, trang ngoài thì hỏi lại với địa chỉ thật nếu chữ bấm không phải là địa chỉ đó */
const moLink = (u, { a = tkTele(), hoi = false, el } = {}) => {
  const o = docTme(u); if (o && a) return moTen(a, { ...o, url: u }, el); if (!/^(https?|tg|mailto|tel):/i.test(u) && !TME.test(u)) return dlg('Không mở link này', `<p class="tgu">${esc(u)}</p><p class="sm dim">Đây không phải địa chỉ của một trang nên app không mở.</p><div class="row"><button class="b p" data-a="dong">Đã rõ</button></div>`); if (!hoi) return ngoai(u); const tg = TME.test(u); let h = u; try { h = new URL(u).hostname || u; } catch { /* để nguyên */ }
  dlg(tg ? 'Mở bằng Telegram?' : `Mở trang ${esc(h)}?`, `<p class="tgu">${esc(u)}</p><p class="sm dim">${tg ? 'Link loại này chỉ app Telegram mở được.' : 'Đây là trang ở ngoài Telegram. Chỉ mở khi bạn tin nơi gửi.'}</p><div class="row wrap">${trang(u, tg ? 'Mở Telegram' : 'Mở trang này', 'b p')}<button class="b" data-a="dong">Thôi</button></div>`);
};
/** Link nằm trong chữ của tin Telegram: vẫn là link thật để chép hay mở ở thẻ khác, bấm thường thì app tự xử lý */
export const linkTg = (u, chu) => `<a data-a="tglink" href="${esc(u)}" target="_blank" rel="noopener noreferrer"${chu === u ? '' : ` title="${esc(u)}"`}>${esc(chu)}</a>`;
export const ganTme = h => h.replace(/<a href="(https?:\/\/(?:[\w-]+\.)?(?:t\.me|telegram\.(?:me|dog))\/[^"]*)"/gi, '<a data-a="tglink" href="$1"');
document.addEventListener('click', e => { const a = e.target.closest?.('a[data-a=tglink]'); if (!a) return; if (e.ctrlKey || e.metaKey || e.shiftKey) return e.stopPropagation(); e.preventDefault(); }, true);
/** Gõ @tên vào ô tìm: mở thẳng người, bot, nhóm đó trên Telegram */
export const mucTen = q => { const a = tkTele2(), t = /^@([a-z]\w{3,31})$/i.exec(q)?.[1]; return a && t ? `<section class="tso"><h2 class="sm dim top0">Tìm trên Telegram</h2><div class="dbw"><button class="dbn" data-a="tgten" data-v="${esc(t)}" data-n="${a}">${av({ name: t }, ' m')}<span class="grow"><b>@${esc(t)}</b><small class="dim">Mở người, bot hoặc nhóm có tên này</small></span></button></div></section>` : ''; };
const tkTele2 = () => ST.accs.find(a => a.kind === 'tele' && a.tt?.st === 'ok' && (!S.acc || a.id === S.acc))?.id;

/* ---------- nút dưới tin ---------- */
const HINHNUT = { url: 'vao', chep: 'chep', mk: 'khoa', khac: 'tele' };
/** Các hàng nút bot gắn dưới một tin */
export const nutBan = m => (!m.x.mk || m.del || m.x.an ? '' : `<div class="nb">${m.x.mk.map((h, i) => `<div>${h.map(([k, chu, , mau], j) => { const v = `${m.r}/${i}/${j}`, dang = BAM.has(v); return `<button type="button" class="nbb${mau ? ` n${mau}` : ''}${dang ? ' dang' : ''}" data-a="nutbam" data-v="${v}"${dang ? ' aria-busy="true"' : ''}><span>${esc(chu)}</span>${HINHNUT[k] ? ic(HINHNUT[k]) : ''}</button>`; }).join('')}</div>`).join('')}</div>`);
const chiTele = (u, chu) => dlg('Nút này chỉ bấm được trong Telegram', `<p>Nút “${esc(chu)}” mở cửa sổ riêng của Telegram, hoặc cần Telegram xác nhận, nên app không bấm thay được.</p><div class="row wrap">${u ? trang(u, 'Mở đúng chỗ này trong Telegram', 'b p') : '<p class="sm dim">Mở Telegram, vào cuộc trò chuyện này rồi bấm nút đó.</p>'}<button class="b" data-a="dong">Thôi</button></div>`);
const nutBam = async (x, el) => {
  const [r, i, j] = x.split('/').map(Number), m = tinCo(r), b = m?.x.mk?.[i]?.[j]; if (!b || BAM.has(x)) return; const [k, chu, v] = b, a = S.c.acc;
  if (k === 'url') return moLink(v, { a, hoi: true, el }); if (k === 'chep') { await chep(v); return toast('Đã chép.'); } if (k === 'ng') return xemNguoi(a, v, { nhom: S.c.type === 1 ? S.conv : '' }); if (k !== 'cb') return chiTele(m.lt, chu);
  const conv = S.conv; BAM.add(x); veDS(); try { const o = await api('bot/bam', { r, i, j, v }); if (S.conv !== conv) return; if (o.chu && o.bang) dlg(esc(m.who || S.c.name), `<p class="pre">${esc(o.chu)}</p><div class="row"><button class="b p" data-a="dong">Đã rõ</button></div>`); else if (o.chu) toast(o.chu, null, 7000); if (o.mo) await moLink(o.mo, { a, hoi: true }); } finally { BAM.delete(x); if (S.conv === conv) veDS(); }
};

/* ---------- khung chat với bot ---------- */
/** Ô soạn đang ở dạng nào: chan (đang chặn bot), batdau (chờ bấm Bắt đầu), rỗng là soạn bình thường */
export const kieuBot = c => (!c?.bot || !c.gui || !ST.set.gui ? '' : c.bot.chan ? 'chan' : START.has(c.id) || (!S.tin.length && !S.cho.length && !c.cuHon) ? 'batdau' : '');
export const chanBot = c => { const k = kieuBot(c); return k ? `<footer class="soan xem bd">${k === 'chan' ? '<span class="sm dim">Bạn đang chặn bot này nên nó không nhắn tới được.</span>' : ''}<button class="b p" data-a="botbatdau">${k === 'chan' ? 'Bỏ chặn và bắt đầu' : 'Bắt đầu'}</button></footer>` : ''; };
export const gioiThieu = c => `<div class="bgt">${av(c, ' l')}<h2>${esc(c.name)}</h2>${c.bot.mota ? `<p class="pre">${esc(c.bot.mota)}</p>` : `<p class="dim">Bấm Bắt đầu để nói chuyện với bot này.</p>`}</div>`;
const hienPhim = (c = S.c) => !!c?.kb?.h && CAT.get(c.id) !== c.kb.id;
/** Vẽ phần riêng của bot quanh ô soạn mà không đụng tới chữ đang gõ: nút Menu, nút bật bàn phím, bàn phím */
export const veBot = () => {
  const c = S.c, m = $('#bmn'), t = $('#bbp'), p = $('#bphim'); if (!m || !t || !p) return; const co = !!c.kb?.h, mo = hienPhim(c), hM = c.bot && (c.bot.lenh || c.bot.app) ? `<button type="button" class="b bmenu" data-a="botmenu" aria-haspopup="menu">Menu</button>` : '', hT = co ? nut('botbp', 'bphim', mo ? 'Cất bàn phím của bot' : 'Hiện bàn phím của bot') : '';
  if (m.h !== hM) m.innerHTML = m.h = hM; if (t.h !== hT) t.innerHTML = t.h = hT; $('button', t)?.setAttribute('aria-pressed', mo); const hP = mo ? c.kb.h.map((h, i) => `<div>${h.map(([k, chu], j) => `<button type="button" class="nbb" data-a="botphim" data-v="${i}/${j}"><span>${esc(chu)}</span>${k === 'khac' ? ic('tele') : ''}</button>`).join('')}</div>`).join('') : ''; if (p.h !== hP) p.innerHTML = p.h = hP; p.hidden = !mo;
};
/** Bot hỏi và đợi trả lời đúng tin đó: tự gắn trích dẫn một lần, như Telegram */
export const epTraLoi = N => { const k = S.c?.kb, m = k?.ep && k.r && !DAEP.has(`${S.conv} ${k.id}`) && tinCo(k.r); if (!m || S.tin.some(x => x.self && x.ts >= m.ts)) return false; DAEP.add(`${S.conv} ${k.id}`); const n = N(); if (n.trich) return false; n.trich = { r: m.r, ai: m.who || S.c.name, chu: (m.text || 'Tin của bot').slice(0, 160) }; return true; };
const guiLenh = t => day({ text: t, nguyen: true });
export const ABOT = {
  tgten: (x, e) => { anMenu(); const a = e.dataset.n || tkTele(); if (!a) return toast('Cần một tài khoản Telegram đang nối.'); if (TEN.test(x)) return moTen(a, { ten: x.replace('@', '') }, e); },
  tglink: (x, e) => { const u = e.getAttribute('href'), chu = e.textContent; return moLink(u, { hoi: !!e.title && chu !== u.replace(/^https?:\/\//, ''), el: e }); },
  tgvao: async (x, e) => { const [a, ten] = x.split(' '); e.disabled = true; try { const r = await api('tele/vaonhom', { acc: a, ten }); D.close(); if (r.conv) return moTin(r.conv); if (r.ngoai) return dlg('Vào nhóm bằng Telegram', `<p>Nhóm này bắt xác nhận thêm một bước trong Telegram.</p>${trang(`https://t.me/${ten}`, 'Mở Telegram', 'b p')}`); toast('Đã gửi yêu cầu. Quản trị viên duyệt thì nhóm tự hiện trong app.', null, 8000); } finally { e.disabled = false; } },
  tgchep: async (x, e) => { await chep(e.textContent); toast('Đã chép.'); },
  nutbam: nutBam,
  botbatdau: async (x, e) => { const id = S.conv, start = START.get(id) || ''; e.disabled = true; try { await api('bot/batdau', { id, start }); START.delete(id); themMoi(); } finally { e.disabled = false; } },
  /** Lệnh bấm trong tin: chat riêng với bot thì gửi luôn như Telegram, trong nhóm thì chỉ điền vào ô soạn để xem lại rồi mới gửi */
  botlenh: x => { anMenu(); if (!S.c?.gui || !ST.set.gui) return toast('Đang tắt gửi tin từ app.'); if (S.c.bot) return kieuBot(S.c) ? H.lenh('botbatdau') : guiLenh(x); H.lenh('chenhinh', `${x} `); $('#draft')?.focus(); },
  botbp: () => { const k = S.c.kb; if (!k) return; if (hienPhim()) CAT.set(S.conv, k.id); else CAT.delete(S.conv); veBot(); },
  botphim: x => {
    const [i, j] = x.split('/').map(Number), k = S.c.kb, b = k?.h?.[i]?.[j]; if (!b) return; if (b[0] === 'sdt') return dlg('Gửi số điện thoại của bạn?', `<p>“${esc(S.c.name)}” xin số điện thoại của tài khoản Telegram này. Bấm Gửi số thì bot biết số của bạn.</p><div class="row"><button class="b p" data-a="botso">Gửi số</button><button class="b" data-a="dong">Thôi</button></div>`);
    if (b[0] !== 't') return chiTele(S.c.bot?.un && `https://t.me/${S.c.bot.un}`, b[1]); if (k.mot) { CAT.set(S.conv, k.id); veBot(); } return day({ text: b[1], nguyen: true, trich: S.c.type === 1 && k.r ? k.r : undefined });
  },
  botso: async () => { const id = S.conv; D.close(); await api('bot/so', { id }); themMoi(); },
  botmenu: (x, e) => { const b = S.c.bot, r = e.getBoundingClientRect(); menu([b.app && ['botapp', 'tele', b.app, ''], b.app && b.lenh && '-', ...(b.lenh || []).map(([l, t]) => ['botlenh', 'tia', t ? `/${l}  ${t}` : `/${l}`, `/${l}`])], r.left, r.top, '', true); },
  botapp: () => { anMenu(); return chiTele(S.c.bot.un && `https://t.me/${S.c.bot.un}`, S.c.bot.app); },
};
