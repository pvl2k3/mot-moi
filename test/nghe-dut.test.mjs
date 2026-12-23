import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { dung } from '../server.mjs';

const MK = 'mat-khau-thu'; let A, tam, chinh;
const goi = (k, b, ck) => new Promise((ok, ko) => { const q = http.request({ port: A.port, host: '127.0.0.1', path: `/api/${k}`, method: b ? 'POST' : 'GET', headers: { host: 'localhost', 'content-type': 'application/json', 'x-mm': '1', ...(ck ? { cookie: ck } : {}) } }, s => { let t = ''; s.on('data', d => (t += d)).on('end', () => ok({ st: s.statusCode, j: t ? JSON.parse(t) : null, ck: s.headers['set-cookie']?.[0].split(';')[0] })); }); q.on('error', ko); q.end(b ? JSON.stringify(b) : undefined); });
const vao = async (mk = MK) => (await goi('vao', { mk })).ck, vao2 = () => vao('mat-khau-moi-1');
/** Mở đường báo tin như trình duyệt; .dut thành true khi máy chủ cắt */
const mo = (ck, nen = false) => new Promise((ok, ko) => { http.get({ port: A.port, host: '127.0.0.1', path: `/api/nghe${nen ? '?nen=1' : ''}`, headers: { host: 'localhost', cookie: ck } }, s => { const d = { st: s.statusCode, dut: false, chu: '', bo: () => s.destroy() }; s.on('data', x => (d.chu += x)).on('end', () => (d.dut = true)).on('error', () => {}); ok(d); }).on('error', ko); });
const doi = async (f, ms = 3000) => { const h = Date.now() + ms; while (!f() && Date.now() < h) await new Promise(r => setTimeout(r, 10)); return f(); };
const nghi = ms => new Promise(r => setTimeout(r, ms));
const maPhien = () => A.kho.q('SELECT id FROM phien ORDER BY rowid DESC').all().map(r => r.id);
before(async () => { tam = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-dut-')); A = await dung({ data: tam, bot: '', port: 0, tele: null, claude: { co: false }, log: () => {}, nen: false }); chinh = await vao(); });
after(async () => { await A.tat(); fs.rmSync(tam, { recursive: true, force: true }); });

test('đăng xuất một máy trong Cài đặt: đường báo tin của máy đó đứt ngay, cả loại chạy nền, máy khác vẫn nghe', async () => {
  const truoc = new Set(maPhien()), ck = await vao(), id = maPhien().find(i => !truoc.has(i)); assert.ok(id);
  const a = await mo(ck), n = await mo(ck, true), c = await mo(chinh); assert.deepEqual([a.st, n.st, c.st], [200, 200, 200]);
  assert.equal((await goi('phien/bo', { id: id.slice(0, 16) }, chinh)).st, 200); assert.ok(await doi(() => a.dut && n.dut)); await nghi(50); assert.equal(c.dut, false);
  assert.equal((await mo(ck)).st, 401); c.bo();
});
test('tự đăng xuất thì đường báo tin của chính máy đó đứt', async () => {
  const ck = await vao(), a = await mo(ck, true), c = await mo(chinh); assert.equal((await goi('ra', {}, ck)).st, 200); assert.ok(await doi(() => a.dut)); assert.equal(c.dut, false); c.bo();
});
test('đổi mật khẩu thì mọi máy khác đứt, máy đang đổi vẫn nghe', async () => {
  const ck = await vao(), a = await mo(ck, true), b = await mo(ck), c = await mo(chinh); assert.equal((await goi('matkhau', { cu: MK, moi: 'mat-khau-moi-1' }, chinh)).st, 200); assert.ok(await doi(() => a.dut && b.dut)); assert.equal(c.dut, false); c.bo();
});
test('tắt mã 2 lớp thì máy vào từ ngoài đứt, máy trong nhà vẫn nghe', async () => {
  const truoc = new Set(maPhien()), ck = await vao2(), id = maPhien().find(i => !truoc.has(i)), a = await mo(ck, true), c = await mo(chinh); A.kho.q('UPDATE phien SET ngoai=1 WHERE id=?').run(id);
  assert.equal((await goi('lop2/tat', { mk: 'mat-khau-moi-1' }, chinh)).st, 200); assert.ok(await doi(() => a.dut)); assert.equal(c.dut, false); c.bo();
});
test('phiên của người khác không bị cắt khi có yêu cầu sai', async () => { const c = await mo(chinh); assert.equal((await goi('phien/bo', { id: 'zz' }, chinh)).st, 400); await nghi(50); assert.equal(c.dut, false); c.bo(); });
