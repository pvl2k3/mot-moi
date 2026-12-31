// Luồng riêng của ô tìm: mở kho bằng đường chỉ đọc, giữ mục lục trong bộ nhớ, tìm xong trả cho luồng chính.
// Tìm chữ trong cả triệu tin mất vài phần trăm giây tới nửa giây. Làm ở đây thì app vẫn trả lời việc khác và vẫn nhận chữ đang gõ.
import { DatabaseSync } from 'node:sqlite';
import { parentPort, workerData as W } from 'node:worker_threads';
import { BoDo, BoTim } from './bo-tim.mjs';

const db = new DatabaseSync(W.tep, { readOnly: true }); db.exec('PRAGMA busy_timeout=3000; PRAGMA query_only=1; PRAGMA cache_size=-16384');
const bo = new BoTim(db), hang = [], thoi = new Set(), dang = new Set(); let ban = false, dangAm = null, amLuc = 0;
const NGHI = ms => new Promise(s => (ms ? setTimeout(s, ms) : setImmediate(s))), nhuong = () => ban || hang.length > 0;
/** Làm một phép tìm rồi trả lời. nghi: chỗ dừng giữa các khúc, có phép mới hơn thay thì bỏ dở ở đó. */
const lam = async (v, cho) => {
  if (thoi.delete(v.id)) { parentPort.postMessage({ id: v.id, cu: 1 }); return; } dang.add(v.id); const t = performance.now(), nghi = async () => { await NGHI(); if (thoi.delete(v.id)) throw new BoDo('có phép tìm mới hơn'); if (cho) while (nhuong()) await NGHI(10); };
  try { const kq = await bo[v.t](...v.a, nghi); parentPort.postMessage({ id: v.id, kq, ms: performance.now() - t }); } catch (e) { parentPort.postMessage(e instanceof BoDo ? { id: v.id, cu: 1 } : { id: v.id, loi: e.message }); } finally { dang.delete(v.id); thoi.delete(v.id); }
};
/** Xếp hàng làm từng việc một: việc sửa mục lục tới trước thì phép tìm tới sau phải thấy. Đếm người gửi cho nút lọc, lọc tin nhắc tên có khi mất vài giây nên làm ở ngoài hàng, nhường cho người đang gõ. */
const chay = async () => {
  if (ban) return; ban = true;
  try { for (let v; (v = hang.shift());) { if (v.t === 'doi') await bo.doi(v).catch(e => parentPort.postMessage({ t: 'log', chu: `mục lục: ${e.message}` })); else if (v.t === 'loc' || v.t === 'rieng') lam(v, true); else await lam(v); } } finally { ban = false; }
};
/** Giữ chỉ mục chữ nằm sẵn trong bộ nhớ của máy. Chỉ thời gian đọc mới nói lên chỉ mục còn nằm trong bộ nhớ không, phần nhường máy thì lúc nào máy bận cũng dài. */
const am = (lau, thua) => { if (dangAm || Date.now() - amLuc < lau) return; const t = performance.now(); dangAm = bo.am(nhuong, thua).then(n => { amLuc = Date.now(); const doc = Math.round(bo.amDoc); if (doc > 3000) parentPort.postMessage({ t: 'log', chu: `đọc lại chỉ mục chữ ${n} khối: đọc ${doc} ms, kể cả lúc nhường máy là ${Math.round(performance.now() - t)} ms` }); }).catch(() => {}).finally(() => { dangAm = null; }); };
parentPort.on('message', v => { if (v.t === 'thoi') { if (dang.has(v.id) || hang.some(x => x.id === v.id)) thoi.add(v.id); return; } if (v.t === 'am') return am(v.lau || 0, v.thua); hang.push(v); chay(); });
await NGHI(W.doi || 0); bo.nap().then(n => { parentPort.postMessage({ t: 'san', n }); am(0, 3); }, e => parentPort.postMessage({ t: 'log', chu: `nạp mục lục: ${e.message}` }));
