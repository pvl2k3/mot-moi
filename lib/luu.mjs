// Kho chính nằm trong Telegram của người dùng, để nguyên dạng đọc được (bản đầu tiên thì mã hoá):
// kênh "Một mối, ảnh và tệp" giữ từng ảnh, video, tệp đúng tên, kèm lời ghi của ai, lúc nào; kênh "Một mối, kho dữ liệu" giữ bản chụp và nhật ký của cơ sở dữ liệu.
// Khoá, mật khẩu, phiên đăng nhập không bao giờ đưa lên. Chuyện riêng trên Messenger cũng vậy (lib/loc-mess.mjs). Máy chủ giữ chữ và ảnh thu nhỏ để đọc, tìm cho nhanh. Tệp chỉ nằm tạm ở máy chủ: gửi lên,
// tải ngược về so từng byte, khớp rồi thì xoá bản tạm, lúc mở mới lấy về. Máy chủ mới chỉ cần đăng nhập Telegram là dựng lại được.
// Kho mã hoá của bản trước vẫn mở được. Người dùng chọn thì mới chuyển dần từng tệp sang dạng đọc được, chưa chọn thì tạm dừng gửi (maCu).
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { Worker } from 'node:worker_threads';
import { backup } from 'node:sqlite';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';
import { conChay } from './noi-tg.mjs';
import { loiTg } from './tg.mjs';
import { BI_MAT, giaiMa } from './tho-luu.mjs';
import { KV_MESS, locNk } from './loc-mess.mjs';
import { locTan } from './loc-tan.mjs';

const MB = 1048576, GB = 1024 * MB, PHUT = 6e4, NGU = ms => new Promise(r => setTimeout(r, ms));
const LOI = (st, m) => Object.assign(new Error(m), { st }), CHUA = "FROM tep t JOIN msg m ON m.r=t.r LEFT JOIN luu l ON l.r=t.r AND l.i=t.i WHERE t.st='ok' AND t.path IS NOT NULL AND t.size<>0 AND l.r IS NULL AND m.conv NOT GLOB 'f[0-9]:*' AND NOT EXISTS (SELECT 1 FROM tan x WHERE x.r=t.r) AND NOT EXISTS (SELECT 1 FROM xoak z WHERE z.r=t.r) AND (m.kind<>'call' OR NOT EXISTS (SELECT 1 FROM kv WHERE k='ghi.vps' AND v='true'))", ma6 = b => b.toString('base64'), mo6 = s => Buffer.from(s, 'base64');
export const TEN_KENH = 'Một mối, kho dữ liệu', TEN_TEP = 'Một mối, ảnh và tệp', TO = 1900 * MB;
/** Bản tạm trên máy chủ: giữ thêm từng này sau lần mở cuối, cả thảy không quá TRAN; mới mở trong VUA phút thì chưa đụng tới */
const GIU = 2 * 36e5, TRAN = 2 * GB, VUA = 10 * PHUT;
const MO_TA = 'Bản chụp dữ liệu của app Một mối, để dựng lại khi đổi máy chủ. Đừng xoá kênh này hoặc tin trong kênh.', MO_TEP = 'Ảnh, video, tệp từ Zalo, mail, Telegram do app Một mối cất. App mở tệp từ đây, nên đừng xoá kênh hoặc tin trong kênh.';
/** Tin giữ khoá của kho cũ (mm1) hoặc tin đánh dấu kho không mã hoá (mm2) */
const docDau = m => { if (m.chu.startsWith('mm2 kho')) return { v: 2, id: m.id }; if (m.chu.startsWith('mm1 khoa ')) try { const g = JSON.parse(m.chu.slice(9)); if (g.v === 1 && g.p && g.r) return { ...g, id: m.id }; } catch { /* không phải */ } return null; };
const DUOI = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif', 'video/mp4': '.mp4', 'audio/mp4': '.m4a', 'audio/ogg': '.ogg', 'audio/aac': '.aac', 'audio/mpeg': '.mp3', 'application/pdf': '.pdf', 'text/html': '.html', 'text/x-amp-html': '.html', 'message/rfc822': '.eml', 'text/calendar': '.ics' };
/** Bảng không theo dõi bằng nhật ký: mã phiên, đăng ký báo của máy này, khoá mã hoá đầu cuối, sổ tin đã thu hồi, và hai bảng có bí mật thì ghi riêng phần được phép */
const BO = new Set(['phien', 'day', 'acc', 'kv', 'kin', 'xoak']);
const scrypt = (p, s) => new Promise((ok, ko) => crypto.scrypt(p.normalize('NFKC'), s, 32, { N: 2 ** 17, r: 8, p: 1, maxmem: 192 * MB }, (e, k) => (e ? ko(e) : ok(k))));
/** Bọc và mở khoá của kho cũ */
const boc = (k, b) => { const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', k, iv), x = Buffer.concat([c.update(b), c.final()]); return ma6(Buffer.concat([iv, c.getAuthTag(), x])); };
const thao = (k, s) => { const b = mo6(s), d = crypto.createDecipheriv('aes-256-gcm', k, b.subarray(0, 12)); d.setAuthTag(b.subarray(12, 28)); return Buffer.concat([d.update(b.subarray(28)), d.final()]); };
/** Đoán đuôi tệp theo mấy byte đầu, cho ảnh của Zalo không có tên */
const doanDuoi = p => { const b = Buffer.alloc(12); try { const f = fs.openSync(p, 'r'); fs.readSync(f, b, 0, 12, 0); fs.closeSync(f); } catch { return ''; } const s = b.toString('latin1'); return s.startsWith('\xff\xd8') ? '.jpg' : s.startsWith('\x89PNG') ? '.png' : s.startsWith('GIF8') ? '.gif' : s.startsWith('RIFF') && s.endsWith('WEBP') ? '.webp' : s.startsWith('%PDF') ? '.pdf' : s.startsWith('OggS') ? '.ogg' : s.slice(4, 8) === 'ftyp' ? (s.slice(8, 11) === 'M4A' ? '.m4a' : '.mp4') : ''; };
const ngayVN = ts => new Date(ts + 252e5).toISOString().slice(0, 10);
const sachMa = s => String(s || '').toUpperCase().replace(/0/g, 'O').replace(/1/g, 'I').replace(/8/g, 'B').replace(/[^A-Z2-7]/g, '');

/** Đường tới kênh kho trong một tài khoản Telegram đang nối */
export class KenhTele {
  constructor(n, id) { this.n = n; this.id = String(id); }
  static async tao(n, tep = false) {
    const T = n.T, r = await n.goi(() => n.api.invoke(new T.channels.CreateChannel({ broadcast: true, title: tep ? TEN_TEP : TEN_KENH, about: tep ? MO_TEP : MO_TA }))), k = new KenhTele(n, `-100${r.chats[0].id}`);
    try { const p = await n.ai(k.id); if (!tep) await n.api.invoke(new T.folders.EditPeerFolders({ folderPeers: [new T.InputFolderPeer({ peer: p, folderId: 1 })] })); await n.api.invoke(new T.account.UpdateNotifySettings({ peer: new T.InputNotifyPeer({ peer: p }), settings: new T.InputPeerNotifySettings({ muteUntil: 2147483647 }) })); } catch { /* chỉ là cho gọn danh sách chat */ } return k;
  }
  /** Kênh kho có sẵn trong tài khoản này, mới dùng nhất trước */
  static async tim(n) { const l = await n.goi(() => n.api.getDialogs({}), 180_000); return l.filter(d => d.entity?.broadcast && d.entity.creator && d.entity.title === TEN_KENH).sort((a, b) => (Number(b.date) || 0) - (Number(a.date) || 0)).map(d => new KenhTele(n, `-100${d.entity.id}`)); }
  async chu(text) { const m = await this.n.goi(async () => this.n.api.sendMessage(await this.n.ai(this.id), { message: text, formattingEntities: [], linkPreview: false })); return m.id; }
  async ghim(id) { const T = this.n.T; await this.n.goi(async () => this.n.api.invoke(new T.messages.UpdatePinnedMessage({ silent: true, peer: await this.n.ai(this.id), id }))); }
  async tep(p, ten, chu, tien = () => {}, hinh) {
    const n = this.n, m = await n.tai((cham, signal) => { const t = f => { cham(); tien(f); }; signal.addEventListener('abort', () => { t.isCanceled = true; }, { once: true }); return (async () => n.api.sendFile(await n.ai(this.id), { file: await n.tepTen(ten, p), caption: chu, formattingEntities: [], forceDocument: true, ...(hinh ? { thumb: hinh } : {}), progressCallback: t }))(); }, 3 * PHUT); return m.id;
  }
  /** Một trang tin, mới trước. off: lấy cũ hơn số này */
  async ds(off = 0, limit = 100) { const l = await this.n.goi(async () => this.n.api.getMessages(await this.n.ai(this.id), { limit, ...(off ? { offsetId: off } : {}) })); return l.map(m => ({ id: m.id, ts: m.date * 1000, chu: String(m.message || ''), size: Number(m.media?.document?.size) || 0 })); }
  /** Các tin đang ghim, mới trước */
  async dsGhim() { const T = this.n.T, l = await this.n.goi(async () => this.n.api.getMessages(await this.n.ai(this.id), { limit: 20, filter: new T.InputMessagesFilterPinned() })); return l.map(m => ({ id: m.id, chu: String(m.message || '') })); }
  async xoa(id) { await this.n.goi(async () => this.n.api.deleteMessages(await this.n.ai(this.id), [].concat(id), { revoke: true })); }
  khac(id) { return new KenhTele(this.n, id); }
  /** Kênh thứ hai trong cùng tài khoản, giữ ảnh và tệp */
  taoTep() { return KenhTele.tao(this.n, true); }
  /** Tệp của một tin trong kho, nhớ nửa giờ để đọc nhiều khúc khỏi hỏi lại */
  async media(id, moi = false) {
    const N = (this.nho ??= new Map()); let c = N.get(id); if (!c || moi || c.luc < Date.now() - 30 * PHUT) { if (N.size > 300) N.clear(); c = { luc: Date.now(), p: (async () => { const n = this.n, [m] = await n.goi(async () => n.api.getMessages(await n.ai(this.id), { ids: [id] })); if (!m?.media?.document) throw LOI(404, 'Không thấy gói này trong kho Telegram'); return m.media; })() }; N.set(id, c); c.p.catch(() => { if (N.get(id) === c) N.delete(id); }); } return c.p;
  }
  /** Số hình xem trước Telegram đang giữ cho tệp này */
  async hinh(id) { return (await this.media(id)).document.thumbs?.length || 0; }
  async co(id) { return Number((await this.media(id)).document.size); }
  /** Một khối 512 KB. Có đường tải của thư viện thì đi đường đó vì có giờ chờ và tải song song được. */
  async khoi(id, vi, moi = false) {
    const K = 512 * 1024, n = this.n, md = await this.media(id, moi);
    try {
      return await n.tai(async (_, signal) => {
        const c = n.api; if (c._media?.getFile) { const { utils, helpers } = await import('teleproto'), f = utils.getFileInfo(md); return c._media.getFile(f.dcId ?? c.session.dcId, f.location, helpers.returnBigInt(vi), K, signal); }
        for await (const b of c.iterDownload(md, { offset: vi, requestSize: K, limit: K })) return b; return Buffer.alloc(0);
      }, 40_000);
    } catch (e) { if (moi || !/FILE_REFERENCE/.test(e.errorMessage || e.message)) throw e; return this.khoi(id, vi, true); }
  }
  /** Đọc một khúc của tệp trong tin id. Telegram đòi mỗi lần đọc nằm gọn trong một khối 1 MB nên bắt đầu từ bội của 512 KB. */
  async *doc(id, off, len) {
    const K = 512 * 1024, het = off + len, hang = []; let p = Math.floor(off / K) * K, q = p;
    while (p < het) { while (hang.length < 4 && q < het) { const k = this.khoi(id, q); k.catch(() => {}); hang.push(k); q += K; } const b = await hang.shift(), a = Math.max(0, off - p), z = Math.min(b.length, het - p); if (z > a) yield b.subarray(a, z); if (b.length < K) return; p += K; }
  }
}

export class Luu {
  /** ram: thư mục dữ liệu. Phải tạo ngay sau Kho, trước khi có gì ghi vào kho. */
  constructor({ kho, khoa, dir, log = console.log, bao = () => {}, nhipNk = 10 * PHUT, nguong = 15 * GB, giu = GIU, tran = TRAN, nghiGoi = 1200, nghiCu = nghiGoi }) {
    Object.assign(this, { kho, khoa, log, bao, nhipNk, nguong, giu, tran, nghiGoi, nghiCu, goc: dir, dir: path.join(dir, 'luu') }); fs.mkdirSync(this.dir, { recursive: true, mode: 0o700 }); for (const f of fs.readdirSync(this.dir)) if (/\.(tam|db3|cu|jpg)$/.test(f)) fs.rmSync(path.join(this.dir, f), { force: true });
    // xoak: tin bị thu hồi từ lúc bật mục "xoá luôn trong kho". st: 1 là đã bỏ khỏi nhóm đọc lại, 2 là đã bỏ tệp khỏi kênh
    kho.db.exec('CREATE TABLE IF NOT EXISTS xoak(r INTEGER PRIMARY KEY, ts INT NOT NULL, st INT NOT NULL DEFAULT 0)'); if (!kho.get('tan.co') && kho.q('SELECT 1 FROM tan LIMIT 1').get()) kho.set('tan.co', true); kho.on('thuhoi', r => this.thuHoi(r));
    this.mang = null; this.tep = null; this.phien = null; this.soiHinh = new Set(); this.loi = ''; this.loiTep = ''; this.doi = 0; this.doiTep = 0; this.lanNk = Date.now(); this.lucKhoa = null; try { const g = kho.get('luu.k'); if (g) this.k = mo6(khoa.mo(g).k); } catch { this.k = null; }
    if (this.maCu) log('[lưu] kho trên Telegram còn ở dạng mã hoá của bản trước: tạm dừng cất tin và tệp mới, chọn cách cất trong Cài đặt'); else if (this.co && !kho.get('luu.ro')) kho.set('luu.ro', true); /* kho không có khoá nào thì không phải kho mã hoá */
    if (this.co) { const cot = this.dauCot(); if (!kho.get('luu.sach') || kho.get('luu.cot') !== cot) this.canAnh = true; kho.set('luu.sach', false); this.batPhien(); } this.dem();
  }
  get co() { return !!this.kho.get('luu.kenh'); }
  /** Kho còn ở dạng mã hoá của bản trước. Phần mã hoá để gửi lên không còn trong app, mà gửi dạng đọc được thì phải hỏi đã: vì vậy không ghi nhật ký, không gửi, không chuyển, không xoá gì trên đĩa. Tệp cũ vẫn mở được. */
  get maCu() { const { kho } = this; return this.co && !kho.get('luu.ro') && !!(kho.get('luu.k') || kho.get('luu.goi')); }
  /** Người dùng chọn: true là chuyển sang dạng đọc được, false là giữ như cũ và để kho tạm dừng */
  chonDang(doc) {
    if (!this.maCu) throw LOI(409, this.co ? 'Kho đã ở dạng đọc được rồi' : 'Chưa có kho'); if (!doc) { this.kho.set('luu.giu', true); return this.bao(); }
    for (const f of this.hang()) fs.rmSync(f.path, { force: true }); /* gói đang đợi còn mã hoá thì bỏ, chụp lại cả kho ở dạng đọc được */ this.kho.set('luu.ro', true); this.kho.set('luu.giu', null); this.canAnh = true; this.loi = ''; this.doi = 0; this.batPhien(); this.log('[lưu] chuyển kho sang dạng đọc được theo lựa chọn trong Cài đặt'); this.bao(); this.nhip().catch(() => {});
  }
  /** Kênh số k trong tài khoản đang giữ kho */
  kenhCua(k) { if (!this.mang) throw LOI(503, 'Telegram đang mất kết nối'); if (this.mang.id === k) return this.mang; const M = this.mang.nhanh ??= new Map(); if (!M.has(k)) M.set(k, this.mang.khac(k)); return M.get(k); }
  /** Kênh giữ ảnh và tệp, chưa có thì tạo */
  async kenhTep() { let k = this.kho.get('luu.tep'); if (!k) { const m = await this.mang.taoTep(); k = m.id; this.kho.set('luu.tep', k); this.log('[lưu] tạo kênh ảnh và tệp trên Telegram'); } return this.kenhCua(k); }
  bang() { return this.kho.db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'tim%' AND name NOT LIKE 'sqlite_%'").all().map(t => t.name).filter(t => !BO.has(t)); }
  dauCot() { return crypto.createHash('sha256').update(JSON.stringify(this.bang().sort().map(b => [b, this.kho.db.prepare(`PRAGMA table_info(${b})`).all().map(c => c.name)]))).digest('hex').slice(0, 16); }

  /* ---- nhật ký thay đổi ---- */
  batPhien() { this.tatPhien(); this.gom = new Map(); this.gomTo = 0; if (!this.maCu) this.moPhien(); }
  moPhien() { this.tatPhien(); this.lucDoi = this.soDoi(); this.phien = new Map(this.bang().map(b => [b, this.kho.db.createSession({ table: b })])); }
  tatPhien() { for (const s of this.phien?.values() || []) try { s.close(); } catch { /* đã đóng */ } this.phien = null; }
  so() { const n = (this.kho.get('luu.so') || 0) + 1; this.kho.set('luu.so', n); return n; }
  ten(so, loai) { return path.join(this.dir, `${String(so).padStart(9, '0')}.${loai}`); }
  nhan(loai, so) { return `mm2 ${loai} ${this.kho.get('luu.ai')} ${so}`; }
  soDoi() { return this.kho.q('SELECT total_changes() n').get().n; }
  /** Lấy thay đổi ra từng ít một khi kho đang bị ghi dồn (đọc lại tin cũ, lấy tin từ điện thoại): để dồn vài chục nghìn dòng rồi mới lấy một lần thì app đứng cả nửa phút. Các khúc nối đuôi nhau vẫn là một nhật ký đúng dạng. */
  gomNk(it = 1500) {
    if (!this.phien || this.soDoi() - this.lucDoi < it) return; if (it && this.canAnh) return this.batPhien(); /* sắp chụp lại cả kho thì khỏi gom */ const { kho } = this, mess = !!kho.q("SELECT 1 FROM acc WHERE kind='mess' LIMIT 1").get(), tan = locTan(kho); for (const [b, s] of this.phien) { let x = s.changeset(); const loc = mess || b === 'ngchu'; /* ghi chú về người trên Messenger còn lại cả khi đã gỡ tài khoản */ if ((loc || tan) && x.length) try { if (loc) x = locNk(z => kho.q(z), b, x); if (tan && x.length) x = tan.nk(b, x); } catch (e) { this.log(`[lưu] lọc chuyện riêng khỏi bảng ${b}: ${e.message}`); x = ''; if (!(this.lucHong > Date.now() - 864e5)) { this.lucHong = Date.now(); this.canAnh = true; } } if (x.length) { if (!this.gom.has(b)) this.gom.set(b, []); this.gom.get(b).push(Buffer.from(x)); this.gomTo += x.length; } } this.moPhien(); if (it && this.gomTo > 200 * MB) { this.canAnh = true; this.batPhien(); }
  }
  /** Gom mọi thay đổi từ lần trước thành một tệp trên đĩa, đợi gửi. Phần lấy thay đổi chạy liền một mạch để không lọt gì, phần nén thì đẩy ra ngoài cho app khỏi khựng (lien: nén tại chỗ, lúc sắp tắt). */
  ghiNk(lien = true) {
    if (!this.phien) return false; const { kho } = this, mess = !!kho.q("SELECT 1 FROM acc WHERE kind='mess' LIMIT 1").get(); this.gomNk(0); const tan = locTan(kho); if (this.locLai && tan) for (const [b, l] of this.gom) { const m = l.map(x => tan.nk(b, x)).filter(x => x.length); if (m.length) this.gom.set(b, m); else this.gom.delete(b); } /* khúc gom trước lúc tin bị thu hồi */ this.locLai = false; const cs = {}, to = this.gomTo; for (const [b, l] of this.gom) cs[b] = ma6(l.length > 1 ? Buffer.concat(l) : l[0]);
    const cu = this.kvCu, moi = new Map(kho.q('SELECT k,v FROM kv').all().filter(x => !BI_MAT.test(x.k) && !(mess && KV_MESS.test(x.k))).map(x => [x.k, x.v])), kv = {}; for (const [k, v] of moi) if (!cu || cu.get(k) !== v) kv[k] = tan ? tan.chuoi(v) : v; if (cu) for (const k of cu.keys()) if (!moi.has(k)) kv[k] = null;
    const acc = kho.q("SELECT id,kind,name,who,ai FROM acc WHERE kind<>'mess' ORDER BY id").all(), ja = JSON.stringify(acc); this.lanNk = Date.now(); if (!to && cu && !Object.keys(kv).length && ja === this.accCu) return false;
    const so = this.so(), f = this.ten(so, 'nk'), j = JSON.stringify({ v: 1, so, ts: Date.now(), kv, acc: ja === this.accCu ? undefined : acc, cs }), ghi = b => { fs.writeFileSync(`${f}.tam`, b, { mode: 0o600 }); fs.renameSync(`${f}.tam`, f); }, d = { ghi: () => ghi(zlib.gzipSync(j, { level: 4 })) };
    if (lien) d.ghi(); this.kvCu = moi; this.accCu = ja; this.batPhien(); if (lien) return true; this.dangNk = d; return new Promise((ok, ko) => zlib.gzip(j, { level: 4 }, (e, b) => { try { if (e) throw e; if (this.dangNk === d) { ghi(b); this.dangNk = null; } ok(true); } catch (l) { this.dangNk = null; this.canAnh = true; ko(l); } }));
  }
  /** Chụp toàn bộ kho. Nhật ký cũ hơn bản chụp không còn cần nữa. */
  async chup() {
    if (this.dangAnh) return; const so = this.so(), tam = path.join(this.dir, `${so}.db3`), f = this.ten(so, 'db'); this.dangAnh = so; this.canAnh = false; this.batPhien(); this.kvCu = null; this.accCu = null; this.kho.set('luu.cot', this.dauCot());
    try { await backup(this.kho.db, tam); const so1 = b => this.kho.q(`SELECT r FROM ${b}`).all().map(x => x.r); await this.tho({ viec: 'goi', db: tam, ra: `${f}.tam`, tan: so1('tan'), xoa: so1('xoak') }); fs.renameSync(`${f}.tam`, f); for (const x of this.hang()) if (x.so < so) fs.rmSync(x.path, { force: true }); this.kho.set('luu.lanAnh', Date.now()); this.log(`[lưu] chụp dữ liệu: ${(fs.statSync(f).size / MB).toFixed(1)} MB`); } catch (e) { this.canAnh = true; throw e; } finally { fs.rmSync(tam, { force: true }); fs.rmSync(`${f}.tam`, { force: true }); this.dangAnh = 0; }
  }
  tho(d, tien = () => {}) { return new Promise((ok, ko) => { const w = new Worker(new URL('./tho-luu.mjs', import.meta.url), { workerData: { ...d, k: this.k }, execArgv: ['--no-warnings'] }); let xong = false; w.on('message', m => { if (m.tien) tien(m.tien); else { xong = true; m.loi ? ko(new Error(m.loi)) : ok(m.kq); } }); w.on('error', ko); w.on('exit', () => { if (!xong) ko(new Error('tiến trình phụ dừng giữa chừng')); }); }); }
  hang() { return fs.readdirSync(this.dir).map(f => /^(\d{9})\.(db|nk)$/.exec(f)).filter(Boolean).map(m => ({ so: Number(m[1]), loai: m[2], path: path.join(this.dir, m[0]) })).sort((a, b) => a.so - b.so); }
  /** Gửi các tệp đang đợi, đúng thứ tự */
  async day1() {
    for (const f of this.hang()) { if (this.dung || !this.mang || (this.dangAnh && f.so > this.dangAnh)) return; const n = fs.statSync(f.path).size; const db = f.loai === 'db', id = await this.mang.tep(f.path, `mot-moi-${ngayVN(Date.now())}-${f.so}.${db ? 'db' : 'json'}.gz`, `${this.nhan(f.loai, f.so)}\n${db ? 'Bản chụp toàn bộ tin và việc' : 'Thay đổi từ lần lưu trước'}`); if (db) this.kho.set('luu.anh', { so: f.so, id, ts: Date.now(), b: n }); fs.rmSync(f.path, { force: true }); this.kho.set('luu.luc', Date.now()); this.loi = ''; }
  }

  /* ---- tệp ---- */
  /** Tệp chưa cất: nhỏ trước, tệp to để sau cùng. Tin tự xoá thì không cất. */
  cho(limit = 20) { return this.kho.q(`SELECT t.r,t.i,t.path,t.size ${CHUA} AND t.size<=? ORDER BY t.size>?,m.ts DESC LIMIT ?`).all(TO, 64 * MB, limit); }
  dem() {
    const { kho } = this, a = kho.q(`SELECT count(*) n,COALESCE(sum(t.size),0) b ${CHUA}`).get(), c = kho.q('SELECT count(*) n,COALESCE(sum(len),0) b,COALESCE(sum(chac>0),0) k,COALESCE(sum(ro=0 AND chac<>-1),0) cu,COALESCE(sum(CASE WHEN ro=0 AND chac<>-1 THEN len END),0) cuB FROM luu').get(), v = kho.q("SELECT count(*) n,COALESCE(sum(size),0) b FROM tep WHERE st='ok' AND path IS NOT NULL").get();
    this.so1 = { con: a.n, conB: a.b, n: c.n, b: c.b, chac: c.k, cu: c.cu, cuB: c.cuB, vps: v.n, vpsB: v.b, xa: kho.q('SELECT (SELECT count(*) FROM luu l CROSS JOIN tep t ON t.r=l.r AND t.i=l.i)-(SELECT count(*) FROM tep t CROSS JOIN luu l ON l.r=t.r AND l.i=t.i WHERE t.path IS NOT NULL) n').get().n }; return this.so1;
  }
  /** Tên tệp và lời ghi đi kèm: mở kênh ra là biết của ai, lúc nào, và tìm được theo tên. Cuộc đang ẩn thì không ghi tên. */
  nhanTep(r, i, p) {
    const { kho } = this, m = kho.q('SELECT m.conv,m.ts,m.kind,m.who,m.uid,m.self,m.text,m.x,c.name,c.kin,a.name nick FROM msg m LEFT JOIN conv c ON c.id=m.conv LEFT JOIN acc a ON a.id=c.acc WHERE m.r=?').get(r), t = kho.q('SELECT name,mime FROM tep WHERE r=? AND i=?').get(r, i), d = new Date((m?.ts || Date.now()) + 252e5).toISOString(), x = JSON.parse(m?.x || '{}');
    const that = String(t?.name || x.files?.[i]?.name || x.name || '').replace(/[\\/\p{Cc}\p{Cf}]+/gu, '_').trim(), goc = m?.kin || that === 'Tệp' ? '' : that, duoi = path.extname(that) || DUOI[t?.mime] || doanDuoi(p) || path.extname(p).replace(/^\.(cu|bin)$/, ''), than = goc ? path.basename(goc, path.extname(goc)) : `${{ photo: 'anh', video: 'video', voice: 'ghi-am', call: 'ghi-am' }[m?.kind] || 'tep'}-${d.slice(0, 10)}-${d.slice(11, 19).replaceAll(':', '')}`;
    const ten = `${than.slice(0, 100)}${duoi.slice(0, 12)}`, ai = m?.self ? 'Tôi' : m?.who || kho.tenOf(m?.conv.split(':')[0], m?.uid) || '', chu = m?.kin ? '' : m?.kind === 'mail' ? x.sub || '' : m?.kind === 'call' ? 'Ghi âm cuộc gọi' : m?.text && !String(x.name || '').startsWith(m.text) ? m.text : '';
    return { ten, chu: m ? [`${m.nick || 'Tài khoản'} · ${m.kin ? 'Cuộc trò chuyện đang ẩn' : m.name || 'Chưa rõ tên'}`, `${m.kin || !ai ? '' : `${ai}, `}${d.slice(11, 16)} ${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`, chu].filter(Boolean).join('\n').slice(0, 1000) : 'Tệp của app Một mối' };
  }
  async bam(p) { const h = crypto.createHash('sha256'); let n = 0; for await (const b of fs.createReadStream(p)) { h.update(b); n += b.length; } return { sha: h.digest('hex'), n }; }
  /** Gửi một tệp lên kênh ảnh và tệp. Trả về { k, tg }. */
  async guiLen(r, i, p, size) {
    const K = await this.kenhTep(), { ten, chu } = this.nhanTep(r, i, p), b = i === 0 ? await this.hinhNho?.(r).catch(() => null) : null, hinh = b ? path.join(this.dir, 'hinh.jpg') : undefined; let luc = 0; if (b) fs.writeFileSync(hinh, b, { mode: 0o600 });
    try { const tg = await K.tep(p, ten, chu, f => { this.dangGui = { n: 1, b: size, pt: Math.round(f * 100) }; if (Date.now() - luc > 3000) { luc = Date.now(); this.bao(); } }, hinh);
      const loai = b ? 'có gửi kèm' : /\.(jpe?g|png)$/i.test(ten) ? 'không gửi kèm' : ''; if (loai && !this.soiHinh.has(loai)) { this.soiHinh.add(loai); this.log(`[lưu] ảnh xem trước của tệp trên Telegram, ${loai}: ${await K.hinh(tg).catch(() => 'không đọc được')} cỡ`); }
      return { k: K.id, tg }; } finally { this.dangGui = null; if (b) fs.rmSync(hinh, { force: true }); }
  }
  /** Tải ngược một tệp vừa gửi, so từng byte. Dài hơn hay ngắn hơn cũng là sai. */
  async khop(k, tg, len, sha) { const h = crypto.createHash('sha256'); let n = 0; const K = this.kenhCua(k); if (await K.co(tg) !== len) return false; await conChay(async cham => { for await (const b of K.doc(tg, 0, len)) { h.update(b); n += b.length; cham(); } }, 3 * PHUT); return n === len && h.digest('hex') === sha; }
  /** Gửi tệp mới kế tiếp. Trả null nếu không còn gì để gửi. */
  async guiMoi() {
    for (const t of this.cho()) {
      if (!fs.existsSync(t.path)) { this.kho.q("UPDATE tep SET st='loi',path=NULL,tries=0 WHERE r=? AND i=?").run(t.r, t.i); continue; }
      const { sha, n } = await this.bam(t.path); if (!n) { this.kho.q('UPDATE tep SET size=0 WHERE r=? AND i=?').run(t.r, t.i); continue; } const g = await this.guiLen(t.r, t.i, t.path, n), ts = Date.now();
      this.kho.q('INSERT OR REPLACE INTO luu(r,i,k,tg,off,len,sha,ts,chac,ro) VALUES(?,?,?,?,0,?,?,?,0,1)').run(t.r, t.i, g.k, g.tg, n, sha, ts); this.kho.set('luu.luc', ts); return this.kho.q('SELECT * FROM luu WHERE r=? AND i=?').get(t.r, t.i);
    } return null;
  }
  /** Tệp nằm ngoài tin nhắn (ảnh của tin nhanh, lib/mau.mjs): mỗi lượt một tệp, gửi lên kênh ảnh và tệp, tải ngược về so từng byte rồi mới ghi là đã cất. Bản trên máy chủ vẫn giữ. Trả false nếu không còn gì để gửi. */
  async guiRieng() {
    const t = this.rieng?.ke(); if (!t) return false; const { sha, n } = await this.bam(t.path), K = await this.kenhTep(), tg = await K.tep(t.path, t.ten, t.chu); let ok = false;
    try { ok = await this.khop(K.id, tg, n, sha); } finally { if (!ok) await K.xoa(tg).catch(e => this.log(`[lưu] xoá bản hỏng: ${e.message}`)); } if (!ok) throw LOI(502, 'Tệp vừa gửi tải ngược về không khớp, app sẽ gửi lại');
    if (this.rieng.daCat(t, { k: K.id, tg, len: n, sha })) this.kho.set('luu.luc', Date.now()); else await K.xoa(tg).catch(() => {}); /* bị bỏ ngay lúc đang gửi */ return true;
  }
  coKho(r, i = 0) { const l = this.kho.q('SELECT ro FROM luu WHERE r=? AND i=?').get(r, i); return !!l && (!!l.ro || !!this.k); }
  /** Lấy một tệp từ kho Telegram về đường dẫn dich. Trả false nếu kho không có. Sai một byte cũng coi là hỏng. tien(đã tải, tất cả) */
  async lay(r, i, dich, tien = () => {}) {
    const l = this.kho.q('SELECT * FROM luu WHERE r=? AND i=?').get(r, i); if (!l || (!l.ro && !this.k)) return false; return this.keo(l, dich, tien, !l.ro && giaiMa(this.k, `mm1 tep ${r}:${i}`, l.len));
  }
  /** Tải một tệp đã cất về dich, so mã băm rồi mới đặt vào chỗ. l: { k, tg, off, len, sha } */
  async keo(l, dich, tien = () => {}, giai = null) {
    if (!this.mang) throw new Error('Telegram đang mất kết nối'); const M = this.kenhCua(l.k), h = crypto.createHash('sha256'), tam = `${dich}.${process.pid}.part`; let n = 0;
    try { await conChay((cham, signal) => pipeline(...[Readable.from(M.doc(l.tg, l.off || 0, l.len)), giai, async function* (s) { for await (const b of s) { h.update(b); n += b.length; cham(); tien(n, l.len); yield b; } }, fs.createWriteStream(tam, { mode: 0o600 })].filter(Boolean), { signal }), 3 * PHUT); if (h.digest('hex') !== l.sha) throw new Error('tệp trong kho không khớp'); fs.renameSync(tam, dich); return true; } catch (e) { fs.rmSync(tam, { force: true }); throw e; }
  }
  /** So một tệp đã gửi với bản gốc trước khi dám xoá bản trên máy chủ */
  async kiem(d) {
    let ok; try { ok = await this.khop(d.k, d.tg, d.len, d.sha); } catch (e) { if (e.st !== 404) throw e; this.log(`[lưu] tệp ${d.r}:${d.i} không còn trên Telegram`); ok = null; }
    if (ok) { this.kho.q('UPDATE luu SET chac=? WHERE r=? AND i=? AND tg=?').run(Date.now(), d.r, d.i, d.tg); return true; }
    if (ok === false) { this.log(`[lưu] tệp ${d.r}:${d.i} tải ngược về không khớp, gửi lại`); await this.kenhCua(d.k).xoa(d.tg).catch(e => this.log(`[lưu] xoá bản hỏng: ${e.message}`)); } this.boGoi('r=? AND i=?', d.r, d.i); return false;
  }
  /** Bỏ ghi nhận đã cất để gửi lại, chỉ với tệp còn bản trên máy chủ. Tệp không còn bản nào khác thì đánh dấu để khỏi kiểm hoài. */
  boGoi(w, ...a) { const C = 'EXISTS (SELECT 1 FROM tep t WHERE t.r=luu.r AND t.i=luu.i AND t.path IS NOT NULL)'; this.kho.q(`DELETE FROM luu WHERE ${w} AND ${C}`).run(...a); this.kho.q(`UPDATE luu SET chac=-1 WHERE ${w} AND NOT ${C}`).run(...a); }

  /* ---- tin đã thu hồi, chỉ khi người dùng bật ---- */
  /** Bật thì từ lúc đó tin bị thu hồi mới vào sổ xoak. Tắt thì thôi xoá; tin nào chưa kịp đụng tới thì bỏ khỏi sổ, coi như chưa từng bật. */
  datXoa(bat) { this.kho.set('xoakho', bat); if (!bat) this.kho.q('DELETE FROM xoak WHERE st=0').run(); }
  /** Gọi trước khi chữ trong app bị xoá, để bỏ luôn chữ của tin đó trong sổ gửi */
  thuHoi(r) {
    const { kho } = this; if (!kho.get('xoakho') || kho.q('SELECT 1 FROM tan WHERE r=?').get(r)) return; const m = kho.q('SELECT conv,self,text,x FROM msg WHERE r=?').get(r); if (!m) return;
    if (!kho.q('INSERT OR IGNORE INTO xoak(r,ts) VALUES(?,?)').run(r, Date.now()).changes) return; if (this.gom?.size) this.locLai = true; this.sangTen(r, m.x);
    if (m.self && m.text) kho.q("UPDATE gui SET text='',x='{}' WHERE conv=? AND st='xong' AND (text=? OR length(?2)>800 AND instr(text,?2)>0)").run(m.conv, m.text);
  }
  /** Có tin khác cùng tệp mà không có bản riêng (lib/tep.mjs mượn bản của nhau) thì tệp đã cất sang tên cho tin đó, không xoá. Gói mã hoá cũ gắn với số tin nên không sang tên được, chỉ báo là phải giữ. */
  sangTen(r, x) {
    const { kho } = this, t = kho.q('SELECT t.size,t.name,l.ro FROM luu l JOIN tep t ON t.r=l.r AND t.i=0 WHERE l.r=? AND l.i=0').get(r), ten = JSON.parse(x).name || t?.name; if (!(t?.size > 0) || !ten) return false;
    const kia = kho.q("SELECT t.r FROM tep t CROSS JOIN msg m ON m.r=t.r WHERE t.i=0 AND t.size=? AND t.r<>? AND t.path IS NULL AND m.kind='file' AND m.del=0 AND json_extract(m.x,'$.name')=? AND NOT EXISTS (SELECT 1 FROM luu u WHERE u.r=t.r AND u.i=0) AND NOT EXISTS (SELECT 1 FROM xoak z WHERE z.r=t.r) ORDER BY m.ts DESC LIMIT 1").get(t.size, r, ten)?.r;
    if (kia && t.ro) { kho.q('UPDATE luu SET r=? WHERE r=? AND i=0').run(kia, r); kho.q("UPDATE tep SET st='ok' WHERE r=? AND i=0").run(kia); } return !!kia;
  }
  /** Bỏ tệp của tin đã thu hồi khỏi kênh. Kênh không còn vào được thì chỉ bỏ khỏi sổ. */
  async xoaTep() {
    const { kho } = this; if (!kho.get('xoakho') || Date.now() < (this.doiXoa || 0)) return;
    for (const { r, x } of kho.q('SELECT k.r,m.x FROM xoak k CROSS JOIN msg m ON m.r=k.r WHERE k.st&2=0 ORDER BY k.r LIMIT 50').all()) { // xoá tài khoản, gộp tin thì dòng không còn, bỏ qua
      const giu = this.sangTen(r, x);
      for (const l of kho.q('SELECT i,k,tg FROM luu WHERE r=?').all(r)) if (l.i || !giu) {
        if (this.dung || !this.mang || !kho.get('xoakho')) return;
        if (!kho.q('SELECT 1 FROM luu WHERE k=? AND tg=? AND (r<>? OR i<>?) LIMIT 1').get(l.k, l.tg, r, l.i)) { await this.kenhCua(l.k).xoa(l.tg).catch(e => { if (!/CHANNEL_(INVALID|PRIVATE)|PEER_ID_INVALID/.test(e.errorMessage || '') && ([kho.get('luu.kenh'), kho.get('luu.tep')].includes(l.k) || !/^Không tìm thấy/.test(e.message))) throw e; this.log(`[lưu] tệp của tin thu hồi ${r}:${l.i} nằm ở kênh không còn vào được`); }); await NGU(this.nghiGoi); } kho.q('DELETE FROM luu WHERE r=? AND i=? AND tg=?').run(r, l.i, l.tg);
      } kho.q('UPDATE xoak SET st=st|2 WHERE r=?').run(r);
    }
  }

  /* ---- chuyển kho mã hoá cũ sang dạng đọc được ---- */
  /** Tải gói cũ kế tiếp về đĩa, tin cũ nhất trước để kênh xếp theo đúng thứ tự thời gian. Trả null khi không còn gói nào. */
  async taiGoiCu() {
    const g = this.kho.q('SELECT l.k,l.tg,max(l.off+l.len) z,avg(m.ts) t FROM luu l LEFT JOIN msg m ON m.r=l.r WHERE l.ro=0 AND l.chac<>-1 GROUP BY l.k,l.tg ORDER BY t LIMIT 1').get(); if (!g) return null;
    if ((this.tep?.trong() ?? Infinity) < 2 * g.z + 3 * GB) { this.doiCu = Date.now() + 10 * PHUT; this.log('[lưu] ổ đĩa đang chật, chưa chuyển tiếp tệp cũ'); return null; } const p = path.join(this.dir, 'goi.cu'); let n = 0;
    try { await conChay((cham, signal) => pipeline(Readable.from(this.kenhCua(g.k).doc(g.tg, 0, g.z)), async function* (s) { for await (const b of s) { n += b.length; cham(); yield b; } }, fs.createWriteStream(p, { mode: 0o600 }), { signal }), 3 * PHUT); } catch (e) { fs.rmSync(p, { force: true }); if (e.st !== 404) throw e; n = -1; }
    if (n !== g.z) { fs.rmSync(p, { force: true }); if (n !== -1) throw LOI(502, 'Gói cũ tải về bị thiếu, app sẽ tải lại'); this.log(`[lưu] gói cũ ${g.tg} không còn trên Telegram`); this.boGoi('k=? AND tg=? AND ro=0', g.k, g.tg); return this.taiGoiCu(); } return { ...g, p };
  }
  /** Chuyển một tệp: mở khoá, so mã băm, gửi lên dạng đọc được, tải ngược về so lại rồi mới đổi sổ. Cả gói xong thì xoá gói cũ. Trả false khi không còn gì để làm. */
  async chuyen1() {
    if (!this.k || Date.now() < (this.doiCu || 0)) return false; const { kho } = this, g = (this.goiCu ??= await this.taiGoiCu()); if (!g) return false;
    const d = kho.q('SELECT l.* FROM luu l LEFT JOIN msg m ON m.r=l.r WHERE l.k=? AND l.tg=? AND l.ro=0 AND l.chac<>-1 ORDER BY m.ts,l.off LIMIT 1').get(g.k, g.tg), con = () => kho.q('SELECT 1 FROM luu WHERE k=? AND tg=? LIMIT 1').get(g.k, g.tg);
    if (!d) { if (!con()) await this.kenhCua(g.k).xoa(g.tg); fs.rmSync(g.p, { force: true }); this.goiCu = null; return true; }
    const tam = path.join(this.dir, 'chuyen.cu'), h = crypto.createHash('sha256'); let n = 0;
    try {
      try { await pipeline(fs.createReadStream(g.p, { start: d.off, end: d.off + d.len - 1 }), giaiMa(this.k, `mm1 tep ${d.r}:${d.i}`, d.len), async function* (s) { for await (const b of s) { h.update(b); n += b.length; yield b; } }, fs.createWriteStream(tam, { mode: 0o600 })); if (h.digest('hex') !== d.sha) throw new Error('không khớp'); }
      catch (e) { if (['ENOSPC', 'EIO', 'ENOENT'].includes(e.code)) { this.goiCu = null; throw e; } this.log(`[lưu] tệp cũ ${d.r}:${d.i} không mở được: ${e.message}`); this.boGoi('r=? AND i=?', d.r, d.i); return true; }
      if (!n) { kho.q('DELETE FROM luu WHERE r=? AND i=? AND ro=0').run(d.r, d.i); return true; } // tệp rỗng thì Telegram không nhận, mà cũng không có gì để giữ
      const m = await this.guiLen(d.r, d.i, tam, n); let ok = false; try { ok = await this.khop(m.k, m.tg, n, d.sha); } finally { if (!ok) await this.kenhCua(m.k).xoa(m.tg).catch(() => {}); } if (!ok) throw LOI(502, 'Tệp vừa chuyển tải ngược về không khớp, app sẽ làm lại');
      if (!kho.q('UPDATE luu SET k=?,tg=?,off=0,len=?,ts=?,chac=?,ro=1 WHERE r=? AND i=? AND ro=0').run(m.k, m.tg, n, Date.now(), Date.now(), d.r, d.i).changes) await this.kenhCua(m.k).xoa(m.tg); /* tệp vừa bị xoá trong lúc chuyển */ this.nghiCu = Math.max(this.nghiGoi, this.nghiCu * 0.98); return true;
    } catch (e) { const s = Number(e.seconds) || 0; if (!s) throw e; this.doiCu = Date.now() + (s + 20) * 1000; this.nghiCu = Math.min(12_000, this.nghiCu * 1.6); this.log(`[lưu] Telegram bắt đợi ${s} giây, chuyển tệp cũ chậm lại còn ${Math.round(this.nghiCu / 100) / 10} giây một tệp`); return false; } finally { fs.rmSync(tam, { force: true }); }
  }
  /** Xoá bản tạm trên máy chủ của những tệp đã so khớp trên Telegram: hết hạn giữ, hoặc nhiều quá mức. Chữ trong tệp và ảnh nhỏ phải làm xong trước đã. */
  async don() {
    const { kho, tep } = this; if (!tep || !this.mang || this.dangDon) return 0; /* Telegram giữ kho đang đứt thì không xoá gì */ this.dangDon = true; let n = 0; const goc = path.resolve(tep.dir) + path.sep;
    try {
      const nay = Date.now(), chat = tep.trong() < this.nguong, L = kho.q("SELECT t.r,t.i,t.path,t.size,t.ts,m.kind FROM tep t JOIN msg m ON m.r=t.r JOIN luu l ON l.r=t.r AND l.i=t.i LEFT JOIN boc b ON b.r=t.r WHERE t.st='ok' AND t.path IS NOT NULL AND l.k IN (?,?) AND l.chac>0 AND (b.r IS NOT NULL OR m.kind NOT IN ('file','mail'))").all(kho.get('luu.kenh'), kho.get('luu.tep') || '').map(t => ({ ...t, luc: Math.max(t.ts || 0, tep.mo?.get(`${t.r}:${t.i}`) || 0) })).filter(t => t.luc < nay - Math.min(VUA, this.giu)).sort((a, b) => a.luc - b.luc);
      let tong = L.reduce((x, t) => x + (t.size || 0), 0);
      for (const t of L) {
        if (this.dung || !this.mang) break; if (!chat && t.luc > nay - this.giu && tong <= this.tran) break; if (!path.resolve(t.path).startsWith(goc)) continue; // tệp ngoài kho riêng (của bot) thì không bao giờ xoá
        if (t.i === 0 && ['photo', 'video', 'file'].includes(t.kind)) await this.anhNho?.(t.r, t.kind); if ((tep.mo?.get(`${t.r}:${t.i}`) || 0) > t.luc) continue;
        try { fs.rmSync(t.path, { force: true }); } catch { continue; } kho.q('UPDATE tep SET path=NULL WHERE r=? AND i=? AND path=?').run(t.r, t.i, t.path); tep.mo?.delete(`${t.r}:${t.i}`); tong -= t.size || 0; n++;
      }
      if (n) this.log(`[lưu] xoá ${n} bản tạm trên máy chủ, bản đầy đủ nằm trên Telegram`);
    } finally { this.dangDon = false; } return n;
  }
  /** Đường riêng cho tệp: gửi một tệp, tải ngược về so, xoá bản tạm, rồi tới tệp sau. Hết tệp mới thì chuyển tệp cũ. Tin nhắn đi đường khác nên không phải đợi. */
  async chayTep() {
    if (!this.co || this.maCu || this.dangTep || this.dung) return; this.dangTep = true; let cu = 0;
    try {
      while (!this.dung && this.mang && Date.now() >= Math.max(this.doi, this.doiTep)) {
        await this.xoaTep().catch(e => { if (e.seconds) throw e; this.doiXoa = Date.now() + 36e5; this.log(`[lưu] xoá tệp của tin thu hồi: ${e.errorMessage || e.message}`); });
        if (cu % 8 === 0) { const d = await this.guiMoi() || this.kho.q('SELECT * FROM luu WHERE ro=1 AND chac=0 LIMIT 1').get(); if (d) { if (!(await this.kiem(d))) throw LOI(502, 'Tệp vừa gửi tải ngược về không khớp, app sẽ gửi lại'); this.loiTep = ''; await this.don(); this.dem(); this.bao(); cu = 0; await NGU(this.nghiGoi); continue; } if (await this.guiRieng()) { this.loiTep = ''; this.bao(); cu = 0; await NGU(this.nghiGoi); continue; } }
        if (!(await this.chuyen1())) break; this.loiTep = ''; if (++cu % 16 === 0) { await this.don(); this.dem(); this.bao(); } await NGU(this.nghiCu);
      }
    } catch (e) { const s = Number(e.seconds) || 0; this.doiTep = Date.now() + (s ? (s + 5) * 1000 : 2 * PHUT); this.loiTep = e.st ? e.message : loiTg(e); this.log(`[lưu] tệp: ${e.errorMessage || e.message}`); } finally { this.dangTep = false; if (!this.dung) { await this.don().catch(e => this.log(`[lưu] dọn: ${e.message}`)); this.dem(); this.bao(); } }
  }

  /* ---- nhịp ---- */
  /** Gọi mỗi phút: ghi nhật ký, gửi đi, rồi cho đường tệp chạy tiếp */
  async nhip(gap = false) {
    if (!this.co || this.dangNhip || this.dung) return; this.dangNhip = true;
    try {
      if (this.maCu) { this.dem(); if (this.mang && Date.now() >= this.doi) { await this.guiDau(); this.loi = ''; } return; }
      const cho = this.hang(); if (cho.reduce((n, f) => n + fs.statSync(f.path).size, 0) > GB) { for (const f of cho) fs.rmSync(f.path, { force: true }); this.canAnh = true; }
      /* phần khác của app mở lên sau mới thêm bảng thì lúc dựng ở trên chưa thấy: xét lại một lần, thiếu bảng trong bản chụp thì nhật ký của bảng đó không áp vào đâu được */ if (!this.daCot) { this.daCot = true; if (this.kho.get('luu.cot') !== this.dauCot()) this.canAnh = true; }
      if (this.canAnh || (this.kho.get('luu.lanAnh') || 0) < Date.now() - 7 * 864e5) await this.chup(); else if (gap || this.gomTo > 32 * MB || Date.now() - this.lanNk >= this.nhipNk) await this.ghiNk(false);
      if (!this.mang || Date.now() < this.doi) return; await this.guiDau(); await this.day1(); this.chayTep();
    } catch (e) { const s = Number(e.seconds) || 0; this.doi = Date.now() + (s ? (s + 5) * 1000 : 2 * PHUT); this.loi = e.st ? e.message : loiTg(e); this.log(`[lưu] ${e.errorMessage || e.message}`); } finally { this.dangNhip = false; this.bao(); }
  }
  /** Đợi việc đang dở xong, tối đa ms */
  async ngot(ms = 1500) { this.dung = true; const h = Date.now() + ms; while ((this.dangNhip || this.dangTep || this.dangAnh) && Date.now() < h) await NGU(10); }
  /** Trước khi tắt: ghi nốt nhật ký ra đĩa để lần sau khỏi chụp lại từ đầu */
  tat() { this.dung = true; try { this.dangNk?.ghi(); this.dangNk = null; if (this.co && this.phien && !this.canAnh && !this.dangAnh) { this.ghiNk(); this.kho.set('luu.sach', true); } } catch (e) { this.log(`[lưu] ${e.message}`); } this.tatPhien(); }

  /* ---- dấu của kho ---- */
  /** Còn tệp mã hoá thì tin ghim là tin giữ khoá. Chuyển hết rồi thì ghim tin đánh dấu kho mở được ngay, khỏi mật khẩu. */
  async guiDau() {
    const { kho } = this, k = this.mang.id; const g = kho.get('luu.goi'); if (this.k && (this.so1.cu || this.maCu) && g) { if (!g.cho) return; const { cho: _, id: cu, ...x } = g, id = await this.mang.chu(`mm1 khoa ${JSON.stringify(x)}`); await this.mang.ghim(id).catch(e => this.log(`[lưu] ghim: ${e.message}`)); kho.set('luu.goi', { ...x, id }); if (cu) await this.mang.xoa(cu).catch(e => this.log(`[lưu] khoá cũ: ${e.message}`)); return; }
    if (this.maCu || kho.get('luu.dau')?.k === k) return; const id = await this.mang.chu('mm2 kho\nKho dữ liệu của app Một mối, không mã hoá. Đăng nhập Telegram này trong app là dựng lại được. Ảnh và tệp nằm ở kênh Một mối, ảnh và tệp.'); await this.mang.ghim(id).catch(e => this.log(`[lưu] ghim: ${e.message}`)); kho.set('luu.dau', { k, id }); if (this.k) { this.canAnh = true; this.log('[lưu] đã chuyển hết tệp cũ sang dạng đọc được'); }
  }
  /** Đổi mật khẩu app khi còn tệp mã hoá thì khoá lại kho cũ theo mật khẩu mới, mã khôi phục giữ nguyên */
  async theoMk(mk) { const { kho } = this, dau = kho.get('mk'), g = kho.get('luu.goi'); if (!this.co || !this.k || !(this.so1.cu || this.maCu) || !g || kho.get('luu.mkb') === dau) return; const p = boc(await scrypt(mk, Buffer.concat([mo6(g.m), Buffer.from('p')])), this.k); kho.set('luu.goi', { ...g, p, t: Date.now(), cho: true }); kho.set('luu.mkb', dau); if (this.mang) this.guiDau().catch(e => this.log(`[lưu] ${e.message}`)); }

  /* ---- nối với Telegram ---- */
  /** Một tài khoản Telegram vừa nối: là chỗ đang giữ kho thì chạy tiếp, chưa có kho thì xem trong đó có kho cũ không */
  async vao(kenh, uid, { tim }) {
    if (this.co) { if (this.kho.get('luu.uid') === uid) { this.mang = kenh(this.kho.get('luu.kenh')); this.doi = 0; this.bao(); this.nhip().catch(() => {}); } return; }
    if (this.dangTim) return; this.dangTim = true; this.bao(); try { this.cu = null; for (const k of await tim()) { const g = await this.docKhoa(k); if (g) { this.cu = { k, uid, g, ...(await this.xem(k)) }; break; } } this.daTim = uid; } catch (e) { this.loi = loiTg(e); this.log(`[lưu] tìm kho cũ: ${e.errorMessage || e.message}`); } finally { this.dangTim = false; this.bao(); }
  }
  ra(uid) { if (this.kho.get('luu.uid') === uid) this.mang = null; if (this.cu?.uid === uid) this.cu = null; this.bao(); }
  /** Tìm tin đánh dấu kho: thường đang ghim, không thì dò các tin mới nhất tới cũ nhất */
  async docKhoa(k) {
    for (const m of await k.dsGhim().catch(() => [])) { const g = docDau(m); if (g) return g; }
    let off = 0; for (;;) { const l = await k.ds(off, 100); if (!l.length) return null; for (const m of l) { const g = docDau(m); if (g) return g; } off = l.at(-1).id; if (off <= 1) return null; }
  }
  /** Bản chụp mới nhất và các nhật ký sau nó */
  async xem(k) {
    let off = 0, db = null; const nk = []; for (;;) { const l = await k.ds(off, 100); for (const m of l) { const x = /^mm([12]) (db|nk) (\w+) (\d+)(?=\n|$)/.exec(m.chu); if (!x) continue; const o = { id: m.id, ts: m.ts, size: m.size, ai: x[3], so: Number(x[4]), ro: x[1] === '2', aad: m.chu }; if (x[2] === 'nk') nk.push(o); else { db = o; break; } } if (db || !l.length || l.at(-1).id <= 1) break; off = l.at(-1).id; }
    if (!db) return { db: null, nk: [] }; const s = nk.filter(n => n.ai === db.ai && n.so > db.so).sort((a, b) => a.so - b.so || a.id - b.id).filter((n, i, a) => a[i - 1]?.so !== n.so); return { db, nk: s, luc: s.at(-1)?.ts || db.ts };
  }
  datKho(k, uid, kenh, g, them = {}) { const { kho } = this; this.k = k; this.mang = kenh; for (const [a, v] of Object.entries({ k: k ? this.khoa.goi({ k: ma6(k) }) : null, kenh: kenh.id, uid, ai: crypto.randomBytes(4).toString('hex'), so: 0, goi: g, mkb: kho.get('mk'), sach: false, ro: true, giu: null, tep: null, dau: null, ...them })) kho.set(`luu.${a}`, v); this.cu = null; this.goiCu = null; this.canAnh = true; this.loi = ''; this.doi = 0; this.batPhien(); this.dem(); this.bao(); }
  /** Tạo kho mới trong tài khoản Telegram này. Khoá của kho cũ thì giữ lại để còn mở được tệp cũ. */
  async tao({ uid, taoKenh }) {
    if (this.dangTao) throw LOI(409, 'Đang tạo kho, đợi một chút'); this.dangTao = true; try { const kenh = await taoKenh(); for (const f of this.hang()) fs.rmSync(f.path, { force: true });
      this.kho.q('DELETE FROM luu WHERE EXISTS (SELECT 1 FROM tep t WHERE t.r=luu.r AND t.i=luu.i AND t.path IS NOT NULL)').run(); const cu = this.kho.get('luu.uid') === uid; if (!cu) this.kho.q('UPDATE luu SET chac=-1 WHERE ro=0').run(); /* tệp mã hoá nằm ở tài khoản khác thì không chuyển được */ const g = cu && this.kho.get('luu.goi'); this.datKho(this.k, uid, kenh, g ? { ...g, id: undefined, cho: true } : null, { tep: cu ? this.kho.get('luu.tep') : null }); setTimeout(() => this.nhip().catch(() => {}), 50).unref?.(); return { ok: true }; } catch (e) { throw e.st ? e : LOI(502, loiTg(e)); } finally { this.dangTao = false; }
  }
  /** Mở khoá kho cũ bằng mật khẩu app cũ hoặc mã khôi phục */
  async moKhoa(chu) { const g = this.cu?.g; if (!g) throw LOI(400, 'Không thấy kho cũ nào'); if (g.v === 2) return null; for (const [k, s, d] of [[String(chu || ''), g.p, 'p'], [sachMa(chu), g.r, 'r']]) if (k) try { return thao(await scrypt(k, Buffer.concat([mo6(g.m), Buffer.from(d)])), s); } catch { /* thử cách còn lại */ } throw LOI(400, 'Không mở được kho. Nhập mật khẩu app cũ hoặc mã khôi phục 24 ký tự.'); }
  /** Dựng lại dữ liệu từ kho cũ. mk: mật khẩu app hiện tại, để khoá lại kho theo mật khẩu này. */
  async dungLai({ chu, mk, xongBang = () => {} }) {
    if (this.dangDung) throw LOI(409, 'Đang dựng lại dữ liệu'); if (!this.cu?.db) throw LOI(400, this.cu ? 'Kho này chưa có bản chụp nào để dựng lại' : 'Không thấy kho cũ nào'); const { cu, kho } = this, k = await this.moKhoa(chu); this.dangDung = { b: 'tai', n: 0, tong: 1 + cu.nk.length }; this.bao();
    const T = path.join(this.dir, 'dung'); fs.rmSync(T, { recursive: true, force: true }); fs.mkdirSync(T, { mode: 0o700 }); const giuK = this.k;
    try {
      this.k = k; const L = async (m, ten) => { const p = path.join(T, ten); await pipeline(Readable.from(cu.k.doc(m.id, 0, m.size)), fs.createWriteStream(p, { mode: 0o600 })); this.dangDung.n++; this.bao(); return { path: p, aad: m.aad, ro: m.ro }; }, db = await L(cu.db, 'db'), nk = []; for (const n of cu.nk) nk.push(await L(n, `${n.so}.nk`));
      this.dangDung = { b: 'mo', n: 0, tong: nk.length }; this.bao(); const f = path.join(T, 'kho.db'), kq = await this.tho({ viec: 'mo', vao: db, ra: f, nk }, n => { this.dangDung.n = n; });
      if (kho.q('SELECT count(*) n FROM msg').get().n) await backup(kho.db, path.join(this.goc, `truoc-dung-lai-${Date.now()}.db`)); this.dangDung = { b: 'chep', n: 0, tong: kq.tin }; this.bao(); this.tatPhien(); this.chep(f); xongBang(cu.uid);
      this.dangDung = { b: 'tim', n: 0, tong: kq.tin }; await kho.dungTim(n => { this.dangDung.n = n; if (n % 20000 === 0) this.bao(); }); const g = k ? { ...cu.g, p: boc(await scrypt(mk, Buffer.concat([mo6(cu.g.m), Buffer.from('p')])), k), t: Date.now(), cho: true } : null; this.datKho(k, cu.uid, cu.k, g, { ro: !k || !!cu.db.ro, tep: kho.q('SELECT k FROM luu WHERE ro=1 ORDER BY ts DESC LIMIT 1').get()?.k || null, dau: k ? null : { k: cu.k.id, id: cu.g.id } }); kho.emit('nap'); this.log(`[lưu] dựng lại từ Telegram: ${kq.tin} tin, ${kq.n} nhật ký`); setTimeout(() => this.nhip().catch(() => {}), 500).unref?.(); return { tin: kq.tin };
    } catch (e) { this.k = giuK; this.log(`[lưu] dựng lại: ${e.stack || e.message}`); throw e.st ? e : LOI(502, `Chưa dựng lại được: ${/[à-ỹđ]/i.test(e.message) ? e.message : loiTg(e)}`); } finally { this.dangDung = null; fs.rmSync(T, { recursive: true, force: true }); this.bao(); }
  }
  /** Chép mọi bảng từ bản dựng lại vào kho đang chạy, trừ bí mật của máy chủ này */
  chep(f) {
    const d = this.kho.db, cot = (s, b) => d.prepare(`PRAGMA ${s}.table_info(${b})`).all().map(c => c.name); d.prepare('ATTACH ? AS cu').run(f);
    try { const co = new Set(d.prepare("SELECT name FROM cu.sqlite_master WHERE type='table'").all().map(t => t.name)); this.kho.tx(() => {
      for (const b of this.bang()) { d.exec(`DELETE FROM main.${b}`); if (!co.has(b)) continue; const m = new Set(cot('main', b)), c = cot('cu', b).filter(x => m.has(x)).join(','); d.exec(`INSERT INTO main.${b}(${c}) SELECT ${c} FROM cu.${b}`); }
      d.exec("DELETE FROM main.xoak; DELETE FROM main.kv WHERE k LIKE 'cu:%' OR k LIKE 'tv:%'");
      for (const { k, v } of d.prepare('SELECT k,v FROM cu.kv').all()) if (!BI_MAT.test(k)) d.prepare('INSERT INTO main.kv(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v').run(k, v);
      d.exec("INSERT INTO main.acc(id,kind,name,who,ai) SELECT id,kind,name,who,ai FROM cu.acc WHERE 1 ON CONFLICT(id) DO UPDATE SET name=excluded.name,who=excluded.who,ai=excluded.ai"); d.exec("UPDATE main.gui SET st='loi',err='Máy chủ cũ dừng trước khi gửi' WHERE st IN ('cho','dang')");
    }); } finally { d.exec('DETACH cu'); }
  }
  tt() {
    const { kho } = this, c = this.cu; return { st: this.dangDung ? 'dung' : this.co ? (this.mang ? 'ok' : 'dut') : this.dangTim ? 'tim' : c ? 'cokho' : 'chua', timXong: !!this.daTim, uid: kho.get('luu.uid') || undefined, luc: kho.get('luu.luc') || 0, anh: kho.get('luu.anh')?.ts || 0, ...this.so1, hang: this.co ? this.hang().length : 0, loi: this.loi || this.loiTep || undefined, doi: Math.max(this.doi, this.doiTep) > Date.now() ? Math.max(this.doi, this.doiTep) : undefined, gui: this.dangGui || undefined, dung: this.dangDung || undefined, cu: c ? { luc: c.luc || 0, co: !!c.db, b: c.db?.size || 0, mo: c.g.v === 2 } : undefined, xoa: kho.get('xoakho', false), ma: this.maCu ? kho.get('luu.giu') ? 'giu' : 'hoi' : undefined, conCu: this.so1.cu || undefined, conCuB: this.so1.cuB || undefined };
  }
}
