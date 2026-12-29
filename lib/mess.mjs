// Nối tài khoản Messenger cá nhân. Phần nói chuyện với Facebook là một chương trình chạy riêng (thư mục mess/, viết bằng Go trên mautrix-meta),
// app chỉ trao đổi với nó qua ống lệnh, mỗi dòng một JSON. Chủ tài khoản tự đăng nhập. App chỉ làm điều người dùng bấm.
// Meta không cho phần mềm ngoài truy cập tài khoản cá nhân nên có rủi ro bị khoá; màn hình nối phải nói rõ và chờ người dùng bấm đồng ý.
import fs from 'node:fs';
import os from 'node:os';
import net from 'node:net';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { execFile, spawn } from 'node:child_process';
import { CX, dinhDang } from './norm.mjs';
import { mimeOf } from './bot.mjs';
import { MUC, chia } from '../public/tach.js';
import { KIN_AI, META_AI, trongLink, vuongIm } from '../public/goims.js';

const LOI = m => { throw new Error(m); }, PHUT = 6e4, NGU = ms => new Promise(r => setTimeout(r, ms));
const CHUA = 'Việc này app chưa làm được với Messenger, mở Messenger để làm.', DUT = 'Messenger đang mất nối, app tự nối lại.', THIEU = 'Máy chủ chưa cài phần nối Messenger.';
const KHONGRO = 'Không rõ tin đã đi chưa. Kiểm tra trong Messenger trước khi gửi lại.';
export const TEP_MESS = 25e6; // Messenger nhận tối đa 25 MB một tệp
const sach = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== ''));
/** Mỗi lệnh có hạn riêng ở bên kia; ở đây đợi lâu hơn một chút rồi mới coi như chương trình đã treo */
const HAN = { mo: 60e3, vao: 135e3, buoc: 135e3, lichsu: 135e3, thoat: 75e3, gui: 195e3, thuhoi: 75e3, camxuc: 75e3, cuhon: 105e3, taive: 615e3, nguoi: 55e3, morieng: 75e3, khoe: 60e3 };

/* ---------- đọc dữ liệu đăng nhập dán vào ---------- */
const TEN_CK = ['datr', 'c_user', 'sb', 'xs'], CK_DUNG = /^[\w%.:~|+=/-]{1,600}$/;
/** Nhận mọi kiểu chép thường gặp: "Copy as cURL" của trình duyệt, dòng Cookie, JSON của tiện ích, tệp Netscape, bảng trong DevTools. Chỉ giữ 4 mục Facebook cần, mọi thứ khác bỏ ngay. */
export function docCookie(v) {
  const ra = {}, dat = (k, x) => { k = String(k); if (TEN_CK.includes(k) && typeof x === 'string' && CK_DUNG.test(x) && !ra[k]) ra[k] = x; };
  const di = (o, sau = 0) => { if (!o || typeof o !== 'object' || sau > 6) return; if (!Array.isArray(o) && typeof o.name === 'string' && typeof o.value === 'string') dat(o.name, o.value); for (const [k, x] of Object.entries(o)) typeof x === 'object' ? di(x, sau + 1) : dat(k, x); };
  if (v && typeof v === 'object') di(v); else {
    let s = String(v || '').slice(0, DAI); try { di(JSON.parse(s)); } catch { /* không phải JSON */ }
    if (/\^"/.test(s)) s = s.replace(/\^(.)/g, '$1'); // cURL chép cho cửa sổ lệnh Windows
    for (const k of TEN_CK) { const m = new RegExp(`(?:^|[\\s;'"\`(,{])${k}(?:=|["']?\\s*[:,]\\s*["']|\\t)([^;\\s'"\`,)]+)`, 'm').exec(s); if (m) dat(k, m[1]); }
  }
  return ra;
}
/** Trình duyệt nào vừa đăng nhập thì chương trình nối khai đúng trình duyệt đó, để Facebook không thấy cùng một phiên mà lúc máy này lúc máy khác.
    Chỉ có trong kiểu chép cURL và PowerShell. Thiếu mục chính, hoặc là trình duyệt khác (Opera, Cốc Cốc tự khai tên riêng) thì trả về null; chương trình nối xét lại lần nữa. */
const DAI = 2e6; // đoạn dán dài nhất, đủ cho Copy all as cURL
const TEN_MAY = { ua: 'user-agent', ch: 'sec-ch-ua', day: 'sec-ch-ua-full-version-list', os: 'sec-ch-ua-platform', osban: 'sec-ch-ua-platform-version' };
export function docMay(v) {
  if (typeof v !== 'string') return null; let s = v.slice(0, DAI); if (/\^"/.test(s)) s = s.replace(/\^\r?\n/g, ' ').replace(/\^(.)/g, '$1'); const ra = {}, go = x => x.replace(/\\u00([0-7][0-9a-f])/gi, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/[\\`](["'\\`])/g, '$1').trim();
  for (const [k, ten] of Object.entries(TEN_MAY)) {
    const m = new RegExp(`-H\\s+\\$?'${ten}:((?:\\\\.|[^'\\\\])*)'`, 'i').exec(s) || new RegExp(`-H\\s+"${ten}:((?:\\\\.|[^"\\\\])*)"`, 'i').exec(s) || new RegExp(`"${ten}"\\s*=\\s*"((?:\`.|[^"\`])*)"`, 'i').exec(s) || (k === 'ua' && (/\.UserAgent\s*=\s*"([^"]*)"/i.exec(s) || /(?:^|\s)(?:-A|--user-agent)\s+["']([^"']*)["']/.exec(s))) || null;
    const x = m && go(m[1]); if (x && x.length <= 400 && /^[ -~]+$/.test(x)) ra[k] = x;
  }
  const u = /^Mozilla\/5\.0 \([ -~]{5,80}\) AppleWebKit\/537\.36 \(KHTML, like Gecko\) Chrome\/(\d{2,3})\.[\d.]{3,20} Safari\/537\.36( Edg\/[\d.]{3,20})?$/.exec(ra.ua || ''); return u && ra.ch?.includes(`"Chromium";v="${u[1]}"`) && ra.os ? ra : null;
}
/** Thiếu gì thì nói đúng cái đó */
export const thieuCookie = c => (!Object.keys(c).length ? 'Không thấy dữ liệu đăng nhập Facebook trong phần vừa dán. Chép lại đúng như hướng dẫn.' : !/^\d{3,20}$/.test(c.c_user || '') || !c.xs ? 'Phần vừa dán chưa có phiên đăng nhập. Đăng nhập xong facebook.com rồi chép lại.' : TEN_CK.some(k => !c[k]) ? `Phần vừa dán còn thiếu ${TEN_CK.filter(k => !c[k]).join(', ')}. Chép lại từ trang facebook.com.` : '');

/* ---------- nội dung tin ---------- */
const chiLink = s => /^https?:\/\/\S+$/.test(s);
/** Tin của Messenger → { kind, text, x } như tin Zalo */
export function docMess(s) {
  const t = s.tep || {}, chu = String(s.chu || ''), mo = /^https?:\/\//.test(s.mo || '') ? s.mo : '', kem = [chu, mo && !chu.includes(mo) ? mo : ''].filter(Boolean).join('\n'), ra = (kind, text, x = {}) => ({ kind, text, x: sach(x) }), bo = String(s.mid || '').split('|')[0];
  switch (s.loai) {
    case 'photo': return ra('photo', kem, { w: t.w, h: t.h, bo });
    case 'gif': return /^video\//.test(t.mime || '') ? ra('video', kem, { w: t.w, h: t.h, size: t.size || undefined, dur: t.dai, gif: 1 }) : ra('photo', kem, { w: t.w, h: t.h, bo });
    case 'video': return ra('video', kem, { w: t.w, h: t.h, size: t.size || undefined, dur: t.dai, name: t.ten });
    case 'voice': return ra('voice', chu, { dur: t.dai, size: t.size || undefined });
    case 'audio': case 'file': return ra('file', kem || t.ten || 'Tệp', { name: t.ten || (s.loai === 'audio' ? 'Âm thanh' : 'Tệp'), size: t.size || undefined });
    case 'sticker': return ra('sticker', '', { me: 1, w: t.w, h: t.h });
    case 'loc': return ra('loc', chu || 'Vị trí', { url: s.geo ? `https://www.google.com/maps?q=${s.geo.lat},${s.geo.lon}` : mo });
    case 'call': { const g = s.goi || {}; return ra('call', `${g.video ? 'Cuộc gọi video' : 'Cuộc gọi'} ${g.nho ? (s.toi ? 'đi, không ai nghe' : 'nhỡ') : s.toi ? 'đi' : 'đến'}`, { di: s.toi ? 1 : 0, nho: g.nho ? 1 : undefined }); }
    case 'note': if (/^Đã (chụp màn hình|quay màn hình|bật tin tự xoá|tắt chế độ tin tự xoá)/.test(chu)) return ra('other', `${s.toi ? 'Bạn' : s.ai || 'Người này'} ${chu[0].toLowerCase()}${chu.slice(1).replace(/\.$/, '')}`, { ht: 1 });
      return ra('other', kem || 'Tin dạng này xem trong Messenger.', { cho: s.cho ? 1 : undefined });
  }
  if (s.story) return ra('text', [`Trả lời một tin (story)${chu ? ':' : ''}`, chu, mo].filter(Boolean).join('\n'), {});
  const l = s.link; if (l?.url && /^https?:\/\//.test(l.url) && (chiLink(chu.trim()) || !chu.includes(l.url))) { const u = chiLink(chu.trim()) ? chu.trim() : l.url; return ra('link', chu || l.ten || u, { url: u, name: l.ten && l.ten !== chu ? l.ten : undefined, mota: String(l.mota || '').slice(0, 300) }); }
  return ra('text', kem);
}

/** Những thứ gọi bằng @ mà không phải người */
const GOI = { '-1': 't', '-2': 's', [META_AI]: 'ai' };

/* ---------- đường qua máy tính ---------- */
/** Có tệp mess-pc.json {cong, may} thì mọi thứ gửi tới Facebook đi ra từ máy tính đó: ssh trên máy tính mở sẵn một cổng SOCKS ở 127.0.0.1 của máy chủ (cai-dat/mess-pc).
    Hỏi thử một lời chào SOCKS. Người trả lời là ssh trên máy tính, nên máy tắt, ngủ hay mất mạng là biết ngay, dù cổng trên máy chủ còn mở. */
export const soiDuong = (cong, han = 6000) => new Promise(ok => {
  const s = net.connect({ host: '127.0.0.1', port: cong }), x = v => { clearTimeout(t); s.destroy(); ok(v); }, t = setTimeout(() => x(false), han); let b = Buffer.alloc(0);
  s.on('connect', () => s.write(Buffer.from([5, 1, 0]))); s.on('data', d => { b = Buffer.concat([b, d]); if (b.length >= 2) x(b[0] === 5 && b[1] === 0); }); s.on('error', () => x(false)); s.on('close', () => x(false));
});
const congDung = n => Number.isInteger(n) && n >= 1024 && n <= 65535;

/* ---------- chương trình chạy riêng ---------- */
const LA_THUA = /^(Skipping dependency with (unrecognized type|no reference)|Unknown dependency in sp)$/;
export class CauMess {
  /** bin: đường dẫn chương trình. nghi: các quãng đợi trước khi mở lại khi nó chết. */
  constructor({ kho, khoa, dir, bin, log = console.log, nghi = [2e3, 1e4, PHUT, 5 * PHUT], xong = 9000, pcTep = '', hanPC = 6000, choPC = 90e3 }) {
    Object.assign(this, { kho, khoa, dir, bin, log, nghi, choXong: xong, pcTep, hanPC, choPC, pcTat: 0 }); this.nick = {}; this.n = 0; this.cho = new Map(); this.p = null; this.dangMo = null; this.lan = 0; this.hangSu = []; this.xuLy = false; this.so = 0; this.doiSo = []; this.napH = null; this.nhatKy = { luc: 0, n: 0 };
  }
  get co() { try { fs.accessSync(this.bin, fs.constants.X_OK); return true; } catch { return false; } }
  /** Có cần chạy không: có tài khoản đang nối hoặc đang đăng nhập dở */
  get can() { return !this.tatHan && Object.values(this.nick).some(n => n.dung || n.dangVao); }
  /** Số của đường đang đặt: 0 là đi thẳng, -1 là phải qua máy tính mà không rõ cổng nào */
  get qua() { const pc = this.pc; return pc ? pc.cong || -1 : 0; }
  /** Đang chạy trên đường khác với đường vừa đặt. Khi đó không giao việc gì cho nó nữa, để không có gì đi nhầm từ máy chủ. */
  get lech() { return !!this.p && this.congDang !== this.qua; }
  get san() { return !!this.p && !this.dangMo && !this.yen && !this.lech; }
  /** Đang đặt đi qua máy tính nào, null là đi thẳng. Đã từng đặt thì ghi nhớ trong kho: tệp cấu hình mất hay hỏng cũng không tự quay về đi thẳng, vì đi từ máy chủ là Facebook lại đăng xuất.
      Muốn quay về đi thẳng thì ghi {"cong":0} vào tệp đó. */
  get pc() {
    if (!this.pcTep) return null; let j; try { const c = fs.statSync(this.pcTep).mtimeMs; if (this.pcNho?.c === c) return this.pcNho.v; j = JSON.parse(fs.readFileSync(this.pcTep, 'utf8').replace(/^\uFEFF/, '')); const v = j?.cong === 0 ? null : congDung(j?.cong) ? { cong: j.cong, may: String(j.may || '').replace(/[^\w .-]/g, '').slice(0, 40) || 'PC' } : undefined; if (v !== undefined) { v ? this.kho.set('mess.pc', v) : this.kho.q("DELETE FROM kv WHERE k='mess.pc'").run(); this.pcNho = { c, v }; return v; } } catch { /* không có tệp, hoặc tệp hỏng */ }
    const g = this.kho.get('mess.pc'); return g && congDung(g.cong) ? g : j !== undefined || fs.existsSync(this.pcTep) ? { cong: 0, may: 'PC' } : null;
  }
  /** Cho màn hình: true là đi thẳng, có may là đi qua máy đó */
  get tt() { if (!this.co) return undefined; const pc = this.pc; return pc ? { may: pc.may, tat: !!this.pcTat || undefined } : true; }
  loiPC(pc) { return !pc.cong ? 'Tệp mess-pc.json hỏng nên không biết phải đi qua máy nào. Chạy lại bộ cài trên máy tính.' : `Máy ${pc.may} đang tắt, ngủ, mất mạng hoặc chưa đăng nhập Windows. Messenger tự nối lại khi máy đó sẵn sàng.`; }
  /** Đường qua máy tính có thông không. Đi thẳng thì luôn thông. */
  async thong() { const pc = this.pc; if (!pc) { this.pcTat = 0; return true; } const ok = !!pc.cong && await soiDuong(pc.cong, this.hanPC); if (ok) this.pcTat = 0; else this.pcTat ||= Date.now(); return ok; }
  async canThong() { if (!await this.thong()) throw Object.assign(new Error(this.loiPC(this.pc || { may: 'PC' })), { pc: true }); }
  /** Chương trình bản 1 không biết đi qua máy tính và sẽ lẳng lặng đi thẳng, nên phải hỏi bản trước khi giao phiên */
  async banBin() { const c = fs.statSync(this.bin).mtimeMs; if (this.binNho?.c === c) return this.binNho.v; const v = await new Promise(ok => execFile(this.bin, ['-phienban'], { timeout: 15e3, env: {} }, (e, r) => ok(e ? 0 : Number(String(r).trim()) || 0))); if (v) this.binNho = { c, v }; return v; }
  /** Xem đường qua máy tính, gọi 15 giây một lần. Đứt quá choPC thì dừng chương trình cho gọn, thông lại thì mở ngay. */
  async nhipPC() {
    if (this.dangSoi || this.tatHan || !this.co || (!this.can && !this.pc)) return; this.dangSoi = true; try {
      const cu = this.pcTat, ok = await this.thong(), pc = this.pc; let mo = cu; if (this.tatHan) return;
      if (this.lech && !this.dangMo) { this.log(`[messenger] đổi đường nối: ${pc ? `qua máy ${pc.may}` : 'đi thẳng từ máy chủ'}`); await this.dung(); mo = 1; }
      if (ok) { if (cu) { this.log('[messenger] máy tính có mạng trở lại'); this.bao(); } if (!this.p && !this.dangMo && this.can && (mo || (pc && !this.dangHen))) this.moSau(0); return; }
      if (!cu) this.log(`[messenger] không thấy máy ${pc.may}`); if (this.p && !this.dangMo && Date.now() - this.pcTat >= this.choPC) { this.log(`[messenger] máy ${pc.may} mất nối đã lâu, tạm dừng Messenger`); await this.dung(); }
      if (!this.p && !this.dangMo && !this.tatHan) this.baoPC(this.pc || pc);
    } catch (e) { this.log(`[messenger] xem đường qua máy tính: ${e.message}`); } finally { this.dangSoi = false; }
  }
  baoPC(pc) { const loi = this.loiPC(pc); for (const n of Object.values(this.nick)) if (n.dung && !n.mat && n.goc0.loi !== loi) n.nhanTT({ st: 'dut', loi }); }
  bao() { for (const n of Object.values(this.nick)) n.bao(); }
  /** Tài khoản Facebook uid có vào ô acc được không. acc trống là sẽ mở ô mới. */
  kiem(uid, acc) {
    const { kho } = this, n = this.nick[acc]; if (n?.dangVao) LOI('Đang đăng nhập dở, đợi một chút.'); if (n?.dung && n.goc0.st === 'ok') LOI('Tài khoản này đang nối rồi.');
    if (kho.accs().some(a => a.kind === 'mess' && a.id !== acc && a.src && kho.get(`${a.id}.uid`) === uid)) LOI('Tài khoản Facebook này đang nối trong app rồi.');
    if (n?.uid && n.uid !== uid && kho.q('SELECT 1 FROM conv WHERE acc=? LIMIT 1').get(acc)) LOI('Ô này đang giữ tin của một tài khoản Messenger khác. Hãy thêm một ô mới cho tài khoản này.');
  }
  /** Khoá mở kho riêng của chương trình (phiên Facebook, khoá mã hoá). Nằm trong kv dưới dạng đã khoá bằng khoa.bin và không bao giờ vào bản chép lên Telegram. */
  khoaKho() {
    const g = this.kho.get('mess.khoa'); if (g) try { const k = this.khoa.mo(g); if (/^[0-9a-f]{64}$/.test(k)) return k; } catch { /* khoa.bin đã đổi, kho cũ không mở được nữa */ }
    fs.rmSync(this.dir, { recursive: true, force: true }); const k = randomBytes(32).toString('hex'); this.kho.set('mess.khoa', this.khoa.goi(k)); return k;
  }
  /** Xong thì chương trình đang chạy trên đúng đường đang đặt. Đường vừa đổi, hay đang dừng dở, thì dừng hẳn rồi mở lại. */
  async mo() { do { if (this.tatHan) LOI('App đang tắt'); if (this.p && !this.dangMo && !this.yen && !this.lech) return; await (this.dangMo ??= (async () => { if (this.p) await this.dung(); await this._mo(); })().finally(() => { this.dangMo = null; })); } while (this.lech); }
  async _mo() {
    clearTimeout(this.hen); this.dangHen = false; if (!this.co) LOI(THIEU); const pc = this.pc; if (pc) { if (await this.banBin() < 2) LOI('Phần nối Messenger trên máy chủ là bản cũ, chưa đi qua máy tính được. Cần cài lại.'); await this.canThong(); if (this.tatHan) LOI('App đang tắt'); } this.congDang = pc ? pc.cong : 0; // pc đọc một lần ở đầu, đổi giữa chừng thì mo() thấy lech và mở lại
    const khoa = this.khoaKho(); fs.mkdirSync(this.dir, { recursive: true, mode: 0o700 });
    const env = Object.fromEntries(['PATH', 'HOME', 'LANG', 'TZ', ...(pc ? [] : ['HTTPS_PROXY', 'https_proxy', 'NO_PROXY', 'no_proxy']), 'SSL_CERT_FILE', 'SSL_CERT_DIR', 'MM_MESS_LOG'].filter(k => process.env[k]).map(k => [k, process.env[k]]));
    const p = this.p = spawn(this.bin, [], { cwd: this.dir, env, stdio: ['pipe', 'pipe', 'pipe'] }); this.luc = Date.now(); this.hangSu = []; this.so = 0; this.daBao = new Set();
    const het = new Promise(ok => { let r = false; const x = l => { if (!r) { r = true; ok(l); } }; p.on('error', e => x(e.message)); p.on('exit', (m, t) => x(t || `mã ${m}`)); }); p.het = het; het.then(l => this.daThoat(p, l)); p.stdin.on('error', () => {});
    if (p.pid) { try { os.setPriority(p.pid, 10); } catch { /* không được thì thôi */ } try { fs.writeFileSync(`/proc/${p.pid}/oom_score_adj`, '700'); } catch { /* máy thiếu bộ nhớ thì phần này nhường app trước */ } }
    let b = ''; p.stdout.setEncoding('utf8'); p.stdout.on('data', d => { b += d; let i, a = 0; while ((i = b.indexOf('\n', a)) >= 0) { const l = b.slice(a, i); a = i + 1; try { this.dong(JSON.parse(l), p); } catch (e) { this.log(`[messenger] dòng lạ: ${e.message}`); } } b = b.slice(a); });
    let c = ''; p.stderr.setEncoding('utf8'); p.stderr.on('data', d => { c = (c + d).slice(-2e4); const l = c.split('\n'); c = l.pop(); for (const x of l) this.ghiLoi(x); });
    let r; try { r = await this.hoi('mo', sach({ dir: this.dir, khoa, pc: pc && `127.0.0.1:${pc.cong}` })); } catch (e) { if (this.p === p) p.kill('SIGKILL'); throw e; }
    const coDS = new Set(); for (const d of r.ds) { const n = this.nick[d.acc]; if (n?.dung || (n?.dangVao && (!n.uidVao || n.uidVao === String(d.uid)))) { coDS.add(d.acc); if (!this.daBao.has(d.acc)) n.nhanTT(d.tt || { st: 'noi' }); if (d.ten) n.datTen(d.uid, d.ten, d.anh); } else await this.hoi('thoat', { acc: d.acc }).catch(() => {}); } // ô đã ngắt mà bên kia còn giữ phiên thì bỏ nốt, xong mới cho đăng nhập tài khoản khác vào ô đó
    for (const n of Object.values(this.nick)) if (n.dung && !coDS.has(n.acc) && !n.dangVao) n.nhanTT({ st: 'mat', loi: 'Phiên Messenger không còn trên máy chủ. Đăng nhập lại để nhận tin mới, tin cũ vẫn còn đủ.' });
  }
  /** Chương trình vừa dừng, tự nhiên hay do lỗi */
  daThoat(p, ly) {
    if (this.p !== p) return; this.p = null; for (const [, c] of this.cho) { clearTimeout(c.t); c.ko(Object.assign(new Error(c.lenh === 'gui' ? KHONGRO : DUT), { khongchac: c.lenh === 'gui' })); } this.cho.clear(); for (const d of this.doiSo) d.ok(); this.doiSo = [];
    if (!this.tatHan) for (const n of Object.values(this.nick)) if (n.hoiGi) { n.hoiGi = null; n.dat(); } // bước hỏi PIN mất theo chương trình, tài khoản thì đã nối rồi
    if (this.yen) { this.yen = false; return; } if (this.tatHan) return; if (Date.now() - this.luc > 10 * PHUT) this.lan = 0; const ms = this.nghi[Math.min(this.lan++, this.nghi.length - 1)];
    this.log(`[messenger] chương trình nối đã dừng (${ly})${this.can ? `, ${Math.round(ms / 1000)} giây nữa mở lại` : ''}`); for (const n of Object.values(this.nick)) if (n.dung && !n.mat) n.nhanTT({ st: 'dut', loi: DUT }); if (this.can) this.moSau(ms);
  }
  moSau(ms) { clearTimeout(this.hen); this.dangHen = true; this.hen = setTimeout(() => { this.dangHen = false; if (this.can && !this.p) this.mo().catch(e => { if (!e.pc) this.log(`[messenger] ${e.message}`); for (const n of Object.values(this.nick)) if (n.dung && !n.mat && n.tt.st !== 'ok') n.nhanTT({ st: 'dut', loi: e.message }); if (!this.p && this.can && this.co && !e.pc) this.moSau(this.nghi[Math.min(this.lan++, this.nghi.length - 1)]); }); }, ms); this.hen.unref?.(); }
  /** Nhật ký của chương trình: chỉ ghi câu báo và lỗi, bỏ địa chỉ dài vì trong đó có thể có mã phiên.
      Facebook gửi kèm nhiều loại dữ liệu mà thư viện không dùng, mỗi lần nối là vài trăm dòng: mỗi loại chỉ ghi tên một lần, không tính vào mức 20 dòng một phút để khỏi che mất lỗi thật. */
  ghiLoi(l) {
    if (!l.trim()) return; let s = l; try { const j = JSON.parse(l); s = [j.message, j.error].filter(Boolean).join(': '); if (LA_THUA.test(j.message)) { const ten = [j.ls_type, j.reference_name, j.dependency].find(x => /^\w{1,80}$/.test(x ?? '')) || '?', k = `${j.message}: ${ten}`; this.daThua ??= new Set(); if (this.daThua.has(k) || this.daThua.size >= 100) return; this.daThua.add(k); return this.log(`[messenger] ${k}`); } } catch { /* chữ thường, ví dụ dấu vết khi hỏng */ } const g = this.nhatKy, nay = Date.now(); if (nay - g.luc > PHUT) { if (g.n > 20) this.log(`[messenger] bỏ bớt ${g.n - 20} dòng nhật ký`); g.luc = nay; g.n = 0; }
    if (++g.n <= 20) this.log(`[messenger] ${s.replace(/https?:\/\/([^\s/"'?]+)[^\s"']*/g, '$1').replace(/[\w%-]{40,}/g, '…').slice(0, 300)}`);
  }
  /** Gửi một lệnh, đợi trả lời. tien nhận (đã được, cả thảy) khi tải tệp. */
  hoi(lenh, o = {}, { tien } = {}) {
    const p = this.p; if (!p?.stdin.writable) return Promise.reject(new Error(DUT)); const id = ++this.n;
    return new Promise((ok, ko) => { const t = setTimeout(() => { this.cho.delete(id); this.log(`[messenger] lệnh ${lenh} không trả lời, mở lại chương trình nối`); ko(Object.assign(new Error(lenh === 'gui' ? KHONGRO : 'Messenger không trả lời.'), { khongchac: lenh === 'gui' })); if (this.p === p) p.kill('SIGKILL'); }, HAN[lenh] || 35e3); t.unref?.(); this.cho.set(id, { ok, ko, t, lenh, tien }); p.stdin.write(`${JSON.stringify({ id, lenh, ...o })}\n`); });
  }
  /** Như hoi nhưng chỉ khi đang chạy sẵn, không tự mở */
  goi(lenh, o, k) { return this.san ? this.hoi(lenh, o, k) : Promise.reject(new Error(DUT)); }
  dong(x, p) {
    if (this.p !== p) return; if (x.tra) { const c = this.cho.get(x.tra); if (!c) return; this.cho.delete(x.tra); clearTimeout(c.t); x.loi ? c.ko(Object.assign(new Error(x.loi), { khongchac: !!x.khongchac })) : c.ok(x.ok || {}); return; }
    if (x.so) { this.hangSu.push(x); if (!this.xuLy) this.xu(p); return; }
    const s = x.nhanh; if (!s) return; if (s.viec === 'tien') return this.cho.get(s.cho)?.tien?.(s.co, s.tong); const n = this.nick[s.acc]; if (s.viec === 'tt') { this.daBao.add(s.acc); n?.nhanTT(s); } else if (s.viec === 'go') n?.dangNhap(s);
  }
  /** Việc bền: ghi xong vào kho thì mới báo đã nhận, app tắt giữa chừng thì lần sau được đưa lại. Tin cũ ghi từng lô cho nhanh, tin mới từng cái một. */
  async xu(p) {
    this.xuLy = true; try {
      while (this.hangSu.length && this.p === p && !this.tatHan) {
        const L = []; while (this.hangSu.length && L.length < 100 && !this.rieng(this.hangSu[0].su)) L.push(this.hangSu.shift()); if (!L.length) L.push(this.hangSu.shift());
        this.lo(L); this.so = L.at(-1).so; this.hoi('nhan', { so: this.so }).catch(() => {}); this.doiSo = this.doiSo.filter(d => (this.so >= d.so ? (d.ok(), false) : true)); await new Promise(r => setImmediate(r));
      }
    } catch (e) { this.log(`[messenger] ${e.stack || e.message}`); } finally { this.xuLy = false; if (this.hangSu.length && this.p && !this.tatHan) this.xu(this.p); }
  }
  rieng(s) { return s.viec === 'xoa' || (s.viec === 'tin' && !!this.nick[s.acc]?.moi(s)); }
  lo(L) {
    const sau = { cuoc: new Set(), sua: new Map(), nap: false }, lam = x => { const s = x.su; if (s.viec === 'nguoi') { for (const n of Object.values(this.nick)) if (n.dung || n.dangVao) n.xuLy(s, sau); } else this.nick[s.acc]?.xuLy(s, sau); }, hong = (x, e) => this.log(`[messenger] bỏ qua một việc "${x.su?.viec}": ${e.message}`);
    if (L.length === 1) { try { lam(L[0]); } catch (e) { hong(L[0], e); } } else try { this.kho.tx(() => L.forEach(lam)); } catch { sau.sua.clear(); for (const x of L) try { lam(x); } catch (e) { hong(x, e); } }
    const by = {}; for (const c of sau.cuoc) (by[c.slice(0, 2)] ??= []).push(c); for (const [acc, l] of Object.entries(by)) this.kho.tinhLai(acc, l); for (const [r, conv] of sau.sua) this.kho.emit('sua', { conv, r }); if (sau.nap || sau.cuoc.size) this.nap();
  }
  nap() { this.napH ??= setTimeout(() => { this.napH = null; if (!this.tatHan) this.kho.emit('nap'); }, 400); this.napH.unref?.(); }
  /** Đợi tới khi app ghi xong việc mang số này */
  toi(so) { return !so || this.so >= so || !this.p ? Promise.resolve() : new Promise(ok => { this.doiSo.push({ so, ok }); setTimeout(ok, 20e3).unref?.(); }); }
  /** Gọi đều đặn: chương trình còn sống mà không trả lời hoặc kho của nó kẹt thì mở lại */
  nhip() { if (this.san) { const p = this.p; this.hoi('khoe').catch(e => { if (this.p !== p) return; this.log(`[messenger] kho của chương trình nối bị kẹt, mở lại: ${e.message}`); p.kill('SIGKILL'); }); } else if (this.can && !this.p && !this.dangMo && this.co && !this.dangHen && !this.pcTat) this.moSau(1000); }
  /** Dừng chương trình, không mở lại cho tới khi có người cần */
  async dung() { clearTimeout(this.hen); const p = this.p; if (!p) return; this.yen = true; try { p.stdin.end(); } catch { /* đã đóng */ } const t = setTimeout(() => p.kill('SIGKILL'), this.choXong); await p.het; clearTimeout(t); }
  /** Không còn tài khoản nào nối: xoá luôn kho riêng và khoá của nó */
  async donHet() { await this.dangMo?.catch(() => {}); await this.dung(); fs.rmSync(this.dir, { recursive: true, force: true }); this.kho.q("DELETE FROM kv WHERE k='mess.khoa'").run(); }
  async tat() { this.tatHan = true; clearTimeout(this.napH); this.yen = true; await this.dung(); }
}

/* ---------- một tài khoản ---------- */
export class NickMess {
  constructor({ kho, khoa, acc, cau, log = console.log, bao = () => {}, day = () => {}, tep = null }) { Object.assign(this, { kho, khoa, acc, cau, log, bao, day, tep }); this.tt = { st: 'chua' }; this.goc0 = { st: 'chua' }; this.ten = 'Messenger'; this.muc = { mb: TEP_MESS / 1048576, cam: [] }; this.can = new Set(); this.daHoi = new Map(); cau.nick[acc] = this; }
  /** Trạng thái cho màn hình: đường nối, cộng với bước đang chờ người dùng trả lời khi đăng nhập */
  dat(tt) { if (tt) this.goc0 = tt; this.tt = { ...this.goc0, ...(this.dangVao && !this.hoiGi ? { st: 'noi', viec: 'vao', loi: undefined } : {}), ...(this.hoiGi ? { hoi: this.hoiGi } : {}), ...(this.loiVao ? { loiVao: this.loiVao } : {}), luc: Date.now() }; this.bao(); }
  get dung() { return !!this.kho.q("SELECT 1 FROM acc WHERE id=? AND src<>''").get(this.acc); }
  get uid() { return String(this.kho.get(`${this.acc}.uid`) || ''); }
  get san() { return this.cau.san && this.goc0.st === 'ok'; }
  /** Chỗ khác trong app hỏi x.api để biết đang nối không */
  get api() { return this.san ? this : null; }
  get mat() { return this.dung && this.goc0.st === 'loi' && !!this.goc0.mat; }
  luu(co) { this.kho.q("UPDATE acc SET src=?, cfg='' WHERE id=?").run(co ? 'qr' : '', this.acc); }
  datTen(uid, ten, anh) { const { kho, acc } = this; kho.q('UPDATE acc SET who=? WHERE id=? AND who<>?').run(ten, acc, ten); kho.setTen(acc, uid, ten); if (anh) kho.setAnh(acc, 'u', uid, `me:${anh}`); }
  /** Tin nhanh về đường nối từ chương trình: ok, noi, dut, mat, chua */
  nhanTT(s) { const cu = this.goc0.st; if (s.st === 'ok' && cu !== 'ok') this.loiVao = ''; this.dat(s.st === 'mat' ? sach({ st: 'loi', mat: 1, loi: s.loi, mo: /^https:\/\/([\w-]+\.)*(facebook|messenger)\.com\//.test(s.mo || '') ? s.mo : undefined, xm: s.xacminh ? 1 : undefined }) : sach({ st: ['ok', 'noi', 'dut'].includes(s.st) ? s.st : 'dut', loi: s.loi })); if (s.st === 'ok' && cu !== 'ok') { this.tep?.thuLai(this.acc); this.kho.emit('nap'); } if (s.st === 'mat' && cu !== 'loi') this.log(`[${this.acc}] Messenger đòi đăng nhập lại${s.xacminh ? ' (xác minh)' : ''}`); }

  /* ---- đăng nhập ---- */
  /** ck: 4 mục cookie của facebook.com do chính chủ vừa lấy ra. Đi thẳng sang chương trình nối, app không lưu và không ghi nhật ký. */
  async vaoTk(ck, may) {
    const { kho, acc } = this, uid = ck.c_user; this.cau.kiem(uid, acc);
    const lan = this.lanVao = (this.lanVao || 0) + 1; this.dangVao = true; this.uidVao = uid; this.hoiGi = null; this.loiVao = ''; const cu = this.uid; this.dat();
    try { await this.cau.canThong(); if (lan !== this.lanVao) return; await this.cau.mo(); if (lan !== this.lanVao) { if (!this.cau.can) this.cau.donHet().catch(() => {}); return; } if (!this.dung) { kho.set(`${acc}.uid`, uid); kho.set(`${acc}.tu`, Date.now()); } const r = await this.cau.hoi('vao', sach({ acc, cookies: ck, may })); if (lan !== this.lanVao) return; kho.set(`${acc}.uid`, uid); this.luu(true); this.qua(r); }
    catch (e) { if (lan !== this.lanVao) return; this.dangVao = false; const pc = this.cau.pcTat && this.cau.pc; this.loiVao = pc?.cong ? `Chưa đăng nhập được vì máy ${pc.may} đang tắt, ngủ hoặc mất mạng. Mở máy đó lên, chép lại rồi dán vào đây.` : e.message === DUT ? 'Lần đăng nhập này bị ngắt giữa chừng. Chép lại rồi dán vào đây.' : e.message; if (!this.dung && cu) kho.set(`${acc}.uid`, cu); this.dat(this.dung ? { ...this.goc0 } : { st: 'chua' }); this.log(`[${acc}] đăng nhập Messenger: ${e.message}`); if (!this.cau.can) this.cau.donHet().catch(() => {}); throw e; }
  }
  /** Kết quả một bước: xong, hay Messenger hỏi thêm PIN để mở lịch sử mã hoá */
  qua(r) { this.dangVao = false; if (r.buoc === 'hoi') { this.hoiGi = { o: r.o || [], nhac: r.nhac || '', lan: (this.hoiGi?.lan || 0) + 1 }; this.dat(); return; } this.hoiGi = null; if (r.uid && r.ten) this.datTen(r.uid, r.ten); this.dat(sach({ ...this.goc0, st: this.goc0.st === 'chua' || this.goc0.mat ? 'noi' : this.goc0.st, mat: undefined, loi: this.goc0.mat ? undefined : this.goc0.loi, nhac: r.nhac })); }
  /** truong: { history: restore | recovery_code | skip } hoặc { pin } hoặc { recovery_code } */
  async traLoi(truong) { if (!this.hoiGi) LOI('Bước này đã hết hạn.'); if (this.hoiGi.dang) return; const g = this.hoiGi = { ...this.hoiGi, dang: 1 }; this.loiVao = ''; this.dat(); try { const r = await this.cau.goi('buoc', { acc: this.acc, truong }); if (this.hoiGi === g) this.qua(r); } catch (e) { if (this.hoiGi === g) { this.hoiGi = null; this.loiVao = e.message; this.dat(); } throw e; } }
  /** Bỏ bước hỏi PIN: tài khoản đã nối, chỉ là không lấy tin mã hoá cũ */
  huy() { this.lanVao = (this.lanVao || 0) + 1; this.loiVao = ''; const co = this.dangVao || this.hoiGi; this.dangVao = false; this.hoiGi = null; if (co) this.cau.goi('huy', { acc: this.acc }).catch(() => {}); this.dat(); if (!this.dung) { this.dat({ st: 'chua' }); if (!this.cau.can) this.cau.donHet().catch(() => {}); } }
  /** Mở lịch sử mã hoá sau khi đã nối */
  async lichSu() { if (!this.san) LOI(DUT); this.loiVao = ''; this.qua(await this.cau.goi('lichsu', { acc: this.acc })); }
  /** Câu trả lời của Meta AI ở các bản trước bị cất như tin lạ: đường dẫn đứng trên, chữ nằm dưới. Sửa một lần cho giống các câu về sau. */
  vaAI() {
    const { kho, acc } = this, k = `va.messai:${acc}`, conv = `${acc}:0:${META_AI}`; if (kho.get(k)) return 0; const l = kho.q("SELECT r,id,ts,text FROM msg WHERE conv=? AND kind='other' AND self=0 AND del=0").all(conv).flatMap(m => { const t = /^(https?:\/\/\S+)\s*\n\s*(\S[^]*)$/.exec(m.text); return t ? [{ ...m, text: `${t[2].trimEnd()}\n${t[1]}` }] : []; });
    kho.tx(() => { for (const m of l) kho.thay(m.r, { id: m.id, ts: m.ts, kind: 'text', text: m.text, x: {} }); if (l.length) kho.tinhLai1(conv); kho.set(k, Date.now()); }); if (l.length) this.log(`[${acc}] sửa ${l.length} câu trả lời cũ của Meta AI bị cất như tin lạ`); return l.length;
  }
  khoiDong() { if (!this.dung) return; this.vaAI(); if (!this.cau.co) return this.dat({ st: 'dut', loi: THIEU }); this.dat({ st: 'noi' }); if (this.cau.san) { for (const n of Object.values(this.cau.nick)) if (n !== this && n.dung) n.dat({ st: 'noi' }); this.cau.dung().then(() => this.cau.mo()).catch(e => this.nhanTT({ st: 'dut', loi: e.message })); return; } this.cau.mo().catch(e => { this.log(`[${this.acc}] ${e.message}`); if (this.dung) this.nhanTT({ st: 'dut', loi: e.message }); if (this.cau.can && !this.cau.p && !e.pc) this.cau.moSau(5000); }); }
  /** Chương trình nối dùng chung cho mọi tài khoản Messenger, app tắt thì server gọi cau.tat() */
  dungLai() { clearTimeout(this.hTen); clearTimeout(this.hGo); }
  /** Ngắt: xoá phiên và khoá mã hoá trên máy chủ, giữ lại tin đã về */
  async ngat() {
    this.hoiGi = null; this.dangVao = false; const { cau, acc } = this; try { if (cau.co) { await cau.mo(); await cau.hoi('thoat', { acc }); } } catch (e) { this.log(`[${acc}] ngắt Messenger: ${e.message}`); }
    this.luu(false); this.dungLai(); this.dat({ st: 'chua' }); if (!cau.can) await cau.donHet();
  }
  dongBoDS() { /* Messenger tự đẩy, không phải hỏi lại */ }

  /* ---- việc từ Messenger ---- */
  cuoc(zid, nhom) { const a = `${this.acc}:0:${zid}`, b = `${this.acc}:1:${zid}`; return nhom === undefined ? (this.kho.conv(a) ? a : this.kho.conv(b) ? b : '') : nhom ? b : a; }
  ma(mid) { return `${this.acc}:${mid}`; }
  /** Tin mới hay tin cũ kéo về. Tin mình gửi từ điện thoại, và tin mã hoá đang chờ mở, thì xét theo giờ. xua: tin kéo lên xem hoặc lấy bù chỗ sót, không bao giờ là tin mới. */
  moi(s) { return !s.xua && (!!s.moi || (!!s.toi || !!s.cho) && s.ts >= (this.kho.get(`${this.acc}.tu`) || 0) && !this.kho.q('SELECT 1 FROM msg WHERE id=?').get(this.ma(s.mid))); }
  xuLy(s, sau) {
    const { kho, acc } = this, tin = () => kho.q('SELECT r,conv,ts,self,kind,x FROM msg WHERE id=?').get(this.ma(s.mid));
    switch (s.viec) {
      case 'tin': { const live = this.moi(s), r = this.them(s, live); if (r && !live) sau.cuoc.add(this.cuoc(s.conv, s.nhom)); return; }
      case 'sua': { const m = tin(); if (!m || m.kind === 'undo') return; const t = docMess(s), cu = JSON.parse(m.x); if (!cu.cho) t.x.sua = 1; kho.thay(m.r, { id: this.ma(s.mid), ts: m.ts, ...t }); if (s.tep?.id) this.ghiGoc(m.r, s); sau.cuoc.add(m.conv); sau.sua.set(m.r, m.conv); return; }
      case 'xoa': { const m = tin(); if (m) this.xoaHan(m); return; }
      case 'cx': { const m = tin(); if (!m || m.kind === 'undo') return; kho.setCx(m.r, s.uid, ''); if (s.icon) kho.setCx(m.r, s.uid, `e:${s.icon}`, s.toi ? '' : s.ai || kho.tenOf(acc, s.uid), s.ts || Date.now()); sau.sua.set(m.r, m.conv); return; }
      case 'xem': { const c = this.cuoc(s.conv); if (c && kho.setDen(c, s.uid, 'xem', s.den)) this.day('den', { conv: c, den: this.den(c) }); return; }
      case 'danhan': { const m = tin(); if (!m) return; let co = false; for (const u of s.uid) co = kho.setDen(m.conv, u, 'nhan', m.ts) || co; if (co) this.day('den', { conv: m.conv, den: this.den(m.conv) }); return; }
      case 'docroi': { const c = this.cuoc(s.conv); if (!c) return; const n = kho.q("SELECT count(*) n FROM msg WHERE conv=? AND ts>? AND self=0 AND kind<>'undo'").get(c, s.den).n; if (kho.q('UPDATE conv SET unread=?1, goi=CASE WHEN ?1=0 THEN 0 ELSE goi END WHERE id=?2 AND unread>?1').run(n, c).changes) sau.nap = true; return; }
      case 'chuadoc': { const c = this.cuoc(s.conv); if (c && kho.q(s.co ? 'UPDATE conv SET unread=1 WHERE id=? AND unread=0' : 'UPDATE conv SET unread=0,goi=0 WHERE id=? AND unread>0').run(c).changes) sau.nap = true; return; }
      case 'tat': { const c = this.cuoc(s.conv); if (c) { kho.q('UPDATE conv SET tat=? WHERE id=?').run(Number(s.den) || 0, c); sau.nap = true; } return; }
      case 'mat': { const c = this.cuoc(s.conv); if (c?.[3] === '1') { kho.set(`roi:${c}`, { ts: Date.now(), ly: 'khong' }); sau.nap = true; } return; }
      case 'phong': return this.phong(s, sau);
      case 'nguoi': { if (s.ten) { if (s.uid === this.uid) this.datTen(s.uid, s.ten); else kho.setTen(acc, s.uid, s.ten); const c = `${acc}:0:${s.uid}`; if (kho.conv(c)) { kho.setConv({ acc, zid: s.uid, type: 0, name: s.ten }); sau.nap = true; } this.vaTen(); } if (s.anh !== undefined && kho.setAnh(acc, 'u', s.uid, s.anh ? `me:${s.anh}` : '')) sau.nap = true; }
    }
  }
  /** Tên tới sau tin: điền vào các tin còn trống tên người gửi */
  vaTen() { this.hTen ??= setTimeout(() => { this.hTen = null; try { if (this.kho.db.isOpen && this.kho.vaTen(this.acc)) this.cau.nap(); } catch (e) { this.log(`[${this.acc}] tên: ${e.message}`); } }, 2000); this.hTen.unref?.(); }
  phong(s, sau) {
    const { kho, acc } = this, c = this.cuoc(s.conv, s.nhom), cu = kho.conv(c); sau.nap = true; kho.setConv({ acc, zid: s.conv, type: s.nhom ? 1 : 0, name: s.ten }); if (s.anh) kho.setAnh(acc, s.nhom ? 'g' : 'u', s.conv, `me:${s.anh}`); if (!s.nhom) { if (s.ten) kho.setTen(acc, s.conv, s.ten); return; }
    if (kho.get(`roi:${c}`)) kho.q('DELETE FROM kv WHERE k=?').run(`roi:${c}`); const t = kho.get(`tv:${c}`) || {}; if (!s.ten && (!cu || cu.name === 'Chưa rõ tên')) t.tu = 1; else if (s.ten) delete t.tu; if (t.n !== s.sl || !cu) kho.set(`tv:${c}`, { ...t, n: s.sl }); if (!cu || t.tu) this.napSau(c);
  }
  /** Danh sách thành viên nằm sẵn bên chương trình nối, hỏi không tốn gì ở Facebook */
  napSau(c) { (this.hangTV ??= new Set()).add(c); if (this.chayTV) return; this.chayTV = true; setTimeout(async () => { try { for (const x of this.hangTV) { this.hangTV.delete(x); await this.napTV(x); } this.cau.nap(); } catch { /* đứt thì lúc mở nhóm hỏi lại */ } finally { this.chayTV = false; } }, 300).unref?.(); }
  /** Cuộc này có mã hoá đầu cuối không, theo lần hỏi chương trình nối gần nhất. null là chưa biết. */
  maHoa(conv) { return this.kho.get(`mahoa:${conv}`); }
  async napTV(conv) {
    const { kho, acc } = this, c = kho.conv(conv); if (!c || c.type > 1 || !this.cau.san) return; const { ds, kin } = await this.cau.goi('tv', { acc, conv: c.zid }).catch(() => ({})); if (typeof kin === 'boolean' && this.maHoa(conv) !== kin) kho.set(`mahoa:${conv}`, kin); if (c.type !== 1 || !ds?.length) return; const khac = ds.filter(v => !v.toi), k = `tv:${conv}`, t = kho.get(k) || {};
    kho.tx(() => {
      for (const v of ds) { if (v.ten) kho.setTen(acc, v.uid, v.ten); if (v.anh) kho.setAnh(acc, 'u', v.uid, `me:${v.anh}`); } kho.setTV(conv, ds.map(v => v.uid), '', ds.filter(v => v.truong).map(v => v.uid)); if (t.n !== ds.length) kho.set(k, { ...t, n: ds.length });
      const l = khac.map(v => v.ten).filter(Boolean); if (t.tu && l.length) kho.setConv({ acc, zid: c.zid, type: 1, name: l.length > 3 ? `${l.slice(0, 3).join(', ')} và ${khac.length - 3} người khác` : l.join(', ') }); // nhóm không đặt tên thì gọi theo thành viên, như Messenger
    });
  }
  ghiGoc(r, s) { this.kho.setGoc(r, { cli: s.mid, type: 'me', c: s.tep?.id ? { id: s.tep.id } : null }); }
  them(s, live) {
    const { kho, acc } = this, conv = this.cuoc(s.conv, s.nhom); if (!s.toi && s.ai) kho.setTen(acc, s.uid, s.ai); if (!kho.conv(conv)) kho.setConv({ acc, zid: s.conv, type: s.nhom ? 1 : 0, name: s.nhom ? '' : kho.tenOf(acc, s.conv) });
    const d = docMess(s); if (s.im && !s.toi) d.x.im = 1; // người gửi chọn không báo: tin vẫn tính là chưa đọc, chỉ không hiện thông báo
    const who = s.toi ? '' : s.ai || kho.tenOf(acc, s.uid), r = kho.add({ id: this.ma(s.mid), conv, ts: s.ts, uid: s.uid || '', who, self: !!s.toi, ...d, reply: s.tl ? this.trich(s.tl) : null }, live);
    if (r) { this.ghiGoc(r, s); if (live && s.nhac && !s.toi && s.nhom) kho.q('UPDATE conv SET goi=? WHERE id=?').run(s.ts, conv); } if (!s.toi && !who && s.uid) this.xinAnh([s.uid]); return r;
  }
  trich(mid) { const lay = m => this.kho.q('SELECT who,self,text FROM msg WHERE id=?').get(this.ma(m)), q = lay(mid) || lay(mid.replace(/\|\d+$/, '')); /* phần thứ hai có thể đã gộp vào phần đầu */ return { who: q ? (q.self ? 'Bạn' : q.who) : '', text: q ? q.text.slice(0, 300) : 'Tin trước đó', g: mid }; }
  dangNhap(s) { const c = this.cuoc(s.conv); if (c) this.day('go', { conv: c, ai: s.ai || this.kho.tenOf(this.acc, s.uid) || (c[3] === '0' ? this.kho.conv(c).name : '') }); }
  /** Bên kia thu hồi, hay mình thu hồi: app xoá cả chữ lẫn tệp, không giữ lại */
  xoaHan(m) { if (m.kind === 'undo') return; for (const f of this.kho.xoaHan(m.r)) try { fs.rmSync(f, { force: true }); } catch { /* đã mất */ } this.kho.tinhLai1(m.conv); this.kho.emit('sua', m); }
  /** Ai chưa có tên thì hỏi, mỗi lần tối đa 20 người, mỗi người một ngày một lần */
  xinAnh(uids) {
    const { kho, acc } = this, nay = Date.now(); for (const u of uids) if (/^\d+$/.test(u || '') && u !== this.uid && !kho.tenOf(acc, u) && !(this.daHoi.get(u) > nay - 864e5)) this.can.add(u); if (!this.can.size || this.dangTen) return; this.dangTen = true;
    setTimeout(async () => { try { while (this.can.size && this.san) { const l = [...this.can].slice(0, 20); for (const u of l) { this.can.delete(u); this.daHoi.set(u, Date.now()); } const { ds } = await this.cau.goi('nguoi', { acc, uids: l }); for (const [u, v] of Object.entries(ds || {})) { kho.setTen(acc, u, v.ten); if (v.anh) kho.setAnh(acc, 'u', u, `me:${v.anh}`); } await NGU(this.nghi ?? 3000); } if (kho.vaTen(acc)) this.cau.nap(); } catch (e) { this.log(`[${acc}] tên: ${e.message}`); } finally { this.dangTen = false; } }, this.nghi ?? 1500).unref?.();
  }

  /* ---- tệp ---- */
  goc(r) { const m = this.kho.q('SELECT m.r,m.id,m.conv,m.ts,m.uid,m.self,m.text,m.kind,m.x,g.cli,g.c,c.zid,c.type FROM msg m JOIN goc g ON g.r=m.r JOIN conv c ON c.id=m.conv WHERE m.r=?').get(Number(r)); if (!m || !m.conv.startsWith(`${this.acc}:`)) LOI('Tin này không thao tác được trên Messenger.'); return { ...m, media: m.c ? JSON.parse(m.c).id : '' }; }
  async taiVe(r, dich, max, tien = () => {}) {
    const m = this.goc(r); if (!m.media) return null; const tam = `${dich}.${Date.now()}.part`;
    try {
      const k = await this.cau.goi('taive', { acc: this.acc, media: m.media, dich: tam, max }, { tien }); if (k.lon) return { lon: true, size: k.size }; const x = JSON.parse(m.x), n = fs.statSync(tam).size; if (!n) throw new Error('tải thiếu');
      const mime = String(k.mime || '').split(';')[0], duoi = path.extname(x.name || '') || { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif', 'video/mp4': '.mp4', 'video/quicktime': '.mov', 'audio/mp4': '.m4a', 'audio/x-m4a': '.m4a', 'audio/mpeg': '.mp3', 'audio/aac': '.aac', 'audio/ogg': '.ogg', 'audio/wav': '.wav', 'application/pdf': '.pdf' }[mime] || '', p = `${dich}${duoi.toLowerCase().replace(/[^.a-z0-9]/g, '').slice(0, 8)}`;
      fs.renameSync(tam, p); return { path: p, name: x.name || undefined, mime: mimeOf(p) !== 'application/octet-stream' ? mimeOf(p) : mime || 'application/octet-stream', size: n };
    } catch (e) { fs.rmSync(tam, { force: true }); throw e; }
  }
  /** Ảnh đại diện. url dạng me:<mã> */
  async taiAnh(_id, url) { const f = path.join(this.cau.dir, `anh-${randomBytes(8).toString('hex')}`); try { const k = await this.cau.goi('taive', { acc: this.acc, media: url.slice(3), dich: f, max: 4 * 1048576 }); return k.lon ? null : fs.readFileSync(f); } finally { fs.rmSync(f, { force: true }); } }

  /* ---- gửi và thao tác ---- */
  /**
   * Mỗi tệp là một tin, chữ đi kèm tệp đầu. Chữ dài quá mức một tin thì tách ra, tệp đi cùng phần cuối. Mỗi phần có một số riêng (txn) ghi lại trước khi gửi: gửi lại cùng số thì Facebook coi là cùng một tin,
   * nên lúc không rõ tin đã đi chưa mà bấm Gửi lại cũng không thành hai tin. Số không lấy theo mã hàng gửi, vì mã đó có thể dùng lại sau khi bấm Bỏ.
   */
  async gui(conv, o, con = () => {}) {
    if (o.dan || o.the || o.gif || o.thoai) LOI(CHUA); const { kho, acc } = this, c = kho.conv(conv); if (!this.san) LOI(this.mat ? 'Messenger đã bị đăng xuất. Đăng nhập lại trong Cài đặt rồi gửi lại.' : this.cau.pcTat && this.cau.pc ? this.cau.loiPC(this.cau.pc) : 'Messenger đang mất nối. Đợi nối lại rồi gửi lại.');
    if (o.tag?.some(t => t.uid === META_AI) && this.maHoa(conv) === null) { await this.napTV(conv); if (this.maHoa(conv)) LOI(`${KIN_AI} Tin này chưa gửi.`); }
    const viet = dinhDang(String(o.text || ''), o.st).text, im = vuongIm(viet, o.tag, o.tep?.length); if (im) LOI(im); let txn = BigInt(o.txn || Date.now() * 1000 + Math.floor(Math.random() * 1000)), trich = o.trich, phan = chia(viet, [], o.tag, MUC.f), n = 0; con({ txn: String(txn) }); const tep = [...(o.tep || [])], bo = tep.filter(t => LA_ANH.test(t.name)).length > 1 ? `g${txn}` : '';
    do {
      if (n || phan.length > 1) o.tien?.(n, n + phan.length, true); if (o.tinHieu?.aborted) LOI('HUY'); const [p] = phan, t = phan.length > 1 ? undefined : tep.shift(), { text: chu, tag } = p || { text: '', tag: [] }, tl = trich ? this.goc(trich).cli : undefined, nhac = this.nhac(chu, tag); let r;
      try { r = await this.cau.goi('gui', { acc, conv: c.zid, chu, tl, nhac, txn: String(txn), tep: t && sach({ path: t.path, ten: t.name, mime: mimeOf(t.name), w: t.w, h: t.h }) }); } catch (e) { if (e.khongchac) this.log(`[${acc}] gửi: không rõ tin đã đi chưa`); throw e; }
      const chung = { conv: c.zid, nhom: c.type === 1, uid: this.uid, toi: true }, kem = t && r.chu ? '' : chu, mime = t ? mimeOf(t.name) : '', loai = !t ? 'text' : LA_ANH.test(t.name) ? 'photo' : /^video\/(mp4|quicktime)$/.test(mime) ? 'video' : 'file';
      const m = this.them({ ...chung, mid: r.mid, ts: r.ts, loai, chu: kem, tl, tep: t && { ten: t.name, mime, size: t.size, w: t.w, h: t.h } }, true) || kho.q('SELECT r FROM msg WHERE id=?').get(this.ma(r.mid))?.r; if (m && t) { this.tep?.nhanSan(m, t); if (bo && loai === 'photo') kho.q("UPDATE msg SET x=json_set(x,'$.bo',?) WHERE r=?").run(bo, m); }
      const loi = r.chu?.loi; if (r.chu?.mid) this.them({ ...chung, mid: r.chu.mid, ts: r.chu.ts, loai: 'text', chu }, true);
      txn += loi ? 1n : 2n; trich = undefined; if (!loi && p) { phan = phan.slice(1); n++; } con({ txn: String(txn), trich: undefined, st: undefined, tep: tep.map(({ path: _, ...x }) => x), ...(loi ? { text: chu } : p?.con || { text: '', tag: undefined }) }); if (loi) LOI(`Tệp đã gửi, còn phần chữ thì chưa. ${loi}`);
    } while (phan.length || tep.length); if (n > 1) o.tien?.(n, n, true);
  }
  /** Chỗ nhắc tên trong tin. t: gọi cả nhóm, s: gửi không báo, ai: hỏi Meta AI. */
  nhac(chu, tag) { const o = []; for (const t of tag) { const k = `@${t.ten}`, loai = GOI[t.uid]; if (!loai && !/^\d+$/.test(t.uid)) continue; let p = chu.indexOf(k); while (p >= 0 && (trongLink(chu, p) || o.some(x => p < x.vt + x.dai && x.vt < p + k.length))) p = chu.indexOf(k, p + 1); if (p >= 0) o.push(loai ? { loai, vt: p, dai: k.length } : { uid: t.uid, vt: p, dai: k.length }); } return o.length ? o.sort((a, b) => a.vt - b.vt) : undefined; }
  noi() { if (!this.san) LOI(DUT); return this.cau; }
  async thuHoi(r) { const m = this.goc(r); if (!m.self) LOI('Chỉ thu hồi được tin của mình'); await this.noi().goi('thuhoi', { acc: this.acc, conv: m.zid, mid: m.cli }); this.xoaHan(this.kho.q('SELECT r,conv,kind FROM msg WHERE r=?').get(m.r)); }
  async camXuc(r, icon) { const m = this.goc(r), i = icon ? CX[icon] || '' : ''; if (icon && !i) LOI('Không có cảm xúc này'); await this.noi().goi('camxuc', { acc: this.acc, conv: m.zid, mid: m.cli, icon: i }); this.kho.setCx(m.r, this.uid, ''); if (i) this.kho.setCx(m.r, this.uid, `e:${i}`); this.kho.emit('sua', { conv: m.conv, r: m.r }); }
  den(conv) { return this.kho.denCua(this.acc, conv); }
  /** Ghim và tắt thông báo chỉ đặt trong app */
  async ghim() { /* chỉ trong app */ }
  async tatBao() { /* chỉ trong app */ }
  async daXem(conv) { const c = this.kho.conv(conv), m = this.kho.q('SELECT g.cli FROM msg m JOIN goc g ON g.r=m.r WHERE m.conv=? AND m.self=0 ORDER BY m.ts DESC, m.r DESC LIMIT 1').get(conv); if (m && this.san) await this.cau.goi('daxem', { acc: this.acc, conv: c.zid, mid: m.cli }); }
  /** Báo đang nhập, màn hình gọi tối đa 5 giây một lần. Ngưng gõ thì tự báo thôi. */
  async dangGo(conv) { if (!this.san) return; const c = this.kho.conv(conv), g = co => this.cau.goi('go', { acc: this.acc, conv: c.zid, co }).catch(() => {}); clearTimeout(this.hGo); this.hGo = setTimeout(() => g(false), 7000); this.hGo.unref?.(); await g(true); }
  async cuHon(conv) {
    const { kho } = this, k = `cu:${conv}`, c = kho.conv(conv); if (kho.get(k)?.het) return { them: 0, het: true }; const n = () => kho.q('SELECT count(*) n FROM msg WHERE conv=?').get(conv).n, truoc = n(), r = await this.noi().goi('cuhon', { acc: this.acc, conv: c.zid }); await this.cau.toi(r.so); if (r.het) kho.set(k, { het: true }); return { them: n() - truoc, het: !!r.het };
  }
  /** Messenger không cho biết ai đang hoạt động qua đường này */
  async xemTruyCap() { return { t: 0, an: true }; }
  async truyCap() { return 0; }
  async xemNguoi(uid) { const { kho, acc } = this; if (!/^\d+$/.test(uid)) LOI('Không rõ người này'); if (!kho.tenOf(acc, uid)) { const { ds } = await this.noi().goi('nguoi', { acc, uids: [uid] }); const v = ds?.[uid]; if (v) { kho.setTen(acc, uid, v.ten); if (v.anh) kho.setAnh(acc, 'u', uid, `me:${v.anh}`); } } return { uid, ten: kho.tenOf(acc, uid), tenDung: '', anh: kho.anh(acc, 'u', uid), bia: '', chu: '', sdt: '', me: uid === this.uid, mess: true, truy: 0 }; }
  async moRieng(uid) { const { kho, acc } = this; if (!/^\d+$/.test(uid)) LOI('Không mở được'); const id = `${acc}:0:${uid}`; if (kho.conv(id)) return { conv: id }; const { conv } = await this.noi().goi('morieng', { acc, uid }); return { conv: kho.setConv({ acc, zid: conv, type: 0, name: kho.tenOf(acc, uid) }) }; }
}
const LA_ANH = /\.(jpe?g|png|webp|gif)$/i;
for (const k of ['xoaMinh', 'bang', 'doiTen', 'mauZalo', 'xoaChung', 'xemPoll', 'taoPoll', 'boPoll', 'themLua', 'dongPoll', 'taoGhiChu', 'dsHen', 'taoHen', 'xoaHen', 'taoNhom', 'themTV', 'xoaTV', 'phoNhom', 'truongNhom', 'tenNhom', 'anhNhom', 'linkNhom', 'choDuyet', 'duyet', 'roiNhom', 'xemLink', 'vaoLink', 'dangTuXoa', 'tuXoa', 'loiMoi', 'timSdt', 'nguoi', 'ketBan', 'quanHe']) NickMess.prototype[k] ??= async () => LOI(CHUA);
