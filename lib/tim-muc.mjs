
// Ô tìm chia mục như Zalo: Người và nhóm, Tin nhắn, Tệp (theo tên), Chữ trong tệp (nội dung PDF, Word, Excel, chữ trong ảnh).
// Chỉ mục tìm chữ có ba cột: norm (chữ của tin, tên tệp), who (người gửi), them (chữ đọc được bên trong tệp, ảnh, tiếng nói). Mỗi mục hỏi đúng cột của nó.
import { bocDuoc } from './boc.mjs';
import { Kho } from './kho.mjs';
import { flat, words } from './norm.mjs';
import { dkNguoi, KHOA } from './ten.mjs';
import { nhomTep } from '../public/loaitep.js';

const LOI = (st, t) => Object.assign(new Error(t), { st }), TRAN = 100;
/** Đếm tới đây là dừng, hơn nữa thì hiện 99+ */
export const DEM_TOI = TRAN;
const LOAITIN = { chu: ['text'], anh: ['photo', 'video'], link: ['link'], thoai: ['voice', 'call'], thu: ['mail'] }, LOAICHU = { anh: ['photo'], tep: ['file', 'mail'] };
const DAUMUC = /\[(?:Trang \d+|Sheet [^\]\n]*|Tệp \d+)\]/g;

/* ---------- đoạn chữ quanh chỗ khớp ---------- */
/** Bỏ dấu, chữ thường mà vẫn giữ nguyên từng vị trí, để chỗ khớp trên bản bỏ dấu cũng là chỗ khớp trên bản gốc */
export const phang1 = s => { const f = flat(s); return f.length === s.length ? f : Array.from(s, c => flat(c).padEnd(c.length, '\u0001').slice(0, c.length)).join(''); };
const mauCum = (w, co = 'u') => new RegExp(`(?<![\\p{L}\\p{N}])${w.join('[^\\p{L}\\p{N}]+')}`, co), CHU = /[\p{L}\p{N}]/u;
const moiCho = (f, x, toi = 400) => { const o = []; for (let i = f.indexOf(x); i >= 0 && o.length < toi; i = f.indexOf(x, i + 1)) if (!i || !CHU.test(f[i - 1])) o.push(i); return o; };
/** Chỗ khớp hay nhất trong chữ đã bỏ dấu: cả cụm nằm liền nhau, không có thì khúc chứa nhiều từ nhất. { p, n: dài, lien } */
export const choHay = (f, w) => {
  const m = mauCum(w).exec(f); if (m) return { p: m.index, n: m[0].length, lien: true };
  const E = w.flatMap((x, k) => moiCho(f, x).map(p => ({ p, k, n: x.length }))).sort((a, b) => a.p - b.p); if (!E.length) return null;
  let t = null; const dem = new Map(); for (let i = 0, j = 0; i < E.length; i++) { dem.set(E[i].k, (dem.get(E[i].k) || 0) + 1); while (E[i].p - E[j].p > 170) { const c = dem.get(E[j].k) - 1; if (c) dem.set(E[j].k, c); else dem.delete(E[j].k); j++; } if (!t || dem.size > t.so || (dem.size === t.so && E[i].p - E[j].p < t.rong)) t = { so: dem.size, rong: E[i].p - E[j].p, j }; }
  return { p: E[t.j].p, n: E[t.j].n, lien: false };
};
const mucTruoc = (t, p) => { const o = {}; for (const [, k, v] of t.slice(0, p + 1).matchAll(/\[(Trang|Sheet|Tệp) ([^\]\n]*)\]/g)) { if (k === 'Tệp') { o.tep = Number(v) - 1; delete o.trang; delete o.sheet; } else if (k === 'Trang') o.trang = Number(v); else o.sheet = v; } return o; };
const cat = (t, a, b) => `${a > 0 ? '…' : ''}${t.slice(a, b).replace(DAUMUC, ' ').replace(/\s+/g, ' ').trim()}${b < t.length ? '…' : ''}`;
const bien = (t, i, d) => { for (let n = 0; n < 18 && i > 0 && i < t.length; n++, i += d) if (/\s/.test(t[i])) return d < 0 ? i + 1 : i; return i; };
/** Đoạn ngắn quanh chỗ khớp, kèm trang, sheet và nguyên văn cụm chữ khớp (để tô trong trình xem PDF, trên ảnh). null: không thấy từ nào. */
export const trich = (chu, w, { truoc = 60, dai = 240 } = {}) => { const t = String(chu || '').normalize('NFC'), v = w.length && choHay(phang1(t), w); if (!v) return null; const a = Math.max(0, v.p - truoc), b = Math.min(t.length, a + dai); return { doan: cat(t, a ? bien(t, a, -1) : 0, b < t.length ? bien(t, b, 1) : b), khop: t.slice(v.p, v.p + v.n).replace(/\s+/g, ' '), lien: v.lien, p: v.p, ...mucTruoc(t, v.p) }; };
/** Mọi chỗ khớp trong một tệp. Bảng tính thì lấy cả dòng, vì một dòng là một món hàng với đủ số lượng, đơn giá. */
export const moiDoan = (chu, w, toi = 40) => {
  const t = String(chu || '').normalize('NFC'), f = phang1(t); let P = [...f.matchAll(mauCum(w, 'gu'))].map(m => [m.index, m[0].length]); const lien = P.length > 0;
  if (!lien) { let i = 0; for (const d of f.split('\n')) { const c = w.map(x => moiCho(d, x, 1)[0]); if (c.every(x => x !== undefined)) P.push([i + Math.min(...c), 1]); i += d.length + 1; } if (!P.length) { const v = choHay(f, w); if (v) P = [[v.p, v.n]]; } }
  const ds = [], co = new Set(); let n = 0, den = -1; for (const [p, l] of P) { if (p < den) { n++; continue; } n++; if (ds.length >= toi) continue; const d0 = t.lastIndexOf('\n', p) + 1, d1 = (t.indexOf('\n', p) + 1 || t.length + 1) - 1, m = mucTruoc(t, p), bang = m.sheet !== undefined || t.slice(d0, d1).includes(' | '), a = bang ? Math.max(d0, p - 260) : Math.max(0, p - 90), b = bang ? Math.min(d1, a + 520) : Math.min(t.length, p + l + 150), k = `${a}`; if (co.has(k)) continue; co.add(k); den = b; ds.push({ ...m, doan: cat(t.slice(0, bang ? d1 : t.length), a > (bang ? d0 : 0) ? bien(t, a, -1) : a, b), khop: t.slice(p, p + l).replace(/\s+/g, ' ') }); if (bang && a === d0) ds.at(-1).doan = ds.at(-1).doan.replace(/^…/, ''); }
  return { n, lien, ds };
};

/* ---------- lọc danh sách mã tin ---------- */
const tap = L => { let m = 0; for (const r of L) if (r > m) m = r; const b = new Uint8Array((m >> 3) + 1); for (const r of L) b[r >> 3] |= 1 << (r & 7); return r => r <= m && (b[r >> 3] >> (r & 7)) & 1; };
const giao = (A, B) => { if (!A.length || !B.length) return []; const co = tap(B); return A.filter(co); };
const tu1 = (x, cuoi) => `"${x}"${cuoi || x.length > 2 ? '*' : ''}`;

export class TimMuc {
  /** theoSo: người có số điện thoại khớp trong danh bạ Zalo đang nối, [{ id: cuộc trò chuyện, sdt }] */
  constructor({ kho, suu, thu = null, theoSo = () => [] }) { Object.assign(this, { kho, suu, thu, theoSo }); this.nho = new Map(); }
  nhoLai(k, ms, f) { const c = this.nho.get(k), n = Date.now(); if (c?.het > n) return c.v; if (this.nho.size > 500) this.nho.clear(); const v = f(); this.nho.set(k, { v, het: n + ms }); return v; }
  json(sql, ...a) { return JSON.parse(this.kho.q(sql).get(...a).j); }

  /** Mọi tin của người đang lọc, null khi lọc theo mình hoặc theo người chưa rõ */
  cuaNguoi(k) {
    if (!k || k === '~' || k === '?') return null; if (k[0] === '=') { const w = words(k.slice(1)); return w.length ? this.kho.khop(`who : "${w.join(' ')}"`) : []; }
    return this.json("SELECT json_group_array(r) j FROM msg WHERE uid IN (SELECT value FROM json_each(?)) AND uid<>''", JSON.stringify(k.includes('@') ? [...(this.thu?.so.get(k.toLowerCase())?.goc || [k])] : [k]));
  }
  /** Chữ đang gõ chỉ là tên của người đang lọc: muốn xem mọi thứ người đó gửi */
  laTen({ nguoi: k, acc }, w) {
    const T = k[0] === '=' ? [k.slice(1)] : k.includes('@') ? [k, this.thu?.so.get(k.toLowerCase())?.ten] : this.kho.accs().filter(a => !acc || a.id === acc).flatMap(a => this.kho.ng.moiTen(a.id, k)), f = words(T.filter(Boolean).join(' ')); return w.every(x => f.some(y => y.startsWith(x)));
  }
  /** Mọi tin của một tài khoản, null khi tài khoản chiếm phần lớn kho nên lọc trước cũng không bớt được gì */
  cuaTk(acc) { const a = [`${acc}:`, `${acc};`]; return this.nhoLai(`to ${acc}`, 864e5, () => this.kho.q('SELECT count(*) n FROM (SELECT 1 FROM msg WHERE conv>=? AND conv<? LIMIT 200001)').get(...a).n > 2e5) ? null : this.json('SELECT json_group_array(r) j FROM msg WHERE conv>=? AND conv<?', ...a); }

  /** Danh sách mã tin khớp của từng mục. o: { q, acc, nguoi, tu, den, roi }. Gõ từ hai chữ trở lên thì mỗi mục có hai danh sách: cả cụm đứng liền nhau (…L), và mọi chỗ có đủ các chữ. */
  danh(o) {
    const { kho } = this, w = words(o.q).slice(0, 12); if (!w.length) return null; const cau = kho.cauTen(o.q), ng = this.cuaNguoi(o.nguoi), het = !!ng && this.laTen(o, w);
    const tk = o.acc && this.cuaTk(o.acc), loc = L => { if (ng && L !== ng) L = giao(L, ng); return tk && L.length > 1500 ? giao(L, tk) : L; };
    const norm = loc(het ? ng : kho.khop(`{norm who} : (${cau}) AND {norm} : (${w.map((x, i) => tu1(x, i === w.length - 1)).join(' OR ')})`)), roi = kho.khop(`{them} : (${Kho.cau(o.q)})`), cum = `"${w.join(' ')}"*`, cap = w.length > 1 && !o.roi && !het, lien = cap && roi.length ? kho.khop(`{them} : ${cum}`) : [];
    const tieng = roi.length ? giao(roi, this.json("SELECT json_group_array(r) j FROM msg INDEXED BY msg_kind WHERE kind IN ('voice','call')")) : [];
    const thoai = het ? [] : loc(tieng), normL = cap && norm.length ? giao(norm, kho.khop(`{norm} : ${cum}`)) : [], them = loc(roi);
    return { w, het, norm, normL, tin: thoai.length ? [...norm, ...thoai] : norm, tinL: lien.length && thoai.length ? [...normL, ...giao(thoai, lien)] : normL, them, themL: lien.length ? giao(them, lien) : [] };
  }
  tim(o, them) { return this.kho.timTin({ q: '', acc: o.acc, tu: o.tu, den: o.den, nguoi: o.nguoi?.includes('@') ? '' : o.nguoi, before: o.truoc, beforeR: o.r, ...them }); }

  /** Có chỗ cả cụm đứng liền nhau thì chỉ lấy những chỗ đó, không có thì lấy mọi chỗ đủ các chữ. { l, roi: còn bao nhiêu chỗ các chữ nằm rời nhau, chỉ đếm khi đã hiện hết } */
  lay(o, L, het, them, limit) {
    if (L.length && L.length < het.length) { const l = this.tim(o, { ds: L, ...them, limit }); if (l.length || (o.truoc && this.tim({ ...o, truoc: 0, r: 0 }, { ds: L, ...them, limit: 1 }).length)) { const co = l.length < limit && tap(L); return { l, roi: co ? this.tim({ ...o, truoc: 0, r: 0 }, { ds: het.filter(r => !co(r)), ...them, limit: TRAN }).length : 0 }; } }
    return { l: this.tim(o, { ds: het, ...them, limit }), roi: 0 };
  }
  /* ---------- tin nhắn ---------- */
  tin(o, D, limit = 40) { return this.lay(o, D.tinL, D.tin, { kind: LOAITIN[o.loai] || null, tru: ['file'] }, limit); }
  hinhTin(m, { w, het }) {
    const { kho } = this, x = JSON.parse(m.x), [a, t, z] = m.conv.split(':'), chu = kho.ng.chuHien(m.conv, m.text), d = { r: m.r, conv: m.conv, ts: m.ts, who: m.who, self: m.self, kind: m.kind, name: x.name || x.sub, conv_name: m.conv_name, anh: m.type === 2 ? '' : kho.anh(a, t === '1' ? 'g' : 'u', z), acc: m.acc, type: m.type };
    const c = trich(chu, w, { truoc: 24, dai: 260 }), nghe = m.kind === 'voice' || m.kind === 'call' ? trich(kho.q('SELECT text FROM chu WHERE r=?').get(m.r)?.text, w, { truoc: 24 }) : null; d.text = nghe ? nghe.doan : c && c.p > 34 ? c.doan : chu.slice(0, 300); if (nghe) d.nghe = 1; else if (het || (m.type === 2 && choHay(phang1(d.name || ''), w)?.lien)) Object.assign(d, { dau: 1, text: chu.slice(0, 300) }); /* đang xem mọi tin của một người, hay tiêu đề thư đã có đủ chữ, thì hiện từ đầu tin */ return d;
  }

  /* ---------- tệp, theo tên ---------- */
  /** Mọi tệp khớp, mới trước: { n, roi, kieu: [{ k, n }], L: [{ r, i }] }. Đọc thẳng mục lục nên hàng chục nghìn tệp vẫn nhanh. */
  tep(o, D) {
    const { kho, suu } = this; suu.muc.kip(); if (!D.norm.length) return { n: 0, roi: 0, kieu: [], L: [] }; const w = ['loai=1', 'conv NOT IN (SELECT id FROM conv WHERE kin=1)'], a = [], K = o.acc ? [o.acc] : suu.nguon('');
    if (o.nguoi === '~') w.push('self=1'); else if (o.nguoi && !o.nguoi.includes('@')) { w.push('self=0 AND who=?'); a.push(o.nguoi === '?' ? '' : o.nguoi); } if (o.tu) { w.push('ts>=?'); a.push(o.tu); } if (o.den) { w.push('ts<?'); a.push(o.den); }
    const g = kho.q(`SELECT json_group_array(r) r,json_group_array(i) i,json_group_array(ts) ts,json_group_array(kieu) k,json_group_array(k<'n' AND k>='m') m FROM timmon WHERE k IN (SELECT value FROM json_each(?)) AND ${w.join(' AND ')}`).get(JSON.stringify(K), ...a), [R, I, T, Q, M] = [g.r, g.i, g.ts, g.k, g.m].map(x => JSON.parse(x)), co = tap(D.norm); let L = [];
    for (let j = 0; j < R.length; j++) if (co(R[j])) L.push({ r: R[j], i: I[j], ts: T[j], k: Q[j], m: M[j] });
    // Thư khớp vì tiêu đề hay nội dung thì đã nằm ở mục Tin nhắn. Ở đây chỉ lấy tệp kèm có tên khớp ít nhất một nửa số từ đang gõ.
    const thu = !D.het && L.filter(x => x.m); if (thu?.length) { const ten = new Map(kho.q('SELECT r,i,ten FROM timmon WHERE loai=1 AND r IN (SELECT value FROM json_each(?))').all(JSON.stringify([...new Set(thu.map(x => x.r))])).map(x => [`${x.r}/${x.i}`, words(x.ten)])); L = L.filter(x => { if (!x.m) return true; const t = ten.get(`${x.r}/${x.i}`) || []; return x.c = t.join(' '), D.w.filter(c => t.some(y => y.startsWith(c))).length * 2 >= D.w.length; }); }
    // Có tên chứa cả cụm liền nhau thì chỉ lấy những tệp đó, đang chọn kiểu nào thì xét trong kiểu đó
    let roi = 0; if (D.normL.length) { const lien = tap(D.normL), cum = ` ${D.w.join(' ')}`, C = L.filter(x => (x.m ? ` ${x.c}`.includes(cum) : lien(x.r))), dung = x => !o.loai || x.k === o.loai; if (C.some(dung)) { roi = L.filter(dung).length - C.filter(dung).length; L = C; } }
    const dem = new Map(); for (const x of L) dem.set(x.k, (dem.get(x.k) || 0) + 1); const n = L.length; if (o.loai) L = L.filter(x => x.k === o.loai);
    return { n, roi, kieu: [...dem].map(([k, c]) => ({ k, n: c })).sort((x, y) => y.n - x.n), L: L.sort((x, y) => y.ts - x.ts || y.r - x.r || x.i - y.i) };
  }
  hinhTep(L) {
    if (!L.length) return []; const by = new Map(this.kho.q('SELECT r,i,conv,ts,kieu,ten,nang FROM timmon WHERE loai=1 AND r IN (SELECT value FROM json_each(?))').all(JSON.stringify([...new Set(L.map(x => x.r))])).map(m => [`${m.r}/${m.i}`, m]));
    return this.suu.ve(L.map(x => by.get(`${x.r}/${x.i}`)).filter(Boolean), { loai: 'tep', q: '', ghi: true }).map(m => ({ ...m, acc: m.conv.split(':')[0] }));
  }

  /* ---------- chữ trong tệp ---------- */
  chu(o, D, limit = 30) { return this.lay(o, D.themL, D.them, { kind: LOAICHU[o.loai] || ['photo', 'file', 'mail'] }, limit); }
  hinhChu(m, w) {
    const { kho } = this, x = JSON.parse(m.x), chu = kho.q('SELECT text FROM chu WHERE r=?').get(m.r)?.text, c = trich(chu, w) || { doan: '', khop: '' }, d = { r: m.r, conv: m.conv, cn: m.conv_name, ct: m.type, acc: m.acc, ts: m.ts, who: m.who, self: m.self, kind: m.kind, doan: c.doan, khop: c.khop, trang: c.trang, sheet: c.sheet };
    if (m.kind === 'photo') { if (m.text) d.text = m.text.slice(0, 200); return d; } if (m.kind === 'file') return { ...d, i: 0, ten: x.name || m.text || 'Tệp', nhom: nhomTep(x.name || m.text) };
    // Thư có nhiều tệp đọc được: biết chắc tệp nào thì nói tên tệp đó, không thì nói là một trong mấy tệp
    const F = (x.files || []).map((f, i) => ({ i, ten: f.name || 'Tệp' })), doc = F.filter(f => bocDuoc(f.ten)), loai = c.sheet !== undefined ? doc.filter(f => /\.xls[xm]$/i.test(f.ten)) : c.trang ? doc.filter(f => /\.pdf$/i.test(f.ten)) : doc, f = c.tep !== undefined ? F[c.tep] : loai.length === 1 ? loai[0] : doc.length === 1 ? doc[0] : null;
    return f ? { ...d, i: f.i, ten: f.ten, nhom: nhomTep(f.ten) } : { ...d, ten: (loai.length ? loai : doc).map(y => y.ten).join(', ') || 'Tệp kèm thư', nhieu: (loai.length ? loai : doc).length || 1, nhom: nhomTep((loai[0] || doc[0])?.ten) };
  }
  /** Các chỗ khớp trong một tệp, để xem nhanh mà chưa cần mở Word, Excel */
  cho(r, q) { const w = words(q).slice(0, 12), m = this.kho.q('SELECT conv,x,text,kind FROM msg WHERE r=?').get(Number(r)), c = m && this.kho.q('SELECT text FROM chu WHERE r=?').get(Number(r))?.text; if (!c || !w.length) throw LOI(404, 'Tệp này chưa đọc được chữ bên trong'); return moiDoan(c, w); }

  /* ---------- người và nhóm ---------- */
  /** Mọi người app biết tên, kể cả người chỉ gặp trong nhóm. Dựng lại khi có tên đổi, hoặc sau một phút. */
  soTen() {
    const { kho } = this; if (this.so1?.lan === kho.ng.doiLan && this.so1.het > Date.now()) return this.so1.l;
    const l = kho.q("SELECT acc,uid,name FROM ten WHERE name<>''").all().map(x => ({ ...x, f: ` ${words(x.name).join(' ')}`, g: this.tenKhac(x.acc, x.uid) })); this.so1 = { l, lan: kho.ng.doiLan, het: Date.now() + 6e4 }; return l;
  }
  tenKhac(acc, uid) { const o = this.kho.ng.goc(acc)[uid]; return o ? [o.z, ...(o.c || [])].filter(Boolean) : []; }
  /** Nhóm có cả mình và người này, mới nhắn trước. Nhóm đang ẩn, nhóm đã rời thì không kể. */
  nhomCua(acc, uid) { return this.nhoLai(`nhom ${acc} ${uid}`, 6e5, () => this.kho.q("SELECT id,name FROM conv WHERE id IN (SELECT conv FROM tv WHERE uid=?1 UNION SELECT DISTINCT conv FROM msg WHERE uid=?1 AND uid<>'') AND acc=?2 AND type=1 AND kin=0 ORDER BY last_ts DESC LIMIT 12").all(uid, acc).filter(x => !this.kho.get(`roi:${x.id}`)).map(x => x.name)); }
  /** Người và nhóm khớp tên hoặc số điện thoại: { n, ds }. Đang trò chuyện đứng trước, rồi tới người chỉ có trong danh bạ, rồi người chỉ gặp trong nhóm. */
  nguoi(o, limit = 200) {
    const { kho } = this, w = words(o.q).slice(0, 12), ds = []; if (!w.length) return { n: 0, ds }; const dau = w.map(x => ` ${x}`), gon = dau.join(''), hop = f => (f === gon ? 3 : dau.every(x => f.includes(x)) ? 2 : w.every(x => f.includes(x)) ? 1 : 0), phang = t => ` ${words(t).join(' ')}`;
    const diem = (t, khac, cu) => { const a = hop(t), k = a < 2 && khac.map(x => [hop(phang(x)), x]).sort((x, y) => y[0] - x[0])[0], b = k?.[0] > a ? k : [a, '']; return b[0] && { bac: (b[0] === 3 && cu ? -1 : b[0] > 1 ? 0 : 2) + (cu ? 0 : 1), gz: b[1] || undefined }; };
    const so = new Map(this.theoSo(o.q, o.acc).map(x => [x.id, x.sdt])), C = kho.q(`SELECT id,acc,type,zid,name,norm,last_ts FROM conv WHERE type<2 AND kin=0${o.acc ? ' AND acc=?' : ''}`).all(...(o.acc ? [o.acc] : []));
    for (const c of C) { const sdt = so.get(c.id), khac = c.type ? [] : this.tenKhac(c.acc, c.zid); if (!sdt && !khac.length && !w.every(x => c.norm.includes(x))) continue; const d = diem(phang(c.name), khac, c.last_ts) || (sdt && { bac: -1 }); if (d) ds.push({ ...d, ts: c.last_ts, id: c.id, ten: c.name, sdt }); }
    for (const v of this.thu?.so.values() || []) { if ((o.acc && !v.acc.has(o.acc)) || !w.every(x => v.tim.includes(x))) continue; const d = diem(phang(`${v.ten} ${v.dc}`), [], v.ts) || { bac: 2 }; ds.push({ ...d, bac: d.bac === -1 || !d.bac ? (v.diem >= 1 ? 0 : 1) : d.bac, ts: v.ts, mail: v, ten: v.ten || v.dc }); }
    const minh = new Map(); let them = 0; if (o.acc?.[0] !== 'm') for (const x of this.soTen()) {
      if ((o.acc && x.acc !== o.acc) || !(w.every(y => x.f.includes(y)) || x.g.length) || them > 300) continue; const d = diem(x.f, x.g, 0); if (!d || kho.q('SELECT 1 FROM conv WHERE id=?').get(`${x.acc}:0:${x.uid}`)) continue;
      if (!minh.has(x.acc)) minh.set(x.acc, String(kho.get(`${x.acc}.uid`) || '')); if (minh.get(x.acc) === x.uid) continue; const nhom = this.nhomCua(x.acc, x.uid); if (!nhom.length) continue; them++; ds.push({ ...d, bac: d.bac + .5, ts: 0, ng: x, ten: x.name, nhom });
    }
    const dc = new Set(kho.accs().filter(a => a.kind === 'mail').map(a => a.who.toLowerCase())), L = ds.filter(x => !x.mail || !dc.has(x.mail.dc)).sort((a, b) => a.bac - b.bac || b.ts - a.ts || a.ten.localeCompare(b.ten, 'vi')), dau1 = L.slice(0, limit), ids = dau1.filter(x => x.id).map(x => x.id), M = new Map(ids.length ? kho.convs({ ids, limit: ids.length }).map(c => [c.id, c]) : []);
    return { n: L.length, ds: dau1.map(x => {
      if (x.mail) return { k: 'mail', ten: x.ten, dc: x.mail.dc, ts: x.ts, acc: o.acc || [...x.mail.acc][0] }; if (x.ng) return { k: 'ng', acc: x.ng.acc, uid: x.ng.uid, ten: x.ten, gz: x.gz, anh: kho.anh(x.ng.acc, 'u', x.ng.uid), nhom: x.nhom.slice(0, 2), sn: x.nhom.length };
      const c = M.get(x.id); return c && { ...c, k: 'c', gz: x.gz, sdt: x.sdt, ...(c.type ? { sl: kho.q('SELECT count(*) n FROM tv WHERE conv=?').get(c.id).n || undefined } : { nhom: this.nhomCua(c.acc, c.id.split(':')[2]).slice(0, 2) }) };
    }).filter(Boolean) };
  }

  /* ---------- lọc theo người gửi, theo ngày ---------- */
  /** Ai đã gửi những thứ đang khớp, ngày nào có gì: để hai nút lọc hiện đúng số của mục đang xem. Khớp quá nhiều thì tính trên 60.000 tin mới nhất. */
  loc(muc, o, can) { const a = this.loc1(muc, o, can); return o.roi || (Array.isArray(a) ? a : Object.keys(a)).length ? a : this.loc1(muc, { ...o, roi: true }, can); }
  loc1(muc, o, can) {
    const x = can === 'nguoi' ? { ...o, nguoi: '' } : { ...o, tu: 0, den: 0 }, D = this.danh(x); if (!['nguoi', 'ngay'].includes(can)) throw LOI(400, 'Không có bộ lọc này'); if (!D) return can === 'ngay' ? {} : [];
    const w = ['c.kin=0'], a = [], tep = muc === 'tep'; let L; if (tep) L = this.tep(x, D).L.map(y => y.r); else { L = muc === 'chu' ? (D.themL.length ? D.themL : D.them) : D.tinL.length ? D.tinL : D.tin; const k = muc === 'chu' ? LOAICHU[o.loai] || ['photo', 'file', 'mail'] : LOAITIN[o.loai]; w.push(k ? `m.kind IN ('${k.join("','")}')` : "m.kind NOT IN ('file','undo')"); }
    if (!L.length) return can === 'ngay' ? {} : []; if (L.length > 6e4) L = Uint32Array.from(L).sort().slice(-6e4); const j = tep ? '(SELECT value r,count(*) n FROM json_each(?) GROUP BY 1)' : '(SELECT value r,1 n FROM json_each(?))'; a.push(JSON.stringify([...L]));
    if (o.acc) { w.push('c.acc=?'); a.push(o.acc); } if (x.tu) { w.push('m.ts>=?'); a.push(x.tu); } if (x.den) { w.push('m.ts<?'); a.push(x.den); } if (x.nguoi && !x.nguoi.includes('@')) { const [s, v] = dkNguoi(x.nguoi, 'm.'); w.push(s); a.push(...v); }
    const tu = `FROM ${j} L CROSS JOIN msg m ON m.r=L.r JOIN conv c ON c.id=m.conv WHERE ${w.join(' AND ')}`, q = s => this.kho.db.prepare(s).all(...a);
    if (can === 'ngay') return Object.fromEntries(q(`SELECT (m.ts+25200000)/86400000 k,sum(L.n) n ${tu} GROUP BY 1`).map(y => [new Date(y.k * 864e5).toISOString().slice(0, 10), y.n]));
    return this.suu.nguoiRa(q(`SELECT CASE WHEN self=1 THEN '~' WHEN who='' THEN '?' ELSE who END k,sum(n) n,max(r) r FROM (SELECT m.r r,m.self self,L.n n,${KHOA.replace(/\b(uid|who|self|conv)\b/g, 'm.$1')} who ${tu}) GROUP BY 1 ORDER BY n DESC LIMIT 300`));
  }

  /* ---------- gom lại ---------- */
  /** Mục Tất cả: mỗi mục vài kết quả đầu. Nghỉ giữa các mục để app còn trả lời việc khác. */
  async tat(o, { nguoi = 4, tin = 5, tep = 4, chu = 3 } = {}) {
    const nghi = () => new Promise(r => setImmediate(r)), mot = !o.nguoi && words(o.q).join('').length < 2, loc = o.nguoi || o.tu || o.den; if (o.acc?.[0] !== 'z' && this.thu) await this.thu.napSo?.(); const N = loc ? { n: 0, ds: [] } : this.nguoi(o, mot ? 12 : nguoi); await nghi(); const D = mot ? null : this.danh(o); /* mới gõ một chữ cái thì tin nào cũng khớp: chỉ tìm người, tìm nhóm */ if (!D) return { nguoi: N, ...(mot && words(o.q).length ? { mot: 1 } : {}), ...Object.fromEntries(['tin', 'tep', 'chu'].map(k => [k, { n: 0, ds: [] }])) };
    await nghi(); const T = this.tin(o, D, TRAN); await nghi(); const F = this.tep(o, D); await nghi(); const C = this.chu(o, D, TRAN);
    return { nguoi: N, tin: { n: T.l.length, roi: T.roi, ds: T.l.slice(0, tin).map(m => this.hinhTin(m, D)) }, tep: { n: F.n, roi: F.roi, ds: this.hinhTep(F.L.slice(0, tep)) }, chu: { n: C.l.length, roi: C.roi, ds: C.l.slice(0, chu).map(m => this.hinhChu(m, D.w)) } };
  }
  /** Một mục, từng trang một. truoc, r: tin cuối của trang trước. off: số tệp đã lấy. */
  async mot(muc, o) {
    if (muc === 'nguoi') { if (this.thu) await this.thu.napSo?.(); const { n, ds } = this.nguoi(o); return { n, ds, het: true }; } const D = this.danh(o); if (!D) return { n: 0, ds: [], het: true };
    if (muc === 'tep') { const { n, roi, kieu, L } = this.tep(o, D), l = L.slice(o.off, o.off + 40); return { n, roi, kieu, ds: this.hinhTep(l), het: o.off + 40 >= L.length }; }
    if (muc === 'tin') { const { l, roi } = this.tin(o, D); return { ds: l.map(m => this.hinhTin(m, D)), het: l.length < 40, roi }; } if (muc !== 'chu') throw LOI(400, 'Không có mục này');
    const { l, roi } = this.chu(o, D); return { ds: l.map(m => this.hinhChu(m, D.w)), het: l.length < 30, roi };
  }
}
