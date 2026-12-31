/* Giữ sẵn tin của mấy cuộc vừa mở và sắp mở, để bấm vào là thấy tin ngay trong cú bấm đó, không phải nhìn khung trống đợi máy chủ trả lời.
   Chỉ nằm trong bộ nhớ của trang, không ghi ra máy. Trò chuyện ẩn và thư thì không giữ. Khoá app hay đăng xuất là bỏ hết.
   Bản giữ sẵn chỉ để hiện trước: chat.js vẫn hỏi lại máy chủ rồi vá vào, và chỉ khi máy chủ trả lời xong mới tính là đã đọc. */
import { S, ST } from './chung.js';
import { dangKhoa } from './khoaman.js';

/** d: câu trả lời của GET conv. luc: hỏi lúc nào. cu: từ lúc hỏi tới giờ cuộc này đã có gì đổi. tra: đúng nguyên câu máy chủ trả lời, không phải bản tự cất lúc rời cuộc. */
const GIU = 14, MOI = 5000, NHO = new Map(), DANG = new Map(), HEN = new Map();
/** Tin ghim của các cuộc đã mở: thanh ghim có mặt ngay từ đầu, khỏi hiện ra trễ đẩy tin xuống */
export const GHIM = new Map();
/** CAM: cuộc vừa bị ẩn hay không còn nữa, đừng cất lại cho tới khi máy chủ trả lời là đã hết ẩn */
const CAM = new Set(), duoc = c => !!c && !c.kin && c.type !== 2 && c.id?.split(':')[1] !== '2' && !CAM.has(c.id);
const boSan = id => { NHO.delete(id); DANG.delete(id); GHIM.delete(id); };
export const camSan = id => { CAM.add(id); boSan(id); }, hetCam = id => CAM.delete(id);
export const xoaSan = () => { NHO.clear(); DANG.clear(); GHIM.clear(); for (const h of HEN.values()) clearTimeout(h); HEN.clear(); };
/** Bản cất lúc rời một cuộc, hay câu trả lời vừa về */
export const catSan = (id, d, luc = Date.now(), cu = false, tra = false) => { if (!duoc(d.conv) || d.conv.id !== id || dangKhoa()) return; NHO.delete(id); NHO.set(id, { d, luc, cu, tra }); for (const k of NHO.keys()) { if (NHO.size <= GIU) break; NHO.delete(k); GHIM.delete(k); } };
export const laySan = id => { const x = NHO.get(id); return x && !dangKhoa() && ST?.accs.some(a => a.id === id.split(':')[0]) ? x.d : null; };
/** Tài khoản, cuộc đó vừa có tin, vừa bị sửa hay xoá: bản đang giữ và câu đang hỏi dở đều đã cũ. Không nói cuộc nào thì cũ hết. */
const cuSan = ids => { for (const M of [NHO, DANG]) for (const [id, x] of M) if (!ids || ids.includes(id)) x.cu = true; };
/** Bản này còn đúng không: chưa có gì báo đổi, tin cuối không cũ hơn và số chưa đọc không khác dòng ghi ở danh sách */
const dung = (id, x) => { const c = S.ds.find(c => c.id === id); return !!x && !x.cu && !(c && ((c.last_ts || 0) > (x.d.conv.last_ts || 0) || (c.unread || 0) !== (x.d.conv.unread || 0))); }, con = id => dung(id, NHO.get(id));
/** Hỏi trước tin của một cuộc. Hỏng thì thôi, không báo gì: lúc mở thật sẽ hỏi lại theo đường thường. */
export const xinSan = id => {
  const x = DANG.get(id); if (x && !x.cu) return x; if (!id || id === S.conv || !duoc({ id, kin: S.ds.find(c => c.id === id)?.kin }) || dangKhoa() || con(id) || navigator.onLine === false) return null;
  const o = { luc: Date.now(), cu: false }; o.p = fetch(`/api/conv?id=${encodeURIComponent(id)}`).then(r => (r.ok ? r.json() : null)).catch(() => null).then(d => { if (DANG.get(id) !== o) return null; DANG.delete(id); if (d?.conv) catSan(id, d, o.luc, o.cu, true); return o.cu ? null : d; }); DANG.set(id, o); return o;
};
/** Câu trả lời dùng luôn được cho lần mở này: đang hỏi dở, hoặc vừa hỏi xong mấy giây mà chưa có gì đổi. Không có thì trả null. */
export const layMoi = id => { const x = DANG.get(id); if (x && !x.cu && Date.now() - x.luc < MOI) return x; const y = NHO.get(id); if (y?.tra && dung(id, y) && Date.now() - y.luc < MOI) return { p: Promise.resolve(y.d), luc: y.luc }; return null; };
/** Hỏi trước nhiều cuộc, mỗi lần hai cuộc, cuộc đứng trước hỏi trước */
let luot = 0; export const xinNhieu = async ids => { const s = ++luot, L = [...new Set(ids)].filter(id => id && !con(id)); if (navigator.connection?.saveData) return; const chay = async () => { for (let id; (id = L.shift()) && s === luot && !document.hidden;) await xinSan(id)?.p; }; await Promise.all([chay(), chay()]); };
/** Cuộc có ảnh trên hàng vừa có tin mới: đợi một chút cho hết loạt tin rồi hỏi lại, mỗi cuộc nhiều nhất 8 giây một lần */
const henSan = id => { if (HEN.has(id) || document.hidden) return; HEN.set(id, setTimeout(() => { HEN.delete(id); if (!document.hidden) xinSan(id); }, Math.max(700, (NHO.get(id)?.luc || 0) + 8000 - Date.now()))); };
addEventListener('khoaman', () => { if (dangKhoa()) xoaSan(); });
/* Ngón tay chạm xuống một dòng là hỏi luôn, tới lúc nhấc tay thì tin đã trên đường về. Vuốt để cuộn thì trình duyệt báo thôi, khỏi hỏi. */
let hCham = 0; document.addEventListener('pointerdown', e => { const b = e.isPrimary && e.button === 0 && e.target.closest?.('#rows [data-a=mo]'), v = b && !b.dataset.r && b.dataset.v; clearTimeout(hCham); if (v) hCham = setTimeout(() => xinSan(v), e.pointerType === 'mouse' ? 0 : 45); }, { passive: true, capture: true });
document.addEventListener('pointercancel', () => clearTimeout(hCham), { passive: true, capture: true });
/* ---------- khung bong bóng: những cuộc đang có ảnh trên hàng ---------- */
/** Thứ tự từ trái sang, app báo (truycap.js). Mấy cuộc này hay được bấm nhất nên lúc nào cũng có sẵn tin mới nhất. */
let HANG = []; export const hang = () => HANG, datHang = l => { HANG = l; xinNhieu(l); };
document.addEventListener('visibilitychange', () => { if (!document.hidden && HANG.length) setTimeout(() => { if (!document.hidden) xinNhieu(HANG); }, 400); });
/** Lời báo từ máy chủ có đụng tới cuộc nào thì bản giữ sẵn của cuộc đó đã cũ */
let dem = 0; export const soDoi = () => dem; /* cuộc đang mở đã có bao nhiêu lần đổi */
export const nghiSan = (k, d) => { if (k === 'nap') return cuSan(); const ids = d.convs || (d.conv ? [d.conv] : []); if (!ids.length || k === 'go') return; if (ids.includes(S.conv)) dem++; cuSan(ids); if (k !== 'nhap') for (const id of ids) if (HANG.includes(id) && id !== S.conv) henSan(id); };
