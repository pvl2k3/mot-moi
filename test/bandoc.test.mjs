// Bản đọc trên Telegram: tin Zalo 2 chép nguyên chữ, ảnh, tệp vào nhóm riêng, mỗi cuộc một chủ đề; không lặp, không sót, không lẫn vào hộp thư.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { dung } from '../server.mjs';
import { claudeGia, PNG } from './gia.mjs';
import { vaoGia, zaloGia } from './gia-zalo.mjs';
import { MayTg } from './gia-tg.mjs';

const MK = 'mat-khau-thu', M = new MayTg(), doi = async (f, ms = 8000) => { const h = Date.now() + ms; for (;;) { const v = await f(); if (v) return v; if (Date.now() > h) assert.fail(`đợi quá lâu: ${f}`); await new Promise(r => setTimeout(r, 10)); } };
let A, U, ck = '', kho, D, z, mang = async () => new Response(PNG, { headers: { 'content-type': 'image/png' } }); const T0 = Date.UTC(2026, 11, 20, 2, 5);
const goi = async (k, b) => { const q = await fetch(`${U}/api/${k}`, { method: b === undefined ? 'GET' : 'POST', headers: { cookie: ck, 'content-type': 'application/json', 'x-mm': '1' }, body: b === undefined ? undefined : JSON.stringify(b) }); if (q.headers.get('set-cookie')) ck = q.headers.get('set-cookie').split(';')[0]; return { st: q.status, j: await q.json().catch(() => null) }; };
let so = 0; const them = (zid, ten, l, type = 0) => { const conv = kho.setConv({ acc: 'z2', zid, type, name: ten }); return l.map(([who, text, phut = 0, o = {}]) => kho.add({ id: `z2:t${++so}`, conv, ts: T0 + phut * 6e4, uid: who ? '801' : '70000', self: who ? 0 : 1, who, kind: 'text', text, ...o })); };
const chep = async () => { A.doc.doi = 0; await A.doc.nhip(); }, nhom = () => kho.get('doc.z2').id, gui = () => M.tin.get(nhom()).filter(m => m.message || m.media), trong = ten => gui().filter(m => M.chuDe.get(`${nhom()}/${m.replyTo.replyToMsgId}`) === ten);
before(async () => {
  D = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-doc-')); z = await zaloGia({ toi: '70000', ten: 'Nick Phụ', nguoi: { 801: 'An' } });
  A = await dung({ data: D, bot: '', port: 0, claude: claudeGia, log: () => {}, nen: false, hoan: 0, nhipLuu: 3e6, nhipDoc: 3e6, choTep: 40, zalo: vaoGia(z), kin: { nghi: 5, cho: 500 }, doc: { nghi: 0 }, luu: { nhipNk: 1e9, nghiGoi: 0 }, tg: { tao: M.tao, nghi: 0, env: { TG_API_ID: '1', TG_API_HASH: 'x'.repeat(32), TG_GROUP_ID: '-1001' } }, tep: { fetchFn: (...a) => mang(...a) } });
  await A.xong; U = `http://127.0.0.1:${A.port}`; kho = A.kho; A.tep.trong = () => 1e12; await goi('vao', { mk: MK }); await goi('zalo/qr', { acc: 'z2', hieu: true }); await doi(() => A.nick.z2?.tt.st === 'ok');
});
after(async () => { await A.tat(); fs.rmSync(D, { recursive: true, force: true }); });

test('chưa nối Telegram thì đợi; nối xong thì tạo nhóm chia chủ đề, chép đủ chữ theo thứ tự', async () => {
  them('801', 'An Vật Tư', [['An', 'anh ơi báo giá xong chưa', 0], ['An', 'gấp nha anh', 1], ['', 'chiều anh gửi', 3], ['An', 'dạ', 60 * 24]]); them('88', 'Nhóm Kho', [['Bình', 'hàng về rồi', 5]], 1); await chep(); assert.equal(kho.get('doc.z2'), null);
  await goi('tele/vao', {}); await doi(() => M.quet); M.quet(); await doi(async () => (await goi('state')).j.luu.timXong); await goi('luu/tao', { mk: MK }); await doi(async () => (await goi('state')).j.luu.st === 'ok'); await chep(); assert.equal(A.doc.loi, '');
  const e = M.ai.get(nhom()); assert.deepEqual([e.title, !!e.megagroup, !!e.forum], ['Zalo 2, Nick Phụ', true, true]); const l = trong('An Vật Tư'); assert.equal(l.length, 1, 'các tin chữ liền nhau gộp một tin');
  assert.equal(l[0].message, '20/12/2026\nAn  09:05\nanh ơi báo giá xong chưa\ngấp nha anh\n\nTôi  09:08\nchiều anh gửi\n\n21/12/2026\nAn  09:05\ndạ'); assert.deepEqual(l[0].entities.map(x => l[0].message.slice(x.offset, x.offset + x.length)), ['20/12/2026', 'An', 'Tôi', '21/12/2026', 'An']); assert.equal(trong('Nhóm Kho').length, 1);
  const a = (await goi('state')).j.accs.find(a => a.id === 'z2').doc; assert.deepEqual([a.n, a.xong, a.bat], [5, 5, true]); assert.match(a.link, /^https:\/\/t\.me\/c\/\d+$/); const c = (await goi('conv?id=z2:0:801')).j; assert.match(c.conv.tele, /\/c\/\d+\/\d+$/); assert.match(c.tin[0].tele, /\/c\/\d+\/\d+\/\d+$/);
});
test('chỉ chép tin mới, không lặp; ảnh vào dạng ảnh, tệp giữ tên, mất tệp thì ghi rõ; đổi tên cuộc thì đổi tên chủ đề', async () => {
  const n = gui().length; await chep(); assert.equal(gui().length, n); them('801', 'An Vật Tư 2', [['An', 'xem ảnh nè', 3000], ['An', '', 3001, { kind: 'photo', x: { href: 'https://photo.zdn.vn/a.png' } }], ['', 'Bản vẽ.pdf', 3002, { kind: 'file', x: { href: 'https://file.zdn.vn/b', name: 'Bản vẽ.pdf', size: 95 } }], ['An', '', 3003, { kind: 'photo', x: {} }], ['An', 'rồi đó', 3004]]); await chep(); assert.equal(A.doc.loi, '');
  const l = trong('An Vật Tư 2').slice(-5); assert.deepEqual(l.map(m => m.media?.className || 'chu'), ['chu', 'MessageMediaPhoto', 'MessageMediaDocument', 'chu', 'chu']); assert.equal(l[1].message, 'An, 11:06 22/12/2026'); assert.equal(l[2].message, 'Tôi, 11:07 22/12/2026'); assert.equal(l[2].media.document.attributes[0].fileName, 'Bản vẽ.pdf'); assert.match(l[3].message, /Tệp này không còn lấy được/); assert.match(l[4].message, /rồi đó/);
});
test('mạng trục trặc thì để dành, tin sau vẫn đi, lần sau gửi bù đúng một lần', async () => {
  const cu = mang; mang = async () => { throw new Error('ECONNRESET'); }; them('801', 'An Vật Tư 2', [['An', '', 4000, { kind: 'photo', x: { href: 'https://photo.zdn.vn/c.png' } }], ['An', 'chữ sau ảnh', 4001]]); const n = gui().length; await chep(); assert.equal(gui().length, n + 1); mang = cu; await chep(); assert.equal(gui().length, n + 2); assert.equal(gui().at(-1).media.className, 'MessageMediaPhoto'); await chep(); assert.equal(gui().length, n + 2);
  M.cham = true; them('801', 'An Vật Tư 2', [['An', 'lúc Telegram bắt chậm', 4100]]); await chep(); assert.ok(A.doc.doi > Date.now() + 2e5); assert.ok(A.doc.loi); M.cham = false; await chep(); assert.match(gui().at(-1).message, /lúc Telegram bắt chậm/);
});
test('cuộc đang ẩn và tin mã hoá chưa đọc được thì không chép; tin rất dài thì cắt', async () => {
  const n = gui().length; them('805', 'Bí mật', [['X', 'chuyện kín', 1]]); kho.q("UPDATE conv SET kin=1 WHERE id='z2:0:805'").run(); them('801', 'An Vật Tư 2', [['An', 'Tin mã hoá đầu cuối', 5000, { kind: 'other', x: { kin: 1 } }], ['An', 'a'.repeat(9000), 5001]]); await chep(); const l = gui().slice(n); assert.equal(l.length, 3); assert.ok(l.every(m => m.message.length <= 4096)); assert.equal(l.map(m => m.message).join('').match(/a{3,}/g).join('').length, 9000); assert.ok(!gui().some(m => /chuyện kín|mã hoá đầu cuối/.test(m.message)));
});
test('nhóm đọc không hiện trong hộp thư Telegram; xoá chủ đề thì tạo lại; xoá nhóm thì thôi chép tới khi bật lại; tắt thì nghỉ', async () => {
  assert.equal(A.nick.t1.boQua(M.ai.get(nhom()), nhom()), true); const [k] = [...M.chuDe].find(([, t]) => t === 'An Vật Tư 2'); M.chuDe.delete(k); them('801', 'An Vật Tư 2', [['An', 'sau khi xoá chủ đề', 6000]]); await chep(); await chep(); assert.match(trong('An Vật Tư 2').at(-1).message, /sau khi xoá chủ đề/);
  const cu = nhom(); M.tin.delete(cu); M.ai.delete(cu); const goc = A.nick.t1.api; const inv = goc.sendMessage; goc.sendMessage = async () => { throw Object.assign(new Error('CHANNEL_PRIVATE'), { errorMessage: 'CHANNEL_PRIVATE' }); }; M.ai.set(cu, { className: 'Channel' }); them('801', 'An Vật Tư 2', [['An', 'mất nhóm', 6001]]); await chep(); goc.sendMessage = inv; assert.match(A.doc.loi, /bị xoá/); assert.equal(kho.get('doc.z2'), null); await chep(); assert.equal(kho.get('doc.z2'), null);
  assert.equal((await goi('doc', { acc: 'z2', bat: true })).st, 200); await doi(() => kho.get('doc.z2') && !A.doc.dang); assert.notEqual(nhom(), cu); assert.ok(trong('An Vật Tư 2').some(m => /anh ơi báo giá/.test(m.message)), 'nhóm mới có lại tin từ đầu');
  await goi('doc', { acc: 'z2', bat: false }); const n = gui().length; them('801', 'An Vật Tư 2', [['An', 'đang tắt', 6002]]); await chep(); assert.equal(gui().length, n);
});
