/* Nút tải về và nút Mở thư mục trên khung tệp, như Zalo trên máy tính.
   Trình duyệt không cho trang web biết tệp đã tải nằm ở đâu. Chỉ app cài trên máy tính làm được, qua window.MotMoiPC:
     tep([{ k: 'r/i', ten }])  → { 'r/i': 1 } cho những tệp đã tải và còn trên máy
     moThuMuc('r/i', ten)      → true là đã mở thư mục và chọn sẵn tệp, false là tệp không còn ở đó
     nghe(f)                   → gọi f({ k, st: 'tai' | 'xong' | 'hong' | 'thoi', n, tong, lam }), thoi là người dùng tự bỏ, lam: 'mo' là app đang mở tệp lên, 'muc' là chỉ mở thư mục
   App PC từ bản 1.0.4 có thêm ba hàm, để bấm tải thì hỏi chỗ lưu còn bấm mở thì mở liền, như Zalo:
     luuO([{ k, ten }])        → hỏi chủ máy lưu ở đâu, gọi trước khi tải; false là họ bấm Huỷ. Nhiều tệp thì hỏi thư mục một lần
     mo('r/i', ten)            → 'mo' là đã mở tệp, 'muc' là loại tệp app không tự mở nên mở thư mục, '' là tệp không còn
     taiMo('r/i')              → tải vào thư mục tự lưu rồi mở lên, không hỏi
   App điện thoại từ bản 1.0.2 (public/vo.js) có các hàm trên và thêm hai hàm chia sẻ. Tải trên điện thoại thì luuO luôn trả true, không hỏi:
     chia('r/i', ten)          → true là đã hiện bảng chia sẻ của máy, false là tệp chưa có trên máy
     taiChia('r/i')            → tải về rồi hiện bảng chia sẻ
   lam và kết quả của mo còn có thêm 'thieu': máy không có app nào mở được loại tệp này.
   ten là tên máy chủ đặt cho tệp lúc tải, app so lại để khỏi mở nhầm tệp khác trùng số. Không chắc tên đó thì để trống, app khỏi so.
   Không có cầu nối (web, điện thoại, app bản cũ) thì chỉ có mũi tên tải về. */
import { nut, toast } from './chung.js';

const PC = typeof window.MotMoiPC?.moThuMuc === 'function' ? window.MotMoiPC : null;
/** CO: tệp đang có trên máy. DANG: tệp đang tải, giá trị là phần trăm hoặc chữ trống. TEN: tên tệp để báo cho rõ. THAT: tên thật trên máy chủ. HOI: tệp đã hỏi app rồi. */
const CO = new Set(), DANG = new Map(), TEN = new Map(), THAT = new Map(), HOI = new Set();
export const coMay = k => CO.has(k), MO = typeof PC?.mo === 'function', CHIA = typeof PC?.chia === 'function';
const oMuc = k => nut('tepmuc', 'muc', 'Mở thư mục', k), oTai = k => nut('tepve', 'tai', CO.has(k) ? 'Tải lại' : 'Tải về', k);
const trong = (k, kieu) => {
  if (kieu !== 'muc' && DANG.has(k)) return `<span class="ptr" role="status" aria-label="Đang tải về">${DANG.get(k) || '<i></i>'}</span>`;
  return CO.has(k) ? `${oMuc(k)}${kieu ? '' : oTai(k)}` : kieu === 'muc' ? '' : oTai(k);
};
/** Cụm nút của một tệp. k: "r/i". kieu: '' đủ hai nút, 'mot' chỗ hẹp nên chỉ một nút, 'muc' chỉ nút thư mục vì đã có sẵn nút tải về kế bên */
export const nutTep = (k, ten = '', kieu = '', that = '') => { if (ten) TEN.set(k, ten); if (that) THAT.set(k, that); return !PC && kieu === 'muc' ? '' : `<span class="ntp" data-k="${k}" data-kieu="${kieu}">${trong(k, kieu)}</span>`; };
const ve = k => { for (const e of document.querySelectorAll(`.ntp[data-k="${CSS.escape(k)}"]`)) { const h = trong(k, e.dataset.kieu), dangBam = e.contains(document.activeElement); if (e.innerHTML !== h) { e.innerHTML = h; if (dangBam) e.querySelector('button')?.focus({ preventScroll: true }); } } };
/** Bấm tải thì hiện vòng xoay ngay, vì tệp còn phải lấy từ kho Telegram về máy chủ trước */
export const batDau = (k, ten) => { if (ten) TEN.set(k, ten); DANG.set(k, ''); ve(k); };
const hen = new Map(); export const thoiTai = (k, sau = 0) => { clearTimeout(hen.get(k)); const f = () => { hen.delete(k); if (DANG.delete(k)) ve(k); }; if (sau) hen.set(k, setTimeout(f, sau)); else f(); };
/** Đã giao tệp cho trình duyệt hoặc app. App máy tính sẽ báo tiếp; trình duyệt thì tự hiện tiến độ của nó, trang không biết được. */
export const daGiao = k => thoiTai(k, PC ? 20_000 : 0);
export const moThuMuc = async k => {
  if (!PC || await PC.moThuMuc(k, THAT.get(k) || '').catch(() => false)) return true;
  CO.delete(k); ve(k); toast('Tệp này không còn ở chỗ đã lưu, có thể đã bị xoá hoặc dời đi. Bấm mũi tên để tải lại.', null, 8000); return false;
};
/** Hỏi chỗ lưu trước khi tải. ds: [{ k, ten }]. App cũ, web và điện thoại thì không hỏi. */
export const hoiCho = async ds => !MO || PC.luuO(ds.map(({ k, ten }) => ({ k, ten: THAT.get(k) || ten || TEN.get(k) || '' }))).catch(() => true);
const thieu = k => toast(`Máy chưa có app nào mở được ${TEN.get(k) || 'loại tệp này'}.`, null, 9000, ['Mở thư mục', () => moThuMuc(k)]);
const daMuc = k => toast(`Đã mở thư mục chứa ${TEN.get(k) || 'tệp'}. Loại tệp này app không tự mở.`, null, 7000);
/** Mở tệp đã có trên máy bằng phần mềm của máy. false: tệp không còn ở đó, phải tải lại */
export const moMay = async k => { if (!MO) return moThuMuc(k); const r = await PC.mo(k, THAT.get(k) || '').catch(() => ''); if (r) { if (r === 'muc') daMuc(k); else if (r === 'thieu') thieu(k); else toast(`Đang mở ${TEN.get(k) || 'tệp'}.`, null, 4000); return true; } CO.delete(k); ve(k); return false; };
/** Tải rồi mở lên ngay. Máy chủ phải có sẵn tệp rồi mới gọi. */
export const taiMo = k => PC.taiMo(k);
/** Đưa tệp đã có trên máy sang app khác. false: chưa có, phải tải trước rồi gọi taiChia */
export const chiaMay = k => PC.chia(k, THAT.get(k) || '').catch(() => false);
export const taiChia = k => PC.taiChia(k);
export const ATV = { tepmuc: k => moThuMuc(k) };
/* ---------- tải một loạt: đợi cả loạt xong mới báo một câu, khỏi hiện lần lượt từng tệp ---------- */
/** LOAT: mã tệp → loạt nó thuộc về. con: còn đợi, xong: đã nằm trên máy, hong: [tên, lý do] */
const LOAT = new Map(); export const BAO_LOAT = !!PC?.nghe;
export const moLoat = ds => { const l = { ten: new Map(ds.map(d => [d.k, d.goi])), con: new Set(ds.map(d => d.k)), xong: [], hong: [] }; for (const k of l.con) { roiLoat(k, 'thoi'); LOAT.set(k, l); } return l; }; // tệp còn dở ở loạt trước thì từ giờ tính cho loạt này
/** Một tệp trong loạt đã ngã ngũ. st: 'xong' là đã tải xong, 'giao' là đã giao cho trình duyệt tải, 'hong' là không lấy được, 'thoi' là người dùng tự bỏ. Trả false khi tệp không thuộc loạt nào. */
export const roiLoat = (k, st, ly = '') => {
  const l = LOAT.get(k); if (!l) return false; LOAT.delete(k); l.con.delete(k); if (st === 'hong') l.hong.push([l.ten.get(k) || TEN.get(k) || 'tệp', ly]); else if (st !== 'thoi') l.xong.push(k); if (l.con.size) return true;
  const h = l.hong.length, x = l.xong.length, t = l.hong.slice(0, 3).map(([a]) => a).join(', '), ly1 = [...new Set(l.hong.map(([, a]) => a))]; if (!h && (!x || st === 'giao')) return true;
  toast(`${!x ? '' : BAO_LOAT ? `Đã tải xong ${x} tệp. ` : `Đang tải về ${x} tệp. `}${!h ? '' : `${h > 1 ? `${h} tệp chưa tải được: ` : 'Chưa tải được '}${t}${h > 3 ? ` và ${h - 3} tệp nữa` : ''}.${ly1.length === 1 && ly1[0] ? ` ${ly1[0].replace(/\.$/, '')}.` : ''}`}`.trim(), null, h ? 12_000 : 9000, BAO_LOAT && x ? ['Mở thư mục', () => moThuMuc(l.xong.at(-1))] : null); return true;
};

if (PC) {
  PC.nghe?.(({ k, st, n, tong, lam } = {}) => {
    if (!k) return; clearTimeout(hen.get(k)); const ten = TEN.get(k) || 'tệp';
    if (st === 'tai') { DANG.set(k, tong > 0 ? `${Math.min(99, Math.floor(n / tong * 100))}%` : ''); ve(k); }
    else if (st === 'xong') { DANG.delete(k); CO.add(k); HOI.add(k); ve(k); if (roiLoat(k, 'xong')) return; if (lam === 'muc') daMuc(k); else if (lam === 'thieu') thieu(k); else toast(lam ? `Đang mở ${ten}.` : `Đã tải xong ${ten}.`, null, lam ? 5000 : 8000, ['Mở thư mục', () => moThuMuc(k)]); }
    else if (st === 'thoi') { DANG.delete(k); ve(k); roiLoat(k, 'thoi'); }
    else if (st === 'hong') { DANG.delete(k); ve(k); if (!roiLoat(k, 'hong')) toast(`Chưa tải được ${ten}, bấm tải lại.`, null, 7000); }
  });
  /** Khung tệp nào vừa hiện ra thì hỏi app xem đã có trên máy chưa, gom nhiều tệp vào một lần hỏi */
  const CHO = '.ntp[data-k], .t .pics [data-v], .t .vid[data-v]', khoa = e => e.dataset.k || `${e.dataset.v}/0`;
  const hoi = async lai => {
    const K = [...new Set([...document.querySelectorAll(CHO)].map(khoa))].filter(k => (MO ? /^(k[0-9a-f]{24}|\d+)\/\d+$/ : /^\d+\/\d+$/).test(k) && (lai || !HOI.has(k))).slice(0, 400); if (!K.length) return; for (const k of K) HOI.add(k);
    const r = await PC.tep(K.map(k => ({ k, ten: THAT.get(k) || '' }))).catch(() => null); if (!r) return void K.forEach(k => HOI.delete(k));
    for (const k of K) if (!!r[k] !== CO.has(k)) { if (r[k]) CO.add(k); else CO.delete(k); ve(k); }
  };
  let t = 0; new MutationObserver(() => { t ||= setTimeout(() => { t = 0; hoi(); }, 120); }).observe(document.documentElement, { childList: true, subtree: true });
  /** Quay lại app sau khi có thể vừa xoá hay dời tệp trong thư mục */
  let luc = 0; addEventListener('focus', () => { if (Date.now() - luc > 3000) { luc = Date.now(); hoi(true); } });
}
export const tenCua = k => TEN.get(k) || '';
