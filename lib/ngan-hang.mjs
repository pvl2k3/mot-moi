// Danh sách tài khoản ngân hàng của chủ, để bấm chọn rồi gửi như trên Zalo thay vì gõ lại từng số.
//   Bảng nhtk nằm trên máy chủ nên máy tính và điện thoại thấy chung một danh sách, và được sao lưu như mọi bảng khác.
//   z: tài khoản này đang nằm trong danh sách "Tài khoản ngân hàng" của nick Zalo nào, { z2: { i: mã bên Zalo, t: tên chủ Zalo đang giữ, d: là mặc định bên Zalo } }.
//   tu: ai đưa vào trước, app hay zalo. an: 0 đang hiện, 1 chủ bỏ khỏi app mà vẫn để bên Zalo, 2 vừa mất bên Zalo. Cất dòng lại chứ không xoá, để lần đọc Zalo sau khỏi tự thêm vào hay làm mất ghi chú.
//   Số tài khoản sai một chữ là tiền đi nhầm chỗ, nên app không tự sửa số nào: chỉ nhận đúng số chủ gõ hoặc đúng số Zalo trả về.
import { BinBankCard } from 'zca-js';
const LOI = (st, m) => Object.assign(new Error(m), { st }), J = JSON.stringify, S = x => String(x ?? '');

/** Tên đầy đủ và các cách gọi hay gõ, để ô tìm ngân hàng hiểu được. 16/02/2025: Đại Dương đổi thành MBV, Đông Á thành Vikki, Xây dựng thành VCBNeo, mã BIN giữ nguyên. */
const DU = {
  970425: ['TMCP An Bình', 'abb'], 970416: ['TMCP Á Châu', 'acb'], 970405: ['Nông nghiệp và Phát triển Nông thôn Việt Nam', 'vba nong nghiep'], 970418: ['TMCP Đầu tư và Phát triển Việt Nam', 'bidv dau tu'], 963666: ['BNP Paribas, chi nhánh TP. Hồ Chí Minh', ''], 963668: ['BNP Paribas, chi nhánh Hà Nội', ''],
  970454: ['TMCP Bản Việt', 'vietcapital bank vccb'], 970409: ['TMCP Bắc Á', 'bab nasb'], 970438: ['TMCP Bảo Việt', 'bvb'], 546034: ['Ngân hàng số CAKE by VPBank', ''], 168999: ['Cathay United, chi nhánh TP. Hồ Chí Minh', ''], 970444: ['Ngoại thương Công nghệ số, trước là ngân hàng Xây dựng', 'cbbank cb bank'],
  422589: ['TNHH MTV CIMB Việt Nam', ''], 970446: ['Hợp tác xã Việt Nam', 'coopbank'], 796500: ['DBS, chi nhánh TP. Hồ Chí Minh', ''], 970406: ['Số Vikki, trước là TMCP Đông Á', 'vikki bank dab'], 970431: ['TMCP Xuất Nhập khẩu Việt Nam', 'eib xuat nhap khau'], 533948: ['Citibank Việt Nam', ''], 970408: ['Dầu khí Toàn cầu', 'gp bank'],
  970437: ['TMCP Phát triển TP. Hồ Chí Minh', 'hdb'], 458761: ['TNHH MTV HSBC (Việt Nam)', ''], 970442: ['TNHH MTV Hong Leong Việt Nam', ''], 970456: ['Công nghiệp Hàn Quốc, chi nhánh TP. Hồ Chí Minh', ''], 970455: ['Công nghiệp Hàn Quốc, chi nhánh Hà Nội', ''], 970434: ['TNHH Indovina', 'ivb'], 668888: ['Kasikornbank, chi nhánh TP. Hồ Chí Minh', 'kasikorn'],
  970452: ['TMCP Kiên Long', 'klb'], 970463: ['Kookmin, chi nhánh TP. Hồ Chí Minh', 'kb'], 970462: ['Kookmin, chi nhánh Hà Nội', 'kb'], 963369: ['Liobank by OCB', ''], 970449: ['TMCP Lộc Phát Việt Nam', 'lienvietpostbank lien viet buu dien lpb'], 970422: ['TMCP Quân đội', 'mbbank mb quan doi'], 970426: ['TMCP Hàng Hải', 'maritime bank'], 971025: ['Ví MoMo', 'vi dien tu'],
  970419: ['TMCP Quốc Dân', 'quoc dan navibank'], 970428: ['TMCP Nam Á', 'nab'], 801011: ['Nonghyup, chi nhánh Hà Nội', ''], 970448: ['TMCP Phương Đông', 'phuong dong'], 970414: ['Việt Nam Hiện Đại, trước là ngân hàng Đại Dương', 'mbv hien dai'], 970430: ['TMCP Thịnh vượng và Phát triển', 'petrolimex pgb'], 970412: ['TMCP Đại Chúng Việt Nam', 'pvc'], 970439: ['TNHH MTV Public Việt Nam', 'pbvn'],
  970429: ['TMCP Sài Gòn', ''], 970443: ['TMCP Sài Gòn - Hà Nội', ''], 970403: ['TMCP Sài Gòn Thương Tín', 'stb thuong tin'], 970400: ['TMCP Sài Gòn Công Thương', 'sgb saigonbank'], 970440: ['TMCP Đông Nam Á', 'ssb'], 970424: ['TNHH MTV Shinhan Việt Nam', ''], 970410: ['TNHH MTV Standard Chartered Việt Nam', 'scvn'], 963326: ['Ngân hàng số TNEX', ''], 970423: ['TMCP Tiên Phong', 'tpb'],
  970407: ['TMCP Kỹ thương Việt Nam', 'tcb ky thuong'], 963388: ['Ngân hàng số Timo by Bản Việt', ''], 546035: ['Ngân hàng số UBank by VPBank', ''], 970458: ['United Overseas Bank Việt Nam', 'uob'], 970441: ['TMCP Quốc tế Việt Nam', ''], 970432: ['TMCP Việt Nam Thịnh Vượng', 'vpb'], 970421: ['Liên doanh Việt - Nga', ''], 970427: ['TMCP Việt Á', 'vab'], 970433: ['TMCP Việt Nam Thương Tín', 'vbb'],
  970436: ['TMCP Ngoại thương Việt Nam', 'vcb ngoai thuong'], 970415: ['TMCP Công thương Việt Nam', 'ctg icb cong thuong'], 970457: ['TNHH MTV Woori Việt Nam', ''],
};
const HAY = ['Vietcombank', 'VietinBank', 'BIDV', 'Agribank', 'Techcombank', 'MBBank', 'ACB', 'VPBank', 'TPBank', 'Sacombank'], thuTu = x => { const i = HAY.findIndex(h => h.toLowerCase() === x.ten.toLowerCase().replace(/ /g, '')); return i < 0 ? 99 : i; }, xep = l => l.sort((a, b) => thuTu(a) - thuTu(b) || a.ten.localeCompare(b.ten));
/** Ngân hàng Zalo nhận cho thẻ số tài khoản, tên hay dùng lên trước. du: tên đầy đủ, kt: cách gọi khác để tìm */
export const NH = xep(Object.entries(BinBankCard).filter(([k, v]) => Number.isInteger(v) && Number.isNaN(Number(k))).map(([k, v]) => ({ ten: k.replace(/_/g, ' '), bin: v, du: DU[v]?.[0] || '', kt: DU[v]?.[1] || '' })));

/** Tên chủ tài khoản viết như ngân hàng in: chữ hoa, không dấu */
export const chuTen = s => S(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toUpperCase().replace(/[^A-Z0-9&.,()/ -]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
export const chuSo = s => S(s).replace(/[\s.-]/g, '').toUpperCase();
const SO_DUNG = /^[0-9A-Z]{4,24}$/;

/* Mã QR chuyển khoản theo chuẩn EMV của Napas, đúng dạng Zalo in trên thẻ */
export const crc = s => { let c = 0xffff; for (const b of Buffer.from(s)) { c ^= b << 8; for (let i = 0; i < 8; i++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xffff : (c << 1) & 0xffff; } return c.toString(16).toUpperCase().padStart(4, '0'); };
const M = (k, v) => k + String(v.length).padStart(2, '0') + v;
export const maQR = (bin, so) => { const s = `${M('00', '01')}${M('01', '11')}${M('38', M('00', 'A000000727') + M('01', M('00', S(bin)) + M('01', so)) + M('02', 'QRIBFTTA'))}${M('53', '704')}${M('58', 'VN')}6304`; return s + crc(s); };

const TUAN = 7 * 864e5, KG = 'nh.goi', KB = 'nh.bang', KX = 'nh.bogoi';
export class NganHang {
  /** docQR: bóc mã QR của thẻ cũ ra số ngân hàng */
  constructor({ kho, nick = {}, docQR = () => null, log = () => {}, nay = Date.now, bao = () => {} }) {
    Object.assign(this, { kho, nick, docQR, log, nay, bao }); this.dang = new Map(); this.luc = new Map();
    kho.db.exec("CREATE TABLE IF NOT EXISTS nhtk(id INTEGER PRIMARY KEY, bin INTEGER NOT NULL, so TEXT NOT NULL, ten TEXT NOT NULL DEFAULT '', ghi TEXT NOT NULL DEFAULT '', md INTEGER NOT NULL DEFAULT 0, dung INTEGER NOT NULL DEFAULT 0, luc INTEGER NOT NULL DEFAULT 0, z TEXT NOT NULL DEFAULT '{}', tu TEXT NOT NULL DEFAULT 'app', an INTEGER NOT NULL DEFAULT 0, ts INTEGER NOT NULL, UNIQUE(bin,so))");
  }
  /* ---- ngân hàng ---- */
  /** Danh sách ngân hàng: bản có sẵn trong app, thêm ngân hàng và tên mới Zalo vừa cho biết */
  nganHang() {
    const co = this.kho.get(KB), Z = new Map((co?.ds || []).map(b => [b.bin, b])), ds = NH.map(b => { const z = Z.get(b.bin); Z.delete(b.bin); return { ...b, ...(z?.ten && !thuKhac(z.ten, b.ten) ? { kt: `${b.kt} ${z.ten} ${z.kt || ''}`.trim() } : {}), ...this.hinh(b.bin) }; });
    return xep([...ds, ...[...Z.values()].map(b => ({ ten: b.ten, bin: b.bin, du: b.du || '', kt: b.kt || '', ...this.hinh(b.bin) }))]);
  }
  /** Hình của ngân hàng Zalo đưa, nick nào hỏi được thì dùng nick đó */
  hinh(bin) { this.cacheHinh ??= new Map(); if (!this.cacheHinh.has(bin)) { const a = this.kho.q("SELECT id,ts FROM anh WHERE id IN ('z1:n:'||?1,'z2:n:'||?1,'z3:n:'||?1,'z4:n:'||?1) AND url<>'' LIMIT 1").get(S(bin)); this.cacheHinh.set(bin, a ? { anh: `${a.id}?v=${a.ts.toString(36)}` } : {}); } return this.cacheHinh.get(bin); }
  tenNH(bin) { return NH.find(b => b.bin === Number(bin))?.ten || this.kho.get(KB)?.ds.find(b => b.bin === Number(bin))?.ten || ''; }
  /* ---- danh sách của chủ ---- */
  ra(x) { const z = JSON.parse(x.z); return { id: x.id, bin: x.bin, nh: this.tenNH(x.bin), so: x.so, ten: x.ten, ghi: x.ghi, md: x.md, dung: x.dung, luc: x.luc, zalo: Object.keys(z), ...this.hinh(x.bin) }; }
  /** Mặc định đứng đầu, rồi tới cái vừa dùng, cái chưa dùng theo thứ tự đưa vào */
  ds() { return this.kho.q('SELECT * FROM nhtk WHERE an=0 ORDER BY md DESC,luc DESC,id').all().map(x => this.ra(x)); }
  mot(id) { const x = this.kho.q('SELECT * FROM nhtk WHERE id=? AND an=0').get(Number(id) || 0); if (!x) throw LOI(404, 'Tài khoản này không còn trong danh sách'); return x; }
  soat({ bin, so, ten, ghi }) {
    bin = Number(bin); so = chuSo(so); if (!this.tenNH(bin)) throw LOI(400, 'Chọn ngân hàng'); if (!SO_DUNG.test(so)) throw LOI(400, 'Số tài khoản chưa đúng: chỉ gồm chữ số hoặc chữ không dấu, từ 4 tới 24 ký tự.');
    return { bin, so, ten: chuTen(ten), ghi: S(ghi).replace(/\s+/g, ' ').trim().slice(0, 80) };
  }
  /** Thêm hoặc sửa. Trả { tk, co }: co = 1 khi thêm một số đã có sẵn. */
  luu(b) {
    const { kho } = this, d = this.soat(b), id = Number(b.id) || 0, cu = id && this.mot(id), trung = kho.q('SELECT * FROM nhtk WHERE bin=? AND so=? AND id<>?').get(d.bin, d.so, id); let co = 0, r = id;
    if (trung && cu) { if (!trung.an) throw LOI(409, `${this.tenNH(d.bin)} ${d.so} đã có trong danh sách rồi.`); }
    kho.tx(() => {
      if (cu) { if (trung) { cu.z = J({ ...JSON.parse(trung.z), ...JSON.parse(cu.z) }); kho.q('DELETE FROM nhtk WHERE id=?').run(trung.id); } kho.q('UPDATE nhtk SET bin=?,so=?,ten=?,ghi=?,z=? WHERE id=?').run(d.bin, d.so, d.ten, d.ghi, cu.z, id); }
      else if (trung) { r = trung.id; co = trung.an ? 0 : 1; kho.q('UPDATE nhtk SET an=0,ten=?,ghi=? WHERE id=?').run(d.ten || trung.ten, d.ghi || trung.ghi, r); }
      else r = Number(kho.q('INSERT INTO nhtk(bin,so,ten,ghi,ts) VALUES(?,?,?,?,?)').run(d.bin, d.so, d.ten, d.ghi, this.nay()).lastInsertRowid);
      if (b.md !== undefined) this.datMD(r, !!b.md);
    }); return { tk: this.ra(this.mot(r)), co };
  }
  /** Tài khoản chọn sẵn khi mở bảng. Chỉ một cái. */
  datMD(id, on = true) { if (on) this.kho.q('UPDATE nhtk SET md=0 WHERE md=1 AND id<>?').run(id); this.kho.q('UPDATE nhtk SET md=? WHERE id=?').run(on ? 1 : 0, id); }
  daDung(id) { this.kho.q('UPDATE nhtk SET dung=dung+1,luc=? WHERE id=?').run(this.nay(), id); }

  /* ---- danh sách bên Zalo ---- */
  /** Các nick Zalo mà app đọc, sửa được danh sách tài khoản ngân hàng bên Zalo */
  nickCo() { return Object.entries(this.nick).filter(([, n]) => n?.coNganHang).map(([a]) => a); }
  /** Đọc danh sách bên Zalo về. Trả true nếu có gì đổi. */
  dongBo(acc, giu = 20_000) {
    const n = this.nick[acc]; if (!n?.coNganHang) return Promise.resolve(false); if (this.dang.has(acc)) return this.dang.get(acc); if (this.nay() - (this.luc.get(acc) || 0) < giu) return Promise.resolve(false);
    const p = (async () => { const L = await n.dsNganHang(); this.luc.set(acc, this.nay()); const doi = this.nhanZalo(acc, L); await this.hoiTen(acc).catch(e => this.log(`[ngân hàng] ${acc}: ${e.message}`)); return doi; })().finally(() => this.dang.delete(acc)); this.dang.set(acc, p); return p;
  }
  nhanZalo(acc, L) {
    const { kho } = this, H = kho.q('SELECT * FROM nhtk').all().map(x => ({ ...x, z: JSON.parse(x.z) })), truoc = J(H.map(x => [x.id, x.bin, x.so, x.ten, x.an, x.md, x.z])), thay = new Set();
    kho.tx(() => {
      for (const x of L) {
        if (thay.has(x.i) || !SO_DUNG.test(x.so) || !x.bin) continue; thay.add(x.i); let r = H.find(h => h.z[acc]?.i === x.i); const trung = H.find(h => h.bin === x.bin && h.so === x.so);
        if (r && r !== trung) { if (trung) { delete r.z[acc]; this.mat(r, H); r = trung; } else Object.assign(r, { bin: x.bin, so: x.so }); } // vừa sửa số trên điện thoại
        r ??= trung; const lk = { i: x.i, t: x.ten, ...(x.md ? { d: 1 } : {}) };
        if (!r) { r = { bin: x.bin, so: x.so, ten: x.ten, ghi: '', md: 0, dung: 0, luc: 0, tu: 'zalo', an: 0, ts: this.nay(), z: { [acc]: lk } }; r.id = Number(kho.q("INSERT INTO nhtk(bin,so,ten,tu,ts,z) VALUES(?,?,?,'zalo',?,?)").run(r.bin, r.so, r.ten, r.ts, J(r.z)).lastInsertRowid); H.push(r); if (x.md && !H.some(h => h.md && !h.an)) { this.datMD(r.id); r.md = 1; } continue; }
        if (x.ten && (!r.ten || (r.z[acc] && r.z[acc].t !== x.ten))) r.ten = x.ten; r.z[acc] = lk; if (r.an === 2) r.an = 0; this.ghiLai(r);
      }
      for (const r of [...H]) if (r.z[acc] && !thay.has(r.z[acc].i)) { delete r.z[acc]; this.mat(r, H); }
    }); return truoc !== J(H.map(x => [x.id, x.bin, x.so, x.ten, x.an, x.md, x.z]));
  }
  /** Zalo không còn giữ nữa: cái lấy từ Zalo về thì cất đi, cái chủ tự thêm trong app thì vẫn ở lại */
  mat(r, H) {
    const con = Object.keys(r.z).length; if (!con && r.an === 1) { H.splice(H.indexOf(r), 1); this.kho.q('DELETE FROM nhtk WHERE id=?').run(r.id); return; } // chủ đã bỏ khỏi app, nay bên Zalo cũng hết: lần sau thêm lại trên điện thoại thì hiện như mới
    if (!con && r.tu === 'zalo' && !r.an) { r.an = 2; r.md = 0; } this.ghiLai(r);
  }
  ghiLai(r) { this.kho.q('UPDATE nhtk SET bin=?,so=?,ten=?,md=?,an=?,z=? WHERE id=?').run(r.bin, r.so, r.ten, r.md, r.an, J(r.z), r.id); }
  /** Tên và hình ngân hàng theo Zalo, mỗi tuần hỏi lại một lần */
  async hoiTen(acc) {
    const { kho } = this; if (this.nay() - (kho.get(KB)?.ts || 0) < TUAN) return; const ds = (await this.nick[acc].tenNganHang()).filter(b => Number(b.bin) && b.ten); if (!ds.length) return;
    kho.tx(() => { for (const b of ds) if (b.logo) kho.setAnh(acc, 'n', S(b.bin), b.logo); kho.set(KB, { ts: this.nay(), ds: ds.map(({ bin, ten, du, kt }) => ({ bin, ten, du, kt })) }); }); this.cacheHinh = null;
  }
  /** Đưa một tài khoản vào danh sách của nick Zalo, hoặc sửa cho khớp. Trả câu báo lỗi, rỗng là xong. */
  async dua(id, accs) {
    const loi = []; for (const a of accs) {
      const n = this.nick[a], x = this.mot(id), z = JSON.parse(x.z)[a]; if (!n?.coNganHang) continue;
      try { if (z) await n.suaNganHang(z.i, x); else await n.themNganHang(x); this.luc.delete(a); await this.dongBo(a, 0); } catch (e) { loi.push(e.message); }
    } return [...new Set(loi)].join(' ');
  }
  /** Bỏ một tài khoản. zalo: bỏ luôn trong danh sách bên Zalo. Trả lại đúng dòng vừa bỏ để hoàn tác. */
  async xoa(id, zalo) {
    const x = this.mot(id), z = JSON.parse(x.z), cu = { bin: x.bin, so: x.so, ten: x.ten, ghi: x.ghi, md: !!x.md, zalo: zalo ? Object.keys(z) : [] };
    if (zalo) for (const [a, k] of Object.entries(z)) { const n = this.nick[a]; if (!n?.coNganHang) throw LOI(502, 'Zalo đang chưa nối nên chưa xoá bên Zalo được. Thử lại sau, hoặc chọn chỉ bỏ khỏi app.'); await n.xoaNganHang(k.i, !!k.d); delete z[a]; this.kho.q('UPDATE nhtk SET z=? WHERE id=?').run(J(z), x.id); this.luc.set(a, this.nay()); }
    if (Object.keys(z).length) this.kho.q('UPDATE nhtk SET an=1,md=0 WHERE id=?').run(x.id); else this.kho.q('DELETE FROM nhtk WHERE id=?').run(x.id); return cu;
  }

  /* ---- số từng gửi trong app mà chưa lưu ---- */
  /** Đi qua các thẻ ngân hàng chính chủ từng gửi, từng khúc nhỏ ở phía sau vì kho có hơn một triệu tin. Khúc 4.000 tin đọc lần đầu mất tới 126 ms và chặn cả app, nên chia nhỏ hơn và nghỉ dài hơn. Thẻ chưa đọc xong nội dung thì để dành lần sau. */
  async quet(khuc = 2000, nghi = 60) {
    if (this.dangQuet) return this.dangQuet; const { kho } = this;
    return (this.dangQuet = (async () => {
      const o = kho.get(KG) || { moc: 0, cho: [], m: {} }, max = kho.q('SELECT max(r) r FROM msg').get().r || 0; if (o.moc >= max && !o.cho.length) return 0; let n = 0;
      const nhan = m => { const x = JSON.parse(m.x), h = x.nh; if (!h) return x.the === 'nh' && !x.mat && m.del === 0; const bin = Number(this.docQR(h.qr || '')?.bin) || NH.find(b => !thuKhac(b.ten, h.ten))?.bin, so = chuSo(h.stk); if (!bin || !SO_DUNG.test(so)) return false; const c = (o.m[`${bin}|${so}`] ??= { t: '', c: {} }); if (h.chu) c.t = chuTen(h.chu); const k = (c.c[m.conv] ??= [0, 0]); k[0]++; k[1] = Math.max(k[1], m.ts); n++; return false; };
      const cho = o.cho; o.cho = []; for (const r of cho) { const m = kho.q('SELECT r,conv,ts,x,del FROM msg WHERE r=?').get(r); if (m && nhan(m)) o.cho.push(r); }
      const Q = kho.q("SELECT r,conv,ts,x,del FROM msg WHERE r>? AND r<=? AND +kind='other' AND self=1 AND x LIKE '%\"nh\"%'");
      while (o.moc < max) { for (const m of Q.all(o.moc, Math.min(max, o.moc + khuc))) if (nhan(m)) o.cho.push(m.r); o.moc = Math.min(max, o.moc + khuc); if (o.moc < max) { await new Promise(k => setTimeout(k, nghi)); if (!kho.db.isOpen) return n; } }
      o.cho = o.cho.slice(-200); kho.set(KG, o); return n;
    })().finally(() => { this.dangQuet = null; }));
  }
  /** Số từng gửi mà chưa có trong danh sách. Gửi trong trò chuyện đang ẩn thì không tính. */
  goiY() {
    const { kho } = this, m = kho.get(KG)?.m || {}, co = new Set(kho.q('SELECT bin,so FROM nhtk').all().map(x => `${x.bin}|${x.so}`)), bo = new Set(kho.get(KX) || []), kin = new Map(), an = c => { if (!kin.has(c)) { const k = kho.q('SELECT kin FROM conv WHERE id=?').get(c); kin.set(c, !k || k.kin > 0); } return kin.get(c); };
    return Object.entries(m).filter(([k]) => !co.has(k) && !bo.has(k)).map(([k, v]) => { const L = Object.entries(v.c).filter(([c]) => !an(c)), [bin, so] = k.split('|'); return L.length && { bin: Number(bin), nh: this.tenNH(bin), so, ten: v.t, lan: L.reduce((t, x) => t + x[1][0], 0), ts: Math.max(...L.map(x => x[1][1])), ...this.hinh(Number(bin)) }; }).filter(x => x?.nh).sort((a, b) => b.ts - a.ts).slice(0, 30);
  }
  boGoi(bin, so, on = true) { const k = `${Number(bin)}|${chuSo(so)}`, l = (this.kho.get(KX) || []).filter(x => x !== k); if (on) l.push(k); this.kho.set(KX, l.slice(-300)); }
}
/** Hai tên ngân hàng có khác nhau không, bỏ qua dấu cách, chữ hoa và chữ "Bank" */
const gonTen = s => S(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '').replace(/bank$/, ''), thuKhac = (a, b) => gonTen(a) !== gonTen(b);
