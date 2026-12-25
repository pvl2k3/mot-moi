// Mục lục ảnh, tệp, link phải luôn khớp với bảng tin, và các câu hỏi chạy thường xuyên không được dò cả bảng tin
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Worker } from 'node:worker_threads';
import { DatabaseSync } from 'node:sqlite';
import { Kho } from '../lib/kho.mjs';
import { Suu } from '../lib/suu.mjs';
import { Tep } from '../lib/tep.mjs';
import { TheZalo } from '../lib/the-zalo.mjs';

const T = Date.now() - 5 * 864e5;
const mo = t => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'mmmuc-')), kho = new Kho(d), tep = new Tep({ kho, dir: path.join(d, 'tep'), log() {} }), suu = new Suu({ kho, tep, dir: path.join(d, 'nho'), log() {} }); t.after(() => { try { kho.close(); } catch { /* đóng rồi */ } fs.rmSync(d, { recursive: true, force: true }); }); kho.q("INSERT OR IGNORE INTO acc(id,kind,name) VALUES('z1','zalo','Zalo 1'),('z2','zalo','Zalo 2'),('m1','mail','Mail 1'),('t1','tele','Tele')").run(); return { d, kho, tep, suu }; };
let so = 0; const cuoc = (kho, acc, zid) => kho.setConv({ acc, zid, type: acc[0] === 'm' ? 2 : 1, name: `Cuộc ${zid}` }), tin = (kho, acc, zid, kind, o = {}) => kho.add({ id: `${acc}:${++so + 1e6}`, conv: cuoc(kho, acc, zid), ts: T + so * 1000, uid: '9', who: 'An', kind, text: '', ...o });
const chup = kho => ({ mon: kho.db.prepare('SELECT * FROM timmon ORDER BY r,i,loai').all().map(x => ({ ...x })), so: kho.db.prepare('SELECT * FROM timso WHERE n<>0 ORDER BY conv,loai,kieu').all().map(x => ({ ...x })) });
/** Mục lục đang có phải y như dựng lại từ đầu */
const khop = (kho, suu, y) => { suu.muc.kip(); assert.equal(kho.q('SELECT count(*) n FROM timdoi').get().n, 0); const a = chup(kho); suu.muc.lamLai(); while (suu.muc.khuc()); assert.deepEqual(a, chup(kho), y); return a; };

test('mục lục khớp bảng tin sau khi thêm, sửa, xoá, đổi tên người, biết thêm cỡ tệp, xoá cả cuộc', async t => {
  const { kho, tep, suu } = mo(t), r = {};
  r.anh = tin(kho, 'z1', 'g1', 'photo', { x: { size: 10 } }); r.phim = tin(kho, 'z1', 'g1', 'video'); r.gif = tin(kho, 'z1', 'g1', 'video', { x: { gif: 1 } }); r.tep = tin(kho, 'z1', 'g1', 'file', { x: { name: 'Bản vẽ M&E.dwg', size: 99 } }); r.thoai = tin(kho, 'z2', 'g2', 'voice'); r.link = tin(kho, 'z2', 'g2', 'link', { text: 'x', x: { url: 'https://www.a.vn/1' } }); r.chu = tin(kho, 't1', 'g3', 'text', { text: 'xem https://b.vn/x nhé' }); r.thuong = tin(kho, 'z1', 'g1', 'text', { text: 'không có gì' }); r.thu = tin(kho, 'm1', 'm', 'mail', { x: { files: [{ name: 'a.pdf', size: 5 }, { name: 'b.xlsx' }] } });
  let a = khop(kho, suu, 'mới thêm'); assert.equal(a.mon.length, 9); assert.deepEqual(a.mon.filter(m => m.loai === 1).map(m => [m.ten, m.kieu, m.nang]), [['Bản vẽ M&E.dwg', 'cad', 99], ['a.pdf', 'pdf', 5], ['b.xlsx', 'excel', 0]]); assert.equal(a.mon.find(m => m.loai === 2 && m.k === 'z2').kieu, 'a.vn');
  tep.ghi(r.tep, 0, { name: 'Bản vẽ M&E.dwg', size: 1234, st: 'ok' }); tep.ghi(r.tep, 0, { name: 'Bản vẽ M&E.dwg', size: 1234, st: 'ok' }); a = khop(kho, suu, 'biết cỡ tệp'); assert.equal(a.mon.find(m => m.r === r.tep).nang, 1234);
  kho.thay(r.thuong, { id: `z1:${1e6 + 8}`, ts: T + 8000, kind: 'text', text: 'giờ có https://c.vn', x: {} }); kho.thay(r.chu, { id: `t1:${1e6 + 7}`, ts: T + 7000, kind: 'text', text: 'bỏ link', x: {} }); a = khop(kho, suu, 'sửa chữ'); assert.deepEqual(a.mon.filter(m => m.loai === 2).map(m => m.kieu), ['a.vn', 'c.vn']);
  kho.setWho(r.anh, 'An Vật Tư'); a = khop(kho, suu, 'đổi tên'); assert.equal(a.mon.find(m => m.r === r.anh).who, '9', 'giữ mã người, đổi tên không phải ghi lại'); kho.q("UPDATE msg SET uid='' WHERE r=?").run(r.anh); a = khop(kho, suu, 'mất mã'); assert.equal(a.mon.find(m => m.r === r.anh).who, '=An Vật Tư');
  kho.xoaHan(r.phim); a = khop(kho, suu, 'xoá một tin'); assert.ok(!a.mon.some(m => m.r === r.phim)); assert.deepEqual(suu.dem({ acc: 'z1' }), { anh: 1, tep: 1, link: 1, thoai: 0 });
  await kho.xoaConv(cuoc(kho, 'z1', 'g1')); a = khop(kho, suu, 'xoá cả cuộc'); assert.equal(a.mon.filter(m => m.k === 'z1').length, 0); assert.deepEqual(suu.dem({}), { anh: 0, tep: 2, link: 1, thoai: 1 });
  // còn đang xếp mà có người sửa tin nằm phía sau thì tới lượt vẫn đúng
  for (let i = 0; i < 40; i++) tin(kho, 'z1', 'g5', 'photo'); const cuoi = tin(kho, 'z1', 'g5', 'photo'); suu.muc.lamLai(); suu.muc.khuc(5); kho.thay(cuoi, { id: `z1:${1e6 + so}`, ts: T + so * 1000, kind: 'text', text: 'thôi', x: {} }); khop(kho, suu, 'sửa trong lúc đang xếp');
});

test('đếm và lọc ra cùng con số dù đi đường cộng sẵn hay đường đếm từng món', t => {
  const { kho, suu } = mo(t); kho.tx(() => { for (let i = 0; i < 300; i++) tin(kho, ['z1', 'z2', 't1'][i % 3], `g${i % 7}`, ['photo', 'video', 'file', 'link'][i % 4], { who: `Người ${i % 5}`, text: i % 4 === 2 ? '' : `hàng ${i % 11}`, x: { name: `t${i}.${['pdf', 'dwg', 'xlsx'][i % 3]}`, url: `https://s${i % 6}.vn/${i}`, ...(i % 40 === 1 ? { gif: 1 } : {}) } }); });
  const het = { tu: 1, den: 9e15 }; for (const o of [{}, { acc: 'z' }, { acc: 'z1' }, { conv: 'z1:1:g0' }, { acc: 'm' }]) { assert.deepEqual(suu.dem(o), suu.dem({ ...o, ...het }), JSON.stringify(o)); for (const loai of ['anh', 'tep', 'link']) for (const can of ['kieu', 'conv']) assert.deepEqual(suu.loc({ ...o, loai }, can).map(x => [x.k, x.n]).sort(), suu.loc({ ...o, ...het, loai }, can).map(x => [x.k, x.n]).sort(), `${JSON.stringify(o)} ${loai} ${can}`); }
  const L = [...suu.ds({ loai: 'anh' }, { limit: 500 })]; assert.equal(L.length, suu.dem({}).anh); assert.deepEqual(L.map(m => m.ts), L.map(m => m.ts).sort((a, b) => b - a)); const tr = []; for (let off = 0; off < L.length; off += 13) tr.push(...suu.ds({ loai: 'anh' }, { off, limit: 13 })); assert.deepEqual(tr.map(m => m.r), L.map(m => m.r), 'lật trang không sót không trùng');
  const q = suu.ds({ loai: 'link', q: 'hang 3' }, { limit: 500 }); assert.ok(q.length); assert.equal(q.length, suu.dem({ q: 'hang 3' }).link); const r = tin(kho, 'z1', 'g0', 'link', { text: 'hàng 3', x: { url: 'https://moi.vn' } }); assert.equal(suu.ds({ loai: 'link', q: 'hang 3' }, { limit: 500 })[0].r, r, 'tin vừa tới phải tìm ra ngay');
  assert.deepEqual(suu.ds({ loai: 'anh', kieu: 'gif', acc: 'm' }), []); kho.q("UPDATE conv SET kin=1 WHERE id='z1:1:g0'").run(); assert.ok(!suu.ds({ loai: 'anh' }, { limit: 500 }).some(m => m.conv === 'z1:1:g0'), 'cuộc đang ẩn không lọt vào kho chung'); assert.ok(!suu.loc({ loai: 'anh' }, 'conv').some(x => x.k === 'z1:1:g0'));
});

test('bản chụp gửi lên Telegram bỏ sạch mục lục và lệnh tự chạy, mở ra vẫn ghi được', async t => {
  const { d, kho } = mo(t); const r = tin(kho, 'z1', 'g1', 'photo'); kho.close(); const b = path.join(d, 'b.db'), ra = path.join(d, 'b.gz'); fs.copyFileSync(path.join(d, 'motmoi.db'), b); fs.copyFileSync(b, path.join(d, 'c.db'));
  const chay = w => new Promise((ok, ko) => { const x = new Worker(new URL('../lib/tho-luu.mjs', import.meta.url), { workerData: { k: null, ...w }, execArgv: ['--no-warnings'] }); x.on('message', m => (m.loi ? ko(new Error(m.loi)) : m.kq && ok(m.kq))); x.on('error', ko); });
  await chay({ viec: 'goi', db: b, ra }); assert.deepEqual(await chay({ viec: 'mo', vao: { path: ra, ro: true }, ra: path.join(d, 'moi.db'), nk: [] }), { n: 0, tin: 1 });
  const k = new DatabaseSync(path.join(d, 'moi.db')); assert.deepEqual(k.prepare("SELECT name FROM sqlite_master WHERE name LIKE 'tim%'").all(), []); k.prepare("UPDATE msg SET text='https://x.vn' WHERE r=?").run(r); k.prepare('DELETE FROM msg').run(); k.close();
});

test('các câu hỏi chạy thường xuyên không dò cả bảng tin', async t => {
  const { kho, tep, suu } = mo(t); kho.tx(() => { for (let i = 0; i < 400; i++) tin(kho, ['z1', 'z2', 't1'][i % 3], `g${i % 7}`, ['photo', 'text', 'file', 'link', 'other'][i % 5], { who: i % 9 ? `Người ${i % 5}` : '', text: `hàng ${i % 11}`, x: { name: `t${i}.pdf`, url: `https://s${i % 6}.vn/${i}` } }); }); kho.tinhLai('z1'); kho.tinhLai('z2'); kho.setTen('z1', '9', 'An'); while (suu.muc.khuc());
  const S = new Set(), P = kho.db.prepare; kho.c.clear(); kho.db.prepare = sql => { S.add(sql); return P(sql); }; const c = 'z1:1:g0', the = new TheZalo({ kho, log() {} }); the.moc = 5;
  kho.dem('z1'); kho.dem(); kho.vaTen('z1'); kho.tinhLai('z1', [c]); kho.tinhLai1(c); const r = kho.tin(c).at(-3).r; kho.tin(c, { truoc: r }); kho.tin(c, { sau: r }); kho.tin(c, { quanh: r }); kho.conMoi(c, r); kho.tinCuoi('z1', 1); for (const q of ['hang', 'hang 3', 't1.pdf']) for (const o of [{}, { acc: 'z1' }, { conv: c }]) kho.timTin(q, o);
  for (const o of [{}, { acc: 'z' }, { acc: 'z1' }, { conv: c }, { nguoi: 'Người 1' }, { q: 'hang' }]) { suu.dem(o); for (const loai of ['anh', 'tep', 'link', 'thoai']) { suu.ds({ ...o, loai }); suu.ds({ ...o, loai, truoc: r }); for (const can of ['kieu', 'nguoi', 'ngay', 'conv']) suu.loc({ ...o, loai }, can); } } for (const can of ['nguoi', 'ngay']) suu.loc({ loai: 'tin', conv: c }, can);
  tin(kho, 'z1', 'g0', 'photo'); suu.muc.khuc(); the.tim(); await tep.canTai(40, [], new Set()); tin(kho, 'z1', 'g0', 'photo'); await tep.canTai(40, [], new Set()); kho.db.prepare = P; assert.ok(S.size > 60, String(S.size));
  const xau = []; for (const sql of S) { if (!/^\s*(SELECT|INSERT|UPDATE|DELETE)/i.test(sql)) continue; const bd = P(`EXPLAIN QUERY PLAN ${sql}`), n = (sql.replace(/'[^']*'/g, '').match(/\?\d*/g) || []); const L = bd.all(...Array(new Set(n.filter(x => x.length > 1)).size || n.length).fill(null)); for (const x of L) if (/^SCAN (m|msg)\b/.test(x.detail) && !/FROM timso m/.test(sql)) xau.push(`${x.detail} :: ${sql.replace(/\s+/g, ' ').slice(0, 200)}`); }
  assert.deepEqual(xau, []);
});
