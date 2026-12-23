// Các gói tin của cuộc gọi Zalo: mã hoá tiếng (SRTP, RFC 3711), gói điều khiển gửi tới máy chủ chuyển tiếng của Zalo, và gói báo chất lượng đường truyền (RTCP).
// Định dạng gói theo hai dự án mã mở zcall-web và zalo-for-linux (BSD-3), ghi trong tệp NOTICE. Tệp này chỉ đóng và mở gói, không nối mạng.
import { createCipheriv, createHmac, timingSafeEqual } from 'node:crypto';

const TEM = 10, u16 = n => { const b = Buffer.alloc(2); b.writeUInt16LE(n & 0xffff); return b; }, u32 = n => { const b = Buffer.alloc(4); b.writeUInt32LE(n >>> 0); return b; };

/* ---------- mã hoá tiếng ---------- */
const dongMa = (khoa, iv, n) => createCipheriv('aes-128-ctr', khoa, iv).update(Buffer.alloc(n));
/** Khoá của một cuộc gọi: 30 byte đầu của chuỗi Zalo cấp, gồm 16 byte khoá và 14 byte muối */
export function taoKhoa(chuoi) {
  const g = Buffer.from(String(chuoi || ''), 'utf8'); if (g.length < 30) return null;
  const k = g.subarray(0, 16), rut = (nhan, n) => { const x = Buffer.alloc(16); g.copy(x, 0, 16, 30); x[7] ^= nhan; return dongMa(k, x, n); };
  return { ma: rut(0, 16), tem: rut(1, 20), muoi: rut(2, 14) };
}
const vec = (k, ssrc, seq, roc) => { const iv = Buffer.alloc(16); iv.writeUInt32BE(ssrc >>> 0, 4); iv.writeUInt32BE(roc >>> 0, 8); iv.writeUInt16BE(seq, 12); for (let i = 0; i < 14; i++) iv[i] ^= k.muoi[i]; return iv; };
const temCua = (k, dau, than, roc) => { const r = Buffer.alloc(4); r.writeUInt32BE(roc >>> 0); return createHmac('sha1', k.tem).update(dau).update(than).update(r).digest().subarray(0, TEM); };
/** Khoá một gói tiếng: đầu gói để nguyên, thân được mã hoá, cuối gói là tem chống sửa */
export function dongTieng(k, dau, than, seq, ssrc, roc) { const c = createCipheriv('aes-128-ctr', k.ma, vec(k, ssrc, seq, roc)).update(than); return Buffer.concat([dau, c, temCua(k, dau, c, roc)]); }
/** Mở một gói tiếng. Sai tem thì trả về null. */
export function moTieng(k, b, roc) {
  const v = xemRtp(b); if (!v || b.length < v.dai + TEM) return null; const dau = b.subarray(0, v.dai), than = b.subarray(v.dai, b.length - TEM);
  if (!timingSafeEqual(temCua(k, dau, than, roc), b.subarray(b.length - TEM))) return null;
  return { ...v, than: createCipheriv('aes-128-ctr', k.ma, vec(k, v.ssrc, v.seq, roc)).update(than) };
}
/** Các số ở đầu gói RTP và chỗ bắt đầu của thân gói */
export function xemRtp(b) {
  if (b.length < 12) return null; let o = 12 + 4 * (b[0] & 15); if (b[0] & 16) { if (o + 4 > b.length) return null; o += 4 + 4 * b.readUInt16BE(o + 2); } if (o > b.length) return null;
  return { seq: b.readUInt16BE(2), ts: b.readUInt32BE(4), ssrc: b.readUInt32BE(8), pt: b[1] & 127, dai: o };
}
/** Đầu gói tiếng: Opus là loại 112, kèm số thứ tự chung để bên kia đo đường truyền */
export function dauRtp(seq, ts, ssrc, tw) { const b = Buffer.from('9070000000000000000000 00bede000151000000'.replace(' ', ''), 'hex'); b.writeUInt16BE(seq, 2); b.writeUInt32BE(ts >>> 0, 4); b.writeUInt32BE(ssrc >>> 0, 8); b.writeUInt16BE(tw, 17); return b; }

/** Số lần số thứ tự 16 bit quay về 0, cần để mở khoá gói tới */
export class Vong {
  constructor() { this.cuoi = null; this.roc = 0; }
  doan(seq) { if (this.cuoi === null) return this.roc; if (this.cuoi > 0xc000 && seq < 0x4000) return this.roc + 1; if (this.cuoi < 0x4000 && seq > 0xc000) return Math.max(0, this.roc - 1); return this.roc; }
  nhan(seq, roc) { if (this.cuoi === null || roc > this.roc || (roc === this.roc && ((seq - this.cuoi) & 0xffff) < 0x8000)) { this.roc = roc; this.cuoi = seq; } }
}

/* ---------- gói điều khiển ---------- */
const dauDk = (magic, seq, uid, ve, lenh, phu) => Buffer.concat([Buffer.from([1, magic, 0, 0, 0, 0]), u32(seq), u32(uid), u32(ve), u16(lenh), Buffer.from([phu])]), chuoi = s => { const b = Buffer.from(s, 'utf8'); return Buffer.concat([u16(b.length), b]); };
/** Xin vào cuộc gọi, gửi tới mọi máy chủ Zalo đưa cho */
export const goiXin = ({ goi, minh, ho, so, phien }) => Buffer.concat([dauDk(0x7e, 0, minh, 0, goi ? 11 : 12, 2), u32(so), u32(ho), chuoi(phien)]);
export const goiPing = (minh, ve, phien) => Buffer.concat([dauDk(1, 0, minh, ve, 2, 1), chuoi(phien)]);
export const goiHet = (minh, ve, so) => Buffer.concat([dauDk(0x7e, 0, minh, ve, 3, 0), u32(so)]);
/** Gói nhờ máy chủ chuyển sang bên kia: phu 10 là số gói tiếng nhận được trong giây vừa rồi, phu 8 gửi một lần lúc bắt đầu */
export const goiChuyen = (minh, ve, seq, phu, than) => Buffer.concat([dauDk(1, seq, minh, ve, 32, phu), than]);
export const thanNhan = n => Buffer.concat([20, 0, 1, 1, n, 0].map(u32)), THAN_DAU = Buffer.from([4, 0, 0, 0, 0, 0, 0, 0]);
/** Bọc gói tiếng (loai 3) hay gói báo chất lượng (loai 5) */
export const goiMedia = (loai, ve, b) => Buffer.concat([Buffer.from([loai]), u32(ve), b]);
/** Đọc gói máy chủ gửi về: { k: 'tieng', b } | { k: 'bao', b } | { k: 'vao', loi, so, ve, diaChi } | { k: 'khac' } */
export function docGoi(b) {
  if (!b.length) return null; if (b[0] === 4) return { k: 'tieng', b: b.subarray(1) }; if (b[0] === 5 && b.length > 5) return { k: 'bao', b: b.subarray(5) };
  if (b[0] === 2 && b.length >= 25 && [11, 12].includes(b.readUInt16LE(18))) {
    const loi = b.readUInt32LE(21); if (loi || b.length < 33) return { k: 'vao', loi: loi || -1 }; const n = b.length >= 35 ? b.readUInt16LE(33) : 0;
    return { k: 'vao', loi: 0, so: b.readUInt32LE(25), ve: b.readUInt32LE(29), diaChi: b.toString('latin1', 35, 35 + n) };
  } return { k: 'khac' };
}

/* ---------- báo chất lượng đường truyền ---------- */
/** Số thứ tự chung (phần mở rộng số 5) của một gói RTP */
export function soChung(b) {
  if (b.length < 16 || !(b[0] & 16)) return null; let o = 12 + 4 * (b[0] & 15); if (o + 4 > b.length || b.readUInt16BE(o) !== 0xbede) return null;
  const het = Math.min(b.length, o + 4 + 4 * b.readUInt16BE(o + 2)); o += 4; while (o < het) { const x = b[o]; if (!x) { o++; continue; } const id = x >> 4, n = (x & 15) + 1; if (id === 15) return null; if (id === 5 && n === 2 && o + 3 <= het) return b.readUInt16BE(o + 1); o += 1 + n; } return null;
}
/** Gói báo giờ tới của từng gói tiếng, đơn vị 250 micro giây. den: Map(số thứ tự, giờ tới) */
export function goiGioToi(minh, ho, dau, cuoi, den, lan) {
  const q0 = [...den].filter(([s]) => s >= dau && s <= cuoi).sort((a, b) => a[0] - b[0])[0][1], goc = Math.floor(q0 / 256); let truoc = goc * 256; const loai = [], lech = [];
  for (let s = dau; s <= cuoi; s++) { const q = den.get(s); if (q === undefined) { loai.push(0); continue; } const d = q - truoc; truoc = q; if (d >= 0 && d <= 255) { loai.push(1); lech.push(Buffer.from([d])); } else { loai.push(2); const b = Buffer.alloc(2); b.writeInt16BE(Math.max(-32768, Math.min(32767, d))); lech.push(b); } }
  const khuc = []; for (let i = 0; i < loai.length;) { let n = 1; while (i + n < loai.length && loai[i + n] === loai[i] && n < 0x1fff) n++; if (n >= 8) { khuc.push((loai[i] << 13) | n); i += n; continue; } let v = 0xc000; for (let k = 0; k < 7; k++) v |= (loai[i + k] || 0) << (12 - 2 * k); khuc.push(v); i += 7; }
  const h = Buffer.alloc(20 + khuc.length * 2); h[0] = 0x8f; h[1] = 205; h.writeUInt32BE(minh >>> 0, 4); h.writeUInt32BE(ho >>> 0, 8); h.writeUInt16BE(dau & 0xffff, 12); h.writeUInt16BE(cuoi - dau + 1, 14); h.writeUIntBE(goc & 0xffffff, 16, 3); h[19] = lan & 255; khuc.forEach((v, i) => h.writeUInt16BE(v, 20 + i * 2));
  const b = Buffer.concat([h, ...lech]), r = Buffer.alloc((b.length + 3) & ~3); b.copy(r); r.writeUInt16BE(r.length / 4 - 1, 2); return r;
}
const dauBao = (n, pt, dai) => { const b = Buffer.alloc(4); b[0] = 0x80 | n; b[1] = pt; b.writeUInt16BE(dai / 4 - 1, 2); return b; };
const oBao = k => { const b = Buffer.alloc(24); b.writeUInt32BE(k.ssrc >>> 0, 0); b[4] = k.phan; b.writeUIntBE(k.mat & 0xffffff, 5, 3); b.writeUInt32BE(k.cao >>> 0, 8); b.writeUInt32BE(k.rung >>> 0, 12); b.writeUInt32BE(k.lsr >>> 0, 16); b.writeUInt32BE(k.dlsr >>> 0, 20); return b; };
export function goiSR(minh, gio, ts, goi, byte, khoi = []) { const b = Buffer.alloc(24); b.writeUInt32BE(minh >>> 0, 0); b.writeUInt32BE((Math.floor(gio / 1000) + 2208988800) >>> 0, 4); b.writeUInt32BE(Math.floor((gio % 1000) / 1000 * 4294967296) >>> 0, 8); b.writeUInt32BE(ts >>> 0, 12); b.writeUInt32BE(goi >>> 0, 16); b.writeUInt32BE(byte >>> 0, 20); return Buffer.concat([dauBao(khoi.length, 200, 28 + 24 * khoi.length), b, ...khoi.map(oBao)]); }
export const goiRR = (minh, khoi) => { const b = Buffer.alloc(4); b.writeUInt32BE(minh >>> 0); return Buffer.concat([dauBao(khoi.length, 201, 8 + 24 * khoi.length), b, ...khoi.map(oBao)]); };
export const goiSDES = minh => { const b = Buffer.alloc(12); b[0] = 0x81; b[1] = 202; b[3] = 2; b.writeUInt32BE(minh >>> 0, 4); b[8] = 1; return b; };

/** Theo dõi gói tiếng tới để báo lại cho bên kia. Thiếu phần này thì điện thoại bên kia báo mạng yếu. gio: mili giây. */
export class TheoDoi {
  constructor(minh, hz = 16000) { Object.assign(this, { minh, hz, ho: 0, den: new Map(), dinh: null, ke: null, lan: 0, co: false, goc: 0, max: 0, chu: 0, nhan: 0, kyTruoc: 0, nhanTruoc: 0, rung: 0, di: null, thay: new Set(), lsr: 0, lsrLuc: 0 }); }
  tieng(b, gio) {
    const v = xemRtp(b); if (!v) return; if (!this.co) { this.co = true; this.ho = v.ssrc; this.goc = this.max = v.seq; } else { const d = (v.seq - this.max) & 0xffff; if (d && d < 0x8000) { if (v.seq < this.max) this.chu += 0x10000; this.max = v.seq; } }
    const x = soChung(b); if (x !== null) { let u = x; if (this.dinh !== null) { u = x + this.dinh - (this.dinh & 0xffff); if (u - this.dinh > 0x8000) u -= 0x10000; else if (this.dinh - u > 0x8000) u += 0x10000; } this.ke ??= u; if (u >= this.ke && !this.den.has(u)) { this.den.set(u, Math.round(gio * 4)); if (this.dinh === null || u > this.dinh) this.dinh = u; } }
    const e = this.chu + v.seq; if (this.thay.has(e)) return; this.thay.add(e); if (this.thay.size > 512) this.thay.delete(this.thay.values().next().value); this.nhan++; const di = gio * this.hz / 1000 - v.ts; if (this.di !== null) this.rung += (Math.abs(di - this.di) - this.rung) / 16; this.di = di;
  }
  /** Gói báo của bên kia: nhớ giờ của nó để bên kia tính được độ trễ */
  bao(b, gio) { for (let o = 0; o + 4 <= b.length;) { if (b[o] >> 6 !== 2) return; const n = (b.readUInt16BE(o + 2) + 1) * 4; if (b[o + 1] === 200 && o + n <= b.length && n >= 16) { this.lsr = ((b.readUInt32BE(o + 8) & 0xffff) << 16 | b.readUInt32BE(o + 12) >>> 16) >>> 0; this.lsrLuc = gio; } o += n; } }
  gioToi() { const ra = []; while (this.ke !== null && this.dinh !== null && this.dinh >= this.ke) { const cuoi = Math.min(this.dinh, this.ke + 399); let co = false; for (let s = this.ke; s <= cuoi && !co; s++) co = this.den.has(s); if (co) { ra.push(goiGioToi(this.minh, this.ho, this.ke, cuoi, this.den, this.lan++)); for (let s = this.ke; s <= cuoi; s++) this.den.delete(s); } this.ke = cuoi + 1; } return ra; }
  khoi(gio) {
    if (!this.co) return []; const cao = this.chu + this.max, ky = cao - this.goc + 1, mat = ky - this.nhan, kd = ky - this.kyTruoc, md = kd - (this.nhan - this.nhanTruoc); this.kyTruoc = ky; this.nhanTruoc = this.nhan;
    return [{ ssrc: this.ho, phan: kd <= 0 || md <= 0 ? 0 : Math.min(255, Math.floor(md * 256 / kd)), mat: Math.max(-0x800000, Math.min(0x7fffff, mat)), cao, rung: Math.round(this.rung), lsr: this.lsr, dlsr: this.lsrLuc ? Math.round((gio - this.lsrLuc) * 65.536) : 0 }];
  }
  baoCao(gio, ts, goi, byte) { return Buffer.concat([goiSR(this.minh, gio, ts, goi, byte, this.khoi(gio)), goiSDES(this.minh)]); }
}
