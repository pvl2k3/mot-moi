import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { Cua, b32, maTai } from '../lib/cua.mjs';
import { dung } from '../server.mjs';

const MK = 'mat-khau-thu', TEN = 'thu.duckdns.org'; let A, tam, nay = 1_800_000_000_000, lech = 70_000, bao = [];
/** Gọi như Caddy gọi: Host là tên miền, có x-forwarded-for. ip trống là vào bằng localhost. */
const goi = (k, b, { ip, host, ck, h = {} } = {}) => new Promise((ok, ko) => { const q = http.request({ port: A.port, host: '127.0.0.1', path: k.startsWith('/') ? k : `/api/${k}`, method: b ? 'POST' : 'GET', headers: { host: host || (ip ? TEN : 'localhost'), 'content-type': 'application/json', 'x-mm': '1', ...(ip ? { 'x-forwarded-for': ip, 'x-forwarded-proto': 'https' } : {}), ...(ck ? { cookie: ck } : {}), ...h } }, s => { let t = ''; s.on('data', d => (t += d)).on('end', () => { let j = null; try { j = JSON.parse(t); } catch { /* trang */ } ok({ st: s.statusCode, j, h: s.headers, ck: s.headers['set-cookie']?.[0].split(';')[0] }); }); }); q.on('error', ko); q.end(b ? JSON.stringify(b) : undefined); });
const unb32 = s => { let v = 0, n = 0; const o = []; for (const c of s.replace(/ /g, '')) { v = (v << 5) | 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c); n += 5; if (n >= 8) { n -= 8; o.push((v >>> n) & 255); v &= (1 << n) - 1; } } return Buffer.from(o); };
let bi; const maNay = (d = 0) => maTai(bi, Math.floor((nay + lech) / 30_000) + d), qua = ms => { nay += ms; };
before(async () => { tam = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-cua-')); A = await dung({ data: tam, bot: '', port: 0, tele: null, claude: { co: false }, log: () => {}, nen: false, cua: { nay: () => nay, goi: async () => ({ headers: new Headers({ date: new Date(nay + lech).toUTCString() }) }) } }); const g = A.cua.bao; A.cua.bao = t => { bao.push(t); g(t); }; });
after(async () => { await A.tat(); fs.rmSync(tam, { recursive: true, force: true }); });

test('mã 6 số đúng theo ví dụ trong RFC 6238, base32 theo RFC 4648', () => {
  const k = Buffer.from('12345678901234567890'); for (const [t, m] of [[59, '287082'], [1111111109, '081804'], [1111111111, '050471'], [1234567890, '005924'], [2000000000, '279037'], [20000000000, '353130']]) assert.equal(maTai(k, Math.floor(t / 30)), m);
  for (const [a, b] of [['f', 'MY'], ['fo', 'MZXQ'], ['foo', 'MZXW6'], ['foob', 'MZXW6YQ'], ['fooba', 'MZXW6YTB'], ['foobar', 'MZXW6YTBOI']]) assert.equal(b32(Buffer.from(a)), b);
});
test('chưa mở tên miền thì địa chỉ lạ bị từ chối; chưa có mật khẩu thì ngoài không đặt được', async () => {
  assert.equal((await goi('vao', null, { ip: '1.1.1.1' })).st, 421); fs.writeFileSync(path.join(tam, 'mien.txt'), `${TEN}\n`); A.cua.lanMien = 0;
  assert.equal((await goi('vao', null, { ip: '1.1.1.1', host: 'khac.duckdns.org' })).st, 421); const r = await goi('vao', null, { ip: '1.1.1.1' }); assert.deepEqual(r.j, { co: false, vao: false, khoa: true }); assert.match(r.h['strict-transport-security'], /max-age/); assert.match(r.h['x-robots-tag'], /noindex/);
  assert.equal((await goi('vao', { mk: 'ke-gian-dat-truoc' }, { ip: '1.1.1.1' })).st, 403); assert.equal((await goi('vao', { mk: 'ke-gian-dat-truoc' }, { ip: '1.1.1.1', host: 'localhost' })).st, 403); assert.equal(A.kho.get('mk'), null);
});
let trong, ngoai, du;
test('chưa bật mã 2 lớp thì đúng mật khẩu vẫn không vào được từ ngoài', async () => { const v = await goi('vao', { mk: MK }); trong = v.ck; assert.ok(trong); assert.doesNotMatch(v.h['set-cookie'][0], /Secure/); const r = await goi('vao', { mk: MK }, { ip: '1.1.1.1' }); assert.equal(r.st, 403); assert.equal(r.ck, undefined); });
test('bật mã 2 lớp: hỏi lại mật khẩu, mã đúng dù đồng hồ máy chủ chậm 70 giây', async () => {
  assert.equal((await goi('lop2/tao', { mk: MK })).st, 401); assert.equal((await goi('lop2/tao', { mk: 'sai' }, { ck: trong })).st, 400); const r = (await goi('lop2/tao', { mk: MK }, { ck: trong })).j; bi = unb32(r.ma); assert.equal(bi.length, 20); assert.ok(r.uri.includes(`secret=${r.ma.replace(/ /g, '')}`)); assert.ok(r.qr.n >= 21);
  assert.equal((await goi('lop2/bat', { ma: '000000' === maNay() ? '000001' : '000000' }, { ck: trong })).st, 400); assert.equal(A.cua.lop2, false); du = (await goi('lop2/bat', { ma: maNay() }, { ck: trong })).j.du; assert.equal(du.length, 8); assert.ok(A.cua.lop2);
  const luu = A.kho.q("SELECT v FROM kv WHERE k='lop2'").get().v; assert.ok(!luu.includes(bi.toString('hex')) && !luu.includes(du[0].replace(' ', ''))); const s = (await goi('state', null, { ck: trong })).j.cua; assert.equal(s.mien, TEN); assert.equal(s.du, 8); assert.ok(!JSON.stringify(s).includes(r.ma.slice(0, 9)));
});
test('vào từ ngoài: cần cả hai, mỗi mã dùng một lần, phiên trong và ngoài không dùng lẫn', async () => {
  const o = { ip: '2.2.2.2' }; let r = await goi('vao', { mk: MK }, o); assert.deepEqual(r.j, { ma: true }); assert.equal(r.ck, undefined); assert.equal((await goi('vao', { mk: MK, ma: maNay() }, o)).st, 401); // mã vừa dùng lúc bật
  qua(30_000); const m = maNay(); r = await goi('vao', { mk: MK, ma: m }, o); assert.equal(r.st, 200); assert.match(r.h['set-cookie'][0], /; Secure/); ngoai = r.ck; assert.equal((await goi('vao', { mk: MK, ma: m }, o)).st, 401);
  assert.equal((await goi('state', null, { ...o, ck: ngoai })).st, 200); assert.equal((await goi('state', null, { ck: ngoai })).st, 401); assert.equal((await goi('state', null, { ...o, ck: trong })).st, 401); assert.deepEqual((await goi('state', null, { ck: trong })).j.phien.map(p => p.ngoai).sort(), [0, 1]);
  r = await goi('vao', { mk: MK, ma: du[0] }, o); assert.equal(r.st, 200); assert.equal((await goi('vao', { mk: MK, ma: du[0] }, o)).st, 401); assert.equal(A.cua.tt().du, 7);
});
test('dò mật khẩu: nơi đó bị chặn, nơi khác và máy tính vẫn vào được', async () => {
  for (let i = 0; i < 5; i++) assert.equal((await goi('vao', { mk: `sai${i}` }, { ip: '3.3.3.3' })).st, 401); assert.equal((await goi('vao', { mk: MK }, { ip: '3.3.3.3' })).st, 429); assert.equal((await goi('vao', { mk: MK }, { ip: '9.9.9.9, 3.3.3.3' })).st, 429); // tự khai địa chỉ khác ở đầu cũng không qua
  assert.equal((await goi('vao', { mk: MK }, { ip: '4.4.4.4' })).st, 200); assert.equal((await goi('vao', { mk: MK })).st, 200); qua(31_000); assert.equal((await goi('vao', { mk: 'sai' }, { ip: '3.3.3.3' })).st, 401); qua(31_000); assert.equal((await goi('vao', { mk: MK }, { ip: '3.3.3.3' })).st, 429); qua(30_000); assert.equal((await goi('vao', { mk: MK }, { ip: '3.3.3.3' })).st, 200);
  assert.equal(new Cua({ kho: null }).ip({ headers: { host: TEN, 'x-forwarded-for': '2001:db8:1:2:3:4:5:6' } }), '2001:db8:1:2');
});
test('biết mật khẩu mà dò mã 2 lớp: 3 lần thì báo chủ, 10 lần thì khoá cửa ngoài một giờ, máy tính vẫn vào được', async () => {
  A.kho.set('lop2.sai', null); bao = []; const sai = maNay() === '123456' ? '123457' : '123456'; for (let i = 0; i < 10; i++) assert.equal((await goi('vao', { mk: MK, ma: sai }, { ip: `5.5.5.${i}` })).st, 401); assert.equal(bao.length, 1); qua(30_000);
  assert.equal((await goi('vao', { mk: MK, ma: maNay() }, { ip: '6.6.6.6' })).st, 429); assert.equal((await goi('vao', { mk: MK })).st, 200); assert.equal((await goi('state', null, { ip: '2.2.2.2', ck: ngoai })).st, 200); qua(36e5); assert.equal((await goi('vao', { mk: MK, ma: maNay() }, { ip: '6.6.6.6' })).st, 200);
});
test('tắt mã 2 lớp thì máy vào từ ngoài bị đăng xuất, cửa ngoài đóng lại', async () => {
  const o = { ip: '2.2.2.2', ck: ngoai }; assert.equal((await goi('lop2/tat', { mk: 'sai' }, { ck: trong })).st, 400); assert.equal((await goi('state', null, o)).st, 200); assert.equal((await goi('lop2/tat', { mk: MK }, { ck: trong })).st, 200); assert.equal((await goi('state', null, o)).st, 401); assert.equal((await goi('vao', { mk: MK }, { ip: '2.2.2.2' })).st, 403); assert.equal((await goi('state', null, { ck: trong })).st, 200);
});
