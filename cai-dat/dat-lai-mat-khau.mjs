// Quên mật khẩu app: chạy trên VPS "node cai-dat/dat-lai-mat-khau.mjs", rồi mở app để đặt mật khẩu mới. Dữ liệu giữ nguyên.
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import os from 'node:os';
const db = new DatabaseSync(path.join(process.env.MM_DATA || path.join(os.homedir(), 'mot-moi-data'), 'motmoi.db'));
db.exec("PRAGMA busy_timeout=5000; DELETE FROM kv WHERE k='mk'; DELETE FROM phien;"); console.log('Đã xoá mật khẩu cũ. Mở app để đặt mật khẩu mới.');
