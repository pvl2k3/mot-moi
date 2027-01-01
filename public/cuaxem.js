/* Cửa sổ rời để xem ảnh, video, PDF trong app Một mối trên máy tính (từ bản 1.0.10), như Zalo: kéo qua chỗ khác, qua màn hình khác, kéo to nhỏ, ghim nằm trên, trong lúc vẫn nhắn tiếp ở cửa sổ chính.
   Cùng một trang chạy hai vai:
     RA   trang chính. Bấm xem ảnh thì giao cho cửa sổ rời thay vì mở khung đè lên trang.
     XEM  trang nằm trong cửa sổ rời (/?xem=1). Không có hộp thư, không nghe máy chủ báo, chỉ vẽ khung xem kín cửa sổ. Việc nào cần cửa sổ chính (trả lời, mở cuộc trò chuyện, thu hồi) thì gửi về đó.
   Trình duyệt, điện thoại, app bản cũ không có MotMoiPC.anh: cả hai đều tắt, khung xem nằm trong trang như trước.
   Hai trang nói với nhau qua app (A) và qua BroadcastChannel (K: xin thêm ảnh ở hai đầu danh sách, báo có tin mới). */
import { $, D, DD, H, KHUNG, S, doDang, ic, lam, moTin, napST, nhun, toast } from './chung.js';
import { AX, coThem, xemAnh } from './anh.js';
import { AP, xemPdf } from './xem.js';
import { ATV } from './taive.js';
import { ACT, boChuyen } from './chuyen.js';
import { layTin, tinCo } from './chat.js';
import { anMenu } from './chuot.js';
import { boKhoa, dangKhoa } from './khoaman.js';
import { soanTep } from './thu.js';

const A = window.MotMoiPC?.anh, K = A && window.BroadcastChannel ? new BroadcastChannel('mm.xem') : null, goc = document.documentElement;
export const XEM = !!A && /[?&]xem=1\b/.test(location.search), RA = !!A && !XEM;
const sach = o => JSON.parse(JSON.stringify(o ?? null));

/* ---------- trang chính ---------- */
/** CHO: cửa sổ nào đang nhờ mở cái gì, để mở hỏng thì mở lại trong trang. THEM: chỗ lấy thêm ảnh của danh sách đang xem. KIN: cửa sổ nào đang mở đồ của trò chuyện ẩn, ghi lại để trang tải lại vẫn còn nhớ mà cất. */
const CHO = new Map(), NK = 'mm.xemkin', KIN = new Set(RA ? JSON.parse(sessionStorage[NK] || '[]') : []), ghiKin = () => { sessionStorage[NK] = JSON.stringify([...KIN]); }; let THEM = null, soThem = 0, hongLuc = -1e9;
/** Bấm vào là mở được ở cửa sổ rời */
export const coCuaRoi = () => RA && performance.now() - hongLuc >= 3e5;
/** Giao cho cửa sổ rời. tai: cách mở ngay trong trang, dùng khi cửa sổ rời không mở được. Trả false thì trang tự mở. */
const giao = (khoa, d, tai) => {
  if (!coCuaRoi()) return false; CHO.set(khoa, tai); if (S.c?.kin || S.tab === 'kin') KIN.add(khoa); else KIN.delete(khoa); ghiKin();
  const hong = () => { if (CHO.get(khoa) !== tai) return; CHO.delete(khoa); hongLuc = performance.now(); tai(); };
  A.mo(khoa, sach({ ...d, conv: S.conv, c: S.c && { ...S.c, kin: undefined }, vai: S.vai, conMoi: S.conMoi })).then(r => { if (r?.nhieu) { CHO.delete(khoa); toast(`Đang mở ${r.nhieu} tệp PDF, đóng bớt một cửa sổ rồi mở tiếp.`, null, 7000); } else if (!r?.ok) hong(); }, hong); return true;
};
export const giaoAnh = (r, ds, viec, them, tai) => { if (!RA) return false; const n = ++soThem; THEM = them && (them.trai || them.phai) ? { n, them } : null; return giao('anh', { kieu: 'anh', r: String(r), ds, viec, them: them && { n, trai: !!them.trai, phai: !!them.phai } }, tai); };
export const giaoPdf = (r, i, j, trang, tim, tai) => giao(`pdf:${r}/${i}`, { kieu: 'pdf', r: String(r), i: String(i), j, trang, tim }, tai);
/** Khoá app, đăng xuất, đóng mục ẩn thì ảnh đang mở ở ngoài cũng phải cất theo */
export const dongXem = chiKin => { if (!RA) return; const K = [...KIN]; KIN.clear(); ghiKin(); if (!chiKin) return A.dong(); for (const k of K) A.dong(k); };
/** Máy chủ vừa báo tin mới: cuộc đang xem ảnh có thể vừa có thêm ảnh ở cuối */
export const baoTinMoi = convs => { if (RA && convs?.length) K?.postMessage({ moi: convs }); };
/** Việc cửa sổ rời nhờ làm hộ. App đã đưa cửa sổ này lên trước rồi. */
const lamHo = lam(async ({ a, v, r }) => {
  if (dangKhoa()) return; const dangDo = D.open && doDang(); if (dangDo && a === 'soantep') { /* thư này chỉ còn ở đây, cửa sổ rời đã đóng rồi: đợi bảng kia xong rồi mở, đừng bỏ */ const mo = () => setTimeout(() => (D.open ? D.addEventListener('close', mo, { once: true }) : lam(soanTep)(JSON.parse(v)))); D.addEventListener('close', mo, { once: true }); return toast('Thư vừa soạn sẽ mở ra ngay khi đóng bảng này.', null, 8000); }
  if (dangDo) return toast('Cửa sổ này còn bảng chưa làm xong. Xong hoặc đóng bảng đó rồi bấm lại bên cửa sổ xem.', null, 8000);
  if (a === 'soantep') { if (D.open) D.close(); return soanTep(JSON.parse(v)); } if (a === 'xemtin') { const { c } = await layTin(v); if (D.open) D.close(); S.xem = false; return moTin(c.id, v); } if (a === 'xemgo') { if (D.open) D.close(); S.xem = false; return H.go(v); }
  const m = /^\d+/.exec(v)?.[0]; if (m && a !== 'mo' && !tinCo(m)) await layTin(m); const e = document.createElement('span'); if (r) e.dataset.r = r; return H.lenh(a, v, e);
});
if (RA) {
  if (KIN.size) dongXem(true); /* trang vừa tải lại thì mục ẩn đã đóng, ảnh của mục ẩn cũng cất theo */
  A.nghe(d => { if (d?.lenh) return lamHo(d.lenh); const tai = d?.hong && CHO.get(d.hong.khoa); if (tai) { CHO.delete(d.hong.khoa); hongLuc = performance.now(); tai(); } });
  if (K) K.onmessage = async ({ data: d }) => { if (d?.cham) return H.cham?.(); if (!d?.xin) return; let ds = [], loi = ''; try { if (THEM?.n === d.n) ds = sach(await THEM.them[d.dau ? 'trai' : 'phai']() || []); } catch (e) { loi = e.message; } K.postMessage({ tra: d.xin, ds, loi }); };
  /* Dựng sẵn cửa sổ lúc rảnh và lúc con trỏ vừa rê tới một tấm ảnh, để bấm là hiện ngay. App tự dọn khi lâu không dùng. */
  let lucSan = -1e9; const san = () => { if (performance.now() - lucSan < 60_000 || dangKhoa() || $('#app').hidden) return; lucSan = performance.now(); A.san(); };
  addEventListener('load', () => setTimeout(() => { if (!document.hidden) san(); }, 6000)); document.addEventListener('pointerover', e => { if (e.target.closest?.('[data-a=pic],[data-a=phatv],[data-a=suuanh],[data-a=tep],[data-a=suutep],[data-a=xemdd],[data-a=hkxem],[data-a=hkanhtin]')) san(); }, { passive: true });
  addEventListener('khoaman', () => { if (dangKhoa()) dongXem(); });
}

/* ---------- trang trong cửa sổ rời ---------- */
let TT = {}, lucST = 0, dangMo = false, mauCu = '';
const dong = () => A.cua('dong');
/** Xin trang chính lấy thêm ảnh ở một đầu danh sách. Trang chính đã đổi sang chỗ khác hay vừa tải lại thì coi như hết. */
const xin = (n, dau) => new Promise((ok, ko) => { const ma = `${Date.now()}-${Math.random()}`, xong = () => { clearTimeout(h); K.removeEventListener('message', f); }, f = ({ data: d }) => { if (d?.tra !== ma) return; xong(); if (d.loi) ko(new Error(d.loi)); else ok(d.ds); }, h = setTimeout(() => { xong(); ok([]); }, 15_000); K.addEventListener('message', f); K.postMessage({ xin: ma, n, dau }); });
/** Màu nền, cỡ chữ là lựa chọn của trang chính, có thể vừa đổi */
const theoMau = () => { try { const m = localStorage['mm.mau']; if (m) goc.dataset.theme = m; else delete goc.dataset.theme; const c = localStorage['mm.co']; if (c) goc.style.setProperty('--co', c); else goc.style.removeProperty('--co'); } catch { /* giữ như đang có */ } const s = getComputedStyle(document.body), hex = x => `#${(x.match(/[\d.]+/g) || [0, 0, 0]).slice(0, 3).map(n => Math.round(n).toString(16).padStart(2, '0')).join('')}`, m = { nen: hex(s.backgroundColor), chu: hex(s.color) }; if (mauCu !== m.nen + m.chu) { mauCu = m.nen + m.chu; A.cua('mau', m); } };
const veTT = () => { for (const [a, co, chu] of [['xemghim', TT.ghim, ['Luôn nằm trên các cửa sổ khác', 'Thôi nằm trên']], ['xemkin', TT.kin, ['Toàn màn hình, F11', 'Thu lại, Esc']]]) { const b = $(`[data-a=${a}]`, D); if (b) { b.setAttribute('aria-pressed', !!co); b.title = chu[co ? 1 : 0]; b.setAttribute('aria-label', b.title); } } goc.classList.toggle('kin', !!TT.kin); };
const NUT_CUA = `<span class="nutcua"><button type="button" class="ib" data-a="xemghim">${ic('ghim')}</button><button type="button" class="ib" data-a="xemkin"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/></svg></button></span>`;
/** Khung xem vừa vẽ xong: thêm nút của cửa sổ, đặt tên cửa sổ, hình có rồi thì hiện cửa sổ ra */
export const daVe = ten => {
  if (!XEM) return; $('.xd,.pd', D)?.lastElementChild.insertAdjacentHTML('beforebegin', NUT_CUA); veTT(); if (!document.activeElement?.matches('.pv,input')) { D.tabIndex = -1; D.focus(); } /* bảng vừa mở thì trình duyệt tự chọn nút đầu tiên, trông như đang bấm nút đó */ document.title = `${ten || 'Xem ảnh'} - Một mối`; theoMau();
  const g = $('.xb img', D), hien = () => requestAnimationFrame(() => A.hien()); if (!g?.getAttribute('src') || g.complete) hien(); else for (const k of ['load', 'error']) g.addEventListener(k, hien, { once: true });
};
const moCai = lam(async (d, bo) => {
  if (dangKhoa()) boKhoa(); const c = !bo && D.open && doDang(); if (c) { nhun(); return toast(`${c} Mở cái vừa bấm thì bảng này mất.`, null, 10_000, ['Mở luôn', () => moCai(d, true)]); }
  anMenu(); boChuyen(); DD.dong = DD.hoi = null; dangMo = true; Object.assign(S, { conv: d.conv || null, c: d.c || null, vai: d.vai || 0, conMoi: !!d.conMoi, tin: [] }); theoMau();
  try { if (d.kieu === 'pdf') { const p = xemPdf(d.r, d.i, d.j, d.trang || 1, d.tim || ''); dangMo = false; /* khung đã mở, tệp nặng còn tải lâu: bấm Esc lúc này là đóng luôn cửa sổ */ await p; } else { const t = d.them, them = t && { ...(t.trai ? { trai: () => xin(t.n, true) } : {}), ...(t.phai ? { phai: () => xin(t.n, false) } : {}) }; xemAnh(d.r, d.ds, d.viec || '', them); } } finally { dangMo = false; }
  if (Date.now() - lucST > 60_000) { lucST = Date.now(); napST().catch(() => {}); } // cài đặt, tài khoản có thể vừa đổi bên cửa sổ chính
});
/** Những việc làm luôn trong cửa sổ rời: của khung xem, chép, tải, chuyển tiếp, dịch. Còn lại thì cửa sổ chính làm. */
const TAICHO = () => new Set([AX, AP, ATV, ACT].flatMap(Object.keys).concat('chepanh', 'tai1', 'tepmuc1', 'chiase', 'cheplink', 'chepchu', 'chepbang', 'anbang', 'doanchu', 'dichtin', 'andich', 'dichdoan', 'luumay', 'luumay2', 'chitiet', 'danhdau', 'tha', 'dong', 'undo', 'phu', 'xemghim', 'xemkin'));
export const guiVe = (a, v = '', e = null) => { anMenu(); A.lenh({ a, v: String(v), r: e?.dataset?.r || '' }); };
/** Bảng khác mở đè lên khung xem rồi đóng lại thì khung xem tự mở lại. Đóng hẳn khung xem là đóng cửa sổ. */
const dongTheo = () => setTimeout(() => { if (!D.open && !dangMo) dong(); });
/** Nắm tấm ảnh mà kéo thì cả cửa sổ đi theo. Đang phóng to thì kéo là dời ảnh trong khung như cũ. */
const nghiKeo = () => {
  let p = null, keo = false, thu = 0; const tha = () => { p = null; if (keo) { keo = false; goc.classList.remove('keocua'); A.keo(null); } };
  D.addEventListener('pointerdown', e => { tha(); if (e.button || e.pointerType === 'touch' || TT.kin || !e.target.closest('.xk') || e.target.closest('button,video,audio,.xc span') || $('.xk.to', D)) return; p = { x: e.screenX, y: e.screenY, id: e.pointerId, nam: { x: e.clientX, y: e.clientY } }; });
  addEventListener('pointermove', e => { if (!p || e.pointerId !== p.id) return; if (keo) { if (!(e.buttons & 1)) tha(); /* tay đã thả ở lúc trang không hay biết */ return; } if (!(e.buttons & 1) || String(getSelection())) return tha(); if (Math.hypot(e.screenX - p.x, e.screenY - p.y) < 6) return; keo = true; thu = TT.to ? performance.now() : 0; try { D.setPointerCapture(e.pointerId); } catch { /* vừa thả tay */ } goc.classList.add('keocua'); A.keo(p.nam); });
  addEventListener('pointerup', tha); /* Đang phóng hết màn mà kéo thì app thu cửa sổ lại, lúc đó Windows lấy bàn phím đi rồi trả liền: chưa phải là thả tay */ for (const k of ['pointercancel', 'blur']) addEventListener(k, () => { if (!keo || !thu || performance.now() - thu > 800) tha(); });
};
/** Cửa sổ rời kéo hẹp vẫn là máy tính dùng chuột, nên bỏ các luật dành cho màn hình điện thoại. Cỡ hẹp của cửa sổ này có luật riêng ở cuối app.css. */
const boDienThoai = () => { for (const s of document.styleSheets) { if (!/\/app\.css/.test(s.href || '')) continue; for (let i = s.cssRules.length; i--;) if (/max-width:\s*\d{3}px/.test(s.cssRules[i].media?.mediaText || '') && !/html\.cuaxem/.test(s.cssRules[i].cssText)) s.deleteRule(i); } };
/** Lệnh của riêng cửa sổ rời, app.js gộp vào bảng lệnh chung */
export const AXEM = { xemghim: () => A.cua('ghim', !TT.ghim), xemkin: () => A.cua('kin', !TT.kin) };
/** Thay cho phần đăng nhập và vào app. L: bảng lệnh chung của trang */
export const chayXem = async L => {
  boDienThoai(); H.xetBan = null; H.hetPhien = dong; $('#app').hidden = $('#gate').hidden = true; const o = TAICHO(); for (const k of Object.keys(L)) if (!o.has(k)) L[k] = (v, e) => guiVe(k, v, e); H.go = h => guiVe('xemgo', h); /* nút trong câu báo gọi thẳng, không qua bảng lệnh */
  KHUNG.pic = KHUNG.pdf = () => true; /* cửa sổ rời thì bấm chỗ trống không tắt, chỗ đó để nắm mà kéo */ D.addEventListener('close', dongTheo); nghiKeo();
  addEventListener('khoaman', () => { if (dangKhoa()) dong(); }); addEventListener('storage', e => { if (e.key === 'mm.mau' || e.key === 'mm.co') theoMau(); }); matchMedia('(prefers-color-scheme:dark)').addEventListener('change', theoMau);
  document.addEventListener('keydown', e => { const k = e.key.toLowerCase(); if (e.key === 'F11') { e.preventDefault(); AXEM.xemkin(); } else if (k === 'w' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); dong(); } else if (e.key === 'Escape' && TT.kin && !e.target.matches?.('input,textarea')) { e.preventDefault(); e.stopImmediatePropagation(); A.cua('kin', false); } }, true);
  if (K) { K.addEventListener('message', ({ data: d }) => { if (d?.moi) coThem(d.moi); }); let luc = 0; /* đang đọc ở đây thì mục ẩn chưa tính là bỏ đó 10 phút */ for (const k of ['pointerdown', 'keydown', 'wheel']) document.addEventListener(k, () => { if (Date.now() - luc < 30_000) return; luc = Date.now(); K.postMessage({ cham: 1 }); }, { passive: true, capture: true }); }
  A.nhan(d => { if (d?.tt) { const kin = TT.kin; TT = d.tt; veTT(); if (kin && !TT.kin && document.activeElement?.matches('[data-a=xemkin]')) D.focus(); /* thoát bằng Esc thì trình duyệt tô viền nút vừa bấm, trông như còn đang bật */ } if (d?.dong) { dangMo = true; anMenu(); boChuyen(); DD.dong = DD.hoi = null; if (D.open) D.close(); Object.assign(S, { conv: null, c: null, tin: [] }); setTimeout(() => { dangMo = false; }, 50); } if (d?.mo) moCai(d.mo); });
  for (let n = 0; ; n++) try { await napST(); break; } catch (e) { if ([401, 423].includes(e.st) || dangKhoa()) return dong(); if (n > 3) return; /* app đợi không thấy sẵn sàng thì tự mở lại trong cửa sổ chính */ await new Promise(r => setTimeout(r, 800 * (n + 1))); }
  lucST = Date.now(); theoMau(); A.sanSang();
};
