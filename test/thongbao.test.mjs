// Dòng thông báo của hệ thống (ai ghim tin, ai vào nhóm, kết bạn, bình chọn) khác với lời của một người, và bấm tin ghim thì tới đúng tin gốc.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Api } from 'teleproto';
import { dung } from '../server.mjs';
import { docTin, laBao } from '../lib/norm.mjs';
import { TheZalo, baoCu } from '../lib/the-zalo.mjs';
import { PNG } from './gia.mjs';
import { vaoGia, zaloGia } from './gia-zalo.mjs';
import { MayTg, nguoi } from './gia-tg.mjs';

const ngu = ms => new Promise(r => setTimeout(r, ms)), doi = async (f, ms = 8000) => { const t = Date.now(); for (;;) { const r = await f(); if (r) return r; if (Date.now() - t > ms) throw new Error('đợi quá lâu: ' + f); await ngu(20); } };
const AN = 'z2:0:40001', NHOM = 'z2:1:88001'; let A, U, ck, data, z, M, so = 0, lay = [];
const goi = async (k, b) => { const r = await fetch(`${U}/api/${k}`, { method: b === undefined ? 'GET' : 'POST', headers: { cookie: ck || '', ...(b === undefined ? {} : { 'content-type': 'application/json', 'x-mm': '1' }) }, body: b === undefined ? undefined : JSON.stringify(b) }); return { st: r.status, j: await r.json().catch(() => null), r }; };
const dong = r => { const m = A.kho.q('SELECT uid,who,self,kind,text,x FROM msg WHERE r=?').get(r); return { ...m, x: JSON.parse(m.x) }; }, theo = id => doi(() => A.kho.q('SELECT r FROM msg WHERE id=?').get(`z2:${id}`)?.r);
/** Thông báo đúng dạng Zalo gửi: câu có chỗ trống, tên nằm ở highLightsV2 */
const bao = (vi, ...ng) => ({ title: ng.reduce((s, [, t], i) => s.replace(`%${i + 1}$s`, t), vi), action: 'msginfo.actionlist', params: JSON.stringify({ msg: { vi }, highLightsV2: ng.map(([uid, dpn]) => ({ uid, dpn, type: 0 })) }) });
/** Bỏ một tin vào kho theo cách bản cũ đã cất: có người gửi, có tính chưa đọc */
const cu = (conv, o, goc) => { const r = A.kho.add({ id: `z2:c9${++so}`, conv, ts: Date.now() - 1e6 + so * 1000, uid: '40001', who: 'An Vật Tư', text: '', x: {}, ...o, kind: 'text' }, true); if (o.kind) A.kho.q('UPDATE msg SET kind=?,x=? WHERE r=?').run(o.kind, JSON.stringify(o.x || {}), r); if (goc) A.kho.q('INSERT INTO goc(r,cli,type,c) VALUES(?,?,?,?)').run(r, String(so), goc[0], JSON.stringify(goc[1])); return r; };

before(async () => {
  data = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-tb-')); M = new MayTg(); M.them(nguoi('611', 'Hùng Thi Công')); M.them(nguoi('612', 'Lan Kế Toán'));
  z = await zaloGia({ nguoi: { 40001: 'An Vật Tư', 40002: 'Bình Kho' }, nhom: { 88001: { ten: 'Nhóm Kho', truong: '40002', tv: ['40001', '40002', '70000'], cai: {} } } });
  A = await dung({ data, bot: '', port: 0, tele: null, claude: { co: false }, log: () => {}, hoan: 0, nhip: 40, nen: false, tep: { fetchFn: async u => { lay.push(String(u)); return /mat/.test(u) ? new Response('', { status: 404 }) : new Response(PNG, { headers: { 'content-type': 'image/png' } }); } }, zalo: vaoGia(z), tg: { tao: M.tao, nghi: 0, env: { TG_API_ID: '1', TG_API_HASH: 'x'.repeat(32), TG_BOT_ID: '99' } } }); U = `http://127.0.0.1:${A.port}`;
  ck = (await goi('vao', { mk: 'mat-khau-thu' })).r.headers.get('set-cookie').split(';')[0]; await goi('zalo/qr', { acc: 'z2', hieu: true }); await doi(() => A.nick.z2.tt.st === 'ok' && A.kho.conv(NHOM) && A.kho.conv(AN)); await goi('set', { gui: true });
});
after(async () => { await A.tat(); fs.rmSync(data, { recursive: true, force: true }); });

test('tin Zalo không có chữ nào nhìn thấy được: cất như tin không kèm nội dung, danh sách và thông báo cũng ghi vậy; ảnh không chú thích, tin chỉ có hình thì vẫn thế', async () => {
  for (const s of ['', '  \n ', '\u200b', '\uFFFC ', '\u2060\uFEFF', '\u3164', '\u2800']) for (const k of ['webchat', '', 'chat.la']) assert.deepEqual(docTin(s, k), { kind: 'other', text: '', x: k ? { type: k } : {} }, JSON.stringify([s, k])); assert.equal(docTin({ title: '\uFFFC' }, 'webchat').kind, 'other');
  for (const s of ['👍', '❤️', '👨‍👩‍👧', '🇻🇳', '.', '\u200bchào', '/-heart', '0']) assert.deepEqual(docTin(s, 'webchat'), { kind: 'text', text: s, x: {} }); assert.equal(docTin('', 'chat.sticker').kind, 'sticker'); assert.deepEqual([docTin({ href: 'https://photo-stal-1.zdn.vn/a.jpg', title: '' }, 'chat.photo').kind, docTin({ href: 'https://a.vn/x', title: '\u200b' }, 'share.file').kind], ['photo', 'file']);
  const nghe = new AbortController(), luong = await fetch(`${U}/api/nghe`, { headers: { cookie: ck }, signal: nghe.signal }); let s = ''; (async () => { try { for await (const c of luong.body) s += Buffer.from(c); } catch { /* đã đóng */ } })();
  const n0 = A.kho.conv(AN)?.unread || 0, id = z.tin('40001', '\u200b'), r = await theo(id); assert.deepEqual([dong(r).kind, dong(r).text], ['other', '']); assert.equal(A.kho.conv(AN).last, '[Tin dạng khác]'); assert.equal(A.kho.conv(AN).unread, n0 + 1, 'vẫn là tin của người ta, vẫn tính chưa đọc'); await doi(() => /"moi":\[[^\]]*Tin dạng khác/.test(s)); nghe.abort();
  await z.tin('40001', 'chào'); await doi(() => A.kho.conv(AN).last === 'chào'); await goi('conv', { id: AN, doc: true });
});

test('Đọc thông báo Zalo: ghi đúng tên đã đặt, việc của mình thì ghi Bạn, thẻ và tin thường không bị nhầm', () => {
  const g = { minh: false, ai: 'Chú Bảy', tenMinh: 'Sếp', ten: (u, d) => ({ 7: 'Bạn', 8: 'Chú Bảy' }[u] || d) };
  assert.deepEqual(docTin(bao('%1$s đã ghim tin nhắn %2$s', ['8', 'Đỗ Bảy'], ['0', 'giao hàng']), 'webchat', g), { kind: 'other', text: 'Chú Bảy đã ghim tin nhắn giao hàng', x: { ht: 1 } });
  assert.equal(docTin(bao('%1$s đã thêm %2$s vào nhóm', ['8', 'Đỗ Bảy'], ['7', 'Sếp']), '', g).text, 'Chú Bảy đã thêm bạn vào nhóm'); assert.equal(docTin(bao('%1$s bỏ ghim 1 tin nhắn', ['7', 'Sếp']), 'webchat', g).text, 'Bạn bỏ ghim 1 tin nhắn');
  assert.ok(laBao(docTin({ title: '⏰ Họp', description: '9h' }, 'chat.ecard'))); assert.ok(!laBao(docTin({ title: 'Chú Bảy đã ghim tin' }, 'webchat'))); assert.equal(docTin('Chú Bảy đã ghim tin nhắn', 'webchat').kind, 'text');
});
test('Có thông báo mới: không có người gửi, không tính chưa đọc, không báo tin mới, không coi là mình đã trả lời', async () => {
  const hoi = await theo(z.tin('40001', 'Anh duyệt giúp em báo giá nhé?')), truoc = A.kho.conv(AN), tin = []; A.kho.on('tin', e => tin.push(e)); assert.equal(truoc.unread, 1);
  const r = await theo(z.tin('40001', bao('%1$s đã ghim tin nhắn %2$s', ['40001', 'An'], ['0', 'báo giá']))); assert.deepEqual(dong(r), { uid: '', who: '', self: 0, kind: 'other', text: 'An Vật Tư đã ghim tin nhắn báo giá', x: { ht: 1 } });
  const minh = await theo(z.tin('70000', bao('%1$s bỏ ghim 1 tin nhắn', ['70000', 'Sếp']), { rieng: '40001' })); assert.equal(dong(minh).text, 'Bạn bỏ ghim 1 tin nhắn'); assert.equal(dong(minh).self, 0);
  const c = A.kho.conv(AN); assert.equal(c.unread, 1); assert.equal(c.last_who, ''); assert.equal(c.last, 'Bạn bỏ ghim 1 tin nhắn'); assert.deepEqual(tin.map(e => !!e.ht), [true, true]);
  assert.ok((await goi(`conv?id=${AN}`)).j.tin.some(m => m.r === hoi)); await goi('conv', { id: AN, doc: true });
});
test('Nhóm: có người vào nhóm thì không tăng chưa đọc, có tin thật thì vẫn tăng', async () => {
  const c = A.kho.conv(NHOM).unread; await theo(z.tin('40002', bao('%1$s đã thêm %2$s vào nhóm', ['40002', 'Bình'], ['40001', 'An']), { nhom: '88001' })); assert.equal(A.kho.conv(NHOM).unread, c); assert.equal(A.kho.conv(NHOM).last, 'Bình Kho đã thêm An Vật Tư vào nhóm');
  await theo(z.tin('40002', 'Chào mọi người', { nhom: '88001' })); assert.equal(A.kho.conv(NHOM).unread, c + 1);
});
test('Đoán thông báo cũ chỉ còn chữ: đúng hẳn mẫu câu của Zalo mới nhận', () => {
  assert.deepEqual(baoCu('An Vật Tư đã ghim tin nhắn mai giao', ['An Vật Tư']), { ten: 'An Vật Tư', con: 'đã ghim tin nhắn mai giao' }); assert.ok(baoCu('An Vật Tư bỏ ghim 1 tin nhắn hình ảnh.', ['An Vật Tư'])); assert.ok(baoCu('Bạn vừa kết bạn với Hoa', [])); assert.ok(baoCu('An Vật Tư đã bỏ ghim tin nhắn abc', ['An', 'An Vật Tư']));
  for (const [s, t] of [['Anh đã ghim tin nhắn cho em chưa', 'Anh'], ['Bạn đọc trên ghim nha', 'Bạn'], ['Tin nhắn ghim đó', 'Tin'], ['Bình Kho đã ghim tin nhắn mai giao', 'An Vật Tư'], ['An Vật Tư ghim giùm anh', 'An Vật Tư'], ['An Vật Tư đã gửi tin nhắn', 'An Vật Tư'], ['Bạn vừa kết bạn với Hoa\nđúng không', 'Hoa']]) assert.equal(baoCu(s, [t]), null, s);
});
test('Sửa các dòng cũ: thông báo từng nằm như lời người khác được tách ra, tin thật giữ nguyên, chỉ chạy một lần', async () => {
  const goc = bao('%1$s đã ghim tin nhắn %2$s', ['40001', 'An'], ['0', 'kho mở']), a = cu(AN, { text: goc.title }, ['webchat', goc]), b = cu(AN, { text: 'An Vật Tư đã ghim tin nhắn kho mở cửa' }), c = cu(AN, { text: 'Sáng mai anh ghim tin nhắn đó giúp em' }), d = cu(AN, { kind: 'other', text: 'An đã rời nhóm', x: { ht: 1 } }, ['webchat', bao('%1$s đã rời nhóm', ['40001', 'An'])]), e = cu(AN, { text: 'chữ thường' }, ['webchat', 'chữ thường']), g = cu(AN, { text: 'Bạn vừa kết bạn với An' });
  assert.equal(dong(a).who, 'An Vật Tư'); A.kho.q('UPDATE conv SET unread=6 WHERE id=?').run(AN); const theZ = new TheZalo({ kho: A.kho, log() {} }); assert.equal(await theZ.vaBao(2, 0), 4);
  for (const [r, t] of [[a, 'An Vật Tư đã ghim tin nhắn kho mở'], [b, 'An Vật Tư đã ghim tin nhắn kho mở cửa'], [d, 'An Vật Tư đã rời nhóm'], [g, 'Bạn vừa kết bạn với An']]) assert.deepEqual(dong(r), { uid: '', who: '', self: 0, kind: 'other', text: t, x: { ht: 1 } });
  for (const r of [c, e]) { assert.equal(dong(r).who, 'An Vật Tư'); assert.equal(dong(r).kind, 'text'); }
  assert.deepEqual(A.kho.q("SELECT rowid r FROM tim WHERE tim MATCH 'who:vat AND norm:ghim'").all().map(x => x.r), [c]); assert.ok(A.kho.q("SELECT rowid r FROM tim WHERE tim MATCH 'norm:\"kho mo cua\"'").get()); assert.equal(await theZ.vaBao(), 0);
});
test('Telegram: người vào nhóm, đổi tên, ghim tin là thông báo, tin mới tới vẫn đọc đúng người', async () => {
  await goi('tele/vao', {}); const tt = async () => (await goi('state')).j.accs.find(x => x.id === 't1')?.tt?.st; await doi(async () => (await tt()) === 'qr'); M.quet(); await doi(async () => (await tt()) === 'ok'); await A.nick.t1.dangNap;
  const t = M.toi('611', { message: 'Mai đổ bê tông lúc 7h', tu: '611' }); await doi(() => A.kho.conv('t1:0:611')?.unread === 1);
  const sv = a => { const m = new Api.MessageService({ id: ++M.so, peerId: new Api.PeerUser({ userId: BigInt(611) }), fromId: new Api.PeerUser({ userId: BigInt(611) }), date: Math.floor(Date.now() / 1000), action: a.a, ...(a.o || {}) }); M.day('raw', { className: 'UpdateNewMessage', message: m }); return m; };
  sv({ a: new Api.MessageActionPinMessage(), o: { replyTo: new Api.MessageReplyHeader({ replyToMsgId: t.id }) } }); const r = await doi(() => A.kho.q("SELECT r FROM msg WHERE conv='t1:0:611' AND kind='other'").get()?.r); assert.deepEqual(dong(r), { uid: '', who: '', self: 0, kind: 'other', text: 'Hùng Thi Công đã ghim tin nhắn: Mai đổ bê tông lúc 7h', x: { ht: 1 } }); assert.equal(A.kho.conv('t1:0:611').unread, 1);
});
test('Tin ghim: ảnh gửi từ điện thoại chỉ có mã phụ vẫn nhận ra, không có trong app thì xem được ảnh của mục ghim', async () => {
  const cli = String(Date.now() - 5e6), r = A.kho.add({ id: `z2:c${cli}`, conv: AN, ts: Number(cli) + 900, uid: '70000', who: 'Sếp', self: 1, kind: 'photo', text: '', x: {} }), r2 = A.kho.add({ id: 'z2:55001', conv: AN, ts: Number(cli) + 9e5, uid: '40001', who: 'An', kind: 'photo', text: '', x: {} }); A.kho.q('INSERT INTO goc(r,cli,type,c) VALUES(?,?,?,?)').run(r2, String(Number(cli) + 899000), 'chat.photo', '{}');
  const muc = (id, p) => ({ id, type: 2, creatorId: '70000', params: JSON.stringify(p) }), xa = String(Date.now() - 9e8);
  z.S.ghimRieng['40001'] = [muc('1', { client_msg_id: cli, global_msg_id: '999001', senderUid: '0', senderName: 'Sếp', title: '', thumb: 'https://f1.zdn.vn/a.jpg', msg_type: 32 }), muc('2', { client_msg_id: String(Number(cli) + 899000), global_msg_id: '999002', senderUid: '40001', title: '', msg_type: 32 }), muc('3', { client_msg_id: xa, global_msg_id: '999003', senderUid: '40001', title: '', thumb: 'https://f1.zdn.vn/b.jpg', msg_type: 32 }), muc('4', { client_msg_id: xa, global_msg_id: '999004', senderUid: '40001', title: 'x', thumb: 'http://127.0.0.1/noi-bo.jpg', msg_type: 32 })];
  A.nick.z2.nhoGhim?.clear(); const l = (await goi(`ghimtin?id=${AN}`)).j.ds; assert.deepEqual(l.map(x => [x.r, x.ai, x.k, x.hinh]), [[r, 'Bạn', 'photo', undefined], [r2, 'An Vật Tư', 'photo', undefined], [undefined, 'An Vật Tư', 'photo', 1], [undefined, 'An Vật Tư', 'photo', undefined]]); assert.equal(l[0].chu, 'Ảnh'); assert.equal(l[2].ts, Number(xa)); assert.ok(!JSON.stringify(l).includes('zdn.vn'));
  const anh = async (id, conv = AN, c = ck) => fetch(`${U}/t/g${id}?id=${conv}`, { headers: { cookie: c } }), h = await anh(3); assert.equal(h.status, 200); assert.equal(h.headers.get('content-type'), 'image/png'); assert.ok(lay.includes('https://f1.zdn.vn/b.jpg')); assert.equal((await anh(4)).status, 404); assert.equal((await anh(3, NHOM)).status, 404); assert.equal((await anh(3, AN, '')).status, 401); assert.ok(!lay.some(u => u.includes('127.0.0.1')));
});
