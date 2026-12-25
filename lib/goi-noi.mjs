// Đường tiếng của một cuộc gọi Zalo: nối UDP tới máy chủ chuyển tiếng của Zalo, đổi Opus sang tiếng thô và ngược lại, đưa tiếng qua lại với trình duyệt, ghi âm hai bên.
// Chạy trong một tiến trình riêng (xem DuongRieng ở cuối) để lúc app bận việc khác thì tiếng không bị giật, và lỗi ở đây không kéo sập app.
import { fork } from 'node:child_process';
import dgram from 'node:dgram';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import { randomInt } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { Application, Signal, createDecoder, createEncoder } from 'libopus-wasm';
import { WebSocketServer } from 'ws';
import { THAN_DAU, TheoDoi, Vong, dauRtp, docGoi, dongTieng, goiChuyen, goiHet, goiMedia, goiPing, goiXin, moTieng, taoKhoa, thanNhan, xemRtp } from './goi-ma.mjs';

/** Tiếng thô trong app: một kênh, 16000 mẫu một giây, mỗi khung 20 mili giây */
export const HZ = 16000, KHUNG = 320;
/** Các mốc giờ, mili giây */
const G = { thuLai: 1000, lanXin: 3, doiThem: 600, ping: 6000, bao: 1000, gioToi: 50, dau8: 200, doiKhung: 60, im: 10_000 };
const RONG = new Int16Array(KHUNG);

/** Máy chủ chuyển tiếng phải là địa chỉ IPv4 công khai, để dữ liệu lạ không khiến app gửi gói vào mạng trong nhà */
export function mayTieng(s, noiBo = false) {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3}):(\d{1,5})$/.exec(String(s || '')); if (!m) return null; const [a, b, c, d, p] = m.slice(1).map(Number); if ([a, b, c, d].some(x => x > 255) || !p || p > 65535) return null;
  if (!noiBo && (a === 0 || a === 10 || a === 127 || a >= 224 || (a === 172 && b >= 16 && b < 32) || (a === 192 && b === 168) || (a === 169 && b === 254) || (a === 100 && b >= 64 && b < 128) || (a === 192 && b === 0 && c === 0) || (a === 198 && (b === 18 || b === 19)))) return null;
  return { ip: `${a}.${b}.${c}.${d}`, cong: p, k: `${a}.${b}.${c}.${d}:${p}` };
}

/** Nối tới máy chủ chuyển tiếng. Phát ra: 'pcm' (khung tiếng của bên kia), 'dau' (gói tiếng đầu tiên, kèm máy chủ), 'im' / 'lai' (bên kia im gói quá lâu / có lại), 'loi'. */
export class DuongTieng extends EventEmitter {
  /** goi: mình là bên gọi. so: số cuộc gọi. minh, ho: mã tiếng của hai bên. phien: mã phiên Zalo cấp. chia: khoá tiếng Zalo cấp riêng, có thể trống. may: các máy chủ "ip:cổng". */
  constructor({ goi, so, minh, ho, phien, chia, may, noiBo = false, moc = {} }) {
    super(); this.moc = { ...G, ...moc }; const k2 = taoKhoa(phien), k1 = chia && String(chia).slice(0, 30) !== String(phien).slice(0, 30) ? taoKhoa(chia) : null; if (!k2) throw new Error('Mã phiên của Zalo ngắn quá');
    this.khoa = k1 || k2; this.khoa2 = k1 ? k2 : null; const l = new Map(); for (const s of (may || []).slice(0, 8)) { const m = mayTieng(s, noiBo); if (m) l.set(m.k, m); } if (!l.size) throw new Error('Zalo không đưa máy chủ chuyển tiếng nào dùng được');
    Object.assign(this, { goi, so: so >>> 0, minh: minh >>> 0, ho: ho >>> 0, phien, may: l, tra: new Map(), tuChoi: 0, dang: null, seq: randomInt(0x8000), roc: 0, ts: randomInt(2 ** 31), tw: 1, soChuyen: 0, byte: 0, vong: new Vong(), theo: new TheoDoi(minh >>> 0), giay: 0, tk: { gui: 0, nhan: 0, xau: 0, la: 0, mat: 0, tre: 0 }, giu: new Map(), ke: null, coK: KHUNG, hen: new Set(), cuoiNhan: 0 });
  }
  gui1(k, b) { const m = this.may.get(k); if (this.sock && m) this.sock.send(b, m.cong, m.ip, () => {}); }
  deu(ms, f) { const t = setInterval(f, ms); this.hen.add(t); return t; }
  sau(ms, f) { const t = setTimeout(() => { this.hen.delete(t); f(); }, ms); this.hen.add(t); return t; }
  boHen(t) { clearInterval(t); this.hen.delete(t); }
  /** Xin vào mọi máy chủ, chọn máy trả lời nhanh nhất. Trả { may, diaChi, ms, duoc, tuChoi }; không máy nào trả lời thì may là null. */
  async mo() {
    this.ma = await createEncoder({ sampleRate: HZ, channels: 1, application: Application.Voip, signal: Signal.Voice, bitrate: 32000, complexity: 6, fec: true, packetLossPercent: 10 }); this.giai = await createDecoder({ sampleRate: HZ, channels: 1 }); if (this.het) { this.boMa(); throw new Error('Cuộc gọi đã tắt'); }
    const s = this.sock = dgram.createSocket('udp4'); s.on('error', e => this.emit('loi', e)); s.on('message', (b, r) => { try { this.den(`${r.address}:${r.port}`, b); } catch (e) { this.emit('loi', e); } }); await new Promise((ok, ko) => { s.once('error', ko); s.bind(0, () => { s.off('error', ko); ok(); }); }); try { s.setRecvBufferSize(1 << 20); s.setSendBufferSize(1 << 19); } catch { /* giữ cỡ mặc định */ }
    const goi = goiXin(this); let lan = 0, dang = true;
    return new Promise(ok => {
      const xong = () => { if (!dang) return; dang = false; this.boHen(nhac); this.xem = null; const l = [...this.tra].sort((a, b) => a[1].ms - b[1].ms)[0]; if (l) this.pingCho = this.deu(this.moc.ping, () => { for (const [k, v] of this.tra) this.gui1(k, goiPing(this.minh, v.ve, this.phien)); }); ok({ may: l?.[0] ?? null, diaChi: l?.[1].diaChi || '', ms: l?.[1].ms ?? null, duoc: this.tra.size, tuChoi: this.tuChoi }); };
      const xin = () => { if (this.tra.size) return; if (lan >= this.moc.lanXin) return xong(); lan++; this.lucXin = performance.now(); for (const k of this.may.keys()) this.gui1(k, goi); };
      let cho = null; this.xem = () => { if (this.tra.size + this.tuChoi >= this.may.size) xong(); else if (this.tra.size) cho ??= this.sau(this.moc.doiThem, xong); }; this.thoi = xong; const nhac = this.deu(this.moc.thuLai, xin); xin();
    });
  }
  /** Bắt đầu nói. may: máy chủ bên kia chọn, trống thì lấy máy đang có tiếng hoặc máy nhanh nhất. */
  chay(may) {
    const m = [may, this.tuMay].find(k => k && this.tra.has(k)) || [...this.tra].sort((a, b) => a[1].ms - b[1].ms)[0]?.[0]; if (!m) throw new Error('Không máy chủ chuyển tiếng nào của Zalo trả lời'); const { ve } = this.tra.get(m); this.dang = { may: m, ve }; if (this.pingCho) this.boHen(this.pingCho);
    for (const [k, v] of this.tra) if (k !== m) this.gui1(k, goiHet(this.minh, v.ve, this.so)); const gui = b => this.gui1(m, b), ping = () => gui(goiPing(this.minh, ve, this.phien)); ping(); this.deu(this.moc.ping, ping);
    this.sau(this.moc.dau8, () => gui(goiChuyen(this.minh, ve, 0, 8, THAN_DAU))); this.deu(this.moc.bao, () => { gui(goiChuyen(this.minh, ve, this.soChuyen++, 10, thanNhan(this.giay))); this.giay = 0; gui(goiMedia(5, ve, this.theo.baoCao(Date.now(), this.ts, this.tk.gui, this.byte))); this.xemIm(); });
    this.deu(this.moc.gioToi, () => { for (const b of this.theo.gioToi()) gui(goiMedia(5, ve, b)); }); this.cuoiNhan = performance.now(); return m;
  }
  xemIm() { const im = performance.now() - this.cuoiNhan > this.moc.im; if (im !== !!this.dangIm) { this.dangIm = im; this.emit(im ? 'im' : 'lai'); } }
  /** Gửi một khung tiếng thô */
  noi(pcm) {
    if (!this.dang || this.het) return; const o = Buffer.from(this.ma.encode(pcm)), b = dongTieng(this.khoa, dauRtp(this.seq, this.ts, this.minh, this.tw), o, this.seq, this.minh, this.roc);
    this.seq = (this.seq + 1) & 0xffff; if (!this.seq) this.roc++; this.ts = (this.ts + KHUNG) >>> 0; this.tw = (this.tw + 1) & 0xffff; this.byte = (this.byte + o.length) >>> 0; this.tk.gui++; this.gui1(this.dang.may, goiMedia(3, this.dang.ve, b));
  }
  den(tu, b) {
    if (this.het) return; if (!this.may.has(tu)) { this.tk.la++; return; } const g = docGoi(b); if (!g) return;
    if (g.k === 'vao') { if (this.tra.has(tu) || !this.xem) return; if (g.loi) this.tuChoi++; else this.tra.set(tu, { ve: g.ve, diaChi: /^\d+(\.\d+){3}\|\d+$/.test(g.diaChi) ? g.diaChi : '', ms: Math.round(performance.now() - this.lucXin) }); this.xem(); return; }
    if (g.k === 'bao') { this.theo.bao(g.b, Date.now()); return; } if (g.k !== 'tieng') return; const v = xemRtp(g.b); if (!v) { this.tk.xau++; return; }
    const doan = this.vong.doan(v.seq), roc = [...new Set([doan, 0, doan + 1, doan - 1])].filter(x => x >= 0); let p = null, r = 0; for (const k of [this.khoa, this.khoa2]) { if (!k) continue; for (r of roc) if ((p = moTieng(k, g.b, r))) break; if (p) { if (k === this.khoa2) { this.khoa = k; this.khoa2 = null; } break; } }
    if (!p) { this.tk.xau++; if (!this.baoXau) { this.baoXau = true; this.emit('ke', `gói tiếng không mở được: ${g.b.length} byte, loại ${v.pt}, của ${v.ssrc === this.ho ? 'bên kia' : v.ssrc === this.minh ? 'mình' : 'nơi khác'}, ${this.khoa2 ? 'đã thử cả hai khoá' : 'chỉ có một khoá'}`); } return; }
    this.vong.nhan(p.seq, r); this.theo.tieng(g.b, Date.now()); this.tk.nhan++; this.giay++; this.cuoiNhan = performance.now(); if (!this.tuMay) { this.tuMay = tu; this.emit('dau', tu); } if (p.than.length) this.xep(r * 65536 + p.seq, p.than);
  }
  /** Xếp lại gói tới lộn thứ tự rồi mới giải nén. Gói mất thì đợi 60 mili giây, sau đó lấp bằng tiếng đoán từ gói trước và gói sau. */
  xep(s, o) {
    this.ke ??= s; if (s < this.ke) { this.tk.tre++; return; } if (s - this.ke > 100) { this.giu.clear(); this.ke = s; } this.giu.set(s, o); this.ra();
    if (this.giu.size && !this.cho) this.cho = this.sau(this.moc.doiKhung, () => { this.cho = null; this.lap(); });
  }
  ra() { for (let o; (o = this.giu.get(this.ke)); this.ke++) { this.giu.delete(this.ke); this.phat(() => this.giai.decode(o)); } if (!this.giu.size && this.cho) { this.boHen(this.cho); this.cho = null; } }
  lap() { if (!this.giu.size) return; const dau = Math.min(...this.giu.keys()); this.tk.mat += dau - this.ke; const bo = Math.max(0, dau - this.ke - 10); this.ke += bo; for (; this.ke < dau; this.ke++) { const o = this.giu.get(dau); this.phat(() => (this.ke === dau - 1 ? this.giai.decode(o, { decodeFec: true, frameSize: this.coK }) : this.giai.decodePacketLoss(this.coK))); } this.ra(); if (this.giu.size && !this.cho) this.cho = this.sau(this.moc.doiKhung, () => { this.cho = null; this.lap(); }); }
  phat(f) { let p; try { p = f(); } catch { this.tk.xau++; return; } this.coK = p.length || this.coK; this.emit('pcm', Int16Array.from(p)); }
  boMa() { try { this.ma?.free(); this.giai?.free(); } catch { /* đã trả */ } this.ma = this.giai = null; }
  dong() {
    if (this.het) return this.tk; this.het = true; this.thoi?.(); for (const t of this.hen) clearInterval(t); this.hen.clear(); const s = this.sock; if (s) { if (this.dang) this.gui1(this.dang.may, goiHet(this.minh, this.dang.ve, this.so)); else for (const [k, v] of this.tra) this.gui1(k, goiHet(this.minh, v.ve, this.so)); setTimeout(() => { try { s.close(); } catch { /* đã đóng */ } }, 100); } this.boMa(); return this.tk;
  }
}

/** Ghi hai bên vào một tệp WAV hai kênh: trái là mình, phải là bên kia. Chỗ đứng của từng khung tính theo giờ thật nên hai bên luôn khớp nhau. */
export class GhiHai {
  constructor(p, { nay = () => performance.now(), tre = 400 } = {}) { this.fd = fs.openSync(p, 'w', 0o600); this.nay = nay; this.tre = tre * HZ / 1000; this.t0 = nay(); this.goc = 0; this.vt = [0, 0]; this.dai = HZ * 5; this.kho = new Int16Array(this.dai * 2); this.n = 0; this.dau(); }
  dau() { const h = Buffer.alloc(44), d = this.n * 4; h.write('RIFF', 0); h.writeUInt32LE(36 + d, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(HZ, 24); h.writeUInt32LE(HZ * 4, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(d, 40); fs.writeSync(this.fd, h, 0, 44, 0); }
  luc() { return Math.floor((this.nay() - this.t0) * HZ / 1000); }
  ghi(k, pcm) { if (this.fd === null) return; const moi = this.luc() - pcm.length; let v = this.vt[k]; if (Math.abs(moi - v) > HZ / 5) v = moi; if (v + pcm.length > this.goc + this.dai) this.xa(); v = Math.max(v, this.goc); const cuoi = this.goc + this.dai; for (let i = 0; i < pcm.length && v < cuoi; i++, v++) this.kho[(v - this.goc) * 2 + k] = pcm[i]; this.vt[k] = v; }
  /** Ghi xuống đĩa phần đã chắc chắn đủ hai bên. het: ghi hết phần còn lại. */
  xa(het = false) {
    if (this.fd === null) return; for (const dich = this.luc() - (het ? 0 : this.tre); this.goc < dich;) {
      const n = Math.min(this.dai, dich - this.goc), b = Buffer.from(this.kho.buffer, 0, n * 4); fs.writeSync(this.fd, b, 0, b.length, 44 + this.n * 4); this.n += n; this.goc += n; this.kho.copyWithin(0, n * 2); this.kho.fill(0, (this.dai - n) * 2);
    } this.dau();
  }
  dong() { if (this.fd === null) return this.n; this.xa(true); fs.closeSync(this.fd); this.fd = null; return this.n; }
}

/** Phòng nói của một cuộc gọi: trình duyệt <-> đường tiếng <-> bản ghi. Phát ra: các sự kiện của DuongTieng, thêm 'co' / 'roi' (trình duyệt nối vào / rời ra). */
export class PhongTieng extends EventEmitter {
  /** loi: tệp WAV của câu báo ghi âm */
  constructor({ loi = null } = {}) { super(); this.hang = []; this.cam = false; this.loiBao = loi; this.bao = null; }
  /** Nối tới Zalo, o như của DuongTieng */
  mo(o) { if (this.xong) throw new Error('Cuộc gọi đã tắt'); const d = this.d = new DuongTieng(o); for (const e of ['dau', 'im', 'lai', 'loi', 'ke']) d.on(e, x => this.emit(e, x)); d.on('pcm', p => this.kia(p)); return d.mo(); }
  chay(may) { const m = this.d.chay(may); this.nhip = performance.now(); this.dem = 0; this.dong1 = setInterval(() => this.tich(), 10); return m; }
  /** Nối trình duyệt vào. Cửa sổ cũ (nếu còn) bị thay, mã đóng 4001 để nó biết mà không nối lại. */
  cam1(ws) {
    const cu = this.ws; this.ws = ws; if (cu) { cu.close(4001); setTimeout(() => cu.terminate(), 1000).unref(); } this.hang = []; this.dayHang = false; this.cuoiWs = performance.now(); ws.binaryType = 'nodebuffer'; ws.on('error', () => {});
    ws.on('message', (b, nhi) => { if (this.ws !== ws) return; this.cuoiWs = performance.now(); if (!nhi) return void (ws.readyState === 1 && ws.send('{"t":"o"}')); if (b.length === KHUNG * 2) { const p = new Int16Array(KHUNG); for (let i = 0; i < KHUNG; i++) p[i] = b.readInt16LE(i * 2); this.hang.push(p); if (this.hang.length > 15) this.hang.splice(0, this.hang.length - 5); } });
    const canh = setInterval(() => { if (performance.now() - this.cuoiWs > 6000) ws.terminate(); }, 1000); ws.on('close', () => { clearInterval(canh); if (this.ws === ws) { this.ws = null; this.hang = []; this.emit('roi'); } }); this.emit('co');
  }
  /** Tiếng bên kia: phát ra trình duyệt và ghi lại. Mạng tới trình duyệt nghẽn quá 1 giây thì bỏ bớt để không trễ dần. */
  kia(p) { this.g?.ghi(1, this.chuaGhi() ? RONG : p); if (this.ws?.readyState === 1 && this.ws.bufferedAmount < HZ * 2) this.ws.send(Buffer.from(p.buffer, p.byteOffset, p.byteLength)); }
  /** Nhịp 20 mili giây: lấy một khung micro (hoặc im lặng) gửi đi. Đệm 3 khung trước khi phát để mạng chập chờn không làm giật. */
  tich() {
    const can = Math.floor((performance.now() - this.nhip) / 20); if (can - this.dem > 25) this.dem = can - 5;
    for (; this.dem < can; this.dem++) {
      if (!this.dayHang && this.hang.length >= 3) this.dayHang = true; let p = this.dayHang ? this.hang.shift() : null; if (!p) { this.dayHang = false; p = RONG; } if (this.hang.length > 8) this.hang.shift(); if (this.cam) p = RONG;
      if (this.bao) p = this.tron(p);
      this.d.noi(p); this.g?.ghi(0, this.chuaGhi() ? RONG : p);
    } if (this.g && performance.now() - (this.lucXa || 0) > 500) { this.lucXa = performance.now(); try { this.g.xa(); } catch (e) { this.g = null; this.emit('ke', `ghi âm hỏng: ${e.message}`); this.emit('ghihong', e.message); } }
  }
  /** Trộn câu báo vào một khung tiếng gửi đi. Tiếng của mình nhỏ dần còn một nửa rồi to lại dần, không cắt ngang. */
  tron(p) {
    const B = this.bao; if (B.i < 0) { B.i += KHUNG; return p; } if (!B.i && this.ws?.readyState === 1) this.ws.send('{"t":"bao"}'); const q = Int16Array.from(p), n = B.p.length;
    for (let i = 0, k = B.i; i < KHUNG && k < n; i++, k++) q[i] = Math.max(-32768, Math.min(32767, Math.round(q[i] * (1 - Math.min(1, k / 1600, (n - k) / 1600) / 2)) + B.p[k])); B.i += KHUNG; if (B.i >= n) this.bao = null; return q;
  }
  /** Đang tạm dừng, hoặc câu báo chưa phát: chưa báo cho bên kia thì chưa ghi tiếng nào, chỉ chừa khoảng trắng để đúng giờ. */
  chuaGhi() { return this.nghi || this.bao?.i < 0; }
  /** Bắt đầu ghi, và phát câu báo cho cả hai bên nghe. tre: đợi bao nhiêu mili giây rồi mới phát, để không đè lên lời "Alô" lúc vừa nối máy. */
  ghi(p, tre = 0) { if (!this.g) this.g = new GhiHai(p); this.nghi = false; this.phatBao(tre); }
  ngung(co) { if (co && this.bao?.i < 0) this.bao = null; if (this.nghi && !co) this.phatBao(); this.nghi = co; }
  /** Chỉ đọc đúng phần tiếng: kho tệp có nơi gắn thêm dữ liệu vào cuối tệp WAV, đọc cả phần đó là thành tiếng rè. */
  phatBao(tre = 0) { if (!this.loiBao) return; try { const b = fs.readFileSync(this.loiBao), p = new Int16Array(Math.min(b.readUInt32LE(40), b.length - 44) >> 1); for (let i = 0; i < p.length; i++) p[i] = b.readInt16LE(44 + i * 2); this.bao = { p, i: -Math.round(tre / 20) * KHUNG }; } catch (e) { this.emit('ke', `không đọc được câu báo ghi âm: ${e.message}`); } }
  dong() { if (this.xong) return this.xong; clearInterval(this.dong1); let mau = 0; try { mau = this.g?.dong() || 0; } catch (e) { this.emit('ke', `đóng bản ghi: ${e.message}`); } this.g = null; const tk = this.d?.dong(), ws = this.ws; this.ws = null; ws?.close(1000); return this.xong = { ...tk, giay: mau / HZ }; }
}

/** Phía app: chạy PhongTieng trong tiến trình riêng, cùng tên hàm với PhongTieng nhưng hàm nào cũng trả Promise */
export class DuongRieng extends EventEmitter {
  constructor(o = {}) {
    super(); this.so = 0; this.cho = new Map(); const env = {}; for (const k of ['PATH', 'HOME', 'TZ', 'LANG', 'SystemRoot']) if (process.env[k]) env[k] = process.env[k]; this.p = fork(fileURLToPath(import.meta.url), ['--tieng'], { stdio: ['ignore', 'inherit', 'inherit', 'ipc'], env, execArgv: [] });
    this.p.on('message', m => { if (m.id) { const c = this.cho.get(m.id); this.cho.delete(m.id); if (m.loi) c?.ko(new Error(m.loi)); else c?.ok(m.v); } else this.emit(m.e, m.v); }); const chet = () => { if (this.tat) return; this.tat = true; for (const c of this.cho.values()) c.ko(new Error('Phần tiếng của cuộc gọi bị dừng')); this.cho.clear(); this.emit('chet'); }; this.p.on('exit', chet); this.p.on('error', chet); this.lenh('tao', o).catch(() => {});
  }
  lenh(t, v, ong) { return new Promise((ok, ko) => { if (this.tat) return ko(new Error('Phần tiếng của cuộc gọi đã dừng')); const id = ++this.so; this.cho.set(id, { ok, ko }); this.p.send({ id, t, v }, ong, e => { if (e) { this.cho.delete(id); ko(e); } }); }); }
  mo(o) { return this.lenh('mo', o); } chay(may) { return this.lenh('chay', may); } ghi(p, tre) { return this.lenh('ghi', { p, tre }); } ngung(c) { return this.lenh('ngung', c); } camMic(c) { return this.lenh('cam', c); }
  /** Giao đường nối của trình duyệt cho tiến trình tiếng */
  noiWs(q, sock, dau) { const { host, connection, upgrade, 'sec-websocket-key': k, 'sec-websocket-version': v } = q.headers; return this.lenh('ws', { method: 'GET', url: '/', headers: { host, connection, upgrade, 'sec-websocket-key': k, 'sec-websocket-version': v }, dau: dau.toString('base64') }, sock); }
  async dong() { if (this.tat) return null; const v = await Promise.race([this.lenh('dong').catch(() => null), new Promise(r => setTimeout(r, 3000, null))]); this.tat = true; const p = this.p; if (p.connected) p.disconnect(); setTimeout(() => p.exitCode ?? p.kill('SIGKILL'), 2000).unref(); return v; }
}

if (process.argv[2] === '--tieng' && process.send) {
  let P = null; const wss = new WebSocketServer({ noServer: true, perMessageDeflate: false, maxPayload: 4096 }), nhan = (e, v) => { if (process.connected) process.send({ e, v }); };
  const V = {
    tao: o => { P = new PhongTieng(o); for (const e of ['co', 'roi', 'dau', 'im', 'lai', 'ke', 'ghihong']) P.on(e, v => nhan(e, v)); P.on('loi', e => nhan('ke', `đường tiếng: ${e.message}`)); }, mo: v => P.mo(v), chay: v => P.chay(v), ghi: v => P.ghi(v.p, v.tre), ngung: v => P.ngung(v), cam: v => { P.cam = !!v; }, dong: () => P?.dong(),
    ws: (v, sock) => new Promise((ok, ko) => { if (!sock) return ko(new Error('Trình duyệt đã rời')); const h = setTimeout(ko, 5000, new Error('Không bắt tay được với trình duyệt')); sock.on('error', () => {}); wss.handleUpgrade({ method: v.method, url: v.url, headers: v.headers, httpVersion: '1.1', socket: sock }, sock, Buffer.from(v.dau, 'base64'), ws => { clearTimeout(h); P.cam1(ws); ok(); }); }),
  };
  process.on('message', async (m, sock) => { try { const v = await V[m.t](m.v, sock); process.send({ id: m.id, v }); } catch (e) { if (process.connected) process.send({ id: m.id, loi: e.message || String(e) }); } });
  const het = () => { P?.dong(); setTimeout(() => process.exit(0), 200); }; process.on('disconnect', het); for (const g of ['SIGTERM', 'SIGINT']) process.on(g, () => {}); // app tắt thì đường dây đứt, lúc đó mới dừng
}
