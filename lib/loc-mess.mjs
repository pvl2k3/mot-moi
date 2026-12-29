// Chuyện gia đình, bạn bè trên Messenger không bao giờ nằm trong bản chép lên Telegram. Tệp này lọc nhật ký thay đổi và bản chụp trước khi gửi đi.
// Nhật ký là định dạng changeset của SQLite (https://www.sqlite.org/sessionintro.html): đọc từng dòng, dòng nào thuộc tài khoản Messenger thì bỏ. Gặp chỗ lạ thì không gửi gì, thà thiếu còn hơn lộ.
const CUOC = /^f\d:/, TK = /^f\d$/, NGUOI = /^f:/; // cột nguoi là khoá của ghi chú riêng (lib/ghi-nguoi.mjs)
/** Khoá kv có tên một tài khoản Messenger, ví dụ f1.uid, cu:f1:0:123 */
export const KV_MESS = /(^|[:.])f\d([:.]|$)/;

export const so = (b, p) => { let v = 0; for (let i = 0; i < 9; i++) { const c = b[p.i++]; if (c === undefined) throw new Error('nhật ký bị cụt'); if (i === 8) return v * 256 + c; v = v * 128 + (c & 127); if (!(c & 128)) return v; } return v; };
/** Một nhóm giá trị của dòng. undefined là cột không có trong nhật ký. */
function dong(b, p, n) {
  const o = []; for (let k = 0; k < n; k++) {
    const t = b[p.i++]; if (t === 0) o.push(undefined); else if (t === 5) o.push(null); else if (t === 1) { o.push(Number(b.readBigInt64BE(p.i))); p.i += 8; } else if (t === 2) { o.push(b.readDoubleBE(p.i)); p.i += 8; }
    else if (t === 3 || t === 4) { const d = so(b, p); if (p.i + d > b.length) throw new Error('nhật ký bị cụt'); o.push(t === 3 && d < 4096 ? b.toString('utf8', p.i, p.i + d) : ''); p.i += d; } else throw new Error(`nhật ký có kiểu lạ ${t}`);
  } return o;
}
/** Bỏ các dòng của Messenger khỏi nhật ký một bảng. q: chuẩn bị câu lệnh trên kho đang chạy. */
export function locNk(q, bang, buf) {
  const cot = q(`SELECT name FROM pragma_table_info('${bang}') ORDER BY cid`).all().map(c => c.name), xet = ['id', 'conv', 'acc', 'r', 'nguoi'].filter(c => cot.includes(c)); if (!xet.length) return buf;
  const b = Buffer.from(buf.buffer, buf.byteOffset, buf.length), p = { i: 0 }, giu = [], nho = new Map(), laR = r => { if (r === null || r === undefined) return false; if (!nho.has(r)) { const c = q('SELECT conv FROM msg WHERE r=?').get(r)?.conv; nho.set(r, c === undefined ? null : CUOC.test(c)); } return nho.get(r); };
  let n = 0, pk = [], dau = null;
  while (p.i < b.length) {
    if (b[p.i] === 0x54) { const a = p.i++; n = so(b, p); pk = [...b.subarray(p.i, p.i + n)].map(Boolean); p.i += n; const z = b.indexOf(0, p.i); if (z < 0 || n !== cot.length || b.toString('utf8', p.i, z) !== bang) throw new Error(`nhật ký không khớp bảng ${bang}`); p.i = z + 1; dau = b.subarray(a, p.i); giu.push(dau); continue; }
    const a = p.i, viec = b[p.i]; p.i += 2; if (!dau || ![9, 18, 23].includes(viec)) throw new Error('nhật ký có việc lạ'); const cu = viec === 18 ? [] : dong(b, p, n), moi = viec === 9 ? [] : dong(b, p, n), g = c => [cu[cot.indexOf(c)], moi[cot.indexOf(c)]].filter(v => v !== undefined);
    let thieu = null; const xem = c => { const v = g(c); if (v.length || viec !== 23) return v; thieu ??= q(`SELECT ${xet.join()} FROM ${bang} WHERE ${cot.filter((_, i) => pk[i]).map(x => `${x}=?`).join(' AND ')}`).get(...cu.filter((_, i) => pk[i])) || { mat: true }; return thieu.mat ? [] : [thieu[c]]; };
    const la = xet.some(c => xem(c).some(v => (c === 'r' ? bang !== 'msg' && (laR(v) || (viec === 9 && v !== null && laR(v) === null)) : c === 'acc' ? TK.test(v ?? '') : c === 'nguoi' ? NGUOI.test(v ?? '') : CUOC.test(v ?? '')))) || !!thieu?.mat; // dòng đã xoá mà không còn biết của ai thì cũng bỏ
    if (!la) giu.push(b.subarray(a, p.i));
  }
  return giu.length > 1 ? Buffer.concat(giu) : Buffer.alloc(0);
}
/** Bỏ mọi dòng của Messenger khỏi bản chụp */
export function locKho(d) {
  if (d.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='ngchu'").get()) d.exec("DELETE FROM ngchu WHERE nguoi GLOB 'f:*'"); // ghi chú về người trên Messenger còn lại cả khi đã gỡ tài khoản cuối cùng
  if (!d.prepare("SELECT 1 FROM acc WHERE kind='mess' LIMIT 1").get()) return; const B = d.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name<>'msg'").all().map(t => t.name);
  for (const b of B) { const cot = d.prepare(`SELECT name FROM pragma_table_info('${b}')`).all().map(c => c.name), dk = [...['id', 'conv'].filter(c => cot.includes(c)).map(c => `${c} GLOB 'f[0-9]:*'`), ...(cot.includes('acc') ? ["acc GLOB 'f[0-9]'"] : []), ...(cot.includes('nguoi') ? ["nguoi GLOB 'f:*'"] : []), ...(cot.includes('r') ? ["r IN (SELECT r FROM msg WHERE conv GLOB 'f[0-9]:*')"] : [])]; if (dk.length) d.exec(`DELETE FROM ${b} WHERE ${dk.join(' OR ')}`); }
  d.exec("DELETE FROM msg WHERE conv GLOB 'f[0-9]:*'; DELETE FROM acc WHERE kind='mess'"); const x = d.prepare('DELETE FROM kv WHERE k=?'); for (const { k } of d.prepare('SELECT k FROM kv').all()) if (KV_MESS.test(k)) x.run(k);
}
