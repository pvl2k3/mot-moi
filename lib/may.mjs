// Việc nặng chạy ngay trên máy chủ: đọc chữ trong ảnh, chuyển tin thoại thành chữ. Không gửi gì ra ngoài, không tốn lượt trợ lý.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fork, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { flat } from './norm.mjs';
import { HZ, TEP_NGHE } from './nghe-tieng.mjs';

const MB = 1048576, O = path.dirname(fileURLToPath(import.meta.url)), THO = path.join(O, 'tho-doc.mjs'), THO_NGHE = path.join(O, 'tho-nghe.mjs');
const LOI = (st, m) => Object.assign(new Error(m), { st });
/** Phần bộ nhớ riêng của app (MemoryMax trong tệp dịch vụ) còn trống bao nhiêu; phần nhớ đệm tệp thì hệ thống trả lại ngay nên không tính. Không có giới hạn thì trả Infinity. */
export const ramRieng = (goc = '/sys/fs/cgroup', cua = '/proc/self/cgroup') => { try { const d = path.join(goc, /^0::(.+)$/m.exec(fs.readFileSync(cua, 'utf8'))[1]), so = f => Number(fs.readFileSync(path.join(d, f), 'utf8')), max = so('memory.max'); if (!(max > 0)) return Infinity; const s = fs.readFileSync(path.join(d, 'memory.stat'), 'utf8'), k = t => Number(new RegExp(`^${t} (\\d+)`, 'm').exec(s)?.[1]) || 0; return max - so('memory.current') + k('inactive_file') + k('active_file'); } catch { return Infinity; } };
/** RAM còn dùng được, tính cả phần hệ thống trả lại ngay khi cần. Máy còn trống mà phần của app đã đầy thì app vẫn bị đẩy ra đĩa và đứng vài giây, nên lấy số nhỏ hơn. */
const ram = () => { let m; try { m = Number(/MemAvailable:\s+(\d+)/.exec(fs.readFileSync('/proc/meminfo', 'utf8'))[1]) * 1024; } catch { m = os.freemem(); } return Math.min(m, ramRieng()); };
export const chay = (bin, a, han, giu = () => {}) => new Promise((ok, ko) => {
  const p = spawn(bin, a, { stdio: ['ignore', 'ignore', 'pipe'] }); let err = ''; try { os.setPriority(p.pid, 15); fs.writeFileSync(`/proc/${p.pid}/oom_score_adj`, '800'); } catch { /* không bắt buộc */ }
  giu(p); const t = setTimeout(() => { err = 'quá lâu'; p.kill('SIGKILL'); }, han); p.stderr.setEncoding('utf8').on('data', d => { err = (err + d).slice(-500); });
  p.on('error', e => { clearTimeout(t); ko(e); }); p.on('close', c => { clearTimeout(t); c === 0 ? ok() : ko(Object.assign(new Error(`${path.basename(bin)}: ${err.trim().split('\n').pop() || `mã ${c}`}`), { ma: c })); });
});
/** Whisper hay tự bịa mấy câu này khi trong tiếng không có lời nói */
export const biaDat = s => { const t = flat(s); return !t || /dang ky kenh|subscribe|theo doi va hen gap lai|la la school|ghien mi go|cam on cac ban da (theo doi|xem|lang nghe)|hen gap lai cac ban/.test(t); };

/** Tệp wav 16 bit có chỗ nào to như tiếng nói không, chỉ để biết có đáng nghe lại không */
const to = f => { const b = fs.readFileSync(f); let n = 0; for (let i = 44; i + 1 < b.length; i += 2) if (Math.abs(b.readInt16LE(i)) > 1600 && ++n > 800) return true; return false; };

/** Máy có chương trình này không: có đường dẫn thì xem tệp, tên trơn thì tìm trong PATH */
const coLenh = ten => (/[\\/]/.test(ten) ? [''] : (process.env.PATH || '/usr/local/bin:/usr/bin:/bin').split(path.delimiter)).some(d => ['', '.exe'].some(e => { try { return fs.statSync(path.join(d, ten + e)).isFile(); } catch { return false; } }));
/** Tắt một tiến trình con rồi đợi nó trả RAM, đợi quá 3 giây thì thôi */
const tatMay = (p, th) => new Promise(ok => { if (!p || p.exitCode != null || p.signalCode != null) return ok(); const t = setTimeout(ok, 3000); p.once('exit', () => { clearTimeout(t); ok(); }); try { p.kill(th); } catch { clearTimeout(t); ok(); } });

export class May {
  /** mau: thư mục chứa mô hình đọc ảnh, mô hình nghe tiếng Việt nằm trong mau/nghe. whisper: thư mục Whisper có sẵn của bot, chỉ dùng khi thiếu mô hình kia hoặc nó hỏng. */
  constructor({ mau, whisper = '', ffmpeg = 'ffmpeg', log = console.log, nghi = 90_000, moTho, moNghe }) { Object.assign(this, { mau, whisper, ffmpeg, log, nghi }); this.moTho = moTho || (() => fork(THO, [mau], { execArgv: ['--no-warnings', '--expose-gc'], env: { ...process.env, MALLOC_ARENA_MAX: '2' }, stdio: ['ignore', 'ignore', 'inherit', 'ipc'], serialization: 'advanced' })); this.moNghe = moNghe || (() => fork(THO_NGHE, [path.join(mau, 'nghe')], { execArgv: ['--no-warnings'], env: { ...process.env, MALLOC_ARENA_MAX: '2' }, stdio: ['ignore', 'ignore', 'inherit', 'ipc'] })); this.cho = []; this.choT = []; this.so = 0; this.lanHong = 0; this.nghiToi = 0; }
  get coAnh() { try { return ['PP-OCRv6_det_small.onnx', 'PP-OCRv6_rec_small.onnx', 'dict.txt', 'vie.traineddata.gz', 'eng.traineddata.gz'].every(f => fs.existsSync(path.join(this.mau, f))); } catch { return false; } }
  get coTieng() { return this.coFfmpeg && (this.coMau || this.coWhisper); }
  /** Tiếng nào cũng phải qua ffmpeg trước. Thấy rồi thì nhớ, chưa thấy thì mỗi phút tìm lại. */
  get coFfmpeg() { if (this.ffOk || this.ffXem > Date.now() - 6e4) return !!this.ffOk; this.ffXem = Date.now(); return this.ffOk = coLenh(this.ffmpeg); }
  get coMau() { try { return TEP_NGHE.every(f => fs.existsSync(path.join(this.mau, 'nghe', f))); } catch { return false; } }
  /** Máy nghe tiếng Việt dùng được: vài giây một tin. Không có thì còn Whisper, chừng một phút một tin. Nó hỏng thì cho nghỉ 10 phút, hỏng tiếp thì nghỉ lâu dần, để tin nào cũng khỏi phải đợi nó hỏng xong. */
  get coNghe() { return this.coMau && Date.now() >= this.nghiToi; }
  /** Việc nền có nên đợi không: máy nghe đang nghỉ mà không có Whisper thay */
  get nghiTieng() { return this.coMau && !this.coNghe && !this.coWhisper; }
  get coWhisper() { return !!this.tep1('bin/whisper-cli') && !!this.moHinh(); }
  tep1(f) { const p = this.whisper && path.join(this.whisper, f); return p && fs.existsSync(p) ? p : ''; }
  moHinh() { try { const f = fs.readdirSync(this.whisper).find(f => /^ggml-(large|medium|small|base).*\.bin$/.test(f)); return f ? path.join(this.whisper, f) : ''; } catch { return ''; } }

  /* ---- ảnh ---- */
  /** gap: người dùng đang đợi thì chen lên trước việc nền. Trả { w, h, dong: [{ x, y, w, h, g, s, n }] } */
  doc(f, gap = false) { return new Promise((ok, ko) => { const v = { id: ++this.so, f, ok, ko, gap }; const i = gap ? this.cho.findIndex(x => !x.gap) : -1; i < 0 ? this.cho.push(v) : this.cho.splice(i, 0, v); this.toi(); }); }
  toi() {
    if (this.dang || this.tat || this.doiCho || !this.cho.length) return; if (this.nang) this.dongTho(); const v = this.dang = this.cho.shift(); clearTimeout(this.hen);
    const xong = (loi, kq) => { if (this.dang !== v) return; clearTimeout(v.t); this.dang = null; loi ? v.ko(loi) : v.ok(kq); this.hen = setTimeout(() => this.dongTho(), this.nghi); this.hen.unref?.(); this.toi(); };
    if (!this.tho) {
      const thieu = ram() < (v.gap ? 500 : 900) * MB; if (thieu && this.thoN && !this.dangT) { this.dang = null; this.cho.unshift(v); this.doiCho = true; this.dongNghe().then(() => { this.doiCho = false; this.toi(); }); return; } // máy nghe đang rảnh thì tắt nó lấy chỗ
      if (thieu) return xong(LOI(503, 'Máy chủ đang bận, đợi một phút rồi thử lại.'));
      try { const p = this.tho = this.moTho(); p.on('message', m => { if (this.tho === p && m.ram > 750 * MB) this.nang = true; if (this.dang?.id === m.id) this.xong(m.loi && new Error(m.loi), m.kq); }); p.on('error', e => this.hong(p, e)); p.on('exit', c => this.hong(p, new Error(`máy đọc ảnh dừng, mã ${c}`))); } catch (e) { return xong(e); }
    }
    this.xong = xong; v.t = setTimeout(() => { this.log('[ảnh] đọc quá lâu, mở lại máy đọc'); this.tho?.kill('SIGKILL'); }, 90_000); this.tho.send({ id: v.id, f: v.f }, e => e && this.hong(this.tho, e));
  }
  hong(p, e) { if (this.tho !== p) return; this.tho = null; if (this.dang) this.xong(e); }
  /** Tắt máy đọc ảnh, ảnh sau tự mở lại. Đọc nhiều ảnh thì nó giữ RAM ngày càng nhiều nên quá 750 MB là mở cái mới. */
  dongTho() { const p = this.tho; this.tho = null; this.nang = false; return tatMay(p, 'SIGTERM'); }

  /* ---- tiếng ---- */
  /** Lần lượt từng tin. Trả chữ, rỗng nếu không nghe ra lời nói. gap: người dùng đang đợi thì chen lên trước, việc nền đang nghe dở thì nhường máy.
   *  ct.chamToi: dùng Whisper thì chỉ nhận tin tới bấy nhiêu giây. Nghe xong ct.moi là do máy nghe tiếng Việt nghe, ct.hongMoi là máy đó hỏng ở tin này. */
  nghe(f, tam, gap = true, ct = {}) { return new Promise((ok, ko) => { const v = { f, tam, gap, ct, ok, ko }, i = gap ? this.choT.findIndex(x => !x.gap) : -1; i < 0 ? this.choT.push(v) : this.choT.splice(i, 0, v); const d = this.dangT; if (gap && d && !d.gap && !d.khuc) { d.bo = true; d.p?.kill('SIGKILL'); } this.toiT(); }); }
  /** Nghe một tệp wav 16 kHz một kênh, trả từng câu kèm lúc nói: [{ a, b, s }], a và b tính bằng phần nghìn giây. Luôn nhường người dùng đang đợi. */
  cau(f, tam) { return new Promise((ok, ko) => { this.choT.push({ f, tam, gap: false, cau: true, ct: {}, ok, ko }); this.toiT(); }); }
  ffm(a, han) { return chay(this.ffmpeg, ['-y', '-loglevel', 'error', ...a], han); }
  async toiT() { if (this.dangT || !this.choT.length) return; const v = this.dangT = this.choT.shift(); await this.lam(v); this.dangT = null; this.toiT(); }
  async lam(v) { try { v.ok(await this.nghe1(v)); } catch (e) { v.ko(this.tat ? LOI(503, 'đang tắt') : v.bo ? LOI(503, 'Đang nhường máy cho việc khác') : e); } }
  /** Bản dài nghe từng khúc; giữa hai khúc mà có người đang đợi tin khác thì nghe cho họ trước rồi nghe tiếp, phần đã nghe không mất */
  async nhuong() { for (let i; !this.tat && (i = this.choT.findIndex(x => x.gap)) >= 0;) await this.lam(this.choT.splice(i, 1)[0]); }
  async nghe1(v) {
    const giu = p => { v.p = this.pT = p; if (v.bo) p.kill('SIGKILL'); }; if (this.tat) throw new Error('đang tắt'); fs.mkdirSync(v.tam, { recursive: true, mode: 0o700 }); const b = path.join(v.tam, `t${process.pid}-${++this.so}`);
    try {
      if (this.coMau && (this.coNghe || !this.coWhisper)) try { const kq = await this.nhanh(v, b, giu); this.lanHong = this.nghiToi = 0; v.ct.moi = true; return kq; } catch (e) {
        if (v.bo || e.st || e.hong || e.tam || this.tat) throw e; v.ct.hongMoi = true; this.nghiToi = Date.now() + Math.min(36e5 * 6, 6e5 * 2 ** this.lanHong++); this.log(`[tiếng] máy nghe tiếng Việt hỏng${this.coWhisper ? ', dùng Whisper' : ''}: ${e.message}`); if (!this.coWhisper) throw e;
      }
      return await this.cham(v, b, giu);
    } finally { for (const e of ['.pcm', '.wav', '.txt', '.json']) try { fs.rmSync(b + e, { force: true, maxRetries: 3, retryDelay: 50 }); } catch { /* Windows còn giữ tệp, dọn sau */ } }
  }
  /** Đổi tệp tiếng sang dạng máy nghe đọc được. Lỗi có e.hong là tệp hỏng, máy nào cũng chịu; e.tam là máy chủ trục trặc hay ffmpeg bị tắt ngang (mã 255), lúc khác thử lại được. */
  async giaiMa(v, ra, giu) { try { await chay(this.ffmpeg, ['-y', '-loglevel', 'error', '-i', v.f, '-ar', String(HZ), '-ac', '1', '-c:a', 'pcm_s16le', ...ra], 120_000, giu); } catch (e) { e[e.ma > 0 && ![126, 127, 255].includes(e.ma) && !/no space|quota|allocate|no such file|temporarily|too many open|permission|not permitted|input\/output|read-only|shared librar|symbol lookup/i.test(e.message) ? 'hong' : 'tam'] = true; throw e; } if (v.bo || this.tat) throw new Error('bỏ dở'); }
  /** Máy nghe tiếng Việt, chạy trong tiến trình riêng và để mở một lúc cho tin sau. Nó sập giữa chừng thì mở lại, nghe lại đúng khúc đó một lần. */
  async nhanh(v, b, giu) {
    try {
      clearTimeout(this.henN); await this.giaiMa(v, ['-f', 's16le', `${b}.pcm`], giu); v.khuc = true; v.p = null; const C = []; let tu = 0, het = false, thu = 0;
      while (!het) {
        if (tu) await this.nhuong(); if (this.tat) throw new Error('bỏ dở');
        try { const k = await this.hoiNghe(`${b}.pcm`, tu); C.push(...k.cau); tu = k.toi; het = k.het; thu = 0; } catch (e) { if (thu++ || e.st || e.lau || e.tam || this.tat) throw e; }
      }
      return v.cau ? C : C.map(c => c.s).join(' ');
    } finally { clearTimeout(this.henN); if (this.thoN) { this.henN = setTimeout(() => this.dongNghe(), this.nghi); this.henN.unref?.(); } }
  }
  async hoiNghe(f, tu) {
    clearTimeout(this.henN); await this.dangDong; const mo = !this.thoN;
    if (mo) { // hai máy cùng mở thì chật RAM, máy đọc ảnh đang rảnh thì tắt trước
      for (let i = 0; ; i++) { if (!this.dang) await this.dongTho(); if (!tu || i >= 30 || this.tat || ram() >= 700 * MB) break; await new Promise(s => setTimeout(s, this.nhipRam)); } // đang nghe dở một bản dài thì đợi có chỗ, tối đa một phút, đừng bỏ phần đã nghe
      if (this.tat) throw new Error('bỏ dở'); if (ram() < 700 * MB) throw LOI(503, 'Máy chủ đang bận, đợi một phút rồi thử lại.');
      const m = this.thoN = this.moNghe(); m.on('error', () => {}); m.on('exit', () => { if (this.thoN === m) this.thoN = null; });
    }
    const id = ++this.so, p = this.thoN;
    return new Promise((ok, ko) => {
      const xong = (loi, m) => { clearTimeout(t); p.off('message', tra); p.off('error', hong); p.off('exit', thoat); if (loi ? !loi.tam : m.ram > 620 * MB) this.dongNghe(); loi ? ko(loi) : ok(m.kq); }; // nghe lâu thì nó giữ RAM ngày càng nhiều, khúc sau mở cái mới
      const tra = m => { if (m.id === id) xong(m.loi && Object.assign(new Error(m.loi), m.tep && { tam: true }), m); }, hong = e => xong(e), thoat = c => xong(new Error(`máy nghe dừng, mã ${c}`)), t = setTimeout(() => xong(Object.assign(new Error('nghe quá lâu'), { lau: true })), this.hanKhuc + (mo ? 45_000 : 0));
      p.on('message', tra); p.on('error', hong); p.on('exit', thoat); p.send({ id, f, tu }, e => e && xong(e));
    });
  }
  hanKhuc = 45_000; nhipRam = 2000;
  dongNghe() { const p = this.thoN; this.thoN = null; clearTimeout(this.henN); return p ? this.dangDong = tatMay(p, 'SIGKILL') : this.dangDong; }
  /** Whisper, cho máy chủ chưa có mô hình trên. Bộ lọc tiếng của nó hay bỏ nhầm cả tin, nên nó nói không có lời mà tiếng vẫn to thì nghe lại không qua bộ lọc. */
  async cham(v, b, giu) {
    if (!v.gap) await this.nhuong(); v.khuc = false; await Promise.all([!this.dang && this.dongTho(), this.dongNghe()]); if (v.bo || this.tat) throw new Error('bỏ dở'); if (ram() < 1100 * MB) throw LOI(503, 'Máy chủ đang bận, đợi một phút rồi thử lại.');
    if (v.cau) return this.nghe2(v, b, giu); await this.giaiMa(v, [`${b}.wav`], giu);
    // Tin dưới 20 giây thì chỉ cho máy nghe đúng khúc có tiếng thay vì cả khung 30 giây, nhanh gần gấp đôi. Nghe lại thì cho đủ khung, đỡ lặp câu.
    const giay = fs.statSync(`${b}.wav`).size / (HZ * 2), khung = giay < 20 ? ['-ac', String(Math.max(512, Math.ceil(giay * 50) + 160))] : []; if (giay > v.ct.chamToi) throw Object.assign(this.coMau ? LOI(503, 'Máy nghe đang trục trặc, tin dài thì đợi ít phút rồi thử lại.') : LOI(400, `Tin thoại dài quá ${Math.round(v.ct.chamToi / 60)} phút, máy chủ không chuyển được`), { dai: true });
    const vad = this.tep1('ggml-silero-v5.1.2.bin'), nghe = async loc => { fs.rmSync(`${b}.txt`, { force: true }); await chay(this.tep1('bin/whisper-cli'), ['-m', this.moHinh(), '-f', `${b}.wav`, '-l', 'vi', '-nt', '-np', '-otxt', '-of', b, '-t', String(Math.min(4, os.availableParallelism())), ...(loc || !vad ? khung : []), ...(loc ? ['--vad', '-vm', vad] : [])], 15 * 6e4, giu); const s = fs.existsSync(`${b}.txt`) ? fs.readFileSync(`${b}.txt`, 'utf8').replace(/\s+/g, ' ').trim() : ''; return biaDat(s) ? '' : s; };
    return await nghe(!!vad) || (vad && to(`${b}.wav`) ? nghe(false) : '');
  }
  async nghe2({ f }, b, giu) {
    const vad = this.tep1('ggml-silero-v5.1.2.bin'); await chay(this.tep1('bin/whisper-cli'), ['-m', this.moHinh(), '-f', f, '-l', 'vi', '-np', '-oj', '-of', b, '-t', String(Math.min(4, os.availableParallelism())), ...(vad ? ['--vad', '-vm', vad] : [])], 30 * 6e4, giu);
    const o = JSON.parse(fs.readFileSync(`${b}.json`, 'utf8')); return (o.transcription || []).map(c => ({ a: Number(c.offsets?.from) || 0, b: Number(c.offsets?.to) || 0, s: String(c.text || '') }));
  }
  /** Ghi âm từ trình duyệt thành m4a, là loại Zalo nhận làm tin thoại */
  async m4a(f, ra) { await chay(this.ffmpeg, ['-y', '-loglevel', 'error', '-i', f, '-c:a', 'aac', '-b:a', '64k', '-ar', '44100', '-vn', ra], 120_000); return ra; }
  /** Đổi ghi âm sang dạng tin thoại của Telegram */
  async ogg(f, ra) { await chay(this.ffmpeg, ['-y', '-loglevel', 'error', '-i', f, '-c:a', 'libopus', '-b:a', '32k', '-ar', '48000', '-ac', '1', '-vn', '-f', 'ogg', ra], 120_000); return ra; }
  dong() { this.tat = true; clearTimeout(this.hen); for (const v of [...this.cho.splice(0), ...this.choT.splice(0)]) v.ko(LOI(503, 'đang tắt')); for (const p of new Set([this.dangT?.p, this.pT])) p?.kill('SIGKILL'); if (this.dang) this.xong(LOI(503, 'đang tắt')); clearTimeout(this.hen); this.dongTho(); this.dongNghe(); }
}
