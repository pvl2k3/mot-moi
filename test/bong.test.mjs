// Bong bóng chat trên điện thoại Android: máy chủ báo tin mới qua đường chạy nền, chỉ cho máy có bật
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { dung } from '../server.mjs';
import { vaoGia, zaloGia } from './gia-zalo.mjs';

const ngu = ms => new Promise(r => setTimeout(r, ms)), doi = async (f, ms = 8000) => { const t = Date.now(); for (;;) { const r = await f(); if (r) return r; if (Date.now() - t > ms) throw new Error(`đợi quá lâu: ${f}`); await ngu(15); } }; let A, U, ck, data, z, n = 0;
const goi = async (k, b, cookie = ck) => { const r = await fetch(`${U}/api/${k}`, { method: b === undefined ? 'GET' : 'POST', headers: { cookie: cookie || '', ...(b === undefined ? {} : { 'content-type': 'application/json', 'x-mm': '1' }) }, body: b === undefined ? undefined : JSON.stringify(b) }); return { st: r.status, j: await r.json().catch(() => null), r }; };
const nghe = async q => { const c = new AbortController(), r = await fetch(`${U}/api/nghe${q}`, { headers: { cookie: ck }, signal: c.signal }), ds = []; (async () => { const d = r.body.pipeThrough(new TextDecoderStream()).getReader(); let b = ''; for (;;) { const { value, done } = await d.read(); if (done) break; b += value; let i; while ((i = b.indexOf('\n\n')) >= 0) { const x = b.slice(0, i), m = /^event: (\w+)$/m.exec(x); b = b.slice(i + 2); if (m) ds.push([m[1], JSON.parse(/^data: (.*)$/m.exec(x)[1])]); } } })().catch(() => {}); return { ds, tat: () => c.abort(), bong: () => ds.filter(x => x[0] === 'bong').map(x => x[1]) }; };
/** Ghi thẳng một tin vào kho, giống như nguồn vừa nhận */
const C1 = 'z2:0:40001', C2 = 'z2:0:40002', G1 = 'z2:1:50001', tin = (conv, chu, o = {}) => A.kho.add({ id: `t${++n}`, conv, uid: '40001', who: 'An Vật Tư', self: false, ts: Date.now(), kind: 'text', text: chu, x: {}, ...o }, true);
const cuoi = (a, ten) => a.ds.filter(x => x[0] === ten).map(x => x[1]);
before(async () => {
  data = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-')); z = await zaloGia({ nguoi: { 40001: 'An Vật Tư', 40002: 'Bình Kho' }, nhom: {} }); A = await dung({ data, bot: '', port: 0, tele: null, claude: { co: false }, log: () => {}, hoan: 0, nhip: 40, ghi: { tai: () => 0 }, zalo: vaoGia(z) }); U = `http://127.0.0.1:${A.port}`; ck = (await goi('vao', { mk: 'mat-khau-thu' })).r.headers.get('set-cookie').split(';')[0]; await goi('zalo/qr', { acc: 'z2', hieu: true }); await doi(() => A.nick.z2.tt.st === 'ok');
});
after(async () => { await A?.tat(); fs.rmSync(data, { recursive: true, force: true }); });

test('có tin mới thì máy bật bong bóng nhận đủ tên, chữ, số chưa đọc; máy không bật thì không nhận gì', async () => {
  const a = await nghe('?nen=1&bong=1'), b = await nghe('?nen=1'); z.tin('40001', 'chào anh', {}); const [d] = await doi(() => a.bong().length && a.bong()); assert.deepEqual([d.conv, d.ten, d.ai, d.chu, d.n, d.nhom, d.goi], [C1, 'An Vật Tư', '', 'chào anh', 1, false, false]); assert.ok(d.ts > 0); assert.equal(typeof d.anh, 'string');
  await ngu(150); assert.deepEqual(b.ds.filter(x => x[0].startsWith('bong')), []); a.tat(); b.tat();
});
test('nhắn liền ba tin thì báo một lần theo tin cuối, số chưa đọc cộng đủ', async () => {
  const a = await nghe('?nen=1&bong=1'); await goi('conv', { id: C1, doc: true }); for (const x of ['một', 'hai', 'ba']) tin(C1, x); await doi(() => a.bong().length); await ngu(400); assert.deepEqual(a.bong().map(d => [d.chu, d.n]), [['ba', 3]]); a.tat();
});
test('cuộc đang mở trên máy khác đọc ngay thì điện thoại không nổi bong bóng; đọc trễ hơn thì được bảo cất đi, chỉ một lần', async () => {
  await goi('conv', { id: C1, doc: true }); await ngu(150); const a = await nghe('?nen=1&bong=1'); tin(C1, 'đọc liền'); A.kho.q('UPDATE conv SET unread=0 WHERE id=?').run(C1); await ngu(500); assert.deepEqual(a.bong(), []);
  tin(C1, 'đọc sau'); await doi(() => a.bong().length); await ngu(120); assert.deepEqual(cuoi(a, 'bongdoc'), []); await goi('conv', { id: C1, doc: true }); await doi(() => cuoi(a, 'bongdoc').length); await ngu(200); assert.deepEqual(cuoi(a, 'bongdoc'), [{ ds: [C1] }]); a.tat();
});
test('nhóm: có tên người gửi; máy chỉ nhận chat riêng thì bỏ qua nhóm, trừ khi có nhắc tên; tắt thông báo thì thôi', async () => {
  A.kho.q("INSERT OR IGNORE INTO conv(id,acc,zid,type,name,norm) VALUES(?,'z2','50001',1,'Kho Sông Xanh','kho song xanh')").run(G1); A.kho.q("UPDATE acc SET who='Chủ Nick Thử' WHERE id='z2'").run();
  const a = await nghe('?nen=1&bong=1'), r = await nghe('?nen=1&bong=rieng'); tin(G1, 'xe tới rồi'); const [d] = await doi(() => a.bong().length && a.bong()); assert.deepEqual([d.conv, d.ten, d.ai, d.nhom, d.goi], [G1, 'Kho Sông Xanh', 'An Vật Tư', true, false]); await ngu(150); assert.deepEqual(r.bong(), []);
  tin(G1, '@Chủ Nick Thử xuống nhận hàng'); await doi(() => r.bong().length); assert.deepEqual([r.bong()[0].goi, a.bong().length], [true, 2]);
  A.kho.q('UPDATE conv SET tat=-1 WHERE id=?').run(G1); tin(G1, 'nhóm đã tắt báo'); await ngu(300); assert.equal(a.bong().length, 2); tin(G1, '@Chủ Nick Thử gấp'); await doi(() => a.bong().length === 3); A.kho.q('UPDATE conv SET tat=0 WHERE id=?').run(G1); a.tat(); r.tat();
});
test('trò chuyện ẩn, thư, kênh Telegram, tin của chính mình: không bao giờ có bong bóng, kể cả lúc máy nối lại hỏi bù', async () => {
  const a = await nghe('?nen=1&bong=1'), moc = Date.now() - 1; await goi('conv', { id: C1, doc: true }); await goi('conv', { id: G1, doc: true });
  A.kho.q("INSERT OR IGNORE INTO conv(id,acc,zid,type,name,norm,kin) VALUES(?,'z2','40002',0,'Bình Kho','binh kho',1)").run(C2); A.kho.q('UPDATE conv SET kin=1 WHERE id=?').run(C2); A.kho.q("INSERT OR IGNORE INTO conv(id,acc,zid,type,name,norm) VALUES('m1:2:9','m1','9',2,'Báo giá','bao gia')").run(); A.kho.q("INSERT OR IGNORE INTO conv(id,acc,zid,type,name,norm) VALUES('t1:1:77','t1','77',1,'Kênh Tin','kenh tin')").run(); A.kho.set('kenh:t1:1:77', 1);
  tin(C2, 'bí mật'); tin('m1:2:9', 'thư mới', { kind: 'mail' }); tin('t1:1:77', 'bài mới'); tin(C1, 'mình tự nhắn', { self: true }); await ngu(400); assert.deepEqual(a.bong(), []); assert.deepEqual((await goi(`bong?tu=${moc}`)).j.ds, []); A.kho.q('UPDATE conv SET kin=0 WHERE id=?').run(C2); tin(C2, 'vừa nhắn thì bị ẩn'); A.kho.q('UPDATE conv SET kin=1 WHERE id=?').run(C2); await ngu(300); assert.deepEqual(a.bong(), []); assert.deepEqual((await goi(`bong?tu=${moc}&co=${encodeURIComponent(C2)}`)).j.bo, [C2], 'cuộc vừa bị ẩn thì bong bóng cũ phải biến mất'); a.tat();
});
test('nối lại thì hỏi bù: chỉ những cuộc mới từ mốc đó, cũ trước mới sau theo giờ, và cuộc đang nổi mà đã đọc ở máy khác', async () => {
  await goi('conv', { id: C1, doc: true }); await goi('conv', { id: G1, doc: true }); const dau = (await goi('bong')).j; assert.ok(Math.abs(dau.t - Date.now()) < 3000); assert.deepEqual([dau.ds, dau.doc], [[], []]); await ngu(5); tin(C1, 'lúc rớt mạng'); tin(G1, 'nhóm lúc rớt mạng', { ts: Date.now() + 5 });
  const q = `bong?tu=${dau.t}&co=${encodeURIComponent(`${C1},z2:0:999`)}`, x = (await goi(q)).j; assert.deepEqual(x.ds.map(d => [d.conv, d.chu, d.n]), [[G1, 'nhóm lúc rớt mạng', 1], [C1, 'lúc rớt mạng', 1]]); assert.deepEqual([x.doc, x.bo], [[], ['z2:0:999']], 'cuộc không còn nữa thì bỏ hẳn'); assert.deepEqual((await goi(`${q}&bong=rieng`)).j.ds.map(d => d.conv), [C1]);
  const a = await nghe('?nen=1&bong=1'); await goi('conv', { id: C1, doc: true }); await doi(() => cuoi(a, 'bongdoc').length); assert.deepEqual(cuoi(a, 'bongdoc')[0], { ds: [C1] }, 'cuộc báo qua lượt hỏi bù cũng được theo dõi'); a.tat();
});
test('đang nổi bong bóng mà bị ẩn hay bị xoá thì điện thoại được bảo bỏ hẳn, kể cả khi đã đọc rồi', async () => {
  const a = await nghe('?nen=1&bong=1'); tin(C1, 'chào'); await doi(() => a.bong().length); await goi('conv', { id: C1, doc: true }); await doi(() => cuoi(a, 'bongdoc').length); assert.deepEqual(cuoi(a, 'bongdoc'), [{ ds: [C1] }]);
  A.kho.q('UPDATE conv SET kin=1 WHERE id=?').run(C1); await doi(() => cuoi(a, 'bongdoc').length === 2); assert.deepEqual(cuoi(a, 'bongdoc')[1], { ds: [], bo: [C1] }); await ngu(150); assert.equal(cuoi(a, 'bongdoc').length, 2, 'chỉ bảo một lần'); A.kho.q('UPDATE conv SET kin=0 WHERE id=?').run(C1);
  const C9 = 'z2:0:40009'; A.kho.q("INSERT INTO conv(id,acc,zid,type,name,norm) VALUES(?,'z2','40009',0,'Sắp Xoá','sap xoa')").run(C9); tin(C9, 'xoá sau'); await doi(() => a.bong().some(d => d.conv === C9)); await goi('conv', { id: C9, doc: true }); await doi(() => cuoi(a, 'bongdoc').some(d => d.ds.includes(C9)));
  await A.kho.xoaConv(C9); /* xoá trong app: dòng của cuộc vẫn còn, chỉ hết tin */ assert.ok(A.kho.conv(C9)); await doi(() => cuoi(a, 'bongdoc').some(d => d.bo?.includes(C9))); assert.deepEqual((await goi(`bong?tu=1&co=${encodeURIComponent(C9)}`)).j.bo, [C9]); A.kho.q('DELETE FROM msg WHERE conv=?').run(C9); A.kho.q('DELETE FROM conv WHERE id=?').run(C9); a.tat();
});
test('câu nhắc tên không bị tin nhắn liền sau chen mất, lúc nối lại hỏi bù cũng vậy', async () => {
  await goi('conv', { id: G1, doc: true }); await ngu(5); const moc = Date.now(); await ngu(5); const r = await nghe('?nen=1&bong=rieng'); tin(G1, '@Chủ Nick Thử xuống nhận hàng'); await ngu(3); tin(G1, 'ok'); await doi(() => r.bong().length); await ngu(200); assert.deepEqual(r.bong().map(d => [d.chu, d.goi, d.n]), [['@Chủ Nick Thử xuống nhận hàng', true, 2]]); r.tat();
  for (const q of ['', '&bong=rieng']) assert.deepEqual((await goi(`bong?tu=${moc}${q}`)).j.ds.map(d => [d.conv, d.chu, d.goi]), [[G1, '@Chủ Nick Thử xuống nhận hàng', true]], 'tin nhắc tên đứng trước tin cuối'); A.kho.q('UPDATE conv SET tat=-1 WHERE id=?').run(G1); assert.equal((await goi(`bong?tu=${moc}`)).j.ds.length, 1, 'nhóm đã tắt báo vẫn nổi vì có nhắc tên'); A.kho.q('UPDATE conv SET tat=0 WHERE id=?').run(G1);
});
test('hỏi bù: dòng thông báo của ứng dụng không làm cuộc cũ chưa đọc nổi lên lại', async () => {
  await goi('conv', { id: G1, doc: true }); tin(G1, 'tin cũ để đó'); await ngu(10); const moc = Date.now(); await ngu(5); tin(G1, 'Bình vào nhóm', { kind: 'note', x: { ht: 1 } }); assert.ok(A.kho.q('SELECT last_ts FROM conv WHERE id=?').get(G1).last_ts > moc); assert.deepEqual((await goi(`bong?tu=${moc}`)).j.ds, []); tin(G1, 'tin thật'); assert.deepEqual((await goi(`bong?tu=${moc}`)).j.ds.map(d => [d.chu, d.n]), [['tin thật', 2]]); await goi('conv', { id: G1, doc: true });
});
test('một lượt về hàng trăm tin thì cuộc nào cũng nổi; tin nguồn lấy bù lúc mất kết nối cũng nổi, tin quá một ngày thì thôi', async () => {
  await goi('conv', { id: C1, doc: true }); await goi('conv', { id: G1, doc: true }); const a = await nghe('?nen=1&bong=1'); for (let i = 0; i < 120; i++) tin(G1, `dòng ${i}`); tin(C1, 'đứng cuối hàng'); await doi(() => a.bong().length === 2); assert.deepEqual(a.bong().map(d => [d.conv, d.chu, d.n]).sort(), [[C1, 'đứng cuối hàng', 1], [G1, 'dòng 119', 120]]);
  await goi('conv', { id: C1, doc: true }); const truoc = Date.now(), them = (chu, ts) => A.kho.add({ id: `t${++n}`, conv: C1, uid: '40001', who: 'An Vật Tư', self: false, ts, kind: 'text', text: chu, x: {} }, false); await ngu(5); them('gửi lúc app mất kết nối', Date.now()); A.kho.q('UPDATE conv SET unread=1 WHERE id=?').run(C1); await ngu(200); assert.equal(a.bong().length, 2); A.kho.emit('bu', { conv: C1, tu: truoc }); await doi(() => a.bong().length === 3); assert.deepEqual([a.bong()[2].chu, a.bong()[2].n], ['gửi lúc app mất kết nối', 1]);
  await goi('conv', { id: C1, doc: true }); A.kho.q('DELETE FROM msg WHERE conv=?').run(C1); them('tin hôm kia', Date.now() - 2 * 864e5); A.kho.q('UPDATE conv SET unread=1 WHERE id=?').run(C1); A.kho.emit('bu', { conv: C1, tu: 0 }); await ngu(200); assert.equal(a.bong().length, 3); await goi('conv', { id: C1, doc: true }); a.tat();
});
test('app đang khoá mà không cho hiện nội dung: chỉ báo có tin, không tên không chữ; đọc ở máy khác vẫn được báo; hỏi bù thì không lộ gì', async () => {
  await goi('conv', { id: C1, doc: true }); const a = await nghe('?nen=1&bong=1'); tin(C1, 'trước lúc khoá'); await doi(() => a.bong().length); const moc = Date.now(); await goi('khoaman/khoa', {}); await ngu(5); tin(C1, 'lúc khoá'); await doi(() => a.bong().length === 2); const { ts, ...kin } = a.bong()[1]; assert.ok(ts > 0); assert.deepEqual(kin, { conv: '', ten: 'Một mối', ai: '', chu: 'Có tin mới', anh: '', n: 0, goi: false, nhom: false });
  const h = (await goi(`bong?tu=${moc}&co=${encodeURIComponent(`${C1},z2:0:999`)}`)).j; assert.deepEqual([h.ds, h.doc, h.bo, h.khoa, h.con], [[], [], ['z2:0:999'], true, true]); A.kho.q('UPDATE conv SET unread=0 WHERE id=?').run(C1); const h2 = (await goi(`bong?tu=${moc}`)).j; assert.deepEqual([h2.khoa, h2.con, h2.ds], [true, false, []], 'đọc hết ở máy khác thì điện thoại biết mà cất câu Có tin mới'); assert.equal('con' in (await goi('bong')).j, false); await doi(() => cuoi(a, 'bongdoc').length); assert.deepEqual(cuoi(a, 'bongdoc'), [{ ds: [C1] }]);
  await goi('khoaman/mo', { mk: 'mat-khau-thu' }); await goi('khoaman', { hien: true }); await goi('khoaman/khoa', {}); tin(C1, 'cho hiện lúc khoá'); await doi(() => a.bong().length === 3); assert.equal(a.bong()[2].chu, 'cho hiện lúc khoá'); const c = (await goi(`bong?tu=${moc}`)).j; assert.deepEqual([c.ds.map(d => d.chu), c.khoa], [['cho hiện lúc khoá'], undefined]);
  await goi('khoaman/mo', { mk: 'mat-khau-thu' }); await goi('khoaman', { hien: false }); assert.equal((await goi('bong', undefined, 'mm=x')).st, 401); a.tat();
});
test('tự mở bong bóng cho một cuộc: có tên, số chưa đọc; ẩn, thư, kênh, cuộc chưa có tin thì không; mở rồi mà bị ẩn thì điện thoại được bảo bỏ hẳn', async () => {
  const mo = id => goi('bong/mo', { id }); tin(G1, 'nhóm có tin'); await goi('conv', { id: G1, doc: true }); await goi('conv', { id: C1, doc: true }); const { st, j } = await mo(C1); assert.equal(st, 200); assert.equal(typeof j.anh, 'string'); assert.ok(j.ts > 0); assert.deepEqual([j.conv, j.ten, j.ai, j.chu, j.n, j.nhom, j.goi], [C1, 'An Vật Tư', '', '', 0, false, false]); assert.deepEqual(await mo(G1).then(r => [r.st, r.j.ten, r.j.nhom]), [200, 'Kho Sông Xanh', true]);
  const Trong = 'z2:0:40008'; A.kho.q("INSERT INTO conv(id,acc,zid,type,name,norm) VALUES(?,'z2','40008',0,'Chưa Nhắn','chua nhan')").run(Trong); A.kho.q('UPDATE conv SET kin=1 WHERE id=?').run(C2); for (const id of [C2, 'm1:2:9', 't1:1:77', Trong, 'z2:0:khongco', '', undefined, { a: 1 }]) { const r = await mo(id); assert.equal(r.st, id === C2 ? 403 : 400, String(id)); assert.ok(!JSON.stringify(r.j).includes('Bình'), 'không lộ tên'); }
  const a = await nghe('?nen=1&bong=1'); await goi('conv', { id: C1, doc: true }); await ngu(150); a.ds.length = 0; tin(C1, 'chưa đọc'); await doi(() => a.bong().length); assert.equal((await mo(C1)).j.n, 1); await goi('conv', { id: C1, doc: true }); await doi(() => cuoi(a, 'bongdoc').some(d => d.ds.includes(C1)));
  await mo(G1); A.kho.q('UPDATE conv SET kin=1 WHERE id=?').run(G1); await doi(() => cuoi(a, 'bongdoc').some(d => d.bo?.includes(G1))); assert.equal(a.bong().length, 1, 'tự mở thì không báo như tin mới tới các máy'); A.kho.q('UPDATE conv SET kin=0 WHERE id=?').run(G1); a.tat();
  await goi('khoaman/khoa', {}); assert.equal((await mo(C1)).st, 423); await goi('khoaman/mo', { mk: 'mat-khau-thu' }); assert.equal((await fetch(`${U}/api/bong/mo`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-mm': '1' }, body: '{}' })).status, 401);
});
test('hỏi bù: máy chỉ cho nổi vài cuộc, hay tắt nổi vài cuộc, thì các cuộc khác không chiếm chỗ của cuộc được nổi', async () => {
  const tu = Date.now() - 1, L = Array.from({ length: 12 }, (_, i) => `z2:0:4110${String(i).padStart(2, '0')}`); await ngu(5); for (const [i, c] of L.entries()) { A.kho.setConv({ acc: 'z2', zid: c.slice(5), type: 0, name: `Người ${i}` }); tin(c, `việc ${i}`, { ts: Date.now() + i }); } const hoi = async q => (await goi(`bong?tu=${tu}${q}`)).j.ds.map(d => d.conv);
  assert.deepEqual(await hoi(''), L.slice(7).reverse(), 'như cũ: năm cuộc mới nhất'); const chi = await hoi(`&chi=${encodeURIComponent(`${L[0]},${L[1]}`)}`); assert.ok(chi.includes(L[0]) && chi.includes(L[1])); assert.equal(chi.length, 7, 'năm cuộc chỉ để báo, hai cuộc được nổi'); const tru = await hoi(`&tru=${encodeURIComponent(L.slice(5).join(','))}`); for (const c of L.slice(0, 5)) assert.ok(tru.includes(c), c); assert.equal(tru.length, 10); assert.equal((await hoi('&chi=')).length, 5, 'chưa chọn cuộc nào thì vẫn đủ để báo');
  for (const c of L) await goi('conv', { id: c, doc: true });
});
