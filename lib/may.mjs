// Việc nặng chạy ngay trên máy chủ: đọc chữ trong ảnh, chuyển tin thoại thành chữ. Không gửi gì ra ngoài, không tốn lượt trợ lý.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fork, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { flat } from './norm.mjs';

const MB = 1048576, THO = path.join(path.dirname(fileURLToPath(import.meta.url)), 'tho-doc.mjs');
const LOI = (st, m) => Object.assign(new Error(m), { st });
/** Phần bộ nhớ riêng của app (MemoryMax trong tệp dịch vụ) còn trống bao nhiêu; phần nhớ đệm tệp thì hệ thống trả lại ngay nên không tính. Không có giới hạn thì trả Infinity. */
export const ramRieng = (goc = '/sys/fs/cgroup', cua = '/proc/self/cgroup') => { try { const d = path.join(goc, /^0::(.+)$/m.exec(fs.readFileSync(cua, 'utf8'))[1]), so = f => Number(fs.readFileSync(path.join(d, f), 'utf8')), max = so('memory.max'); if (!(max > 0)) return Infinity; const s = fs.readFileSync(path.join(d, 'memory.stat'), 'utf8'), k = t => Number(new RegExp(`^${t} (\\d+)`, 'm').exec(s)?.[1]) || 0; return max - so('memory.current') + k('inactive_file') + k('active_file'); } catch { return Infinity; } };
/** RAM còn dùng được, tính cả phần hệ thống trả lại ngay khi cần. Máy còn trống mà phần của app đã đầy thì app vẫn bị đẩy ra đĩa và đứng vài giây, nên lấy số nhỏ hơn. */
const ram = () => { let m; try { m = Number(/MemAvailable:\s+(\d+)/.exec(fs.readFileSync('/proc/meminfo', 'utf8'))[1]) * 1024; } catch { m = os.freemem(); } return Math.min(m, ramRieng()); };
export const chay = (bin, a, han, giu = () => {}) => new Promise((ok, ko) => {
  const p = spawn(bin, a, { stdio: ['ignore', 'ignore', 'pipe'] }); let err = ''; try { os.setPriority(p.pid, 15); fs.writeFileSync(`/proc/${p.pid}/oom_score_adj`, '800'); } catch { /* không bắt buộc */ }
  giu(p); const t = setTimeout(() => { err = 'quá lâu'; p.kill('SIGKILL'); }, han); p.stderr.setEncoding('utf8').on('data', d => { err = (err + d).slice(-500); });
  p.on('error', e => { clearTimeout(t); ko(e); }); p.on('close', c => { clearTimeout(t); c === 0 ? ok() : ko(new Error(`${path.basename(bin)}: ${err.trim().split('\n').pop() || `mã ${c}`}`)); });
});
/** Whisper hay tự bịa mấy câu này khi trong tiếng không có lời nói */
export const biaDat = s => { const t = flat(s); return !t || /dang ky kenh|subscribe|theo doi va hen gap lai|la la school|ghien mi go|cam on cac ban da (theo doi|xem|lang nghe)|hen gap lai cac ban/.test(t); };

export class May {
  /** mau: thư mục chứa mô hình đọc ảnh. whisper: thư mục Whisper có sẵn của bot. */
  constructor({ mau, whisper = '', ffmpeg = 'ffmpeg', log = console.log, nghi = 90_000, moTho }) { Object.assign(this, { mau, whisper, ffmpeg, log, nghi }); this.moTho = moTho || (() => fork(THO, [mau], { execArgv: ['--no-warnings', '--expose-gc'], env: { ...process.env, MALLOC_ARENA_MAX: '2' }, stdio: ['ignore', 'ignore', 'inherit', 'ipc'], serialization: 'advanced' })); this.cho = []; this.choT = []; this.so = 0; }
  get coAnh() { try { return ['PP-OCRv6_det_small.onnx', 'PP-OCRv6_rec_small.onnx', 'dict.txt', 'vie.traineddata.gz', 'eng.traineddata.gz'].every(f => fs.existsSync(path.join(this.mau, f))); } catch { return false; } }
  get coTieng() { return !!this.tep1('bin/whisper-cli') && !!this.moHinh(); }
  tep1(f) { const p = this.whisper && path.join(this.whisper, f); return p && fs.existsSync(p) ? p : ''; }
  moHinh() { try { const f = fs.readdirSync(this.whisper).find(f => /^ggml-(large|medium|small|base).*\.bin$/.test(f)); return f ? path.join(this.whisper, f) : ''; } catch { return ''; } }

  /* ---- ảnh ---- */
  /** gap: người dùng đang đợi thì chen lên trước việc nền. Trả { w, h, dong: [{ x, y, w, h, g, s, n }] } */
  doc(f, gap = false) { return new Promise((ok, ko) => { const v = { id: ++this.so, f, ok, ko, gap }; const i = gap ? this.cho.findIndex(x => !x.gap) : -1; i < 0 ? this.cho.push(v) : this.cho.splice(i, 0, v); this.toi(); }); }
  toi() {
    if (this.dang || this.tat || !this.cho.length) return; if (this.nang) this.dongTho(); const v = this.dang = this.cho.shift(); clearTimeout(this.hen);
    const xong = (loi, kq) => { if (this.dang !== v) return; clearTimeout(v.t); this.dang = null; loi ? v.ko(loi) : v.ok(kq); this.hen = setTimeout(() => this.dongTho(), this.nghi); this.hen.unref?.(); this.toi(); };
    if (!this.tho) {
      if (ram() < (v.gap ? 500 : 900) * MB) return xong(LOI(503, 'Máy chủ đang bận, đợi một phút rồi thử lại.'));
      try { const p = this.tho = this.moTho(); p.on('message', m => { if (this.tho === p && m.ram > 750 * MB) this.nang = true; if (this.dang?.id === m.id) this.xong(m.loi && new Error(m.loi), m.kq); }); p.on('error', e => this.hong(p, e)); p.on('exit', c => this.hong(p, new Error(`máy đọc ảnh dừng, mã ${c}`))); } catch (e) { return xong(e); }
    }
    this.xong = xong; v.t = setTimeout(() => { this.log('[ảnh] đọc quá lâu, mở lại máy đọc'); this.tho?.kill('SIGKILL'); }, 90_000); this.tho.send({ id: v.id, f: v.f }, e => e && this.hong(this.tho, e));
  }
  hong(p, e) { if (this.tho !== p) return; this.tho = null; if (this.dang) this.xong(e); }
  /** Tắt máy đọc ảnh, ảnh sau tự mở lại. Đọc nhiều ảnh thì nó giữ RAM ngày càng nhiều nên quá 750 MB là mở cái mới. */
  dongTho() { const p = this.tho; this.tho = null; this.nang = false; if (p) try { p.kill('SIGTERM'); } catch { /* đã tắt */ } }

  /* ---- tiếng ---- */
  /** Lần lượt từng tin. Trả chữ, rỗng nếu không nghe ra lời nói. gap: người dùng đang đợi thì chen lên trước, việc nền đang nghe dở cũng dừng lại nhường máy. */
  nghe(f, tam, gap = true) { return new Promise((ok, ko) => { const v = { f, tam, gap, ok, ko }, i = gap ? this.choT.findIndex(x => !x.gap) : -1; i < 0 ? this.choT.push(v) : this.choT.splice(i, 0, v); const d = this.dangT; if (gap && d && !d.gap) { d.bo = true; d.p?.kill('SIGKILL'); } this.toiT(); }); }
  /** Nghe một tệp wav 16 kHz một kênh, trả từng câu kèm lúc nói: [{ a, b, s }], a và b tính bằng phần nghìn giây. Luôn nhường người dùng đang đợi. */
  cau(f, tam) { return new Promise((ok, ko) => { this.choT.push({ f, tam, gap: false, cau: true, ok, ko }); this.toiT(); }); }
  ffm(a, han) { return chay(this.ffmpeg, ['-y', '-loglevel', 'error', ...a], han); }
  async toiT() {
    if (this.dangT || !this.choT.length) return; const v = this.dangT = this.choT.shift();
    try { v.ok(await this.nghe1(v)); } catch (e) { v.ko(v.bo ? LOI(503, 'Đang nhường máy cho việc khác') : e); } finally { this.dangT = null; this.toiT(); }
  }
  async nghe1(v) {
    const { f, tam } = v, giu = p => { v.p = p; if (v.bo) p.kill('SIGKILL'); };
    if (this.tat) throw new Error('đang tắt'); if (ram() < 1100 * MB) throw LOI(503, 'Máy chủ đang bận, đợi một phút rồi thử lại.');
    if (!this.dang) this.dongTho(); // hai máy cùng mở thì chật RAM
    fs.mkdirSync(tam, { recursive: true, mode: 0o700 }); const b = path.join(tam, `t${process.pid}-${++this.so}`);
    try {
      if (v.cau) return await this.nghe2(v, b, giu); await chay(this.ffmpeg, ['-y', '-loglevel', 'error', '-i', f, '-ar', '16000', '-ac', '1', '-c:a', 'pcm_s16le', `${b}.wav`], 120_000, giu);
      // Tin dưới 20 giây thì chỉ cho máy nghe đúng khúc có tiếng thay vì cả khung 30 giây, nhanh gần gấp đôi
      const giay = fs.statSync(`${b}.wav`).size / 32000, khung = giay < 20 ? ['-ac', String(Math.max(512, Math.ceil(giay * 50) + 160))] : [], vad = this.tep1('ggml-silero-v5.1.2.bin'); await chay(this.tep1('bin/whisper-cli'), ['-m', this.moHinh(), '-f', `${b}.wav`, '-l', 'vi', '-nt', '-np', '-otxt', '-of', b, '-t', String(Math.min(4, os.availableParallelism())), ...khung, ...(vad ? ['--vad', '-vm', vad] : [])], 15 * 6e4, giu);
      const s = fs.existsSync(`${b}.txt`) ? fs.readFileSync(`${b}.txt`, 'utf8').replace(/\s+/g, ' ').trim() : ''; return biaDat(s) ? '' : s;
    } finally { for (const e of ['.wav', '.txt', '.json']) fs.rmSync(b + e, { force: true }); }
  }
  async nghe2({ f }, b, giu) {
    const vad = this.tep1('ggml-silero-v5.1.2.bin'); await chay(this.tep1('bin/whisper-cli'), ['-m', this.moHinh(), '-f', f, '-l', 'vi', '-np', '-oj', '-of', b, '-t', String(Math.min(4, os.availableParallelism())), ...(vad ? ['--vad', '-vm', vad] : [])], 30 * 6e4, giu);
    const o = JSON.parse(fs.readFileSync(`${b}.json`, 'utf8')); return (o.transcription || []).map(c => ({ a: Number(c.offsets?.from) || 0, b: Number(c.offsets?.to) || 0, s: String(c.text || '') }));
  }
  /** Ghi âm từ trình duyệt thành m4a, là loại Zalo nhận làm tin thoại */
  async m4a(f, ra) { await chay(this.ffmpeg, ['-y', '-loglevel', 'error', '-i', f, '-c:a', 'aac', '-b:a', '64k', '-ar', '44100', '-vn', ra], 120_000); return ra; }
  /** Đổi ghi âm sang dạng tin thoại của Telegram */
  async ogg(f, ra) { await chay(this.ffmpeg, ['-y', '-loglevel', 'error', '-i', f, '-c:a', 'libopus', '-b:a', '32k', '-ar', '48000', '-ac', '1', '-vn', '-f', 'ogg', ra], 120_000); return ra; }
  dong() { this.tat = true; clearTimeout(this.hen); for (const v of [...this.cho.splice(0), ...this.choT.splice(0)]) v.ko(LOI(503, 'đang tắt')); this.dangT?.p?.kill('SIGKILL'); this.dongTho(); }
}
