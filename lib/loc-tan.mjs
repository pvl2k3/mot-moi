// Chữ của tin Telegram có hẹn giờ tự xoá không bao giờ nằm trong kho trên Telegram. Tin đã thu hồi cũng vậy, kể từ lúc người dùng bật mục đó (bảng xoak).
// Nhật ký của SQLite ghi cả giá trị cũ, nên không che ở đây thì lúc tin bị xoá, chữ cũ lại đi lên thêm một lần nữa. Tệp này che nhật ký thay đổi và bản chụp trước khi gửi đi.
import { mot } from './norm.mjs';
import { so } from './loc-mess.mjs';

/** Tin tự xoá xoá xong thì để lại dấu này ở cột x: chỗ khác còn trích chữ của nó thì vẫn biết mà che */
export const TAN = '{"tan":1}';
/** Cột có chữ của tin, và giá trị thay vào khi che */
const CHE = { msg: { text: '', x: '{}', reply: null }, chu: { text: '' }, ocr: { kq: null }, tep: { name: null }, goc: { c: null, ext: null }, ghi: { ten: '', chu: null }, viec: { quote: null }, gui: { text: '', x: '{}' }, nhapd: { x: '{}' }, cho: { y: '' }, conv: { last: '' }, dich: { kq: '' } };
/** Cột JSON có trích chữ của tin, chỗ trích nào cũng ghi kèm số của tin */
const TRICH = { chat: ['src'], viec: ['src', 'bc'], viecx: ['ngo'], viecd: ['bc'], gui: ['x'], nhapd: ['x'] };
/** Dòng đi kèm một tin, và dòng của một cuộc có thể mang chữ của tin tự xoá trong cuộc đó (tin mình gửi từ app, bản nháp, câu tóm việc đang chờ) */
const THEO_R = new Set(['chu', 'ocr', 'tep', 'goc', 'cx', 'tan', 'boc', 'sao', 'luu']), THEO_CUOC = new Set(['gui', 'nhapd', 'cho']);

/** Một nhóm giá trị của dòng nhật ký, giữ nguyên khúc byte. undefined là cột không có trong nhật ký. */
function o(b, p, n) {
  const l = []; for (let k = 0; k < n; k++) {
    const a = p.i, t = b[p.i++]; if (t === 0) { l.push(undefined); continue; } if (t === 1 || t === 2) p.i += 8; else if (t === 3 || t === 4) { const d = so(b, p); p.i += d; l.push({ t, v: p.i - d, b: b.subarray(a, p.i), z: p.i }); if (p.i > b.length) throw new Error('nhật ký bị cụt'); continue; } else if (t !== 5) throw new Error(`nhật ký có kiểu lạ ${t}`);
    if (p.i > b.length) throw new Error('nhật ký bị cụt'); l.push({ t, v: a + 1, b: b.subarray(a, p.i), z: p.i });
  } return l;
}
const doc = (b, x) => (x.t === 1 ? Number(b.readBigInt64BE(x.v)) : x.t === 3 ? b.toString('utf8', x.v, x.z) : null);
/** Gói một giá trị theo dạng của nhật ký */
const goi = v => { if (v === null) return Buffer.from([5]); if (typeof v === 'number') { const b = Buffer.alloc(9); b[0] = 1; b.writeBigInt64BE(BigInt(v), 1); return b; } const s = Buffer.from(v), d = [s.length & 127]; for (let n = s.length >>> 7; n; n >>>= 7) d.unshift((n & 127) | 128); return Buffer.concat([Buffer.from([3, ...d]), s]); };
/** Xoá chữ trích trong một cột JSON ở những chỗ trích tin bị che. la(r): tin này có bị che không */
export const cheTrich = (s, la) => {
  if (!s || !/"(r|trich)":\s*\d/.test(s)) return s; const v = JSON.parse(s); let doi = false;
  const di = x => { if (!x || typeof x !== 'object') return; if (!Array.isArray(x)) { if (typeof x.r === 'number' && la(x.r)) for (const k of ['x', 'text', 'chu', 'quote']) if (typeof x[k] === 'string' && x[k]) { x[k] = ''; doi = true; } if (typeof x.trich === 'number' && x.trichChu && la(x.trich)) { x.trichChu = ''; doi = true; } } for (const y of Object.values(x)) di(y); };
  di(v); return doi ? JSON.stringify(v) : s;
};
const cheKhung = p => JSON.stringify({ ...JSON.parse(p), text: '' });

/** Bộ lọc cho một lượt lấy nhật ký. Trả null khi kho không có gì phải che, để máy không có tin tự xoá thì không tốn gì. */
export function locTan(kho) {
  if (!kho.get('tan.co') && !kho.q('SELECT 1 FROM xoak LIMIT 1').get()) return null;
  const q = s => kho.q(s), nho = new Map(), M = q('SELECT m.kind,m.x,(SELECT 1 FROM tan t WHERE t.r=m.r) tan,(SELECT 1 FROM xoak k WHERE k.r=m.r) xoa FROM msg m WHERE m.r=?');
  /** 0: để nguyên. 1: đã thu hồi, chỉ giữ dòng trống. 2: còn hẹn giờ tự xoá, không đưa lên. 3: tự xoá xong rồi. */
  const muc = r => { if (typeof r !== 'number') return 0; let k = nho.get(r); if (k === undefined) { const m = M.get(r); nho.set(r, k = !m ? 0 : m.tan ? 2 : m.xoa ? 1 : m.kind === 'undo' && m.x === TAN ? 3 : 0); } return k; };
  let cuocT = null; const cuoc = new Map(), laCuoc = c => { if (!/^t\d+:/.test(c || '')) return false; cuocT ??= new Set(q('SELECT DISTINCT m.conv FROM tan t CROSS JOIN msg m ON m.r=t.r').all().map(x => x.conv)); if (!cuoc.has(c)) cuoc.set(c, cuocT.has(c) || !!q("SELECT 1 FROM msg WHERE conv=? AND kind='undo' AND x=? LIMIT 1").get(c, TAN)); return cuoc.get(c); };
  const cuoiAn = c => { const k = muc(q("SELECT r FROM msg WHERE conv=? AND kind<>'undo' ORDER BY ts DESC, r DESC LIMIT 1").get(c)?.r); return k === 1 || k === 2; };
  const nk = (bang, buf) => {
    const C = CHE[bang] || {}, J = TRICH[bang] || [], K = [...new Set([...Object.keys(C), ...J])]; if (!K.length && !THEO_R.has(bang) && bang !== 'nv') return buf;
    const cot = q(`SELECT name FROM pragma_table_info('${bang}') ORDER BY cid`).all().map(c => c.name), vi = c => cot.indexOf(c), xet = ['id', 'conv', 'r'].filter(c => cot.includes(c)), theo = cot.includes('r') && (THEO_R.has(bang) || ['msg', 'ghi', 'nv', 'cho', 'viec'].includes(bang)), b = Buffer.from(buf.buffer, buf.byteOffset, buf.length), p = { i: 0 }, giu = []; let n = 0, pk = [], dong = 0;
    while (p.i < b.length) {
      const a = p.i, viec = b[p.i]; if (viec === 0x54) { p.i++; n = so(b, p); pk = [...b.subarray(p.i, p.i + n)].map(Boolean); p.i += n; const z = b.indexOf(0, p.i); if (z < 0 || n !== cot.length || b.toString('utf8', p.i, z) !== bang) throw new Error(`nhật ký không khớp bảng ${bang}`); p.i = z + 1; giu.push(b.subarray(a, p.i)); continue; }
      p.i += 2; if (!n || ![9, 18, 23].includes(viec)) throw new Error('nhật ký có việc lạ'); const cu = viec === 18 ? null : o(b, p, n), moi = viec === 9 ? null : o(b, p, n), dc = new Map(), dm = new Map(); let song;
      const lay = c => { const i = vi(c), x = moi?.[i] || cu?.[i]; if (x) return doc(b, x); song ??= q(`SELECT ${xet.join()} FROM ${bang} WHERE ${cot.filter((_, i) => pk[i]).map(x => `${x}=?`).join(' AND ')}`).get(...cu.filter((_, i) => pk[i]).map(x => doc(b, x))) || {}; return song[c]; }, co = c => moi?.[vi(c)], dat = (c, v) => { if (co(c)) dm.set(vi(c), v); };
      if (cu) for (const c of K) if (cu[vi(c)] && !pk[vi(c)]) dc.set(vi(c), ''); // giá trị cũ chỉ để đối chiếu, lúc dựng lại không cần tới
      let bo = bang === 'dich' && viec !== 9; // bản dịch nhớ tạm không biết là của tin nào nên không đưa lên, mất thì dịch lại
      if (moi && !bo) {
        const k = theo ? muc(lay('r')) : 0;
        if (bang === 'msg') {
          if (k === 2) { bo = viec === 18; for (const c in C) dat(c, C[c]); }
          else if (k === 1) { for (const [c, v] of Object.entries({ kind: 'undo', ...C, del: 1 })) { dm.set(vi(c), v); if (cu) dc.set(vi(c), ''); } } // ghi đè cả lúc nhật ký chỉ có dấu thu hồi, để dựng lại thì chữ đã lên từ trước cũng mất theo
          else if (co('reply')?.t === 3) { const s = lay('reply'), x = JSON.parse(s); if (x.text && [1, 2, 3].includes(muc(kho.gocTrich(lay('conv'), lay('r'), x)?.r))) dat('reply', cheKhung(s)); }
        }
        else if (THEO_R.has(bang)) { if (k === 1 || k === 2) { bo = viec === 18; for (const c in C) dat(c, C[c]); } }
        else {
          if (THEO_CUOC.has(bang) && laCuoc(lay('conv'))) { bo = viec === 18; for (const c in C) dat(c, C[c]); }
          else if (k) { for (const c in C) dat(c, C[c]); if (k === 2 && bang !== 'cho') dat('r', null); } // số tin không có trong kho thì sau này trỏ nhầm sang tin khác
          if (bang === 'conv' && co('last') && cuoiAn(lay('id'))) dat('last', '');
          for (const c of J) if (co(c)?.t === 3 && !dm.has(vi(c))) { const s = lay(c), t = cheTrich(s, muc); if (t !== s) dat(c, t); }
        }
      }
      if (bo) continue; dong++; if (!dc.size && !dm.size) { giu.push(b.subarray(a, p.i)); continue; }
      const ghi = (l, d) => l && l.map((x, i) => (d.has(i) ? goi(d.get(i)) : x ? x.b : Buffer.from([0]))); giu.push(b.subarray(a, a + 2), ...(ghi(cu, dc) || []), ...(ghi(moi, dm) || []));
    }
    return dong ? Buffer.concat(giu) : Buffer.alloc(0);
  };
  return { nk, chuoi: s => cheTrich(s, muc) };
}

/** Tính lại dòng cuối của một cuộc trong bản sao của kho, như tinhLai1 của kho đang chạy */
export const tinhCuoi = d => { const L = d.prepare("SELECT ts,who,self,kind,text FROM msg WHERE conv=? AND kind<>'undo' ORDER BY ts DESC, r DESC LIMIT 1"), G = d.prepare("UPDATE conv SET last_ts=?,last=?,last_who=?,last_self=?,n=(SELECT count(*) FROM msg WHERE conv=? AND kind<>'undo') WHERE id=?"); return id => { const l = L.get(id); G.run(l?.ts || 0, l ? mot(l).slice(0, 200) : '', l?.who || '', l?.self || 0, id, id); }; };

/** Che bản chụp trước khi gói. tan, xoa: số các tin phải che theo kho đang chạy, lấy sau khi chép xong. */
export function locTanAnh(d, { tan = [], xoa = [] } = {}) {
  d.exec('DROP TABLE IF EXISTS xoak'); if (!d.prepare("SELECT 1 FROM kv WHERE k='tan.co'").get() && !tan.length && !xoa.length) return;
  d.exec('CREATE TEMP TABLE che(r INTEGER PRIMARY KEY, m INT)'); d.prepare("INSERT INTO che SELECT r,3 FROM msg WHERE kind='undo' AND x=?").run(TAN); const G = d.prepare('INSERT OR REPLACE INTO che(r,m) VALUES(?,?)'); for (const r of xoa) G.run(r, 1); for (const r of tan) G.run(r, 2); d.exec('INSERT OR REPLACE INTO che SELECT r,2 FROM tan');
  const la = new Set(d.prepare('SELECT r FROM che').all().map(x => x.r)); if (!la.size) { d.exec('DROP TABLE che; DELETE FROM dich'); return; }
  const A = Map.groupBy(d.prepare('SELECT m.conv,m.id,m.ts,m.text FROM che c CROSS JOIN msg m ON m.r=c.r').all(), m => m.conv), gon = s => String(s || '').replace(/\s+/g, ' ').trim(), T = d.prepare('UPDATE msg SET reply=? WHERE r=?');
  for (const [conv, l] of A) {
    const ma = new Set(l.map(m => m.id)), dau = `${conv.split(':')[0]}:`, sua = [];
    for (const m of d.prepare('SELECT r,reply FROM msg WHERE conv=? AND reply IS NOT NULL').iterate(conv)) { const p = JSON.parse(m.reply); if (p.text && (p.g && ma.has(dau + p.g) || p.t && l.some(x => Math.abs(x.ts - p.t) <= 3000 && (!x.text || gon(x.text).startsWith(gon(p.text)))))) sua.push([cheKhung(m.reply), m.r]); }
    for (const x of sua) T.run(...x);
  }
  for (const b of THEO_R) d.exec(`DELETE FROM ${b} WHERE r IN (SELECT r FROM che WHERE m<3)`);
  for (const b of THEO_CUOC) d.exec(`DELETE FROM ${b} WHERE conv IN (SELECT m.conv FROM che c CROSS JOIN msg m ON m.r=c.r WHERE c.m>1)`);
  d.exec("UPDATE cho SET y='' WHERE r IN (SELECT r FROM che); UPDATE viec SET quote=NULL WHERE r IN (SELECT r FROM che); UPDATE ghi SET ten='',chu=NULL WHERE r IN (SELECT r FROM che); DELETE FROM dich"); for (const b of ['viec', 'nv', 'ghi']) d.exec(`UPDATE ${b} SET r=NULL WHERE r IN (SELECT r FROM che WHERE m=2)`);
  for (const [b, k, C] of [...Object.entries(TRICH).map(([b, C]) => [b, b === 'nhapd' ? 'conv' : 'id', C]), ['kv', 'k', ['v']]]) for (const c of C) for (const x of d.prepare(`SELECT ${k} k,${c} v FROM ${b} WHERE ${c} LIKE '%"r":%' OR ${c} LIKE '%"trich":%'`).all()) { const v = cheTrich(x.v, r => la.has(r)); if (v !== x.v) d.prepare(`UPDATE ${b} SET ${c}=? WHERE ${k}=?`).run(v, x.k); }
  d.exec(`DELETE FROM msg WHERE r IN (SELECT r FROM che WHERE m=2); UPDATE msg SET kind='undo',text='',x=CASE WHEN x='${TAN}' THEN x ELSE '{}' END,reply=NULL,del=1 WHERE r IN (SELECT r FROM che WHERE m=1); DROP TABLE che`); const cuoi = tinhCuoi(d); for (const c of A.keys()) cuoi(c);
}
