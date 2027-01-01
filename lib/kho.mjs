// Kho dữ liệu của app: một file SQLite, có chỉ mục tìm toàn văn không dấu.
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, chmodSync } from 'node:fs';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import { flat, words, mot, timDuoc, cumTim, laBao, roHon, hinhCx, gonCx, tuTk, tenTk } from './norm.mjs';
import { xetLuat, THOI } from './cho.mjs';
import { Ten, dkNguoi, taiKhoan } from './ten.mjs';
import { TAN } from './loc-tan.mjs';

const NGAY = 864e5, THOAI = '[Tin thoại]', DAU_TAN = `CASE WHEN x='${TAN}' OR EXISTS(SELECT 1 FROM tan t WHERE t.r=msg.r) THEN '${TAN}' ELSE '{}' END`, LUC = () => performance.timeOrigin + performance.now(); // giờ đếm, chỉ đi tới chứ không lùi theo đồng hồ máy: trang so hai câu trả lời xem cái nào đếm sau
/** Tin gửi hỏng còn hiện trong cuộc của nó, còn giữ tệp và còn đánh dấu đỏ ngoài danh sách bấy lâu */
export const GIU_LOI = 30 * NGAY;
export class Kho extends EventEmitter {
  constructor(dir) {
    super(); this.setMaxListeners(100);
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    this.dir = dir;
    const f = path.join(dir, 'motmoi.db'), db = this.db = new DatabaseSync(f); this.canhCham(db);
    try { chmodSync(f, 0o600); } catch { /* Windows */ }
    db.exec(`PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL; PRAGMA busy_timeout=5000; PRAGMA cache_size=-65536;
    CREATE TABLE IF NOT EXISTS kv(k TEXT PRIMARY KEY, v TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS acc(id TEXT PRIMARY KEY, kind TEXT NOT NULL, name TEXT NOT NULL, src TEXT NOT NULL DEFAULT '', who TEXT NOT NULL DEFAULT '', cfg TEXT NOT NULL DEFAULT '', ai INTEGER NOT NULL DEFAULT 1);
    CREATE TABLE IF NOT EXISTS conv(id TEXT PRIMARY KEY, acc TEXT NOT NULL, zid TEXT NOT NULL, type INTEGER NOT NULL, name TEXT NOT NULL, norm TEXT NOT NULL, last_ts INTEGER NOT NULL DEFAULT 0, last TEXT NOT NULL DEFAULT '', last_who TEXT NOT NULL DEFAULT '', last_self INTEGER NOT NULL DEFAULT 0, unread INTEGER NOT NULL DEFAULT 0, n INTEGER NOT NULL DEFAULT 0, ai INTEGER NOT NULL DEFAULT 1, quiet INTEGER NOT NULL DEFAULT 0, xong INTEGER NOT NULL DEFAULT 0, topic INTEGER);
    CREATE INDEX IF NOT EXISTS conv_ts ON conv(last_ts DESC);
    CREATE TABLE IF NOT EXISTS msg(r INTEGER PRIMARY KEY, id TEXT NOT NULL UNIQUE, conv TEXT NOT NULL, ts INTEGER NOT NULL, uid TEXT NOT NULL DEFAULT '', who TEXT NOT NULL DEFAULT '', self INTEGER NOT NULL DEFAULT 0, kind TEXT NOT NULL, text TEXT NOT NULL DEFAULT '', x TEXT NOT NULL DEFAULT '{}', reply TEXT, tg INTEGER, del INTEGER NOT NULL DEFAULT 0);
    CREATE INDEX IF NOT EXISTS msg_conv ON msg(conv, ts, r);
    CREATE INDEX IF NOT EXISTS msg_ts ON msg(ts);
    CREATE INDEX IF NOT EXISTS msg_kind ON msg(kind, ts);
    CREATE INDEX IF NOT EXISTS msg_tg ON msg(tg) WHERE tg IS NOT NULL;
    CREATE VIRTUAL TABLE IF NOT EXISTS tim USING fts5(norm, who, them, tokenize='unicode61 remove_diacritics 2', content='');
    CREATE TABLE IF NOT EXISTS chu(r INTEGER PRIMARY KEY, text TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS tep(r INTEGER NOT NULL, i INTEGER NOT NULL, path TEXT, name TEXT, mime TEXT, size INTEGER, st TEXT NOT NULL, tries INTEGER NOT NULL DEFAULT 0, ts INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(r,i));
    CREATE TABLE IF NOT EXISTS boc(r INTEGER PRIMARY KEY, st TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS ten(acc TEXT NOT NULL, uid TEXT NOT NULL, name TEXT NOT NULL, PRIMARY KEY(acc,uid));
    CREATE TABLE IF NOT EXISTS viec(id TEXT PRIMARY KEY, title TEXT NOT NULL, st TEXT NOT NULL, due TEXT, note TEXT, who TEXT, convname TEXT, conv TEXT, quote TEXT, nhom TEXT, created INTEGER, updated INTEGER);
    CREATE TABLE IF NOT EXISTS viecd(id TEXT PRIMARY KEY, st TEXT NOT NULL, ts INTEGER NOT NULL) WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS viecx(id TEXT PRIMARY KEY, hk TEXT NOT NULL DEFAULT '', lan INTEGER NOT NULL DEFAULT 0, mo INTEGER NOT NULL DEFAULT 0, ngo TEXT NOT NULL DEFAULT '') WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS viech(id TEXT PRIMARY KEY, due TEXT NOT NULL, goc TEXT NOT NULL, ts INTEGER NOT NULL) WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS chat(id INTEGER PRIMARY KEY, ts INTEGER NOT NULL, role TEXT NOT NULL, text TEXT NOT NULL, src TEXT NOT NULL DEFAULT '[]');
    CREATE TABLE IF NOT EXISTS gui(id INTEGER PRIMARY KEY, conv TEXT NOT NULL, text TEXT NOT NULL, at INTEGER NOT NULL, st TEXT NOT NULL, err TEXT);
    CREATE TABLE IF NOT EXISTS anh(id TEXT PRIMARY KEY, url TEXT NOT NULL, path TEXT, ts INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS phien(id TEXT PRIMARY KEY, may TEXT NOT NULL, ts INTEGER NOT NULL, last INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS msg_loai ON msg(conv, kind, ts);
    DROP INDEX IF EXISTS msg_uid;
    CREATE INDEX IF NOT EXISTS msg_ai ON msg(uid, conv, ts) WHERE uid<>'';
    CREATE TABLE IF NOT EXISTS goc(r INTEGER PRIMARY KEY, cli TEXT NOT NULL, type TEXT NOT NULL DEFAULT '', c TEXT, ext TEXT, ttl INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS cx(r INTEGER NOT NULL, uid TEXT NOT NULL, icon TEXT NOT NULL, who TEXT NOT NULL DEFAULT '', ts INTEGER NOT NULL, PRIMARY KEY(r,uid,icon)) WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS tv(conv TEXT NOT NULL, uid TEXT NOT NULL, vai INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(conv,uid)) WITHOUT ROWID;
    CREATE INDEX IF NOT EXISTS tv_uid ON tv(uid);
    CREATE TABLE IF NOT EXISTS den(conv TEXT NOT NULL, uid TEXT NOT NULL, nhan INTEGER NOT NULL DEFAULT 0, xem INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(conv,uid)) WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS ocr(r INTEGER NOT NULL, i INTEGER NOT NULL DEFAULT 0, st TEXT NOT NULL, kq TEXT, ts INTEGER NOT NULL, PRIMARY KEY(r,i)) WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS dich(k TEXT PRIMARY KEY, kq TEXT NOT NULL, ts INTEGER NOT NULL) WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS nv(id INTEGER PRIMARY KEY, chu TEXT NOT NULL, ghi TEXT NOT NULL DEFAULT '', at INTEGER NOT NULL DEFAULT 0, lap TEXT NOT NULL DEFAULT '', ng INTEGER NOT NULL DEFAULT 0, cho INTEGER NOT NULL DEFAULT 0, conv TEXT, r INTEGER, st TEXT NOT NULL DEFAULT 'mo', bao INTEGER NOT NULL DEFAULT 0, ts INTEGER NOT NULL, xong INTEGER NOT NULL DEFAULT 0, ly TEXT NOT NULL DEFAULT '');
    CREATE INDEX IF NOT EXISTS nv_st ON nv(st, at);
    CREATE TABLE IF NOT EXISTS mau(id INTEGER PRIMARY KEY, tat TEXT NOT NULL UNIQUE, chu TEXT NOT NULL, dung INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS the(id INTEGER PRIMARY KEY, ten TEXT NOT NULL UNIQUE, mau INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS thec(the INTEGER NOT NULL, conv TEXT NOT NULL, PRIMARY KEY(the,conv)) WITHOUT ROWID;
    CREATE INDEX IF NOT EXISTS thec_conv ON thec(conv);
    CREATE TABLE IF NOT EXISTS sao(r INTEGER PRIMARY KEY, ts INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS thug(r INTEGER PRIMARY KEY, h BLOB, c TEXT, f TEXT NOT NULL DEFAULT '', u INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS nhapd(conv TEXT PRIMARY KEY, x TEXT NOT NULL, ts INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS day(ep TEXT PRIMARY KEY, phien TEXT NOT NULL, p TEXT NOT NULL, a TEXT NOT NULL, ts INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS tan(r INTEGER PRIMARY KEY, at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS cho(conv TEXT PRIMARY KEY, ts INTEGER NOT NULL, loai INTEGER NOT NULL, y TEXT NOT NULL DEFAULT '', r INTEGER NOT NULL DEFAULT 0, nguon TEXT NOT NULL, luc INTEGER NOT NULL) WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS luu(r INTEGER NOT NULL, i INTEGER NOT NULL, k TEXT NOT NULL, tg INTEGER NOT NULL, off INTEGER NOT NULL, len INTEGER NOT NULL, sha TEXT NOT NULL, ts INTEGER NOT NULL, chac INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(r,i)) WITHOUT ROWID;
    CREATE INDEX IF NOT EXISTS luu_tg ON luu(k, tg);
    CREATE TABLE IF NOT EXISTS ghi(id TEXT PRIMARY KEY, nguon TEXT NOT NULL, may TEXT NOT NULL DEFAULT '', ten TEXT NOT NULL DEFAULT '', ts INTEGER NOT NULL, dur INTEGER NOT NULL, size INTEGER NOT NULL, sha TEXT, acc TEXT, conv TEXT, r INTEGER, i INTEGER, st TEXT NOT NULL, tay INTEGER NOT NULL DEFAULT 0, path TEXT, tron INTEGER NOT NULL DEFAULT 0, doc TEXT NOT NULL DEFAULT '', tien INTEGER NOT NULL DEFAULT 0, chu TEXT, luc INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS ghi_r ON ghi(r) WHERE r IS NOT NULL;
    CREATE INDEX IF NOT EXISTS ghi_st ON ghi(st, ts);
    CREATE TABLE IF NOT EXISTS kin(k TEXT PRIMARY KEY, v TEXT NOT NULL) WITHOUT ROWID;
    CREATE INDEX IF NOT EXISTS msg_voten ON msg(uid) WHERE who='' AND self=0 AND uid<>'';
    CREATE INDEX IF NOT EXISTS tep_vps ON tep(r,i) WHERE path IS NOT NULL;
    CREATE INDEX IF NOT EXISTS tep_dang ON tep(st,r) WHERE st<>'ok';`);
    // ghi: bản ghi âm cuộc gọi. nguon: pc hoặc app. st: nhan (đang tải lên), doi (chờ nén), cho (chưa ghép vào cuộc gọi nào), ghep (r và i là chỗ trong bảng tep), chu (tiếng hết hạn đã xoá, chữ còn), xoa. doc: chuyển thành chữ tới đâu, can là người dùng đang đợi. tay: đã gỡ bằng tay, đừng tự ghép
    // tan: tin Telegram có hẹn giờ tự xoá. luu: tệp nằm ở đâu trong kho Telegram (k là kênh, tg là số tin, off và len là khúc trong gói, chac là lúc đã tải ngược về đối chiếu)
    // Cột thêm sau: ghim là thứ tự ghim, tat là mốc hết tắt thông báo (-1 là tắt hẳn), goi là giờ của tin nhắc tên mình mà mình chưa trả lời, an là lúc đưa vào lưu trữ, khac là đang ở mục Khác của Zalo, kin là đang ẩn bằng mã 4 số
    const cot = (b, c, k) => { if (!db.prepare(`PRAGMA table_info(${b})`).all().some(x => x.name === c)) db.exec(`ALTER TABLE ${b} ADD COLUMN ${c} ${k}`); };
    for (const c of ['ghim', 'tat', 'goi', 'an', 'khac', 'kin']) cot('conv', c, 'INTEGER NOT NULL DEFAULT 0'); cot('gui', 'x', "TEXT NOT NULL DEFAULT '{}'");
    cot('mau', 'x', "TEXT NOT NULL DEFAULT '{}'"); // tin nhắn nhanh: ảnh kèm theo, mã của nó trên từng nick Zalo (lib/mau.mjs)
    cot('luu', 'ro', 'INTEGER NOT NULL DEFAULT 0'); // 1: tệp nằm riêng một tin, đọc được; 0: khúc mã hoá trong gói của bản trước
    db.exec('CREATE INDEX IF NOT EXISTS luu_dem ON luu(ro,chac,len)'); // đếm tệp đã cất mà không phải đọc cả bảng nằm rải trên đĩa
    cot('phien', 'ngoai', 'INTEGER NOT NULL DEFAULT 0'); // 1: đăng nhập từ internet, có qua mã 2 lớp
    for (const c of ['kphut', 'kluc', 'kdung', 'khien', 'ksai']) cot('phien', c, 'INTEGER NOT NULL DEFAULT 0'); // khoá khi để yên (lib/khoa-man.mjs): để yên mấy phút, khoá lúc nào, lần cuối có người dùng, có hiện nội dung trên thông báo không, đã sai mã mấy lần
    cot('day', 'app', "TEXT NOT NULL DEFAULT ''"); for (const c of ['keu', 'gui', 'nhan', 'hut']) cot('day', c, 'INTEGER NOT NULL DEFAULT 0'); // app: trống là trình duyệt, còn lại là app Android và loại tin nó nhận (lib/day-app.mjs). keu: máy đó có hiện thông báo cho tin nhắn. gui, nhan: lần gửi và lần điện thoại báo đã nhận gần nhất. hut: số tin gửi liền mà không thấy báo nhận
    for (const b of ['nv', 'gui']) cot(b, 'tele', 'INTEGER NOT NULL DEFAULT 0'); // đã nhắn qua Telegram chưa: nv giữ giờ hẹn đã nhắn, gui là 0 hoặc 1
    // bc: tin làm căn cứ khi app tự đóng. viecx: hồ sơ lần soát trước (hk), lúc người dùng mở lại việc app tự đóng (mo), điều còn ngờ (ngo)
    // viec: uu là của người quan trọng, dong là lúc đóng, dongboi và ly là ai đóng và vì sao, r là tin gốc, src là các tin liên quan
    cot('viec', 'uu', 'INTEGER NOT NULL DEFAULT 0'); cot('viec', 'dong', 'INTEGER NOT NULL DEFAULT 0'); for (const c of ['dongboi', 'ly', 'src', 'nen']) cot('viec', c, "TEXT NOT NULL DEFAULT ''"); cot('viec', 'bc', "TEXT NOT NULL DEFAULT ''"); for (const c of ['boi', 'ly', 'bc']) cot('viecd', c, "TEXT NOT NULL DEFAULT ''"); cot('viec', 'r', 'INTEGER'); cot('viec', 'doi', 'INTEGER NOT NULL DEFAULT 0'); // doi: lúc dời hạn trong app, hạn gốc nằm ở bảng viech
    this.c = new Map(); this.ng = new Ten(this);
  }
  /** Câu lệnh nào giữ app quá 0,25 giây thì ghi vào nhật ký, mỗi câu 10 phút một lần. Kho lớn dần, chỗ nào bắt đầu chậm là thấy ngay chứ không đợi người dùng kêu lag. */
  canhCham(db) {
    const P = db.prepare.bind(db), X = db.exec.bind(db), da = new Map(); this.nguongCham = 250; this.nhip = { n: 0, ms: 0, lau: 0, sql: '' };
    const tinh = (d, sql) => { const h = this.nhip; h.n++; h.ms += d; if (d > h.lau) { h.lau = d; h.sql = sql; } if (d > this.nguongCham) bao(d, sql); };
    const bao = (ms, sql) => { const k = sql.slice(0, 200); if (Date.now() - (da.get(k) || 0) < 6e5) return; da.set(k, Date.now()); this.emit('cham', { ms, sql: sql.replace(/\s+/g, ' ').slice(0, 240) }); };
    db.prepare = sql => { const s = P(sql); for (const k of ['get', 'all', 'run']) { const g = s[k].bind(s); s[k] = (...a) => { const t = performance.now(); try { return g(...a); } finally { tinh(performance.now() - t, sql); } }; } return s; };
    db.exec = sql => { const t = performance.now(); try { return X(sql); } finally { tinh(performance.now() - t, sql); } };
  }
  /** Từ lần hỏi trước tới giờ kho chạy bao nhiêu câu, hết bao lâu, câu nào lâu nhất */
  layNhip() { const h = this.nhip; this.nhip = { n: 0, ms: 0, lau: 0, sql: '' }; return h; }
  q(sql) { let s = this.c.get(sql); if (!s) this.c.set(sql, s = this.db.prepare(sql)); return s; }
  get(k, d = null) { const r = this.q('SELECT v FROM kv WHERE k=?').get(k); return r ? JSON.parse(r.v) : d; }
  bo(k) { this.q('DELETE FROM kv WHERE k=?').run(k); }
  set(k, v) { this.q('INSERT INTO kv(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v').run(k, JSON.stringify(v)); }
  tx(fn) { this.db.exec('BEGIN IMMEDIATE'); try { const r = fn(); this.db.exec('COMMIT'); return r; } catch (e) { this.db.exec('ROLLBACK'); throw e; } }
  close() { this.db.close(); }

  tenOf(acc, uid) { return this.q('SELECT name FROM ten WHERE acc=? AND uid=?').get(acc, String(uid))?.name || ''; }
  /** Tên đang hiện của một người. Đổi thì tin cũ của họ cũng đổi theo, xem lib/ten.mjs. */
  setTen(acc, uid, name) { return this.ng.doi(acc, uid, name); }

  /** Ảnh đại diện. loai: u là người, g là nhóm. url rỗng nghĩa là đã hỏi Zalo và người đó không đặt ảnh. */
  setAnh(acc, loai, zid, url) {
    if (!zid) return false; const id = `${acc}:${loai}:${zid}`, old = this.q('SELECT url FROM anh WHERE id=?').get(id); url = /\/default(\W|$)/.test(url || '') ? '' : String(url || '');
    if (old && (old.url === url || !url)) return false;
    this.q('INSERT INTO anh(id,url,ts) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET url=excluded.url,path=NULL,ts=excluded.ts').run(id, url, Date.now()); return !!url;
  }
  coAnh(acc, loai, zid) { return !!this.q('SELECT 1 FROM anh WHERE id=?').get(`${acc}:${loai}:${zid}`); }
  /** Đường dẫn ảnh đại diện cho giao diện, rỗng nếu chưa có. Nhóm không đặt ảnh thì trả mảng ảnh của vài thành viên để ghép như Zalo. Cloud của tôi trả 'may' để vẽ hình đám mây. */
  anh(acc, loai, zid) {
    const a = zid && this.q("SELECT ts FROM anh WHERE id=? AND url<>''").get(`${acc}:${loai}:${zid}`); if (a) return `${acc}:${loai}:${zid}?v=${a.ts.toString(36)}`;
    if (loai === 'u') return zid && this.get(`${acc}.cloud`) === `${acc}:0:${zid}` ? 'may' : ''; if (loai !== 'g' || !zid) return '';
    const g = this.q("SELECT a.id,a.ts FROM tv v JOIN anh a ON a.id=?1||':u:'||v.uid WHERE v.conv=?1||':1:'||?2 AND a.url<>'' ORDER BY v.uid=?3, v.vai DESC, v.uid LIMIT 4").all(acc, String(zid), String(this.get(`${acc}.uid`) || '')); return g.length > 1 ? g.map(x => `${x.id}?v=${x.ts.toString(36)}`) : '';
  }
  /** Tên này có phải tên sai của một người không: trống, tên tạm, hoặc tên chính chủ (tin đầu do mình gửi thì Zalo kèm tên mình). Người trùng tên thật thì Zalo đã xác nhận và được nhớ trong trungten. */
  tenXau(acc, zid, ten) {
    const n = String(ten ?? '').normalize('NFC').trim(); zid = String(zid); if (!n || n === 'Chưa rõ tên' || n === `Zalo ${zid}` || n === `Zalo …${zid.slice(-6)}`) return true;
    return n === String(this.q('SELECT who FROM acc WHERE id=?').get(acc)?.who || '').normalize('NFC').trim() && zid !== String(this.get(`${acc}.uid`) || '') && !(this.get(`${acc}.trungten`) || []).includes(zid);
  }
  /** Bù tên cho tin nhập trước khi biết tên người gửi. Làm từng khúc, còn nữa thì tự làm tiếp ở nền rồi báo màn hình. */
  vaTen(acc, khuc = 300) {
    const rs = this.q("SELECT m.r,t.name FROM ten t CROSS JOIN msg m ON m.uid=t.uid WHERE t.acc=? AND m.who='' AND m.self=0 AND m.uid<>'' AND m.id LIKE ? LIMIT ?").all(acc, acc + ':%', khuc); if (!rs.length) return 0;
    this.tx(() => { for (const x of rs) this.setWho(x.r, x.name); }); if (rs.length === khuc && !(this.dangVa ??= new Set()).has(acc)) { this.dangVa.add(acc); setTimeout(async () => { try { while (this.db.isOpen && this.vaTen(acc, khuc)) await new Promise(s => setTimeout(s, 30)); if (this.db.isOpen) this.emit('nap'); } catch { /* kho đang đóng */ } finally { this.dangVa.delete(acc); } }, 30).unref?.(); } return rs.length;
  }

  /** Tạo hoặc đổi tên cuộc trò chuyện */
  setConv({ acc, zid, type, name, topic = null }) {
    const id = `${acc}:${type}:${zid}`, old = this.q('SELECT name,topic FROM conv WHERE id=?').get(id);
    name = String(name ?? '').trim();
    if (!old) this.q('INSERT INTO conv(id,acc,zid,type,name,norm,topic) VALUES(?,?,?,?,?,?,?)').run(id, acc, String(zid), type, name || 'Chưa rõ tên', flat(name), topic);
    else if ((name && name !== old.name) || (topic && topic !== old.topic)) this.q('UPDATE conv SET name=?,norm=?,topic=? WHERE id=?').run(name || old.name, flat(name || old.name), topic ?? old.topic, id);
    return id;
  }

  /**
   * Thêm một tin. m = {id, conv, ts, uid, who, self, kind, text, x, reply, tg}
   * live: tin mới về (tính chưa đọc, báo ra màn hình). Trùng id thì chỉ bù phần còn thiếu, trả về null.
   * who là tên kèm theo tin. Người đã có tên trong app (bảng ten) thì tin mang tên đó, để một người chỉ có một tên.
   */
  add(m, live = false) {
    const ht = laBao(m); if (ht) m = { ...m, uid: '', who: '', self: 0, reply: null }; // thông báo của hệ thống không phải lời của ai: không có người gửi, không tính chưa đọc, không coi là mình đã trả lời
    if (m.uid && !m.self) { const who = this.tenOf(taiKhoan(m.conv), m.uid); if (who && who !== m.who) m = { ...m, who }; }
    const x = m.x || {}, ins = this.q('INSERT INTO msg(id,conv,ts,uid,who,self,kind,text,x,reply,tg) VALUES(?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING')
      .run(m.id, m.conv, m.ts, String(m.uid ?? ''), m.who || '', m.self ? 1 : 0, m.kind, m.text || '', JSON.stringify(x), m.reply ? JSON.stringify(m.reply) : null, m.tg ?? null);
    if (!ins.changes) {
      if (m.kind === 'sticker' && x.sid) this.q("UPDATE msg SET x=? WHERE id=? AND kind='sticker' AND x='{}'").run(JSON.stringify(x), m.id);
      if (m.tg || m.reply || m.who) this.q("UPDATE msg SET tg=COALESCE(tg,?1), reply=CASE WHEN ?5 AND (reply IS NULL OR json_extract(reply,'$.g') IS NULL AND json_extract(reply,'$.t') IS NULL) THEN ?2 ELSE COALESCE(reply,?2) END, who=CASE WHEN who='' THEN ?3 ELSE who END WHERE id=?4 AND kind<>'undo' AND (tg IS NULL AND ?1 IS NOT NULL OR reply IS NULL AND ?2 IS NOT NULL OR ?5 AND reply IS NOT NULL AND json_extract(reply,'$.g') IS NULL AND json_extract(reply,'$.t') IS NULL OR who='' AND ?3<>'')").run(m.tg ?? null, m.reply ? JSON.stringify(m.reply) : null, m.who || '', m.id, m.reply && (m.reply.g || m.reply.t) ? 1 : 0); // trích dẫn cũ thiếu mã tin gốc thì thay bằng bản có mã; đủ rồi thì khỏi ghi: mỗi lần mở app nhập lại hơn trăm nghìn tin cũ
      return null;
    }
    const r = Number(ins.lastInsertRowid);
    this.q('INSERT INTO tim(rowid,norm,who,them) VALUES(?,?,?,?)').run(r, timDuoc(m, x), flat(m.who || ''), '');
    if (live) {
      this.q(`UPDATE conv SET n=n+1, unread=CASE WHEN ?=0 THEN unread+? WHEN ?>=last_ts THEN 0 ELSE unread END,
        last=CASE WHEN ?>=last_ts THEN ? ELSE last END, last_who=CASE WHEN ?>=last_ts THEN ? ELSE last_who END, last_self=CASE WHEN ?>=last_ts THEN ? ELSE last_self END, last_ts=max(last_ts,?) WHERE id=?`)
        .run(m.self ? 1 : 0, ht ? 0 : 1, m.ts, m.ts, mot(m).slice(0, 200), m.ts, m.who || '', m.ts, m.self ? 1 : 0, m.ts, m.conv);
      if (m.self) this.q('UPDATE conv SET goi=0 WHERE id=? AND goi>0 AND goi<=?').run(m.conv, m.ts); else if (!ht && this.goiTen(m.conv, m.text)) this.q('UPDATE conv SET goi=? WHERE id=?').run(m.ts, m.conv);
      this.emit('tin', { conv: m.conv, r, ht });
    }
    return r;
  }
  /** Tin trong nhóm có nhắc đích danh chủ tài khoản không */
  goiTen(conv, text) { if (!/^z\d:1:/.test(conv) || !text?.includes('@')) return false; const w = this.q('SELECT who FROM acc WHERE id=?').get(conv.split(':')[0])?.who; return !!w && text.includes(`@${w}`); }
  /** Trong n tin chưa đọc cuối của một nhóm, những tin nào nhắc đích danh mình hoặc nhắc cả nhóm, cũ trước mới sau, tối đa 50 */
  nhacChua(conv, n) { const w = /^z\d:1:/.test(conv) && this.q('SELECT who FROM acc WHERE id=?').get(conv.split(':')[0])?.who; if (!w || !(n > 0)) return []; return this.q("SELECT r FROM (SELECT r,ts,text,kind,x FROM msg WHERE conv=? AND self=0 AND del=0 AND kind<>'undo' ORDER BY ts DESC,r DESC LIMIT ?) WHERE (instr(text,?)>0 OR instr(text,'@All')>0) AND NOT (kind IN ('other','note') AND json_extract(x,'$.ht') IS NOT NULL) ORDER BY ts DESC,r DESC LIMIT 50").all(conv, Math.min(n, 2000), `@${w}`).map(x => x.r).reverse(); }
  /** Dò lại 14 ngày gần nhất: nhóm nào nhắc tên mình mà sau đó mình chưa nói gì */
  tinhGoi(acc) {
    const w = this.q('SELECT who FROM acc WHERE id=?').get(acc)?.who; if (!w) return 0;
    const l = this.db.prepare("SELECT m.conv, max(m.ts) ts FROM conv c CROSS JOIN msg m ON m.conv=c.id WHERE c.acc=? AND c.type=1 AND m.self=0 AND m.ts>? AND c.last_ts>?2 AND instr(m.text,?)>0 GROUP BY m.conv").all(acc, Date.now() - 14 * NGAY, `@${w}`), noi = this.q('SELECT 1 FROM msg WHERE conv=? AND self=1 AND ts>? LIMIT 1'); let n = 0;
    this.tx(() => { this.q('UPDATE conv SET goi=0 WHERE acc=? AND goi>0').run(acc); for (const x of l) if (!noi.get(x.conv, x.ts)) { this.q('UPDATE conv SET goi=? WHERE id=?').run(x.ts, x.conv); n++; } }); return n;
  }

  /** Phần gốc Zalo cần để trích dẫn, thả cảm xúc và thu hồi */
  setGoc(r, o) { if (this.q("SELECT 1 FROM msg WHERE r=? AND kind='undo'").get(r)) o = { cli: o.cli, type: o.type }; /* tin chủ đã xoá hẳn: chỉ giữ mã, không cất lại nội dung */ if (o.cli && o.cli !== '0') this.q('INSERT INTO goc(r,cli,type,c,ext,ttl) VALUES(?,?,?,?,?,?) ON CONFLICT(r) DO UPDATE SET cli=excluded.cli,type=excluded.type,c=excluded.c,ext=excluded.ext,ttl=excluded.ttl').run(r, String(o.cli), String(o.type || ''), o.c && typeof o.c === 'object' ? JSON.stringify(o.c) : null, o.ext ? JSON.stringify(o.ext) : null, Number(o.ttl) || 0); }
  /** icon rỗng là gỡ hết cảm xúc của người đó khỏi tin */
  setCx(r, uid, icon, who = '', ts = Date.now()) {
    icon = gonCx(icon);
    if (!icon) return this.q('DELETE FROM cx WHERE r=? AND uid=?').run(r, uid).changes > 0;
    // Mình thả cảm xúc vào tin cuối của họ cũng là đã đáp lại
    const m = this.q('SELECT conv,ts FROM msg WHERE r=? AND self=0').get(r); if (m && uid === String(this.get(`${m.conv.split(':')[0]}.uid`) || '')) this.q("UPDATE cho SET loai=3,y='Mình đã thả cảm xúc',nguon='luat' WHERE conv=? AND ts<=? AND nguon<>'tay'").run(m.conv, m.ts);
    return this.q('INSERT INTO cx(r,uid,icon,who,ts) VALUES(?,?,?,?,?) ON CONFLICT(r,uid,icon) DO NOTHING').run(r, uid, icon, who, ts).changes > 0;
  }
  /** Tin cuối của mình đã tới đâu. ng: những người vừa xem gần nhất, kèm ảnh. het: lấy hết danh sách để mở bảng ai đã xem. r: hỏi cho đúng một tin của mình, không phải tin cuối. */
  denCua(acc, conv, het = false, r = 0) {
    const m = r ? this.q('SELECT ts,self FROM msg WHERE r=? AND conv=?').get(r, conv) : this.q("SELECT ts,self FROM msg WHERE conv=? AND kind<>'undo' AND NOT (self=0 AND uid='' AND who='' AND kind IN ('other','note')) ORDER BY ts DESC,r DESC LIMIT 1").get(conv); if (!m?.self) return null;
    const l = this.q('SELECT uid,nhan,xem FROM den WHERE conv=?').all(conv).filter(x => x.nhan >= m.ts), xem = l.filter(x => x.xem >= m.ts).sort((a, b) => b.xem - a.xem), ng = x => ({ u: x.uid, ten: this.tenOf(acc, x.uid), anh: this.anh(acc, 'u', x.uid) || undefined });
    return { xem: xem.length, ai: xem.slice(0, 5).map(x => this.tenOf(acc, x.uid)).filter(Boolean), nhan: l.length, ng: (het ? xem : xem.slice(0, 8)).map(ng), ...(het ? { toi: l.filter(x => x.xem < m.ts).map(ng) } : {}) };
  }
  /** Người kia đã nhận (nhan) hoặc đã xem (xem) tới tin gửi lúc ts */
  setDen(conv, uid, cot, ts) { const [n, x] = cot === 'xem' ? [ts, ts] : [ts, 0]; return this.q('INSERT INTO den(conv,uid,nhan,xem) VALUES(?,?,?,?) ON CONFLICT(conv,uid) DO UPDATE SET nhan=max(nhan,excluded.nhan),xem=max(xem,excluded.xem) WHERE excluded.nhan>nhan OR excluded.xem>xem').run(conv, uid, n, x).changes > 0; }
  /** Đã đọc tới tin lúc ts ở máy khác: số chưa đọc chỉ còn những tin sau đó, không bao giờ tăng. Dòng thông báo của ứng dụng (vào nhóm, đổi tên nhóm) không tính là tin chưa đọc. Trả true khi số có đổi. */
  docToi(id, ts) { const c = this.q('SELECT unread FROM conv WHERE id=?').get(id); if (!c?.unread) return false; const { n } = this.q("SELECT count(*) n FROM (SELECT 1 FROM msg WHERE conv=? AND self=0 AND kind<>'undo' AND NOT (uid='' AND who='' AND kind IN ('other','note')) AND ts>? LIMIT ?)").get(id, ts, c.unread); if (n >= c.unread) return false; this.q('UPDATE conv SET unread=? WHERE id=?').run(n, id); return true; }
  /** Đang tắt gửi mà đọc trong app thì Telegram và WeChat không được báo nên bên đó vẫn còn số chưa đọc. Nhớ đã đọc tới giờ nào, để lúc hỏi lại danh sách số đó không bật lên lại. */
  docRieng(id, co = true) { if (co) this.set(`docr:${id}`, this.q('SELECT max(ts) t FROM msg WHERE conv=?').get(id).t || 0); else this.bo(`docr:${id}`); }
  /** n: số chưa đọc bên tài khoản thật. Trả về số nên hiện trong app. */
  conChuaDoc(id, n) { const k = `docr:${id}`, t = Number.isInteger(n) ? this.get(k) : null; if (t === null) return n; if (n < 1) { this.bo(k); return n; } return this.q('SELECT count(*) n FROM (SELECT 1 FROM msg WHERE conv=? AND self=0 AND ts>? LIMIT ?)').get(id, t, n).n; }
  /** Thay nội dung một tin tạm bằng bản thật của Zalo */
  thay(r, m) {
    const c = this.q('SELECT m.text,m.x,m.who,c.text chu FROM msg m LEFT JOIN chu c ON c.r=m.r WHERE m.r=?').get(r); if (!c) return;
    const a = timDuoc(c, JSON.parse(c.x)), b = timDuoc(m, m.x);
    if (a !== b) { const w = flat(c.who), t = flat(c.chu || ''); this.q("INSERT INTO tim(tim,rowid,norm,who,them) VALUES('delete',?,?,?,?)").run(r, a, w, t); this.q('INSERT INTO tim(rowid,norm,who,them) VALUES(?,?,?,?)').run(r, b, w, t); }
    this.q('UPDATE msg SET id=?,ts=?,kind=?,text=?,x=? WHERE r=?').run(m.id, m.ts, m.kind, m.text || '', JSON.stringify(m.x || {}), r); if (m.x?.zi) this.emit('the', r); // thẻ Zalo vẽ sẵn nằm ở dòng cũ: bộ đọc thẻ chỉ dò dòng mới nên phải báo
  }
  /** Tin cũ từng bị đoán sai kiểu, nay đọc ra bản rõ hơn (roHon) thì thay kiểu và nội dung; người gửi, trích dẫn, cảm xúc, chưa đọc và tệp đã tải thì giữ nguyên. m: dòng đang có (r, id, ts, kind, text, x), t: bản mới đọc. Trả true nếu có thay. */
  doiKieu(m, t) {
    let x; try { x = JSON.parse(m.x); } catch { return false; } if (!roHon({ kind: m.kind, text: m.text, x }, t)) return false;
    const f = this.q('SELECT st,path,mime FROM tep WHERE r=? AND i=0').get(m.r), co = f && f.st !== 'loi' && f.st !== 'het'; if (co && !x.href && !x.alt) return false; // ảnh lấy về bằng đường khác, đang xem được
    this.thay(m.r, { id: m.id, ts: m.ts, kind: t.kind, text: t.text, x: { ...(x.tag ? { tag: x.tag } : {}), ...t.x } }); if (t.kind === 'undo') this.q('UPDATE msg SET del=1 WHERE r=?').run(m.r);
    if (f && !co) this.q('DELETE FROM tep WHERE r=? AND i=0').run(m.r); // lần trước tải hỏng vì sai kiểu thì cho tải lại
    else if (co && (t.kind === 'video' || t.kind === 'voice') && /^image\//.test(f.mime || '')) this.q('UPDATE tep SET mime=? WHERE r=? AND i=0').run(t.kind === 'video' ? 'video/mp4' : /\.m4a$/i.test(f.path || '') ? 'audio/mp4' : 'audio/aac', m.r); // tải về lúc còn mang tên ảnh
    return true;
  }
  /** Dòng này là thông báo của hệ thống chứ không phải lời ai: bỏ người gửi, bớt khỏi số chưa đọc nếu nó đang được tính */
  thanhBao(r, d) {
    const m = this.q('SELECT m.conv,m.ts,m.self,m.text,m.x,m.who,k.unread,k.last_ts,c.text chu FROM msg m JOIN conv k ON k.id=m.conv LEFT JOIN chu c ON c.r=m.r WHERE m.r=?').get(r); if (!m) return;
    if (!m.self && m.unread > 0 && this.q('SELECT count(*) n FROM (SELECT 1 FROM msg WHERE conv=? AND self=0 AND ts>? LIMIT ?)').get(m.conv, m.ts, m.unread).n < m.unread) this.q('UPDATE conv SET unread=unread-1 WHERE id=?').run(m.conv);
    const t = flat(m.chu || ''); this.q("INSERT INTO tim(tim,rowid,norm,who,them) VALUES('delete',?,?,?,?)").run(r, timDuoc(m, JSON.parse(m.x)), flat(m.who), t); this.q('INSERT INTO tim(rowid,norm,who,them) VALUES(?,?,?,?)').run(r, timDuoc(d, d.x), '', t);
    this.q("UPDATE msg SET kind=?,text=?,x=?,uid='',who='',self=0,reply=NULL WHERE r=?").run(d.kind, d.text, JSON.stringify(d.x), r); if (m.ts >= m.last_ts) { this.tinhLai1(m.conv); this.q("DELETE FROM cho WHERE conv=? AND nguon<>'tay'").run(m.conv); }
  }
  /** Tin thoại cũ lấy từ điện thoại từng bị đoán là video nên không nghe được. Sửa một lần, dò theo chỉ mục từng cuộc trò chuyện. */
  vaThoai() {
    if (this.get('va.thoai')) return 0; const l = this.q("SELECT m.r,m.id,m.ts,m.x,m.conv,c.last_ts FROM conv c CROSS JOIN msg m INDEXED BY msg_loai ON m.conv=c.id AND m.kind='video' WHERE c.id>='z' AND c.id<'{' AND m.x LIKE '%voice%.aac%'").all().filter(m => /^https:\/\/[\w-]*voice[\w.-]*\.(zdn|zadn)\.vn\//.test(JSON.parse(m.x).href || ''));
    this.tx(() => { for (const m of l) this.thay(m.r, { id: m.id, ts: m.ts, kind: 'voice', text: '', x: JSON.parse(m.x) }); for (const c of new Set(l.filter(m => m.ts >= m.last_ts).map(m => m.conv))) this.tinhLai1(c); this.set('va.thoai', Date.now()); }); for (const m of l) this.emit('sua', { conv: m.conv, r: m.r }); return l.length;
  }
  /** Thành viên nhóm. vai: 2 trưởng nhóm, 1 phó nhóm, 0 thành viên */
  setTV(conv, ds, truong = '', pho = []) { this.q('DELETE FROM tv WHERE conv=?').run(conv); const i = this.q('INSERT OR REPLACE INTO tv(conv,uid,vai) VALUES(?,?,?)'); for (const u of new Set(ds)) if (/^\d+$/.test(u)) i.run(conv, u, u === truong ? 2 : pho.includes(u) ? 1 : 0); }

  /** Chữ bóc từ tệp hoặc từ tin thoại, để tìm được cả nội dung bên trong */
  addChu(r, text, thay = false) {
    text = String(text || '').slice(0, 200_000); const cu = this.q('SELECT text FROM chu WHERE r=?').get(r)?.text;
    if (!text || (cu !== undefined && (!thay || text.length <= cu.length))) return;
    const m = this.q('SELECT text,x,who FROM msg WHERE r=?').get(r); if (!m) return;
    const x = JSON.parse(m.x), a = timDuoc(m, x), w = flat(m.who);
    this.q('INSERT INTO chu(r,text) VALUES(?,?) ON CONFLICT(r) DO UPDATE SET text=excluded.text').run(r, text);
    this.q("INSERT INTO tim(tim,rowid,norm,who,them) VALUES('delete',?,?,?,?)").run(r, a, w, flat(cu || ''));
    this.q('INSERT INTO tim(rowid,norm,who,them) VALUES(?,?,?,?)').run(r, a, w, flat(text));
  }
  /** Đặt hẳn phần chữ đi kèm một tin, trống là bỏ */
  datChu(r, text) {
    text = String(text || '').slice(0, 200_000); const cu = this.q('SELECT text FROM chu WHERE r=?').get(r)?.text || '', m = this.q('SELECT text,x,who FROM msg WHERE r=?').get(r); if (!m || cu === text) return; const a = timDuoc(m, JSON.parse(m.x)), w = flat(m.who);
    if (text) this.q('INSERT INTO chu(r,text) VALUES(?,?) ON CONFLICT(r) DO UPDATE SET text=excluded.text').run(r, text); else this.q('DELETE FROM chu WHERE r=?').run(r);
    this.q("INSERT INTO tim(tim,rowid,norm,who,them) VALUES('delete',?,?,?,?)").run(r, a, w, flat(cu)); this.q('INSERT INTO tim(rowid,norm,who,them) VALUES(?,?,?,?)').run(r, a, w, flat(text));
  }
  setWho(r, who) {
    const m = this.q('SELECT m.text,m.x,m.who,c.text chu FROM msg m LEFT JOIN chu c ON c.r=m.r WHERE m.r=?').get(r); if (!m || m.who === who) return;
    const a = timDuoc(m, JSON.parse(m.x)), t = flat(m.chu || '');
    this.q("INSERT INTO tim(tim,rowid,norm,who,them) VALUES('delete',?,?,?,?)").run(r, a, flat(m.who), t);
    this.q('INSERT INTO tim(rowid,norm,who,them) VALUES(?,?,?,?)').run(r, a, flat(who), t);
    this.q('UPDATE msg SET who=? WHERE r=?').run(who, r);
  }

  /** Tin mới nhất người khác gửi trong các cuộc riêng (0) hay nhóm (1) của một nick. Không tính tin mình gửi, vì gửi vẫn được cả khi đường nghe tin đã chết. */
  tinCuoi(acc, type) {
    let c = null; const m = this.q("SELECT id,ts FROM msg WHERE conv=? AND self=0 AND id GLOB ? ORDER BY ts DESC, r DESC LIMIT 1"), g = `${acc}:[0-9]*`;
    for (const { id } of this.q('SELECT id FROM conv WHERE acc=? AND type=? AND last_ts>0 ORDER BY last_ts DESC LIMIT 12').all(acc, type)) { const t = m.get(id, g); if (t && t.ts > (c?.ts || 0)) c = { id: t.id.slice(acc.length + 1), ts: t.ts }; } return c;
  }
  /** Tính lại dòng cuối và số tin sau khi nhập hàng loạt. ds: chỉ những cuộc vừa đổi, bỏ trống là cả tài khoản (nặng khi kho lớn) */
  tinhLai(acc, ds = null) {
    const cs = ds ? [...new Set(ds)].filter(Boolean).map(id => ({ id })) : this.q('SELECT id FROM conv WHERE acc=?').all(acc), last = this.q("SELECT ts,who,self,kind,text FROM msg WHERE conv=? AND kind<>'undo' ORDER BY ts DESC, r DESC LIMIT 1"), n = this.q("SELECT count(*) n FROM msg WHERE conv=? AND kind<>'undo'");
    const up = this.q('UPDATE conv SET last_ts=?,last=?,last_who=?,last_self=?,n=? WHERE id=?');
    this.tx(() => { for (const { id } of cs) { const l = last.get(id); if (l) up.run(l.ts, mot(l).slice(0, 200), l.who, l.self, n.get(id).n, id); } });
  }

  /** Như tinhLai nhưng chỉ một cuộc trò chuyện */
  tinhLai1(id) { const l = this.q("SELECT ts,who,self,kind,text FROM msg WHERE conv=? AND kind<>'undo' ORDER BY ts DESC, r DESC LIMIT 1").get(id); this.q("UPDATE conv SET last_ts=?,last=?,last_who=?,last_self=?,n=(SELECT count(*) FROM msg WHERE conv=? AND kind<>'undo') WHERE id=?").run(l?.ts || 0, l ? mot(l).slice(0, 200) : '', l?.who || '', l?.self || 0, id, id); }
  /** Xoá hẳn nội dung một tin: chữ, tệp, chữ đọc từ ảnh. Trả về đường dẫn các tệp cần xoá trên đĩa. */
  xoaHan(r) {
    const m = this.q('SELECT m.conv,m.kind,m.text,m.x,m.who,c.text chu FROM msg m LEFT JOIN chu c ON c.r=m.r WHERE m.r=?').get(r); if (!m) return []; this.emit('xoaHan', m); const p = this.q('SELECT path FROM tep WHERE r=? AND path IS NOT NULL').all(r).map(t => t.path), w = flat(m.who);
    this.tx(() => {
      this.q("INSERT INTO tim(tim,rowid,norm,who,them) VALUES('delete',?,?,?,?)").run(r, timDuoc(m, JSON.parse(m.x)), w, flat(m.chu || '')); this.q('INSERT INTO tim(rowid,norm,who,them) VALUES(?,?,?,?)').run(r, '', w, '');
      this.q(`UPDATE msg SET kind='undo',text='',x=${DAU_TAN},reply=NULL,del=1 WHERE r=?`).run(r); for (const b of ['chu', 'tep', 'ocr', 'cx', 'sao', 'tan', 'goc', 'boc', 'ghi']) this.q(`DELETE FROM ${b} WHERE r=?`).run(r);
    }); return p;
  }
  /** Xoá sạch nội dung mọi tin của một cuộc trò chuyện trong app. Chỉ giữ mã tin với dòng trống, để tin đã xoá không bị nhập lại. Trả về { tep: đường dẫn cần xoá trên đĩa, rs: số các tin } */
  async xoaConv(id, { it = 500, nghi = 0 } = {}) {
    const o = { tep: [], rs: [] }; for (;;) {
      const l = this.q("SELECT m.r,m.text,m.x,m.who,c.text chu FROM msg m LEFT JOIN chu c ON c.r=m.r WHERE m.conv=? AND (m.kind<>'undo' OR m.who<>'' OR m.uid<>'') LIMIT ?").all(id, it); if (!l.length) break;
      this.tx(() => { for (const m of l) {
        o.rs.push(m.r); for (const t of this.q('SELECT path FROM tep WHERE r=? AND path IS NOT NULL').all(m.r)) o.tep.push(t.path);
        this.q("INSERT INTO tim(tim,rowid,norm,who,them) VALUES('delete',?,?,?,?)").run(m.r, timDuoc(m, JSON.parse(m.x)), flat(m.who), flat(m.chu || '')); this.q('INSERT INTO tim(rowid,norm,who,them) VALUES(?,?,?,?)').run(m.r, '', '', '');
        this.q(`UPDATE msg SET kind='undo',text='',x=${DAU_TAN},reply=NULL,del=1,who='',uid='' WHERE r=?`).run(m.r); for (const b of ['chu', 'tep', 'ocr', 'cx', 'sao', 'tan', 'goc', 'boc', 'luu', 'ghi', 'thug']) this.q(`DELETE FROM ${b} WHERE r=?`).run(m.r);
      } }); await new Promise(s => (nghi ? setTimeout(s, nghi) : setImmediate(s)));
    }
    for (const b of ['den', 'nhapd', 'thec']) this.q(`DELETE FROM ${b} WHERE conv=?`).run(id); this.q('UPDATE conv SET unread=0,goi=0,ghim=0,an=0 WHERE id=?').run(id); this.tinhLai1(id); this.set(`cu:${id}`, { het: true, xoa: Date.now() }); this.bo(`kb:${id}`); return o;
  }
  /** Dựng lại chỉ mục tìm kiếm từ đầu, từng đợt để app vẫn chạy */
  async dungTim(tien = () => {}) {
    this.db.exec("INSERT INTO tim(tim) VALUES('delete-all')"); this.emit('dungTim'); let r = 0, n = 0; const S = this.db.prepare('SELECT m.r,m.text,m.x,m.who,c.text chu FROM msg m LEFT JOIN chu c ON c.r=m.r WHERE m.r>? ORDER BY m.r LIMIT 2000');
    for (;;) { const l = S.all(r); if (!l.length) return n; this.tx(() => { for (const m of l) this.q('INSERT INTO tim(rowid,norm,who,them) VALUES(?,?,?,?)').run(m.r, timDuoc(m, JSON.parse(m.x)), flat(m.who), flat(m.chu || '')); }); r = l.at(-1).r; n += l.length; tien(n); await new Promise(s => setImmediate(s)); }
  }

  /** Tên trong bảng acc có đánh số (Zalo 1, Mail 2), người dùng nhìn không biết là nick nào, nên đi đâu cũng gọi bằng tên thật. tu là chữ ngắn đứng cạnh ảnh đại diện. */
  accs() { return this.q('SELECT id,kind,name,src,who,ai FROM acc ORDER BY kind DESC, id').all().map(a => ({ ...a, tu: tuTk(a), name: tenTk(a) })); }
  /** Các tài khoản đã xoá khỏi danh sách mà còn giữ tin, hay đang xoá dở (lib/bo-acc.mjs) */
  accCat() { return new Set((this.get('acc.cat') || []).map(a => a.id)); }
  tenTk(acc) { const a = this.q('SELECT kind,src,who FROM acc WHERE id=?').get(acc); return a ? tenTk(a) : acc; }
  conv(id) { return this.q('SELECT c.*,a.ai aai,a.kind,a.src FROM conv c JOIN acc a ON a.id=c.acc WHERE c.id=?').get(id); }

  /* ---- ai đang chờ trả lời: bảng cho giữ kết quả xét cho đúng tin cuối, có tin mới là xét lại ---- */
  /** Tin để xét: L là tin của họ sau lượt cuối của mình, T là mấy tin cuối của mình trước đó, đều cũ trước. Nhóm thì chỉ lấy tin nhắc tên mình và tin nói tiếp của người đó. */
  choTin(c) {
    const ch = m => ({ ...m, x: JSON.parse(m.x) }), acc = c.id.split(':')[0], cot = 'r,ts,uid,who,self,kind,text,x,del';
    if (c.type === 1) {
      const w = this.q('SELECT who FROM acc WHERE id=?').get(acc)?.who || '', minh = this.q('SELECT max(ts) t FROM msg WHERE conv=? AND self=1').get(c.id)?.t || 0, g = this.q(`SELECT ${cot} FROM msg WHERE conv=? AND ts>? AND ts<=? AND self=0 AND instr(text,?)>0 ORDER BY ts DESC LIMIT 3`).all(c.id, Math.max(minh, c.xong || 0), c.moc, `@${w}`).reverse(), m = g.at(-1);
      const sau = m ? this.q(`SELECT ${cot} FROM msg WHERE conv=? AND ts>? AND ts<? AND uid=? AND self=0 ORDER BY ts LIMIT 2`).all(c.id, m.ts, m.ts + 6e5, m.uid) : []; return { L: [...g, ...sau].map(ch), T: minh > c.moc - NGAY ? this.q(`SELECT ${cot} FROM msg WHERE conv=? AND self=1 AND ts=? LIMIT 1`).all(c.id, minh).map(ch) : [], thu: null };
    }
    const l = this.q(`SELECT ${cot} FROM msg WHERE conv=? ORDER BY ts DESC, r DESC LIMIT 30`).all(c.id).map(ch), i = l.findIndex(m => m.self || m.ts <= (c.xong || 0)), L = i < 0 ? l : l.slice(0, i), T = []; for (const m of l.slice(L.length)) { if (!m.self || T.length > 2) break; T.push(m); }
    const m = c.type === 2 && L[0], minh = m && String(this.q('SELECT who FROM acc WHERE id=?').get(acc)?.who || '').toLowerCase(), co = v => !!minh && JSON.stringify(v || '').toLowerCase().includes(minh); return { L: L.reverse(), T: T.reverse(), thu: m ? { tu: [m.who, m.x.from].filter(Boolean).join(' '), sub: m.x.sub, cc: !co(m.x.to) && co(m.x.cc) } : null };
  }
  /** Xét bằng luật mọi cuộc có tin mới từ lần xét trước. Rẻ, nên gọi ngay trước khi đếm hay liệt kê. */
  xetCho() {
    const ds = this.q(`SELECT c.id,c.type,c.name,c.xong,${MOC} moc,a.who,x.ts cu,x.loai,x.y,x.r,x.nguon FROM conv c JOIN acc a ON a.id=c.acc LEFT JOIN cho x ON x.conv=c.id WHERE c.last_ts>0 AND ${CHO.join(' AND ')} AND (x.conv IS NULL OR x.ts<>${MOC})`).all(Date.now() - 14 * NGAY); if (!ds.length) return;
    this.tx(() => {
      for (const c of ds) {
        const o = this.choTin(c); let k = null;
        // Đã xét tới giữa chừng mà mình vẫn chưa đáp, họ chỉ nhắn thêm "dạ", nhãn dán... thì giữ kết quả cũ
        if (c.cu && c.cu < c.moc && c.cu > (c.xong || 0) && c.type === 0 && o.L[0]?.ts <= c.cu) { const m = xetLuat({ type: 0, L: o.L.filter(m => m.ts > c.cu), T: [], tenMinh: c.who }); if (m.chac && m.loai === THOI && !/^Đã nghe/.test(m.y)) k = { loai: c.loai, y: c.y, r: c.r, nguon: c.nguon }; }
        k ||= xetLuat({ type: c.type, L: o.L, T: o.T, tenMinh: c.who || '', thu: o.thu });
        this.q('INSERT INTO cho(conv,ts,loai,y,r,nguon,luc) VALUES(?,?,?,?,?,?,?) ON CONFLICT(conv) DO UPDATE SET ts=excluded.ts,loai=excluded.loai,y=excluded.y,r=excluded.r,nguon=excluded.nguon,luc=excluded.luc').run(c.id, c.moc, k.loai, k.y, k.r, k.nguon || (k.chac ? 'luat' : 'doan'), Date.now());
      }
    });
  }
  /** Những cuộc luật mới đoán, để trợ lý xét lại. Bỏ cuộc đang ẩn và nơi chủ không cho trợ lý đọc. */
  choDoan(n = 40) { this.xetCho(); return this.q(`SELECT c.id,c.type,c.name,c.xong,x.ts moc FROM cho x JOIN conv c ON c.id=x.conv JOIN acc a ON a.id=c.acc WHERE x.nguon='doan' AND c.last_ts>0 AND ${CHO.join(' AND ')} AND c.kin=0 AND c.ai=1 AND a.ai=1 ORDER BY x.ts DESC LIMIT ?`).all(Date.now() - 14 * NGAY, n); }
  /** Ghi kết quả trợ lý xét, chỉ khi từ lúc hỏi tới giờ chưa có tin mới và chủ chưa tự chỉnh */
  choGhi(conv, ts, loai, y, nguon) { return this.q("UPDATE cho SET loai=?,y=CASE WHEN ?='' THEN y ELSE ? END,nguon=?,luc=? WHERE conv=? AND ts=? AND nguon='doan'").run(loai, y, y, nguon, Date.now(), conv, ts).changes; }
  /** Chủ tự xếp lại một cuộc. Nhớ vài lần gần nhất để lần sau trợ lý xếp theo. */
  choTay(conv, loai) {
    this.xetCho(); const x = this.q('SELECT x.y,x.r,x.loai,m.text FROM cho x LEFT JOIN msg m ON m.r=x.r WHERE x.conv=?').get(conv); if (!x) return 0; const chu = String(x.text || x.y).replace(/\s+/g, ' ').trim().slice(0, 100);
    if (chu) this.set('cho.day', [...this.get('cho.day', []).filter(d => d.chu !== chu), { chu, loai }].slice(-30)); return this.q("UPDATE cho SET loai=?,nguon='tay',luc=? WHERE conv=?").run(loai, Date.now(), conv).changes;
  }

  /** Danh sách cuộc trò chuyện. tab: all | chuadoc | cho (cần trả lời) | cho2 (nên xem) | cho3 (không cần trả lời) | goi (nhắc tên) | khac (mục Khác) | kin (đang ẩn) | luutru | danhba (người và nhóm chưa có tin nào) | ghim (chỉ ở đầu danh sách). loc: chỉ lấy những cuộc này, xem locNhan */
  convs({ acc = '', tab = 'all', q = '', before = 0, limit = 60, loc = null, id = '', ids = null, loai = -1 }) {
    if (ids) id = JSON.stringify(ids); // lấy đúng những cuộc này
    const db = tab === 'danhba', gh = tab === 'ghim', w = [db ? `c.last_ts=0 AND c.ghim=0 AND c.type<2 AND NOT ${LABOT}` : gh ? 'c.ghim>0' : q || id || tab === 'kin' ? '1' : tab === 'all' ? 'c.last_ts>0 AND c.ghim=0' : 'c.last_ts>0'], a = []; w.push(tab === 'kin' ? 'c.kin=1' : 'c.kin=0'); if (tab === 'khac') w.push('c.khac=1'); else if ((tab === 'all' || tab === 'chuadoc' || gh) && !q && !loc && !id && loai < 0) w.push('c.khac=0');
    if (loai >= 0) { w.push('c.type=?'); a.push(loai); } // 0: người, 1: nhóm
    if (acc) { w.push('c.acc=?'); a.push(acc); } if (id) { w.push(ids ? 'c.id IN (SELECT value FROM json_each(?))' : 'c.id=?'); a.push(id); }
    if (tab === 'chuadoc') w.push('c.unread>0');
    if (!acc && !q && !loc && !id && (tab === 'all' || tab === 'chuadoc')) w.push(`NOT ${BOTIM}`);
    const mc = /^cho[23]?$/.test(tab); if (mc) { this.xetCho(); w.push(...CHO, 'c.id IN (SELECT conv FROM cho WHERE loai=?)'); a.push(Date.now() - 14 * NGAY, Number(tab[3]) || 1); }
    if (tab === 'goi') w.push('c.goi>0');
    if (loc) { w.push('c.id IN (SELECT value FROM json_each(?))'); a.push(JSON.stringify(loc)); }
    if (tab === 'luutru') { w.push(AN); a.push(Date.now()); } else if (!q && !(loc && (tab === 'all' || gh)) && !id && tab !== 'kin') { w.push(`NOT ${AN}`); a.push(Date.now()); }
    const Q = words(q); if (Q.length) { const g = this.ng.khopGoc(q).map(x => `${x.acc}:0:${x.uid}`); w.push(`(${Q.map(() => "instr(' '||c.norm, ?)>0").join(' AND ')}${g.length ? ' OR c.id IN (SELECT value FROM json_each(?))' : ''})`); a.push(...Q, ...(g.length ? [JSON.stringify(g)] : [])); }
    // Tìm theo tên: khớp nguyên từ đứng trước, rồi tới đúng khúc đầu của từ, rồi mới tới lọt trong từ, để gõ "lan" không bị các tên có "lạnh" vừa nhắn đẩy ra khỏi danh sách
    const hon = Q.length && !before ? `CASE WHEN ${Q.map(() => "instr(' '||c.norm||' ', ?)>0").join(' AND ')} THEN 0 WHEN ${Q.map(() => "instr(' '||c.norm, ?)>0").join(' AND ')} THEN 1 ELSE 2 END, ` : '', H = hon ? [...Q.map(x => ` ${x} `), ...Q.map(x => ` ${x}`)] : [];
    if (before) { w.push('c.last_ts<?'); a.push(before); }
    const hong = new Map(this.q("SELECT conv,substr(text,1,120) t,json_extract(x,'$.thoai') g,json_extract(x,'$.tep[0].name') f FROM gui WHERE st='loi' AND at>? ORDER BY id").all(Date.now() - GIU_LOI).map(g => [g.conv, g.t || (g.g ? 'Tin thoại' : g.f || 'Tin')])); // hỏi một lần cho cả danh sách
    return this.db.prepare(`SELECT c.id,c.acc,c.type,c.zid,c.name,c.last_ts,c.last,c.last_who,c.last_self,c.unread,c.n,c.ai,c.quiet,c.ghim,c.tat,c.goi,c.xong,c.an,c.khac,c.kin,(SELECT group_concat(the) FROM thec WHERE conv=c.id) the,(SELECT json_extract(x,'$.chu') FROM nhapd WHERE conv=c.id) nhap${mc ? `,${MOC} moc,(SELECT y FROM cho WHERE conv=c.id) y,(SELECT r FROM cho WHERE conv=c.id) yr,CASE WHEN c.type=1 THEN (SELECT m.who FROM cho x JOIN msg m ON m.r=x.r WHERE x.conv=c.id) END yai` : ''} FROM conv c WHERE ${w.join(' AND ')} ORDER BY ${db ? 'c.type, c.norm' : gh ? 'c.ghim DESC' : `${hon}c.last_ts DESC`} LIMIT ?`).all(...a, ...(db || gh ? [] : H), limit).map(({ zid, tat, an, khac, kin, the: t, nhap, ...c }) => ({ ...c, last: this.ng.chuHien(c.id, this.cuoiThoai(c)), khac: khac ? 1 : undefined, kin: kin ? 1 : undefined, vai: c.type === 1 && this.laTruong(c.id, c.acc) ? 2 : undefined, roi: c.type === 1 && this.get(`roi:${c.id}`) ? 1 : undefined, may: !c.type && this.get(`${c.acc}.cloud`) === c.id ? 1 : undefined, bot: !c.type && this.get(`bot:${c.id}`) ? 1 : undefined, kenh: c.type === 1 && c.acc[0] === 't' && (k => (k ? 1 + (k.viet || 0) : undefined))(this.get(`kenh:${c.id}`)) || undefined, tat: dangTat(tat), an: dangAn(an, c.last_ts, tat) ? 1 : undefined, the: t ? t.split(',').map(Number) : undefined, nhap: nhap ? nhap.slice(0, 120) : undefined, hong: hong.get(c.id), khach: c.type === 2 ? (!c.last_self && c.last_who) || this.khachThu(c.id) : undefined, anh: c.type === 2 ? '' : this.anh(c.acc, c.type ? 'g' : 'u', zid) }));
  }
  /** Trong các tin thoại chưa có chữ này, tin nào máy nghe tiếng Việt đã nghe mà không có lời nói (xem DA_NGHE trong soi.mjs): trang hiện luôn như vậy, khỏi hỏi lại */
  khongLoi(rs) { return new Set(rs.length ? this.q(`SELECT r FROM ocr WHERE i=0 AND st='khong' AND kq='{"n":1}' AND r IN (SELECT value FROM json_each(?))`).all(JSON.stringify(rs)).map(x => x.r) : []); }
  /** Tin cuối là tin thoại đã có chữ thì danh sách hiện luôn lời nói, khỏi phải mở ra mới biết */
  cuoiThoai(c) { if (c.last !== THOAI) return c.last; const s = this.q("SELECT CASE WHEN m.kind='voice' THEN (SELECT text FROM chu WHERE r=m.r) END s FROM msg m WHERE m.conv=? AND m.kind<>'undo' ORDER BY m.ts DESC, m.r DESC LIMIT 1").get(c.id)?.s; /* không dò theo last_ts: tin gửi từ app thì Zalo báo về giờ khác một chút */ return s ? `${THOAI} ${s.replace(/\s+/g, ' ').trim()}`.slice(0, 200) : c.last; }
  /** Các cuộc mang một trong những nhãn này. la: thêm người lạ, là người nhắn riêng trên Zalo mà chưa kết bạn. Nick chưa có danh sách bạn bè thì chưa biết ai lạ nên bỏ qua. */
  locNhan({ the = [], la = false, acc = '' }) {
    const s = new Set(this.q('SELECT DISTINCT conv FROM thec WHERE the IN (SELECT value FROM json_each(?))').all(JSON.stringify(the)).map(x => x.conv));
    if (la) for (const a of this.accs()) { if (a.kind !== 'zalo' || (acc && a.id !== acc)) continue; const ban = this.get(`${a.id}.ban`) || []; if (!ban.length) continue; const quen = [...ban, this.get(`${a.id}.uid`), String(this.get(`${a.id}.cloud`) || '').split(':')[2]].filter(Boolean).map(String); for (const c of this.q('SELECT id FROM conv WHERE acc=? AND type=0 AND last_ts>0 AND kin=0 AND zid NOT IN (SELECT value FROM json_each(?))').all(a.id, JSON.stringify(quen))) s.add(c.id); }
    return [...s];
  }
  /** Luồng thư mà mình là người viết cuối thì vẫn gọi tên người bên kia */
  khachThu(conv) { const m = this.q('SELECT who,uid FROM msg WHERE conv=? AND self=0 ORDER BY ts DESC LIMIT 1').get(conv); if (m) return m.who || m.uid; const t = JSON.parse(this.q("SELECT json_extract(x,'$.to') t FROM msg WHERE conv=? ORDER BY ts DESC LIMIT 1").get(conv)?.t || '[]')[0]; return t ? `Tới ${this.tenDc?.(t) || t}` : undefined; }
  /** Mình có đang là trưởng nhóm không, để thực đơn hiện Giải tán nhóm */
  /** Nhóm Zalo đang tắt quyền gửi tin của thành viên mà mình không phải trưởng hay phó nhóm. t: phần app nhớ về nhóm, có sẵn thì đưa vào cho khỏi đọc lại */
  khoaNhom(conv, t = this.get(`tv:${conv}`)) { return (!!t?.kg && conv[0] === 'z' && !this.q('SELECT vai FROM tv WHERE conv=? AND uid=?').get(conv, String(this.get(`${taiKhoan(conv)}.uid`) || ''))?.vai) || undefined; }
  laTruong(conv, acc) { return this.q('SELECT vai FROM tv WHERE conv=? AND uid=?').get(conv, this.get(`${acc}.uid`) || '')?.vai === 2; }
  /** Các con số của danh sách. chuadoc (số trên mục Chưa đọc), bao (số đỏ) và tk (số đỏ từng tài khoản) không tính mục Khác, vì danh sách Tất cả giấu mục đó. Chưa đọc trong mục Khác đếm riêng ở khacMoi, bỏ cuộc đang tắt thông báo.
      loc: đang lọc nhãn thì Tất cả bày cả cuộc ở mục Khác và bot đã tắt, nên chuadoc cũng tính cả. */
  dem(acc = '', loc = null) {
    this.xetCho(); const doi = this.q('SELECT total_changes() n').get().n, cu = !loc && this.nhoDem?.get(acc), nay = Date.now(); if (cu && cu.doi === doi && nay - cu.luc < 15e3) return { ...cu.v, t: LUC() }; // chưa có gì đổi trong kho thì khỏi đếm lại
    const co = `c.last_ts>0 AND NOT ${AN.replace('?', '?1')} AND c.kin=0`, w = `${co} AND (?2='' OR c.acc=?2)${loc ? ' AND c.id IN (SELECT value FROM json_each(?4))' : ''}`, L = loc ? [JSON.stringify(loc)] : [], v = {
      ...this.q(`SELECT coalesce(sum(x.loai=1),0) cho, coalesce(sum(x.loai=2),0) cho2, coalesce(sum(x.loai=3),0) cho3 FROM cho x JOIN conv c ON x.conv=c.id WHERE ${CHO.join(' AND ').replace('?', '?3')} AND ${w}`).get(nay, acc, nay - 14 * NGAY, ...L),
      ...this.q(`SELECT coalesce(sum(c.unread>0${loc ? '' : ` AND c.khac=0 AND (?2<>'' OR NOT ${BOTIM})`}),0) chuadoc, coalesce(sum(c.unread>0 AND c.khac=0 AND c.tat<>-1 AND c.tat<?1 AND (?2<>'' OR NOT ${BOTIM})),0) bao, coalesce(sum(c.goi>0),0) goi, coalesce(sum(c.khac=1),0) khac, coalesce(sum(c.khac=1 AND c.unread>0 AND c.tat<>-1 AND c.tat<?1),0) khacMoi FROM conv c WHERE (c.unread>0 OR c.goi>0 OR c.khac=1) AND ${w.replace('?4', '?3')}`).get(nay, acc, ...L),
    }; if (loc) return { ...v, t: LUC() }; if (!acc) v.tk = Object.fromEntries(this.q(`SELECT c.acc,count(*) n FROM conv c WHERE c.unread>0 AND c.khac=0 AND c.tat<>-1 AND c.tat<?1 AND ${co} GROUP BY c.acc`).all(nay).map(x => [x.acc, x.n])); (this.nhoDem ??= new Map()).set(acc, { doi, luc: nay, v }); return { ...v, t: LUC() };
  }

  /** Biến câu gõ thành truy vấn FTS5 an toàn: mỗi từ thành một cụm có dấu nháy */
  static cau(q, or = false) { const t = words(q).slice(0, 12); return t.map((x, i) => cumTim(x, i === t.length - 1 || x.length > 2)).join(or ? ' OR ' : ' AND '); }
  /** Như cau, gõ tên Zalo gốc của người mà chủ đã đặt tên khác thì cũng ra tin của họ */
  cauTen(q) { return this.ng.cauTen(q, Kho.cau(q)); }
  /** Mọi tin khớp chữ, kể cả hàng trăm nghìn tin, chỉ mất vài phần trăm giây vì không đụng tới bảng tin */
  khop(m) { return JSON.parse(this.q('SELECT json_group_array(rowid) j FROM tim WHERE tim MATCH ?').get(m).j); }
  /** Hỏi theo nghĩa gần đúng (có một từ là được) thì bỏ những từ gặp ở quá nhiều tin: vừa không giúp chọn được gì vừa phải chấm điểm cả trăm nghìn tin */
  cauHiem(q, tran = 30_000) { const L = [...new Set(words(q).slice(0, 12))].map(x => { const c = cumTim(x, x.length > 2); return { c, n: this.q('SELECT count(*) n FROM tim WHERE tim MATCH ?').get(c).n }; }).filter(x => x.n).sort((a, b) => a.n - b.n), S = []; let n = 0; for (const x of L) { if (S.length && n + x.n > tran) break; S.push(x.c); n += x.n; } return { m: S.join(' OR '), nhieu: n > tran }; }
  static TEN = 'SELECT name t FROM conv WHERE last_ts>0 UNION SELECT title FROM viec UNION SELECT convname FROM viec';
  static gheTen(roi, t) { const w = words(t); for (let i = 0; i < w.length; i++) for (let n = 2; n <= 3 && i + n <= w.length; n++) { const l = w.slice(i, i + n), k = l.join(''); if (k.length >= 6 && !roi.has(k)) roi.set(k, l.join(' ')); } }
  /** Dựng sẵn bảng tên cho cachViet, chia từng khúc: hơn mười nghìn tên mà làm một hơi thì cả app khựng nửa giây */
  async napTenLien() { if (this.tenLien?.luc > Date.now() - 6e5) return; const roi = new Map(), L = this.q(Kho.TEN).all(); for (let i = 0; i < L.length; i++) { Kho.gheTen(roi, L[i].t); if (i % 400 === 399) await new Promise(r => setImmediate(r)); } this.tenLien = { luc: Date.now(), roi }; }
  /** Cùng một tên mà nơi viết liền nơi viết rời: "congtya" và "Công Ty A". Tra trong tên các cuộc trò chuyện và tên việc, trả thêm những cách viết khác của cụm chữ, dạng không dấu. Chưa ai viết liền thì khỏi tìm dạng đó. */
  cachViet(q) {
    if (!this.tenLien) { const roi = new Map(); for (const { t } of this.q(Kho.TEN).all()) Kho.gheTen(roi, t); this.tenLien = { luc: Date.now(), roi }; }
    const w = words(q), ra = new Set(), { roi } = this.tenLien; w.forEach((x, i) => { if (x.length >= 6 && roi.has(x)) ra.add([...w.slice(0, i), roi.get(x), ...w.slice(i + 1)].join(' ')); }); const lien = w.join(''); if (w.length > 1 && w.length < 4 && lien.length >= 6 && this.q('SELECT rowid FROM tim WHERE tim MATCH ? LIMIT 1').get(`"${lien}"*`)) ra.add(lien); ra.delete(w.join(' ')); return [...ra].slice(0, 3);
  }
  /** ds: mã các tin đã tìm sẵn, khi đó khỏi cần q. tru: bỏ các loại tin này. before, beforeR: giờ và mã của tin cuối trang trước */
  timTin({ q, acc = '', convs = null, tu = 0, den = 0, kind = null, tru = null, nguoi = '', ai = false, limit = 50, or = false, rank = false, before = 0, beforeR = 0, ds = null }) {
    let m = ds ? '' : or ? Kho.cau(q, or) : this.cauTen(q); const w = [], a = []; if (m && or) { const h = this.cauHiem(q); if (!h.m) return []; m = h.m; if (h.nhieu) rank = false; }
    const L = ds || (m && !rank ? this.khop(m) : null); if (L && !L.length) return []; const di = L?.length > 1500; // khớp quá nhiều thì đi từ tin mới nhất lùi lại, gặp tin khớp mới đọc, đủ số cần là dừng
    if (di) w.push('m.r IN (SELECT value FROM json_each(?))'); else if (L) { w.push('m.r IN (SELECT value FROM json_each(?))'); a.push(JSON.stringify(L)); } else if (m) { w.push('tim MATCH ?'); a.push(m); }
    if (acc) { w.push('c.acc=?'); a.push(acc); }
    const co = L && (di || !convs) ? '+' : ''; /* đã có danh sách mã thì đi từ mã tin: để SQLite tự chọn, có lúc nó đọc hết mấy trăm nghìn tin cùng loại */ if (convs) { w.push(`${co}m.conv IN (${convs.map(() => '?').join(',') || "''"})`); a.push(...convs); }
    if (tu) { w.push('m.ts>=?'); a.push(tu); }
    if (den) { w.push('m.ts<?'); a.push(den); }
    if (before) { w.push(beforeR ? '(m.ts,m.r)<(?,?)' : 'm.ts<?'); a.push(before, ...(beforeR ? [beforeR] : [])); }
    if (tru) { w.push(`m.kind NOT IN (${tru.map(() => '?').join(',')})`); a.push(...tru); }
    if (kind) { w.push(`${co}m.kind IN (${kind.map(() => '?').join(',')})`); a.push(...kind); }
    if (nguoi) { const [s, v] = dkNguoi(nguoi, 'm.'); w.push(s); a.push(...v); }
    if (!m) w.push("m.kind<>'undo'");
    if (ai) w.push('c.ai=1 AND a.ai=1'); if (ai || !convs) w.push('c.kin=0');
    if (!m && !L && !convs && !tu) return [];
    // CROSS JOIN buộc SQLite tra chỉ mục chữ trước; để nó tự chọn thì có lúc quét cả kho, mất hàng chục giây
    const cau = `SELECT m.r,m.conv,m.ts,m.who,m.self,m.kind,m.text,m.x,m.del,c.name conv_name,c.acc,c.type FROM ${m && !L ? 'tim CROSS JOIN msg m ON m.r=tim.rowid CROSS JOIN' : L ? 'msg m CROSS JOIN' : 'msg m JOIN'} conv c ON c.id=m.conv ${m ? 'CROSS ' : ''}JOIN acc a ON a.id=c.acc WHERE ${w.join(' AND ')} ORDER BY ${rank && m ? 'rank, ' : ''}${L ? '+m.ts DESC,m.r DESC' : 'm.ts DESC'} LIMIT ?`; if (!di) return this.db.prepare(cau).all(...a, limit);
    const bit = new Uint8Array((this.q('SELECT max(r) r FROM msg').get().r >> 3) + 1), S = this.db.prepare(cau), ra = []; for (const r of L) bit[r >> 3] |= 1 << (r & 7);
    for (const cv of convs || ['']) for (const kd of kind || ['']) {
      const D = this.q(`SELECT ts,r FROM msg WHERE ${cv ? 'conv=? AND ' : ''}${kd ? 'kind=? AND ' : ''}(ts,r)<(?,?) ORDER BY ts DESC,r DESC LIMIT 4000`), dau = [cv, kd].filter(Boolean), het = Math.min(den || Infinity, before || Infinity); let t = het === Infinity ? 9e15 : het, r = beforeR && het === before ? beforeR : 0, n = 0, dong = false;
      while (!dong && n < limit) { const l = D.all(...dau, t, r); dong = l.length < 4000; const co = []; for (const x of l) { if (x.ts < tu) { dong = true; break; } if (bit[x.r >> 3] >> (x.r & 7) & 1) co.push(x.r); } for (let i = 0; i < co.length && n < limit; i += 300) { const k = S.all(JSON.stringify(co.slice(i, i + 300)), ...a, limit - n); n += k.length; ra.push(...k); } if (l.length) ({ ts: t, r } = l.at(-1)); }
    } return ra.sort((x, y) => y.ts - x.ts || y.r - x.r).slice(0, limit);
  }

  /** Một trang tin trong cuộc trò chuyện, luôn trả theo thứ tự cũ → mới */
  tin(conv, { truoc = 0, sau = 0, quanh = 0, motTin = 0, limit = 60 } = {}) {
    const S = 'SELECT r,id,ts,uid,who,self,kind,text,x,reply,tg,del FROM msg WHERE conv=? AND kind<>\'undo\'';
    const moc = r => this.q('SELECT ts,r FROM msg WHERE r=? AND conv=?').get(r, conv);
    const cu = (m, eq, n) => this.db.prepare(`${S} AND (ts,r)${eq ? '<=' : '<'}(?,?) ORDER BY ts DESC,r DESC LIMIT ?`).all(conv, m.ts, m.r, n).reverse();
    const moi = (m, n) => this.db.prepare(`${S} AND (ts,r)>(?,?) ORDER BY ts,r LIMIT ?`).all(conv, m.ts, m.r, n);
    let m, l;
    if (motTin) l = this.q(`${S} AND r=?`).all(conv, motTin);
    else if (quanh && (m = moc(quanh))) l = [...cu(m, true, 30), ...moi(m, 30)];
    else if (truoc) l = (m = moc(truoc)) ? cu(m, false, limit) : [];
    else if (sau) l = (m = moc(sau)) ? moi(m, limit) : [];
    else l = this.q(`${S} ORDER BY ts DESC,r DESC LIMIT ?`).all(conv, limit).reverse();
    if (!l.length) return l;
    const t = this.db.prepare(`SELECT r,i,name,mime,size,st FROM tep WHERE r IN (${l.map(() => '?').join(',')}) ORDER BY i`).all(...l.map(x => x.r)), by = new Map();
    for (const f of t) (by.get(f.r) || by.set(f.r, []).get(f.r)).push({ i: f.i, name: f.name, mime: f.mime, size: f.size, st: f.st });
    const rs = l.map(x => x.r), dau = rs.map(() => '?').join(','), g = new Set(this.db.prepare(`SELECT r FROM goc WHERE r IN (${dau})`).all(...rs).map(x => x.r)), cx = this.cxOf(conv, rs);
    const sao = new Set(this.db.prepare(`SELECT r FROM sao WHERE r IN (${dau})`).all(...rs).map(x => x.r)), noi = new Map(l.some(x => x.kind === 'voice' || x.kind === 'call') ? this.db.prepare(`SELECT r,text FROM chu WHERE r IN (${dau})`).all(...rs).map(x => [x.r, x.text]) : []), cam = this.khongLoi(l.filter(x => x.kind === 'voice' && !noi.has(x.r)).map(x => x.r)), nv = new Set(this.db.prepare(`SELECT r FROM nv WHERE st='mo' AND r IN (${dau})`).all(...rs).map(x => x.r));
    const [acc, loai] = conv.split(':'), bo = this.boAnh(l.filter(x => x.kind === 'photo')); l = this.ng.nhac(conv, l.map(x => ({ ...x, x: JSON.parse(x.x) }))); return l.map(x => ({ ...x, bo: bo.get(x.r), bt: bo.thu.get(x.r), u: loai === '1' && !x.self && x.uid ? x.uid : undefined, sao: sao.has(x.r) ? 1 : undefined, nv: nv.has(x.r) ? 1 : undefined, chu: x.kind === 'voice' || x.kind === 'call' ? noi.get(x.r) : undefined, cam: cam.has(x.r) ? 1 : undefined, ghi: x.kind === 'call' ? this.ghiCua(x.r) : undefined, id: undefined, uid: undefined, g: g.has(x.r) ? 1 : undefined, cx: cx.get(x.r) || x.x.cxk?.map(([i, n, me]) => ({ i, n, kn: n, me, ai: [], u: [] })), anh: x.self ? undefined : this.anh(acc, 'u', x.uid) || undefined, reply: x.reply ? this.veTrich(conv, x.r, JSON.parse(x.reply)) : undefined, tep: by.get(x.r) }));
  }
  /** Ảnh nào gửi chung một lượt: Map r → mã bộ, 0 là ảnh gửi lẻ, không có trong Map là không biết. Kèm thu: Map r → chỗ của ảnh trong bộ do người gửi xếp, vì ảnh tới nơi thường lệch thứ tự. Zalo ghi mã bộ trong tin gốc, ảnh app gửi và ảnh Telegram thì app tự ghi vào x.bo. */
  boAnh(l) {
    const by = new Map(), thu = by.thu = new Map(), can = []; for (const m of l) { const b = JSON.parse(m.x).bo; if (b !== undefined) by.set(m.r, b); else can.push(m.r); } if (!can.length) return by;
    for (const g of this.db.prepare(`SELECT r,c FROM goc WHERE c IS NOT NULL AND r IN (${can.map(() => '?').join(',')})`).all(...can)) try { const p = JSON.parse(g.c).params, d = typeof p === 'string' ? JSON.parse(p || '{}') : p, k = d?.group_layout_id, n = Number(d?.id_in_group); by.set(g.r, k ? String(k) : 0); if (k && d.id_in_group !== undefined && n >= 0) thu.set(g.r, n); } catch { /* tin gốc lạ thì coi như không biết */ } return by;
  }
  /** Bản ghi âm của một cuộc gọi: chuyển thành chữ tới đâu (doc), được mấy phần trăm (pt). het: tiếng đã xoá vì hết hạn giữ */
  ghiCua(r) { const l = this.q("SELECT i,dur,doc,tien,st FROM ghi WHERE r=? AND st IN ('ghep','chu') ORDER BY ts").all(r); return l.length ? l.map(g => ({ i: g.i, dur: g.dur, doc: g.doc, pt: g.dur ? Math.round(g.tien / g.dur * 100) : 0, het: g.st === 'chu' ? 1 : undefined })) : undefined; }
  /** Cảm xúc của các tin: Map r → [{ i: hình, n: số người, me, ai: [tên], u: [mã người, cùng thứ tự với tên] }] */
  cxOf(conv, rs) {
    const by = new Map(), acc = taiKhoan(conv); if (!rs.length) return by; const me = this.get(`${acc}.uid`);
    for (const c of this.db.prepare(`SELECT r,uid,icon,who FROM cx WHERE r IN (${rs.map(() => '?').join(',')}) ORDER BY ts`).all(...rs)) {
      const l = by.get(c.r) || by.set(c.r, []).get(c.r), i = hinhCx(c.icon); let o = l.find(x => x.i === i); if (!o) l.push(o = { i, n: 0, me: 0, ai: [], u: [] });
      o.n++; if (c.uid === me) { o.me = 1; o.ai.unshift('Bạn'); o.u.unshift(c.uid); } else { o.ai.push(this.tenOf(acc, c.uid) || c.who || 'Chưa rõ tên'); o.u.push(c.uid); }
    }
    return by;
  }
  /** Ai thả gì vào những tin này (một tin, hoặc cả cụm ảnh). hinh: [{ i, n: số người, an: số lượt không biết của ai }], ng: [{ uid, ten, anh, me, cx: [{ i, r: các tin }] }], mình đứng đầu rồi tới người thả gần nhất */
  cxNguoi(conv, rs) {
    if (this.get(`kenh:${conv}`)) return { kenh: 1, hinh: rs.flatMap(r => JSON.parse(this.q('SELECT x FROM msg WHERE r=?').get(r)?.x || '{}').cxk || []).map(([i, n]) => ({ i, n, an: n })), ng: [] };
    const acc = taiKhoan(conv), me = this.get(`${acc}.uid`), N = new Map(), H = new Map(); for (const c of this.q('SELECT r,uid,icon,who FROM cx WHERE r IN (SELECT value FROM json_each(?)) ORDER BY ts DESC').all(JSON.stringify(rs))) {
      const i = hinhCx(c.icon), h = H.get(i) || H.set(i, { i, u: new Set(), an: 0 }).get(i); const an = c.uid[0] === '~'; if (an && !h.u.has(c.uid)) h.an++; h.u.add(c.uid); if (an) continue; // Telegram chỉ cho biết vài người gần nhất, còn lại là con số
      const p = N.get(c.uid) || N.set(c.uid, { uid: c.uid, ten: this.tenOf(acc, c.uid) || c.who || '', anh: this.anh(acc, 'u', c.uid), me: c.uid === me ? 1 : undefined, cx: [] }).get(c.uid), x = p.cx.find(x => x.i === i); if (x) x.r.push(c.r); else p.cx.push({ i, r: [c.r] });
    }
    return { hinh: [...H.values()].map(h => ({ i: h.i, n: h.u.size, an: h.an })).sort((a, b) => b.n - a.n), ng: [...N.values()].sort((a, b) => (b.me || 0) - (a.me || 0)) };
  }
  /** Lấy lại vài tin theo mã, để màn hình cập nhật khi tin đổi */
  tinR(conv, rs) { return rs.flatMap(r => this.tin(conv, { motTin: r })); }
  /** Tin gốc của khung trích dẫn p trong tin r: theo mã Zalo, không có mã hoặc mã không khớp thì theo giờ gửi (giờ trong khung lệch giờ của tin vài trăm mili giây) */
  gocTrich(conv, r, p) {
    const C = 'SELECT r,ts,self,kind,text,who FROM msg WHERE'; const lay = m => this.q(`${C} id=? AND conv=?`).get(`${conv.split(':')[0]}:${m}`, conv), g = p.g && (lay(p.g) || (/\|\d+$/.test(p.g) && lay(p.g.replace(/\|\d+$/, '')))) /* Messenger: phần thứ hai của tin đã gộp vào phần đầu */; if (g || !p.t) return g || null;
    const gon = s => String(s || '').replace(/\s+/g, ' ').trim(), t = gon(p.text), hop = x => (p.who === 'Bạn') === !!x.self && (x.kind === 'undo' || (t ? gon(x.text).startsWith(t) : x.kind !== 'text' && x.kind !== 'link'));
    return this.q(`${C} conv=? AND ts BETWEEN ? AND ? AND r<>?`).all(conv, p.t - 3000, p.t + 3000, r).filter(hop).sort((a, b) => Math.abs(a.ts - p.t) - Math.abs(b.ts - p.t))[0] || null;
  }
  /** Khung trích dẫn để hiện: tin gốc là ảnh hay tệp thì kèm loại (k), tên tệp và số dòng (r) để hiện ảnh nhỏ */
  veTrich(conv, r, p) { const g = this.gocTrich(conv, r, p), k = g?.kind || p.k, acc = taiKhoan(conv), ai = p.who === 'Bạn' || g?.self ? p.who : g?.who || (p.u && this.tenOf(acc, p.u)) || (p.who && conv[acc.length + 1] === '0' && this.tenOf(acc, conv.slice(acc.length + 3))) || this.ng.hien(conv, p.who); return { who: ai, text: this.ng.chuHien(conv, p.text || g?.text.slice(0, 300) || ''), g: p.g, k, r: g && k !== 'undo' ? g.r : undefined }; }
  /** Bấm vào khung trích dẫn thì tới tin nào. Tin cũ không ghi mã lẫn giờ thì dò theo chữ trùng khớp gần nhất trước đó. Không có thì nói rõ vì sao. */
  tinGoc(conv, r) {
    const m = this.q('SELECT ts,reply FROM msg WHERE r=? AND conv=?').get(r, conv); if (!m?.reply) return { r: 0 }; const p = JSON.parse(m.reply), g = this.gocTrich(conv, r, p); if (g) return g.kind === 'undo' ? { r: 0, thu: 1 } : { r: g.r };
    const t = String(p.text || ''), c = t.length < 2 ? 0 : this.q("SELECT r FROM msg WHERE conv=? AND ts<=? AND r<>? AND kind<>'undo' AND substr(text,1,?)=? ORDER BY ts DESC LIMIT 1").get(conv, m.ts, r, [...t].length, t)?.r; if (c) return { r: c };
    return { r: 0, t: p.t, gan: p.t ? this.q("SELECT r FROM msg WHERE conv=? AND ts<=? AND kind<>'undo' ORDER BY ts DESC LIMIT 1").get(conv, p.t)?.r : undefined };
  }
  /** Tin chưa đọc đầu tiên của một cuộc: đếm lùi n tin của người khác từ tin mới nhất, kho có ít hơn thì lấy tin cũ nhất đang có. Không tính dòng báo của hệ thống, như vạch "Tin chưa đọc" trên trang. */
  dauChua(conv, n) { return this.q("SELECT r FROM (SELECT r,ts FROM msg WHERE conv=? AND self=0 AND kind<>'undo' AND NOT (kind IN ('other','note') AND json_extract(x,'$.ht') IS NOT NULL AND json_extract(x,'$.the') IS NULL) ORDER BY ts DESC,r DESC LIMIT ?) ORDER BY ts,r LIMIT 1").get(conv, n)?.r; }
  conMoi(conv, r) { const m = this.q('SELECT ts FROM msg WHERE r=?').get(r); return !!m && !!this.q("SELECT 1 FROM msg WHERE conv=? AND kind<>'undo' AND (ts,r)>(?,?) LIMIT 1").get(conv, m.ts, r); }
}
/** Tin riêng hoặc thư mà lượt cuối không phải của mình, hoặc nhóm có nhắc tên mình, và chưa bấm Không cần trả lời */
/** Mốc của lượt đang chờ: nhóm là lúc nhắc tên mình, còn lại là tin cuối */
const MOC = 'CASE WHEN c.type=1 THEN c.goi ELSE c.last_ts END';
/* bot và kênh: không phải người đang đợi mình trả lời */ const LABOT = "EXISTS (SELECT 1 FROM kv WHERE k IN ('bot:'||c.id,'kenh:'||c.id))", /* kênh, và bot đã tắt thông báo hẳn: chỉ hiện khi chọn riêng tài khoản Telegram, không chen vào danh sách chung, không tính vào số chưa đọc chung. Muốn thấy thì ghim. */ BOTIM = `(substr(c.acc,1,1)='t' AND ((c.tat=-1 AND ${LABOT}) OR EXISTS (SELECT 1 FROM kv WHERE k='kenh:'||c.id)))`, CHO = ['c.quiet=0', `NOT ${LABOT}`, '((c.type<>1 AND c.last_self=0 AND c.xong<c.last_ts) OR (c.type=1 AND c.goi>c.xong))', 'c.last_ts>?'];
/** Đang tắt thông báo: 0 là không, -1 là tắt hẳn, số khác là giờ bật lại */
export const dangTat = t => (t === -1 || t > Date.now() ? t : 0);
/** Đã lưu trữ: có tin mới thì tự hiện lại, trừ khi đang tắt thông báo */
const AN = '(c.an>0 AND (c.an>=c.last_ts OR c.tat=-1 OR c.tat>?))';
export const dangAn = (an, ts, tat) => an > 0 && (an >= ts || !!dangTat(tat));
