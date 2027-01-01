/* Chọn nhiều cuộc trò chuyện một lượt, như Zalo và mọi hộp thư khác: đánh dấu đã đọc, ghim, tắt báo, gắn nhãn, chuyển sang mục Khác, lưu trữ, xoá.
   Vào bằng mục Chọn nhiều trong menu của một cuộc, trong nút ba chấm trên danh sách, hoặc giữ Ctrl rồi bấm vào các dòng. Shift rồi bấm thì chọn cả đoạn. */
import { $, D, H, S, ST, acc, api, dlg, esc, ic, lam, nut, so, toast } from './chung.js';
import { anMenu, canh, menu, moMenu } from './chuot.js';
import { rows, veRows } from './app.js';
import { chamThe } from './nhan.js';
import { dieuKhien } from './hoithoai.js';
import { BONG, roiCuoc } from './lui.js';

/** CHON: mã cuộc → cuộc đó. neo: dòng vừa bấm, để Shift chọn cả đoạn. chay: đang làm dở { n, tong, dung }. Mỗi lần gửi lên máy chủ một tốp KHUC cuộc để hiện được đang tới đâu. */
const CHON = new Map(), TOI = 500, KHUC = 10; let on = false, neo = '', chay = null;
export const dangChonHT = () => on, coChonHT = id => CHON.has(id);
/** Danh sách đang hiện ra thì mới chọn nhiều được: không phải lúc đang tìm, không phải trong khung bong bóng */
export const chonDuocHT = id => !BONG && H.here() === 'hopthu' && !S.tim && !S.q.trim() && !!$('#rows')?.offsetWidth && (!id || !!$(`#rows [data-v="${CSS.escape(id)}"]`));
const moi = () => { for (const c of [...S.ds, ...(S.db || [])]) if (CHON.has(c.id)) CHON.set(c.id, c); return [...CHON.values()].filter(c => !c.kin || S.tab === 'kin'); };
const cuocTheo = id => S.ds.find(c => c.id === id) || S.db?.find(c => c.id === id);
const tat = () => { on = false; CHON.clear(); neo = ''; $('#htch')?.remove(); $('#list')?.classList.remove('chonht'); veRows(); H.khop(); };
export const thoiHT = () => { if (on && !chay) tat(); };
/** Khoá lại trò chuyện ẩn: đang chọn cuộc ẩn nào thì bỏ hết, kẻo thanh chọn và bảng hỏi xoá còn giữ tên. Đang làm dở thì dừng. */
export const khoaHT = () => { if (!on || ![...CHON.values()].some(c => c.kin)) return; if (chay) chay.dung = true; tat(); };
const dong = () => [...document.querySelectorAll('#rows .it[data-a=htch]')];
const tick = (id, co) => { if (co === CHON.has(id)) return true; if (!co) { CHON.delete(id); return true; } if (CHON.size >= TOI) { toast(`Mỗi lần chọn tối đa ${TOI} cuộc.`); return false; } const c = cuocTheo(id); if (c) CHON.set(id, c); return true; };
const vao = id => { if (!on) { on = true; veRows(); H.khop(); } if (id) { tick(id, true); neo = id; } veHT1(); };
/** Vẽ lại thanh trên và dấu chọn ở từng dòng. Danh sách vẽ lại vì có tin mới thì app.js cũng gọi hàm này. */
export const veHT1 = () => {
  const l = $('#list'); if (!on || !l) return; if (S.tim || S.q.trim()) return thoiHT(); l.classList.add('chonht'); let b = $('#htch'); if (!b) { b = document.createElement('div'); b.id = 'htch'; b.setAttribute('role', 'group'); b.setAttribute('aria-label', 'Chọn nhiều cuộc trò chuyện'); $('.top', l).prepend(b); }
  const L = moi(), n = L.length, R = dong(), het = R.length > 0 && R.every(e => CHON.has(e.dataset.v)), khoa = !n || chay ? ' disabled' : '', doc = L.some(c => c.unread) || !n, gh = !n || L.some(c => !c.ghim), bao = !n || L.some(c => !c.tat && c.type !== 2);
  const o = (a, i, t, v = '') => `<button type="button" data-a="${a}" data-v="${v}"${khoa}>${ic(i)}<span>${t}</span></button>`;
  const h = `<div class="htd">${chay ? nut('htdung', 'x', 'Dừng lại') : nut('htthoi', 'x', 'Thôi chọn')}<b class="grow" role="status">${chay ? `Đang làm ${so(chay.n)} trên ${so(chay.tong)}` : n ? `Đã chọn ${so(n)}` : 'Chọn cuộc trò chuyện'}</b>${chay || !R.length ? '' : `<button type="button" class="b q" data-a="htca" data-v="${het ? 0 : 1}">${het ? 'Bỏ hết' : `Chọn cả ${so(R.length)}`}</button>`}</div><div class="htn">${doc ? o('htlam', 'an', 'Đã đọc', 'dadoc') : o('htlam', 'thu', 'Chưa đọc', 'chuadoc')}${gh ? o('htlam', 'ghim', 'Ghim', 'ghim') : o('htlam', 'ghim', 'Bỏ ghim', 'boghim')}${bao ? o('htlam', 'tat', 'Tắt báo', 'tat') : o('htlam', 'chuong', 'Bật báo', 'bat')}${o('htnhan', 'the', 'Nhãn')}${o('htthem', 'cham', 'Thêm')}</div>`;
  if (b.h !== h) { const f = b.contains(document.activeElement) ? document.activeElement.dataset : null; b.innerHTML = b.h = h; if (f?.a) (b.querySelector(`[data-a="${f.a}"][data-v="${f.v || ''}"]:not(:disabled)`) || b.querySelector('button'))?.focus({ preventScroll: true }); }
  for (const e of R) e.setAttribute('aria-checked', String(CHON.has(e.dataset.v)));
};

/* ---------- việc ---------- */
const lai1 = () => rows(true).catch(() => {});
/** duoc: cuộc nào thì việc này có nghĩa. xong: câu báo. lai: việc ngược lại, để Hoàn tác. */
const con = c => dieuKhien(c) && !c.roi, VIEC = {
  dadoc: { duoc: c => c.unread, xong: n => `Đã đánh dấu ${n} cuộc là đã đọc.`, khong: 'Các cuộc đang chọn đều đã đọc rồi.' }, chuadoc: { duoc: c => c.last_ts && !c.unread, xong: n => `Đã đánh dấu ${n} cuộc là chưa đọc.`, lai: 'dadoc', khong: 'Các cuộc đang chọn đều chưa đọc rồi.' },
  ghim: { duoc: c => !c.kin && !c.ghim, xong: n => `Đã ghim ${n} cuộc lên đầu.`, lai: 'boghim', khong: 'Các cuộc đang chọn đều đã ghim rồi.' }, boghim: { duoc: c => c.ghim, xong: n => `Đã bỏ ghim ${n} cuộc.`, lai: 'ghim', khong: 'Các cuộc đang chọn chưa ghim.' },
  tat: { duoc: c => c.type !== 2 && !c.roi && !c.tat, xong: n => `Đã tắt thông báo ${n} cuộc.`, lai: 'bat', khong: 'Các cuộc đang chọn đều đã tắt thông báo, hoặc là thư nên không có thông báo riêng.' }, bat: { duoc: c => c.type !== 2 && !c.roi && c.tat, xong: n => `Đã bật thông báo ${n} cuộc.`, lai: 'tat', khong: 'Các cuộc đang chọn đều đang bật thông báo.' },
  khac: { duoc: c => con(c) && !c.kin && !c.khac, xong: n => `Đã chuyển ${n} cuộc sang mục Khác.`, lai: 'bokhac', khong: 'Mục Khác chỉ dành cho trò chuyện Zalo.' }, bokhac: { duoc: c => con(c) && c.khac, xong: n => `Đã chuyển ${n} cuộc về Tất cả.`, lai: 'khac', khong: 'Các cuộc đang chọn không nằm trong mục Khác.' },
  luutru: { duoc: c => c.last_ts && !c.kin && !c.an, xong: n => `Đã chuyển ${n} cuộc vào Lưu trữ.`, lai: 'boluu', khong: 'Các cuộc đang chọn chưa có tin nào để lưu trữ.' }, boluu: { duoc: c => c.an, xong: n => `Đã đưa ${n} cuộc ra khỏi Lưu trữ.`, lai: 'luutru', khong: 'Các cuộc đang chọn không nằm trong Lưu trữ.' },
  xoa: { duoc: c => dieuKhien(c) && c.last_ts, xong: n => `Đã xoá ${n} cuộc trên Zalo. Bản trong app nằm ở mục Lưu trữ.` }, rac: { duoc: c => c.type === 2, xong: n => `Đã bỏ ${n} thư vào Thùng rác của hộp mail.` },
};
/** Gửi từng tốp. Trả { xong: các mã đã làm, hong: [{ ten, loi }], con: số cuộc chưa tới lượt }. Bị chặn từ đầu (tắt gửi, mất kết nối) thì ném lỗi ra ngoài. */
const chayTop = async (viec, ids, tien) => {
  const xong = [], hong = []; for (let i = 0; i < ids.length; i += KHUC) {
    if (chay?.dung) return { xong, hong, con: ids.length - i }; let r; try { r = await api('conv/nhieu', { ids: ids.slice(i, i + KHUC), viec }); } catch (e) { if (!xong.length) throw e; return { xong, hong: [...hong, { ten: '', loi: e.message }], con: ids.length - i }; }
    xong.push(...r.xong); hong.push(...r.hong); tien(xong.length + hong.length);
  } return { xong, hong, con: 0 };
};
/** L: [[việc, các cuộc]]. im: đang Hoàn tác nên không mời Hoàn tác lần nữa */
const lamCa = async (L, im) => {
  if (chay) return toast('Đợi việc đang làm xong đã.'); const tong = L.reduce((a, [, l]) => a + l.length, 0), m = chay = { n: 0, tong, dung: false }, cau = [], lai = [], hong = []; let con = 0, dut = true; veHT1(); const t = setTimeout(() => { if (!on) toast(`Đang làm ${so(tong)} cuộc.`, null, 60_000); }, 600);
  try {
    let n0 = 0; for (const [v, l] of L) {
      const cu = new Map(l.map(c => [c.id, c.unread])), r = await chayTop(v, l.map(c => c.id), n => { m.n = n0 + n; veHT1(); }); n0 += l.length; con += r.con; hong.push(...r.hong); for (const id of r.xong) CHON.delete(id); /* cuộc làm xong thì bỏ chọn: bấm lại chỉ làm những cuộc chưa xong, kẻo xoá mất tin vừa tới sau */ if (r.xong.length) cau.push(VIEC[v].xong(so(r.xong.length))); if ((v === 'xoa' || v === 'rac') && r.xong.includes(S.conv)) { S.tuMo = null; roiCuoc('hopthu'); }
      if (r.xong.length && !im) { if (v === 'dadoc') lai.push(() => api('dochet', { lai: r.xong.map(id => [id, cu.get(id) || 1]) })); else if (VIEC[v].lai) lai.push(() => lamCa([[VIEC[v].lai, l.filter(c => r.xong.includes(c.id))]], true)); }
    } dut = false;
  } finally { clearTimeout(t); chay = null; if (on) { if (CHON.size && (dut || hong.length || con)) veHT1(); else thoiHT(); } H.veLai(); lai1(); }
  if (con) cau.push(`Còn ${so(con)} cuộc chưa làm.`); if (hong.length) cau.push(hong.length === 1 && hong[0].ten ? `${hong[0].ten}: ${hong[0].loi}` : `${so(hong.length)} cuộc chưa làm được.`);
  toast(cau.join(' ') || 'Đã dừng.', lai.length ? lam(async () => { for (const f of lai) await f(); lai1(); }) : null, hong.length ? 12_000 : undefined, hong.length > 1 ? ['Xem', () => dlg('Chưa làm được', `<ul class="lines">${hong.map(x => `<li><span class="grow">${x.ten ? `<b>${esc(x.ten)}</b>` : ''}<small class="dim">${esc(x.loi)}</small></span></li>`).join('')}</ul>`)] : undefined);
};
const lam1 = v => { anMenu(); const L = moi().filter(VIEC[v].duoc); return L.length ? lamCa([[v, L]]) : toast(VIEC[v].khong); };
const hoiXoa = () => {
  anMenu(); const L = moi(), Z = L.filter(VIEC.xoa.duoc), T = L.filter(VIEC.rac.duoc), k = L.length - Z.length - T.length; if (!Z.length && !T.length) return toast('Chỉ xoá được trò chuyện Zalo và thư. Các cuộc đang chọn thì dùng Lưu trữ.', null, 7000); const ten = l => `${l.slice(0, 5).map(c => esc(c.type === 2 ? c.khach || c.name : c.name)).join(', ')}${l.length > 5 ? ` và ${so(l.length - 5)} cuộc nữa` : ''}`;
  dlg(`Xoá ${so(Z.length + T.length)} cuộc trò chuyện?`, `${Z.length ? `<p><b>${so(Z.length)} cuộc Zalo:</b> ${ten(Z)}.</p><p>Zalo xoá toàn bộ tin ở phía mình, trên mọi máy đang đăng nhập nick này. Người bên kia vẫn còn tin. <strong>Không lấy lại được trên Zalo.</strong> Bản trong app vẫn giữ, nằm ở mục Lưu trữ.</p>` : ''}${T.length ? `<p><b>${so(T.length)} thư:</b> ${ten(T)}.</p><p>Bỏ vào Thùng rác của hộp mail.</p>` : ''}${k ? `<p class="sm dim">${so(k)} cuộc còn lại không xoá từ app được nên để nguyên.</p>` : ''}<div class="row wrap"><button class="b p do" data-a="htxoa3">Xoá</button><button class="b" data-a="dong">Thôi</button></div>`);
};

/* ---------- nhãn ---------- */
const laZ = c => acc(c.acc)?.kind === 'zalo' && c.type < 2;
/** Gắn hay bỏ một nhãn cho cả loạt. Hoàn tác thì trả đúng nhãn cũ của từng cuộc, vì mỗi cuộc Zalo chỉ mang một nhãn. */
const ganCa = async (t, bat, L = moi()) => {
  anMenu(); const cu = L.map(c => [c, [...(c.the || [])]]), r = await api('the/nhieu', { ids: L.map(c => c.id), the: t.id, on: bat }); if (!r.n) return toast(bat ? `Các cuộc đang chọn đều đã có nhãn ${t.ten}.` : `Không cuộc nào có nhãn ${t.ten}.`);
  const lai = lam(async () => { const bo = [], M = new Map(); for (const [c, x] of cu) { if (x.includes(t.id) === bat) continue; if (laZ(c) && x[0]) M.set(x[0], [...(M.get(x[0]) || []), c.id]); else (bat ? bo : M.get(t.id) || M.set(t.id, []).get(t.id)).push(c.id); } if (bo.length) await api('the/nhieu', { ids: bo, the: t.id, on: false }); for (const [the, ids] of M) await api('the/nhieu', { ids, the, on: true }); lai1(); });
  thoiHT(); lai1(); H.veLai(); toast(`${bat ? 'Đã gắn' : 'Đã bỏ'} nhãn ${t.ten} cho ${so(r.n)} cuộc.${r.cho ? ST.set.gui ? ' Zalo đang mất kết nối, nối lại là app đổi bên đó.' : ' App đang tắt gửi tin nên bên Zalo chưa đổi.' : ''}`, lai);
};
const bangNhan = e => { const L = moi(), T = ST.the.filter(t => !t.acc.length || L.every(c => !laZ(c) || t.acc.includes(c.acc)) || L.some(c => c.the?.includes(t.id))); menu([...T.map(t => { const co = L.every(c => c.the?.includes(t.id)); return [() => ganCa(t, !co), chamThe(t), co ? `Bỏ nhãn ${t.ten}` : t.ten]; }), '-', ['thesua', 'cong', 'Thêm nhãn mới', ' *'], ST.the.length && ['qlthe', 'cai', 'Quản lý nhãn']], ...canh(e)); };
/** Tạo nhãn mới từ bảng này xong thì gắn luôn cho các cuộc đang chọn (nhan.js gọi) */
export const ganNhanMoi = id => { const t = ST.the.find(t => t.id === id), L = moi(); return t && L.length ? ganCa(t, true, L) : null; };

export const ACHT = {
  htnhieu: x => { anMenu(); vao(x); }, htthoi: () => thoiHT(), htdung: () => { if (chay) chay.dung = true; }, htca: x => { for (const e of dong()) if (!tick(e.dataset.v, x === '1')) break; veHT1(); },
  htch: x => { if (chay) return; tick(x, !CHON.has(x)); neo = x; veHT1(); }, htlam: x => lam1(x), htnhan: (x, e) => bangNhan(e),
  htthem: (x, e) => { const L = moi(), co = v => L.some(VIEC[v].duoc); menu([L.some(c => c.unread) && co('chuadoc') && ['htlam', 'thu', 'Đánh dấu chưa đọc', 'chuadoc'], co('ghim') && co('boghim') && ['htlam', 'ghim', 'Bỏ ghim', 'boghim'], co('tat') && co('bat') && ['htlam', 'chuong', 'Bật thông báo', 'bat'], '-', co('khac') && ['htlam', 'thu', 'Chuyển sang mục Khác', 'khac'], co('bokhac') && ['htlam', 'thu', 'Chuyển về Tất cả', 'bokhac'], co('luutru') && ['htlam', 'kho', 'Lưu trữ', 'luutru'], co('boluu') && ['htlam', 'kho', 'Bỏ khỏi Lưu trữ', 'boluu'], '-', [hoiXoa, 'xoa', 'Xoá', '', 'do']], ...canh(e)); },
  htxoa3: () => { D.close(); const L = moi(), Z = L.filter(VIEC.xoa.duoc), T = L.filter(VIEC.rac.duoc); return lamCa([Z.length && ['xoa', Z], T.length && ['rac', T]].filter(Boolean)); },
};
/* Giữ Ctrl (Mac là Command) rồi bấm một dòng: bắt đầu chọn. Shift rồi bấm: chọn cả đoạn từ dòng vừa bấm. Đang mở sẵn một cuộc thì Ctrl bấm dòng khác vẫn chỉ chọn dòng đó. */
document.addEventListener('click', e => {
  const b = e.target.closest?.('#rows .it[data-a=mo],#rows .it[data-a=htch]'); if (!b || !(e.ctrlKey || e.metaKey || e.shiftKey) || chay || !chonDuocHT(b.dataset.v)) return; e.preventDefault(); e.stopPropagation(); const id = b.dataset.v;
  if (e.shiftKey) { const goc = neo || S.conv, L = [...document.querySelectorAll('#rows .it')].map(x => x.dataset.v), i = L.indexOf(goc), j = L.indexOf(id); if (!on) vao(''); if (i < 0) tick(id, true); else for (const x of L.slice(Math.min(i, j), Math.max(i, j) + 1)) if (!tick(x, true)) break; neo = goc && i >= 0 ? goc : id; getSelection()?.removeAllRanges(); return veHT1(); }
  if (!on) return vao(id); tick(id, !CHON.has(id)); neo = id; veHT1();
}, true);
addEventListener('keydown', e => { if (!on || D.open || moMenu()) return; if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); thoiHT(); } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a' && !e.target.closest?.('input,textarea,[contenteditable]')) { e.preventDefault(); ACHT.htca('1'); } }, true);
addEventListener('hashchange', () => { if (on && H.here() !== 'hopthu') thoiHT(); });
