// Tin mình gửi có thể về app bằng hai đường: điện thoại (chỉ có mã phụ) và máy chủ Zalo (có mã chính). Đường nào tới trước cũng chỉ được hiện một lần.
import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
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
  assert.equal(await gop.chay('z1'), 2); assert.deepEqual(con().map(x => x[0]), ['8501', '8502', '8503']); assert.equal(kho.q('SELECT count(*) n FROM cx').get().n, 1); assert.equal(kho.get('gop:z1').v, 3); assert.equal(await gop.chay('z1'), 0); assert.ok(b);
});

test('dòng "tin mã hoá, mở điện thoại để xem" của chính mình thì được thay khi điện thoại gửi bản đọc được', t => {
  const { n, dt, con, cu } = mo(t); n.hongKin({ msgId: '8601', cliMsgId: String(T), uidFrom: '0', idTo: '70001', ts: String(T + 100) }, 'thu'); assert.equal(con().length, 1); assert.equal(cu([dt(0, 'nội dung thật')]), 1); assert.deepEqual(con().map(x => x[1]), ['nội dung thật']);
});

test('danh thiếp, thiệp app đã đọc ra chữ thì bản trống của máy chủ không xoá mất chữ đó', t => {
  const THE = { title: '', action: 'zinstant.bankcard', params: JSON.stringify({ pcItem: { data_url: 'https://zinstant-photo.zdn.vn/a?data=html' }, customMsg: { msg: { vi: '[Tài khoản ngân hàng]' } } }) }, { kho, n, may } = mo(t), them = (id, dt, kind, text, x) => kho.add({ id: `z1:c${T + dt}`, conv: C, ts: T + dt, uid: TOI, self: 1, who: '', kind, text, x }), a = them('a', 0, 'other', 'Ngân hàng Mẫu, số 000', { the: 1 }), b = them('b', 5000, 'card', 'Bình Kho', { uid: '70009', sdt: '090' });
  n.nhan(may(8701, 0, THE, { msgType: 'chat.webcontent' }), false); n.nhan(may(8702, 5000, { title: '', description: '{}', action: 'recommened.user', params: '70009' }, { msgType: 'chat.recommended' }), false);
  const xem = r => { const m = kho.q('SELECT id,kind,text,x FROM msg WHERE r=?').get(r); return [m.id, m.kind, m.text]; }; assert.deepEqual(xem(a), ['z1:8701', 'other', 'Ngân hàng Mẫu, số 000']); assert.equal(JSON.parse(kho.q('SELECT x FROM msg WHERE r=?').get(a).x).zi, undefined, 'không bắt đọc lại'); assert.equal(xem(b)[0], 'z1:8702'); assert.equal(xem(b)[2], 'Bình Kho');
});

test('cùng mã phụ là cùng một tin, dù điện thoại đọc nhầm loại, đưa địa chỉ ảnh khác, hay lệch giờ mấy phút', async t => {
  const { kho, gop, con, n, dt, may, cu } = mo(t), anh = (ten, o = {}) => ({ title: '', href: `https://photo-stal-1.zdn.vn/a/${ten}.jpg`, params: '{}', ...o }), dong = (id, d, kind, text, x = {}, cli = 0) => { const r = kho.add({ id: `z1:${id}`, conv: C, ts: T + d, uid: TOI, self: 1, who: '', kind, text, x }); if (cli) kho.setGoc(r, { cli: String(T + cli), type: 'webchat' }); return r; };
  cu([dt(0, '', { msgType: 32, meta: { attachs: [anh('tenbenmaydienthoai')] } })]); n.nhan(may(8801, 0, anh('tenbenmaychuzalo'), { msgType: 'chat.photo' }), false); assert.deepEqual(con(), [['8801', '']]);
  const c1 = dong(`c${T + 10_000}`, 10_000, 'other', ''), c2 = dong(`c${T + 20_000}`, 20_000, 'text', 'https://vidu.vn', { url: 'https://vidu.vn' }), c3 = dong(`c${T + 30_000}`, 30_000, 'video', 'quay.mp4', {}), c4 = dong(`c${T + 40_000}`, 40_000, 'text', 'về trễ'), c5 = dong(`c${T + 50_000}`, 50_000, 'text', 'điện thoại đọc được');
  const g1 = dong('8811', 10_100, 'text', 'nội dung', {}, 10_000); dong('8812', 20_100, 'link', 'https://vidu.vn', { url: 'https://vidu.vn' }); dong('8813', 30_100, 'file', 'quay.mp4', { name: 'quay.mp4' }, 30_000); dong('8814', 40_000 + 300_000, 'text', 'về trễ', {}, 40_000); const g5 = dong('8815', 50_100, 'other', '', {}, 50_000); dong('8816', 400_000, 'text', 'cuối');
  gop.tra = id => (id === 'z1:8812' ? { cliMsgId: String(T + 20_000), msgType: 'chat.recommended', content: { href: 'https://vidu.vn' } } : null); kho.setCx(c1, '70001', '/-heart', 'An');
  assert.equal(await gop.chay('z1'), 5); assert.deepEqual(con().map(x => x[0]), ['8801', '8811', '8812', '8813', '8815', '8814', '8816']); assert.equal(kho.q('SELECT count(*) n FROM cx WHERE r=?').get(g1).n, 1); assert.deepEqual({ ...kho.q('SELECT kind,text FROM msg WHERE r=?').get(g5) }, { kind: 'text', text: 'điện thoại đọc được' }); assert.ok(c2 && c3 && c4 && c5);
  const g = kho.q("SELECT g.cli,g.type,g.c FROM msg m JOIN goc g ON g.r=m.r WHERE m.id='z1:8812'").get(); assert.deepEqual([g.cli, g.type, JSON.parse(g.c).href], [String(T + 20_000), 'chat.recommended', 'https://vidu.vn']); kho.db.exec("INSERT INTO tim(tim) VALUES('integrity-check')");
});

test('tin hẹn giờ và tin soạn dở đang trích dẫn đúng dòng bị gộp thì vẫn trích đúng tin', async t => {
  const { kho, gop } = mo(t), dong = (id, d, text, o = {}) => kho.add({ id: `z1:${id}`, conv: C, ts: T + d, uid: TOI, self: 1, who: '', kind: 'text', text, ...o }), c = dong(`c${T}`, 0, 'chốt nhé'), g = dong('8901', 120, 'chốt nhé'), k = dong('8902', 9000, 'khác'); kho.setGoc(g, { cli: String(T), type: 'webchat' });
  const hen = r => Number(kho.q('INSERT INTO gui(conv,text,at,st,x) VALUES(?,?,?,?,?)').run(C, 'nhắc lại', T, 'cho', JSON.stringify({ trich: r, trichChu: 'Bạn: chốt nhé' })).lastInsertRowid), a = hen(c), b = hen(k); kho.q('INSERT INTO nhapd(conv,x,ts) VALUES(?,?,?)').run(C, JSON.stringify({ chu: 'dở', trich: { r: c, chu: 'chốt nhé' } }), T);
  assert.equal(await gop.chay('z1'), 1); const tr = i => JSON.parse(kho.q('SELECT x FROM gui WHERE id=?').get(i).x).trich; assert.equal(tr(a), g); assert.equal(tr(b), k); assert.equal(JSON.parse(kho.q('SELECT x FROM nhapd').get().x).trich.r, g);
});

test('dòng "tin mã hoá" của mình được thay nội dung thì tim và dấu sao còn nguyên, số chưa đọc không bị trừ', t => {
  const { kho, n, dt, cu } = mo(t); n.hongKin({ msgId: '9001', cliMsgId: String(T), uidFrom: '0', idTo: '70001', ts: String(T + 100) }, 'thu'); const r = kho.q("SELECT r FROM msg WHERE id='z1:9001'").get().r; kho.setCx(r, '70001', '/-heart', 'An'); kho.q('INSERT INTO sao(r,ts) VALUES(?,1)').run(r); kho.q('UPDATE conv SET unread=2 WHERE id=?').run(C);
  assert.equal(cu([dt(0, 'nội dung thật')]), 1); assert.deepEqual({ ...kho.q('SELECT id,text,kind FROM msg WHERE r=?').get(r) }, { id: 'z1:9001', text: 'nội dung thật', kind: 'text' }); assert.equal(kho.q('SELECT count(*) n FROM cx WHERE r=?').get(r).n + kho.q('SELECT count(*) n FROM sao WHERE r=?').get(r).n, 2); assert.equal(kho.q('SELECT unread FROM conv WHERE id=?').get(C).unread, 2); assert.equal(n.goc(r).msgId, '9001');
});

test('đang gửi mà lấy tin cũ từ điện thoại chen vào giữa: báo để gộp, còn một dòng', async t => {
  const { kho, n, gop, dt, may, con, cu } = mo(t), L = []; kho.on('trung', a => L.push(a)); const nay = Date.now() - T; n.ghi(C, '9101', { kind: 'text', text: 'đang gửi', x: {} }); cu([dt(nay, 'đang gửi')]); assert.equal(con().length, 2); n.nhan(may(9101, nay, 'đang gửi'), true); assert.deepEqual(L, ['z1']);
  kho.add({ id: 'z1:9102', conv: C, ts: Date.now() + 5000, uid: '70001', who: 'An', kind: 'text', text: 'ok' }); assert.equal(await gop.chay('z1'), 1); assert.deepEqual(con().map(x => x[0]), ['9101', '9102']);
});

test('thẻ, thiệp app đã đọc ra chữ thì dòng khác loại không xoá mất chữ đó, dù gộp hay nhận từ máy chủ', async t => {
  const { kho, gop, n, may } = mo(t), CHU = 'Tài khoản ngân hàng Mẫu Bank: 000111222, NGUYEN VAN MAU', dong = (id, d, kind, text, x = {}, cli = 0) => { const r = kho.add({ id: `z1:${id}`, conv: C, ts: T + d, uid: TOI, self: 1, who: '', kind, text, x }); if (cli) kho.setGoc(r, { cli: String(T + cli), type: 'webchat' }); return r; }, xem = r => { const m = kho.q('SELECT kind,text,x FROM msg WHERE r=?').get(r); return [m.kind, m.text, JSON.parse(m.x)]; };
  dong(`c${T + 1000}`, 1000, 'link', '', { url: 'https://vidu.vn/a' }); dong(`c${T + 2000}`, 2000, 'text', '[Thiệp]'); dong(`c${T + 3000}`, 3000, 'text', 'đọc được'); dong(`c${T + 4000}`, 4000, 'text', 'mở được'); const a = dong('9201', 1100, 'other', CHU, { the: 'nh' }, 1000), b = dong('9202', 2100, 'other', 'Thiệp mời dài\nsáu dòng', { the: 'tb' }, 2000), c = dong('9203', 3100, 'other', '', { type: 9 }, 3000), d = dong('9204', 4100, 'other', 'Tin mã hoá đầu cuối, mở Zalo trên điện thoại để xem', { kin: 1 }, 4000); dong('9205', 9000, 'text', 'cuối');
  assert.equal(await gop.chay('z1'), 4); assert.deepEqual(xem(a), ['other', CHU, { the: 'nh' }]); assert.deepEqual(xem(b), ['other', 'Thiệp mời dài\nsáu dòng', { the: 'tb' }]); assert.deepEqual(xem(c).slice(0, 2), ['text', 'đọc được']); assert.deepEqual(xem(d), ['text', 'mở được', {}]); kho.db.exec("INSERT INTO tim(tim) VALUES('integrity-check')");
  if (gop.dir) { const L = fs.readdirSync(gop.dir).flatMap(f => gunzipSync(fs.readFileSync(path.join(gop.dir, f))).toString().trim().split('\n').map(s => JSON.parse(s))); assert.deepEqual(L.map(o => o.giuCu?.text), [undefined, undefined, '', 'Tin mã hoá đầu cuối, mở Zalo trên điện thoại để xem'], 'nội dung cũ của dòng ở lại có trong bản lưu'); } else assert.fail('bài thử cần thư mục bản lưu');
  const e = dong(`c${T + 20_000}`, 20_000, 'other', CHU, { the: 'nh' }), f = dong(`c${T + 21_000}`, 21_000, 'other', 'Thiệp mời dài\nsáu dòng', { the: 'tb' }); n.nhan(may(9206, 20_000, { title: '', href: 'https://vidu.vn/b', params: '{}' }, { msgType: 'chat.recommended' }), false); n.nhan(may(9207, 21_000, '[Thiệp]'), false);
  assert.deepEqual(xem(e).slice(0, 2), ['other', CHU]); assert.deepEqual(xem(f).slice(0, 2), ['other', 'Thiệp mời dài\nsáu dòng']); assert.equal(kho.q("SELECT count(*) n FROM msg WHERE id IN ('z1:9206','z1:9207')").get().n, 2);
});

test('gộp hai dòng khác loại không bao giờ làm mất tệp: chuyển sang dòng ở lại, không có chỗ chuyển thì để nguyên cả hai', async t => {
  const { d: thu, kho, gop } = mo(t), TEP = path.join(thu, 'tep'); fs.mkdirSync(TEP); gop.tep = TEP; gop.chua = 1; let k = 0;
  const cap = (a, b) => { const g = 1000 * ++k, x = b === 'text' ? {} : { href: `https://vidu.zdn.vn/${k}` }, c = kho.add({ id: `z1:c${T + g}`, conv: C, ts: T + g, uid: TOI, self: 1, who: '', kind: a, text: '', x: { href: `https://vidu.zdn.vn/c${k}` } }), n = kho.add({ id: `z1:94${k}`, conv: C, ts: T + g + 90, uid: TOI, self: 1, who: '', kind: b, text: b === 'text' ? 'lời' : '', x }), f = path.join(TEP, `${k}.bin`); kho.setGoc(n, { cli: String(T + g), type: 'x' }); fs.writeFileSync(f, 'nội dung'); kho.q("INSERT INTO tep(r,i,st,path,size) VALUES(?,0,'ok',?,8)").run(c, f); return { c, n, f }; };
  const con = r => kho.q('SELECT path p FROM tep WHERE r=? AND i=0').get(r)?.p, L = [cap('video', 'voice'), cap('file', 'voice'), cap('voice', 'video'), cap('voice', 'file'), cap('video', 'file')], chu = cap('photo', 'text'); kho.add({ id: 'z1:9499', conv: C, ts: T + 60_000, uid: '70001', who: 'An', kind: 'text', text: 'cuối' });
  assert.equal(await gop.chay('z1'), 5); for (const { c, n, f } of L) { assert.equal(con(n), f); assert.ok(fs.existsSync(f)); assert.equal(kho.q('SELECT 1 FROM msg WHERE r=?').get(c), undefined); }
  assert.equal(con(chu.c), chu.f); assert.ok(fs.existsSync(chu.f)); assert.ok(kho.q('SELECT 1 FROM msg WHERE r=?').get(chu.n));
  assert.ok(kho.get('gop:z1').r > chu.c, 'cặp không nên gộp thì không bắt soát lại từ đầu mãi');
});

test('nhiều cuộc trò chuyện nhỏ nối nhau: vẫn nhường máy đều, không tính lại từ đầu ở mỗi cuộc', async t => {
  const { kho, gop } = mo(t); kho.tx(() => { for (let i = 0; i < 60; i++) { const c = `z1:0:71${100 + i}`; kho.setConv({ acc: 'z1', zid: `71${100 + i}`, type: 0, name: `Khách ${i}` }); for (let j = 0; j < 30; j++) kho.add({ id: `z1:c${T + i * 1000 + j}`, conv: c, ts: T + j * 60_000, uid: TOI, self: 1, who: '', kind: 'text', text: `tin ${i} ${j}` }); } }); let xem = 0, nha = 0; const goc = gop.nha.bind(gop);
  Object.defineProperty(gop, 'toiHan', { get: () => ++xem % 50 === 0 }); gop.nha = () => { nha++; return goc(); }; const C2 = await gop.nghi('z1', 0), dau = nha; for (const [c, rs] of C2) await gop.ghep(c, rs); assert.equal(C2.size, 60); assert.ok(nha - dau >= 60, `mới nhường ${nha - dau} lần`);
});

test('dấu "tin mã hoá" của mình: giữ trích dẫn, thẻ ngân hàng vẫn được đọc số, bản cũng không đọc được thì để dấu lại', async t => {
  const { kho, n, dt, cu } = mo(t), kin = (id, cli) => { n.hongKin({ msgId: id, cliMsgId: String(T + cli), uidFrom: '0', idTo: '70001', ts: String(T + cli + 100) }, 'thu'); return kho.q('SELECT r FROM msg WHERE id=?').get(`z1:${id}`).r; }, xem = r => { const m = kho.q('SELECT kind,text,x,reply FROM msg WHERE r=?').get(r); return { ...m, x: JSON.parse(m.x), reply: JSON.parse(m.reply) }; };
  const a = kin('9601', 0), b = kin('9602', 5000), c = kin('9603', 9000); kho.add({ id: 'z1:9604', conv: C, ts: T + 8000, uid: '70001', who: 'An', kind: 'text', text: 'sau đó' });
  const { TheZalo } = await import('../lib/the-zalo.mjs'), goi = [], the = new TheZalo({ kho, log() {}, choPhepFn: () => true, fetchFn: async u => { goi.push(u); return { ok: true, status: 200, headers: { get: () => null }, text: async () => '<body><p>Ngân hàng Mẫu Bank</p><p>000111222</p><p>NGUYEN VAN MAU</p></body>' }; } }); await the.nen(); assert.equal(goi.length, 0); assert.ok(the.moc >= c);
  cu([dt(0, 'trả lời nè', { meta: { quote: { ownerId: '70001', fromD: 'An', msg: 'hỏi nè', globalMsgId: '9500', ts: String(T - 5000), cliMsgType: 1 } } }), dt(5000, '', { msgType: 0, meta: { attachs: [{ title: '', action: 'zinstant.bankcard', params: JSON.stringify({ pcItem: { data_url: 'https://zinstant-photo.zdn.vn/a?data=html' }, customMsg: { msg: { vi: '[Tài khoản ngân hàng]' } } }) }] } }), dt(9000, '', { msgType: 0, meta: { attachs: [{ title: '', action: 'la.khong.biet', params: '{}' }] } })]);
  assert.equal(xem(a).text, 'trả lời nè'); assert.deepEqual([xem(a).reply.who, xem(a).reply.text, xem(a).reply.g], ['An', 'hỏi nè', '9500']); await the.nen(); assert.equal(goi.length, 1); assert.match(xem(b).text, /000111222/); assert.equal(xem(c).x.kin, 1, 'chờ bản đọc được'); assert.equal(kho.q("SELECT count(*) n FROM msg WHERE conv=?").get(C).n, 4);
  assert.doesNotMatch(kho.q('SELECT last FROM conv WHERE id=?').get(C).last, /trả lời nè/);
});

test('gộp cuộc gọi có bản ghi âm: bản ghi luôn còn, mỗi bên một bản ghi thì để nguyên hai dòng', async t => {
  for (const [a, b, haiBen] of [['call', 'link', 0], ['call', 'text', 0], ['call', 'call', 1], ['call', 'call', 0], ['other', 'text', 0]]) {
    const { d, kho } = mo(t), TEP = path.join(d, 'tep'); fs.mkdirSync(TEP); const add = (id, dt, kind, text) => kho.add({ id: `z1:${id}`, conv: C, ts: T + dt, uid: TOI, self: 1, who: '', kind, text, x: {} }), tep = (r, f) => { fs.writeFileSync(f, 'ghi'); kho.q("INSERT INTO tep(r,i,st,path,size) VALUES(?,0,'ok',?,3)").run(r, f); kho.q("INSERT INTO ghi(id,r,i,st,ts,dur,nguon,size,luc) VALUES(?,?,0,'ghep',?,1000,'pc',3,1)").run(path.basename(f), r, T); };
    const m = add(`c${T}`, 0, a, 'Cuộc gọi đi, 40 giây'), n = add('9001', 60, b, 'Cuộc gọi đi, 40 giây'); kho.setGoc(n, { cli: String(T), type: 'x' }); const f = path.join(TEP, 'mot.m4a'), g = path.join(TEP, 'hai.m4a'); tep(m, f); if (haiBen) tep(n, g); add('9999', 9000, 'text', 'Tin cuối');
    const gop = new GopTin({ kho, dir: path.join(d, 'gop'), tep: TEP, log() {} }); gop.chua = 1; await gop.chay('z1'); const nhan = `${a} và ${b}, ${haiBen + 1} bản ghi`; assert.ok(fs.existsSync(f), nhan); if (haiBen) assert.ok(fs.existsSync(g), nhan);
    for (const x of kho.q('SELECT r FROM ghi').all()) assert.ok(kho.q('SELECT 1 FROM msg WHERE r=?').get(x.r), `${nhan}: bản ghi vẫn gắn vào một dòng còn sống`); assert.equal(kho.q('SELECT count(*) n FROM ghi').get().n, haiBen + 1);
  }
});

test('chỉ hỏi sổ của bot cho đúng nick chạy qua bot', async t => {
  const { d, kho } = mo(t), hoi = []; kho.q("INSERT INTO acc(id,kind,name) VALUES('z2','zalo','Zalo 2')").run(); kho.setConv({ acc: 'z2', zid: '70002', type: 0, name: 'Khách Bình' });
  for (const [a, z] of [['z1', '70001'], ['z2', '70002']]) { kho.add({ id: `${a}:c${T}`, conv: `${a}:0:${z}`, ts: T, uid: TOI, self: 1, who: '', kind: 'text', text: 'Đã nhận', x: {} }); kho.add({ id: `${a}:9001`, conv: `${a}:0:${z}`, ts: T + 60, uid: TOI, self: 1, who: '', kind: 'text', text: 'Đã nhận', x: {} }); kho.add({ id: `${a}:9999`, conv: `${a}:0:${z}`, ts: T + 9000, uid: z, self: 0, who: 'K', kind: 'text', text: 'Tin cuối', x: {} }); }
  const gop = new GopTin({ kho, dir: path.join(d, 'gop'), log() {}, traCho: 'z1:', tra: id => { hoi.push(id); return { cliMsgId: String(T) }; } }); gop.chua = 1; await gop.chay('z1'); await gop.chay('z2'); assert.ok(hoi.length > 0); assert.ok(hoi.every(x => x.startsWith('z1:')), hoi.join());
});
