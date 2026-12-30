// Tài khoản Telegram: đăng nhập, đọc, trả lời; kho dữ liệu nằm trên Telegram, đọc được; dựng lại trên máy chủ mới.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { DatabaseSync } from 'node:sqlite';
import { Api } from 'teleproto';
import { dung } from '../server.mjs';
import { docTg } from '../lib/tg.mjs';
import { botGia, claudeGia, N, PNG } from './gia.mjs';
import { MayTg, P, nguoi, nhomLon, nhomNho } from './gia-tg.mjs';

const doi = async (f, ms = 8000) => { const h = Date.now() + ms; for (;;) { const v = await f(); if (v) return v; if (Date.now() > h) assert.fail(`đợi quá lâu: ${f}`); await new Promise(r => setTimeout(r, 15)); } };
const may = async (data, bot, M, them = {}) => {
  const A = await dung({ data, bot, port: 0, claude: claudeGia, log: () => {}, nen: false, hoan: 0, nhip: 60, nhipLuu: 3e6, luu: { nhipNk: 0, nghiGoi: 0 }, tg: { tao: M.tao, nghi: 0, env: { TG_API_ID: '1', TG_API_HASH: 'x'.repeat(32), TG_GROUP_ID: '-1001234567890', TG_BOT_ID: '88' } }, tep: { fetchFn: async () => new Response('', { status: 404 }) }, ...them }); await A.xong; const U = `http://127.0.0.1:${A.port}`; let ck = '';
  const goi = async (k, b) => { const q = await fetch(`${U}/api/${k}`, { method: b === undefined ? 'GET' : 'POST', headers: { cookie: ck, 'content-type': 'application/json', 'x-mm': '1' }, body: b === undefined ? undefined : JSON.stringify(b) }); if (k === 'vao' && q.headers.get('set-cookie')) ck = q.headers.get('set-cookie').split(';')[0]; return { st: q.status, j: await q.json().catch(() => null) }; };
  return { A, U, goi, lay: p => fetch(U + p, { headers: { cookie: ck } }), tt: async id => (await goi('state')).j.accs.find(a => a.id === id)?.tt };
};
const MK = 'mat-khau-thu', M = new MayTg({ mk2: 'hai lớp' }), TEP = Buffer.concat([Buffer.from('%PDF-1.4 '), Buffer.alloc(700_000, 'nội dung báo giá ')]), S = {}, tam = [], vnGio = ts => { const d = new Date(ts + 252e5).toISOString(); return `${d.slice(11, 16)} ${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`; }; let B, X;
const thuMuc = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-tg-')); tam.push(d); return d; };
before(async () => {
  B = botGia(); S.lan = M.them(nguoi('41', 'Lan', { lastName: 'Kế Toán', photo: new Api.UserProfilePhoto({ photoId: 5n, dcId: 1 }) }), { unread: 1, pinned: true }); S.nhom = M.them(nhomLon('555', 'Dự án Sông Xanh'), { muteUntil: 2147483647 }); S.nho = M.them(nhomNho('66', 'Nhà mình')); M.ai.set('42', nguoi('42', 'Bình'));
  S.kenh = M.them(nhomLon('777', 'Kênh tin', { megagroup: false, broadcast: true })); S.bot = M.them(nguoi('93372553', 'BotFather', { bot: true })); S.cau = M.them(nguoi('88', 'Bot cầu', { bot: true })); S.ma = M.them(nguoi('777000', 'Telegram')); S.dong = M.them(nhomLon('1234567890', 'Đồng bộ Zalo'));
  for (const z of [S.bot, S.cau, S.ma, S.dong]) M.bo(z, { message: 'không được vào app' }); M.bo(S.kenh, { message: 'Bài trong kênh', post: true });
  for (let i = 0; i < 180; i++) M.bo(S.nhom, { message: `Tin nhóm số ${i}`, tu: '42', truoc: 9000 - i * 10 });
  S.m1 = M.bo(S.lan, { message: 'Anh duyệt giúp em báo giá', tu: '41', truoc: 500, entities: [new Api.MessageEntityBold({ offset: 4, length: 5 })] }); S.m2 = M.bo(S.lan, { message: 'Gửi anh tệp', tu: '41', truoc: 400, media: MayTg.tep(TEP, 'Báo giá.pdf') }, TEP); S.m3 = M.bo(S.lan, { message: '', tu: '41', truoc: 300, media: MayTg.anh() }, PNG); M.bo(S.nho, { message: 'Tối nay ăn gì', tu: '42', truoc: 200 }); M.anhDD = PNG;
  X = await may(thuMuc(), B.dir, M); await X.goi('vao', { mk: MK }); await X.goi('set', { gui: true });
});
after(async () => { await X.A.tat(); for (const d of [B.dir, ...tam]) fs.rmSync(d, { recursive: true, force: true }); });

test('đọc các dạng tin Telegram', () => {
  const t = (o, x) => docTg(Object.assign(new Api.Message({ id: 1, peerId: P('1'), date: 1, message: '', ...o }), x)), A = Api;
  assert.deepEqual(t({ message: 'xem đây nhé', entities: [new A.MessageEntityTextUrl({ offset: 4, length: 3, url: 'https://a.vn/x' }), new A.MessageEntityItalic({ offset: 0, length: 3 })] }), { kind: 'text', text: 'xem đây nhé', x: { url: 'https://a.vn/x', st: [[0, 3, 'i']], lk: [[4, 3, 'a', 'https://a.vn/x']] } });
  assert.deepEqual(t({ media: MayTg.anh(80, 60) }).x, { w: 80, h: 60 }); assert.deepEqual(t({ media: MayTg.anh(80, 60), groupedId: 77n, message: 'chữ' }), { kind: 'photo', text: 'chữ', x: { w: 80, h: 60, bo: '77' } }); assert.equal(t({ media: new A.MessageMediaPhoto({ ttlSeconds: 5 }) }).kind, 'other');
  assert.deepEqual(t({ media: MayTg.tl(9, 'audio/ogg', [new A.DocumentAttributeAudio({ voice: true, duration: 7 })]) }), { kind: 'voice', text: '', x: { dur: 7000, size: 9 } }); assert.equal(t({ media: MayTg.tl(9, 'video/mp4', [new A.DocumentAttributeVideo({ duration: 3, w: 4, h: 5 })]) }).kind, 'video'); assert.deepEqual(t({ media: MayTg.tl(9, 'image/webp', [new A.DocumentAttributeSticker({ alt: '😀', stickerset: new A.InputStickerSetEmpty() })]) }), { kind: 'sticker', text: '😀', x: { dn: '1' } });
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
  await X.goi('tele/vao', {}); await doi(async () => (await X.tt('t2'))?.st === 'qr'); M.quet(); await doi(async () => (await X.tt('t2')).st === 'mk'); await X.goi('tele/ma', { acc: 't2', v: 'hai lớp' }); assert.match((await doi(async () => { const t = await X.tt('t2'); return t.st === 'loi' && t; })).loi, /đang nối trong app rồi/); assert.equal((await X.tt('t1')).st, 'ok'); assert.equal((await X.goi('acc/bo', { acc: 't2' })).st, 200);
});

test('nhập các cuộc trò chuyện, bỏ BotFather, bot của cầu Zalo, mã đăng nhập và nhóm đồng bộ', async () => {
  await X.A.nick.t1.dangNap; await doi(() => X.A.kho.q("SELECT 1 FROM msg WHERE conv='t1:1:-100555' AND who='Bình'").get()); const l = (await X.goi('convs?acc=t1')).j.convs; assert.deepEqual(l.map(c => c.name).sort(), ['Dự án Sông Xanh', 'Kênh tin', 'Lan Kế Toán', 'Nhà mình']); assert.equal(X.A.kho.q("SELECT count(*) n FROM msg WHERE text LIKE 'không được%'").get().n, 0);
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
  M.toi(S.dong, { message: 'không được vào app' }); const g = M.toi(S.nhom, { message: 'nhắc @sep', tu: '43', mentioned: true }); await doi(() => kho.q('SELECT 1 FROM msg WHERE id=?').get(`t1:-100555_${g.id}`)); assert.ok(kho.conv('t1:1:-100555').goi > 0); assert.equal(kho.q("SELECT count(*) n FROM msg WHERE text LIKE 'không được%'").get().n, 0);
});

test('trả lời, gửi tệp, cảm xúc, thu hồi, mở ra là báo đã xem', async () => {
  const { kho } = X.A, id = 't1:0:41', gui = async o => { const g = (await X.goi('gui', { id, ...o })).j; await doi(() => ['xong', 'loi'].includes(kho.q('SELECT st FROM gui WHERE id=?').get(g.id).st)); return kho.q('SELECT st,err FROM gui WHERE id=?').get(g.id); };
  assert.equal((await gui({ text: 'Tôi **duyệt** rồi', trich: S.r1 })).st, 'xong'); const m = M.tin.get(S.lan).at(-1); assert.equal(m.message, 'Tôi duyệt rồi'); assert.equal(m.entities[0].className, 'MessageEntityBold'); assert.equal(m.replyTo.replyToMsgId, S.m1.id); const r = kho.q('SELECT r,self,reply FROM msg WHERE id=?').get(`t1:${m.id}`); assert.equal(r.self, 1); assert.match(r.reply, /Anh duyệt giúp em/);
  const u = await fetch(`${X.U}/api/tailen?ten=${encodeURIComponent('ảnh.png')}`, { method: 'POST', headers: { cookie: '', 'content-type': 'application/octet-stream', 'x-mm': '1' }, body: PNG }); assert.equal(u.status, 401); const t = X.A.hang.chep(path.join(import.meta.dirname, 'gia-tg.mjs'), 'Biên bản.txt'); assert.equal((await gui({ text: 'kèm tệp', tep: [t.id] })).st, 'xong'); assert.equal(M.tin.get(S.lan).at(-1).message, 'kèm tệp'); assert.equal(M.gui.forceDocument, true); assert.equal(M.gui.file.name, undefined);
  assert.equal((await gui({ text: 'x'.repeat(5000) })).st, 'xong'); assert.deepEqual(M.tin.get(S.lan).slice(-2).map(m => m.message.length), [4000, 1000]); { const dong = Array.from({ length: 90 }, (_, i) => `Dòng ${i + 1}: kiểm tra **khối lượng** tầng ${i % 7} rồi báo lại trước giờ nghỉ trưa hôm nay`).join('\n'), n = M.tin.get(S.lan).length; assert.equal((await gui({ text: dong, trich: S.r1 })).st, 'xong'); const l = M.tin.get(S.lan).slice(n); assert.ok(l.length >= 2); assert.equal(l.map(m => m.message).join('\n'), dong.replaceAll('**', '')); assert.ok(l.every(m => m.message.length <= 4000 && m.entities.length > 9 && m.entities.every(e => m.message.substr(e.offset, e.length) === 'khối lượng'))); assert.deepEqual(l.map(m => !!m.replyTo), l.map((_, i) => i === 0)); } assert.equal((await X.goi('gui', { id, dan: { id: 0, cate: 1, type: 1 } })).st, 400);
  M.cham = true; const l = await gui({ text: 'gửi lúc bị bắt đợi' }); M.cham = false; assert.equal(l.st, 'loi'); assert.match(l.err, /Telegram bắt đợi 5 phút/);
  assert.equal((await X.goi('cx', { r: S.r1, icon: '/-heart' })).st, 200); assert.deepEqual(M.cx, [S.m1.id, '❤']); assert.equal((await X.goi('cx', { r: S.r1, icon: '/-shit' })).st, 502);
  assert.equal((await X.goi('thuhoi', { r: r.r })).st, 200); assert.deepEqual(M.xoa, [[m.id], { revoke: true }]); assert.equal((await X.goi(`tin?id=${id}&r=${r.r}`)).j.tin.length, 0); assert.match((await X.goi('poll?id=t1:1:-100555&p=1')).j.loi, /chưa làm được với Telegram/);
  M.toi(S.lan, { message: 'mới', tu: '41' }); await doi(() => kho.conv(id).unread > 0); await X.goi('conv', { id, doc: true }); await doi(() => M.xem?.[1] === M.tin.get(S.lan).at(-1).id);
});

test('sửa tin mình đã gửi: giữ link giấu dưới chữ, chỉ tin của mình, chỉ trong 48 giờ', async () => {
  const { kho } = X.A, id = 't1:0:41', { MessageEntityTextUrl: L, MessageEntityBold: DAM } = Api, m = M.toi(S.lan, { out: true, tu: '7000', message: 'Xem bảng giá ở đây nhé', entities: [new L({ offset: 13, length: 5, url: 'https://ncc.example/gia' })] }), r = await doi(() => kho.q('SELECT r FROM msg WHERE id=?').get(`t1:${m.id}`)?.r);
  assert.equal((await X.goi('suatin', { r, text: '  Anh xem **bảng giá mới** ở đây nhé ' })).st, 200); assert.equal(m.message, 'Anh xem bảng giá mới ở đây nhé'); assert.deepEqual(m.entities.map(e => [e.className, e.offset, e.length]), [[DAM.className, 8, 12], [L.className, 21, 5]]);
  const t = (await X.goi(`tin?id=${id}&r=${r}`)).j.tin[0]; assert.equal(t.text, 'Anh xem bảng giá mới ở đây nhé'); assert.equal(t.x.sua, 1); assert.equal(kho.timTin({ q: 'bang gia moi', convs: [id] }).length, 1);
  assert.match((await X.goi('suatin', { r, text: 'Anh xem **bảng giá mới** ở đây nhé' })).j.loi, /chưa có gì thay đổi/); assert.match((await X.goi('suatin', { r, text: '  ' })).j.loi, /không được để trống/); assert.match((await X.goi('suatin', { r, text: 'x'.repeat(4097) })).j.loi, /4\.096/); assert.match((await X.goi('suatin', { r: S.r1, text: 'sửa trộm' })).j.loi, /tin của mình/);
  const cu = M.toi(S.lan, { out: true, tu: '7000', message: 'tin cũ', truoc: 180000 }), rc = await doi(() => kho.q('SELECT r FROM msg WHERE id=?').get(`t1:${cu.id}`)?.r); assert.match((await X.goi('suatin', { r: rc, text: 'sửa' })).j.loi, /quá 48 giờ/);
});

test('đánh dấu đã đọc hết một tài khoản, hoàn tác được, không đụng tài khoản khác', async () => {
  const { kho } = X.A, id = 't1:0:41'; M.toi(S.lan, { message: 'chưa đọc', tu: '41' }); await doi(() => kho.conv(id).unread > 0 && kho.conv(id).last === 'chưa đọc'); const n = kho.conv(id).unread, ngoai = kho.q("SELECT id,unread FROM conv WHERE acc<>'t1' AND unread>0").all();
  const d = (await X.goi('dochet', { acc: 't1' })).j; assert.ok(d.n >= 1); assert.ok(d.cu.some(([c, k]) => c === id && k === n)); assert.equal(kho.q("SELECT count(*) n FROM conv WHERE acc='t1' AND unread>0").get().n, 0); assert.deepEqual(kho.q("SELECT id,unread FROM conv WHERE acc<>'t1' AND unread>0").all(), ngoai);
  await X.goi('dochet', { lai: d.cu }); assert.equal(kho.conv(id).unread, n); await X.goi('conv', { id, doc: true });
});

test('tắt gửi: đọc trong app không báo sang Telegram, hỏi lại danh sách cũng không bật chưa đọc lên lại; ghim, tắt báo, đang nhập đều không đi', async () => {
  const { kho, nick } = X.A, id = 't1:0:41', d = M.dlg.get(S.lan), cuoi = () => M.tin.get(S.lan).at(-1).id; await X.goi('set', { gui: false }); const xem = JSON.stringify(M.xem), ghim = kho.conv(id).ghim;
  M.toi(S.lan, { message: 'đọc mà không báo', tu: '41' }); await doi(() => kho.conv(id).last === 'đọc mà không báo'); assert.ok(kho.conv(id).unread > 0); assert.equal((await X.goi('conv', { id, doc: true })).st, 200); assert.equal(kho.conv(id).unread, 0);
  for (const b of [{ ghim: false }, { ghim: true }, { tat: 3600 }]) assert.equal((await X.goi('conv', { id, ...b })).st, 403); await X.goi('go', { id }); d.unread = 3; await nick.t1.napDS(); assert.equal(kho.conv(id).unread, 0, 'bên Telegram còn 3 chưa đọc nhưng trong app đã đọc rồi'); assert.equal(JSON.stringify(M.xem), xem); assert.equal(!!kho.conv(id).ghim, !!ghim);
  M.toi(S.lan, { message: 'tin sau đó', tu: '41' }); await doi(() => kho.conv(id).last === 'tin sau đó'); d.unread = 4; await nick.t1.napDS(); assert.equal(kho.conv(id).unread, 1, 'chỉ tin mới tới là chưa đọc'); const r = (await X.goi('dochet', { acc: 't1' })).j; assert.ok(r.cu.some(c => c[0] === id)); await nick.t1.napDS(); assert.equal(kho.conv(id).unread, 0); assert.equal(JSON.stringify(M.xem), xem);
  await X.goi('dochet', { lai: r.cu }); assert.equal(kho.conv(id).unread, 1); await X.goi('set', { gui: true }); await X.goi('conv', { id, doc: true }); await doi(() => M.xem?.[1] === cuoi()); d.unread = 0; await nick.t1.napDS(); assert.equal(kho.get(`docr:${id}`), null);
});

test('lấy bù tin đã lỡ: báo tới cuộc nào thì giờ tin cuối của cuộc đó đã đúng rồi, điện thoại hỏi bù ngay lúc đó cũng thấy', async () => {
  const { kho, nick } = X.A, L = [], g = d => L.push([d.conv, kho.conv(d.conv).last_ts > d.tu, kho.conv(d.conv).unread > 0]); await new Promise(r => setTimeout(r, 1100)); for (const z of [S.lan, S.nhom]) { M.bo(z, { message: 'gửi lúc mất kết nối', tu: '41' }); M.dlg.get(z).unread++; }
  kho.on('bu', g); await nick.t1.napDS(); kho.off('bu', g); assert.deepEqual(L.sort(), [['t1:0:41', true, true], ['t1:1:-100555', true, true]]); for (const [id] of L) await X.goi('conv', { id, doc: true });
});
test('chuyển tiếp kèm lời nhắn: tệp tới trước, lời nhắn tới sau, đủ từng nơi', async () => {
  const { kho } = X.A, k = kho.q('SELECT max(id) n FROM gui').get().n, r = kho.q("SELECT r FROM msg WHERE conv='t1:0:41' AND kind='file' AND self=0").get().r, d = kho.convs({ acc: 't1' }).find(c => c.name === 'Nhà mình').id; assert.deepEqual((await X.goi('chuyen', { r: [r], toi: ['t1:0:41', d], chu: 'Xem giúp nhé' })).j, { ok: true, n: 4 });
  await doi(() => kho.q("SELECT count(*) n FROM gui WHERE id>? AND st='xong'").get(k).n === 4); for (const z of [S.lan, S.nho]) { const [a, b] = M.tin.get(z).slice(-2); assert.ok(a.media); assert.equal(b.message, 'Xem giúp nhé'); assert.ok(!b.media); }
});
test('tạo kho trên Telegram: tệp đọc được, có tên và lời ghi; không lọt khoá, mật khẩu hay phiên nào', async () => {
  const c = X.A.kho; for (const [i, kind, x] of [[1, 'file', { name: 'Hợp đồng mật.pdf' }], [2, 'photo', {}]]) { const r = c.add({ id: `z2:${i}`, conv: c.setConv({ acc: 'z2', zid: '9', type: 0, name: 'Khách' }), ts: Date.now() - i * 1000, uid: '9', who: 'Khách', kind, text: kind === 'file' ? 'Hợp đồng mật' : '', x }); const p = X.A.tep.duong(r, Date.now(), i === 1 ? 'a.pdf' : 'a.png'); fs.writeFileSync(p, i === 1 ? TEP : PNG); X.A.tep.ghi(r, 0, { path: p, name: x.name, mime: i === 1 ? 'application/pdf' : 'image/png', size: i === 1 ? TEP.length : PNG.length, st: 'ok' }); S[`z${i}`] = r; } c.tinhLai('z2');
  await doi(async () => (await X.goi('state')).j.luu.timXong); const t = await X.goi('luu/tao', {}); assert.equal(t.st, 200); assert.equal(t.j.ma, undefined); await doi(async () => { const l = (await X.goi('state')).j.luu; return l.st === 'ok' && l.anh && !l.hang && !l.con; });
  const z = c.get('luu.kenh'), zt = c.get('luu.tep'), l = M.tin.get(z), f = M.tin.get(zt); assert.equal(M.ai.get(z).title, 'Một mối, kho dữ liệu'); assert.equal(M.ai.get(zt).title, 'Một mối, ảnh và tệp'); assert.deepEqual(l.slice(1).map(m => m.message.split(/[ \n]/).slice(0, 2).join(' ')), ['mm2 kho', 'mm2 db']); assert.equal(M.ghim, l[1].id);
  const hd = f.find(m => /Hợp đồng mật/.test(m.media?.document.attributes[0].fileName)), gio = vnGio(c.q('SELECT ts FROM msg WHERE r=?').get(S.z1).ts); assert.equal(hd.message, `Zalo 2 · Khách\nKhách, ${gio}`); assert.equal(hd.media.document.attributes[0].fileName, 'Hợp đồng mật.pdf'); assert.ok(TEP.equals(M.tepB.get(`${zt}/${hd.id}`))); assert.match(f.find(m => m.message.startsWith('Zalo 2') && m !== hd).media.document.attributes[0].fileName, /^anh-\d{4}-\d\d-\d\d-\d{6}\.png$/);
  const db = zlib.gunzipSync(M.tepB.get(`${z}/${l[2].id}`)), tam1 = path.join(thuMuc(), 'x.db'); assert.ok(db.includes(Buffer.from('SQLite format')) && db.includes(Buffer.from('Hợp đồng mật'))); for (const s of ['phien-', MK, c.get('mk'), 'luu.', 'lop2']) assert.equal(db.includes(Buffer.from(typeof s === 'string' ? s : JSON.stringify(s))), false, s); fs.writeFileSync(tam1, db); const q = new DatabaseSync(tam1, { readOnly: true }); for (const b of ['phien', 'day', 'kin']) assert.equal(q.prepare(`SELECT count(*) n FROM ${b}`).get().n, 0, b); assert.equal(q.prepare("SELECT count(*) n FROM acc WHERE cfg<>''").get().n, 0); q.close();
  assert.equal(c.q('SELECT count(*) n FROM luu').get().n, 6); assert.equal(c.q('SELECT count(*) n FROM luu WHERE chac>0').get().n, 6); // tệp trong chat Telegram đã tải về và hai bản chuyển tiếp cũng được cất, và gói nào gửi xong cũng đã tải ngược về so assert.equal(c.q("SELECT count(*) n FROM conv WHERE zid=?").get(z).n, 0); assert.equal((await X.goi('luu/tao', {})).st, 409);
  assert.equal((await X.goi('luu/tao', { moi: true, mk: 'sai mật khẩu' })).st, 400); assert.equal(c.q('SELECT count(*) n FROM conv WHERE zid IN (?,?)').get(z, zt).n, 0);
});

test('ghi tiếp thay đổi; đổi mật khẩu thì kho vẫn mở được; mất bản trên máy chủ thì lấy từ Telegram', async () => {
  const { A } = X, z = A.kho.get('luu.kenh'); A.kho.add({ id: 'z2:3', conv: 'z2:0:9', ts: Date.now(), uid: '9', who: 'Khách', kind: 'text', text: 'Tin sau bản chụp' }, true); await X.goi('nv', { chu: 'Gọi khách', at: Date.now() + N }); await X.goi('luu/ngay', {}); assert.match(M.tin.get(z).at(-1).message, /^mm2 nk \w+ 2\n/); const n = M.tin.get(z).length; await X.goi('luu/ngay', {}); await X.goi('luu/ngay', {}); assert.equal(M.tin.get(z).length, n + (M.tin.get(z).length - n)); assert.ok(M.tin.get(z).length <= n + 1);
  const cu = M.ghim; assert.equal((await X.goi('matkhau', { cu: MK, moi: 'mat-khau-moi' })).st, 200); assert.equal(M.ghim, cu); await X.goi('matkhau', { cu: 'mat-khau-moi', moi: MK });
  const p = A.kho.q('SELECT path FROM tep WHERE r=?').get(S.z1).path; fs.rmSync(p); const f = await X.lay(`/f/${S.z1}`); assert.ok(TEP.equals(Buffer.from(await f.arrayBuffer())));
  const con = () => A.kho.q("SELECT count(*) n FROM tep t JOIN msg m ON m.r=t.r WHERE t.path IS NOT NULL AND m.conv NOT LIKE 'z1%'").get().n, duong = A.kho.q("SELECT t.path FROM tep t JOIN msg m ON m.r=t.r WHERE t.path IS NOT NULL AND m.conv NOT LIKE 'z1%'").all().map(t => t.path);
  assert.equal(await A.luu.don(), 0); A.luu.giu = 0; await A.luu.don(); assert.ok(A.kho.q('SELECT path FROM tep WHERE r=?').get(S.z1).path); assert.equal(A.kho.q('SELECT path FROM tep WHERE r=?').get(S.z2).path, null); /* ảnh xoá được ngay, tệp thì đợi bóc chữ xong */ await A.tep.bocNen({ nghi: 0 }); await doi(async () => { await A.luu.don(); return con() === 0; }); /* đường tệp chạy nền cũng dọn, nên không đếm từng lượt */ assert.ok(duong.every(p => !fs.existsSync(p))); A.luu.giu = 72e5;
  const goi = M.goi.length; for (const k of ['t', 'v']) assert.equal((await X.lay(`/${k}/${S.z2}`)).headers.get('content-type'), 'image/jpeg'); assert.equal(M.goi.length, goi); assert.equal(con(), 0); assert.ok(PNG.equals(Buffer.from(await (await X.lay(`/f/${S.z2}`)).arrayBuffer())));
  const g = M.tepB.get(`${A.kho.get('luu.tep')}/${A.kho.q('SELECT tg FROM luu WHERE r=?').get(S.z1).tg}`); A.kho.q('UPDATE tep SET path=NULL WHERE r=?').run(S.z1); g[600_000] ^= 1; const h = await X.lay(`/f/${S.z1}`); assert.equal(h.status, 503); assert.match((await h.json()).loi, /không khớp bản gốc/); assert.equal(A.kho.q('SELECT st FROM tep WHERE r=?').get(S.z1).st, 'ok'); g[600_000] ^= 1; assert.equal((await X.lay(`/f/${S.z1}`)).status, 200);
});

test('Telegram đứt thì giữ trên đĩa, nối lại thì gửi bù', async () => {
  const { A } = X, z = A.kho.get('luu.kenh'), n = M.tin.get(z).length; M.cham = true; A.kho.add({ id: 'z2:4', conv: 'z2:0:9', ts: Date.now(), uid: '9', who: 'Khách', kind: 'text', text: 'Tin lúc đứt mạng' }, true); await X.goi('luu/ngay', {}); const t = (await X.goi('state')).j.luu; assert.match(t.loi, /bắt đợi/); assert.ok(t.hang >= 1); assert.ok(t.doi > Date.now() + 2e5); assert.equal(M.tin.get(z).length, n); M.cham = false; await X.goi('luu/ngay', {}); assert.equal((await X.goi('state')).j.luu.hang, 0); assert.ok(M.tin.get(z).length > n);
});

test('máy chủ mới: đăng nhập Telegram, mở khoá, có lại đủ tin, việc, ảnh và tệp', async () => {
  const b2 = thuMuc(), Y = await may(thuMuc(), b2, M); try {
    S.moi = M.them(nguoi('45', 'Người Mới')); M.bo(S.moi, { message: 'Tin tới sau lần lưu cuối', tu: '45' });
    await Y.goi('vao', { mk: 'may-chu-moi' }); await Y.goi('tele/vao', {}); await doi(async () => (await Y.tt('t1')).st === 'qr'); M.quet(); await doi(async () => (await Y.tt('t1')).st === 'mk'); await Y.goi('tele/ma', { acc: 't1', v: 'hai lớp' }); const l = await doi(async () => { const l = (await Y.goi('state')).j.luu; return l.st === 'cokho' && l; }); assert.deepEqual([l.cu.co, l.cu.mo], [true, true]); assert.equal((await Y.goi('luu/tao', {})).st, 409);
    await Y.A.nick.t1.dangNap; assert.match((await Y.goi('luu/dung', { mk: 'sai' })).j.loi, /Mật khẩu không đúng/); const d = await Y.goi('luu/dung', { mk: 'may-chu-moi' }); assert.equal(d.st, 200, JSON.stringify(d.j)); const a = X.A.kho, y = Y.A.kho;
    for (const [t, c, w = '1'] of [['msg', 'r,id,conv,text,kind,x', "conv<>'t1:0:45'"], ['conv', 'id,name,last', "zid<>'45'"], ['nv', 'chu,at'], ['ten', 'acc,uid,name', "uid<>'45'"], ['luu', 'r,i,k,tg,sha,ro']]) assert.deepEqual(y.q(`SELECT ${c} FROM ${t} WHERE ${w} ORDER BY 1,2`).all(), a.q(`SELECT ${c} FROM ${t} WHERE ${w} ORDER BY 1,2`).all(), t);
    assert.equal(y.timTin({ q: 'luc dut mang' }).length, 1); await doi(() => y.timTin({ q: 'lan luu cuoi' }).length === 1); const f = await Y.lay(`/f/${S.z1}`); assert.ok(TEP.equals(Buffer.from(await f.arrayBuffer()))); assert.equal((await Y.lay(`/f/${S.r2}`)).status, 200); const s = (await Y.goi('state')).j; assert.equal(s.accs.find(x => x.id === 't1').src, 'qr'); assert.equal(s.accs.find(x => x.id === 'z2').src, ''); assert.equal((await Y.goi('vao')).j.vao, true); assert.equal(y.get('lop2'), null);
    await doi(async () => { const l = (await Y.goi('state')).j.luu; return l.st === 'ok' && l.anh && !l.hang; }); assert.notEqual(y.get('luu.ai'), a.get('luu.ai')); assert.equal(y.get('luu.tep'), a.get('luu.tep')); await Y.goi('ngat', { acc: 't1' }); const q = (await Y.goi('state')).j; assert.equal(q.luu.st, 'dut'); assert.equal(q.accs.find(x => x.id === 't1').src, ''); assert.equal((await Y.goi('conv?id=t1:0:41')).j.tin.length > 2, true);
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
test('chuyển tiếp ghi âm Zalo và tệp có lời ghi sang Telegram: vẫn là tin thoại, lời ghi không mất', async () => {
  const { kho, tep } = X.A, p = path.join(thuMuc(), 'g.aac'); execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'sine=f=440:d=3', '-c:a', 'aac', p]); const r = kho.add({ id: 'z2:901', conv: kho.setConv({ acc: 'z2', zid: '9', type: 0, name: 'Khách' }), ts: Date.now(), uid: '9', who: 'Khách', kind: 'voice', text: '', x: { href: 'https://voice-aac-dl.zdn.vn/1/g.aac', dur: 3200 } }); tep.nhanSan(r, { name: 'voice.aac', path: p, size: fs.statSync(p).size });
  const k = kho.q('SELECT max(id) n FROM gui').get().n, f = kho.add({ id: 't1:41:88001', conv: 't1:0:41', ts: Date.now(), uid: '41', who: 'Lan', kind: 'file', text: 'Bản đã ký', x: { name: 'ky.pdf' } }), q = path.join(thuMuc(), 'ky.pdf'); fs.writeFileSync(q, TEP); tep.nhanSan(f, { name: 'ky.pdf', path: q, size: TEP.length });
  assert.deepEqual((await X.goi('chuyen', { r: [r, f], toi: ['t1:0:41'] })).j, { ok: true, n: 2 }); await doi(() => kho.q("SELECT count(*) n FROM gui WHERE id>? AND st='xong'").get(k).n === 2); const [a, b] = M.tin.get(S.lan).slice(-2), am = a.media.document.attributes.find(x => x.className === 'DocumentAttributeAudio');
  assert.equal(am.voice, true); assert.equal(am.duration, 3); assert.equal(b.message, 'Bản đã ký'); assert.ok(b.media); assert.equal(kho.q("SELECT kind FROM msg WHERE id=?").get(X.A.nick.t1.ma('41', a.id)).kind, 'voice');
});

test('bấm “nối sau” ở màn hình đầu thì máy chủ nhớ cho mọi máy, mở lại app vẫn còn, nối kho sau vẫn được', async () => {
  const M1 = new MayTg(), d = thuMuc(); let Y = await may(d, '', M1); try {
    await Y.goi('vao', { mk: MK }); const s = async () => (await Y.goi('state')).j; assert.equal((await s()).bat, true); assert.equal((await s()).teleSau, false); assert.equal((await Y.goi('set', { teleSau: 'x' })).j.teleSau, false); assert.equal((await Y.goi('set', { teleSau: true })).j.teleSau, true);
    await Y.A.tat(); Y = await may(d, '', M1); await Y.goi('vao', { mk: MK }); assert.equal((await s()).teleSau, true); assert.equal((await s()).luu.st, 'chua');
    await Y.goi('tele/vao', {}); await doi(() => M1.quet); M1.quet(); await doi(async () => (await s()).luu.timXong); assert.equal((await Y.goi('luu/tao', {})).st, 200); assert.equal((await s()).luu.st, 'ok');
  } finally { await Y.A.tat(); }
});
