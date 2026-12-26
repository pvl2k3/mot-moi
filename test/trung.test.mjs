// Tin mình gửi có thể về app bằng hai đường: điện thoại (chỉ có mã phụ) và máy chủ Zalo (có mã chính). Đường nào tới trước cũng chỉ được hiện một lần.
import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Kho } from '../lib/kho.mjs';
import { GopTin } from '../lib/gop-tin.mjs';
import { NickZaloHet } from '../lib/zalo-het.mjs';

const T = Date.now() - 3 * 36e5, C = 'z1:0:70001', TOI = '50000', F = 'https://f9-zpc.dlfl.vn/aa/bb/';
const mo = t => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'mmtrung-')), kho = new Kho(d), log = []; kho.q("INSERT INTO acc(id,kind,name) VALUES('z1','zalo','Zalo 1')").run(); kho.setConv({ acc: 'z1', zid: '70001', type: 0, name: 'Khách An' });
  t.after(() => { try { kho.close(); } catch { /* đóng rồi */ } fs.rmSync(d, { recursive: true, force: true }); });
  const n = Object.assign(Object.create(NickZaloHet.prototype), { kho, acc: 'z1', uid: TOI, log: x => log.push(x), xinAnh() {}, hoiTen() {} }), gop = new GopTin({ kho, dir: path.join(d, 'gop'), log: x => log.push(x) });
  // Cùng một tin, dạng điện thoại gửi sang và dạng máy chủ Zalo gửi về
  const dt = (cli, chu, o = {}) => ({ msgId: '0', cliMsgId: String(T + cli), uidFrom: TOI, ts: T + cli + 1, msgType: 1, content: chu, meta: {}, ...o }), may = (id, cli, chu, o = {}) => ({ type: 0, threadId: '70001', isSelf: true, data: { msgId: String(id), cliMsgId: String(T + cli), uidFrom: TOI, idTo: '70001', ts: String(T + cli + 130), msgType: 'webchat', content: chu, ...o } });
  const con = () => kho.q('SELECT id,kind,text FROM msg WHERE conv=? AND del=0 ORDER BY ts,r').all(C).map(m => [m.id.slice(3), m.text]), cu = l => n.catCu({ type: 0, threadId: '70001', messages: l }), tim = g => n.nhanCx({ isGroup: false, threadId: '70001', data: { uidFrom: '70001', dName: 'An', ts: String(T), content: { rIcon: '/-heart', rMsg: [g] } } }, false);
  return { d, kho, n, gop, dt, may, con, cu, tim, log };
};
const PDF = { title: 'thong-so.pdf', href: `${F}7c1e55aa90d2f3b4c5d6.pdf`, params: '{"fileSize":"51200"}' };

test('lấy tin cũ từ điện thoại trước, máy chủ Zalo gửi lại sau: mỗi tin vẫn một dòng, tim không bị nhân đôi', async t => {
  const { kho, n, gop, dt, may, con, cu, tim } = mo(t);
  assert.equal(cu([dt(0, '', { msgType: 46, meta: { attachs: [PDF] } }), dt(9000, 'Đã báo giá xong'), dt(20_000, 'Chiều gửi bản ký')]), 3); tim({ gMsgID: '8003', cMsgID: String(T + 20_000), msgType: 1 });
  const L = new EventEmitter(), dem = () => kho.q('SELECT count(*) n FROM msg').get().n, sua = []; kho.on('sua', m => sua.push(m.r)); assert.equal(dem(), 3);
  for (let lan = 0; lan < 2; lan++) for (const m of [may(8001, 0, PDF, { msgType: 'share.file' }), may(8002, 9000, 'Đã báo giá xong'), may(8003, 20_000, 'Chiều gửi bản ký')]) assert.equal(n.nhan(m, false), null, 'không phải tin mới');
  tim({ gMsgID: '8003', cMsgID: String(T + 20_000), msgType: 1 }); assert.deepEqual(con(), [['8001', 'thong-so.pdf'], ['8002', 'Đã báo giá xong'], ['8003', 'Chiều gửi bản ký']]); assert.equal(sua.length, 3); assert.ok(L);
  assert.equal(kho.q('SELECT count(*) n FROM cx').get().n, 1); const g = n.goc(kho.q("SELECT r FROM msg WHERE id='z1:8003'").get().r); assert.deepEqual([g.msgId, g.cli], ['8003', String(T + 20_000)], 'trả lời, thu hồi được vì đã có mã chính');
  assert.equal(kho.q("SELECT ts FROM msg WHERE id='z1:8002'").get().ts, T + 9130); assert.equal(cu([dt(9000, 'Đã báo giá xong')]), 0, 'lấy tin cũ lần nữa cũng không thêm'); assert.equal(await gop.chay('z1'), 0); assert.equal(dem(), 3); kho.db.exec("INSERT INTO tim(tim) VALUES('integrity-check')"); assert.equal(kho.timTin({ q: 'bao gia xong' }).length, 1);
});

test('máy chủ Zalo đưa về trước, điện thoại gửi sang sau, giờ hai bên lệch hơn một phút: vẫn một dòng', t => {
  const { n, dt, may, con, cu } = mo(t); n.nhan(may(8101, 0, 'Mai em qua', { ts: String(T + 95_000) }), true); assert.equal(cu([dt(0, 'Mai em qua')]), 0); assert.deepEqual(con(), [['8101', 'Mai em qua']]);
});

test('Zalo cấp cho cùng một tin hai mã chính: giữ dòng đầu', t => {
  const { n, may, con } = mo(t); n.nhan(may(8201, 0, 'ok anh'), true); assert.equal(n.nhan(may(8299, 0, 'ok anh', { ts: String(T + 700) }), false), null); assert.deepEqual(con(), [['8201', 'ok anh']]);
});

test('hai tin khác nhau thì giữ cả hai, dù giống chữ hay gửi cùng lúc', t => {
  const { kho, n, dt, may, con, cu } = mo(t), anh = (id, ten) => may(id, 0, { title: '', href: `https://photo-stal-1.zdn.vn/a/${ten}.jpg`, params: '{}' }, { msgType: 'chat.photo' });
  cu([dt(0, 'ok')]); n.nhan(may(8301, 2000, 'ok'), true); assert.deepEqual(con().map(x => x[0]), [`c${T}`, '8301']); // gửi "ok" hai lần, mã phụ khác nhau
  n.nhan(may(8302, 5000, 'chào', { cliMsgId: '0' }), true); n.nhan(may(8303, 5500, 'chào', { cliMsgId: '0' }), true); // không có mã phụ thì không đoán
  for (const [i, ten] of [[8311, 'aaaaaaaaaaaaaaaa'], [8312, 'bbbbbbbbbbbbbbbb']]) { const m = anh(i, ten); m.data.cliMsgId = String(T + 60_000); m.data.ts = String(T + 60_000 + i); n.nhan(m, true); } assert.equal(con().length, 6, 'hai ảnh khác nhau trùng mã phụ thì vẫn là hai ảnh');
  const h = may(8320, 90_000, 'họ gửi'); Object.assign(h, { isSelf: false }); Object.assign(h.data, { uidFrom: '70001', cliMsgId: String(T) }); n.nhan(h, true); assert.equal(con().length, 7, 'tin của người khác không đụng tới tin mình'); assert.equal(kho.q('SELECT count(*) n FROM msg WHERE self=0').get().n, 1);
});

test('tin mình đã xoá trong app thì máy chủ gửi lại cũng không hiện lại', t => {
  const { kho, n, dt, may, con, cu } = mo(t); cu([dt(0, 'gửi nhầm'), dt(500, 'kế')]); kho.xoaHan(kho.q('SELECT r FROM msg WHERE id=?').get(`z1:c${T}`).r); n.nhan(may(8401, 0, 'gửi nhầm'), false); assert.deepEqual(con().map(x => x[1]), ['kế']); assert.equal(kho.q('SELECT count(*) n FROM msg').get().n, 2);
});

test('kho nhỏ đã lỡ trùng từ trước: lần mở sau tự gộp, không đợi đủ hai nghìn tin mới', async t => {
  const { kho, gop, con } = mo(t), tin = (id, dt, o = {}) => kho.add({ id: `z1:${id}`, conv: C, ts: T + dt, uid: TOI, self: 1, who: '', kind: 'text', text: 'Đã báo giá xong', ...o });
  tin(`c${T}`, 1); const a = tin('8501', 130); kho.setGoc(a, { cli: String(T), type: 'webchat' }); tin(`c${T + 9000}`, 9001, { kind: 'file', text: 'thong-so.pdf', x: { name: 'thong-so.pdf', href: PDF.href, size: 51200 } }); const b = tin('8502', 9200, { kind: 'file', text: 'thong-so.pdf', x: { name: 'thong-so.pdf', href: PDF.href, size: 51200 } }); kho.setCx(a, '70001', '/-heart', 'An'); kho.setCx(kho.q('SELECT r FROM msg WHERE id=?').get(`z1:c${T}`).r, '70001', '/-heart', 'An');
  tin('8503', 60_000, { self: 0, uid: '70001', who: 'An', text: 'oke' }); kho.set('gop:z1', { r: 4, ts: 1, n: 0 }); // bản cũ đã lướt qua các dòng này rồi
  assert.equal(await gop.chay('z1'), 2); assert.deepEqual(con().map(x => x[0]), ['8501', '8502', '8503']); assert.equal(kho.q('SELECT count(*) n FROM cx').get().n, 1); assert.equal(kho.get('gop:z1').v, 2); assert.equal(await gop.chay('z1'), 0); assert.ok(b);
});

test('dòng "tin mã hoá, mở điện thoại để xem" của chính mình thì được thay khi điện thoại gửi bản đọc được', t => {
  const { n, dt, con, cu } = mo(t); n.hongKin({ msgId: '8601', cliMsgId: String(T), uidFrom: '0', idTo: '70001', ts: String(T + 100) }, 'thu'); assert.equal(con().length, 1); assert.equal(cu([dt(0, 'nội dung thật')]), 1); assert.deepEqual(con().map(x => x[1]), ['nội dung thật']);
});
