// Máy chủ xem giùm app Android bản cũ: link tải chung đã có bản mới chưa
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { BanDT } from '../lib/bandt.mjs';
import { dung } from '../server.mjs';

const to = (tin, st = 200) => async () => new Response(JSON.stringify({ tin: JSON.stringify(tin), ky: 'x' }), { status: st }), TOT = { cho: 'app-android', ban: '1.0.3' };
test('đọc số bản trong tờ tin; giữ sáu tiếng, hỏi chung một lượt', async () => {
  let gio = 1e6, n = 0, u, o; const b = new BanDT({ nay: () => gio, goi: async (a, c) => { n++; u = a; o = c; return to({ ...TOT, ban: `1.0.${2 + n}` })(); } }); assert.deepEqual(await Promise.all([b.xem(), b.xem()]), ['1.0.3', '1.0.3']); assert.equal(n, 1);
  assert.equal(u, 'https://raw.githubusercontent.com/pvl2k3/mot-moi/tai-app/android.json'); assert.deepEqual(Object.keys(o).sort(), ['redirect', 'signal'], 'không gửi kèm gì của người dùng'); gio += 6 * 36e5 - 1; assert.equal(await b.xem(), '1.0.3'); gio += 1; assert.equal(await b.xem(), '1.0.4'); assert.equal(n, 2);
});
test('chưa có tờ tin, tờ tin lạ, mất mạng, treo: coi như chưa rõ, nửa tiếng sau mới hỏi lại; link bị lùi thì thôi nhắc', async () => {
  for (const goi of [to(TOT, 404), to({ ...TOT, cho: 'app-pc' }), to({ ...TOT, ban: '1.0.3<b>' }), to({ cho: 'app-android' }), async () => new Response('không phải json'), async () => { throw new Error('mất mạng'); }, (_, { signal }) => new Promise((ok, ko) => { const giu = setTimeout(ok, 5000); signal.onabort = () => { clearTimeout(giu); ko(signal.reason); }; })]) {
    let gio = 1e6, n = 0; const b = new BanDT({ nay: () => gio, cho: 50, goi: (...a) => { n++; return goi(...a); } }); assert.equal(await b.xem(), ''); assert.equal(await b.xem(), ''); assert.equal(n, 1); gio += 18e5; await b.xem(); assert.equal(n, 2);
  }
  let gio = 1e6, tra = to(TOT); const b = new BanDT({ nay: () => gio, goi: () => tra() }); assert.equal(await b.xem(), '1.0.3'); tra = to(TOT, 404); gio += 6 * 36e5; assert.equal(await b.xem(), '');
});
test('phải đăng nhập mới hỏi được, và máy chủ không tự hỏi khi không có app bản cũ', async t => {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-bandt-')); let n = 0; const A = await dung({ data, bot: '', port: 0, tele: null, claude: { co: false }, log: () => {}, nen: false, banDT: { goi: () => { n++; return to(TOT)(); } } }), U = `http://127.0.0.1:${A.port}/api/`; t.after(async () => { await A.tat(); fs.rmSync(data, { recursive: true, force: true }); });
  const v = await fetch(`${U}vao`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-mm': '1' }, body: JSON.stringify({ mk: 'mat-khau-thu' }) }), cookie = v.headers.get('set-cookie').split(';')[0]; assert.equal((await fetch(`${U}bandt`)).status, 401); await fetch(`${U}tt`, { headers: { cookie } }); assert.equal(n, 0); assert.deepEqual(await (await fetch(`${U}bandt`, { headers: { cookie } })).json(), { ban: '1.0.3' }); assert.equal(n, 1);
});
