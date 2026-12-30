// Cùng một tin Zalo vào app bằng nhiều đường thì chỉ được hiện một lần, mà không được mất thứ gì của nó
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
import { Kho } from '../lib/kho.mjs';
import { Suu } from '../lib/suu.mjs';
import { Tep } from '../lib/tep.mjs';
import { GopTin } from '../lib/gop-tin.mjs';

const T = Date.now() - 30 * 864e5, C = 'z1:1:g1';
const mo = t => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'mmgop-')), kho = new Kho(d), tep = new Tep({ kho, dir: path.join(d, 'tep'), log() {} }), suu = new Suu({ kho, tep, dir: path.join(d, 'nho'), log() {} }), nk = [], gop = new GopTin({ kho, dir: path.join(d, 'luu-gop'), tep: path.join(d, 'tep'), nho: path.join(d, 'nho'), log: x => nk.push(x) }); gop.chua = 0;
  t.after(() => { try { kho.close(); } catch { /* đóng rồi */ } fs.rmSync(d, { recursive: true, force: true }); }); kho.q("INSERT INTO acc(id,kind,name) VALUES('z1','zalo','Zalo 1')").run(); kho.setConv({ acc: 'z1', zid: 'g1', type: 1, name: 'Nhóm công trường' }); kho.setConv({ acc: 'z1', zid: 'g2', type: 1, name: 'Nhóm khác' });
  const tin = (id, dt, kind, o = {}) => kho.add({ id: `z1:${id}`, conv: C, ts: T + dt, uid: o.self ? '1' : '9', who: o.self ? '' : 'An', kind, text: '', ...o }), con = (conv = C) => kho.q('SELECT id FROM msg WHERE conv=? ORDER BY ts,r').all(conv).map(m => m.id.slice(3)); return { d, kho, tep, suu, gop, tin, con, nk };
};
const tepThat = (d, r, i = 'x') => { const f = path.join(d, 'tep', `${r}-${i}.bin`); fs.writeFileSync(f, String(r)); return f; };

test('chữ, tệp, ảnh vào hai lần thì còn một, dòng ở lại nhận đủ mã, tệp, dấu sao, chữ đọc được', async t => {
  const { d, kho, tep, suu, gop, tin, con } = mo(t), S = { self: 1 };
  const a = tin('5001', 0, 'text', { ...S, text: 'Chốt giá  này nhé' }), a2 = tin('c1700000000001', -60, 'text', { ...S, text: 'Chốt giá này nhé', reply: { who: 'An', text: 'giá?', g: '4000' } }), a3 = tin('tg77', 400, 'text', { ...S, uid: '', text: 'Chốt giá này nhé', tg: 77 });
  const u = 'https://photo-stal-1.zdn.vn/aa/bb/8f3c0011223344556677.jpg', b = tin('5002', 60_000, 'photo', { ...S, x: { href: u, w: 1 } }), b2 = tin('c1700000060001', 59_000, 'photo', { ...S, x: { href: u.replace('stal-1', 'stal-22') + '?ky=1' } });
  const f = tin('5003', 120_000, 'file', { x: { name: 'BOQ.xlsx', size: 900, href: 'https://a.dlfl.vn/x/5003abcdefghijkl' } }), f2 = tin('tg80', 126_000, 'file', { uid: '', x: { name: 'BOQ.xlsx', size: 900 }, tg: 80 });
  const pf = tepThat(d, f2), pb = tepThat(d, b), pb2 = tepThat(d, b2); tep.ghi(f2, 0, { path: pf, name: 'BOQ.xlsx', size: 900, st: 'ok' }); tep.ghi(f, 0, { name: 'BOQ.xlsx', st: 'het' }); tep.ghi(b, 0, { path: pb, st: 'ok', size: 5 }); tep.ghi(b2, 0, { path: pb2, st: 'ok', size: 5 });
  kho.addChu(f2, 'cáp đồng trần'); kho.q('INSERT INTO sao(r,ts) VALUES(?,?)').run(a3, 5); kho.setCx(b2, '7', '❤', 'Bình'); kho.q("INSERT INTO luu(r,i,k,tg,off,len,sha,ts,chac,ro) VALUES(?,0,'k',9,0,900,'s',1,1,1)").run(f2);
  kho.q("INSERT INTO viec(id,title,st,src,r) VALUES('tl:1','Gửi BOQ','mo',?,?)").run(JSON.stringify([{ r: f2, conv: C, ts: 1 }, { r: a, conv: C }]), f2); kho.set('nhac', { quyet: [{ id: 'tl:1', src: [{ r: a2, conv: C }] }] }); kho.q("INSERT INTO chat(ts,role,text,src) VALUES(1,'a','ok',?)").run(JSON.stringify([{ r: b2, conv: C }]));
  suu.muc.kip(); assert.equal(await gop.chay('z1'), 4); assert.deepEqual(con(), ['5001', '5002', '5003']);
  const g = kho.q('SELECT m.tg,m.reply,g.cli,g.type FROM msg m LEFT JOIN goc g ON g.r=m.r WHERE m.r=?'), ga = g.get(a); assert.equal(ga.tg, 77); assert.equal(ga.cli, '1700000000001'); assert.equal(ga.type, 'webchat'); assert.equal(JSON.parse(ga.reply).g, '4000'); assert.equal(g.get(b).cli, '1700000060001'); assert.equal(g.get(f).tg, 80);
  assert.equal(kho.q('SELECT path FROM tep WHERE r=?').get(f).path, pf); assert.ok(fs.existsSync(pf)); assert.ok(fs.existsSync(pb)); assert.ok(!fs.existsSync(pb2), 'ảnh thừa trên máy chủ thì xoá'); assert.equal(kho.q('SELECT tg FROM luu WHERE r=?').get(f).tg, 9);
  assert.ok(kho.q('SELECT 1 FROM sao WHERE r=?').get(a)); assert.equal(kho.q('SELECT icon FROM cx WHERE r=?').get(b).icon, '❤'); assert.equal(kho.q('SELECT text FROM chu WHERE r=?').get(f).text, 'cáp đồng trần');
  const v = kho.q("SELECT src,r FROM viec WHERE id='tl:1'").get(); assert.equal(v.r, f); assert.deepEqual(JSON.parse(v.src).map(x => x.r), [f, a]); assert.equal(kho.get('nhac').quyet[0].src[0].r, a); assert.equal(JSON.parse(kho.q('SELECT src FROM chat').get().src)[0].r, b);
  for (const b of ['tep', 'luu', 'chu', 'sao', 'cx', 'goc', 'boc', 'ocr']) assert.equal(kho.q(`SELECT count(*) n FROM ${b} WHERE r NOT IN (SELECT r FROM msg)`).get().n, 0, b);
  assert.deepEqual(kho.timTin({ q: 'dong tran' }).map(m => m.r), [f]); assert.deepEqual(kho.timTin({ q: 'chot gia nay' }).map(m => m.r), [a]); kho.db.exec("INSERT INTO tim(tim) VALUES('integrity-check')");
  suu.muc.kip(); assert.deepEqual(suu.dem({ acc: 'z1' }), { anh: 1, tep: 1, link: 0, thoai: 0 }); assert.equal(kho.conv(C).n, 3);
  const [l] = fs.readdirSync(path.join(d, 'luu-gop')), L = gunzipSync(fs.readFileSync(path.join(d, 'luu-gop', l))).toString().trim().split('\n').map(x => JSON.parse(x)); assert.deepEqual(L.map(x => x.msg.id).sort(), ['z1:c1700000000001', 'z1:c1700000060001', 'z1:tg77', 'z1:tg80']); assert.equal(L.find(x => x.msg.id === 'z1:tg80').chu, 'cáp đồng trần'); assert.equal(fs.statSync(path.join(d, 'luu-gop', l)).mode & 0o77, 0);
  assert.equal(await gop.chay('z1'), 0); assert.equal(await gop.chay('z1', { het: true }), 0); assert.deepEqual(con(), ['5001', '5002', '5003']);
});

test('tin thoại: dòng ở lại có chữ bot chép thì không nhận dấu app đã nghe của dòng thừa, chưa có chữ thì nhận cả chữ lẫn dấu', async t => {
  const { kho, gop, tin } = mo(t), x = n => ({ x: { href: `https://voice-aac-dl.zdn.vn/abc/${n}123456789abcdef.aac`, dur: 5000 } }), a = tin('9101', 0, 'voice', x(1)), a2 = tin('tg301', 900, 'voice', { ...x(1), uid: '', tg: 301 }), b = tin('9102', 60_000, 'voice', x(2)), b2 = tin('tg302', 60_900, 'voice', { ...x(2), uid: '', tg: 302 });
  kho.addChu(a, 'bot chép'); for (const r of [a2, b2]) { kho.addChu(r, 'app nghe'); kho.q("INSERT INTO ocr(r,i,st,kq,ts) VALUES(?,0,'ok','\"\"',1)").run(r); } assert.equal(await gop.chay('z1'), 2); const chu = r => kho.q('SELECT text FROM chu WHERE r=?').get(r)?.text, dau = r => kho.q('SELECT st FROM ocr WHERE r=?').get(r)?.st;
  assert.equal(chu(a), 'bot chép'); assert.equal(dau(a), undefined); assert.equal(chu(b), 'app nghe'); assert.equal(dau(b), 'ok'); assert.equal(kho.q('SELECT count(*) n FROM ocr').get().n, 1);
});

test('hai tin khác nhau thì giữ cả hai, dù chữ giống nhau', async t => {
  const { kho, gop, tin, con } = mo(t), S = { self: 1 };
  tin('6001', 0, 'text', { ...S, text: 'ok' }); tin('c1700000000001', -50, 'text', { ...S, text: 'ok' }); tin('c1700000002001', 1950, 'text', { ...S, text: 'ok' }); // hai lần "ok" cách nhau hai giây, app chỉ có mã chính của lần đầu
  const c = tin('6002', 100_000, 'text', { ...S, text: 'vâng' }); kho.setGoc(c, { cli: '1700000100000' }); tin('c1700000099000', 99_000, 'text', { ...S, text: 'vâng' }); // mã phụ khác nhau
  tin('6003', 200_000, 'text', { text: 'dạ' }); tin('tg90', 200_300, 'text', { ...S, text: 'dạ', tg: 90 }); // khác người gửi
  tin('6004', 300_000, 'text', { text: 'dạ', tg: 100 }); tin('tg101', 300_300, 'text', { uid: '', text: 'dạ', tg: 101 }); // bot đã biết tin đó là số 100
  tin('6005', 400_000, 'text', { text: 'dạ anh' }); tin('tg102', 409_000, 'text', { uid: '', text: 'dạ anh', tg: 102 }); // cách nhau 9 giây
  kho.add({ id: 'z1:7001', conv: 'z1:1:g2', ts: T + 500_000, uid: '9', who: 'An', kind: 'text', text: 'chào' }); tin('tg103', 500_000, 'text', { uid: '', text: 'chào', tg: 103 }); // khác nhóm
  assert.equal(await gop.chay('z1'), 1); assert.deepEqual(con(), ['6001', 'c1700000002001', 'c1700000099000', '6002', '6003', 'tg90', '6004', 'tg101', '6005', 'tg102', 'tg103']);
});

test('ảnh từ Telegram không có địa chỉ để so: đủ số thì ghép theo thứ tự, lệch số thì để nguyên', async t => {
  const { kho, gop, tin, con } = mo(t), x = n => ({ x: { href: `https://p.zdn.vn/a/anh${n}${'0'.repeat(12)}.jpg` } });
  for (const n of [1, 2, 3]) { tin(`800${n}`, n * 500, 'photo', x(n)); tin(`tg20${n}`, n * 500 + 2000, 'photo', { uid: '', tg: 200 + n }); }
  for (const n of [4, 5]) tin(`800${n}`, 300_000 + n * 500, 'photo', x(n)); tin('tg204', 304_000, 'photo', { uid: '', tg: 204 });
  assert.equal(await gop.chay('z1'), 3); assert.deepEqual(con(), ['8001', '8002', '8003', '8004', '8005', 'tg204']); assert.deepEqual(kho.q("SELECT tg FROM msg WHERE id IN ('z1:8001','z1:8002','z1:8003') ORDER BY ts").all().map(m => m.tg), [201, 202, 203]);
});

test('tệp đang chuyển dở trong kho Telegram thì để lượt sau, và chừa mấy tin mới nhất', async t => {
  const { kho, gop, tin, con } = mo(t), S = { self: 1 };
  tin('9001', 0, 'text', { ...S, text: 'một' }); const b = tin('c1700000000001', 10, 'text', { ...S, text: 'một' }); kho.q("INSERT INTO luu(r,i,k,tg,off,len,sha,ts,chac,ro) VALUES(?,0,'k',9,0,900,'s',1,1,0)").run(b);
  assert.equal(await gop.chay('z1'), 0); kho.q('UPDATE luu SET ro=1').run(); gop.chua = 2; assert.equal(await gop.chay('z1'), 0); gop.chua = 0; assert.equal(await gop.chay('z1'), 1); assert.deepEqual(con(), ['9001']);
});

test('lấy tin cũ từ điện thoại xong thì xét lại cả những dòng cũ', async t => {
  const { gop, tin, con } = mo(t), S = { self: 1 }; tin('tg5', 0, 'text', { ...S, text: 'gửi rồi nha', tg: 5 }); assert.equal(await gop.chay('z1'), 0); tin('c1700000000009', 80, 'text', { ...S, text: 'gửi rồi nha' }); const p = gop.chay('z1'); assert.equal(await gop.chay('z1', { het: true }), 0, 'đang chạy thì xếp hàng'); assert.equal(await p, 0);
  for (let i = 0; i < 100 && con().length > 1; i++) await new Promise(s => setTimeout(s, 50)); assert.deepEqual(con(), ['c1700000000009']);
});
