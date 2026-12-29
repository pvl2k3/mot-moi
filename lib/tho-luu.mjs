// Tiến trình phụ của lib/luu.mjs: đóng gói và mở bản chụp dữ liệu, tách riêng để app không khựng.
import fs from 'node:fs';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { DatabaseSync, constants as C } from 'node:sqlite';
import { parentPort, workerData as W } from 'node:worker_threads';
import { locKho } from './loc-mess.mjs';
import { locTanAnh, tinhCuoi } from './loc-tan.mjs';

/** Khoá, mã, cấu hình riêng của máy chủ này: không bao giờ đưa vào bản chụp hay nhật ký */
export const BI_MAT = /^(mk$|lop2|day\.|tg\.|mess\.|luu\.|nhan\.)/;
/** Kho của bản trước mã hoá từng luồng: iv 12 byte, dữ liệu, dấu xác thực 16 byte. Giải mã một luồng dài đúng len byte. Dấu xác thực sai thì ném lỗi ở cuối, nơi gọi phải bỏ kết quả. */
export const giaiMa = (k, aad, len) => {
  let d = null, iv = Buffer.alloc(0), p = 0; const duoi = [];
  return new Transform({
    transform(b, _, ok) {
      try {
        if (!d) { iv = Buffer.concat([iv, b]); if (iv.length < 12) return ok(); b = iv.subarray(12); d = crypto.createDecipheriv('aes-256-gcm', k, iv.subarray(0, 12)); d.setAAD(Buffer.from(aad)); p = 12; }
        const het = len - 16, a = Math.max(0, Math.min(b.length, het - p)); if (a) this.push(d.update(b.subarray(0, a))); if (a < b.length) duoi.push(b.subarray(a)); p += b.length; ok();
      } catch (e) { ok(e); }
    },
    flush(ok) { try { if (!d || p !== len) throw new Error('tệp mã hoá bị thiếu'); d.setAuthTag(Buffer.concat(duoi)); this.push(d.final()); ok(); } catch (e) { ok(e); } },
  });
};
const chonLoi = t => (t === C.SQLITE_CHANGESET_DATA || t === C.SQLITE_CHANGESET_CONFLICT ? C.SQLITE_CHANGESET_REPLACE : C.SQLITE_CHANGESET_OMIT);

const mo1 = (f, k) => [fs.createReadStream(f.path), ...(f.ro ? [] : [giaiMa(k, f.aad, fs.statSync(f.path).size)]), zlib.createGunzip()];

async function goi({ db, ra, tan, xoa }) {
  const d = new DatabaseSync(db); d.exec('PRAGMA journal_mode=DELETE');
  // Bảng và lệnh tự chạy có tên bắt đầu bằng tim đều dựng lại được từ bảng tin. Lệnh tự chạy phải bỏ trước, còn nó mà mất bảng thì ghi gì cũng lỗi.
  for (const loai of ['trigger', 'table']) for (const t of d.prepare("SELECT name FROM sqlite_master WHERE type=? AND name LIKE 'tim%'").all(loai)) d.exec(`DROP ${loai} IF EXISTS "${t.name}"`);
  d.exec('DELETE FROM phien; DELETE FROM day; DELETE FROM kin; UPDATE acc SET cfg=\'\'; UPDATE tep SET path=NULL; UPDATE anh SET path=NULL;'); locKho(d); locTanAnh(d, { tan, xoa });
  for (const { k: x } of d.prepare('SELECT k FROM kv').all()) if (BI_MAT.test(x)) d.prepare('DELETE FROM kv WHERE k=?').run(x); d.exec('VACUUM'); d.close();
  await pipeline(fs.createReadStream(db), zlib.createGzip({ level: 6 }), fs.createWriteStream(ra, { mode: 0o600 })); fs.rmSync(db, { force: true }); return { size: fs.statSync(ra).size };
}
async function mo({ vao, ra, k, nk }) {
  await pipeline(...mo1(vao, k), fs.createWriteStream(ra, { mode: 0o600 }));
  const d = new DatabaseSync(ra); let n = 0; d.exec('PRAGMA journal_mode=MEMORY; PRAGMA synchronous=OFF');
  const kv = d.prepare('INSERT INTO kv(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v'), xk = d.prepare('DELETE FROM kv WHERE k=?'), acc = d.prepare('INSERT INTO acc(id,kind,name,who,ai) VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,who=excluded.who,ai=excluded.ai');
  for (const f of nk) {
    const c = []; await pipeline(...mo1(f, k), async s => { for await (const b of s) c.push(b); }); const j = JSON.parse(Buffer.concat(c).toString('utf8'));
    for (const [, cs] of Object.entries(j.cs)) d.applyChangeset(Buffer.from(cs, 'base64'), { onConflict: chonLoi }); d.exec('BEGIN'); for (const [x, v] of Object.entries(j.kv || {})) if (v === null) xk.run(x); else kv.run(x, v); for (const a of j.acc || []) acc.run(a.id, a.kind, a.name, a.who, a.ai); d.exec('COMMIT'); n++; parentPort.postMessage({ tien: n });
  }
  const cuoi = tinhCuoi(d); for (const { id } of d.prepare("SELECT id FROM conv WHERE last='' AND last_ts>0 UNION SELECT c.id FROM msg m JOIN conv c ON c.id=m.conv WHERE m.kind='undo' AND m.ts>=c.last_ts").all()) cuoi(id); // tin cuối bị che hay bị thu hồi (lib/loc-tan.mjs) thì tính lại
  d.exec('UPDATE tep SET path=NULL; UPDATE anh SET path=NULL'); const tin = d.prepare('SELECT count(*) n FROM msg').get().n; d.close(); return { n, tin };
}
if (parentPort && W?.viec) (W.viec === 'goi' ? goi : mo)({ ...W, k: W.k && Buffer.from(W.k) }).then(kq => parentPort.postMessage({ kq }), e => parentPort.postMessage({ loi: String(e.message) }));
