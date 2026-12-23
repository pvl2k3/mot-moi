// Tiến trình phụ của lib/luu.mjs: đóng gói và mở bản chụp dữ liệu, tách riêng để app không khựng.
import fs from 'node:fs';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { DatabaseSync, constants as C } from 'node:sqlite';
import { parentPort, workerData as W } from 'node:worker_threads';

/** Khoá, mã, cấu hình riêng của máy chủ này: không bao giờ đưa vào bản chụp hay nhật ký */
export const BI_MAT = /^(mk$|lop2|day\.|tg\.|luu\.|nhan\.)/;
/** Mã hoá một luồng: iv 12 byte, dữ liệu, dấu xác thực 16 byte */
export const maHoa = (k, aad) => { const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', k, iv); c.setAAD(Buffer.from(aad)); let dau = true; return new Transform({ transform(b, _, ok) { if (dau) { dau = false; this.push(iv); } ok(null, c.update(b)); }, flush(ok) { if (dau) this.push(iv); this.push(c.final()); this.push(c.getAuthTag()); ok(); } }); };
/** Giải mã một luồng dài đúng len byte. Dấu xác thực sai thì ném lỗi ở cuối, nơi gọi phải bỏ kết quả. */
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

async function goi({ db, ra, k, aad }) {
  const d = new DatabaseSync(db); d.exec('PRAGMA journal_mode=DELETE; DROP TABLE IF EXISTS tim; DELETE FROM phien; DELETE FROM day; UPDATE acc SET cfg=\'\'; UPDATE tep SET path=NULL; UPDATE anh SET path=NULL;');
  for (const { k: x } of d.prepare('SELECT k FROM kv').all()) if (BI_MAT.test(x)) d.prepare('DELETE FROM kv WHERE k=?').run(x); d.exec('VACUUM'); d.close();
  await pipeline(fs.createReadStream(db), zlib.createGzip({ level: 6 }), maHoa(k, aad), fs.createWriteStream(ra, { mode: 0o600 })); fs.rmSync(db, { force: true }); return { size: fs.statSync(ra).size };
}
async function mo({ vao, ra, k, aad, nk }) {
  await pipeline(fs.createReadStream(vao), giaiMa(k, aad, fs.statSync(vao).size), zlib.createGunzip(), fs.createWriteStream(ra, { mode: 0o600 }));
  const d = new DatabaseSync(ra); let n = 0; d.exec('PRAGMA journal_mode=MEMORY; PRAGMA synchronous=OFF');
  const kv = d.prepare('INSERT INTO kv(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v'), xk = d.prepare('DELETE FROM kv WHERE k=?'), acc = d.prepare('INSERT INTO acc(id,kind,name,who,ai) VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,who=excluded.who,ai=excluded.ai');
  for (const f of nk) {
    const c = []; await pipeline(fs.createReadStream(f.path), giaiMa(k, f.aad, fs.statSync(f.path).size), zlib.createGunzip(), async s => { for await (const b of s) c.push(b); }); const j = JSON.parse(Buffer.concat(c).toString('utf8'));
    for (const [, cs] of Object.entries(j.cs)) d.applyChangeset(Buffer.from(cs, 'base64'), { onConflict: chonLoi }); d.exec('BEGIN'); for (const [x, v] of Object.entries(j.kv || {})) if (v === null) xk.run(x); else kv.run(x, v); for (const a of j.acc || []) acc.run(a.id, a.kind, a.name, a.who, a.ai); d.exec('COMMIT'); n++; parentPort.postMessage({ tien: n });
  }
  d.exec('UPDATE tep SET path=NULL; UPDATE anh SET path=NULL'); const tin = d.prepare('SELECT count(*) n FROM msg').get().n; d.close(); return { n, tin };
}
if (parentPort && W?.viec) (W.viec === 'goi' ? goi : mo)({ ...W, k: Buffer.from(W.k) }).then(kq => parentPort.postMessage({ kq }), e => parentPort.postMessage({ loi: String(e.message) }));
