/* Một người trên Zalo: tìm bằng số điện thoại, bảng thông tin khi bấm ảnh đại diện, tự đăng nhập lại khi rớt */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { dung } from '../server.mjs';
import { PNG } from './gia.mjs';
import { vaoGia, zaloGia } from './gia-zalo.mjs';

const ngu = ms => new Promise(r => setTimeout(r, ms)), doi = async (f, ms = 5000) => { const t = Date.now(); for (;;) { const r = await f(); if (r) return r; if (Date.now() - t > ms) throw new Error('đợi quá lâu: ' + f); await ngu(20); } };
const NHOM = 'z2:1:88001', CUA = 'z2:1:88002', AN = 'z2:0:40001', TIM = '/api/friend/profile/get'; let A, U, ck, data, z, n;
const goi = async (k, b) => { const r = await fetch(`${U}/api/${k}`, { method: b === undefined ? 'GET' : 'POST', headers: { cookie: ck, ...(b === undefined ? {} : { 'content-type': 'application/json', 'x-mm': '1' }) }, body: b === undefined ? undefined : JSON.stringify(b) }); return { st: r.status, j: await r.json().catch(() => null), r }; };
const tin = async (...a) => { const id = z.tin(...a); return doi(() => A.kho.q('SELECT r FROM msg WHERE id=?').get(`z2:${id}`)?.r); }, lan = k => z.lenh.filter(l => l[0] === k).length;

before(async () => {
  data = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-'));
  z = await zaloGia({ nguoi: { 40001: 'An Vật Tư', 40002: 'Bình Kho' }, nhom: { 88001: { ten: 'Nhóm Kho', truong: '70000', pho: ['40002'], tv: ['40001', '40002', '40050', '70000'], cai: {} }, 88002: { ten: 'Nhóm Khác', truong: '40002', tv: ['70000', '40050'], cai: {} } } });
  Object.assign(z.S.nguoi, { 40050: 'Dũng Thầu Phụ', 40077: 'Trần Thị Mới' }); z.S.sdt = { 84911222333: '40077' }; z.S.trang[40050] = { zaloName: 'Dũng', cover: 'https://cover-talk.zadn.vn/bia.jpg', gender: 0, sdob: '12/05/1988', status: 'Thi công M&E', avatar: 'https://s120-ava-talk.zadn.vn/40050.jpg' };
  A = await dung({ data, bot: '', port: 0, tele: null, claude: { co: false }, log: () => {}, hoan: 0, nhip: 40, tep: { fetchFn: async () => new Response(PNG, { headers: { 'content-type': 'image/png' } }) }, zalo: vaoGia(z) }); U = `http://127.0.0.1:${A.port}`; n = A.nick.z2; n.nghiNhom = n.nghiAnh = 5;
  ck = (await goi('vao', { mk: 'mat-khau-thu' })).r.headers.get('set-cookie').split(';')[0]; await goi('zalo/qr', { acc: 'z2', hieu: true }); await doi(() => n.tt.st === 'ok' && A.kho.conv(CUA) && A.kho.conv(AN)); await goi('set', { gui: true });
  await tin('40001', 'Chào anh'); await tin('40050', 'Mai em giao', { nhom: '88001' }); await tin('40050', 'Tin bên này', { nhom: '88002' });
});
after(async () => { await A.tat(); fs.rmSync(data, { recursive: true, force: true }); });

test('tìm bằng số: ra người chưa kết bạn, hỏi Zalo một lần rồi nhớ, bạn bè thì khỏi hỏi', async () => {
  const r = (await goi('ban/tim', { acc: 'z2', sdt: '0911.222.333' })).j; assert.deepEqual([r.uid, r.ten, r.ban, r.sdt], ['40077', 'Trần Thị Mới', false, '0911222333']); assert.equal(z.cuoi(TIM).phone, '84911222333'); assert.equal(lan(TIM), 1);
  assert.equal((await goi('ban/tim', { acc: 'z2', sdt: '+84 911 222 333' })).j.uid, '40077'); assert.equal(lan(TIM), 1);
  const b = (await goi('ban/tim', { acc: 'z2', sdt: '0903456789' })).j; assert.deepEqual([b.uid, b.ban], ['40001', true]); assert.equal(lan(TIM), 1, 'bạn bè thì có sẵn số');
});
test('tìm bằng số: không có ai thì nói rõ và không hỏi lại ngay; Zalo chặn tìm thì đưa đúng lời Zalo và lần sau vẫn hỏi', async () => {
  const t = await goi('ban/tim', { acc: 'z2', sdt: '0988777666' }), d = lan(TIM); assert.equal(t.st, 502); assert.match(t.j.loi, /^Không có ai dùng Zalo với số này/); await goi('ban/tim', { acc: 'z2', sdt: '0988777666' }); assert.equal(lan(TIM), d);
  z.S.loi[TIM] = { m: 'Bạn đã tìm quá số lần cho phép', ma: 221 }; assert.match((await goi('ban/tim', { acc: 'z2', sdt: '0988777000' })).j.loi, /Zalo báo: Bạn đã tìm quá số lần/); delete z.S.loi[TIM]; z.S.sdt[84988777000] = '40077'; assert.equal((await goi('ban/tim', { acc: 'z2', sdt: '0988777000' })).j.uid, '40077'); delete z.S.sdt[84988777000];
});
test('ô tìm: gõ một đoạn số thì ra bạn bè có số đó, kể cả gõ có dấu cách; lọc theo tài khoản khác thì không ra', async () => {
  for (const q of ['0903456', '0903 456 789', '84903456', '456789']) assert.deepEqual((await goi(`convs?q=${encodeURIComponent(q)}`)).j.convs.filter(c => c.sdt).map(c => [c.id, c.sdt]), [[AN, '0903456789']], q);
  assert.equal((await goi('convs?q=0903')).j.convs.length, 0, 'bốn số thì chưa tìm'); assert.equal((await goi('convs?acc=z1&q=0903456789')).j.convs.length, 0); assert.ok(!(await goi('convs')).j.convs.some(c => c.sdt));
});
test('bảng thông tin: phần có sẵn trả ngay, gồm nhóm chung, vai trong nhóm, số tin', async () => {
  const d = (await goi(`nguoi?acc=z2&uid=40050&nhom=${NHOM}`)).j; assert.equal(d.ten, 'Dũng Thầu Phụ'); assert.deepEqual(d.chung.map(g => g.name).sort(), ['Nhóm Kho', 'Nhóm Khác'].sort()); assert.deepEqual([d.nhom.vai, d.nhom.toi, d.nhom.con, d.nhom.n], [0, 2, true, 1]); assert.equal(d.hoi, true); assert.equal(d.me, false); assert.equal(d.conv, undefined, 'chưa nhắn riêng');
  const p = (await goi(`nguoi?acc=z2&uid=40002&nhom=${NHOM}`)).j; assert.equal(p.nhom.vai, 1); assert.equal((await goi(`nguoi?acc=z2&uid=40001`)).j.conv, AN); assert.equal((await goi('nguoi?acc=z2&uid=70000')).j.me, true); assert.equal((await goi("nguoi?acc=z2&uid=1' or 1")).st, 400);
});
test('bảng thông tin: Zalo cho thêm ảnh bìa, giới tính, ngày sinh, giới thiệu, quan hệ; người giấu ngày sinh thì để trống', async () => {
  const d = (await goi('nguoi/them?acc=z2&uid=40050')).j; assert.deepEqual([d.zalo, d.gioi, d.sinh, d.chu, d.ban, d.chan, d.me], ['Dũng', 0, '12/05/1988', 'Thi công M&E', false, false, false]); assert.match(d.bia, /^z2:b:40050/); const a = await fetch(`${U}/a/${d.bia}`, { headers: { cookie: ck } }); assert.equal(a.status, 200); assert.match(a.headers.get('content-type'), /^image\//);
  z.S.xin[40050] = 'moi'; let q = (await goi('nguoi/them?acc=z2&uid=40050')).j; assert.deepEqual([q.moi, q.daGui], [true, false]); z.S.xin[40050] = 'gui'; q = (await goi('nguoi/them?acc=z2&uid=40050')).j; assert.deepEqual([q.moi, q.daGui], [false, true]); delete z.S.xin[40050];
  const b = (await goi('nguoi/them?acc=z2&uid=40002')).j; assert.deepEqual([b.sinh, b.bia, b.ban, b.sdt], ['', '', true, '0903440002']); assert.equal(b.gioi, undefined);
  z.S.chan = ['40050']; n.daHoiChan = false; await goi('nguoi/them?acc=z2&uid=40050'); await doi(async () => (await goi('nguoi/them?acc=z2&uid=40050')).j.chan === true); z.S.chan = []; A.kho.set('z2.chan', []);
});
test('đổi tên gợi nhớ ngay từ bảng, không cần có sẵn cuộc trò chuyện, và không tự đẻ ra cuộc trò chuyện', async () => {
  const ra = await goi('nguoi/ten', { acc: 'z2', uid: '40050', ten: '  Dũng   Cáp ' }); if (ra.st !== 200) assert.fail(JSON.stringify(ra.j)); assert.equal(A.kho.tenOf('z2', '40050'), 'Dũng Cáp'); assert.equal(A.kho.conv('z2:0:40050'), undefined); assert.equal((await goi('nguoi/ten', { acc: 'z2', uid: '40050', ten: ' ' })).st, 400); assert.equal((await goi(`nguoi?acc=z2&uid=40050`)).j.ten, 'Dũng Cáp');
});
test('tin nhóm có kèm mã người gửi; tin cũ chỉ có tên thì dò ra mã khi chỉ một người mang tên đó', async () => {
  const l = (await goi(`conv?id=${NHOM}`)).j.tin, m = l.find(x => x.text === 'Mai em giao'); assert.equal(m.u, '40050'); assert.equal((await goi(`nguoi/do?id=${NHOM}&ten=${encodeURIComponent('Dũng Thầu Phụ')}`)).j.uid, '40050');
  assert.equal((await goi(`nguoi/do?id=${NHOM}&ten=${encodeURIComponent('Bình Kho')}`)).j.uid, '40002', 'chưa nhắn câu nào vẫn dò được theo danh sách thành viên'); assert.equal((await goi(`nguoi/do?id=${NHOM}&ten=Ai%20%C4%91%C3%B3`)).j.uid, '');
  A.kho.setTen('z2', '40001', 'Bình Kho'); assert.equal((await goi(`nguoi/do?id=${NHOM}&ten=${encodeURIComponent('Bình Kho')}`)).j.uid, '', 'hai người trùng tên thì không đoán'); A.kho.setTen('z2', '40001', 'An Vật Tư');
  assert.equal((await goi(`conv?id=${AN}`)).j.tin[0].u, undefined, 'nhắn riêng thì không cần');
  z.L.emit('message', { type: 1, threadId: '88001', isSelf: false, data: { msgId: '9001', cliMsgId: 'c9001', uidFrom: '40050', dName: 'Dũng', ts: String(Date.now()), msgType: 'webchat', content: '@An xem nhé', mentions: [{ uid: '40001', pos: 0, len: 3, type: 0 }] } }); await doi(async () => (await goi(`conv?id=${NHOM}`)).j.tin.some(x => x.text === '@An xem nhé' && x.x.tag?.[0]?.[2] === '40001'));
});
test('rớt lúc khởi động: lỗi mạng thì thử lại tới khi vào được, không bắt quét mã', async () => {
  const cu = { thu: n.thu, cho: n.choVao }; let l = 0; n.cfg ??= { cookie: [], imei: 'i', userAgent: 'u' }; assert.ok(n.cfg?.cookie); n.nghiVao = [10, 10, 10, 10]; n.thu = async () => ({ Zalo: class { async login() { l++; if (l < 6) throw new TypeError('fetch failed'); return z.api; } } });
  const st = []; const dat = n.dat; n.dat = function (o) { if (o.st) st.push(o.st); return dat.call(this, o); }; await n.khoiDong(); await doi(() => l >= 6 && n.tt.st === 'ok'); assert.ok(st.includes('dut')); assert.ok(!st.includes('loi')); n.dat = dat; Object.assign(n, { thu: cu.thu, choVao: cu.cho });
});
test('Zalo treo không trả lời lúc đăng nhập thì cũng tự thử lại', async () => {
  const thu = n.thu; let l = 0; n.choVao = 30; n.thu = async () => ({ Zalo: class { login() { l++; return l < 3 ? new Promise(() => {}) : Promise.resolve(z.api); } } }); await n.khoiDong(); await doi(() => l >= 3 && n.tt.st === 'ok'); n.thu = thu; n.choVao = undefined;
});
test('Zalo từ chối nhiều lần liền thì mới bắt quét mã lại; bấm quét mã thì thôi tự thử', async () => {
  const thu = n.thu; let l = 0; n.thu = async () => ({ Zalo: class { async login() { l++; throw Object.assign(new Error('Đăng nhập thất bại'), { name: 'ZcaApiError', code: -1 }); } } }); await n.khoiDong(); await doi(() => n.tt.st === 'loi'); assert.equal(l, 4); assert.match(n.tt.loi, /quét mã QR lại/); await ngu(60); assert.equal(l, 4);
  n.nghiVao = [40, 40, 40, 40]; await n.khoiDong(); assert.equal(l, 5); n.thu = vaoGia(z); await goi('zalo/qr', { acc: 'z2', hieu: true }); await doi(() => n.tt.st === 'ok'); await ngu(80); assert.equal(l, 5); n.thu = thu;
});

const THE = (uid, ten, d = {}) => ({ title: ten, description: JSON.stringify({ qrCodeUrl: 'https://qr-talk.zdn.vn/1/a.jpg', gUid: 'M7ABCDEFGH', ...d }), href: 'chat.zalo.me', thumb: `https://s120.avatar.talk.zdn.vn/1/2/${uid || 'x'}.jpg`, childnumber: 1, action: 'recommened.user', params: uid, type: '' }), tinThe = async (r, c = AN) => (await goi(`conv?id=${c}`)).j.tin.find(m => m.r === r);
test('danh thiếp: có mã người, ảnh, biết đã là bạn hay chưa; nhắn tin mở đúng cuộc trò chuyện', async () => {
  const la = await tin('40001', THE('6843210987654321987', 'Hùng Cơ Điện'), { k: 'chat.recommended' }), quen = await tin('40001', THE('40001', 'An Vật Tư', { phone: '84903456789' }), { k: 'chat.recommended' }), toi = await tin('40001', THE('70000', 'Tôi'), { k: 'chat.recommended' });
  let m = await tinThe(la); assert.equal(m.kind, 'card'); assert.equal(m.text, 'Hùng Cơ Điện'); assert.equal(m.x.uid, '6843210987654321987', 'mã dài phải đủ từng chữ số'); assert.equal(m.x.phone, undefined); assert.match(m.dth.anh, /^z2:u:6843210987654321987\?v=/); assert.ok(!m.dth.ban && !m.dth.me); assert.ok(m.g, 'thả cảm xúc và trả lời được');
  m = await tinThe(quen); assert.equal(m.x.phone, '84903456789'); assert.equal(m.dth.ban, true); assert.equal((await tinThe(toi)).dth.me, true);
  const d = lan(TIM), o = (await goi('ban/the', { r: la, mo: true })).j; assert.equal(o.uid, '6843210987654321987'); assert.equal(o.conv, 'z2:0:6843210987654321987'); assert.equal(A.kho.conv(o.conv).name, 'Hùng Cơ Điện'); assert.equal(lan(TIM), d, 'có mã rồi thì không hỏi Zalo');
  assert.equal((await goi('ban/the', { r: await tin('40001', 'chữ thường') })).st, 404);
});
test('danh thiếp cũ chỉ có số điện thoại: hỏi Zalo một lần rồi nhớ; không có gì thì nói rõ', async () => {
  const them = (id, text, x) => A.kho.add({ id: `z2:${id}`, conv: AN, ts: Date.now() - 9e6, uid: '40001', who: 'An Vật Tư', kind: 'card', text, x }), so = them(990001, 'Mới', { phone: '84911222333' }), trong = them(990002, 'Không rõ', {}), ho = them(990003, 'Ẩn số', { phone: '84988777555' });
  A.nick.z2.nhoSdt?.clear(); const d = lan(TIM), o = (await goi('ban/the', { r: so })).j; assert.equal(o.uid, '40077'); assert.equal(o.ban, false); assert.equal(lan(TIM), d + 1); assert.equal((await tinThe(so)).x.uid, '40077'); assert.equal((await goi('ban/the', { r: so, mo: true })).j.conv, 'z2:0:40077'); assert.equal(lan(TIM), d + 1);
  assert.match((await goi('ban/the', { r: trong })).j.loi, /chỉ còn lại cái tên/); assert.match((await goi('ban/the', { r: ho })).j.loi, /^Không có ai dùng Zalo với số này/);
});
