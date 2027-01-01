/* Những thứ nhỏ quanh khung chat cho bằng Zalo: số điện thoại, địa chỉ mail và link của Zalo trong tin bấm được; dải báo người lạ hoặc người đang chặn;
   nút nhảy tới tin nhắc tên mình; thả cảm xúc một chạm; thay một mục ghim khi đã đủ số; các việc thêm trên thanh chọn nhiều tin. */
import { $, D, H, S, ST, acc, api, chep, dlg, esc, ic, lam, moTin, nut, so, toast } from './chung.js';
import { anMenu, bang, canh, duocLam, hangCx, laBao, menu, themMoi, tinCo } from './chat.js';
import { moMenu } from './chuot.js';
import { linkZalo } from './doan.js';
import { dcMail } from './docthu.js';
import { dsGhim, napGhim } from './hoithoai.js';
import { BONG } from './lui.js';
import { luuMay, mayCua, tenMay } from './menutin.js';
import { timSo1, xemNguoi } from './nguoi.js';
import { CN, thoiChon } from './nhanh.js';
import { vaoNhom, zaloDung } from './nhom.js';
import { soanMoi } from './thu.js';

const C = () => $('#cuon'), enc = encodeURIComponent, ngoai = u => { const l = document.createElement('a'); l.href = u; if (/^http/.test(u)) { l.target = '_blank'; l.rel = 'noopener noreferrer'; } l.click(); };

/* ---------- số điện thoại, mail, link Zalo trong chữ của tin ---------- */
// Vẫn là liên kết thật để chép hay mở ở thẻ khác, bấm thường thì app tự xử lý
document.addEventListener('click', e => { const a = e.target.closest?.('a[data-a=sdt],a[data-a=mailtoi],a[data-a=zlink]'); if (!a) return; if (e.ctrlKey || e.metaKey || e.shiftKey) return e.stopPropagation(); e.preventDefault(); }, true);
/** Zalo dùng để hỏi một số: nick của cuộc đang mở, không thì nick Zalo nào đang nối */
const nickTim = () => { const a = S.c && acc(S.c.acc); return a?.kind === 'zalo' && a.gui && a.tt?.st === 'ok' ? a : zaloDung(); };
const xemSo = async v => { const a = nickTim(); if (!a) return ngoai(`https://zalo.me/${v}`); toast(`Đang tìm số ${v} trên Zalo.`, null, 20_000); const o = await timSo1(a.id, v); if (o.st !== 'co') return toast(o.st === 'khong' ? `Không có ai dùng Zalo với số ${v}, hoặc người đó không cho tìm bằng số điện thoại.` : o.chu, null, 7000); toast('Đã thấy.', null, 900); return xemNguoi(a.id, o.u.uid, { ten: o.u.ten, anh: o.u.anh, sdt: v }); };
/** Các việc làm được với một số điện thoại. Số bàn và tổng đài không có Zalo nên chỉ gọi và chép. */
export const mucSdt = v => {
  const di = /^0[35789]/.test(v), c = S.c, rieng = di && c?.type === 0 && !c.kin && acc(c.acc).kind === 'zalo' && /:\d{5,}$/.test(c.id) && $('#detail'), ten = c?.name || 'người này';
  return [di && nickTim() && [() => lam(xemSo)(v), 'zalo', 'Tìm người này trên Zalo'], [() => ngoai(`tel:${v}`), 'goi', 'Gọi số này'], di && [() => ngoai(`https://zalo.me/${v}`), 'ngoai', 'Mở bằng app Zalo'], [() => chep(v).then(() => toast(`Đã sao chép số ${v}.`)), 'chep', 'Sao chép số'],
    rieng && [lam(async () => { await api('nguoi/so', { acc: c.acc, uid: c.id.split(':')[2], so: v }); toast(`Đã lưu số ${v} cho ${ten}. Xem ở bảng thông tin của người này.`, null, 6000); }), 'dba', `Lưu làm số của ${ten.length > 28 ? `${ten.slice(0, 27)}…` : ten}`]];
};

/* ---------- dải người lạ, người đang chặn ---------- */
/** Quan hệ với từng người lạ đã hỏi: cuộc → { luc, q }. q rỗng là Zalo chưa trả lời. */
const QUEN = new Map(), CU = 6e5, dong = () => { try { return JSON.parse(localStorage['mm.quen'] || '[]'); } catch { return []; } };
const hoiQuan = id => {
  const o = QUEN.get(id); if (o && (o.dang || Date.now() - o.luc < (o.q ? CU : 6e4))) return o.q; const n = { dang: true, luc: Date.now(), q: o?.q || null }; if (QUEN.size > 200) QUEN.clear(); QUEN.set(id, n);
  api(`ban/quanhe?id=${enc(id)}`).then(q => { n.q = q; }, () => { n.q = null; }).then(() => { n.dang = false; n.luc = Date.now(); if (S.conv === id && QUEN.get(id) === n) veQuen(); }); return n.q;
};
/** Dải ngay dưới tên: chưa kết bạn thì có nút Kết bạn, đang được mời thì có Đồng ý, đang chặn thì nói rõ kèm nút Bỏ chặn. Zalo không cho biết quan hệ (tài khoản chính thức, bot) thì không hiện gì. */
export const veQuen = () => {
  const e = $('#quen'); if (!e) return; const c = S.c, id = S.conv; let h = '';
  if (c?.id === id && c.type === 0 && duocLam(c) && (c.chan || (c.la && !dong().includes(id)))) {
    const q = hoiQuan(id), u = `${c.acc} ${id.split(':')[2]}`, n = ` data-n="${esc(c.name)}"`, b = (a, chu, k = '') => `<button type="button" class="b${k}" data-a="${a}" data-v="${esc(u)}"${n}>${chu}</button>`, X = nut('quendong', 'x', 'Ẩn dải này', id);
    if (q ? q.chan : c.chan) h = `${ic('chan')}<span class="grow">Bạn đang chặn người này trên Zalo.</span>${b('quenbo', 'Bỏ chặn')}`;
    else if (!q || q.ban || q.chuaRo || q.me) h = '';
    else if (q.moi) h = `${ic('ketban')}<span class="grow"><b>${esc(c.name)}</b> đang mời bạn kết bạn.</span>${b('quennhan', 'Đồng ý', ' p')}${b('quentuchoi', 'Từ chối')}`;
    else h = `${ic('ketban')}<span class="grow">${q.daGui ? 'Đã gửi lời mời kết bạn, đang đợi đồng ý.' : 'Người lạ, chưa có trong danh bạ Zalo của bạn.'}</span>${q.daGui ? b('quenrut', 'Huỷ lời mời') : b('bangui', 'Kết bạn', ' p')}${nut('quenmenu', 'cham', 'Chặn, báo xấu', u)}${X}`;
  }
  if (e.vb !== h) { e.vb = h; e.innerHTML = h; e.hidden = !h; }
};
/** Vừa kết bạn, chặn, huỷ lời mời với một người ở bất cứ đâu trong app: hỏi lại quan hệ của cuộc đó */
export const quenLai = (a, uid) => { const id = `${a}:0:${uid}`; QUEN.delete(id); if (S.conv === id && S.c?.id === id) { veQuen(); lam(themMoi)(); } };
const doiQuan = async (x, viec, chu) => { const [a, uid] = x.split(' '); anMenu(); await api('ban', { acc: a, uid, viec }); if (D.open) D.close(); toast(chu); quenLai(a, uid); };

/* ---------- nút nhảy tới tin nhắc tên mình ---------- */
/** Một tin vừa tới có nhắc đích danh mình hay nhắc cả nhóm không */
export const nhacToi = m => !m.self && !m.del && S.c.type === 1 && !laBao(m) && !!m.text && [`@${acc(S.c.acc).who}`, '@All'].some(k => k.length > 1 && m.text.includes(k));
const oTin = r => $(`#cuon .ms [data-r~="${r}"]`);
/** Viên "@" đầu khung chat: số tin nhắc tên mình mà chưa nhìn thấy. Cuộn tới tin nào thì tin đó hết tính. */
export const veNhac = () => {
  const b = $('.nhacm'), e = C(); if (!b || !e) return; const k = e.getBoundingClientRect(); if (S.nhac?.length && !document.hidden) S.nhac = S.nhac.filter(r => { const t = oTin(r)?.getBoundingClientRect(); return !t || t.bottom < k.top + 8 || t.top > k.bottom - 8; });
  const n = S.nhac?.length || 0; b.hidden = !n; if (b.dataset.t !== String(n)) { b.dataset.t = n; b.innerHTML = n ? `${ic('acong')}<span>${n > 1 ? `${so(n)} tin nhắc tên bạn` : 'Có tin nhắc tên bạn'}</span>` : ''; b.title = 'Tới tin nhắc tên bạn'; }
};

document.addEventListener('visibilitychange', () => veNhac());

/* ---------- thả cảm xúc một chạm ---------- */
const THA = { '/-strong': '👍', '/-heart': '❤️', ':>': '😆', ':o': '😮', ':-((': '😭', ':-h': '😡' };
/** Cảm xúc của nút một chạm: cái vừa dùng lần trước, chưa dùng lần nào thì trái tim như Zalo */
export const cxNhanh = () => { const k = localStorage['mm.cx']; return THA[k] ? k : '/-heart'; }, nhoCx = k => { if (THA[k]) localStorage['mm.cx'] = k; };
export const nutCx = (k = 'ib') => { const i = THA[cxNhanh()]; return `<button type="button" class="${k}" data-a="thacx" aria-label="Thả ${i}. Rê chuột vào để chọn cảm xúc khác"><span class="cxi">${i}</span></button>`; };
/** Mình đã thả rồi thì bấm nữa là để đổi hay gỡ, nên mở dãy cảm xúc */
export const chamCx = (m, e) => { if (m.cx?.some(c => c.me)) return bang(hangCx(m), ...canh(e)); return api('cx', { r: m.r, icon: cxNhanh() }); };
// Rê chuột vào nút đó một lúc thì ra cả dãy, rời đi thì dãy tự đóng
let hRe = 0, hDong = 0, tuRe = null;
document.addEventListener('pointerover', e => {
  if (e.pointerType !== 'mouse') return; const b = e.target.closest?.('.tb [data-a=thacx]'), M = $('#menu');
  if (b) { clearTimeout(hDong); if (tuRe === b && moMenu()) return; clearTimeout(hRe); hRe = setTimeout(() => { if (!b.isConnected || !b.matches(':hover') || moMenu()) return; const m = tinCo(b.closest('.t')?.dataset.r.split(' ').findLast(r => tinCo(r)?.g)), h = m && hangCx(m); if (!h) return; const r = b.getBoundingClientRect(); bang(h, r.left - 90, r.top, 'cxr', true); tuRe = b; }, 350); return; }
  clearTimeout(hRe); if (!tuRe) return; if (M.contains(e.target)) return clearTimeout(hDong); clearTimeout(hDong); hDong = setTimeout(() => { if (tuRe && moMenu() && M.className === 'cxr') anMenu(); tuRe = null; }, 260);
});

/* ---------- ghim: thay một mục khi đã đủ ---------- */
/** Zalo chỉ giữ được vài mục ghim. Máy chủ báo 409 là đã đủ số, lúc đó mới hỏi thay mục nào. Lỗi khác thì chỉ báo lỗi. */
export const ghimDu = (r, e) => { const L = dsGhim(); if (e.st !== 409 || !L.length) throw e; dlg('Thay một mục đang ghim?', `<p>${esc(e.message)}</p><p class="sm dim">Zalo giới hạn số mục được ghim trong một cuộc trò chuyện. Chọn mục cần bỏ để ghim tin mới vào.</p><ul class="lines ghthay">${L.map(x => `<li class="moi"><span class="grow"><span class="sm dim">${esc(x.t === 2 ? x.ai || 'Tin nhắn' : x.loai)}</span><span class="mot">${esc(x.chu)}</span></span><button type="button" class="b" data-a="ghimthay" data-v="${Number(r)} ${esc(x.id)}">Thay</button></li>`).join('')}</ul><div class="row"><button type="button" class="b" data-a="dong">Thôi</button></div>`); };

/* ---------- thanh chọn nhiều tin ---------- */
const chon = () => [...CN.values()].filter(Boolean).sort((a, b) => a.ts - b.ts || a.r - b.r), maTin = L => L.map(m => m.r).join(' '), tinHay = (L, n = L.length) => `${n} ${L.every(m => m.kind === 'photo') ? 'ảnh' : 'tin'}`;
/** Tin nào thì xoá ở phía mình, thu hồi, xoá với cả nhóm được */
export const xoaDuoc = m => !!m?.g && !m.del && !S.c.ms && !S.c.wx && !(S.c.tg && S.c.type === 1 && /:-100\d+$/.test(S.c.id)) && S.c.type !== 2 && duocLam(), rutDuoc = m => !!m?.g && m.self && !m.del && S.c.type !== 2 && duocLam(), xoaNhomDuoc = m => S.c.qr && S.c.type === 1 && S.vai > 0 && !!m?.g && !m.self && !m.del && duocLam();
const thieu = (L, X, viec) => { if (X.length < L.length) toast(`${tinHay(L, L.length - X.length)} không ${viec} được nên app bỏ qua: tin quá cũ thiếu mã của ${S.c.qr ? 'Zalo' : 'bên gửi'}, đã thu hồi, hoặc không phải tin của bạn.`, null, 9000); };

/** Mục ghim nào đưa lên đầu được: tin có trong app, mình đủ quyền ghim, và chưa ở đầu. Zalo không có lệnh sắp thứ tự nên app bỏ ghim rồi ghim lại. */
export const ghimLenDau = i => { const m = dsGhim()[Number(i)]; return Number(i) > 0 && m?.t === 2 && m.r && S.c.qr && duocLam() ? m.id : ''; };
export const AKT = {
  sdt: (x, e) => menu(mucSdt(x), ...canh(e), `<p class="mnt">${esc(e.textContent)}</p>`),
  mailtoi: (x, e) => { const u = e.getAttribute('href'); return !BONG && ST.accs.some(a => a.kind === 'mail' && a.src) ? soanMoi(dcMail(u)) : ngoai(u); },
  zlink: (x, e) => { const u = e.getAttribute('href'), z = linkZalo(u); if (z?.so) return xemSo(z.so); const a = nickTim(); if (!z || !a || !ST.set.gui) return ngoai(u); vaoNhom(a); $('[name=link]', D).value = z.nhom; $('form', D).requestSubmit(); },
  quendong: x => { localStorage['mm.quen'] = JSON.stringify([...dong().filter(i => i !== x), x].slice(-300)); veQuen(); },
  quenmenu: (x, e) => { const id = S.conv; menu([['xemng', 'nguoi', 'Xem thông tin', x], '-', [() => dlg(`Chặn ${esc(S.c.name)}?`, `<p>Người này không nhắn tin và gọi cho bạn trên Zalo được nữa. Bỏ chặn ngay ở đầu khung chat này.</p><div class="row wrap"><button class="b p do" data-a="quenchan" data-v="${esc(x)}">Chặn</button><button class="b" data-a="dong">Thôi</button></div>`), 'chan', 'Chặn người này', '', 'do'], ['htbao', 'co', 'Báo xấu', id, 'do']], ...canh(e)); },
  quenchan: x => doiQuan(x, 'chan', 'Đã chặn.'), quenbo: x => doiQuan(x, 'bochan', 'Đã bỏ chặn.'), quennhan: x => doiQuan(x, 'nhan', 'Đã thành bạn bè.'), quentuchoi: x => doiQuan(x, 'tuchoi', 'Đã từ chối.'), quenrut: x => doiQuan(x, 'rut', 'Đã huỷ lời mời kết bạn.'),
  nhactoi: () => { const r = S.nhac?.[0]; if (!r) return; S.nhac = S.nhac.slice(1); const e = oTin(r); if (!e) return moTin(S.conv, r); S.neo = false; e.scrollIntoView({ block: 'center' }); e.classList.remove('hit'); void e.offsetWidth; e.classList.add('hit'); setTimeout(() => { if (S.nhay !== r) e.classList.remove('hit'); }, 2600); veNhac(); },
  ghimthay: async (x, e) => { const [r, id] = x.split(' '); for (const b of D.querySelectorAll('[data-a=ghimthay]')) b.disabled = true; try { await api('ghimtin/thay', { id: S.conv, m: id, r: Number(r) }); toast('Đã thay mục ghim.'); } finally { if (e.isConnected) D.close(); await napGhim(true); } },
  ghimdau: async x => { anMenu(); const m = dsGhim().find(g => g.id === x); if (!m?.r) return; await api('ghimtin/bo', { id: S.conv, m: x }); try { await api('ghimtin', { r: m.r }); toast('Đã đưa lên đầu.'); } catch (e) { toast(`Đã bỏ ghim nhưng chưa ghim lại được: ${e.message} Nhấn giữ hoặc bấm chuột phải vào tin rồi chọn Ghim lên đầu.`, null, 9000); } finally { await napGhim(true); } },
  chepvt: async x => { await chep(x); toast('Đã sao chép toạ độ.'); },
  nhomhoi: async (x, e) => { e.disabled = true; try { const id = S.conv, { khoa } = await api('nhom/hoi', { id }); toast(khoa ? 'Nhóm vẫn đang khoá gửi tin.' : 'Nhóm đã mở cho mọi người gửi tin.'); await themMoi(); } finally { e.disabled = false; } },
  cnmay: async () => { const L = chon(); await luuMay(maTin(L)); thoiChon(); },
  cnxoa: () => { const L = chon(), X = L.filter(xoaDuoc); if (!X.length) return toast('Các tin đang chọn không xoá ở phía mình được: tin quá cũ thiếu mã của Zalo, hoặc đã thu hồi.', null, 7000); thieu(L, X, 'xoá'); return H.lenh('xoaminh', maTin(X)); },
  cnrut: () => { const L = chon(), X = L.filter(rutDuoc); thieu(L, X, 'thu hồi'); return H.lenh('thuhoi', maTin(X)); }, cnxoanhom: () => { const L = chon(), X = L.filter(xoaNhomDuoc); thieu(L, X, 'xoá với cả nhóm'); return H.lenh('xoachung', maTin(X)); },
  cnkhac: (x, e) => { const L = chon(), rut = L.filter(rutDuoc), nhom = L.filter(xoaNhomDuoc), r = e.getBoundingClientRect(); menu([['cnsao', 'dau', L.some(m => !m.sao) ? 'Đánh dấu' : 'Bỏ đánh dấu'], L.some(m => m.text || m.chu) && ['cndich', 'dich', 'Dịch'], '-', rut.length && ['cnrut', 'thuhoi', `Thu hồi ${tinHay(rut)} của mình với mọi người`, '', 'do'], nhom.length && ['cnxoanhom', 'xoa', `Xoá ${tinHay(nhom)} với cả nhóm`, '', 'do']], r.right - 240, r.top, '', true); },
};
/** Nút trên thanh chọn: cất vào Cloud của tôi, xoá ở phía mình, và nút mở các việc còn lại */
export const nutChon = L => { const a = ST.set.gui && mayCua(S.c); return `${a && a.may !== S.conv ? nut('cnmay', 'may', `Lưu vào ${tenMay(a)}`) : ''}${L.some(xoaDuoc) || (S.c.qr && duocLam()) ? nut('cnxoa', 'xoa', 'Xoá ở phía tôi') : ''}${nut('cnkhac', 'cham', 'Việc khác với các tin đang chọn')}`; };
