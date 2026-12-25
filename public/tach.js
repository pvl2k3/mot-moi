/* Tách tin dài thành nhiều tin vừa mức mỗi nền tảng nhận. Máy chủ dùng để gửi, trình duyệt dùng để báo trước và vẽ khung chờ, nên chỉ có một bản.
   Tệp này không đụng tới màn hình nên thử được bằng node. */
import { cat } from './kieu.js';

/** [mức, đếm theo byte]. Zalo: 3.000 byte, đúng số ghi trong chat.zalo.me, khoảng 2.200 chữ có dấu. Telegram nhận 4.096 ký tự, Messenger 20.000, WeChat 16 KB (mức của tin có trích dẫn), chừa lại một ít. Mail thì không tách. */
export const MUC = { z: [3000, true], t: [4000, false], f: [19_000, false], w: [16_000, true] };
/** Một lượt gửi dài nhất, bằng mức của Zalo */
export const DAI = 150_000;
const nang = c => (c < 0x80 ? 1 : c < 0x800 ? 2 : c > 0xffff ? 4 : 3);
export const byte = s => { let n = 0; for (const x of s) n += nang(x.codePointAt(0)); return n; };
export const vua = (s, muc) => !muc || s.length * (muc[1] ? 3 : 1) <= muc[0] || (muc[1] ? byte(s) : s.length) <= muc[0];

/** Tin bắt đầu ở a thì dừng ở đâu: chỗ xuống dòng gần mức nhất, không có thì hết câu, hết ý, rồi tới khoảng trắng. tranh: những đoạn không được cắt ngang, như tên được nhắc. */
const dung = (s, a, [muc, theoByte], tranh) => {
  let i = a, n = 0; while (i < s.length) { const c = s.codePointAt(i), d = c > 0xffff ? 2 : 1; n += theoByte ? nang(c) : d; if (n > muc) break; i += d; } if (i >= s.length) return s.length;
  const day = a + Math.floor((i - a) / 3), duoc = p => !tranh.some(([x, y]) => p > x && p < y);
  for (let p = i; p > day; p--) if (s[p] === '\n' && duoc(p)) return p;
  for (const R of [/[.!?…]/, /[;:,)]/, /[^]/]) for (let p = i; p > day; p--) if (/\s/.test(s[p]) && R.test(s[p - 1]) && duoc(p)) return p;
  // Một chuỗi dài không có chỗ nghỉ: đành cắt ngang, nhưng không cắt đôi dấu thanh hay biểu cảm
  const dinh = p => /[\udc00-\udfff]/.test(s[p]) || /^[\p{M}\u200d\u{1f3fb}-\u{1f3ff}]/u.test(String.fromCodePoint(s.codePointAt(p))) || s[p - 1] === '\u200d' || !duoc(p); for (let p = i; p > day; p--) if (!dinh(p)) return p; return i;
};
/** Các đoạn [đầu, cuối) của s, đã bỏ khoảng trắng ở hai đầu mỗi đoạn nhưng giữ thụt lề của dòng đầu */
export const tach = (s, muc, tranh = []) => {
  if (vua(s, muc)) return s ? [[0, s.length]] : []; const o = []; let a = 0;
  while (a < s.length) { const p = dung(s, a, muc, tranh); let b = p; while (b > a && /\s/.test(s[b - 1])) b--; if (b > a) o.push([a, b]); const m = /^\s*\n|^\s+/.exec(s.slice(p, p + 2000)); a = p + (m ? m[0].length : 0); } return o;
};
/** Mọi chỗ nhắc tên trong chữ: [đầu, cuối, tag], theo thứ tự. Tên dài xét trước để "@Bình Kho" không bị cắt thành "@Bình"; tên dính liền chữ sau thì chỉ tính khi không có chỗ nào đứng riêng. Hai người trùng tên thì chỗ đầu là người chọn trước. */
export const viTri = (text, tag) => {
  const M = [], trong = (p, e) => !M.some(([a, b]) => p < b && a < e), chu = i => i < text.length && /[\p{L}\p{N}\p{M}]/u.test(String.fromCodePoint(text.codePointAt(i)));
  const T = new Map(); for (const t of tag || []) if (t.ten) (T.get(t.ten) || T.set(t.ten, []).get(t.ten)).push(t);
  for (const [ten, G] of [...T].sort((a, b) => b[0].length - a[0].length)) { const k = `@${ten}`; let co = 0, dau = -1; for (let p = text.indexOf(k); p >= 0; p = text.indexOf(k, p + 1)) { const e = p + k.length; if (!trong(p, e)) continue; if (chu(e)) { if (dau < 0) dau = p; continue; } M.push([p, e, G[Math.min(co++, G.length - 1)]]); } if (!co && dau >= 0) M.push([dau, dau + k.length, G[0]]); }
  return M.sort((a, b) => a[0] - b[0]);
};
/** Chia chữ cùng kiểu chữ và tên được nhắc. Mỗi phần: { text, st, tag, nhac: [{ pos, len, uid }], con: phần chưa gửi { text, st, tag } } */
export const chia = (text, st, tag, muc) => {
  const M = viTri(text, tag), co = l => (l.length ? l : undefined);
  return tach(text, muc, M).map(([a, b], j, L) => { const n = L[j + 1]?.[0] ?? text.length, m = M.filter(x => x[0] >= a && x[1] <= b); return { text: text.slice(a, b), st: cat(st, a, b - a), tag: [...new Set(m.map(x => x[2]))], nhac: m.map(([x, y, t]) => ({ pos: x - a, len: y - x, uid: t.uid })), con: { text: text.slice(n), st: co(cat(st, n, text.length - n)), tag: co([...new Set(M.filter(x => x[0] >= n).map(x => x[2]))]) } }; });
};
