// Mất kết nối rồi nối lại thì tin tới trong lúc đứt phải về đủ; đường nối chết ngầm thì app tự biết.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { dung } from '../server.mjs';
import { canhSong, latToi } from '../lib/bu.mjs';
import { botGia, PNG } from './gia.mjs';
import { vaoGia, zaloGia } from './gia-zalo.mjs';
import { moCong } from './gia-cong.mjs';

const ngu = ms => new Promise(r => setTimeout(r, ms)), doi = async (f, ms = 8000) => { const t = Date.now(); for (;;) { const r = await f(); if (r) return r; if (Date.now() - t > ms) throw new Error('đợi quá lâu: ' + f); await ngu(15); } };
let A, B, C, U, ck, data, z1, z2; const nk = [], AN = 'z2:0:40001', KHO = 'z2:1:88001';
const goi = async (k, b) => { const r = await fetch(`${U}/api/${k}`, { method: b === undefined ? 'GET' : 'POST', headers: { cookie: ck, ...(b === undefined ? {} : { 'content-type': 'application/json', 'x-mm': '1' }) }, body: b === undefined ? undefined : JSON.stringify(b) }); return { st: r.status, j: await r.json().catch(() => null), r }; };
const tin = (id, uid, content, ts, g = '') => ({ type: g ? 1 : 0, threadId: g || uid, isSelf: false, data: { msgId: String(id), cliMsgId: `17${id}`, uidFrom: uid, dName: 'An Vật Tư', ts: String(ts), msgType: 'webchat', content } });
/** Máy chủ Zalo giả: trả các tin sau mã đã cho, mỗi trang 2 tin, như máy chủ thật trả từng trang */
const mayChu = (L, kho) => { const hoi = []; L.requestOldMessages = (loai, id = null) => { hoi.push([loai, id]); setTimeout(() => { const ds = kho.filter(m => m.type === loai), i = ds.findIndex(m => m.data.msgId === id); L.emit('old_messages', id ? ds.slice(i + 1, i + 3) : ds.slice(0, 1), loai); }, 5); }; return hoi; };

before(async () => {
  B = botGia(); data = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-'));
  z1 = await zaloGia({ toi: '555', ten: 'Chủ Nick Thử', nguoi: { 900: 'Hoà' }, nhom: {} }); z2 = await zaloGia({ nguoi: { 40001: 'An Vật Tư' }, nhom: { 88001: { ten: 'Nhóm Kho', truong: '40001', tv: ['40001', '70000'], cai: {} } } });
  A = await dung({ data, bot: B.dir, port: 0, tele: null, claude: { co: false }, log: x => nk.push(x), hoan: 0, nhip: 40, cong: { cho: 40, xa: 80 }, tep: { fetchFn: async () => new Response(PNG, { headers: { 'content-type': 'image/png' } }) }, zalo: vaoGia(z2) }); U = `http://127.0.0.1:${A.port}`; await A.xong;
  ck = (await goi('vao', { mk: 'mat-khau-thu' })).r.headers.get('set-cookie').split(';')[0]; C = await moCong(B.dir, z1); Object.assign(A.nick.z2, { choBu: 20, tuyBu: { nghi: 5, han: 200 } });
  z2.hoi = mayChu(z2.L, []); await goi('zalo/qr', { acc: 'z2', hieu: true }); await doi(() => A.nick.z2.tt.st === 'ok' && A.kho.conv(KHO) && A.nick.z1?.tt.st === 'ok');
});
after(async () => { await A.tat(); await C.tat(); fs.rmSync(data, { recursive: true, force: true }); fs.rmSync(B.dir, { recursive: true, force: true }); });

test('nick mới nối lần đầu, chưa có tin nào: hỏi tin gần đây như trước', async () => {
  await doi(() => z2.hoi.length >= 2); assert.deepEqual(z2.hoi, [[0, null], [1, null]]);
});

test('Zalo QR đứt rồi nối lại: lật tới từ tin cuối người khác gửi, về đủ, tính là chưa đọc, không lặp', async () => {
  const t = Date.now() - 20 * 6e4, k = [tin(501, '40001', 'tin cuối trước khi đứt', t), tin(601, '40001', 'trong nhóm trước khi đứt', t + 1000, '88001')]; for (const m of k) z2.L.emit('message', m);
  await doi(() => A.kho.conv(KHO).unread === 1); A.kho.q('UPDATE conv SET unread=0').run();
  // đường nghe tin đã chết nhưng chủ vẫn gửi được: tin mình gửi không được làm mốc
  z2.L.emit('message', { type: 0, threadId: '40001', isSelf: true, data: { msgId: '509', cliMsgId: '1', uidFrom: z2.toi, ts: String(t + 15 * 6e4), msgType: 'webchat', content: 'mình gửi lúc đứt' } });
  k.push(...[502, 503, 504, 505, 506].map((id, i) => tin(id, '40001', `sót ${i + 1}`, t + (i + 1) * 6e4)), tin(602, '40001', 'sót trong nhóm', t + 2 * 6e4, '88001')); const hoi = mayChu(z2.L, k);
  z2.L.emit('connected'); await doi(() => A.kho.q("SELECT 1 FROM msg WHERE id='z2:602'").get()); await ngu(120);
  assert.deepEqual(hoi[0], [0, '501']); assert.ok(hoi.every(h => h[1] !== null), 'nối lại thì không hỏi mò'); assert.deepEqual(hoi.filter(h => h[0] === 1)[0], [1, '601']);
  assert.equal(A.kho.q("SELECT count(*) n FROM msg WHERE conv=? AND text LIKE 'sót %'").get(AN).n, 5); assert.equal(A.kho.q("SELECT count(*) n FROM msg WHERE conv=?").get(AN).n, 7); assert.equal(A.kho.conv(KHO).unread, 1); assert.equal(A.kho.conv(AN).unread, 5);
  const n = A.kho.q('SELECT count(*) n FROM msg').get().n; z2.L.emit('connected'); await ngu(200); assert.equal(A.kho.q('SELECT count(*) n FROM msg').get().n, n, 'nối lại lần nữa không thêm tin trùng');
});

test('Zalo không trả lời lúc xin bù thì thôi, không treo', async () => {
  const L = new EventEmitter(); L.requestOldMessages = () => {}; assert.equal(await latToi(L, { 0: { id: '1' }, 1: { id: '2' } }, { han: 30, nghi: 1 }), 0); assert.equal(L.listenerCount('old_messages'), 0);
  L.requestOldMessages = () => { throw new Error('chưa nối'); }; assert.equal(await latToi(L, { 0: { id: '1' } }, { han: 30 }), 0);
  let so = 0; L.requestOldMessages = (t, id) => setTimeout(() => { so++; L.emit('old_messages', [tin(Number(id) + 1, '1', 'x', 1000 + so)], t); }, 1); await latToi(L, { 0: { id: '1' } }, { nghi: 1, toiDa: 4 }); assert.equal(so, 4, 'có chặn số trang');
});

test('Zalo 1 nối lại: nhờ bot lấy bù từ tin cuối, không chỉ 3 phút', async () => {
  const f = path.join(B.dir, 'data', 'lay-bu-ngay.txt'); fs.rmSync(f, { force: true }); A.nick.z1.choBu = 40; const t = Date.now() - 17 * 6e4; A.kho.q("DELETE FROM msg WHERE id LIKE 'z1:%' AND ts>?").run(t);
  B.dong('todo-inbound.jsonl', { msgId: '7788', zaloId: '900', type: 0, uidFrom: '900', dName: 'Hoà', isSelf: false, ts: t, content: 'tin cuối của Zalo 1', msgType: 'webchat' }); await doi(() => A.kho.q("SELECT 1 FROM msg WHERE id='z1:7788'").get());
  C.noi(); await ngu(120); assert.ok(!fs.existsSync(f), 'đang nối tốt thì không nhờ gì'); C.dut(); await doi(() => A.nick.z1.tt.st === 'dut'); C.noi(); await doi(() => fs.existsSync(f)); const p = Number(fs.readFileSync(f, 'utf8')); assert.ok(p >= 22 && p <= 24, `xin ${p} phút`); assert.equal(A.nick.z1.tt.st, 'ok');
});

test('đường nối chết ngầm: từng trả lời mà nay im thì cắt; chưa trả lời lần nào thì không cắt nhầm', async () => {
  const mo = traLoi => { const ws = Object.assign(new EventEmitter(), { readyState: 1, goi: 0, cat: 0, tl: traLoi, ping() { ws.goi++; if (ws.tl) setTimeout(() => ws.emit('pong'), 1); }, terminate() { ws.cat++; ws.readyState = 3; } }); return ws; }, o = { nhip: 10, im: 60 }; let song = 0, chet = 0;
  const a = mo(true), La = { ws: a }, b = mo(false), Lb = { ws: b }; canhSong(La, { ...o, song: () => song++, chet: () => chet++ }); const thoi = canhSong(Lb, o); await ngu(200); assert.equal(a.cat, 0); assert.equal(song, 1); assert.ok(a.goi > 3);
  a.tl = false; await doi(() => a.cat === 1, 2000); assert.equal(chet, 1); const g = a.goi; await ngu(60); assert.equal(a.goi, g, 'cắt rồi thì thôi gọi'); assert.equal(b.cat, 0); assert.ok(b.goi > 3); thoi(); const h = b.goi; await ngu(60); assert.equal(b.goi, h); canhSong({ ws: {} }); canhSong({});
});

test('đường nối còn đáp nhịp gọi thử mà máy chủ thôi trả lời lệnh thì cắt; còn trả lời hoặc chưa đủ căn cứ thì để yên', async () => {
  const o = { nhip: 10, im: 80, imKhung: 60, nghi: 5 }, mo = () => { const w = new EventEmitter(); Object.assign(w, { readyState: 1, cat: 0, ping: () => setImmediate(() => w.emit('pong')), terminate: () => { w.readyState = 3; w.cat++; } }); return w; };
  const a = mo(), ly = []; let n = 0; canhSong({ ws: a }, { ...o, hoi: () => { n++; return Promise.reject(new Error('Zalo không trả lời lệnh 563')); }, chet: (ms, l, t) => ly.push([ms >= 60, l, t >= 60]) }); await doi(() => a.cat === 1, 2000); assert.equal(n, 2, 'hỏi hai lần mới kết luận'); assert.deepEqual(ly, [[true, 'lenh', true]]); await ngu(80); assert.equal(n, 2, 'cắt rồi thì thôi hỏi');
  const b = mo(); let k = 0; const tb = canhSong({ ws: b }, { ...o, hoi: () => { k++; return Promise.resolve(); } }), c = mo(), tc = canhSong({ ws: c }, { ...o, hoi: () => null }), d = mo(); let v = 0; const td = canhSong({ ws: d }, { ...o, hoi: () => { v++; return Promise.reject(new Error('x')); } }), th = setInterval(() => d.emit('message', Buffer.alloc(9)), 15), e = mo(); let q = 0; const te = canhSong({ ws: e }, { ...o, nghi: 20, hoi: () => { if (!q++) setTimeout(() => e.emit('message', Buffer.alloc(9)), 5); return Promise.reject(new Error('x')); }, imKhung: 200 });
  await ngu(300); assert.equal(b.cat, 0); assert.ok(k >= 2 && k <= 6, `hỏi thưa thôi: ${k}`); assert.equal(c.cat, 0); assert.deepEqual([d.cat, v], [0, 0], 'đang có tin về thì khỏi hỏi'); assert.equal(e.cat, 0, 'có khung về trong lúc hỏi thì đường còn sống'); clearInterval(th); for (const f of [tb, tc, td, te]) f();
});
