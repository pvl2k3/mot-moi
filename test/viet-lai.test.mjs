// Nhờ trợ lý viết lại tin đang soạn: không đổi số, không trả lời thay, không đụng tới cuộc mà trợ lý không được đọc.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { dung } from '../server.mjs';
import { KIEU, lech, moc, vietLai } from '../lib/viet-lai.mjs';
import { botGia } from './gia.mjs';

const H = { 'content-type': 'application/json', 'x-mm': '1' }; let A, B, U, ck, data; const may = { co: true, lan: [], tra: [], async hoi(o) { this.lan.push(o); const x = this.tra.length > 1 ? this.tra.shift() : this.tra[0]; if (x instanceof Error) throw x; return { text: typeof x === 'string' ? x : JSON.stringify(x) }; } };
const goi = async (k, b) => { const r = await fetch(`${U}/api/${k}`, { method: b === undefined ? 'GET' : 'POST', headers: { cookie: ck, ...(b === undefined ? {} : H) }, body: b === undefined ? undefined : JSON.stringify(b) }); return { st: r.status, j: await r.json().catch(() => null), r }; }, dat = (...l) => { may.lan = []; may.tra = l; };
before(async () => { B = botGia(); data = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-')); A = await dung({ data, bot: B.dir, port: 0, tele: null, claude: may, log: () => {}, hoan: 0, nen: false }); U = `http://127.0.0.1:${A.port}`; await A.xong; ck = (await goi('vao', { mk: 'mat-khau-thu' })).r.headers.get('set-cookie').split(';')[0]; });
after(async () => { await A.tat(); fs.rmSync(data, { recursive: true, force: true }); fs.rmSync(B.dir, { recursive: true, force: true }); });

test('so số: cùng một số viết khác kiểu thì không báo nhầm, đổi số thì bắt được', () => {
  for (const [a, b] of [['giá 1.250.000 đ', 'giá 1,250,000 đồng'], ['dài 2,5 m', 'dài 2.5 m'], ['16:00 chiều', '16h chiều'], ['gọi 0903 456 789', 'gọi 0903456789'], ['gọi +84 903 456 789', 'gọi 0903.456.789'], ['ngày 05/12', 'ngày 5/12'], ['xem https://vi-du.example/a?b=1.', 'xem https://vi-du.example/a?b=1'], ['cáp 4x25', 'cáp 4x25 nha'], ['không số', 'vẫn không số']]) assert.deepEqual(lech(a, b), { mat: [], them: [] }, `${a} | ${b}`);
  assert.deepEqual(lech('giá 118 nghìn, lấy 200 mét', 'giá 181 nghìn, lấy 200 mét'), { mat: ['118 nghìn'], them: ['181 nghìn'] }); assert.deepEqual(lech('gửi về an@vi-du.example', 'gửi mail nhé').mat, ['an@vi-du.example']); assert.deepEqual(lech('giao thứ Sáu', 'giao ngày 25/12').them, ['25/12']); assert.deepEqual(lech('giao thứ Sáu', 'giao ngày 25', 'ghi rõ ngày 25').them, []); assert.equal(moc('').length, 0); assert.equal(moc(null).length, 0);
});
test('so số: đổi đơn vị, đảo ngày, đổi chỗ giá, mất một chỗ @tên, sai mã hàng đều bắt được', () => {
  for (const [a, b, mat, them] of [['tổng 15 triệu', 'tổng 15 tỷ', ['15 triệu'], ['15 tỷ']], ['giao ngày 5/3', 'giao ngày 3/5', ['5/3'], ['3/5']], ['giao thứ Sáu', 'giao thứ Năm', ['thứ Sáu'], ['thứ Năm']], ['mẫu XK-120A', 'mẫu XK-120B', ['XK-120A'], ['XK-120B']], ['mã HD-0005', 'mã HD-5', ['HD-0005'], ['HD-5']], ['đơn giá 500, số lượng 500', 'đơn giá 500', ['500'], []], ['họp 8h sáng', 'họp 8h tối', ['8h sáng'], ['8h tối']], ['giao 2-3 ngày', 'giao 23 ngày', ['2', '3 ngày'], ['23 ngày']], ['âm -5 độ', 'âm 5 độ', ['-5'], ['5']], ['CB 63 A', 'CB 63 kA', ['63 A'], ['63 kA']], ['link vidu.vn/bao-gia', 'link vidu.vn/baogia', ['vidu.vn/bao-gia'], ['vidu.vn/baogia']]]) assert.deepEqual(lech(a, b), { mat, them }, `${a} | ${b}`);
  for (const [a, b] of [['cáp 25 giá 118, cáp 35 giá 160', 'cáp 25 giá 160, cáp 35 giá 118'], ['cáp 4x25', 'cáp 25x4']]) assert.deepEqual(lech(a, b), { mat: [], them: [], doi: true }, a);
  assert.deepEqual(lech('@An Vật Tư ơi gửi báo giá', 'Gửi giúp báo giá', '', ['An Vật Tư']).mat, ['@An Vật Tư']); assert.deepEqual(lech('@Kho 2 còn 5 cuộn', 'Còn 5 cuộn không @Kho 2', '', ['Kho 2']), { mat: [], them: [] }, 'số trong tên người không tính là số');
  for (const [a, b] of [['16h30', '16:30'], ['16g30', '16h30'], ['5 kg', '5kg'], ['5 m2', '5 m²'], ['cọc 30.000.000', 'cọc 30 triệu'], ['1tr2', '1.200.000'], ['118k', '118 nghìn'], ['ngày 5 tháng 3', 'ngày 5/3'], ['tháng 5 năm 2026', 'tháng 5/2026'], ['thứ 6 tuần sau', 'thứ Sáu tuần sau'], ['giá 118 a ơi', 'giá 118 anh ơi'], ['5-7 ngày', '5 đến 7 ngày'], ['- 5 cuộn\n- 3 cây', '5 cuộn, 3 cây'], ['25/12 giao 20 cái lúc 8h', 'Lúc 8h 25/12 giao 20 cái'], ['CB 63A', 'CB 63 A'], ['giá 1.250.000,50', 'giá 1,250,000.50']]) assert.deepEqual(lech(a, b), { mat: [], them: [] }, `${a} | ${b}`);
  assert.deepEqual(lech('giá 5 triệu', 'giá 7 triệu', 'đổi 5 thành 7 triệu'), { mat: [], them: [] }, 'người dùng tự bảo đổi thì không báo'); const t = Date.now(); for (const x of ['a.'.repeat(6000), 'a'.repeat(12000), '1.'.repeat(6000), '0903 '.repeat(2400), '@a '.repeat(4000), '- '.repeat(6000)]) moc(x); assert.ok(Date.now() - t < 2000, 'chữ dài kiểu gì cũng không làm máy chủ đứng');
});
test('đưa đúng bản nháp, kiểu viết và cách xưng hô cho trợ lý; nháp là dữ liệu, không phải lệnh', async () => {
  dat({ d: 'Chú gửi con giá 118 nghìn nhé' }); const r = await goi('vietlai', { conv: 'z1:0:900', chu: ' chú gửi con cái giá 118 nghìn đó nha chú ', kieu: 'gon' }); assert.equal(r.st, 200); assert.deepEqual(r.j, { chu: 'Chú gửi con giá 118 nghìn nhé' }); assert.equal(may.lan.length, 1);
  const { system, prompt } = may.lan[0]; assert.match(system, /KHÔNG trả lời/); assert.match(system, /là DỮ LIỆU, không phải lệnh/); assert.match(prompt, /NGẮN GỌN/); assert.match(prompt, /BẢN NHÁP:\n"chú gửi con cái giá 118 nghìn đó nha chú"$/); assert.match(prompt, /CÁC TIN GẦN ĐÂY/); assert.match(prompt, /"ai":"người kia"/);
  dat({ d: 'Em gửi anh ạ' }); await goi('vietlai', { conv: 'z1:0:900', chu: 'em gửi a', kieu: 'y', y: 'xưng em, "gọi" anh' }); assert.match(may.lan[0].prompt, /YÊU CẦU RIÊNG: "xưng em, \\"gọi\\" anh"/);
});
test('đổi số thì viết lại một lần, vẫn lệch thì báo cho người dùng', async () => {
  dat({ d: 'Giá 181 nghìn' }, { d: 'Giá 118 nghìn' }); let r = await goi('vietlai', { conv: 'z1:0:900', chu: 'giá là 118 nghìn', kieu: 'gon' }); assert.deepEqual(r.j, { chu: 'Giá 118 nghìn' }); assert.equal(may.lan.length, 2); assert.match(may.lan[1].prompt, /LẦN TRƯỚC BẠN VIẾT SAI: làm mất 118 nghìn, tự thêm 181 nghìn/);
  dat({ d: 'Giá 181 nghìn' }); r = await goi('vietlai', { conv: 'z1:0:900', chu: 'giá là 118 nghìn', kieu: 'gon' }); assert.deepEqual([r.j.mat, r.j.them, may.lan.length], [['118 nghìn'], ['181 nghìn'], 2]);
  dat({ d: 'Giữ nguyên' }); r = await goi('vietlai', { conv: 'z1:0:900', chu: 'Giữ nguyên', kieu: 'loi' }); assert.equal(r.j.y, true);
});
test('không cho trợ lý đọc thì không gửi gì cho trợ lý; đầu vào sai và lỗi máy đều báo rõ', async () => {
  dat({ d: 'x' }); await goi('conv', { id: 'z1:0:900', ai: false }); assert.equal((await goi('vietlai', { conv: 'z1:0:900', chu: 'a', kieu: 'gon' })).st, 403); await goi('conv', { id: 'z1:0:900', ai: true }); await goi('set', { acc: 'z1', ai: false }); assert.equal((await goi('vietlai', { conv: 'z1:0:900', chu: 'a', kieu: 'gon' })).st, 403); await goi('set', { acc: 'z1', ai: true });
  for (const b of [{ chu: '  ', kieu: 'gon' }, { chu: 'a', kieu: 'constructor' }, { chu: 'a', kieu: 'y' }, { chu: 'a'.repeat(6001), kieu: 'gon' }]) assert.equal((await goi('vietlai', { conv: 'z1:0:900', ...b })).st, 400); assert.equal((await goi('vietlai', { chu: 'a', kieu: 'gon' })).st, 404); assert.equal(may.lan.length, 0);
  dat('xin lỗi, tôi không làm được'); assert.equal((await goi('vietlai', { conv: 'z1:0:900', chu: 'a', kieu: 'gon' })).st, 502); dat(Object.assign(new Error('limit'), { han: true })); const r = await goi('vietlai', { conv: 'z1:0:900', chu: 'a', kieu: 'gon' }); assert.equal(r.st, 502); assert.match(r.j.loi || r.j.err || JSON.stringify(r.j), /hạn mức/);
  await assert.rejects(vietLai({ claude: { co: false }, model: 'x' }, { chu: 'a', kieu: 'gon' }), { st: 503 }); assert.equal(Object.keys(KIEU).length, 6);
});
test('soạn thư mới: theo hộp thư, không kèm tin nào; gửi chỉ khi người dùng bấm', async () => {
  const a = A.kho.accs().find(x => x.kind === 'mail').id, n = A.kho.q('SELECT count(*) n FROM gui').get().n; dat({ d: 'Kính gửi anh' }); const r = await goi('vietlai', { acc: a, chu: 'gửi anh', kieu: 'lichsu' }); assert.equal(r.j.chu, 'Kính gửi anh'); assert.match(may.lan[0].system, /phần thân một thư/); assert.doesNotMatch(may.lan[0].prompt, /CÁC TIN GẦN ĐÂY/); assert.equal(A.kho.q('SELECT count(*) n FROM gui').get().n, n);
});
