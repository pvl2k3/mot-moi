// Kênh Telegram trong app: đọc bài, lượt xem, cảm xúc dạng con số, thư mục, theo dõi và bỏ theo dõi.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Api } from 'teleproto';
import { dung } from '../server.mjs';
import { docTg } from '../lib/tg.mjs';
import { TEN_KENH, TEN_TEP } from '../lib/luu.mjs';
import { claudeGia, PNG } from './gia.mjs';
import { B, MayTg, P, nguoi, nhomLon } from './gia-tg.mjs';

const A = Api, N = 864e5, doi = async (f, ms = 8000) => { const h = Date.now() + ms; for (;;) { const v = await f(); if (v) return v; if (Date.now() > h) assert.fail(`đợi quá lâu: ${f}`); await new Promise(r => setTimeout(r, 15)); } };
const M = new MayTg(), S = {}, tam = []; let X, kho;
const kenh = (id, ten, o = {}) => nhomLon(id, ten, { megagroup: false, broadcast: true, ...o });
const cx = (...l) => new A.MessageReactions({ results: l.map(([e, n, me]) => new A.ReactionCount({ reaction: new A.ReactionEmoji({ emoticon: e }), count: n, ...(me ? { chosenOrder: 0 } : {}) })) });
const bl = n => new A.MessageReplies({ comments: true, replies: n, repliesPts: 1, channelId: B(9) });
const may = async data => {
  const A = await dung({ data, port: 0, claude: claudeGia, log: s => S.nk.push(String(s)), nen: false, hoan: 5, nhip: 60, nhipLuu: 3e6, luu: { nhipNk: 0, nghiGoi: 0 }, tg: { tao: M.tao, nghi: 0, env: { TG_API_ID: '1', TG_API_HASH: 'x'.repeat(32), TG_BOT_ID: '99' } }, tep: { fetchFn: async () => new Response('', { status: 404 }) } }); await A.xong; const U = `http://127.0.0.1:${A.port}`; let ck = '';
  const goi = async (k, b) => { const q = await fetch(`${U}/api/${k}`, { method: b === undefined ? 'GET' : 'POST', headers: { cookie: ck, 'content-type': 'application/json', 'x-mm': '1' }, body: b === undefined ? undefined : JSON.stringify(b) }); if (k === 'vao' && q.headers.get('set-cookie')) ck = q.headers.get('set-cookie').split(';')[0]; return { st: q.status, j: await q.json().catch(() => null) }; };
  return { A, goi, lay: p => fetch(U + p, { headers: { cookie: ck } }), tt: async id => (await goi('state')).j.accs.find(a => a.id === id)?.tt };
};
const TIN = 't1:1:-100701', RIENG = 't1:1:-100702', TAT = 't1:1:-100703', xem = async id => (await X.goi(`conv?id=${id}`)).j, r = m => kho.q('SELECT r FROM msg WHERE id=?').get(`t1:-100701_${m.id}`)?.r;

before(async () => {
  S.nk = []; const d = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-kn-')); tam.push(d);
  S.tin = M.them(kenh('701', 'Tin xây dựng', { username: 'tin_xay_dung', participantsCount: 1200 })); S.rieng = M.them(kenh('702', 'Kênh của mình', { creator: true })); S.tat = M.them(kenh('703', 'Khuyến mãi'), { muteUntil: 2147483647 }); S.nhom = M.them(nhomLon('555', 'Nhóm công trường')); S.lan = M.them(nguoi('41', 'Lan'));
  S.kho = M.them(kenh('710', TEN_KENH, { creator: true })); S.tep = M.them(kenh('711', TEN_TEP, { creator: true })); S.bot = M.them(kenh('712', 'zalo-tg kho file (đừng xoá)', { creator: true })); for (const z of [S.kho, S.tep, S.bot]) M.bo(z, { message: 'kho không được vào app', post: true });
  M.gt.set(S.tin, { about: 'Giá vật tư mỗi sáng', n: 1234 });
  S.b1 = M.bo(S.tin, { message: 'Giá thép hôm nay', post: true, views: 900, postAuthor: 'Ban biên tập', truoc: 900, reactions: cx(['👍', 12], ['🔥', 3, true]), replies: bl(4) }); S.b2 = M.bo(S.tin, { message: 'Ảnh công trường', post: true, views: 1500, truoc: 600, media: MayTg.anh() }, PNG); M.bo(S.rieng, { message: 'Bài của mình', post: true, out: true, views: 1 }); M.bo(S.tat, { message: 'Giảm giá', post: true, truoc: 50 }); M.bo(S.nhom, { message: 'Chào nhóm', tu: '41', truoc: 100 }); M.bo(S.lan, { message: 'Chào anh', tu: '41', truoc: 200 });
  X = await may(d); kho = X.A.kho; await X.goi('vao', { mk: 'mat-khau-thu' }); await X.goi('set', { gui: true, guiCho: 0 }); await X.goi('tele/vao', {}); await doi(async () => (await X.tt('t1')).st === 'qr'); M.quet(); await doi(async () => (await X.tt('t1')).st === 'ok'); await X.A.nick.t1.dangNap;
});
after(async () => { await X.A.tat(); for (const d of tam) fs.rmSync(d, { recursive: true, force: true }); });

test('đọc phần riêng của bài trong kênh, tin nhóm thì không có', () => {
  const o = { id: 1, peerId: P('-100701'), date: 1, message: 'x', views: 5, postAuthor: 'Ban biên tập', reactions: cx(['👍', 2]), replies: bl(0) }; assert.deepEqual(docTg(new A.Message({ ...o, post: true })).x, { xm: 5, bl: 0, ky: 'Ban biên tập', cxk: [['👍', 2, 0]] }); assert.deepEqual(docTg(new A.Message(o)).x, {});
});

test('kênh vào danh sách như app gốc, kênh kho của app thì không; trợ lý không tự đọc', async () => {
  const l = (await X.goi('convs?acc=t1')).j.convs; assert.deepEqual(l.map(c => [c.name, c.kenh]).sort((a, b) => a[0].localeCompare(b[0], 'vi')), [['Kênh của mình', 2], ['Khuyến mãi', 1], ['Lan', undefined], ['Nhóm công trường', undefined], ['Tin xây dựng', 1]]);
  assert.equal(kho.q("SELECT count(*) n FROM msg WHERE text LIKE 'kho không%'").get().n, 0); assert.equal(kho.conv(TIN).ai, 0); assert.equal(kho.conv('t1:1:-100555').ai, 1); await X.A.nick.t1.napDS(); assert.equal(kho.conv(TIN).ai, 0);
  kho.setConv({ acc: 't1', zid: '-100701', type: 1, name: 'Tin xây dựng' }); assert.equal(kho.conv(TIN).ai, 0);
});

test('kênh kho mà bản trước đã đưa vào thì tự bỏ ra, tin bên Telegram không đụng tới', async () => {
  const id = 't1:1:-100712'; kho.setConv({ acc: 't1', zid: '-100712', type: 1, name: 'zalo-tg kho file (đừng xoá)' }); kho.set(`kenh:${id}`, { viet: 1 }); const m = kho.add({ id: 't1:-100712_1', conv: id, ts: Date.now() - 9e6, uid: '9', who: 'Kho', self: false, kind: 'file', text: 'phan.p02', x: { name: 'phan.p02' } }); kho.add({ id: 't1:-100701_99999', conv: TIN, ts: 1, uid: '9', who: 'x', self: false, kind: 'text', text: 'dòng cuối', x: {} }); assert.ok(m); kho.tinhLai1(id);
  await X.A.nick.t1.napDS(); await doi(() => !kho.conv(id)); assert.equal(kho.q('SELECT count(*) n FROM msg WHERE conv=?').get(id).n, 0); assert.equal(kho.get(`kenh:${id}`), null); assert.equal(M.tin.get(S.bot).length, 1); assert.ok(!(await X.goi('convs?acc=t1')).j.convs.some(c => /kho file/.test(c.name))); kho.q("DELETE FROM msg WHERE id='t1:-100701_99999' AND r<(SELECT max(r) FROM msg)").run();
});

test('xem chung mọi tài khoản thì kênh không chen vào, không tính vào số chưa đọc, trừ kênh đã ghim; không kênh nào nằm ở Chờ trả lời', async () => {
  const ten = async q => (await X.goi(`convs?${q}`)).j.convs.map(c => c.name); const chung = await ten('acc='); assert.ok(chung.includes('Nhóm công trường')); for (const t of ['Tin xây dựng', 'Khuyến mãi']) { assert.ok(!chung.includes(t)); assert.ok((await ten('acc=t1')).includes(t)); }
  kho.q('UPDATE conv SET unread=5 WHERE id=?').run(TIN); const a = kho.dem(), b = kho.dem('t1'); assert.ok(!(await ten('acc=&tab=chuadoc')).includes('Tin xây dựng')); assert.ok((await ten('acc=t1&tab=chuadoc')).includes('Tin xây dựng')); assert.equal(b.bao - a.bao, kho.q("SELECT count(*) n FROM conv WHERE unread>0 AND tat=0 AND id IN (SELECT substr(k,6) FROM kv WHERE k LIKE 'kenh:%')").get().n); assert.equal(a.tk.t1, b.bao, 'số ở tài khoản Telegram thì tính cả kênh, như app gốc'); kho.q('UPDATE conv SET ghim=1 WHERE id=?').run(TIN); assert.ok((await ten('acc=&tab=ghim')).includes('Tin xây dựng')); kho.q('UPDATE conv SET unread=0,ghim=0 WHERE id=?').run(TIN);
  const g = M.toi(S.tin, { message: 'nhắc bạn', post: true, mentioned: true }); await doi(() => r(g)); for (const q of ['acc=&tab=cho', 'acc=t1&tab=cho']) assert.ok(!(await ten(q)).includes('Tin xây dựng'));
});

test('mở kênh: chỉ đọc, có lượt xem, chữ ký, cảm xúc dạng số, link tới bình luận', async () => {
  const d = await xem(TIN), b = d.tin.find(m => m.text === 'Giá thép hôm nay'); assert.equal(d.conv.kenh, 1); assert.equal(d.conv.gui, false); assert.equal(d.conv.un, 'tin_xay_dung'); assert.equal(d.conv.tv, undefined); assert.equal(b.x.xm, 900); assert.equal(b.x.ky, 'Ban biên tập'); assert.equal(b.lt, `https://t.me/tin_xay_dung/${S.b1.id}`); assert.equal(b.who, 'Tin xây dựng');
  assert.deepEqual(b.cx, [{ i: '👍', n: 12, kn: 12, me: 0, ai: [], u: [] }, { i: '🔥', n: 3, kn: 3, me: 1, ai: [], u: [] }]); const c = (await X.goi(`cx?r=${b.r}`)).j; assert.equal(c.kenh, 1); assert.deepEqual(c.hinh.map(h => [h.i, h.n]), [['👍', 12], ['🔥', 3]]); assert.deepEqual(c.ng, []);
  await doi(() => kho.get(`kenh:${TIN}`).mota); const t = (await X.goi(`tt?id=${TIN}`)).j; assert.equal(t.mota, 'Giá vật tư mỗi sáng'); assert.equal(t.tv, undefined); assert.equal((await xem(TIN)).conv.theo, 1234);
  assert.equal((await X.goi('gui', { id: TIN, text: 'thử' })).st, 400); const v = await xem(RIENG); assert.equal(v.conv.kenh, 2); assert.equal(v.conv.gui, true); assert.equal((await X.goi('gui', { id: RIENG, text: 'Bài mới' })).st, 200); await doi(() => M.tin.get(S.rieng).some(m => m.message === 'Bài mới'));
});

test('đã xem thì tính một lượt, mở lại không tính thêm; con số cũ được lấy lại', async () => {
  const n = X.A.nick.t1, l = () => (M.dem || []).filter(d => d[0] === '-100701').flatMap(d => d[1]); await doi(() => l().length); assert.equal(new Set(l()).size, l().length); assert.ok(l().includes(S.b1.id)); const so = l().length;
  S.b1.views = 2100; S.b1.reactions = cx(['👍', 40]); S.b1.message = 'Giá thép hôm nay, đã sửa'; S.b1.editDate = 9; const lo = M.bo(S.tin, { message: 'Bài lỡ mất lúc rớt mạng', post: true, views: 7 }); n.lucKenh.clear(); await n.xemKenh(TIN); const d = await xem(TIN), b = d.tin.find(m => m.r === r(S.b1)); assert.equal(b.x.xm, 2100); assert.equal(b.text, 'Giá thép hôm nay, đã sửa'); assert.deepEqual(b.cx.map(c => c.n), [40]); assert.ok(d.tin.some(m => m.text === 'Bài lỡ mất lúc rớt mạng')); assert.equal(l().length, so + 1);
  const g = M.goi.length; await n.xemKenh(TIN); assert.equal(M.goi.length, g); assert.ok(r(lo));
});
test('tắt Cho phép gửi: mở kênh vẫn thấy bài mới nhưng không tính lượt xem', async () => {
  const n = X.A.nick.t1, so = () => (M.dem || []).flatMap(d => d[1]).length, truoc = so(); await X.goi('set', { gui: false });
  try { M.bo(S.tin, { message: 'Bài đọc lúc tắt gửi', post: true, views: 3 }); n.lucKenh.clear(); await n.xemKenh(TIN); assert.ok((await xem(TIN)).tin.some(m => m.text === 'Bài đọc lúc tắt gửi')); assert.equal(so(), truoc); } finally { await X.goi('set', { gui: true }); }
  n.lucKenh.clear(); await n.xemKenh(TIN); assert.equal(so(), truoc + 1);
});

test('Telegram báo đổi lượt xem và cảm xúc giữa chừng', async () => {
  const c = `t1:1:-100701`; M.day('raw', new A.UpdateChannelMessageViews({ channelId: B(701), id: S.b2.id, views: 5000 })); await doi(async () => (await xem(c)).tin.find(m => m.r === r(S.b2)).x.xm === 5000);
  M.day('raw', new A.UpdateMessageReactions({ peer: P('-100701'), msgId: S.b2.id, reactions: cx(['❤', 9]) })); await doi(async () => (await xem(c)).tin.find(m => m.r === r(S.b2)).cx?.[0]?.n === 9); assert.equal(kho.q('SELECT count(*) n FROM cx WHERE r=?').get(r(S.b2)).n, 0);
});

test('thả cảm xúc vào bài rồi lấy lại con số thật', async () => {
  S.b2.reactions = cx(['👍', 1, true], ['❤', 9]); assert.equal((await X.goi('cx', { r: r(S.b2), icon: '/-strong' })).st, 200); assert.equal(M.cx[0], S.b2.id); const b = (await xem(TIN)).tin.find(m => m.r === r(S.b2)); assert.deepEqual(b.cx.map(c => [c.i, c.n, c.me]), [['👍', 1, 1], ['❤', 9, 0]]);
});

test('ảnh trong kênh không tự tải về hàng loạt, mở ra mới tải', async () => {
  const anh = M.toi(S.nhom, { message: '', tu: '41', media: MayTg.anh() }, PNG), rn = await doi(() => kho.q('SELECT r FROM msg WHERE id=?').get(`t1:-100555_${anh.id}`)?.r); X.A.tep.lanQuet = 0; const q = await X.A.tep.canTai(40, [], new Set()); assert.ok(q.includes(rn)); assert.ok(!q.includes(r(S.b2))); const kho1 = async a => (await X.goi(`suu?loai=anh&acc=${a}`)).j.ds.map(m => m.r); assert.ok((await kho1('')).includes(rn)); assert.ok(!(await kho1('')).includes(r(S.b2))); assert.ok((await kho1('t1')).includes(r(S.b2))); assert.equal((await X.lay(`/v/${r(S.b2)}`)).status, 200);
});

test('thư mục Kênh của Telegram có đúng các kênh', async () => {
  M.thuMuc = [new A.DialogFilterDefault(), new A.DialogFilter({ id: 7, title: new A.TextWithEntities({ text: 'Kênh', entities: [] }), pinnedPeers: [], includePeers: [], excludePeers: [], broadcasts: true })]; await X.A.nick.t1.napThuMuc(); assert.deepEqual((await X.goi('convs?acc=t1&tab=tm:7')).j.convs.map(c => c.name).sort(), ['Khuyến mãi', 'Kênh của mình', 'Tin xây dựng'].sort());
});

test('bỏ theo dõi rồi theo dõi lại', async () => {
  assert.notEqual((await X.goi('tele/bokenh', { id: 't1:1:-100555' })).st, 200); assert.equal((await X.goi('tele/bokenh', { id: TIN })).st, 200); assert.equal(M.ai.get(S.tin).left, true); let c = (await xem(TIN)).conv; assert.equal(c.roi.ly, 'boKenh'); assert.ok(c.an); assert.ok(!(await X.goi('convs?acc=t1')).j.convs.some(c => c.id === TIN));
  assert.equal((await X.goi('tele/mo', { acc: 't1', ten: 'tin_xay_dung' })).j.k, 'kenh'); assert.equal((await X.goi('tele/vaonhom', { acc: 't1', ten: 'tin_xay_dung' })).j.conv, TIN); c = (await xem(TIN)).conv; assert.equal(c.roi, undefined); assert.equal(c.an, undefined); assert.ok(kho.conv(TIN).last_ts > Date.now() - N);
});
