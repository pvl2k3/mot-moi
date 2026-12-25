// Nhãn dán: gợi ý theo từ khoá của Zalo, bộ của Zalo và Telegram, hình động, gửi qua lại giữa Zalo và Telegram.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { dung } from '../server.mjs';
import { botGia } from './gia.mjs';
import { vaoGia, zaloGia } from './gia-zalo.mjs';
import { MayTg, nguoi } from './gia-tg.mjs';
import { fetchDan, soKhung, tgs, webm, webp } from './gia-dan.mjs';
import { hinhCua } from '../lib/dan-tg.mjs';
import { KhoDan } from '../lib/dan.mjs';

const ngu = ms => new Promise(r => setTimeout(r, ms)), doi = async (f, ms = 20000) => { for (const h = Date.now() + ms; ;) { const r = await f(); if (r) return r; if (Date.now() > h) throw new Error(`đợi quá lâu: ${f}`); await ngu(20); } };
let A, B, M, z2, U, ck, data, nk = [], hoiHinh = [];
const goi = async (k, b) => { const r = await fetch(`${U}/api/${k}`, { method: b === undefined ? 'GET' : 'POST', headers: { cookie: ck || '', ...(b === undefined ? {} : { 'content-type': 'application/json', 'x-mm': '1' }) }, body: b === undefined ? undefined : JSON.stringify(b) }); return { st: r.status, j: await r.json().catch(() => null), r }; };
const lay = async (p, c = ck) => { const r = await fetch(`${U}${p}`, { headers: { cookie: c || '' } }); return { st: r.status, k: r.headers.get('content-type'), b: Buffer.from(await r.arrayBuffer()) }; };
const xep = () => A.kho.q('SELECT COALESCE(max(id),0) n FROM gui').get().n, xong = async (k, n = 1) => { await doi(() => A.kho.q("SELECT count(*) n FROM gui WHERE id>? AND st IN ('xong','loi')").get(k).n === n); assert.deepEqual(A.kho.q("SELECT err FROM gui WHERE id>? AND st='loi'").all(k), []); }, cuoi = z => M.tin.get(z).at(-1), nd = m => m.media.document, co = (d, k) => d.attributes.find(a => a.className === k);
let dongA, dongV, yen, hot;

before(async () => {
  B = botGia(); data = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-dan-')); z2 = await zaloGia({ nguoi: { 40001: 'An Vật Tư', 40002: 'Bình Kho' }, nhom: { 88001: { ten: 'Nhóm Kho', truong: '40001', tv: ['40001', '70000'], cai: {} } } }); M = new MayTg(); M.them(nguoi('611', 'Hùng Thi Công'));
  dongA = M.dan1(99001, '👋', 'application/x-tgsticker', tgs(), { nho: webp('#fde047', 128), bo: 500 }); dongV = M.dan1(99002, '😂', 'video/webm', webm([.2, .6, 1], 1), { bo: 500 }); yen = M.dan1(99003, '👍', 'image/webp', webp('#4ade80'), { nho: webp('#4ade80', 128), bo: 500 }); hot = M.dan1(99100, '❤', 'image/webp', webp('#f43f5e'), { bo: 600 });
  const tien = M.dan1(99004, '👍', 'application/x-tgsticker', tgs(), { videoThumbs: [{ className: 'VideoSize', type: 'f', w: 512, h: 512, size: 5 }] });
  Object.assign(M.dan, { bo: [{ set: MayTg.bo1(500, 'Bộ vui', 4), ds: [dongA, dongV, yen, tien] }, { set: MayTg.bo1(501, 'Biểu tượng', 1, { emojis: true }), ds: [] }], gan: [yen, dongA], thich: [dongA], hot: [{ set: MayTg.bo1(600, 'Đang hot', 1), ds: [hot] }], tim: [dongV] });
  A = await dung({ data, bot: B.dir, port: 0, tele: null, claude: { co: false }, log: x => nk.push(String(x)), hoan: 0, nhip: 40, tep: { fetchFn: fetchDan }, dan: { fetchFn: async (u, o) => { hoiHinh.push(String(u)); return fetchDan(u, o); } }, zalo: vaoGia(z2), tg: { tao: M.tao, nghi: 0, env: { TG_API_ID: '1', TG_API_HASH: 'x'.repeat(32), TG_BOT_ID: '99' } } }); U = `http://127.0.0.1:${A.port}`; await A.xong;
  ck = (await goi('vao', { mk: 'mat-khau-thu' })).r.headers.get('set-cookie').split(';')[0]; assert.equal((await goi('dan/tg')).st, 400); assert.ok((await goi('dan/tu')).j.tu.includes('cảm ơn')); await goi('zalo/qr', { acc: 'z2', hieu: true }); await goi('set', { gui: true });
  await goi('tele/vao', {}); const tt = async a => (await goi('state')).j.accs.find(x => x.id === a)?.tt?.st; await doi(async () => (await tt('t1')) === 'qr'); M.quet(); await doi(async () => (await tt('t1')) === 'ok'); await A.nick.t1.dangNap; M.toi('611', { message: 'Chào anh', tu: '611' });
  await doi(() => A.nick.z2.tt.st === 'ok' && A.kho.conv('z2:1:88001') && A.kho.conv('t1:0:611') && A.nick.z2.muc?.mb);
});
after(async () => { await A.tat(); fs.rmSync(data, { recursive: true, force: true }); fs.rmSync(B.dir, { recursive: true, force: true }); });

test('Từ khoá và gợi ý lấy đúng của Zalo, hỏi một lần rồi nhớ', async () => {
  const k = (await goi('dan/tu')).j; assert.deepEqual(k, { max: 4, tu: ['cảm ơn', 'ok', 'xin chào'] }); await goi('dan/tu'); assert.equal(z2.lenh.filter(l => /suggest\/keywords$/.test(l[0])).length, 1);
  const g = (await goi(`dan/goiy?acc=z2&q=${encodeURIComponent('Cảm ơn')}`)).j.ds; assert.deepEqual(g, [101, 102, 103].map(id => ({ id, cate: 10, type: 7 }))); await goi(`dan/goiy?acc=z2&q=${encodeURIComponent('cảm ơn')}`); assert.equal(z2.lenh.filter(l => /suggest\/stickers$/.test(l[0])).length, 1); assert.equal(z2.cuoi('/api/message/sticker/suggest/stickers').keyword, 'cảm ơn');
  assert.deepEqual((await goi('dan/goiy?acc=z2&q=mua')).j.ds.map(s => s.id), [201, 202, 203]); assert.deepEqual((await goi('dan?acc=t1&q=meo')).j.ds.map(s => s.id), [201, 202, 203]);
});
test('Hỏi sẵn nhãn dán sau khi mở máy: ghi nhật ký có bao nhiêu, trong ngày không hỏi lại', async () => {
  const L = [], k = new KhoDan({ kho: A.kho, tep: A.tep, nick: () => A.nick, dir: path.join(data, 'dan'), fetchFn: fetchDan, log: x => L.push(x) }); await k.lamAm(); assert.match(L.at(-1), /sẵn sàng: 3 từ khoá, \d+ bộ Zalo, gợi ý thử 2 hình, Telegram \d+ bộ đã thêm/); const n = L.length, l = z2.lenh.length; await k.lamAm(); assert.equal(L.length, n); assert.equal(z2.lenh.length, l);
  const r = new KhoDan({ kho: A.kho, tep: A.tep, nick: () => ({}), dir: data, log: x => L.push(x) }); await r.lamAm(); assert.equal(L.length, n, 'chưa nối Zalo thì để lần sau');
});
test('Bộ của Zalo: bỏ bộ ẩn và bộ bị loại, hình đại diện chỉ lấy ở máy chủ của Zalo', async () => {
  assert.deepEqual((await goi('dan/bo')).j.ds, [{ id: 10, ten: 'Mèo mập', n: 2 }, { id: 11, ten: 'Gấu con', n: 1 }]); assert.deepEqual((await goi('dan/bo1?so=10')).j.ds, [301, 302].map(id => ({ id, cate: 10, type: 7 }))); const b = await lay('/n/z10'); assert.equal(b.st, 200); assert.equal(b.k, 'image/png'); assert.equal((await lay('/n/z11')).st, 404); assert.ok(!hoiHinh.some(u => u.includes('la.example')));
});
test('Nhãn dán Zalo chạy động thành ảnh động, đứng yên thì trả hình thường', async () => {
  const d = await lay('/s/101/d'); assert.equal(d.k, 'image/webp'); assert.equal(soKhung(d.b), 6); const y = await lay('/s/102/d'); assert.equal(y.k, 'image/png'); assert.equal((await lay('/s/404/d')).st, 404); const n = hoiHinh.length; await lay('/s/101/d'); assert.equal(hoiHinh.length, n); assert.equal((await lay('/s/101/d', '')).st, 401);
  assert.equal((await lay('/s/301/d')).st, 200); assert.equal(z2.lenh.filter(l => /sticker_detail$/.test(l[0]) && l[1].sid === 301).length, 0, 'đã biết nhịp từ bộ thì khỏi hỏi từng cái');
});
test('Bộ nhãn dán Zalo trả sẵn ảnh động webp: hiện động trong app, gửi sang Telegram vẫn động', async () => {
  const d = await lay('/s/38577/d'); assert.equal(d.k, 'image/webp'); assert.ok(soKhung(d.b) > 10); const ra = path.join(data, 'thu.gif'); execFileSync(process.execPath, ['--no-warnings', 'lib/tho-dan.mjs', JSON.stringify({ loai: 'w', vao: path.join(data, 'dan', '38577s'), ra, dang: 'gif', co: 240, nen: true })]); assert.ok(soKhung(fs.readFileSync(ra)) > 10);
  const k = xep(); await goi('gui', { id: 't1:0:611', dan: { id: 38577, cate: 10, type: 7 } }); await xong(k); const n = nd(cuoi('611')); assert.equal(n.mimeType, 'video/webm'); assert.equal(co(n, 'DocumentAttributeVideo').w, 512);
});
test('Bảng Telegram: yêu thích, gần đây, bộ đã thêm, bộ đang thịnh hành; bỏ bộ biểu tượng và nhãn dán phải trả tiền', async () => {
  const t = (await goi('dan/tg?acc=t1')).j; assert.deepEqual(t.gan.map(s => s.id), ['99001', '99003']); assert.deepEqual(t.bo, [{ id: '500', ten: 'Bộ vui', n: 4 }]); assert.deepEqual(t.hot, [{ id: '600', ten: 'Đang hot', n: 1 }]);
  assert.deepEqual((await goi('dan/tg/bo?acc=t1&so=500')).j.ds, [{ id: '99001', e: '👋', d: 1 }, { id: '99002', e: '😂', d: 1 }, { id: '99003', e: '👍' }]); assert.deepEqual((await goi('dan/tg/bo?so=600')).j.ds.map(s => s.id), ['99100']); assert.equal((await goi('dan/tg/bo?so=777')).st, 502);
  M.hoi.length = 0; assert.deepEqual((await goi(`dan/tg/tim?q=${encodeURIComponent('xin chào')}`)).j.ds.map(s => s.id), ['99002', '99001']); assert.deepEqual(M.hoi.sort(), ['xin chào', '👋'].sort()); M.hoi.length = 0; assert.deepEqual((await goi(`dan/tg/tim?q=${encodeURIComponent('❤️')}`)).j.ds.map(s => s.id), ['99100']); assert.deepEqual(M.hoi, ['❤']);
  for (const [p, k, n] of [['/n/99001', 'image/webp', 0], ['/n/99001/d', 'image/webp', 20], ['/n/99002', 'image/png', 0], ['/n/99002/d', 'image/webp', 20], ['/n/99003', 'image/webp', 0], ['/n/b500', 'image/webp', 0], ['/n/b600', 'image/webp', 0]]) { const r = await lay(p); assert.equal(r.st, 200, p); assert.equal(r.k, k, p); if (n) assert.ok(Math.abs(soKhung(r.b) - n) <= 1, `${p}: ${soKhung(r.b)} khung`); } assert.equal((await lay('/n/12345')).st, 404);
});
test('Mã tệp Telegram hết hạn thì tự hỏi lại rồi làm tiếp', async () => {
  M.han = 1; const k = xep(); assert.equal((await goi('gui', { id: 't1:0:611', dan: { tg: '99002', e: '😂' } })).st, 200); await xong(k); assert.equal(String(nd(cuoi('611')).id), '99002'); assert.equal(nd(cuoi('611')).fileReference[0], 1); assert.equal((await lay('/n/99100/d')).st, 200);
});
test('Gửi trong Telegram: nhãn dán Telegram đi thẳng, nhãn dán Zalo thành nhãn dán thật của Telegram', async () => {
  let k = xep(); await goi('gui', { id: 't1:0:611', dan: { tg: '99003', e: '👍' } }); await xong(k); assert.equal(String(nd(cuoi('611')).id), '99003'); const m = A.kho.q("SELECT kind,text,x FROM msg WHERE conv='t1:0:611' ORDER BY r DESC LIMIT 1").get(); assert.equal(m.kind, 'sticker'); assert.deepEqual(JSON.parse(m.x), { dn: '99003' });
  k = xep(); await goi('gui', { id: 't1:0:611', dan: { id: 101, cate: 10, type: 7 } }); await xong(k); let d = nd(cuoi('611')); assert.equal(d.mimeType, 'video/webm'); assert.ok(co(d, 'DocumentAttributeSticker') && co(d, 'DocumentAttributeVideo').w === 512); assert.ok(Number(d.size) < 256 * 1024); assert.equal(M.gui.forceDocument, undefined);
  k = xep(); await goi('gui', { id: 't1:0:611', dan: { id: 102, cate: 10, type: 7 } }); await xong(k); d = nd(cuoi('611')); assert.equal(d.mimeType, 'image/webp'); assert.equal(M.tepD.get(String(d.id)).b.toString('latin1', 8, 12), 'WEBP'); assert.equal(M.gui.forceDocument, true);
});
test('Nhãn dán Telegram gửi sang Zalo: động thành ảnh động, đứng yên thành ảnh, nhãn dán Zalo vẫn là nhãn dán', async () => {
  let k = xep(), n = z2.lenh.length; await goi('gui', { id: 'z2:0:40001', dan: { id: 101, cate: 10, type: 7 } }); await xong(k); assert.equal(z2.lenh.slice(n).find(l => l[0] === '/api/message/sticker')[1].stickerId, 101);
  k = xep(); await goi('gui', { id: 'z2:0:40001', dan: { tg: '99003' } }); await xong(k); assert.equal(z2.S.anhLen.at(-1).b.toString('latin1', 1, 4), 'PNG'); let m = A.kho.q("SELECT kind FROM msg WHERE conv='z2:0:40001' ORDER BY r DESC LIMIT 1").get(); assert.equal(m.kind, 'photo');
  k = xep(); await goi('gui', { id: 'z2:0:40001', dan: { tg: '99001' } }); await xong(k); const gui = z2.S.gifLen.at(-1).b; assert.equal(gui.toString('latin1', 0, 3), 'GIF'); assert.ok(soKhung(gui) > 10); assert.equal(gui.readUInt16LE(6), 320);
});
test('Nhãn dán người khác gửi trên Telegram: có hình, chuyển tiếp được, tin cũ chưa có mã thì tự bổ sung', async () => {
  const la = M.dan1(99500, '🎉', 'application/x-tgsticker', tgs([.9, .2, .4]), {}); M.toi('611', { message: '', tu: '611', media: { className: 'MessageMediaDocument', document: la } }); const m = await doi(() => A.kho.q("SELECT r,text,x FROM msg WHERE conv='t1:0:611' AND kind='sticker' AND self=0").get()); assert.equal(m.text, '🎉'); assert.deepEqual(JSON.parse(m.x), { dn: '99500', dk: 1 });
  A.kho.q("UPDATE msg SET x='{}' WHERE r=?").run(m.r); la.fileReference = Buffer.from([M.han]); const d = await lay(`/n/r${m.r}/d`); assert.equal(d.k, 'image/webp'); assert.ok(soKhung(d.b) > 10); assert.equal(JSON.parse(A.kho.q('SELECT x FROM msg WHERE r=?').get(m.r).x).dn, '99500'); assert.equal((await lay(`/n/r${m.r}`)).st, 200);
  let k = xep(); assert.deepEqual((await goi('chuyen', { r: [m.r], toi: ['t1:0:611'] })).j, { ok: true, n: 1 }); await xong(k); assert.equal(String(nd(cuoi('611')).id), '99500');
});
test('Bấm vào nhãn dán trong tin thì mở được cả bộ chứa nó, cả Zalo lẫn Telegram; cuộc đang ẩn thì không', async () => {
  M.toi('611', { message: '', tu: '611', media: { className: 'MessageMediaDocument', document: dongA } }); const m = await doi(() => A.kho.q("SELECT r FROM msg WHERE conv='t1:0:611' AND kind='sticker' AND self=0 AND x LIKE '%99001%'").get()), g = (await goi(`dan/cua?r=${m.r}`)).j; assert.equal(g.k, 'tg'); assert.equal(g.so, '500'); assert.equal(g.ten, 'Bộ vui'); assert.ok(g.ds.some(d => d.id === '99003')); assert.ok(!g.ds.some(d => d.id === '99004'));
  const z = A.kho.add({ id: 'z2:776', conv: 'z2:0:40001', ts: Date.now(), uid: '40001', who: 'An', kind: 'sticker', text: '', x: { sid: 101, cat: 10, st: 7 } }), h = (await goi(`dan/cua?r=${z}`)).j; assert.equal(h.k, 'dan'); assert.equal(h.so, '10'); assert.ok(h.ds.length > 0 && h.ds.every(d => d.cate === 10)); const chu = A.kho.add({ id: 'z2:775', conv: 'z2:0:40001', ts: Date.now(), uid: '40001', who: 'An', kind: 'text', text: 'a' }); assert.equal((await goi(`dan/cua?r=${chu}`)).st, 404);
  A.kho.q("UPDATE conv SET kin=1 WHERE id='t1:0:611'").run(); assert.equal((await goi(`dan/cua?r=${m.r}`)).st, 403); A.kho.q("UPDATE conv SET kin=0 WHERE id='t1:0:611'").run();
});
test('Chuyển nhãn dán Zalo sang Telegram, sai mã thì báo, tắt gợi ý thì nhớ', async () => {
  const r = A.kho.add({ id: 'z2:777', conv: 'z2:0:40001', ts: Date.now(), uid: '40001', who: 'An', kind: 'sticker', text: '', x: { sid: 103, cat: 10, st: 7 } }), k = xep(); await goi('chuyen', { r: [r], toi: ['t1:0:611'] }); await xong(k); assert.equal(nd(cuoi('611')).mimeType, 'video/webm');
  assert.equal((await goi('gui', { id: 'z2:0:40001', dan: { tg: 'x' } })).st, 400); assert.equal((await goi('gui', { id: 'z2:0:40001', dan: {} })).st, 400); assert.equal((await goi('state')).j.set.goidan, true); await goi('set', { goidan: false }); assert.equal((await goi('state')).j.set.goidan, false);
});
test('Dọn hình lâu không dùng, giữ hình đứng yên của Zalo', () => { const d = path.join(data, 'dan'), K = fs.readdirSync(d); assert.ok(!K.some(f => f.endsWith('.part'))); assert.equal(hinhCua('Cảm ơn anh'), '🙏'); assert.equal(hinhCua('sợ quá'), '😱'); assert.equal(hinhCua('số 5'), ''); });
