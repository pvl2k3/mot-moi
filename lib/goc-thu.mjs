// Bản gốc của thư (HTML) để màn hình hiện đúng như trong Gmail. Chữ của thư nằm ở bảng msg như mọi tin, bản HTML nén nằm ở bảng thug.
// Hình trong thư và hình trên mạng chỉ để tạm trên máy chủ, mất thì lấy lại từ hộp thư hoặc từ nơi đăng hình.
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import dns from 'node:dns';
import http from 'node:http';
import https from 'node:https';
import zlib from 'node:zlib';
import { createHash, randomBytes } from 'node:crypto';
import { trangThu } from './tho-thu.mjs';

const MB = 1048576, LOI = (st, m) => Object.assign(new Error(m), { st }), sha = b => createHash('sha1').update(b).digest('hex'), HAN_HINH = 30 * 864e5;

/* ---------- tải hình trên mạng ---------- */
const CAM = new net.BlockList(), MO6 = new net.BlockList();
for (const [a, n] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4]]) CAM.addSubnet(a, n, 'ipv4');
MO6.addSubnet('2000::', 3, 'ipv6'); for (const [a, n] of [['2001::', 32], ['2001:db8::', 32], ['2002::', 16]]) CAM.addSubnet(a, n, 'ipv6');
/** Địa chỉ trong mạng riêng hoặc của chính máy chủ. Thư lạ có thể ghi địa chỉ hình trỏ vào đó để dò máy chủ, nên không bao giờ tải. */
export const ipRieng = ip => { const v = net.isIP(ip); if (v === 4) return CAM.check(ip, 'ipv4'); if (v !== 6) return true; const m = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip); return m ? ipRieng(m[1]) : !MO6.check(ip, 'ipv6') || CAM.check(ip, 'ipv6'); };
const traIp = (ten, o, xong) => dns.lookup(ten, { ...o, all: true }, (e, l) => { if (e) return xong(e); const k = l.filter(x => !ipRieng(x.address)); if (!k.length) return xong(LOI(403, 'Địa chỉ trong mạng riêng')); return o.all ? xong(null, k) : xong(null, k[0].address, k[0].family); });
/** Tải một hình, không gửi kèm gì về người đọc. Mỗi lần chuyển hướng đều xét lại địa chỉ. */
export const taiHinh = (u, lan = 0, het = Date.now() + 20_000) => new Promise((ok, ko) => {
  let x; try { x = new URL(u); } catch { return ko(LOI(404, 'Địa chỉ hình sai')); } const may = x.hostname.replace(/^\[|\]$/g, '');
  if (!/^https?:$/.test(x.protocol) || (x.port && !['80', '443'].includes(x.port)) || x.username || (net.isIP(may) && ipRieng(may)) || lan > 5) return ko(LOI(403, 'Không tải hình ở địa chỉ này'));
  const q = (x.protocol === 'https:' ? https : http).get(x, { lookup: traIp, headers: { 'user-agent': 'Mozilla/5.0', accept: 'image/avif,image/webp,image/png,image/jpeg,image/gif,*/*;q=0.5' } }, s => {
    if (s.statusCode >= 300 && s.statusCode < 400 && s.headers.location) { s.resume(); clearTimeout(h); let v; try { v = new URL(s.headers.location, x).href; } catch { return ko(LOI(404, 'Chuyển hướng sai')); } return taiHinh(v, lan + 1, het).then(ok, ko); }
    if (s.statusCode !== 200) { s.resume(); return ko(LOI(404, `Nơi đăng hình trả lời ${s.statusCode}`)); } const L = []; let n = 0;
    s.on('data', d => { n += d.length; if (n > 15 * MB) q.destroy(LOI(404, 'Hình quá nặng')); else L.push(d); }); s.on('end', () => { clearTimeout(h); ok(Buffer.concat(L)); }); s.on('error', ko);
  }), h = setTimeout(() => q.destroy(LOI(504, 'Nơi đăng hình không trả lời')), Math.max(1, het - Date.now())); q.on('error', e => { clearTimeout(h); ko(e); });
});
/** Nhìn mấy byte đầu để biết đúng là hình, không tin lời nơi gửi. SVG không nhận vì có thể chứa mã. */
export const loaiHinh = b => {
  const h = b.subarray(0, 12).toString('latin1'); if (h.startsWith('\x89PNG')) return 'image/png'; if (h.startsWith('\xff\xd8\xff')) return 'image/jpeg'; if (h.startsWith('GIF8')) return 'image/gif'; if (h.startsWith('RIFF') && h.slice(8) === 'WEBP') return 'image/webp';
  if (h.startsWith('BM')) return 'image/bmp'; if (h.startsWith('\0\0\x01\0')) return 'image/x-icon'; return /^....ftyp(avif|avis)/s.test(h) ? 'image/avif' : '';
};

/** Số byte của một tệp hình, 0 là không còn, số âm là hình bị cắt ngang: thiếu dấu kết thúc ở cuối. du: vừa lấy trọn thư về nên khỏi xét */
const nangHinh = (p, du) => {
  let f; try { f = fs.openSync(p, 'r'); } catch { return 0; } try { const n = fs.fstatSync(f).size, d = Buffer.alloc(8), b = Buffer.alloc(Math.min(n, 4096)); if (du) return n; fs.readSync(f, d, 0, 8, 0); fs.readSync(f, b, 0, b.length, n - b.length); const k = { 'image/png': 'IEND', 'image/jpeg': '\xff\xd9' }[loaiHinh(d)]; return k && !b.includes(k, 0, 'latin1') ? -n : n; } finally { fs.closeSync(f); }
};

export class GocThu {
  constructor({ kho, hop, dir, log = console.log, xin = taiHinh, day = 800 * MB }) { Object.assign(this, { kho, hop, dir, log, xin, day }); this.san = new Map(); this.dang = new Map(); this.hong = new Map(); this.khong = new Set(); this.chay = 0; this.cho = []; fs.mkdirSync(dir, { recursive: true, mode: 0o700 }); }
  dong(r) { return this.kho.q('SELECT h,c,f,u FROM thug WHERE r=?').get(r); }
  tepHinh(k) { return path.join(this.dir, k.slice(0, 2), k); }
  giuHinh(k, b) { const p = this.tepHinh(k); if (fs.existsSync(p)) return; fs.mkdirSync(path.dirname(p), { recursive: true, mode: 0o700 }); fs.writeFileSync(`${p}.tam`, b, { mode: 0o600 }); fs.renameSync(`${p}.tam`, p); }
  /** Cất bản gốc của một thư. Làm liền một mạch, để màn hình hỏi tới là đã có. */
  cat(r, { html = '', ats = [], f = '', u = 0 }) {
    const c = {}; for (const a of ats) if (a.cid && a.content?.length && loaiHinh(a.content)) { const k = sha(a.content); this.giuHinh(k, a.content); c[a.cid] = k; }
    const b = html ? Buffer.from(String(html).slice(0, 3 * MB)) : null; this.san.delete(r); this.khong.delete(r);
    this.kho.q('INSERT INTO thug(r,h,c,f,u) VALUES(?,?,?,?,?) ON CONFLICT(r) DO UPDATE SET h=excluded.h,c=excluded.c,f=excluded.f,u=excluded.u').run(r, b ? zlib.brotliCompressSync(b, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5, [zlib.constants.BROTLI_PARAM_MODE]: zlib.constants.BROTLI_MODE_TEXT, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: b.length } }) : null, JSON.stringify(c), f, u);
  }
  /** Thư chưa có bản gốc trong kho thì hỏi hộp thư ngay lúc mở */
  async layVe(r) {
    if (this.dang.has(r)) return this.dang.get(r); const p = (async () => {
      const m = this.kho.q("SELECT conv,x FROM msg WHERE r=? AND kind='mail'").get(r); if (!m) throw LOI(404, 'Không thấy thư này'); const h = this.hop[m.conv.split(':')[0]]; if (!h?.cfg) throw LOI(503, 'Hộp thư này đang ngắt nên chưa lấy được bản gốc của thư.');
      let co; try { co = await h.layGoc(r, JSON.parse(m.x).mid || ''); } catch (e) { this.log(`[thư] lấy bản gốc: ${e.message}`); throw LOI(503, 'Máy chủ mail chưa trả lời nên chưa lấy được bản gốc của thư.'); } if (!co) this.khong.add(r); return co;
    })().finally(() => this.dang.delete(r)); this.dang.set(r, p); return p;
  }
  /** Trang đã lọc của thư. null: thư chỉ có chữ, hoặc hộp thư không còn bản gốc. */
  async trang(r) {
    const s = this.san.get(r); if (s) { this.san.delete(r); this.san.set(r, s); return s; } let d = this.dong(r);
    if (!d) { if (this.khong.has(r)) return null; await this.layVe(r); d = this.dong(r); } if (!d?.h) return null;
    const sub = JSON.parse(this.kho.q('SELECT x FROM msg WHERE r=?').get(r)?.x || '{}').sub || ''; let t; try { t = await trangThu(zlib.brotliDecompressSync(d.h).toString(), { r, sub }); } catch (e) { this.log(`[thư] lọc thư ${r}: ${e.message}`); return null; }
    this.san.set(r, t); if (this.san.size > 30) this.san.delete(this.san.keys().next().value); return t;
  }
  /** Bản gốc để chuyển tiếp cho người khác: { khoa, kieu, tb, ruot, tron, anh, thieu, dai }. anh là từng hình theo dấu mm-<khoa>-<số>- trong ruột: {p} tệp trên đĩa, {b} hình viết thẳng trong mã, {u} hình trên mạng, giữ địa chỉ thật.
      thieu: số hình không lấy lại được. dai: bản gốc dài quá nên trong kho chỉ có phần đầu. null: thư vốn chỉ có chữ. Không có bản gốc thì ném lỗi, để người dùng biết là chỉ chuyển được phần chữ. */
  async chuyen(r) {
    const lay = () => { const p = this.layVe(r); p.catch(() => {}); let h; return Promise.race([p, new Promise((_, ko) => { h = setTimeout(() => ko(LOI(503, 'Máy chủ mail chưa trả lời nên chưa lấy được bản gốc của thư.')), this.choChuyen ?? 20_000); })]).finally(() => clearTimeout(h)); };
    if (!this.dong(r) && !this.khong.has(r)) await lay(); if (!this.dong(r)) throw LOI(410, 'Thư này không còn bản gốc.'); if (!this.dong(r).h) return null;
    const khoa = randomBytes(8).toString('hex'), loc = async du => { const d = this.dong(r), html = zlib.brotliDecompressSync(d.h).toString(); let c = {}; try { c = JSON.parse(d.c || '{}'); } catch { /* ghi hỏng */ } let nang = html.length; const co = Object.keys(c).filter(k => { const n = nangHinh(this.tepHinh(c[k]), du); nang += Math.abs(n); return n > 0; }); return { c, nang, chu: html.length, dai: html.length > 3e6, ...await trangThu(html, { ct: khoa, co }) }; };
    // Ảnh vốn không có trong thư thì hỏi lại hộp thư cũng vậy, chỉ thêm chậm. Thư cũ mà nặng thì khác: hồi lấy bù chỉ đọc 3 MB đầu (HopMail.buGoc) nên có khi bảng cụt đuôi, ảnh ngay chỗ đó bị cắt ngang, ảnh phía sau chưa từng được ghi.
    const g = `${r}:ct`; let t = await loc(); if (t.thieu.some(k => t.c[k]) || ((t.thieu.length ? t.nang : t.chu) > 1.5 * MB && !(this.hong.get(g) > Date.now()))) { const du = await lay().catch(() => false); if (du) this.hong.set(g, Date.now() + 36e5); t = await loc(du); } const { c, nang, chu, ...k } = t;
    return { ...k, khoa, thieu: t.thieu.length, anh: t.anh.map(o => (o.d ? { b: Buffer.from(o.d.slice(o.d.indexOf(',') + 1).replace(/%([0-9a-f]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))), 'base64') } : o.c === undefined ? o : { p: this.tepHinh(c[o.c]) })) };
  }
  /** Hình thứ n trong trang của thư */
  async hinh(r, n) {
    const o = (await this.trang(r))?.anh[n]; if (!o) throw LOI(404, 'Không có hình này'); if (o.c === undefined) return this.mang(o.u);
    const xem = () => { let k; try { k = JSON.parse(this.dong(r)?.c || '{}')[o.c]; } catch { /* ghi hỏng */ } const p = k && this.tepHinh(k); return p && fs.existsSync(p) ? fs.promises.readFile(p) : null; }; let b = await xem();
    const g = `${r}:cid`; if (!b && !(this.hong.get(g) > Date.now())) { await this.layVe(r).catch(() => {}); b = await xem(); if (!b) this.hong.set(g, Date.now() + 36e5); } if (!b) throw LOI(404, 'Không còn hình này'); return { b, mime: loaiHinh(b) };
  }
  async mang(u) {
    const k = sha(u), p = this.tepHinh(k); try { const st = fs.statSync(p); if (Date.now() - st.mtimeMs < HAN_HINH) { const b = await fs.promises.readFile(p); return { b, mime: loaiHinh(b) }; } } catch { /* chưa có */ }
    if (this.hong.get(k) > Date.now()) throw LOI(404, 'Chưa tải được hình này'); if (this.dang.has(k)) return this.dang.get(k);
    const v = (async () => {
      if (this.chay >= 8) await new Promise(x => this.cho.push(x)); this.chay++;
      try { const b = await this.xin(u), mime = loaiHinh(b); if (!mime) throw LOI(404, 'Không phải hình'); fs.rmSync(p, { force: true }); this.giuHinh(k, b); return { b, mime }; } catch { if (this.hong.size > 3000) this.hong.clear(); this.hong.set(k, Date.now() + 6e5); throw LOI(404, 'Chưa tải được hình này'); } finally { this.chay--; this.cho.shift()?.(); }
    })().finally(() => this.dang.delete(k)); this.dang.set(k, v); return v;
  }
  /** Kho hình tạm đầy thì bỏ hình lâu nhất, chừa lại 4 phần 5 */
  async don() {
    const L = []; let tong = 0; for (const d of await fs.promises.readdir(this.dir).catch(() => [])) for (const f of await fs.promises.readdir(path.join(this.dir, d)).catch(() => [])) { const p = path.join(this.dir, d, f), s = await fs.promises.stat(p).catch(() => null); if (s) { L.push([s.mtimeMs, s.size, p]); tong += s.size; } }
    if (tong <= this.day) return 0; let n = 0; for (const [, z, p] of L.sort((a, b) => a[0] - b[0])) { if (tong <= this.day * .8) break; await fs.promises.rm(p, { force: true }); tong -= z; n++; } return n;
  }
}
