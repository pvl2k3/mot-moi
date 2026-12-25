// Mã hoá đầu cuối của Zalo (giao thức Signal: X3DH và Double Ratchet, nhãn "ZaloText", "ZaloRatchet", "ZaloMessageKeys").
// Ở đây chỉ có phép tính, không có mạng và không cất gì: lib/kin.mjs lo phần đó. Đối chiếu với bộ mã hoá gốc của Zalo Web trong test/kin.test.mjs.
import crypto from 'node:crypto';
import { Transform } from 'node:stream';

const B = Buffer, P = (1n << 255n) - 19n, L = (1n << 252n) + 27742317777372353535851937790883648493n;
const mod = (a, m = P) => { const r = a % m; return r < 0n ? r + m : r; };
const mu = (a, e) => { let r = 1n; for (a = mod(a); e; e >>= 1n, a = a * a % P) if (e & 1n) r = r * a % P; return r; };
const nghich = a => mu(a, P - 2n);
const doc = b => BigInt(`0x${B.from(b).reverse().toString('hex') || '0'}`), ghi = n => B.from(n.toString(16).padStart(64, '0'), 'hex').reverse();
const bam512 = (...x) => doc(crypto.createHash('sha512').update(B.concat(x)).digest());
const D2 = mod(2n * -121665n * nghich(121666n)), GY = mod(4n * nghich(5n)), GX = 15112221349535400772501151409588531511454012693041857206046113283949847762202n;
const cong = ([a, b, c, d], [e, f, g, h]) => { const A = mod((b - a) * (f - e)), X = mod((b + a) * (f + e)), C = mod(d * D2 * h), Z = mod(2n * c * g), E = X - A, F = Z - C, G = Z + C, H = X + A; return [mod(E * F), mod(G * H), mod(F * G), mod(E * H)]; };
const nhanGoc = k => { let r = [0n, 1n, 1n, 0n]; for (let q = [GX, GY, 1n, GX * GY % P]; k; k >>= 1n, q = cong(q, q)) if (k & 1n) r = cong(r, q); const z = nghich(r[2]), x = mod(r[0] * z), b = ghi(mod(r[1] * z)); if (x & 1n) b[31] |= 128; return b; };

const DR = B.from('302e020100300506032b656e04220420', 'hex'), DC = B.from('302a300506032b656e032100', 'hex'), DE = B.from('302a300506032b6570032100', 'hex');
const mayRieng = k => crypto.createPrivateKey({ key: B.concat([DR, k]), format: 'der', type: 'pkcs8' });
const boDau = k => { k = B.from(k); if (k.length === 33 && k[0] === 5) return k.subarray(1); if (k.length === 32) return k; throw new Error('khoá công khai sai cỡ'); };
/** Cặp khoá Curve25519. Khoá công khai mang byte đầu 0x05 như Zalo gửi đi. */
export function capKhoa(rieng = crypto.randomBytes(32)) { const r = B.from(rieng); r[0] &= 248; r[31] &= 127; r[31] |= 64; return { r, c: B.concat([B.from([5]), crypto.createPublicKey(mayRieng(r)).export({ format: 'der', type: 'spki' }).subarray(-32)]) }; }
export const chungBiMat = (rieng, chung) => crypto.diffieHellman({ privateKey: mayRieng(rieng), publicKey: crypto.createPublicKey({ key: B.concat([DC, boDau(chung)]), format: 'der', type: 'spki' }) });
/** Chữ ký XEdDSA bằng khoá Curve25519 */
export function ky(rieng, tin) { const a = doc(rieng), A = nhanGoc(a), n = mod(bam512(rieng, tin, crypto.randomBytes(32)), L), R = nhanGoc(n), s = ghi(mod(n + mod(bam512(R, A, tin), L) * a, L)); s[31] |= A[31] & 128; return B.concat([R, s]); }
export function dungKy(chung, tin, chu) {
  chu = B.from(chu); if (chu.length !== 64) return false; const u = doc(boDau(chung)), y = ghi(mod((u - 1n) * nghich(u + 1n))); y[31] |= chu[63] & 128; chu[63] &= 127;
  try { return crypto.verify(null, tin, crypto.createPublicKey({ key: B.concat([DE, y]), format: 'der', type: 'spki' }), chu); } catch { return false; }
}
const hmac = (k, d) => crypto.createHmac('sha256', k).update(d).digest(), KHONG = B.alloc(32);
const hkdf = (a, muoi, nhan) => { const b = B.from(crypto.hkdfSync('sha256', a, muoi, nhan, 96)); return [b.subarray(0, 32), b.subarray(32, 64), b.subarray(64, 96)]; };

/* ---- protobuf, chỉ đủ cho hai loại tin ---- */
const so = n => { const r = []; n = BigInt(n); do { const x = Number(n & 127n); n >>= 7n; r.push(n ? x | 128 : x); } while (n); return B.from(r); };
const goiPb = l => B.concat(l.flatMap(([k, v]) => v == null ? [] : typeof v === 'number' ? [so(k << 3), so(v)] : [so(k << 3 | 2), so(v.length), B.from(v)]));
function moPb(b) {
  const r = {}; let i = 0; const doc7 = () => { let n = 0n, d = 0n; for (;;) { if (i >= b.length) throw new Error('gói tin cụt'); const x = b[i++]; n |= BigInt(x & 127) << d; if (!(x & 128)) return Number(n); d += 7n; if (d > 63n) throw new Error('gói tin hỏng'); } };
  while (i < b.length) { const t = doc7(), k = t >> 3, w = t & 7; if (w === 0) r[k] = doc7(); else if (w === 2) { const n = doc7(); if (i + n > b.length) throw new Error('gói tin cụt'); r[k] = b.subarray(i, i += n); } else if (w === 5) i += 4; else if (w === 1) i += 8; else throw new Error('gói tin hỏng'); }
  return r;
}

/* ---- phiên với một máy: mọi thứ cất được dạng JSON, khoá ở dạng base64 ---- */
const a64 = b => B.from(b).toString('base64'), t64 = s => B.from(s, 'base64'), XA = 2000, NHIEU = 40, CHUOI_CU = 10;
export class LoiMa extends Error { constructor(ma, chu) { super(chu); this.ma = ma; } }
/** mã lỗi như Zalo dùng để xin gửi lại: -2 trùng, -4 cách quá xa, -6 chưa có phiên, -7 sai khoá, -8 chuỗi đã đóng, -9 sai phiên bản */
export const LOI_MA = { TRUNG: -2, XA: -4, PHIEN: -6, KHOA: -7, DONG: -8, BAN: -9 };

const buoc = (p, chung, gui) => { const [rk, ck] = hkdf(chungBiMat(t64(p.toi.r), chung), t64(p.rk), 'ZaloRatchet'); p.rk = a64(rk); const c = { k: a64(gui ? t64(p.toi.c) : chung), n: -1, ck: a64(ck), mk: {} }; if (gui) p.gui = c; else p.nhan.push(c); return c; };
const tien = (c, toi) => { if (c.n >= toi) return; if (!c.ck) throw new LoiMa(LOI_MA.DONG, 'chuỗi khoá đã đóng'); if (toi - c.n > XA) throw new LoiMa(LOI_MA.XA, 'cách tin trước quá xa'); let k = t64(c.ck); while (c.n < toi) { c.mk[++c.n] = a64(hmac(k, B.from([1]))); k = hmac(k, B.from([2])); } c.ck = a64(k); };
const moiPhien = (rk, them) => ({ rk: a64(rk), pc: 0, nhan: [], gui: null, luc: Date.now(), ...them });
const doiPhien = (ho, p) => { for (const x of ho.ph) x.mo = false; if (!ho.ph.includes(p)) ho.ph.unshift(p); p.mo = true; ho.ph.sort((a, b) => (b.mo - a.mo) || (b.luc - a.luc)); ho.ph.length = Math.min(ho.ph.length, NHIEU); };

/** Mở phiên với máy kia từ bộ khoá Zalo phát. toi: khoá định danh của mình. bo: {id, ik, spk:{id,k,ky}, opk?:{id,k}} */
export function moPhien(ho, toi, bo) {
  if (!dungKy(bo.ik, bo.spk.k, bo.spk.ky)) throw new LoiMa(LOI_MA.KHOA, 'chữ ký bộ khoá không đúng');
  const e = capKhoa(), g = [B.alloc(32, 255), chungBiMat(toi.r, bo.spk.k), chungBiMat(e.r, bo.ik), chungBiMat(e.r, bo.spk.k)]; if (bo.opk) g.push(chungBiMat(e.r, bo.opk.k));
  const [rk] = hkdf(B.concat(g), KHONG, 'ZaloText'), t = capKhoa(), p = moiPhien(rk, { goc: a64(e.c), ik: a64(bo.ik), id: bo.id, xa: a64(bo.spk.k), toi: { r: a64(t.r), c: a64(t.c) }, cho: { spk: bo.spk.id, ...(bo.opk ? { opk: bo.opk.id } : {}) } });
  buoc(p, bo.spk.k, true); doiPhien(ho, p); return p;
}
/** ho: {ph:[…]} của máy kia. Trả về chuỗi base64 gồm byte loại rồi tới nội dung, đúng dạng Zalo để trong tin. */
export function maHoa(ho, toi, idToi, chu) {
  const p = ho.ph.find(x => x.mo && x.gui); if (!p) throw new LoiMa(LOI_MA.PHIEN, 'chưa có phiên với máy kia'); const c = p.gui; tien(c, c.n + 1); const [ke, km, iv] = hkdf(t64(c.mk[c.n]), KHONG, 'ZaloMessageKeys'); delete c.mk[c.n];
  const m = crypto.createCipheriv('aes-256-cbc', ke, iv.subarray(0, 16)), x = B.concat([m.update(B.from(chu)), m.final()]), than = B.concat([B.from([0x33]), goiPb([[1, t64(p.toi.c)], [2, c.n], [3, Math.max(0, p.pc)], [4, x]])]);
  const goi = B.concat([than, hmac(km, B.concat([toi.c, t64(p.ik), than])).subarray(0, 8)]); if (!p.cho) return a64(B.concat([B.from([1]), goi]));
  return a64(B.concat([B.from([3, 0x33]), goiPb([[1, p.cho.opk ?? null], [2, t64(p.goc)], [3, toi.c], [4, goi], [5, idToi], [6, p.cho.spk]])]));
}
function moMot(p, toi, goi) {
  const than = goi.subarray(0, -8), t = moPb(than.subarray(1)); if (!t[1] || !t[4]) throw new LoiMa(LOI_MA.KHOA, 'gói tin thiếu phần'); const kho = a64(t[1]), n = t[2] || 0;
  let c = p.nhan.find(x => x.k === kho);
  if (!c) {
    const cu = p.nhan.find(x => x.k === p.xa); if (cu?.ck) { tien(cu, t[3] || 0); cu.ck = null; } p.nhan = p.nhan.slice(-CHUOI_CU); c = buoc(p, t[1], false);
    if (p.gui) p.pc = p.gui.n; const e = capKhoa(); p.toi = { r: a64(e.r), c: a64(e.c) }; buoc(p, t[1], true); p.xa = kho;
  }
  tien(c, n); const k = c.mk[n]; if (!k) throw new LoiMa(LOI_MA.TRUNG, 'tin này đã mở rồi'); const [ke, km, iv] = hkdf(t64(k), KHONG, 'ZaloMessageKeys');
  if (!crypto.timingSafeEqual(hmac(km, B.concat([t64(p.ik), toi.c, than])).subarray(0, 8), goi.subarray(-8))) throw new LoiMa(LOI_MA.KHOA, 'sai khoá');
  const m = crypto.createDecipheriv('aes-256-cbc', ke, iv.subarray(0, 16)), r = B.concat([m.update(t[4]), m.final()]); delete c.mk[n]; delete p.cho; return r;
}
const banDung = b => { if ((b[0] >> 4) < 3 || (b[0] & 15) > 3) throw new LoiMa(LOI_MA.BAN, 'phiên bản mã hoá lạ'); };
function thuPhien(ho, toi, goi) {
  banDung(goi); let loi; for (const p of [...ho.ph]) { const th = structuredClone(p); try { const r = moMot(th, toi, goi); Object.assign(p, th); if (!th.cho) delete p.cho; doiPhien(ho, p); return r; } catch (e) { if (e.ma === LOI_MA.TRUNG) throw e; loi ??= e; } }
  throw loi instanceof LoiMa ? loi : new LoiMa(loi ? LOI_MA.KHOA : LOI_MA.PHIEN, loi?.message || 'chưa có phiên với máy kia');
}
/** Mở một gói. khoa: {toi, spk:(id)=>cặp khoá, opk:(id)=>cặp khoá, xoaOpk:(id)}. ho chỉ đổi khi mở được. */
export function giaiMa(ho, khoa, chu) {
  const b = t64(chu), loai = b[0], goi = b.subarray(1); if (goi.length < 10) throw new LoiMa(LOI_MA.KHOA, 'gói tin cụt'); if (loai === 1) return thuPhien(ho, khoa.toi, goi); if (loai !== 3) throw new LoiMa(LOI_MA.BAN, `loại gói ${loai} lạ`);
  banDung(goi); const t = moPb(goi.subarray(1)); if (!t[2] || !t[3] || !t[4]) throw new LoiMa(LOI_MA.KHOA, 'gói tin thiếu phần'); const goc = a64(t[2]), co = ho.ph.find(p => p.goc === goc);
  if (co) { const th = structuredClone(co), r = moMot(th, khoa.toi, B.from(t[4])); Object.assign(co, th); if (!th.cho) delete co.cho; doiPhien(ho, co); return r; }
  const spk = khoa.spk(t[6]); if (!spk) throw new LoiMa(LOI_MA.KHOA, 'gói dùng bộ khoá cũ'); const opk = t[1] != null ? khoa.opk(t[1]) : null;
  const g = [B.alloc(32, 255), chungBiMat(spk.r, t[3]), chungBiMat(khoa.toi.r, t[2]), chungBiMat(spk.r, t[2])]; if (opk) g.push(chungBiMat(opk.r, t[2]));
  const [rk] = hkdf(B.concat(g), KHONG, 'ZaloText'), p = moiPhien(rk, { goc, ik: a64(t[3]), id: t[5], xa: goc, toi: { r: a64(spk.r), c: a64(spk.c) } }), r = moMot(p, khoa.toi, B.from(t[4]));
  doiPhien(ho, p); if (opk) khoa.xoaOpk?.(t[1]); return r;
}
/** Tệp trong cuộc mã hoá: khoá nằm trong "?e2esession=" của địa chỉ. Kiểu thường là AES-GCM, tag nằm trong khoá; version=2 là CTR từng khối 4 KB, khối lẻ cuối để trần. */
export const TEP_KIN = /[?&]e2esession=([^#]+)/;
export function moTepDong(khoaTep) {
  const v2 = /&version=2\b/.test(khoaTep), k = t64(decodeURIComponent(khoaTep.split('&')[0]));
  if (!v2) { if (k.length !== 60) throw new Error('khoá tệp sai cỡ'); const d = crypto.createDecipheriv('aes-256-gcm', k.subarray(0, 32), k.subarray(32, 44)); d.setAuthTag(k.subarray(44)); return d; }
  if (k.length < 48) throw new Error('khoá tệp sai cỡ'); let du = B.alloc(0); const mo = x => crypto.createDecipheriv('aes-256-ctr', k.subarray(0, 32), k.subarray(32, 48)).update(x);
  return new Transform({ transform(c, _, xong) { const b = du.length ? B.concat([du, c]) : c, n = b.length - b.length % 4096; for (let i = 0; i < n; i += 4096) this.push(mo(b.subarray(i, i + 4096))); du = B.from(b.subarray(n)); xong(); }, flush(xong) { if (du.length) this.push(du); xong(); } });
}
