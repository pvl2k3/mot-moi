/* Danh sách trò chuyện mở ngay trong khung nhỏ của bong bóng chat trên Android (?bong=1, xem vo.js), như Messenger: đang chat dở vẫn ra xem, tìm và mở được cuộc khác mà không phải vào app.
   Danh sách là đúng #list của Hộp thư, phủ lên trên khung chat. Cuộc đang mở vẫn nằm nguyên phía sau, trong lúc bị che thì không tính là đã đọc.
   S.bds: đang mở danh sách. 'tim' là mở thẳng vào kết quả tìm từ trong cuộc chat, nên đóng một lần là về lại cuộc đó. */
import { $, D, S, ST, api, denBao, lam } from './chung.js';
import { anMenu, cuocBiet, daDoc, vuaHien } from './chat.js';
import { moCot } from './cot.js';
import { hang, xinNhieu } from './cuocnho.js';
import { dangKhoa } from './khoaman.js';
import { BONG, khop } from './lui.js';
import { catGhi } from './nhanh.js';
import { dangLoc, dongTim } from './timmuc.js';
import { dangCua } from './tele.js';
import { hoiTC } from './truycap.js';

/** Kết quả tìm còn được giữ bao lâu sau khi đã chọn một cuộc: bấm nhầm người thì ra lại vẫn còn, để lâu thì danh sách hiện như thường */
const GIU = 12e4; let roi = 0;
/** Cuộc này chat trong khung bong bóng được không. Thư, kênh Telegram và trò chuyện ẩn thì phải mở ở app chính. */
export const vaoKhung = id => { if (id.split(':')[1] === '2') return false; const c = cuocBiet(id); return !c.kin && !c.kenh; };
/** Báo cho app: danh sách đang mở hay đóng, và còn mấy cuộc chưa đọc để ghi số lên nút cạnh ảnh đại diện (app từ bản 1.0.5) */
let cu = ''; export const baoDs = () => { if (!BONG?.ds || !ST) return; const mo = !!S.bds, n = ST.dem?.bao || 0, k = `${mo} ${n}`; if (k !== cu) BONG.ds(mo, n, !cu); /* lần đầu sau khi tải trang: app gửi lại hàng ảnh đang có */ cu = k; };
/* Chuyển cảnh như Messenger. Danh sách nằm dưới, khung chat nằm trên: chọn một cuộc thì khung của nó trượt vào từ phải, ra danh sách thì nó trượt ngược về phải.
   Khung đã đổi sang đúng người ngay trong cú bấm, phần trượt chỉ là hình: bấm hay gõ giữa chừng vẫn trúng đúng người đó. Máy đặt giảm hiệu ứng thì đổi thẳng. */
const GIAM = matchMedia('(prefers-reduced-motion:reduce)'), DAI = 260; let hCanh = 0, hienLuc = 0; document.addEventListener('visibilitychange', () => { hienLuc = performance.now(); });
const canh = k => { const e = $('#inbox'); clearTimeout(hCanh); e.classList.remove('cvao', 'cra'); if (GIAM.matches || document.hidden) return; e.classList.add(k); hCanh = setTimeout(() => e.classList.remove(k), DAI + 40); };
/** App bảo sang cuộc khác trên hàng ảnh: khung cũ trượt đi, khung mới trượt vào theo đúng phía của ảnh vừa bấm. Khung vừa hiện ra, đang có bảng hay danh sách che thì mở thẳng. */
let lanSang = 0, choSang = null; export const sangCuoc = (u, mo) => {
  if (choSang) { choSang = mo; return; } /* bấm liền ảnh khác lúc khung chưa kịp đổi: lấy lần bấm sau cùng */
  const c = /^tin-([^~]+)/.exec(u || '')?.[1], cu = S.conv; if (!c || !cu || c === cu || !document.startViewTransition || GIAM.matches || document.hidden || performance.now() - hienLuc < 300 || S.bds || D.open || $('#app').hidden || dangKhoa() || !vaoKhung(c)) return mo();
  const L = hang(), a = L.indexOf(cu), b = L.indexOf(c), r = document.documentElement, n = ++lanSang; choSang = mo; const doi = () => { const f = choSang; choSang = null; f?.(); }; r.dataset.canh = a >= 0 && b >= 0 && b < a ? 'trai' : 'phai';
  const t = document.startViewTransition(doi); for (const p of [t.ready, t.updateCallbackDone]) p.catch(() => {}); t.finished.catch(() => {}).finally(() => { if (n === lanSang) delete r.dataset.canh; }); setTimeout(() => { if (choSang) t.skipTransition(); /* máy chưa vẽ được khung nào: đừng bắt đợi */ }, 250);
};
const che = mo => { $('#inbox').classList.toggle('bds', mo); canh(mo ? 'cra' : 'cvao'); for (const c of ['#detail', '#cot']) { const e = $(c); if (e) e.inert = mo; } khop(); baoDs(); };
export const moDs = tim => {
  if (!BONG || S.bds || !$('#inbox') || !S.conv) return; if (S.cotMo) { S.cotMo = false; moCot(); } anMenu(); catGhi(); document.activeElement?.blur?.();
  if (!tim && S.tim && ((!S.q.trim() && !dangLoc()) || Date.now() - roi > GIU)) lam(dongTim)(); S.bds = tim ? 'tim' : true; che(true); if (!S.tim) { $('#list').scrollTop = 0; xinNhieu(S.ds.slice(0, 8).filter(c => vaoKhung(c.id)).map(c => c.id)); /* mấy dòng đang thấy: bấm vào là có tin ngay */ } hoiTC();
};
/** ve: quay lại đúng cuộc đang mở. Không có ve là vừa chọn cuộc khác, cuộc đó tự lo phần đã đọc. */
export const dongDs = ve => { if (!S.bds) return; const tim = S.bds === 'tim'; S.bds = false; S.lanDs = (S.lanDs || 0) + 1; roi = Date.now(); anMenu(); vuaHien(); che(false); if (!ve) return; if (tim) lam(dongTim)(); if (!S.xem && !S.tai && !dangKhoa()) daDoc(); /* tin còn đang tải hay màn hình khoá đang che thì chưa ai thấy gì */ };
/** Lớp của nút lùi, nằm dưới lớp tìm kiếm */
export const lopDs = [() => (S.bds ? 1 : 0), () => dongDs(true)];

/** Cuộc vừa chọn cũng có ảnh trên hàng bong bóng, thu khung lại rồi vẫn mở tiếp được. Người chưa nhắn với nhau câu nào thì máy chủ chưa cho, đợi có tin đầu tiên. */
let doi = ''; export const themDau = id => { if (!BONG?.them) return; doi = id; api('bong/mo', { id }).then(d => { if (doi === id) doi = ''; BONG.them(d); }).catch(() => {}); };
export const thuDau = convs => { if (doi && doi === S.conv && convs.includes(doi)) themDau(doi); };

export const ABDS = BONG ? { bongds: () => (S.bds ? dongDs(true) : moDs()), dongtim: () => (S.bds === 'tim' ? dongDs(true) : dongTim()) } : {};
/* Nút tròn cạnh ảnh đại diện nằm ngoài trang, app bấm hộ qua đây. Bảng hay ảnh đang che thì đóng trước, còn chữ chưa lưu thì giữ bảng lại và nói rõ, như lúc bấm thông báo. */
if (BONG) BONG.bam = () => { if (!ST || $('#app').hidden || dangCua() || dangKhoa()) return; if (S.bds && !D.open) dongDs(true); else denBao('hopthu'); };
