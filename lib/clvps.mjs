// Đăng nhập lại bản Claude dùng để sửa lỗi ngay trên máy chủ, làm trong app để khỏi mở máy tính. Máy chủ không có thư mục ~/claude-sua-loi thì mục này không hiện.
// Mọi việc thật do dang-nhap-lai.sh ở thư mục đó làm: đăng nhập vào chỗ tạm, đúng tài khoản cũ mới thay. App chỉ chuyển link ra và chuyển mã vào, không giữ, không ghi nhật ký.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const LOI = (st, m) => Object.assign(new Error(m), { st }), PHUT = 6e4;
/** Chỉ nhận link đăng nhập của chính Claude */
export const linkDung = u => { try { const x = new URL(u); return x.protocol === 'https:' && !x.username && /(^|\.)(claude\.ai|claude\.com|anthropic\.com)$/.test(x.hostname) && /\/oauth\/authorize$/.test(x.pathname) ? x.href : ''; } catch { return ''; } };
const CAU = { khac: 'Tài khoản Claude này không phải tài khoản đang dùng trên máy chủ, nên giữ nguyên đăng nhập cũ.', chua: 'Lần đầu phải đăng nhập bằng tệp trên máy tính, sau đó mới làm lại ở đây được.', hong: 'Đăng nhập xong nhưng chưa thay được trên máy chủ. Đăng nhập cũ vẫn còn nguyên.' };

export class ClaudeVps {
  constructor({ dir = path.join(os.homedir(), 'claude-sua-loi'), log = () => {}, nay = Date.now, doiLink = 45_000, doiMa = 60_000, song = 10 * PHUT, lenh } = {}) { Object.assign(this, { dir, log, nay, doiLink, doiMa, song, lenh }); this.v = null; this.nho = null; }
  get tep() { return path.join(this.dir, 'dang-nhap-lai.sh'); }
  get co() { if (!(this.nay() - this.lanCo < 6e4)) { this.lanCo = this.nay(); this.dangCo = fs.existsSync(this.tep); } return this.dangCo; }
  env() { const e = {}; for (const k of ['HOME', 'PATH', 'LANG', 'XDG_RUNTIME_DIR', 'DBUS_SESSION_BUS_ADDRESS']) if (process.env[k]) e[k] = process.env[k]; return e; }
  /** Chạy ngoài phần bộ nhớ của app, để đăng nhập không đẩy app chạm mức */
  chay(...a) { const [bin, ...d] = this.lenh || ['systemd-run', '--user', '--scope', '--quiet', '-p', 'MemoryMax=700M', '--', 'bash']; return spawn(bin, [...d, this.tep, ...a], { cwd: this.dir, env: this.env(), detached: true, stdio: ['pipe', 'pipe', 'ignore'] }); }
  /** Hạn đăng nhập, hỏi lại sau 10 phút vì mỗi lần hỏi phải mở cả chương trình Claude */
  async tt(sid) {
    if (!this.co) return { co: false };
    if (!this.nho || this.nay() - this.nho.luc > 10 * PHUT) {
      const p = this.chay('xem'); p.stdin.on('error', () => {}).end(); let s = ''; p.stdout.setEncoding('utf8').on('data', d => { if (s.length < 5000) s += d; });
      await new Promise(ok => { const t = setTimeout(() => this.giet(p), 30_000); p.on('error', () => { clearTimeout(t); ok(); }).on('close', () => { clearTimeout(t); ok(); }); });
      let j = null; try { j = JSON.parse(s.trim().split('\n').at(-1)); } catch { /* chưa đọc được thì lần sau hỏi lại */ }
      this.nho = { luc: j ? this.nay() : -Infinity, r: j ? { doc: true, con: j.co === true, het: Number(j.het) || 0, chay: j.chay === true } : { doc: false } };
    }
    const v = this.v; return { co: true, ...this.nho.r, dang: v?.sid === sid && v.link ? { link: v.link, den: v.den } : undefined };
  }
  giet(p) { try { process.kill(-p.pid, 'SIGTERM'); } catch { try { p.kill(); } catch { /* đã thoát */ } } }
  huy() { const v = this.v; if (!v) return; this.v = null; clearTimeout(v.hen); this.giet(v.p); }
  /** Mở một lần đăng nhập, trả về link. Mở lần mới thì bỏ lần cũ, vì mã chỉ dùng được với đúng lần đã đưa link ra. */
  async bat(sid) {
    if (!this.co) throw LOI(404, 'Máy chủ này không có phần sửa lỗi bằng Claude'); this.huy();
    const p = this.chay(), v = this.v = { p, sid, ra: '', link: '', den: this.nay() + this.song, nghe: new Set() };
    v.hen = setTimeout(() => { if (this.v === v) this.huy(); }, this.song); v.hen.unref?.();
    const bao = () => { for (const f of [...v.nghe]) f(); }; p.stdin.on('error', () => {});
    p.stdout.setEncoding('utf8').on('data', d => { v.ra = (v.ra + d).slice(-20_000); if (!v.link) v.link = linkDung(/(https:\/\/\S+)\s/.exec(v.ra)?.[1]); bao(); });
    p.on('error', () => { v.ma = 127; bao(); }).on('close', c => { v.ma = c ?? 1; clearTimeout(v.hen); if (this.v === v) this.v = null; bao(); });
    await this.cho(v, () => v.link || v.ma !== undefined, this.doiLink);
    if (!v.link || v.ma !== undefined) { if (this.v === v) this.huy(); throw LOI(502, v.ma === 3 ? CAU.chua : 'Claude trên máy chủ chưa đưa link đăng nhập, thử lại sau ít phút.'); }
    return { link: v.link, den: v.den };
  }
  cho(v, dk, han) { return new Promise(ok => { const xem = () => { if (dk()) xong(); }, xong = () => { clearTimeout(t); v.nghe.delete(xem); ok(); }, t = setTimeout(xong, han); v.nghe.add(xem); xem(); }); }
  async ma(sid, ma) {
    const v = this.v; if (!v || v.sid !== sid) throw LOI(410, 'Lần đăng nhập này đã hết giờ, bấm Đăng nhập lại để lấy link mới.');
    ma = String(ma || '').trim(); if (!/^[\x21-\x7e]{8,4000}$/.test(ma) || !/[^#]#[^#]/.test(ma)) throw LOI(400, 'Mã chưa đủ. Chép cả mã trên trang Claude, có dấu # ở giữa.'); if (v.dang) throw LOI(409, 'Đang gửi mã, đợi chút.');
    v.dang = true; v.ra = ''; v.p.stdin.write(`${ma}\n`); await this.cho(v, () => v.ma !== undefined || /full code/i.test(v.ra), this.doiMa); v.dang = false;
    if (v.ma === undefined) { if (/full code/i.test(v.ra)) throw LOI(400, 'Mã chưa đủ. Chép cả mã trên trang Claude, có dấu # ở giữa.'); this.huy(); throw LOI(504, 'Claude chưa trả lời. Bấm Đăng nhập lại để làm lại từ đầu.'); }
    this.nho = null; this.log(`[claude vps] đăng nhập lại: ${v.ma === 0 ? 'xong' : `mã thoát ${v.ma}`}`);
    if (v.ma !== 0) throw LOI(400, { 3: CAU.chua, 4: CAU.khac, 5: CAU.hong }[v.ma] || 'Claude không nhận mã này, có thể mã đã hết hạn. Bấm Đăng nhập lại để lấy link mới.');
    return this.tt(sid);
  }
}
