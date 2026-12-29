// Số chưa đọc: máy chủ đếm lại sau mỗi lần đọc, cho cả số chung lẫn đúng danh sách trang đang lọc
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { dung } from '../server.mjs';

let A, U, ck, data, K, the; const LA = 'z2:0:40004', AN = 'z2:0:40001', BINH = 'z2:0:40002', TAT = 'z2:0:40003', THU = 'm1:2:9001';
const goi = async (k, b) => { const r = await fetch(`${U}/api/${k}`, { method: b === undefined ? 'GET' : 'POST', headers: { cookie: ck || '', ...(b === undefined ? {} : { 'content-type': 'application/json', 'x-mm': '1' }) }, body: b === undefined ? undefined : JSON.stringify(b) }); return { st: r.status, j: await r.json().catch(() => null), r }; };
let so = 0; const tin = (conv, o = {}) => { const [acc, type, zid] = conv.split(':'); K.setConv({ acc, zid, type: Number(type), name: `Cuộc ${zid}` }); K.add({ id: `${acc}:gia${++so}`, conv, ts: Date.now() - 6e4 + so, uid: zid, who: `Người ${zid}`, self: 0, kind: 'text', text: 'Chào', x: {}, ...o }, true); };
/** Số không kèm giờ đếm, để so với lần hỏi lại */
const bo = ({ t, ...d }) => d, hoi = async ds => (await goi(`convs?${ds}`)).j;
before(async () => {
  data = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-dem-')); A = await dung({ data, bot: '', port: 0, tele: null, claude: { co: false }, log: () => {}, nen: false }); K = A.kho; U = `http://127.0.0.1:${A.port}`; ck = (await goi('vao', { mk: 'mat-khau-thu' })).r.headers.get('set-cookie').split(';')[0];
  for (const c of [AN, BINH, TAT, LA, THU]) tin(c); K.q('UPDATE conv SET tat=-1 WHERE id=?').run(TAT); K.set('z2.ban', ['40001', '40002', '40003']); the = (await goi('the', { ten: 'Khách', hex: '#0068FF' })).j.id; for (const id of [AN, BINH]) await goi('the/gan', { id, the, on: true });
});
after(async () => { await A.tat(); fs.rmSync(data, { recursive: true, force: true }); });

test('đọc một cuộc: máy chủ trả số chung và số của đúng danh sách đang lọc, bằng số khi tải lại danh sách', async () => {
  for (const ds of ['acc=&the=', 'acc=z2&the=', 'acc=m1&the=', `acc=&the=${the}`, `acc=z2&the=${the}`, 'acc=z2&the=&la=1']) for (const id of [AN, TAT, LA, THU]) {
    tin(id); const truoc = await hoi(ds), { j } = await goi('conv', { id, doc: true, ds }), sau = await hoi(ds); assert.equal(K.conv(id).unread, 0);
    assert.deepEqual(bo(j.ds), bo(sau.dem), `${ds} ${id}`); assert.deepEqual(bo(j.dem), bo(sau.chung), `${ds} ${id}`); assert.ok(truoc.dem.chuadoc - j.ds.chuadoc <= 1); tin(id);
  }
  // cuộc tắt báo có trong mục Chưa đọc nhưng không vào số đỏ; cuộc ngoài danh sách đang lọc thì số của danh sách đứng yên
  const a = await hoi('acc=z2&the='); const tat = (await goi('conv', { id: TAT, doc: true, ds: 'acc=z2&the=' })).j; assert.equal(tat.ds.chuadoc, a.dem.chuadoc - 1); assert.equal(tat.dem.bao, a.chung.bao); const thu = (await goi('conv', { id: THU, doc: true, ds: 'acc=z2&the=' })).j; assert.equal(thu.ds.chuadoc, tat.ds.chuadoc); assert.equal(thu.dem.bao, tat.dem.bao - 1);
});
test('đánh dấu chưa đọc, đánh dấu tất cả đã đọc và hoàn tác cũng trả số của danh sách đang lọc', async () => {
  const ds = `acc=z2&the=${the}`, c = (await goi('conv', { id: AN, chuadoc: true, ds })).j; assert.deepEqual(bo(c.ds), bo((await hoi(ds)).dem)); const h = (await goi('dochet', { acc: '', ds })).j; assert.ok(h.n >= 2); assert.equal(h.ds.chuadoc, 0); assert.equal(h.dem.chuadoc, 0); assert.equal(h.dem.bao, 0); assert.deepEqual(h.dem.tk, {});
  const l = (await goi('dochet', { lai: h.cu, ds })).j; assert.equal(l.ds.chuadoc, 2); assert.deepEqual(bo(l.dem), bo((await hoi('')).chung));
});
test('giờ đếm chỉ tăng, kể cả khi lấy số đã nhớ; trang cũ không gửi câu lọc thì vẫn chạy như trước', async () => {
  const L = []; for (let i = 0; i < 5; i++) L.push(K.dem().t, K.dem('z2').t, K.dem('', [AN]).t); assert.deepEqual([...L].sort((a, b) => a - b), L); assert.ok(Math.abs(L[0] - Date.now()) < 6e4);
  const { j } = await goi('conv', { id: BINH, doc: true }); assert.equal('ds' in j, false); assert.ok(j.dem.t > L.at(-1)); assert.equal((await goi('conv', { id: BINH, doc: true, ds: 5 })).st, 200); assert.equal((await goi('conv', { id: BINH, doc: true, ds: 'la=1&the=x,,-1&acc=zz' })).st, 200);
});
test('mục Khác: số đỏ, số từng tài khoản và mục Chưa đọc không tính; đếm riêng, bỏ cuộc tắt báo; lọc nhãn thì tính như danh sách', async () => {
  const KHAC = 'z2:0:40005', KTAT = 'z2:0:40006', CONG = 'w1:0:70001' /* tài khoản công cộng WeChat cũng nằm ở mục Khác */, L = [KHAC, KTAT, CONG], ds = async q => (await hoi(q)).convs.map(c => c.id); await goi('dochet', { acc: '' }); K.q("INSERT INTO acc(id,kind,name,src) VALUES('w1','wx','WeChat 1','gia')").run();
  for (const c of L) { tin(c, { text: 'Bên mình gửi giúp báo giá nhé?' }); K.q('UPDATE conv SET khac=1 WHERE id=?').run(c); } K.q('UPDATE conv SET tat=-1 WHERE id=?').run(KTAT);
  let d = (await hoi('')).dem; assert.equal(d.bao, 0); assert.deepEqual(d.tk, {}); assert.equal(d.chuadoc, 0); assert.equal(d.khac, 3); assert.equal(d.khacMoi, 2, 'cuộc tắt báo không tính'); assert.deepEqual(await ds('tab=chuadoc'), []); assert.deepEqual(await ds('tab=chuadoc&acc=z2'), []); assert.deepEqual(new Set(await ds('tab=khac')), new Set(L)); d = (await hoi('acc=w1')).dem; assert.equal(d.chuadoc, 0); assert.equal(d.khacMoi, 1); assert.equal((await hoi('acc=m1')).dem.khacMoi, 0);
  assert.equal(d.cho, 1, 'người ở mục Khác đợi trả lời thì vẫn vào Chờ trả lời'); assert.ok((await ds('tab=cho')).includes(CONG));
  // tin ở Tất cả vẫn đếm, đọc hết là về 0 dù mục Khác còn; đánh dấu chưa đọc bằng tay trong mục Khác chỉ tăng số của mục Khác
  tin(AN); d = (await goi('state')).j.dem; assert.equal(d.bao, 1); assert.deepEqual(d.tk, { z2: 1 }); assert.equal(d.chuadoc, 1); assert.deepEqual(await ds('tab=chuadoc'), [AN]); d = (await goi('conv', { id: AN, doc: true, ds: '' })).j; assert.equal(d.dem.bao, 0); assert.equal(d.ds.chuadoc, 0); assert.equal(d.ds.khacMoi, 2);
  d = (await goi('conv', { id: KHAC, doc: true, ds: '' })).j.ds; assert.equal(d.khacMoi, 1); d = (await goi('conv', { id: KHAC, chuadoc: true, ds: '' })).j; assert.equal(d.ds.khacMoi, 2); assert.equal(d.dem.bao, 0); assert.equal(d.ds.chuadoc, 0);
  // lọc nhãn thì Tất cả bày cả cuộc ở mục Khác, số Chưa đọc phải bằng đúng danh sách đó
  await goi('the/gan', { id: KHAC, the, on: true }); assert.ok((await ds(`the=${the}`)).includes(KHAC)); assert.deepEqual(await ds(`tab=chuadoc&the=${the}`), [KHAC]); assert.equal((await hoi(`the=${the}`)).dem.chuadoc, 1);
  // chuyển về Tất cả thì số đỏ có ngay; đánh dấu tất cả đã đọc thì mục Khác cũng sạch, hoàn tác thì có lại
  K.q('UPDATE conv SET khac=0 WHERE id=?').run(KHAC); d = (await hoi('')).dem; assert.equal(d.bao, 1); assert.equal(d.khacMoi, 1); K.q('UPDATE conv SET khac=1 WHERE id=?').run(KHAC); const h = (await goi('dochet', { acc: '', ds: '' })).j; assert.equal(h.n, 3); assert.equal(h.ds.khacMoi, 0); assert.equal((await goi('dochet', { lai: h.cu, ds: '' })).j.ds.khacMoi, 2);
});
test('hết giờ tắt báo thì cuộc ở mục Khác được đếm lại; cuộc lưu trữ và cuộc đang ẩn không vào số nào', async () => {
  const c = 'z2:0:40007'; await goi('dochet', { acc: '' }); tin(c); K.q('UPDATE conv SET khac=1,tat=? WHERE id=?').run(Date.now() + 6e4, c); assert.equal(K.dem().khacMoi, 0); K.q('UPDATE conv SET tat=? WHERE id=?').run(Date.now() - 1000, c); assert.equal(K.dem().khacMoi, 1);
  K.q('UPDATE conv SET kin=1 WHERE id=?').run(c); assert.equal(K.dem().khacMoi, 0); K.q('UPDATE conv SET kin=0,an=? WHERE id=?').run(Date.now(), c); const d = K.dem(); assert.equal(d.khacMoi, 0); assert.equal(d.khac + d.chuadoc, 3, 'chỉ còn ba cuộc của bài trước nằm trong mục Khác');
});
