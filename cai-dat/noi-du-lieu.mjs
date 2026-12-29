// Tìm thư mục dữ liệu của app cho các công cụ chạy tay: MM_DATA nếu có đặt, rồi ~/mot-moi-data (dịch vụ trên VPS), rồi data trong thư mục app (chỗ app tự dùng khi không đặt MM_DATA).
// Lời nhắn đi ra stderr, để stdout chỉ có kết quả của công cụ. Không thấy thì báo một câu rồi thoát, không bao giờ tạo motmoi.db trống.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const co = d => { try { return fs.statSync(path.join(d, 'motmoi.db')).size > 0; } catch { return false; } }; // tệp 0 byte là do lần chạy hỏng trước để lại
const thoi = s => { console.error(s); process.exit(1); };
export function noiDuLieu() {
  const dat = process.env.MM_DATA; if (dat) return co(dat) ? dat : thoi(`Không thấy dữ liệu của app ở ${path.resolve(dat)} (đang đặt trong MM_DATA). Sửa MM_DATA cho đúng rồi chạy lại.`);
  const N = [path.join(os.homedir(), 'mot-moi-data'), path.join(import.meta.dirname, '..', 'data')], [a, b] = N.filter(co);
  if (!a) thoi(`Không thấy dữ liệu của app ở ${N.join(' hay ')}. Đặt MM_DATA là thư mục dữ liệu rồi chạy lại.`);
  console.error(b ? `Có hai thư mục dữ liệu, đang dùng ${a}. Muốn dùng nơi kia thì đặt MM_DATA=${b} rồi chạy lại.` : `Dữ liệu: ${a}`); return a;
}
