// Ảnh, tệp chủ gửi từ Telegram sang Zalo qua bot; kho xem riêng từng nguồn; ảnh động để riêng.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { dung } from '../server.mjs';
import { Tele, docEnv } from '../lib/tele.mjs';
import { botGia, teleGia, claudeGia } from './gia.mjs';

let B, G, A, U, ck, data; const ngu = ms => new Promise(r => setTimeout(r, ms));
const doi = async (f, ms = 5000) => { const t = Date.now(); for (;;) { const r = await f(); if (r) return r; if (Date.now() - t > ms) throw new Error('đợi quá lâu: ' + f); await ngu(30); } };
const goi = async k => (await fetch(`${U}/api/${k}`, { headers: { cookie: ck } })).json();
const ANH = { className: 'MessageMediaPhoto' }, GIF = { className: 'MessageMediaDocument', document: { size: 9, mimeType: 'video/mp4', attributes: [{ className: 'DocumentAttributeVideo', duration: 2 }, { className: 'DocumentAttributeAnimated' }] } };
let so = 3000; const tele = (o, giay = 0) => { const m = { id: ++so, className: 'Message', out: true, date: Math.round(Date.now() / 1000) + giay, message: '', entities: [], replyTo: { replyToTopId: 11, replyToMsgId: 11 }, ...o }; G.L.unshift(m); return m; };
const ghi = (m, zaloId = '900') => fs.appendFileSync(path.join(B.d, 'todo-outgoing.jsonl'), JSON.stringify({ ts: m.date * 1000, zaloId, type: 0, conv: 'x', isOwner: true, name: 'x', text: m.message }) + '\n');
const dau = () => fs.writeFileSync(path.join(B.d, 'echo-seen.json'), JSON.stringify([Date.now(), Math.random()]));
const tin = (w, ...a) => A.kho.q(`SELECT * FROM msg WHERE ${w}`).get(...a);
before(async () => {
  B = botGia(); G = teleGia(); data = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-gui-')); let k = null;
  const t = new Tele({ kho: null, env: docEnv(path.join(B.dir, '.env')), log: () => {}, tao: G.tao }); Object.defineProperty(t, 'kho', { get: () => k, set: v => { k = v; } });
  A = await dung({ data, bot: B.dir, port: 0, tele: t, teleNghi: 0, teleCho: 80, claude: claudeGia, log: x => process.env.LOG && console.log(x), hoan: 100, nhip: 40, nen: false, tep: { fetchFn: async () => new Response('', { status: 404 }) } }); k = A.kho; U = `http://127.0.0.1:${A.port}`; await A.xong;
  ck = (await fetch(`${U}/api/vao`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-mm': '1' }, body: '{"mk":"mat-khau-thu"}' })).headers.get('set-cookie').split(';')[0]; await doi(() => A.kho.get('tele.nhap')?.xong);
});
after(async () => { await A.tat(); fs.rmSync(B.dir, { recursive: true, force: true }); fs.rmSync(data, { recursive: true, force: true }); });

test('ảnh có chú thích gửi từ Telegram: dòng chữ thành đúng tấm ảnh, không nhân đôi', async () => {
  assert.equal(A.kho.get('tele.moi'), 1600); const m = tele({ message: 'Hết rồi', media: ANH }); ghi(m); await doi(() => tin("text='Hết rồi'")); const r = tin("text='Hết rồi'").r;
  await doi(() => tin('r=?', r).kind === 'photo'); const x = tin('r=?', r); assert.equal(x.id, `z1:tg${m.id}`); assert.equal(x.tg, m.id); assert.equal(x.self, 1); assert.equal(A.kho.q("SELECT count(*) n FROM msg WHERE text='Hết rồi'").get().n, 1);
  const f = await fetch(`${U}/f/${r}`, { headers: { cookie: ck } }); assert.equal(f.status, 200); assert.match(f.headers.get('content-type'), /^image\//); assert.equal((await goi('search?q=' + encodeURIComponent('hết rồi'))).tin.length, 1);
  await A.bot.nhap(); assert.equal(A.kho.q("SELECT count(*) n FROM msg WHERE text='Hết rồi'").get().n, 1);
});
test('ảnh không chú thích, tệp, tin chữ, lệnh cho bot, tin bot đăng', async () => {
  A.kho.q("UPDATE conv SET unread=3,goi=5 WHERE id='z1:0:900'").run(); const a = tele({ media: ANH }), b = tele({ media: ANH }), c = tele({ message: 'chữ thường' }), d = tele({ message: '/hoi xem giúp', media: ANH }), e = tele({ media: ANH, replyTo: { replyToTopId: 999 } }), f = tele({ out: false, message: 'Hoà Điện Lạnh', entities: [{ className: 'MessageEntityBold', offset: 0, length: 13 }], media: ANH }), g = tele({ media: ANH }); ghi(c);
  B.quote({ tg: g.id, msgType: 'chat.photo', uidFrom: '555', content: { href: 'https://photo-stal-9.zdn.vn/q.jpg' }, luc: Date.now(), ts: String(Date.now()) }); dau(); await doi(() => tin('tg=?', b.id) && tin("text='chữ thường'")?.tg === c.id);
  assert.equal(tin('id=?', `z1:tg${a.id}`).kind, 'photo'); for (const x of [d, e, f, g]) assert.equal(tin('id=?', `z1:tg${x.id}`), undefined); assert.equal(A.kho.q("SELECT count(*) n FROM msg WHERE text='chữ thường'").get().n, 1);
  const k = A.kho.conv('z1:0:900'); assert.equal(k.unread, 0); assert.equal(k.goi, 0); assert.equal(k.n, A.kho.q("SELECT count(*) n FROM msg WHERE conv='z1:0:900'").get().n); assert.equal(A.kho.get('tele.moi'), g.id);
  assert.deepEqual([...G.goi.nhom], [-1001234567890]); for (const h of G.goi.ham) assert.ok(['getMessages', 'downloadMedia'].includes(h));
});
test('nhiều trang tin mới cùng lúc vẫn lấy đủ, tin cũ không tính là vừa về', async () => {
  const l = Array.from({ length: 13 }, (_, i) => tele({ media: ANH, replyTo: { replyToTopId: 13 } }, -7200 + i)); A.kho.q("UPDATE conv SET unread=2 WHERE id='z1:0:902'").run(); const cuoi = A.kho.conv('z1:0:902').last_ts; dau(); await doi(() => l.every(m => tin('tg=?', m.id)));
  const k = A.kho.conv('z1:0:902'); if (l.at(-1).date * 1000 < cuoi) assert.equal(k.unread, 2); else assert.equal(k.unread, 0);
});
test('bot báo gửi thất bại thì ghi vào đúng tin vừa gửi', async () => {
  const m = tele({ media: ANH, replyTo: { replyToTopId: 12 } }); tele({ out: false, message: '⚠️ Gửi thất bại: hết phiên', replyTo: { replyToTopId: 12 } }, 1); dau(); const x = await doi(() => tin('tg=?', m.id)); assert.equal(JSON.parse(x.x).hong, 1);
});
test('kho: mỗi nguồn một chỗ, ảnh động để riêng', async () => {
  const k = A.kho, z = tele({ media: GIF }); dau(); await doi(() => tin('tg=?', z.id)); assert.deepEqual([JSON.parse(tin('tg=?', z.id).x).gif, JSON.parse(tin('tg=?', z.id).x).dur], [1, 2000]);
  k.q("INSERT OR IGNORE INTO acc(id,kind,name) VALUES('t1','tele','Telegram 1')").run(); const c = k.setConv({ acc: 't1', zid: '7', type: 0, name: 'Bạn Tele' }); k.add({ id: 't1:7:1', conv: c, ts: Date.now(), kind: 'photo', x: {} }); k.add({ id: 't1:7:2', conv: c, ts: Date.now(), kind: 'video', x: { gif: 1, dur: 2000 } });
  const t = await goi('suu?acc=t&loai=anh'), a = await goi('suu?acc=z&loai=anh'); assert.deepEqual(t.ds.map(m => m.conv), [c]); assert.equal(t.dem.anh, 1); assert.deepEqual(Object.fromEntries(t.kieu.map(x => [x.k, x.n])), { photo: 1, gif: 1 });
  assert.ok(a.ds.length && a.ds.every(m => m.conv.startsWith('z'))); assert.ok(!a.ds.some(m => m.kind === 'video')); assert.equal((await goi('suu?acc=z&loai=anh&kieu=gif')).ds.length, 1); assert.deepEqual((await goi('suu/loc?acc=t&loai=anh&can=conv')).ds.map(x => x.k), [c]); assert.equal((await goi('suu?acc=t1&loai=anh')).dem.anh, 1); assert.equal((await goi('suu?acc=m&loai=tep')).ds.length, 0);
});
