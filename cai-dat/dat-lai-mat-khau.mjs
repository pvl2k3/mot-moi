// Quên mật khẩu app: chạy trên VPS "node cai-dat/dat-lai-mat-khau.mjs", rồi mở app để đặt mật khẩu mới. Dữ liệu giữ nguyên.
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { noiDuLieu } from './noi-du-lieu.mjs';
const f = path.join(noiDuLieu(), 'motmoi.db'); try { new DatabaseSync(f).exec("PRAGMA busy_timeout=5000; DELETE FROM kv WHERE k='mk'; DELETE FROM phien;"); } catch (e) { console.error(`Chưa xoá được mật khẩu trong ${f}: ${e.message}`); process.exit(1); }
// Cổng cho Claude đọc kho tin: đổi mật khẩu thì các mã đã cấp cũng phải hết dùng
const c = path.join(path.dirname(f), 'cong-doc.db'); if (fs.existsSync(c)) try { new DatabaseSync(c).exec('PRAGMA busy_timeout=5000; DELETE FROM the; DELETE FROM noi;'); } catch (e) { console.error(`Chưa cắt được các đường nối của Claude trong ${c}: ${e.message}`); process.exitCode = 1; }
console.log('Đã xoá mật khẩu cũ. Mở app để đặt mật khẩu mới.');
