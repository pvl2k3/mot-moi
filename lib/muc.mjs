// Mục lục của kho ảnh, tệp, link, tin thoại. Kho có cả triệu tin nên không thể dò bảng tin mỗi lần mở trang Kho:
// mỗi món là một dòng ngắn trong timmon, số món từng cuộc cộng sẵn trong timso. Mọi thứ ở đây suy ra được từ bảng tin, mất thì tự dựng lại.
// Tên bảng bắt đầu bằng tim để kho Telegram bỏ qua, giống chỉ mục tìm chữ.
import { noi } from './suu.mjs';
import { khoaNg } from './ten.mjs';
import { nhomTep } from '../public/loaitep.js';

const KHOAMUC = 2;
export const SO_LOAI = { anh: 0, tep: 1, link: 2, thoai: 3 };
const COT = 'm.r,m.conv,m.ts,m.kind,m.text,m.x,m.who,m.uid,m.self,m.del', CO = "(+m.kind IN ('photo','video','file','voice','link','mail') OR (+m.kind='text' AND instr(m.text,'http')>0))";
const LIEN = a => `(${a}.kind IN ('photo','video','file','voice','link','mail') OR instr(${a}.text,'http')>0)`;

// Trong lệnh tự chạy không dùng OR IGNORE được: câu lệnh bên ngoài có ON CONFLICT thì SQLite bỏ qua chữ IGNORE và báo trùng.
export class Muc {
  constructor({ kho, log = console.log }) {
    Object.assign(this, { kho, log }); const { db } = kho, moi = kho.get('muc.khoa') !== KHOAMUC; if (moi) db.exec('DROP TRIGGER IF EXISTS timdoi_sua'); // cột who của timmon giữ mã người gửi (khoaNg trong lib/ten.mjs), bản trước giữ tên nên phải dựng lại
    db.exec(`CREATE TABLE IF NOT EXISTS timmon(r INTEGER NOT NULL, i INTEGER NOT NULL, loai INTEGER NOT NULL, k TEXT NOT NULL, conv TEXT NOT NULL, ts INTEGER NOT NULL, kieu TEXT NOT NULL, ten TEXT NOT NULL, nang INTEGER NOT NULL, who TEXT NOT NULL, self INTEGER NOT NULL, PRIMARY KEY(r,i,loai)) WITHOUT ROWID;
    CREATE INDEX IF NOT EXISTS timmon_l ON timmon(loai,k,ts,r,i,conv,kieu,self,who);
    CREATE INDEX IF NOT EXISTS timmon_k ON timmon(kieu,k,ts,r,i,conv,loai) WHERE loai<2;
    CREATE INDEX IF NOT EXISTS timmon_t ON timmon(conv,ten,ts,r) WHERE loai=1;
    DROP INDEX IF EXISTS timmon_c;
    CREATE INDEX IF NOT EXISTS timmon_cn ON timmon(conv,loai,ts,r,i,kieu,self,who);
    CREATE TABLE IF NOT EXISTS timso(conv TEXT NOT NULL, loai INTEGER NOT NULL, kieu TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY(conv,loai,kieu)) WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS timdoi(r INTEGER PRIMARY KEY);
    CREATE TABLE IF NOT EXISTS timmoc(id INTEGER PRIMARY KEY, r INTEGER NOT NULL);
    CREATE TRIGGER IF NOT EXISTS timdoi_sua AFTER UPDATE OF kind,text,x,conv,ts,who,uid,self,del ON msg WHEN ${LIEN('old')} OR ${LIEN('new')} BEGIN INSERT INTO timdoi(r) SELECT new.r WHERE NOT EXISTS(SELECT 1 FROM timdoi WHERE r=new.r); END;
    CREATE TRIGGER IF NOT EXISTS timdoi_xoa AFTER DELETE ON msg WHEN ${LIEN('old')} BEGIN INSERT INTO timdoi(r) SELECT old.r WHERE NOT EXISTS(SELECT 1 FROM timdoi WHERE r=old.r); END;
    CREATE TRIGGER IF NOT EXISTS timdoi_tep AFTER INSERT ON tep WHEN new.size>0 BEGIN INSERT INTO timdoi(r) SELECT new.r WHERE NOT EXISTS(SELECT 1 FROM timdoi WHERE r=new.r); END;
    CREATE TRIGGER IF NOT EXISTS timdoi_nang AFTER UPDATE OF size ON tep WHEN old.size IS NOT new.size BEGIN INSERT INTO timdoi(r) SELECT new.r WHERE NOT EXISTS(SELECT 1 FROM timdoi WHERE r=new.r); END;`);
    if (moi) { this.lamLai(); kho.set('muc.khoa', KHOAMUC); } kho.on('dungTim', () => this.lamLai());
  }
  /** Bỏ hết, dựng lại từ đầu (vừa dựng lại kho từ Telegram) */
  lamLai() { this.kho.db.exec('DELETE FROM timmon; DELETE FROM timso; DELETE FROM timdoi; DELETE FROM timmoc'); this.khiDoi?.(0); }
  get moc() { return this.kho.q('SELECT r FROM timmoc WHERE id=1').get()?.r || 0; }
  get dinh() { return this.kho.q('SELECT max(r) r FROM msg').get().r || 0; }
  /** Còn đang dựng thì trả phần trăm đã xong, xong rồi thì undefined */
  dangDung() { const m = this.moc, d = this.dinh; return d - m > 20_000 ? Math.floor(m / d * 100) : undefined; }

  /** Các món trong một tin: [i, loại, kiểu, tên, nặng] */
  mon(m) {
    if (!m || m.del) return []; const x = JSON.parse(m.x || '{}'), nang = i => this.kho.q('SELECT size FROM tep WHERE r=? AND i=?').get(m.r, i)?.size;
    switch (m.kind) {
      case 'photo': case 'voice': return [[0, m.kind === 'photo' ? 0 : 3, m.kind, '', nang(0) ?? x.size ?? 0]];
      case 'video': return [[0, 0, x.gif ? 'gif' : 'video', '', nang(0) ?? x.size ?? 0]];
      case 'file': { const ten = String(x.name ?? m.text ?? ''); return [[0, 1, nhomTep(ten), ten, nang(0) ?? x.size ?? 0]]; }
      case 'mail': return (Array.isArray(x.files) ? x.files : []).map((f, i) => { const ten = String(f?.name ?? ''); return [i, 1, nhomTep(ten), ten, nang(i) ?? f?.size ?? 0]; });
      case 'link': case 'text': { const h = noi(m.text, x.url); return h ? [[0, 2, h, '', 0]] : []; }
      default: return [];
    }
  }
  ghi(m, cu, S) {
    const { kho } = this, so = (conv, loai, kieu, n) => { const k = JSON.stringify([conv, loai, kieu]); S.set(k, (S.get(k) || 0) + n); };
    let tep = false; if (cu) for (const x of kho.q('SELECT conv,loai,kieu FROM timmon WHERE r=?').all(m.r)) { so(x.conv, x.loai, x.kieu, -1); tep ||= x.loai === 1; } if (cu) kho.q('DELETE FROM timmon WHERE r=?').run(m.r);
    for (const [i, loai, kieu, ten, nang] of this.mon(m)) { tep ||= loai === 1; kho.q('INSERT INTO timmon(r,i,loai,k,conv,ts,kieu,ten,nang,who,self) VALUES(?,?,?,?,?,?,?,?,?,?,?)').run(m.r, i, loai, m.conv.split(':')[0], m.conv, m.ts, kieu, ten, Math.round(Number(nang)) || 0, khoaNg(m), m.self); so(m.conv, loai, kieu, 1); } if (tep) this.khiDoi?.(m.r); // ô tìm giữ sẵn danh sách tệp trong bộ nhớ, xem lib/may-tim.mjs
  }
  /** Cập nhật một khúc: tin vừa đổi trước, rồi tới tin mới vào kho. Trả true nếu còn nữa. */
  khuc(lo = 1500) {
    const { kho } = this, doi = kho.q('SELECT r FROM timdoi LIMIT ?').all(lo), moc = this.moc, dinh = this.dinh, toi = Math.min(dinh, moc + lo * 2); if (!doi.length && moc >= dinh) return false;
    kho.tx(() => {
      const S = new Map(); for (const { r } of doi) { if (r <= moc) this.ghi(kho.q(`SELECT ${COT} FROM msg m WHERE r=?`).get(r) || { r, del: 1 }, true, S); kho.q('DELETE FROM timdoi WHERE r=?').run(r); }
      if (toi > moc) { for (const m of kho.q(`SELECT ${COT} FROM msg m WHERE m.r>? AND m.r<=? AND ${CO}`).all(moc, toi)) this.ghi(m, false, S); kho.q('INSERT OR REPLACE INTO timmoc(id,r) VALUES(1,?)').run(toi); }
      for (const [k, n] of S) if (n) kho.q('INSERT INTO timso(conv,loai,kieu,n) VALUES(?,?,?,?) ON CONFLICT(conv,loai,kieu) DO UPDATE SET n=n+excluded.n').run(...JSON.parse(k), n);
    }); return doi.length === lo || toi < dinh;
  }
  /** Gọi ngay trước khi đọc mục lục: ít việc tồn thì làm liền cho khớp từng tin, nhiều quá thì để đường nền làm */
  kip() { for (let k = 0; k < 3; k++) if (!this.khuc(700)) return; }
  /** Đường nền: làm từng khúc nhỏ, xen vào giữa cho app trả lời việc khác */
  async nen() {
    if (this.dang || this.dung) return 0; this.dang = true; const t0 = Date.now(); let n = 0, lo = 1000;
    try { for (;;) { const t = performance.now(); if (this.dung || !this.kho.db.isOpen || !this.khuc(lo)) break; const d = performance.now() - t; n++; lo = Math.max(200, Math.min(4000, Math.round(lo * (d > 80 ? 0.7 : d < 35 ? 1.4 : 1)))); await new Promise(s => setTimeout(s, Math.max(5, d / 2))); } }
    finally { this.dang = false; } if (n > 20) this.log(`[kho] sắp xong mục lục ảnh, tệp, link: ${n} khúc trong ${Math.round((Date.now() - t0) / 1000)} giây`); return n;
  }
}
