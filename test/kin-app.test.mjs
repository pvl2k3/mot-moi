// Tin mã hoá đầu cuối đi hết đường: Zalo giả → đường nối → app (Zalo 2), và Zalo giả → bot thật đã biên dịch → cổng → app → bot (Zalo 1, cần MM_CONGBOT).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { dung } from '../server.mjs';
import { botGia, PNG } from './gia.mjs';
import { zaloGia, vaoGia } from './gia-zalo.mjs';
import { moCong, thuVienBot } from './gia-cong.mjs';
import { dienThoai } from './gia-dt.mjs';
import { ZaloKin, a64, ganKin, tinMa } from './gia-kin.mjs';

const THAT = !!process.env.MM_CONGBOT, ngu = ms => new Promise(r => setTimeout(r, ms)), doi = async (f, ms = 8000) => { const t = Date.now(); for (;;) { const r = await f(); if (r) return r; if (Date.now() - t > ms) throw new Error('đợi quá lâu: ' + f); await ngu(15); } };
let A, B, C, U, ck, data, z1, z2, k1, k2, d1, d2, anhMa = null, maThat; const nk = [];
const goi = async (k, b) => { const r = await fetch(`${U}/api/${k}`, { method: b === undefined ? 'GET' : 'POST', headers: { cookie: ck, ...(b === undefined ? {} : { 'content-type': 'application/json', 'x-mm': '1' }) }, body: b === undefined ? undefined : JSON.stringify(b) }); return { st: r.status, j: await r.json().catch(() => null), r }; };
const mo = () => dung({ data, bot: B.dir, port: 0, tele: null, claude: { co: false }, log: s => nk.push(s), hoan: 0, nhip: 40, zalo: vaoGia(z2), cong: { cho: 40, xa: 80 }, kin: { nghi: 5, cho: 1500 }, tep: { fetchFn: async u => (/e2esession/.test(String(u)) ? new Response(anhMa) : new Response(PNG, { headers: { 'content-type': 'image/png' } })) } });
const tin = async id => (await goi(`conv?id=${id}`)).j.tin, acc = async id => (await goi('state')).j.accs.find(a => a.id === id);

before(async () => {
  B = botGia(); data = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-'));
  z1 = await zaloGia({ toi: '555', ten: 'Chủ Nick Thử', nguoi: { 900: 'Hoà', 902: 'Vy' }, ...(thuVienBot ? { thuVien: thuVienBot } : {}) }); z2 = await zaloGia({ toi: '70000', ten: 'Nick Phụ', nguoi: { 801: 'An', 802: 'Bình' } });
  z1.api.custom('mmGid', ({ props }) => maThat(props.ds)); k1 = new ZaloKin({ toi: '555', an: '900', binh: '902' }); k2 = new ZaloKin({ toi: '70000', an: '801', binh: '802' }); d1 = ganKin(z1.L, k1); d2 = ganKin(z2.L, k2);
  A = await mo(); U = `http://127.0.0.1:${A.port}`; await A.xong; ck = (await goi('vao', { mk: 'mat-khau-thu' })).r.headers.get('set-cookie').split(';')[0]; await goi('set', { gui: true }); await goi('zalo/qr', { acc: 'z2', hieu: true }); await doi(() => A.nick.z2?.tt.st === 'ok');
});
after(async () => { await A.tat(); await C?.tat(); fs.rmSync(data, { recursive: true, force: true }); fs.rmSync(B.dir, { recursive: true, force: true }); });

test('Zalo 2: mới đầu chỉ đếm, tin mã hoá để lại dấu và báo cuộc nào thiếu', async () => {
  await doi(() => A.nick.z2?.kin?.ds.ts); assert.equal(k2.web, null, 'chưa được đồng ý thì không đăng ký máy'); assert.equal((await acc('z2')).e2e.cuoc, 2); const an = k2.may['801.0']; an.noi('web', new (an.constructor)('70000', 1).bo());
  const t = tinMa(an, { content: an.ma('web', 'bí mật') }); d2.day(551, { data: { msgs: [t] } }); z2.L.emit('message', { type: 0, threadId: '801', isSelf: false, data: { ...t } }); await doi(async () => (await tin('z2:0:801')).length); const l = await tin('z2:0:801'); assert.equal(l.length, 1); assert.equal(l[0].kind, 'other'); assert.equal(l[0].x.kin, 1); assert.match(l[0].text, /mã hoá đầu cuối/);
  const c = (await goi('conv?id=z2:0:801')).j.conv; assert.equal(c.e2e, 1); const { ds } = (await goi('e2e')).j; assert.deepEqual(ds.z2.map(x => [x.id, x.name, x.lo, x.co]), [['z2:0:801', 'An', 1, true], ['z2:0:802', 'Bình', 0, true]]); assert.equal((await acc('z2')).e2e.thieu, 2); assert.equal(k2.log.every(x => x[0] === 563), true, 'chế độ đếm chỉ được đọc danh sách');
});
test('Zalo 2: tắt mã hoá một cuộc, Zalo không chịu thì báo đúng, người kia gửi tin thường thì tự gỡ', async () => {
  const goc = [...k2.ds]; k2.liTat = true; let r = (await goi('e2e/tat', { acc: 'z2', ds: ['802'] })).j; assert.deepEqual([r.xong, r.con], [0, 1]); assert.deepEqual([k2.tatTin.destId, k2.tatTin.forward, k2.tatTin.subDevices, k2.tatTin.deviceUids], ['802', 1, [0, 2], []]); assert.ok((await goi('e2e')).j.ds.z2.find(x => x.id === 'z2:0:802').tat, 'phải nhớ là đã gửi lệnh tắt');
  z2.L.emit('message', { type: 0, threadId: '802', isSelf: false, data: { msgId: '880001', cliMsgId: '1', msgType: 'webchat', uidFrom: '802', idTo: '0', dName: 'Bình', ts: String(Date.now() + 5), content: 'tin thường sau khi tắt' } }); await doi(async () => (await goi('conv?id=z2:0:802')).j.conv.e2e === 4);
  k2.liTat = false; await A.nick.z2.kin.napDS(); assert.equal((await acc('z2')).e2e.thieu, 2); k2.camTat = true; r = (await goi('e2e/tat', { acc: 'z2', ds: ['801', '802'] })).j; assert.deepEqual([r.xong, r.con, r.loi], [0, 1, 'bị chặn'], 'cuộc đầu hỏng thì không gửi tiếp'); k2.camTat = false;
  fs.writeFileSync(path.join(data, 'tat-ma-hoa.txt'), 'z2 1\n'); await doi(async () => (await acc('z2')).e2e.thieu === 1); assert.equal(fs.existsSync(path.join(data, 'tat-ma-hoa.txt')), false); assert.ok(nk.some(s => /\[z2\] tắt mã hoá: 1 cuộc xong, 0 cuộc chưa/.test(s)));
  r = (await goi('e2e/tat', { acc: 'z2', ds: ['801', '802'] })).j; assert.deepEqual([r.xong, r.con], [1, 0]); assert.equal((await acc('z2')).e2e.thieu, 0); assert.equal((await goi('e2e/tat', { acc: 'z2', ds: [] })).st, 400); let c = (await goi('conv?id=z2:0:801')).j.conv; assert.equal(c.e2e, 4, 'nhắc là tin cũ còn trên điện thoại'); assert.ok(c.tatMa > Date.now() - 6e4); A.kho.set('z2.db', { ts: Date.now() + 1, n: 3 }); c = (await goi('conv?id=z2:0:801')).j.conv; assert.deepEqual([c.e2e, c.tatMa], [undefined, undefined], 'lấy tin cũ xong thì thôi nhắc'); A.kho.set('z2.db', null); assert.equal(k2.log.some(x => x[0] === 540), false, 'tắt mã hoá không được đăng ký máy'); k2.ds = goc; await A.nick.z2.kin.napDS();
});
test('Zalo 2: cho nhận thì tin mới đọc được, gửi lại thế chỗ dấu cũ, ảnh mở ra đúng', async () => {
  assert.equal((await goi('e2e', { acc: 'z2', muc: 2 })).st, 200); await doi(() => k2.may['801.0'].coWeb && k2.may['802.2'].coWeb); const an = k2.may['801.0'], cu = A.kho.q("SELECT id,x FROM msg WHERE conv='z2:0:801'").get();
  d2.day(551, { data: { msgs: [tinMa(an, { content: an.ma('web', 'bí mật'), cliMsgId: JSON.parse(cu.x).cli })] } }); await doi(async () => (await tin('z2:0:801')).some(m => m.text === 'bí mật')); assert.equal((await tin('z2:0:801')).length, 1); assert.equal(A.kho.conv('z2:0:801').unread, 1);
  const k = crypto.randomBytes(32), iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', k, iv); anhMa = Buffer.concat([c.update(PNG), c.final()]); const kh = a64(Buffer.concat([k, iv, c.getAuthTag()])), u = 'https://photo-stal-1.zdn.vn/e2ee/abc.png';
  d2.day(551, { data: { msgs: [tinMa(an, { msgType: 'chat.photo', content: { href: `${u}?e2esession=${an.ma('web', kh)}`, thumb: '', params: an.ma('web', '{"width":10,"height":10}'), title: '', description: '' } })] } }); const m = await doi(async () => (await tin('z2:0:801')).find(m => m.kind === 'photo'));
  const r = await fetch(`${U}/f/${m.r}`, { headers: { cookie: ck } }); assert.equal(r.status, 200); assert.deepEqual(Buffer.from(await r.arrayBuffer()), PNG); const e = (await acc('z2')).e2e; assert.deepEqual([e.xong, e.thieu, e.cuoc], [true, 0, 2]); assert.equal((await goi('conv?id=z2:0:801')).j.conv.e2e, 2);
});
test('Zalo 1 qua cổng thật của bot: đăng ký, mở tin, bot nhận lại như tin thường, app tắt mở không mất tin', { skip: !THAT && 'cần MM_CONGBOT' }, async () => {
  const vao = []; z1.L.on('message', m => vao.push(m)); C = await moCong(B.dir, z1); await doi(() => A.nick.z1?.kin?.ds.ts); assert.equal((await acc('z1')).e2e.cuoc, 2); assert.equal(k1.web, null); await goi('e2e', { acc: 'z1', muc: 2 }); await doi(() => k1.may['900.0'].coWeb);
  const h = k1.may['900.0'], t = tinMa(h, { content: h.ma('web', 'anh ơi gửi em số tài khoản'), idTo: '555' }); d1.day(551, { data: { msgs: [t] } }); const m = await doi(() => vao.find(x => x.data.msgId === t.msgId)); assert.equal(m.data.content, 'anh ơi gửi em số tài khoản'); assert.equal(m.threadId, '900'); assert.equal(m.isSelf, false); assert.equal(m.data.e2ee, undefined);
  await doi(() => A.nick.z1.kin.tim('t:').length === 0); await A.tat(); const t2 = tinMa(h, { content: h.ma('web', 'tới lúc app tắt'), idTo: '555' }); d1.day(551, { data: { msgs: [t2] } }); await ngu(100);
  const n = k1.log.filter(x => x[0] === 540).length; A = await mo(); U = `http://127.0.0.1:${A.port}`; await doi(() => vao.find(x => x.data.msgId === t2.msgId)); assert.equal(vao.filter(x => x.data.msgId === t.msgId).length, 1); await doi(() => A.nick.z1.kin.doi.size === 0); assert.equal(k1.log.filter(x => x[0] === 540).length, n, 'mở lại app thì không đăng ký lại');
});
test('Zalo 1: tin mã hoá đã lỡ thì xin điện thoại gửi lại qua cổng, thế đúng chỗ dấu cũ', { skip: !THAT && 'cần MM_CONGBOT' }, async () => {
  await goi('e2e', { acc: 'z1', muc: 1 }); const v = k1.may['902.0'], t = tinMa(v, { content: 'ATP' + a64(crypto.randomBytes(60)), idTo: '555' }); d1.day(551, { data: { msgs: [t] } }); const dau = await doi(async () => (await tin('z1:0:902')).find(m => m.x?.kin)); assert.equal(dau.kind, 'other');
  const s = await acc('z1'); assert.equal(s.cu, true, 'nút Lấy tin cũ phải hiện'); const D = dienThoai({ cuoc: [{ id: 'che902', tin: [{ id: 7001, ai: '902', ts: Date.now() - 864e5, chu: 'tin hôm qua chỉ có trên điện thoại' }, { id: Number(t.msgId), ai: '902', ts: Number(t.ts), chu: 'nội dung thật của tin đã lỡ' }] }], that: { che902: '902' } }); d1.noiDt(D); maThat = D.api.decryptGlobalID; A.nick.z1.keoTuy = D.tuy;
  assert.equal((await goi('zalo/cu', { acc: 'z1', ngay: 3650 })).st, 200); await doi(() => /Đã lấy thêm/.test(A.nick.z1.tt.db || '') || A.nick.z1.tt.hong); assert.match(A.nick.z1.tt.db, /Đã lấy thêm 2 tin/, A.nick.z1.tt.ky);
  const l = (await tin('z1:0:902')).filter(m => m.text); assert.ok(l.some(m => m.text === 'tin hôm qua chỉ có trên điện thoại')); assert.ok(l.some(m => m.text === 'nội dung thật của tin đã lỡ')); assert.equal(l.some(m => m.x?.kin), false);
});
