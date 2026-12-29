// Tìm và đọc kho tin cho một câu hỏi của trợ lý. Người hỏi thường nhớ đại khái: đúng người nhưng sai chữ, đúng chuyện nhưng sai ngày.
// Nên không chỉ dò từ khoá: nhận ra người, nhóm trong câu hỏi, đọc nguyên những đoạn chat quanh chuyện đó, rồi để trợ lý ra lệnh đọc thêm.
import { khoaGhi } from './ghi-nguoi.mjs';
import { flat, words, gio, gioThu, mocNgay, motBan, ngay, laBao } from './norm.mjs';

const NGAY = 864e5, GIO = 36e5, NHUONG = () => new Promise(r => setImmediate(r));
/** Chữ chỉ loại, không phải tên riêng: bỏ khi dò tên người, tên nhóm */
export const CHUNG = new Set('nhom anh chi em co chu bac ong ba group zalo mail telegram tele cong ty cty ncc nha cung cap ben doi sep ban'.split(' '));
/** Chữ gặp ở mọi tin, dò riêng một mình thì không giúp được gì. Đứng cạnh chữ khác (cụm hai chữ) thì vẫn dò. */
const BO = new Set('de duoc tren vay a oi u ah anh em chi chu bac ong ba tao may minh toi ban no ho ai gi nao dau sao vay the thi ma la co khong ko chua da dang se roi nua con het moi van cung rat qua lam nay kia do day ay nhu cho voi va cua o trong ngoai tren duoi truoc sau ra vao len xuong di den toi ve lai duoc bi phai can hay hoac nhung neu vi nen do bao nhieu may ngay gio hom qua tuan thang nam luc khi tin nhan gui goi noi keu bao hoi tra loi nho tim kiem xem giup chi lai cai con chiec cuoc doan mot hai ba nha nhe nhi dung giua theo cac moi tung het xong roi gan nhat'.split(' '));
const COT = 'm.r,m.conv,m.ts,m.who,m.self,m.kind,m.text,m.x,m.del,m.uid,c.name conv_name,c.acc,c.type', NOI = 'msg m CROSS JOIN conv c ON c.id=m.conv CROSS JOIN acc a ON a.id=c.acc', DOC = "m.kind NOT IN ('undo','sticker')";
const chuDau = s => String(s ?? '').normalize('NFC').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
/** Dấu của một chữ, không kể đặt ở đâu: "hoà" và "hòa" là một */
const dau = w => [...w.normalize('NFD').matchAll(/\p{M}|đ/gu)].map(m => m[0]).sort().join('');
/** Hai chữ có phải cùng một tên không: đúng cả dấu 1, một bên không gõ dấu 0,85, khác dấu (Hùng với Hưng) 0,25 */
export const giongChu = (x, y) => { const a = flat(x), b = flat(y); if (a !== b) return a.length >= 4 && b.startsWith(a) ? .7 : 0; const m = dau(x), n = dau(y); return m === n ? 1 : !m || !n ? .85 : .25; };
/** Phần tên chính: "Trần Văn Hùng - Cty ABC (điện)" → Trần Văn Hùng */
const tenChinh = s => String(s ?? '').split(/\s+[-–|/]\s*|\s*[([{]|\s*_/)[0].trim() || String(s ?? '');
/** Tên hỏi khớp tên này tới đâu, 0 là không khớp */
export function khopTen(hoi, ten) {
  let Q = chuDau(hoi).filter(w => !CHUNG.has(flat(w))); if (!Q.length) return 0; const Y = chuDau(ten); if (!Y.length) return 0; const chinh = chuDau(tenChinh(ten)), con = new Set(Y.keys()); let tong = 0, hut = 0;
  for (const x of Q) { let i = -1, d = 0; for (const j of con) { const g = giongChu(x, Y[j]); if (g > d) { d = g; i = j; } } if (i < 0) { hut++; continue; } con.delete(i); tong += d; }
  if (hut && !(Q.length >= 3 && hut === 1)) { const lien = Q.map(flat).join(''), nao = Y.map(flat).join(''); return lien.length >= 5 && nao.includes(lien) ? 1.6 + .4 * lien.length / nao.length : 0; }
  const m = tong / Q.length, cuoi = giongChu(Q.at(-1), chinh.at(-1) || ''), dauTen = giongChu(Q[0], chinh[0] || ''), du = chinh.length === Q.length && !hut; // tên gọi là chữ cuối của tên, hoặc chữ đầu khi danh bạ ghi "Hùng thợ sơn"
  return 2 * m + (du ? .8 : cuoi >= .7 ? .5 * cuoi : dauTen >= .7 ? .3 * dauTen : 0) + .4 * Math.min(1, Q.length / Math.max(1, chinh.length)) - (m < .5 ? 1 : 0);
}

/** Lệnh trợ lý được dùng để đọc thêm. Chỉ đọc, và chỉ trong kho tin. */
export const LENH = /^[ \t>*-]*(TIM|DOC|TEP|NGUOI)[ \t]*:[ \t]*(.+)$/gm;
export const tachLenh = s => [...String(s).matchAll(LENH)].slice(0, 6).map(m => ({ l: m[1], a: m[2].split('|').map(x => x.trim()) }));
const ngayLenh = s => { s = String(s || '').trim(); const t = mocNgay(s); if (t) return t; const m = /^(\d{1,2})[/-](\d{1,2})(?:[/-](\d{4}))?$/.exec(s); if (!m) return 0; const n = Number(m[3]) || Number(ngay(Date.now()).slice(0, 4)), k = y => mocNgay(`${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`) || 0; const v = k(n); return !m[3] && v > Date.now() + 30 * NGAY ? k(n - 1) : v; };

export class TraCuu {
  /** than(m, tu): nội dung một tin thành chữ, không kèm nơi và giờ. chi: chỉ đọc trong một cuộc trò chuyện. */
  constructor({ kho, than, tenNguon, chi = '' }) { Object.assign(this, { kho, than, tenNguon, chi }); this.tin = new Map(); this.so = []; this.daIn = new Map(); this.noi = []; this.bo = new Set(); this.tu = []; this.ung = []; this.diem = new Map(); this.cuoc = []; this.nguoiNhom = []; this.ghi = []; }

  /* ---------- người và nhóm ---------- */
  /** Nạp tên mọi cuộc trò chuyện và mọi người trong danh bạ, chia từng khúc để không chặn việc khác của app */
  async nap() {
    const { kho } = this, C = kho.q('SELECT c.id,c.name,c.norm,c.type,c.n,c.last_ts,c.acc FROM conv c JOIN acc a ON a.id=c.acc WHERE c.last_ts>0 AND c.ai=1 AND c.kin=0 AND a.ai=1').all(), M = new Map(C.map(c => [c.id, c])), rieng = new Set(kho.q('SELECT id FROM conv WHERE type=0').all().map(c => c.id)), tk = new Set(C.map(c => c.acc)); await NHUONG();
    if (!(kho.nhoTen?.luc > Date.now() - 6e5)) { const L = kho.q('SELECT acc,uid,name FROM ten').all(); for (let i = 0; i < L.length; i++) { L[i].f = ` ${words(L[i].name).join(' ')} `; if (i % 1500 === 1499) await NHUONG(); } kho.nhoTen = { luc: Date.now(), L }; }
    // người trong danh bạ có khi mang hai tên: tên mình đặt và tên họ tự đặt. Ai chưa có cuộc riêng thì vẫn gặp được ở trong nhóm.
    this.nguoiNhom = []; for (const t of kho.nhoTen.L) { const id = `${t.acc}:0:${t.uid}`, c = M.get(id); if (c) { if (c.name !== t.name) { c.ten2 = t.name; c.f2 = t.f; } } else if (!rieng.has(id) && tk.has(t.acc)) this.nguoiNhom.push(t); }
    for (const acc of tk) if (/^[zw]\d/.test(acc)) { const b = kho.ng.goc(acc); for (const uid in b) for (const ten of [b[uid].z, ...(b[uid].c || [])]) { if (!ten) continue; const id = `${acc}:0:${uid}`, c = M.get(id), f = ` ${words(ten).join(' ')} `; if (c) { if (!c.ten2) { c.ten2 = ten; c.f2 = f; } } else if (!rieng.has(id)) this.nguoiNhom.push({ acc, uid, name: ten, f, hien: kho.tenOf(acc, uid) }); } } this.cuoc = C;
    // ghi chú riêng chủ máy đã viết về người đó: công ty, mặt hàng, tình trạng. Chỉ gắn cho nơi trợ lý được đọc.
    const GC = kho.ghiNg?.so(); if (GC?.size) for (const c of C) { const g = c.type < 2 && GC.get(khoaGhi(c.id)); if (g && kho.ghiNg.choAi(c.id)) { c.ghi = kho.ghiNg.dong(g); c.fg = `${g.f} `; c.cty = g.cty; } }
  }
  /** Các tin đã chấm điểm theo chuyện đang hỏi, nằm trong một cuộc (hoặc của một người) */
  trung(cot, id, tran = 40_000) { if (!this.diem.size) return []; return this.kho.q(`SELECT r,ts,conv FROM msg WHERE ${cot}=? ${cot === 'uid' ? "AND uid<>''" : 'ORDER BY ts DESC'} LIMIT ?`).all(id, tran).filter(x => this.diem.has(x.r)).map(x => ({ ...x, d: this.diem.get(x.r) })); }
  /** Ai, nhóm nào mang tên này, xếp theo: đúng tên tới đâu, hay nhắn với mình không, và có nói tới chuyện đang hỏi không */
  nguoi(ten, n = 6) {
    const Q = chuDau(ten).filter(w => !CHUNG.has(flat(w))); if (!Q.length) return []; const goi1 = Q.length === 1 && Q[0].length < 6, t = Date.now(), cuoiQ = flat(Q.at(-1)), lien = Q.map(flat).join(''), coThe = s => s.includes(cuoiQ) || (lien.length >= 5 && s.replace(/[^\p{L}\p{N}]+/gu, '').includes(lien)), chung = (k, sl, luc) => k + Math.log10(sl + 1) * .25 + .35 * Math.exp(-(t - luc) / (30 * NGAY));
    let L = this.cuoc.filter(c => coThe(c.norm) || (c.f2 && coThe(c.f2)) || (c.cty && coThe(c.fg))).flatMap(c => { const k = Math.max(khopTen(ten, c.name), c.ten2 ? khopTen(ten, c.ten2) - .1 : 0, c.cty ? khopTen(ten, c.cty) - .1 : 0); return k > 0 ? [{ ...c, k, d: chung(k, c.n, c.last_ts) - (c.type === 0 ? 0 : goi1 ? (c.type === 1 ? .5 : .4) : c.type === 1 ? -.1 : .2) }] : []; }); if (L.some(c => c.type !== 2 && c.k > 1.5)) L = L.filter(c => c.type !== 2); L = L.sort((a, b) => b.d - a.d).slice(0, 14); // tên của thư là dòng tiêu đề, không phải tên ai
    const uid = new Map(); const chot = ` ${flat(Q.at(-1))}`; for (const x of this.nguoiNhom) { if (!x.f.includes(chot)) continue; const k = khopTen(ten, x.name) - (x.hien ? .1 : 0); if (k > 1.5 && !(uid.get(`${x.uid}`)?.k >= k)) uid.set(`${x.uid}`, { uid: x.uid, name: x.hien || x.name, ten2: x.hien ? x.name : undefined, acc: x.acc, k, type: -1 }); }
    L.push(...[...uid.values()].sort((a, b) => b.k - a.k).slice(0, 25).flatMap(u => { const s = this.kho.q("SELECT count(*) n,max(ts) t FROM msg WHERE uid=? AND uid<>''").get(u.uid); return s.n ? [{ ...u, id: `uid:${u.uid}`, n: s.n, last_ts: s.t, d: chung(u.k, s.n, s.t) - .35 }] : []; }).sort((a, b) => b.d - a.d).slice(0, 6));
    const tong = this.tu.reduce((s, x) => s + x.w, 0) || 1;
    for (const c of L) { const H = this.trung(c.type === -1 ? 'uid' : 'conv', c.type === -1 ? c.uid : c.id); c.hit = H; if (H.length) { const co = new Set(); for (const h of H) for (const i of this.vi(h.r)) co.add(i); const w = [...co].reduce((s, i) => s + this.tu[i].w, 0); c.chu = w / tong; c.d += 1.5 * c.chu * (c.type === 1 && c.n > 5000 ? .6 : 1); } }
    L.sort((a, b) => b.d - a.d); return L.slice(0, n);
  }

  /* ---------- chấm điểm tin theo chuyện đang hỏi ---------- */
  /** Những từ nào trong câu hỏi có ở tin này */
  vi(r) { const o = []; for (const [i, x] of this.tu.entries()) if (x.co.has(r)) o.push(i); return o; }
  /** Trong uid=? phải kèm uid<>'' thì SQLite mới dùng được chỉ mục, không thì quét cả kho.
      cum: [{ chu, he, chat }], chat: chỉ ghép cặp khi cả hai chữ đều có nghĩa. tru: chữ là tên người đang hỏi, không tính là chuyện. Mỗi cụm tách thành những cặp chữ đứng cạnh nhau và những chữ riêng đủ lạ, chữ càng hiếm càng nặng điểm. */
  async cham(cum, tru = new Set()) {
    const { kho } = this, N = kho.q('SELECT max(r) n FROM msg').get().n || 1, B = new Map(), them = (m, he, ten) => { if (!B.has(m) || B.get(m).he < he) B.set(m, { he, ten }); };
    for (const { chu, he, chat } of cum) for (const [j, c] of [chu, ...kho.cachViet(chu)].entries()) {
      const w = words(c).slice(0, 24); if (j && w.length === 1) them(`"${w[0]}"*`, he * 1.3, w[0]);
      for (let i = 0; i < w.length; i++) { const a = w[i], b = w[i + 1]; const la = x => BO.has(x) || CHUNG.has(x); if (tru.has(a)) continue; if (b && !tru.has(b) && !(la(a) && la(b)) && !(chat && (la(a) || la(b)))) them(`"${a} ${b}"`, he * (la(a) || la(b) ? .7 : 1.3), `${a} ${b}`); if (!BO.has(a) && !CHUNG.has(a) && (a.length > 2 || /\d/.test(a) && a.length > 1)) them(a.length >= 5 ? `"${a}"*` : `{norm them} : "${a}"`, he * (a.length >= 6 || /\d{3}/.test(a) ? 1.3 : .5), a); }
    }
    const L = []; for (const [m, x] of B) { const n = kho.q('SELECT count(*) n FROM tim WHERE tim MATCH ?').get(m).n; if (n) L.push({ ...x, m, n, w: x.he * Math.log(1 + N / n) }); await NHUONG(); }
    L.sort((a, b) => a.n - b.n); let tong = 0; this.tu = []; this.diem = new Map();
    for (const x of L.slice(0, 40)) { if (this.tu.length && (x.n > 30_000 || tong + x.n > 160_000)) break; tong += x.n; const rs = kho.khop(x.m); await NHUONG(); this.tu.push({ ...x, co: new Set(rs) }); await NHUONG(); for (const r of rs) this.diem.set(r, (this.diem.get(r) || 0) + x.w); await NHUONG(); }
  }
  /** Tin nặng điểm nhất trong toàn kho (hoặc một số nơi), không để một nơi chiếm hết */
  async nang({ n = 60, tu = 0, den = 0, kind = null, noi = null, mem = false } = {}) {
    if (!this.diem.size) return []; let E = [...this.diem.keys()]; if (E.length > 6000 && !noi && !(tu && !mem)) { const D = Float64Array.from(this.diem.values()).sort(), nguong = D[D.length - 6000]; await NHUONG(); E = E.filter(r => this.diem.get(r) >= nguong).sort((a, b) => this.diem.get(b) - this.diem.get(a) || b - a).slice(0, 6000); await NHUONG(); }
    const w = ['c.ai=1', 'a.ai=1', 'c.kin=0', 'm.del=0', DOC], a = []; if (noi) { w.push(`m.conv IN (${noi.map(() => '?').join()})`); a.push(...noi); } if (tu && !mem) { w.push('m.ts>=?'); a.push(tu); } if (den && !mem) { w.push('m.ts<?'); a.push(den); }
    const L = [], S = this.kho.db.prepare(`SELECT ${COT} FROM ${NOI} WHERE m.r IN (SELECT value FROM json_each(?)) AND ${w.join(' AND ')}`), t = Date.now(); for (let i = 0; i < E.length; i += 500) { L.push(...S.all(JSON.stringify(E.slice(i, i + 500)), ...a)); await NHUONG(); }
    for (const [i, m] of L.entries()) {
      if (i % 150 === 149) await NHUONG(); const s = ` ${words(`${m.who} ${String(m.text || '').slice(0, 3000)} ${m.conv_name}`).join(' ')} `, V = this.vi(m.r); let d = 0; for (const i of V) d += this.tu[i].w * (s.includes(` ${this.tu[i].ten}`) ? 1 : .5); // chữ chỉ có trong tệp dài thì nhẹ hơn chữ người ta nhắn
      m.d = d * (1 + .25 * Math.exp(-(t - m.ts) / (45 * NGAY))) * (kind?.includes(m.kind) ? 1.5 : 1) * (mem && (tu || den) ? (m.ts >= (tu || 0) - 3 * NGAY && m.ts < (den || 9e15) + 3 * NGAY ? 1.6 : 1) : 1);
    }
    L.sort((x, y) => y.d - x.d); const dem = new Map(); for (const m of L) { const k = dem.get(m.conv) || 0; dem.set(m.conv, k + 1); m.d2 = m.d * .88 ** k; } return motBan(L.sort((x, y) => y.d2 - x.d2).slice(0, n * 2)).slice(0, n);
  }

  /* ---------- đọc đoạn chat ---------- */
  /** Bỏ vào chồng tin sẽ đưa cho trợ lý. p càng cao càng được giữ khi quá dài. */
  vao(L, p, trung = 0) { let n = 0; for (const m of L) { const c = this.tin.get(m.r); if (!c) { this.tin.set(m.r, { m, p, trung }); n++; } else { if (c.p < p) c.p = p; if (trung) c.trung = 1; } } return n; }
  doan(conv, tu, den, n = 120) { return this.kho.q(`SELECT ${COT} FROM ${NOI} WHERE m.conv=? AND m.ts>=? AND m.ts<=? AND ${DOC} AND c.ai=1 AND a.ai=1 AND c.kin=0 ORDER BY m.ts,m.r LIMIT ?`).all(conv, tu, den, n); }
  truoc(conv, ts, n, tu = 0) { return this.kho.q(`SELECT ${COT} FROM ${NOI} WHERE m.conv=? AND m.ts<? AND m.ts>=? AND ${DOC} AND c.ai=1 AND a.ai=1 AND c.kin=0 ORDER BY m.ts DESC,m.r DESC LIMIT ?`).all(conv, ts, tu, n).reverse(); }
  cuoi(conv, n) { return this.truoc(conv, 9e15, n); }
  /** Tin quanh một mốc: vài tin trước để hiểu đang nói gì, rồi đọc tới, vì câu trả lời thường nằm mấy tin hay mấy ngày sau và không nhắc lại từ khoá */
  quanh(conv, ts, { truoc = 8, sau = 40, gioT = 24, gioS = 72 } = {}) { return [...this.truoc(conv, ts, truoc, ts - gioT * GIO), ...this.doan(conv, ts, ts + gioS * GIO, sau)]; }
  /** Gom các tin trúng trong một cuộc thành từng đợt nói chuyện, đợt nhiều từ hiếm đứng trước */
  dot(H, cach = 36 * GIO) {
    // tin chỉ dính một chữ thường gặp thì không tính
    const nang = this.tu.reduce((s, x) => Math.max(s, x.w), 0) * .35, dang = H.filter(h => this.vi(h.r).some(i => this.tu[i].w >= nang)); if (dang.length) H = dang;
    const D = []; for (const h of [...H].sort((a, b) => a.ts - b.ts)) { const c = D.at(-1); if (c && h.ts - c.den < cach) { c.den = h.ts; c.h.push(h); } else D.push({ tu: h.ts, den: h.ts, h: [h] }); }
    for (const c of D) { const co = new Set(); for (const h of c.h) for (const i of this.vi(h.r)) co.add(i); c.d = ([...co].reduce((s, i) => s + this.tu[i].w, 0) + Math.log2(1 + c.h.length)) * (1 + .3 * Math.exp(-(Date.now() - c.den) / (45 * NGAY))); } return D.sort((a, b) => b.d - a.d);
  }

  /** Lượt đọc đầu tiên theo kế hoạch: { loai, tu_khoa, cach_noi, hoi_thoai, tu_ngay, den_ngay, loai_tep }. viec: việc liên quan [{ conv, r }] */
  async dau(kh, q, viec = []) {
    const { kho, chi } = this, tu = mocNgay(kh.tu_ngay) || 0, den = mocNgay(kh.den_ngay) ? mocNgay(kh.den_ngay) + NGAY : 0, S = x => [].concat(x || []).map(String).filter(Boolean), T = S(kh.tu_khoa).slice(0, 8), TEN = S(kh.hoi_thoai).slice(0, 4);
    const kind = kh.loai_tep === 'anh' ? ['photo'] : kh.loai_tep === 'tep' ? ['file', 'mail'] : null, tenRieng = TEN.filter(t => { const w = words(t).filter(x => !CHUNG.has(x)); return w.length > 1 || w[0]?.length >= 5; }), tru = new Set(TEN.filter(t => !tenRieng.includes(t)).flatMap(t => words(t)));
    await kho.napTenLien(); await this.nap(); await this.cham([...T.map(chu => ({ chu, he: 1 })), ...tenRieng.map(chu => ({ chu, he: .8 })), ...(kh.loai === 'tim' ? [{ chu: q, he: .5, chat: 1 }] : []), ...S(kh.cach_noi).slice(0, 8).map(chu => ({ chu, he: .45, chat: 1 }))], tru);
    // Chữ đủ dài trong từ khoá có khi chính là tên một nhóm hay một công ty
    const doi = [...TEN, ...T.filter(t => { const w = words(t).filter(x => !CHUNG.has(x)); return w.length === 1 && w[0].length >= 6 || kho.cachViet(t).length; })], U = new Map(); this.ung = [];
    if (chi) U.set(chi, { ...this.cuoc.find(c => c.id === chi), id: chi, hit: this.trung('conv', chi), d: 9 });
    else for (const t of [...new Set(doi)]) { await NHUONG(); let L = this.nguoi(t); if (!TEN.includes(t)) L = L.filter(c => c.type !== 2).slice(0, 3); if (!L.length) continue; this.ung.push({ ten: t, L }); L.slice(0, 4).filter((c, i) => i === 0 || c.d > L[0].d - .55 || (c.chu || 0) > .5).slice(0, 3).forEach(c => { if (!U.has(c.id)) U.set(c.id, c); }); }
    // Chuyện đang hỏi có trong ghi chú riêng về ai thì nêu người đó ra, dù trong tin nhắn không ai nhắc tới chữ này
    this.ghi = chi ? [] : this.cuoc.filter(c => c.fg).map(c => ({ ...c, hit: [], w: T.filter(t => { const w = words(t).filter(x => !BO.has(x)); return w.length && w.every(x => c.fg.includes(` ${x}`)); }).length })).filter(c => c.w && !U.has(c.id)).sort((a, b) => b.w - a.w || b.last_ts - a.last_ts).slice(0, 15); for (const c of this.ghi.slice(0, 2)) if (U.size < 4) U.set(c.id, { ...c, d: 0 });
    const cu = [...U.values()].slice(0, 6), rieng = cu.filter(c => c.type !== -1); await NHUONG();
    let ngoai = chi || !['tim', 'viec', 'cho_tra_loi'].includes(kh.loai) ? [] : await this.nang({ n: rieng.length ? 40 : 60, tu, den, kind, mem: true }); ngoai = ngoai.filter(m => m.d2 > ngoai[0].d2 * .22);

    for (const c of rieng) {
      await NHUONG();
      const nhom = c.type === 1, D = this.dot(c.hit || []).slice(0, nhom ? 6 : 5);
      D.forEach((d, i) => { const H = new Map(d.h.map(h => [h.r, h.d])), L = this.quanh(c.id, d.den, { truoc: 8, sau: nhom ? 30 : 60, gioS: nhom ? 30 : 72 }); for (const h of [...d.h].sort((a, b) => b.d - a.d).slice(0, 12)) L.push(...this.quanh(c.id, h.ts, { truoc: 5, sau: 12, gioS: 30 })); this.vao(L.filter(m => H.has(m.r)), 100 - i * 4, 1); this.vao(L, 88 - i * 6); });
      if (tu || den) this.vao(kh.loai === 'tom_tat' ? this.doan(c.id, tu, den || 9e15, 220) : this.doan(c.id, (tu || den - NGAY) - NGAY, (den || tu + NGAY) + 2 * NGAY, 120), 92);
      if (kind) this.vao(kho.q(`SELECT ${COT} FROM ${NOI} WHERE m.conv=? AND m.kind IN (${kind.map(() => '?').join()}) AND m.del=0 ORDER BY m.ts DESC LIMIT 25`).all(c.id, ...kind), 58);
      // tin mới nhất ở đó phải có mặt, vì chuyện hay đổi về sau mà không ai nhắc lại từ khoá
      const M = this.cuoi(c.id, kh.loai === 'tom_tat' && !tu && !den ? 160 : 45), dinh = this.ung.some(u => u.L[0].id === c.id) || !!chi; if (kh.loai === 'tom_tat') this.vao(M, 85); else { this.vao(M.slice(-25), dinh ? 91 : 63); this.vao(M, 55); }
    }
    // Chuyện đó rộ lên ở nơi khác vào ngày nào thì đọc cả cuộc của người đang hỏi quanh ngày đó, dù ở đấy không ai nhắc lại từ khoá
    if (rieng.length && kh.loai === 'tim') for (const [i, d] of this.dot(ngoai.filter(m => !U.has(m.conv)).slice(0, 25)).slice(0, 3).entries()) for (const c of rieng.filter(c => c.type === 0).slice(0, 2)) this.vao(this.doan(c.id, d.tu - 36 * GIO, d.den + 60 * GIO, 50), 60 - i * 5);
    for (const v of viec.filter(v => v.conv && (!chi || v.conv === chi)).slice(0, 8)) { const m = v.r && kho.q('SELECT ts FROM msg WHERE r=?').get(v.r); this.vao(m ? this.quanh(v.conv, m.ts, { truoc: 6, sau: 25 }) : this.cuoi(v.conv, 25), 66); }
    if (!chi) for (const c of cu) if (c.uid || c.type === 0) { // người đó nói gì về chuyện này ở trong các nhóm
      const u = c.uid || c.id.split(':').slice(2).join(':'), H = (c.type === -1 ? c.hit : this.trung('uid', u, 20_000).filter(h => h.conv !== c.id)).sort((a, b) => b.d - a.d).slice(0, 12); for (const h of H) this.vao(this.quanh(h.conv, h.ts, { truoc: 4, sau: 8, gioT: 6, gioS: 24 }), 64); if (c.type === -1) for (const g of kho.q("SELECT conv,max(ts) t FROM msg WHERE uid=? AND uid<>'' GROUP BY conv ORDER BY t DESC LIMIT 3").all(u)) this.vao(this.quanh(g.conv, g.t, { truoc: 12, sau: 6 }), 50);
    }
    this.themQuanh(ngoai, 78, 48);
    if (kh.loai === 'tom_tat' && !rieng.length) this.vao(kho.q(`SELECT ${COT} FROM ${NOI} WHERE m.ts>=? AND m.ts<? AND ${DOC} AND c.ai=1 AND a.ai=1 AND c.kin=0 ORDER BY m.ts DESC LIMIT 300`).all(tu || Date.now() - NGAY, den || 9e15), 70);
    this.dung = cu; this.goc = { tu: this.tu, diem: this.diem }; return this.tin.size;
  }
  /** Tin trúng thì đọc kèm mấy tin trước và sau, thư thì đứng một mình cũng đủ nghĩa */
  themQuanh(L, p, q) { L.forEach((m, i) => { this.vao([m], p - i * .4, 1); if (m.type !== 2 && i < 30) this.vao(this.quanh(m.conv, m.ts, { truoc: 4, sau: i < 12 ? 14 : 7, gioT: 6, gioS: 48 }), q - i * .5); }); }

  /* ---------- in ra cho trợ lý đọc ---------- */
  ma(conv) { let i = this.noi.indexOf(conv); if (i < 0) i = this.noi.push(conv) - 1; return `@${i + 1}`; }
  ten(c) { return `${c.type === 1 ? 'Nhóm' : c.type === 2 ? 'Thư' : 'Chat riêng'} ${c.name}`; }
  /** Chọn tin đáng đọc nhất vừa trong ngan chữ, gom theo từng cuộc, đúng thứ tự thời gian. Số thứ tự nối tiếp qua các lượt. */
  in(ngan = 70_000) {
    const { kho } = this, tu = [...new Set(this.tu.flatMap(x => x.ten.split(' ')))].filter(w => !BO.has(w)); let n = 0, du = 12; const giu = [], moi = new Map(), sau = [];
    // tin trúng thì đưa đủ, tin quanh đó chỉ cần chữ người ta nhắn và mấy dòng đầu của tệp. Một nơi không chiếm quá hai phần ba.
    const lay = ({ m, p, trung }, tran) => { const s = this.than(m, tu, trung ? (du-- > 0 ? 1100 : 420) : 200), d = s.length + 45, c = moi.get(m.conv) || 0; if (n + d > ngan) return n < ngan * .97; if (c + d > tran) { sau.push({ m, p, trung }); return true; } n += d; moi.set(m.conv, c + d); giu.push({ m, p, s }); return true; };
    for (const x of [...this.tin.values()].filter(x => !this.daIn.has(x.m.r)).sort((a, b) => b.p - a.p || b.m.ts - a.m.ts)) if (!lay(x, ngan * .66)) break; for (const x of sau.splice(0)) if (!lay(x, ngan)) break;
    this.tin.clear(); const co = new Set(motBan(giu.map(g => g.m).sort((a, b) => b.ts - a.ts)).map(m => m.r)), by = new Map(); for (const g of giu) if (co.has(g.m.r)) (by.get(g.m.conv) || by.set(g.m.conv, []).get(g.m.conv)).push(g);
    const G = [...by.values()].sort((a, b) => Math.max(...b.map(x => x.p)) - Math.max(...a.map(x => x.p))), o = []; let tong = 0;
    const giua = kho.q("SELECT count(*) n FROM (SELECT 1 FROM msg WHERE conv=? AND ts>? AND ts<? AND kind NOT IN ('undo','sticker') LIMIT 2000)");
    for (const g of G) {
      g.sort((a, b) => a.m.ts - b.m.ts || a.m.r - b.m.r); const c = kho.q('SELECT id,name,type,n,last_ts,acc FROM conv WHERE id=?').get(g[0].m.conv); o.push(`\n=== ${this.ma(c.id)} ${this.ten(c)} (${this.tenNguon(c.acc)}), ${c.n} tin, tin cuối ${gio(c.last_ts)} ===`); const gc = this.ghiCua(c, g); if (gc) o.push(`(${gc})`); let cu = 0;
      for (const { m, s } of g) { if (cu && m.ts - cu > 6e4 && c.type !== 2) { const k = this.sot(giua, c.id, cu, m.ts); if (k) o.push(`(… còn ${k} tin ở giữa chưa đưa …)`); } this.so.push(m); this.daIn.set(m.r, this.so.length); tong++; o.push(`[${this.so.length}] ${gioThu(m.ts)} ${laBao(m) ? 'THÔNG BÁO CỦA ỨNG DỤNG' : m.self ? 'CHÍNH CHỦ' : m.who || '?'}: ${s}`); cu = m.ts; }
      if (c.type !== 2) { const k = this.sot(giua, c.id, cu, 9e15); if (k) o.push(`(… còn ${k} tin mới hơn chưa đưa …)`); }
    } return { chu: o.join('\n').trim(), n: tong, noi: G.length };
  }
  /** Số tin nằm giữa hai mốc mà trợ lý chưa được đọc ở lượt nào, để nó không tưởng là không ai nói gì */
  sot(q, conv, a, b) { const k = q.get(conv, a, b).n; if (!k) return 0; if (k === 2000) return 'hơn 2000'; let da = 0; for (const m of this.so) if (m.conv === conv && m.ts > a && m.ts < b) da++; return Math.max(0, k - da); }
  /** Các người, nhóm trùng tên với tên trong câu hỏi, để trợ lý biết đang đọc ai và còn ai khác */
  inTen() { return [...this.ung.map(({ ten, L }) => `"${ten}":\n${L.map(c => this.dongTen(c)).join('\n')}`), ...(this.ghi.length ? [`Người có GHI CHÚ RIÊNG của chính chủ khớp chuyện đang hỏi:\n${this.ghi.map(c => this.dongTen(c)).join('\n')}`] : [])].join('\n'); }
  /** Ghi chú riêng của chủ về người, nhóm của đoạn sắp đưa. Thư thì tính theo người gửi. */
  ghiCua(c, g) { const G = this.kho.ghiNg; if (!G?.so().size) return ''; return [...new Set(c.type === 2 ? g.filter(x => !x.m.self && x.m.uid?.includes('@')).map(x => `mail:${x.m.uid}`) : [c.id])].slice(0, 3).map(v => [v, G.so().get(khoaGhi(v))]).filter(x => x[1] && G.choAi(x[0])).map(([v, x]) => `ghi chú riêng của chính chủ về ${c.type === 2 ? v.slice(5) : c.name}: ${G.dong(x)}`).join('. '); }
  dongTen(c) { return `- ${c.type === -1 ? `Người trong nhóm ${c.name}, chưa có chat riêng` : `${this.ma(c.id)} ${this.ten(c)} (${this.tenNguon(c.acc)})`}${c.ten2 && c.ten2 !== c.name ? ` (tên Zalo: ${c.ten2})` : ''}, ${c.n} tin, gần nhất ${gio(c.last_ts).slice(0, 10)}${c.hit?.length ? `, ${c.hit.length} tin có chữ liên quan` : ''}${c.ghi ? `. Ghi chú riêng của chính chủ: ${c.ghi}` : ''}`; }

  /* ---------- trợ lý ra lệnh đọc thêm ---------- */
  /** "@3", "[12]" hoặc tên → các cuộc trò chuyện */
  timNoi(s) {
    s = String(s || '').trim(); if (this.chi) return [this.chi]; const a = /^@(\d+)/.exec(s); if (a) return this.noi[a[1] - 1] ? [this.noi[a[1] - 1]] : []; const b = /^\[?(\d+)\]?$/.exec(s); if (b && this.so[b[1] - 1]) return [this.so[b[1] - 1].conv]; if (!s) return [];
    const t = s.replace(/^(nhóm|chat riêng|chat|thư)\s+/i, ''), dung = this.cuoc.filter(c => c.name === t || c.name === s); if (dung.length) return dung.slice(0, 2).map(c => c.id); const L = this.nguoi(t, 3).filter(c => c.type !== -1); return L.filter(c => c.d > L[0].d - .4).slice(0, 2).map(c => c.id);
  }
  tenNoi(ids) { return ids.map(id => this.kho.q('SELECT name FROM conv WHERE id=?').get(id)?.name).filter(Boolean).join(', '); }
  /** Chạy một lệnh. Trả { ke: ghi chú cho trợ lý, tt: câu hiện lên màn hình, tep: tin cần đọc hết tệp } */
  async chay({ l, a }) {
    const ng = (x, y) => { const tu = ngayLenh(x), d = ngayLenh(y); return { tu, den: d ? d + NGAY - 1 : tu ? tu + NGAY - 1 : 0 }; }, khoang = (tu, den) => (tu ? ` ngày ${gio(tu).slice(0, 5)}${den - tu > NGAY ? ` tới ${gio(den).slice(0, 5)}` : ''}` : '');
    if (l === 'NGUOI') { const L = this.nguoi(a[0], 10); return { tt: `Em dò lại tên ${a[0]}`, ke: `NGUOI "${a[0]}":\n${L.map(c => this.dongTen(c)).join('\n') || '(không có ai, không có nhóm nào tên giống vậy)'}` }; }
    if (l === 'TEP') { const R = [...a.join(' ').matchAll(/\d+/g)].map(m => this.so[m[0] - 1]).filter(Boolean).slice(0, 3); return R.length ? { tt: 'Em mở tệp ra đọc', ke: '', tep: R } : { tt: '', ke: `TEP ${a[0]}: không có tin mang số đó` }; }
    if (l === 'DOC') {
      const s = /^\[?(\d+)\]?$/.exec(a[0]), g = s && this.so[s[1] - 1], C = this.timNoi(a[0]), { tu, den } = ng(a[1], a[2]); if (!C.length) return { tt: '', ke: `DOC ${a[0]}: không thấy cuộc trò chuyện này. Dùng NGUOI để dò tên.` }; let n = 0, con = 0;
      for (const c of C) { const L = tu ? this.doan(c, tu, den, 201) : g ? [...this.truoc(c, g.ts, 40), ...this.doan(c, g.ts, 9e15, 100)] : this.chuaDoc(c, 150); if (tu && L.length > 200) { con = this.kho.q('SELECT count(*) n FROM msg WHERE conv=? AND ts>? AND ts<=?').get(c, L[199].ts, den).n; L.length = 200; } n += this.vao(L.filter(m => !this.daIn.has(m.r)), 90); }
      return { tt: `Em đọc thêm ${this.tenNoi(C)}${khoang(tu, den)}`, ke: n ? con ? `DOC ${a[0]}: còn ${con} tin cuối khoảng này chưa đưa, cần thì đọc tiếp từng ngày.` : '' : `DOC ${a.join(' | ')}: không có tin nào thêm ngoài những tin đã đưa.` };
    }
    const C = a[1] ? this.timNoi(a[1]) : this.chi ? [this.chi] : null, { tu, den } = ng(a[2], a[3]); if (a[1] && !C.length) return { tt: '', ke: `TIM ${a[0]}: không thấy cuộc trò chuyện "${a[1]}".` };
    await this.cham(a[0].split(/[;,]/).map(chu => ({ chu, he: 1 }))); const L = (await this.nang({ n: 40, tu, den, noi: C })).filter(m => !this.daIn.has(m.r)); this.themQuanh(L.slice(0, 40), 90, 60);
    return { tt: `Em tìm thêm "${a[0]}"${C ? ` ở ${this.tenNoi(C)}` : ''}`, ke: L.length ? '' : `TIM "${a[0]}"${a[1] ? ` ở ${a[1]}` : ''}: không có tin nào thêm.` };
  }
  /** Tin mới nhất ở một nơi mà trợ lý chưa đọc */
  chuaDoc(c, n) { return this.cuoi(c, n + 200).filter(m => !this.daIn.has(m.r)).slice(-n); }
  /** Trợ lý định nói "không thấy": đọc rộng ra quanh người và chuyện đang hỏi, để ít nhất có tin gần nhất mà đưa */
  async rong() {
    if (this.goc) Object.assign(this, this.goc); const n0 = this.tin.size; for (const c of (this.dung || []).filter(c => c.type !== -1).slice(0, 3)) { for (const d of this.dot(c.hit || []).slice(0, 3)) this.vao(this.doan(c.id, d.tu - 5 * NGAY, d.den + 8 * NGAY, 120).filter(m => !this.daIn.has(m.r)), 80); this.vao(this.chuaDoc(c.id, 80), 70); }
    this.themQuanh((await this.nang({ n: 90, noi: this.chi ? [this.chi] : null })).filter(m => !this.daIn.has(m.r)), 75, 55); return this.tin.size - n0;
  }
}
