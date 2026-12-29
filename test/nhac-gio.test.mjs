// Việc và nhắc hẹn: hiểu giờ viết trong câu, giờ trong tin của người khác, hoãn, lặp lại, hoàn tác. Phần màn hình chạy Chromium thật, máy không có playwright thì bỏ qua phần đó.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { Kho } from '../lib/kho.mjs';
import { So } from '../lib/so.mjs';
import { NhanTin } from '../lib/nhantin.mjs';
import { dung } from '../server.mjs';

process.env.TZ = 'Asia/Ho_Chi_Minh'; const { docGio, docViec, gioMoi, theoGio } = await import('../public/gio.js');
const H = 36e5, N = 864e5, vn = s => Date.parse(`${s}+07:00`), chu = t => (t ? new Date(t + 7 * H).toISOString().slice(0, 16) : ''), ngu = ms => new Promise(r => setTimeout(r, ms));
const doi = async (f, ms = 8000) => { const t = Date.now(); for (;;) { const r = await f(); if (r) return r; if (Date.now() - t > ms) throw new Error(`đợi quá lâu: ${f}`); await ngu(30); } };

/* ---------- 9: đọc giờ trong câu ---------- */
const LUC = vn('2026-12-26T10:00'); // thứ Bảy
test('ô Thêm việc: câu có chữ lặp lại thì đúng giờ, đúng kiểu lặp, tên việc sạch', () => {
  for (const [cau, at, lap, ten] of [
    ['mỗi ngày 8h uống thuốc', '2026-12-27T08:00', 'ngay', 'Uống thuốc'], ['hằng ngày 8h uống thuốc', '2026-12-27T08:00', 'ngay', 'Uống thuốc'], ['hàng ngày 8h uống thuốc', '2026-12-27T08:00', 'ngay', 'Uống thuốc'], ['HẰNG NGÀY 8H uống thuốc', '2026-12-27T08:00', 'ngay', 'Uống thuốc'],
    ['21h mỗi ngày uống thuốc', '2026-12-26T21:00', 'ngay', 'Uống thuốc'], ['uống thuốc 21h mỗi ngày', '2026-12-26T21:00', 'ngay', 'Uống thuốc'], ['mỗi ngày uống thuốc vào lúc 8h', '2026-12-27T08:00', 'ngay', 'Uống thuốc'], ['từ mai mỗi ngày 8h uống thuốc', '2026-12-27T08:00', 'ngay', 'Uống thuốc'],
    ['mỗi sáng 7h tưới cây', '2026-12-27T07:00', 'ngay', 'Tưới cây'], ['tối nào cũng 21h uống thuốc', '2026-12-26T21:00', 'ngay', 'Uống thuốc'], ['moi ngay 8h uong thuoc', '2026-12-27T08:00', 'ngay', 'Uong thuoc'], ['kiểm tra hàng ngày 8h', '2026-12-27T08:00', 'ngay', 'Kiểm tra'],
    ['thứ 2 hằng tuần 8h họp giao ban', '2026-12-28T08:00', 'tuan', 'Họp giao ban'], ['mỗi thứ hai 8h30 họp', '2026-12-28T08:30', 'tuan', 'Họp'], ['8h sáng thứ 7 hằng tuần họp', '2027-01-02T08:00', 'tuan', 'Họp'],
    ['mùng 5 hằng tháng 9h đóng tiền nhà', '2027-01-05T09:00', 'thang', 'Đóng tiền nhà'], ['hằng tháng ngày 5 9h đóng tiền nhà', '2027-01-05T09:00', 'thang', 'Đóng tiền nhà'], ['ngày 26 hằng tháng 8h chốt công', '2027-01-26T08:00', 'thang', 'Chốt công'], ['mỗi ngày 5 người tới lúc 8h', '2026-12-27T08:00', 'ngay', '5 người tới'],
  ]) { const v = docViec(cau, LUC); assert.deepEqual([chu(v.at), v.lap, v.chu], [at, lap, ten], cau); }
});
test('chữ đệm đứng giữa kiểu lặp và giờ ("mỗi ngày trước 17h") thì tên việc vẫn nguyên chữ', () => {
  for (const [cau, ten] of [['mỗi ngày trước 17h gửi báo cáo', 'Gửi báo cáo'], ['hằng ngày đúng 8h điểm danh', 'Điểm danh'], ['mỗi ngày vào khoảng 8h uống thuốc', 'Uống thuốc'], ['hằng ngày từ 8h đến 9h họp', 'Đến 9h họp'], ['gửi báo cáo mỗi ngày trước 17h', 'Gửi báo cáo']]) { const v = docViec(cau, LUC); assert.deepEqual([v.lap, v.chu], ['ngay', ten], cau); }
});
test('mấy kiểu nói lặp lại hay gặp khác: "mỗi buổi sáng", "giao ban hàng ngày", "hằng tháng trước 9h"', () => {
  for (const [cau, at, lap, ten] of [['mỗi buổi sáng 7h tưới cây', '2026-12-27T07:00', 'ngay', 'Tưới cây'], ['uống thuốc mỗi buổi tối 9h', '2026-12-26T21:00', 'ngay', 'Uống thuốc'], ['buổi sáng nào cũng 7h chạy bộ', '2026-12-27T07:00', 'ngay', 'Chạy bộ'], ['họp giao ban hàng ngày 8h', '2026-12-27T08:00', 'ngay', 'Họp giao ban'], ['trực ban hàng đêm 22h', '2026-12-26T22:00', 'ngay', 'Trực ban'], ['mùng 5 hằng tháng trước 9h đóng tiền nhà', '2027-01-05T09:00', 'thang', 'Đóng tiền nhà'], ['mỗi tuần trước 17h thứ 6 gửi báo cáo', '2027-01-01T17:00', 'tuan', 'Gửi báo cáo'],
    ['ban hang ngay 28 8h', '2026-12-28T08:00', '', 'Ban hang'], ['hàng tuần trước 5 cuộn 8h mai', '2026-12-27T08:00', '', 'Hàng tuần trước 5 cuộn'], ['mỗi buổi họp 2 người 8h mai', '2026-12-27T08:00', '', 'Mỗi buổi họp 2 người']]) { const v = docViec(cau, LUC); assert.deepEqual([chu(v.at), v.lap, v.chu], [at, lap, ten], cau); }
});
test('số đứng sau chữ ngày: có khi là ngày, có khi là giờ, có khi là số lần', () => {
  const g = s => chu(docGio(s, LUC)?.at); for (const [cau, at] of [
    ['ngày 28 8h họp', '2026-12-28T08:00'], ['Ngày 28 8h họp giao ban', '2026-12-28T08:00'], ['ngày 28 14h nghiệm thu', '2026-12-28T14:00'], ['ngày 28 14:00 họp', '2026-12-28T14:00'], ['ngày 28 lúc 8h họp', '2026-12-28T08:00'], ['28/12 8h họp', '2026-12-28T08:00'], ['ngày 28 công ty họp 8h', '2026-12-28T08:00'], ['ngày 28 ca đêm 22h', '2026-12-28T22:00'],
    ['ngày 5 tháng 3 8h họp', '2027-03-05T08:00'], ['ngày 28 tháng sau 8h', '2027-01-28T08:00'], ['mùng 5 8h họp', '2027-01-05T08:00'], ['ngày 31 8h họp', '2026-12-31T08:00'], ['ngày 5 tháng 3 năm 2027 8h', '2027-03-05T08:00'],
    ['ngày 18h đón con', '2026-12-26T18:00'], ['ngày 8h họp', '2026-12-27T08:00'], ['ngày 8 giờ họp', '2026-12-27T08:00'], ['ngày 8:30 họp', '2026-12-27T08:30'], ['ngày 8 gọi lại', '2027-01-08T08:00'], ['ngày 5: họp', '2027-01-05T08:00'],
    ['uống thuốc ngày 2 lần', ''], ['uống thuốc ngày 2-3 lần', ''], ['ngày 3 viên', ''], ['uong thuoc ngay 2 lan', ''], ['uống thuốc mỗi ngày 2 lần', ''], ['ngày 10.000 viên gạch', ''], ['mùng 5 tết 8h chúc ông bà', ''], ['ngày 30 tháng 2 8h họp', ''], ['mừng 5 năm 8h mai', '2026-12-27T08:00'],
  ]) assert.equal(g(cau), at, cau);
  assert.equal(chu(docGio('ngày 31 8h họp', vn('2027-02-10T08:00')).at), '2027-03-31T08:00', 'tháng Hai không có ngày 31');
});
test('"ngày 2 lần 8h": 2 là số lần, 8h là giờ; "ngày 28 lần 2" thì 28 vẫn là ngày', () => {
  for (const [cau, at, ten] of [['uống thuốc ngày 2 lần 8h', '2026-12-27T08:00', 'Uống thuốc ngày 2 lần'], ['uống thuốc ngày 3 lần 21:00', '2026-12-26T21:00', 'Uống thuốc ngày 3 lần'], ['uong thuoc ngay 2 lan 8h', '2026-12-27T08:00', 'Uong thuoc ngay 2 lan'], ['ngày 28 lần 2 nghiệm thu 8h', '2026-12-28T08:00', 'Lần 2 nghiệm thu 8h'], ['ngay 28 lan 2 nghiem thu 8h', '2026-12-28T08:00', 'Lan 2 nghiem thu 8h']]) { const v = docViec(cau, LUC); assert.deepEqual([chu(v.at), v.chu], [at, ten], cau); }
});
test('"hằng ngày 8h trừ chủ nhật" thì bắt đầu từ lượt gần nhất, không đợi tới chủ nhật', () => {
  const v = docViec('hằng ngày 8h trừ chủ nhật điểm danh', vn('2026-12-28T10:00')); assert.deepEqual([chu(v.at), v.lap, v.chu], ['2026-12-29T08:00', 'ngay', 'Trừ chủ nhật điểm danh']); assert.equal(chu(docGio('chủ nhật 8h họp', LUC).at), '2026-12-27T08:00');
});
test('giao hàng ngày 28, chị Hằng, hàng mới tới: không phải lặp lại', () => {
  for (const [cau, at] of [['giao hàng ngày 28 8h', '2026-12-28T08:00'], ['giao hàng ngày mai 8h', '2026-12-27T08:00'], ['giao hàng ngày 8h', '2026-12-27T08:00'], ['giao hang ngay 28 8h', '2026-12-28T08:00'], ['gọi chị Hằng ngày mai 8h', '2026-12-27T08:00'], ['gọi Hằng ngày 28 8h', '2026-12-28T08:00'], ['hàng mới tới 8h kiểm', '2026-12-27T08:00'], ['mời tối mai 8h', '2026-12-27T20:00'], ['hàng tháng 3 về 8h', '2026-12-27T08:00'], ['mỗi tuần 2 lần 8h', '2026-12-27T08:00']]) { const v = docViec(cau, LUC); assert.deepEqual([chu(v.at), v.lap], [at, ''], cau); }
});
test('chữ bỏ dấu thì giống buổi trong ngày: 9h tới kho vẫn là 9 giờ sáng', () => {
  for (const [cau, at] of [['mai 9h tới công trường', '2026-12-27T09:00'], ['mai 9h tôi qua kho', '2026-12-27T09:00'], ['mai 9h đem hồ sơ qua', '2026-12-27T09:00'], ['mai 9h lắp đèn chiếu sáng', '2026-12-27T09:00'], ['giao ngay 5 cuộn 9h mai', '2026-12-27T09:00'], ['hẹn tới tối mai 9h', '2026-12-27T21:00'], ['9h tối mai họp', '2026-12-27T21:00'], ['3h chiều mai', '2026-12-27T15:00'], ['Đợt 2: thanh toán mai', '2026-12-27T08:00']]) assert.equal(chu(docGio(cau, LUC)?.at), at, cau);
});
test('chữ khác dấu không phải ngày hẹn: "thu 5 triệu" không phải thứ Năm, "chiếu sáng mái tôn" không phải sáng mai', () => {
  for (const [cau, at] of [['mai thu 5 triệu của An', '2026-12-27T08:00'], ['8h mai thu 2 tr tiền cọc', '2026-12-27T08:00'], ['tuân thủ 2 điều', ''], ['lắp đèn chiếu sáng mái tôn', ''], ['lắp đèn chiếu sáng mái tôn 9h mai', '2026-12-27T09:00'], ['thu 2 8h họp với An', '2026-12-28T08:00'], ['Thứ hai 8h họp', '2026-12-28T08:00'], ['sang mai 8h họp với An', '2026-12-27T08:00'], ['thứ 5 thu 3 triệu', '2026-12-31T08:00']]) assert.equal(chu(docGio(cau, LUC)?.at), at, cau);
});
test('sau 30 phút, 1 tiếng 30 phút nữa; còn "sau 8h" là 8 giờ và "thứ sáu 30 phút" là thứ Sáu', () => {
  for (const [cau, at, ten] of [['sau 30 phút gọi lại', '2026-12-26T10:30', 'Gọi lại'], ['sau 2 tiếng gọi lại', '2026-12-26T12:00', 'Gọi lại'], ['1 tiếng 30 phút nữa gọi lại', '2026-12-26T11:30', 'Gọi lại'], ['30 phút nữa gọi lại', '2026-12-26T10:30', 'Gọi lại'], ['họp thứ sáu 30 phút', '2027-01-01T08:00', 'Họp 30 phút']]) { const v = docViec(cau, LUC); assert.deepEqual([chu(v.at), v.chu], [at, ten], cau); } assert.equal(chu(docGio('sau 8h gọi lại', LUC).at), '2026-12-27T08:00');
});
test('hiểu ra giờ nào thì giờ đó phải ở phía trước', () => { for (let i = 0; i < 400; i++) { const luc = vn('2026-01-01T00:00') + i * (N * .91); for (const s of ['mỗi ngày 8h', 'thứ 2 hằng tuần 8h', 'ngày 31 hằng tháng 8h', 'mùng 1 hằng tháng', 'ngày 28 8h', 'ngày 5 tháng 3 8h', 'mỗi tối', 'sau 30 phút']) { const g = docGio(s, luc); assert.ok(!g || g.at > luc, `${s} lúc ${chu(luc)}`); if (/31/.test(s)) assert.equal(new Date(g.at + 7 * H).getUTCDate(), 31); } } });

/* ---------- 10: sửa tên việc ---------- */
test('sửa tên việc chỉ đổi giờ khi người dùng gõ thêm giờ mới, và tính từ lúc gõ', () => {
  const luc = vn('2026-12-26T00:30'), g = (a, b) => chu(gioMoi(a, b, luc)?.at); for (const [a, b] of [['Mai 9h họp', 'Mai 9h họp x'], ['Mai 9h họp', 'Mai 9h họp ở kho'], ['Mai 9h họp', '9h họp'], ['Mai 9h họp', 'Mai họp'], ['Mai 15h30 họp', 'Mai 15h họp'], ['Mai 9h họp', 'Mai lúc 9h họp'], ['Mai 9h họp', 'm'], ['Mai 9h họp', 'Mai 9h họp chiếu sáng']]) assert.equal(g(a, b), '', `${a} → ${b}`);
  assert.equal(g('Mai 9h họp', 'Mai 10h họp'), '2026-12-27T10:00'); assert.equal(g('Mai 9h họp', 'chiều mai gọi lại'), '2026-12-27T14:00'); assert.equal(g('mai 9', 'mai 9h'), '2026-12-27T09:00'); assert.equal(g('9h họp ma', '9h họp mai'), '2026-12-27T09:00'); assert.equal(g('9h họp tố', '9h họp tối'), '2026-12-26T21:00');
});

test('bộ gõ đi qua chữ dở dang ("toi" rồi mới thành "tới") thì giờ lấy từ tin vẫn đứng yên', () => {
  const luc = vn('2026-12-26T00:30'), dat = vn('2026-12-26T09:00'), go = (dau, ...them) => { const f = theoGio(dau, dat); let at = dat; for (const x of them) at = f(x, luc) || at; return chu(at); }, noi = (dau, ...x) => go(dau, ...x.map(y => `${dau} ${y}`));
  for (const x of [['t', 'to', 'toi', 'tơi', 'tới', 'tới kho'], ['d', 'de', 'dem', 'đem', 'đem hồ sơ'], ['đèn chieu', 'đèn chiếu']]) assert.equal(noi('Mai 9h họp', ...x), '2026-12-26T09:00', x.at(-1)); for (const x of [['mai', 'mái', 'mái tôn'], ['10h', '10 h', '10 hộp'], ['20/1', '20/12', '20/120']]) assert.equal(noi('Gọi An', ...x), '2026-12-26T09:00', x.at(-1));
  assert.equal(noi('Mai 9h họp', 'to', 'toi', 'tôi', 'tối'), '2026-12-27T21:00', 'gõ "tối" thật thì đổi'); assert.equal(noi('Gọi An', 'mai', 'mai 9h', 'mai 9h tai', 'mai 9h tại kho'), '2026-12-27T09:00');
  assert.equal(go('Mai 9h họp', '', 'm', 'mai', 'mai 9', 'mai 9h', 'mai 9h gọi', 'mai 9h gọi toi', 'mai 9h gọi tới'), '2026-12-27T09:00', 'gõ lại cả câu thì tính từ lúc gõ'); assert.equal(go('Mai 9h họp', 'Mai h họp', 'Mai  họp'), '2026-12-26T09:00', 'xoá bớt thì đứng yên');
});

/* ---------- 11, 30, 31, 73: sổ việc trên máy chủ, đồng hồ giả ---------- */
const moSo = t => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-nhac-')), kho = new Kho(d), bao = [], so = new So({ kho, bao: (k, x) => bao.push([k, x]) }); t.after(() => { kho.close(); fs.rmSync(d, { recursive: true, force: true }); }); const gio = s => t.mock.timers.setTime(vn(s)), reo = () => { bao.length = 0; so.nhip(); return bao.filter(b => b[0] === 'nhacviec').flatMap(b => b[1].ds.map(v => [v.id, chu(v.at)])); }; return { kho, so, gio, reo, dong: id => ({ ...kho.q('SELECT * FROM nv WHERE id=?').get(id) }) }; };
const dongHo = (t, s) => t.mock.timers.enable({ apis: ['Date'], now: vn(s) });
test('hoãn rồi Xong: lần tới vẫn theo giờ gốc, hoãn mấy lần cũng vậy', t => {
  dongHo(t, '2026-12-26T09:00'); const { so, gio, reo, dong } = moSo(t), ke = id => chu(so.xong(id).ke);
  const tuan = so.them({ chu: 'Họp tuần', at: vn('2026-12-26T09:21'), lap: 'tuan' }).id; gio('2026-12-26T09:22'); assert.equal(reo().length, 1); so.hoan(tuan, vn('2026-12-27T08:00')); gio('2026-12-27T08:01'); assert.deepEqual(reo(), [[tuan, '2026-12-27T08:00']]); assert.equal(ke(tuan), '2027-01-02T09:21');
  const ngay = so.them({ chu: 'Tưới cây', at: vn('2026-12-27T17:00'), lap: 'ngay' }).id; gio('2026-12-27T17:01'); reo(); so.hoan(ngay, vn('2026-12-27T18:00')); assert.equal(chu(so.viec().find(v => v.id === ngay).goc), '2026-12-27T17:00'); gio('2026-12-27T18:01'); reo(); so.hoan(ngay, vn('2026-12-27T18:11')); gio('2026-12-27T18:20'); reo(); assert.equal(ke(ngay), '2026-12-28T17:00'); assert.equal(so.viec().find(v => v.id === ngay).goc, undefined);
  so.xoa(ngay); gio('2027-01-31T08:00'); const thang = so.them({ chu: 'Chốt sổ', at: vn('2027-01-31T09:00'), lap: 'thang' }).id; gio('2027-01-31T09:01'); reo(); so.hoan(thang, vn('2027-02-01T09:00')); gio('2027-02-01T09:05'); reo(); assert.equal(ke(thang), '2027-02-28T09:00', 'không mất tháng Hai'); gio('2027-02-28T10:00'); reo(); assert.equal(ke(thang), '2027-03-31T09:00'); assert.equal(dong(thang).ng, 31);
});
test('việc 9:00 hoãn sang 8:00 sáng hôm sau, làm xong thì tính luôn cho hôm đó; việc buổi tối thì tối vẫn nhắc', t => {
  dongHo(t, '2026-12-28T08:00'); const { so, gio, reo } = moSo(t), sang = so.them({ chu: 'Điểm danh', at: vn('2026-12-28T09:00'), lap: 'ngay' }).id, toi = so.them({ chu: 'Uống thuốc', at: vn('2026-12-28T21:00'), lap: 'ngay' }).id; gio('2026-12-28T21:01'); reo(); for (const id of [sang, toi]) so.hoan(id, vn('2026-12-29T08:00')); gio('2026-12-29T08:05'); assert.equal(reo().length, 2);
  assert.equal(chu(so.xong(sang).ke), '2026-12-30T09:00'); assert.equal(chu(so.xong(toi).ke), '2026-12-29T21:00');
  const som = so.them({ chu: 'Gọi kho', at: vn('2026-12-29T09:00'), lap: 'ngay' }).id; gio('2026-12-29T09:01'); reo(); so.hoan(som, vn('2026-12-30T08:00')); gio('2026-12-29T20:00'); assert.equal(chu(so.xong(som).ke), '2026-12-30T09:00', 'làm xong ngay tối đó thì sáng mai vẫn nhắc');
});
test('tự sửa giờ thì bỏ giờ gốc; chỉ sửa tên thì giữ', t => {
  dongHo(t, '2026-12-28T08:00'); const { kho, so, gio, reo } = moSo(t), id = so.them({ chu: 'Điểm danh', at: vn('2026-12-28T09:00'), lap: 'ngay' }).id; gio('2026-12-28T09:01'); reo(); so.hoan(id, vn('2026-12-28T10:00') + 23_456); /* nút trên thông báo của điện thoại hẹn lẻ tới giây */
  so.sua(id, { chu: 'Điểm danh tổ 2', at: vn('2026-12-28T10:00'), lap: 'ngay' }); assert.equal(chu(so.viec()[0].goc), '2026-12-28T09:00'); gio('2026-12-28T10:05'); assert.equal(reo().length, 1); so.sua(id, { chu: 'Điểm danh', at: vn('2026-12-28T10:00'), lap: 'ngay' }); assert.equal(reo().length, 0, 'sửa tên việc đã reo thì không reo lại');
  so.hoan(id, vn('2026-12-28T11:00')); so.sua(id, { at: vn('2026-12-28T15:00') }); assert.equal(so.viec()[0].goc, undefined); gio('2026-12-28T15:01'); reo(); assert.equal(chu(so.xong(id).ke), '2026-12-29T15:00'); so.xoa(id); assert.deepEqual(kho.get('nv.goc', {}), {});
});
test('Hoàn tác Xong và Xoá: về đúng như trước kể cả giờ đã qua, không reo lại', t => {
  dongHo(t, '2026-12-28T08:00'); const { kho, so, gio, reo, dong } = moSo(t), a = so.them({ chu: 'Điểm danh', at: vn('2026-12-28T09:00'), lap: 'ngay', ghi: 'tổ 2' }).id, b = so.them({ chu: 'Gọi An', at: vn('2026-12-28T09:30') }).id; gio('2026-12-28T09:31'); assert.equal(reo().length, 2); kho.q('UPDATE nv SET tele=at').run(); gio('2026-12-28T11:30');
  for (const [ten, lam] of [['Xong', id => so.xong(id)], ['Xoá', id => so.xoa(id)]]) for (const id of ten === 'Xong' ? [a] : [a, b]) { const cu = dong(id), r = lam(id); assert.notDeepEqual(dong(id), cu); so.lai(JSON.parse(JSON.stringify(r.v))); assert.deepEqual(dong(id), cu, `${ten} ${cu.chu}`); so.lai(r.v); assert.equal(so.viec().length, 2, 'bấm hai lần cũng chỉ một việc'); assert.deepEqual(reo(), []); }
  so.hoan(a, vn('2026-12-28T12:00')); gio('2026-12-28T12:10'); reo(); so.lai(so.xong(a).v); assert.equal(chu(so.viec().find(v => v.id === a).goc), '2026-12-28T09:00', 'đang hoãn thì giờ gốc cũng về'); assert.equal(chu(so.xong(a).ke), '2026-12-29T09:00');
  so.xong(b); const x = so.xoa(b).v, c = so.them({ chu: 'Việc khác' }); assert.equal(c.id, b, 'kho dùng lại mã cũ'); const l = so.lai(x); assert.notEqual(l.id, b); assert.equal(l.st, 'xong'); assert.equal(dong(b).chu, 'Việc khác'); for (const v of [undefined, {}, { id: 1 }, { id: 1, ts: 1, chu: '' }]) assert.throws(() => so.lai(v));
});
test('Xong ở máy này rồi, lát sau bấm Xong trên thông báo cũ của điện thoại: không mất thêm lượt nào', async t => {
  dongHo(t, '2026-12-28T08:00'); const { so, gio, reo } = moSo(t), sw = fs.readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8'), nghe = {}, goi = [], { loiThem } = await import('../lib/them.mjs'), P = loiThem({ so }), self = { addEventListener: (k, f) => { nghe[k] = f; } };
  new Function('self', 'fetch', sw)(self, async (u, o) => { goi.push(u); P[`POST ${u.slice(5)}`](null, null, null, JSON.parse(o.body)); return { ok: true }; }); const bam = async (nv, action) => { let v; nghe.notificationclick({ action, notification: { data: { nv }, close: () => {} }, waitUntil: x => { v = x; } }); await v; };
  const id = so.them({ chu: 'Điểm danh', at: vn('2026-12-28T09:00'), lap: 'ngay' }).id, at = () => chu(so.lay(id).at); gio('2026-12-28T09:01'); reo(); so.xong(id); assert.equal(at(), '2026-12-29T09:00'); gio('2026-12-28T10:00'); await bam(id, 'xong'); assert.equal(at(), '2026-12-29T09:00', 'lượt ngày mai còn nguyên');
  gio('2026-12-29T09:01'); reo(); await bam(id, 'hoan'); assert.equal(at(), '2026-12-29T09:11'); await bam(id, 'xong'); assert.equal(at(), '2026-12-30T09:00', 'đang hoãn thì bấm Xong vẫn tính'); gio('2026-12-30T09:01'); reo(); await bam(id, 'xong'); assert.equal(at(), '2026-12-31T09:00'); assert.equal(chu(so.xong(id).ke), '2027-01-01T09:00', 'tự bấm Xong sớm trong danh sách thì vẫn sang lượt sau'); assert.equal(goi.length, 4);
});
test('nhắc lặp lại chưa bấm Xong thì tới lượt sau reo lại, máy chủ nghỉ mấy ngày cũng chỉ reo lượt mới nhất', t => {
  dongHo(t, '2026-12-28T08:00'); const { kho, so, gio, reo } = moSo(t), id = so.them({ chu: 'Điểm danh', at: vn('2026-12-28T09:00'), lap: 'ngay' }).id, mot = so.them({ chu: 'Gọi An', at: vn('2026-12-28T09:00') }).id; gio('2026-12-28T09:00:05'); assert.equal(reo().length, 2); gio('2026-12-28T20:00'); assert.deepEqual(reo(), []);
  gio('2026-12-29T09:00:05'); assert.deepEqual(reo(), [[id, '2026-12-29T09:00']]); assert.deepEqual(reo(), []); gio('2027-01-02T10:00'); assert.deepEqual(reo(), [[id, '2027-01-02T09:00']]); assert.deepEqual(reo(), []); assert.equal(so.viec().filter(v => v.lap).length, 1); assert.equal(so.viec().find(v => v.id === mot).qua, 1);
  assert.equal(chu(so.xong(id).ke), '2027-01-03T09:00'); gio('2027-01-06T08:00'); assert.deepEqual(reo(), [[id, '2027-01-05T09:00']], 'máy chủ nghỉ từ trước lúc tới giờ'); so.hoan(id, vn('2027-01-06T10:00')); gio('2027-01-06T09:30'); assert.deepEqual(reo(), [], 'đã hoãn tới 10:00 thì 9:00 không reo'); gio('2027-01-06T10:01'); assert.deepEqual(reo(), [[id, '2027-01-06T10:00']]); gio('2027-01-07T09:01'); assert.deepEqual(reo(), [[id, '2027-01-07T09:00']]);
  so.xoa(id); const lv = so.them({ chu: 'Chấm công', at: vn('2027-01-09T09:00'), lap: 'lamviec' }).id; gio('2027-01-09T09:01'); reo(); gio('2027-01-10T12:00'); assert.deepEqual(reo(), [], 'Chủ nhật nghỉ'); gio('2027-01-11T09:01'); assert.deepEqual(reo(), [[lv, '2027-01-11T09:00']]);
});
test('chưa bấm Xong thì hôm sau cũng nhắn lại qua Telegram, mỗi lượt một tin', async t => {
  dongHo(t, '2026-12-28T08:00'); const { kho, so, gio, reo } = moSo(t), gui = [], n = new NhanTin({ kho, so }); n.gui = async c => { gui.push(c); }; kho.set('nhan.viec', true); kho.set('nhan.tu', Date.now()); so.them({ chu: 'Điểm danh', at: vn('2026-12-28T09:00'), lap: 'ngay' }); for (const g of ['2026-12-28T09:01', '2026-12-28T12:00', '2026-12-29T09:01', '2026-12-29T09:05']) { gio(g); reo(); await n.nhip(); } assert.equal(gui.length, 2);
});
test('lặp lại đi cùng "chỉ nhắc nếu chưa trả lời": ngày nào cũng nhắc tới khi họ trả lời', t => {
  dongHo(t, '2026-12-28T08:00'); const { kho, so, gio, reo, dong } = moSo(t); kho.q("INSERT INTO acc(id,kind,name) VALUES('z2','zalo','Zalo thử')").run(); const conv = kho.setConv({ acc: 'z2', zid: '40001', type: 0, name: 'An Vật Tư' }), tin = (id, self) => { const r = kho.add({ id: `z2:${id}`, conv, ts: Date.now(), uid: self ? '1' : '40001', self, who: self ? '' : 'An', kind: 'text', text: 'dạ', x: {} }); kho.emit('tin', { conv, r }); };
  const v = so.them({ chu: 'Hỏi hồ sơ', at: vn('2026-12-28T09:00'), lap: 'ngay', cho: true, conv }); assert.deepEqual([v.lap, v.cho], ['ngay', 1]); for (const n of [28, 29, 30]) { gio(`2026-12-${n}T09:01`); assert.deepEqual(reo(), [[v.id, `2026-12-${n}T09:00`]]); if (n === 29) so.xong(v.id); if (n === 29) tin('1', 1); }
  gio('2026-12-30T15:00'); tin('2', 0); assert.equal(dong(v.id).st, 'xong'); gio('2027-01-02T10:00'); assert.deepEqual(reo(), []); so.xong(v.id, false); assert.deepEqual(reo(), [], 'mở lại thì đợi lượt sau'); gio('2027-01-03T09:01'); assert.deepEqual(reo(), [[v.id, '2027-01-03T09:00']]);
});

/* ---------- màn hình, bằng trình duyệt thật ---------- */
let A, U, ck, data, K; const br = await (async () => { try { return await createRequire(import.meta.url)('playwright').chromium.launch(); } catch { return null; } })(), skip = br ? false : 'máy này không có playwright hoặc chưa tải Chromium cho nó', AN = 'z2:0:40001';
/** luc: giờ đứng yên của trang, không có thì theo giờ thật. Ngày mốc là hai hôm nữa để giờ nào của trang cũng còn ở phía trước với máy chủ. */
const MOC = vn(`${chu(Date.now() + 2 * N).slice(0, 10)}T00:00`), trang = async (w, luc, h = w < 900 ? 844 : 768) => { const c = await br.newContext({ viewport: { width: w, height: h }, hasTouch: w < 900, isMobile: w < 900, serviceWorkers: 'block', timezoneId: 'Asia/Ho_Chi_Minh', locale: 'vi-VN' }), [n, v] = ck.split('='); await c.addCookies([{ name: n, value: v, url: U }]); const p = await c.newPage(); p.setDefaultTimeout(8000); p.loi = []; p.on('pageerror', e => p.loi.push(e.message)); if (luc) await p.clock.setFixedTime(luc); await p.goto(`${U}/#hopthu`); await p.waitForSelector('#rows .it'); return p; };
const lenh = (p, a, v) => p.evaluate(async ([a, v]) => (await import('/chung.js')).H.lenh(a, v), [a, v]), moViec = async p => { await lenh(p, 'nhachen'); await p.waitForSelector('#nvq'); }, hang = (p, ten) => p.locator('.vv .nv', { hasText: ten }), viecCua = ten => K.q('SELECT * FROM nv WHERE chu=?').get(ten), dong = p => { assert.deepEqual(p.loi, []); return p.context().close(); };
const cai = (ten, at, lap, o = {}) => Number(K.q('INSERT INTO nv(chu,ghi,at,lap,ng,cho,conv,ts) VALUES(?,\'\',?,?,?,?,?,?)').run(ten, at, lap, new Date(at + 7 * H).getUTCDate(), o.cho || 0, o.conv || null, Date.now()).lastInsertRowid);
before(async () => {
  if (!br) return; data = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-nhac-')); A = await dung({ data, bot: '', port: 0, tele: null, batTele: false, claude: { co: false }, log: () => {}, nen: false }); K = A.kho; U = `http://127.0.0.1:${A.port}`; ck = (await fetch(`${U}/api/vao`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-mm': '1' }, body: JSON.stringify({ mk: 'mat-khau-thu' }) })).headers.get('set-cookie').split(';')[0];
  K.q("INSERT INTO acc(id,kind,name,src,who) VALUES('z2','zalo','Zalo thử','gia','Zalo thử') ON CONFLICT(id) DO UPDATE SET src='gia',who='Zalo thử'").run(); K.setConv({ acc: 'z2', zid: '40001', type: 0, name: 'An Vật Tư' });
  for (const [i, luc, text] of [[1, MOC - 4 * H, 'Mai 15h họp ở công trường nhé'], [2, MOC - 14 * H, 'Chiều nay 15h gọi lại em'], [3, MOC - 3 * H, 'Mỗi ngày 8h uống thuốc nhé'], [4, MOC - 4 * H, 'Mai 11h giao cáp']]) K.add({ id: `z2:${i}`, conv: AN, ts: luc, uid: '40001', who: 'An', self: 0, kind: 'text', text, x: {} });
});
after(async () => { await br?.close(); await A?.tat(); if (data) fs.rmSync(data, { recursive: true, force: true }); });

test('ô Thêm việc: đọc lại đúng giờ và kiểu lặp trước khi bấm, lưu đúng như đã đọc', { skip }, async () => {
  for (const w of [1366, 390]) {
    const p = await trang(w, MOC + 10 * H); await moViec(p); for (const [cau, doc, ten, at, lap] of [['mỗi ngày 8h uống thuốc', 'Nhắc lúc 08:00 ngày mai, hằng ngày', 'Uống thuốc', MOC + 32 * H, 'ngay'], ['sau 30 phút gọi An', 'Nhắc lúc 10:30 hôm nay', 'Gọi An', MOC + 10.5 * H, '']]) {
      await p.locator('#nvq').fill(cau); assert.equal((await p.locator('#nvg').innerText()).trim(), doc, `${w} ${cau}`); await p.keyboard.press('Enter'); const v = await doi(() => viecCua(ten)); assert.deepEqual([v.at, v.lap], [at, lap]); await hang(p, ten).waitFor(); if (lap) assert.match(await hang(p, ten).innerText(), /hằng ngày/); K.q('DELETE FROM nv').run();
    } await dong(p);
  }
});
test('ô Thêm việc: rớt mạng thì báo lỗi và chữ vừa gõ còn nguyên, có mạng lại thì thêm được một việc', { skip }, async () => {
  const p = await trang(390, MOC + 10 * H), cau = 'sau 30 phút gọi An'; await moViec(p); await p.route('**/api/nv', r => (r.request().method() === 'POST' ? r.abort() : r.continue())); await p.locator('#nvq').fill(cau); await p.keyboard.press('Enter'); await p.locator('#toast', { hasText: 'Không nối được' }).waitFor(); assert.equal(await p.locator('#nvq').inputValue(), cau); assert.match(await p.locator('#nvg').innerText(), /10:30 hôm nay/);
  await p.unroute('**/api/nv'); await p.locator('#nvq').press('Enter'); await hang(p, 'Gọi An').waitFor(); assert.equal(await p.locator('#nvq').inputValue(), ''); assert.equal(K.q('SELECT count(*) n FROM nv').get().n, 1); K.q('DELETE FROM nv').run(); await dong(p);
});
test('nhắc từ một tin: "mai" tính từ lúc tin được gửi, sửa tên việc không làm đổi ngày, giờ đã qua thì nói rõ', { skip }, async () => {
  const r = i => String(K.q('SELECT r FROM msg WHERE id=?').get(`z2:${i}`).r); for (const w of [1366, 390]) {
    const luc = MOC + 10 * H, p = await trang(w, luc), o = p.locator('form.nhacf'), chuO = o.locator('input[name=chu]'), gioO = () => o.locator('input[name=at]').inputValue(), qua = o.getByText('Giờ trong tin đã qua'), mo = async i => { await lenh(p, 'nhactin', r(i)); await o.waitFor(); }, thoi = async () => { await o.locator('[data-a=dong]').click(); await o.waitFor({ state: 'hidden' }); }; await p.evaluate(async id => (await import('/chung.js')).H.go(`tin-${id}`), AN); await p.waitForSelector('[data-r]');
    await mo(1); assert.equal(await gioO(), chu(MOC + 15 * H), 'tin tối hôm trước nói "mai" là hôm nay'); assert.equal(await qua.count(), 0); await chuO.press('End'); await p.keyboard.type(' x'); assert.equal(await gioO(), chu(MOC + 15 * H), 'gõ thêm chữ'); await chuO.fill('Mai 16h họp'); assert.equal(await gioO(), chu(MOC + 40 * H), 'tự gõ giờ mới thì tính từ lúc gõ'); await thoi();
    await mo(2); assert.match(await qua.innerText(), /Giờ trong tin đã qua \(15:00 hôm qua\)/); assert.ok(vn(await gioO()) > luc); await thoi();
    await mo(4); await chuO.press('End'); await p.keyboard.type(' toi'); await p.keyboard.press('Backspace'); await p.keyboard.press('Backspace'); await p.keyboard.insertText('ới kho'); assert.equal(await chuO.inputValue(), 'Mai 11h giao cáp tới kho'); assert.equal(await gioO(), chu(MOC + 11 * H), 'bộ gõ đổi "toi" thành "tới"'); await thoi();
    await mo(3); assert.equal(await gioO(), chu(MOC + 32 * H)); assert.equal(await o.locator('select[name=lap]').inputValue(), '', 'giờ đọc từ tin người khác thì không tự đặt lặp'); await thoi(); await dong(p);
  }
});
test('hộp nhắc: chọn cả lặp lại lẫn "chỉ nhắc nếu chưa trả lời" thì lưu cả hai', { skip }, async () => {
  const p = await trang(390, MOC + 10 * H); await p.evaluate(async id => (await import('/chung.js')).H.go(`tin-${id}`), AN); await p.waitForSelector('[data-r]'); await lenh(p, 'themnhac', ''); const o = p.locator('form.nhacf'); await o.locator('select[name=lap]').selectOption('ngay'); await o.locator('input[name=cho]').check(); await o.locator('button.p').click(); const v = await doi(() => viecCua('Nhắn lại An Vật Tư')); assert.deepEqual([v.lap, v.cho, v.conv], ['ngay', 1, AN]);
  await moViec(p); assert.match(await hang(p, 'Nhắn lại An Vật Tư').innerText(), /hằng ngày, nếu chưa ai trả lời/); K.q('DELETE FROM nv').run(); await dong(p);
});
test('thẻ báo: hoãn rồi Xong vẫn về giờ gốc, Hoàn tác về đúng giờ đang hoãn, việc đã qua giờ thì không reo lại', { skip }, async () => {
  const p = await trang(1366), goc = Math.floor(Date.now() / 6e4) * 6e4 - 3e5, id = cai('Điểm danh', goc, 'ngay'), at = () => viecCua('Điểm danh')?.at, the = p.locator('#baov .bv', { hasText: 'Điểm danh' }), xong = () => hang(p, 'Điểm danh').locator('.tron').click(), hoanTac = async () => { const n = p.locator('#toast [data-a=undo]'); await n.click(); }; await moViec(p);
  A.so.nhip(); await the.waitFor(); const cu = viecCua('Điểm danh'); await the.locator('[data-a=nvxong]').click(); await doi(() => at() === goc + N); await hoanTac(); await doi(() => at() === goc); assert.deepEqual(viecCua('Điểm danh'), cu); assert.equal(A.so.nhip(), 0, 'không reo lại'); await hang(p, 'Điểm danh').getByText('Quá giờ').waitFor();
  A.so.bao('nhacviec', { ds: [A.so.ra(A.so.lay(id))] }); await the.locator('[data-a=bvsau]').click(); await p.locator('#menu button', { hasText: '1 giờ nữa' }).click(); const hoan = await doi(() => at() !== goc && at()); assert.ok(hoan > goc + H); await hang(p, 'Điểm danh').getByText(/, hằng ngày lúc \d\d:\d\d/).waitFor(); await xong(); await doi(() => at() === goc + N); await hoanTac(); await doi(() => at() === hoan); assert.equal(A.so.viec()[0].goc, goc);
  await hang(p, 'Điểm danh').getByText(/lúc \d\d:\d\d/).waitFor(); await p.route('**/api/nv/lai', r => r.abort()); await xong(); await doi(() => at() === goc + N); await hoanTac(); await p.locator('#toast', { hasText: 'Chưa hoàn tác được' }).waitFor(); assert.equal(at(), goc + N); await p.unroute('**/api/nv/lai'); await p.locator('#toast button', { hasText: 'Thử lại' }).click(); await doi(() => at() === hoan);
  const truoc = viecCua('Điểm danh'); await hang(p, 'Điểm danh').locator('.nd').click(); await p.locator('form.nhacf [data-a=nvxoa]').click(); await doi(() => !viecCua('Điểm danh')); await hoanTac(); await doi(() => viecCua('Điểm danh')); assert.deepEqual(viecCua('Điểm danh'), truoc); K.q('DELETE FROM nv').run(); await dong(p);
});
test('bấm đúp vào Xong: chỉ xong một việc, việc lặp chỉ sang một lượt, Hoàn tác về đúng giờ cũ', { skip }, async () => {
  const p = await trang(1366), goc = Math.floor(Date.now() / 6e4) * 6e4 - 3e5, at = ten => viecCua(ten).at; cai('Điểm danh', goc, 'ngay'); cai('Gọi An', goc + 6e4, ''); cai('Gọi Hồng Nhung', goc + 12e4, ''); await moViec(p); await hang(p, 'Gọi An').waitFor();
  const dup = async (o, cach) => { const b = await o.boundingBox(); await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await p.mouse.down(); await p.mouse.up(); await ngu(cach); await p.mouse.down({ clickCount: 2 }); await p.mouse.up({ clickCount: 2 }); await ngu(500); };
  for (const [tre, cach] of [[0, 180], [250, 100]]) { await p.route('**/api/nv/xong', async r => { await ngu(tre); await r.continue(); }); await dup(hang(p, 'Điểm danh').locator('.tron'), cach); assert.equal(at('Điểm danh'), goc + N, `trễ ${tre}`); assert.equal(viecCua('Gọi An').st, 'mo'); await p.locator('#toast [data-a=undo]').click(); await doi(() => at('Điểm danh') === goc); await hang(p, 'Điểm danh').getByText('Quá giờ').waitFor(); await p.unroute('**/api/nv/xong'); }
  await hang(p, 'Điểm danh').locator('.tron').click(); await doi(() => at('Điểm danh') === goc + N); await ngu(500); await dup(hang(p, 'Gọi An').locator('.tron'), 180); assert.deepEqual([viecCua('Gọi An').st, viecCua('Gọi Hồng Nhung').st], ['xong', 'mo']); K.q('DELETE FROM nv').run(); await dong(p);
});
test('việc lặp chưa bấm Xong reo lượt sau: trên màn hình vẫn một thẻ, giờ mới', { skip }, async () => {
  const p = await trang(390), nay = Math.floor(Date.now() / 6e4) * 6e4, id = cai('Điểm danh', nay - 3 * N, 'ngay'), the = p.locator('#baov .bv'); K.q('UPDATE nv SET bao=at').run(); assert.equal(A.so.nhip(), 1); await doi(async () => (await the.count()) === 1); assert.match(await the.innerText(), /hôm nay/); assert.equal(K.q('SELECT at FROM nv WHERE id=?').get(id).at, nay);
  K.q('UPDATE nv SET at=at-?1,bao=at-?1').run(N); assert.equal(A.so.nhip(), 1); await ngu(400); assert.equal(await the.count(), 1); K.q('DELETE FROM nv').run(); await dong(p);
});
