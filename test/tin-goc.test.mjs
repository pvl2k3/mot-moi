// Việc của bot nối về đúng người, đúng tin; tin cũ không ghi loại đọc ra đúng kiểu; trợ lý tìm được tên viết liền viết rời và đọc tin mới nhất.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Kho } from '../lib/kho.mjs';
import { GocViec } from '../lib/goc-viec.mjs';
import { TheZalo } from '../lib/the-zalo.mjs';
import { TroLy } from '../lib/ai.mjs';
import { TraCuu } from '../lib/tra-cuu.mjs';
import { Viec } from '../lib/viec.mjs';
import { docTin, gioThu, motBan } from '../lib/norm.mjs';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-goc-')), khos = []; let D = 0; after(() => { for (const k of khos) k.close(); fs.rmSync(dir, { recursive: true }); });
const dung = () => { const kho = new Kho(path.join(dir, String(++D))); khos.push(kho); kho.q("INSERT INTO acc(id,kind,name,who,src,ai) VALUES('z1','zalo','Zalo 1','Phát','bot',1)").run(); let n = 0; const t = Date.now(); return { kho, t, conv: (zid, name, type = 0) => kho.setConv({ acc: 'z1', zid, type, name }), tin: (c, text, phut, o = {}) => kho.add({ id: `${c}:${++n}`, conv: c, ts: t - phut * 6e4, uid: '9', who: o.self ? 'Phát' : 'Tài', kind: 'text', text, ...o }) }; };

test('hai người tên bỏ dấu giống nhau: việc nối theo câu gốc, không nhảy nhầm người', async () => {
  const { kho, t, conv, tin } = dung(), tien = conv('111', 'Dang Tien'), tienK = conv('222', 'Đặng Tiền'), nhom = conv('333', 'Tổ vật tư', 1), doi = conv('444', 'Tường Vy Kế Toán'); kho.q("INSERT INTO ten(acc,uid,name) VALUES('z1','444','Vy Tường')").run();
  tin(tienK, 'mai anh ghé văn phòng ký giấy nha', 100); const a = tin(tien, 'em kiểm giúp anh khối lượng thép tầng hai với', 90, { who: 'Dang Tien' }), b = tin(nhom, 'nhờ em xuất kho 20 cuộn dây điện cho đội Bình', 80, { who: 'Dang Tien' }), c = tin(doi, 'anh gửi em hoá đơn tháng mười nhé', 70, { who: 'Vy Tường' }); tin(tien, 'ok', 5, { who: 'Dang Tien' });
  const v = (id, o) => ({ id, title: 'x', status: 'open', createdAt: t - 60 * 6e4, ...o }), its = [v(1, { conv: 'Dang Tien', from: 'Dang Tien', quote: 'em kiểm giúp anh khối lượng thép tầng hai với' }), v(2, { conv: 'Dang Tien', from: 'Dang Tien' }), v(3, { conv: 'Tổ vật tư', from: 'Dang Tien', quote: 'Dang Tien: nhờ em xuất kho 20 cuộn dây điện cho đội Bình' }), v(4, { conv: 'Vy Tường', from: 'Vy Tường', quote: 'anh gửi em hoá đơn tháng mười nhé' }), v(5, { conv: 'Không Có Ai', quote: 'câu này không có trong kho nào hết' }), v(6, { conv: '[Zalo] Đặng Tiền', quote: '' })];
  for (const x of its) kho.q('INSERT INTO viec(id,title,st,created,updated) VALUES(?,?,?,?,?)').run(`bot:${x.id}`, x.title, 'mo', t, t); const G = new GocViec(kho, 'z1'); assert.equal(await G.chay(its), 6); const ra = i => { const x = kho.q('SELECT conv,r FROM viec WHERE id=?').get(`bot:${i}`); return [x.conv, x.r]; };
  assert.deepEqual([1, 2, 3, 4, 5, 6].map(ra), [[tien, a], [tien, null], [nhom, b], [doi, c], [null, null], [tienK, null]]); assert.equal(await G.chay(its), 0, 'đã dò thì thôi');
  const d = tin(doi, 'em gửi lại bảng lương tháng này nha anh', 65, { who: 'Vy Tường' }), its2 = [v(11, { conv: 'Chị Vy', from: 'Vy Tường', quote: 'anh gửi em hoá đơn tháng mười nhé' }), v(12, { conv: 'Chị Vy', from: 'Vy Tường', quote: 'em gửi lại bảng lương tháng này nha anh' }), v(13, { conv: 'Chị Vy', from: 'Chị Vy', quote: 'câu đã bị sửa mất rồi' })]; for (const x of its2) kho.q('INSERT INTO viec(id,title,st,created,updated) VALUES(?,?,?,?,?)').run(`bot:${x.id}`, 'x', 'mo', t, t);
  await G.chay([...its, ...its2]); assert.deepEqual([11, 12, 13].map(ra), [[doi, c], [doi, d], [doi, null]], 'tên gọi riêng của bot: học từ các việc khác'); its[0].quote = 'ok'; assert.equal(await G.chay(its), 1); assert.equal(await G.chay(its.slice(0, 1)), 0);
});
test('tin cũ không ghi loại: cuộc gọi, thông báo nhóm, danh thiếp, ảnh có chữ, tệp', () => {
  const P = o => JSON.stringify(o), k = c => { const d = docTin(c, ''); return [d.kind, d.text]; };
  assert.equal(k({ action: 'recommened.calltime', title: 'sendBubbleMessage', href: '', params: P({ duration: 65, isCaller: 1 }) })[0], 'call'); assert.equal(k({ action: 'recommened.misscall', title: 'Missed call', params: P({ calltype: 0 }) })[0], 'call');
  const h = docTin({ action: 'msginfo.actionlist', title: '', params: P({ msg: { vi: '%1$s đã thêm %2$s vào nhóm' }, highLightsV2: [{ dpn: 'Tài' }, { dpn: 'Vy' }] }) }, ''); assert.deepEqual([h.kind, h.text, h.x.ht], ['other', 'Tài đã thêm Vy vào nhóm', 1]);
  assert.deepEqual(k({ title: 'mặt bằng tầng 2', href: 'https://photo-stal-1.zdn.vn/a/b.jpg', thumb: 'https://photo-stal-1.zdn.vn/a/c.jpg', params: P({ width: 100, height: 50 }) }), ['photo', 'mặt bằng tầng 2']); assert.equal(k({ title: '', params: P({ custom_message: '', original_type: 1 }) })[0], 'undo');
  assert.deepEqual(k('chữ thường'), ['text', 'chữ thường']); assert.match(gioThu(Date.parse('2026-12-22T08:27:00+07:00')), /^T3 22\/12\/2026 08:27$/); assert.match(gioThu(Date.parse('2026-12-27T00:05:00+07:00')), /^CN 27\/12\/2026 00:05$/);
});
test('hai tài khoản cùng ở một nhóm: mỗi tin chỉ đọc một lần, giữ bản biết đó là mình gửi', () => {
  const m = (r, conv, ts, who, self, text, kind = 'text') => ({ r, conv, ts, who, self, text, kind }), T = 1e12, L = [m(1, 'z1:1:9', T, '', 1, 'em gửi bill'), m(2, 'z2:1:9', T + 100, 'Phát', 0, 'em gửi bill'), m(3, 'z2:1:9', T + 5000, 'Vy', 0, 'ok'), m(4, 'z1:1:9', T + 5000, 'Vy', 0, 'ok'), m(5, 'z1:0:4', T + 5000, 'Vy', 0, 'ok'), m(6, 'z1:1:9', T + 60000, 'Vy', 0, 'ok')];
  assert.deepEqual(motBan(L).map(x => x.r), [1, 3, 5, 6]); assert.deepEqual(motBan([...L].reverse()).map(x => x.r), [6, 5, 4, 1]);
});
test('đọc lại một lần các tin cũ bị hiện sai kiểu', async () => {
  const { kho, conv, tin } = dung(), c = conv('1', 'Tài'), P = JSON.stringify, r = tin(c, 'sendBubbleMessage', 50), r2 = tin(c, 'bình thường', 40), r3 = tin(c, 'cuối', 30); const goc = (r, o) => kho.q('INSERT INTO goc(r,cli,type,c) VALUES(?,?,?,?)').run(r, '1', '', P(o)); goc(r, { action: 'recommened.calltime', title: 'sendBubbleMessage', params: P({ duration: 65, isCaller: 1 }) }); goc(r2, { title: 'bình thường' }); assert.ok(r3);
  const X = new TheZalo({ kho, log: () => {} }); assert.equal(await X.vaKieu(2, 0), 1); assert.deepEqual([r, r2].map(i => kho.q('SELECT kind FROM msg WHERE r=?').get(i).kind), ['call', 'text']); assert.equal(await X.vaKieu(2, 0), 0); assert.ok(kho.get('va.kieu').xong);
});
test('trợ lý: gõ tên viết liền vẫn ra nhóm viết rời, đọc tới tin chốt mới nhất, thấy cả câu được trích', async () => {
  const { kho, t, conv, tin } = dung(), g = conv('10', 'ABC- Đông Phong Điện (tủ điện)', 1), k = conv('11', 'Phong Lan'); tin(k, 'chào', 10); const dau = tin(g, 'tủ điện khoảng 25/12 giao nha anh', 9000); for (let i = 0; i < 60; i++) tin(g, `trao đổi ${i}`, 8000 - i * 10); const hoi = tin(g, 'dongphongdien ơi khi nào hàng về', 3010, { self: 1 }), chot = tin(g, 'chốt 29/12 nha anh', 3000, { reply: { who: 'Phát', text: 'khi nào hàng về', g: '', t: t, k: 'text' } });
  kho.tinhLai1(g); kho.tinhLai1(k); const viec = new Viec({ kho }), tl = new TroLy({ kho, viec, claude: { co: true }, log: () => {} }); assert.deepEqual(kho.cachViet('dongphongdien'), ['dong phong dien']); assert.ok(kho.cachViet('Đông Phong').includes('dongphong')); const tc = new TraCuu({ kho, than: (m, u, d) => tl.loi(m, u, d), tenNguon: a => tl.tenNguon(a) }); await tc.nap(); assert.equal(tc.nguoi('dongphongdien')[0].id, g); assert.equal(tc.nguoi('công ty Đông Phong')[0].id, g); assert.deepEqual(tc.nguoi('nhóm công ty'), []); assert.equal(tc.nguoi('Phong Lan')[0].id, k);
  await tc.dau({ loai: 'tim', tu_khoa: ['dongphongdien giao hàng'], hoi_thoai: [] }, 'dongphongdien giao hàng ngày mấy'); tc.in(); const co = new Map(tc.so.map(m => [m.r, m])); assert.ok(co.has(chot) && co.has(hoi) && co.has(dau), 'đủ tin báo lần đầu và tin chốt sau cùng'); const s = tl.than(co.get(chot)); assert.match(s, /^(T[2-7]|CN) \d\d\/\d\d\/\d{4}/); assert.match(s, /\(trả lời Phát: "khi nào hàng về"\) chốt 29\/12/);
});
