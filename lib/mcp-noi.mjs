// Cổng cho Claude đọc kho tin, phần cửa: bật tắt, nguồn nào được đọc, ai đang nối, mã vào, nhật ký. Phần đọc nằm ở lib/mcp.mjs.
//   Tắt sẵn. Đang tắt thì mọi địa chỉ của cổng trả lời 404 như chưa từng có.
//   Hai cách nối: claude.ai và app Claude đi theo OAuth 2.1 (tự đăng ký, mã PKCE, trang cho phép đòi mật khẩu và mã 2 lớp); Claude Code có thêm cách dán một mã cố định.
//   Mọi thứ cất ở tệp riêng cong-doc.db, không nằm trong kho chính, nên không theo bản sao lưu lên Telegram. Mã vào chỉ cất dấu băm.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { ma, dau } from './khoa.mjs';

const LOI = (st, m) => Object.assign(new Error(m), { st }), PHUT = 6e4, GIO = 36e5, NGAY = 864e5;
/** Lỗi theo dạng OAuth: chương trình đọc mã lỗi, người đọc câu giải thích */
const LOIO = (error, m, st = 400) => Object.assign(new Error(m), { st, oauth: error });
const HAN = { cua: 15 * PHUT, ma: 5 * PHUT, truy: GIO, lam: 90 * NGAY, coDinh: 90 * NGAY, du: 120_000 }, NHIP = { phut: 60, ngay: 1500 };
const VE_CLAUDE = new Set(['https://claude.ai/api/mcp/auth_callback', 'https://claude.com/api/mcp/auth_callback']);
/** Nơi trả mã về: chỉ claude.ai, claude.com, hoặc chương trình trên chính máy đang mở trình duyệt. Trả về dạng để so (cổng của máy mình đổi mỗi lần nên bỏ qua), sai thì rỗng. */
export const noiVe = u => { u = String(u ?? ''); if (VE_CLAUDE.has(u)) return u; const m = /^http:\/\/(localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?\/callback$/.exec(u); return m ? `http://${m[1]}/callback` : ''; };
const tenVe = u => (u.startsWith('https:') ? new URL(u).host : 'chương trình trên máy này'), sach = (s, n) => String(s ?? '').replace(/[\p{Cc}\p{Cf}]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, n);

export class NoiMcp {
  /** cua: lib/cua.mjs, để hỏi mật khẩu và mã 2 lớp. bao(tin, thêm): báo cho chủ khi có đường nối mới hay có chuyện lạ. ai(mã ô): nick nào đang nằm trong ô đó. */
  constructor({ dir, cua, bao = () => {}, log = () => {}, nay = Date.now, ai = () => '' }) {
    Object.assign(this, { cua, bao, log, nay, ai, tep: path.join(dir, 'cong-doc.db') }); this.maCho = new Map(); this.lan = new Map(); this.la = new Map(); this.cuaDen = 0; this.lanDon = 0;
    if (fs.existsSync(this.tep)) try { this.moTep(); } catch (e) { this.db = null; log(`[cổng đọc] không mở được cong-doc.db nên cổng coi như đang tắt: ${e.message}`); }
  }
  moTep() {
    if (this.db) return; fs.closeSync(fs.openSync(this.tep, 'a', 0o600)); const db = new DatabaseSync(this.tep); this.cau = new Map(); try { fs.chmodSync(this.tep, 0o600); } catch { /* Windows */ }
    db.exec(`PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL; PRAGMA busy_timeout=3000;
    CREATE TABLE IF NOT EXISTS cai(k TEXT PRIMARY KEY, v TEXT NOT NULL) WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS noi(id INTEGER PRIMARY KEY, ten TEXT NOT NULL, loai TEXT NOT NULL, ve TEXT NOT NULL DEFAULT '', khach TEXT NOT NULL DEFAULT '', ts INTEGER NOT NULL, dung INTEGER NOT NULL DEFAULT 0, lan INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS the(h TEXT PRIMARY KEY, noi INTEGER NOT NULL, loai TEXT NOT NULL, het INTEGER NOT NULL, thay INTEGER NOT NULL DEFAULT 0, cha TEXT NOT NULL DEFAULT '', dung INTEGER NOT NULL DEFAULT 0, bo INTEGER NOT NULL DEFAULT 0, con INTEGER NOT NULL DEFAULT 0) WITHOUT ROWID;
    CREATE INDEX IF NOT EXISTS the_noi ON the(noi); CREATE INDEX IF NOT EXISTS the_cha ON the(cha);
    CREATE TABLE IF NOT EXISTS khach(id TEXT PRIMARY KEY, ten TEXT NOT NULL, ve TEXT NOT NULL, ts INTEGER NOT NULL) WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS nk(id INTEGER PRIMARY KEY, ts INTEGER NOT NULL, noi TEXT NOT NULL, viec TEXT NOT NULL, hoi TEXT NOT NULL DEFAULT '', n INTEGER NOT NULL DEFAULT 0, ms INTEGER NOT NULL DEFAULT 0, loi TEXT NOT NULL DEFAULT '');`); this.db = db;
  }
  q(s) { let c = this.cau.get(s); if (!c) this.cau.set(s, c = this.db.prepare(s)); return c; }
  cai(k, md) { const r = this.db && this.q('SELECT v FROM cai WHERE k=?').get(k); return r ? JSON.parse(r.v) : md; }
  dat(k, v) { this.q('INSERT INTO cai(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v').run(k, JSON.stringify(v)); }
  dong() { try { this.db?.close(); } catch { /* đã đóng */ } this.db = null; }

  /* ---------- cài đặt ---------- */
  get bat() { return !!this.db && this.cai('bat', 0) === 1; }
  /** Những tài khoản được đọc. Tài khoản nối thêm về sau không tự vào danh sách này, kể cả khi nối nick khác vào đúng ô cũ. */
  get nguon() {
    const A = this.cai('ai', {}); let moi = false; const L = this.cai('nguon', []).filter(id => { const x = String(this.ai(id) || ''); if (!x || A[id] === x) return true; if (A[id]) return false; A[id] = x; return moi = true; }); if (moi) this.dat('ai', A); return L;
  }
  get viec() { return this.cai('viec', 0) === 1; }
  get cuaMo() { return this.bat && this.cuaDen > this.nay(); }
  moCong({ nguon, viec }) { this.moTep(); this.datNguon({ nguon, viec }); this.dat('bat', 1); this.log('[cổng đọc] bật'); }
  tatCong() { if (!this.db) return; this.dat('bat', 0); this.cuaDen = 0; this.maCho.clear(); this.log('[cổng đọc] tắt'); }
  datNguon({ nguon, viec }) { if (Array.isArray(nguon)) { const L = [...new Set(nguon.map(String))].slice(0, 60); this.dat('nguon', L); this.dat('ai', Object.fromEntries(L.map(id => [id, String(this.ai(id) || '')]))); } if (typeof viec === 'boolean') this.dat('viec', Number(viec)); }
  /** Bật tắt đúng một nguồn, để hai cửa sổ cùng mở Cài đặt không ghi đè nhau */
  motNguon(id, bat) { const L = this.nguon.filter(x => x !== id); this.datNguon({ nguon: bat ? [...L, id] : L }); }
  boNguon(id) { if (this.nguon.includes(id)) this.dat('nguon', this.nguon.filter(x => x !== id)); }
  /** Mở cửa cho nối trong 15 phút. Ngoài lúc này thì không ai xin nối được, trang cho phép cũng không hiện ô mật khẩu. */
  moCua() { if (!this.bat) throw LOI(400, 'Bật cổng trước đã'); this.cuaDen = this.nay() + HAN.cua; }

  /* ---------- các đường nối ---------- */
  them({ ten, loai, ve = '', khach = '' }) {
    const t = this.nay(); if (khach) for (const x of this.q('SELECT id FROM noi WHERE khach=?').all(khach)) this.bo(x.id); // nối lại thì đường cũ của đúng chương trình đó hết dùng
    const id = Number(this.q('INSERT INTO noi(ten,loai,ve,khach,ts) VALUES(?,?,?,?,?)').run(sach(ten, 60) || 'Claude', loai, ve, khach, t).lastInsertRowid); this.don(true); return id;
  }
  bo(id) { this.q('DELETE FROM the WHERE noi=?').run(Number(id)); const n = this.q('DELETE FROM noi WHERE id=?').run(Number(id)).changes; this.lan.delete(Number(id)); return n; }
  boHet(ly) { if (!this.db) return 0; this.maCho.clear(); this.cuaDen = 0; this.q('DELETE FROM the').run(); this.lan.clear(); const n = this.q('DELETE FROM noi').run().changes; if (n) this.log(`[cổng đọc] cắt ${n} đường nối: ${ly}`); return n; }
  the(noi, loai, han, cha = '') { const m = `${{ truy: 'mmt', lam: 'mmr', co: 'mmk' }[loai]}_${ma()}`; this.q('INSERT INTO the(h,noi,loai,het,cha) VALUES(?,?,?,?,?)').run(dau(m), noi, loai, this.nay() + han, cha); return m; }
  /** Mã cố định cho Claude Code: chỉ hiện đúng một lần. Để 90 ngày không dùng thì hết. */
  maCoDinh(ten) { if (!this.bat) throw LOI(400, 'Bật cổng trước đã'); if (this.q("SELECT count(*) n FROM noi WHERE loai='ma'").get().n >= 10) throw LOI(400, 'Đã có 10 mã rồi, gỡ bớt mã không dùng.'); const id = this.them({ ten: sach(ten, 60) || 'Claude Code', loai: 'ma' }); return { id, ma: this.the(id, 'co', HAN.coDinh) }; }
  /** Mã gửi kèm có mở được cổng không. Được thì trả về đường nối, không thì null. */
  xet(m) {
    if (!this.bat || !/^mm[tk]_[\w-]{43}$/.test(m || '')) return null; const h = dau(m), t = this.nay(), r = this.q('SELECT t.*,n.ten,n.lan solan,n.dung lancuoi FROM the t JOIN noi n ON n.id=t.noi WHERE t.h=?').get(h); if (!r || r.loai === 'lam') return null;
    if (r.bo) { this.nghi(r.noi, r.ten); return null; } if (r.het < t) return null;
    if (t - r.dung > PHUT) { this.q('UPDATE the SET dung=?,het=? WHERE h=?').run(t, r.loai === 'co' ? t + HAN.coDinh : r.het, h); if (r.cha) this.q('UPDATE the SET con=1 WHERE h=?').run(r.cha); } return { id: r.noi, ten: r.ten };
  }
  /** Một mã đã bỏ mà còn có người dùng: có khi mã bị lộ. Cắt cả đường nối đó và báo chủ. */
  nghi(noi, ten) { if (!this.bo(noi)) return; this.log(`[cổng đọc] mã cũ của ${ten} bị dùng lại, đã cắt đường nối`); this.bao(`Đã ngắt ${ten} khỏi kho tin.`, 'Có nơi dùng lại một mã đã bỏ, có thể mã bị lộ. Muốn dùng tiếp thì vào Cài đặt, bấm Nối Claude lại.'); }
  /** Quá nhịp thì trả câu báo. Tính theo từng đường nối. */
  nhip(id) {
    const t = this.nay(), x = this.lan.get(id) || { p: [], ng: 0, n: 0 }; if (t - x.ng > NGAY) { x.ng = t; x.n = 0; } x.p = x.p.filter(v => t - v < PHUT); this.lan.set(id, x);
    if (x.p.length >= NHIP.phut) return `Hỏi quá nhanh, tối đa ${NHIP.phut} lần một phút. Đợi một phút rồi hỏi tiếp.`; if (x.n >= NHIP.ngay) return `Hôm nay đã hỏi ${NHIP.ngay} lần, mai mới hỏi tiếp được.`; x.p.push(t); x.n++; return '';
  }
  /** Người lạ gõ cửa liên tục mà không có mã thì cho đợi */
  gocua(q) { const ip = this.cua.ip(q), t = this.nay(), x = this.la.get(ip); if (!x || t - x.ts > PHUT) { if (this.la.size > 2000) this.la.clear(); this.la.set(ip, { ts: t, n: 1 }); return true; } return ++x.n <= 90; }

  /* ---------- nhật ký ---------- */
  ghi({ noi, viec, hoi = '', n = 0, ms = 0, loi = '' }) { if (!this.db) return; const t = this.nay(); this.q('UPDATE noi SET dung=?,lan=lan+1 WHERE id=?').run(t, noi.id); this.q('INSERT INTO nk(ts,noi,viec,hoi,n,ms,loi) VALUES(?,?,?,?,?,?,?)').run(t, noi.ten, viec, sach(hoi, 300), n, Math.round(ms), sach(loi, 200)); this.don(); }
  nhatKy(n = 200) { return this.db ? this.q('SELECT ts,noi,viec,hoi,n,ms,loi FROM nk ORDER BY id DESC LIMIT ?').all(n).map(x => ({ ...x })) : []; }
  don(ngay = false) {
    const t = this.nay(); if (!ngay && t - this.lanDon < GIO) return; this.lanDon = t; this.q('DELETE FROM the WHERE het<? OR (thay>0 AND thay<?)').run(t - NGAY, t - 7 * NGAY); this.q("DELETE FROM noi WHERE ts<? AND NOT EXISTS (SELECT 1 FROM the WHERE the.noi=noi.id AND the.loai<>'truy')").run(t - GIO);
    this.q('DELETE FROM nk WHERE ts<? OR id<=(SELECT max(id) FROM nk)-5000').run(t - 90 * NGAY); this.q('DELETE FROM khach WHERE id NOT IN (SELECT id FROM khach ORDER BY ts DESC LIMIT 50) AND id NOT IN (SELECT khach FROM noi)').run();
  }
  tt() { return { bat: this.bat, viec: this.viec, nguon: this.nguon, cua: Math.max(0, this.bat ? this.cuaDen - this.nay() : 0), noi: this.db ? this.q("SELECT id,ten,loai,ve,ts,dung,lan FROM noi ORDER BY ts DESC").all().map(x => ({ ...x, ve: x.ve ? tenVe(x.ve) : '' })) : [] }; }

  /* ---------- OAuth ---------- */
  /** Địa chỉ gốc của app theo đúng lối người ta đang vào: tên miền khi vào từ ngoài, localhost khi vào qua đường SSH */
  goc(q) { return this.cua.ngoai(q) ? `https://${this.cua.mien}` : `http://${String(q.headers.host || '').toLowerCase()}`; }
  taiNguyen(q) { const g = this.goc(q); return { resource: `${g}/mcp`, authorization_servers: [g], scopes_supported: ['doc'], bearer_methods_supported: ['header'], resource_name: 'Một mối' }; }
  mayChu(q) { const g = this.goc(q); return { issuer: g, authorization_endpoint: `${g}/noi`, token_endpoint: `${g}/noi/ma`, registration_endpoint: `${g}/noi/dang-ky`, revocation_endpoint: `${g}/noi/thu`, response_types_supported: ['code'], response_modes_supported: ['query'], grant_types_supported: ['authorization_code', 'refresh_token'], code_challenge_methods_supported: ['S256'], token_endpoint_auth_methods_supported: ['none'], revocation_endpoint_auth_methods_supported: ['none'], scopes_supported: ['doc'], authorization_response_iss_parameter_supported: true }; }
  dungNoi(q, r) { if (!r) return true; const g = this.goc(q), s = String(r).replace(/\/$/, ''); return s === g || s === `${g}/mcp`; }
  /** Chương trình tự đăng ký tên và nơi nhận mã. Chỉ nhận khi chủ vừa bấm Nối Claude. */
  dangKy(b) {
    if (!this.cuaMo) throw LOIO('access_denied', 'Mở Một mối, vào Cài đặt, bấm Nối Claude rồi thử lại. (Open the app settings and start the connection there first.)', 403); const ve = Array.isArray(b?.redirect_uris) ? b.redirect_uris.slice(0, 10).map(String) : [];
    if (!ve.length || !ve.every(noiVe)) throw LOIO('invalid_redirect_uri', 'Chỉ nhận claude.ai, claude.com và chương trình chạy trên máy này'); if (this.q('SELECT count(*) n FROM khach WHERE ts>?').get(this.nay() - GIO).n >= 30) throw LOIO('temporarily_unavailable', 'Đăng ký quá nhiều lần, đợi một giờ', 429);
    const id = `mm-${ma().slice(0, 24)}`, ten = sach(b.client_name, 60) || 'Claude', t = this.nay(); this.q('INSERT INTO khach(id,ten,ve,ts) VALUES(?,?,?,?)').run(id, ten, JSON.stringify(ve), t); this.don(true);
    return { client_id: id, client_id_issued_at: Math.floor(t / 1000), client_name: ten, redirect_uris: ve, grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], token_endpoint_auth_method: 'none', scope: 'doc' };
  }
  /** Xét lời xin nối. Sai chương trình hay sai nơi nhận thì báo ngay tại trang, tuyệt đối không chuyển đi đâu. */
  xin(q, y) {
    if (!this.bat) throw LOI(404, 'Cổng cho Claude đọc kho tin đang tắt.'); if (!this.cuaMo) throw LOI(403, 'Chưa mở cửa cho nối. Mở Một mối, vào Cài đặt, bấm Nối Claude, rồi làm lại từ bên Claude trong 15 phút.'); const g = k => (typeof y?.[k] === 'string' ? y[k].slice(0, 2000) : ''), ve = g('redirect_uri'), k = this.q('SELECT id,ten,ve FROM khach WHERE id=?').get(g('client_id'));
    if (!k) throw LOI(400, 'Lời xin nối này đã cũ hoặc không phải do cổng cấp. Bên Claude gỡ kết nối Một mối ra rồi thêm lại.'); if (!noiVe(ve) || !JSON.parse(k.ve).some(x => noiVe(x) === noiVe(ve))) throw LOI(400, 'Nơi nhận mã không đúng nơi đã đăng ký nên không cho nối.');
    const loi = g('response_type') !== 'code' ? 'unsupported_response_type' : !/^[\w-]{43}$/.test(g('code_challenge')) || g('code_challenge_method') !== 'S256' ? 'invalid_request' : !this.dungNoi(q, g('resource')) ? 'invalid_target' : ''; return { k, ve, st: g('state'), cc: g('code_challenge'), loi };
  }
  veDau(q, x, o) { const u = new URL(x.ve); for (const [k, v] of Object.entries({ ...o, state: x.st, iss: this.goc(q) })) if (v) u.searchParams.set(k, v); return u.href; }
  /** Trang cho phép hỏi: ai đang xin, mã sẽ về đâu */
  xem(q, y) { const x = this.xin(q, y); return x.loi ? { ve: this.veDau(q, x, { error: x.loi }) } : { ten: x.k.ten, noi: tenVe(x.ve), khong: this.veDau(q, x, { error: 'access_denied' }), ngoai: this.cua.ngoai(q) }; }
  /** Chủ bấm Cho phép. Lần nào cũng đòi mật khẩu, từ ngoài vào thì thêm mã 2 lớp, dù trình duyệt đang đăng nhập sẵn. */
  async cho(q, b) {
    const x = this.xin(q, b.y); if (x.loi) return { ve: this.veDau(q, x, { error: x.loi }) }; if (!this.cua.kho.get('mk')) throw LOI(403, 'App chưa đặt mật khẩu'); const r = await this.cua.vao(q, { mk: b.mk, ma: b.ma }); if (r.ma) return { ma: true };
    if (!this.cuaMo) throw LOI(403, 'Hết 15 phút rồi. Bấm Nối Claude trong Cài đặt rồi làm lại.'); const m = ma(); for (const [h, c] of this.maCho) if (c.den < this.nay() - HAN.ma) this.maCho.delete(h); this.maCho.set(dau(m), { khach: x.k.id, ten: x.k.ten, ve: x.ve, cc: x.cc, den: this.nay() + HAN.ma }); return { ve: this.veDau(q, x, { code: m }) };
  }
  /** Đổi mã lấy thẻ vào, hoặc lấy thẻ mới khi thẻ cũ hết giờ */
  doi(q, b) {
    const g = k => String(b.get(k) || '').slice(0, 2000); if (!this.dungNoi(q, g('resource'))) throw LOIO('invalid_target', 'Sai địa chỉ cổng'); const loai = g('grant_type'); if (loai === 'refresh_token') return this.lamMoi(g('refresh_token'), g('client_id')); if (loai !== 'authorization_code') throw LOIO('unsupported_grant_type', 'Không hỗ trợ');
    const h = dau(g('code')), x = this.maCho.get(h); if (!x) throw LOIO('invalid_grant', 'Mã không đúng hoặc đã hết hạn'); if (x.noi) { this.maCho.delete(h); this.nghi(x.noi, x.ten); throw LOIO('invalid_grant', 'Mã này đã dùng rồi'); }
    const dung = x.den > this.nay() && x.khach === g('client_id') && noiVe(g('redirect_uri')) === noiVe(x.ve) && /^[\w.~-]{43,128}$/.test(g('code_verifier')) && crypto.createHash('sha256').update(g('code_verifier')).digest('base64url') === x.cc; if (!dung) { this.maCho.delete(h); throw LOIO('invalid_grant', 'Mã không khớp hoặc đã hết hạn'); }
    x.noi = this.them({ ten: x.ten, loai: 'oauth', ve: x.ve, khach: x.khach }); this.log(`[cổng đọc] ${x.ten} (${tenVe(x.ve)}) vừa nối`); this.bao(`${x.ten} vừa được nối vào kho tin, chỉ đọc.`, 'Không phải bạn cho phép thì vào Cài đặt, mục Cho Claude đọc kho tin, bấm Gỡ rồi đổi mật khẩu.'); return this.cap(x.noi);
  }
  cap(noi, cha = '') { return { access_token: this.the(noi, 'truy', HAN.truy, cha), token_type: 'Bearer', expires_in: HAN.truy / 1000, refresh_token: this.the(noi, 'lam', HAN.lam, cha), scope: 'doc' }; }
  /** Mỗi thẻ làm mới dùng một lần. Mạng rớt giữa chừng thì bên kia chưa nhận được thẻ mới và sẽ hỏi lại bằng thẻ cũ: chưa ai dùng thẻ mới thì cấp lại, đã dùng rồi mà thẻ cũ còn quay lại thì coi là lộ. */
  lamMoi(m, khach) {
    const HET = LOIO('invalid_grant', 'Hết hạn, nối lại từ đầu'), h = dau(m), t = this.nay(), r = /^mmr_/.test(m) && this.q('SELECT t.*,n.ten,n.khach FROM the t JOIN noi n ON n.id=t.noi WHERE t.h=?').get(h); if (!r || r.loai !== 'lam' || r.het < t) throw HET; if (khach && khach !== r.khach) throw LOIO('invalid_client', 'Sai chương trình', 401);
    if (r.bo) { this.nghi(r.noi, r.ten); throw HET; }
    if (r.cha) this.q('UPDATE the SET con=1 WHERE h=?').run(r.cha); if (r.thay && t - r.thay > HAN.du) { if (r.con) { this.nghi(r.noi, r.ten); throw HET; } this.q('UPDATE the SET bo=1 WHERE cha=?').run(h); }
    this.q('UPDATE the SET dung=?,thay=CASE WHEN thay=0 THEN ? ELSE thay END WHERE h=?').run(t, t, h); this.don(); return this.cap(r.noi, h);
  }
  /** Bên Claude bấm ngắt kết nối thì cắt luôn đường nối */
  thu(b) { const r = this.db && this.q('SELECT noi FROM the WHERE h=?').get(dau(String(b.get('token') || ''))); if (r) this.bo(r.noi); }
}
