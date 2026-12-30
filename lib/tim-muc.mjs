
// Ô tìm chia mục như Zalo: Người và nhóm, Tin nhắn, Tệp (theo tên), Chữ trong tệp (nội dung PDF, Word, Excel, chữ trong ảnh).
// Chỉ mục tìm chữ có ba cột: norm (chữ của tin, tên tệp), who (người gửi), them (chữ đọc được bên trong tệp, ảnh, tiếng nói). Mỗi mục hỏi đúng cột của nó.
import { bocDuoc } from './boc.mjs';
import { choHay, moiDoan, phang1, trich } from './bo-tim.mjs';
import { Kho } from './kho.mjs';
import { khoaGhi } from './ghi-nguoi.mjs';
import { CU, MayTim } from './may-tim.mjs';
import { words } from './norm.mjs';
import { nhomTep } from '../public/loaitep.js';

export { DEM_TOI, choHay, moiDoan, phang1, trich } from './bo-tim.mjs';
const LOI = (st, t) => Object.assign(new Error(t), { st }), NGHI = () => new Promise(r => setImmediate(r)), DU = 100, SOTEN = new Intl.Collator('vi').compare;

export class TimMuc {
  /** theoSo: người có số điện thoại khớp trong danh bạ Zalo đang nối, [{ id: cuộc trò chuyện, sdt, giu: 1 là số app đã cất }]. tho: tìm ở luồng riêng (lib/may-tim.mjs) */
  constructor({ kho, suu, thu = null, theoSo = () => [], tho = false, nap = 1500, log = () => {} }) { Object.assign(this, { kho, suu, thu, theoSo }); this.nho = new Map(); this.coNh = new Map(); this.may = new MayTim({ kho, muc: suu.muc, tho, nap, log }); }
  tat1() { return this.may.tat(); }
  nhoLai(k, ms, f) { const c = this.nho.get(k), n = Date.now(); if (c?.het > n) return c.v; if (this.nho.size > 500) this.nho.clear(); const v = f(); this.nho.set(k, { v, het: n + ms }); return v; }

  /* ---------- câu gõ thành phép tìm ---------- */
  /** Chữ đang gõ chỉ là tên của người đang lọc: muốn xem mọi thứ người đó gửi */
  laTen({ nguoi: k, acc }, w) {
    const T = k[0] === '=' ? [k.slice(1)] : k.includes('@') ? [k, this.thu?.so.get(k.toLowerCase())?.ten] : this.kho.accs().filter(a => !acc || a.id === acc).flatMap(a => this.kho.ng.moiTen(a.id, k)), f = words(T.filter(Boolean).join(' ')); return w.every(x => f.some(y => y.startsWith(x)));
  }
  /** Phần phải hỏi sổ tên, sổ mail thì làm ở đây, còn lại giao cho bộ tìm (lib/bo-tim.mjs). null: chưa gõ chữ nào */
  phep(o) {
    const w = words(o.q).slice(0, 12), k = o.nguoi; if (!w.length) return null; const ng = !k || k === '~' || k === '?' ? null : k[0] === '=' ? { ten: k.slice(1) } : { uid: k.includes('@') ? [...(this.thu?.so.get(k.toLowerCase())?.goc || [k])] : [k] };
    return { q: o.q, acc: o.acc || '', loai: o.loai || '', nguoi: k || '', tu: o.tu || 0, den: o.den || 0, truoc: o.truoc || 0, r: o.r || 0, off: o.off || 0, roi: !!o.roi, cau: this.kho.cauTen(o.q), cauThem: Kho.cau(o.q), ng, het: !!ng && this.laTen(o, w) };
  }
  /** Vừa ẩn một cuộc đúng lúc đang tìm thì dòng của nó cũng không được ra */
  hien(l) { const S = this.kho.q('SELECT kin FROM conv WHERE id=?'); return l.filter(m => S.get(m.conv)?.kin === 0); }

  /* ---------- vẽ từng dòng ---------- */
  hinhTin(m, w, het) {
    const { kho } = this, x = JSON.parse(m.x), [a, t, z] = m.conv.split(':'), chu = kho.ng.chuHien(m.conv, m.text), d = { r: m.r, conv: m.conv, ts: m.ts, who: m.who, self: m.self, kind: m.kind, name: x.name || x.sub, conv_name: m.conv_name, anh: m.type === 2 ? '' : kho.anh(a, t === '1' ? 'g' : 'u', z), acc: m.acc, type: m.type };
    const c = trich(chu, w, { truoc: 24, dai: 260 }), { nghe } = m; d.text = nghe ? nghe.doan : c && c.p > 34 ? c.doan : chu.slice(0, 300); if (nghe) d.nghe = 1; else if (het || (m.type === 2 && choHay(phang1(d.name || ''), w)?.lien)) Object.assign(d, { dau: 1, text: chu.slice(0, 300) }); /* đang xem mọi tin của một người, hay tiêu đề thư đã có đủ chữ, thì hiện từ đầu tin */ return d;
  }
  hinhTep(L) {
    if (!L.length) return []; const S = this.kho.q('SELECT r,i,conv,ts,kieu,ten,nang FROM timmon WHERE r=? AND i=? AND loai=1');
    return this.suu.ve(this.hien(L.map(x => S.get(x.r, x.i)).filter(Boolean)), { loai: 'tep', q: '', ghi: true }).map(m => ({ ...m, acc: m.conv.split(':')[0] }));
  }
  hinhChu(m) {
    const x = JSON.parse(m.x), c = m.chu, d = { r: m.r, conv: m.conv, cn: m.conv_name, ct: m.type, acc: m.acc, ts: m.ts, who: m.who, self: m.self, kind: m.kind, doan: c.doan, khop: c.khop, trang: c.trang, sheet: c.sheet };
    if (m.kind === 'photo') { if (m.text) d.text = m.text.slice(0, 200); return d; } if (m.kind === 'file') return { ...d, i: 0, ten: x.name || m.text || 'Tệp', nhom: nhomTep(x.name || m.text) };
    // Thư có nhiều tệp đọc được: biết chắc tệp nào thì nói tên tệp đó, không thì nói là một trong mấy tệp
    const F = (x.files || []).map((f, i) => ({ i, ten: f.name || 'Tệp' })), doc = F.filter(f => bocDuoc(f.ten)), loai = c.sheet !== undefined ? doc.filter(f => /\.xls[xm]$/i.test(f.ten)) : c.trang ? doc.filter(f => /\.pdf$/i.test(f.ten)) : doc, f = c.tep !== undefined ? F[c.tep] : loai.length === 1 ? loai[0] : doc.length === 1 ? doc[0] : null;
    return f ? { ...d, i: f.i, ten: f.ten, nhom: nhomTep(f.ten) } : { ...d, ten: (loai.length ? loai : doc).map(y => y.ten).join(', ') || 'Tệp kèm thư', nhieu: (loai.length ? loai : doc).length || 1, nhom: nhomTep((loai[0] || doc[0])?.ten) };
  }
  /** Các chỗ khớp trong một tệp, để xem nhanh mà chưa cần mở Word, Excel */
  cho(r, q) { const w = words(q).slice(0, 12), m = this.kho.q('SELECT conv,x,text,kind FROM msg WHERE r=?').get(Number(r)), c = m && this.kho.q('SELECT text FROM chu WHERE r=?').get(Number(r))?.text; if (!c || !w.length) throw LOI(404, 'Tệp này chưa đọc được chữ bên trong'); return moiDoan(c, w); }

  /* ---------- người và nhóm ---------- */
  /** Sổ tên trong bộ nhớ: C là các cuộc trò chuyện và nhóm, N là mọi người app biết tên, kể cả người chỉ gặp trong nhóm. Dựng một lần, sau đó chỉ đọc lại dòng nào kho vừa đổi. */
  so() {
    const { may, kho } = this; if (!this.C) { may.cuoc.clear(); may.ten.clear(); this.C = new Map(this.docC().map(c => [c.id, this.gonC(c)])); this.N = new Map(this.docN().map(x => [`${x.acc} ${x.uid}`, this.gonN(x)])); return; }
    if (may.cuoc.size) { const S = kho.q('SELECT id,acc,type,zid,name,norm,last_ts,kin FROM conv WHERE id=? AND type<2'); for (const id of may.cuoc) { const c = S.get(id), cu = this.C.get(id); if (cu ? cu.kin !== c?.kin || cu.name !== c.name : c?.type === 1) { this.nho.clear(); this.coNh.clear(); } /* nhóm vừa ẩn thì tên nó không được còn ở dòng Nhóm chung */ if (c) this.C.set(id, this.gonC(c, cu)); else this.C.delete(id); } may.cuoc.clear(); }
    if (may.ten.size) { const S = kho.q("SELECT acc,uid,name FROM ten WHERE acc=? AND uid=? AND name<>''"); for (const k of may.ten) { const i = k.indexOf(' '), x = S.get(k.slice(0, i), k.slice(i + 1)); if (x) this.N.set(k, this.gonN(x)); else this.N.delete(k); } may.ten.clear(); }
  }
  docC() { return this.kho.q('SELECT id,acc,type,zid,name,norm,last_ts,kin FROM conv WHERE type<2').all(); }
  docN() { return this.kho.q("SELECT acc,uid,name FROM ten WHERE name<>''").all(); }
  gonC(c, cu) { return { ...c, f: cu?.name === c.name ? cu.f : ` ${words(c.name).join(' ')}` }; }
  gonN(x) { return { ...x, f: ` ${words(x.name).join(' ')}` }; }
  /** Dựng sẵn sổ tên lúc app vừa bật, chia khúc nhỏ để app không khựng: gõ chữ đầu tiên là có người ngay */
  async napTen() {
    if (this.C || this.may.dung) return; const L = this.docC(), P = this.docN(), C = new Map(), N = new Map(); this.may.cuoc.clear(); this.may.ten.clear(); let n = 0; const nghi = async () => { if (++n % 400 === 0) await NGHI(); };
    for (const c of L) { C.set(c.id, this.gonC(c)); await nghi(); } for (const x of P) { N.set(`${x.acc} ${x.uid}`, this.gonN(x)); await nghi(); } if (!this.C) { this.C = C; this.N = N; }
  }
  /** Sổ tên gốc của từng tài khoản, mỗi sổ chỉ mở một lần trong một lượt tìm: sổ dài, mở lại cho từng người thì đứng cả giây */
  soGoc() { const G = new Map(); return acc => { let b = G.get(acc); if (!b) G.set(acc, b = this.kho.ng.goc(acc)); return b; }; }
  tenKhac(acc, uid, goc) { const o = goc(acc)[uid]; return o ? [o.z, ...(o.c || [])].filter(Boolean) : []; }
  /** Nhóm có cả mình và người này, mới nhắn trước. Nhóm đang ẩn, nhóm đã rời thì không kể. */
  nhomCua(acc, uid) { return this.nhoLai(`nhom ${acc} ${uid}`, 6e5, () => this.kho.q("SELECT id,name FROM conv WHERE id IN (SELECT conv FROM tv WHERE uid=?1 UNION SELECT c FROM (WITH RECURSIVE k(c) AS (SELECT min(conv) FROM msg WHERE uid=?1 AND uid<>'' UNION ALL SELECT (SELECT min(conv) FROM msg WHERE uid=?1 AND uid<>'' AND conv>k.c) FROM k WHERE k.c IS NOT NULL) SELECT c FROM k WHERE c IS NOT NULL)) AND acc=?2 AND type=1 AND kin=0 ORDER BY last_ts DESC LIMIT 12").all(uid, acc).filter(x => !this.kho.get(`roi:${x.id}`)).map(x => x.name)); }
  /** Có chung nhóm nào không. Hỏi cho cả trăm người trong một lần tìm nên đi đường ngắn nhất trước, và nhớ câu trả lời. */
  coNhom(acc, uid) {
    const k = `${acc} ${uid}`, c = this.coNh.get(k), nay = Date.now(); if (c?.het > nay) return c.v; const co = this.kho.q('SELECT conv FROM tv WHERE uid=?').all(uid).some(({ conv }) => { const x = this.C.get(conv); return x && x.type === 1 && !x.kin && x.acc === acc && !this.kho.get(`roi:${conv}`); });
    const v = co || this.nhomCua(acc, uid).length > 0; if (this.coNh.size > 2e4) this.coNh.clear(); this.coNh.set(k, { v, het: nay + 6e5 }); return v;
  }
  /** Người và nhóm khớp tên hoặc số điện thoại: { n, ds }. Đang trò chuyện đứng trước, rồi tới người chỉ có trong danh bạ, rồi người chỉ gặp trong nhóm. n đếm tới 100 là dừng, màn hình hiện 99+. */
  nguoi(o, limit = 200) {
    const { kho } = this, w = words(o.q).slice(0, 12), ds = []; if (!w.length) return { n: 0, ds }; this.so(); const goc = this.soGoc(), dau = w.map(x => ` ${x}`), gon = dau.join(''), hop = f => (f === gon ? 3 : dau.every(x => f.includes(x)) ? 2 : w.every(x => f.includes(x)) ? 1 : 0), phang = t => ` ${words(t).join(' ')}`;
    const diem = (t, khac, cu) => { const a = hop(t), k = a < 2 && khac.map(x => [hop(phang(x)), x]).sort((x, y) => y[0] - x[0])[0], b = k?.[0] > a ? k : [a, '']; return b[0] && { bac: (b[0] === 3 && cu ? -1 : b[0] > 1 ? 0 : 2) + (cu ? 0 : 1), gz: b[1] || undefined }; };
    /* ghi chú riêng của chủ cũng tìm được: gõ tên công ty hay mặt hàng thì ra người */ const GC = kho.ghiNg?.khop(w) || new Map(), theoGhi = v => { const g = GC.size && GC.get(khoaGhi(v)); return g ? { bac: 1.5, gc: kho.ghiNg.vi(g, w) } : null; };
    const so = new Map(this.theoSo(o.q, o.acc).map(x => [x.id, x]));
    for (const c of this.C.values()) { if (c.kin || (o.acc && c.acc !== o.acc)) continue; const { sdt, giu } = so.get(c.id) || {}, khac = c.type ? [] : this.tenKhac(c.acc, c.zid, goc), gc = theoGhi(c.id); if (!sdt && !gc && !khac.length && !w.every(x => c.norm.includes(x))) continue; const d = diem(c.f, khac, c.last_ts) || (sdt && { bac: -1 }) || gc; if (d) ds.push({ ...d, ts: c.last_ts, id: c.id, ten: c.name, sdt, giu }); }
    const cat = kho.accCat(); for (const v of this.thu?.nguoiCon() || []) { // hộp thư đã cất hay đã xoá thì người viết thư ở đó cũng không hiện
      const co = w.every(x => v.tim.includes(x)), gc = !co && theoGhi(`mail:${v.dc}`); if ((o.acc && !v.acc.has(o.acc)) || !(co || gc)) continue; const d = gc || diem(phang(`${v.ten} ${v.dc}`), [], v.ts) || { bac: 2 }; ds.push({ ...d, bac: d.bac === -1 || !d.bac ? (v.diem >= 1 ? 0 : 1) : d.bac, ts: v.ts, mail: v, ten: v.ten || v.dc }); }
    const minh = new Map(); if (o.acc?.[0] !== 'm') for (const x of this.N.values()) {
      if (o.acc && x.acc !== o.acc) continue; const co = w.every(y => x.f.includes(y)), g = this.tenKhac(x.acc, x.uid, goc), gc = theoGhi(`${x.acc}:0:${x.uid}`); if (!co && !g.length && !gc) continue; const d = diem(x.f, g, 0) || gc; if (!d || this.C.get(`${x.acc}:0:${x.uid}`)?.type === 0) continue;
      if (!minh.has(x.acc)) minh.set(x.acc, String(kho.get(`${x.acc}.uid`) || '')); if (minh.get(x.acc) !== x.uid) ds.push({ ...d, bac: d.bac + .5, ts: 0, ng: x, ten: x.name });
    }
    // Người chỉ gặp trong nhóm thì phải còn chung nhóm mới kể, trừ khi chủ đã ghi chú riêng về họ. Xếp trước rồi mới hỏi, đủ số cần là dừng.
    const dc = new Set(kho.accs().filter(a => a.kind === 'mail').map(a => a.who.toLowerCase())), X = ds.filter(x => !x.mail || !dc.has(x.mail.dc)).sort((a, b) => a.bac - b.bac || b.ts - a.ts || SOTEN(a.ten, b.ten)), can = Math.max(DU, limit), L = []; for (const x of X) { if (L.length >= can) break; if (!x.ng || x.gc || this.coNhom(x.ng.acc, x.ng.uid)) L.push(x); }
    const dau1 = L.slice(0, limit), ids = dau1.filter(x => x.id).map(x => x.id), M = new Map(ids.length ? kho.convs({ ids, limit: ids.length }).map(c => [c.id, c]) : []);
    return { n: L.length, ds: dau1.map(x => {
      if (x.mail) return { k: 'mail', ten: x.ten, gc: x.gc, dc: x.mail.dc, ts: x.ts, acc: o.acc || [...x.mail.acc].find(a => !cat.has(a)), accs: [...x.mail.acc].filter(a => !cat.has(a)) }; if (x.ng) { const nhom = this.nhomCua(x.ng.acc, x.ng.uid); return { k: 'ng', acc: x.ng.acc, uid: x.ng.uid, ten: x.ten, gz: x.gz, gc: x.gc, anh: kho.anh(x.ng.acc, 'u', x.ng.uid), nhom: nhom.slice(0, 2), sn: nhom.length }; }
      const c = M.get(x.id); return c && { ...c, k: 'c', gz: x.gz, gc: x.gc, sdt: x.sdt, giu: x.giu, ...(c.type ? { sl: kho.q('SELECT count(*) n FROM tv WHERE conv=?').get(c.id).n || undefined } : { nhom: this.nhomCua(c.acc, c.id.split(':')[2]).slice(0, 2) }) };
    }).filter(Boolean) };
  }

  /* ---------- gom lại ---------- */
  /** Sổ người viết mail. App vừa bật thì sổ này dựng mất mấy giây: không bắt người đang gõ phải đợi. Trả true: sổ chưa xong, phần người còn thiếu, trang sẽ hỏi lại. */
  async napThu() { const p = this.thu?.napSo?.(); return !!p && Promise.race([p.then(() => false), new Promise(r => setTimeout(r, 400, true))]); }
  /** Lọc theo một địa chỉ mail thì phải đợi sổ xong mới biết đủ mọi cách viết hoa, viết thường của địa chỉ đó */
  async duThu(o) { if (o.nguoi?.includes('@')) await this.thu?.napSo?.(); }
  /** Ai đã gửi những thứ đang khớp, ngày nào có gì: để hai nút lọc hiện đúng số của mục đang xem */
  async loc(muc, o, can) {
    if (!['nguoi', 'ngay'].includes(can)) throw LOI(400, 'Không có bộ lọc này'); if (can === 'ngay') await this.duThu(o); const p = this.phep(can === 'nguoi' ? { ...o, nguoi: '' } : { ...o, tu: 0, den: 0 }); if (!p) return can === 'ngay' ? {} : [];
    const l = await this.may.hoi('loc', [muc, p, can]); return can === 'ngay' ? Object.fromEntries(l.map(y => [new Date(y.k * 864e5).toISOString().slice(0, 10), y.n])) : this.suu.nguoiRa(l);
  }
  /** Mục Tất cả: mỗi mục vài kết quả đầu. chi: chỉ lấy phần người (có ngay) hoặc phần tin, tệp (vào sau). ma: mã của trang đang hỏi, gõ thêm chữ thì phép tìm cũ của trang đó bỏ dở và trả { cu: 1 }. */
  async tat(o, { nguoi = 4, chi = '', ma = '' } = {}) {
    const mot = !o.nguoi && words(o.q).join('').length < 2, loc = o.nguoi || o.tu || o.den, ra = {}, KHONG = { n: 0, ds: [] }; await this.duThu(o); if (chi !== 'tin' && !loc && o.acc?.[0] !== 'z' && await this.napThu()) ra.chua = 1;
    if (chi !== 'tin') ra.nguoi = loc ? KHONG : this.nguoi(o, mot ? 12 : nguoi); if (mot && words(o.q).length) ra.mot = 1; if (chi === 'nguoi') return ra;
    await NGHI(); const p = mot ? null : this.phep(o); /* mới gõ một chữ cái thì tin nào cũng khớp: chỉ tìm người, tìm nhóm */ if (!p) return { ...ra, tin: KHONG, tep: KHONG, chu: KHONG };
    const k = await this.may.hoi('tat', [p], ma); if (k === CU) return CU; const { w } = k;
    return { ...ra, tin: { n: k.tin.n, roi: k.tin.roi, ds: this.hien(k.tin.l).map(m => this.hinhTin(m, w, p.het)) }, tep: { n: k.tep.n, roi: k.tep.roi, ds: this.hinhTep(k.tep.l) }, chu: { n: k.chu.n, roi: k.chu.roi, ds: this.hien(k.chu.l).map(m => this.hinhChu(m)) } };
  }
  /** Tên những người khác bắt đầu bằng đúng tên mình, để "@An Vật Tư" không bị tính là nhắc An. Tin của Zalo 1, Messenger, WeChat không ghi mã người được nhắc nên chỉ còn cách này. */
  tenDai(acc, uid, ten) {
    const k = `${acc}|${ten.join('|')}`, n = (this.dai ??= new Map()).get(acc); if (n?.k === k && Date.now() - n.luc < 6e4) return n.L; const nho = s => String(s).normalize('NFC').toLowerCase(), M = ten.map(t => `${nho(t)} `), L = new Set(), xet = (u, t) => { if (t && u !== uid && M.some(x => (t = nho(t)).startsWith(x))) L.add(t); };
    for (const x of this.kho.q('SELECT uid,name FROM ten WHERE acc=?').all(acc)) xet(x.uid, x.name); const g = this.kho.ng.goc(acc); for (const u in g) for (const t of [g[u].z, ...(g[u].c || [])]) xet(u, t); const r = [...L]; this.dai.set(acc, { k, luc: Date.now(), L: r }); return r;
  }
  /** Lọc tin nhắn như Zalo, lúc chưa gõ chữ nào. nhac: tin trong nhóm nhắc tên mình, cam: tin mình gửi được người khác thả cảm xúc. */
  async rieng(muc, o, { ma = '' } = {}) {
    const { kho } = this, A = kho.accs().filter(a => a.kind !== 'mail').map(a => { const uid = String(kho.get(`${a.id}.uid`) || ''); const ten = [...new Set([a.who, kho.get(`${a.id}.un`), ...(uid ? kho.ng.moiTen(a.id, uid) : [])])].filter(t => t && words(t).length); return { acc: a.id, uid, ten, dai: muc === 'nhac' ? this.tenDai(a.id, uid, ten) : [] }; });
    const k = await this.may.hoi('rieng', [muc, { acc: o.acc || '', truoc: o.truoc || 0, r: o.r || 0 }, A], ma); if (k === CU) return CU;
    return { ds: this.hien(k.l).map(m => (muc === 'nhac' ? { ...this.hinhTin(m, words(m.nh)), nh: m.nh } : { ...this.hinhTin(m, [], true), cx: kho.cxOf(m.conv, [m.r]).get(m.r) })), het: k.het };
  }
  /** Một mục, từng trang một. truoc, r: tin cuối của trang trước. off: số tệp đã lấy. */
  async mot(muc, o, { ma = '' } = {}) {
    await this.duThu(o); if (muc === 'nguoi') { const chua = o.acc?.[0] !== 'z' && await this.napThu(), { n, ds } = this.nguoi(o); return { n, ds, het: true, ...(chua ? { chua: 1 } : {}) }; } if (!['tin', 'tep', 'chu'].includes(muc)) throw LOI(400, 'Không có mục này');
    const p = this.phep(o); if (!p) return { n: 0, ds: [], het: true }; const k = await this.may.hoi('mot', [muc, p], ma); if (k === CU) return CU; if (muc === 'tep') return { n: k.n, roi: k.roi, kieu: k.kieu, ds: this.hinhTep(k.l), het: k.het };
    const l = this.hien(k.l); return { ds: muc === 'tin' ? l.map(m => this.hinhTin(m, k.w, p.het)) : l.map(m => this.hinhChu(m)), het: k.het, roi: k.roi };
  }
}
