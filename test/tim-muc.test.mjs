// Ô tìm chia mục như Zalo: Người và nhóm, Tin nhắn, Tệp, Chữ trong tệp.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { dung } from '../server.mjs';
import { choHay, moiDoan, phang1, trich } from '../lib/tim-muc.mjs';
import { words } from '../lib/norm.mjs';
import { botGia, claudeGia, N, PNG } from './gia.mjs';

let A, B, U, ck, data; const T = new Date().setHours(12, 0, 0, 0), G = 'z2:1:880', G2 = 'z2:1:881', AN = 'z2:0:4101', KIN = 'z2:0:4102', M = 'm1:2:thu1', r = {};
const goi = async k => { const q = await fetch(`${U}/api/${k}`, { headers: { cookie: ck, 'x-mm': '1' } }); return { st: q.status, j: await q.json().catch(() => null) }; };
const tim = async o => { const { st, j } = await goi(`tim?${new URLSearchParams(o)}`); assert.equal(st, 200, JSON.stringify(j)); return j; }, R = l => l.map(m => (m.i ? `${m.r}.${m.i}` : m.r));
let n = 0; const tin = (conv, ngay, uid, who, kind, text, x = {}) => A.kho.add({ id: `${conv.slice(0, 2)}:t${++n}`, conv, ts: T - ngay * N - n * 1000, uid, who, self: !uid, kind, text, x });
before(async () => {
  B = botGia(); data = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-'));
  A = await dung({ data, bot: B.dir, port: 0, claude: claudeGia, log: () => {}, nen: false, hoan: 100, nhip: 60, tep: { fetchFn: async () => new Response(PNG, { headers: { 'content-type': 'image/png' } }) } }); await A.xong; U = `http://127.0.0.1:${A.port}`;
  const q = await fetch(`${U}/api/vao`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-mm': '1' }, body: '{"mk":"mat-khau-thu"}' }); ck = q.headers.get('set-cookie').split(';')[0]; const { kho } = A;
  kho.q("UPDATE acc SET who='toi@cty.vn' WHERE id='m1'").run();
  for (const [acc, zid, type, name] of [['z2', '880', 1, 'Dự án Nhà Xanh'], ['z2', '881', 1, 'Nhà Xanh nội bộ'], ['z2', '4101', 0, 'Chú Tám'], ['z2', '4102', 0, 'Xanh Bí Mật'], ['z2', '4103', 0, 'Lê Xanh'], ['m1', 'thu1', 2, 'Hợp đồng Nhà Xanh']]) kho.setConv({ acc, zid, type, name });
  kho.ng.dat('z2', '4101', 'Chú Tám', 'Trần Văn Xanh'); kho.ng.dat('z2', '4104', 'Phạm Lan Xanh', 'Phạm Lan Xanh'); kho.ng.dat('z2', '4105', 'Người Trong Nhóm Kín Xanh', 'Người Trong Nhóm Kín Xanh'); kho.setTV(G, ['4101', '4104'], '4104');
  r.t1 = tin(G, 1, '4104', 'Phạm Lan Xanh', 'text', 'Anh xem báo giá cáp điện giúp em'); r.t2 = tin(G, 2, '4101', 'Chú Tám', 'text', 'Giá này báo lại rồi'); r.t3 = tin(G, 3, '', '', 'text', 'Chào cả nhà'); r.t4 = tin(AN, 4, '4101', 'Chú Tám', 'text', `${'Dạ em gửi anh thông tin công trình. '.repeat(8)}Báo giá mới ở cuối thư`);
  r.kin = tin(KIN, 0, '4102', 'Xanh Bí Mật', 'text', 'báo giá bí mật'); r.fkin = tin(KIN, 0, '4102', 'Xanh Bí Mật', 'file', 'Báo giá mật.pdf', { name: 'Báo giá mật.pdf' }); kho.addChu(r.fkin, 'báo giá mật trong tệp'); kho.q("UPDATE conv SET kin=1 WHERE id=? OR acc='z1'").run(KIN); /* tin có sẵn của kho giả nằm ở z1, cất đi cho dễ đếm */
  r.f1 = tin(G, 1, '4104', 'Phạm Lan Xanh', 'file', 'Báo giá máy bơm.pdf', { name: 'Báo giá máy bơm.pdf', size: 900 }); r.f2 = tin(G2, 5, '4101', 'Chú Tám', 'file', 'Khối lượng.xlsx', { name: 'Khối lượng.xlsx', size: 1200 }); r.f3 = tin(G, 6, '', '', 'file', 'BaoCao.docx', { name: 'BaoCao.docx', size: 10 });
  kho.addChu(r.f1, `[Trang 1] Công ty Thử Nghiệm\n[Trang 2] Điều khoản chung\n[Trang 3] Bảng HỢP ĐỒNG kinh tế số 12, đơn giá theo báo giá đợt 2`); kho.addChu(r.f2, `[Sheet Tổng hợp]\nSTT | Tên | Giá\n[Sheet Cáp điện]\n1 | Cáp CXV 4x120 | 250 | 1.250.000\n2 | Cáp CXV 4x95 | 100 | 980.000\n3 | Ống HDPE | 40 | 12.000`);
  r.a1 = tin(G, 2, '4101', 'Chú Tám', 'photo', '', {}); kho.addChu(r.a1, 'Phiếu giao hàng\nCáp CXV 4x120 số lượng 30'); r.v1 = tin(G, 1, '4101', 'Chú Tám', 'voice', '', { dur: 3000 }); kho.addChu(r.v1, 'alo mai chở cáp CXV tới công trường nhé');
  r.m1 = tin(M, 1, 'Hoa.Le@ncc.vn', 'Lê Thị Hoa', 'mail', 'Kính gửi anh, em gửi hợp đồng và báo giá Nhà Xanh', { sub: 'Hợp đồng Nhà Xanh', from: 'Hoa.Le@ncc.vn', to: ['toi@cty.vn'], files: [{ name: 'Phụ lục.docx' }, { name: 'Hợp đồng 12.pdf' }, { name: 'logo.png' }] }); kho.addChu(r.m1, '[Tệp 1]\nPhụ lục điều khoản thanh toán\n[Tệp 2]\n[Trang 1] Hợp đồng mua bán\n[Trang 2] Phạt chậm giao hàng 8 phần trăm');
  r.m2 = tin(M, 2, 'hoa.le@ncc.vn', 'Lê Thị Hoa', 'mail', 'Chào anh', { sub: 'Hợp đồng Nhà Xanh', from: 'hoa.le@ncc.vn', files: [{ name: 'a.pdf' }, { name: 'b.pdf' }] }); kho.addChu(r.m2, 'chữ không rõ của tệp nào, bơm chữa cháy'); for (const a of ['z2', 'm1']) kho.tinhLai(a);
});
after(async () => { await A.tat(); for (const d of [B.dir, data]) fs.rmSync(d, { recursive: true, force: true }); });

test('mục Tất cả: mỗi mục đúng thứ của nó, trò chuyện ẩn không lộ ở mục nào', async () => {
  const d = await tim({ q: 'bao gia' }); assert.deepEqual(R(d.tin.ds).sort(), [r.t1, r.t4, r.m1].sort(), 'cụm chữ đứng liền nhau mới lấy'); assert.deepEqual([d.tin.n, d.tin.roi, d.tep.roi], [3, 1, 0]); assert.deepEqual(R((await tim({ q: 'bao gia', roi: 1 })).tin.ds).sort(), [r.t1, r.t2, r.t4, r.m1].sort()); assert.deepEqual(R(d.tep.ds), [r.f1]); assert.deepEqual(R(d.chu.ds), [r.f1]); assert.equal(d.chu.ds[0].trang, 3); assert.equal(d.chu.ds[0].khop, 'báo giá'); assert.ok(!JSON.stringify(d).includes('mật')); assert.deepEqual(d.nguoi, { n: 0, ds: [] });
  const x = await tim({ q: 'xanh' }); assert.ok(!JSON.stringify(x).includes('Bí Mật') && !JSON.stringify(x).includes('Nhóm Kín')); assert.deepEqual(await tim({ q: '  ' }), { nguoi: { n: 0, ds: [] }, tin: { n: 0, ds: [] }, tep: { n: 0, ds: [] }, chu: { n: 0, ds: [] } });
  const m = await tim({ q: 'x' }); assert.deepEqual([m.mot, m.tin.n, m.tep.n, m.chu.n, m.nguoi.n > 0], [1, 0, 0, 0, true], 'mới một chữ cái thì chỉ tìm người, nhóm');
  const c = await tim({ q: 'gia bao', muc: 'tin' }); assert.deepEqual([c.ds.length, c.roi], [4, 0], 'không có chỗ nào liền nhau thì lấy luôn chỗ nằm rời'); const t = await tim({ q: 'bao gia', muc: 'tin' }); assert.deepEqual([t.ds.length, t.roi, t.het], [3, 1, true]);
});
test('người và nhóm: tên mình đặt, tên Zalo gốc, người chỉ gặp trong nhóm, người viết mail', async () => {
  const { n, ds } = await tim({ q: 'xanh', muc: 'nguoi' }), t = Object.fromEntries(ds.map(x => [x.ten || x.name, x])); assert.equal(n, ds.length); assert.deepEqual(Object.keys(t).sort(), ['Chú Tám', 'Dự án Nhà Xanh', 'Lê Xanh', 'Nhà Xanh nội bộ', 'Phạm Lan Xanh']);
  assert.equal(t['Chú Tám'].gz, 'Trần Văn Xanh'); assert.deepEqual(t['Phạm Lan Xanh'].nhom, ['Dự án Nhà Xanh']); assert.equal(t['Phạm Lan Xanh'].k, 'ng'); assert.equal(t['Dự án Nhà Xanh'].sl, 2); assert.equal(ds.at(-1).ten, 'Phạm Lan Xanh', 'người chưa nhắn riêng đứng sau'); assert.equal(ds.findIndex(x => x.name === 'Lê Xanh'), 3, 'có trong danh bạ mà chưa có tin thì đứng sau người đang trò chuyện');
  const h = await tim({ q: 'le hoa', muc: 'nguoi' }); assert.deepEqual(h.ds.map(x => [x.k, x.ten, x.dc, x.acc]), [['mail', 'Lê Thị Hoa', 'hoa.le@ncc.vn', 'm1']]); assert.deepEqual((await tim({ q: 'toi@cty', muc: 'nguoi' })).ds, [], 'không kể địa chỉ của mình'); assert.deepEqual((await tim({ q: 'xanh', muc: 'nguoi', acc: 'm1' })).ds, []);
});
test('tin nhắn: chỉ khớp tên người gửi thì không tính, đoạn dài thì đưa chỗ khớp ra trước, lời nói trong tin thoại', async () => {
  const d = await tim({ q: 'lan', muc: 'tin' }); assert.deepEqual(d.ds, []); assert.deepEqual(R((await tim({ q: 'lan bao gia', muc: 'tin' })).ds), [r.t1]);
  const dai = (await tim({ q: 'bao gia', muc: 'tin' })).ds.find(m => m.r === r.t4); assert.match(dai.text, /^….*Báo giá mới ở cuối thư$/); const v = (await tim({ q: 'cxv', muc: 'tin' })).ds; assert.deepEqual([v.length, v[0].r, v[0].nghe], [1, r.v1, 1]); assert.deepEqual(R((await tim({ q: 'bao gia', muc: 'tin', loai: 'thu' })).ds), [r.m1]);
});
test('tệp: theo tên, lọc loại, tệp kèm thư chỉ lấy tệp có tên khớp', async () => {
  const d = await tim({ q: 'hop dong', muc: 'tep' }); assert.deepEqual(R(d.ds), [`${r.m1}.1`]); assert.equal(d.ds[0].ten, 'Hợp đồng 12.pdf'); assert.deepEqual(d.kieu, [{ k: 'pdf', n: 1 }]); assert.deepEqual(R((await tim({ q: 'bao', muc: 'tep' })).ds), [r.f1, r.f3]); assert.deepEqual(R((await tim({ q: 'bao', muc: 'tep', loai: 'word' })).ds), [r.f3]); assert.equal((await tim({ q: 'bao', muc: 'tep', loai: 'word' })).n, 2);
});
test('chữ trong tệp: trang, sheet, đúng tệp trong thư, ảnh; chữ nằm rời thì để sau', async () => {
  const c = await tim({ q: 'cxv 4x120', muc: 'chu' }); assert.deepEqual(R(c.ds), [r.a1, r.f2]); assert.equal(c.ds[1].sheet, 'Cáp điện'); assert.match(c.ds[0].doan, /Cáp CXV 4x120/); assert.deepEqual(R((await tim({ q: 'cxv 4x120', muc: 'chu', loai: 'tep' })).ds), [r.f2]); assert.deepEqual(R((await tim({ q: 'cxv 4x120', muc: 'chu', loai: 'anh' })).ds), [r.a1]);
  const m = (await tim({ q: 'phat cham giao hang', muc: 'chu' })).ds[0]; assert.deepEqual([m.r, m.i, m.ten, m.trang], [r.m1, 1, 'Hợp đồng 12.pdf', 2]); const h = (await tim({ q: 'dieu khoan thanh toan', muc: 'chu' })).ds[0]; assert.deepEqual([h.i, h.ten, h.trang], [0, 'Phụ lục.docx', undefined]);
  const k = (await tim({ q: 'chua chay', muc: 'chu' })).ds[0]; assert.deepEqual([k.r, k.i, k.nhieu, k.ten], [r.m2, undefined, 2, 'a.pdf, b.pdf']); const g = await tim({ q: 'giao hang', muc: 'chu' }); assert.equal(g.roi, 0); const roi = await tim({ q: 'dieu khoan', muc: 'chu' }); assert.equal(roi.ds.length, 2);
  const a = await tim({ q: 'bang kinh', muc: 'chu' }); assert.deepEqual(R(a.ds), [r.f1], 'không có chỗ nào liền nhau thì lấy chỗ nằm rời'); const s = (await goi(`tim/cho?r=${r.f2}&q=cxv`)).j; assert.deepEqual([s.n, s.ds.length, s.ds[0].sheet], [2, 2, 'Cáp điện']); assert.equal(s.ds[0].doan, '1 | Cáp CXV 4x120 | 250 | 1.250.000'); assert.equal((await goi(`tim/cho?r=${r.fkin}&q=bao`)).st, 403);
});
test('lọc theo người: gõ đúng tên người đó thì ra mọi thứ người đó gửi; lọc theo ngày, theo tài khoản', async () => {
  assert.deepEqual(R((await tim({ q: 'Chú Tám', muc: 'tin', nguoi: '4101' })).ds), [r.v1, r.a1, r.t2, r.t4].sort((a, b) => 0 || A.kho.q('SELECT ts FROM msg WHERE r=?').get(b).ts - A.kho.q('SELECT ts FROM msg WHERE r=?').get(a).ts)); assert.deepEqual(R((await tim({ q: 'Chú Tám', muc: 'tep', nguoi: '4101' })).ds), [r.f2]); assert.deepEqual(R((await tim({ q: 'bao gia', muc: 'tin', nguoi: '4101' })).ds), [r.t4]); assert.deepEqual(R((await tim({ q: 'bao gia', muc: 'tin', nguoi: '4101', roi: 1 })).ds), [r.t2, r.t4]);
  assert.deepEqual(R((await tim({ q: 'Lê Thị Hoa', muc: 'tin', nguoi: 'hoa.le@ncc.vn' })).ds), [r.m1, r.m2], 'địa chỉ viết hoa viết thường là một người'); const l = await tim({ q: 'bao gia', nguoi: '4101' }); assert.deepEqual([l.nguoi.n, l.tin.n, l.tin.roi], [0, 1, 1]); const t0 = new Date(T - 2 * N).setHours(0, 0, 0, 0); assert.deepEqual(R((await tim({ q: 'bao gia', muc: 'tin', tu: t0, den: t0 + N })).ds), [r.t2]); assert.deepEqual(R((await tim({ q: 'bao gia', muc: 'tin', acc: 'm1' })).ds), [r.m1]);
});
test('hai nút lọc: đếm đúng thứ của mục đang xem, chọn ai cũng ra đúng ngần ấy', async () => {
  const loc = async o => (await goi(`tim/loc?${new URLSearchParams(o)}`)).j.ds, q = 'bao gia';
  for (const muc of ['tin', 'tep', 'chu']) { const l = await loc({ q, muc, can: 'nguoi' }); assert.ok(l.length, muc); assert.ok(!l.some(x => /Bí Mật/.test(x.ten))); for (const x of l) assert.equal((await tim({ q, muc, nguoi: x.k })).ds.length, x.n, `${muc} ${x.k}`); }
  assert.deepEqual((await loc({ q, muc: 'tin', can: 'nguoi' })).map(x => [x.ten, x.n]).sort(), [['Chú Tám', 1], ['Lê Thị Hoa', 1], ['Phạm Lan Xanh', 1]]); assert.deepEqual((await loc({ q, muc: 'tin', can: 'nguoi', roi: 1 })).find(x => x.ten === 'Chú Tám').n, 2); assert.deepEqual(Object.values(await loc({ q, muc: 'tin', can: 'ngay' })).reduce((a, b) => a + b, 0), 3); assert.deepEqual((await loc({ q: 'gia bao', muc: 'tin', can: 'nguoi' })).length, 3, 'chỉ có chỗ nằm rời thì đếm chỗ nằm rời'); assert.deepEqual((await loc({ q, muc: 'tin', loai: 'thu', can: 'nguoi' })).map(x => x.n), [1]); assert.deepEqual(await loc({ q: 'khongco', muc: 'tin', can: 'nguoi' }), []);
});
test('nhiều tin cùng một giây: sang trang không rớt, không lặp', async () => {
  const c = 'z2:1:882'; A.kho.setConv({ acc: 'z2', zid: '882', type: 1, name: 'Nhóm chép' }); const co = Array.from({ length: 95 }, (_, i) => A.kho.add({ id: `z2:q${i}`, conv: c, ts: T - 9 * N, uid: '4101', who: 'Chú Tám', kind: 'text', text: `kiểm kê ${i}`, x: {} })); const ra = []; let p = {}, d; do { d = await tim({ q: 'kiem ke', muc: 'tin', ...p }); ra.push(...R(d.ds)); p = { truoc: d.ds.at(-1)?.ts, r: d.ds.at(-1)?.r }; } while (!d.het); assert.equal(ra.length, 95); assert.deepEqual(new Set(ra), new Set(co));
});
test('đoạn quanh chỗ khớp: giữ nguyên vị trí, ưu tiên chữ nằm liền nhau', () => {
  const t = 'Giá thép đợt này. Báo cáo ngày. Đơn BÁO GIÁ số 5'; assert.equal(phang1(t).length, t.length); const v = choHay(phang1(t), words('báo giá')); assert.deepEqual([t.slice(v.p, v.p + v.n), v.lien], ['BÁO GIÁ', true]); assert.equal(phang1('한글 báo').length, '한글 báo'.length); assert.equal(trich('không có gì', ['xyz']), null); assert.equal(trich('khoản toàn', ['oan']), null, 'phải khớp từ đầu một từ');
  const m = moiDoan(`[Trang 1] ${'chữ '.repeat(100)}cáp điện A ${'chữ '.repeat(100)}\n[Trang 2] cáp điện B`, words('cap dien')); assert.deepEqual([m.n, m.ds.map(x => x.trang)], [2, [1, 2]]);
});
