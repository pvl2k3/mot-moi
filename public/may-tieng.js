/* Máy tiếng của cuộc gọi, chạy trong luồng âm thanh của trình duyệt: micro → 16 kHz → khung 20 mili giây gửi đi; tiếng bên kia 16 kHz → loa.
   Hai đầu nói chuyện qua một MessagePort nối thẳng với goi-tho.js, không đi qua trang nên trang bận cũng không giật tiếng. */
const HZ = 16000, KHUNG = 320, DU = 480, DAY = 3200, MAX = 9600, NOI = 160;

/** Đổi tần số lấy mẫu bằng sinc có cửa sổ. Giảm tần số thì lọc luôn phần cao để không rè. */
export class Doi {
  constructor(vao, ra) {
    this.b = vao / ra; const c = Math.min(1, ra / vao), f = c * 0.94, L = this.L = Math.ceil(20 / c), B = this.B = 256, k = this.k = new Float32Array(L * B + 2);
    for (let i = 0; i <= L * B; i++) { const t = i / B, x = Math.PI * f * t, w = t / L; k[i] = f * (x ? Math.sin(x) / x : 1) * (0.42 + 0.5 * Math.cos(Math.PI * w) + 0.08 * Math.cos(2 * Math.PI * w)); }
    this.x = new Float32Array(L * 2 + 8192); this.n = L; this.p = L; // L mẫu im lặng đứng trước để có đủ phần bên trái
  }
  /** Nạp thêm n mẫu vào */
  nap(a, n = a.length) { if (this.n + n > this.x.length) return false; this.x.set(n === a.length ? a : a.subarray(0, n), this.n); this.n += n; return true; }
  /** Lấy ra nhiều nhất là m mẫu, trả về số mẫu lấy được */
  lay(o, tu, m) {
    const { x, k, L, B, b } = this; let d = 0; for (; d < m && Math.floor(this.p) + L < this.n; d++, this.p += b) {
      const g = Math.floor(this.p), l = this.p - g; let s = 0; for (let i = g - L + 1; i <= g + L; i++) { if (i < 0) continue; const t = Math.abs(i - g - l) * B, j = Math.floor(t); if (j < L * B) s += x[i] * (k[j] + (k[j + 1] - k[j]) * (t - j)); } o[tu + d] = s;
    }
    const bo = Math.floor(this.p) - L; if (bo > 1024) { x.copyWithin(0, bo, this.n); this.n -= bo; this.p -= bo; } return d;
  }
}

/** Đệm tiếng bên kia: đợi đủ mới phát, hụt thì lần sau đợi lâu hơn chút, dư lâu thì bỏ bớt để không trễ. Đơn vị là mẫu 16 kHz. */
export class Dem {
  constructor() { this.v = new Float32Array(HZ * 2); this.r = 0; this.n = 0; this.du = DU; this.phat = false; this.vao = 0; this.hut = 0; this.it = Infinity; this.dem = 0; this.yen = 0; }
  nap(p) { const N = this.v.length; if (this.n + p.length > N) this.bo(this.n + p.length - N); for (let i = 0; i < p.length; i++) this.v[(this.r + this.n + i) % N] = p[i] / 32768; this.n += p.length; if (this.n > MAX) this.bo(this.n - this.du - KHUNG); if (!this.phat && this.n >= this.du + KHUNG) { this.phat = true; this.vao = 0; this.it = Infinity; this.dem = 0; } }
  /** Bỏ k mẫu cũ nhất, chuyển dần sang phần sau để không nghe tiếng lụp bụp */
  bo(k) { const N = this.v.length; k = Math.min(k, this.n); const m = Math.min(NOI, this.n - k); for (let i = 0; i < m; i++) { const a = (this.r + i) % N, b = (this.r + k + i) % N; this.v[b] = this.v[a] * (1 - i / m) + this.v[b] * (i / m); } this.r = (this.r + k) % N; this.n -= k; }
  lay(o, m) {
    if (!this.phat) return void o.fill(0, 0, m); const N = this.v.length, c = Math.min(m, this.n); for (let i = 0; i < c; i++) { let s = this.v[(this.r + i) % N]; if (this.vao < NOI) s *= this.vao++ / NOI; o[i] = s; } this.r = (this.r + c) % N; this.n -= c;
    if (c < m) { for (let i = 0; i < Math.min(c, 40); i++) o[c - 1 - i] *= i / 40; o.fill(0, c, m); this.phat = false; this.hut++; this.du = Math.min(DAY, this.du + KHUNG); this.yen = 0; return; }
    this.it = Math.min(this.it, this.n); this.dem += m; if (this.dem < HZ * 2) return; if (this.it > this.du + KHUNG) this.bo(this.it - this.du); this.it = Infinity; this.dem = 0; if (++this.yen % 10 === 0) this.du = Math.max(DU, this.du - 160);
  }
}

if (globalThis.registerProcessor) registerProcessor('tieng', class extends AudioWorkletProcessor {
  constructor() {
    super(); this.len = new Doi(sampleRate, HZ); this.ra = new Doi(HZ, sampleRate); this.d = new Dem(); this.t = new Float32Array(1024); this.g = new Float32Array(64); this.k = new Int16Array(KHUNG); this.i = 0; this.cam = false; this.to = 0; this.nghe = 0; this.luc = currentTime;
    this.port.onmessage = ({ data: d }) => { if (d.cong) { this.cong = d.cong; this.cong.onmessage = e => this.d.nap(new Int16Array(e.data)); } if ('cam' in d) this.cam = d.cam; if (d.thoi) this.thoi = true; };
  }
  process([vao], [ra]) {
    if (this.thoi) return false; const m = vao[0]; if (m) {
      for (let i = 0; i < m.length; i++) { const a = Math.abs(m[i]); if (a > this.to) this.to = a; } this.len.nap(m); let n; while ((n = this.len.lay(this.t, 0, 1024))) for (let i = 0; i < n; i++) {
        this.k[this.i++] = this.cam ? 0 : Math.max(-32768, Math.min(32767, Math.round(this.t[i] * 32767))); if (this.i < KHUNG) continue; this.cong?.postMessage(this.k.buffer, [this.k.buffer]); this.k = new Int16Array(KHUNG); this.i = 0;
      }
    }
    const o = ra[0], N = o.length; for (let c = 0; ;) { c += this.ra.lay(o, c, N - c); if (c >= N) break; this.d.lay(this.g, 64); this.ra.nap(this.g); } for (let i = 1; i < ra.length; i++) ra[i].set(o); for (let i = 0; i < N; i += 8) { const a = Math.abs(o[i]); if (a > this.nghe) this.nghe = a; }
    if (currentTime - this.luc >= 0.5) { this.luc = currentTime; this.port.postMessage({ mic: m ? this.to : -1, nghe: this.nghe, hut: this.d.hut, tre: Math.round(this.d.n / 16) }); this.to = this.nghe = 0; } return true;
  }
});
