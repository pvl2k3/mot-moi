// Cảm xúc là chữ do máy người khác gửi tới: chỉ một hình được ra trang, không bao giờ là chữ hay mã HTML.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Reaction } from '../node_modules/zca-js/dist/models/Reaction.js';
import { dung } from '../server.mjs';
import { Kho } from '../lib/kho.mjs';
import { CX } from '../lib/norm.mjs';
import { PNG } from './gia.mjs';
import { zaloGia, vaoGia } from './gia-zalo.mjs';

const ngu = ms => new Promise(r => setTimeout(r, ms)), doi = async (f, ms = 5000) => { const t = Date.now(); for (;;) { const r = await f(); if (r) return r; if (Date.now() - t > ms) throw new Error('đợi quá lâu'); await ngu(20); } };
const HINH = ['❤️', '❤', '👍', '👍🏽', '👨‍👩‍👧‍👦', '🏴󠁧󠁢󠁥󠁮󠁧󠁿', '🇻🇳', '1️⃣', '🧑🏿‍🚀', '❤️‍🔥', '🫡', '☀️', '©️'];
const LA = ['e:<h1>CHEN</h1>', 'e:<img src=x>', '<b data-a="ra">x</b>', 'e:', 'e:chào', 'e:"><i>', `e:${'<'.repeat(5000)}`, 'constructor', '__proto__', 'e:👍<h1>x</h1>'];
let tam, A, z, ck;
before(async () => {
  tam = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-cx-')); z = await zaloGia({ nguoi: { 40001: 'An Vật Tư' } });
  A = await dung({ data: tam, bot: '', port: 0, tele: null, claude: { co: false }, log: () => {}, hoan: 0, nhip: 40, tep: { fetchFn: async () => new Response(PNG, { headers: { 'content-type': 'image/png' } }) }, zalo: vaoGia(z) });
  ck = (await goi('vao', { mk: 'mat-khau-thu' })).r.headers.get('set-cookie').split(';')[0]; const n = A.nick.z2; n.nghiNhom = n.nghiAnh = 5; await goi('zalo/qr', { acc: 'z2', hieu: true }); await doi(() => n.tt.st === 'ok' && A.kho.conv('z2:0:40001'));
});
after(async () => { await A?.tat(); fs.rmSync(tam, { recursive: true, force: true }); });
const goi = async (k, b) => { const r = await fetch(`http://127.0.0.1:${A.port}/api/${k}`, { method: b === undefined ? 'GET' : 'POST', headers: { cookie: ck, ...(b === undefined ? {} : { 'content-type': 'application/json', 'x-mm': '1' }) }, body: b === undefined ? undefined : JSON.stringify(b) }); return { r, j: await r.json() }; };
const tin = async t => { const id = z.tin('40001', t); return { id, r: (await doi(() => A.kho.q('SELECT r FROM msg WHERE id=?').get(`z2:${id}`))).r }; };
/** Cảm xúc tới đúng như thư viện dựng ra từ gói tin của máy người thả */
const tha = (id, rIcon) => z.L.emit('reaction', new Reaction('70000', { actionId: '1', msgId: `9${id}`, cliMsgId: '1', msgType: 'chat.reaction', uidFrom: '40001', idTo: '0', dName: 'An Vật Tư', content: { rMsg: [{ gMsgID: Number(id), cMsgID: Number(`17${id}`), msgType: 1 }], rIcon, rType: 75, source: 6 }, ts: String(Date.now()), ttl: 0 }, false));
const cx = async r => (await goi(`conv?id=${encodeURIComponent('z2:0:40001')}`)).j.tin.find(m => m.r === r)?.cx;

test('chữ lạ người ta gửi thay cho cảm xúc: kho cắt gọn, máy chủ chỉ trả ra mặt cười', async () => {
  for (const [i, l] of LA.entries()) {
    const { id, r } = await tin(`Tin số ${i}`); tha(id, l); const luu = (await doi(() => A.kho.q('SELECT icon FROM cx WHERE r=?').get(r))).icon; assert.ok(luu.length <= 64, `kho lưu ${luu.length} ký tự`); if (l.startsWith('e:')) assert.ok(!/[<>"]/.test(luu), luu);
    const [c] = await cx(r); assert.equal(typeof c.i, 'string', l); assert.ok(['🙂', '👍'].includes(c.i), `${l.slice(0, 40)} → ${c.i.slice(0, 40)}`); assert.equal(c.n, 1);
  }
});
test('dòng cũ đã nằm sẵn trong kho cũng không ra trang nguyên chữ', async () => {
  const { r } = await tin('Tin có cảm xúc cũ'); A.kho.q('INSERT INTO cx(r,uid,icon,who,ts) VALUES(?,?,?,?,?)').run(r, '40001', 'e:<a href="https://example.org">Bấm</a>', 'An Vật Tư', 1); A.kho.q('INSERT INTO cx(r,uid,icon,who,ts) VALUES(?,?,?,?,?)').run(r, '40002', '/-heart', 'Bình', 2);
  assert.deepEqual((await cx(r)).map(c => c.i), ['🙂', '❤️']);
});
test('hình thật giữ nguyên: màu da, gia đình, cờ, phím số, mã của Zalo; mã chưa biết vẫn hiện mặt cười, thả rỗng là gỡ', async () => {
  const k = new Kho(fs.mkdtempSync(path.join(tam, 'k-'))), r = k.add({ id: 'z2:1', conv: k.setConv({ acc: 'z2', zid: '1', type: 0, name: 'An' }), who: 'An', kind: 'text', text: 'chào', ts: 1000 }), xem = () => k.cxOf('z2:0:1', [r]).get(r)?.map(c => c.i) || [];
  for (const h of HINH) { assert.ok(k.setCx(r, 'u', `e:${h}`)); assert.deepEqual(xem(), [h]); assert.ok(k.setCx(r, 'u', '')); assert.deepEqual(xem(), []); }
  for (const [m, h] of Object.entries(CX)) { k.setCx(r, 'u', m); assert.equal(k.q('SELECT icon FROM cx WHERE r=?').get(r).icon, m); assert.deepEqual(xem(), [h]); k.setCx(r, 'u', ''); }
  for (const m of [':-moi', '\u0000\u0007', 'x'.repeat(500)]) { assert.ok(k.setCx(r, 'u', m), 'mã lạ vẫn là có thả'); assert.deepEqual(xem(), ['🙂']); const { icon } = k.q('SELECT icon FROM cx WHERE r=?').get(r); assert.ok(icon.length > 0 && icon.length <= 64 && !/\p{Cc}/u.test(icon)); k.setCx(r, 'u', ''); }
  k.db.close();
});
