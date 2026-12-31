// Danh sách tài khoản ngân hàng: lưu nhiều số, gửi một hay nhiều thẻ, đọc và sửa danh sách đã lưu bên Zalo, gợi ý số từng gửi.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { dung } from '../server.mjs';
import { NH, NganHang, chuTen, crc, maQR } from '../lib/ngan-hang.mjs';
import { docQR } from '../lib/the-zalo.mjs';
import { Kho } from '../lib/kho.mjs';
import { PNG } from './gia.mjs';
import { vaoGia, zaloGia } from './gia-zalo.mjs';

const ngu = ms => new Promise(r => setTimeout(r, ms)), doi = async (f, ms = 5000) => { const t = Date.now(); for (;;) { const r = await f(); if (r) return r; if (Date.now() - t > ms) throw new Error('đợi quá lâu: ' + f); await ngu(20); } };
const AN = 'z2:0:40001', VCB = 970436, TCB = 970407, MB = 970422; let A, U, ck, data, z, n;
const goi = async (k, b, c = ck) => { const r = await fetch(`${U}/api/${k}`, { method: b === undefined ? 'GET' : 'POST', headers: { cookie: c, ...(b === undefined ? {} : { 'content-type': 'application/json', 'x-mm': '1' }) }, body: b === undefined ? undefined : JSON.stringify(b) }); return { st: r.status, j: await r.json().catch(() => null), r }; };
const the = () => z.lenh.filter(l => l[0] === '/api/transfer/card').map(l => l[1]), so = l => l.map(x => x.so);

before(async () => {
  data = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-')); z = await zaloGia({ nguoi: { 40001: 'An Vật Tư' } });
  z.S.nh = [{ id: '1', account_id: 501, bin: VCB, bank_number: '0071001234567', holder_name: 'PHAM VAN THU', is_default: true }, { id: '2', account_id: 502, bin: TCB, bank_number: '19031234567890', holder_name: 'PHAM VAN THU', is_default: false }];
  A = await dung({ data, bot: '', port: 0, tele: null, claude: { co: false }, log: () => {}, hoan: 0, nhip: 40, tep: { fetchFn: async () => new Response(PNG, { headers: { 'content-type': 'image/png' } }) }, zalo: vaoGia(z) }); U = `http://127.0.0.1:${A.port}`; n = A.nick.z2; n.nghiNhom = n.nghiAnh = 5;
  ck = (await goi('vao', { mk: 'mat-khau-thu' })).r.headers.get('set-cookie').split(';')[0]; await goi('zalo/qr', { acc: 'z2', hieu: true }); await doi(() => n.tt.st === 'ok' && A.kho.conv(AN)); await goi('set', { gui: true });
});
after(async () => { await A.tat(); fs.rmSync(data, { recursive: true, force: true }); });

test('mã QR đúng chuẩn Napas, tên chủ viết hoa không dấu, ngân hàng nào cũng có tên đầy đủ', () => {
  assert.equal(crc('123456789'), '29B1', 'CRC-16/CCITT-FALSE'); assert.deepEqual(docQR(maQR(VCB, '0071001234567')), { bin: '970436', stk: '0071001234567' }); assert.deepEqual(docQR(maQR(MB, 'ABC2K3')), { bin: '970422', stk: 'ABC2K3' });
  assert.equal(chuTen('  Phạm Văn  Đỏ '), 'PHAM VAN DO'); assert.equal(chuTen('Công ty TNHH A & B'), 'CONG TY TNHH A & B'); assert.deepEqual(NH.filter(b => !b.du), []); assert.equal(NH[0].ten, 'Vietcombank');
});
test('đọc danh sách đã lưu bên Zalo về, mặc định của Zalo thành mặc định', async () => {
  const d = (await goi('nganhang')).j; assert.deepEqual(d.tk, []); assert.deepEqual(d.zalo, ['z2']); assert.ok(d.ds.length > 60);
  const r = (await goi('nganhang/zalo', {})).j; assert.deepEqual(so(r.tk), ['0071001234567', '19031234567890']); assert.equal(r.tk[0].md, 1); assert.equal(r.tk[0].nh, 'Vietcombank'); assert.deepEqual(r.tk[0].zalo, ['z2']);
  assert.ok(r.ds.find(b => b.bin === 999999 && b.ten === 'Bank Mới'), 'ngân hàng Zalo mới thêm'); const h = r.ds.find(b => b.bin === VCB).anh; assert.match(h, /^z2:n:970436\?v=/); assert.equal((await goi(`../a/${h}`)).r.headers.get('content-type'), 'image/png');
  const dem = z.lenh.filter(l => l[0] === '/api/transfer/list').length; await goi('nganhang/zalo', {}); assert.equal(z.lenh.filter(l => l[0] === '/api/transfer/list').length, dem, 'vừa hỏi xong thì không hỏi lại');
});
test('gửi một, gửi nhiều đúng thứ tự, cái vừa dùng lên trước, đứt giữa chừng thì nói rõ', async () => {
  const [a, b] = (await goi('nganhang')).j.tk; let r = await goi('nganhang', { id: AN, tk: [b.id] }); assert.deepEqual(r.j, { ok: true, n: 1 }); assert.deepEqual([the().at(-1).binBank, the().at(-1).numAccBank, the().at(-1).nameAccBank, the().at(-1).destUid], [TCB, '19031234567890', 'PHAM VAN THU', '40001']);
  const truoc = the().length; r = await goi('nganhang', { id: AN, tk: [a.id, b.id], goi: [{ bin: MB, so: '0903 000 111', ten: 'Người khác' }] }); assert.equal(r.j.n, 3); assert.deepEqual(the().slice(truoc).map(x => x.numAccBank), ['0071001234567', '19031234567890', '0903000111']);
  assert.equal((await goi('nganhang', { id: AN, tk: [] })).st, 400); assert.equal((await goi('nganhang', { id: AN, tk: [99999] })).st, 404); assert.equal((await goi('nganhang', { id: AN, goi: [{ bin: MB, so: '12' }] })).st, 400);
  const g = n.guiNganHang; let k = 0; n.guiNganHang = async (...x) => { if (++k === 2) throw new Error('Zalo bận'); return g.apply(n, x); }; r = await goi('nganhang', { id: AN, tk: [a.id, b.id] }); n.guiNganHang = g; assert.equal(r.st, 502); assert.match(r.j.error || r.j.e || JSON.stringify(r.j), /Mới gửi được 1 trong 2 tài khoản\. Zalo bận/);
});
test('thêm: chỉ trong app, hoặc đưa luôn vào Zalo. Thêm số đã có thì trả lại đúng cái cũ', async () => {
  let r = (await goi('nganhang/luu', { bin: MB, so: '0903 123.456', ten: 'Phạm Văn Thử', ghi: ' Lương ' })).j; let x = r.tk.find(t => t.id === r.id); assert.deepEqual([x.so, x.ten, x.ghi, x.zalo], ['0903123456', 'PHAM VAN THU', 'Lương', []]); assert.equal(z.S.nh.length, 2);
  r = (await goi('nganhang/luu', { bin: MB, so: '0903123456', ten: '' })).j; assert.equal(r.co, 1); assert.equal(r.id, x.id); assert.equal(r.tk.find(t => t.id === r.id).ten, 'PHAM VAN THU'); assert.equal(r.tk.length, 3);
  r = (await goi('nganhang/luu', { bin: 970416, so: '88889999', ten: 'Cong ty TNHH Thử & Nghiệm', zalo: ['z2'] })).j; x = r.tk.find(t => t.id === r.id); assert.equal(r.loi, undefined); assert.deepEqual(x.zalo, ['z2']); assert.equal(x.ten, 'CONG TY TNHH THU & NGHIEM', 'tên trong app giữ nguyên dấu &'); assert.equal(z.S.nh.at(-1).holder_name, 'CONG TY TNHH THU NGHIEM');
  r = (await goi('nganhang/luu', { bin: 970416, so: '77778888', ten: 'An', zalo: ['z2'] })).j; assert.match(r.loi, /Đã lưu trong app, nhưng Zalo chưa nhận: .*5 chữ/); assert.ok(r.tk.some(t => t.so === '77778888')); await goi('nganhang/xoa', { tk: r.id });
  assert.equal((await goi('nganhang/luu', { bin: 1, so: '123456' })).st, 400); assert.equal((await goi('nganhang/luu', { bin: MB, so: '12 a' })).st, 400); assert.equal((await goi('nganhang/luu', { bin: MB, so: "1234'; drop" })).st, 400);
});
test('sửa số, sửa tên thì Zalo đổi theo; trùng số khác thì báo', async () => {
  const L = (await goi('nganhang')).j.tk, x = L.find(t => t.so === '19031234567890'); let r = await goi('nganhang/luu', { id: x.id, bin: TCB, so: '19030000000001', ten: x.ten, ghi: 'Công trình', zalo: ['z2'] }); assert.equal(r.j.loi, undefined); assert.equal(z.S.nh.find(b => b.account_id === 502).bank_number, '19030000000001'); assert.equal(r.j.tk.find(t => t.id === x.id).ghi, 'Công trình');
  assert.equal((await goi('nganhang/luu', { id: x.id, bin: VCB, so: '0071001234567' })).st, 409); assert.equal((await goi('nganhang/luu', { id: 99999, bin: VCB, so: '0071001234567' })).st, 404);
});
test('mặc định chỉ một cái, đặt lại được, bỏ được', async () => {
  const L = (await goi('nganhang')).j.tk, x = L.find(t => t.so === '0903123456'); let r = (await goi('nganhang/md', { tk: x.id })).j; assert.equal(r.tk[0].id, x.id); assert.deepEqual(r.tk.map(t => t.md), [1, 0, 0, 0]); r = (await goi('nganhang/md', { tk: x.id, on: false })).j; assert.ok(r.tk.every(t => !t.md)); await goi('nganhang/md', { tk: x.id });
});
test('xoá trên điện thoại: cái lấy từ Zalo biến mất, cái tự thêm trong app ở lại; thêm lại thì ghi chú còn nguyên', async () => {
  const cat = z.S.nh.filter(b => b.account_id === 502 || b.bank_number === '88889999'); z.S.nh = z.S.nh.filter(b => !cat.includes(b)); let r = (await goi('nganhang/zalo', { moi: true })).j; assert.ok(!r.tk.some(t => t.so === '19030000000001')); assert.deepEqual(r.tk.find(t => t.so === '88889999').zalo, []);
  z.S.nh.push(...cat); r = (await goi('nganhang/zalo', { moi: true })).j; assert.equal(r.tk.find(t => t.so === '19030000000001').ghi, 'Công trình'); assert.deepEqual(r.tk.find(t => t.so === '88889999').zalo, ['z2']);
  z.S.nh.find(b => b.account_id === 502).bank_number = '19030000000002'; r = (await goi('nganhang/zalo', { moi: true })).j; assert.equal(r.tk.find(t => t.ghi === 'Công trình').so, '19030000000002', 'sửa số trên điện thoại'); assert.equal(r.tk.length, 4);
});
test('Zalo trả thiếu hay trả lạ thì không đụng gì tới danh sách', async () => {
  const cu = (await goi('nganhang')).j.tk; z.S.nhTong = 9; let r = (await goi('nganhang/zalo', { moi: true })).j; assert.match(r.loi, /chưa trả đủ/); assert.deepEqual(r.tk, cu); z.S.nhTong = undefined;
  z.S.nhLa = 1; r = (await goi('nganhang/zalo', { moi: true })).j; z.S.nhLa = 0; assert.match(r.loi, /dạng lạ/); assert.deepEqual(r.tk, cu);
  z.S.nhSo = 1; r = (await goi('nganhang/zalo', { moi: true })).j; z.S.nhSo = 0; assert.equal(r.loi, undefined); assert.equal(r.tk.length, cu.length, 'danh sách nhiều trang');
});
test('bỏ khỏi app mà để lại bên Zalo, xoá cả hai nơi, hoàn tác', async () => {
  let L = (await goi('nganhang')).j.tk, x = L.find(t => t.ghi === 'Công trình'), r = await goi('nganhang/xoa', { tk: x.id }); assert.equal(r.j.tk.length, L.length - 1); assert.ok(z.S.nh.some(b => b.account_id === 502)); r = (await goi('nganhang/zalo', { moi: true })).j; assert.ok(!r.tk.some(t => t.so === x.so), 'lần đọc sau không tự thêm lại');
  r = (await goi('nganhang/luu', { bin: x.bin, so: x.so, ten: x.ten, ghi: x.ghi })).j; assert.equal(r.tk.length, L.length); assert.equal(r.co, 0);
  x = r.tk.find(t => t.so === x.so); r = (await goi('nganhang/xoa', { tk: x.id, zalo: true })).j; assert.ok(!z.S.nh.some(b => b.account_id === 502)); assert.deepEqual(r.cu, { bin: x.bin, so: x.so, ten: x.ten, ghi: x.ghi, md: false, zalo: ['z2'] }); r = (await goi('nganhang/luu', r.cu)).j; assert.deepEqual(r.tk.find(t => t.id === r.id).zalo, ['z2']); assert.ok(z.S.nh.some(b => b.bank_number === x.so));
  const md = r.tk.find(t => t.so === '0071001234567'); r = await goi('nganhang/xoa', { tk: md.id, zalo: true }); assert.equal(r.st, 502); assert.match(JSON.stringify(r.j), /không cho xoá tài khoản đang là mặc định/); assert.ok((await goi('nganhang')).j.tk.some(t => t.id === md.id)); assert.equal((await goi('nganhang/xoa', { tk: 99999 })).st, 404);
});
test('đang tắt gửi: danh sách trong app vẫn sửa được, không đụng tới Zalo', async () => {
  await goi('set', { gui: false }); const k = z.lenh.length; assert.equal((await goi('nganhang', { id: AN, tk: [1] })).st, 403); assert.equal((await goi('nganhang/luu', { bin: MB, so: '555666777', zalo: ['z2'] })).st, 403); const r = (await goi('nganhang/luu', { bin: MB, so: '555666777' })).j; assert.deepEqual(r.zalo, []); assert.equal((await goi('nganhang/xoa', { tk: r.id, zalo: true })).st, 403); assert.equal((await goi('nganhang/xoa', { tk: r.id })).st, 200); assert.equal(z.lenh.length, k); await goi('set', { gui: true });
});
test('gợi ý số từng gửi: chỉ tin mình gửi, bỏ số đã lưu, bỏ trò chuyện đang ẩn, thẻ đọc xong sau vẫn vào', async () => {
  const { kho } = A, them = (id, conv, stk, o = {}) => kho.q("INSERT INTO msg(id,conv,ts,self,kind,text,x) VALUES(?,?,?,?,'other','',?)").run(id, conv, o.ts || 1000, o.self ?? 1, JSON.stringify(o.x || { the: 'nh', nh: { ten: 'MB Bank', stk, chu: 'NCC THU', qr: o.qr ?? maQR(MB, stk) } })).lastInsertRowid, NN = A.kho.setConv({ acc: 'z2', zid: '40009', type: 0, name: 'Ẩn' });
  them('z2:s1', AN, '111122223333', { ts: 5000 }); them('z2:s2', AN, '111122223333', { ts: 6000 }); them('z2:s3', AN, '999900001111', { self: 0 }); them('z2:s4', AN, '0903123456'); them('z2:s5', NN, '444455556666'); them('z2:s6', AN, '12312312', { qr: '' }); const cho = them('z2:s7', AN, '', { x: { the: 'nh' } });
  await A.kho.q('UPDATE conv SET kin=1 WHERE id=?').run(NN); await goi('nganhang'); const g = await doi(async () => { const l = (await goi('nganhang')).j.goiY; return l.length > 1 && l; }); assert.deepEqual(g.map(x => [x.so, x.nh, x.ten, x.lan]), [['111122223333', 'MB Bank', 'NCC THU', 2], ['12312312', 'MB Bank', 'NCC THU', 1]]);
  kho.q('UPDATE msg SET x=? WHERE r=?').run(JSON.stringify({ the: 'nh', nh: { ten: 'ACB', stk: '777788889999', chu: 'B', qr: '' } }), cho); await goi('nganhang'); await doi(async () => (await goi('nganhang')).j.goiY.some(x => x.so === '777788889999' && x.bin === 970416));
  let r = (await goi('nganhang/xoa', { goi: { bin: MB, so: '111122223333' } })).j; assert.ok(!r.goiY.some(x => x.so === '111122223333')); r = (await goi('nganhang/xoa', { goi: { bin: MB, so: '111122223333' }, on: false })).j; assert.ok(r.goiY.some(x => x.so === '111122223333'));
});
test('mã QR của một tài khoản: có đăng nhập mới xem được, sai dạng thì không vẽ', async () => { const r = await fetch(`${U}/q/b970436-0071001234567`, { headers: { cookie: ck } }); assert.equal(r.status, 200); assert.equal(r.headers.get('content-type'), 'image/svg+xml'); assert.match(await r.text(), /^<svg /); assert.notEqual((await fetch(`${U}/q/b970436-0071001234567`, { redirect: 'manual' })).status, 200); assert.equal((await fetch(`${U}/q/b970436-a%20b`, { headers: { cookie: ck } })).status, 404); });
test('nick không làm được phần Zalo: vẫn dùng được danh sách của app', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-')), kho = new Kho(dir), nh = new NganHang({ kho, nick: { z1: { coNganHang: false } } }); assert.deepEqual(nh.nickCo(), []); assert.equal(await nh.dongBo('z1', 0), false); const { tk } = nh.luu({ bin: VCB, so: '123456', ten: 'a', md: true }); assert.equal(tk.md, 1); assert.equal(await nh.dua(tk.id, ['z1']), ''); await nh.xoa(tk.id, false); assert.deepEqual(nh.ds(), []); kho.close(); fs.rmSync(dir, { recursive: true, force: true });
});
