// Kho chính nằm trong Telegram của người dùng: tin, ảnh, tệp của mọi nền tảng được mã hoá trên máy chủ rồi mới gửi lên một kênh riêng chỉ mình họ thấy.
// Máy chủ giữ chữ và ảnh thu nhỏ để đọc, tìm cho nhanh. Ảnh, video, tệp chỉ nằm tạm ở máy chủ: gửi lên Telegram, tải ngược về so từng byte,
// khớp rồi thì xoá bản tạm, lúc mở mới lấy về. Máy chủ mới chỉ cần đăng nhập Telegram và mở khoá là dựng lại được.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { Worker } from 'node:worker_threads';
import { backup } from 'node:sqlite';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';
import { b32 } from './cua.mjs';
import { conChay } from './noi-tg.mjs';
import { loiTg } from './tg.mjs';
import { BI_MAT, giaiMa, maHoa } from './tho-luu.mjs';

const MB = 1048576, GB = 1024 * MB, PHUT = 6e4, NGU = ms => new Promise(r => setTimeout(r, ms));
const LOI = (st, m) => Object.assign(new Error(m), { st }), CHUA = "FROM tep t JOIN msg m ON m.r=t.r LEFT JOIN luu l ON l.r=t.r AND l.i=t.i WHERE t.st='ok' AND t.path IS NOT NULL AND l.r IS NULL AND NOT EXISTS (SELECT 1 FROM tan x WHERE x.r=t.r) AND (m.kind<>'call' OR NOT EXISTS (SELECT 1 FROM kv WHERE k='ghi.vps' AND v='true'))", ma6 = b => b.toString('base64'), mo6 = s => Buffer.from(s, 'base64');
export const TEN_KENH = 'Một mối, kho dữ liệu', GOI = 32 * MB, TO = 1900 * MB;
/** Bản tạm trên máy chủ: giữ thêm từng này sau lần mở cuối, cả thảy không quá TRAN; mới mở trong VUA phút thì chưa đụng tới */
const GIU = 2 * 36e5, TRAN = 2 * GB, VUA = 10 * PHUT;
const MO_TA = 'App Một mối cất dữ liệu ở đây, đã mã hoá. Đừng xoá kênh này hoặc tin trong kênh.';
/** Bảng không theo dõi bằng nhật ký: mã phiên, đăng ký báo của máy này, và hai bảng có bí mật thì ghi riêng phần được phép */
const BO = new Set(['phien', 'day', 'acc', 'kv']);
const scrypt = (p, s) => new Promise((ok, ko) => crypto.scrypt(p.normalize('NFKC'), s, 32, { N: 2 ** 17, r: 8, p: 1, maxmem: 192 * MB }, (e, k) => (e ? ko(e) : ok(k))));
const boc = (k, b) => { const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', k, iv), x = Buffer.concat([c.update(b), c.final()]); return ma6(Buffer.concat([iv, c.getAuthTag(), x])); };
const thao = (k, s) => { const b = mo6(s), d = crypto.createDecipheriv('aes-256-gcm', k, b.subarray(0, 12)); d.setAuthTag(b.subarray(12, 28)); return Buffer.concat([d.update(b.subarray(28)), d.final()]); };
const sachMa = s => String(s || '').toUpperCase().replace(/0/g, 'O').replace(/1/g, 'I').replace(/8/g, 'B').replace(/[^A-Z2-7]/g, '');

/** Đường tới kênh kho trong một tài khoản Telegram đang nối */
export class KenhTele {
  constructor(n, id) { this.n = n; this.id = String(id); }
  static async tao(n) {
    const T = n.T, r = await n.goi(() => n.api.invoke(new T.channels.CreateChannel({ broadcast: true, title: TEN_KENH, about: MO_TA }))), k = new KenhTele(n, `-100${r.chats[0].id}`);
    try { const p = await n.ai(k.id); await n.api.invoke(new T.folders.EditPeerFolders({ folderPeers: [new T.InputFolderPeer({ peer: p, folderId: 1 })] })); await n.api.invoke(new T.account.UpdateNotifySettings({ peer: new T.InputNotifyPeer({ peer: p }), settings: new T.InputPeerNotifySettings({ muteUntil: 2147483647 }) })); } catch { /* chỉ là cho gọn danh sách chat */ } return k;
  }
  /** Kênh kho có sẵn trong tài khoản này, mới dùng nhất trước */
  static async tim(n) { const l = await n.goi(() => n.api.getDialogs({}), 180_000); return l.filter(d => d.entity?.broadcast && d.entity.creator && d.entity.title === TEN_KENH).sort((a, b) => (Number(b.date) || 0) - (Number(a.date) || 0)).map(d => new KenhTele(n, `-100${d.entity.id}`)); }
  async chu(text) { const m = await this.n.goi(async () => this.n.api.sendMessage(await this.n.ai(this.id), { message: text, formattingEntities: [], linkPreview: false })); return m.id; }
  async ghim(id) { const T = this.n.T; await this.n.goi(async () => this.n.api.invoke(new T.messages.UpdatePinnedMessage({ silent: true, peer: await this.n.ai(this.id), id }))); }
  async tep(p, ten, chu, tien = () => {}) {
    const n = this.n, m = await n.tai((cham, signal) => { const t = f => { cham(); tien(f); }; signal.addEventListener('abort', () => { t.isCanceled = true; }, { once: true }); return (async () => n.api.sendFile(await n.ai(this.id), { file: p, caption: chu, formattingEntities: [], forceDocument: true, progressCallback: t }))(); }, 3 * PHUT); return m.id;
  }
  /** Một trang tin, mới trước. off: lấy cũ hơn số này */
  async ds(off = 0, limit = 100) { const l = await this.n.goi(async () => this.n.api.getMessages(await this.n.ai(this.id), { limit, ...(off ? { offsetId: off } : {}) })); return l.map(m => ({ id: m.id, ts: m.date * 1000, chu: String(m.message || ''), size: Number(m.media?.document?.size) || 0 })); }
  async xoa(id) { await this.n.goi(async () => this.n.api.deleteMessages(await this.n.ai(this.id), [id], { revoke: true })); }
  khac(id) { return new KenhTele(this.n, id); }
  /** Tệp của một tin trong kho, nhớ nửa giờ để đọc nhiều khúc khỏi hỏi lại */
  async media(id, moi = false) {
    const N = (this.nho ??= new Map()); let c = N.get(id); if (!c || moi || c.luc < Date.now() - 30 * PHUT) { if (N.size > 300) N.clear(); c = { luc: Date.now(), p: (async () => { const n = this.n, [m] = await n.goi(async () => n.api.getMessages(await n.ai(this.id), { ids: [id] })); if (!m?.media?.document) throw LOI(404, 'Không thấy gói này trong kho Telegram'); return m.media; })() }; N.set(id, c); c.p.catch(() => { if (N.get(id) === c) N.delete(id); }); } return c.p;
  }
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
  constructor({ kho, khoa, dir, log = console.log, bao = () => {}, nhipNk = 10 * PHUT, nguong = 15 * GB, giu = GIU, tran = TRAN, nghiGoi = 1500 }) {
    Object.assign(this, { kho, khoa, log, bao, nhipNk, nguong, giu, tran, nghiGoi, goc: dir, dir: path.join(dir, 'luu') }); fs.mkdirSync(this.dir, { recursive: true, mode: 0o700 }); for (const f of fs.readdirSync(this.dir)) if (/\.(tam|db3)$/.test(f)) fs.rmSync(path.join(this.dir, f), { force: true });
    this.mang = null; this.tep = null; this.phien = null; this.loi = ''; this.loiTep = ''; this.doi = 0; this.doiTep = 0; this.lanNk = Date.now(); this.lucKhoa = null; try { const g = kho.get('luu.k'); if (g) this.k = mo6(khoa.mo(g).k); } catch { this.k = null; }
    if (this.k) { const cot = this.dauCot(); if (!kho.get('luu.sach') || kho.get('luu.cot') !== cot) this.canAnh = true; kho.set('luu.sach', false); this.batPhien(); } this.dem();
  }
  get co() { return !!this.k && !!this.kho.get('luu.kenh'); }
  bang() { return this.kho.db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'tim%' AND name NOT LIKE 'sqlite_%'").all().map(t => t.name).filter(t => !BO.has(t)); }
  dauCot() { return crypto.createHash('sha256').update(JSON.stringify(this.bang().sort().map(b => [b, this.kho.db.prepare(`PRAGMA table_info(${b})`).all().map(c => c.name)]))).digest('hex').slice(0, 16); }

  /* ---- nhật ký thay đổi ---- */
  batPhien() { this.tatPhien(); this.phien = new Map(this.bang().map(b => [b, this.kho.db.createSession({ table: b })])); }
  tatPhien() { for (const s of this.phien?.values() || []) try { s.close(); } catch { /* đã đóng */ } this.phien = null; }
  so() { const n = (this.kho.get('luu.so') || 0) + 1; this.kho.set('luu.so', n); return n; }
  ten(so, loai) { return path.join(this.dir, `${String(so).padStart(9, '0')}.${loai}`); }
  nhan(loai, so) { return `mm1 ${loai} ${this.kho.get('luu.ai')} ${so}`; }
  /** Gom mọi thay đổi từ lần trước thành một tệp mã hoá trên đĩa, đợi gửi. Chạy liền một mạch để không lọt thay đổi nào. */
  ghiNk() {
    if (!this.phien) return false; const { kho } = this, cs = {}; let to = 0; for (const [b, s] of this.phien) { const x = s.changeset(); if (x.length) { cs[b] = ma6(Buffer.from(x)); to += x.length; } }
    const cu = this.kvCu, moi = new Map(kho.q('SELECT k,v FROM kv').all().filter(x => !BI_MAT.test(x.k)).map(x => [x.k, x.v])), kv = {}; for (const [k, v] of moi) if (!cu || cu.get(k) !== v) kv[k] = v; if (cu) for (const k of cu.keys()) if (!moi.has(k)) kv[k] = null;
    const acc = kho.q('SELECT id,kind,name,who,ai FROM acc ORDER BY id').all(), ja = JSON.stringify(acc); this.lanNk = Date.now(); if (!to && cu && !Object.keys(kv).length && ja === this.accCu) return false;
    const so = this.so(), b = zlib.gzipSync(JSON.stringify({ v: 1, so, ts: Date.now(), kv, acc: ja === this.accCu ? undefined : acc, cs }), { level: 4 }), iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', this.k, iv); c.setAAD(Buffer.from(this.nhan('nk', so)));
    const f = this.ten(so, 'nk'); fs.writeFileSync(`${f}.tam`, Buffer.concat([iv, c.update(b), c.final(), c.getAuthTag()]), { mode: 0o600 }); fs.renameSync(`${f}.tam`, f); this.kvCu = moi; this.accCu = ja; this.batPhien(); return true;
  }
  /** Chụp toàn bộ kho. Nhật ký cũ hơn bản chụp không còn cần nữa. */
  async chup() {
    if (this.dangAnh) return; const so = this.so(), tam = path.join(this.dir, `${so}.db3`), f = this.ten(so, 'db'); this.dangAnh = so; this.canAnh = false; this.batPhien(); this.kvCu = null; this.accCu = null; this.kho.set('luu.cot', this.dauCot());
    try { await backup(this.kho.db, tam); await this.tho({ viec: 'goi', db: tam, ra: `${f}.tam`, aad: this.nhan('db', so) }); fs.renameSync(`${f}.tam`, f); for (const x of this.hang()) if (x.so < so) fs.rmSync(x.path, { force: true }); this.kho.set('luu.lanAnh', Date.now()); this.log(`[lưu] chụp dữ liệu: ${(fs.statSync(f).size / MB).toFixed(1)} MB`); } catch (e) { this.canAnh = true; throw e; } finally { fs.rmSync(tam, { force: true }); fs.rmSync(`${f}.tam`, { force: true }); this.dangAnh = 0; }
  }
  tho(d, tien = () => {}) { return new Promise((ok, ko) => { const w = new Worker(new URL('./tho-luu.mjs', import.meta.url), { workerData: { ...d, k: this.k }, execArgv: ['--no-warnings'] }); let xong = false; w.on('message', m => { if (m.tien) tien(m.tien); else { xong = true; m.loi ? ko(new Error(m.loi)) : ok(m.kq); } }); w.on('error', ko); w.on('exit', () => { if (!xong) ko(new Error('tiến trình phụ dừng giữa chừng')); }); }); }
  hang() { return fs.readdirSync(this.dir).map(f => /^(\d{9})\.(db|nk)$/.exec(f)).filter(Boolean).map(m => ({ so: Number(m[1]), loai: m[2], path: path.join(this.dir, m[0]) })).sort((a, b) => a.so - b.so); }
  /** Gửi các tệp đang đợi, đúng thứ tự */
  async day1() {
    for (const f of this.hang()) { if (this.dung || !this.mang || (this.dangAnh && f.so > this.dangAnh)) return; const n = fs.statSync(f.path).size; const id = await this.mang.tep(f.path, path.basename(f.path), this.nhan(f.loai, f.so)); if (f.loai === 'db') this.kho.set('luu.anh', { so: f.so, id, ts: Date.now(), b: n }); fs.rmSync(f.path, { force: true }); this.kho.set('luu.luc', Date.now()); this.loi = ''; }
  }

  /* ---- tệp ---- */
  /** Tệp chưa cất: nhỏ trước, tệp to để sau cùng. Tin tự xoá thì không cất. */
  cho(limit = 3000) { return this.kho.q(`SELECT t.r,t.i,t.path,t.size ${CHUA} AND t.size<=? ORDER BY t.size>?,m.ts DESC LIMIT ?`).all(TO, 2 * GOI, limit); }
  dem() {
    const { kho } = this, a = kho.q(`SELECT count(*) n,COALESCE(sum(t.size),0) b ${CHUA}`).get(), c = kho.q('SELECT count(*) n,COALESCE(sum(len),0) b,COALESCE(sum(chac>0),0) k FROM luu').get(), v = kho.q("SELECT count(*) n,COALESCE(sum(size),0) b FROM tep WHERE st='ok' AND path IS NOT NULL").get();
    this.so1 = { con: a.n, conB: a.b, n: c.n, b: c.b, chac: c.k, vps: v.n, vpsB: v.b, xa: kho.q('SELECT count(*) n FROM luu l JOIN tep t ON t.r=l.r AND t.i=l.i WHERE t.path IS NULL').get().n }; return this.so1;
  }
  /** Gom các tệp mới thành một gói rồi gửi. Trả về số hiệu gói, 0 nếu không còn gì để gửi. */
  async goiTep() {
    const l = [], g = path.join(this.dir, 'goi.tam'), trong = this.tep?.trong() ?? Infinity; let to = 0;
    for (const t of this.cho()) { if (l.length && to + t.size > GOI) { if (to > GOI * 0.7 || l.length >= 400) break; continue; } if (t.size > GOI && trong < t.size + 3 * GB) continue; if (!fs.existsSync(t.path)) { this.kho.q("UPDATE tep SET st='loi',path=NULL,tries=0 WHERE r=? AND i=?").run(t.r, t.i); continue; } l.push(t); to += t.size; if (to >= GOI || l.length >= 400) break; }
    if (!l.length) return 0; const ds = []; let off = 0, luc = 0; fs.rmSync(g, { force: true });
    try {
      for (const t of l) { const h = crypto.createHash('sha256'), dau = fs.existsSync(g) ? fs.statSync(g).size : 0; try { await pipeline(fs.createReadStream(t.path), async function* (s) { for await (const b of s) { h.update(b); yield b; } }, maHoa(this.k, `mm1 tep ${t.r}:${t.i}`), fs.createWriteStream(g, { flags: 'a', mode: 0o600 })); } catch (e) { if (e.code !== 'ENOENT') throw e; fs.truncateSync(g, dau); continue; } const z = fs.statSync(g).size; ds.push({ ...t, off, len: z - off, sha: h.digest('hex') }); off = z; }
      if (!ds.length) return 0; const k = this.kho.get('luu.kenh'), id = await this.mang.tep(g, 'goi.bin', `mm1 tep ${this.kho.get('luu.ai')} ${ds.length}`, f => { this.dangGui = { n: ds.length, b: off, pt: Math.round(f * 100) }; if (Date.now() - luc > 3000) { luc = Date.now(); this.bao(); } }), ts = Date.now();
      this.kho.tx(() => { for (const d of ds) this.kho.q('INSERT OR REPLACE INTO luu(r,i,k,tg,off,len,sha,ts,chac) VALUES(?,?,?,?,?,?,?,?,0)').run(d.r, d.i, k, id, d.off, d.len, d.sha, ts); }); this.kho.set('luu.luc', ts); return id;
    } finally { this.dangGui = null; fs.rmSync(g, { force: true }); }
  }
  coKho(r, i = 0) { return !!this.k && !!this.kho.q('SELECT 1 FROM luu WHERE r=? AND i=?').get(r, i); }
  /** Lấy một tệp từ kho Telegram về đường dẫn dich. Trả false nếu kho không có. Sai một byte cũng coi là hỏng. tien(đã tải, tất cả) */
  async lay(r, i, dich, tien = () => {}) {
    const l = this.kho.q('SELECT * FROM luu WHERE r=? AND i=?').get(r, i); if (!l || !this.k) return false; if (!this.mang) throw new Error('Telegram đang mất kết nối'); const M = this.mang.id === l.k ? this.mang : this.mang.khac?.(l.k); if (!M) return false;
    const h = crypto.createHash('sha256'), tam = `${dich}.${process.pid}.part`; let n = 0;
    try { await conChay((cham, signal) => pipeline(Readable.from(M.doc(l.tg, l.off, l.len)), giaiMa(this.k, `mm1 tep ${r}:${i}`, l.len), async function* (s) { for await (const b of s) { h.update(b); n += b.length; cham(); tien(n, l.len); yield b; } }, fs.createWriteStream(tam, { mode: 0o600 }), { signal }), 3 * PHUT); if (h.digest('hex') !== l.sha) throw new Error('tệp trong kho không khớp'); fs.renameSync(tam, dich); return true; } catch (e) { fs.rmSync(tam, { force: true }); throw e; }
  }
  /** Tải ngược cả gói về, giải mã và so từng tệp với bản gốc trước khi dám xoá bản trên máy chủ. Đọc tới đâu so tới đó, không ghi ra đĩa. */
  async kiemGoi(tg) {
    const { kho, mang } = this, ds = kho.q('SELECT * FROM luu WHERE k=? AND tg=? ORDER BY off').all(mang.id, tg); if (!ds.length) return 0; const it = mang.doc(tg, 0, ds.at(-1).off + ds.at(-1).len)[Symbol.asyncIterator](); let du = Buffer.alloc(0), vi = 0, ok = 0;
    const khuc = async function* (a, z) { while (vi < z) { if (!du.length) { const x = await it.next(); if (x.done) return; du = x.value; continue; } const n = Math.min(du.length, (vi < a ? a : z) - vi), b = du.subarray(0, n), lay = vi >= a; du = du.subarray(n); vi += n; if (lay) yield b; } }, gom = async (a, z) => { const c = []; for await (const b of khuc(a, z)) c.push(b); return Buffer.concat(c); };
    try {
      for (const d of ds) {
        const z = d.off + d.len, iv = await gom(d.off, d.off + 12), h = crypto.createHash('sha256'); let dung = iv.length === 12; const c = dung && crypto.createDecipheriv('aes-256-gcm', this.k, iv); if (c) c.setAAD(Buffer.from(`mm1 tep ${d.r}:${d.i}`));
        for await (const b of khuc(d.off + 12, z - 16)) if (c) h.update(c.update(b)); const the = await gom(z - 16, z); try { if (the.length !== 16) throw new Error('thiếu'); c.setAuthTag(the); h.update(c.final()); } catch { dung = false; }
        if (dung && h.digest('hex') === d.sha) { kho.q('UPDATE luu SET chac=? WHERE r=? AND i=?').run(Date.now(), d.r, d.i); ok++; } else { this.log(`[lưu] tệp ${d.r}:${d.i} trong gói ${tg} không khớp, gửi lại`); this.boGoi('r=? AND i=?', d.r, d.i); }
      }
    } catch (e) { if (e.st !== 404) throw e; this.log(`[lưu] gói ${tg} không còn trên Telegram`); this.boGoi('k=? AND tg=?', mang.id, tg); return 0; } finally { it.return?.().catch(() => {}); } return ok;
  }
  /** Bỏ ghi nhận đã cất để gửi lại, chỉ với tệp còn bản trên máy chủ. Tệp không còn bản nào khác thì đánh dấu để khỏi kiểm hoài. */
  boGoi(w, ...a) { const C = 'EXISTS (SELECT 1 FROM tep t WHERE t.r=luu.r AND t.i=luu.i AND t.path IS NOT NULL)'; this.kho.q(`DELETE FROM luu WHERE ${w} AND ${C}`).run(...a); this.kho.q(`UPDATE luu SET chac=-1 WHERE ${w} AND NOT ${C}`).run(...a); }
  /** Kiểm một gói chưa kiểm. Trả null nếu mọi gói đã kiểm. */
  async kiemTiep() { const g = this.kho.q('SELECT tg FROM luu WHERE k=? AND chac=0 ORDER BY ts DESC LIMIT 1').get(this.mang.id); return g ? this.kiemGoi(g.tg) : null; }
  /** Xoá bản tạm trên máy chủ của những tệp đã so khớp trên Telegram: hết hạn giữ, hoặc nhiều quá mức. Chữ trong tệp và ảnh nhỏ phải làm xong trước đã. */
  async don() {
    const { kho, tep } = this; if (!tep || !this.mang || this.dangDon) return 0; /* Telegram giữ kho đang đứt thì không xoá gì */ this.dangDon = true; let n = 0; const goc = path.resolve(tep.dir) + path.sep;
    try {
      const nay = Date.now(), chat = tep.trong() < this.nguong, L = kho.q("SELECT t.r,t.i,t.path,t.size,t.ts,m.kind FROM tep t JOIN msg m ON m.r=t.r JOIN luu l ON l.r=t.r AND l.i=t.i LEFT JOIN boc b ON b.r=t.r WHERE t.st='ok' AND t.path IS NOT NULL AND l.k=? AND l.chac>0 AND (b.r IS NOT NULL OR m.kind NOT IN ('file','mail'))").all(kho.get('luu.kenh')).map(t => ({ ...t, luc: Math.max(t.ts || 0, tep.mo?.get(`${t.r}:${t.i}`) || 0) })).filter(t => t.luc < nay - Math.min(VUA, this.giu)).sort((a, b) => a.luc - b.luc);
      let tong = L.reduce((x, t) => x + (t.size || 0), 0);
      for (const t of L) {
        if (this.dung || !this.mang) break; if (!chat && t.luc > nay - this.giu && tong <= this.tran) break; if (!path.resolve(t.path).startsWith(goc)) continue; // tệp ngoài kho riêng (của bot) thì không bao giờ xoá
        if (t.i === 0 && ['photo', 'video', 'file'].includes(t.kind)) await this.anhNho?.(t.r, t.kind); if ((tep.mo?.get(`${t.r}:${t.i}`) || 0) > t.luc) continue;
        try { fs.rmSync(t.path, { force: true }); } catch { continue; } kho.q('UPDATE tep SET path=NULL WHERE r=? AND i=? AND path=?').run(t.r, t.i, t.path); tep.mo?.delete(`${t.r}:${t.i}`); tong -= t.size || 0; n++;
      }
      if (n) this.log(`[lưu] xoá ${n} bản tạm trên máy chủ, bản đầy đủ nằm trên Telegram`);
    } finally { this.dangDon = false; } return n;
  }
  /** Đường riêng cho tệp: gửi một gói, tải ngược về so, xoá bản tạm, rồi tới gói sau. Tin nhắn đi đường khác nên không phải đợi tệp to. */
  async chayTep() {
    if (!this.co || this.dangTep || this.dung) return; this.dangTep = true;
    try {
      while (!this.dung && this.mang && Date.now() >= Math.max(this.doi, this.doiTep)) {
        const g = await this.goiTep(); if (g && !(await this.kiemGoi(g))) throw LOI(502, 'Gói vừa gửi tải ngược về không khớp, app sẽ gửi lại'); const k = g ? 1 : await this.kiemTiep(); this.loiTep = ''; this.dem(); await this.don(); this.dem(); this.bao(); if (!g && k === null) break; if (this.nghiGoi) await NGU(this.nghiGoi);
      }
    } catch (e) { const s = Number(e.seconds) || 0; this.doiTep = Date.now() + (s ? (s + 5) * 1000 : 2 * PHUT); this.loiTep = e.st ? e.message : loiTg(e); this.log(`[lưu] tệp: ${e.errorMessage || e.message}`); } finally { this.dangTep = false; if (!this.dung) { this.dem(); this.bao(); } }
  }

  /* ---- nhịp ---- */
  /** Gọi mỗi phút: ghi nhật ký, gửi đi, rồi cho đường tệp chạy tiếp */
  async nhip(gap = false) {
    if (!this.co || this.dangNhip || this.dung) return; this.dangNhip = true;
    try {
      const cho = this.hang(); if (cho.reduce((n, f) => n + fs.statSync(f.path).size, 0) > GB) { for (const f of cho) fs.rmSync(f.path, { force: true }); this.canAnh = true; }
      if (this.canAnh || (this.kho.get('luu.lanAnh') || 0) < Date.now() - 7 * 864e5) await this.chup(); else if (gap || Date.now() - this.lanNk >= this.nhipNk) this.ghiNk();
      if (!this.mang || Date.now() < this.doi) return; if (this.kho.get('luu.goi')?.cho) await this.guiKhoa(); await this.day1(); this.chayTep();
    } catch (e) { const s = Number(e.seconds) || 0; this.doi = Date.now() + (s ? (s + 5) * 1000 : 2 * PHUT); this.loi = e.st ? e.message : loiTg(e); this.log(`[lưu] ${e.errorMessage || e.message}`); } finally { this.dangNhip = false; this.bao(); }
  }
  /** Trước khi tắt: ghi nốt nhật ký ra đĩa để lần sau khỏi chụp lại từ đầu */
  tat() { this.dung = true; try { if (this.k && this.phien && !this.canAnh && !this.dangAnh) { this.ghiNk(); this.kho.set('luu.sach', true); } } catch (e) { this.log(`[lưu] ${e.message}`); } this.tatPhien(); }

  /* ---- khoá ---- */
  async bocKhoa(k, mk, maKp) { const m = crypto.randomBytes(16); return { v: 1, m: ma6(m), p: boc(await scrypt(mk, Buffer.concat([m, Buffer.from('p')])), k), r: boc(await scrypt(maKp, Buffer.concat([m, Buffer.from('r')])), k), t: Date.now() }; }
  maMoi() { return b32(crypto.randomBytes(15)); }
  dep(s) { return s.match(/.{1,4}/g).join('-'); }
  async guiKhoa() { const { kho } = this, { cho: _, id: cu, ...g } = kho.get('luu.goi'), id = await this.mang.chu(`mm1 khoa ${JSON.stringify(g)}`); await this.mang.ghim(id).catch(e => this.log(`[lưu] ghim: ${e.message}`)); kho.set('luu.goi', { ...g, id }); if (cu) await this.mang.xoa(cu).catch(e => this.log(`[lưu] khoá cũ: ${e.message}`)); }
  /** Đổi mật khẩu app thì khoá lại kho theo mật khẩu mới, mã khôi phục giữ nguyên */
  async theoMk(mk) { const { kho } = this, dau = kho.get('mk'), g = kho.get('luu.goi'); if (!this.co || !g || kho.get('luu.mkb') === dau) return; const p = boc(await scrypt(mk, Buffer.concat([mo6(g.m), Buffer.from('p')])), this.k); kho.set('luu.goi', { ...g, p, t: Date.now(), cho: true }); kho.set('luu.mkb', dau); if (this.mang) this.guiKhoa().catch(e => this.log(`[lưu] ${e.message}`)); }
  async doiMa(mk) { if (!this.co) throw LOI(400, 'Chưa có kho'); const m = this.maMoi(), g = await this.bocKhoa(this.k, mk, m); this.kho.set('luu.goi', { ...g, id: this.kho.get('luu.goi')?.id, cho: true }); this.kho.set('luu.mkb', this.kho.get('mk')); if (this.mang) await this.guiKhoa(); return { ma: this.dep(m) }; }

  /* ---- nối với Telegram ---- */
  /** Một tài khoản Telegram vừa nối: là chỗ đang giữ kho thì chạy tiếp, chưa có kho thì xem trong đó có kho cũ không */
  async vao(kenh, uid, { tim }) {
    if (this.co) { if (this.kho.get('luu.uid') === uid) { this.mang = kenh(this.kho.get('luu.kenh')); this.doi = 0; this.bao(); this.nhip().catch(() => {}); } return; }
    if (this.dangTim) return; this.dangTim = true; this.bao(); try { this.cu = null; for (const k of await tim()) { const g = await this.docKhoa(k); if (g) { this.cu = { k, uid, g, ...(await this.xem(k)) }; break; } } this.daTim = uid; } catch (e) { this.loi = loiTg(e); this.log(`[lưu] tìm kho cũ: ${e.errorMessage || e.message}`); } finally { this.dangTim = false; this.bao(); }
  }
  ra(uid) { if (this.kho.get('luu.uid') === uid) this.mang = null; if (this.cu?.uid === uid) this.cu = null; this.bao(); }
  /** Tìm tin giữ khoá: thường ghim ở đầu, không thì dò các tin mới nhất tới cũ nhất */
  async docKhoa(k) { let off = 0; for (;;) { const l = await k.ds(off, 100); if (!l.length) return null; for (const m of l) if (m.chu.startsWith('mm1 khoa ')) try { const g = JSON.parse(m.chu.slice(9)); if (g.v === 1 && g.p && g.r) return { ...g, id: m.id }; } catch { /* không phải */ } off = l.at(-1).id; if (off <= 1) return null; } }
  /** Bản chụp mới nhất và các nhật ký sau nó */
  async xem(k) {
    let off = 0, db = null; const nk = []; for (;;) { const l = await k.ds(off, 100); for (const m of l) { const x = /^mm1 (db|nk) (\w+) (\d+)$/.exec(m.chu); if (!x) continue; const o = { id: m.id, ts: m.ts, size: m.size, ai: x[2], so: Number(x[3]), aad: m.chu }; if (x[1] === 'nk') nk.push(o); else { db = o; break; } } if (db || !l.length || l.at(-1).id <= 1) break; off = l.at(-1).id; }
    if (!db) return { db: null, nk: [] }; const s = nk.filter(n => n.ai === db.ai && n.so > db.so).sort((a, b) => a.so - b.so || a.id - b.id).filter((n, i, a) => a[i - 1]?.so !== n.so); return { db, nk: s, luc: s.at(-1)?.ts || db.ts };
  }
  datKho(k, uid, kenh, g) { const { kho } = this; this.k = k; this.mang = kenh; kho.set('luu.k', this.khoa.goi({ k: ma6(k) })); kho.set('luu.kenh', kenh.id); kho.set('luu.uid', uid); kho.set('luu.ai', crypto.randomBytes(4).toString('hex')); kho.set('luu.so', 0); kho.set('luu.goi', g); kho.set('luu.mkb', kho.get('mk')); kho.set('luu.sach', false); this.cu = null; this.canAnh = true; this.loi = ''; this.doi = 0; this.batPhien(); this.dem(); this.bao(); }
  /** Tạo kho mới. Trả về mã khôi phục, chỉ hiện một lần. */
  async tao({ mk, uid, taoKenh }) {
    if (this.dangTao) throw LOI(409, 'Đang tạo kho, đợi một chút'); this.dangTao = true; try { const k = this.k || crypto.randomBytes(32), m = this.maMoi(), g = await this.bocKhoa(k, mk, m), kenh = await taoKenh(); for (const f of this.hang()) fs.rmSync(f.path, { force: true });
      this.kho.q('DELETE FROM luu WHERE EXISTS (SELECT 1 FROM tep t WHERE t.r=luu.r AND t.i=luu.i AND t.path IS NOT NULL)').run(); this.datKho(k, uid, kenh, { ...g, cho: true }); await this.guiKhoa(); setTimeout(() => this.nhip().catch(() => {}), 500).unref?.(); return { ma: this.dep(m) }; } catch (e) { throw e.st ? e : LOI(502, loiTg(e)); } finally { this.dangTao = false; }
  }
  /** Mở khoá kho cũ bằng mật khẩu app cũ hoặc mã khôi phục */
  async moKhoa(chu) { const g = this.cu?.g; if (!g) throw LOI(400, 'Không thấy kho cũ nào'); for (const [k, s, d] of [[String(chu || ''), g.p, 'p'], [sachMa(chu), g.r, 'r']]) if (k) try { return thao(await scrypt(k, Buffer.concat([mo6(g.m), Buffer.from(d)])), s); } catch { /* thử cách còn lại */ } throw LOI(400, 'Không mở được kho. Nhập mật khẩu app cũ hoặc mã khôi phục 24 ký tự.'); }
  /** Dựng lại dữ liệu từ kho cũ. mk: mật khẩu app hiện tại, để khoá lại kho theo mật khẩu này. */
  async dungLai({ chu, mk, xongBang = () => {} }) {
    if (this.dangDung) throw LOI(409, 'Đang dựng lại dữ liệu'); if (!this.cu?.db) throw LOI(400, this.cu ? 'Kho này chưa có bản chụp nào để dựng lại' : 'Không thấy kho cũ nào'); const { cu, kho } = this, k = await this.moKhoa(chu); this.dangDung = { b: 'tai', n: 0, tong: 1 + cu.nk.length }; this.bao();
    const T = path.join(this.dir, 'dung'); fs.rmSync(T, { recursive: true, force: true }); fs.mkdirSync(T, { mode: 0o700 }); const giuK = this.k;
    try {
      this.k = k; const L = async (m, ten) => { const p = path.join(T, ten); await pipeline(Readable.from(cu.k.doc(m.id, 0, m.size)), fs.createWriteStream(p, { mode: 0o600 })); this.dangDung.n++; this.bao(); return { path: p, aad: m.aad }; }, db = await L(cu.db, 'db'), nk = []; for (const n of cu.nk) nk.push(await L(n, `${n.so}.nk`));
      this.dangDung = { b: 'mo', n: 0, tong: nk.length }; this.bao(); const f = path.join(T, 'kho.db'), kq = await this.tho({ viec: 'mo', vao: db.path, ra: f, aad: db.aad, nk }, n => { this.dangDung.n = n; });
      if (kho.q('SELECT count(*) n FROM msg').get().n) await backup(kho.db, path.join(this.goc, `truoc-dung-lai-${Date.now()}.db`)); this.dangDung = { b: 'chep', n: 0, tong: kq.tin }; this.bao(); this.tatPhien(); this.chep(f); xongBang(cu.uid);
      this.dangDung = { b: 'tim', n: 0, tong: kq.tin }; await kho.dungTim(n => { this.dangDung.n = n; if (n % 20000 === 0) this.bao(); }); const g = { ...cu.g, p: boc(await scrypt(mk, Buffer.concat([mo6(cu.g.m), Buffer.from('p')])), k), t: Date.now(), cho: true }; this.datKho(k, cu.uid, cu.k, g); kho.emit('nap'); this.log(`[lưu] dựng lại từ Telegram: ${kq.tin} tin, ${kq.n} nhật ký`); setTimeout(() => this.nhip().catch(() => {}), 500).unref?.(); return { tin: kq.tin };
    } catch (e) { this.k = giuK; this.log(`[lưu] dựng lại: ${e.stack || e.message}`); throw e.st ? e : LOI(502, `Chưa dựng lại được: ${/[à-ỹđ]/i.test(e.message) ? e.message : loiTg(e)}`); } finally { this.dangDung = null; fs.rmSync(T, { recursive: true, force: true }); this.bao(); }
  }
  /** Chép mọi bảng từ bản dựng lại vào kho đang chạy, trừ bí mật của máy chủ này */
  chep(f) {
    const d = this.kho.db, cot = (s, b) => d.prepare(`PRAGMA ${s}.table_info(${b})`).all().map(c => c.name); d.prepare('ATTACH ? AS cu').run(f);
    try { const co = new Set(d.prepare("SELECT name FROM cu.sqlite_master WHERE type='table'").all().map(t => t.name)); this.kho.tx(() => {
      for (const b of this.bang()) { d.exec(`DELETE FROM main.${b}`); if (!co.has(b)) continue; const m = new Set(cot('main', b)), c = cot('cu', b).filter(x => m.has(x)).join(','); d.exec(`INSERT INTO main.${b}(${c}) SELECT ${c} FROM cu.${b}`); }
      d.exec("DELETE FROM main.kv WHERE k LIKE 'cu:%' OR k LIKE 'tv:%'");
      for (const { k, v } of d.prepare('SELECT k,v FROM cu.kv').all()) if (!BI_MAT.test(k)) d.prepare('INSERT INTO main.kv(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v').run(k, v);
      d.exec("INSERT INTO main.acc(id,kind,name,who,ai) SELECT id,kind,name,who,ai FROM cu.acc WHERE 1 ON CONFLICT(id) DO UPDATE SET name=excluded.name,who=excluded.who,ai=excluded.ai"); d.exec("UPDATE main.gui SET st='loi',err='Máy chủ cũ dừng trước khi gửi' WHERE st IN ('cho','dang')");
    }); } finally { d.exec('DETACH cu'); }
  }
  tt() {
    const { kho } = this, c = this.cu; return { st: this.dangDung ? 'dung' : this.co ? (this.mang ? 'ok' : 'dut') : this.dangTim ? 'tim' : c ? 'cokho' : 'chua', timXong: !!this.daTim, uid: kho.get('luu.uid') || undefined, luc: kho.get('luu.luc') || 0, anh: kho.get('luu.anh')?.ts || 0, ...this.so1, hang: this.co ? this.hang().length : 0, loi: this.loi || this.loiTep || undefined, doi: Math.max(this.doi, this.doiTep) > Date.now() ? Math.max(this.doi, this.doiTep) : undefined, gui: this.dangGui || undefined, dung: this.dangDung || undefined, cu: c ? { luc: c.luc || 0, co: !!c.db, b: c.db?.size || 0 } : undefined };
  }
}
