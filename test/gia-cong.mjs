// Cổng của bot zalo-tg, bản giả cho bài kiểm tra. Đặt MM_CONGBOT=<bot>/dist/zalo/cong-app.js thì dùng luôn cổng thật của bot, và zca-js đúng bản bot đang chạy.
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { themRieng } from '../lib/rieng.mjs';

const THAT = process.env.MM_CONGBOT || '';
export const thuVienBot = THAT ? path.join(path.dirname(THAT), '..', '..', 'node_modules', 'zca-js', 'dist') : undefined;
const BO = new Set(['constructor', 'custom', 'getCookie', 'getContext', 'getOwnId', 'getCloudMessage', 'listener', 'zpwServiceMap', 'sendVideo', 'sendLink', 'forwardMessage']);
/** Việc cổng của bot chưa cho, chỉ có khi bài thử truyền vào them */
const CHUA = new Set(['getAliasList', 'getRelatedFriendGroup', 'getStickerCategoryInfo', 'mmDanToi', 'getFullAvatar']);
/** Mở cổng tại data/cong-app.sock của bot giả, nối vào z = zaloGia(...) */
export async function moCong(dirBot, z, them = []) {
  const sock = path.join(dirBot, 'data', 'cong-app.sock');
  if (THAT) { const C = await import(`${pathToFileURL(THAT)}?${Math.random()}`), L = z.L, noi = () => L.emit('connected'); C.ganApi(z.api); await C.moCongApp(sock); noi(); return { that: true, tat: async () => { C.dongCongApp(); await new Promise(r => setTimeout(r, 30)); }, noi, dut: () => L.emit('closed', 1006) }; }
  fs.rmSync(sock, { force: true }); themRieng(z.api); const ks = new Set(); let ok = true; const gui = (s, o) => s.destroyed || s.write(`${JSON.stringify(o)}\n`), het = o => ks.forEach(s => gui(s, o)), viec = () => Object.getOwnPropertyNames(z.api).filter(k => typeof z.api[k] === 'function' && !BO.has(k) && (!CHUA.has(k) || them.includes(k)));
  const sv = net.createServer(s => { ks.add(s); s.on('error', () => {}); s.on('close', () => ks.delete(s)); s.setEncoding('utf8'); let du = ''; gui(s, { chao: 1, uid: z.toi, viec: viec(), ok }); s.on('data', async b => { du += b; for (let i; (i = du.indexOf('\n')) >= 0;) { const y = JSON.parse(du.slice(0, i)); du = du.slice(i + 1); Promise.resolve().then(() => z.api[y.m](...y.a)).then(v => gui(s, { id: y.id, ok: 1, v }), e => gui(s, { id: y.id, e: e.message, code: e.code })); } }); });
  const nghe = ['message', 'typing', 'delivered_messages', 'seen_messages', 'reaction', 'undo', 'group_event', 'friend_event', 'mm_tep'].map(k => { const f = d => het({ k, d: [d] }); z.L.on(k, f); return [k, f]; });
  await new Promise(r => sv.listen(sock, r)); return { tat: async () => { for (const [k, f] of nghe) z.L.off(k, f); ks.forEach(s => s.destroy()); await new Promise(r => sv.close(r)); }, noi: () => { ok = true; het({ k: 'noi', ok }); }, dut: () => { ok = false; het({ k: 'noi', ok }); }, day: het };
}
/** Phần gửi ảnh gốc mà nick do bot giữ đang dùng: của bot khi chạy với cổng thật, không thì của app */
export const anhBot = () => (THAT ? import(pathToFileURL(path.join(path.dirname(THAT), 'rieng-anh.js'))) : import('../lib/rieng-anh.mjs'));
