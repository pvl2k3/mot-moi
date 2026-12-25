// Bản chạy thật (có thư viện Facebook thật) trên kho trống: không đăng nhập ai, không ra mạng.
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { Noi, dangChay } from './noi.mjs';
const BIN = path.resolve(process.env.THAT || './cau-that');
const khoa = () => randomBytes(32).toString('hex');
const ram = p => Object.fromEntries([...fs.readFileSync(`/proc/${p}/status`, 'utf8').matchAll(/^(VmRSS|VmHWM):\s+(\d+)/gm)].map(m => [m[1], Math.round(m[2] / 1024)]));
afterEach(() => { for (const p of dangChay) p.kill('SIGKILL'); });

test('bản thật: mở kho trống, từ chối cookie thiếu, không lộ chữ trong tệp, tắt gọn', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mess-')), k = khoa();
  const n = new Noi(BIN); const t0 = Date.now();
  const r = await n.goi('mo', { dir, khoa: k }); console.log('    mở trong', Date.now() - t0, 'ms', r, ram(n.p.pid));
  let x = await n.tho('vao', { acc: 'f1', cookies: { c_user: '123' } }); console.log('   ', x.loi); assert.match(x.loi, /Chưa đủ/);
  x = await n.tho('vao', { acc: 'f1', cookies: {} }); assert.match(x.loi, /Chưa đủ/);
  x = await n.tho('gui', { acc: 'f1', conv: '1', chu: 'x', txn: '1' }); assert.ok(x.loi);
  x = await n.tho('gia', { acc: 'f1', chu: '{}' }); assert.ok(x.loi, 'bản thật không có lệnh giả');
  x = await n.tho('lichsu', { acc: 'f1' }); assert.ok(x.loi);
  await n.yen(1500); const m = ram(n.p.pid); console.log('    nằm không:', m, 'MB'); assert.ok(m.VmRSS < 90, 'tốn quá nhiều bộ nhớ');
  assert.equal((await n.dung()).m, 0);
  for (const f of fs.readdirSync(dir)) { const p = path.join(dir, f), st = fs.statSync(p); if (st.isFile()) { assert.equal(st.mode & 0o077, 0, f); assert.ok(!fs.readFileSync(p).includes('CREATE TABLE'), f); } }
  const n2 = new Noi(BIN); assert.deepEqual((await n2.goi('mo', { dir, khoa: k })).ds, []); await n2.dung();
  const n3 = new Noi(BIN); assert.match((await n3.tho('mo', { dir, khoa: khoa() })).loi, /khoá không đúng/); await n3.thoat;
  assert.match(execFileSync(BIN, ['-phienban'], { encoding: 'utf8' }), /\d/);
});
