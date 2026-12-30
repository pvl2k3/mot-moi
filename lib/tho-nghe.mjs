// Tiến trình con chỉ để chép lời nói thành chữ. Tách riêng như máy đọc ảnh: cần mới mở, xong việc thì tắt trả RAM, có sập cũng không kéo app theo.
import fs from 'node:fs';
import os from 'node:os';
import { NgheTieng } from './nghe-tieng.mjs';

try { os.setPriority(15); } catch { /* không bắt buộc */ }
try { fs.writeFileSync('/proc/self/oom_score_adj', '800'); } catch { /* không phải Linux */ } // máy hết RAM thì hệ thống bỏ tiến trình này trước
const may = new NgheTieng({ dir: process.argv[2] });
process.on('message', ({ id, f, tu }) => { try { const kq = may.khucTu(f, tu); process.send({ id, kq, ram: process.memoryUsage.rss() }); } catch (e) { process.send({ id, loi: String(e?.message || e).slice(0, 300), tep: !!e?.syscall }); } }); // tep: không đọc được tệp tiếng (đã bị xoá, ổ đĩa lỗi), không phải máy nghe hỏng
process.on('disconnect', () => process.exit(0));
