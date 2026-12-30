// Zalo 1 thao tác qua cổng của bot zalo-tg: tin đọc từ kho của bot, việc người dùng bấm thì nhờ bot làm.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { dung } from '../server.mjs';
import { botGia, T0, PNG } from './gia.mjs';
import { zaloGia } from './gia-zalo.mjs';
import { moCong, thuVienBot } from './gia-cong.mjs';

const ngu = ms => new Promise(r => setTimeout(r, ms)), doi = async (f, ms = 6000) => { const t = Date.now(); for (;;) { const r = await f(); if (r) return r; if (Date.now() - t > ms) throw new Error('đợi quá lâu: ' + f); await ngu(20); } };
const HOA = 'z1:0:900', VY = 'z1:0:902', DOI = 'z1:1:901', TAT = 'z1:1:903', MOI = 'z1:1:904'; let A, B, C, U, ck, data, z;
const goi = async (k, b) => { const r = await fetch(`${U}/api/${k}`, { method: b === undefined ? 'GET' : 'POST', headers: { cookie: ck, ...(b === undefined ? {} : { 'content-type': 'application/json', 'x-mm': '1' }) }, body: b === undefined ? undefined : JSON.stringify(b) }); return { st: r.status, j: await r.json().catch(() => null), r }; };
/** Zalo báo tin tới: bot đẩy mã gốc qua cổng và ghi tin vào kho của bot, như bot thật */
const tin = async (uid, content, o = {}) => { const id = z.tin(uid, content, o); B.dong('todo-inbound.jsonl', { msgId: id, zaloId: o.nhom || o.rieng || uid, type: o.nhom ? 1 : 0, uidFrom: uid, dName: z.S.nguoi[uid] || 'Chủ Nick Thử', isSelf: uid === '555', ts: o.ts || Date.now(), content, msgType: o.k || 'webchat' }); return doi(() => A.kho.q('SELECT r FROM msg WHERE id=?').get(`z1:${id}`)?.r); };
const conv = async id => (await goi(`conv?id=${id}`)).j, z1 = async () => (await goi('state')).j.accs[0], mo = () => dung({ data, bot: B.dir, port: 0, tele: null, claude: { co: false }, log: () => {}, hoan: 0, nhip: 40, cong: { cho: 40, xa: 80 }, tep: { fetchFn: async () => new Response(PNG, { headers: { 'content-type': 'image/png' } }) } });

before(async () => {
  B = botGia(); data = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-'));
  z = await zaloGia({ toi: '555', ten: 'Chủ Nick Thử', nguoi: { 900: 'Hoà gợi nhớ', 90200: 'Người mới', 902: 'Vy Kế Toán', 77700: 'Tâm' }, nhom: { 901: { ten: 'Sông Xanh (tên mới)', truong: '555', tv: ['555', '900', '77700'], cai: { lockSendMsg: 0 } }, 904: { ten: 'Nhóm mới lập', truong: '900', tv: ['555', '900', '902'], cai: {} } }, ...(thuVienBot ? { thuVien: thuVienBot } : {}) });
  A = await mo(); U = `http://127.0.0.1:${A.port}`; await A.xong; ck = (await goi('vao', { mk: 'mat-khau-thu' })).r.headers.get('set-cookie').split(';')[0];
});
after(async () => { await A.tat(); await C?.tat(); fs.rmSync(data, { recursive: true, force: true }); fs.rmSync(B.dir, { recursive: true, force: true }); });

test('bot chưa mở cổng: Zalo 1 vẫn chỉ xem như trước, app tự chờ', async () => {
  await goi('set', { gui: true }); const a = await z1(); assert.deepEqual([a.src, a.gui, a.tt.st, a.tt.loi], ['bot', false, 'ok', undefined]); assert.equal(A.nick.z1, undefined);
  const c = (await conv(HOA)).conv; assert.equal(c.gui, false); assert.equal(c.qr, false); assert.equal((await goi('gui', { id: HOA, text: 'a' })).st, 400); assert.equal((await goi('nhom/roi', { id: DOI })).st, 400);
  assert.equal((await goi('conv', { id: HOA, ghim: true })).st, 200); assert.ok(A.kho.conv(HOA).ghim); await goi('conv', { id: HOA, ghim: false });
});

test('bot mở cổng: app tự nối, tên theo danh bạ Zalo, nhóm đã rời thì đóng ô soạn', async () => {
  z.S.ghim = ['u902']; z.S.khac = [{ id: '904', type: 1 }]; C = await moCong(B.dir, z); await doi(() => A.nick.z1?.tt.st === 'ok'); A.nick.z1.nghiAnh = 5; await doi(() => A.kho.conv(MOI) && A.kho.conv(VY).ghim && A.kho.conv(MOI).khac);
  const a = await z1(); assert.deepEqual([a.src, a.gui, a.tt.st], ['bot', true, 'ok']); assert.equal(A.kho.conv(HOA).name, 'Hoà gợi nhớ'); assert.equal(A.kho.conv(DOI).name, 'Sông Xanh (tên mới)'); assert.ok(A.kho.conv('z1:0:90200'), 'bạn chưa từng nhắn cũng có trong danh bạ');
  const c = (await conv(DOI)).conv; assert.deepEqual([c.gui, c.qr, c.vai, c.cuHon], [true, true, 2, false]); const t = (await conv(TAT)).conv; assert.equal(t.roi.ly, 'khong'); assert.equal(t.gui, false); assert.equal((await goi('gui', { id: TAT, text: 'a' })).st, 400);
  // bot ghi lại tên cũ thì không được đè tên Zalo, nhưng số chủ đề Telegram vẫn phải cập nhật
  const f = path.join(B.d, 'topics.json'), o = JSON.parse(fs.readFileSync(f)); o.topics[21] = { ...o.topics[11], topicId: 21 }; delete o.topics[11]; o.topics[22] = { topicId: 22, zaloId: '950', type: 0, name: 'Khách lạ' }; fs.writeFileSync(f, JSON.stringify(o)); await doi(() => A.kho.conv(HOA).topic === 21); assert.equal(A.kho.conv(HOA).name, 'Hoà gợi nhớ'); assert.equal(A.kho.conv('z1:0:950').name, 'Khách lạ');
  await tin('900', 'Alo'); assert.equal(A.kho.tenOf('z1', '900'), 'Hoà gợi nhớ');
});

test('không cho quét mã, ngắt Zalo 1; bot đời cũ chưa có đường ống thì không lấy tin cũ được', async () => {
  for (const [k, b] of [['zalo/qr', { hieu: true }], ['zalo/lai', {}], ['ngat', {}]]) assert.equal((await goi(k, { acc: 'z1', ...b })).st, 400, k); if (!process.env.MM_CONGBOT) assert.equal((await goi('zalo/cu', { acc: 'z1', ngay: 7 })).st, 400); assert.equal(A.nick.z1.tt.st, 'ok'); assert.ok(fs.existsSync(path.join(B.d, 'cong-app.sock'))); assert.equal(A.kho.q("SELECT cfg FROM acc WHERE id='z1'").get().cfg || '', '');
});

test('gửi tin: hiện ngay, bot nhận lại thì không thành hai tin', async () => {
  const dem = () => A.kho.q("SELECT count(*) n FROM msg WHERE conv=? AND text='Mai họp 8h'").get(DOI).n; await goi('gui', { id: DOI, text: 'Mai họp 8h' }); await doi(() => dem() === 1); const g = z.cuoi('/api/group/sendmsg'); assert.equal(g.message, 'Mai họp 8h'); assert.equal(g.grid, '901');
  const m = A.kho.q("SELECT r,id,x FROM msg WHERE conv=? AND text='Mai họp 8h'").get(DOI); assert.equal(JSON.parse(m.x).tam, 1);
  z.L.emit('message', { type: 1, threadId: '901', isSelf: true, data: { msgId: m.id.slice(3), cliMsgId: '4455', uidFrom: '555', ts: String(Date.now()), msgType: 'webchat', content: 'Mai họp 8h' } }); B.dong('todo-inbound.jsonl', { msgId: m.id.slice(3), zaloId: '901', type: 1, uidFrom: '555', isSelf: true, ts: Date.now(), content: 'Mai họp 8h' });
  await doi(() => !JSON.parse(A.kho.q('SELECT x FROM msg WHERE r=?').get(m.r).x).tam); assert.equal(dem(), 1); assert.equal(A.kho.q('SELECT cli FROM goc WHERE r=?').get(m.r).cli, '4455'); assert.equal((await conv(DOI)).tin.at(-1).g, 1);
  // Zalo dội về bằng mã khác mã lúc gửi: vẫn chỉ một tin
  await goi('gui', { id: DOI, text: 'Tin thứ hai' }); await doi(() => A.kho.q("SELECT 1 FROM msg WHERE text='Tin thứ hai'").get()); z.L.emit('message', { type: 1, threadId: '901', isSelf: true, data: { msgId: '777001', cliMsgId: '4456', uidFrom: '555', ts: String(Date.now()), msgType: 'webchat', content: 'Tin thứ hai' } }); B.dong('todo-inbound.jsonl', { msgId: '777001', zaloId: '901', type: 1, uidFrom: '555', isSelf: true, ts: Date.now(), content: 'Tin thứ hai' });
  await doi(() => A.kho.q("SELECT 1 FROM msg WHERE id='z1:777001'").get()); await ngu(120); assert.equal(A.kho.q("SELECT count(*) n FROM msg WHERE text='Tin thứ hai'").get().n, 1);
  // Việc thu hồi dùng đúng mã gốc
  const r = A.kho.q("SELECT r FROM msg WHERE id='z1:777001'").get().r; z.api.undo = async (...a) => { z.undo = a; return {}; }; assert.equal((await goi('thuhoi', { r })).st, 200); assert.deepEqual(z.undo, [{ msgId: '777001', cliMsgId: '4456' }, '901', 1]); assert.equal(A.kho.q('SELECT del FROM msg WHERE r=?').get(r).del, 1);
});

test('tin cũ nhập từ kho của bot: tìm lại được mã gốc để thả cảm xúc và trả lời', async () => {
  const q = B.quote({ ts: String(T0 - 5000), content: 'Tin có mã gốc', cliMsgId: '991', luc: Date.now(), tg: 1776 }), khac = B.quote({ ts: String(T0 - 4000), content: 'Album ảnh hai', cliMsgId: '992', luc: Date.now(), tg: 1777 }), ma = B.db.prepare('INSERT INTO msg_key VALUES(?,?,?)'); ma.run(q.msgId, 1776, 1); ma.run('880088', 1777, 1);
  const r = await doi(() => A.kho.q('SELECT r FROM msg WHERE id=?').get(`z1:${q.msgId}`)?.r); assert.equal(A.kho.q('SELECT 1 FROM goc WHERE r=?').get(r), undefined); const m = (await conv(HOA)).tin.find(m => m.r === r); assert.equal(m.g, 1); assert.equal(A.kho.q('SELECT cli FROM goc WHERE r=?').get(r).cli, '991');
  assert.equal(A.bot.quote('880088'), null, 'mã trỏ sang tin khác thì không dùng nhầm'); assert.ok(khac);
  assert.equal((await goi('cx', { r, icon: '/-heart' })).st, 200); const c = z.cuoi('/api/message/reaction'); assert.match(JSON.stringify(c), new RegExp(q.msgId)); assert.match(JSON.stringify(c), /991/); assert.equal((await conv(HOA)).tin.find(m => m.r === r).cx[0].me, 1);
  await goi('gui', { id: HOA, text: 'Trả lời đây', trich: r }); await doi(() => z.cuoi('/api/message/quote')); assert.equal(z.cuoi('/api/message/quote').qmsgCliId, '991');
  // Tin không có mã gốc ở đâu cả thì nói rõ, không làm bừa
  const la = A.kho.q("SELECT r FROM msg WHERE conv=? AND text LIKE 'tin nhóm tắt%' LIMIT 1").get(TAT).r; const e = await goi('cx', { r: la, icon: '/-heart' }); assert.equal(e.st, 502); assert.match(e.j.loi, /thiếu mã gốc/);
});

test('tin cũ thiếu mã phụ của Zalo: ảnh, tệp, chữ vẫn trả lời được; việc cần mã phụ thì nói rõ', async () => {
  const dong = o => B.dong('todo-inbound.jsonl', { zaloId: '901', type: 1, uidFrom: '900', ts: T0 - 9000, ...o }), rCua = id => doi(() => A.kho.q('SELECT r FROM msg WHERE id=?').get(`z1:${id}`)?.r), guiTrich = async (conv, r, text) => { await goi('gui', { id: conv, text, trich: r }); const k = conv === DOI ? '/api/group/quote' : '/api/message/quote'; await doi(() => z.cuoi(k)?.message === text); return z.cuoi(k); };
  dong({ msgId: '7100001', msgType: 'chat.photo', content: { title: 'Tủ điện', href: 'https://photo-stal-9.zdn.vn/cu.jpg', thumb: 'https://photo-stal-9.zdn.vn/cu-nho.jpg', params: '{"width":900,"height":1200}' } }); dong({ msgId: '7100002', msgType: 'share.file', content: { title: 'Báo giá.pdf', href: 'https://file-stal-1.dlfl.vn/x', params: '{"fileSize":"2048","fileExt":"pdf"}' }, ts: T0 - 8000 }); dong({ msgId: '7100003', content: 'Chữ cũ trong nhóm', ts: T0 - 7000 }); dong({ msgId: '7100004', msgType: 'chat.sticker', content: { id: 21862, catId: 1, type: 7 }, ts: T0 - 6000 });
  const [anh, tep, chu, dan] = [await rCua('7100001'), await rCua('7100002'), await rCua('7100003'), await rCua('7100004')]; const tin = (await conv(DOI)).tin; for (const r of [anh, tep, chu, dan]) { const m = tin.find(m => m.r === r); assert.equal(m.g, undefined); assert.equal(m.tl, 1); }
  let q = await guiTrich(DOI, anh, 'Đã xem ảnh'); assert.deepEqual([q.qmsgOwner, q.qmsgId, q.qmsgCliId, q.qmsgTs, q.qmsgType].map(String), ['900', '7100001', String(T0 - 9000), String(T0 - 9000), '32']); const a = JSON.parse(q.qmsgAttach); assert.equal(a.thumbUrl, 'https://photo-stal-9.zdn.vn/cu-nho.jpg'); assert.equal(a.oriUrl, 'https://photo-stal-9.zdn.vn/cu.jpg'); assert.equal(JSON.parse(a.params).width, 900);
  const tl = await doi(async () => (await conv(DOI)).tin.find(m => m.text === 'Đã xem ảnh')); assert.deepEqual([tl.reply.g, tl.reply.k, tl.reply.r], ['7100001', 'photo', anh]); assert.equal(A.kho.q('SELECT 1 FROM goc WHERE r=?').get(anh), undefined, 'mã đoán thì không được cất như mã thật');
  q = await guiTrich(DOI, tep, 'Giá này được'); assert.equal(String(q.qmsgType), '46'); assert.equal(JSON.parse(q.qmsgAttach).title, 'Báo giá.pdf'); assert.equal(JSON.parse(JSON.parse(q.qmsgAttach).params).fileExt, 'pdf');
  q = await guiTrich(DOI, chu, 'Ừ'); assert.equal(q.qmsg, 'Chữ cũ trong nhóm'); assert.equal(JSON.parse(q.qmsgAttach).type, 0, 'tin chữ trong nhóm phải kèm phần định dạng, không thì Zalo báo 114'); q = await guiTrich(DOI, dan, 'Haha'); assert.equal(JSON.parse(q.qmsgAttach).id, 21862);
  const e = await goi('cx', { r: anh, icon: '/-heart' }); assert.equal(e.st, 502); assert.match(e.j.loi, /thiếu mã gốc/);
  // Tin chép từ nhóm Telegram không có mã nào của Zalo, và tin nhật ký cuộc gọi: không đánh dấu trả lời được
  const la = A.kho.add({ id: 'z1:tg99', conv: DOI, ts: T0 - 5000, uid: '', self: 0, who: 'Tâm', kind: 'text', text: 'Từ Telegram' }), goiR = A.kho.add({ id: 'z1:7100009', conv: DOI, ts: T0 - 4000, uid: '900', self: 0, who: 'Hoà', kind: 'call', text: 'Cuộc gọi' }), minh = A.kho.add({ id: 'z1:c170000123', conv: DOI, ts: T0 - 3000, uid: '555', self: 1, kind: 'text', text: 'Tin của mình từ điện thoại' }), l2 = (await conv(DOI)).tin, c = r => l2.find(m => m.r === r); assert.deepEqual([c(la).tl, c(goiR).tl, c(minh).tl], [undefined, undefined, 1]);
  q = await guiTrich(DOI, minh, 'Nhắc lại'); assert.deepEqual([q.qmsgOwner, q.qmsgId, q.qmsgCliId].map(String), ['555', '0', '170000123']);
});

test('Zalo không nhận trích dẫn: tin không gửi, nói rõ, gửi lại được bằng bản không trích dẫn', async () => {
  const r = A.kho.q("SELECT r FROM msg WHERE id='z1:7100001'").get().r, cu = z.api.sendMessage; let n = 0; z.api.sendMessage = async (m, ...a) => { if (m.quote) { n++; throw Object.assign(new Error('Tham số không hợp lệ'), { code: 114 }); } return cu(m, ...a); };
  await goi('gui', { id: DOI, text: 'Trích không được', trich: r }); const g = await doi(async () => (await conv(DOI)).cho.find(g => g.st === 'loi')); assert.match(g.err, /không nhận trích dẫn/); assert.equal(n, 1); await goi('gui/lai', { id: g.id }); await doi(() => n === 2); await doi(async () => (await conv(DOI)).cho.find(g => g.st === 'loi'));
  await goi('gui/lai', { id: g.id, khongTrich: true }); await doi(() => z.cuoi('/api/group/sendmsg').message === 'Trích không được'); const m = await doi(async () => (await conv(DOI)).tin.find(m => m.text === 'Trích không được')); assert.equal(m.reply, undefined); assert.equal((await conv(DOI)).cho.length, 0); z.api.sendMessage = cu;
});

test('ghim, tắt báo, mục Khác, đánh dấu chưa đọc: đặt luôn trên Zalo', async () => {
  assert.equal((await goi('conv', { id: HOA, ghim: true })).st, 200); assert.ok(z.S.ghim.includes('u900')); await goi('conv', { id: DOI, tat: 3600 }); assert.ok(z.cuoi('/api/social/profile/setmute')); await goi('khac', { id: MOI, on: false }); assert.deepEqual(z.S.khac, []); assert.equal(A.kho.conv(MOI).khac, 0); await goi('conv', { id: HOA, chuadoc: true }); await doi(() => z.cuoi('/api/conv/addUnreadMark'));
});

test('xoá hội thoại: đúng mã tin cuối. Nhóm tắt chuyển Telegram thì hỏi Zalo lấy mã', async () => {
  const r = await tin('900', 'Tin cuối của Hoà'), id = A.kho.q('SELECT id FROM msg WHERE r=?').get(r).id.slice(3); assert.equal((await goi('xoachat', { id: HOA })).st, 200); const c = z.cuoi('/api/message/deleteconver').conver; assert.deepEqual([c.globalMsgId, c.cliMsgId, c.ownerId].map(String), [id, `17${id}`, '900']); assert.ok(A.kho.q('SELECT count(*) n FROM msg WHERE conv=?').get(HOA).n > 3, 'bản trong app vẫn còn');
  B.dong('todo-inbound.jsonl', { msgId: '66001', zaloId: '904', type: 1, uidFrom: '900', ts: Date.now(), content: 'Không có mã gốc' }); await doi(() => A.kho.q("SELECT 1 FROM msg WHERE id='z1:66001'").get()); z.api.getGroupChatHistory = async g => ({ groupMsgs: g === '904' ? [{ data: { msgId: '66001', cliMsgId: '31', msgType: 'webchat', content: 'Không có mã gốc' } }] : [] });
  assert.equal((await goi('xoachat', { id: MOI })).st, 200); assert.equal(String(z.cuoi('/api/group/deleteconver').conver.cliMsgId), '31');
});

test('nhóm: rời, giải tán, cài đặt; lỗi của Zalo hiện bằng tiếng Việt', async () => {
  assert.equal((await goi('nhom/roi', { id: DOI })).st, 502, 'trưởng nhóm phải chọn người thay'); assert.equal((await goi('nhom/roi', { id: MOI, im: true })).st, 200); assert.ok(!z.S.nhom[904].tv.includes('555')); assert.equal((await conv(MOI)).conv.roi.ly, 'roi');
  const g = await goi(`nhom/cai?id=${DOI}`); assert.equal(g.st, 200); z.S.loi['/api/group/disperse'] = { m: 'x', ma: 166 }; const e = await goi('nhom/giaitan', { id: DOI }); assert.equal(e.st, 502); assert.match(e.j.loi, /không có quyền/); delete z.S.loi['/api/group/disperse']; assert.equal((await goi('nhom/giaitan', { id: DOI })).st, 200); assert.equal(z.S.nhom[901], undefined); assert.equal((await conv(DOI)).conv.roi.ly, 'giaitan');
});

test('danh bạ, lời mời, chặn; người đang gõ và tin bị thu hồi báo sang app', async () => {
  const d = (await goi('danhba?acc=z1')).j; assert.ok(d.ban.some(b => b.uid === '900' && b.sdt === '0903456789')); assert.ok(!d.nhom.some(n => [TAT, MOI, DOI].includes(n.conv))); { const e = await goi('ban', { acc: 'z1', uid: '90200', viec: 'chan' }); assert.equal(e.st, 200, JSON.stringify([e.j, z.S.la])); } assert.deepEqual(z.S.chan, ['90200']); await goi('ban', { acc: 'z1', uid: '90200', viec: 'bochan' });
  const r = await tin('902', 'Sẽ thu hồi'), id = A.kho.q('SELECT id FROM msg WHERE r=?').get(r).id.slice(3); z.L.emit('undo', { data: { content: { globalMsgId: id } } }); await doi(() => A.kho.q('SELECT del FROM msg WHERE r=?').get(r).del);
  // nhóm từng ghi là đã rời mà có tin mới thì mở lại
  z.S.nhom[903] = { ten: 'Nhóm bị tắt', truong: '900', tv: ['555', '900'], cai: {} }; await tin('900', 'Mời lại rồi nhé', { nhom: '903' }); await doi(async () => !(await conv(TAT)).conv.roi);
});

test('người mới kết bạn mà mình nhắn trước: lấy tên và ảnh của họ, không lấy tên chính chủ', async () => {
  const S = z.S, ten = id => A.kho.conv(id)?.name, doc = async (id, tab = 'all') => (await goi(`convs?acc=z1&tab=${tab}`)).j.convs.find(c => c.id === id); Object.assign(S.nguoi, { 71000: 'Lê Thị Mới', 71001: 'Chủ Nick Thử', 71002: 'Trần Văn Sau', 71003: 'Người Gửi Trước' }); S.mat = { 71000: 'https://s120-ava-talk.zadn.vn/m0.jpg', 71001: 'https://s120-ava-talk.zadn.vn/m1.jpg', 71002: 'https://s120-ava-talk.zadn.vn/m2.jpg', 71003: 'https://s120-ava-talk.zadn.vn/m3.jpg' };
  assert.equal(A.kho.q("SELECT who FROM acc WHERE id='z1'").get().who, 'Chủ Nick Thử'); A.nick.z1.nghiAnh = 60; A.nick.z1.nghiHoi = 5;
  await tin('555', 'Chào em, anh Chủ Nick đây', { rieng: '71000' }); assert.equal(ten('z1:0:71000'), 'Chưa rõ tên', 'trong lúc chờ Zalo trả lời cũng không được mang tên chính chủ'); await doi(() => ten('z1:0:71000') === 'Lê Thị Mới'); const c = await doc('z1:0:71000'); assert.match(c.anh, /^z1:u:71000\?v=/); assert.match((await conv('z1:0:71000')).conv.anh, /^z1:u:71000/); assert.equal(c.last_self, 1);
  await tin('71000', 'Dạ em chào anh'); assert.equal(ten('z1:0:71000'), 'Lê Thị Mới'); assert.equal((await conv('z1:0:71000')).tin.at(-1).who, 'Lê Thị Mới');
  // người đó nhắn trước thì có tên ngay, ảnh về sau
  await tin('71003', 'Anh ơi'); assert.equal(ten('z1:0:71003'), 'Người Gửi Trước'); await doi(() => A.kho.anh('z1', 'u', '71003'));
  // người trùng đúng tên với chính chủ: Zalo xác nhận thì giữ, và không hỏi lại mãi
  await tin('71001', 'Tôi trùng tên anh'); await doi(() => ten('z1:0:71001') === 'Chủ Nick Thử'); await ngu(80); const hoi = () => z.lenh.filter(l => l[0].endsWith('getprofiles/v2')).length, k = hoi(); await tin('71001', 'Nhắn thêm'); await ngu(150); assert.equal(hoi(), k); assert.equal(ten('z1:0:71001'), 'Chủ Nick Thử');
  // Zalo đang lỗi thì lần có tin sau hỏi lại
  const L = '/api/social/friend/getprofiles/v2'; S.loi[L] = { ma: -1, m: 'bận' }; await tin('555', 'Alo', { rieng: '71002' }); await doi(() => hoi() > k); await doi(() => !A.nick.z1.dangAnh); assert.equal(ten('z1:0:71002'), 'Chưa rõ tên'); delete S.loi[L]; await tin('555', 'Có đó không', { rieng: '71002' }); await doi(() => ten('z1:0:71002') === 'Trần Văn Sau'); assert.ok(A.kho.anh('z1', 'u', '71002'));
});

test('cuộc đã mang sai tên từ trước: nối lại là tự sửa, bot ghi sai cũng không đè; Cloud của tôi và nhóm không đặt ảnh vẫn có hình', async () => {
  const { kho } = A, dat = (u, n, t) => { kho.setConv({ acc: 'z1', zid: u, type: 0, name: n }); kho.q('DELETE FROM ten WHERE uid=?').run(u); if (t) kho.setTen('z1', u, t); kho.q('DELETE FROM anh WHERE id=?').run(`z1:u:${u}`); }, ten = u => kho.conv(`z1:0:${u}`).name, S = z.S; Object.assign(S.nguoi, { 71010: 'Đặng Kho Bãi', 71011: 'Võ Thủ Quỹ' }); Object.assign(S.mat, { 71010: 'https://s120-ava-talk.zadn.vn/m10.jpg', 71011: 'https://s120-ava-talk.zadn.vn/m11.jpg' });
  await tin('71010', 'a'); await tin('71011', 'b'); await doi(() => !A.nick.z1.dangAnh); dat('71010', 'Chủ Nick Thử', 'Đặng Kho Bãi'); dat('71011', 'Chủ Nick Thử', 'Chủ Nick Thử'); assert.deepEqual([ten('71010'), ten('71011'), ten('71001')], ['Chủ Nick Thử', 'Chủ Nick Thử', 'Chủ Nick Thử']);
  S.nhom[904].khongAnh = true; kho.q("DELETE FROM anh WHERE id='z1:g:904'").run(); await C.tat(); await doi(() => A.nick.z1.tt.st === 'dut'); C = await moCong(B.dir, z); await doi(() => ten('71010') === 'Đặng Kho Bãi' && ten('71011') === 'Võ Thủ Quỹ'); assert.equal(ten('71001'), 'Chủ Nick Thử', 'người trùng tên thật thì giữ'); await doi(() => kho.anh('z1', 'u', '71010') && kho.anh('z1', 'u', '71011'));
  // tên chủ đề Telegram đang ghi tên chính chủ
  const f = path.join(B.d, 'topics.json'), o = JSON.parse(fs.readFileSync(f)); o.topics[31] = { topicId: 31, zaloId: '71010', type: 0, name: 'Chủ Nick Thử' }; o.topics[32] = { topicId: 32, zaloId: '71020', type: 0, name: 'Chủ Nick Thử' }; fs.writeFileSync(f, JSON.stringify(o)); await doi(() => kho.conv('z1:0:71020')); assert.equal(ten('71010'), 'Đặng Kho Bãi'); assert.equal(kho.conv('z1:0:71010').topic, 31); assert.equal(ten('71020'), 'Chưa rõ tên');
  const ds = (await goi('danhba?acc=z1')).j; for (const u of ['900', '902']) kho.setAnh('z1', 'u', u, `https://s120-ava-talk.zadn.vn/${u}.jpg`); const g = kho.anh('z1', 'g', '904'); assert.ok(Array.isArray(g) && g.length === 2 && g.every(x => /^z1:u:90[02]\?v=/.test(x)), JSON.stringify(g)); const may = kho.get('z1.cloud').split(':')[2]; assert.equal(kho.anh('z1', 'u', may), 'may'); assert.equal((await conv(kho.get('z1.cloud'))).conv.anh, 'may'); assert.ok(!ds.ban.some(b => b.conv === kho.get('z1.cloud'))); await tin('555', 'Ghi chú', { rieng: may }); assert.equal(ten(may), 'Cloud của tôi');
});

test('bot khởi động lại: báo rõ, thao tác bị từ chối, xong thì tự nối lại và không hỏi lại cả danh bạ', async () => {
  const n0 = z.lenh.filter(l => l[0] === '/api/social/friend/getfriends').length; await C.tat(); await doi(() => A.nick.z1.tt.st === 'dut'); assert.match((await z1()).tt.loi, /khởi động lại/); const e = await goi('conv', { id: VY, ghim: true }); assert.equal(e.st, 502); assert.match(e.j.loi, /tự nối lại/); await tinKhongCong();
  C = await moCong(B.dir, z); await doi(() => A.nick.z1.tt.st === 'ok'); assert.equal((await z1()).tt.loi, undefined); C.dut(); await doi(() => A.nick.z1.tt.st === 'dut'); assert.match((await z1()).tt.loi, /mất kết nối với Zalo/); C.noi(); await doi(() => A.nick.z1.tt.st === 'ok'); assert.equal((await goi('conv', { id: VY, ghim: true })).st, 200);
  assert.equal(z.lenh.filter(l => l[0] === '/api/social/friend/getfriends').length, n0);
  await A.tat(); A = await mo(); U = `http://127.0.0.1:${A.port}`; await A.xong; await doi(() => A.nick.z1?.tt.st === 'ok'); await doi(() => A.nick.z1.sdtBan?.get('900')); await ngu(100); assert.equal(z.lenh.filter(l => l[0] === '/api/social/friend/getfriends').length, n0, 'app khởi động lại trong 6 giờ thì dùng danh bạ đã lưu'); assert.equal(A.kho.conv(HOA).name, 'Hoà gợi nhớ');
});
test('số điện thoại app giữ: họ ẩn số thì vẫn còn, chủ xoá rồi thì khởi động lại không tự hiện về', async () => {
  const V = 'z1:0:900', s = () => A.kho.soDt.cua(V).map(x => x.nguon), so = A.nick.z1.sdtBan.get('900'); assert.deepEqual(s(), ['ban']); z.S.anSo.push('900'); A.kho.set('z1.lucBan', 0); await A.nick.z1.hoiBan(); assert.equal(A.nick.z1.sdtBan.get('900'), undefined); assert.equal(A.kho.get('z1.sdt')['900'], undefined); assert.deepEqual(s(), ['ban']); A.kho.soDt.bo(V, so); assert.deepEqual(s(), []);
  await A.tat(); A = await mo(); U = `http://127.0.0.1:${A.port}`; await A.xong; await doi(() => A.nick.z1?.tt.st === 'ok' && A.nick.z1.sdtBan); await ngu(100); assert.deepEqual(s(), []);
});
/** Không có cổng thì tin mới vẫn phải về bình thường */
async function tinKhongCong() { B.dong('todo-inbound.jsonl', { msgId: '99001', zaloId: '902', type: 0, uidFrom: '902', ts: Date.now(), content: 'Lúc bot tắt cổng' }); await doi(() => A.kho.q("SELECT 1 FROM msg WHERE id='z1:99001'").get()); }
