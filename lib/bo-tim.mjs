// Bộ máy của ô tìm: từ câu gõ ra đúng vài dòng cần hiện. Chạy ở luồng riêng (tho-tim.mjs), không có luồng thì chạy ngay trong app.
// Giờ, cuộc, loại của mọi tin nằm sẵn trong bộ nhớ (13 byte một tin), nên lọc, xếp, đếm không phải đọc tin nào trên đĩa. Chỉ những dòng sắp hiện mới đọc.
import { flat, rai, words } from './norm.mjs';
import { KHOA, dkNguoi } from './ten.mjs';

/** Đếm tới đây là dừng, hơn nữa thì hiện 99+ */
export const DEM_TOI = 100, NHACGAN = 40_000, NHACTEN = 60_000;
export const LOAITIN = { chu: ['text'], anh: ['photo', 'video'], link: ['link'], thoai: ['voice', 'call'], thu: ['mail'] }, LOAICHU = { anh: ['photo'], tep: ['file', 'mail'] }, COCHU = ['photo', 'file', 'mail'];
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


/** Trong chữ của tin có gọi đích danh mình không: { nh: tên được gọi } hoặc null. a: { uid, ten: [mọi tên của mình], dai: [tên người khác bắt đầu bằng tên mình, chữ thường] }. Chỗ nhắc có ghi sẵn mã người thì tin theo mã, không thì phải là @ đi liền với đúng tên: tên An thì "@An Vật Tư" là người khác, "@an_dien" và "kho@an.vn" cũng không phải. */
const HETEN = /[\p{L}\p{N}_]/u;
export const nhacToi = (chu, x, a) => {
  const t = String(chu || '').normalize('NFC'), T = Array.isArray(x?.tag) ? x.tag : [], g = a.uid && T.find(y => y[2] === a.uid); if (g) return { nh: t.slice(g[0], g[0] + g[1]).replace(/^@/, '') }; const f = t.toLowerCase();
  for (const ten of a.ten) { const n = `@${ten.normalize('NFC').toLowerCase()}`; for (let p = f.indexOf(n); p >= 0; p = f.indexOf(n, p + 1)) if (!HETEN.test(f[p + n.length] || '') && !/[a-z0-9_.]/.test(f[p - 1] || '') && !T.some(y => y[0] === p && (y[2] || y[1] > n.length + 1)) && !a.dai?.some(d => f.startsWith(d, p + 1) && !HETEN.test(f[p + 1 + d.length] || ''))) return { nh: ten }; } return null;
};

/* ---------- danh sách mã tin ---------- */
/** Tập mã tin dạng bản đồ bit: hỏi có hay không trong nháy mắt, trăm nghìn mã cũng chỉ tốn 200 KB */
const tap = L => { let m = 0; for (const r of L) if (r > m) m = r; const b = new Uint8Array((m >> 3) + 1); for (const r of L) b[r >> 3] |= 1 << (r & 7); return r => r <= m && (b[r >> 3] >> (r & 7)) & 1; };
const giao = (A, B) => { if (!A.length || !B.length) return []; const co = tap(B); return A.filter(co); };
const tu1 = (x, cuoi) => `"${x}"${cuoi || x.length > 2 ? '*' : ''}`, NGHI = ms => new Promise(s => (ms ? setTimeout(s, ms) : setImmediate(s)));
const KM = `(${KHOA.replace(/\b(uid|who|self|conv)\b/g, 'm.$1')})`;
/** Phép tìm đã bị phép khác thay thì bỏ dở */
export class BoDo extends Error {}

export class BoTim {
  constructor(db) {
    this.db = db; this.c = new Map(); this.san = false; this.dang = null; this.gap = 0;
    this.ts = new Float64Array(1024); this.cv = new Uint32Array(1024); this.loai = new Uint8Array(1024); this.dinh = 0; // theo mã tin: giờ, số của cuộc, số của loại (0 là không có tin này)
    this.L = [null]; this.Lso = new Map(); this.C = [null]; this.Cso = new Map(); this.tep = null; this.tepSan = false; this.K = [null]; this.Wso = new Map(); // K: các kiểu tệp, Wso: người gửi, đổi ra số
  }
  q(sql) { let s = this.c.get(sql); if (!s) this.c.set(sql, s = this.db.prepare(sql)); return s; }
  khop(m) { return JSON.parse(this.q('SELECT json_group_array(rowid) j FROM tim WHERE tim MATCH ?').get(m).j); }
  soLoai(k) { let n = this.Lso.get(k); if (!n) { n = this.L.length; if (n > 255) return 255; this.L.push(k); this.Lso.set(k, n); } return n; }
  soCuoc(id) { let n = this.Cso.get(id); if (!n) { n = this.C.length; this.C.push({ id, acc: '', hien: false }); this.Cso.set(id, n); } return n; }

  /* ---------- mục lục trong bộ nhớ ---------- */
  dat(r, ts, cv, k) {
    if (r >= this.loai.length) { const n = Math.ceil((r + 1) * 1.2) + 1024; for (const b of ['ts', 'cv', 'loai']) { const m = new this[b].constructor(n); m.set(this[b]); this[b] = m; } }
    this.ts[r] = ts; this.cv[r] = cv; this.loai[r] = k;
  }
  /** Đọc lại dòng tin này trong kho. Trả false nếu tin không còn. */
  docTin(r) { const m = this.q('SELECT ts,conv,kind FROM msg WHERE r=?').get(r); if (m) this.dat(r, m.ts, this.soCuoc(m.conv), this.soLoai(m.kind)); else if (r < this.loai.length) this.loai[r] = 0; return !!m; }
  /** Đọc lại một cuộc. Cuộc mới hiện ra mà tin của nó đã vào kho từ trước thì nạp luôn các tin đó. */
  docCuoc(id) { const c = this.q('SELECT acc,kin FROM conv WHERE id=?').get(id), co = this.C[this.soCuoc(id)], moi = !co.nap; if (!c) { co.hien = false; return; } co.acc = c.acc; co.hien = c.kin === 0; if (moi && this.san) this.napCuoc(id); }
  napCuoc(id) { const n = this.soCuoc(id); let d = 0; for (const m of this.q('SELECT r,ts,kind FROM msg INDEXED BY msg_loai WHERE conv=?').iterate(id)) { this.dat(m.r, m.ts, n, this.soLoai(m.kind)); d++; } this.C[n].nap = true; return d; }
  docDsCuoc() { for (const c of this.C) if (c) c.hien = false; for (const c of this.q('SELECT id,acc,kin FROM conv').iterate()) { const co = this.C[this.soCuoc(c.id)]; co.acc = c.acc; co.hien = c.kin === 0; } }
  /** Nạp mục lục, đi từng cuộc một. Đang có người đợi (gap) thì chạy một mạch, không thì cứ đọc một khúc lại nghỉ lâu hơn khúc đó, để đĩa còn rảnh cho app ghi tin mới. */
  nap() { return this.dang ??= this.nap1().finally(() => { this.dang = null; }); }
  async nap1() {
    if (this.san) return; this.docDsCuoc(); this.dinh = this.q('SELECT max(r) r FROM msg').get().r || 0; this.loai.fill(0); this.dat(this.dinh, 0, 0, 0); let t = performance.now(), n = 0;
    for (let i = 1; i < this.C.length; i++) { const c = this.C[i]; n += this.napCuoc(c.id); const d = performance.now() - t; if (d > 25) { await NGHI(this.gap ? 0 : Math.min(400, d * 1.5)); if (this.dung) throw new BoDo('đang tắt'); t = performance.now(); } }
    this.san = true; this.theoKip(); await NGHI(this.gap ? 40 : 0); this.napTep(); return n; // người đang đợi đi trước, danh sách tệp đọc sau
  }
  /** Tin vào kho từ lần xem trước tới giờ */
  theoKip() { for (const m of this.q('SELECT r,ts,conv,kind FROM msg WHERE r>? ORDER BY r').iterate(this.dinh)) { this.dat(m.r, m.ts, this.soCuoc(m.conv), this.soLoai(m.kind)); this.dinh = m.r; } }
  /** Những dòng app vừa sửa: mã tin, mã cuộc, mã tin có tệp đổi. lai: kho vừa dựng lại, bỏ hết nạp lại từ đầu. */
  async doi({ tin = [], cuoc = [], tep = [], lai = false, tepLai = false }) {
    if (lai) { this.nm = this.nt = this.khac = null; this.gap++; try { await this.dang; } finally { this.gap--; } this.san = false; for (const c of this.C) if (c) c.nap = false; this.tepSan = false; this.nap().catch(() => {}); return; }
    let t = performance.now(); const nghi = async () => { if (performance.now() - t > 25) { await NGHI(); t = performance.now(); } };
    for (const id of cuoc) { this.docCuoc(id); await nghi(); } for (const r of tin) { if (this.nm && r <= this.nm.den) this.nm.L.add(r); for (const m of this.nt?.values() || []) if (r <= m.den) m.L.add(r); this.khac?.delete(r); if ((r <= this.dinh || this.san) && !this.docTin(r) && r >= this.dinh) this.dinh = this.q('SELECT max(r) r FROM msg').get().r || 0; /* xoá đúng tin cuối thì mã đó được cấp lại cho tin sau */ await nghi(); }
    if (tepLai || tep.length > 3000) this.tepSan = false; else if (this.tepSan) { for (const r of tep) { this.docTep(r); await nghi(); } if (this.tep.bo > 2e4) this.tepSan = false; } // đổi nhiều thì đọc lại cả danh sách cho gọn
  }
  /** Mục lục chưa nạp xong mà danh sách ngắn thì đọc thẳng mấy tin đó, dài thì đợi nạp cho xong */
  async biet(l, nghi = () => {}) {
    if (this.san) return; if (!this.dang) this.nap().catch(() => {}); const thieu = l.filter(r => !this.loai[r]); if (!thieu.length) return; if (thieu.length <= 1500) { for (let i = 0; i < thieu.length; i++) { this.docTin(thieu[i]); if (i % 100 === 99) await NGHI(); } return; }
    this.gap++; try { while (!this.san) { await Promise.race([this.nap(), NGHI(30)]); await nghi(); } } finally { this.gap--; } // có phép mới hơn thay thì nghi() ném BoDo, hàng đợi được đi tiếp ngay
  }
  /** Danh sách mọi tệp cũng nằm theo cột cho nhẹ: hơn trăm nghìn tệp mà mỗi tệp một đối tượng thì tốn cả trăm MB. Cột k bằng 0 là chỗ đã bỏ. c: các từ trong tên của tệp kèm thư, tệp thường thì không cần. */
  moTep(n) { this.tep = { n: 0, bo: 0, r: new Uint32Array(n), i: new Uint16Array(n), ts: new Float64Array(n), cv: new Uint32Array(n), k: new Uint8Array(n), self: new Uint8Array(n), who: new Uint32Array(n), c: new Map() }; }
  themTep(m) {
    const T = this.tep, j = T.n++; if (j >= T.r.length) { const n = Math.ceil(j * 1.5) + 64; for (const b of ['r', 'i', 'ts', 'cv', 'k', 'self', 'who']) { const moi = new T[b].constructor(n); moi.set(T[b]); T[b] = moi; } }
    let w = this.Wso.get(m.who); if (w === undefined) this.Wso.set(m.who, w = this.Wso.size); T.r[j] = m.r; T.i[j] = m.i; T.ts[j] = m.ts; T.cv[j] = this.soCuoc(m.conv); T.k[j] = this.soKieu(m.kieu); T.self[j] = m.self; T.who[j] = w; if (m.k >= 'm' && m.k < 'n') T.c.set(j, words(m.ten).join(' '));
  }
  soKieu(k) { let n = this.K.indexOf(k); if (n < 0) n = this.K.push(k) - 1; return n; }
  /** co: mã này có thể đã có trong danh sách, bỏ dòng cũ trước */
  docTep(r, co = true) { const T = this.tep; if (co) for (let j = T.r.indexOf(r); j >= 0; j = T.r.indexOf(r, j + 1)) if (T.k[j]) { T.k[j] = 0; T.bo++; T.c.delete(j); } for (const m of this.q('SELECT r,i,ts,conv,kieu,k,self,who,ten FROM timmon WHERE r=? AND +loai=1').all(r)) this.themTep(m); }
  /** Tên tệp chỉ cần cho tệp kèm thư, nên chỉ đọc tên của những dòng đó: các cột khác đã có đủ trong chỉ mục */
  napTep() {
    if (this.tepSan) return; this.Wso = new Map(); this.moTep(32768); const ten = new Map(); for (const m of this.q("SELECT r,i,ten FROM timmon INDEXED BY timmon_l WHERE loai=1 AND k>='m' AND k<'n'").iterate()) ten.set(`${m.r}/${m.i}`, m.ten);
    for (const m of this.q('SELECT r,i,ts,conv,kieu,k,self,who FROM timmon INDEXED BY timmon_l WHERE loai=1').iterate()) { m.ten = ten.get(`${m.r}/${m.i}`) || ''; this.themTep(m); } this.tepSan = true;
  }

  /* ---------- từ câu gõ ra danh sách mã tin ---------- */
  /** Mọi tin của người đang lọc, null khi không lọc hoặc lọc theo mình. ng: { uid: [mã] } hoặc { ten } */
  cuaNguoi(ng) {
    if (!ng) return null; if (ng.ten !== undefined) { const w = words(ng.ten); return w.length ? this.khop(`who : "${w.join(' ')}"`) : []; }
    return JSON.parse(this.q("SELECT json_group_array(r) j FROM msg WHERE uid IN (SELECT value FROM json_each(?)) AND uid<>''").get(JSON.stringify(ng.uid)).j);
  }
  /** Danh sách mã tin khớp của từng mục. Gõ từ hai chữ trở lên thì mỗi mục có hai danh sách: cả cụm đứng liền nhau (…L), và mọi chỗ có đủ các chữ. */
  async danh(o, nghi) {
    const w = words(o.q).slice(0, 12); if (!w.length) return null; const het = !!o.het, ng = this.cuaNguoi(o.ng), co = ng && tap(ng), loc = L => (co && L !== ng ? L.filter(co) : L);
    // Chỉ khớp tên người gửi thì không tính, phải có ít nhất một từ nằm trong tin. Mới gõ một từ thì điều đó nghĩa là từ ấy nằm trong tin, khỏi hỏi vế kia.
    const trong = w.map((x, i) => tu1(x, i === w.length - 1)).join(' OR '), norm = loc(het ? ng : this.khop(w.length === 1 ? `{norm} : ${trong}` : `{norm who} : (${o.cau}) AND {norm} : (${trong})`)); await nghi();
    const roi = this.khop(`{them} : (${o.cauThem})`); await nghi(); const cum = `"${w.join(' ')}"*`, cap = w.length > 1 && !o.roi && !het, lien = cap && roi.length ? this.khop(`{them} : ${cum}`) : [], normL = cap && norm.length ? giao(norm, this.khop(`{norm} : ${cum}`)) : []; await nghi();
    await this.biet(roi, nghi); const a = this.Lso.get('voice') || -1, b = this.Lso.get('call') || -1, thoai = het ? [] : loc(roi.filter(r => this.loai[r] === a || this.loai[r] === b)), them = loc(roi), nhap = (x, y) => { if (!y.length) return x; const c = tap(x); return [...x, ...y.filter(r => !c(r))]; };
    const D = { w, het, norm, normL, tin: nhap(norm, thoai), tinL: lien.length && thoai.length ? nhap(normL, giao(thoai, lien)) : normL, them, themL: lien.length ? giao(them, lien) : [] }; await this.biet(D.tin, nghi); return D;
  }
  /** Điều kiện lọc, tính sẵn thành bảng tra: loại nào được, cuộc nào được */
  dk(o, { kind = null, tru = [] } = {}) {
    const loai = new Uint8Array(256); for (let i = 1; i < this.L.length; i++) loai[i] = kind ? kind.includes(this.L[i]) : !tru.includes(this.L[i]); loai[0] = 0; const u = this.Lso.get('undo'); if (u) loai[u] = 0;
    const cv = new Uint8Array(this.C.length); for (let i = 1; i < this.C.length; i++) cv[i] = this.C[i].hien && (!o.acc || this.C[i].acc === o.acc); return { loai, cv, tu: o.tu || -Infinity, den: o.den || Infinity, truoc: o.truoc || 0, r: o.truoc && o.r ? o.r : 0, ng: o.nguoi && !o.nguoi.includes('@') ? dkNguoi(o.nguoi, 'm.') : null };
  }
  qua(r, f) { const { loai, cv, ts } = this; if (!f.loai[loai[r]] || !f.cv[cv[r]]) return false; const t = ts[r]; return t >= f.tu && t < f.den && (!f.truoc || t < f.truoc || (f.r > 0 && t === f.truoc && r < f.r)); }
  /** Mới nhất trước, cùng giờ thì mã lớn trước. Chỉ giữ đủ số cần nên trăm nghìn tin cũng không phải xếp hết. */
  chon(L, f, n) {
    const { ts } = this, xep = (a, b) => ts[b] - ts[a] || b - a; if (f.ng) return this.chonNguoi(L.filter(r => this.qua(r, f)).sort(xep), f.ng, n);
    let g = [], nguong = -Infinity; const day = Math.max(400, n * 4); for (const r of L) if (ts[r] >= nguong && this.qua(r, f)) { g.push(r); if (g.length >= day) { g.sort(xep); g.length = n; nguong = ts[g[n - 1]]; } } g.sort(xep); return g.slice(0, n);
  }
  /** Lọc theo người gửi phải xem cột người gửi của tin: đọc từng khúc từ mới tới cũ, đủ thì dừng */
  chonNguoi(L, [dk, v], n) { const S = this.q(`SELECT m.r FROM json_each(?) j CROSS JOIN msg m ON m.r=j.value WHERE ${dk}`), ra = []; for (let i = 0; i < L.length && ra.length < n; i += 300) { const l = L.slice(i, i + 300), co = new Set(S.all(JSON.stringify(l), ...v).map(m => m.r)); for (const r of l) if (co.has(r)) ra.push(r); } return ra.slice(0, n); }
  /** Có chỗ cả cụm đứng liền nhau thì chỉ lấy những chỗ đó, không có thì lấy mọi chỗ đủ các chữ. { l, roi: còn bao nhiêu chỗ các chữ nằm rời nhau, chỉ đếm khi đã hiện hết } */
  lay(o, L, het, loai, limit) {
    const f = this.dk(o, loai), dau = { ...f, truoc: 0, r: 0 };
    if (L.length && L.length < het.length) { const l = this.chon(L, f, limit); if (l.length || (o.truoc && this.chon(L, dau, 1).length)) { const co = l.length < limit && tap(L); return { l, roi: co ? this.chon(het.filter(r => !co(r)), dau, DEM_TOI).length : 0 }; } }
    return { l: this.chon(het, f, limit), roi: 0 };
  }

  /* ---------- từng mục ---------- */
  mucTin(o, D, limit = 40) { return this.lay(o, D.tinL, D.tin, { kind: LOAITIN[o.loai] || null, tru: ['file'] }, limit); }
  mucChu(o, D, limit = 30) { return this.lay(o, D.themL, D.them, { kind: LOAICHU[o.loai] || COCHU }, limit); }
  /** Mọi tệp có tên khớp, mới trước: { n, roi, kieu: [{ k, n }], L: [{ r, i }] } */
  mucTep(o, D) {
    if (!D.norm.length) return { n: 0, roi: 0, kieu: [], L: [] }; if (!this.tepSan && D.norm.length <= 1500) { this.moTep(256); for (const r of D.norm) this.docTep(r, false); } else this.napTep(); const co = tap(D.norm), cv = this.dk(o).cv, ng = o.nguoi && !o.nguoi.includes('@') ? o.nguoi : '', who = ng === '?' ? '' : ng; let L = [];
    const T = this.tep, ai = this.Wso.get(who) ?? -1; for (let j = 0; j < T.n; j++) if (T.k[j] && co(T.r[j]) && cv[T.cv[j]] && (!ng || (ng === '~' ? T.self[j] === 1 : T.self[j] === 0 && T.who[j] === ai)) && (!o.tu || T.ts[j] >= o.tu) && (!o.den || T.ts[j] < o.den)) L.push({ r: T.r[j], i: T.i[j], ts: T.ts[j], k: this.K[T.k[j]], m: T.c.has(j), c: T.c.get(j) || '' });
    // Thư khớp vì tiêu đề hay nội dung thì đã nằm ở mục Tin nhắn. Ở đây chỉ lấy tệp kèm có tên khớp ít nhất một nửa số từ đang gõ.
    if (!D.het) L = L.filter(x => { if (!x.m) return true; const t = ` ${x.c}`; return D.w.filter(c => t.includes(` ${c}`)).length * 2 >= D.w.length; });
    // Có tên chứa cả cụm liền nhau thì chỉ lấy những tệp đó, đang chọn kiểu nào thì xét trong kiểu đó
    let roi = 0; if (D.normL.length) { const lien = tap(D.normL), cum = ` ${D.w.join(' ')}`, C = L.filter(x => (x.m ? ` ${x.c}`.includes(cum) : lien(x.r))), dung = x => !o.loai || x.k === o.loai; if (C.some(dung)) { roi = L.filter(dung).length - C.filter(dung).length; L = C; } }
    const dem = new Map(); for (const x of L) dem.set(x.k, (dem.get(x.k) || 0) + 1); const n = L.length; if (o.loai) L = L.filter(x => x.k === o.loai);
    return { n, roi, kieu: [...dem].map(([k, c]) => ({ k, n: c })).sort((x, y) => y.n - x.n), L: L.sort((x, y) => y.ts - x.ts || y.r - x.r || x.i - y.i).map(x => ({ r: x.r, i: x.i })) };
  }

  /* ---------- những dòng sắp hiện ---------- */
  /** Đọc tin kèm tên cuộc. Dòng nào không còn đúng như trong mục lục (vừa ẩn, vừa thu hồi) thì bỏ. */
  dong(l) {
    const S = this.q('SELECT m.r,m.conv,m.ts,m.who,m.self,m.kind,m.text,m.x,m.del,c.name conv_name,c.acc,c.type,c.kin FROM msg m CROSS JOIN conv c ON c.id=m.conv WHERE m.r=?');
    return l.map(r => { const m = S.get(r); if (m && m.kin === 0 && m.kind !== 'undo') return m; this.docTin(r); return null; }).filter(Boolean);
  }
  chuCua(r) { return this.q('SELECT text FROM chu WHERE r=?').get(r)?.text; }
  dongTin(l, w) { return this.dong(l).map(m => (m.kind === 'voice' || m.kind === 'call' ? { ...m, nghe: trich(this.chuCua(m.r), w, { truoc: 24 }) } : m)); }
  dongChu(l, w) { return this.dong(l).map(m => ({ ...m, chu: trich(this.chuCua(m.r), w) || { doan: '', khop: '' } })); }
  /** Tệp thì app tự vẽ dòng. Ở đây đọc trước để dữ liệu nằm sẵn trong bộ nhớ của máy, app đọc lại là có ngay. */
  dongTep(l) { for (const { r, i } of l) { const m = this.q('SELECT conv,ten FROM timmon WHERE r=? AND i=? AND loai=1').get(r, i); this.q('SELECT x,text FROM msg WHERE r=?').get(r); this.q('SELECT st FROM tep WHERE r=? AND i=?').get(r, i); if (m) this.q('SELECT r FROM timmon WHERE loai=1 AND conv=? AND ten=? ORDER BY ts DESC,r DESC LIMIT 50').all(m.conv, m.ten); } return l; }

  /* ---------- các phép tìm ---------- */
  /** Mục Tất cả: vài dòng đầu của Tin nhắn, Tệp, Chữ trong tệp */
  async tat(o, nghi, { tin = 5, tep = 4, chu = 3 } = {}) {
    if (this.san) this.theoKip(); const D = await this.danh(o, nghi); if (!D) return null; const T = this.mucTin(o, D, DEM_TOI); await nghi(); const F = this.mucTep(o, D), C = this.mucChu(o, D, DEM_TOI); await nghi();
    return { w: D.w, tin: { n: T.l.length, roi: T.roi, l: this.dongTin(T.l.slice(0, tin), D.w) }, tep: { n: F.n, roi: F.roi, l: this.dongTep(F.L.slice(0, tep)) }, chu: { n: C.l.length, roi: C.roi, l: this.dongChu(C.l.slice(0, chu), D.w) } };
  }
  /** Một mục, từng trang một. truoc, r: tin cuối của trang trước. off: số tệp đã lấy. */
  async mot(muc, o, nghi) {
    if (this.san) this.theoKip(); const D = await this.danh(o, nghi); if (!D) return null; if (muc === 'tep') { const { n, roi, kieu, L } = this.mucTep(o, D); return { w: D.w, n, roi, kieu, l: this.dongTep(L.slice(o.off, o.off + 40)), het: o.off + 40 >= L.length }; }
    if (muc === 'tin') { const { l, roi } = this.mucTin(o, D); return { w: D.w, l: this.dongTin(l, D.w), het: l.length < 40, roi }; } const { l, roi } = this.mucChu(o, D); return { w: D.w, l: this.dongChu(l, D.w), het: l.length < 30, roi };
  }
  /** Người ta nhắc mình bằng tên họ tự đặt cho mình thì tìm theo chữ không ra, chỉ còn mã người ghi kèm tin: đọc thẳng NHACGAN tin mới nhất, từng khúc nhỏ. Đọc rồi thì nhớ, lần sau chỉ đọc tin mới vào. */
  async nhacMa(uid, nghi) {
    if (!uid.length) return new Set(); const k = uid.join(), max = this.q('SELECT max(r) r FROM msg').get().r || 0; if (this.nm?.k !== k) this.nm = { k, den: Math.max(0, max - NHACGAN), L: new Set() }; const m = this.nm, S = this.q(`SELECT r FROM msg WHERE r>? AND r<=? AND (${uid.map(() => 'instr(x,?)>0').join(' OR ')})`);
    while (m.den < max) { const a = m.den, b = m.den = Math.min(max, a + 2000); for (const x of S.all(a, b, ...uid.map(u => `"${u}"`))) m.L.add(x.r); await nghi(); } return m.L;
  }
  /** Tin có tên này, kèm chữ @ hay chỗ nhắc ghi sẵn. Tên một chữ ("An") thì mục lục trả về cả chục nghìn tin, nên chỉ xét NHACTEN tin mới nhất, từng khúc nhỏ, và nhớ lại: lần sau chỉ xét tin mới vào. Tin bị sửa thì doi() đưa vào xét lại. */
  async nhacTen(c, nghi) {
    this.nt ??= new Map(); let m = this.nt.get(c); if (!m) { if (this.nt.size > 40) this.nt.clear(); this.nt.set(c, m = { den: 0, K: [], L: new Set() }); } const max = this.q('SELECT max(r) r FROM msg').get().r || 0;
    if (m.den < max) { const K = JSON.parse(this.q('SELECT json_group_array(rowid) j FROM tim WHERE tim MATCH ? AND rowid>? AND rowid<=?').get(`{norm} : "${c}"`, m.den, max).j).sort((a, b) => a - b); m.K = m.K.concat(K).slice(-NHACTEN); m.den = max; }
    const S = this.q("SELECT m.r FROM json_each(?) j CROSS JOIN msg m ON m.r=j.value WHERE instr(m.text,'@')>0 OR instr(m.x,'\"tag\"')>0"); while (m.K.length) { for (const x of S.all(JSON.stringify(m.K.splice(-500)))) m.L.add(x.r); await nghi(); } return m.L;
  }
  /** Lọc tin nhắn lúc chưa gõ chữ nào. nhac: tin trong nhóm nhắc tên mình. cam: tin mình gửi được người khác thả cảm xúc. A: [{ acc, uid, ten }] của mình. Đi từ mới tới cũ, đủ một trang thì dừng. */
  async rieng(muc, o, A, nghi) {
    if (this.san) this.theoKip(); let L; const M = new Map(A.map(a => [a.acc, a]));
    if (muc === 'cam') L = JSON.parse(this.q('SELECT json_group_array(DISTINCT r) j FROM cx WHERE uid NOT IN (SELECT value FROM json_each(?))').get(JSON.stringify(A.map(a => a.uid))).j);
    else { const s = new Set(); for (const c of new Set(A.flatMap(a => a.ten.flatMap(t => [words(t).join(' '), words(rai(flat(t))).join(' ')])))) /* chữ Hán nằm rời từng chữ trong mục lục */ if (c) for (const r of await this.nhacTen(c, nghi)) s.add(r); for (const r of await this.nhacMa(A.map(a => a.uid).filter(Boolean), nghi)) s.add(r); L = [...s]; }
    await nghi(); await this.biet(L, nghi); const f = this.dk(o), { ts } = this, X = L.filter(r => !(muc === 'cam' && this.khac?.has(r)) && this.qua(r, f)).sort((a, b) => ts[b] - ts[a] || b - a), ra = [];
    if (muc === 'cam') { // nhóm đông thì gần như toàn cảm xúc ở tin của người khác: bỏ ngay trong SQL từng khúc, và nhớ để lần sau khỏi đọc lại
      const S = this.q('SELECT m.r FROM json_each(?) j CROSS JOIN msg m ON m.r=j.value WHERE m.self=1'), K = this.khac ??= new Set(); for (let i = 0; i < X.length && ra.length <= 40; i += 500) { const C = X.slice(i, i + 500), T = new Set(S.all(JSON.stringify(C)).map(x => x.r)); for (const r of C) if (!T.has(r)) K.add(r); ra.push(...this.dong(C.filter(r => T.has(r)).slice(0, 41))); await nghi(); }
    } else for (let i = 0; i < X.length && ra.length <= 40; i += 100) { for (const m of this.dong(X.slice(i, i + 100))) { const g = !m.self && m.type === 1 && M.has(m.acc) && nhacToi(m.text, JSON.parse(m.x), M.get(m.acc)); if (g) ra.push({ ...m, ...g }); } await nghi(); }
    return { l: ra.slice(0, 40), het: ra.length <= 40 };
  }
  /** Ai đã gửi những thứ đang khớp, ngày nào có gì: để hai nút lọc hiện đúng số của mục đang xem. Khớp quá nhiều thì tính trên 60.000 tin mới nhất. */
  async loc(muc, o, can, nghi) { const a = await this.loc1(muc, o, can, nghi); return o.roi || a.length ? a : this.loc1(muc, { ...o, roi: true }, can, nghi); }
  async loc1(muc, o, can, nghi) {
    if (this.san) this.theoKip(); const D = await this.danh(o, nghi); if (!D) return []; const N = new Map(); let L;
    if (muc === 'tep') { for (const { r } of this.mucTep(o, D).L) N.set(r, (N.get(r) || 0) + 1); L = [...N.keys()]; } else { L = muc === 'chu' ? (D.themL.length ? D.themL : D.them) : D.tinL.length ? D.tinL : D.tin; const f = this.dk(o, muc === 'chu' ? { kind: LOAICHU[o.loai] || COCHU } : { kind: LOAITIN[o.loai] || null, tru: ['file'] }); L = L.filter(r => this.qua(r, f)); }
    if (!L.length) return []; L = Uint32Array.from(L).sort().slice(-6e4); const ng = o.nguoi && !o.nguoi.includes('@') ? dkNguoi(o.nguoi, 'm.') : null, M = new Map(), cong = (k, n, r) => { const c = M.get(k); if (c) { c.n += n; if (r > c.r) c.r = r; } else M.set(k, { k, n, r }); };
    if (can === 'ngay' && !ng) { for (const r of L) cong(Math.floor((this.ts[r] + 252e5) / 864e5), N.get(r) || 1, r); return [...M.values()]; }
    // Người gửi phải đọc từ tin. Đọc từng khúc theo thứ tự nằm trên đĩa, giữa các khúc thì nhường cho người đang gõ.
    const S = this.q(`SELECT m.r r,m.ts ts,CASE WHEN m.self=1 THEN '~' WHEN ${KM}='' THEN '?' ELSE ${KM} END k FROM json_each(?) j CROSS JOIN msg m ON m.r=j.value${ng ? ` WHERE ${ng[0]}` : ''}`);
    for (let i = 0; i < L.length; i += 800) { for (const m of S.all(JSON.stringify([...L.subarray(i, i + 800)]), ...(ng ? ng[1] : []))) cong(can === 'ngay' ? Math.floor((m.ts + 252e5) / 864e5) : m.k, N.get(m.r) || 1, m.r); await nghi(); }
    return can === 'ngay' ? [...M.values()] : [...M.values()].sort((a, b) => b.n - a.n || b.r - a.r).slice(0, 300);
  }
  /** Đọc lướt chỉ mục chữ (khoảng 100 MB) để nó nằm sẵn trong bộ nhớ của máy: đĩa máy chủ chậm, để nguội thì lần gõ đầu mất cả giây.
      Đọc từng khúc 400 KB. Khúc nào phải lấy từ đĩa thì đọc xong nghỉ gấp thua lần chừng đó, để app còn ghi tin mới. Có phép tìm tới thì nhường. */
  async am(nhuong = () => false, thua = 1) {
    let id = 0, n = 0; this.amDoc = 0; for (;;) { const t = performance.now(), l = this.q('SELECT id,substr(block,-1) x FROM tim_data WHERE id>? ORDER BY id LIMIT 100').all(id); if (!l.length) return n; id = l.at(-1).id; n += l.length; const d = performance.now() - t; this.amDoc += d; await NGHI(d > 6 ? Math.min(400, d * thua) : 0); while (nhuong()) await NGHI(20); if (this.dung) return n; }
  }
}
