// Từ trình duyệt tới Zalo: tệp lớn lên máy chủ từng khúc, xếp hàng, tiến độ, huỷ, mức riêng của từng nick; ảnh động; chữ có kiểu. Chạy cả hai đường: nick QR và nick do bot giữ.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { dung } from '../server.mjs';
import { botGia, PNG } from './gia.mjs';
import { vaoGia, zaloGia } from './gia-zalo.mjs';
import { moCong, thuVienBot } from './gia-cong.mjs';

const MB = 1048576, ngu = ms => new Promise(r => setTimeout(r, ms)), doi = async (f, ms = 15000) => { const t = Date.now(); for (;;) { const r = await f(); if (r) return r; if (Date.now() - t > ms) throw new Error('đợi quá lâu: ' + f); await ngu(20); } };
const H = { 'content-type': 'application/json', 'x-mm': '1' }, B8 = { 'content-type': 'application/octet-stream', 'x-mm': '1' }; let A, B, C, U, ck, data, z1, z2; const bao = [], nghe = new AbortController();
const goi = async (k, b) => { const r = await fetch(`${U}/api/${k}`, { method: b === undefined ? 'GET' : 'POST', headers: { cookie: ck, ...(b === undefined ? {} : H) }, body: b === undefined ? undefined : JSON.stringify(b) }); return { st: r.status, j: await r.json().catch(() => null), r }; };
const len = async (q, b) => { const r = await fetch(`${U}/api/tailen?${q}`, { method: 'POST', headers: { cookie: ck, ...B8 }, body: b }); return { st: r.status, j: await r.json() }; };
const ca = async (ten, b, khuc = 8 * MB) => { let r = await len(`ten=${encodeURIComponent(ten)}&tong=${b.length}`, ''); assert.equal(r.st, 200, r.j.loi); while (r.j.co !== undefined) r = await len(`id=${r.j.id}&tu=${r.j.co}`, b.subarray(r.j.co, r.j.co + khuc)); assert.equal(r.st, 200, r.j.loi); return r.j; };
const NICK = [['nick QR', () => z2, 'z2:0:40001', 'z2:1:88001'], ['nick do bot giữ', () => z1, 'z1:0:900', 'z1:1:901']], tepCuoi = z => [...z.S.tepLen.values()].at(-1), tien = id => bao.filter(b => b.id === id && b.st === 'tien');

before(async () => {
  B = botGia(); data = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-'));
  z1 = await zaloGia({ toi: '555', ten: 'Chủ Nick Thử', nguoi: { 900: 'Hoà' }, nhom: { 901: { ten: 'Sông Xanh', truong: '555', tv: ['555', '900'], cai: {} } }, ...(thuVienBot ? { thuVien: thuVienBot } : {}) }); z2 = await zaloGia({ nguoi: { 40001: 'An Vật Tư' }, nhom: { 88001: { ten: 'Nhóm Kho', truong: '40001', tv: ['40001', '70000'], cai: {} } } });
  A = await dung({ data, bot: B.dir, port: 0, tele: null, claude: { co: false }, log: () => {}, hoan: 0, nhip: 40, cong: { cho: 40, xa: 80 }, tep: { fetchFn: async () => new Response(PNG, { headers: { 'content-type': 'image/png' } }) }, zalo: vaoGia(z2) }); U = `http://127.0.0.1:${A.port}`; await A.xong;
  ck = (await goi('vao', { mk: 'mat-khau-thu' })).r.headers.get('set-cookie').split(';')[0]; C = await moCong(B.dir, z1); await goi('zalo/qr', { acc: 'z2', hieu: true }); await goi('set', { gui: true });
  await doi(() => A.nick.z2.tt.st === 'ok' && A.kho.conv('z2:1:88001') && A.nick.z1?.muc?.mb === 1024 && A.nick.z2.muc?.mb === 1024);
  const r = await fetch(`${U}/api/nghe`, { headers: { cookie: ck }, signal: nghe.signal }); (async () => { let du = ''; try { for await (const c of r.body) { du += Buffer.from(c); for (let i; (i = du.indexOf('\n\n')) >= 0; du = du.slice(i + 2)) { const k = du.slice(0, i), d = /^data: (.*)$/m.exec(k); if (/^event: gui$/m.test(k) && d) bao.push(JSON.parse(d[1])); } } } catch { /* đã đóng */ } })();
});
after(async () => { nghe.abort(); await A.tat(); await C.tat(); fs.rmSync(data, { recursive: true, force: true }); fs.rmSync(B.dir, { recursive: true, force: true }); });

test('mức tệp của từng tài khoản có trong trạng thái', async () => {
  const s = (await goi('state')).j.accs; for (const k of ['z1', 'z2']) { const a = s.find(a => a.id === k); assert.deepEqual(a.muc, { mb: 1024, cam: ['exe', 'bat'] }); assert.equal(a.gif, true); } assert.equal(s.find(a => a.kind === 'mail').muc.mb, 100);
});
test('nhận từng khúc: nối tiếp đúng chỗ, sai chỗ thì chỉ lại, gửi trùng khúc thì ghi đè, bỏ giữa chừng thì dọn', async () => {
  const b = crypto.randomBytes(3 * MB + 5); let r = await len(`ten=${encodeURIComponent('Bản vẽ.zip')}&tong=${b.length}`, ''); const id = r.j.id; assert.deepEqual(r.j, { id, co: 0 }); r = await len(`id=${id}&tu=0`, b.subarray(0, MB)); assert.equal(r.j.co, MB);
  r = await len(`id=${id}&tu=${2 * MB}`, b.subarray(2 * MB)); assert.equal(r.st, 409); assert.match(r.j.loi, new RegExp(`${MB}$`)); await len(`id=${id}&tu=${MB}`, b.subarray(MB, 2 * MB)); r = await len(`id=${id}&tu=${MB}`, b.subarray(MB)); assert.equal(r.j.size, b.length); assert.equal(r.j.name, 'Bản vẽ.zip'); assert.ok(fs.readFileSync(A.hang.tep(id).path).equals(b));
  assert.equal((await len(`id=${id}&tu=${MB}`, b.subarray(MB))).j.id, id); // câu trả lời cuối bị rớt, trình duyệt hỏi lại
  r = await len('ten=a.bin&tong=100', 'x'.repeat(200)); assert.equal(r.st, 400); r = await len('ten=a.bin&tong=100', ''); assert.equal((await goi('tailen/bo', { id: r.j.id })).j.ok, true); await ngu(50); assert.equal((await len(`id=${r.j.id}&tu=0`, 'a')).st, 410); assert.ok(!fs.existsSync(path.join(data, 'gui', r.j.id)));
  assert.equal((await len(`ten=to.bin&tong=${3000 * MB}`, '')).st, 413); assert.equal((await len('ten=a.bin&tong=-1', '')).st, 400); A.hang.xoa(id);
});
for (const [ten, z, nguoi, nhom] of NICK) test(`${ten}: tệp trên 50 MB đi từng khúc tới nơi nguyên vẹn, có tiến độ; tin chữ gửi sau không phải đợi`, async () => {
  const b = crypto.randomBytes(61 * MB + 9), t = await ca('Hồ sơ hoàn công.zip', b), md = crypto.createHash('md5').update(b).digest('hex'); z().S.nghen = 200; 
  const g = (await goi('gui', { id: nhom, text: 'Gửi hồ sơ', tep: [t.id] })).j.id; await doi(() => tien(g).length > 1); const c = (await goi('gui', { id: nhom, text: 'Tin sau' })).j.id; await doi(() => bao.some(x => x.id === c && x.st === 'xong')); const cho = (await goi(`conv?id=${nhom}`)).j.cho.find(x => x.id === g); assert.equal(cho.st, 'dang'); assert.equal(cho.tien[1], b.length); assert.ok(cho.tien[0] < b.length); z().S.nghen = 0;
  await doi(() => bao.some(x => x.id === g && x.st === 'xong')); const f = tepCuoi(z()); assert.equal(f.msg.checksum, md); assert.equal(f.msg.grid, nhom.split(':')[2]); assert.equal(f.p.fileName, 'Hồ sơ hoàn công.zip'); const l = tien(g).map(x => x.n); assert.deepEqual(l, l.toSorted((a, d) => a - d)); assert.equal(l.at(-1), b.length); assert.equal(A.hang.tep(t.id), null);
});
for (const [ten, z, nguoi] of NICK) test(`${ten}: đang tải mà huỷ thì dừng, trả lại chữ, kiểu và tệp; không có tin nào đi`, async () => {
  const b = crypto.randomBytes(60 * MB), t = await ca('huy.zip', b), n = z().lenh.filter(l => /asyncfile\/msg$/.test(l[0])).length; z().S.nghen = 200; const g = (await goi('gui', { id: nguoi, tep: [t.id] })).j.id; await doi(() => tien(g).some(x => x.n > 0));
  const r = (await goi('gui/huy', { id: g })).j; assert.equal(r.ok, true); assert.deepEqual(r.tep.map(x => x.id), [t.id]); z().S.nghen = 0; await ngu(100); assert.equal(z().lenh.filter(l => /asyncfile\/msg$/.test(l[0])).length, n); assert.ok(A.hang.tep(t.id)); assert.ok(bao.some(x => x.id === g && x.st === 'huy')); assert.equal((await goi('gui/huy', { id: g })).j.ok, false);
  // gửi lại đúng tệp đó thì đi được
  const h = (await goi('gui', { id: nguoi, tep: [t.id] })).j.id; await doi(() => bao.some(x => x.id === h && x.st === 'xong')); assert.equal(tepCuoi(z()).msg.toid, nguoi.split(':')[2]);
});
test('quá mức của nick hoặc đuôi bị cấm thì báo ngay lúc bấm gửi; Zalo hỏng giữa chừng thì bấm gửi lại được', async () => {
  const t = await ca('chay.exe', Buffer.from('abc')); let r = await goi('gui', { id: 'z2:0:40001', tep: [t.id] }); assert.equal(r.st, 400); assert.match(r.j.loi, /không nhận tệp \.exe/); const n = A.nick.z2, cu = n.muc; n.muc = { mb: 1, cam: [] }; const to = await ca('to.zip', crypto.randomBytes(2 * MB)); r = await goi('gui', { id: 'z2:0:40001', tep: [to.id] }); assert.match(r.j.loi, /cho nick này gửi tệp tới 1 MB, to\.zip nặng 2 MB/); n.muc = cu;
  const l = await ca('hong.zip', crypto.randomBytes(52 * MB)); z2.S.hong = k => (k === 9 ? 221 : undefined); const g = (await goi('gui', { id: 'z2:0:40001', text: 'kèm chữ', tep: [l.id] })).j.id; await doi(() => bao.some(x => x.id === g && x.st === 'loi')); z2.S.hong = null; const chu = z2.lenh.filter(x => /\/(sms|sendmsg)$/.test(x[0])).length; assert.equal((await goi('gui/lai', { id: g })).st, 200); await doi(() => bao.some(x => x.id === g && x.st === 'xong')); assert.equal(tepCuoi(z2).p.fileName, 'hong.zip'); assert.ok(z2.lenh.filter(x => /\/(sms|sendmsg)$/.test(x[0])).length - chu <= 1);
});
test('chuyển tiếp tệp quá mức của một trong các nơi nhận thì báo ngay, chưa chuyển đi đâu cả', async () => {
  const t = await ca('chuyen.zip', crypto.randomBytes(51 * MB)), g = (await goi('gui', { id: 'z2:0:40001', tep: [t.id] })).j.id; await doi(() => bao.some(x => x.id === g && x.st === 'xong')); const m = await doi(() => A.kho.q("SELECT r FROM msg WHERE conv='z2:0:40001' AND kind='file' ORDER BY r DESC LIMIT 1").get());
  const n = A.nick.z1, cu = n.muc, so = () => A.kho.q('SELECT count(*) n FROM gui').get().n, tr = so(); n.muc = { mb: 50, cam: [] }; const r = await goi('chuyen', { r: [m.r], toi: ['z2:1:88001', 'z1:0:900'] }); n.muc = cu; assert.equal(r.st, 400, JSON.stringify(r.j)); assert.match(r.j.loi, /cho nick này gửi tệp tới 50 MB/); assert.equal(so(), tr);
  assert.deepEqual((await goi('chuyen', { r: [m.r], toi: ['z2:1:88001', 'z1:0:900'] })).j, { ok: true, n: 2 }); await doi(() => A.kho.q("SELECT count(*) n FROM gui WHERE id>? AND st='xong'").get(g).n === 2); assert.equal(tepCuoi(z1).p.fileName, 'chuyen.zip');
});
const nen = async (n0, n) => { await doi(() => A.kho.q("SELECT count(*) n FROM gui WHERE id>? AND st='xong'").get(n0).n === n); }, dinh = () => A.kho.q('SELECT COALESCE(max(id),0) n FROM gui').get().n, cuoi = (conv, n) => A.kho.q('SELECT kind,text FROM msg WHERE conv=? ORDER BY r DESC LIMIT ?').all(conv, n).reverse().map(m => `${m.kind}:${m.text}`);
for (const [ten, z, nguoi, nhom] of NICK) test(`${ten}: chuyển tiếp kèm lời nhắn, tới từng nơi đúng thứ tự: tin được chuyển trước, lời nhắn sau`, async () => {
  const t = await ca('Bản vẽ.pdf', crypto.randomBytes(4000)); let k = dinh(); await goi('gui', { id: nguoi, text: 'Mặt bằng tầng 2' }); await goi('gui', { id: nguoi, tep: [t.id] }); await nen(k, 2); const rs = A.kho.q('SELECT r FROM msg WHERE conv=? ORDER BY r DESC LIMIT 2').all(nguoi).map(m => m.r).reverse();
  for (const hoan of [0, 90]) { A.hang.hoan = hoan; k = dinh(); try { assert.deepEqual((await goi('chuyen', { r: rs, toi: [nhom, nguoi], chu: '  Anh xem giúp em\nhạn 8h mai ' })).j, { ok: true, n: 6 }); await nen(k, 6); } finally { A.hang.hoan = 0; } for (const c of [nhom, nguoi]) assert.deepEqual(cuoi(c, 3), ['text:Mặt bằng tầng 2', 'file:Bản vẽ.pdf', 'text:Anh xem giúp em\nhạn 8h mai']); }
  const l = z().lenh.filter(x => x[1]?.message === 'Anh xem giúp em\nhạn 8h mai'); assert.deepEqual(l.slice(-2).map(x => x[1].grid || x[1].toid), [nhom.split(':')[2], nguoi.split(':')[2]]);
  k = dinh(); assert.equal((await goi('chuyen', { r: rs, toi: [nhom], chu: 'x'.repeat(150_001) })).st, 400); assert.equal(dinh(), k); assert.deepEqual((await goi('chuyen', { r: [rs[0]], toi: [nhom], chu: '  ' })).j, { ok: true, n: 1 }); await nen(k, 1);
});
for (const [ten, z, nguoi, nhom] of NICK) test(`${ten}: lời nhắn đi kèm tệp lớn thì đợi tệp tới nơi rồi mới đi; huỷ tệp thì lời nhắn cũng thôi`, async () => {
  const t = await ca('Hồ sơ.zip', crypto.randomBytes(60 * MB)); let k = dinh(); await goi('gui', { id: nguoi, tep: [t.id] }); await nen(k, 1); const { r } = A.kho.q("SELECT r FROM msg WHERE conv=? AND kind='file' ORDER BY r DESC LIMIT 1").get(nguoi);
  z().S.nghen = 200; k = dinh(); assert.deepEqual((await goi('chuyen', { r: [r], toi: [nhom], chu: 'Hồ sơ đây anh' })).j, { ok: true, n: 2 }); await doi(() => tien(k + 1).some(x => x.n > 0)); assert.equal(A.hang.dong(k + 2).st, 'cho'); const c = (await goi('gui', { id: nhom, text: 'Tin khác không phải đợi' })).j.id; await doi(() => A.hang.dong(c).st === 'xong'); assert.equal(A.hang.dong(k + 2).st, 'cho'); z().S.nghen = 0;
  await doi(() => A.hang.dong(k + 2).st === 'xong'); assert.deepEqual(cuoi(nhom, 3), ['text:Tin khác không phải đợi', 'file:Hồ sơ.zip', 'text:Hồ sơ đây anh']);
  z().S.nghen = 200; k = dinh(); await goi('chuyen', { r: [r], toi: [nhom, nguoi], chu: 'Gửi nhầm' }); await doi(() => tien(k + 1).some(x => x.n > 0)); const h = (await goi('gui/huy', { id: k + 1 })).j; assert.equal(h.ok, true); assert.equal(h.text, 'Gửi nhầm'); assert.equal(h.tep.length, 1); z().S.nghen = 0; await doi(() => A.hang.dong(k + 4).st === 'xong'); assert.deepEqual([1, 2, 3, 4].map(i => A.hang.dong(k + i).st), ['huy', 'xong', 'huy', 'xong']); assert.equal(cuoi(nhom, 1)[0], 'text:Hồ sơ đây anh'); assert.deepEqual(cuoi(nguoi, 2), ['file:Hồ sơ.zip', 'text:Gửi nhầm']);
});
for (const [ten, z, nguoi, nhom] of NICK) test(`${ten}: tìm ảnh động, xem trước qua máy chủ, gửi, nhớ ảnh vừa gửi`, async () => {
  const k = nguoi.slice(0, 2); let r = (await goi(`gif?acc=${k}&q=&tu=0`)).j; assert.ok(r.ds.length >= 20 && r.con); assert.ok(!JSON.stringify(r).includes('http')); const sau = (await goi(`gif?acc=${k}&q=&tu=${r.ds.length}`)).j; assert.ok(sau.ds.length && !r.ds.some(x => x.id === sau.ds[0].id)); r = (await goi(`gif?acc=${k}&q=${encodeURIComponent('chúc mừng')}&tu=0`)).j; assert.ok(r.ds.every(x => Number(x.id.slice(1)) % 2));
  const x = r.ds[0], h = await fetch(`${U}/g/${x.id}`, { headers: { cookie: ck } }); assert.equal(h.status, 200); assert.match(h.headers.get('content-type'), /^image\//); assert.equal((await fetch(`${U}/g/${x.id}`)).status, 401); assert.equal((await fetch(`${U}/g/khongco`, { headers: { cookie: ck } })).status, 404);
  const g = (await goi('gui', { id: nhom, gif: x.id })).j.id; await doi(() => bao.some(y => y.id === g && y.st === 'xong')); const l = z().cuoi('/api/group/gif'), goc = z().S.gifs.find(y => y.id === x.id); assert.deepEqual([l.grid, l.contentId, l.href, l.thumb, l.width, l.height, l.src], [nhom.split(':')[2], x.id, goc.original.url, goc.normal.url, goc.original.width, goc.original.height, -1]); assert.equal((await goi(`gif?acc=${k}&q=&tu=0`)).j.gan[0].id, x.id);
  const e = (await goi('gui', { id: nguoi, gif: x.id })).j.id; await doi(() => bao.some(y => y.id === e && y.st === 'xong')); assert.equal(z().cuoi('/api/message/gif').toid, nguoi.split(':')[2]); assert.equal((await goi('gui', { id: nguoi, gif: 'la-hoac' })).st, 400);
});
for (const [ten, z, nguoi, nhom] of NICK) test(`${ten}: chữ có màu, cỡ, gạch đầu dòng tới Zalo đúng chỗ, và hiện lại đúng trong app`, async () => {
  const text = '  Vật tư:\nỐng 21\nỐng 27', st = [[2, 7, 'b'], [2, 7, 'c_db342e'], [2, 7, 'f_18'], [10, 6, 'lst_1'], [17, 6, 'lst_1'], [17, 2, 'xấu']]; const g = (await goi('gui', { id: nhom, text, st })).j.id; await doi(() => bao.some(x => x.id === g && x.st === 'xong')); const l = z().lenh.findLast(x => x[1]?.textProperties)[1], tp = JSON.parse(l.textProperties); assert.equal(l.message, text.trim());
  assert.deepEqual(tp.styles.map(s => [s.start, s.len, s.st]).sort((a, b) => a[0] - b[0] || a[2].localeCompare(b[2])), [[0, 7, 'b'], [0, 7, 'c_db342e'], [0, 7, 'f_18'], [8, 6, 'lst_1'], [15, 6, 'lst_1']].sort((a, b) => a[0] - b[0] || a[2].localeCompare(b[2])));
  const m = await doi(async () => (await goi(`conv?id=${nhom}`)).j.tin.find(t => t.self && t.text === text.trim())); assert.equal(m.x.st.length, 5);
});
test('tin nháp giữ kiểu chữ; tin hẹn giờ giữ kiểu chữ', async () => {
  await goi('nhap', { id: 'z2:0:40001', chu: 'nháp đậm', st: [[5, 3, 'b']] }); assert.deepEqual((await goi('conv?id=z2:0:40001')).j.nhap?.st, [[5, 3, 'b']]); const at = Date.now() + 36e5, g = (await goi('gui', { id: 'z2:0:40001', text: 'hẹn', st: [[0, 3, 'c_15a85f']], at })).j.id; assert.deepEqual((await goi('conv?id=z2:0:40001')).j.cho.find(x => x.id === g).x.st, [[0, 3, 'c_15a85f']]); assert.deepEqual((await goi('gui/huy', { id: g })).j.st, [[0, 3, 'c_15a85f']]);
});
