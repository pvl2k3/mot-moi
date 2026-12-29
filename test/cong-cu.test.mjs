// Ba công cụ chạy tay trong cai-dat phải tìm ra đúng thư mục dữ liệu mà app đang dùng, không thấy thì báo một câu và không để lại gì.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { Kho } from '../lib/kho.mjs';

const GOC = path.join(import.meta.dirname, '..'), CU = ['dat-lai-mat-khau.mjs', 'doc-lai-telegram.mjs', 'them-may-ghi.mjs'];
/** Một app cài riêng với thư mục nhà riêng: các công cụ là bản chép, lib nối về mã đang thử */
const dung = t => {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-cu-')); t.after(() => fs.rmSync(D, { recursive: true, force: true })); const app = path.join(D, 'app'), nha = path.join(D, 'nha'); fs.mkdirSync(path.join(app, 'cai-dat'), { recursive: true }); fs.mkdirSync(nha);
  for (const f of fs.readdirSync(path.join(GOC, 'cai-dat')).filter(f => f.endsWith('.mjs'))) fs.copyFileSync(path.join(GOC, 'cai-dat', f), path.join(app, 'cai-dat', f)); fs.symlinkSync(path.join(GOC, 'lib'), path.join(app, 'lib'), 'junction');
  return { D, A: path.join(app, 'data'), N: path.join(nha, 'mot-moi-data'), chay: (f, them = {}, ...a) => { const r = spawnSync(process.execPath, ['--no-warnings', path.join(app, 'cai-dat', f), ...a], { cwd: D, encoding: 'utf8', env: { PATH: process.env.PATH, HOME: nha, USERPROFILE: nha, ...them } }); return { ma: r.status, ra: r.stdout, loi: r.stderr }; } };
};
const kho = (d, f = () => {}) => { const k = new Kho(d); k.set('mk', 'cu'); f(k); k.close(); }, mk = d => { const k = new Kho(d), v = k.get('mk'); k.close(); return v; };

test('chưa đặt MM_DATA thì tìm ~/mot-moi-data rồi tới data của app, có cả hai thì nói đang dùng nơi nào', t => {
  const x = dung(t); kho(x.A); let r = x.chay(CU[0]); assert.equal(r.ma, 0, r.loi); assert.equal(r.ra, 'Đã xoá mật khẩu cũ. Mở app để đặt mật khẩu mới.\n'); assert.equal(r.loi, `Dữ liệu: ${path.join(x.A)}\n`); assert.equal(mk(x.A), null);
  kho(x.A); fs.mkdirSync(x.N); fs.writeFileSync(path.join(x.N, 'motmoi.db'), ''); r = x.chay(CU[0]); assert.equal(r.ma, 0, r.loi); assert.equal(mk(x.A), null, 'tệp trống do lần chạy hỏng trước để lại không phải là dữ liệu');
  fs.rmSync(x.N, { recursive: true }); kho(x.A); kho(x.N); r = x.chay(CU[0]); assert.equal(r.ma, 0); assert.match(r.loi, /^Có hai thư mục dữ liệu, đang dùng .*mot-moi-data\. Muốn dùng nơi kia thì đặt MM_DATA=.*data rồi chạy lại\.\n$/); assert.equal(mk(x.N), null); assert.equal(mk(x.A), 'cu');
  kho(x.N); r = x.chay(CU[0], { MM_DATA: x.A }); assert.equal(r.ma, 0); assert.equal(r.loi, ''); assert.equal(mk(x.A), null); assert.equal(mk(x.N), 'cu', 'đã đặt MM_DATA thì chỉ đụng nơi đó');
});

test('hai công cụ còn lại cũng tìm theo cách đó, mã nối máy ghi âm vẫn đứng một mình ở stdout', t => {
  const x = dung(t); kho(x.A, k => { k.add({ acc: 'z1', conv: 'z1:0:1', id: 'z1:tg5', ts: 5, uid: '1', who: 'An', self: 0, kind: 'text', text: 'chỉ có bên Telegram' }, { type: 0, name: 'An' }); });
  let r = x.chay(CU[1]); assert.equal(r.ma, 0, r.loi); assert.match(r.ra, /^Đã xoá 1 tin chỉ có bên Telegram/); r = x.chay(CU[2], {}, 'Máy bàn', 'z1'); assert.equal(r.ma, 0, r.loi); const o = JSON.parse(Buffer.from(r.ra.trim(), 'base64url')); assert.equal(o.u, 'http://localhost:8787'); assert.ok(o.m.length > 10);
});

test('không có dữ liệu ở đâu: một câu rõ ràng, không có đống chữ lỗi, không tạo motmoi.db', t => {
  const x = dung(t); fs.mkdirSync(x.N); const la = path.join(x.D, 'khong-co');
  for (const f of CU) for (const them of [{}, { MM_DATA: la }, { MM_DATA: x.N }]) { const r = x.chay(f, them, 'Máy bàn'); assert.equal(r.ma, 1, f); assert.equal(r.ra, ''); assert.match(r.loi, them.MM_DATA ? /^Không thấy dữ liệu của app ở .+ \(đang đặt trong MM_DATA\)\. .+\n$/ : /^Không thấy dữ liệu của app ở .+mot-moi-data hay .+data\. Đặt MM_DATA .+\n$/); assert.equal(r.loi.trim().split('\n').length, 1); }
  assert.deepEqual([fs.readdirSync(x.N), fs.existsSync(la), fs.existsSync(x.A)], [[], false, false]);
  fs.writeFileSync(path.join(x.N, 'motmoi.db'), 'tệp hỏng'.repeat(500)); const r = x.chay(CU[0]); assert.equal(r.ma, 1); assert.match(r.loi, /\nChưa xoá được mật khẩu trong .+\n$/); assert.doesNotMatch(r.loi, /\n\s+at /);
});
