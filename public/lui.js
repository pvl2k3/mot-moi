/* Lùi trang. Nút lùi của máy, vuốt cạnh, mũi tên trình duyệt đều đi qua đây.
   Mỗi lớp đang che trang (cột thông tin, khung soạn thư, bảng, ảnh, PDF, menu) giữ một bước trong lịch sử: lùi thì đóng lớp trên cùng, hết lớp mới lùi trang. Đóng bằng X thì bước đó tự rút ra.
   Mỗi bước ghi { e, lop, v, vh }. e: thứ tự bước. lop: đang ở lớp thứ mấy, 0 là trang. v, vh: bước và tên của trang danh sách mà cuộc này được mở ra từ đó, để nút < về đúng chỗ. */
import { $, H, hash, toast } from './chung.js';

/** Trang đang chạy trong khung nhỏ của bong bóng chat trên Android, xem vo.js */
export const BONG = window.MotMoi?.bong;
/** Trong khung bong bóng mà bấm việc phải làm ở trang khác (hỏi trợ lý, soạn thư): để lại lời dặn rồi mở màn hình chính, trang chính đọc và làm tiếp. Hai trang chung một kho localStorage. */
export const sangChinh = (a, v, u) => { localStorage['mm.sang'] = JSON.stringify({ a, v, luc: Date.now() }); BONG.ra(u); };
export const nhanSang = lam => { const x = localStorage['mm.sang']; if (!x) return; delete localStorage['mm.sang']; const s = JSON.parse(x); if (Date.now() - s.luc < 60_000 && ['hoisang', 'hoive', 'hoichu', 'thumoi', 'thunhap', 'nhachen'].includes(s.a)) lam(s.a, s.v); };

let LOP = [], VT = null, ban = false, dang = 0, hen = 0, moi = false, lai = null; const NHO = new Map(), sang = () => dispatchEvent(new Event('hashchange'));
/** l: các lớp từ dưới lên, mỗi lớp là [đang mở mấy tầng, đóng tầng trên cùng] */
export const datLop = l => { LOP = l; khop(); };
const tong = () => LOP.reduce((a, [n]) => a + n(), 0), dongTren = () => LOP.findLast(([n]) => n())?.[1]();
const trang = () => { const h = decodeURIComponent(location.hash.slice(1)); return h || 'homnay'; }, cuoc = h => /^tin-([^~]+)/.exec(h)?.[1], muc = h => h.startsWith('caidat-');
/** Bước mới đi tới trang h thì trang danh sách đứng ngay trước nó là trang nào. Một mục của Cài đặt cũng vậy, danh sách của nó là #caidat. */
const truoc = h => (muc(h) ? (muc(VT.h) ? { v: VT.v, vh: VT.vh } : { v: VT.e - VT.lop, vh: VT.h }) : !cuoc(h) ? {} : !cuoc(VT.h) ? { v: VT.e - VT.lop, vh: VT.h } : cuoc(h) === cuoc(VT.h) ? { v: VT.v, vh: VT.vh } : {}), dat = (s, u) => { history.replaceState(s, '', u); NHO.delete(s.e); VT = { ...s, h: trang() }; };

/* ---------- chỗ đang cuộn của mỗi trang ---------- */
const CUON = ['#main', '#list', '.dbc', '#khor .skc', '#talk', '#cdn', '#cdp']; let THEM = { lay: () => ({}), dat: () => {} };
/** Trang có gì khác cần nhớ ngoài chỗ cuộn (bộ lọc của Kho) thì khai ở đây */
export const datNho = o => { THEM = o; };
/** Giữ một dòng của danh sách đứng yên khi các dòng khác đổi chỗ. Ghi lại các dòng đang thấy, vẽ xong thì lấy dòng đầu tiên còn đứng cạnh dòng kế của nó làm mốc: dòng vừa nhảy lên đầu không làm mốc được. Đang ở đầu danh sách thì để như cũ. */
const khoaD = e => `${e.dataset.v} ${e.dataset.r || ''}`; // một cuộc có thể có nhiều dòng (kết quả tìm, lọc nhắc tên), nên kèm mã tin
export const doNeo = l => { if (!l.clientHeight || l.scrollTop < 4) return null; const r = l.getBoundingClientRect(), o = []; for (const e of l.querySelectorAll('#rows .it')) { const b = e.getBoundingClientRect(); if (b.top >= r.bottom) break; if (b.bottom > r.top + (l.firstElementChild?.offsetHeight || 0)) o.push([khoaD(e), b.top - r.top]); } return o.length ? o : null; };
export const datNeo = (l, o) => { const t = l.getBoundingClientRect().top, M = new Map([...l.querySelectorAll('#rows .it')].map(e => [khoaD(e), e])), L = o.map(([v, y]) => [M.get(v), y]).filter(x => x[0]).map(([e, y]) => [e.getBoundingClientRect().top - t, y]); const x = L.find(([m, c], i) => L[i + 1] && Math.abs(L[i + 1][0] - m - L[i + 1][1] + c) < 3) || L[0]; if (!x) return true; const d = Math.round(x[0] - x[1]); if (d) l.scrollTop += d; return !d; };
const luu = () => { const k = VT.e - VT.lop, cu = NHO.get(k)?.cuon || {}, cuon = {}; for (const c of CUON) { const e = $(c); if (e?.clientHeight) cuon[c] = e.scrollTop; else if (c in cu) cuon[c] = cu[c]; } const l = $('#list'); NHO.set(k, { ...NHO.get(k), ...THEM.lay(VT.h), cuon, ...(l?.clientHeight ? { neo: doNeo(l) } : {}) }); };
/** Vẽ trang vừa tới. Tới bằng cách lùi thì đưa về đúng chỗ đang đứng lúc rời đi, bấm mở trang thì như mới. Trang nạp dần nên thử lại một lúc, chạm vào trang là thôi. */
export const veTrang = async ve => {
  const g = lai, h = hash(), ds = $('#list')?.clientHeight && $('#inbox'); /* màn rộng thì danh sách vẫn hiện suốt, không đụng tới */ lai = null; if (g) THEM.dat(g); const p = ve(); if (!g) return; let thoi = false; const L = ['wheel', 'touchstart', 'pointerdown', 'keydown'], o = { capture: true, passive: true }, bo = () => { thoi = true; }; for (const k of L) addEventListener(k, bo, o);
  const cho = Object.entries(g.cuon).filter(([c, y]) => y > 0 && !(ds && c === '#list' && ds === $('#inbox'))), duoc = () => { let du = true; for (const [c, y] of cho) { const e = $(c); if (e?.clientHeight && c === '#list' && g.neo && e.querySelector('#rows .it')) { if (e.scrollTop < 4) e.scrollTop = y; if (!datNeo(e, g.neo)) du = false; continue; } if (e && Math.abs(e.scrollTop - y) > 1) e.scrollTop = y; if (!e || Math.abs(e.scrollTop - y) > 1) du = false; } return du; };
  await p; for (let t = Date.now(), yen = 0; cho.length && !thoi && hash() === h && Date.now() - t < 4000 && yen < 6;) { yen = duoc() ? yen + 1 : 0; await new Promise(r => setTimeout(r, 40)); } for (const k of L) removeEventListener(k, bo, o);
};
export const xoaNho = () => NHO.clear();

/* ---------- bước trong lịch sử ---------- */
/** Số bước phải bằng số lớp đang mở. Mở thì thêm ngay, đóng thì đợi một chút vì bảng này hay nhường chỗ cho bảng khác. */
export const khop = H.khop = () => {
  if (ban || dang || !VT) return; clearTimeout(hen); const n = tong(); if (n < VT.lop) { hen = setTimeout(() => { const n = tong(); if (n < VT.lop && !ban && !dang) rut(n - VT.lop); else khop(); }, 80); return; }
  them(n);
};
const them = (n = tong()) => { try { while (VT.lop < n) { const { h, ...s } = VT; s.e++; s.lop++; history.pushState(s, ''); VT = { ...s, h }; } } catch { /* trình duyệt chặn vì thêm quá dày: lùi sẽ về trang như trước, không hỏng gì */ } };
/** Tự lùi n bước. Trong lúc đợi mà có lệnh mở trang khác thì để dành, xem di() */
const rut = n => { dang = setTimeout(() => { dang = 0; toi(); xong(); }, 1200); history.go(n); };
const xong = () => { const c = H.hashCho; if (c === undefined) return khop(); H.hashCho = undefined; di(c, H.thayCho); };
const dong = async n => { ban = true; try { while (n-- > 0) { const cu = tong(); if (!cu) break; const p = dongTren(); if (tong() >= cu) them(); /* khung soạn thư đợi lưu xong mới đóng: trả lại bước ngay, mạng chậm mà sốt ruột lùi thêm thì không tuột khỏi app, mất thư */ await p; if (tong() >= cu) break; } } catch (e) { toast(e.message); } finally { ban = false; khop(); } };
/** Vừa sang bước khác. Trả về hướng: lùi, tới, hay trang mới */
const toi = () => {
  const s = history.state, cu = VT; if (s?.e === undefined) { luu(); dat({ e: cu.e + 1, lop: 0, ...(moi ? truoc(trang()) : {}) }); moi = false; lai = null; return ''; }
  moi = false; if (s.e === cu.e) { VT = { ...s, h: trang() }; return ''; } if (s.e - s.lop !== cu.e - cu.lop) { luu(); lai = NHO.get(s.e - s.lop) || null; } VT = { ...s, h: trang() }; return s.e < cu.e ? 'lui' : 'toi';
};
addEventListener('popstate', () => { const huong = toi(); if (dang) { clearTimeout(dang); dang = 0; return xong(); } const n = tong(); if (huong === 'lui' && n > VT.lop) { if (ban) them(n); else dong(n - VT.lop); } else if (huong) khop(); });
addEventListener('hashchange', () => { if (history.state?.e === undefined) toi(); });
/** Sang trang h. thay: đứng vào chỗ của trang đang mở, không thêm bước. Còn bước của lớp vừa đóng thì trang mới dùng luôn bước đó. */
export const di = (h, thay) => {
  luu(); VT.h = trang(); if (dang) { H.hashCho = h; H.thayCho = thay; return; } const u = `#${encodeURIComponent(h)}`; clearTimeout(hen);
  if (thay && VT.lop) { H.hashCho = h; H.thayCho = thay; return rut(-VT.lop); }
  if (thay || VT.lop) { dat(thay ? { e: VT.e, lop: 0 } : { e: VT.e, lop: 0, ...truoc(h) }, u); lai = null; setTimeout(sang); return; }
  moi = true; location.hash = u;
};
/** Rời cuộc đang mở: lùi thật về trang danh sách đã mở ra nó. Vào thẳng từ thông báo hay từ link thì thay bằng Hộp thư, không bao giờ lùi ra khỏi app. ve: chỉ lùi khi đó đúng là trang này. */
export const roiCuoc = ve => { if (BONG) return BONG.dong(cuoc(trang()) || ''); if (!cuoc(trang()) || dang) return H.go('hopthu'); if (VT.v !== undefined && (!ve || VT.vh === ve)) { luu(); clearTimeout(hen); rut(VT.v - VT.e); } else di('hopthu', true); };
/** Từ một mục của Cài đặt về danh sách mục */
export const roiMuc = () => { if (dang) return H.go('caidat'); if (VT.v !== undefined && VT.vh === 'caidat') { luu(); clearTimeout(hen); rut(VT.v - VT.e); } else di('caidat', true); };

/* Mở trang: còn đứng ở bước của một lớp (tải lại lúc đang xem ảnh) thì về bước của trang, không để lại bước chết */
history.scrollRestoration = 'manual'; // tự lo chỗ cuộn, kẻo trình duyệt kéo màn hình đi lúc bàn phím điện thoại đang mở
if (history.state?.e === undefined) history.replaceState({ e: 0, lop: 0 }, ''); VT = { ...history.state, h: trang() };
if (VT.lop) { const v = () => setTimeout(() => rut(-VT.lop)); if (document.readyState === 'complete') v(); else addEventListener('load', v, { once: true }); }
/* Nút lùi của máy lúc đang ở khung bong bóng: còn lớp nào mở thì đóng lớp đó, hết thì app tự thu khung lại */
if (BONG) window.MotMoi.lui = () => (dang || ban ? 1 : tong() ? (history.back(), 1) : 0);
