// Bản ghi âm cuộc gọi. Tiếng tới từ chương trình ghi trên máy tính (cuộc gọi bằng Zalo PC) hoặc từ cuộc gọi ngay trong app (lib/goi.mjs).
// App ghép bản ghi vào đúng dòng "Cuộc gọi đến, 16 giây", rồi máy chủ tự chuyển thành chữ, tách riêng hai bên, để tìm và hỏi trợ lý được.
// Đã ghép thì bản ghi là một tệp như mọi tệp khác (bảng tep): mã hoá, cất trên Telegram, mở mới lấy về. Không gửi tiếng hay chữ cho dịch vụ nào khác.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { pipeline } from 'node:stream/promises';
import { biaDat } from './may.mjs';
import { ma, dau } from './khoa.mjs';
import { flat, words } from './norm.mjs';

const LOI = (st, m) => Object.assign(new Error(m), { st }), MB = 1048576, GB = 1024 * MB, PHUT = 6e4, NGAY = 864e5;
export const KHUC = 8 * MB, HZ = 16000;
/** Bản ghi to nhất nhận từ máy tính: hơn 5 giờ */
const TO = 1200 * MB, DOAN = 300, TIM = 20; // nghe từng đoạn 5 phút, cắt ở chỗ im trong 20 giây cuối
/** Hai bên nằm ở hai kênh. Để nguyên thì mỗi tai chỉ nghe một người, nên trộn bớt sang nhau, lúc chuyển thành chữ thì tách lại được. */
const TRON = 'pan=stereo|c0=0.8*c0+0.2*c1|c1=0.2*c0+0.8*c1', TACH = 'pan=stereo|c0=1.3333*c0-0.3333*c1|c1=1.3333*c1-0.3333*c0';

/** Đọc phần đầu tệp wav: { hz, kenh, tu } hoặc null nếu không phải wav 16 bit */
export function docWav(b) {
  if (b.length < 44 || b.toString('latin1', 0, 4) !== 'RIFF' || b.toString('latin1', 8, 12) !== 'WAVE') return null; let i = 12, f = null;
  while (i + 8 <= b.length) { const t = b.toString('latin1', i, i + 4), n = b.readUInt32LE(i + 4); if (t === 'fmt ' && i + 24 <= b.length) f = { loai: b.readUInt16LE(i + 8), kenh: b.readUInt16LE(i + 10), hz: b.readUInt32LE(i + 12), bit: b.readUInt16LE(i + 22) }; else if (t === 'data') return f && (f.loai === 1 || f.loai === 0xfffe) && f.bit === 16 && f.kenh >= 1 && f.kenh <= 2 && f.hz >= 8000 && f.hz <= 48000 ? { hz: f.hz, kenh: f.kenh, tu: i + 8 } : null; i += 8 + n + (n & 1); }
  return null;
}
export const dauWav = (hz, kenh, n) => { const h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + n, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(kenh, 22); h.writeUInt32LE(hz, 24); h.writeUInt32LE(hz * kenh * 2, 28); h.writeUInt16LE(kenh * 2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(n, 40); return h; };
const luc = ms => { const s = Math.floor(ms / 1000), g = Math.floor(s / 3600), p = Math.floor(s / 60) % 60, x = String(s % 60).padStart(2, '0'); return g ? `${g}:${String(p).padStart(2, '0')}:${x}` : `${p}:${x}`; };
/** [[ai, a, b, chữ]] → chữ để đọc và tìm. ai: 0 là mình, 1 là bên kia */
export function dungChu(l) {
  const o = []; for (const [ai, a, b, s] of [...l].sort((x, y) => x[1] - y[1])) { const c = o.at(-1); if (c && c[0] === ai && a - c[2] < 1500 && c[3].length < 240) { c[2] = Math.max(b, c[2]); c[3] += ` ${s}`; } else o.push([ai, a, b, s]); }
  return o.map(([ai, a, , s]) => `[${luc(a)}] ${ai ? 'Bên kia' : 'Tôi'}: ${s}`).join('\n');
}
/** Mở loa ngoài thì micro thu luôn tiếng bên kia: câu bên mình trùng lời với bên kia trong cùng lúc thì bỏ */
export function boVong(toi, kia) {
  return toi.filter(([, a, b, s]) => { const w = words(s), k = new Map(); if (!w.length) return false; for (const [, c, d, t] of kia) if (c < b + 1500 && d > a - 1000) for (const x of words(t)) k.set(x, (k.get(x) || 0) + 1); let n = 0; for (const x of w) if (k.get(x) > 0) { k.set(x, k.get(x) - 1); n++; } return n / w.length < (w.length < 3 ? 1 : 0.7); });
}

export class Ghi {
  /** tep, luu, may: lib/tep.mjs, lib/luu.mjs, lib/may.mjs. tai: máy chủ đang bận tới đâu, trên 1 là bận */
  constructor({ kho, tep, luu, may, dir, log = console.log, bao = () => {}, tai = () => 0, nay = Date.now }) {
    Object.assign(this, { kho, tep, luu, may, dir, log, bao, tai, nay }); fs.mkdirSync(dir, { recursive: true, mode: 0o700 }); this.dangNhan = new Set(); this.dangXuLy = new Map(); this.song = new Map(); this.thu = new Map(); this.hoan = new Map();
    // Cuộc gọi trong app đang ghi dở mà máy chủ tắt: giữ phần đã ghi
    for (const g of kho.q("SELECT id,path,size FROM ghi WHERE st='nhan' AND nguon='app'").all()) { const n = this.co(g.path); if (n > 44) kho.q("UPDATE ghi SET st='doi',size=? WHERE id=?").run(n, g.id); else kho.q('DELETE FROM ghi WHERE id=?').run(g.id); }
    this.nghe = e => { if (kho.q("SELECT 1 FROM msg WHERE r=? AND kind='call'").get(e.r)) this.ghepHet().catch(x => log(`[ghi] ${x.message}`)); }; kho.on('tin', this.nghe);
  }
  co(p) { try { return fs.statSync(p).size; } catch { return 0; } }
  dong(id) { return this.kho.q('SELECT * FROM ghi WHERE id=?').get(String(id || '')); }
  cua(r) { return this.kho.q("SELECT * FROM ghi WHERE r=? AND st='ghep' ORDER BY ts").all(Number(r)); }

  /* ---- máy tính được phép gửi bản ghi vào ---- */
  get dsMay() { return this.kho.get('ghi.may') || []; }
  /** Mã chỉ hiện một lần, máy chủ chỉ giữ dấu của mã. Mã này chỉ gửi bản ghi vào được, không đọc được gì trong app. */
  themMay(ten, acc = '') { ten = String(ten || '').trim().slice(0, 40) || 'Máy tính'; const l = this.dsMay; if (l.length >= 10) throw LOI(400, 'Đã đủ 10 máy, bỏ bớt máy cũ trước'); const m = ma(), id = dau(`${m}id`).slice(0, 10); this.kho.set('ghi.may', [...l, { id, ten, acc: this.kho.q("SELECT 1 FROM acc WHERE id=? AND kind='zalo'").get(acc) ? acc : '', h: dau(m), ts: this.nay() }]); return { id, ma: m }; }
  boMay(id) { this.kho.set('ghi.may', this.dsMay.filter(m => m.id !== id)); this.song.delete(id); return { ok: true }; }
  mayCua(q) { const m = /^Bearer ([\w-]{43})$/.exec(q.headers.authorization || ''), x = m && this.dsMay.find(y => y.h === dau(m[1])); if (!x) throw LOI(401, 'Máy này chưa được phép gửi bản ghi. Vào Cài đặt của app để thêm lại.'); return x; }

  /* ---- nhận từ máy tính ---- */
  chao(m, b) { const cu = this.song.get(m.id); this.song.set(m.id, { luc: this.nay(), ban: String(b.ban || '').slice(0, 20), dang: b.dang === true, cho: Math.max(0, Number(b.cho) || 0), loi: String(b.loi || '').slice(0, 200) }); if (!cu || cu.dang !== (b.dang === true) || cu.loi !== String(b.loi || '').slice(0, 200)) this.bao(); return { ok: true, ten: m.ten, gio: this.nay() }; }
  mo(m, b) {
    const id = String(b.id || '').toLowerCase(); if (!/^[0-9a-f-]{36}$/.test(id)) throw LOI(400, 'Sai mã bản ghi'); const c = this.dong(id); if (c) { if (c.may !== m.id) throw LOI(409, 'Bản ghi này của máy khác'); return c.st === 'nhan' ? { co: this.co(c.path) } : { co: c.size, xong: true }; }
    const size = Number(b.size), ts = Number(b.ts), dur = Number(b.dur); if (!Number.isSafeInteger(size) || size <= 44 || size > TO || !/^[0-9a-f]{64}$/.test(b.sha || '') || !(ts > 1.6e12) || !(dur > 0)) throw LOI(400, 'Thiếu thông tin bản ghi');
    if (this.tep.trong() < size * 2 + 3 * GB) throw LOI(503, 'Ổ đĩa máy chủ đang chật, đợi rồi gửi lại'); const lech = Number(b.nay) > 1.6e12 ? this.nay() - Number(b.nay) : 0; // đồng hồ máy tính có thể chạy sai
    this.kho.q("INSERT INTO ghi(id,nguon,may,ten,ts,dur,size,sha,acc,st,path,luc) VALUES(?,'pc',?,?,?,?,?,?,?,'nhan',?,?)").run(id, m.id, String(b.ten || '').slice(0, 120), Math.round(ts + lech), Math.round(dur), size, b.sha, m.acc || null, path.join(this.dir, `${id}.wav`), this.nay()); return { co: 0 };
  }
  async khuc(m, q, id, tu) {
    const c = this.dong(id); if (!c || c.may !== m.id) throw LOI(404, 'Không có bản ghi này'); if (c.st !== 'nhan') return { co: c.size, xong: true }; const co = this.co(c.path); if (Number(tu) !== co && co < c.size) return { co }; if (this.dangNhan.has(id)) throw LOI(409, 'Đang nhận dở khúc trước'); this.dangNhan.add(id);
    try {
      if (co < c.size) { let n = 0; const day = Math.min(KHUC, c.size - co); await pipeline(q, async function* (s) { for await (const b of s) { n += b.length; if (n > day) throw LOI(413, 'Khúc này dài quá'); yield b; } }, fs.createWriteStream(c.path, { flags: 'a', mode: 0o600 })); }
      const moi = this.co(c.path); if (moi < c.size) return { co: moi };
      const h = createHash('sha256'), d = await fs.promises.open(c.path); let w; try { w = docWav((await d.read(Buffer.alloc(4096), 0, 4096, 0)).buffer); } finally { await d.close(); } await pipeline(fs.createReadStream(c.path), h);
      if (h.digest('hex') !== c.sha) { fs.rmSync(c.path, { force: true }); this.log(`[ghi] ${id}: nhận đủ nhưng không khớp, xin gửi lại`); return { co: 0 }; } if (!w) { fs.rmSync(c.path, { force: true }); this.kho.q('DELETE FROM ghi WHERE id=?').run(id); throw LOI(422, 'Tệp này không phải bản ghi âm'); }
      this.kho.q("UPDATE ghi SET st='doi',dur=? WHERE id=?").run(Math.round((c.size - w.tu) / (w.hz * w.kenh * 2) * 1000), id); this.log(`[ghi] nhận xong ${id}, ${Math.round(c.dur / 1000)} giây`); this.xuLy(id).catch(e => this.log(`[ghi] ${id}: ${e.message}`)); return { co: c.size, xong: true };
    } finally { this.dangNhan.delete(id); }
  }
  /** Lời gọi từ máy tính, không cần đăng nhập app nhưng phải có mã của máy đó */
  async cuaMay(k, q, u, than) {
    const m = this.mayCua(q); if (k === 'khuc') return this.khuc(m, q, u.searchParams.get('id'), u.searchParams.get('tu')); const b = await than(q); if (k === 'chao') return this.chao(m, b); if (k === 'mo') return this.mo(m, b); throw LOI(404, 'Không có');
  }
  /** Cuộc gọi ngay trong app: mở dòng trước khi ghi, gọi xong thì xongApp */
  moApp({ id, acc, conv, ts }) { const p = path.join(this.dir, `${id}.wav`); this.kho.q("INSERT INTO ghi(id,nguon,ts,dur,size,acc,conv,st,path,luc) VALUES(?,'app',?,0,0,?,?,'nhan',?,?)").run(id, ts, acc, conv, p, this.nay()); return p; }
  async xongApp(id) { const g = this.dong(id); if (!g) return; const n = this.co(g.path); if (n < 44 + HZ * 4) { fs.rmSync(g.path, { force: true }); this.kho.q('DELETE FROM ghi WHERE id=?').run(id); return; } this.kho.q("UPDATE ghi SET st='doi',size=?,dur=? WHERE id=?").run(n, Math.round((n - 44) / (HZ * 4) * 1000), id); await this.xuLy(id); }

  /* ---- nén, ghép ---- */
  xuLy(id) { const c = this.dangXuLy.get(id); if (c) return c; const p = this.xuLy1(id).finally(() => this.dangXuLy.delete(id)); this.dangXuLy.set(id, p); return p; }
  async xuLy1(id) {
    const g = this.dong(id); if (g?.st !== 'doi') return; const ra = path.join(this.dir, `${id}.m4a`), tam = `${ra}.part.m4a`; let tron = 1;
    try { await this.may.ffm(['-ignore_length', '1', '-i', g.path, '-af', `aformat=channel_layouts=stereo,${TRON}`, '-ar', String(HZ), '-c:a', 'aac', '-b:a', '64k', '-movflags', '+faststart', '-vn', tam], 10 * PHUT); fs.renameSync(tam, ra); fs.rmSync(g.path, { force: true }); }
    catch (e) { fs.rmSync(tam, { force: true }); const n = (this.thu.get(id) || 0) + 1; this.thu.set(id, n); this.log(`[ghi] nén ${id}: ${e.message}`); if (n < 3) throw e; tron = 0; } // nén không được thì giữ nguyên bản gốc
    this.thu.delete(id); const p = tron ? ra : g.path; this.kho.q("UPDATE ghi SET st='cho',path=?,size=?,tron=? WHERE id=?").run(p, this.co(p), tron, id); if (!this.ghep(this.dong(id))) this.bao();
  }
  /** Dòng cuộc gọi hợp với bản ghi nhất. Zalo ghi giờ của dòng này lúc bắt đầu hay lúc kết thúc thì tuỳ nơi, nên thử cả hai. */
  timDong(g) {
    const het = g.ts + g.dur, l = this.kho.q("SELECT m.r,m.conv,m.ts,m.x FROM msg m WHERE m.kind='call' AND m.del=0 AND m.ts BETWEEN ? AND ?").all(g.ts - PHUT, het + 3 * PHUT).filter(m => (g.conv ? m.conv === g.conv : m.conv[0] === 'z' && (!g.acc || m.conv.startsWith(`${g.acc}:`)))), o = [];
    for (const m of l) { const x = JSON.parse(m.x), d = x.dur || 0; if (x.nho || !d) continue; const phu = a => Math.max(0, Math.min(a + d, het) - Math.max(a, g.ts)), p = Math.max(phu(m.ts), phu(m.ts - d)), ngan = Math.min(d, g.dur); if (p < ngan * 0.6 || g.dur > d * 3 + 2 * PHUT) continue; const co = this.kho.q("SELECT COALESCE(sum(dur),0) n FROM ghi WHERE r=? AND st='ghep'").get(m.r).n; if (co + g.dur > d * 1.5 + PHUT) continue; o.push({ r: m.r, conv: m.conv, d: p / Math.max(d, 1) - Math.min(Math.abs(m.ts - het), Math.abs(m.ts - g.ts)) / 6e5 }); }
    return o.sort((a, b) => b.d - a.d)[0] || null;
  }
  ghep(g) { if (g?.st !== 'cho' || g.tay) return false; const d = this.timDong(g); if (!d) return false; this.gan(g, d.r); return true; }
  async ghepHet() { let n = 0; for (const g of this.kho.q("SELECT * FROM ghi WHERE st='cho' AND tay=0 AND ts>?").all(this.nay() - 7 * NGAY)) if (this.ghep(g)) n++; return n; }
  /** Gắn bản ghi vào một dòng cuộc gọi */
  gan(g, r) {
    const m = this.kho.q("SELECT r,conv,ts FROM msg WHERE r=? AND kind='call' AND del=0").get(Number(r)); if (!m) throw LOI(404, 'Không có cuộc gọi này'); if (g.st !== 'cho') throw LOI(409, 'Bản ghi này đã gắn rồi'); if (!this.co(g.path)) throw LOI(404, 'Bản ghi này không còn');
    const i = this.kho.q('SELECT COALESCE(max(i),-1)+1 i FROM tep WHERE r=?').get(m.r).i, e = path.extname(g.path), d = path.join(path.dirname(this.tep.duong(m.r, m.ts, 'x.m4a')), `${m.r}${i ? `-${i}` : ''}${e}`), size = this.co(g.path); fs.renameSync(g.path, d);
    this.kho.tx(() => { this.tep.ghi(m.r, i, { path: d, name: `Ghi âm cuộc gọi ${new Date(g.ts + 7 * 36e5).toISOString().slice(0, 16).replace('T', ' ').replace(':', 'h')}${e}`, mime: e === '.m4a' ? 'audio/mp4' : 'audio/wav', size, st: 'ok' }); this.kho.q("UPDATE ghi SET st='ghep',r=?,i=?,conv=?,acc=?,path=NULL WHERE id=?").run(m.r, i, m.conv, m.conv.split(':')[0], g.id); this.capChu(m.r); });
    this.log(`[ghi] gắn ${g.id} vào cuộc gọi ${m.r}`); this.kho.emit('sua', { conv: m.conv, r: m.r }); this.bao(); return { ok: true, r: m.r, conv: m.conv };
  }
  /** Chữ của một cuộc gọi, gộp từ mọi bản ghi của nó */
  capChu(r) { const l = this.cua(r).filter(g => g.doc === 'ok'); this.kho.datChu(r, l.map(g => dungChu(JSON.parse(g.chu || '[]'))).join('\n')); }
  /** Ghép nhầm: gỡ ra, trả về danh sách chưa ghép và không tự ghép lại */
  async go(r, i = 0) {
    const g = this.cua(r).find(x => x.i === Number(i)); if (!g) throw LOI(404, 'Không có bản ghi này'); const f = await this.tep.lay(g.r, g.i); if (!f) throw LOI(404, 'Chưa lấy được bản ghi về, thử lại sau'); const d = path.join(this.dir, `${g.id}${path.extname(f.path)}`); await fs.promises.copyFile(f.path, d);
    this.kho.tx(() => { this.kho.q('DELETE FROM tep WHERE r=? AND i=?').run(g.r, g.i); this.kho.q("UPDATE ghi SET st='cho',tay=1,r=NULL,i=NULL,conv=NULL,path=? WHERE id=?").run(d, g.id); this.capChu(g.r); }); fs.rmSync(f.path, { force: true }); await this.boKho(g.r, g.i); this.kho.emit('sua', { conv: g.conv, r: g.r }); this.bao(); return { ok: true, g: g.id };
  }
  /** Xoá tiếng của một bản ghi. giuChu: chỉ xoá tiếng vì hết hạn giữ, chữ vẫn còn */
  async xoa(g, giuChu = false) {
    if (!g || g.st === 'xoa') throw LOI(404, 'Không có bản ghi này'); if (['nhan', 'doi'].includes(g.st)) throw LOI(409, 'Bản ghi này đang về, đợi một chút rồi xoá');
    if (g.r) { const t = this.tep.dong(g.r, g.i); if (t?.path) fs.rmSync(t.path, { force: true }); this.kho.tx(() => { this.kho.q('DELETE FROM tep WHERE r=? AND i=?').run(g.r, g.i); this.kho.q(`UPDATE ghi SET st='${giuChu ? 'chu' : 'xoa'}'${giuChu ? '' : ",chu=NULL,doc=''"} WHERE id=?`).run(g.id); if (!giuChu) this.capChu(g.r); }); await this.boKho(g.r, g.i); this.kho.emit('sua', { conv: g.conv, r: g.r }); }
    else { if (g.path) fs.rmSync(g.path, { force: true }); this.kho.q("UPDATE ghi SET st='xoa',chu=NULL,doc='',path=NULL WHERE id=?").run(g.id); } this.bao(); return { ok: true };
  }
  /** Bỏ bản cất trên Telegram. Còn nằm chung gói mã hoá của kho cũ thì app chỉ quên chỗ, gói bị xoá khi chuyển xong các tệp khác. */
  async boKho(r, i) { const l = this.kho.q('SELECT k,tg FROM luu WHERE r=? AND i=?').get(r, i); if (!l) return; this.kho.q('DELETE FROM luu WHERE r=? AND i=?').run(r, i); if (!this.kho.q('SELECT 1 FROM luu WHERE k=? AND tg=? LIMIT 1').get(l.k, l.tg)) { const m = this.luu?.mang; await (m?.id === l.k ? m : m?.khac?.(l.k))?.xoa(l.tg).catch(e => this.log(`[ghi] xoá gói cũ: ${e.message}`)); } }

  /* ---- chuyển thành chữ ---- */
  /** Nghe tiếp một đoạn. Trả true khi xong cả bản. */
  async doc1(g) {
    let p = g.path; if (g.st === 'ghep') { const f = await this.tep.lay(g.r, g.i); if (!f) throw LOI(404, 'bản ghi không còn'); p = f.path; } const tam = path.join(this.dir, `${g.id}.${g.tien}`), tu = g.tien;
    try {
      await this.may.ffm(['-ss', String(tu / 1000), '-t', String(DOAN), '-i', p, '-af', `aformat=channel_layouts=stereo${g.tron ? `,${TACH}` : ''}`, '-ar', String(HZ), '-ac', '2', '-c:a', 'pcm_s16le', '-f', 's16le', `${tam}.raw`], 5 * PHUT);
      const b = await fs.promises.readFile(`${tam}.raw`), n = Math.floor(b.length / 4), W = HZ / 10, E = [[], []]; for (const k of [0, 1]) for (let i = 0; i + W <= n; i += W) { let s = 0; for (let j = i; j < i + W; j++) { const v = b.readInt16LE(j * 4 + k * 2); s += v * v; } E[k].push(Math.sqrt(s / W)); }
      let het = n; const cuoi = n < (DOAN - 1) * HZ; if (!cuoi) { let tot = Infinity; for (let i = E[0].length - TIM * 10; i < E[0].length - 5; i++) { let s = 0; for (let j = i; j < i + 5; j++) s += E[0][j] + E[1][j]; if (s < tot) { tot = s; het = (i + 2) * W; } } }
      const kq = [[], []]; for (const k of [0, 1]) {
        const cao = [...E[k].slice(0, Math.ceil(het / W))].sort((x, y) => y - x)[5] || 0; if (cao < 90) continue; // cả đoạn im lặng
        const w = Buffer.alloc(het * 2); for (let i = 0; i < het; i++) w.writeInt16LE(b.readInt16LE(i * 4 + k * 2), i * 2); const f = `${tam}.${k}.wav`; await fs.promises.writeFile(f, Buffer.concat([dauWav(HZ, 1, w.length), w]), { mode: 0o600 });
        for (const c of await this.may.cau(f, this.dir)) { const s = c.s.replace(/\s+/g, ' ').trim(), a = Math.max(0, c.a), z = Math.min(Math.max(c.b, a + 100), het / HZ * 1000), to = Math.max(0, ...E[k].slice(Math.floor(a / 100), Math.ceil(z / 100))); if (to < 60 || biaDat(s) || /^[[(♪*].*[\])♪*]$/.test(s) || !/\p{L}|\d/u.test(s)) continue; const l = kq[k]; if (l.length > 1 && a + tu - l.at(-1)[2] < 2000 && flat(l.at(-1)[3]) === flat(s) && flat(l.at(-2)[3]) === flat(s)) continue; // máy nghe kẹt, lặp mãi một câu
          l.push([k, a + tu, z + tu, s]); }
      }
      const l = [...JSON.parse(g.chu || '[]'), ...boVong(kq[0], kq[1]), ...kq[1]].sort((x, y) => x[1] - y[1]); const CON = "id=? AND st IN ('cho','ghep')"; if (!this.kho.q(`UPDATE ghi SET chu=?,tien=? WHERE ${CON}`).run(JSON.stringify(l), tu + Math.round(het / HZ * 1000), g.id).changes) return true; /* người dùng vừa xoá bản ghi này: không ghi lại chữ của nó */ if (!cuoi) return false;
      this.kho.q(`UPDATE ghi SET doc=?,tien=dur WHERE ${CON}`).run(l.length ? 'ok' : 'khong', g.id); return true;
    } finally { for (const e of ['.raw', '.0.wav', '.1.wav']) fs.rmSync(tam + e, { force: true }); }
  }
  /** Việc nền: từng bản một, mới trước. Máy bận thì đợi lượt sau, nghe tới đâu giữ tới đó. */
  async nen() {
    if (this.dangNen || this.dung) return 0; this.dangNen = true; let n = 0; const { kho } = this;
    try {
      for (const { id } of kho.q("SELECT id FROM ghi WHERE st='doi'").all()) await this.xuLy(id).catch(e => this.log(`[ghi] ${id}: ${e.message}`)); await this.ghepHet();
      while (!this.dung && this.may.coTieng) {
        const g = kho.q(`SELECT * FROM ghi WHERE st IN ('cho','ghep') AND (doc='can' ${kho.get('ghi.chu', true) ? "OR doc=''" : ''}) ORDER BY doc='can' DESC, tien>0 DESC, ts DESC LIMIT ?`).all(1 + this.hoan.size).find(g => g.doc === 'can' || !(this.hoan.get(g.id) > this.nay())); if (!g || ((this.tai() > 1.1 || this.may.nghiTieng) && g.doc !== 'can')) break; this.dangDoc = g.id;
        try { const xong = await this.doc1(g); if (g.r) kho.emit('sua', { conv: g.conv, r: g.r }); this.thu.delete(`c${g.id}`); this.hoan.delete(g.id); if (!xong) continue; n++; this.xongDoc(this.dong(g.id)); } catch (e) { if (e.st === 503 || this.dung) break; this.log(`[ghi] chuyển chữ ${g.id}: ${e.message}`); const t = (this.thu.get(`c${g.id}`) || 0) + 1; this.thu.set(`c${g.id}`, t); if ((this.may.nghiTieng || e.tam) && g.doc !== 'can') { if (t > 1) this.hoan.set(g.id, this.nay() + 6 * 60 * PHUT); break; } /* máy nghe hay máy chủ trục trặc chứ không phải bản ghi hỏng: đừng bỏ hẳn, hai lần liền thì để các bản khác lên trước */ if (t >= 3) { kho.q("UPDATE ghi SET doc='loi' WHERE id=?").run(g.id); if (g.r) kho.emit('sua', { conv: g.conv, r: g.r }); } else break; }
      }
    } finally { this.dangNen = false; this.dangDoc = null; } return n;
  }
  xongDoc(g) {
    if (!g) return; if (g.st === 'ghep') { this.kho.tx(() => this.capChu(g.r)); this.kho.emit('sua', { conv: g.conv, r: g.r }); return; }
    // Gọi đi mà không ai nghe: bản ghi chỉ có tiếng chuông, không ghép được vào cuộc gọi nào thì bỏ
    if (g.doc === 'khong' && g.dur < 100_000 && this.kho.q("SELECT 1 FROM msg WHERE kind='call' AND ts BETWEEN ? AND ? AND json_extract(x,'$.nho')=1 LIMIT 1").get(g.ts - 15_000, g.ts + g.dur + PHUT)) { this.log(`[ghi] ${g.id}: cuộc gọi không ai nghe, bỏ bản ghi`); return this.xoa(g).catch(() => {}); } this.bao();
  }
  /** Người dùng bấm Chuyển thành chữ */
  yeuCau(r) { const l = this.cua(r); if (!l.length) throw LOI(404, 'Cuộc gọi này không có bản ghi'); if (!this.may.coTieng) throw LOI(503, 'Máy chủ chưa có máy nghe tiếng'); for (const g of l) if (g.doc !== 'ok') { this.thu.delete(`c${g.id}`); this.kho.q("UPDATE ghi SET doc='can',tien=CASE WHEN doc='khong' THEN 0 ELSE tien END,chu=CASE WHEN doc='khong' THEN NULL ELSE chu END WHERE id=?").run(g.id); } this.kho.emit('sua', { conv: l[0].conv, r: Number(r) }); this.nen().catch(e => this.log(`[ghi] ${e.message}`)); return { ok: true }; }
  /** Hết hạn giữ thì xoá tiếng, chữ vẫn còn. Bản tải lên dở quá 7 ngày cũng bỏ. */
  async don() {
    const giu = this.kho.get('ghi.giu', 0); let n = 0; if (giu > 0) for (const g of this.kho.q("SELECT * FROM ghi WHERE st IN ('cho','ghep') AND ts<? AND doc IN ('ok','khong','loi')").all(this.nay() - giu * NGAY)) { await this.xoa(g, g.st === 'ghep').catch(e => this.log(`[ghi] ${e.message}`)); n++; }
    for (const g of this.kho.q("SELECT id,path FROM ghi WHERE st='nhan' AND nguon='pc' AND luc<?").all(this.nay() - 7 * NGAY)) { fs.rmSync(g.path, { force: true }); this.kho.q('DELETE FROM ghi WHERE id=?').run(g.id); } if (n) this.log(`[ghi] xoá tiếng của ${n} bản ghi quá ${giu} ngày`); return n;
  }

  /* ---- cho màn hình ---- */
  tt() { const n = this.nay(); return { chu: this.kho.get('ghi.chu', true), giu: this.kho.get('ghi.giu', 0), vps: this.kho.get('ghi.vps', false), cho: this.kho.q("SELECT count(*) n FROM ghi WHERE st='cho' AND luc<?").get(n - 5 * PHUT).n, n: this.kho.q("SELECT count(*) n FROM ghi WHERE st='ghep'").get().n, may: this.dsMay.map(({ h: _, ...m }) => { const s = this.song.get(m.id); return { ...m, ...(s ? { luc: s.luc, ban: s.ban, dang: s.dang && n - s.luc < 15 * PHUT, tre: s.cho, loi: s.loi } : {}) }; }) }; }
  ds() { return this.kho.q("SELECT id,nguon,ten,ts,dur,conv,doc,chu,tien,may FROM ghi WHERE st='cho' ORDER BY ts DESC LIMIT 100").all().map(g => ({ g: g.id, ts: g.ts, dur: g.dur, ten: g.conv ? this.kho.conv(g.conv)?.name || g.ten : g.ten, may: this.dsMay.find(m => m.id === g.may)?.ten || '', doc: g.doc, pt: g.dur ? Math.round(g.tien / g.dur * 100) : 0, chu: g.chu ? dungChu(JSON.parse(g.chu)).slice(0, 600) : '' })); }
  /** Các cuộc gọi gần giờ của bản ghi, để người dùng tự chọn */
  gan2(g) { return this.kho.q("SELECT m.r,m.conv,m.ts,m.text,c.name ten FROM msg m JOIN conv c ON c.id=m.conv WHERE m.kind='call' AND m.del=0 AND c.kin=0 AND m.ts BETWEEN ? AND ? ORDER BY abs(m.ts-?) LIMIT 20").all(g.ts - NGAY, g.ts + g.dur + NGAY, g.ts + g.dur); }
  tat() { this.dung = true; this.kho.off('tin', this.nghe); }
}
