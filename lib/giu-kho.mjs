// Giữ thư mục dữ liệu cho đúng một bản app. Hai bản cùng mở một thư mục thì bản mở sau coi việc bản trước đang làm là dở dang: tin chờ gửi thành lỗi, tệp đang tải bị xoá.
// Khoá do hệ điều hành giữ hộ trên một file riêng, app tắt kiểu gì cũng tự nhả, không có số tiến trình cũ nằm lại. Tiến trình con không giữ theo. Công cụ trong cai-dat mở motmoi.db lúc app chạy vẫn được.
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

const FILE = 'dang-chay.db', giu = new Set(); // giữ tham chiếu ở đây, không thì bộ dọn rác đóng file là mất khoá
/** Đợi tới `doi` mili giây cho bản kia tắt (lúc khởi động lại, cập nhật), vẫn bận thì ném lỗi có `banKhac`. Không tạo được khoá vì lý do khác thì ghi nhật ký rồi chạy như cũ. */
export async function giuKho(dir, { doi = 20_000, nhip = 250, log = () => {} } = {}) {
  let db = null; const het = Date.now() + doi, nha = () => { giu.delete(db); try { db?.close(); } catch { /* đã đóng */ } db = null; };
  for (let lan = 0; ; lan++) {
    try { fs.mkdirSync(dir, { recursive: true, mode: 0o700 }); db ??= new DatabaseSync(path.join(dir, FILE), { timeout: 0 }); db.exec('PRAGMA journal_mode=MEMORY; BEGIN EXCLUSIVE') /* không ghi gì ra đĩa, đĩa đầy vẫn khoá được */; giu.add(db); return { nha }; } catch (e) {
      if ((e.errcode & 255) !== 5) { nha(); log(`[dữ liệu] không khoá được thư mục ${dir}, vẫn chạy tiếp: ${e.message}`); return { nha }; }
      if (Date.now() >= het) { nha(); throw Object.assign(new Error(`Dữ liệu ở ${dir} đang có một bản Một mối khác dùng. Tắt bản kia rồi mở lại, hoặc đặt MM_DATA sang thư mục khác.`), { banKhac: true }); }
      if (!lan) log(`[dữ liệu] một bản Một mối khác đang dùng ${dir}, đợi bản đó tắt`); await new Promise(r => setTimeout(r, nhip));
    }
  }
}
