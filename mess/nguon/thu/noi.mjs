// Nói chuyện với chương trình cầu qua ống lệnh, cho bài thử.
import { spawn } from 'node:child_process';
export const dangChay = new Set();
export class Noi {
  constructor(bin, env = {}) {
    this.p = spawn(bin, [], { stdio: ['pipe', 'pipe', 'inherit'], env: { ...process.env, ...env } });
    dangChay.add(this.p); this.p.on('exit', () => dangChay.delete(this.p)); this.p.stdin.on('error', () => {});
    this.n = 0; this.cho = new Map(); this.su = []; this.nhanh = []; this.b = ''; this.tuNhan = true;
    this.p.stdout.setEncoding('utf8');
    this.p.stdout.on('data', d => { this.b += d; let i; while ((i = this.b.indexOf('\n')) >= 0) { const l = this.b.slice(0, i); this.b = this.b.slice(i + 1); this.dong(JSON.parse(l)); } });
    this.thoat = new Promise(x => this.p.on('exit', (m, t) => x({ m, t })));
  }
  dong(x) {
    if (x.tra) { const c = this.cho.get(x.tra); this.cho.delete(x.tra); c?.(x); }
    else if (x.so) { this.su.push({ so: x.so, ...x.su }); this.cuoi = x.so; if (this.tuNhan) this.p.stdin.write(JSON.stringify({ id: ++this.n, lenh: 'nhan', so: x.so }) + '\n'); }
    else if (x.nhanh) this.nhanh.push(x.nhanh);
  }
  tho(lenh, o = {}) { const id = ++this.n; return new Promise(x => { this.cho.set(id, x); this.p.stdin.write(JSON.stringify({ id, lenh, ...o }) + '\n'); }); }
  async goi(lenh, o) { const r = await this.tho(lenh, o); if (r.loi) throw Object.assign(new Error(r.loi), r); return r.ok; }
  gia(acc, v) { return this.goi('gia', { acc, chu: JSON.stringify(v) }); }
  async doi(f, ms = 5000, ten = '') { const h = Date.now() + ms; for (;;) { const x = this.su.find(f) || this.nhanh.find(f); if (x) return x; if (Date.now() > h) throw new Error('đợi mãi không thấy: ' + (ten || f)); await new Promise(r => setTimeout(r, 15)); } }
  xoa() { this.su = []; this.nhanh = []; }
  yen(ms = 250) { return new Promise(r => setTimeout(r, ms)); }
  dung() { this.p.stdin.end(); return this.thoat; }
}
