/* Làm cho nhanh: chọn nhiều tin, ghi âm, nói thay gõ, phím tắt. Tin nhắn nhanh gõ bằng dấu / nằm ở tinnhanh.js. */
import { $, D, H, S, ST, anToast, api, chep, dlg, lam, nut, toast } from './chung.js';
import { N, anMenu, chen, duocGui, luuNhap, themGhi, xepCum } from './chat.js';
import { nguoiNhan, phut } from './guihong.js';
import { zaloDung } from './nhom.js';
import { nutChon } from './khungthem.js';
import { banKhi } from './banmoi.js';
import { chuaKhoa } from './khoaman.js';
import { dayLen } from './tailen.js';
import { xoaMau } from './tinnhanh.js';

export const xoaNhanh = () => { xoaMau(); CN.clear(); lanGhi++; dungGhi(false); };

/* ---------- chọn nhiều tin ---------- */
export const CHON_DA = 100, CN = new Map(); export const dangChon = () => !!S.chon;
/** Chọn hay bỏ chọn một hoặc nhiều tin */
export const chonTin = (L, on) => { L = [].concat(L).map(Number); on ??= !CN.has(L[0]); if (on && CN.size + L.filter(r => !CN.has(r)).length > CHON_DA) return toast(`Mỗi lần chọn tối đa ${CHON_DA} tin.`); for (const r of L) if (on) CN.set(r, S.tin.find(m => m.r === r)); else CN.delete(r); if (!CN.size) return thoiChon(); S.chon = true; veChon(); };
/** Kéo chuột qua nhiều dòng (keochon.js): từ giờ đúng những tin này là đang chọn. Quá số cho phép thì giữ các tin đứng trước, mỗi lần kéo báo một câu. */
let lucDa = 0; export const datChon = L => { if (L.length > CHON_DA) { L = L.slice(0, CHON_DA); if (Date.now() - lucDa > 4000) { lucDa = Date.now(); toast(`Mỗi lần chọn tối đa ${CHON_DA} tin.`); } } if (L.length === CN.size && L.every(r => CN.has(r))) return; const cu = new Map(CN); CN.clear(); for (const r of L) CN.set(r, cu.get(r) || S.tin.find(m => m.r === r)); if (!CN.size) return thoiChon(); S.chon = true; veChon(); };
/** Các tin đang chọn có tệp lưu về máy được, đúng thứ tự trong khung chat. Tin đã thu hồi mà khung chat còn hiện tệp thì vẫn tính. */
const COTEP = new Set(['photo', 'file', 'video', 'voice']); export const tepChon = () => xepCum([...CN.values()].filter(m => COTEP.has(m?.kind)).sort((a, b) => a.ts - b.ts || a.r - b.r));
/** Bấm vào một dòng lúc đang chọn. Cụm nhiều ảnh: chưa tấm nào được chọn thì chọn cả cụm, sau đó bấm tấm nào thì bật tắt đúng tấm đó, bấm ngoài các tấm thì bật tắt cả cụm. anh: tấm vừa bấm. */
export const chonCum = (L, anh) => { L = L.map(Number); const n = L.filter(r => CN.has(r)).length; return anh && n && L.length > 1 ? chonTin(anh) : chonTin(L, n < L.length); };
export const thoiChon = () => { CN.clear(); if (!S.chon) return; S.chon = false; veChon(); };
const veChon = () => { document.querySelectorAll('#cuon .t[data-r]').forEach(e => e.classList.toggle('duoc', e.dataset.r.split(' ').some(r => CN.has(Number(r))))); document.querySelectorAll('#cuon .pics:not(.n1)>[data-v]').forEach(e => e.classList.toggle('dc', CN.has(Number(e.dataset.v)))); $('#detail')?.classList.toggle('dangchon', !!S.chon); let b = $('#thanhchon'); if (!S.chon) return b?.remove(); if (!b) { b = document.createElement('div'); b.id = 'thanhchon'; $('#detail').append(b); } b.style.minHeight = `${Math.max(64, $('#detail .soan')?.offsetHeight || 0)}px`; /* che trọn ô soạn, không hở hàng nút của nó */ const L = [...CN.values()], T = tepChon(); b.innerHTML = `${nut('thoichon', 'x', 'Thôi chọn')}<b class="grow">${CN.size} ${L.every(m => m?.kind === 'photo') ? 'ảnh' : 'tin'}</b>${T.length ? nut('cntai', 'tai', `Tải ${T.length > 1 ? `${T.length} ${T.every(m => m.kind === 'photo') ? 'ảnh' : 'tệp'} ` : ''}về máy`) : ''}${L.some(m => m?.text) ? nut('cnchep', 'chep', 'Sao chép chữ') : ''}${zaloDung() && ST.set.gui ? nut('cnchuyen', 'chuyen', 'Chuyển tiếp') : ''}${nutChon(L.filter(Boolean))}`; };
export const veLaiChon = () => { if (S.chon) veChon(); };

/* ---------- ghi âm ---------- */
/** Đang ghi: { r: máy ghi, st: micro, L: các khúc, tu: lúc bắt đầu, conv: cuộc của nó, ai: tên người nhận, gui: bấm Gửi rồi }. Rời cuộc đó là tắt micro ngay, đoạn đã ghi nằm lại trong cuộc chờ bấm Gửi. */
let GA = null, lanGhi = 0, xinMic = ''; const TOI_GHI = 300; export const dangGhi = () => !!GA; for (const f of [banKhi, chuaKhoa]) f(dangGhi);
/** Thanh ghi âm vừa cất đi: bấm đúp Gửi trên thanh đó thì cú thứ hai rơi vào nút 👍 hay nút Gửi của ô soạn nằm ngay dưới */
let lucCat = 0; export const vuaGhi = () => Date.now() - lucCat < 700;
const ghiAm = async () => {
  if (GA || xinMic) return; if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) throw new Error('Trình duyệt này không ghi âm được.'); const kieu = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'].find(k => MediaRecorder.isTypeSupported(k)); if (!kieu) throw new Error('Trình duyệt này không ghi âm được.');
  const conv = S.conv, ai = nguoiNhan(conv), lan = ++lanGhi; xinMic = conv; let st; try { st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); } catch (e) { throw new Error(e.name === 'NotAllowedError' ? 'Trình duyệt đang chặn micro. Bấm biểu tượng bên trái thanh địa chỉ để cho phép.' : 'Không thấy micro nào trên máy này.'); } finally { xinMic = ''; }
  if (lan !== lanGhi || S.conv !== conv) return st.getTracks().forEach(t => t.stop()); // hỏi quyền micro lâu quá, đã sang chỗ khác rồi thì thôi
  const r = new MediaRecorder(st, { mimeType: kieu, audioBitsPerSecond: 48000 }), g = GA = { r, st, L: [], tu: Date.now(), conv, ai, kieu, gui: null, ms: !!S.c.ms }; r.ondataavailable = e => e.data.size && g.L.push(e.data); r.onstop = () => xongGhi(g); r.start(500); veGhi(); g.t = setInterval(() => { const s = (Date.now() - g.tu) / 1000, e = $('#ghiam b'); if (e) e.textContent = phut(s); if (s >= TOI_GHI) { if (S.c?.ms) return dungGhi('chu'); toast('Đã đủ 5 phút nên dừng ghi. Nghe lại rồi bấm Gửi.', null, 9000); dungGhi(null); } }, 250);
};
/** Vẽ thanh đang ghi lên ô soạn, chỉ ở đúng cuộc đang ghi */
export const veGhi = () => { const f = $('.soan'), co = $('#ghiam'); if (!GA || S.conv !== GA.conv || !f) return co?.remove(); if (co) return; const e = document.createElement('div'); e.id = 'ghiam'; f.append(e); e.innerHTML = `<span class="do1" aria-hidden="true"></span><b>${phut((Date.now() - GA.tu) / 1000)}</b><span class="grow sm dim mot">${S.c.ms ? 'Đang nghe, nói đi' : 'Đang ghi âm, tối đa 5 phút'}</span>${nut('ghibo', 'xoa', 'Bỏ')}${S.c.ms ? '' : nut('ghidung', 'dung', 'Dừng, nghe lại trước khi gửi')}${ST.soi?.coTieng ? `<button type="button" class="b${S.c.ms ? ' p' : ''}" data-a="ghichu" title="Đổi lời vừa nói thành chữ trong ô soạn, sửa được trước khi gửi">Thành chữ</button>` : ''}${S.c.ms ? '' : '<button type="button" class="b p" data-a="ghigui">Gửi</button>'}`; };
/** gui: true là gửi, false là bỏ, null là giữ lại chờ bấm Gửi, 'chu' là đổi thành chữ trong ô soạn */
const dungGhi = gui => { const g = GA; if (!g || g.dung) return; g.dung = true; g.gui = gui; g.giay = (Date.now() - g.tu) / 1000; clearInterval(g.t); if (g.r.state === 'inactive') return xongGhi(g); g.r.stop(); g.st.getTracks().forEach(t => t.stop()); };
/** Máy ghi đã dừng, kể cả khi tự dừng vì rút micro hay điện thoại lấy lại micro */
const xongGhi = g => {
  if (GA !== g) return; clearInterval(g.t); g.st.getTracks().forEach(t => t.stop()); GA = null; lucCat = Date.now(); veGhi(); const giay = g.giay ?? (Date.now() - g.tu) / 1000; if (g.gui === false) return; if (giay < 1 || !g.L.length) return g.gui && toast('Ghi âm ngắn quá, giữ ít nhất 1 giây.');
  const b = new Blob(g.L, { type: g.kieu }), ten = `ghiam.${/mp4/.test(g.kieu) ? 'm4a' : /ogg/.test(g.kieu) ? 'ogg' : 'webm'}`, giu = gui => themGhi(g.conv, b, ten, Math.round(giay), g.ai, gui);
  if (g.gui === 'chu' || (g.gui === null && g.ms)) return lam(thanhChu)(g, b, ten, giu); giu(g.gui);
};
/** Nói thay gõ: gửi đoạn vừa ghi cho máy chủ nghe, chữ về thì chèn vào ô soạn. Không nghe ra thì đoạn ghi còn nguyên, không phải nói lại. */
const thanhChu = async (g, b, ten, giu) => {
  toast('Đang nghe để chép ra chữ', null, 180_000); let chu = '', loi = ''; try { const t = await dayLen(new File([b], ten, { type: g.kieu }), { name: ten }); chu = (await api('soangiong', { tep: t.id })).chu; } catch (e) { loi = e.message; } anToast();
  if (!chu) { const m = loi || 'Không nghe ra lời nào trong đoạn vừa ghi.'; if (g.ms) return toast(m, null, 12_000, ['Thử lại', () => lam(thanhChu)(g, b, ten, giu)]); giu(null); return toast(`${m} Đoạn ghi âm còn nằm trong khung chat, bấm Gửi để gửi dạng tiếng.`, null, 9000); }
  if (S.conv === g.conv && $('#draft') && duocGui()) { const x = $('#draft'); x.focus({ preventScroll: true }); chen(`${/(^|\s)$/.test(x.value.slice(0, x.selectionStart)) ? '' : ' '}${chu}`); return toast('Đã chép lời nói thành chữ, xem lại rồi gửi.'); } const n = N(g.conv); n.chu = `${n.chu}${n.chu && !/\s$/.test(n.chu) ? ' ' : ''}${chu}`; luuNhap(g.conv); toast('Đã chép lời nói thành chữ vào ô soạn của cuộc đó.', null, 7000);
};
/** Rời cuộc đang mở: tắt micro, giữ đoạn đã ghi. o: cuộc vừa mở xong, đã bấm ghi cho chính nó trong lúc tin còn đang tải thì ghi tiếp. */
export const catGhi = o => { if (o && (GA?.conv || xinMic) === o) return; lanGhi++; dungGhi(null); };

export const ANK = {
  phimtat: () => phimTat(),
  chontin: x => { anMenu(); chonTin(x.split(' '), true); }, thoichon: () => thoiChon(), ghiam: () => ghiAm(), ghibo: () => dungGhi(false), ghigui: () => dungGhi(true), ghidung: () => dungGhi(null), ghichu: () => dungGhi('chu'),
  cnchep: async () => { const l = [...CN.values()].sort((a, b) => a.ts - b.ts), n = new Set(l.map(m => m.self ? 'Bạn' : m.who)).size; await chep(l.filter(m => m.text).map(m => (n > 1 ? `${m.self ? 'Bạn' : m.who || S.c.name}: ${m.text}` : m.text)).join('\n')); toast('Đã sao chép.'); thoiChon(); },
  cnsao: async () => { const r = [...CN.keys()], on = [...CN.values()].some(m => !m.sao); await api('sao', { r, on }); toast(on ? `Đã đánh dấu ${r.length} tin, xem lại ở mục Việc.` : 'Đã bỏ đánh dấu.'); thoiChon(); },
};

/* ---------- phím tắt ---------- */
const PHIM = [['Ở mọi nơi', [['Alt ↓', 'Cuộc trò chuyện kế tiếp'], ['Alt ↑', 'Cuộc trò chuyện phía trên'], ['Alt 1', 'Hộp thư'], ['Alt 2', 'Bạn bè'], ['Alt 3', 'Nhóm'], ['Ctrl Shift F', 'Tìm trong mọi cuộc trò chuyện'], ['Esc', 'Đóng bảng, menu, thôi chọn']]], ['Trong cuộc trò chuyện', [['Giữ chuột kéo', 'Chọn nhiều tin, bắt đầu từ khoảng trống'], ['Ctrl F', 'Tìm trong cuộc trò chuyện'], ['Enter', 'Gửi'], ['Shift Enter', 'Xuống dòng'], ['Alt T', 'Đổi tin đang soạn sang tiếng của bên kia, ở cuộc đang tự dịch'], ['↑', 'Sửa tin vừa gửi (Telegram), khi ô gõ đang trống'], ['Ctrl O', 'Chọn ảnh, video để gửi'], ['Ctrl Shift O', 'Chọn tệp để gửi, ảnh giữ nguyên bản'], ['Ctrl V', 'Dán ảnh, tệp, bảng Excel vào để gửi'], ['Ctrl Shift V', 'Dán bảng thành chữ, khỏi hỏi'], ['Ctrl B', 'Đậm'], ['Ctrl I', 'Nghiêng'], ['Ctrl U', 'Gạch chân']]], ['Khi xem ảnh', [['← →', 'Ảnh trước, ảnh sau'], ['Ctrl C', 'Sao chép ảnh'], ['Ctrl S', 'Lưu ảnh về máy']]], ['Khi xem PDF', [['Ctrl F', 'Tìm chữ trong tệp']]]];
export const phimTat = () => dlg('Phím tắt', `<dl class="phim">${PHIM.map(([t, L]) => `<h3>${t}</h3>${L.map(([p, y]) => `<dt>${p.split(' ').map(x => `<kbd>${x}</kbd>`).join('')}</dt><dd>${y}</dd>`).join('')}`).join('')}</dl><p class="sm dim">Bấm chuột phải vào tin, ảnh, tệp, cuộc trò chuyện, việc để ra các thao tác. Trên máy Mac thì dùng phím Cmd thay cho Ctrl.</p>`);
/** Sang cuộc kế trên hoặc dưới, theo đúng thứ tự đang hiện trong danh sách */
const sangCuoc = d => { const L = [...document.querySelectorAll('#rows .it[data-v]')], i = L.findIndex(e => e.dataset.v === S.conv), e = L[i < 0 ? 0 : i + d]; if (!e) return; e.scrollIntoView({ block: 'nearest' }); e.click(); };
document.addEventListener('keydown', e => {
  if (ST && !$('#app').hidden && !D.open && !e.shiftKey && !e.isComposing) {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'f' && $('#cuon') && S.conv && document.activeElement?.id !== 'timq') { e.preventDefault(); return H.lenh('timtrong', '', document.body); }
    if (e.altKey && !e.ctrlKey && !e.metaKey && ['ArrowDown', 'ArrowUp'].includes(e.key) && $('#rows .it')) { e.preventDefault(); return sangCuoc(e.key === 'ArrowDown' ? 1 : -1); }
  }
  if (e.key === 'Escape' && S.chon && !D.open) { e.preventDefault(); thoiChon(); }
});
