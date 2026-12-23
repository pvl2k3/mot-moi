import { test } from 'node:test';
import assert from 'node:assert/strict';
import { batGo, cat, dat, dongCua, du, khacNhau, sua, theo, xoaKieu } from '../public/kieu.js';
import { catKieu, dinhDang, docTin, locKieu } from '../lib/norm.mjs';

test('bật, tắt kiểu trên đoạn chọn; màu và cỡ thì thay cái cũ', () => {
  const t = 'Gấp hôm nay'; let s = dat([], t, 0, 3, 'b'); assert.deepEqual(s, [[0, 3, 'b']]); assert.ok(du(s, 0, 3, 'b')); assert.ok(!du(s, 0, 4, 'b')); s = dat(s, t, 2, 7, 'b'); assert.deepEqual(s, [[0, 7, 'b']]); assert.deepEqual(dat(s, t, 2, 4, 'b'), [[0, 2, 'b'], [4, 3, 'b']]);
  s = dat([], t, 0, 7, 'c_db342e'); s = dat(s, t, 3, 11, 'c_15a85f'); assert.deepEqual(s, [[0, 3, 'c_db342e'], [3, 8, 'c_15a85f']]); assert.deepEqual(dat(s, t, 0, 11, 'c_'), []); assert.deepEqual(dat(s, t, 5, 5, 'b'), s); assert.deepEqual(dat([[0, 4, 'f_18']], t, 0, 4, 'f_13'), [[0, 4, 'f_13']]);
});
test('gạch đầu dòng theo cả dòng, bấm lần nữa thì bỏ, đánh số thay cho gạch', () => {
  const t = 'Việc:\nmua dây\ngọi thợ\nxong'; let s = dat([], t, 8, 16, 'lst_1'); assert.deepEqual(s, [[6, 7, 'lst_1'], [14, 7, 'lst_1']]); s = dat(s, t, 6, 6, 'lst_2'); assert.deepEqual(s, [[6, 7, 'lst_2'], [14, 7, 'lst_1']]); assert.deepEqual(dat(s, t, 14, 15, 'lst_1'), [[6, 7, 'lst_2']]); assert.deepEqual(xoaKieu([...s, [0, 9, 'b']], t, 7, 8), [[0, 7, 'b'], [8, 1, 'b'], [14, 7, 'lst_1']].sort((a, b) => a[0] - b[0]));
  assert.deepEqual(dongCua('a\n\nb'), [[0, 1], [2, 2], [3, 4]]);
});
test('gõ thêm, xoá, dán: kiểu dời theo chữ', () => {
  const G = (cu, moi, st, go, vt) => sua(st, cu, moi, vt, go);
  assert.deepEqual(G('abc def', 'xx abc def', [[4, 3, 'b']]), [[7, 3, 'b']]); assert.deepEqual(G('abc def', 'abc dXef', [[4, 3, 'b']], [], 6), [[4, 4, 'b']]); assert.deepEqual(G('abc def', 'abc def!', [[4, 3, 'b']]), [[4, 3, 'b']], 'gõ ngay sau đoạn đậm thì không đậm theo');
  assert.deepEqual(G('abc def', 'abc ', [[4, 3, 'b']]), []); assert.deepEqual(G('abc def ghi', 'abc ghi', [[2, 7, 'b']]), [[2, 3, 'b']]); assert.deepEqual(G('abc', 'abcd', [], ['b', 'c_db342e']), [[3, 1, 'b'], [3, 1, 'c_db342e']]); assert.deepEqual(G('abcd', 'abcde', [[3, 1, 'b']], ['b']), [[3, 2, 'b']]);
  assert.deepEqual(khacNhau('aa', 'aaa', 1), [0, 0, 1], 'gõ thêm ở đầu dù chữ giống nhau'); assert.deepEqual(khacNhau('aa', 'aaa', 3), [2, 2, 3]);
  // Bộ gõ tiếng Việt thay chữ vừa gõ: "gap" thành "gấp", cả từ đang đậm thì vẫn đậm
  assert.deepEqual(G('gap', 'gấp', [[0, 3, 'b']], [], 3), [[0, 3, 'b']]); assert.deepEqual(G('x gap', 'x gấp', [[2, 3, 'b']], [], 5), [[2, 3, 'b']]); assert.deepEqual(G('x a', 'x á', [[2, 1, 'b']], [], 3), [[2, 1, 'b']]);
});
test('xuống dòng trong danh sách thì dòng mới cũng có gạch; xoá dòng thì mất gạch', () => {
  const L = [[0, 3, 'lst_1']]; assert.deepEqual(sua(L, 'mua', 'mua\n', 4), [[0, 3, 'lst_1'], [4, 0, 'lst_1']]); assert.deepEqual(sua([[0, 3, 'lst_1'], [4, 0, 'lst_1']], 'mua\n', 'mua\nx', 5), [[0, 3, 'lst_1'], [4, 1, 'lst_1']]);
  assert.deepEqual(sua([[0, 3, 'lst_1'], [4, 2, 'lst_1']], 'mua\nxy', 'mua', 3), [[0, 3, 'lst_1']]); assert.deepEqual(sua([[4, 2, 'lst_1']], 'mua\nxy', 'a mua\nxy', 2), [[6, 2, 'lst_1']]); assert.deepEqual(sua(L, 'mua', 'hai mua', 4), [[0, 7, 'lst_1']]); assert.deepEqual(sua([[4, 2, 'lst_2']], 'mua\nxy', 'muaxy', 3), []);
  assert.deepEqual(cat([[2, 3, 'b'], [6, 0, 'lst_1'], [8, 4, 'u']], 2, 8), [[0, 3, 'b'], [6, 2, 'u']]);
});
test('máy chủ: ghép kiểu đã chọn với dấu gõ, dời đúng chỗ; đọc lại tin của Zalo', () => {
  assert.deepEqual(dinhDang('a **đậm** đỏ', [[10, 2, 'c_db342e'], [4, 3, 'i']]), { text: 'a đậm đỏ', st: [[6, 2, 'c_db342e'], [2, 3, 'i'], [2, 3, 'b']] }); assert.deepEqual(dinhDang('**__x yz__**', [[0, 12, 'u']]), { text: 'x yz', st: [[0, 4, 'u'], [0, 4, 'b'], [0, 4, 'i']] }); assert.deepEqual(dinhDang('thường'), { text: 'thường', st: [] });
  assert.deepEqual(locKieu([[0, 99, 'b'], [1, 1, 'x'], [-1, 2, 'b'], ['1', 2, 'lst_1'], [9, 1, 'b'], null], 5), [[0, 5, 'b'], [1, 2, 'lst_1']]); assert.deepEqual(catKieu([[0, 5, 'b'], [6, 4, 'i']], 3, 5), [[0, 2, 'b'], [3, 2, 'i']]);
  const c = { title: 'mua\nbán', params: JSON.stringify({ styles: [{ start: 0, len: 3, st: 'lst_1,b' }, { start: 4, len: 3, st: 'f_18,ind_10,la' }], ver: 0 }) }, d = docTin(c, 'webchat'); assert.deepEqual(d.x.st, [[0, 3, 'lst_1'], [0, 3, 'b'], [4, 3, 'f_18'], [4, 3, 'ind_10']]); assert.deepEqual(dinhDang('2 ** 3 = 8, C++').st, []);
});
test('gõ tiếng Việt: bộ gõ xoá rồi viết lại ở cuối đoạn đậm thì vẫn đậm, gõ tiếp thì thôi', () => {
  const B = { go: [], noi: null }; let c = 'x gap', st = [[2, 3, 'b']]; const g = (m, v = m.length) => { st = theo(B, st, c, m, v); c = m; }; g('x ga'); g('x g'); g('x gấ'); g('x gấp'); assert.deepEqual(st, [[2, 3, 'b']]); g('x gấp '); g('x gấp n'); assert.deepEqual(st, [[2, 3, 'b']]);
  B.go = batGo(batGo([], 'b'), 'c_db342e'); g('x gấp na'); g('x gấp n'); g('x gấp nà'); assert.deepEqual(st, [[2, 3, 'b'], [7, 1, 'b'], [7, 1, 'c_db342e']]); assert.deepEqual(batGo(B.go, 'c_15a85f'), ['b', 'c_15a85f']); assert.deepEqual(batGo(B.go, 'c_'), ['b']); assert.deepEqual(batGo(B.go, 'b'), ['c_db342e']);
});
