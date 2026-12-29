// Ghi chú riêng về một người: công ty, mặt hàng, tình trạng. Chỉ nằm trong app, tìm được, trợ lý đọc được khi được phép.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { dung } from '../server.mjs';
import { khoaGhi } from '../lib/ghi-nguoi.mjs';
import { TraCuu } from '../lib/tra-cuu.mjs';
import { botGia } from './gia.mjs';
import { vaoGia, zaloGia } from './gia-zalo.mjs';

const H = { 'content-type': 'application/json', 'x-mm': '1' }, ngu = ms => new Promise(r => setTimeout(r, ms)); let A, B, U, ck, data, z;
const goi = async (k, b) => { const r = await fetch(`${U}/api/${k}`, { method: b === undefined ? 'GET' : 'POST', headers: { cookie: ck, ...(b === undefined ? {} : H) }, body: b === undefined ? undefined : JSON.stringify(b) }); return { st: r.status, j: await r.json().catch(() => null), r }; };
const tt = async id => (await goi(`tt?id=${encodeURIComponent(id)}`)).j, tim = async (q, muc = 'nguoi') => (await goi(`tim?q=${encodeURIComponent(q)}&muc=${muc}`)).j, tin = (conv, text, m = {}) => A.kho.add({ id: `${conv}:${Math.random()}`, conv, ts: Date.now() - 1000, uid: conv.split(':')[2], who: 'An', text, kind: 'text', x: {}, ...m }, true);
before(async () => {
  B = botGia(); data = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-')); z = await zaloGia({ nguoi: { 40001: 'An Vật Tư', 40002: 'Bình Kho', 40003: 'Chú Tám' }, nhom: { 88001: { ten: 'Nhóm Kho', truong: '40002', tv: ['40001', '40002', '70000'], cai: {} } } });
  A = await dung({ data, bot: B.dir, port: 0, tele: null, claude: { co: false }, log: () => {}, hoan: 0, nhip: 40, zalo: vaoGia(z), tep: { fetchFn: async () => new Response('', { status: 404 }) } }); U = `http://127.0.0.1:${A.port}`; await A.xong; ck = (await goi('vao', { mk: 'mat-khau-thu' })).r.headers.get('set-cookie').split(';')[0];
  await goi('zalo/qr', { acc: 'z2', hieu: true }); for (let i = 0; i < 200 && !(A.nick.z2?.tt?.st === 'ok' && A.kho.conv('z2:1:88001')); i++) await ngu(30); await goi('set', { acc: 'z2', ai: true }); tin('z2:0:40001', 'Anh cần gì nhắn em'); tin('z2:0:40002', 'Kho đủ hàng rồi anh');
});
after(async () => { await A.tat(); fs.rmSync(data, { recursive: true, force: true }); fs.rmSync(B.dir, { recursive: true, force: true }); });

test('khoá ghi chú: theo người, không theo số thứ tự tài khoản; mail thì theo địa chỉ', () => {
  assert.equal(khoaGhi('z2:0:40001'), khoaGhi('z1:0:40001')); assert.notEqual(khoaGhi('z2:0:40001'), khoaGhi('t1:0:40001')); assert.notEqual(khoaGhi('z2:0:40001'), khoaGhi('z2:1:40001')); assert.equal(khoaGhi('mail:An@Vi-Du.example'), 'mail:an@vi-du.example');
  for (const x of ['', 'z2', 'z2:0:', 'm1:2:<abc@x>', 'mail:khong-phai', 'mail:a b@c', '../x', null, undefined, {}]) assert.equal(khoaGhi(x), '', String(x));
});
test('lưu, xem lại ở cột thông tin và bảng một người, sửa, xoá', async () => {
  const id = 'z2:0:40001'; assert.deepEqual((await tt(id)).gc, { v: id, ten: 'An Vật Tư' }); const n0 = z.lenh.length;
  const r = await goi('gchu', { v: id, cty: '  Cơ Điện   Sao Mai ', hang: 'Xe nâng người, thang nhôm', tt: 'Đang chờ báo giá', chu: 'Gọi buổi sáng.\r\n\nKhông gọi Chủ nhật.', luc: 0 }); assert.equal(r.st, 200); assert.equal(r.j.gc.cty, 'Cơ Điện Sao Mai'); assert.equal(r.j.gc.chu, 'Gọi buổi sáng.\n\nKhông gọi Chủ nhật.');
  assert.equal((await tt(id)).gc.hang, 'Xe nâng người, thang nhôm'); assert.equal((await goi('nguoi?acc=z2&uid=40001')).j.gc.tt, 'Đang chờ báo giá'); assert.equal((await goi(`conv?id=${id}`)).j.conv.cty, 'Cơ Điện Sao Mai');
  assert.equal((await goi('gchu', { v: id, cty: 'Khác', luc: 0 })).st, 409, 'máy khác vừa sửa thì không đè'); assert.equal((await tt(id)).gc.cty, 'Cơ Điện Sao Mai');
  assert.equal((await goi('gchu', { v: id, cty: 'x'.repeat(161), luc: r.j.gc.ts })).st, 400); await ngu(80); assert.equal(z.lenh.slice(n0).filter(l => /sms|sendmsg|alias|forward/.test(l[0])).length, 0, 'không gửi gì lên Zalo');
  assert.equal((await goi('gchu', { v: 'z9:0:40001', cty: 'x' })).st, 404); assert.equal((await goi('gchu', { v: 'z2:5:1', cty: 'x' })).st, 400); assert.equal((await goi('gchu', { cty: 'x' })).st, 404);
  assert.equal((await fetch(`${U}/api/gchu`, { method: 'POST', headers: H, body: JSON.stringify({ v: id, cty: 'x' }) })).status, 401);
});
test('ô tìm: gõ tên công ty hay mặt hàng ra đúng người, có dấu hay không dấu đều được', async () => {
  for (const q of ['sao mai', 'Xe nâng', 'thang nhom']) { const r = await tim(q); assert.equal(r.ds[0]?.id, 'z2:0:40001', q); assert.ok(r.ds[0].gc, 'nói rõ vì sao có người này'); } assert.equal((await tim('sao mai', 'tat')).nguoi.ds[0].id, 'z2:0:40001');
  assert.equal((await tim('xe nâng trống')).n, 0); assert.equal((await tim('ai mai')).n, 0, 'chỉ khớp từ đầu một từ'); assert.equal((await tim('An Vật Tư')).ds[0].gc, undefined, 'khớp tên thì hiện như thường');
  await goi('gchu', { v: 'z2:0:40003', hang: 'Máng cáp', luc: 0 }); assert.deepEqual((await tim('máng cáp')).ds.map(x => [x.id || x.uid]), [['z2:0:40003']], 'người chưa nhắn tin lần nào vẫn ra');
});
test('trợ lý: hỏi mặt hàng hay công ty thì ra người có ghi chú, tắt cho đọc thì không', async () => {
  const doc = async (kh, q) => { const t = new TraCuu({ kho: A.kho, than: m => m.text, tenNguon: a => a }); await t.dau(kh, q); const d = t.in(9000); return `${t.inTen()}\n${d.chu}`; }, HOI = [{ loai: 'tim', tu_khoa: ['xe nâng'] }, 'ai bán xe nâng'];
  let s = await doc(...HOI); assert.match(s, /An Vật Tư.*xe nâng/i); assert.match(s, /=== @1 Chat riêng An Vật Tư[^\n]*\n\(ghi chú riêng của chính chủ về An Vật Tư: công ty: Cơ Điện Sao Mai/); s = await doc({ loai: 'tim', hoi_thoai: ['Sao Mai'], tu_khoa: ['báo giá'] }, 'Sao Mai báo giá chưa'); assert.match(s, /"Sao Mai":\n- @1 Chat riêng An Vật Tư/);
  await goi('conv', { id: 'z2:0:40001', ai: false }); s = await doc(...HOI); assert.doesNotMatch(s, /Sao Mai|An Vật Tư/); await goi('conv', { id: 'z2:0:40001', ai: true });
});
test('trò chuyện đang ẩn: không xem, không tìm, không sửa được ghi chú', async () => {
  A.kho.q('UPDATE conv SET kin=1 WHERE id=?').run('z2:0:40001'); try {
    assert.equal((await goi('nguoi?acc=z2&uid=40001')).j.gc, undefined); assert.equal((await goi('tt?id=z2:0:40001')).st, 403); assert.equal((await tim('sao mai')).n, 0); assert.equal((await goi('gchu', { v: 'z2:0:40001', cty: 'x' })).st, 403);
  } finally { A.kho.q('UPDATE conv SET kin=0 WHERE id=?').run('z2:0:40001'); }
});
test('thư: ghi chú gắn với người gửi, không gắn với thư', async () => {
  const c = A.kho.accs().find(a => a.kind === 'mail').id, m = (k, ts) => A.kho.add({ id: `${c}:${k}`, conv: A.kho.setConv({ acc: c, zid: k, type: 2, name: 'Báo giá' }), ts, uid: 'Ban@vi-du.example', who: 'Cô Bảy', text: 'Gửi anh báo giá', kind: 'mail', x: { from: 'ban@vi-du.example', to: [] } }); m('t1', Date.now() - 5000); m('t2', Date.now() - 4000);
  const g = (await tt(`${c}:2:t1`)).gc; assert.equal(g.v.toLowerCase(), 'mail:ban@vi-du.example'); assert.equal((await goi('gchu', { v: g.v, cty: 'Đèn Bảy', luc: 0 })).st, 200); assert.equal((await tt(`${c}:2:t2`)).gc.cty, 'Đèn Bảy');
});
test('xoá trắng thì hết ghi chú; nằm trong phần sao lưu', async () => {
  const g = (await tt('z2:0:40001')).gc; assert.deepEqual((await goi('gchu', { v: g.v, luc: g.ts })).j.gc, { v: g.v }); assert.equal((await tt(g.v)).gc.cty, undefined); assert.equal((await tim('sao mai')).n, 0); assert.equal(A.kho.q('SELECT count(*) n FROM ngchu').get().n, 2);
  assert.ok(A.kho.db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().some(t => t.name === 'ngchu')); const { Luu } = await import('../lib/luu.mjs'); assert.ok(Luu.prototype.bang.call({ kho: A.kho }).includes('ngchu'));
});
test('hoàn tác xoá: chỉ đưa lại khi chưa ai viết bản mới', async () => {
  const v = 'z2:0:40002', a = (await goi('gchu', { v, cty: 'Kho Bình', luc: 0 })).j.gc; await goi('gchu', { v, luc: a.ts }); assert.equal((await goi('gchu', { v, cty: 'Kho Bình', luc: 0 })).st, 200); const b = (await tt(v)).gc; await goi('gchu', { v, luc: b.ts }); await goi('gchu', { v, cty: 'Máy khác vừa viết', luc: 0 });
  assert.equal((await goi('gchu', { v, cty: 'Kho Bình', luc: 0 })).st, 409); assert.equal((await tt(v)).gc.cty, 'Máy khác vừa viết'); await goi('gchu', { v });
});
test('trợ lý: một cuộc với người đó đang tắt trợ lý, đang ẩn hay thuộc tài khoản đang tắt thì không đưa ghi chú, kể cả hỏi qua tài khoản khác', async () => {
  const { kho } = A, { TraCuu } = await import('../lib/tra-cuu.mjs'), G = kho.ghiNg, t1 = (await goi('acc', { kind: 'tele' })).j.id, t2 = (await goi('acc', { kind: 'tele' })).j.id; for (const a of [t1, t2]) { kho.setConv({ acc: a, zid: '555', type: 0, name: 'Chú Tám' }); kho.add({ id: `${a}:1`, conv: `${a}:0:555`, ts: Date.now() - 5000, uid: '555', who: 'Chú Tám', self: false, kind: 'text', text: 'Chào anh', x: {} }, true); }
  await goi('set', { acc: t1, ai: true }); await goi('set', { acc: t2, ai: true }); await goi('gchu', { v: `${t1}:0:555`, cty: 'Cơ điện Tám' }); const doc = async () => { const t = new TraCuu({ kho, than: m => m.text, tenNguon: a => a }); await t.dau({ loai: 'tim', hoi_thoai: ['Chú Tám'], tu_khoa: ['chào'] }, 'Chú Tám nói gì'); return `${t.inTen()}\n${t.in(5000).chu}`.includes('Cơ điện Tám'); };
  assert.equal(await doc(), true); await goi('set', { acc: t1, ai: false }); assert.equal(await doc(), false, 'tài khoản kia tắt trợ lý'); await goi('set', { acc: t1, ai: true }); assert.equal(await doc(), true); await goi('conv', { id: `${t1}:0:555`, ai: false }); assert.equal(await doc(), false, 'cuộc kia tắt trợ lý'); await goi('conv', { id: `${t1}:0:555`, ai: true }); for (const [k, co] of [[1, false], [3, false], [2, true]]) { kho.q('UPDATE conv SET kin=? WHERE id=?').run(k, `${t2}:0:555`); assert.equal(G.choAi(`${t1}:0:555`), co, k === 2 ? 'chỉ cất tài khoản kia thì không phải là ẩn người này' : 'đang ẩn bằng mã'); } kho.q('UPDATE conv SET kin=0 WHERE id=?').run(`${t2}:0:555`); assert.equal(G.choAi(`${t1}:0:555`), true);
  const mail = kho.accs().find(a => a.kind === 'mail').id; assert.equal(G.choAi('mail:Ban@vi-du.example'), true); await goi('conv', { id: `${mail}:2:t1`, ai: false }); assert.equal(G.choAi('mail:Ban@vi-du.example'), false); await goi('conv', { id: `${mail}:2:t1`, ai: true }); assert.equal(G.choAi(''), false);
});
test('ghi chú về người trên Messenger không vào bản gửi Telegram, cả khi đã gỡ tài khoản', async () => {
  const { DatabaseSync } = await import('node:sqlite'), { locKho } = await import('../lib/loc-mess.mjs'), d = new DatabaseSync(':memory:'); d.exec("CREATE TABLE acc(id TEXT PRIMARY KEY,kind TEXT); CREATE TABLE msg(r INTEGER PRIMARY KEY,conv TEXT); CREATE TABLE kv(k TEXT PRIMARY KEY,v TEXT); CREATE TABLE ngchu(nguoi TEXT PRIMARY KEY,cty TEXT) WITHOUT ROWID; INSERT INTO acc VALUES('z1','zalo'); INSERT INTO ngchu VALUES('f:0:901','chuyện nhà'),('z:0:5','Kho Bình')"); locKho(d); assert.deepEqual(d.prepare('SELECT nguoi FROM ngchu').all().map(x => x.nguoi), ['z:0:5']); d.exec('DROP TABLE ngchu'); locKho(d); d.close();
});
test('xoá hẳn tài khoản: ghi chú của người còn gặp ở tài khoản khác thì giữ, không còn gặp ở đâu thì đi theo; chỉ cất thì giữ hết; cổng đọc tin cũng bỏ nguồn đó', async () => {
  const { kho } = A, doi = async (f, vi) => { for (let i = 0; i < 200; i++) { if (f()) return; await ngu(25); } assert.fail(vi); }, co = k => !!kho.q('SELECT 1 FROM ngchu WHERE nguoi=?').get(k), con = a => !!kho.q('SELECT 1 FROM conv WHERE acc=?').get(a), [t1, t2] = kho.accs().filter(a => a.kind === 'tele').map(a => a.id).slice(-2), m = kho.accs().find(a => a.kind === 'mail').id;
  assert.equal((await goi('gchu', { v: `${t1}:0:555`, cty: 'Cơ điện Tám', luc: (await tt(`${t1}:0:555`)).gc.ts || 0 })).st, 200); kho.setConv({ acc: t2, zid: '556', type: 0, name: 'Chị Năm' }); kho.add({ id: `${t2}:2`, conv: `${t2}:0:556`, ts: Date.now() - 4000, uid: '556', who: 'Chị Năm', self: false, kind: 'text', text: 'Dạ', x: {} }, true); assert.equal((await goi('gchu', { v: `${t2}:0:556`, cty: 'Đèn Năm', luc: 0 })).st, 200); assert.ok(co('mail:ban@vi-du.example'));
  assert.deepEqual((await goi('mcp/bat', { mk: 'mat-khau-thu', nguon: [t1, t2, m], viec: false })).j.nguon, [t1, t2, m]);
  assert.equal((await goi('acc/bo', { acc: t2, kieu: 'cat' })).st, 200); await ngu(120); assert.ok(co('t:0:555') && co('t:0:556'), 'cất đi thì ghi chú còn nguyên'); assert.deepEqual(A.noiMcp.nguon, [t1, m], 'cất là cổng đọc tin thôi đọc');
  assert.equal((await goi('acc/bo', { acc: t2, kieu: 'xoa' })).st, 200); await doi(() => !con(t2) && !co('t:0:556'), 'người chỉ gặp ở tài khoản vừa xoá thì ghi chú phải mất'); assert.ok(co('t:0:555'), 'người này còn ở tài khoản kia'); assert.equal((await goi('tim?q=den%20nam&muc=nguoi')).j.n, 0);
  assert.equal((await goi('acc/bo', { acc: t1, kieu: 'xoa' })).st, 200); await doi(() => !con(t1) && !co('t:0:555'), 'hết chỗ gặp thì mất'); assert.ok(co('z:0:40003') && co('mail:ban@vi-du.example'), 'loại tài khoản khác không bị đụng tới');
  assert.equal((await goi('acc/bo', { acc: m, kieu: 'xoa' })).st, 200); await doi(() => !con(m) && !co('mail:ban@vi-du.example'), 'thư cũng vậy'); assert.deepEqual(A.noiMcp.nguon, []);
});
