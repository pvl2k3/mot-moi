// Biểu cảm của Zalo: đủ bộ mã, chỉ đổi khi mã đứng riêng, và không đụng tới chữ của nơi khác.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MA, NHANH, doiMa, doiMaKieu } from '../public/bieu.js';
import { CX } from '../lib/norm.mjs';
const Z = 'z1:0:70001', T = 't1:0:41';

test('mã đứng riêng thì thành hình, viết hoa cũng nhận, nhiều mã dính nhau vẫn nhận', () => {
  assert.equal(doiMa('ok :d', Z), 'ok 😁'); assert.equal(doiMa(':D', Z), '😁'); assert.equal(doiMa(':((', Z), '😢'); assert.equal(doiMa(':-((', Z), '😭'); assert.equal(doiMa('/-strong /-heart', Z), '👍 ❤️'); assert.equal(doiMa(':d:d:d', Z), '😁😁😁'); assert.equal(doiMa('dạ/-strong', Z), 'dạ👍'); assert.equal(doiMa('xong\n:)', Z), 'xong\n🙂'); assert.equal(doiMa('cười :v', Z), 'cười :v');
  assert.equal(Object.keys(MA).length >= 85, true); for (const [m, h] of Object.entries(MA)) assert.equal(doiMa(m, Z), h, m); for (const [m, h] of NHANH) assert.equal(MA[m], h); assert.equal(CX, MA, 'máy chủ và trang dùng chung một bảng');
});
test('giờ giấc, liên kết, đoạn mã, chữ lạ không bị đổi nhầm', () => {
  for (const s of ['họp 8:30 nhé', 'https://a.vn/x:d', 'gửi a:b', 'a/b/c', 'ghi chú: (xem dưới)', '/-khongco', 'x:|y']) assert.equal(doiMa(s, Z), s);
});
test('nơi khác Zalo chỉ đổi loại có gạch, chữ người ta gõ thì để nguyên', () => { assert.equal(doiMa('ok :d', T), 'ok :d'); assert.equal(doiMa(':)', ''), ':)'); assert.equal(doiMa('/-heart', T), '❤️'); });
test('đổi mã thì chỗ in đậm, nghiêng dời theo đúng chữ', () => {
  const r = doiMaKieu('/-strong Gấp nhé :d', [[9, 3, 'b'], [0, 8, 'i']], Z); assert.equal(r.text, '👍 Gấp nhé 😁'); assert.equal(r.text.slice(r.st[0][0], r.st[0][0] + r.st[0][1]), 'Gấp'); assert.equal(r.text.slice(r.st[1][0], r.st[1][0] + r.st[1][1]), '👍'); assert.deepEqual(doiMaKieu('không mã', [[0, 5, 'b']], Z), { text: 'không mã', st: [[0, 5, 'b']] });
});
