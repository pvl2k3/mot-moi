// Chạy app với dữ liệu giả để xem giao diện: node test/chay-thu.mjs [cổng]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { dung } from '../server.mjs';
import { Tele, docEnv } from '../lib/tele.mjs';
import { botGia, teleGia, claudeGia, T0, N } from './gia.mjs';

export async function moThu(port = 8790) {
  const B = botGia(), G = teleGia(), data = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-')); let kho = null;
  for (let i = 0; i < 150; i++) B.quote({ uidFrom: i % 3 ? '900' : '555', ts: String(T0 - 30 * N + i * 36e5), content: `Tin số ${i} về bản vẽ và khối lượng tầng ${i % 9}`, luc: T0 - 30 * N + i * 36e5 });
  for (let k = 0; k < 90; k++) { B.dong('hoi-luu-tru.jsonl', { zaloId: 'k' + k, uidFrom: 'k' + k, dName: `Nhà cung cấp số ${k} Tân Phú`, ts: T0 - 3 * N - k * 36e5, content: `Gửi anh báo giá đợt ${k}` }); }
  const tele = new Tele({ kho: null, env: docEnv(path.join(B.dir, '.env')), log: () => {}, tao: G.tao }); Object.defineProperty(tele, 'kho', { get: () => kho, set: v => { kho = v; } });
  const A = await dung({ data, bot: B.dir, port, tele, teleNghi: 0, batTele: false, claude: claudeGia, log: () => {}, hoan: 2000, tep: { fetchFn: async u => /con\.jpg/.test(u) ? new Response('x') : new Response('', { status: 404 }) } }); kho = A.kho; await A.xong; return { A, B };
}
if (process.argv[1] === import.meta.filename) { const { A } = await moThu(Number(process.argv[2]) || 8790); console.log(`http://localhost:${A.port}`); }
