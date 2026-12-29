// Tên gợi nhớ: đọc từ danh sách riêng của Zalo nên có cả người chưa kết bạn, hỏi hỏng thì giữ bản cũ, và không bao giờ đi ra ngoài thay cho tên thật.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { dung } from '../server.mjs';
import { Kho } from '../lib/kho.mjs';
import { NickZalo } from '../lib/zalo.mjs';
import { botGia, PNG } from './gia.mjs';
import { vaoGia, zaloGia } from './gia-zalo.mjs';
import { moCong } from './gia-cong.mjs';

const ngu = ms => new Promise(r => setTimeout(r, ms)), doi = async (f, ms = 15000) => { const t = Date.now(); for (;;) { const r = await f(); if (r) return r; if (Date.now() - t > ms) throw new Error('đợi quá lâu: ' + f); await ngu(20); } };
const HS = '/api/social/friend/getprofiles/v2', DS = '/api/alias/list';

/* ---------- danh sách tên gợi nhớ ---------- */
const nickKhong = (t, api) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'mmgn-')), kho = new Kho(d), log = []; t.after(() => { try { kho.close(); } catch { /* đóng rồi */ } fs.rmSync(d, { recursive: true, force: true }); }); kho.q("INSERT OR IGNORE INTO acc(id,kind,name,who) VALUES('z2','zalo','Zalo 2','Chủ Nick')").run(); kho.set('z2.uid', '70000'); return Object.assign(Object.create(NickZalo.prototype), { kho, acc: 'z2', uid: '70000', log: x => log.push(x), nk: log, nghiAnh: 1, nghiHoi: 1, nghiGN: 1, hanTen: 300, tt: { st: 'ok' }, api }); };
test('danh sách tên gợi nhớ: đọc hết các trang, hỏi hỏng hay trống một lần thì giữ bản cũ, trống lần nữa mới bỏ', async t => {
  let ds = Object.fromEntries(Array.from({ length: 250 }, (_, i) => [String(60000 + i), `Gợi ${i}`])), hong = 0; const goi = [], hoSo = []; const n = nickKhong(t, { getAliasList: async (c, p) => { goi.push(p); if (hong && p >= hong) throw new Error('mạng chập'); return { items: Object.entries(ds).slice((p - 1) * c, p * c).map(([userId, alias]) => ({ userId, alias })), updateTime: '1' }; }, getUserInfo: async b => { hoSo.push(...b); return { changed_profiles: Object.fromEntries(b.map(u => [u, { userId: u, displayName: `Thật ${u}`, zaloName: `Thật ${u}`, avatar: '' }])) }; } }), { kho } = n, { ng } = kho;
  kho.setTen('z2', '60001', 'Thật 60001'); kho.setConv({ acc: 'z2', zid: '60001', type: 0, name: 'Thật 60001' }); const chay = async () => { const bo = await n.napGoiNho(); await n.apGoiNho(bo, []); return bo; };
  await chay(); assert.deepEqual(goi, [1, 2, 3, 4], 'đọc tới khi hết hẳn'); assert.equal(Object.keys(ng.goiNho('z2')).length, 250); assert.deepEqual(['60000', '60001', '60249'].map(u => kho.tenOf('z2', u)), ['Gợi 0', 'Gợi 1', 'Gợi 249']); assert.equal(kho.conv('z2:0:60001').name, 'Gợi 1');
  await doi(() => ng.tenThat('z2', '60249') === 'Thật 60249'); assert.equal(ng.tenThat('z2', '60001'), 'Thật 60001'); assert.equal(kho.tenOf('z2', '60249'), 'Gợi 249'); assert.ok(n.nk.some(x => /tên gợi nhớ: 250 người/.test(x))); assert.ok(!n.nk.some(x => /Gợi \d/.test(x)), 'nhật ký không ghi tên ai');
  // Hỏng giữa chừng, dạng lạ, trống: vẫn như cũ
  for (const h of [1, 2]) { hong = h; assert.equal(await chay(), null); assert.equal(Object.keys(ng.goiNho('z2')).length, 250); } hong = 0; const l = n.api.getAliasList; n.api.getAliasList = async () => ({ la: 1 }); assert.equal(await chay(), null); n.api.getAliasList = l; const cu = ds; ds = {}; assert.equal(await chay(), null); assert.equal(kho.tenOf('z2', '60000'), 'Gợi 0'); ds = cu; await chay(); assert.equal(kho.tenOf('z2', '60000'), 'Gợi 0');
  // Bỏ tên gợi nhớ của một người trên điện thoại: về tên thật. Người chưa từng rõ tên thật thì hỏi Zalo.
  ds = Object.fromEntries(Object.entries(cu).filter(([u]) => u !== '60001')); await chay(); assert.equal(kho.tenOf('z2', '60001'), 'Thật 60001'); assert.equal(kho.conv('z2:0:60001').name, 'Thật 60001'); assert.equal(ng.daDat('z2', '60001'), false);
  ds = {}; assert.equal(await chay(), null); await chay(); assert.deepEqual(ng.goiNho('z2'), {}, 'trống hai lần liền thì đúng là không còn ai'); assert.equal(kho.tenOf('z2', '60249'), 'Thật 60249');
});
test('bot giữ nick chưa có đường đọc danh sách thì thôi, không báo lỗi; đổi sang nick khác thì không dùng danh sách của nick trước', async t => {
  const n = nickKhong(t, {}), { ng } = n.kho; assert.equal(await n.napGoiNho(), null); assert.deepEqual(n.nk, []); assert.equal(ng.goiNho('z2'), null);
  n.kho.set('z2.goinho', { uid: '71111', ds: { 60001: 'Gợi' } }); assert.equal(ng.goiNho('z2'), null); assert.equal(ng.ngo('z2', '60001'), false); n.kho.set('z2.goinho', { uid: '70000', ds: { 60001: 'Gợi' } }); assert.equal(ng.ngo('z2', '60001'), true);
});
test('kho từ bản trước chỉ có một tên, không dấu: chỉ người có tên gợi nhớ mới tính là chưa chắc', async t => {
  const goi = []; const n = nickKhong(t, { getUserInfo: async b => { goi.push(b); throw new Error('Vượt quá số request cho phép'); } }), { kho } = n, { ng } = kho; kho.setTen('z2', '60001', 'Bác Ba'); kho.setTen('z2', '60002', 'Lê Thị Khác'); kho.set('z2.goinho', { uid: '70000', ds: { 60001: 'Bác Ba' } });
  await n.chacTen(['60002']); assert.equal(goi.length, 0, 'người không có tên gợi nhớ thì gửi như cũ'); await assert.rejects(n.chacTen(['60002', '60001']), e => /Chưa hỏi được tên thật của Bác Ba nên chưa gửi, để khỏi lộ tên gợi nhớ\. Thử lại sau\./.test(e.message) && !/Bác Ba/.test(e.ghi)); assert.deepEqual(goi, [['60001']]);
  assert.equal(ng.raNgoai('z2', '@Bác Ba ơi', [], [{ uid: '60001', ten: 'Bác Ba' }]).text, '@Bác Ba ơi'); n.api.getUserInfo = async () => ({ changed_profiles: { '60001_0': { userId: '60001', displayName: 'Phan Văn Thật', zaloName: 'Phan Văn Thật' } } }); await n.chacTen(['60001']); assert.equal(kho.tenOf('z2', '60001'), 'Bác Ba'); assert.equal(ng.raNgoai('z2', '@Bác Ba ơi', [], [{ uid: '60001', ten: 'Bác Ba' }]).text, '@Phan Văn Thật ơi');
  // Zalo im lặng thì chỉ đợi tới hạn
  kho.set('z2.goinho', { uid: '70000', ds: { 60001: 'Bác Ba', 60003: 'Cô Tư' } }); kho.setTen('z2', '60003', 'Cô Tư'); n.api.getUserInfo = () => new Promise(() => {}); const t0 = Date.now(); await assert.rejects(n.chacTen(['60003'], 'ghim'), /tên thật của Cô Tư nên chưa ghim/); assert.ok(Date.now() - t0 < 2000);
});

/* ---------- cả app ---------- */
let A, B, C, U, ck, data, z1, z2; const nk = [], H = { 'content-type': 'application/json', 'x-mm': '1' }, goi = async (k, b) => { const r = await fetch(`${U}/api/${k}`, { method: b === undefined ? 'GET' : 'POST', headers: { cookie: ck, ...(b === undefined ? {} : H) }, body: b === undefined ? undefined : JSON.stringify(b) }); return { st: r.status, j: await r.json().catch(() => null), r }; };
const xong = id => doi(() => { const g = A.kho.q('SELECT * FROM gui WHERE id=?').get(id); return ['xong', 'loi', 'huy'].includes(g?.st) && g; }), RA = /\/(sms|sendmsg|mention|quote)$/, daRa = z => z.lenh.filter(l => RA.test(l[0])), hoi = (z, u) => z.lenh.filter(l => l[0] === HS && JSON.stringify(l[1]).includes(u)).length;
const ten = (u, a = 'z2') => A.kho.tenOf(a, u), nhom = 'z2:1:88001', nhac = async (u, id = nhom, them = {}) => { const t = ten(u, id.slice(0, 2)); return xong((await goi('gui', { id, text: `nhờ @${t} xem`, tag: [{ uid: u, ten: t }], ...them })).j.id); };
before(async () => {
  B = botGia(); data = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-')); z1 = await zaloGia({ toi: '55500', ten: 'Chủ Nick Thử', nguoi: { 90000: 'Chú Hoà' }, nhom: { 901: { ten: 'Sông Xanh', truong: '55500', tv: ['55500', '90000', '90007'], cai: {} } } }); z1.S.goc[90000] = 'Hoà'; z1.S.gn = { 90000: 'Chú Hoà', 90007: 'Thợ Hàn' }; z1.S.trang[90007] = { displayName: 'Võ Văn Thợ', zaloName: 'Võ Văn Thợ' };
  z2 = await zaloGia({ nguoi: { 40001: 'Sếp An', 40002: 'Bình Zalo', 40003: 'Cường Zalo' }, nhom: { 88001: { ten: 'Nhóm Kho', truong: '40001', tv: ['40001', '40002', '40003', '50001', '50002', '50003', '70000'], cai: {} } } });
  z2.S.goc[40001] = 'An Tên Thật'; z2.S.gn = { 40001: 'Sếp An', 40002: 'Bình Vật Tư', 50001: 'Chị Lan Sổ Sách' }; for (const [u, n] of [['50001', 'Phạm Thị Lan'], ['50003', 'Đỗ Người Lạ']]) z2.S.trang[u] = { displayName: n, zaloName: n };
  // Nhóm lớn: Zalo chỉ trả mã thành viên, không kèm hồ sơ
  const g0 = z2.api.getGroupInfo; z2.api.getGroupInfo = async (...a) => { const r = await g0(...a); for (const x of Object.values(r.gridInfoMap)) x.currentMems = []; return r; };
  A = await dung({ data, bot: B.dir, port: 0, tele: null, claude: { co: false }, log: s => { nk.push(s); if (process.env.LOG) console.log(s); }, hoan: 0, nhip: 40, cong: { cho: 40, xa: 80 }, tep: { fetchFn: async () => new Response(PNG, { headers: { 'content-type': 'image/png' } }) }, zalo: vaoGia(z2) }); U = `http://127.0.0.1:${A.port}`; await A.xong;
  ck = (await goi('vao', { mk: 'mat-khau-thu' })).r.headers.get('set-cookie').split(';')[0]; C = await moCong(B.dir, z1); const n = A.nick.z2; Object.assign(n, { nghiNhom: 5, nghiAnh: 5, nghiHoi: 1, nghiGN: 1, hanTen: 800 }); await goi('zalo/qr', { acc: 'z2', hieu: true }); await goi('set', { gui: true }); await doi(() => n.tt.st === 'ok' && A.kho.conv(nhom) && A.nick.z1?.tt.st === 'ok' && A.kho.conv('z1:1:901'));
});
after(async () => { await A.tat(); await C?.tat(); fs.rmSync(data, { recursive: true, force: true }); fs.rmSync(B.dir, { recursive: true, force: true }); });

test('người chưa kết bạn và bạn bè mà danh bạ chỉ ghi tên Zalo đều hiện tên gợi nhớ, tin cũ cũng đổi theo', async () => {
  await doi(() => ten('50001') === 'Chị Lan Sổ Sách' && ten('40002') === 'Bình Vật Tư'); assert.deepEqual([ten('40001'), ten('40003')], ['Sếp An', 'Cường Zalo']); assert.equal(A.kho.conv('z2:0:40002').name, 'Bình Vật Tư'); assert.equal(A.kho.ng.tenThat('z2', '40002'), 'Bình Zalo'); await doi(() => A.kho.ng.tenThat('z2', '50001') === 'Phạm Thị Lan');
  // Tin đã nằm trong kho dưới tên Zalo, rồi chủ mới đặt tên gợi nhớ trên điện thoại
  z2.tin('50003', 'em gửi hàng rồi', { nhom: '88001', id: '9100' }); await doi(() => ten('50003')); const r = await doi(() => A.kho.q("SELECT r,who FROM msg WHERE id='z2:9100'").get()); const m = z2.L; m.emit('message', { type: 0, threadId: '50003', isSelf: false, data: { msgId: '9101', cliMsgId: '1', uidFrom: '50003', dName: 'Đỗ Người Lạ', ts: String(Date.now()), msgType: 'webchat', content: 'chào anh' } }); await doi(() => A.kho.conv('z2:0:50003'));
  z2.S.gn[50003] = 'Tài Xế Xe Tải'; A.kho.set('z2.lucBan', 1); await A.nick.z2.hoiBan(); assert.equal(ten('50003'), 'Tài Xế Xe Tải'); assert.equal(A.kho.conv('z2:0:50003').name, 'Tài Xế Xe Tải'); await doi(() => A.kho.q('SELECT who FROM msg WHERE r=?').get(r.r).who === 'Tài Xế Xe Tải');
  assert.equal((await nhac('50003')).st, 'xong'); assert.equal(daRa(z2).at(-1)[1].message, 'nhờ @Đỗ Người Lạ xem'); assert.equal((await nhac('50001')).st, 'xong'); assert.equal(daRa(z2).at(-1)[1].message, 'nhờ @Phạm Thị Lan xem');
});
test('đổi tên trong app rồi thì lần đọc danh bạ sau không nhảy ngược, dù Zalo còn trả danh sách cũ', async () => {
  z2.S.gnTre = true; const f = z2.api.getAllFriends; z2.api.getAllFriends = async (...a) => (await f(...a)).map(x => (x.userId === '40003' ? { ...x, displayName: 'Cường Zalo', zaloName: 'Cường Zalo' } : x)); assert.equal((await goi('nguoi/ten', { acc: 'z2', uid: '40003', ten: 'Cường Sơn Bả' })).st, 200);
  A.kho.set('z2.lucBan', 1); await A.nick.z2.hoiBan(); assert.equal(ten('40003'), 'Cường Sơn Bả'); assert.equal(A.kho.conv('z2:0:40003').name, 'Cường Sơn Bả'); z2.S.gnTre = false; z2.S.gn[40003] = 'Cường Sơn Bả'; A.nick.z2.vuaDat.clear(); A.kho.set('z2.lucBan', 1); await A.nick.z2.hoiBan(); assert.equal(ten('40003'), 'Cường Sơn Bả', 'danh sách riêng đã có tên mới');
  z2.S.gn[40003] = 'Cường Đổi Trên Máy'; A.kho.set('z2.lucBan', 1); await A.nick.z2.hoiBan(); assert.equal(ten('40003'), 'Cường Đổi Trên Máy', 'đổi tiếp trên điện thoại thì theo'); assert.equal((await nhac('40003')).st, 'xong'); assert.equal(daRa(z2).at(-1)[1].message, 'nhờ @Cường Zalo xem'); z2.api.getAllFriends = f;
});
test('chỉ biết tên gợi nhớ mà Zalo không cho hỏi hồ sơ: không gửi, nói rõ người nào; hỏi được rồi gửi lại thì đi bằng tên thật', async () => {
  z2.S.loi[HS] = { ma: -1, m: 'Vượt quá số request cho phép' }; z2.S.gn[50002] = 'Ông Hay Quên'; A.kho.set('z2.lucBan', 1); await A.nick.z2.hoiBan(); assert.equal(ten('50002'), 'Ông Hay Quên'); const n = daRa(z2).length, dau = nk.length;
  const g = await nhac('50002'); assert.equal(g.st, 'loi'); assert.match(g.err, /Chưa hỏi được tên thật của Ông Hay Quên nên chưa gửi, để khỏi lộ tên gợi nhớ\. Thử lại sau\./); assert.equal(daRa(z2).length, n, 'không có gì đi ra'); assert.ok(!nk.slice(dau).some(x => /Ông Hay Quên/.test(x)), 'nhật ký không ghi tên');
  const hen = (await goi('gui', { id: nhom, text: 'mai nhắc @Ông Hay Quên nhé', tag: [{ uid: '50002', ten: 'Ông Hay Quên' }], at: Date.now() + 9e5 })).j.id; assert.equal((await goi('hen/doi', { id: hen })).st, 200); assert.equal((await xong(hen)).st, 'loi', 'tin hẹn giờ cũng vậy'); assert.equal(daRa(z2).length, n);
  // Người khác thì vẫn gửi như thường, không hỏi hồ sơ, không chờ
  const h = hoi(z2, '40002'); assert.equal((await nhac('40002')).st, 'xong'); assert.equal(hoi(z2, '40002'), h); assert.equal(daRa(z2).at(-1)[1].message, 'nhờ @Bình Zalo xem'); assert.equal((await xong((await goi('gui', { id: nhom, text: 'Ông Hay Quên đâu rồi', tag: [{ uid: '50002', ten: 'Ông Hay Quên' }] })).j.id)).st, 'xong', 'không nhắc tên bằng @ thì không chặn');
  // Ghim tin của người đó: cả nhóm thấy tên người gửi, nên cũng dừng
  z2.tin('50002', 'mai họp', { nhom: '88001', id: '9200' }); const r = (await doi(() => A.kho.q("SELECT r FROM msg WHERE id='z2:9200'").get())).r; if (A.kho.ng.ngo('z2', '50002')) await assert.rejects(A.nick.z2.ghimTin(r), /Ông Hay Quên nên chưa ghim/); assert.equal(z2.S.ghimNhom[88001]?.length || 0, 0);
  delete z2.S.loi[HS]; z2.S.trang[50002] = { displayName: 'Bùi Văn Thật', zaloName: 'Bùi Văn Thật' }; await goi('gui/lai', { id: g.id }); assert.equal((await xong(g.id)).st, 'xong'); assert.equal(daRa(z2).at(-1)[1].message, 'nhờ @Bùi Văn Thật xem'); await A.nick.z2.ghimTin(r); assert.equal(JSON.parse(z2.S.ghimNhom[88001][0].params).senderName, 'Bùi Văn Thật'); assert.equal(ten('50002'), 'Ông Hay Quên');
});
test('đặt tên trong app cho người mà app chưa biết tên thật: app nhớ đó là tên chủ đặt', async () => {
  z2.S.loi[HS] = { ma: -1, m: 'bận' }; z2.S.nhom[88001].tv.push('50009'); assert.equal((await goi('nguoi/ten', { acc: 'z2', uid: '50009', ten: 'Bà Chủ Trọ' })).st, 200); assert.equal(ten('50009'), 'Bà Chủ Trọ'); assert.equal(A.kho.ng.goc('z2')[50009].d, 1); const n = daRa(z2).length; assert.match((await nhac('50009')).err, /Bà Chủ Trọ/); assert.equal(daRa(z2).length, n);
  delete z2.S.loi[HS]; z2.S.trang[50009] = { displayName: 'Hồ Thị Chủ', zaloName: 'Hồ Thị Chủ' }; assert.equal((await nhac('50009')).st, 'xong'); assert.equal(daRa(z2).at(-1)[1].message, 'nhờ @Hồ Thị Chủ xem');
});
test('danh bạ thiếu tên Zalo của một người bạn, danh sách riêng chưa đọc được lần nào: cũng hỏi trước khi nhắc tên', async t => {
  const goiHS = []; let tra = null; const n = nickKhong(t, { getUserInfo: async b => { goiHS.push(...b); if (!tra) throw new Error('bận'); return { changed_profiles: Object.fromEntries(b.map(u => [u, { userId: u, displayName: tra, zaloName: tra }])) }; } }); n.ghiBan([{ userId: '61001', displayName: 'Ông Keo', zaloName: '' }, { userId: '61002', displayName: 'Lan', zaloName: 'Lan' }]);
  await n.chacTen(['61002']); assert.equal(goiHS.length, 0); await assert.rejects(n.chacTen(['61001']), /Ông Keo/); tra = 'Trần Bình'; await n.chacTen(['61001']); assert.equal(n.kho.ng.raNgoai('z2', '@Ông Keo', [], [{ uid: '61001', ten: 'Ông Keo' }]).text, '@Trần Bình'); assert.equal(n.kho.tenOf('z2', '61001'), 'Ông Keo');
});
test('lần nối sau Zalo trả danh bạ trống hay dạng lạ: vẫn nhớ ai chỉ có một tên, không gửi tên đó ra ngoài', async t => {
  let ban = [{ userId: '60001', displayName: 'Anh Ba Keo', zaloName: '' }]; const hu = async () => { throw new Error('221'); }, n = nickKhong(t, { getAllFriends: async () => ban, getAllGroups: async () => null, getAliasList: hu, getUserInfo: hu }), { kho } = n;
  await n.napTen(); await assert.rejects(n.chacTen(['60001']), /tên thật của Anh Ba Keo/); for (const la of [null, '<html>', []]) { ban = la; n.hutBan = false; await n.napTen(); assert.deepEqual(kho.get('z2.ban'), ['60001']); await assert.rejects(n.chacTen(['60001']), /tên thật của Anh Ba Keo/); }
  await n.napTen(); assert.deepEqual(kho.get('z2.ban'), [], 'trống hai lần liền thì đúng là không còn ai');
});
test('bỏ tên gợi nhớ rồi mà tin hẹn giờ còn mang tên đó: đi ra bằng tên thật; tên app chưa từng đưa ra thì để nguyên', async t => {
  const n = nickKhong(t, {}), { ng } = n.kho, ra = ten => ng.raNgoai('z2', `@${ten} nhé`, [], [{ uid: '61005', ten }]).text, ban = displayName => n.ghiBan([{ userId: '61005', displayName, zaloName: 'Trần Bình' }]);
  ban('Ông Keo'); assert.equal(ra('Ông Keo'), '@Trần Bình nhé'); ban('Trần Bình'); assert.equal(n.kho.tenOf('z2', '61005'), 'Trần Bình'); assert.equal(ra('Ông Keo'), '@Trần Bình nhé'); assert.equal(ra('Trần Bình'), '@Trần Bình nhé'); assert.equal(ra('Anh Bình'), '@Anh Bình nhé'); ban('Ông Keo'); assert.equal(ra('Ông Keo'), '@Trần Bình nhé');
});
test('nick do bot giữ: bot chưa có đường đọc danh sách thì vẫn chạy như cũ; bot bản mới có thì người chưa kết bạn cũng hiện tên gợi nhớ, nhắc tên vẫn ra tên thật', async () => {
  assert.equal(ten('90000', 'z1'), 'Chú Hoà'); assert.equal(A.kho.ng.goiNho('z1'), null); assert.ok(!nk.some(x => /\[z1\] tên gợi nhớ/.test(x))); assert.notEqual(ten('90007', 'z1'), 'Thợ Hàn'); await C.tat(); await doi(() => A.nick.z1.tt.st === 'dut'); C = await moCong(B.dir, z1, ['getAliasList']); await doi(() => A.nick.z1.tt.st === 'ok'); A.nick.z1.nghiGN = 1;
  A.kho.set('z1.lucBan', 1); await A.nick.z1.hoiBan(); await doi(() => ten('90007', 'z1') === 'Thợ Hàn'); z1.S.loi[HS] = undefined; const g = await nhac('90007', 'z1:1:901'); assert.equal(g.st, 'xong', g.err); assert.equal(daRa(z1).at(-1)[1].message, 'nhờ @Võ Văn Thợ xem'); assert.equal((await nhac('90000', 'z1:1:901')).st, 'xong'); assert.equal(daRa(z1).at(-1)[1].message, 'nhờ @Hoà xem');
});
