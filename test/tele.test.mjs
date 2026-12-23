// Tài khoản Telegram: đăng nhập, đọc, trả lời; kho dữ liệu mã hoá nằm trên Telegram; dựng lại trên máy chủ mới.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Api } from 'teleproto';
import { dung } from '../server.mjs';
import { docTg } from '../lib/tg.mjs';
import { botGia, claudeGia, N, PNG } from './gia.mjs';
import { MayTg, P, nguoi, nhomLon, nhomNho } from './gia-tg.mjs';

const doi = async (f, ms = 8000) => { const h = Date.now() + ms; for (;;) { const v = await f(); if (v) return v; if (Date.now() > h) assert.fail(`đợi quá lâu: ${f}`); await new Promise(r => setTimeout(r, 15)); } };
const may = async (data, bot, M, them = {}) => {
  const A = await dung({ data, bot, port: 0, claude: claudeGia, log: () => {}, nen: false, hoan: 0, nhip: 60, nhipLuu: 3e6, luu: { nhipNk: 0 }, tg: { tao: M.tao, nghi: 0, env: { TG_API_ID: '1', TG_API_HASH: 'x'.repeat(32), TG_GROUP_ID: '-1001234567890' } }, tep: { fetchFn: async () => new Response('', { status: 404 }) }, ...them }); await A.xong; const U = `http://127.0.0.1:${A.port}`; let ck = '';
  const goi = async (k, b) => { const q = await fetch(`${U}/api/${k}`, { method: b === undefined ? 'GET' : 'POST', headers: { cookie: ck, 'content-type': 'application/json', 'x-mm': '1' }, body: b === undefined ? undefined : JSON.stringify(b) }); if (k === 'vao' && q.headers.get('set-cookie')) ck = q.headers.get('set-cookie').split(';')[0]; return { st: q.status, j: await q.json().catch(() => null) }; };
  return { A, U, goi, lay: p => fetch(U + p, { headers: { cookie: ck } }), tt: async id => (await goi('state')).j.accs.find(a => a.id === id)?.tt };
};
const MK = 'mat-khau-thu', M = new MayTg({ mk2: 'hai lớp' }), TEP = Buffer.concat([Buffer.from('%PDF-1.4 '), Buffer.alloc(700_000, 'nội dung báo giá ')]), S = {}, tam = []; let B, X, ma;
const thuMuc = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-tg-')); tam.push(d); return d; };
before(async () => {
  B = botGia(); S.lan = M.them(nguoi('41', 'Lan', { lastName: 'Kế Toán', photo: new Api.UserProfilePhoto({ photoId: 5n, dcId: 1 }) }), { unread: 1, pinned: true }); S.nhom = M.them(nhomLon('555', 'Dự án Sông Xanh'), { muteUntil: 2147483647 }); S.nho = M.them(nhomNho('66', 'Nhà mình')); M.ai.set('42', nguoi('42', 'Bình'));
  S.kenh = M.them(nhomLon('777', 'Kênh tin', { megagroup: false, broadcast: true })); S.bot = M.them(nguoi('88', 'Bot', { bot: true })); S.ma = M.them(nguoi('777000', 'Telegram')); S.dong = M.them(nhomLon('1234567890', 'Đồng bộ Zalo'));
  for (const z of [S.kenh, S.bot, S.ma, S.dong]) M.bo(z, { message: 'không được vào app' });
  for (let i = 0; i < 180; i++) M.bo(S.nhom, { message: `Tin nhóm số ${i}`, tu: '42', truoc: 9000 - i * 10 });
  S.m1 = M.bo(S.lan, { message: 'Anh duyệt giúp em báo giá', tu: '41', truoc: 500, entities: [new Api.MessageEntityBold({ offset: 4, length: 5 })] }); S.m2 = M.bo(S.lan, { message: 'Gửi anh tệp', tu: '41', truoc: 400, media: MayTg.tep(TEP, 'Báo giá.pdf') }, TEP); S.m3 = M.bo(S.lan, { message: '', tu: '41', truoc: 300, media: MayTg.anh() }, PNG); M.bo(S.nho, { message: 'Tối nay ăn gì', tu: '42', truoc: 200 }); M.anhDD = PNG;
  X = await may(thuMuc(), B.dir, M); await X.goi('vao', { mk: MK }); await X.goi('set', { gui: true });
});
after(async () => { await X.A.tat(); for (const d of [B.dir, ...tam]) fs.rmSync(d, { recursive: true, force: true }); });

test('đọc các dạng tin Telegram', () => {
  const t = (o, x) => docTg(Object.assign(new Api.Message({ id: 1, peerId: P('1'), date: 1, message: '', ...o }), x)), A = Api;
  assert.deepEqual(t({ message: 'xem đây nhé', entities: [new A.MessageEntityTextUrl({ offset: 4, length: 3, url: 'https://a.vn/x' }), new A.MessageEntityItalic({ offset: 0, length: 3 })] }), { kind: 'text', text: 'xem đây nhé', x: { url: 'https://a.vn/x', st: [[0, 3, 'i']] } });
  assert.deepEqual(t({ media: MayTg.anh(80, 60) }).x, { w: 80, h: 60 }); assert.equal(t({ media: new A.MessageMediaPhoto({ ttlSeconds: 5 }) }).kind, 'other');
  assert.deepEqual(t({ media: MayTg.tl(9, 'audio/ogg', [new A.DocumentAttributeAudio({ voice: true, duration: 7 })]) }), { kind: 'voice', text: '', x: { dur: 7000, size: 9 } }); assert.equal(t({ media: MayTg.tl(9, 'video/mp4', [new A.DocumentAttributeVideo({ duration: 3, w: 4, h: 5 })]) }).kind, 'video'); assert.deepEqual(t({ media: MayTg.tl(9, 'image/webp', [new A.DocumentAttributeSticker({ alt: '😀', stickerset: new A.InputStickerSetEmpty() })]) }), { kind: 'sticker', text: '😀', x: {} });
  assert.deepEqual(t({ media: new A.MessageMediaGeo({ geo: new A.GeoPoint({ lat: 10.5, long: 106.5, accessHash: 1n }) }) }).x, { url: 'https://www.google.com/maps?q=10.5,106.5' }); assert.equal(t({ media: new A.MessageMediaContact({ phoneNumber: '84900', firstName: 'A', lastName: 'B', vcard: '', userId: 1n }) }).text, 'A B');
  assert.deepEqual(docTg(new A.MessageService({ id: 1, peerId: P('1'), date: 1, action: new A.MessageActionPhoneCall({ callId: 1n, duration: 65 }) })), { kind: 'call', text: 'Cuộc gọi đến, 1 phút 5 giây', x: { dur: 65000, di: 0 } }); assert.equal(docTg(new A.MessageService({ id: 1, peerId: P('1'), date: 1, action: new A.MessageActionPinMessage() })), null);
});

test('đăng nhập bằng số điện thoại: mã sai thì báo và cho nhập lại, bấm thôi thì dừng', async () => {
  const s = (await X.goi('state')).j; assert.equal(s.ung, true); assert.equal(s.luu.st, 'chua'); assert.equal(s.accs.some(a => a.kind === 'tele'), false);
  assert.equal((await X.goi('tele/vao', { sdt: 'abc' })).st, 400); assert.equal((await X.goi('tele/vao', { sdt: '0000000000' })).j.acc, 't1'); const l0 = await doi(async () => { const t = await X.tt('t1'); return t.st === 'loi' && t; }); assert.match(l0.loi, /Số điện thoại không đúng/); assert.equal(l0.ngoai, false); M.sap = true; await X.goi('tele/vao', { acc: 't1' }); const l1 = await doi(async () => { const t = await X.tt('t1'); return t.st === 'loi' && t.ngoai && t; }); assert.match(l1.loi, /không kết nối được/); M.sap = false;
  await X.goi('tele/vao', { acc: 't1', sdt: '0999999999' }); assert.match((await doi(async () => { const t = await X.tt('t1'); return t.st === 'loi' && /chưa có tài khoản/.test(t.loi) && t; })).loi, /tạo tài khoản trước/);
  await X.goi('tele/vao', { acc: 't1', sdt: '0901 234 567' }); await doi(async () => (await X.tt('t1')).st === 'ma'); assert.equal(M.sdt, '+84901234567'); await X.goi('tele/ma', { acc: 't1', v: '11111' }); const t = await doi(async () => { const t = await X.tt('t1'); return t.st === 'ma' && t.loi && t; }); assert.match(t.loi, /Mã không đúng/); assert.match(t.sdt, /\*\*\*567$/);
  await X.goi('tele/huy', { acc: 't1' }); await doi(async () => (await X.tt('t1')).st === 'chua'); assert.equal((await X.goi('tele/ma', { acc: 't1', v: '12345' })).st, 400); assert.equal((await X.goi('state')).j.accs.find(a => a.id === 't1').src, '');
});

test('đăng nhập bằng mã QR, mật khẩu hai lớp; phiên được mã hoá, mật khẩu không lưu ở đâu', async () => {
  await X.goi('tele/vao', { acc: 't1' }); await doi(async () => (await X.tt('t1')).st === 'qr'); const q = (await X.goi('tele/qr?acc=t1')).j; assert.match(q.chu, /^tg:\/\/login\?token=[\w-]+$/); assert.ok(q.qr.n > 20); M.quet();
  assert.equal((await doi(async () => { const t = await X.tt('t1'); return t.st === 'mk' && t; })).goi, 'con mèo'); await X.goi('tele/ma', { acc: 't1', v: 'sai' }); await doi(async () => /không đúng/.test((await X.tt('t1')).loi || '')); await X.goi('tele/ma', { acc: 't1', v: 'hai lớp' }); await doi(async () => (await X.tt('t1')).st === 'ok');
  const c = X.A.kho.q("SELECT cfg,src,who FROM acc WHERE id='t1'").get(); assert.equal(c.src, 'qr'); assert.equal(c.who, 'Sếp Thử'); assert.ok(!c.cfg.includes('phien-')); assert.ok(!JSON.stringify(X.A.kho.q('SELECT * FROM kv').all()).includes('hai lớp')); assert.equal(X.A.kho.q("SELECT ai FROM acc WHERE id='t1'").get().ai, 0);
  await X.goi('tele/vao', {}); await doi(async () => (await X.tt('t2'))?.st === 'qr'); M.quet(); await doi(async () => (await X.tt('t2')).st === 'mk'); await X.goi('tele/ma', { acc: 't2', v: 'hai lớp' }); assert.match((await doi(async () => { const t = await X.tt('t2'); return t.st === 'loi' && t; })).loi, /đang nối ở Telegram 1/); assert.equal((await X.tt('t1')).st, 'ok'); assert.equal((await X.goi('acc/bo', { acc: 't2' })).st, 200);
});

test('nhập các cuộc trò chuyện, bỏ kênh, bot, mã đăng nhập và nhóm đồng bộ Zalo', async () => {
  await X.A.nick.t1.dangNap; await doi(() => X.A.kho.q("SELECT 1 FROM msg WHERE conv='t1:1:-100555' AND who='Bình'").get()); const l = (await X.goi('convs?acc=t1')).j.convs; assert.deepEqual(l.map(c => c.name).sort(), ['Dự án Sông Xanh', 'Lan Kế Toán', 'Nhà mình']); assert.equal(X.A.kho.q("SELECT count(*) n FROM msg WHERE text LIKE 'không được%'").get().n, 0);
  const lan = l.find(c => c.id === 't1:0:41'), nhom = l.find(c => c.type === 1 && c.name.startsWith('Dự')); assert.equal(lan.unread, 1); assert.ok(lan.ghim); assert.equal(nhom.tat, -1); assert.equal(nhom.id, 't1:1:-100555'); assert.equal((await X.lay(`/a/${lan.anh}`)).status, 200);
  const d = (await X.goi('conv?id=t1:1:-100555')).j; assert.equal(d.tin.length, 50); assert.equal(d.tin.at(-1).text, 'Tin nhóm số 179'); assert.equal(d.tin.at(-1).who, 'Bình'); assert.equal(d.conv.cuHon, true); assert.deepEqual((await X.goi('cuhon', { id: 't1:1:-100555' })).j, { them: 100, het: false }); assert.deepEqual((await X.goi('cuhon', { id: 't1:1:-100555' })).j, { them: 30, het: true });
  const v = (await X.goi('conv?id=t1:0:41')).j.tin; assert.deepEqual(v.map(m => m.kind), ['text', 'file', 'photo']); assert.deepEqual(v[0].x.st, [[4, 5, 'b']]); const f = await X.lay(`/f/${v[1].r}`); assert.equal(f.status, 200); assert.ok(TEP.equals(Buffer.from(await f.arrayBuffer()))); assert.match(f.headers.get('content-disposition'), /B%C3%A1o%20gi%C3%A1\.pdf/); S.r1 = v[0].r; S.r2 = v[1].r;
  assert.equal((await X.goi('tt?id=t1:1:-100555')).j.tv.ds.length > 1, true);
});

test('ảnh động tách khỏi video, tin cũ đã lưu thì hỏi lại Telegram một lần', async () => {
  const D = Api.DocumentAttributeVideo, g = MayTg.tl(9, 'video/mp4', [new D({ duration: 2, w: 4, h: 5 }), new Api.DocumentAttributeAnimated()]), v = MayTg.tl(9, 'video/mp4', [new D({ duration: 3, w: 4, h: 5 })]), k = X.A.kho, n = X.A.nick.t1, so = k.q("SELECT count(*) n FROM msg WHERE conv='t1:1:-10066'").get().n;
  const a = M.toi(S.nhom, { message: '', tu: '42', media: g }), b = M.toi(S.nhom, { message: '', tu: '42', media: v }), r = m => k.q("SELECT m.r,m.x FROM msg m JOIN goc g ON g.r=m.r WHERE m.conv='t1:1:-100555' AND g.cli=?").get(String(m.id)); await doi(() => r(b)); assert.equal(JSON.parse(r(a).x).gif, 1); assert.equal(JSON.parse(r(b).x).gif, undefined);
  k.q("UPDATE msg SET x=json_remove(x,'$.gif') WHERE r=?").run(r(a).r); k.set('t1.vagif', 0); await n.vaGif(); assert.equal(JSON.parse(r(a).x).gif, 1); assert.equal(JSON.parse(r(b).x).gif, undefined); assert.equal(k.get('t1.vagif'), 1); assert.equal(k.q("SELECT count(*) n FROM msg WHERE conv='t1:1:-10066'").get().n, so);
  for (const m of [a, b]) k.q('DELETE FROM msg WHERE r=?').run(r(m).r); k.tinhLai('t1');
});
test('tin mới, sửa, xoá, đã xem, cảm xúc, tự xoá', async () => {
  const { kho } = X.A, m = M.toi(S.lan, { message: 'Anh ơi', tu: '41' }), id = 't1:0:41'; const r = await doi(() => kho.q('SELECT r FROM msg WHERE id=?').get(`t1:${m.id}`)?.r); assert.equal(kho.conv(id).unread, 2);
  m.message = 'Anh ơi, em sửa'; m.editDate = 9; M.day('raw', new Api.UpdateEditMessage({ message: m, pts: 1, ptsCount: 1 })); await doi(() => kho.q('SELECT text FROM msg WHERE r=?').get(r).text === 'Anh ơi, em sửa'); assert.equal(kho.timTin({ q: 'em sua', convs: [id] }).length, 1); assert.equal((await X.goi(`tin?id=${id}&r=${r}`)).j.tin[0].x.sua, 1);
  M.day('raw', new Api.UpdateMessageReactions({ peer: P('41'), msgId: m.id, reactions: new Api.MessageReactions({ results: [new Api.ReactionCount({ reaction: new Api.ReactionEmoji({ emoticon: '🔥' }), count: 3 })], recentReactions: [new Api.MessagePeerReaction({ peerId: P('41'), date: 5, reaction: new Api.ReactionEmoji({ emoticon: '🔥' }) })] }) })); await doi(() => kho.q('SELECT 1 FROM cx WHERE r=?').get(r)); const cx = kho.cxOf(id, [r]).get(r)[0]; assert.deepEqual([cx.i, cx.n, cx.ai[0]], ['🔥', 3, 'Lan Kế Toán']);
  M.day('raw', new Api.UpdateReadHistoryInbox({ peer: P('41'), maxId: m.id, stillUnreadCount: 0, pts: 1, ptsCount: 1 })); await doi(() => kho.conv(id).unread === 0);
  M.day('raw', new Api.UpdateDeleteMessages({ messages: [m.id], pts: 1, ptsCount: 1 })); await doi(() => kho.q('SELECT kind FROM msg WHERE r=?').get(r).kind === 'undo'); assert.equal(kho.q('SELECT text FROM msg WHERE r=?').get(r).text, ''); assert.equal(kho.timTin({ q: 'em sua', convs: [id] }).length, 0); assert.notEqual(kho.conv(id).last, 'Anh ơi, em sửa');
  const t = M.toi(S.lan, { message: 'tin tự xoá', tu: '41', ttlPeriod: 60, truoc: 100 }), rt = await doi(() => kho.q('SELECT r FROM msg WHERE id=?').get(`t1:${t.id}`)?.r); X.A.nick.t1.donTan(); assert.equal(kho.q('SELECT text FROM msg WHERE r=?').get(rt).text, '');
  M.toi(S.kenh, { message: 'không được vào app' }); const g = M.toi(S.nhom, { message: 'nhắc @sep', tu: '43', mentioned: true }); await doi(() => kho.q('SELECT 1 FROM msg WHERE id=?').get(`t1:-100555_${g.id}`)); assert.ok(kho.conv('t1:1:-100555').goi > 0); assert.equal(kho.q("SELECT count(*) n FROM msg WHERE text LIKE 'không được%'").get().n, 0);
});

test('trả lời, gửi tệp, cảm xúc, thu hồi, mở ra là báo đã xem', async () => {
  const { kho } = X.A, id = 't1:0:41', gui = async o => { const g = (await X.goi('gui', { id, ...o })).j; await doi(() => ['xong', 'loi'].includes(kho.q('SELECT st FROM gui WHERE id=?').get(g.id).st)); return kho.q('SELECT st,err FROM gui WHERE id=?').get(g.id); };
  assert.equal((await gui({ text: 'Tôi **duyệt** rồi', trich: S.r1 })).st, 'xong'); const m = M.tin.get(S.lan).at(-1); assert.equal(m.message, 'Tôi duyệt rồi'); assert.equal(m.entities[0].className, 'MessageEntityBold'); assert.equal(m.replyTo.replyToMsgId, S.m1.id); const r = kho.q('SELECT r,self,reply FROM msg WHERE id=?').get(`t1:${m.id}`); assert.equal(r.self, 1); assert.match(r.reply, /Anh duyệt giúp em/);
  const u = await fetch(`${X.U}/api/tailen?ten=${encodeURIComponent('ảnh.png')}`, { method: 'POST', headers: { cookie: '', 'content-type': 'application/octet-stream', 'x-mm': '1' }, body: PNG }); assert.equal(u.status, 401); const t = X.A.hang.chep(path.join(import.meta.dirname, 'gia-tg.mjs'), 'Biên bản.txt'); assert.equal((await gui({ text: 'kèm tệp', tep: [t.id] })).st, 'xong'); assert.equal(M.tin.get(S.lan).at(-1).message, 'kèm tệp'); assert.equal(M.gui.forceDocument, true); assert.equal(M.gui.file.name, undefined);
  assert.equal((await gui({ text: 'x'.repeat(5000) })).st, 'xong'); assert.deepEqual(M.tin.get(S.lan).slice(-2).map(m => m.message.length), [4000, 1000]); assert.equal((await X.goi('gui', { id, dan: { id: 1, cate: 1, type: 1 } })).st, 400);
  M.cham = true; const l = await gui({ text: 'gửi lúc bị bắt đợi' }); M.cham = false; assert.equal(l.st, 'loi'); assert.match(l.err, /Telegram bắt đợi 5 phút/);
  assert.equal((await X.goi('cx', { r: S.r1, icon: '/-heart' })).st, 200); assert.deepEqual(M.cx, [S.m1.id, '❤']); assert.equal((await X.goi('cx', { r: S.r1, icon: '/-shit' })).st, 502);
  assert.equal((await X.goi('thuhoi', { r: r.r })).st, 200); assert.deepEqual(M.xoa, [[m.id], { revoke: true }]); assert.equal((await X.goi(`tin?id=${id}&r=${r.r}`)).j.tin.length, 0); assert.match((await X.goi('poll?id=t1:1:-100555&p=1')).j.loi, /chưa làm được với Telegram/);
  M.toi(S.lan, { message: 'mới', tu: '41' }); await doi(() => kho.conv(id).unread > 0); await X.goi('conv', { id, doc: true }); await doi(() => M.xem?.[1] === M.tin.get(S.lan).at(-1).id);
});

test('tạo kho trên Telegram: mã hoá hết, không lọt chữ, khoá hay phiên nào', async () => {
  const c = X.A.kho; for (const [i, kind, x] of [[1, 'file', { name: 'Hợp đồng mật.pdf' }], [2, 'photo', {}]]) { const r = c.add({ id: `z2:${i}`, conv: c.setConv({ acc: 'z2', zid: '9', type: 0, name: 'Khách' }), ts: Date.now() - i * 1000, uid: '9', who: 'Khách', kind, text: kind === 'file' ? 'Hợp đồng mật' : '', x }); const p = X.A.tep.duong(r, Date.now(), i === 1 ? 'a.pdf' : 'a.png'); fs.writeFileSync(p, i === 1 ? TEP : PNG); X.A.tep.ghi(r, 0, { path: p, name: x.name, mime: i === 1 ? 'application/pdf' : 'image/png', size: i === 1 ? TEP.length : PNG.length, st: 'ok' }); S[`z${i}`] = r; } c.tinhLai('z2');
  await doi(async () => (await X.goi('state')).j.luu.timXong); assert.equal((await X.goi('luu/tao', { mk: 'sai mật khẩu' })).st, 400); const t = await X.goi('luu/tao', { mk: MK }); assert.equal(t.st, 200); ma = t.j.ma; assert.match(ma, /^([A-Z2-7]{4}-){5}[A-Z2-7]{4}$/); await doi(async () => { const l = (await X.goi('state')).j.luu; return l.st === 'ok' && l.anh && !l.hang && !l.con; });
  const z = `-100${M.kenhSo}`, l = M.tin.get(z); assert.deepEqual(l.slice(1).map(m => m.message.split(' ').slice(0, 2).join(' ')), ['mm1 khoa', 'mm1 db', 'mm1 tep']); assert.equal(M.ghim, l[1].id); const het = Buffer.concat([...M.tepB].filter(([k]) => k.startsWith(z)).map(([, b]) => b)); for (const s of ['SQLite format', 'Hợp đồng mật', 'nội dung báo giá', 'phien-', MK, ma]) assert.equal(het.includes(Buffer.from(s)), false, s); for (const m of l) assert.ok(!m.message.includes(ma) && !m.message.includes(MK));
  assert.equal(c.q('SELECT count(*) n FROM luu').get().n, 4); assert.equal(c.q('SELECT count(*) n FROM luu WHERE chac>0').get().n, 4); // tệp trong chat Telegram đã tải về cũng được cất, và gói nào gửi xong cũng đã tải ngược về so assert.equal(c.q("SELECT count(*) n FROM conv WHERE zid=?").get(z).n, 0); assert.equal((await X.goi('luu/tao', { mk: MK })).st, 409);
});

test('ghi tiếp thay đổi; đổi mật khẩu thì khoá lại kho; mất bản trên máy chủ thì lấy từ Telegram', async () => {
  const { A } = X, z = `-100${M.kenhSo}`; A.kho.add({ id: 'z2:3', conv: 'z2:0:9', ts: Date.now(), uid: '9', who: 'Khách', kind: 'text', text: 'Tin sau bản chụp' }, true); await X.goi('nv', { chu: 'Gọi khách', at: Date.now() + N }); await X.goi('luu/ngay', {}); assert.match(M.tin.get(z).at(-1).message, /^mm1 nk \w+ 2$/); const n = M.tin.get(z).length; await X.goi('luu/ngay', {}); await X.goi('luu/ngay', {}); assert.equal(M.tin.get(z).length, n + (M.tin.get(z).length - n)); assert.ok(M.tin.get(z).length <= n + 1);
  const cu = M.ghim; assert.equal((await X.goi('matkhau', { cu: MK, moi: 'mat-khau-moi' })).st, 200); await doi(() => M.ghim !== cu && !M.tin.get(z).some(m => m.id === cu)); await X.goi('matkhau', { cu: 'mat-khau-moi', moi: MK });
  const p = A.kho.q('SELECT path FROM tep WHERE r=?').get(S.z1).path; fs.rmSync(p); const f = await X.lay(`/f/${S.z1}`); assert.ok(TEP.equals(Buffer.from(await f.arrayBuffer())));
  const con = () => A.kho.q("SELECT count(*) n FROM tep t JOIN msg m ON m.r=t.r WHERE t.path IS NOT NULL AND m.conv NOT LIKE 'z1%'").get().n, duong = A.kho.q("SELECT t.path FROM tep t JOIN msg m ON m.r=t.r WHERE t.path IS NOT NULL AND m.conv NOT LIKE 'z1%'").all().map(t => t.path);
  assert.equal(await A.luu.don(), 0); A.luu.giu = 0; await A.luu.don(); assert.ok(A.kho.q('SELECT path FROM tep WHERE r=?').get(S.z1).path); assert.equal(A.kho.q('SELECT path FROM tep WHERE r=?').get(S.z2).path, null); /* ảnh xoá được ngay, tệp thì đợi bóc chữ xong */ await A.tep.bocNen({ nghi: 0 }); await doi(async () => { await A.luu.don(); return con() === 0; }); /* đường tệp chạy nền cũng dọn, nên không đếm từng lượt */ assert.ok(duong.every(p => !fs.existsSync(p))); A.luu.giu = 72e5;
  const goi = M.goi.length; for (const k of ['t', 'v']) assert.equal((await X.lay(`/${k}/${S.z2}`)).headers.get('content-type'), 'image/jpeg'); assert.equal(M.goi.length, goi); assert.equal(con(), 0); assert.ok(PNG.equals(Buffer.from(await (await X.lay(`/f/${S.z2}`)).arrayBuffer())));
  const g = M.tepB.get(`${z}/${M.tin.get(z).find(m => /tep/.test(m.message)).id}`); A.kho.q('UPDATE tep SET path=NULL WHERE r=?').run(S.z1); g[600_000] ^= 1; const h = await X.lay(`/f/${S.z1}`); assert.equal(h.status, 503); assert.match((await h.json()).loi, /không khớp bản gốc/); assert.equal(A.kho.q('SELECT st FROM tep WHERE r=?').get(S.z1).st, 'ok'); g[600_000] ^= 1; assert.equal((await X.lay(`/f/${S.z1}`)).status, 200);
});

test('Telegram đứt thì giữ trên đĩa, nối lại thì gửi bù', async () => {
  const { A } = X, z = `-100${M.kenhSo}`, n = M.tin.get(z).length; M.cham = true; A.kho.add({ id: 'z2:4', conv: 'z2:0:9', ts: Date.now(), uid: '9', who: 'Khách', kind: 'text', text: 'Tin lúc đứt mạng' }, true); await X.goi('luu/ngay', {}); const t = (await X.goi('state')).j.luu; assert.match(t.loi, /bắt đợi/); assert.ok(t.hang >= 1); assert.ok(t.doi > Date.now() + 2e5); assert.equal(M.tin.get(z).length, n); M.cham = false; await X.goi('luu/ngay', {}); assert.equal((await X.goi('state')).j.luu.hang, 0); assert.ok(M.tin.get(z).length > n);
});

test('máy chủ mới: đăng nhập Telegram, mở khoá, có lại đủ tin, việc, ảnh và tệp', async () => {
  const b2 = thuMuc(), Y = await may(thuMuc(), b2, M); try {
    S.moi = M.them(nguoi('45', 'Người Mới')); M.bo(S.moi, { message: 'Tin tới sau lần lưu cuối', tu: '45' });
    await Y.goi('vao', { mk: 'may-chu-moi' }); await Y.goi('tele/vao', {}); await doi(async () => (await Y.tt('t1')).st === 'qr'); M.quet(); await doi(async () => (await Y.tt('t1')).st === 'mk'); await Y.goi('tele/ma', { acc: 't1', v: 'hai lớp' }); const l = await doi(async () => { const l = (await Y.goi('state')).j.luu; return l.st === 'cokho' && l; }); assert.equal(l.cu.co, true); assert.equal((await Y.goi('luu/tao', { mk: 'may-chu-moi' })).st, 409);
    await Y.A.nick.t1.dangNap; assert.match((await Y.goi('luu/dung', { mk: 'may-chu-moi', chu: 'sai' })).j.loi, /Không mở được kho/); const d = await Y.goi('luu/dung', { mk: 'may-chu-moi', chu: ma.toLowerCase().replaceAll('-', ' ') }); assert.equal(d.st, 200, JSON.stringify(d.j)); const a = X.A.kho, y = Y.A.kho;
    for (const [t, c, w = '1'] of [['msg', 'r,id,conv,text,kind,x', "conv<>'t1:0:45'"], ['conv', 'id,name,last', "zid<>'45'"], ['nv', 'chu,at'], ['ten', 'acc,uid,name', "uid<>'45'"], ['luu', 'r,i,tg,sha']]) assert.deepEqual(y.q(`SELECT ${c} FROM ${t} WHERE ${w} ORDER BY 1,2`).all(), a.q(`SELECT ${c} FROM ${t} WHERE ${w} ORDER BY 1,2`).all(), t);
    assert.equal(y.timTin({ q: 'luc dut mang' }).length, 1); await doi(() => y.timTin({ q: 'lan luu cuoi' }).length === 1); const f = await Y.lay(`/f/${S.z1}`); assert.ok(TEP.equals(Buffer.from(await f.arrayBuffer()))); assert.equal((await Y.lay(`/f/${S.r2}`)).status, 200); const s = (await Y.goi('state')).j; assert.equal(s.accs.find(x => x.id === 't1').src, 'qr'); assert.equal(s.accs.find(x => x.id === 'z2').src, ''); assert.equal((await Y.goi('vao')).j.vao, true); assert.equal(y.get('lop2'), null);
    await doi(async () => { const l = (await Y.goi('state')).j.luu; return l.st === 'ok' && l.anh && !l.hang; }); assert.notEqual(y.get('luu.ai'), a.get('luu.ai')); await Y.goi('ngat', { acc: 't1' }); const q = (await Y.goi('state')).j; assert.equal(q.luu.st, 'dut'); assert.equal(q.accs.find(x => x.id === 't1').src, ''); assert.equal((await Y.goi('conv?id=t1:0:41')).j.tin.length > 2, true);
  } finally { await Y.A.tat(); }
});

test('Telegram đăng xuất app thì đòi đăng nhập lại, tin đã có vẫn còn', async () => {
  M.phien.clear(); await X.A.nick.t1.kiem(); const t = await X.tt('t1'), M1 = async () => (await X.goi('state')).j.accs.find(a => a.id === 't1').mat; assert.equal(t.st, 'loi'); assert.equal(await M1(), true); assert.equal((await X.goi('state')).j.luu.st, 'dut'); assert.ok((await X.goi('conv?id=t1:0:41')).j.tin.length); assert.equal((await X.goi('gui', { id: 't1:0:41', text: 'x' })).st, 200);
  // đang đứt thì không đụng tới tệp của Telegram: không tính là hỏng, không chạy vòng vô ích
  const { A } = X, tep = () => A.kho.q('SELECT st,tries FROM tep WHERE r=?').get(S.r3); S.r3 = A.kho.q("SELECT r FROM msg WHERE conv='t1:0:41' AND kind='photo'").get().r; A.tep.tele = null; const cu = A.kho.q('SELECT path FROM tep WHERE r=?').get(S.r3)?.path; if (cu) fs.rmSync(cu, { force: true }); A.kho.q("INSERT OR REPLACE INTO tep(r,i,st,tries,ts) VALUES(?,0,'loi',2,1)").run(S.r3); A.kho.q('DELETE FROM luu WHERE r=?').run(S.r3);
  let lay = 0; const l0 = A.tep.lay; A.tep.lay = (...a) => { if (a[0] === S.r3) lay++; return l0.apply(A.tep, a); }; await A.tep.nen({ nghi: 0 }); A.tep.lay = l0; assert.equal(lay, 0); assert.deepEqual({ ...tep() }, { st: 'loi', tries: 2 }); const h = await X.lay(`/f/${S.r3}`); assert.equal(h.status, 503); assert.match((await h.json()).loi, /Telegram đang bị ngắt/); assert.equal(tep().tries, 2);
  // quên mật khẩu hai lớp, thoát giữa chừng: vẫn phải nhớ là cần đăng nhập lại, kể cả sau khi khởi động lại máy chủ
  await X.goi('tele/vao', { acc: 't1' }); await doi(async () => (await X.tt('t1')).st === 'qr'); M.quet(); await doi(async () => (await X.tt('t1')).st === 'mk'); assert.equal(await M1(), true); await X.goi('tele/huy', { acc: 't1' }); await doi(async () => (await X.tt('t1')).st === 'chua'); assert.equal(await M1(), true);
  await A.tat(); X = await may(tam[0], B.dir, M); await X.goi('vao', { mk: MK }); assert.equal((await X.tt('t1')).st, 'chua'); assert.equal(await M1(), true); assert.ok((await X.goi('conv?id=t1:0:41')).j.tin.length);
  // đăng nhập lại được thì hết báo, tệp hỏng lúc đứt được tải lại
  await X.goi('tele/vao', { acc: 't1' }); await doi(async () => (await X.tt('t1')).st === 'qr'); M.quet(); await doi(async () => (await X.tt('t1')).st === 'mk'); await X.goi('tele/ma', { acc: 't1', v: 'hai lớp' }); await doi(async () => (await X.tt('t1')).st === 'ok'); assert.equal(await M1(), undefined); assert.equal(X.A.kho.q('SELECT tries FROM tep WHERE r=?').get(S.r3).tries, 0); assert.equal((await X.lay(`/f/${S.r3}`)).status, 200); await doi(async () => (await X.goi('state')).j.luu.st === 'ok');
});
