/* Messenger: ba thứ không phải người mà vẫn gọi được bằng @, giống trong Messenger: hỏi Meta AI, báo cho cả nhóm, gửi mà không hiện thông báo.
   Tệp này không đụng tới màn hình nên thử được bằng node. Máy chủ và trình duyệt dùng chung. */
import { MUC } from './tach.js';

export const META_AI = '156025504001094';
export const KIN_AI = 'Cuộc này mã hoá đầu cuối nên app chưa hỏi Meta AI ở đây được. Hỏi ở nhóm không mã hoá, hoặc ở cuộc riêng với Meta AI.';
/** loai: ai, nhom, im. tk: các cách gõ để tìm ra (không dấu). du: gõ đúng y như vậy là chắc chắn muốn gọi nó, không phải tìm người. re: chữ mà gõ tay đủ thì cũng tính, khỏi phải chọn trong bảng. */
const L = [
  { uid: META_AI, loai: 'ai', name: 'Meta AI', phu: 'Hỏi Meta AI', hinh: 'hoi', tk: ['meta ai', 'ai'], du: ['meta ai', 'ai'], re: 'Meta AI' },
  { uid: '-1', loai: 'nhom', name: 'mọi người', phu: 'Báo cho cả nhóm', hinh: 'nguoi', tk: ['moi nguoi', 'nguoi', 'all', 'everyone', 'tat ca'], du: ['mọi người', 'moi nguoi', 'all', 'everyone', 'tất cả', 'tat ca'], re: 'mọi người|all|everyone' },
  { uid: '-2', loai: 'im', name: 'im lặng', phu: 'Gửi mà không hiện thông báo', hinh: 'tat', tk: ['im lang', 'lang', 'silent'], du: ['im lặng', 'im lang', 'silent'], re: 'im lặng|silent' },
].map(v => ({ ...v, re: new RegExp(`(?<=^|[\\s([{"'“‘«])@(${v.re})(?![\\p{L}\\p{N}\\p{M}_]|[.\\-/@][\\p{L}\\p{N}])`, 'giu') })); // sau chữ mà còn .vn, -hands, /abc thì là tên trang, tên tài khoản chứ không phải gọi
/** Trong cuộc c gọi được những gì. Một với một thì không có "cả nhóm", đang nói chuyện với chính Meta AI thì không cần gì. */
const cua = c => (c.id.endsWith(`:${META_AI}`) ? [] : L.filter(v => c.type === 1 || v.uid !== '-1'));
/** Chỗ này nằm trong một đường dẫn */
export const trongLink = (t, p) => /(?:^|[^\p{L}\p{N}])(?:https?:\/\/|www\.)\S*$/iu.test(t.slice(Math.max(0, p - 2100), p));
/** Các chỗ gọi trong chữ t, chữ hoa chữ thường như nhau: [{ vt, dai, uid, ten, loai }] */
export const timGoi = (c, t) => (t.includes('@') ? cua(c).flatMap(v => [...t.matchAll(v.re)].filter(m => !trongLink(t, m.index)).map(m => ({ vt: m.index, dai: m[0].length, uid: v.uid, ten: m[1], loai: v.loai }))) : []);
/** Các mục cho bảng @. k: chữ đang gõ sau dấu @, không dấu. kin: cuộc mã hoá đầu cuối, ở đó app chưa hỏi Meta AI được, chỉ hiện ra khi người dùng tìm đúng nó. */
export const mucGoi = (c, kin, k) => cua(c).map(v => (kin && v.uid === META_AI ? { ...v, phu: 'Cuộc này mã hoá, app chưa hỏi được', tat: 1 } : v)).filter(v => (k ? v.tk.some(t => t.startsWith(k)) : !v.tat));
/** Xếp chung với người trong nhóm. Mới gõ @ thì ba mục này đứng đầu. Đang gõ dở mà có người khớp chữ đó thì người đứng trước, để bấm Enter không lỡ gọi cả nhóm. Mục đang tắt luôn đứng cuối. go: chữ đang gõ, còn nguyên dấu, để gõ tìm "Ái" hay "Lăng" không ra Meta AI hay im lặng. */
export const xepGoi = (ms, ng, go) => { const g = go.normalize('NFC').trim().toLowerCase(), dau = v => !v.tat && (!g || v.du.includes(g) || !ng.length); return [...ms.filter(dau), ...ng, ...ms.filter(v => !dau(v))]; };
/** Gõ tay đủ chữ mà không chọn trong bảng thì vẫn tính là gọi. Trả về các tag cần thêm. */
export const tuGoi = (c, t, tag = []) => { const G = timGoi(c, t), co = new Set(tag.filter(x => t.includes(`@${x.ten}`)).map(x => x.uid)); return G.filter(g => !co.has(g.uid) && co.add(g.uid)).map(g => ({ uid: g.uid, ten: g.ten })); };
/** Vì sao tin này không gửi im lặng được. Facebook đánh dấu im lặng trên từng tin, mà tệp và chữ quá dài thì đi thành nhiều tin: các tin kia vẫn hiện thông báo như thường. '' là gửi được. */
export const vuongIm = (t, tag, tep) => (!(tag || []).some(x => x.uid === '-2' && t.includes(`@${x.ten}`)) ? '' : tep ? 'Ảnh và tệp chưa gửi im lặng được, người nhận vẫn thấy thông báo. Gửi chữ riêng, còn ảnh, tệp thì bỏ @im lặng ra rồi gửi.' : t.length > MUC.f[0] ? `Tin im lặng dài tối đa ${MUC.f[0].toLocaleString('vi-VN')} chữ, tin này ${t.length.toLocaleString('vi-VN')} chữ. Tách bớt ra giúp.` : '');
