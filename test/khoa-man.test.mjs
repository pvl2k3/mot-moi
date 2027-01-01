// Khoá app khi để yên: máy đang khoá thì máy chủ không đưa ra tin nào, kể cả gọi thẳng vào máy chủ chứ không qua trang.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { dung } from '../server.mjs';

const MK = 'mat-khau-thu', ngu = ms => new Promise(r => setTimeout(r, ms)), PHUT = 6e4; let A, U, tam, nay = Date.now(), n = 0;
const goi = async (k, b, ck) => { const r = await fetch(k.startsWith('/') ? U + k : `${U}/api/${k}`, { method: b ? 'POST' : 'GET', headers: { 'content-type': 'application/json', 'x-mm': '1', ...(ck ? { cookie: ck } : {}) }, body: b ? JSON.stringify(b) : undefined }), t = await r.text(); let j = null; try { j = JSON.parse(t); } catch { /* không phải JSON */ } return { st: r.status, j, t, ck: r.headers.get('set-cookie')?.split(';')[0] }; };
const vao = async () => (await goi('vao', { mk: MK })).ck, tin = (text, conv = 'z2:0:4101') => A.kho.add({ id: `z2:k${++n}`, conv, ts: Date.now() + n, uid: '4101', who: 'Chú Tám', self: false, kind: 'text', text, x: {} }, true);
const nghe = async ck => { const dong = new AbortController(), s = await fetch(`${U}/api/nghe?b=1`, { headers: { cookie: ck }, signal: dong.signal }), rd = s.body.getReader(), o = { t: '', dong: () => dong.abort() }; (async () => { try { for (;;) { const { value, done } = await rd.read(); if (done) return; o.t += Buffer.from(value).toString(); } } catch { /* đóng */ } })(); await ngu(30); return o; };
before(async () => {
  tam = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-man-')); A = await dung({ data: tam, bot: '', port: 0, tele: null, claude: { co: false }, log: () => {}, nen: false, nhip: 60, khoaMan: { nay: () => nay } }); await A.xong; U = `http://127.0.0.1:${A.port}`;
  A.kho.setConv({ acc: 'z2', zid: '4101', type: 0, name: 'Chú Tám' }); A.kho.setConv({ acc: 'z2', zid: '4102', type: 0, name: 'Cô Bảy' }); tin('Chào anh');
});
after(async () => { await A.tat(); fs.rmSync(tam, { recursive: true, force: true }); });

test('mặc định không khoá, để yên bao lâu cũng được', async () => { const ck = await vao(); nay += 600 * PHUT; const s = await goi('state', null, ck); assert.equal(s.st, 200); assert.deepEqual(s.j.man, { phut: 0, hien: false, ma: false, co: false }); });
test('quá giờ thì mọi đường lấy tin đều bị chặn, chỉ còn mở khoá, đăng xuất và cuộc gọi', async () => {
  const ck = await vao(), ck2 = await vao(), r = tin('Giá thép hôm nay'); assert.equal((await goi('khoaman', { phut: 7 }, ck)).st, 400); assert.equal((await goi('khoaman', { phut: 15 }, ck)).j.phut, 15);
  nay += 14 * PHUT; assert.equal((await goi('khoaman/song', {}, ck)).j.khoa, false); nay += 14 * PHUT; assert.equal((await goi('state', null, ck)).st, 200, 'vừa có người dùng thì tính lại từ đầu'); nay += 4 * PHUT;
  for (const k of ['state', 'home', 'convs', 'chat', `tin?r=${r}`, 'search?q=thép', 'nv', 'phien', '/f/1', `/t/${r}`, '/a/z2:u:4101', '/m/1', 'goi?r=1']) { const x = await goi(k, null, ck); assert.equal(x.st, 423, k); assert.ok(!x.t.includes('thép'), k); }
  for (const k of ['gui', 'hoi', 'set', 'khoaman', 'khoaman/ma', 'matkhau', 'phien/bo']) assert.equal((await goi(k, { conv: 'z2:0:4101', text: 'x' }, ck)).st, 423, k);
  assert.equal((await goi('khoaman/song', {}, ck)).j.khoa, true, 'báo còn dùng không mở được khoá'); assert.equal((await goi('state', null, ck)).st, 423); assert.equal((await goi('cuocgoi', null, ck)).st, 200); const v = (await goi('vao', null, ck)).j; assert.equal(v.vao, true); assert.equal(v.man.khoa, true);
  assert.equal((await goi('state', null, ck2)).st, 200, 'máy khác không bị khoá theo'); assert.equal((await goi('khoaman/mo', { mk: 'sai' }, ck)).st, 403); assert.equal((await goi('khoaman/mo', { ma: '1111' }, ck)).st, 400, 'chưa đặt mã 4 số'); assert.equal((await goi('khoaman/mo', { mk: MK }, ck)).st, 200); assert.equal((await goi('state', null, ck)).st, 200);
  const kh = await fetch(`${U}/api/khoaman/khoa`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-mm': '1', cookie: ck }, body: '{}' }); assert.equal(kh.headers.get('clear-site-data'), '"cache"', 'ảnh, tệp trình duyệt còn giữ phải bỏ đi'); assert.equal((await goi('ra', {}, ck)).st, 200); assert.equal((await goi('state', null, ck)).st, 401);
});
test('mã 4 số: đặt phải có mật khẩu, sai 5 lần thì phải dùng mật khẩu, gửi dồn cũng không thử được hơn', async () => {
  const ck = await vao(); assert.equal((await goi('khoaman/ma', { ma: '2580', mk: 'sai' }, ck)).st, 400); for (const ma of ['1111', '1234', '12a4', '25800']) assert.equal((await goi('khoaman/ma', { ma, mk: MK }, ck)).st, 400, ma); assert.equal((await goi('khoaman/ma', { ma: '2580', mk: MK }, ck)).j.ma, true); assert.ok(!JSON.stringify(A.kho.get('man.ma')).includes('2580'));
  await goi('khoaman/khoa', {}, ck); assert.match((await goi('khoaman/mo', { ma: '2581' }, ck)).j.loi, /còn 4 lần/); assert.equal((await goi('khoaman/mo', { ma: '2580' }, ck)).st, 200); assert.equal((await goi('state', null, ck)).st, 200);
  await goi('khoaman/khoa', {}, ck); const L = await Promise.all(Array.from({ length: 12 }, (_, i) => goi('khoaman/mo', { ma: `90${10 + i}` }, ck))); assert.equal(L.filter(x => /Mã chưa đúng|Sai mã 5 lần/.test(x.j.loi)).length, 12); assert.equal(A.kho.q('SELECT max(ksai) n FROM phien').get().n, 5);
  assert.equal((await goi('khoaman/mo', { ma: '2580' }, ck)).st, 403, 'đúng mã cũng không qua khi đã sai 5 lần'); assert.equal((await goi('vao', null, ck)).j.man.ma, false); assert.equal((await goi('khoaman/mo', { mk: MK }, ck)).st, 200);
  await goi('khoaman/khoa', {}, ck); assert.equal((await goi('khoaman/mo', { ma: '2580' }, ck)).st, 200); assert.equal((await goi('khoaman/ma', { ma: '' }, ck)).j.co, false); await goi('khoaman/khoa', {}, ck); assert.equal((await goi('khoaman/mo', { ma: '2580' }, ck)).st, 400);
});
test('đang khoá: cửa sổ khác của cùng máy khoá theo, báo tin không kèm nội dung, cuộc gọi vẫn tới', async () => {
  const ck = await vao(), a = await nghe(ck), khac = await nghe(await vao()); await goi('khoaman/khoa', {}, ck); await ngu(30); assert.match(a.t, /event: khoaman\ndata: \{"khoa":true\}/); assert.ok(!khac.t.includes('khoaman'));
  tin('Chuyển khoản 50 triệu'); await ngu(400); assert.ok(khac.t.includes('50 triệu')); assert.ok(!a.t.includes('50 triệu') && !a.t.includes('Chú Tám') && !a.t.includes('z2:0:4101')); assert.match(a.t, /Có tin mới/);
  await goi('nv', { chu: 'Gọi Nam Sao', at: Date.now() + 80 }, (await vao())); await ngu(300); assert.ok(khac.t.includes('Gọi Nam Sao')); assert.ok(!a.t.includes('Nam Sao')); assert.match(a.t, /Có việc tới giờ/);
  await goi('khoaman/mo', { mk: MK }, ck); await ngu(30); assert.match(a.t, /\{"khoa":false\}/); await goi('khoaman', { hien: true }, ck); await goi('khoaman/khoa', {}, ck); tin('Đã tới công trường'); await ngu(400); assert.ok(a.t.includes('Đã tới công trường'), 'chủ cho hiện nội dung thì vẫn hiện'); a.dong(); khac.dong();
});
test('thông báo đẩy tới máy đang khoá thì bớt nội dung, khoá cũng đóng luôn trò chuyện ẩn, mở app lại vẫn khoá', async () => {
  const ck = await vao(), sid = A.kho.q('SELECT id FROM phien ORDER BY ts DESC,rowid DESC LIMIT 1').get().id, t = { t: 'Tới giờ: Gọi Nam Sao', b: 'Hỏi giá', u: 'viec', k: 'nv3', nv: 3 }; assert.equal(A.khoaMan.che(sid, t), t); await goi('khoaman/khoa', {}, ck);
  const x = A.khoaMan.che(sid, t); assert.ok(!JSON.stringify(x).includes('Sam')); assert.equal(x.im, undefined); assert.equal(A.khoaMan.che(sid, { ...t, im: 1 }).im, 1, 'đang khoá thì vẫn theo mục tắt tiếng'); assert.equal(x.nv, 3); assert.equal(x.u, 'viec'); const c = { t: 'Chú Tám đang gọi Zalo', k: 'cuocgoi' }; assert.equal(A.khoaMan.che(sid, c), c); assert.equal(A.khoaMan.dang(sid), true); assert.equal(A.kho.q('SELECT kluc>0 k FROM phien WHERE id=?').get(sid).k, 1);
});
test('đang khoá: dời giờ nhắc, bấm Xong được nhưng không trả nội dung việc, tin bị thu hồi thì chỉ báo số tin', async () => {
  const ck = await vao(), r = tin('Số tài khoản để chuyển tiền'), v = (await goi('nv', { chu: 'Gọi Nam Sao hỏi giá', at: nay + 60 * PHUT, r }, ck)).j; await goi('khoaman/khoa', {}, ck); const a = await nghe(ck), at = Date.now() + 90 * PHUT;
  const x = await goi('nv/hoan', { id: v.id, at }, ck); assert.equal(x.st, 200); assert.deepEqual(x.j, { at });
  const y = await goi('nv/xong', { id: v.id }, ck); assert.equal(y.st, 200); assert.ok(!JSON.stringify(y.j).includes('Sam'), 'bấm Xong lúc khoá cũng không lộ nội dung việc'); assert.equal((await goi('nv/lai', { v: y.j }, ck)).st, 423); A.kho.emit('sua', { conv: 'z2:0:4101', r }); await ngu(50); assert.ok(a.t.includes(`event: sua\ndata: {"r":${r}}`)); assert.ok(!a.t.includes('z2:0:4101')); a.dong();
});
test('mở khoá đúng mật khẩu thì xoá các lần gõ nhầm trước đó', async () => {
  const ck = await vao(); for (let i = 0; i < 7; i++) { await goi('khoaman/khoa', {}, ck); assert.equal((await goi('khoaman/mo', { mk: 'nham' }, ck)).st, 403, `nhầm lần ${i + 1}`); assert.equal((await goi('khoaman/mo', { mk: MK }, ck)).st, 200, `mở lần ${i + 1}`); }
});
