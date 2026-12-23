// Tạo mã nối cho chương trình ghi âm trên máy tính, dùng khi cài máy cho chủ mà không vào app: node cai-dat/them-may-ghi.mjs "Tên máy" [z1|z2]
// Mã chỉ hiện một lần. Bỏ máy thì vào Cài đặt, mục Gọi và ghi âm. App đang chạy vẫn dùng được, không phải khởi động lại.
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Ghi } from '../lib/ghi.mjs';
const data = process.env.MM_DATA || path.join(os.homedir(), 'mot-moi-data'), [ten, acc = ''] = process.argv.slice(2); if (!ten) { console.error('Thiếu tên máy. Ví dụ: node cai-dat/them-may-ghi.mjs "Máy ở công ty" z1'); process.exit(1); }
const db = new DatabaseSync(path.join(data, 'motmoi.db')); db.exec('PRAGMA busy_timeout=5000');
const kho = { q: s => db.prepare(s), get: k => { const r = db.prepare('SELECT v FROM kv WHERE k=?').get(k); return r ? JSON.parse(r.v) : null; }, set: (k, v) => db.prepare('INSERT INTO kv(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v').run(k, JSON.stringify(v)) };
const may = Object.create(Ghi.prototype); Object.assign(may, { kho, nay: Date.now }); const r = may.themMay(ten, acc); let mien = ''; try { mien = fs.readFileSync(path.join(data, 'mien.txt'), 'utf8').trim(); } catch { /* chưa mở ra internet */ }
console.log(Buffer.from(JSON.stringify({ u: mien ? `https://${mien}` : 'http://localhost:8787', m: r.ma })).toString('base64url'));
