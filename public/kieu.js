/* Kiểu chữ của tin đang soạn: đậm, nghiêng, màu, cỡ chữ, gạch đầu dòng. Chữ vẫn nằm trong ô soạn thường, kiểu giữ riêng thành [vị trí, độ dài, mã của Zalo].
   Tệp này không đụng tới màn hình nên thử được bằng node. */
/** Chữ mà nhìn vào không thấy gì: rỗng, dấu cách, ký tự ẩn. Hình có mã ghép ở giữa thì vẫn là có chữ. */
export const chuRong = s => /^[\s\p{Cc}\p{Default_Ignorable_Code_Point}\uFFFC\u2800]*$/u.test(String(s ?? ''));
export const MAU = { c_db342e: ['Đỏ', 'kd'], c_f27806: ['Cam', 'kc'], c_f7b503: ['Vàng', 'kv'], c_15a85f: ['Xanh', 'kl'] };
export const LOP = { b: 'kb', i: 'ki', u: 'ku', s: 'ks', ...Object.fromEntries(Object.entries(MAU).map(([k, v]) => [k, v[1]])) };
/** Cỡ chữ: Zalo ghi số điểm, chữ thường là 15 */
export const lopCua = k => LOP[k] || (/^f_\d/.test(k) ? (Number(k.slice(2)) >= 16 ? 'kto' : Number(k.slice(2)) <= 14 ? 'knh' : '') : '');
const nhom = k => (k.startsWith('c_') ? 'c' : k.startsWith('f_') ? 'f' : k.startsWith('lst_') ? 'lst' : k), laDong = k => k.startsWith('lst_') || k.startsWith('ind_');
/** Các dòng của chữ: [đầu, cuối], không tính dấu xuống dòng */
export const dongCua = t => { const o = []; let a = 0; for (;;) { const b = t.indexOf('\n', a); o.push([a, b < 0 ? t.length : b]); if (b < 0) return o; a = b + 1; } };
/** Gộp các đoạn dính nhau cùng kiểu, bỏ đoạn rỗng. Đoạn của cả dòng thì giữ kể cả khi dòng còn trống. */
const gon = st => {
  const o = [], M = Map.groupBy(st, x => x[2]); for (const [k, l] of M) { if (laDong(k)) { o.push(...l); continue; } let c = null; for (const [a, n] of l.filter(x => x[1] > 0).sort((x, y) => x[0] - y[0])) if (c && a <= c[0] + c[1]) c[1] = Math.max(c[1], a + n - c[0]); else o.push(c = [a, n, k]); } return o.sort((x, y) => x[0] - y[0]);
};
/** Bỏ các kiểu thoả dk khỏi đoạn [a, b) */
const bo = (st, a, b, dk) => st.flatMap(x => { const [p, n, k] = x, q = p + n; if (!dk(k) || q <= a || p >= b) return [x]; return [[p, a - p, k], [b, q - b, k]].filter(y => y[1] > 0); });
/** Đoạn [a, b) đã có trọn kiểu k chưa */
export const du = (st, a, b, k) => b > a && st.filter(x => x[2] === k).sort((x, y) => x[0] - y[0]).reduce((toi, [p, n]) => (p <= toi ? Math.max(toi, p + n) : toi), a) >= b;
/** Bật hoặc tắt một kiểu trên đoạn [a, b). Màu và cỡ thì thay cái cũ, k tận cùng bằng _ là trả về mặc định. Gạch đầu dòng tính theo cả dòng. */
export const dat = (st, chu, a, b, k) => {
  if (laDong(k)) { const D = dongCua(chu).filter(([x, y]) => y >= a && x <= b), co = ([x]) => st.some(s => s[2] === k && s[0] === x), het = D.every(co), dau = new Set(D.map(d => d[0])), l = st.filter(s => !(laDong(s[2]) && dau.has(s[0]))); return gon(het ? l : [...l, ...D.map(([x, y]) => [x, y - x, k])]); }
  if (b <= a) return st; const g = nhom(k), l = bo(st, a, b, x => nhom(x) === g); return gon(k.endsWith('_') || du(st, a, b, k) ? l : [...l, [a, b - a, k]]);
};
/** Bỏ mọi kiểu trên đoạn đang chọn, kể cả gạch đầu dòng của các dòng chạm tới */
export const xoaKieu = (st, chu, a, b) => { const D = new Set(dongCua(chu).filter(([x, y]) => y >= a && x <= b).map(d => d[0])); return gon(bo(st.filter(s => !(laDong(s[2]) && D.has(s[0]))), a, b, k => !laDong(k))); };
/** Chữ vừa đổi từ cu sang moi: chỗ khác nhau là [dau, cuoiCu) thành [dau, cuoiMoi). vt: con trỏ sau khi đổi, để đoán đúng khi chữ thêm vào giống chữ bên cạnh. */
export const khacNhau = (cu, moi, vt = moi.length) => { let s = 0; const m = Math.min(cu.length, moi.length); while (s < m && cu[cu.length - 1 - s] === moi[moi.length - 1 - s] && moi.length - 1 - s >= vt) s++; let d = 0; while (d < m - s && cu[d] === moi[d]) d++; while (s < m - d && cu[cu.length - 1 - s] === moi[moi.length - 1 - s]) s++; return [d, cu.length - s, moi.length - s]; };
/** Dời kiểu theo chữ vừa sửa. go: các kiểu đang bật sẵn cho chữ gõ thêm. Xuống dòng trong danh sách thì dòng mới cũng thuộc danh sách. */
export const sua = (st, cu, moi, vt, go = []) => {
  if (cu === moi) return st; const [d, c, m] = khacNhau(cu, moi, vt), lech = m - c, them = m - d;
  const D = dongCua(moi), dau = new Map(D), l = [];
  for (const [p, n, k] of st) {
    if (laDong(k)) { // dòng nào còn thì theo dòng đó
      const q = p <= d ? p : p >= c ? p + lech : -1; if (q < 0 || !dau.has(q)) continue; l.push([q, dau.get(q) - q, k]); if (d >= p && d <= p + n) for (const [x, y] of D) if (x > q && x <= m && x > d) l.push([x, y - x, k]); continue;
    }
    const q = p + n, a = p < d ? p : p >= c ? p + lech : m, b = q <= d ? q : q >= c ? q + lech : d; if (p >= d && q <= c && c > d) { if (them > 0 && p === d && q === c) l.push([d, them, k]); continue; } if (b > a) l.push([a, b - a, k]);
  }
  const kq = new Map(); for (const x of l) kq.set(laDong(x[2]) ? `d${x[0]}` : JSON.stringify(x), x); let r = gon([...kq.values()]); if (them > 0) for (const k of go) if (!du(r, d, m, k)) r = dat(r, moi, d, m, k); return r;
};
/** Phần kiểu nằm trong [tu, tu + n), để gửi sau khi cắt khoảng trắng đầu cuối. Dòng trống thì khỏi. */
export const cat = (st, tu, n) => (st || []).map(([a, b, k]) => [Math.max(a, tu) - tu, Math.min(a + b, tu + n) - Math.max(a, tu), k]).filter(x => x[1] > 0);
/** Dấu gõ như Telegram thành kiểu chữ của Zalo: **đậm**, __nghiêng__, ~~gạch ngang~~, ++gạch chân++. co là kiểu đã chọn sẵn trên s, vị trí được dời theo các dấu bị bỏ đi. Trả { text, st }. */
export function dinhDang(s, co = []) {
  const o = tach(s), vi = o.vi, dau = p => { let a = 0, b = vi.length; while (a < b) { const g = (a + b) >> 1; if (vi[g] < p) a = g + 1; else b = g; } return a; };
  const them = co.map(([a, n, k]) => { const d = dau(a); return [d, dau(a + n) - d, k]; }).filter(x => x[1] > 0); return { text: o.text, st: [...them, ...o.st] };
}
/** vi[k]: chữ thứ k của kết quả vốn nằm ở đâu trong s */
function tach(s, goc = 0) {
  const K = { '**': 'b', __: 'i', '~~': 's', '++': 'u' }, st = [], vi = []; let o = '', i = 0;
  while (i < s.length) {
    const d = s.slice(i, i + 2), k = K[d]; let j = -1;
    if (k && (i === 0 || /[\s(["'“]/.test(s[i - 1]) || K[s.slice(i - 2, i)]) && /\S/.test(s[i + 2] || '')) for (j = s.indexOf(d, i + 3); j > 0 && (/\s/.test(s[j - 1]) || /[\p{L}\p{N}]/u.test(s[j + 2] || '') || s.slice(i, j).includes('\n')); j = s.slice(i, j).includes('\n') ? -1 : s.indexOf(d, j + 1));
    if (j > 0) { const t = tach(s.slice(i + 2, j), goc + i + 2); st.push([o.length, t.text.length, k], ...t.st.map(([a, b, c]) => [a + o.length, b, c])); o += t.text; for (const v of t.vi) vi.push(v); i = j + 2; } else { vi.push(goc + i); o += s[i++]; }
  }
  return { text: o, st, vi };
}

/** Gõ tiếng Việt thì bộ gõ xoá vài chữ rồi viết lại, nên nhớ kiểu của phần vừa bị xoá ở cuối đoạn để chữ viết lại không mất kiểu.
    B = { go: kiểu bật sẵn cho chữ sắp gõ, noi: phần vừa xoá } được sửa tại chỗ. Trả danh sách kiểu mới. */
export const theo = (B, st, cu, moi, vt) => {
  if (cu === moi) return st; const [d, c, m] = khacNhau(cu, moi, vt), N = B.noi && B.noi.vt === d && c === d ? B.noi : null, r = sua(st, cu, moi, vt, [...B.go, ...(N ? N.k : [])]);
  if (m === d) B.noi = { k: [...new Set(st.filter(([p, n, k]) => !laDong(k) && p < c && p + n >= c).map(x => x[2]).concat(B.noi?.vt === c ? B.noi.k : []))], vt: d, con: c - d + (B.noi?.vt === c ? B.noi.con : 0) }; else B.noi = N && N.con > m - d ? { k: N.k, vt: m, con: N.con - (m - d) } : null; return r;
};
/** Bật tắt một kiểu cho chữ sắp gõ */
export const batGo = (go, k) => { const g = nhom(k), co = go.includes(k); return [...go.filter(x => nhom(x) !== g), ...(co || k.endsWith('_') ? [] : [k])]; };
