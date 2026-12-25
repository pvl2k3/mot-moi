// Cửa vào app: địa chỉ ngoài internet, mã đăng nhập 2 lớp (RFC 6238), chặn dò mật khẩu.
// Vào bằng localhost trên máy tính có khoá máy chủ thì chỉ cần mật khẩu. Vào từ ngoài thì phải thêm mã 2 lớp; chưa bật mã 2 lớp thì ngoài không ai vào được.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import qrcode from 'qrcode-generator';
import { bam, khop, dau } from './khoa.mjs';

const LOI = (st, m) => Object.assign(new Error(m), { st });
const PHUT = 6e4, GIO = 36e5, B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567', TRONG = new Set(['localhost', '127.0.0.1', '[::1]']);
export const b32 = b => { let s = '', n = 0, v = 0; for (const x of b) { v = (v << 8) | x; n += 8; while (n >= 5) { n -= 5; s += B32[(v >>> n) & 31]; } v &= (1 << n) - 1; } return n ? s + B32[(v << (5 - n)) & 31] : s; };
/** Mã 6 số của một khoảng 30 giây */
export const maTai = (bi, buoc) => { const b = Buffer.alloc(8); b.writeBigUInt64BE(BigInt(buoc)); const h = crypto.createHmac('sha1', bi).update(b).digest(), o = h[19] & 15; return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0'); };
/** Hình QR: cạnh n ô và đường vẽ các ô đen, để trang vẽ bằng svg */
export const qr = chu => { const q = qrcode(0, 'M'); q.addData(chu, 'Byte'); q.make(); const n = q.getModuleCount(); let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) { let k = 1; while (x + k < n && q.isDark(y, x + k)) k++; d += `M${x} ${y}h${k}v1h-${k}z`; x += k - 1; } return { n, d }; };

export class Cua {
  /** bao(tin): báo cho chủ khi có máy lạ. goi: hỏi giờ qua https, vì có nơi thuê máy chủ chặn cổng chỉnh giờ nên đồng hồ bị trôi. */
  constructor({ kho, khoa, dir, log = console.log, bao = () => {}, goi = (u, o) => fetch(u, o), nay = Date.now }) { Object.assign(this, { kho, khoa, dir, log, bao, goi, nay }); this.sai = new Map(); this.dang = 0; this.lech = 0; this.lanGio = -Infinity; }
  /** Tên miền của app, do cai-dat/mo-cua.sh ghi vào mien.txt. Trống là chưa mở ra ngoài. */
  get mien() {
    if (Date.now() - (this.lanMien || 0) < 3000) return this.ten; this.lanMien = Date.now(); let t = ''; try { t = fs.readFileSync(path.join(this.dir, 'mien.txt'), 'utf8').trim().toLowerCase(); } catch { /* chưa mở */ }
    return this.ten = /^(?=.{4,200}$)[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(t) ? t : '';
  }
  nhan(q) { const h = String(q.headers.host || '').toLowerCase().replace(/:\d+$/, ''); return TRONG.has(h) || (!!h && h === this.mien); }
  /** Yêu cầu đi qua cửa ngoài: Caddy luôn ghi x-forwarded-for, đường SSH thì không có */
  ngoai(q) { return q.headers['x-forwarded-for'] !== undefined || q.headers['x-forwarded-proto'] !== undefined || !TRONG.has(String(q.headers.host || '').toLowerCase().replace(/:\d+$/, '')); }
  ip(q) { if (!this.ngoai(q)) return 'trong'; const a = String(q.headers['x-forwarded-for'] || '').split(',').at(-1).trim() || '?'; return a.includes(':') ? a.split('::')[0].split(':').slice(0, 4).join(':') : a; }

  /* ---- chặn dò: mỗi nơi 5 lần sai, sau đó phải đợi, càng sai càng lâu ---- */
  chan(ip) { const s = this.sai.get(ip); if (s?.den > this.nay()) throw LOI(429, `Nhập sai nhiều lần, đợi ${Math.ceil((s.den - this.nay()) / 1000)} giây.`); }
  tru(ip) {
    const s = this.sai.get(ip) || { n: 0 }; if (s.ts < this.nay() - 24 * GIO) s.n = 0; s.n++; s.ts = this.nay(); if (s.n >= 5) s.den = this.nay() + Math.min(900, 30 * 2 ** (s.n - 5)) * 1000; this.sai.delete(ip); this.sai.set(ip, s);
    if (this.sai.size > 5000) this.sai.delete(this.sai.keys().next().value); // nơi cũ nhất đứng đầu
  }
  async matKhau(q, mk) {
    const ip = this.ip(q); this.chan(ip); if (this.dang >= 4) throw LOI(429, 'Đang có nhiều người thử vào, đợi vài giây rồi thử lại.'); this.dang++; let dung; try { dung = await khop(String(mk || '').slice(0, 200), this.kho.get('mk')); } finally { this.dang--; }
    if (!dung) { this.tru(ip); if (ip !== 'trong') this.log(`[cửa] sai mật khẩu từ ${ip}`); throw LOI(401, 'Mật khẩu không đúng'); }
  }

  /* ---- mã 2 lớp ---- */
  get lop2() { return !!this.kho.get('lop2'); }
  tt() { const l = this.kho.get('lop2'); return { mien: this.mien, lop2: !!l, du: l ? l.du.length : 0, qr: this.mien ? qr(`https://${this.mien}/`) : undefined }; }
  /** Độ lệch giữa đồng hồ máy chủ và giờ thật, 6 giờ hỏi lại một lần */
  async gio() {
    if (this.nay() - this.lanGio > 6 * GIO) for (const u of ['https://www.google.com/generate_204', 'https://www.cloudflare.com/cdn-cgi/trace']) {
      try { const a = this.nay(), r = await this.goi(u, { method: 'HEAD', signal: AbortSignal.timeout(4000) }), t = Date.parse(r.headers.get('date')), b = this.nay(); if (!t || b - a > 4000) continue; this.lech = Math.abs(t + 500 - (a + b) / 2) < 2000 ? 0 : t + 500 - (a + b) / 2; this.lanGio = b; break; } catch { /* thử nơi sau */ }
    } return this.nay() + this.lech;
  }
  /** Mã đúng thì trả về khoảng 30 giây của nó, sai thì 0. Nhận lệch một khoảng mỗi bên. */
  async dungMa(bi, ma, sau = 0) { const b = Math.floor(await this.gio() / 30_000); for (const d of [0, -1, 1]) if (b + d > sau && crypto.timingSafeEqual(Buffer.from(maTai(bi, b + d)), Buffer.from(ma))) return b + d; return 0; }
  tao() { const bi = crypto.randomBytes(20), s = b32(bi); this.moi = { bi, den: this.nay() + 15 * PHUT }; const u = `otpauth://totp/${encodeURIComponent('Một mối')}?secret=${s}&issuer=${encodeURIComponent('Một mối')}`; return { ma: s.match(/.{4}/g).join(' '), uri: u, qr: qr(u) }; }
  async bat(ma) {
    const m = this.moi; if (!m || m.den < this.nay()) throw LOI(400, 'Mã QR đã hết hạn, đóng cửa sổ này rồi làm lại.'); ma = String(ma || '').replace(/\D/g, ''); const buoc = ma.length === 6 ? await this.dungMa(m.bi, ma) : 0; if (!buoc) throw LOI(400, 'Mã chưa đúng. Xem lại mã 6 số đang hiện trong app xác thực, và để điện thoại tự chỉnh giờ.');
    const du = Array.from({ length: 8 }, () => String(crypto.randomInt(1e10)).padStart(10, '0')); this.kho.set('lop2', { bi: this.khoa.goi(m.bi.toString('hex')), ts: this.nay(), buoc, du: du.map(dau) }); this.kho.set('lop2.sai', null); this.moi = null; this.dongNgoai(); return { du: du.map(x => `${x.slice(0, 5)} ${x.slice(5)}`) };
  }
  tat() { this.kho.set('lop2', null); this.dongNgoai(); }
  /** Đổi điện thoại hay tắt mã 2 lớp thì máy vào từ ngoài phải đăng nhập lại */
  dongNgoai() { this.kho.q('DELETE FROM phien WHERE ngoai=1').run(); }
  async ma(q, ma) {
    const { kho } = this, ip = this.ip(q), s = kho.get('lop2.sai') || {}; if (s.den > this.nay()) throw LOI(429, `Nhập sai mã nhiều lần nên cửa ngoài tạm khoá, còn ${Math.ceil((s.den - this.nay()) / PHUT)} phút.`);
    const l = kho.get('lop2'); ma = String(ma || '').replace(/\D/g, ''); let ok = false;
    if (ma.length === 6) { const b = await this.dungMa(Buffer.from(this.khoa.mo(l.bi), 'hex'), ma, l.buoc); if (b && b > (kho.get('lop2')?.buoc ?? Infinity)) { kho.set('lop2', { ...kho.get('lop2'), buoc: b }); ok = true; } } // mỗi mã chỉ dùng một lần
    else if (ma.length === 10) { const c = kho.get('lop2'), h = dau(ma); if (c?.du.includes(h)) { kho.set('lop2', { ...c, du: c.du.filter(x => x !== h) }); ok = true; } }
    if (ok) return void kho.set('lop2.sai', null);
    // Tới được bước này là đã đúng mật khẩu, nên đếm chung mọi nơi: 3 lần sai thì báo chủ, 10 lần trong một giờ thì khoá cửa ngoài một giờ
    this.tru(ip); const x = kho.get('lop2.sai') || {}, m = x.ts > this.nay() - GIO ? { ts: x.ts, n: x.n + 1 } : { ts: this.nay(), n: 1 }; if (m.n >= 10) m.den = this.nay() + GIO; kho.set('lop2.sai', m); this.log(`[cửa] đúng mật khẩu, sai mã 2 lớp từ ${ip}, lần ${m.n}`);
    if (m.n === 3) this.bao('Có người biết mật khẩu app nhưng nhập sai mã 2 lớp 3 lần. Không phải bạn thì đổi mật khẩu trong Cài đặt.'); throw LOI(401, 'Mã 2 lớp không đúng');
  }

  /** Đăng nhập. Trả về { ma: true } khi mật khẩu đúng và còn thiếu mã 2 lớp. */
  async vao(q, b) {
    const { kho } = this, ngoai = this.ngoai(q), mk = String(b.mk || ''); this.chan(this.ip(q));
    if (ngoai && !(kho.get('mk') && this.lop2)) throw LOI(403, 'App chưa cho vào từ ngoài. Mở app trên máy tính, vào Cài đặt, bật Mã đăng nhập 2 lớp trước.');
    if (!kho.get('mk')) { if (mk.length < 8) throw LOI(400, 'Mật khẩu cần ít nhất 8 ký tự'); const h = await bam(mk); if (kho.get('mk')) throw LOI(409, 'Đã có mật khẩu'); kho.set('mk', h); } else await this.matKhau(q, mk);
    if (ngoai) { if (!b.ma) return { ma: true }; await this.ma(q, b.ma); } this.sai.delete(this.ip(q)); return { ok: true, ngoai };
  }
}
