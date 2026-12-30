import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import { dung } from '../server.mjs';
import { keTiep } from '../lib/so.mjs';
import { haiLan } from '../lib/ocr.mjs';
import { May, biaDat } from '../lib/may.mjs';
import { sdt } from '../lib/zalo-nhom.mjs';
import { mauGan } from '../lib/nhan.mjs';
import { PNG } from './gia.mjs';

process.env.TZ = 'Asia/Ho_Chi_Minh'; const { docGio, docViec } = await import('../public/gio.js');
const N = 864e5, vn = s => Date.parse(`${s}+07:00`), ngu = ms => new Promise(r => setTimeout(r, ms));
const doi = async (f, ms = 5000) => { const t = Date.now(); for (;;) { const r = await f(); if (r) return r; if (Date.now() - t > ms) throw new Error('đợi quá lâu: ' + f); await ngu(20); } };
const HU = '88001', NHOM = `z2:1:${HU}`, AN = 'z2:0:40001'; let A, U, ck, data, L, mid = 100; const lenh = [], tra = {}, may = { coAnh: true, coTieng: true, doc: async () => ({ w: 800, h: 400, dong: [{ x: 100, y: 40, w: 180, h: 20, g: 0, s: 'BÁO GIÁ CÁP', n: 0 }, { x: 100, y: 80, w: 180, h: 20, g: 0, s: 'Tổng 471.500.000', n: 1 }] }), nghe: async () => 'Chiều nay hai giờ em giao', dong() {} };
const claude = { co: true, lan: 0, async hoi({ prompt }) { this.lan++; if (this.hong) throw Object.assign(new Error('limit'), { han: true }); return { text: JSON.stringify({ d: JSON.parse(prompt.slice(prompt.lastIndexOf('\n') + 1)).map(s => `VI ${s}`) }) }; } };
const goi = async (k, b) => { const r = await fetch(`${U}/api/${k}`, { method: b === undefined ? 'GET' : 'POST', headers: { cookie: ck, ...(b === undefined ? {} : { 'content-type': 'application/json', 'x-mm': '1' }) }, body: b === undefined ? undefined : JSON.stringify(b) }); return { st: r.status, j: await r.json().catch(() => null), r }; };
const tin = (uid, content, o = {}) => { const id = String(++mid); L.emit('message', { type: o.rieng ? 0 : 1, threadId: o.rieng || HU, isSelf: uid === '70000', data: { msgId: id, cliMsgId: `c${id}`, uidFrom: uid, dName: `Người ${uid}`, ts: String(o.ts || Date.now()), msgType: o.k || 'webchat', content } }); return doi(() => A.kho.q('SELECT r FROM msg WHERE id=?').get(`z2:${id}`)?.r); };

before(async () => {
  data = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-')); L = new EventEmitter(); L.start = () => L.emit('connected'); L.stop = () => {}; L.requestOldMessages = () => {};
  const san = { getOwnId: () => '70000', listener: L, fetchAccountInfo: async () => ({ profile: { displayName: 'Nick Phụ' } }), getAllFriends: async () => [{ userId: '40001', displayName: 'An Vật Tư', phoneNumber: '84903456789' }], getAllGroups: async () => ({ gridVerMap: { [HU]: '1' } }), getGroupInfo: async () => ({ gridInfoMap: { [HU]: { name: 'Nhóm Kho', creatorId: '40002', adminIds: tra.pho ? ['70000'] : [], memberIds: ['40001', '40002', '70000'], totalMember: 3 } } }), getCloudMessage: async () => ({ groupMsgs: [], hasMore: 0 }), getUserInfo: async () => ({ changed_profiles: {} }), getPinConversations: async () => ({ conversations: [] }), getMute: async () => ({ chatEntries: [], groupChatEntries: [] }) };
  const api = new Proxy(san, { get: (o, k) => o[k] || (typeof k === 'string' && k !== 'then' ? async (...a) => { lenh.push([k, ...a]); const v = tra[k]; if (v instanceof Error) throw v; return typeof v === 'function' ? v(...a) : v ?? {}; } : undefined) });
  A = await dung({ data, bot: '', port: 0, tele: null, claude, may, log: () => {}, hoan: 0, nhip: 40, tep: { fetchFn: async () => new Response(PNG, { headers: { 'content-type': 'image/png' } }) }, zalo: async () => ({ LoginQRCallbackEventType: { QRCodeGenerated: 0, GotLoginInfo: 4 }, Zalo: class { async loginQR(o, cb) { cb({ type: 4, data: { cookie: [], imei: 'i', userAgent: 'u' } }); return api; } } }) });
  U = `http://127.0.0.1:${A.port}`; const z = A.nick.z2; z.nghiNhom = z.nghiAnh = 5; ck = (await goi('vao', { mk: 'mat-khau-thu' })).r.headers.get('set-cookie').split(';')[0];
  await goi('zalo/qr', { acc: 'z2', hieu: true }); await doi(() => z.tt.st === 'ok'); await doi(() => A.kho.conv(NHOM)); await doi(() => A.kho.conv(AN));
});
after(async () => { await A.tat(); fs.rmSync(data, { recursive: true, force: true }); });

test('giờ lặp lại giữ đúng giờ Việt Nam, tháng thiếu ngày thì lấy ngày cuối', () => {
  const s = vn('2026-12-24T12:00'); assert.equal(keTiep(vn('2026-12-20T08:00'), 'ngay', s), vn('2026-12-25T08:00')); assert.equal(keTiep(vn('2026-12-21T08:00'), 'tuan', s), vn('2026-12-28T08:00'));
  assert.equal(keTiep(vn('2026-12-26T08:00'), 'lamviec', vn('2026-12-26T09:00')), vn('2026-12-28T08:00'), 'thứ Bảy thì nhảy qua Chủ nhật');
  const t2 = keTiep(vn('2027-01-31T08:00'), 'thang', vn('2027-01-31T09:00'), 31); assert.equal(t2, vn('2027-02-28T08:00')); assert.equal(keTiep(t2, 'thang', t2 + 1, 31), vn('2027-03-31T08:00')); assert.equal(keTiep(1, 'bậy'), 0);
});
test('hiểu giờ viết trong câu tiếng Việt', () => {
  const luc = vn('2026-12-22T10:00'), g = s => docGio(s, luc)?.at; for (const [s, k] of [['9h mai gọi Kho Cáp', '2026-12-23T09:00'], ['2 tiếng nữa', '2026-12-22T12:00'], ['chiều thứ 6', '2026-12-25T14:00'], ['25/12 lúc 8h30', '2026-12-25T08:30'], ['3h chiều nay', '2026-12-22T15:00']]) assert.equal(g(s), vn(k), s);
  for (const s of ['ống 1/2 inch', 'chị Mai duyệt giúp', 'giá 1.250.000', 'cáp 4x120']) assert.equal(docGio(s, luc), null, s); const v = docViec('nhắc tôi 9h mai gọi anh Tuấn', luc); assert.equal(v.at, vn('2026-12-23T09:00')); assert.match(v.chu, /^gọi anh Tuấn$/i);
});
test('việc: tới giờ báo đúng một lần, hoãn, xong, lặp lại, tự xong khi họ trả lời', async () => {
  const nghe = new AbortController(), r = await fetch(`${U}/api/nghe`, { headers: { cookie: ck }, signal: nghe.signal }); let dong = ''; (async () => { try { for await (const c of r.body) dong += Buffer.from(c); } catch { /* đã đóng */ } })();
  const goc = await tin('40001', 'Mai duyệt giúp em', { rieng: '40001', ts: Date.now() - 6e4 }), v = (await goi('nv', { chu: ' Duyệt   bảng ', at: Date.now() + 200, r: goc })).j; assert.equal(v.chu, 'Duyệt bảng'); assert.equal(v.conv, AN); assert.match(v.tin, /Mai duyệt giúp em/);
  await doi(() => /event: nhacviec/.test(dong)); await ngu(200); assert.equal(dong.match(/event: nhacviec/g).length, 1); assert.equal((await goi('nv')).j.dem.qua, 1); assert.equal((await goi('nv/hoan', { id: v.id, at: Date.now() - 5 })).st, 400); await goi('nv/hoan', { id: v.id, at: Date.now() + 9e5 }); assert.equal((await goi('nv')).j.dem.qua, 0); await goi('nv/xong', { id: v.id }); assert.equal((await goi('nv')).j.ds.length, 0); assert.equal((await goi('nv')).j.xong[0].id, v.id); await goi('nv/xong', { id: v.id, on: false }); assert.equal((await goi('nv')).j.ds.length, 1); await goi('nv/xoa', { id: v.id }); nghe.abort();
  const l = (await goi('nv', { chu: 'Họp', at: Date.now() + 5e4, lap: 'ngay' })).j, x = (await goi('nv/xong', { id: l.id })).j; assert.equal(x.ke, l.at + N); assert.equal((await goi('nv')).j.ds[0].at, l.at + N); await goi('nv/xoa', { id: l.id });
  const c = (await goi('nv', { chu: 'Hỏi lại An', at: Date.now() + 9e5, conv: AN, cho: true })).j; await tin('70000', 'Anh hỏi lại nha', { rieng: '40001' }); assert.equal((await goi('nv')).j.ds.length, 1, 'mình nhắn thì chưa tính là họ trả lời'); await tin('40001', 'Em gửi rồi', { rieng: '40001', ts: Date.now() + 5 }); await doi(async () => !(await goi('nv')).j.ds.length); assert.equal((await goi('nv')).j.xong.find(k => k.id === c.id).ly, 'Họ đã trả lời');
  for (const b of [{ chu: '  ' }, { chu: 'a', at: Date.now() - 9e5 }, { chu: 'a', lap: 'ngay' }, { chu: 'a', cho: true, conv: AN }, { chu: 'a', at: 5 }]) assert.equal((await goi('nv', b)).st, 400, JSON.stringify(b)); assert.equal((await goi('nv/xong', { id: 9999 })).st, 404);
});
test('hẹn giờ gửi: đúng giờ mới đi, đổi giờ, gửi ngay, huỷ, trễ quá thì hỏi lại', async () => {
  tra.sendMessage = () => ({ message: { msgId: ++mid }, attachment: [] }); const n = () => lenh.filter(l => l[0] === 'sendMessage').length; assert.equal((await goi('gui', { id: NHOM, text: 'a', at: Date.now() + 9e5 })).st, 403, 'đang tắt gửi'); await goi('set', { gui: true });
  assert.equal((await goi('gui', { id: NHOM, text: 'a', at: Date.now() + 1000 })).st, 400); const a = (await goi('gui', { id: NHOM, text: 'Nhắc chuyển khoản', at: Date.now() + 9e5, khan: 1 })).j; await ngu(120); assert.equal(n(), 0); assert.equal((await goi('nv')).j.hen[0].id, a.id);
  A.kho.q('UPDATE gui SET at=? WHERE id=?').run(Date.now() - 10, a.id); await doi(() => n() === 1); assert.equal(lenh.at(-1)[1].urgency, 1); await doi(async () => (await goi(`conv?id=${NHOM}`)).j.tin.at(-1)?.text === 'Nhắc chuyển khoản');
  const b = (await goi('gui', { id: NHOM, text: 'Lần hai', at: Date.now() + 9e5 })).j; assert.equal((await goi('hen/doi', { id: b.id, at: Date.now() + 5 })).st, 400); assert.equal((await goi('hen/doi', { id: b.id, at: Date.now() + 18e5 })).st, 200); await goi('hen/doi', { id: b.id }); await doi(() => n() === 2); assert.equal((await goi('hen/doi', { id: b.id })).st, 400);
  const c = (await goi('gui', { id: NHOM, text: 'Bỏ', at: Date.now() + 9e5 })).j; assert.equal((await goi('gui/huy', { id: c.id })).j.text, 'Bỏ'); assert.equal((await goi('nv')).j.hen.length, 0);
  const d = (await goi('gui', { id: NHOM, text: 'Trễ', at: Date.now() + 9e5 })).j; A.kho.q('UPDATE gui SET at=? WHERE id=?').run(Date.now() - 2 * 36e5, d.id); await doi(() => A.hang.dong(d.id).st === 'loi'); assert.match(A.hang.dong(d.id).err, /đúng lúc hẹn/); assert.equal(n(), 2); await goi('gui/bo', { id: d.id });
});
test('chữ in đậm và lựa chọn gửi thành kiểu chữ của Zalo', async () => { const k = lenh.length; await goi('gui', { id: NHOM, text: 'Tin **gấp** nha' }); const l = await doi(() => lenh.slice(k).find(x => x[0] === 'sendMessage')); assert.equal(l[1].msg, 'Tin gấp nha'); assert.deepEqual(l[1].styles, [{ start: 4, len: 3, st: 'b' }]); });
test('tin nhanh, thẻ, đánh dấu, nháp, lưu trữ', async () => {
  let r = await goi('mau', { tat: 'Số TK', chu: 'Chào {ten}' }); assert.equal(r.j.ds[0].tat, 'sotk'); assert.equal((await goi('mau', { tat: 'sotk', chu: 'x' })).st, 409); assert.equal((await goi('mau', { tat: '!!', chu: 'x' })).st, 400); tra.getQuickMessageList = { items: [{ keyword: 'camon', message: { title: 'Cảm ơn' } }, { keyword: 'sotk', message: { title: 'khác' } }] }; r = await goi('mau/zalo', { acc: 'z2' }); assert.equal(r.j.n, 1); assert.equal(r.j.ds.find(m => m.tat === 'sotk').chu, 'Chào {ten}', 'không đè tin nhanh đang có');
  const t = (await goi('the', { ten: 'Nhà cung cấp', mau: 1 })).j.ds[0]; await goi('the/gan', { id: AN, the: t.id, on: true }); assert.deepEqual((await goi(`convs?the=${t.id}`)).j.convs.map(c => c.id), [AN]); assert.equal((await goi('the/gan', { id: AN, the: 999, on: true })).st, 404); tra.getLabels = { labelData: [{ text: 'Khách', color: '#d93a2f', conversations: ['u40001', `g${HU}`, 'u999'] }] }; assert.equal((await goi('the/zalo', {})).j.ds.find(x => x.ten === 'Khách').n, 2); await goi('the/xoa', { id: t.id }); assert.equal((await goi(`convs?the=${t.id}`)).j.convs.length, 0);
  const s = await tin('40002', 'Số tài khoản 0123'); await goi('sao', { r: s, on: true }); assert.equal((await goi('sao')).j.ds[0].r, s); assert.equal((await goi(`sao?conv=${AN}`)).j.ds.length, 0); await goi('sao', { r: [s], on: false }); assert.equal((await goi('sao')).j.ds.length, 0);
  await goi('nhap', { id: NHOM, chu: 'Đang soạn', trich: { r: s, ai: 'Kho', chu: 'x' } }); assert.equal((await goi(`nhap?id=${NHOM}`)).j.nhap.chu, 'Đang soạn'); assert.equal((await goi('convs?acc=z2')).j.convs.find(c => c.id === NHOM).nhap, 'Đang soạn'); await goi('nhap', { id: NHOM, chu: ' ' }); assert.equal((await goi(`nhap?id=${NHOM}`)).j.nhap, null);
  await goi('luutru', { id: NHOM, on: true }); assert.ok(!(await goi('convs?acc=z2')).j.convs.some(c => c.id === NHOM)); assert.deepEqual((await goi('convs?acc=z2&tab=luutru')).j.convs.map(c => c.id), [NHOM]); await goi('luutru', { id: NHOM, on: false }); assert.ok((await goi('convs?acc=z2')).j.convs.some(c => c.id === NHOM));
});
test('đọc chữ trong ảnh: làm một lần, tìm được, việc nền không đọc lại ảnh hỏng', async () => {
  let lan = 0; const doc = may.doc; may.doc = async (...a) => { lan++; return doc(...a); }; const r = await tin('40001', { href: 'https://photo-stal-1.zdn.vn/a.png', params: '{}' }, { k: 'chat.photo' }); const [x, y] = await Promise.all([goi('docanh', { r }), goi('docanh', { r })]); assert.equal(x.j.dong.length, 2); assert.deepEqual(x.j, y.j); await goi('docanh', { r }); assert.equal(lan, 1);
  const k = (await goi('search?q=471.500.000')).j.tin; assert.equal(k[0].r, r); assert.match(k[0].chu, /471\.500\.000/);
  const h = await tin('40001', { href: 'https://photo-stal-1.zdn.vn/b.png', params: '{}' }, { k: 'chat.photo' }); assert.equal((await goi(`../f/${h}`)).st, 200); may.doc = async () => { lan++; throw new Error('ảnh lạ'); }; A.soi.tai = () => 0; const n = lan; await A.soi.nen({ gio: 10 }); await A.soi.nen({ gio: 10 }); assert.equal(lan, n + 1); assert.equal((await goi('docanh', { r: h })).st, 500); may.doc = doc; assert.equal((await goi('docanh', { r: 99999 })).st, 404);
  A.soi.tai = () => 5; assert.equal(await A.soi.nen({ gio: 10 }), 0, 'máy bận thì nhường');
});
test('tin thoại thành chữ; dịch có nhớ, tôn trọng quyền đọc của trợ lý', async () => {
  const r = await tin('40001', { href: 'https://voice-aac-dl.zdn.vn/t.aac', params: JSON.stringify({ m4a: 'https://voice-aac-dl.zdn.vn/t.m4a', duration: 4000 }) }, { k: 'chat.voice' }); assert.equal((await goi('thoai/chu', { r })).j.chu, 'Chiều nay hai giờ em giao'); assert.equal((await goi('search?q=hai+gio+em+giao')).j.tin[0].r, r); const m = await tin('40001', 'chữ'); assert.equal((await goi('thoai/chu', { r: m })).st, 400);
  const n = claude.lan, d = (await goi('dich', { ds: ['Hello', '123', 'Hello'], sang: 'vi', conv: NHOM })).j.ds; assert.deepEqual(d, ['VI Hello', '123', 'VI Hello']); await goi('dich', { ds: ['Hello'], sang: 'vi', conv: NHOM }); assert.equal(claude.lan, n + 1); assert.equal((await goi('dich', { ds: ['Hi'], sang: 'xx' })).st, 400); assert.equal((await goi('dich', { ds: ['x'.repeat(6000), 'y'.repeat(6000), 'z'.repeat(6000)] })).st, 400);
  claude.hong = true; const h = await goi('dich', { ds: ['Good'] }); assert.equal(h.st, 502); assert.match(h.j.loi || JSON.stringify(h.j), /hạn mức/); claude.hong = false; await goi('conv', { id: NHOM, ai: false }); assert.equal((await goi('dich', { ds: ['Hello'], conv: NHOM })).st, 403); await goi('conv', { id: NHOM, ai: true });
  assert.equal(biaDat('Hãy đăng ký kênh để xem video mới'), true); assert.equal(biaDat('Anh ơi hàng về rồi'), false);
});
test('nhóm: quyền, bình chọn, duyệt người, rời nhóm; tắt gửi thì không làm gì trên Zalo', async () => {
  await goi('set', { gui: true });  const c = () => lenh.at(-1), POLL = { poll_id: 7, question: 'Ngày giao?', creator: '40002', options: [{ option_id: 1, content: 'Hai', votes: 1, voted: false, voters: ['40002'] }] }; tra.createPoll = tra.getPollDetail = () => POLL; tra.votePoll = {}; assert.equal((await goi('poll', { id: NHOM, hoi: 'Ngày giao?', lua: ['Hai', ' ', 'Ba'] })).st, 200); const p = lenh.findLast(l => l[0] === 'createPoll'); assert.deepEqual(p[1].options, ['Hai', 'Ba']); assert.equal(p[2], HU); assert.equal((await goi('poll', { id: NHOM, hoi: '', lua: ['a', 'b'] })).st, 502); assert.equal((await goi('poll', { id: AN, hoi: 'a', lua: ['a', 'b'] })).st, 502);
  const r = await tin('40001', 'tin của người khác'); assert.equal((await goi('xoachung', { r })).st, 502, 'chưa là phó nhóm'); tra.pho = true; await A.nick.z2.lamMoi(A.kho.conv(NHOM)); assert.equal((await goi('xoachung', { r })).st, 200); assert.equal(c()[0] === 'deleteMessage' || lenh.some(l => l[0] === 'deleteMessage'), true);
  tra.getPendingGroupMembers = { users: [{ uid: '40011', dpn: 'Xin Vào' }] }; assert.equal((await goi(`nhom/cho?id=${NHOM}`)).j.ds[0].name, 'Xin Vào'); await goi('nhom/duyet', { id: NHOM, uids: ['40011'], on: true }); assert.deepEqual(lenh.findLast(l => l[0] === 'reviewPendingMemberRequest')[1], { members: ['40011'], isApprove: true }); assert.equal((await goi('nhom/xemlink', { acc: 'z2', link: 'https://xau.vn/g/a' })).st, 502); assert.equal((await goi('tuxoa', { id: NHOM, ngay: 3 })).st, 502);
  await goi('set', { gui: false }); const n = lenh.length; for (const [k, b] of [['poll', { id: NHOM, hoi: 'a', lua: ['a', 'b'] }], ['nhom/ten', { id: NHOM, ten: 'x' }], ['nhom/roi', { id: NHOM }], ['ban', { acc: 'z2', uid: '40009', viec: 'gui' }], ['xoaminh', { r }], ['ghichu', { id: NHOM, chu: 'a' }]]) assert.equal((await goi(k, b)).st, 403, k); assert.equal(lenh.length, n); await goi('set', { gui: true });
  assert.equal((await goi('nhom/ten', { id: 'z9:1:1', ten: 'x' })).st, 404);
});
test('bạn bè: tìm số, lời mời, kết bạn', async () => {
  await goi('set', { gui: true });  assert.equal(sdt('0903 456 789'), '84903456789'); assert.equal(sdt('+84 903456789'), '84903456789'); assert.ok(!sdt('123')); assert.equal(mauGan('#d93a2f'), mauGan('d93a2f'));
  assert.equal((await goi(`ban/quanhe?id=${AN}`)).j.sdt, '0903456789');
  tra.findUser = { uid: '40077', display_name: 'Trần Thị Mới', avatar: '' }; tra.getFriendRequestStatus = { is_friend: 0 }; const t = (await goi('ban/tim', { acc: 'z2', sdt: '0903 456 700' })).j; assert.equal(t.uid, '40077'); assert.equal(t.sdt, '0903456700'); assert.equal((await goi('ban/tim', { acc: 'z2', sdt: 'abc' })).st, 502); await goi('ban', { acc: 'z2', uid: '40077', viec: 'gui', loi: 'Chào' }); assert.deepEqual(lenh.findLast(l => l[0] === 'sendFriendRequest').slice(1), ['Chào', '40077']);
  tra.getFriendRecommendations = { recommItems: [{ dataInfo: { recommType: 2, userId: '40088', displayName: 'Lê Mời', avatar: '', recommInfo: { message: 'Chào anh' } } }, { dataInfo: { recommType: 1, userId: '40090', displayName: 'Gợi ý' } }] }; tra.getSentFriendRequest = {}; const l = (await goi('ban/loimoi?acc=z2')).j; assert.equal(JSON.stringify(l).includes('Lê Mời'), true); assert.equal(JSON.stringify(l).includes('Gợi ý'), false); assert.ok((await goi('banbe?acc=z2')).j.ds.some(b => b.uid === '40001')); assert.equal((await goi('banbe?acc=z1')).st, 200);
});
test('máy đọc ảnh: việc người dùng chen trước việc nền, máy đọc chết thì báo lỗi rồi mở lại', async () => {
  const thu = [], mo = () => { const p = new EventEmitter(); p.send = (v, cb) => { thu.push(v.f); setTimeout(() => { if (v.f === 'chet') p.emit('exit', 1); else p.emit('message', { id: v.id, kq: { f: v.f } }); }, 10); cb(); }; p.kill = () => {}; return p; }, m = new May({ mau: '', moTho: mo, log: () => {} });
  const l = await Promise.allSettled([m.doc('1'), m.doc('nen'), m.doc('gap', true), m.doc('chet', true), m.doc('sau')]); assert.deepEqual(thu, ['1', 'gap', 'chet', 'nen', 'sau']); assert.deepEqual(l.map(x => x.status), ['fulfilled', 'fulfilled', 'fulfilled', 'rejected', 'fulfilled']); m.dong();
});
test('đọc ảnh hai lần: lấy bản chắc hơn, chữ nào bản kia có thêm dấu thì lấy bản kia', () => {
  assert.equal(haiLan({ t: 'BẢNG GIÁ VẬT TƯ ĐỢT 3', c: 93 }, { t: 'BANG GIÁ VAT TƯ BOT 3', c: 94 }).t, 'BẢNG GIÁ VẬT TƯ BOT 3'); assert.equal(haiLan({ t: 'lắp dat 25 mm', c: 95 }, { t: 'lắp đặt 25 mm', c: 95 }).t, 'lắp đặt 25 mm');
  assert.equal(haiLan({ t: '', c: 0 }, { t: 'Xử lý cảm biến', c: 93 }).t, 'Xử lý cảm biến'); assert.equal(haiLan({ t: 'Siêu Nam', c: 90 }, { t: 'Siêu Nári x', c: 40 }).t, 'Siêu Nam');
});
test('máy đọc ảnh giữ quá 1 GB RAM thì ảnh sau mở máy mới', async () => {
  let so = 0, tat = 0; const m = new May({ mau: '', log: () => {}, moTho: () => { so++; const p = new EventEmitter(); p.send = (v, cb) => { setTimeout(() => p.emit('message', { id: v.id, kq: v.f, ram: v.f === 'nang' ? 1.2e9 : 5e8 }), 5); cb(); }; p.kill = () => { tat++; }; return p; } });
  assert.deepEqual([await m.doc('a'), await m.doc('b')], ['a', 'b']); assert.equal(so, 1); assert.equal(await m.doc('nang'), 'nang'); assert.equal(await m.doc('c'), 'c'); assert.deepEqual([so, tat], [2, 1]); m.dong();
});
test('nghe tin thoại: người dùng bấm thì việc nền đang nghe dở nhường máy', async () => {
  const m = new May({ mau: '', log: () => {} }), thu = []; m.nghe1 = v => new Promise((ok, ko) => { thu.push(v.f); const t = setTimeout(() => ok(v.f), v.gap ? 10 : 5000); v.p = { kill: () => { clearTimeout(t); ko(new Error('bị dừng')); } }; });
  const nen = m.nghe('nen', '', false).catch(e => e.st), nen2 = m.nghe('nen2', '', false).catch(e => e.st), a = m.nghe('a', ''), b = m.nghe('b', ''); assert.equal(await nen, 503); assert.deepEqual([await a, await b], ['a', 'b']); await ngu(5); assert.deepEqual(thu, ['nen', 'a', 'b', 'nen2']); m.dong(); assert.equal(await nen2, 503, 'tắt app không phải là tin hỏng');
});
