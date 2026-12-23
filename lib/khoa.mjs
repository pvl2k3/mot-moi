// Mật khẩu app và cất giữ mã đăng nhập. Khoá mã hoá nằm trong file riêng, quyền 600.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export class Khoa {
  constructor(dir) { const f = path.join(dir, 'khoa.bin'); if (!fs.existsSync(f)) fs.writeFileSync(f, crypto.randomBytes(32), { mode: 0o600, flag: 'wx' }); this.k = fs.readFileSync(f); if (this.k.length !== 32) throw new Error('khoa.bin hỏng'); }
  goi(o) { const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', this.k, iv), b = Buffer.concat([c.update(JSON.stringify(o), 'utf8'), c.final()]); return Buffer.concat([iv, c.getAuthTag(), b]).toString('base64'); }
  mo(s) { if (!s) return null; const b = Buffer.from(s, 'base64'), d = crypto.createDecipheriv('aes-256-gcm', this.k, b.subarray(0, 12)); d.setAuthTag(b.subarray(12, 28)); return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8')); }
}
const scrypt = (p, s) => new Promise((ok, ko) => crypto.scrypt(p.normalize('NFKC'), s, 32, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (e, k) => e ? ko(e) : ok(k)));
export const bam = async p => { const s = crypto.randomBytes(16); return `${s.toString('hex')}:${(await scrypt(p, s)).toString('hex')}`; };
export const khop = async (p, h) => { const [s, k] = String(h).split(':'); if (!k) return false; const a = await scrypt(p, Buffer.from(s, 'hex')), b = Buffer.from(k, 'hex'); return a.length === b.length && crypto.timingSafeEqual(a, b); };
export const ma = () => crypto.randomBytes(32).toString('base64url');
export const dau = s => crypto.createHash('sha256').update(s).digest('hex');
