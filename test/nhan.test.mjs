// Nhãn phân loại: đồng bộ hai chiều với Zalo, lọc nhiều nhãn, tin từ người lạ
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Kho } from '../lib/kho.mjs';
import { So } from '../lib/so.mjs';
import { MAU_ZALO, Nhan, mauGan } from '../lib/nhan.mjs';
import { dung } from '../server.mjs';
import { vaoGia, zaloGia } from './gia-zalo.mjs';

const ngu = ms => new Promise(r => setTimeout(r, ms)), doi = async (f, ms = 5000) => { const t = Date.now(); for (;;) { const r = await f(); if (r) return r; if (Date.now() - t > ms) throw new Error('đợi quá lâu: ' + f); await ngu(20); } };
const dirs = [], tam = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-nhan-')); dirs.push(d); return d; };
/** Nick Zalo giả giữ một danh sách nhãn, ghi sai phiên bản thì báo 230 như Zalo thật */
const nickGia = (labelData = [], o = {}) => { const S = { labelData, version: 7, ghi: 0, ...o }; return { S, api: {}, tt: { st: 'ok' }, layNhan: async () => { if (S.loi) throw S.loi; const r = { labelData: structuredClone(S.labelData), version: S.version }; S.sauDoc?.(); return r; }, datNhan: async (l, v) => { if (S.loi) throw S.loi; if (v !== S.version) throw Object.assign(new Error('version'), { code: 230 }); S.labelData = structuredClone(l); S.version++; S.ghi++; return { labelData: structuredClone(l), version: S.version }; } }; };
const L = (id, text, conversations = [], o = {}) => ({ id, text, textKey: '', conversations, color: MAU_ZALO[id % 8], offset: id - 1, emoji: '', createTime: 1, ...o });
const moi = (nick, { gui = true } = {}) => {
  const kho = new Kho(tam()), so = new So({ kho }), ra = [], n = new Nhan({ kho, so, nick, bao: (t, d) => ra.push([t, d]) }); kho.set('gui', gui); for (const [id, k] of [['z1', 'zalo'], ['z2', 'zalo'], ['m1', 'mail']]) kho.q('INSERT INTO acc(id,kind,name) VALUES(?,?,?)').run(id, k, id);
  for (const a of ['z1', 'z2']) for (const [t, z, ten] of [[0, '40001', 'An'], [0, '40002', 'Bình'], [1, '88001', 'Nhóm Kho']]) kho.setConv({ acc: a, zid: z, type: t, name: ten });
  return { kho, so, n, ra, cua: id => so.theCua(id).map(t => n.ds().find(x => x.id === t).ten), ten: k => n.ds().find(x => x.ten === k) };
};
after(() => { for (const d of dirs) fs.rmSync(d, { recursive: true, force: true }); });

test('đọc nhãn từ Zalo: đúng tên, màu, thứ tự, cuộc trò chuyện; đọc lại mà không đổi gì thì không báo', async () => {
  const z = nickGia([L(2, 'Khách', ['40001', 'g88001', '49999'], { offset: 1 }), L(5, 'Nhà', ['40002'], { offset: 0 })]), { n, cua, ra, kho } = moi({ z1: z, t1: { api: {}, tt: { st: 'ok' } } });
  assert.ok(await n.keo('z1', 0)); assert.deepEqual(n.ds().map(x => [x.ten, x.hex, x.n, x.acc]), [['Nhà', MAU_ZALO[5], 1, ['z1']], ['Khách', MAU_ZALO[2], 2, ['z1']]]); assert.deepEqual(cua('z1:0:40001'), ['Khách']); assert.deepEqual(cua('z1:1:88001'), ['Khách']); assert.deepEqual(cua('z2:0:40001'), []);
  assert.deepEqual(ra, [['nap', { nhan: 1 }]]); assert.equal(await n.keo('z1', 0), 0); assert.equal(ra.length, 1); assert.equal(z.S.ghi, 0);
  kho.setConv({ acc: 'z1', zid: '49999', type: 0, name: 'Người Mới' }); assert.equal(await n.keo('z1', 0), 1); assert.deepEqual(cua('z1:0:49999'), ['Khách'], 'cuộc tới sau vẫn nhận nhãn'); assert.equal(await n.keo('z1', 60_000), 0, 'vừa đọc xong thì khỏi hỏi lại');
});
test('đổi trên điện thoại thì app theo: đổi tên, đổi màu, chuyển nhãn, bỏ nhãn, xoá nhãn', async () => {
  const z = nickGia([L(1, 'Khách', ['40001', '40002']), L(2, 'Nhà', [])]), { n, cua, ten } = moi({ z1: z }); await n.keo('z1', 0); const id = ten('Khách').id;
  z.S.labelData = [L(1, 'Khách quen', ['40001'], { color: '#0068ff' }), L(2, 'Nhà', ['40002'])]; await n.keo('z1', 0); assert.equal(ten('Khách quen').id, id, 'đổi tên thì vẫn là nhãn đó'); assert.equal(ten('Khách quen').hex, '#0068FF'); assert.deepEqual(cua('z1:0:40002'), ['Nhà']);
  z.S.labelData = [L(2, 'Nhà', [])]; await n.keo('z1', 0); assert.deepEqual(n.ds().map(x => x.ten), ['Nhà']); assert.deepEqual(cua('z1:0:40001'), []); assert.deepEqual(cua('z1:0:40002'), []);
});
test('Zalo trả danh sách trống một lần thì chưa xoá, hai lần liền mới tin', async () => {
  const z = nickGia([L(1, 'Khách', ['40001'])]), { n, cua } = moi({ z1: z }); await n.keo('z1', 0); z.S.labelData = []; await n.keo('z1', 0); assert.deepEqual(cua('z1:0:40001'), ['Khách']); await n.keo('z1', 0); assert.deepEqual(cua('z1:0:40001'), []);
});
test('gắn trong app: Zalo đổi theo, mỗi cuộc một nhãn, nhãn và cuộc khác giữ nguyên', async () => {
  const z = nickGia([L(1, 'Khách', ['40001', '55555', 'g88001']), L(2, 'Nhà', ['66666'])]), { n, cua, ten, kho } = moi({ z1: z }); await n.keo('z1', 0);
  assert.deepEqual(await n.gan('z1:0:40001', ten('Nhà').id, true), { ds: [ten('Nhà').id], zalo: true, cho: false }); assert.deepEqual(z.S.labelData.map(l => l.conversations), [['55555', 'g88001'], ['66666', '40001']]); assert.deepEqual(z.S.labelData[0], L(1, 'Khách', ['55555', 'g88001']), 'các ô khác của nhãn không bị đụng'); assert.deepEqual(cua('z1:0:40001'), ['Nhà']);
  await n.gan('z1:1:88001', ten('Khách').id, false); assert.deepEqual(z.S.labelData[0].conversations, ['55555']); assert.deepEqual(cua('z1:1:88001'), []); assert.deepEqual(kho.get('nhan.goc.z1').l[0].conversations, ['40001', '55555', 'g88001'], 'giữ bản trước khi app ghi');
});
test('nhãn tạo trong app: gắn vào cuộc Zalo thì Zalo có thêm nhãn đó, đủ 15 nhãn thì báo và trả lại như cũ', async () => {
  const z = nickGia([L(1, 'Khách', ['40001'])]), { n, cua } = moi({ z1: z }); await n.keo('z1', 0); const { id } = await n.luu({ ten: 'Công trình', hex: '#4bc377' }); assert.equal(z.S.ghi, 0, 'chưa gắn thì chưa đụng Zalo'); await n.keo('z1', 0); assert.ok(n.ds().some(x => x.id === id), 'nhãn của app không mất khi đọc lại');
  await n.gan('z1:0:40001', id, true); assert.equal(z.S.labelData[1].text, 'Công trình'); assert.equal(z.S.labelData[1].id, 2); assert.equal(z.S.labelData[1].color, '#4BC377'); assert.deepEqual(z.S.labelData.map(l => l.conversations), [[], ['40001']]);
  for (let i = 3; i <= 15; i++) z.S.labelData.push(L(i, `Nhãn ${i}`)); await n.keo('z1', 0); const b = (await n.luu({ ten: 'Thứ mười sáu', hex: '#0068FF' })).id; await assert.rejects(n.gan('z1:0:40001', b, true), /tối đa 15/); assert.deepEqual(cua('z1:0:40001'), ['Công trình']); assert.deepEqual(n.hangCho('z1'), []);
});
test('mất kết nối thì gắn trong app trước, có lại thì ghi bù; đọc nhãn cũ về không xoá mất lần gắn đang chờ', async () => {
  const z = nickGia([L(1, 'Khách', ['40001']), L(2, 'Nhà')]), { n, cua, ten, kho } = moi({ z1: z }); await n.keo('z1', 0); z.tt.st = 'dut'; assert.deepEqual(await n.gan('z1:0:40001', ten('Nhà').id, true), { ds: [ten('Nhà').id], zalo: false, cho: true });
  z.tt.st = 'ok'; kho.set('gui', false); await n.keo('z1', 0); assert.equal(z.S.ghi, 0, 'đang tắt gửi thì không ghi'); assert.deepEqual(cua('z1:0:40001'), ['Nhà']); kho.set('gui', true); await n.keo('z1', 0); assert.deepEqual(z.S.labelData.map(l => l.conversations), [[], ['40001']]); assert.deepEqual(n.hangCho('z1'), []); assert.deepEqual(cua('z1:0:40001'), ['Nhà']);
});
test('hai máy cùng đổi nhãn: Zalo báo phiên bản cũ thì đọc lại rồi mới ghi, không đè mất bên kia', async () => {
  const z = nickGia([L(1, 'Khách', []), L(2, 'Nhà', [])]), { n, ten } = moi({ z1: z }); await n.keo('z1', 0); let lan = 0; z.S.sauDoc = () => { if (!lan++) { z.S.labelData[1].conversations = ['40002']; z.S.version++; } };
  assert.equal((await n.gan('z1:0:40001', ten('Khách').id, true)).zalo, true); assert.deepEqual(z.S.labelData.map(l => l.conversations), [['40001'], ['40002']]); assert.equal(z.S.ghi, 1);
});
test('gắn liền tay nhiều cuộc: không cuộc nào bị mất', async () => {
  const z = nickGia([L(1, 'Khách', []), L(2, 'Nhà', [])]), { n, ten } = moi({ z1: z }); await n.keo('z1', 0); const k = ten('Khách').id, h = ten('Nhà').id; await Promise.all([n.gan('z1:0:40001', k, true), n.gan('z1:0:40002', k, true), n.gan('z1:1:88001', k, true), n.gan('z1:0:40001', h, true)]);
  assert.deepEqual(z.S.labelData.map(l => [...l.conversations].sort()), [['40002', 'g88001'], ['40001']]);
});
test('hai Zalo có nhãn cùng tên thì là một nhãn; đổi tên, xoá thì đổi cả hai bên; một bên mất kết nối thì không đổi gì', async () => {
  const a = nickGia([L(1, 'Khách', ['40001'])]), b = nickGia([L(4, 'khách', ['40002'])]), { n, cua } = moi({ z1: a, z2: b }); await n.nhip(0); assert.equal(n.ds().length, 1); const t = n.ds()[0]; assert.deepEqual(t.acc, ['z1', 'z2']); assert.equal(t.n, 2);
  b.tt.st = 'dut'; await assert.rejects(n.luu({ id: t.id, ten: 'Khách quen', hex: '#FAC000' }), /mất kết nối/); assert.equal(n.ds()[0].ten, t.ten); assert.equal(a.S.ghi, 0); b.tt.st = 'ok';
  await n.luu({ id: t.id, ten: 'Khách quen', hex: '#fac000' }); assert.deepEqual([a, b].map(x => [x.S.labelData[0].text, x.S.labelData[0].color, x.S.labelData[0].conversations.length]), [['Khách quen', '#FAC000', 1], ['Khách quen', '#FAC000', 1]]); assert.deepEqual(n.ds().map(x => [x.id, x.ten, x.hex, x.n]), [[t.id, 'Khách quen', '#FAC000', 2]]);
  await n.nhip(0); assert.equal(n.ds().length, 1); assert.deepEqual(cua('z2:0:40002'), ['Khách quen']); await n.xoa(t.id); assert.deepEqual([a.S.labelData, b.S.labelData, n.ds()], [[], [], []]); await n.nhip(0); assert.deepEqual(n.ds(), []);
});
test('đổi tên bị Zalo từ chối thì tên cũ còn nguyên; tắt gửi thì không cho đổi nhãn đang có trên Zalo', async () => {
  const z = nickGia([L(1, 'Khách', ['40001'])]), { n, kho } = moi({ z1: z }); await n.keo('z1', 0); const t = n.ds()[0]; z.S.loi = new Error('Zalo lỗi'); await assert.rejects(n.luu({ id: t.id, ten: 'Khác', hex: t.hex }), /Zalo lỗi/); assert.equal(n.ds()[0].ten, 'Khách'); await assert.rejects(n.xoa(t.id), /Zalo lỗi/); assert.equal(n.ds()[0].n, 1); z.S.loi = null;
  kho.set('gui', false); await assert.rejects(n.xoa(t.id), e => e.st === 403); await assert.rejects(n.luu({ ten: 'KHÁCH', hex: t.hex }), /Đã có nhãn/); await assert.rejects(n.luu({ ten: ' ' }), /Chưa đặt tên/);
});
test('thư, Telegram: gắn được nhiều nhãn, không đụng Zalo; nhãn sinh từ Zalo bị xoá bên đó thì vẫn giữ nếu thư còn dùng', async () => {
  const z = nickGia([L(1, 'Khách', ['40001']), L(2, 'Nhà')]), { n, kho, cua, ten } = moi({ z1: z }); await n.keo('z1', 0); kho.setConv({ acc: 'm1', zid: 'x1', type: 2, name: 'Báo giá' }); await n.gan('m1:2:x1', ten('Khách').id, true); await n.gan('m1:2:x1', ten('Nhà').id, true); assert.deepEqual(cua('m1:2:x1'), ['Khách', 'Nhà']); assert.equal(z.S.ghi, 0);
  z.S.labelData = [L(2, 'Nhà')]; await n.keo('z1', 0); assert.deepEqual(cua('m1:2:x1'), ['Khách', 'Nhà']); assert.deepEqual(cua('z1:0:40001'), []); assert.deepEqual(ten('Khách').acc, []);
});
test('nhãn có sẵn của Zalo chỉ có mã chữ thì ra tên tiếng Việt; màu lạ thì lấy màu gần nhất', async () => {
  const { n } = moi({ z1: nickGia([L(1, '', [], { textKey: 'STR_LABEL_CUSTOMER' }), L(2, '', [], { textKey: 'STR_LABEL_REPLY_LATER', color: '' })]) }); await n.keo('z1', 0); assert.deepEqual(n.ds().map(x => x.ten), ['Khách hàng', 'Trả lời sau']); assert.equal(mauGan('#d93a2f'), 0); assert.equal(mauGan('hỏng'), 5);
});
test('hai nhãn chỉ khác dấu là hai nhãn: gắn, đổi tên, xoá trúng đúng nhãn; thêm trong app cũng được', async () => {
  const z = nickGia([L(1, 'Hàng', ['40001']), L(2, 'Hạng', ['40002'])]), { n, cua, ten, kho } = moi({ z1: z }); await n.keo('z1', 0); assert.deepEqual(n.ds().map(x => [x.ten, x.n]), [['Hàng', 1], ['Hạng', 1]]); assert.deepEqual([cua('z1:0:40001'), cua('z1:0:40002')], [['Hàng'], ['Hạng']]); assert.equal(await n.keo('z1', 0), 0, 'đọc lại thì không đổi qua đổi lại');
  await n.gan('z1:1:88001', ten('Hạng').id, true); await n.gan('z1:0:40002', ten('Hàng').id, true); assert.deepEqual(z.S.labelData.map(l => [l.text, l.conversations]), [['Hàng', ['40001', '40002']], ['Hạng', ['g88001']]]);
  await n.luu({ id: ten('Hạng').id, ten: 'hạng Mục', hex: '#FAC000' }); assert.deepEqual(z.S.labelData.map(l => l.text), ['Hàng', 'hạng Mục']); await n.luu({ ten: 'Hang', hex: '#FAC000' }); await assert.rejects(n.luu({ ten: ' HÀNG '.normalize('NFD') }), /Đã có nhãn Hàng/); await n.gan('z1:0:40001', ten('Hang').id, true); assert.deepEqual(z.S.labelData.map(l => [l.text, l.conversations.length]), [['Hàng', 1], ['hạng Mục', 1], ['Hang', 1]]);
  kho.setConv({ acc: 'm1', zid: 'x1', type: 2, name: 'Báo giá' }); await n.gan('m1:2:x1', ten('Hàng').id, true); await n.xoa(ten('Hang').id); assert.deepEqual(z.S.labelData.map(l => l.text), ['Hàng', 'hạng Mục']); assert.deepEqual(cua('m1:2:x1'), ['Hàng']);
});
test('nhãn trên điện thoại chỉ đổi dấu thì vẫn là nhãn đó, thư đang gắn nó không mất nhãn', async () => {
  const z = nickGia([L(1, 'Khach', ['40001'])]), { n, cua, ten, kho } = moi({ z1: z }); await n.keo('z1', 0); const { id } = ten('Khach'); kho.setConv({ acc: 'm1', zid: 'x1', type: 2, name: 'Báo giá' }); await n.gan('m1:2:x1', id, true); z.S.labelData[0].text = 'Khách'; await n.keo('z1', 0); assert.equal(ten('Khách').id, id); assert.deepEqual([n.ds().length, cua('m1:2:x1')], [1, ['Khách']]);
});
/** Kho bản trước: hai nhãn Zalo chỉ khác dấu đang chung một nhãn trong app */
const daGop = () => { const z = nickGia([L(1, 'Hàng', ['40001']), L(2, 'Hạng', ['40002', 'g88001'])]), o = moi({ z1: z }), { kho } = o; kho.setConv({ acc: 'm1', zid: 'x1', type: 2, name: 'Báo giá' }); kho.q("INSERT INTO the(id,ten,mau) VALUES(9,'Hạng',1)").run(); for (const c of ['z1:0:40001', 'z1:0:40002', 'z1:1:88001', 'm1:2:x1']) kho.q('INSERT INTO thec(the,conv) VALUES(9,?)').run(c); kho.set('nhan.tt', { 9: { z: 1, hex: MAU_ZALO[2], tt: 1 } }); kho.set('nhan.z1', { uid: '', ver: 1, ds: [1, 2].map(i => ({ zid: i, the: 9, ten: i === 1 ? 'Hàng' : 'Hạng', hex: MAU_ZALO[i], tt: i - 1 })) }); return { z, ...o }; };
test('kho cũ đã gộp hai nhãn khác dấu: lần đọc kế tách ra, đúng cuộc nào nhãn nấy; ghi hay xoá ngay lúc chưa tách cũng trúng đúng nhãn', async () => {
  const a = daGop(); await a.n.keo('z1', 0); assert.deepEqual(a.n.ds().map(x => x.ten), ['Hàng', 'Hạng']); assert.equal(a.ten('Hạng').id, 9); assert.deepEqual(['z1:0:40001', 'z1:0:40002', 'z1:1:88001', 'm1:2:x1'].map(a.cua), [['Hàng'], ['Hạng'], ['Hạng'], ['Hạng']]); assert.equal(await a.n.keo('z1', 0), 0); assert.equal(a.z.S.ghi, 0, 'tách trong app, không ghi gì lên Zalo');
  const b = daGop(); await b.n.gan('z1:0:40001', 9, true); assert.deepEqual(b.z.S.labelData.map(l => l.conversations), [[], ['40002', 'g88001', '40001']]); assert.deepEqual(b.n.ds().map(x => x.ten), ['Hàng', 'Hạng']);
  const c = daGop(); await c.n.luu({ id: 9, ten: 'Hạng A', hex: '#FAC000' }); assert.deepEqual(c.z.S.labelData.map(l => l.text), ['Hàng', 'Hạng A']); assert.deepEqual(c.cua('z1:0:40001'), ['Hàng']); const d = daGop(); await d.n.xoa(9); assert.deepEqual(d.z.S.labelData.map(l => l.text), ['Hàng']); assert.deepEqual([d.n.ds().map(x => x.ten), d.cua('z1:0:40001'), d.cua('z1:0:40002')], [['Hàng'], ['Hàng'], []]);
});

/* ---- qua máy chủ thật với Zalo giả ---- */
const AN = 'z2:0:40001', BINH = 'z2:0:40002', LA = 'z2:0:40009', NHOM = 'z2:1:88001'; let A, U, ck, z;
const goi = async (k, b) => { const r = await fetch(`${U}/api/${k}`, { method: b === undefined ? 'GET' : 'POST', headers: { cookie: ck, ...(b === undefined ? {} : { 'content-type': 'application/json', 'x-mm': '1' }) }, body: b === undefined ? undefined : JSON.stringify(b) }); return { st: r.status, j: await r.json().catch(() => null), r }; };
const tin = async (...a) => { const id = z.tin(...a); return doi(() => A.kho.q('SELECT r FROM msg WHERE id=?').get(`z2:${id}`)?.r); }, ds = async q => { const { j } = await goi(`convs?acc=z2&${q}`); return j.convs.map(c => c.id); };
before(async () => {
  z = await zaloGia({ nguoi: { 40001: 'An Vật Tư', 40002: 'Bình Kho', 40003: 'Cường' }, nhom: { 88001: { ten: 'Nhóm Kho', truong: '40002', tv: ['40001', '40002', '70000'], cai: {} } } }); z.S.the = { version: 3, labelData: [L(1, 'Khách hàng', ['40001', 'g88001']), L(2, 'Công việc', ['40003'])] };
  A = await dung({ data: tam(), bot: '', port: 0, tele: null, claude: { co: false }, log: () => {}, hoan: 0, nhip: 40, zalo: vaoGia(z) }); U = `http://127.0.0.1:${A.port}`; A.nick.z2.nghiNhom = A.nick.z2.nghiAnh = 5;
  ck = (await goi('vao', { mk: 'mat-khau-thu' })).r.headers.get('set-cookie').split(';')[0]; await goi('zalo/qr', { acc: 'z2', hieu: true }); await doi(() => A.nick.z2.tt.st === 'ok' && A.kho.conv(NHOM) && A.kho.conv('z2:0:40003')); await goi('set', { gui: true });
  await tin('40001', 'Chào anh'); await tin('40002', 'Kho báo'); await tin('40002', 'Họp lúc 3h', { nhom: '88001' }); await tin('40009', 'Em bên quảng cáo');
});
after(async () => { await A.tat(); });
test('lọc theo một hay nhiều nhãn, kèm người lạ, chồng lên mục Chưa đọc; số đếm đi theo lọc', async () => {
  const t = (await goi('the/zalo', {})).j.ds, [k, v] = ['Khách hàng', 'Công việc'].map(x => t.find(y => y.ten === x)); assert.deepEqual([k.n, v.n], [2, 1]); assert.deepEqual((await goi('state')).j.the.map(x => x.ten), ['Khách hàng', 'Công việc']);
  assert.deepEqual((await ds(`the=${k.id}`)).sort(), [AN, NHOM]); assert.deepEqual(await ds(`the=${v.id}`), ['z2:0:40003'], 'chưa có tin nào vẫn phải thấy'); assert.deepEqual((await ds(`the=${k.id},${v.id}`)).sort(), [AN, 'z2:0:40003', NHOM].sort()); assert.deepEqual(await ds('la=1'), [LA]); assert.deepEqual((await ds(`the=${k.id}&la=1`)).sort(), [AN, LA, NHOM]);
  await goi('conv', { id: AN, doc: true }); assert.deepEqual(await ds(`tab=chuadoc&the=${k.id}`), [NHOM]); const d = (await goi(`convs?acc=z2&the=${k.id}`)).j.dem; assert.equal(d.chuadoc, 1); assert.equal((await goi('convs?acc=z2')).j.dem.chuadoc, 3); assert.equal((await goi(`convs?acc=z2&the=${k.id}`)).j.convs.find(c => c.id === AN).the[0], k.id);
  await goi('conv', { id: AN, ghim: true }); assert.equal((await ds(`the=${k.id}`))[0], AN, 'cuộc ghim vẫn đứng đầu khi lọc'); await goi('conv', { id: AN, ghim: false }); A.kho.q('UPDATE conv SET kin=1 WHERE id=?').run(AN); assert.deepEqual(await ds(`the=${k.id}`), [NHOM], 'cuộc đang ẩn không lộ ra'); assert.equal((await goi('the')).j.ds[0].n, 1); A.kho.q('UPDATE conv SET kin=0 WHERE id=?').run(AN);
});
test('gắn, thêm, sửa, xoá nhãn qua đường của app đều tới Zalo; mã nhãn sai thì báo 404', async () => {
  const t = (await goi('the')).j.ds, v = t.find(x => x.ten === 'Công việc'); assert.equal((await goi('the/gan', { id: BINH, the: v.id, on: true })).j.zalo, true); assert.deepEqual(z.S.the.labelData[1].conversations, ['40003', '40002']); assert.equal((await goi('the/gan', { id: BINH, the: 999, on: true })).st, 404); assert.equal((await goi('the/gan', { id: 'z2:0:1', the: v.id, on: true })).st, 404);
  assert.equal((await goi('the', { id: v.id, ten: 'Việc gấp', hex: '#FF6905' })).st, 200); assert.equal(z.S.the.labelData[1].text, 'Việc gấp'); assert.equal((await goi('the', { ten: 'việc GẤP' })).st, 409); await goi('the/xoa', { id: v.id }); assert.deepEqual(z.S.the.labelData.map(x => x.text), ['Khách hàng']); assert.deepEqual((await goi('the')).j.ds.map(x => x.ten), ['Khách hàng']); assert.equal(A.kho.q('SELECT count(*) n FROM thec WHERE conv=?').get(BINH).n, 0);
});
