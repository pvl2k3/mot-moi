// Nhóm đọc lại của Zalo: vẫn bật sẵn, nhưng màn nối Telegram phải nói ra và cho tắt ngay lúc tạo kho, áp cả cho nick nối sau.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { dung } from '../server.mjs';
import { claudeGia } from './gia.mjs';
import { vaoGia, zaloGia } from './gia-zalo.mjs';
import { MayTg } from './gia-tg.mjs';

const doi = async (f, ms = 8000) => { const h = Date.now() + ms; for (;;) { const v = await f(); if (v) return v; if (Date.now() > h) assert.fail(`đợi quá lâu: ${f}`); await new Promise(r => setTimeout(r, 10)); } }; const MO = [];
/** Một máy chủ vừa nối Zalo và Telegram, chưa tạo kho */
const may = async () => {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-dochoi-')), M = new MayTg(), z = await zaloGia({ toi: '70000', ten: 'Nick Phụ', nguoi: { 801: 'An' } }); let ck = '';
  const A = await dung({ data: D, bot: '', port: 0, claude: claudeGia, log: () => {}, nen: false, hoan: 0, nhipLuu: 3e6, nhipDoc: 3e6, zalo: vaoGia(z), kin: { nghi: 5, cho: 500 }, doc: { nghi: 0 }, luu: { nhipNk: 1e9, nghiGoi: 0 }, tg: { tao: M.tao, nghi: 0, env: { TG_API_ID: '1', TG_API_HASH: 'x'.repeat(32), TG_GROUP_ID: '-1001' } }, tep: { choPhepFn: () => false } }); await A.xong;
  const goi = async (k, b) => { const q = await fetch(`http://127.0.0.1:${A.port}/api/${k}`, { method: b === undefined ? 'GET' : 'POST', headers: { cookie: ck, 'content-type': 'application/json', 'x-mm': '1' }, body: b === undefined ? undefined : JSON.stringify(b) }); if (q.headers.get('set-cookie')) ck = q.headers.get('set-cookie').split(';')[0]; return { st: q.status, j: await q.json().catch(() => null) }; };
  await goi('vao', { mk: 'mat-khau-thu' }); await goi('zalo/qr', { acc: 'z2', hieu: true }); await doi(() => A.nick.z2?.tt.st === 'ok'); A.kho.add({ id: 'z2:1', conv: A.kho.setConv({ acc: 'z2', zid: '801', type: 0, name: 'An' }), ts: Date.now() - 6e4, uid: '801', who: 'An', kind: 'text', text: 'chào' });
  await goi('tele/vao', {}); await doi(() => M.quet); M.quet(); await doi(async () => (await goi('state')).j.luu.timXong); const m = { A, M, goi, D, chep: async () => { A.doc.doi = 0; await A.doc.nhip(); }, st: async () => (await goi('state')).j }; MO.push(m); return m;
};
after(async () => { for (const m of MO) { await m.A.tat(); fs.rmSync(m.D, { recursive: true, force: true }); } });

test('không chọn gì thì nhóm đọc lại vẫn bật như trước', async () => {
  const m = await may(); assert.equal((await m.st()).docTat, false); assert.equal((await m.goi('luu/tao', {})).st, 200); await m.chep(); assert.ok(m.A.kho.get('doc.z2')?.id); assert.equal((await m.st()).accs.find(a => a.id === 'z2').doc.bat, true);
  await m.goi('doc', { acc: 'z2', bat: false }); assert.equal((await m.st()).docTat, true, 'tắt một nick thì lần tạo kho sau ô chọn không tự bật lại');
});
test('bỏ chọn lúc tạo kho thì không có nhóm nào, kể cả nick nối sau; bật lại được từng nick trong Cài đặt', async () => {
  const m = await may(), nhom = () => [...m.M.ai.values()].filter(e => e.megagroup).length; assert.equal((await m.goi('luu/tao', { doc: false })).st, 200); await m.chep(); assert.equal(nhom(), 0); assert.equal(m.A.kho.get('doc.z2'), null); assert.equal((await m.st()).docTat, true);
  const { id } = (await m.goi('acc', { kind: 'zalo' })).j; assert.equal(m.A.doc.bat(id), false); await m.goi('doc', { acc: id, bat: true }); assert.equal(m.A.doc.bat(id), true); await m.goi('doc', { acc: id, bat: false }); assert.equal(m.A.doc.bat(id), false);
  await m.goi('doc', { acc: 'z2', bat: true }); await m.chep(); assert.equal(nhom(), 1); assert.equal(m.A.doc.bat('z2'), true); assert.equal((await m.goi('luu/tao', { mk: 'mat-khau-thu', moi: true, doc: true })).st, 200); assert.deepEqual([m.A.doc.bat('z2'), m.A.doc.bat(id), (await m.st()).docTat], [true, true, false]);
});
test('màn đăng nhập Telegram và màn tạo kho đều nói có nhóm đọc lại', () => {
  const s = fs.readFileSync(new URL('../public/tele.js', import.meta.url), 'utf8'), dau = s.slice(s.indexOf('const MO ='), s.indexOf('const LUUY')), tao = s.slice(s.indexOf('return `<p>App tạo trong Telegram này'), s.indexOf('/** Đang đăng nhập thì')); assert.match(dau, /nhóm riêng/); assert.match(tao, /nhóm riêng/); assert.match(tao, /không mã hoá/); assert.match(tao, /name="doc"/);
});
