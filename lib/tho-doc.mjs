// Tiến trình con chỉ để đọc chữ trong ảnh. Tách riêng để tốn RAM lúc cần, xong việc thì tắt, có sập cũng không kéo app theo.
import fs from 'node:fs';
import os from 'node:os';
import { DocAnh } from './ocr.mjs';
import { docAnh } from './anhlon.mjs';

try { os.setPriority(15); } catch { /* không bắt buộc */ }
try { fs.writeFileSync('/proc/self/oom_score_adj', '800'); } catch { /* không phải Linux */ } // máy hết RAM thì hệ thống bỏ tiến trình này trước
const may = new DocAnh({ dir: process.argv[2] }); let mo = null;
process.on('message', async ({ id, f }) => {
  try { await (mo ??= may.mo()); const kq = await may.doc(await docAnh(f)); process.send({ id, kq, ram: process.memoryUsage.rss() }); } catch (e) { process.send({ id, loi: String(e?.message || e).slice(0, 300) }); }
  global.gc?.();
});
process.on('disconnect', () => process.exit(0));
