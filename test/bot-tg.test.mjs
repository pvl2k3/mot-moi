// Bấm @tên và link t.me trong Telegram, chat với bot: Bắt đầu, nút dưới tin, bàn phím, lệnh, vào nhóm.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Api } from 'teleproto';
import { dung } from '../server.mjs';
import { docTg } from '../lib/tg.mjs';
import { docEnv } from '../lib/tele.mjs';
import { docTme } from '../public/lientg.js';
import { claudeGia, PNG } from './gia.mjs';
import { B, MayTg, P, nguoi, nhomLon } from './gia-tg.mjs';

const A = Api, doi = async (f, ms = 8000) => { const h = Date.now() + ms; for (;;) { const v = await f(); if (v) return v; if (Date.now() > h) assert.fail(`đợi quá lâu: ${f}`); await new Promise(r => setTimeout(r, 15)); } };
const M = new MayTg(), S = {}, tam = []; let X;
const cb = (text, data, o = {}) => new A.KeyboardButtonCallback({ text, data: Buffer.from(data), ...o }), hang = (...b) => new A.KeyboardButtonRow({ buttons: b }), nut = (...h) => new A.ReplyInlineMarkup({ rows: h });
const anhSo = (id, w) => new A.MessageMediaPhoto({ photo: new A.Photo({ id: B(id), accessHash: B(1), fileReference: Buffer.alloc(1), date: 1, sizes: [new A.PhotoSize({ type: 'x', w, h: 100, size: 100 })], dcId: 1 }) });
const may = async (data, them = {}) => {
  const A = await dung({ data, port: 0, claude: claudeGia, log: s => S.nk.push(String(s)), nen: false, hoan: 5, nhip: 60, nhipLuu: 3e6, luu: { nhipNk: 0, nghiGoi: 0 }, tg: { tao: M.tao, nghi: 0, env: { TG_API_ID: '1', TG_API_HASH: 'x'.repeat(32), TG_BOT_ID: '99' } }, tep: { fetchFn: async () => new Response('', { status: 404 }) }, ...them }); await A.xong; const U = `http://127.0.0.1:${A.port}`; let ck = '';
  const goi = async (k, b) => { const q = await fetch(`${U}/api/${k}`, { method: b === undefined ? 'GET' : 'POST', headers: { cookie: ck, 'content-type': 'application/json', 'x-mm': '1' }, body: b === undefined ? undefined : JSON.stringify(b) }); if (k === 'vao' && q.headers.get('set-cookie')) ck = q.headers.get('set-cookie').split(';')[0]; return { st: q.status, j: await q.json().catch(() => null) }; };
  return { A, U, goi, tt: async id => (await goi('state')).j.accs.find(a => a.id === id)?.tt };
};
const tin = async id => (await X.goi(`conv?id=${id}`)).j, r = (z, m) => X.A.kho.q('SELECT r FROM msg WHERE id=?').get(z.startsWith('-100') ? `t1:${z}_${m.id}` : `t1:${m.id}`)?.r;

before(async () => {
  S.nk = []; const d = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-bt-')); tam.push(d);
  S.cho = M.them(nhomLon('555', 'Chợ hàng', { username: 'cho_hang' })); S.cau = M.them(nguoi('99', 'Bot cầu', { bot: true })); S.cha = M.them(nguoi('93372553', 'BotFather', { bot: true, username: 'BotFather' })); M.bo(S.cha, { message: 'mã khoá của bot' }); M.bo(S.cau, { message: 'không vào app' });
  S.cu = M.them(nguoi('600', 'Bot cũ', { bot: true, username: 'bot_cu_bot' })); M.gt.set(S.cu, { mota: 'Bot xem giá', lenh: [['gia', 'Xem giá'], ['help', 'Trợ giúp']], app: 'Cửa hàng' }); S.menu = M.bo(S.cu, { message: 'Chọn hàng:', tu: '600', media: anhSo(11, 200), replyMarkup: nut(hang(cb('Xem giá', 'gia:1', { style: new A.KeyboardButtonStyle({ bgSuccess: true }) }), new A.KeyboardButtonUrl({ text: 'Trang chủ', url: 'https://hang.vn/a' })), hang(new A.KeyboardButtonCopy({ text: 'Chép mã', copyText: 'MA-1' }), new A.KeyboardButtonWebView({ text: 'Mở cửa hàng', url: 'https://app.vn' }), cb('Đổi chủ', 'x', { requiresPassword: true }))) }, PNG);
  S.moi = M.biet(nguoi('601', 'Bot mua hàng', { bot: true, username: 'Mua_hang_bot' })); M.gt.set(S.moi, { mota: 'Chào bạn, bấm Bắt đầu để mua hàng.', lenh: [['start', 'Mở đầu']] }); S.ng = M.biet(nguoi('602', 'Shop Việt', { username: 'shop_viet', usernames: [] }));
  S.kenh = M.biet(nhomLon('777', 'Kênh tin', { megagroup: false, broadcast: true, username: 'kenh_tin', left: true })); M.gt.set(S.kenh, { about: 'Tin hằng ngày', n: 1200 }); S.nhom2 = M.biet(nhomLon('778', 'Nhóm mở', { username: 'nhom_mo', left: true })); S.nhom3 = M.biet(nhomLon('779', 'Nhóm duyệt', { username: 'nhom_duyet', left: true, joinRequest: true }));
  const chu = 'Mua ở @Mua_hang_bot hoặc @shop_viet, giá tại đây, gõ /gia'; S.qc = M.bo(S.cho, { message: chu, tu: '602', entities: [new A.MessageEntityMention({ offset: 7, length: 13 }), new A.MessageEntityMention({ offset: 26, length: 10 }), new A.MessageEntityTextUrl({ offset: 42, length: 4, url: 'https://t.me/Mua_hang_bot?start=ref_7' }), new A.MessageEntityBotCommand({ offset: 51, length: 4 })] });
  X = await may(d); await X.goi('vao', { mk: 'mat-khau-thu' }); await X.goi('set', { gui: true, guiCho: 5 }); await X.goi('tele/vao', {}); await doi(async () => (await X.tt('t1')).st === 'qr'); M.quet(); await doi(async () => (await X.tt('t1')).st === 'ok'); await X.A.nick.t1.dangNap;
});
after(async () => { await X.A.tat(); for (const d of tam) fs.rmSync(d, { recursive: true, force: true }); });

test('đọc nút bấm, lệnh, link giấu, chữ chép được, nhắc tên có mã người', () => {
  const t = o => docTg(new A.Message({ id: 1, peerId: P('1'), date: 1, message: '', ...o })), chu = 'Chào Bình, gõ /gia hoặc vào hang.vn, mã ABC';
  assert.deepEqual(t({ message: chu, entities: [new A.MessageEntityMentionName({ offset: 5, length: 4, userId: B(42) }), new A.MessageEntityBotCommand({ offset: 14, length: 4 }), new A.MessageEntityUrl({ offset: 28, length: 7 }), new A.MessageEntityCode({ offset: 40, length: 3 })] }).x, { tag: [[5, 4, '42']], lk: [[14, 4, 'l'], [28, 7, 'a', 'https://hang.vn'], [40, 3, 'c']] });
  assert.equal(t({ message: 'xem https://a.vn', entities: [new A.MessageEntityUrl({ offset: 4, length: 12 })] }).x.lk, undefined); assert.equal(t({ message: 'xấu', entities: [new A.MessageEntityTextUrl({ offset: 0, length: 3, url: 'javascript:alert(1)' })] }).x.lk, undefined);
  const m = t({ message: 'Chọn', replyMarkup: S.menu.replyMarkup, editDate: 5 }).x; assert.equal(m.sua, undefined); assert.deepEqual(m.mk, [[['cb', 'Xem giá', Buffer.from('gia:1').toString('base64'), 's'], ['url', 'Trang chủ', 'https://hang.vn/a']], [['chep', 'Chép mã', 'MA-1'], ['khac', 'Mở cửa hàng'], ['mk', 'Đổi chủ', 'eA==']]]);
  assert.deepEqual(t({ message: 'chú thích đậm', media: MayTg.anh(80, 60), entities: [new A.MessageEntityBold({ offset: 0, length: 3 })] }).x, { w: 80, h: 60, st: [[0, 3, 'b']] });
  const f = path.join(tam[0], 'thu.env'); fs.writeFileSync(f, 'TG_TOKEN=123456:bi-mat-khong-duoc-giu\nTG_GROUP_ID=-1001\n'); assert.deepEqual(docEnv(f), { TG_BOT_ID: '123456', TG_GROUP_ID: '-1001' });
});

test('đọc link t.me: tên, mã bắt đầu, số tin; link mời, dán, trả tiền thì để Telegram mở', () => {
  assert.deepEqual(docTme('https://t.me/Mua_hang_bot?start=ref_7'), { ten: 'Mua_hang_bot', start: 'ref_7' }); assert.deepEqual(docTme('http://telegram.me/kenh_tin/45'), { ten: 'kenh_tin', tin: 45 }); assert.deepEqual(docTme('https://t.me/nhom_mo/3/45'), { ten: 'nhom_mo', tin: 45 }); assert.deepEqual(docTme('https://t.me/c/555/12'), { zid: '-100555', tin: 12 }); assert.deepEqual(docTme('https://t.me/c/555/3/12?thread=3'), { zid: '-100555', tin: 12 });
  assert.deepEqual(docTme('tg://resolve?domain=shop_viet'), { ten: 'shop_viet' }); assert.deepEqual(docTme('https://shop_viet.t.me'), { ten: 'shop_viet' }); assert.deepEqual(docTme('https://t.me/s/kenh_tin/9'), { ten: 'kenh_tin', tin: 9 });
  for (const u of ['https://t.me/+AbCd', 'https://t.me/joinchat/AbCd', 'https://t.me/addstickers/abc', 'https://t.me/share/url?url=x', 'https://t.me/proxy?server=1', 'https://t.me/Mua_hang_bot?startgroup=1', 'https://t.me/Mua_hang_bot?startapp=1', 'https://t.me/Mua_hang_bot/cuahang', 'https://t.me/$abc', 'https://t.me/invoice/abc', 'https://t.me/kenh_tin?boost', 'https://t.me/84900000000', 'https://t.me/ab', 'https://t.me/', 'https://a.vn/x', 'https://t.me.a.vn/abcd', 'tg://login?token=1', 'không phải link']) assert.equal(docTme(u), null, u);
});

test('bot đã chat từ trước vào app; BotFather và bot của cầu Zalo thì không; bot không nằm trong Chờ trả lời', async () => {
  const l = (await X.goi('convs?acc=t1')).j.convs.map(c => c.name).sort(); assert.deepEqual(l, ['Bot cũ', 'Chợ hàng']); assert.equal((await X.goi('convs?acc=t1&tab=cho')).j.convs.some(c => c.name === 'Bot cũ'), false); assert.equal(X.A.kho.q("SELECT count(*) n FROM msg WHERE text LIKE '%mã khoá%' OR text LIKE 'không vào%'").get().n, 0);
  await tin('t1:0:600'); const c = await doi(async () => { const c = (await tin('t1:0:600')).conv; return c.bot.lenh && c; }); assert.deepEqual(c.bot, { un: 'bot_cu_bot', mota: 'Bot xem giá', lenh: [['gia', 'Xem giá'], ['help', 'Trợ giúp']], app: 'Cửa hàng' }); assert.equal((await tin('t1:1:-100555')).conv.bot, undefined);
});

test('bot đã tắt thông báo hẳn: không chen vào danh sách chung và số chưa đọc, chọn riêng Telegram hay tìm tên thì vẫn thấy', async () => {
  const k = X.A.kho, id = 't1:0:600', co = async u => (await X.goi(`convs${u}`)).j.convs.some(c => c.id === id); assert.equal(await co(''), true); k.q('UPDATE conv SET tat=-1, unread=3 WHERE id=?').run(id); const d = k.dem();
  assert.equal(await co(''), false); assert.equal(await co('?tab=chuadoc'), false); assert.equal(await co('?acc=t1'), true); assert.equal(await co('?acc=t1&tab=chuadoc'), true); assert.equal(await co(`?q=${encodeURIComponent('Bot cũ')}`), true); assert.equal(k.dem('t1').chuadoc, d.chuadoc + 1); assert.equal((await X.goi('convs?acc=t1')).j.convs.find(c => c.id === id).bot, 1);
  k.q('UPDATE conv SET ghim=5 WHERE id=?').run(id); assert.equal(await co('?tab=ghim'), true); k.q('UPDATE conv SET ghim=0, tat=0, unread=0 WHERE id=?').run(id); assert.equal(await co(''), true);
});

test('bấm @tên: bot thì mở khung chat của đúng bot đó, người thì mở thông tin, không gửi gì đi', async () => {
  const x = (await tin('t1:1:-100555')).tin.at(-1).x; assert.deepEqual(x.tag, [[7, 13], [26, 10]]); assert.deepEqual(x.lk, [[42, 4, 'a', 'https://t.me/Mua_hang_bot?start=ref_7'], [51, 4, 'l']]);
  const b = (await X.goi('tele/mo', { acc: 't1', ten: 'mua_HANG_bot' })).j; assert.deepEqual(b, { k: 'bot', conv: 't1:0:601', un: 'Mua_hang_bot' }); const v = await tin('t1:0:601'); assert.equal(v.conv.name, 'Bot mua hàng'); assert.equal(v.tin.length, 0); assert.equal(v.conv.bot.mota, 'Chào bạn, bấm Bắt đầu để mua hàng.'); assert.equal(M.tin.get('601').length, 0);
  assert.equal((await X.goi('convs?acc=t1&tab=danhba')).j.convs.some(c => c.name === 'Bot mua hàng'), false);
  assert.deepEqual((await X.goi('tele/mo', { acc: 't1', ten: '@shop_viet' })).j, { k: 'nguoi', uid: '602', un: 'shop_viet', ten: 'Shop Việt' }); assert.equal((await X.goi('nguoi?acc=t1&uid=602')).j.ten, 'Shop Việt'); const n = M.hoi.length; await X.goi('tele/mo', { acc: 't1', ten: 'shop_viet' }); assert.equal(M.hoi.length, n);
  const g = (await X.goi('tele/mo', { acc: 't1', ten: 'cho_hang', tin: S.qc.id })).j; assert.equal(g.k, 'nhom'); assert.equal(g.conv, 't1:1:-100555'); assert.equal(g.tin, r(S.cho, S.qc));
  const cha = (await X.goi('tele/mo', { acc: 't1', ten: 'BotFather' })).j; assert.equal(cha.k, 'ngoai'); assert.match(cha.ly, /chỉ mở bằng Telegram/); assert.equal(X.A.kho.conv('t1:0:93372553'), undefined);
  const k = await X.goi('tele/mo', { acc: 't1', ten: 'khong_co_ai' }); assert.equal(k.st, 502); assert.match(k.j.loi, /không có tài khoản nào tên @khong_co_ai/); assert.equal((await X.goi('tele/mo', { acc: 't1', ten: 'a b' })).st, 502); assert.equal((await X.goi('tele/mo', { acc: 'm1', ten: 'shop_viet' })).st, 400);
});

test('kênh và nhóm chưa vào: chỉ cho xem giới thiệu, bấm Vào nhóm, Theo dõi mới vào', async () => {
  assert.deepEqual((await X.goi('tele/mo', { acc: 't1', ten: 'kenh_tin' })).j, { k: 'kenh', ten: 'Kênh tin', un: 'kenh_tin', n: 1200, mota: 'Tin hằng ngày' }); assert.equal((await X.goi('tele/mo', { acc: 't1', ten: 'nhom_mo' })).j.conv, undefined); assert.equal(M.goi.includes('channels.JoinChannel'), false);
  assert.equal((await X.goi('tele/vaonhom', { acc: 't1', ten: 'shop_viet' })).st, 502); assert.equal((await X.goi('tele/vaonhom', { acc: 't1', ten: 'kenh_tin' })).j.conv, 't1:1:-100777'); assert.equal((await X.goi('tele/mo', { acc: 't1', ten: 'kenh_tin' })).j.conv, 't1:1:-100777'); assert.deepEqual((await X.goi('tele/vaonhom', { acc: 't1', ten: 'nhom_duyet' })).j, { doi: true }); assert.equal((await X.goi('tele/vaonhom', { acc: 't1', ten: 'nhom_mo' })).j.conv, 't1:1:-100778'); M.toi(S.nhom2, { message: 'chào người mới', tu: '602' }); await doi(async () => (await tin('t1:1:-100778')).tin.length === 1);
});

test('Bắt đầu: gửi đúng một /start, mã trong link đi kèm, bot đang bị chặn thì bỏ chặn trước', async () => {
  assert.equal((await X.goi('bot/batdau', { id: 't1:0:601' })).st, 200); assert.deepEqual(M.tin.get('601').map(m => m.message), ['/start']); assert.equal((await tin('t1:0:601')).tin.length, 1); assert.equal((await X.goi('bot/batdau', { id: 't1:1:-100555' })).st, 502);
  M.toi('601', { message: 'Xin chào, chọn một mục', tu: '601', replyMarkup: new A.ReplyKeyboardMarkup({ resize: true, placeholder: 'Chọn mục', rows: [new A.KeyboardButtonRow({ buttons: [new A.KeyboardButton({ text: '**Mua hàng**' }), new A.KeyboardButton({ text: 'Số dư' })] }), new A.KeyboardButtonRow({ buttons: [new A.KeyboardButtonRequestPhone({ text: 'Gửi số của tôi' }), new A.KeyboardButtonRequestGeoLocation({ text: 'Vị trí' })] })] }) });
  const kb = (await doi(async () => { const v = await tin('t1:0:601'); return v.conv.kb && v; })).conv.kb; assert.deepEqual(kb.h, [[['t', '**Mua hàng**'], ['t', 'Số dư']], [['sdt', 'Gửi số của tôi'], ['khac', 'Vị trí']]]); assert.equal(kb.goi, 'Chọn mục'); assert.ok(kb.r);
  assert.equal((await X.goi('bot/batdau', { id: 't1:0:601', start: 'ref_7' })).st, 200); assert.equal(M.start, 'ref_7'); await doi(async () => (await tin('t1:0:601')).tin.some(m => m.text === '/start ref_7')); assert.equal((await X.goi('bot/batdau', { id: 't1:0:601', start: 'có dấu' })).st, 502);
  M.gt.get(S.cu).chan = true; X.A.kho.set('bot:t1:0:600', { ...X.A.kho.get('bot:t1:0:600'), chan: 1 }); assert.equal((await tin('t1:0:600')).conv.bot.chan, 1); assert.equal((await X.goi('bot/batdau', { id: 't1:0:600' })).st, 200); assert.equal(M.gt.get(S.cu).chan, false); assert.equal((await tin('t1:0:600')).conv.bot.chan, undefined);
  await X.goi('set', { gui: false }); assert.equal((await X.goi('bot/batdau', { id: 't1:0:601' })).st, 403); await X.goi('set', { gui: true });
});

test('bàn phím của bot: bấm là gửi đúng nguyên chữ, đi ngay không chờ hoàn tác; bot cất bàn phím thì mất', async () => {
  const t0 = Date.now(); assert.equal((await X.goi('gui', { id: 't1:0:601', text: '**Mua hàng**', nguyen: true })).st, 200); const m = await doi(() => M.tin.get('601').find(m => m.message === '**Mua hàng**')); assert.ok(Date.now() - t0 < 3000); assert.equal((m.entities || []).length, 0);
  assert.equal((await X.goi('bot/so', { id: 't1:0:601' })).st, 502); M.me.phone = '84900000001'; assert.equal((await X.goi('bot/so', { id: 't1:0:601' })).st, 200); assert.equal(M.media.phoneNumber, '84900000001'); delete M.me.phone;
  M.toi('601', { message: 'xong', tu: '601', replyMarkup: new A.ReplyKeyboardHide({}) }); await doi(async () => !(await tin('t1:0:601')).conv.kb); M.toi('601', { message: 'Gõ số lượng', tu: '601', replyMarkup: new A.ReplyKeyboardForceReply({ placeholder: 'Số lượng' }) }); const e = await doi(async () => (await tin('t1:0:601')).conv.kb); assert.equal(e.ep, 1); assert.equal(e.goi, 'Số lượng');
  M.toi(S.cho, { message: 'cho người khác', tu: '601', replyMarkup: new A.ReplyKeyboardForceReply({ selective: true }) }); await doi(async () => (await tin('t1:1:-100555')).tin.at(-1).text === 'cho người khác'); assert.equal((await tin('t1:1:-100555')).conv.kb, undefined);
});

test('bấm nút dưới tin: hỏi đúng bot, đúng tin; bot đổi nút giữa chừng thì không bấm nhầm', async () => {
  const id = r(S.cu, S.menu), v = Buffer.from('gia:1').toString('base64'); M.tra = () => ({ message: 'Giá 5 đồng', alert: true }); assert.deepEqual((await X.goi('bot/bam', { r: id, i: 0, j: 0, v })).j, { chu: 'Giá 5 đồng', bang: true }); assert.deepEqual(M.bamNut, ['600', S.menu.id, 'gia:1']);
  M.tra = () => ({ url: 'https://t.me/Mua_hang_bot?start=1' }); assert.equal((await X.goi('bot/bam', { r: id, i: 0, j: 0, v })).j.mo, 'https://t.me/Mua_hang_bot?start=1'); M.tra = () => ({ url: 'javascript:1' }); assert.equal((await X.goi('bot/bam', { r: id, i: 0, j: 0, v })).j.mo, undefined); M.tra = () => null; assert.deepEqual((await X.goi('bot/bam', { r: id, i: 0, j: 0, v })).j, { chu: '', cham: true });
  M.bamNut = null; for (const b of [{ i: 0, j: 0, v: 'eA==' }, { i: 0, j: 1, v: 'https://hang.vn/a' }, { i: 1, j: 2, v: 'eA==' }, { i: 9, j: 9, v }]) { const k = await X.goi('bot/bam', { r: id, ...b }); assert.equal(k.st, 502); assert.match(k.j.loi, /vừa đổi các nút/); } assert.equal(M.bamNut, null);
});

test('bot sửa tin để lật trang: chữ, nút và ảnh đổi theo, không ghi Đã sửa', async () => {
  const id = r(S.cu, S.menu), p = await X.A.tep.lay(id); assert.ok(fs.existsSync(p.path)); X.A.kho.datChu(id, 'chữ đọc từ ảnh cũ'); const m = Object.assign(S.menu, { message: 'Trang 2', editDate: 9, media: anhSo(12, 300), replyMarkup: nut(hang(cb('Mua', 'mua:2'))) }); M.tepB.set(`600/${m.id}`, Buffer.concat([PNG, Buffer.alloc(5)])); M.day('raw', { className: 'UpdateEditMessage', message: m });
  const t = await doi(async () => { const t = (await tin('t1:0:600')).tin.find(t => t.r === id); return t.text === 'Trang 2' && t; }); assert.equal(t.x.sua, undefined); assert.equal(t.x.pid, '12'); assert.equal(t.x.mk[0][0][1], 'Mua'); assert.equal(fs.existsSync(p.path), false); assert.equal(X.A.kho.q('SELECT count(*) n FROM chu WHERE r=? AND text<>?').get(id, '').n, 0); assert.equal((await X.A.tep.lay(id)).size, PNG.length + 5);
  M.toi('600', { message: 'tin thường', tu: '600' }); const k = M.tin.get('600').at(-1); await doi(async () => (await tin('t1:0:600')).tin.at(-1).text === 'tin thường'); M.day('raw', { className: 'UpdateEditMessage', message: Object.assign(k, { message: 'tin thường đã sửa', editDate: 9 }) }); await doi(async () => (await tin('t1:0:600')).tin.at(-1).x.sua === 1);
});

test('bot đổi danh sách lệnh, mình chặn bot ở máy khác: app biết ngay', async () => {
  M.day('raw', { className: 'UpdateBotCommands', peer: P('600'), botId: B(600), commands: [new A.BotCommand({ command: 'moi', description: 'Lệnh mới' })] }); await doi(async () => (await tin('t1:0:600')).conv.bot.lenh?.[0][0] === 'moi'); M.day('raw', { className: 'UpdatePeerBlocked', blocked: true, peerId: P('600') }); await doi(async () => (await tin('t1:0:600')).conv.bot.chan === 1); M.day('raw', { className: 'UpdatePeerBlocked', peerId: P('600') }); await doi(async () => !(await tin('t1:0:600')).conv.bot.chan);
});

test('xem thông tin bot, mở lại app thì vẫn nhắn được cho bot chưa từng nhắn', async () => {
  const b = (await X.goi('nguoi/them?acc=t1&uid=600')).j; assert.equal(b.bot, true); assert.equal(b.tenDung, 'bot_cu_bot'); assert.equal(b.chu, 'Bot xem giá'); assert.equal(b.sdt, ''); assert.equal((await X.goi('ban/mo', { acc: 't1', uid: '93372553' })).st, 502);
  M.la.add('602'); M.dlg.delete('602'); const c = (await X.goi('ban/mo', { acc: 't1', uid: '602' })).j.conv; assert.equal(c, 't1:0:602'); const n = M.hoi.length; await X.goi('gui', { id: c, text: 'chào' }); await doi(() => M.tin.get('602').length === 1, 12000); assert.equal(M.hoi.length, n + 1);
});

test('tin đã nằm trong app từ bản trước: đọc lại một lần để có nút và link', async () => {
  const { kho } = X.A, id = r(S.cu, S.menu), qc = r(S.cho, S.qc); for (const i of [id, qc]) { const x = JSON.parse(kho.q('SELECT x FROM msg WHERE r=?').get(i).x); delete x.mk; delete x.lk; delete x.tag; kho.q('UPDATE msg SET x=? WHERE r=?').run(JSON.stringify(x), i); } kho.bo('t1.vanut'); await X.A.nick.t1.vaNut();
  assert.ok(JSON.parse(kho.q('SELECT x FROM msg WHERE r=?').get(id).x).mk); const x = JSON.parse(kho.q('SELECT x FROM msg WHERE r=?').get(qc).x); assert.equal(x.lk.length, 2); assert.equal(x.tag.length, 2); assert.equal(kho.get('t1.vanut'), 1);
});
