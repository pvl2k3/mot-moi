// Bảng gọi @ của Messenger: có gì, tìm bằng chữ nào, gõ tay đủ chữ thì tính là gọi, và không nhận nhầm chữ thường
import test from 'node:test';
import assert from 'node:assert/strict';
import { META_AI, mucGoi, timGoi, trongLink, tuGoi, vuongIm, xepGoi } from '../public/goims.js';
import { MUC } from '../public/tach.js';

const N = { id: 'f1:1:555', type: 1, ms: 1 }, D = { id: 'f1:0:901', type: 0, ms: 1 }, A = { ...D, id: `f1:0:${META_AI}` }, ten = (c, kin, k) => mucGoi(c, kin, k).map(v => v.name + (v.tat ? ' (tắt)' : ''));

test('bảng gọi: nhóm có đủ ba, một với một không có cả nhóm, cuộc mã hoá chỉ hiện Meta AI khi tìm đúng nó', () => {
  assert.deepEqual(ten(N, false, ''), ['Meta AI', 'mọi người', 'im lặng']); assert.deepEqual(ten(D, false, ''), ['Meta AI', 'im lặng']); assert.deepEqual(ten(A, false, ''), []);
  assert.deepEqual(ten(N, true, ''), ['mọi người', 'im lặng']); assert.deepEqual(ten(N, true, 'me'), ['Meta AI (tắt)']); assert.deepEqual(ten(D, true, ''), ['im lặng']);
  for (const [k, l] of [['all', ['mọi người']], ['every', ['mọi người']], ['moi ng', ['mọi người']], ['tat ca', ['mọi người']], ['sil', ['im lặng']], ['im', ['im lặng']], ['lang', ['im lặng']], ['ai', ['Meta AI']], ['meta ai', ['Meta AI']], ['nam', []]]) assert.deepEqual(ten(N, false, k), l, k);
});

test('xếp chung với người trong nhóm: gõ dở thì người đứng trước, gõ đủ chữ thì mục gọi đứng trước, mục tắt đứng cuối', () => {
  const x = (k, go, ng, kin = false) => xepGoi(mucGoi(N, kin, k), ng.map(name => ({ name })), go).map(v => v.name);
  assert.deepEqual(x('', '', ['Mẹ']), ['Meta AI', 'mọi người', 'im lặng', 'Mẹ']); assert.deepEqual(x('m', 'm', ['Mẹ']), ['Mẹ', 'Meta AI', 'mọi người']); assert.deepEqual(x('m', 'm', []), ['Meta AI', 'mọi người']); assert.deepEqual(x('al', 'al', ['Alan']), ['Alan', 'mọi người']); assert.deepEqual(x('ai', 'AI', ['Ái']), ['Meta AI', 'Ái']); assert.deepEqual(x('me', 'me', ['Mẹ'], true), ['Mẹ', 'Meta AI']); assert.deepEqual(x('me', 'me', [], true), ['Meta AI']);
  // gõ có dấu là đang tìm người, kể cả khi bộ gõ tách rời dấu
  assert.deepEqual(x('ai', 'Ái', ['Ái']), ['Ái', 'Meta AI']); assert.deepEqual(x('lang', 'Lăng', ['Lăng']), ['Lăng', 'im lặng']); assert.deepEqual(x('lang', 'lang', ['Lăng']), ['Lăng', 'im lặng']); assert.deepEqual(x('moi nguoi', 'mọi người'.normalize('NFD'), ['Mọi Người Vui']), ['mọi người', 'Mọi Người Vui']);
});

test('gõ tay đủ chữ thì vẫn gọi được, đúng chữ đã gõ, không gọi hai lần', () => {
  const g = (t, c = N, tag) => tuGoi(c, t, tag).map(x => `${x.uid}:${x.ten}`);
  assert.deepEqual(g('@All họp nhé'), ['-1:All']); assert.deepEqual(g('mai họp @everyone'), ['-1:everyone']); assert.deepEqual(g('@Mọi người ơi, @silent'), ['-1:Mọi người', '-2:silent']); assert.deepEqual(g('@meta ai: 1+1?'), [`${META_AI}:meta ai`]); assert.deepEqual(g('(@all) “@silent”\n@META AI.'), [`${META_AI}:META AI`, '-1:all', '-2:silent']); assert.deepEqual(g('@all @everyone @ALL'), ['-1:all']); assert.deepEqual(g('@all:họp 3h'), ['-1:all']);
  assert.deepEqual(g('@mọi người ơi', N, [{ uid: '-1', ten: 'mọi người' }]), []); assert.deepEqual(g('@all ơi', N, [{ uid: '-1', ten: 'mọi người' }]), ['-1:all'], 'thẻ cũ không còn trong chữ thì không tính'); assert.deepEqual(g('@all', D), []); assert.deepEqual(g('@Meta AI ơi', A), []);
  for (const t of ['a@all.vn', '@alligator', '@allô', '@all_x', 'all everyone', 'theo @everyone.vn nhé', '@all-hands', '@silent/a', '@all@b.vn', 'ê@all', 'https://www.tiktok.com/@all', 'https://www.tiktok.com/@all.tv', 'https://a.example/@silent', 'https://a.example/tim?q="@all"', 'www.a.example/(@everyone)', 'Meta AI']) assert.deepEqual(g(t), [], t);
  assert.deepEqual(g('https://www.tiktok.com/@all.tv xem đi @all'), ['-1:all']);
});

test('chỗ cần tô trong tin: đủ mọi cách viết hoa thường, không cắt đường dẫn, một với một không tô cả nhóm', () => {
  const x = (t, c = N) => timGoi(c, t).map(g => [t.slice(g.vt, g.vt + g.dai), g.loai]);
  assert.deepEqual(x('@Everyone mai nghỉ, @ALL nhớ nhé'), [['@Everyone', 'nhom'], ['@ALL', 'nhom']]); assert.deepEqual(x('nhờ @meta ai tính @Im lặng'), [['@meta ai', 'ai'], ['@Im lặng', 'im']]); assert.deepEqual(x('@all ơi @silent', D), [['@silent', 'im']]); assert.deepEqual(x('xem https://www.tiktok.com/@all nhé'), []); assert.deepEqual(x('không có gì'), []);
  assert.ok(trongLink('xem https://a.example/@Nam', 22)); assert.ok(!trongLink('xem https://a.example/ @Nam', 23)); assert.ok(!trongLink('gọi @Nam', 4));
});

test('gửi im lặng: tệp và chữ quá dài thì nói rõ là chưa được', () => {
  const im = [{ uid: '-2', ten: 'im lặng' }]; assert.equal(vuongIm('@im lặng ngủ đi', im, 0), ''); assert.match(vuongIm('@im lặng ảnh nè', im, 1), /Ảnh và tệp chưa gửi im lặng được/); assert.match(vuongIm(`@im lặng ${'a'.repeat(MUC.f[0])}`, im, 0), /dài tối đa 19\.000 chữ/);
  assert.equal(vuongIm('ảnh nè', im, 1), '', 'đã xoá chữ @im lặng ra khỏi câu'); assert.equal(vuongIm('@mọi người ảnh nè', [{ uid: '-1', ten: 'mọi người' }], 2), ''); assert.equal(vuongIm('ảnh', undefined, 1), '');
});
