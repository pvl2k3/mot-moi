// Zalo giả ở mức đường dây: cả app chạy thật, bộ nghe (Listener) thật của zca-js nối vào một máy chủ WebSocket ở 127.0.0.1.
// Dùng khi cần thử việc đứt nối, tự nối lại, thứ tự và cỡ của các lệnh gửi đi. Các đường khác của Zalo vẫn do gia-zalo.mjs trả lời.
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { WebSocketServer } from 'ws';
import { dung } from '../server.mjs';
import { PNG } from './gia.mjs';
import { dienThoai } from './gia-dt.mjs';
import { zaloGia } from './gia-zalo.mjs';

export const ngu = ms => new Promise(r => setTimeout(r, ms));
export const doi = async (f, ms = 8000) => { const t = Date.now(); for (;;) { const r = await f(); if (r) return r; if (Date.now() - t > ms) throw new Error('đợi quá lâu: ' + f); await ngu(10); } };
const khung = (cmd, sub, o) => { const h = Buffer.alloc(4); h[0] = 1; h.writeUInt16LE(cmd, 1); h[3] = sub; return Buffer.concat([h, Buffer.from(JSON.stringify(o))]); }, goi = (cmd, sub, o) => khung(cmd, sub, { encrypt: 0, data: JSON.stringify({ data: o }) });

/** socket: phần cài đặt đường nối mà Zalo trả lúc đăng nhập. nghe(cmd, dữ liệu, ws): trả false thì máy chủ im luôn lệnh đó, trả một số thì đóng đường nối với mã đó. */
export async function mayWs({ socket = {}, cuoc = [], that = {}, dt = {}, zalo = {}, nghe = () => true, nick = {}, trang = 20, motDay = false, o = {}, truocNoi = null } = {}) {
  const { Listener } = await import(new URL('../node_modules/zca-js/dist/apis/listen.js', import.meta.url)), sv = new WebSocketServer({ port: 0, host: '127.0.0.1' }); await new Promise(r => sv.on('listening', r));
  const M = { sv, nk: [], lenh: [], day: [], vao: 0, tin: [], nghe, L: [], loiVao: null }, D = M.D = dienThoai({ cuoc, that, ...dt });
  D.L.on('sync_event', e => { for (const w of sv.clients) if (w.readyState === 1) w.send(goi(601, 0, { controls: [{ content: { act_type: 'transfer_sync2', act: e.act, data: e.data } }] })); });
  sv.on('connection', (w, q) => {
    w.so = M.day.push(w); w.vao = Number(new URL(q.url, 'ws://x').searchParams.get('vao')); w.mo = Date.now(); if (motDay) for (const k of M.day) if (k !== w && k.readyState === 1) k.close(3000); w.send(khung(1, 1, { key: Buffer.alloc(16).toString('base64') }));
    w.on('message', b => {
      const cmd = b.readUInt16LE(1); let d; try { d = JSON.parse(b.subarray(4)); } catch { return; } if (cmd === 2) return; M.lenh.push({ cmd, d, luc: Date.now(), day: w.so, byte: b.length }); const y = M.nghe(cmd, d, w, b.length); if (y === false) return; if (typeof y === 'number') return void w.close(y);
      if (cmd === 510 || cmd === 511) { const n = cmd === 511, l = M.tin.filter(m => !!m.nhom === n).sort((a, b) => a.ts - b.ts), i = l.findIndex(m => m.msgId === String(d.lastId)), ra = d.lastId === null ? [] : i < 0 ? [] : l.slice(i + 1, i + 1 + trang); setTimeout(() => w.readyState === 1 && w.send(goi(cmd, 1, n ? { groupMsgs: ra } : { msgs: ra })), 5); }
      if (cmd === 610) w.send(goi(610, 1, { reacts: [] })); if (cmd === 611) w.send(goi(611, 1, { reactGroups: [] }));
      if (cmd >= 590 && cmd <= 592) { w.send(khung(cmd, 0, { error_code: 0, data: { reqId: d.reqId } })); D.L.sendRequest(cmd, 0, d.data).catch(() => {}); }
    });
  });
  /** Một tin trên máy chủ Zalo. nhom: mã nhóm. song: đẩy luôn xuống app như tin vừa tới, không thì chỉ nằm trên máy chủ. */
  M.them = (id, chu, ts, { ai = '40001', toi = '70000', nhom = '', song = false } = {}) => { const m = { msgId: String(id), cliMsgId: `17${id}`, uidFrom: ai, idTo: nhom || (ai === '0' ? toi : '70000'), dName: 'An Vật Tư', ts: String(ts), msgType: 'webchat', content: chu, nhom }; M.tin.push(m); if (song) for (const w of sv.clients) if (w.readyState === 1) w.send(goi(nhom ? 521 : 501, 0, nhom ? { groupMsgs: [m] } : { msgs: [m] })); return m; };
  M.mo = () => [...sv.clients].filter(w => w.readyState === 1); M.cat = ma => { for (const w of M.mo()) if (ma) w.close(ma); else w.terminate(); };
  const moi = async () => { const z = await zaloGia({ nguoi: { 40001: 'An Vật Tư', 40002: 'Bình Kho' }, nhom: { 88001: { ten: 'Nhóm Kho', truong: '40001', tv: ['40001', '70000'], cai: {} } }, ...zalo }), ctx = z.api.getContext(); ctx.settings.features.socket = { retries: {}, close_and_retry_codes: [], rotate_error_codes: [], ping_interval: 6e4, ...socket }; const L = z.api.listener = new Listener(ctx, [`ws://127.0.0.1:${sv.address().port}/?vao=${++M.vao}`]); M.L.push(L); z.api.decryptGlobalID = D.api.decryptGlobalID; M.z = z; return z.api; };
  const thu = async () => ({ LoginQRCallbackEventType: { QRCodeGenerated: 0, GotLoginInfo: 4 }, Zalo: class { async loginQR(_, cb) { cb({ type: 4, data: { cookie: [1], imei: 'i', userAgent: 'u' } }); return moi(); } async login() { await M.choVao; if (M.loiVao) throw new Error(M.loiVao); return moi(); } } });
  const data = M.data = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-')), A = M.A = await dung({ data, bot: '', port: 0, tele: null, claude: { co: false }, log: x => M.nk.push(String(x)), hoan: 0, nhip: 40, tep: { fetchFn: async () => new Response(PNG, { headers: { 'content-type': 'image/png' } }) }, zalo: thu, ...o }); await A.xong; M.U = `http://127.0.0.1:${A.port}`;
  M.goi = async (k, b) => { const r = await fetch(`${M.U}/api/${k}`, { method: b === undefined ? 'GET' : 'POST', headers: { cookie: M.ck || '', ...(b === undefined ? {} : { 'content-type': 'application/json', 'x-mm': '1' }) }, body: b === undefined ? undefined : JSON.stringify(b) }); return { st: r.status, j: await r.json().catch(() => null), r }; };
  M.ck = (await M.goi('vao', { mk: 'mat-khau-thu' })).r.headers.get('set-cookie').split(';')[0]; const n = M.n = A.nick.z2; Object.assign(n, { choBu: 20, nghiAnh: 5, nghiNhom: 5, tuyKin: { ...n.tuyKin, nghi: 1e8 }, keoTuy: D.tuy, ...nick });
  M.co = id => !!A.kho.q('SELECT 1 FROM msg WHERE id=?').get(`z2:${id}`); truocNoi?.(M);
  M.noi = async () => { await M.goi('zalo/qr', { acc: 'z2', hieu: true }); await doi(() => n.tt.st === 'ok' && A.kho.conv('z2:1:88001')); };
  M.tat = async () => { await A.tat(); for (const w of sv.clients) w.terminate(); await new Promise(r => sv.close(r)); fs.rmSync(data, { recursive: true, force: true }); }; return M;
}
