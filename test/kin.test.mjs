// Tin mã hoá đầu cuối: máy chủ Zalo giả, điện thoại giả của người kia và của chính mình. Có tệp thư viện gốc của Zalo Web (MM_ZLS) thì đối chiếu thêm.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { finished } from 'node:stream/promises';
import { Kho } from '../lib/kho.mjs';
import { Khoa } from '../lib/khoa.mjs';
import { moTepDong } from '../lib/ma-kin.mjs';
import { AN, BINH, May, TOI, ZaloKin, a64, tinMa } from './gia-kin.mjs';
import { Kin, MUC, moO } from '../lib/kin.mjs';

const doi = ms => new Promise(r => setTimeout(r, ms));
async function den(f, ms = 4000) { const h = Date.now() + ms; for (;;) { if (f()) return; if (Date.now() > h) throw new Error('đợi quá lâu'); await doi(5); } }

const D = os.tmpdir();
function dung({ muc = MUC.NHAN, z = new ZaloKin(), dir = fs.mkdtempSync(path.join(D, 'mm-kin-')), tin } = {}) {
  const kho = new Kho(path.join(dir, 'a.db')), khoa = new Khoa(dir), ra = [], hong = [], nk = []; const co = new Set(); let kin;
  kin = new Kin({ kho, khoa, acc: 'z2', uid: TOI, muc, nghi: 1, cho: 500, duong: { gui: (c, d) => z.gui(kin, c, d), nhan: async ds => { z.nhan.push(...ds); } }, tin: tin || (async d => { ra.push(d); co.add(String(d.msgId)); }), hong: async (d, ly) => { hong.push([d, ly]); }, co: id => co.has(id), log: s => nk.push(s) });
  return { kho, khoa, kin, z, ra, hong, nk, dir };
}
const day = (kin, ...l) => kin.khung(551, { data: { msgs: l } });

test('đăng ký, báo cho mọi máy kia rồi nhận được tin của cuộc mã hoá', async () => {
  const { kin, z, ra, hong, kho } = dung(); await kin.mo(); await den(() => z.xong?.length >= 4);
  assert.equal(z.web.deviceId, 1); assert.equal(z.web.opKeys.length, 20); assert.equal(z.log.find(x => x[0] === 540)[1].data.delSS, 1);
  for (const m of Object.values(z.may)) assert.ok(m.coWeb, `${m.uid}.${m.so} chưa biết máy này`); assert.deepEqual(Object.keys(kin.ds.l).sort(), [AN, BINH]);
  const an = z.may[`${AN}.0`], b2 = z.may[`${BINH}.2`]; await day(kin, tinMa(an, { content: an.ma('web', 'Chào anh, mai họp 8h nhé') })); await day(kin, tinMa(b2, { content: b2.ma('web', 'từ máy tính') }));
  assert.deepEqual(ra.map(x => x.content), ['Chào anh, mai họp 8h nhé', 'từ máy tính']); assert.equal(ra[0].e2ee, undefined); assert.equal(hong.length, 0);
  await den(() => z.nhan.length === 2); assert.equal(z.nhan[0].err, undefined); assert.equal(z.nhan[0].fDI, 0);
  assert.equal(kho.q("SELECT count(*) n FROM kin WHERE v LIKE '%ph%:%[%'").get().n, 0, 'trạng thái phải nằm trong lớp mã hoá'); assert.deepEqual(kin.tim('t:'), []);
});
test('mở lại app thì không đăng ký lại, tin vẫn đọc tiếp; bộ khoá bị thay thì đăng ký lại', async () => {
  const a = dung(); await a.kin.mo(); await den(() => a.z.xong?.length >= 4); const an = a.z.may[`${AN}.0`], t1 = tinMa(an, { content: an.ma('web', 'một') }), t2 = tinMa(an, { content: an.ma('web', 'hai') }), t3 = tinMa(an, { content: an.ma('web', 'ba') }); await day(a.kin, t1); a.kho.close();
  const n = a.z.log.filter(x => x[0] === 540).length, b = dung({ z: a.z, dir: a.dir }); await b.kin.mo(); assert.equal(a.z.log.filter(x => x[0] === 540).length, n); await day(b.kin, t3); await day(b.kin, t2); assert.deepEqual(b.ra.map(x => x.content), ['ba', 'hai']);
  b.z.web.preKey.iKey.id = 7; await b.kin.mo(); assert.equal(b.z.log.filter(x => x[0] === 540).length, n + 1); await den(() => b.kin.toi.dang === undefined); await day(b.kin, tinMa(an, { content: an.ma('web', 'bốn') })); assert.equal(b.ra.at(-1).content, 'bốn');
});
test('ảnh, tệp, trả lời, nhãn dán: ô nào mã hoá thì mở ô đó', async () => {
  const { kin, z, ra } = dung(); await kin.mo(); const m = z.may[`${AN}.0`], M = s => m.ma('web', s), k60 = a64(crypto.randomBytes(60)), u = 'https://photo-stal-1.zdn.vn/e2ee/jpg/abc.jpg';
  await day(kin, tinMa(m, { msgType: 'chat.photo', content: { href: `${u}?e2esession=${encodeURIComponent(M(k60))}`, thumb: `${u}?e2esession=${M(k60)}&version=2`, params: M('{"width":10}'), title: encodeURIComponent(M('ảnh mặt bằng')), description: '' } }));
  const c = ra[0].content; assert.equal(c.href, `${u}?e2esession=${k60}`); assert.equal(c.thumb, `${u}?e2esession=${k60}&version=2`); assert.equal(c.params, '{"width":10}'); assert.equal(c.title, 'ảnh mặt bằng');
  await day(kin, tinMa(m, { content: M('ừ'), quote: { ownerId: 1, globalMsgId: 5, msg: M('câu cũ'), fromD: M('An') }, mentions: [{ pos: 0, len: 2, gUid: M('998') }] })); assert.equal(ra[1].quote.msg, 'câu cũ'); assert.equal(ra[1].quote.fromD, 'An'); assert.equal(ra[1].mentions[0].gUid, '998');
  const so = n => { const b = Buffer.alloc(4); b.writeUInt32LE(n); return b; }; await day(kin, tinMa(m, { msgType: 'chat.sticker', content: { id: M(so(21979)), catId: M(so(10007)), type: M(so(7)) } })); assert.deepEqual(ra[2].content, { id: 21979, catId: 10007, type: 7 });
});
test('chữ thường trong tin không bị nhầm là mã', () => { const d = { msgType: 'webchat', content: 'ATM ở đâu vậy anh, em cần rút tiền gấp để trả cho thợ, chiều nay phải có', e2ee: '{}' }; const r = moO(d, () => assert.fail('không được mở')); assert.equal(r.so, 0); assert.equal(r.d.content, d.content); });
test('tin mình gửi từ điện thoại thì hiện là của mình, tin trùng không hiện hai lần', async () => {
  const { kin, z, ra } = dung(); await kin.mo(); const dt = z.may[`${TOI}.0`]; assert.ok(dt.coWeb); const t = { ...tinMa(dt, { content: dt.ma('web', 'anh tới rồi') }), uidFrom: '0', idTo: AN }; await day(kin, t); await day(kin, t);
  assert.equal(ra.length, 1); assert.equal(ra[0].uidFrom, '0'); assert.equal(ra[0].idTo, AN); await den(() => z.nhan.length === 2); assert.ok(z.nhan.every(x => !x.err));
});
test('không mở được thì báo để máy kia gửi lại, và báo cho app', async () => {
  const { kin, z, ra, hong } = dung(); await kin.mo(); const la = new May(AN, 0), t = tinMa(la, {}); la.noi('web', { ...z.web, opKeys: [] }); la.ma('web', 'x'); la.ph.web.ph[0].cho = null; t.content = la.ma('web', 'mất'); await day(kin, t);
  assert.equal(ra.length, 0); assert.equal(hong.length, 1); await den(() => z.nhan.length); assert.equal(z.nhan[0].err, -1); assert.ok([-6, -7].includes(z.nhan[0].errC));
  const m = z.may[`${AN}.0`]; m.noi('web', z.phat()); await day(kin, tinMa(m, { content: m.ma('web', 'gửi lại') })); assert.equal(ra[0].content, 'gửi lại', 'phiên mới của máy kia phải dùng được ngay');
});
test('người kia mở phiên trước, có máy phụ; đổi máy; xin thêm khoá', async () => {
  const { kin, z, ra } = dung(); await kin.mo(); await den(() => z.xong?.length >= 4); const moi = new May('444', 0), pc = new May('444', 2); z.may['444.0'] = moi; z.may['444.2'] = pc; moi.noi('web', z.phat());
  await kin.khung(543, { data: { eesession: [{ cmd: 543, msgId: '1', sessionData: { uidFrom: '444', uidTo: TOI, deviceId: 0, ts: 5, reqServerTs: '6', data: moi.ma('web', '{"subDevice":[2]}') } }] } });
  assert.equal(z.dap.type, 1); assert.equal(JSON.parse(moi.mo('web', z.dap.data[0].data)).subDevice.join(), '0'); assert.ok(pc.coWeb); assert.ok(kin.coKin('444')); await day(kin, tinMa(moi, { content: moi.ma('web', 'a') }), tinMa(pc, { content: pc.ma('web', 'b') })); assert.deepEqual(ra.map(x => x.content), ['a', 'b']);
  await kin.khung(548, { data: { eesession: [{ cmd: 548, msgId: '2', sessionData: { uidFrom: '444', deviceId: 0, deleteType: 0, ts: 7 } }] } }); assert.equal(kin.doc('p:444.0'), null); const m2 = new May('444', 0); m2.noi('web', z.phat()); await day(kin, tinMa(m2, { content: m2.ma('web', 'máy mới') })); assert.equal(ra.at(-1).content, 'máy mới');
  const n = z.web.opKeys.length; await kin.khung(549, { data: { eesession: [{ cmd: 549, msgId: '3', sessionData: { uidFrom: '0', deviceId: 0, type: 1 } }] } }); assert.equal(z.web.opKeys.length, n + 20); m2.noi('x', { ...z.web, opKeys: [z.web.opKeys.at(-1)] }); m2.ph.web = m2.ph.x; await day(kin, tinMa(m2, { content: m2.ma('web', 'khoá thêm') })); assert.equal(ra.at(-1).content, 'khoá thêm');
  await kin.khung(543, { data: { eesession: [{ cmd: 543, msgId: '4', sessionData: { uidFrom: '444', uidTo: TOI, deviceId: 0, ts: 5, data: a64(crypto.randomBytes(90)) } }] } }); assert.equal(z.dap.type, 0); assert.equal(z.dap.data[0].iid, kin.toi.id);
});
test('hàng đợi khi mất nối: lấy nhiều trang, lệnh tắt cũ không thắng lệnh bật mới', async () => {
  const a = dung(); await a.kin.mo(); await den(() => a.z.xong?.length >= 4); const an = a.z.may[`${AN}.0`]; a.z.hang[515] = [1, 2, 3, 4, 5].map(i => tinMa(an, { content: an.ma('web', `t${i}`) }));
  a.z.hang[517] = [{ cmd: 580, msgId: '1', sessionData: { uidFrom: AN, threadId: AN, deviceId: 0 } }, { cmd: 581, msgId: '2', sessionData: { uidFrom: AN, data: AN, deviceId: 0 } }, { cmd: 580, msgId: '3', sessionData: { uidFrom: BINH, threadId: BINH, deviceId: 0 } }];
  await a.kin.hoiHang(); await den(() => a.ra.length === 5); assert.deepEqual(a.ra.map(x => x.content), ['t1', 't2', 't3', 't4', 't5']); assert.ok(a.kin.coKin(AN)); assert.ok(!a.kin.coKin(BINH));
});
test('chế độ chỉ đếm: hỏi danh sách, không đăng ký, không báo gì cho Zalo', async () => {
  const { kin, z, hong } = dung({ muc: MUC.DEM }); await kin.mo(); assert.deepEqual([...new Set(z.log.map(x => x[0]))], [563]); assert.equal(kin.tt().cuoc, 2); const la = new May('555', 0); await day(kin, tinMa(la, { content: 'AzMxxxx' })); assert.equal(hong.length, 1); assert.ok(kin.coKin('555')); await doi(30); assert.equal(z.nhan.length, 0); assert.deepEqual([...new Set(z.log.map(x => x[0]))], [563]);
});
test('app chưa nhận được tin đã mở thì giữ lại, lần nối sau đưa tiếp', async () => {
  let hongMang = true; const ra = [], a = dung({ tin: async d => { if (hongMang) throw new Error('mất cổng'); ra.push(d); } }); await a.kin.mo(); const an = a.z.may[`${AN}.0`]; await day(a.kin, tinMa(an, { content: an.ma('web', 'giữ hộ') })); assert.equal(ra.length, 0); assert.equal(a.kin.tim('t:').length, 1); hongMang = false; await a.kin.mo(); assert.equal(ra[0].content, 'giữ hộ'); assert.equal(a.kin.tim('t:').length, 0);
});
test('mở tệp: kiểu thường và kiểu từng khối, dữ liệu tới từng mẩu lẻ', async () => {
  const chay = async (x, khoa) => { const t = moTepDong(khoa), r = []; t.on('data', c => r.push(c)); const p = finished(t); for (let i = 0; i < x.length; i += 1000) t.write(x.subarray(i, i + 1000)); t.end(); await p; return Buffer.concat(r); };
  const b = crypto.randomBytes(4096 * 2 + 100), k = crypto.randomBytes(32), iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', k, iv), x = Buffer.concat([c.update(b), c.final()]), kh = a64(Buffer.concat([k, iv, c.getAuthTag()])); assert.deepEqual(await chay(x, kh), b); x[5] ^= 1; await assert.rejects(chay(x, kh));
  const i16 = crypto.randomBytes(16), l = [0, 1].map(i => crypto.createCipheriv('aes-256-ctr', k, i16).update(b.subarray(i * 4096, i * 4096 + 4096))); assert.deepEqual(await chay(Buffer.concat([...l, b.subarray(8192)]), `${a64(Buffer.concat([k, i16]))}&version=2`), b);
});
