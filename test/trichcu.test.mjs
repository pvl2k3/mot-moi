// Gập phần thư cũ ở cuối thư trả lời.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tachCu } from '../public/trichcu.js';

test('thư trả lời của Gmail, Outlook, app: tách đúng phần mới viết', () => {
  assert.deepEqual(tachCu('Ok anh.\n\nVào Th 5, 24 thg 12, 2026 vào lúc 08:00 Lan <lan@ncc.vn> đã viết:\n\n> Gửi anh báo giá\n> Lan'), ['Ok anh.', 'Vào Th 5, 24 thg 12, 2026 vào lúc 08:00 Lan <lan@ncc.vn> đã viết:\n\n> Gửi anh báo giá\n> Lan']);
  assert.equal(tachCu('Thanks\n\nOn Thu, Dec 24, 2026 at 8:00 AM Lan Mua Hang\n<lan@ncc.vn> wrote:\n\n> hi')[0], 'Thanks');
  assert.equal(tachCu('Đã nhận.\n\n________________________________\nFrom: Lan <lan@ncc.vn>\nSent: Thursday, December 24, 2026 8:00 AM\nTo: Hung\nSubject: Bao gia\n\nNội dung cũ')[0], 'Đã nhận.');
  assert.equal(tachCu('Đã nhận.\n\nTừ: Lan <lan@ncc.vn>\nĐã gửi: Thứ Năm\nTới: Hùng\n\nNội dung cũ')[0], 'Đã nhận.'); assert.equal(tachCu('Đồng ý\n\n-----Original Message-----\nFrom: a\n\nb')[0], 'Đồng ý'); assert.equal(tachCu('Trên\n> cũ 1\n> cũ 2\n')[0], 'Trên');
});
test('không có thư cũ, thư chuyển tiếp hay thư chỉ có phần trích thì để nguyên', () => {
  for (const t of ['Chào anh, giá > 100 triệu thì báo em.', 'Từ: kho Bình Dương chở lên nhé', 'Câu hỏi của anh:\n> bao nhiêu mét?\nTrả lời: 200 mét.', '> chỉ có trích', 'Vào thứ 5 họp nhé:\nmang theo hồ sơ', '']) assert.deepEqual(tachCu(t), [t, '']);
  const f = 'Xem giúp em\n\n---------- Forwarded message ---------\nFrom: Lan <lan@ncc.vn>\nDate: Thu\n\nnội dung'; assert.deepEqual(tachCu(f), [f, '']); const o = 'FYI\n\nFrom: Lan\nSent: Thu\n\nnội dung'; assert.deepEqual(tachCu(o, 'FW: Bao gia'), [o, '']);
});
test('thư rất dài không làm đứng máy', () => { const t = `${'Dòng chữ bình thường khá dài để thử tốc độ\n'.repeat(20000)}\n${'> '.repeat(20000)}x\ncuối`; const a = Date.now(); tachCu(t); assert.ok(Date.now() - a < 500, `${Date.now() - a} ms`); });
