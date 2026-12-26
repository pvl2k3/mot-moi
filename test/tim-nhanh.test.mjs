// Ô tìm phải nhanh mà vẫn đúng: tên người ra trước, tin và tệp vào sau, tìm ở luồng riêng, kho vừa đổi là kết quả đổi theo ngay
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { dung } from '../server.mjs';
import { BoDo, BoTim } from '../lib/bo-tim.mjs';
import { Kho } from '../lib/kho.mjs';
import { Suu } from '../lib/suu.mjs';
import { Tep } from '../lib/tep.mjs';
import { Thu } from '../lib/thu.mjs';
import { TimMuc } from '../lib/tim-muc.mjs';
import { botGia, claudeGia, PNG } from './gia.mjs';

const T = Date.now() - 9 * 864e5, cho = ms => new Promise(r => setTimeout(r, ms)), doi = async (f, ms = 5000) => { const h = Date.now() + ms; while (!f()) { if (Date.now() > h) throw new Error(`đợi quá lâu: ${f}`); await cho(5); } };
const mo = (t, tho = true) => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'mmtim-')), kho = new Kho(d), log = [], tep = new Tep({ kho, dir: path.join(d, 'tep'), log() {} }), suu = new Suu({ kho, tep, dir: path.join(d, 'nho'), log() {} }), thu = new Thu({ kho, hang: {}, hop: {}, tep, log() {} });
  kho.q("INSERT OR IGNORE INTO acc(id,kind,name) VALUES('z1','zalo','Zalo 1'),('z2','zalo','Zalo 2'),('m1','mail','Mail 1')").run(); const tim = new TimMuc({ kho, suu, thu, tho, nap: 0, log: x => log.push(x) });
  t.after(async () => { await tim.tat1(); try { kho.close(); } catch { /* đóng rồi */ } fs.rmSync(d, { recursive: true, force: true }); }); return { kho, suu, tep, tim, log, d };
};
let so = 0; const cuoc = (kho, acc, zid, name, type = 1) => kho.setConv({ acc, zid, type, name }), tin = (kho, conv, kind, text, o = {}) => kho.add({ id: `${conv.slice(0, 2)}:${++so + 1e6}`, conv, ts: T + so * 6e4, uid: '9', who: 'An', kind, text, ...o });
const o = (q, x = {}) => ({ q, acc: '', loai: '', nguoi: '', tu: 0, den: 0, truoc: 0, r: 0, off: 0, roi: false, ...x }), R = l => l.map(m => m.r), het = async (tim, q, x) => { const k = await tim.tat(o(q, x)); return { nguoi: k.nguoi.ds.map(c => c.name || c.ten), tin: R(k.tin.ds), tep: R(k.tep.ds), chu: R(k.chu.ds) }; };
/** Kết quả của bộ tìm đang chạy lâu phải y như của bộ tìm vừa dựng mới trên cùng kho đó */
const khop = async (g, L, y) => {
  g.suu.muc.kip(); const kho = new Kho(g.d), suu = new Suu({ kho, tep: g.tep, dir: path.join(g.d, 'nho2'), log() {} }), moi = new TimMuc({ kho, suu, thu: new Thu({ kho, hang: {}, hop: {}, tep: g.tep, log() {} }), tho: false });
  try { for (const q of L) for (const muc of ['tin', 'tep', 'chu', 'nguoi']) assert.deepEqual(await g.tim.mot(muc, o(q)), await moi.mot(muc, o(q)), `${y}: ${muc} ${q}`); } finally { await moi.tat1(); kho.close(); }
};

for (const tho of [true, false]) test(`${tho ? 'luồng riêng' : 'chạy ngay trong app'}: kho đổi gì thì lần tìm kế tiếp thấy liền`, async t => {
  const g = mo(t, tho), { kho, tim } = g, A = cuoc(kho, 'z1', 'a', 'Nhóm Cầu Mới'), B = cuoc(kho, 'z2', 'b', 'Nhóm Kho Cũ'); const r1 = tin(kho, A, 'text', 'giao thép tròn sáng mai'), r2 = tin(kho, B, 'text', 'thép tròn đã về'), f1 = tin(kho, A, 'file', 'Bảng thép.xlsx', { x: { name: 'Bảng thép.xlsx', size: 9 } }); kho.addChu(f1, '[Sheet Một]\nthép tròn 16 | 30'); for (const a of ['z1', 'z2']) kho.tinhLai(a);
  const D = ['thep', 'thep tron', 'cau moi', 'kho cu', 'moi']; let k = await het(tim, 'thép tròn'); assert.deepEqual([k.tin, k.chu], [[r2, r1], [f1]]); assert.deepEqual((await het(tim, 'bang thep')).tep, [f1]); if (tho) assert.ok(tim.may.w, 'phải chạy ở luồng riêng'); else assert.ok(!tim.may.w);
  const r3 = tin(kho, B, 'text', 'thép tròn vừa tới'); assert.deepEqual((await het(tim, 'thép tròn')).tin, [r3, r2, r1], 'tin mới vào'); await khop(g, D, 'tin mới');
  kho.q('UPDATE conv SET kin=1 WHERE id=?').run(B); k = await het(tim, 'thép tròn'); assert.deepEqual(k.tin, [r1], 'vừa ẩn là mất ngay'); assert.deepEqual((await het(tim, 'kho cu')).nguoi, []); assert.deepEqual((await tim.loc('tin', o('thép tròn'), 'nguoi')).map(x => x.n), [1]); await khop(g, D, 'ẩn'); kho.q('UPDATE conv SET kin=0 WHERE id=?').run(B); assert.deepEqual((await het(tim, 'thép tròn')).tin, [r3, r2, r1], 'bỏ ẩn thì có lại'); assert.deepEqual((await het(tim, 'kho cu')).nguoi, ['Nhóm Kho Cũ']);
  kho.xoaHan(r2); assert.deepEqual((await het(tim, 'thép tròn')).tin, [r3, r1], 'xoá tin'); kho.thay(r1, { id: `z1:${1e6 + 1}`, ts: T + 6e4, kind: 'text', text: 'đổi sang tôn lạnh', x: {} }); assert.deepEqual((await het(tim, 'thép tròn')).tin, [r3], 'sửa chữ'); assert.deepEqual((await het(tim, 'ton lanh')).tin, [r1]);
  kho.q('UPDATE conv SET name=?,norm=? WHERE id=?').run('Nhóm Bến Cảng', 'nhom ben cang', A); assert.deepEqual((await het(tim, 'ben cang')).nguoi, ['Nhóm Bến Cảng']); assert.deepEqual((await het(tim, 'cau moi')).nguoi, []); const C = cuoc(kho, 'z1', 'c', 'Bác Bảy Cảng', 0); assert.deepEqual((await het(tim, 'cang')).nguoi.sort(), ['Bác Bảy Cảng', 'Nhóm Bến Cảng'], 'cuộc mới có tên ngay');
  const f2 = tin(kho, C, 'file', 'Phiếu cân.pdf', { x: { name: 'Phiếu cân.pdf', size: 3 } }); assert.deepEqual((await het(tim, 'phieu can')).tep, [f2], 'tệp mới'); kho.thay(f2, { id: `z1:${1e6 + so}`, ts: T + so * 6e4, kind: 'file', text: 'Biên bản.pdf', x: { name: 'Biên bản.pdf', size: 3 } }); assert.deepEqual((await het(tim, 'phieu can')).tep, []); assert.deepEqual((await het(tim, 'bien ban')).tep, [f2], 'đổi tên tệp'); kho.xoaHan(f2); assert.deepEqual((await het(tim, 'bien ban')).tep, [], 'xoá tệp');
  const cuoi = tin(kho, B, 'text', 'thép tròn gửi hai lần'); assert.deepEqual((await het(tim, 'thép tròn')).tin, [cuoi, r3]); kho.q("INSERT INTO tim(tim,rowid,norm,who,them) VALUES('delete',?,'thep tron gui hai lan','an','')").run(cuoi); kho.q('DELETE FROM msg WHERE r=?').run(cuoi); assert.deepEqual((await het(tim, 'thép tròn')).tin, [r3]);
  const lai = tin(kho, B, 'text', 'thép tròn mã cũ dùng lại'); assert.equal(lai, cuoi); assert.deepEqual((await het(tim, 'thép tròn')).tin, [lai, r3], 'mã của tin cuối vừa xoá được cấp lại'); kho.xoaHan(lai);
  await kho.xoaConv(A); k = await het(tim, 'thep'); assert.deepEqual([k.tin, k.tep, k.chu], [[r3], [], []], 'xoá cả cuộc'); await khop(g, [...D, 'cang', 'ton', 'ban'], 'sau mọi thay đổi'); assert.deepEqual(g.log.filter(x => /ngừng|hỏng/.test(x)), []);
});

test('hai phần cộng lại đúng bằng hỏi một lần; phần người không đợi luồng tìm', async t => {
  const g = mo(t), { kho, tim } = g, A = cuoc(kho, 'z1', 'a', 'Xưởng Mộc Hoa'); for (let i = 0; i < 30; i++) tin(kho, A, i % 5 ? 'text' : 'file', `gỗ mộc tấm ${i}`, i % 5 ? {} : { x: { name: `gỗ mộc ${i}.pdf` } }); kho.tinhLai('z1');
  const p = o('moc'), a = await tim.tat(p, { chi: 'nguoi' }), b = await tim.tat(p, { chi: 'tin' }), c = await tim.tat(p); assert.deepEqual(Object.keys(a), ['nguoi']); assert.deepEqual(Object.keys(b).sort(), ['chu', 'tep', 'tin']); assert.deepEqual({ ...a, ...b }, c); assert.equal(c.tin.n, 24); assert.equal(c.tep.n, 6);
  const m = await tim.tat(o('m'), { chi: 'nguoi' }); assert.deepEqual([m.mot, m.nguoi.ds.map(x => x.name)], [1, ['Xưởng Mộc Hoa']]); const hoi = tim.may.hoi; tim.may.hoi = () => new Promise(() => {}); assert.equal((await tim.tat(p, { chi: 'nguoi' })).nguoi.n, 1); tim.may.hoi = hoi;
});

test('gõ thêm chữ thì phép tìm cũ của trang đó bỏ dở, trang khác không bị ảnh hưởng', async t => {
  for (const tho of [true, false]) {
    const g = mo(t, tho), { kho, tim } = g, A = cuoc(kho, 'z1', 'a', 'Tổ Điện'); for (let i = 0; i < 400; i++) tin(kho, A, 'text', `kéo dây điện tầng ${i}`); await tim.tat(o('day'));
    const [a, b, c, d] = await Promise.all([tim.tat(o('day'), { chi: 'tin', ma: 'x' }), tim.tat(o('day d'), { chi: 'tin', ma: 'y' }), tim.tat(o('day di'), { chi: 'tin', ma: 'x' }), tim.tat(o('day die'), { chi: 'tin' })]); const bo = (k, n) => assert.ok(k.cu === 1 || (tho && n(k) > 0), `tho ${tho}`); /* luồng riêng có khi tìm xong trước lúc lệnh bỏ dở tới nơi */ bo(a, k => k.tin.n); assert.deepEqual([b.tin.n, c.tin.n, d.tin.n], [100, 100, 100]);
    const e = await Promise.all([1, 2, 3].map(i => tim.mot('tin', o(`tang ${i}`), { ma: 'z' }))); for (const k of e.slice(0, 2)) bo(k, x => x.ds.length); assert.ok(e[2].ds.length); assert.equal(tim.may.cho.size, 0);
  }
});

test('luồng tìm chết giữa chừng: tự mở lại; chết hoài thì app tự tìm, không im luôn', async t => {
  const g = mo(t), { kho, tim, log } = g, A = cuoc(kho, 'z1', 'a', 'Tổ Nước'), r = tin(kho, A, 'text', 'ống nhựa phi hai mốt'); assert.deepEqual((await het(tim, 'ong nhua')).tin, [r]);
  const p = tim.tat(o('ong nhua'), { chi: 'tin' }); tim.may.w.terminate(); await p.then(() => {}, e => assert.equal(e.st, 503)); await doi(() => log.some(x => /ngừng/.test(x))); const r2 = tin(kho, A, 'text', 'ống nhựa phi ba tư'); assert.deepEqual((await het(tim, 'ong nhua')).tin, [r2, r]); assert.ok(log.some(x => /ngừng/.test(x)));
  tim.may.hong = 3; tim.may.w.terminate(); await doi(() => tim.may.tho === false); const r3 = tin(kho, A, 'text', 'ống nhựa phi bốn hai'); assert.deepEqual((await het(tim, 'ong nhua')).tin, [r3, r2, r]); kho.q('UPDATE conv SET kin=1 WHERE id=?').run(A); assert.deepEqual((await het(tim, 'ong nhua')).tin, []);
});

test('đổi hàng loạt và dựng lại chỉ mục giữa chừng thì vẫn khớp', async t => {
  const g = mo(t), { kho, tim } = g; const C = Array.from({ length: 12 }, (_, i) => cuoc(kho, i % 2 ? 'z1' : 'z2', `n${i}`, `Đội ${i} Sơn Bả`)), L = []; let x = 7; const ngau = n => (x = (x * 1103515245 + 12345) % 2147483648) % n;
  kho.tx(() => { for (let i = 0; i < 1500; i++) { const f = i % 7 === 0; L.push(tin(kho, C[ngau(12)], f ? 'file' : i % 11 === 0 ? 'photo' : 'text', f ? `sơn lót ${i}.pdf` : `sơn lót đợt ${ngau(40)}`, { self: i % 3 === 0, uid: i % 3 ? String(ngau(9)) : '', who: i % 3 ? `Thợ ${ngau(9)}` : '', x: f ? { name: `sơn lót ${i}.pdf`, size: i } : {} })); } });
  await tim.tat(o('son lot')); for (let v = 0; v < 6; v++) {
    for (let i = 0; i < 8; i++) kho.xoaHan(L[ngau(L.length)]); kho.tx(() => { for (let i = 0; i < 60; i++) { const r = L[ngau(L.length)], v1 = 1 + ngau(4); if (v1 === 1) kho.q('UPDATE msg SET conv=? WHERE r=?').run(C[ngau(12)], r); else if (v1 === 2) kho.q('UPDATE msg SET ts=ts+? WHERE r=?').run(ngau(9e6), r); else if (v1 === 3) kho.q('UPDATE conv SET kin=1-kin WHERE id=?').run(C[ngau(12)]); else L.push(tin(kho, C[ngau(12)], 'text', `sơn lót thêm ${i}`)); } });
    if (v === 3) { g.suu.muc.lamLai(); while (g.suu.muc.khuc()); } await khop(g, ['son lot', 'dot 7', 'them', 'doi 3'], `vòng ${v}`);
  }
  for (const can of ['nguoi', 'ngay']) for (const muc of ['tin', 'tep']) { const l = await tim.loc(muc, o('son lot'), can), tong = (Array.isArray(l) ? l.map(y => y.n) : Object.values(l)).reduce((a, b) => a + b, 0), n = muc === 'tep' ? (await tim.mot('tep', o('son lot'))).n : kho.db.prepare("SELECT count(*) n FROM msg m JOIN conv c ON c.id=m.conv WHERE c.kin=0 AND m.kind NOT IN ('file','undo')").get().n; assert.equal(tong, n, `${muc} ${can}`); }
});

test('sổ tên dựng sẵn từng khúc mà có người đổi tên giữa chừng thì vẫn đúng', async t => {
  const g = mo(t), { kho, tim } = g; for (let i = 0; i < 1500; i++) cuoc(kho, 'z1', `p${i}`, `Người Số ${i}`, 0); const p = tim.napTen(); await new Promise(r => setImmediate(r)); kho.q("UPDATE conv SET name='Bà Tư Chợ',norm='ba tu cho' WHERE id='z1:0:p3'").run(); kho.q("UPDATE conv SET kin=1 WHERE id='z1:0:p1400'").run(); await p; assert.ok(tim.C);
  assert.deepEqual((await het(tim, 'ba tu')).nguoi, ['Bà Tư Chợ']); assert.deepEqual((await het(tim, 'so 1400')).nguoi, []); assert.deepEqual((await het(tim, 'so 1399')).nguoi, ['Người Số 1399']);
});

test('qua đường mạng, luồng tìm chạy thật: hai phần, cất, đưa lại, xoá hẳn một tài khoản, tắt app', async t => {
  const B = botGia(), data = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-')), A = await dung({ data, bot: B.dir, port: 0, claude: claudeGia, log() {}, nen: false, thoTim: true, hoan: 100, nhip: 60, boAcc: { nghi: 1 }, tep: { fetchFn: async () => new Response(PNG, { headers: { 'content-type': 'image/png' } }) } }); await A.xong; let tatRoi = false; t.after(async () => { if (!tatRoi) await A.tat(); for (const d of [B.dir, data]) fs.rmSync(d, { recursive: true, force: true }); });
  const U = `http://127.0.0.1:${A.port}/api/`, v = await fetch(`${U}vao`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-mm': '1' }, body: '{"mk":"mat-khau-thu"}' }), ck = v.headers.get('set-cookie').split(';')[0], goi = async k => { const q = await fetch(U + k, { headers: { cookie: ck, 'x-mm': '1' } }); assert.equal(q.status, 200, k); return q.json(); }, tim = async (q, x = {}) => { const k = await goi(`tim?${new URLSearchParams({ q, ...x })}`); return { nguoi: k.nguoi.ds.map(c => c.name || c.ten).sort(), tin: R(k.tin.ds), tep: R(k.tep.ds), chu: R(k.chu.ds), n: [k.tin.n, k.tep.n, k.chu.n] }; }, { kho, boAcc } = A;
  const C = cuoc(kho, 'z1', 'a', 'Nhóm Lò Rèn'), D = cuoc(kho, 'z2', 'b', 'Nhóm Lò Gạch'), M = cuoc(kho, 'm1', 'thu', 'Báo giá lò nung', 2), a = tin(kho, C, 'text', 'lò rèn đang nung'), b = [tin(kho, D, 'text', 'lò gạch đang nung'), tin(kho, D, 'file', 'Lò gạch.pdf', { x: { name: 'Lò gạch.pdf', size: 5 } })];
  kho.addChu(b[1], 'nung lò ba ngày'); tin(kho, M, 'mail', 'lò nung', { uid: 'lo@ncc.vn', who: 'Anh Lò Nung', x: { sub: 'Báo giá lò nung', from: 'lo@ncc.vn', to: [] } }); kho.setTen('z2', '77', 'Chú Lò Vôi'); kho.setTV(D, ['77'], ''); for (const x of ['z1', 'z2', 'm1']) kho.tinhLai(x); assert.deepEqual(await goi('tim/am'), { ok: true });
  const chi = { nguoi: ['Nhóm Lò Rèn'], tin: [a], tep: [], chu: [], n: [1, 0, 0] }; let k = await tim('lo'); assert.deepEqual(k.nguoi, ['Anh Lò Nung', 'Chú Lò Vôi', 'Nhóm Lò Gạch', 'Nhóm Lò Rèn']); assert.ok(k.tin.includes(b[0]) && k.tep.includes(b[1]) && k.chu.includes(b[1])); const h = await Promise.all([goi('tim?q=lo&chi=nguoi'), goi('tim?q=lo&chi=tin&ma=trang1')]); assert.deepEqual({ ...h[0], ...h[1] }, await goi('tim?q=lo'));
  boAcc.cat('z2'); boAcc.cat('m1'); assert.deepEqual(await tim('lo'), chi, 'vừa cất là mất ngay'); assert.deepEqual((await goi('tim/loc?q=lo&muc=tin&can=nguoi')).ds.map(x => x.n), [1]);
  boAcc.dua('z2'); k = await tim('lo'); assert.ok(k.nguoi.includes('Chú Lò Vôi') && k.tin.includes(b[0]) && k.tep.includes(b[1]) && k.chu.includes(b[1]) && !k.nguoi.includes('Anh Lò Nung'), 'đưa lại thì có lại');
  boAcc.xoa('z2'); assert.deepEqual(await tim('lo'), chi, 'đang xoá dở cũng không hiện'); await boAcc.dang; assert.equal(kho.q("SELECT count(*) n FROM conv WHERE acc='z2'").get().n, 0); assert.deepEqual(await tim('lo'), chi); const n = tin(kho, C, 'text', 'lò mới xây'); assert.deepEqual((await tim('lo')).tin, [n, a]);
  const luc = Date.now(); await A.tat(); tatRoi = true; assert.ok(Date.now() - luc < 25_000);
});

test('hai câu hỏi của một trang tới ngược thứ tự: câu mới vẫn ra kết quả, câu cũ mới bị bỏ', async t => {
  for (const tho of [true, false]) {
    const g = mo(t, tho), { kho, tim } = g, A = cuoc(kho, 'z1', 'a', 'Tổ Hàn'); for (let i = 0; i < 50; i++) tin(kho, A, 'text', `que hàn hộp ${i}`); await tim.tat(o('que'));
    const [moi, cu] = await Promise.all([tim.mot('tin', o('que han'), { ma: 'x.5' }), tim.tat(o('que'), { chi: 'tin', ma: 'x.4' })]); assert.equal(moi.ds.length, 40, `tho ${tho}`); assert.deepEqual(cu, { cu: 1 });
    const c = moi.ds.at(-1), sau = await tim.mot('tin', o('que han', { truoc: c.ts, r: c.r }), { ma: 'x.5' }); assert.equal(sau.ds.length, 10, 'cùng một lượt, cuộn lấy trang sau'); assert.equal((await tim.mot('tin', o('que'), { ma: 'y.1' })).ds.length, 40, 'trang khác đếm riêng');
  }
});

test('đã chuyển sang tìm ngay trong app thì hẹn mở lại luồng tìm không được chạy nữa: vừa ẩn là số đếm phải giảm', async t => {
  const g = mo(t), { kho, tim } = g, A = cuoc(kho, 'z1', 'a', 'Nhóm Vữa Khô'), B = cuoc(kho, 'z1', 'b', 'Nhóm Vữa Tươi'); for (let i = 0; i < 5; i++) tin(kho, A, 'text', `trộn vữa ${i}`); const b = tin(kho, B, 'text', 'trộn vữa tươi'); await tim.tat(o('vua'));
  tim.may.hong = 3; tim.may.w.terminate(); await doi(() => tim.may.tho === false); tim.may.mo(); assert.equal(tim.may.w, null); kho.q('UPDATE conv SET kin=1 WHERE id=?').run(A);
  const k = await tim.tat(o('tron vua')); assert.deepEqual([k.tin.n, R(k.tin.ds)], [1, [b]]); assert.deepEqual((await tim.loc('tin', o('tron vua'), 'nguoi')).map(x => x.n), [1]);
});

test('mục lục còn đang nạp: phép tìm bị thay thì buông ngay, câu ít kết quả thì khỏi đợi nạp xong', async t => {
  const g = mo(t, false), { kho } = g, A = cuoc(kho, 'z1', 'a', 'Tổ Sắt'); kho.tx(() => { for (let i = 0; i < 1700; i++) tin(kho, A, 'text', `buộc sắt ${i}`); }); const f = tin(kho, A, 'file', 'Bảng cắt sắt.pdf', { x: { name: 'Bảng cắt sắt.pdf', size: 4 } }); g.suu.muc.kip();
  const bo = new BoTim(kho.db); bo.nap = () => new Promise(() => {}); bo.dang = true; bo.docDsCuoc(); const phep = q => ({ ...g.tim.phep(o(q)) }), luc = Date.now(); let n = 0;
  await assert.rejects(bo.tat(phep('sat'), async () => { if (++n > 6) throw new BoDo('thay'); }), BoDo); assert.ok(Date.now() - luc < 3000); assert.equal(bo.gap, 0);
  const k = await bo.tat(phep('bang cat'), async () => {}); assert.deepEqual(k.tep.l, [{ r: f, i: 0 }]); assert.equal(bo.tepSan, false);
});

test('sổ người viết mail chưa dựng xong: báo còn thiếu để trang hỏi lại, lọc theo địa chỉ mail thì đợi đủ', async t => {
  const g = mo(t), { kho, tim } = g, M = cuoc(kho, 'm1', 'thu', 'Báo giá ngói', 2), them = (uid, i) => tin(kho, M, 'mail', `báo giá ngói ${i}`, { uid, who: 'Cô Ngói', x: { sub: `Báo giá ngói ${i}`, from: uid, to: [] } }); them('co.ngoi@ncc.vn', 1); them('Co.Ngoi@NCC.vn', 2); kho.tinhLai('m1');
  const goc = tim.thu.napSo.bind(tim.thu); let mo1; const cua = new Promise(r => { mo1 = r; }); tim.thu.napSo = () => cua.then(goc);
  const a = await tim.tat(o('co ngoi'), { chi: 'nguoi' }), b = await tim.mot('nguoi', o('co ngoi')); assert.deepEqual([a.chua, a.nguoi.n, b.chua, b.n], [1, 0, 1, 0]); assert.equal((await tim.tat(o('co ngoi', { acc: 'z1' }), { chi: 'nguoi' })).chua, undefined);
  const p = tim.tat(o('bao gia', { nguoi: 'co.ngoi@ncc.vn' })), q = tim.mot('tin', o('bao gia', { nguoi: 'co.ngoi@ncc.vn' })); setTimeout(mo1, 600); assert.equal((await p).tin.n, 2); assert.equal((await q).ds.length, 2); const c = await tim.tat(o('co ngoi'), { chi: 'nguoi' }); assert.deepEqual([c.chua, c.nguoi.ds.map(x => x.ten)], [undefined, ['Cô Ngói']]);
});

test('tìm trong một cuộc trò chuyện vẫn đi bằng chỉ mục của cuộc đó, không đọc tin của cuộc khác', t => {
  const { kho } = mo(t, false), A = cuoc(kho, 'z1', 'a', 'Tổ Kính'), B = cuoc(kho, 'z1', 'b', 'Tổ Nhôm'); for (let i = 0; i < 20; i++) tin(kho, i ? A : B, 'text', `lắp kính ${i}`); const goc = kho.db.prepare.bind(kho.db), L = []; kho.db.prepare = s => { L.push(s); return goc(s); };
  try { assert.equal(kho.timTin({ q: 'lap kinh', convs: [B] }).length, 1); } finally { delete kho.db.prepare; } const s = L.find(x => /json_each/.test(x)); assert.match(goc(`EXPLAIN QUERY PLAN ${s}`).all('[1]', B, 9).map(x => x.detail).join('\n'), /SEARCH m USING .*INDEX msg_\w+ \(conv=\?/);
});
