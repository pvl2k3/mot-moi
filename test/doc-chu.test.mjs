// Ghép hai máy đọc chữ trong ảnh, và đọc lại một lần những ảnh đã đọc từ đời máy trước.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ghep, khucHut } from '../lib/ocr.mjs';
import { Soi } from '../lib/soi.mjs';
import { Kho } from '../lib/kho.mjs';

const thay = (p, t) => { const k = khucHut(p, t); return k && [[...p].slice(k[0], k[1]).join('').trim(), [...t].slice(k[2], k[3]).join('').trim()]; };
test('khúc khác màu mà Tesseract bỏ sót thì chỉ ra đúng chỗ, tròn từ', () => {
  assert.deepEqual(thay('Mo trang motmoi.vn de xem', 'Mở trang để xem'), ['motmoi.vn', '']); assert.deepEqual(thay('Da cap nhat xong ban moi', 'Đã cập nhật xong bản mới'), null); assert.equal(khucHut('ngan', 'ngắn'), null);
  const [p, t] = ['Noi kho hang vao app : tu sang nay', 'Nối app : từ sáng nay'], k = khucHut(p, t); assert.equal([...p].slice(k[0], k[1]).join('').trim(), 'kho hang vao'); assert.equal([...t].slice(0, k[2]).join('').trim(), 'Nối');
});
test('ghép hai bản đọc: số theo bản này, dấu theo bản kia, từ chỉ còn một hai chữ thì lấy bản đủ', () => {
  assert.equal(ghep('Don hang 1250 da giao', 'Đơn hàng 1260 đã giao'), 'Đơn hàng 1250 đã giao'); assert.equal(ghep('đ xong', 'đọc xong'), 'đọc xong'); assert.equal(ghep('xem i nhe', 'xem lại nhé'), 'xem lại nhé'); assert.equal(ghep('Tun sau', 'Tuần sau'), 'Tuần sau'); assert.equal(ghep('OK', 'OK'), 'OK');
  for (const x of ['1.500.000d', '1.500.000đc', '1.500.000đị']) assert.equal(ghep('Tong 1.500.000đ da thu', `Tổng ${x} đã thu`), 'Tổng 1.500.000đ đã thu'); assert.equal(ghep('nha so 12 da xong', 'nhà số 12 đã xong'), 'nhà số 12 đã xong');
});

const kho1 = t => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'mmdc-')), kho = new Kho(d); kho.q("INSERT INTO acc(id,kind,name) VALUES('z1','zalo','Zalo 1')").run(); const conv = kho.setConv({ acc: 'z1', zid: '70001', type: 0, name: 'An' }), r = kho.add({ id: 'z1:9001', conv, ts: Date.now(), uid: '70001', who: 'An', self: 0, kind: 'photo', text: '', x: {} }); t.after(() => { kho.close(); fs.rmSync(d, { recursive: true, force: true }); }); return { kho, r }; };
const cu = s => JSON.stringify({ w: 100, h: 50, dong: [{ x: 50, y: 20, w: 80, h: 12, g: 0, s, n: 0 }] }), dat = (kho, r, kq) => kho.q('INSERT OR REPLACE INTO ocr(r,i,st,kq,ts) VALUES(?,0,?,?,1)').run(r, 'ok', kq);
test('ảnh đọc từ đời máy trước: có người mở thì đọc lại đúng một lần, chạy nền thì dùng luôn bản cũ', async t => {
  const { kho, r } = kho1(t); let lan = 0; dat(kho, r, cu('chu cu')); const s = new Soi({ kho, log() {}, tep: { lay: async () => ({ path: 'a', mime: 'image/jpeg' }) }, may: { coAnh: true, doc: async () => { lan++; return JSON.parse(cu('chữ đọc lại đủ')); } } });
  assert.equal((await s.anh(r, 0, false)).dong[0].s, 'chu cu'); assert.equal(lan, 0); const [a, b] = await Promise.all([s.anh(r), s.anh(r)]); assert.equal(a.dong[0].s, 'chữ đọc lại đủ'); assert.equal(b, a); assert.equal(lan, 1, 'hai người mở cùng lúc vẫn một lần đọc'); await s.anh(r); assert.equal(lan, 1); assert.equal(kho.q('SELECT text FROM chu WHERE r=?').get(r).text, 'chữ đọc lại đủ', 'tìm được bằng chữ mới');
});
test('đọc lại không được (ảnh gốc đã mất, máy đọc lỗi, chưa cài máy đọc) thì vẫn có bản cũ', async t => {
  const { kho, r } = kho1(t); dat(kho, r, cu('chu cu')); const tao = (lay, doc, coAnh = true) => new Soi({ kho, log() {}, tep: { lay }, may: { coAnh, doc } });
  for (const s of [tao(async () => null, null), tao(async () => ({ path: 'a', mime: 'image/png' }), async () => { throw new Error('hỏng'); }), tao(null, null, false)]) assert.equal((await s.anh(r)).dong[0].s, 'chu cu'); assert.equal(kho.q('SELECT st FROM ocr WHERE r=?').get(r).st, 'ok');
});
