// Máy bị đăng xuất thì đường báo tin của nó đứt ngay, còn app và các máy khác vẫn chạy như không.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { maTai } from '../lib/cua.mjs';
import { dung } from '../server.mjs';

const MK = 'mat-khau-thu', TEN = 'thu.example.org', NGOAI = { host: TEN, 'x-forwarded-for': '203.0.113.9', 'x-forwarded-proto': 'https' }; let A, tam, nay = 1_800_000_000_000, log = [], nha; const sot = []; process.on('uncaughtException', e => { sot.push(e.message); }); // ở app thật thì mỗi lỗi này là app tắt
const ngu = ms => new Promise(r => setTimeout(r, ms)), doi = async (f, ten, ms = 3000) => { const t = Date.now(); while (!f()) { if (Date.now() - t > ms) assert.fail(`đợi quá lâu: ${ten}`); await ngu(10); } };
const goi = (k, b, h = {}) => new Promise((ok, ko) => { const q = http.request({ port: A.port, host: '127.0.0.1', path: `/api/${k}`, method: b ? 'POST' : 'GET', headers: { host: 'localhost', 'content-type': 'application/json', 'x-mm': '1', ...h }, agent: false }, s => { let t = ''; s.on('data', d => (t += d)).on('end', () => ok({ st: s.statusCode, j: JSON.parse(t), h: { ...h, cookie: s.headers['set-cookie']?.[0].split(';')[0] } })); }); q.on('error', ko); q.end(b ? JSON.stringify(b) : undefined); });
/** Mở đường báo tin như trang web mở. Trả { chu, het } */
const mo = (h, them = '') => new Promise((ok, ko) => { const m = { chu: '', het: false }; http.get({ port: A.port, host: '127.0.0.1', path: `/api/nghe?b=1${them}`, headers: { host: 'localhost', ...h }, agent: false }, s => { assert.equal(s.statusCode, 200); s.on('data', d => { m.chu += d; }).on('error', () => {}).on('close', () => { m.het = true; }); ok(m); }).on('error', ko); });
const bi = t => { let v = 0, n = 0; const o = []; for (const c of t.replace(/ /g, '')) { v = (v << 5) | 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c); n += 5; if (n >= 8) { n -= 8; o.push((v >>> n) & 255); v &= (1 << n) - 1; } } return Buffer.from(o); }, ma = k => { nay += 60_000; return maTai(k, Math.floor(nay / 30_000)); };
const batLop2 = async h => { const k = bi((await goi('lop2/tao', { mk: MK }, h)).j.ma), r = await goi('lop2/bat', { ma: ma(k) }, h); assert.equal(r.st, 200, JSON.stringify(r.j)); assert.equal(r.j.du.length, 8); return k; };
const vaoNgoai = async k => { const r = await goi('vao', { mk: MK, ma: ma(k) }, NGOAI); assert.equal(r.st, 200, JSON.stringify(r.j)); return r.h; };
const yen = async () => { await ngu(30); assert.deepEqual([...log.filter(x => /\[lỗi\]|write after end/.test(x)), ...sot], []); };
before(async () => { tam = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-ngat-')); fs.writeFileSync(path.join(tam, 'mien.txt'), TEN); A = await dung({ data: tam, bot: '', port: 0, tele: null, claude: { co: false }, log: t => log.push(String(t)), nen: false, nhipNghe: 60, cua: { nay: () => nay, goi: async () => ({ headers: new Headers({ date: new Date(nay).toUTCString() }) }) } }); nha = (await goi('vao', { mk: MK })).h; });
after(async () => { await A.tat(); fs.rmSync(tam, { recursive: true, force: true }); });

test('tắt mã 2 lớp: điện thoại vào từ ngoài bị ngắt cả đường chính lẫn đường nền, máy ở nhà vẫn nhận tin', async () => {
  const dt = await vaoNgoai(await batLop2(nha)), a = await mo(nha), b = await mo(dt), c = await mo(dt, '&nen=1'); await ngu(30); const cu = a.chu.length;
  assert.equal((await goi('lop2/tat', { mk: MK }, nha)).st, 200); await doi(() => b.het && c.het, 'đường của điện thoại phải đứt'); await doi(() => /event: tt/.test(a.chu.slice(cu)), 'máy ở nhà vẫn được báo');
  A.kho.emit('viec'); await doi(() => /event: viec/.test(a.chu), 'vẫn nhận tin sau đó'); assert.equal(a.het, false); assert.ok(!/event: viec/.test(b.chu)); assert.equal((await goi('state', null, dt)).st, 401); await yen();
});
test('đang vào từ ngoài mà đổi điện thoại nhận mã: vẫn nhận đủ 8 mã dự phòng, rồi máy đó phải đăng nhập lại', async () => {
  const dt = await vaoNgoai(await batLop2(nha)), a = await mo(nha), b = await mo(dt); const k = await batLop2(dt); await doi(() => b.het, 'máy vừa bấm bị ngắt'); assert.equal(a.het, false); assert.equal((await goi('state', null, dt)).st, 401);
  const moi = await vaoNgoai(k), c = await mo(moi); A.kho.emit('viec'); await doi(() => /event: viec/.test(c.chu), 'điện thoại mới dùng được'); await yen();
});
test('đăng xuất, bỏ một máy, đổi mật khẩu: chỉ máy đó bị ngắt', async () => {
  const x = (await goi('vao', { mk: MK })).h, y = (await goi('vao', { mk: MK })).h, a = await mo(nha), b = await mo(x), c = await mo(y); assert.equal((await goi('ra', {}, x)).st, 200); await doi(() => b.het, 'máy vừa đăng xuất'); assert.equal(c.het, false);
  assert.equal((await goi('matkhau', { cu: MK, moi: `${MK}-2` }, nha)).st, 200); await doi(() => c.het, 'máy khác khi đổi mật khẩu'); A.kho.emit('viec'); await doi(() => /event: viec/.test(a.chu), 'máy đang đổi vẫn nhận tin'); await yen();
});
test('chạy công cụ đặt lại mật khẩu lúc app đang mở: mọi máy bị ngắt, app vẫn chạy và chờ mật khẩu mới', async () => {
  const L = [await mo(nha), await mo(nha, '&nen=1'), await mo(nha)]; assert.match(execFileSync(process.execPath, ['--no-warnings', path.join(import.meta.dirname, '../cai-dat/dat-lai-mat-khau.mjs')], { env: { ...process.env, MM_DATA: tam } }).toString(), /Đã xoá mật khẩu cũ/);
  await doi(() => L.every(x => x.het), 'mọi đường phải đứt'); await ngu(200); A.kho.emit('viec'); assert.deepEqual((await goi('vao')).j, { co: false, vao: false, khoa: false }); assert.equal((await goi('vao', { mk: 'mat-khau-moi-1' })).st, 200); await yen();
});
