// Phần tự cập nhật nằm trong app: chỉ đọc tình trạng, ghi lời nhờ, không có lịch thì im hẳn.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { CapNhat } from '../lib/capnhat.mjs';

const goc = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-ban-')), DS = []; after(() => { for (const c of DS) c.dung(); fs.rmSync(goc, { recursive: true }); });
fs.writeFileSync(path.join(goc, 'ban.json'), JSON.stringify({ ban: '21o', so: 5 })); let n = 0;
const dung = (o = {}) => { const dir = path.join(goc, `d${++n}`); fs.mkdirSync(dir); const S = { bao: 0, ban: false }, viet = j => fs.writeFileSync(path.join(dir, 'cap-nhat.json'), typeof j === 'string' ? j : JSON.stringify(j)); if (o.j) viet(o.j); const c = new CapNhat({ goc, dir, ban: () => S.ban, bao: () => { S.bao++; }, log: () => {}, nhip: 1e6 }); DS.push(c); return { c, S, dir, viet, ls: () => fs.readdirSync(dir).sort() }; };

test('máy không cài lịch tự cập nhật: không hiện gì, bấm gì cũng không ghi tệp nào', () => {
  const { c, S, ls } = dung(); S.ban = true; c.xem(); assert.deepEqual(c.tt(), { ban: '21o', co: false }); assert.deepEqual([c.ngay(), c.tat(true)], [{ ok: false }, { ok: false }]); assert.deepEqual(ls(), []); assert.equal(S.bao, 0);
});
test('có bản mới thì báo một lần; bấm cập nhật thì ghi lời nhờ; bản bằng hoặc cũ hơn thì thôi', () => {
  const { c, S, viet, ls, dir } = dung({ j: { luc: 7 } }); assert.deepEqual(c.tt(), { ban: '21o', co: true, tat: false, luc: 7, loi: '' }); assert.deepEqual(c.ngay(), { ok: false }); assert.ok(!ls().includes('cap-nhat.ngay'));
  viet({ luc: 8, moi: { ban: '21p', so: 5, ghi: 'x' } }); assert.equal(c.tt().moi, undefined); viet({ luc: 9, moi: { ban: '21p', so: 6, ghi: 'Sửa nút Gửi' } }); c.xem(); c.xem(); assert.equal(S.bao, 1); assert.deepEqual(c.tt().moi, { ban: '21p', so: 6, ghi: 'Sửa nút Gửi' });
  assert.deepEqual(c.ngay(), { ok: true }); assert.ok(ls().includes('cap-nhat.ngay')); assert.equal(c.tt().dang, true); assert.equal(S.bao, 2);
  // Lịch nhận lời nhờ thì xoá cap-nhat.ngay ngay, rồi ghi là đang cài
  fs.rmSync(path.join(dir, 'cap-nhat.ngay')); const moi = { ban: '21p', so: 6, ghi: '' }; viet({ luc: Date.now(), kq: 'dang-cai', moi }); assert.equal(c.tt().dang, true); viet({ luc: Date.now() - 9e6, kq: 'dang-cai', moi }); assert.equal(c.tt().dang, undefined); viet({ luc: 1, kq: 'hong', loi: 'Bản 21p không chạy được', moi }); assert.equal(c.tt().moi, undefined); assert.equal(c.tt().loi, 'Bản 21p không chạy được'); viet({ luc: Date.now(), kq: 'dang-cai', moi: { ...moi, so: 5 } }); assert.equal(c.tt().dang, undefined);
});
test('tắt, bật tự cập nhật; đang gọi hay đang gửi thì xin lịch đợi; tệp hỏng thì coi như không có', () => {
  const { c, S, viet, ls } = dung({ j: { luc: 1, loi: 'Không tải được' } }); assert.equal(c.tt().loi, 'Không tải được'); c.tat(true); assert.equal(c.tt().tat, true); c.tat(false); assert.equal(c.tt().tat, false); assert.deepEqual(ls(), ['cap-nhat.json']);
  S.ban = true; c.xem(); assert.ok(ls().includes('cap-nhat.doi')); viet('{hỏng'); assert.equal(c.tt().co, false);
});
