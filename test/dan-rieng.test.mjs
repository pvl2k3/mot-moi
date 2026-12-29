// Bộ nhãn dán riêng hoặc trả phí của Zalo: chỉ không gửi khi biết chắc tài khoản chưa có bộ đó, còn chỗ nào chưa rõ thì gửi như thường và không bắt ai đợi lâu.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { dung } from '../server.mjs';
import { botGia, PNG } from './gia.mjs';
import { vaoGia, zaloGia } from './gia-zalo.mjs';
import { moCong } from './gia-cong.mjs';
import * as DAN from '../lib/dan.mjs';

const { KhoDan, docBoCo } = DAN, ngu = ms => new Promise(r => setTimeout(r, ms)), doi = async (f, ms = 15000) => { const t = Date.now(); for (;;) { const r = await f(); if (r) return r; if (Date.now() - t > ms) throw new Error('đợi quá lâu: ' + f); await ngu(20); } };
const BO = [{ id: 10, name: 'Mèo mập' }, { id: 12, name: 'Bộ tắt', is_hidden: 1 }, { id: 15, name: 'Bộ cũ', is_hidden: 5 }, { id: 16, name: 'Bộ có giá', price: 1 }, { id: 60, name: 'Gói A', is_hidden: 6 }, { id: 61, name: 'Gói B', is_hidden: 6 }, { id: 70, name: 'Bộ riêng', is_hidden: 7 }].map(b => ({ totalImage: 2, iconUrl: 'https://zalo-api.zadn.vn/thu/bia.png', ...b }));
const LY = /riêng hoặc trả phí của Zalo mà tài khoản này chưa có, nên app không gửi/, DS = '/api/message/sticker/personalized/list', GUI = /\/api\/(message|group)\/sticker$/, fetchFn = async u => (/bo\.json/.test(u) ? Response.json(BO) : new Response(PNG, { headers: { 'content-type': 'image/png' } }));
let A, B, C, U, ck, data, z1, z2; const nk = [], goi = async (k, b) => { const r = await fetch(`${U}/api/${k}`, { method: b ? 'POST' : 'GET', headers: { cookie: ck || '', ...(b ? { 'content-type': 'application/json', 'x-mm': '1' } : {}) }, body: b && JSON.stringify(b) }); return { st: r.status, j: await r.json().catch(() => null), r }; };
const so = z => z.lenh.filter(l => GUI.test(l[0])).length, hoi = z => z.lenh.filter(l => l[0] === DS).length, xong = id => doi(() => { const g = A.kho.q('SELECT st,err FROM gui WHERE id=?').get(id); return ['xong', 'loi'].includes(g.st) && g; }), dan = (cate, id = 900) => ({ id, cate, type: 7 });
/** Gửi thẳng một nhãn dán: 'xong' hoặc lời báo lỗi, kèm số mili giây */
const gui = async (conv, cate) => { const t = Date.now(), z = conv[1] === '1' ? z1 : z2, n = so(z), g = await xong((await goi('gui', { id: conv, dan: dan(cate) })).j.id); assert.equal(so(z) - n, g.st === 'xong' ? 1 : 0); return { ra: g.st === 'xong' ? 'xong' : g.err, ms: Date.now() - t }; }, X = 'z2:0:40001', Y = 'z1:0:90000';
before(async () => {
  B = botGia(); data = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-')); z1 = await zaloGia({ toi: '55500', ten: 'Chủ Nick Thử', nguoi: { 90000: 'Chú Hoà' } }); z2 = await zaloGia({ nguoi: { 40001: 'An', 40002: 'Bình' } }); Object.assign(z2.S.dan, { co: { sticker_cates: [10, { id: 61 }] }, loai: { 80: 7, 90: 0 }, tim: [[201, 10], [202, 60], [203, 61], [204, 70]], tu: { ok: [[301, 60], [302, 10]] }, bo: { 10: ['', [1, 2]], 60: ['', [3]], 61: ['', [4]] } });
  A = await dung({ data, bot: B.dir, port: 0, tele: null, claude: { co: false }, log: s => nk.push(String(s)), hoan: 0, nhip: 40, cong: { cho: 40, xa: 80 }, tep: { fetchFn }, dan: { fetchFn }, zalo: vaoGia(z2) }); U = `http://127.0.0.1:${A.port}`; await A.xong;
  ck = (await goi('vao', { mk: 'mat-khau-thu' })).r.headers.get('set-cookie').split(';')[0]; C = await moCong(B.dir, z1); const n = A.nick.z2; n.nghiNhom = n.nghiAnh = 5; await goi('zalo/qr', { acc: 'z2', hieu: true }); await goi('set', { gui: true }); await doi(() => n.tt.st === 'ok' && n.muc?.mb && A.nick.z1?.tt.st === 'ok' && A.kho.conv(X)); if (!A.kho.conv(Y)) A.kho.setConv({ acc: 'z1', zid: '90000', type: 0, name: 'Chú Hoà' });
});
after(async () => { await A.tat(); await C?.tat(); fs.rmSync(data, { recursive: true, force: true }); fs.rmSync(B.dir, { recursive: true, force: true }); });

test('chỉ bộ loại 6, 7 mà tài khoản chưa có mới không gửi; bộ thường, bộ đã có, bộ không rõ vẫn đi', async () => {
  assert.equal((await goi('dan/bo?acc=z2')).j.ds.length, 2); await doi(async () => (await goi('dan/bo?acc=z2')).j.cam.length); const r = []; for (const c of [10, 12, 15, 16, 61, 81, 90, 0, 60, 70, 80]) r.push([c, (await gui(X, c)).ra]);
  assert.deepEqual(r.slice(0, 8), [10, 12, 15, 16, 61, 81, 90, 0].map(c => [c, 'xong'])); for (const [c, ra] of r.slice(8)) assert.match(ra, LY, `bộ ${c}`);
});
test('chuyển tiếp, hẹn giờ và gửi lại cũng theo đúng luật đó', async () => {
  const cuoi = () => A.kho.q('SELECT max(id) n FROM gui').get().n, tin = (id, cat) => A.kho.add({ id: `z2:${id}`, conv: X, ts: Date.now(), uid: '40001', who: 'An', kind: 'sticker', text: '', x: { sid: id, cat, st: 7 } });
  for (const [cat, id, dc] of [[61, 811, true], [60, 812, false]]) { const n = so(z2), k = cuoi(); await goi('chuyen', { r: [tin(id, cat)], toi: ['z2:0:40002'] }); await doi(() => cuoi() > k); const g = await xong(cuoi()); assert.equal(g.st, dc ? 'xong' : 'loi'); assert.equal(so(z2) - n, dc ? 1 : 0); if (!dc) assert.match(g.err, LY); }
  const h = (await goi('gui', { id: X, dan: dan(60), at: Date.now() + 6e4 })).j; assert.ok(h.id); await goi('hen/doi', { id: h.id }); assert.match((await xong(h.id)).err, LY); await goi('gui/lai', { id: h.id }); await ngu(60); assert.match((await xong(h.id)).err, LY);
  z2.S.dan.co = { sticker_cates: [10, 60, 61] }; const kd = Date.now; Date.now = () => kd() + 61_000; try { await goi('gui/lai', { id: h.id }); await ngu(60); assert.equal((await xong(h.id)).st, 'xong', 'vừa thêm bộ trên điện thoại thì gửi lại là được'); } finally { Date.now = kd; } z2.S.dan.co = { sticker_cates: [10, 61] };
});
test('tìm, gợi ý, mở cả bộ và danh sách vừa dùng: chỉ giấu bộ chắc chắn không dùng được', async () => {
  const kd = Date.now; Date.now = () => kd() + 2 * 36e5; try { await goi('dan/bo?acc=z2'); await ngu(80); const cam = (await goi('dan/bo?acc=z2')).j.cam.sort(); assert.deepEqual(cam, [60, 70, 80]); assert.deepEqual((await goi('dan?acc=z2&q=meo')).j.ds.map(s => s.id), [201, 203]); assert.deepEqual((await goi('dan/goiy?acc=z2&q=ok')).j.ds.map(s => s.id), [302]); } finally { Date.now = kd; }
  assert.deepEqual((await goi('dan?acc=z1&q=meo')).j.ds.map(s => s.id), [201, 202, 203, 204], 'chưa biết Zalo 1 có bộ nào thì bày hết'); assert.deepEqual((await goi('dan/bo?acc=z1')).j.cam, []); assert.equal((await goi('dan/bo1?so=61&acc=z2')).j.ds.length, 1); assert.equal((await goi('dan/bo1?so=60&acc=t1')).j.ds.length, 1);
  const m = await goi('dan/bo1?so=60&acc=z2'); assert.equal(m.st, 403); assert.match(m.j.loi || m.j.error || JSON.stringify(m.j), /chưa có, nên app không mở ra để gửi/); assert.equal((await goi(`dan/cua?r=${A.kho.q("SELECT r FROM msg WHERE id='z2:812'").get().r}`)).st, 403); assert.equal((await goi(`dan/cua?r=${A.kho.q("SELECT r FROM msg WHERE id='z2:811'").get().r}`)).st, 200);
});
test('Zalo 1: bot chưa có lệnh hỏi thì gửi ngay như trước, có lệnh rồi mới xét', async () => {
  z1.S.dan.co = { sticker_cates: [10] }; const n = hoi(z1), g = await gui(Y, 60); assert.equal(g.ra, 'xong'); assert.ok(g.ms < 900, `${g.ms} ms`); assert.equal(hoi(z1), n); await C.tat(); await doi(() => A.nick.z1.tt.st === 'dut'); C = await moCong(B.dir, z1, ['mmDanToi']); await doi(() => A.nick.z1.tt.st === 'ok'); assert.match((await gui(Y, 70)).ra, LY); assert.equal((await gui(Y, 10)).ra, 'xong'); assert.equal((await gui(Y, 60)).ra, 'xong', 'bộ đã gửi được một lần thì không chặn nữa');
});

/* ---- phần xét, thử riêng với giờ giấc và câu trả lời tuỳ ý ---- */
const rieng = (api = {}, o = {}) => { const kv = o.kv || {}, L = [], N = { z2: { acc: 'z2', uid: '70000', tt: { st: 'ok' }, api: { getStickerCategories: async () => ({ dataUrl: 'https://zalo-api.zadn.vn/thu/bo.json' }), getStickerCategoryInfo: async id => ({ id, is_hidden: 0 }), ...api } } }; return { kv, L, N, k: new KhoDan({ kho: { get: x => kv[x], set: (x, v) => { kv[x] = v; }, q: () => ({ all: ts => (o.tin || []).filter(m => (m.ts ?? 1) < ts) }) }, nick: () => N, dir: data, fetchFn, log: s => L.push(s) }) }; };
test('danh sách bộ trống, dạng lạ, lỗi hay toàn số lạ đều là chưa biết: không giấu, không chặn', async () => {
  for (const [ten, f] of [['trống', () => ({ sticker_cates: [] })], ['dạng lạ', () => ({ cates: { a: 1 } })], ['chữ', () => 'ok'], ['không có gì', () => null], ['có mục không đọc được', () => ({ sticker_cates: [10, { ten: 'x' }] })], ['toàn số lạ', () => ({ sticker_cates: [555001, 555002] })], ['lỗi', () => { throw new Error('không cho'); }]]) { let n = 0; const { k } = rieng({ mmDanToi: async () => { n++; return f(); } }); await k.boZalo(); assert.equal(await k.cam(60, 'z2'), false, ten); assert.equal(k.boCam('z2').size, 0, ten); assert.ok(n >= 1, ten); }
  const { k, kv } = rieng({ mmDanToi: async () => ({ sticker_cates: [] }) }, { kv: { 'z2.bodan': { uid: '70000', l: [10, 61] } } }); await k.boZalo(); assert.deepEqual([await k.cam(60, 'z2'), await k.cam(61, 'z2')], [true, false], 'từng thấy có bộ rồi thì theo lần thấy đó'); kv['z2.bodan'].uid = '1'; const s = rieng({ mmDanToi: async () => ({ sticker_cates: [] }) }, { kv }); await s.k.boZalo(); assert.equal(await s.k.cam(60, 'z2'), false, 'lần thấy đó là của tài khoản khác');
});
test('Zalo trả lời chậm: bộ thường không đợi, bộ cần xét đợi nhiều nhất một giây rưỡi rồi cho đi', async () => {
  const { k } = rieng({ mmDanToi: () => ngu(4000).then(() => ({ sticker_cates: [10] })), getStickerCategoryInfo: () => new Promise(() => {}) }); await k.boZalo(); let t = Date.now(); assert.equal(await k.cam(10, 'z2'), false); assert.ok(Date.now() - t < 50); t = Date.now(); assert.equal(await k.cam(60, 'z2'), false); const d = Date.now() - t; assert.ok(d > 1400 && d < 1900, `${d} ms`); t = Date.now(); assert.deepEqual(k.loc([{ id: 1, cate: 60 }], 'z2'), [{ id: 1, cate: 60 }]); assert.ok(Date.now() - t < 50); await ngu(2700); assert.equal(await k.cam(60, 'z2'), true, 'câu trả lời tới sau thì lần sau dùng'); assert.equal(await k.cam(60, 'z9'), false);
});
test('nhật ký một dòng: mấy bộ theo từng loại, danh sách có hình dạng gì, không ghi số bộ nào', async () => {
  const { k, L, N } = rieng({ mmDanToi: async () => ({ sticker_cates: [{ id: 10, name: 'Mèo mập' }, { id: 61, name: 'Gói B' }] }) }); N.z1 = { acc: 'z1', uid: '5', tt: { st: 'ok' }, api: {} }; await k.doBo(); assert.equal(L.at(-1), '[nhãn dán] bộ của Zalo theo loại is_hidden: 0: 2, 1: 1, 5: 1, 6: 2, 7: 1. Bộ đang có: z2 2 bộ (theo loại 0: 1, 6: 1), sticker_cates, mỗi mục là {id,name}; z1 chưa có lệnh hỏi'); const n = L.length; await k.doBo(); assert.equal(L.length, n, 'mỗi lần mở app một dòng');
  assert.equal(docBoCo({ items: [1], total: 3 }).dang, 'dạng lạ: {items,total}'); assert.equal(docBoCo({ 123456: 1 }).dang, 'dạng lạ: {số}'); assert.equal(docBoCo([5, '6']).l.size, 2);
});
test('danh sách bộ có mục lạ: vẫn không chặn, nhật ký ghi đọc được mấy bộ, mục lạ là gì, và bộ chính chủ từng gửi có nằm trong đó không', async () => {
  const d = docBoCo({ sticker_cates: [10, 0, -1, 61, 'x', { ten: 'y' }] }); assert.equal(d.l, null); assert.deepEqual([...d.doc], [10, 61]); assert.equal(d.dang, 'sticker_cates, mỗi mục là number, có mục không đọc được số bộ (số 0: 1, số âm: 1, string: 1, {ten}: 1)');
  const m = (cat, self = 1, conv = 'z2:0:1') => ({ conv, self, x: JSON.stringify({ sid: 1, cat }) }), hoi = [], tin = [m(10), m(10), m(60), m(61), m(81), m(70, 0), m(70, 1, 'z1:0:1'), { conv: 'z2:0:1', self: 1, x: '{}' }], { k, L, kv } = rieng({ mmDanToi: async () => ({ sticker_cates: [0, 10, 61] }), getStickerCategoryInfo: async id => { hoi.push(id); return { id, is_hidden: 7 }; } }, { tin });
  await k.doBo(); assert.match(L.at(-2), /z2 2 bộ \(theo loại 0: 1, 6: 1\), sticker_cates, mỗi mục là number, có mục không đọc được số bộ \(số 0: 1\)$/); assert.equal(L.at(-1), '[nhãn dán] z2 từng tự gửi 4 bộ (loại 0: 1, loại 6: 2, loại 7: 1), trong đó ngoài danh sách đang có: loại 6: 1, loại 7: 1'); assert.deepEqual(hoi, [81], 'chỉ hỏi bộ chưa biết loại'); assert.equal(await k.cam(60, 'z2'), false, 'còn mục lạ thì không chặn');
  const n = L.length; k.daDo.clear(); await k.doBo(); assert.equal(L.length, n + 1, 'phần so lại chỉ làm một lần'); assert.ok(kv['z2.sodan']);
});
test('bộ mà chính chủ từng gửi được, kể cả từ điện thoại, thì không chặn dù danh sách của Zalo thiếu bộ đó', async () => {
  const bon = o => rieng({ mmDanToi: async () => ({ sticker_cates: [10] }) }, o), tin = [...Array.from({ length: 2500 }, (_, i) => ({ ts: 9000 - i, conv: 'z2:0:1', self: 0, x: '{"cat":61}' })), { ts: 5, conv: 'z2:0:1', self: 1, x: '{"sid":3,"cat":60}' }, { ts: 4, conv: 'z1:0:1', self: 1, x: '{"sid":3,"cat":70}' }];
  const a = bon({}), b = bon({ tin }); for (const { k } of [a, b]) { await k.boZalo(); await k.boCo('z2'); } assert.equal(b.k.boCam('z2').size, 0, 'chưa đọc xong kho thì chưa giấu gì');
  assert.deepEqual([await a.k.cam(60, 'z2'), await b.k.cam(60, 'z2'), await b.k.cam(61, 'z2'), await b.k.cam(70, 'z2')], [true, false, true, true]); assert.deepEqual([...a.k.boCam('z2')].sort(), [60, 61, 70]); assert.deepEqual([...b.k.boCam('z2')].sort(), [61, 70]);
});
