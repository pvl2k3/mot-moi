// Dựng app thật với chương trình nối WeChat bản giả, dùng chung cho các bài kiểm tra WeChat.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { dung } from '../server.mjs';
import { soCua } from '../lib/wechat.mjs';
import { claudeGia } from './gia.mjs';
import { CHO } from './gia-wx.mjs';

export const doi = async (f, ms = 8000) => { const h = Date.now() + ms; for (;;) { const v = await f(); if (v) return v; if (Date.now() > h) assert.fail(`đợi quá lâu: ${f}`); await CHO(15); } };
export const MK = 'mat-khau-thu', tam = [], thuMuc = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-wx-')); tam.push(d); return d; }, LOG = [], MEI = 'wxid_mei', PARK = 'park_88', NH = '123@chatroom', S = soCua, D = `w1:0:${S(MEI)}`, P = `w1:0:${S(PARK)}`, N = `w1:1:${S(NH)}`;
export const may = async (data, gia, them = {}) => {
  if (gia) { fs.mkdirSync(path.join(data, 'wechat'), { recursive: true }); fs.writeFileSync(path.join(data, 'wechat', 'noi.json'), JSON.stringify(gia.noi())); }
  const A = await dung({ data, bot: '', port: 0, claude: claudeGia, log: (...a) => LOG.push(a.join(' ')), nen: false, hoan: 0, nhip: 60, nhipLuu: 3e6, wx: { nghi: [60, 90], nhip: 3e6, nickO: { gian: [0, 0], cho: 40, gom: 15, soat: 400, lai: 5, danhBaMs: 250 } }, tep: { fetchFn: async () => new Response('', { status: 404 }) }, ...them }); await A.xong; const U = `http://127.0.0.1:${A.port}`; let ck = '';
  const goi = async (k, b) => { const q = await fetch(`${U}/api/${k}`, { method: b === undefined ? 'GET' : 'POST', headers: { cookie: ck, 'content-type': 'application/json', 'x-mm': '1' }, body: b === undefined ? undefined : JSON.stringify(b) }); if (k === 'vao' && q.headers.get('set-cookie')) ck = q.headers.get('set-cookie').split(';')[0]; return { st: q.status, j: await q.json().catch(() => null) }; };
  const X = { A, U, goi, lay: p => fetch(U + p, { headers: { cookie: ck } }), acc: async id => (await goi('state')).j.accs.find(a => a.id === id), conv: async id => (await goi(`conv?id=${encodeURIComponent(id)}`)).j, tepLen: async (ten, b) => (await (await fetch(`${U}/api/tailen?ten=${encodeURIComponent(ten)}`, { method: 'POST', headers: { cookie: ck, 'content-type': 'application/octet-stream', 'x-mm': '1' }, body: b })).json()).id };
  X.tin = (conv, f) => doi(async () => (await X.conv(conv))?.tin?.find(f)); X.ok = id => doi(async () => (await X.acc(id))?.tt.st === 'ok'); X.tt = async (id, f) => doi(async () => { const a = await X.acc(id); return f(a.tt) && a; });
  X.gui = async (conv, o) => { const r = await goi('gui', { id: conv, ...o }); assert.equal(r.st, 200, r.j?.loi); await doi(() => ['xong', 'loi'].includes(A.hang.dong(r.j.id)?.st)); return A.hang.dong(r.j.id); };
  X.vao = async (o = {}) => { const r = await goi('wx/vao', { hieu: true, ...o }); assert.equal(r.st, 200, r.j?.loi); await X.tt(r.j.acc, t => t.vao?.buoc === 'qr' || t.loiVao); return r.j.acc; };
  await goi('vao', { mk: MK }); await goi('set', { gui: true }); return X;
};
export const gieo = G => { G.gieo = t => { t.nguoi.set(MEI, G.ban(MEI, 'Mei Chen', 'Chị Mei')); t.nguoi.set(PARK, G.ban(PARK, 'Daniel Park')); t.nhom.set(NH, { id: NH, roomId: NH, name: 'Dự án', displayName: 'Dự án', ownerId: 'wxid_chu', administratorIds: [], isInGroup: true, tv: ['wxid_chu', MEI, PARK, 'wxid_la'] }); t.nhom.set('9@chatroom', { id: '9@chatroom', roomId: '9@chatroom', name: 'Nhóm cũ', displayName: 'Nhóm cũ', isInGroup: false, tv: [] }); G.nguoiLa = { wxid_la: 'Người Lạ' }; G.tin(MEI, { body: 'Tin trước lúc nối' }, { im: true, origin: 'sync', t }); }; };
export const donTam = () => { for (const d of tam) fs.rmSync(d, { recursive: true, force: true }); };
