// Zalo trả lời "được" mà ảnh rỗng, vì ảnh vừa gửi chưa kịp lên máy chủ của họ: không được cất bản rỗng, phải hỏi lại.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { dung } from '../server.mjs';
import { claudeGia, PNG } from './gia.mjs';

let A, U, D, ck = '', kho, tra = () => new Response(PNG), so = 0; const hoi = [], nk = [];
const lay = p => fetch(U + p, { headers: { cookie: ck } }), dong = r => kho.q('SELECT st,path,size,tries FROM tep WHERE r=? AND i=0').get(r), RONG = () => new Response(new Uint8Array(0), { headers: { 'content-type': 'image/jpeg' } });
const tin = (kind = 'photo', them = {}, x = {}) => { const id = ++so; return kho.add({ id: `z2:9${id}`, conv: kho.setConv({ acc: 'z2', zid: '90001', type: 0, name: 'Khách' }), ts: Date.now() - 1000, uid: '90001', who: 'Khách', kind, text: x.name || '', x: { href: `https://photo.zdn.vn/a${id}.jpg`, ...x }, ...them }).r ?? kho.q('SELECT max(r) r FROM msg').get().r; };
before(async () => {
  D = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-rong-')); A = await dung({ data: D, bot: '', port: 0, tele: null, claude: claudeGia, log: s => nk.push(String(s)), nen: false, hoan: 0, choTep: 30, tep: { fetchFn: async u => { hoi.push(u); return tra(u); }, nghiLai: [10, 10, 10] } });
  await A.xong; U = `http://127.0.0.1:${A.port}`; kho = A.kho; const q = await fetch(`${U}/api/vao`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-mm': '1' }, body: JSON.stringify({ mk: 'mat-khau-thu' }) }); ck = q.headers.get('set-cookie').split(';')[0];
});
after(async () => { await A.tat(); fs.rmSync(D, { recursive: true, force: true }); });

test('ảnh vừa gửi mà Zalo trả rỗng thì hỏi lại, lần sau có là hiện', async () => {
  let n = 0; tra = () => (++n < 3 ? RONG() : new Response(PNG, { headers: { 'content-type': 'image/png' } })); const r = tin(), q = await lay(`/v/${r}`); assert.equal(q.status, 200); assert.ok((await q.arrayBuffer()).byteLength > 0); assert.equal(n, 3); assert.equal(dong(r).size, PNG.length); assert.equal(dong(r).st, 'ok');
  n = 0; tra = () => (++n < 2 ? new Response('đợi', { status: 409 }) : new Response(PNG)); const r2 = tin(); assert.equal((await lay(`/f/${r2}/0`)).status, 200); assert.equal(n, 2);
});

test('rỗng mãi thì báo tạm chưa lấy được, không ghi là đã có, không cho trình duyệt giữ bản rỗng', async () => {
  tra = RONG; hoi.length = 0; const r = tin(), q = await lay(`/v/${r}`); assert.equal(q.status, 503); assert.equal(hoi.length, 4); assert.equal(dong(r).st, 'loi'); assert.equal(dong(r).tries, 1); assert.doesNotMatch(q.headers.get('cache-control') || '', /max-age=[1-9]/);
  hoi.length = 0; const cu = tin('photo', { ts: Date.now() - 864e5 }); assert.equal((await lay(`/v/${cu}`)).status, 503); assert.equal(hoi.length, 1, 'ảnh cũ thì hỏi một lần, để đường nền hẹn lại'); tra = () => new Response(PNG); assert.equal((await lay(`/v/${r}`)).status, 200);
});

test('Zalo trả trang chữ thay cho ảnh thì cũng không cất; tệp rỗng thật thì vẫn nhận', async () => {
  tra = () => new Response('<html><body>Service Unavailable</body></html>', { headers: { 'content-type': 'text/html' } }); assert.equal((await lay(`/v/${tin('photo', { ts: Date.now() - 864e5 })}`)).status, 503);
  tra = RONG; const f = tin('file', {}, { name: 'rong.txt' }); assert.equal((await lay(`/f/${f}/0`)).status, 200); assert.equal(dong(f).size, 0); const g = tin('file', { ts: Date.now() - 864e5 }, { name: 'bao-gia.pdf', size: 5000 }); assert.equal((await lay(`/f/${g}/0`)).status, 503);
});

test('bản rỗng đã lỡ cất từ trước thì tự lấy lại, kể cả khi đã nằm trên Telegram', async () => {
  tra = () => new Response(PNG); const lam = () => { const r = tin('photo', { ts: Date.now() - 864e5 }), p = A.tep.duong(r, Date.now(), 'a.jpg'); fs.writeFileSync(p, ''); A.tep.ghi(r, 0, { path: p, name: 'photo.jpg', mime: 'image/jpeg', size: 0, st: 'ok' }); return r; }, a = lam(), b = lam();
  kho.q('INSERT INTO luu(r,i,k,tg,off,len,sha,ts,chac,ro) VALUES(?,0,?,1,0,0,?,?,1,1)').run(b, 'k', 'x', Date.now()); assert.equal((await lay(`/v/${a}`)).status, 200); assert.equal(dong(a).size, PNG.length);
  assert.equal(await A.tep.vaRong(), 1); assert.equal(dong(b).size, PNG.length); assert.equal(kho.q('SELECT count(*) n FROM luu WHERE r=?').get(b).n, 0); assert.equal(await A.tep.vaRong(), 0); assert.ok(nk.some(x => /1 ảnh từng cất bản rỗng, lấy lại được 1/.test(x)));
});

const TIENG = Buffer.from('OggS tiếng giả'), thoai = (them = {}) => tin('voice', them, { dur: 4000 });
test('tin thoại vừa tới mà Zalo chưa có tệp (404) hay trả trang chữ thì hỏi lại, đừng ghi là hết; tin cũ mà 404 là hết thật', async () => {
  let n = 0; tra = () => (++n < 3 ? new Response('', { status: 404 }) : new Response(TIENG)); const a = thoai(); assert.equal((await lay(`/f/${a}`)).status, 200); assert.equal(n, 3); assert.equal(dong(a).size, TIENG.length);
  n = 0; tra = () => (++n < 2 ? new Response('<!DOCTYPE html><html><body>Not ready</body></html>') : new Response(TIENG)); const b = thoai(); assert.equal((await lay(`/f/${b}`)).status, 200); assert.equal(n, 2); assert.equal(dong(b).size, TIENG.length);
  tra = () => new Response('', { status: 404 }); const c = thoai(); assert.equal((await lay(`/f/${c}`)).status, 503); assert.equal(dong(c).st, 'loi'); n = 0; tra = () => { n++; return new Response('', { status: 404 }); }; const d = thoai({ ts: Date.now() - 864e5 }); assert.notEqual((await lay(`/f/${d}`)).status, 200); assert.equal(n, 1); assert.equal(dong(d).st, 'het'); const e = tin('photo'); n = 0; await A.tep.lay(e); assert.equal(n, 1, 'ảnh thì như cũ'); assert.equal(dong(e).st, 'het');
});
test('thử dồn dập mà hỏng thì tính một lần, để việc nền còn lấy lại được; cách nhau trên mười phút mới tính thêm, đủ ba thì thôi', async () => {
  tra = () => { throw new Error('mất mạng'); }; const r = thoai(), hong = async () => { await assert.rejects(A.tep.lay(r), e => e.st === 503); return dong(r).tries; }, lui = () => kho.q('UPDATE tep SET ts=ts-660000 WHERE r=?').run(r), can = async () => { A.tep.lanQuet = 0; return (await A.tep.canTai(40, [], new Set())).includes(r); };
  assert.equal(await hong(), 1); assert.equal(await hong(), 1); assert.equal(await hong(), 1); assert.equal(await can(), false, 'vừa hỏng xong'); lui(); assert.equal(await can(), true); assert.equal(await hong(), 2); lui(); assert.equal(await hong(), 3); lui(); assert.equal(await can(), false); assert.equal(await hong(), 4); A.tep.thuLai('z2'); assert.equal(dong(r).tries, 0); assert.equal(await hong(), 1); tra = () => new Response(TIENG); assert.ok(await A.tep.lay(r));
});
test('chỗ dừng của việc tự tải: ổ đầy, tới mức đã đặt, Messenger đầy, kênh Telegram', () => {
  const T = A.tep, c = 'z2:0:90001', trong = T.trong; try { T.trong = () => 50 * 1024 ** 3; assert.equal(T.thoiTu(c), false); T.messDay = true; assert.equal(T.thoiTu(c), false); assert.equal(T.thoiTu('f1:0:1'), true); T.messDay = false; kho.set('kenh:t1:1:-1005', { n: 3 }); assert.equal(T.thoiTu('t1:1:-1005'), true); assert.equal(T.thoiTu('t1:1:-1006'), false); T.trong = () => 11 * 1024 ** 3; assert.equal(T.thoiTu(c), true); } finally { T.trong = trong; }
});
