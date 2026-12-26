// Một người một tên: tên chủ đặt trên Zalo hiện ở mọi chỗ trong app, tin cũ cũng vậy, nhận ra người bằng mã tài khoản. Chữ gửi ra ngoài thì mang tên gốc.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { dung } from '../server.mjs';
import { Kho } from '../lib/kho.mjs';
import { GocViec } from '../lib/goc-viec.mjs';
import { NickZalo } from '../lib/zalo.mjs';
import { viTri } from '../public/tach.js';
import { botGia, PNG } from './gia.mjs';
import { vaoGia, zaloGia } from './gia-zalo.mjs';
import { moCong, thuVienBot } from './gia-cong.mjs';

const ngu = ms => new Promise(r => setTimeout(r, ms)), doi = async (f, ms = 15000) => { const t = Date.now(); for (;;) { const r = await f(); if (r) return r; if (Date.now() - t > ms) throw new Error('đợi quá lâu: ' + f); await ngu(20); } };
const T = Date.now() - 864e5, moKho = t => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'mmten-')), kho = new Kho(d); t.after(() => { try { kho.close(); } catch { /* đóng rồi */ } fs.rmSync(d, { recursive: true, force: true }); }); kho.q("INSERT OR IGNORE INTO acc(id,kind,name,who) VALUES('z1','zalo','Zalo 1','Chủ Nick'),('t1','tele','Tele','Chủ Nick'),('m1','mail','Mail','')").run(); kho.set('z1.uid', '55555'); return kho; };
let so = 0; const G = 'z1:1:801', tin = (kho, conv, uid, who, text = 'chào', o = {}) => kho.add({ id: `${conv.split(':')[0]}:${++so + 7e6}`, conv, ts: T + so * 1000, uid, who, self: false, kind: 'text', text, x: {}, ...o }), ai = (kho, r) => kho.q('SELECT who FROM msg WHERE r=?').get(r).who;
const nhom = (kho, tv, zid = '801') => { const c = kho.setConv({ acc: 'z1', zid, type: 1, name: `Nhóm ${zid}` }); kho.setTV(c, tv, '', []); return c; };
/** Tin nằm sẵn trong kho từ bản trước: ghi thẳng, không qua luật tên mới */
const cu = (kho, conv, uid, who, text = 'tin cũ', self = 0) => { const r = tin(kho, conv, '', 'tạm', text); if (who) kho.setWho(r, who); kho.q('UPDATE msg SET uid=?,who=?,self=? WHERE r=?').run(uid, who, self, r); return r; };

test('tin tới mang tên gốc thì hiện tên chủ đặt; đổi tên thì tin cũ, cuộc riêng, dòng cuối đổi theo', async t => {
  const kho = moKho(t), { ng } = kho; nhom(kho, ['11111', '22222']); kho.setConv({ acc: 'z1', zid: '11111', type: 0, name: 'Đinh Tấn Gốc' }); kho.setTen('z1', '11111', 'Đinh Tấn Gốc'); kho.setTen('z1', '22222', 'Lê Thị Khác');
  const a = tin(kho, G, '11111', 'Đinh Tấn Gốc'), b = tin(kho, G, '22222', 'Lê Thị Khác'), c = tin(kho, 'z1:0:11111', '11111', 'Đinh Tấn Gốc'), d = tin(kho, G, '11111', 'Đinh Tấn Gốc', 'cuối'); kho.tinhLai('z1');
  ng.dat('z1', '11111', 'Chú Gốc', 'Đinh Tấn Gốc'); assert.equal(kho.tenOf('z1', '11111'), 'Chú Gốc'); assert.equal(kho.conv('z1:0:11111').name, 'Chú Gốc'); await doi(() => ai(kho, d) === 'Chú Gốc'); assert.deepEqual([a, b, c].map(r => ai(kho, r)), ['Chú Gốc', 'Lê Thị Khác', 'Chú Gốc']); await doi(() => kho.conv(G).last_who === 'Chú Gốc');
  assert.equal(ai(kho, tin(kho, G, '11111', 'Đinh Tấn Gốc')), 'Chú Gốc', 'tin mới tới'); assert.equal(ng.gocCua('z1', '11111'), 'Đinh Tấn Gốc'); assert.equal(ng.gocCua('z1', '22222'), 'Lê Thị Khác');
  // Tìm bằng tên nào cũng ra, kể cả sau khi tin đã đổi sang tên mới
  for (const q of ['chú gốc', 'dinh tan goc']) assert.equal(kho.timTin({ q, limit: 50 }).length, 4, q); assert.equal(kho.timTin({ q: 'dinh tan goc cuoi' }).length, 1); assert.deepEqual(kho.convs({ q: 'đinh tấn' }).map(x => x.id), []); assert.deepEqual(kho.convs({ q: 'đinh tấn gốc' }).map(x => x.id), ['z1:0:11111']);
  // Bỏ tên gợi nhớ thì về tên gốc
  ng.dat('z1', '11111', 'Đinh Tấn Gốc', 'Đinh Tấn Gốc'); await doi(() => ai(kho, d) === 'Đinh Tấn Gốc'); assert.equal(ng.daDat('z1', '11111'), false); assert.equal(kho.conv('z1:0:11111').name, 'Đinh Tấn Gốc');
});
test('hai người trùng tên vẫn là hai người; một người hai tên chỉ là một', t => {
  const kho = moKho(t); nhom(kho, ['11111', '22222']); kho.setTen('z1', '11111', 'Minh'); kho.setTen('z1', '22222', 'Minh'); for (const u of ['11111', '22222', '11111']) tin(kho, G, u, 'Minh'); kho.ng.dat('z1', '11111', 'Minh Hai', 'Minh');
  assert.equal(kho.timTin({ q: '', convs: [G], nguoi: '11111' }).length, 2); assert.equal(kho.timTin({ q: '', convs: [G], nguoi: '22222' }).length, 1); assert.equal(kho.ng.theoTen(G, 'Minh'), '', 'cả hai từng mang tên Minh thì không đoán'); assert.deepEqual(kho.ng.ungVien(G, 'Minh').sort(), ['11111', '22222']); assert.equal(kho.ng.theoTen(G, 'Minh Hai'), '11111');
});
test('sửa kho cũ một lần: đúng tên theo mã, tin thiếu mã chỉ điền khi trong nhóm đó có đúng một người', async t => {
  const kho = moKho(t), { ng } = kho; nhom(kho, ['11111', '22222', '33333', '44444']); nhom(kho, ['22222'], '802'); kho.setConv({ acc: 'z1', zid: '11111', type: 0, name: 'Chú Gốc' }); for (const [u, n] of [['11111', 'Chú Gốc'], ['22222', 'Lan'], ['33333', 'Tú'], ['44444', 'Tú']]) kho.q('INSERT INTO ten(acc,uid,name) VALUES(?,?,?)').run('z1', u, n);
  const r = { a: cu(kho, G, '11111', 'Đinh Tấn Gốc'), b: cu(kho, G, '', 'Đinh Tấn Gốc'), c: cu(kho, G, '', 'Chú Gốc'), tu: cu(kho, G, '', 'Tú'), la: cu(kho, G, '', 'Người Đã Rời'), rong: cu(kho, G, '', ''), rieng: cu(kho, 'z1:0:11111', '', 'Đinh Tấn Gốc'), riengRong: cu(kho, 'z1:0:11111', '', ''), khacNhom: cu(kho, 'z1:1:802', '', 'Đinh Tấn Gốc'), moi: cu(kho, G, '66666', 'Chưa Có Trong Danh Bạ'), minh: cu(kho, G, '', '', 'của mình', 1), tele: 0 };
  const k = await ng.vaMot(); assert.ok(k.n >= 5); assert.equal(k.ma, 4); const xem = x => { const m = kho.q('SELECT uid,who FROM msg WHERE r=?').get(r[x]); return `${m.uid} ${m.who}`; };
  assert.deepEqual(['a', 'b', 'c', 'tu', 'la', 'rong', 'rieng', 'riengRong', 'khacNhom', 'moi', 'minh'].map(xem), ['11111 Chú Gốc', '11111 Chú Gốc', '11111 Chú Gốc', ' Tú', ' Người Đã Rời', ' ', '11111 Chú Gốc', '11111 Chú Gốc', ' Đinh Tấn Gốc', '66666 Chưa Có Trong Danh Bạ', ' ']);
  assert.equal(kho.tenOf('z1', '66666'), 'Chưa Có Trong Danh Bạ'); assert.equal(await ng.vaMot(), null, 'chỉ làm một lần'); assert.ok(ng.moiTen('z1', '11111').includes('Đinh Tấn Gốc')); assert.equal(kho.timTin({ q: 'chú gốc tin cũ' }).length, 5);
});
test('người trong nhóm cũ chỉ có mã: hỏi Zalo dần, nhóm ít tin trước, mỗi lần 50 người, không hỏi lại, tắt giữa chừng thì làm tiếp', async t => {
  const kho = moKho(t), goi = [], log = []; nhom(kho, []); nhom(kho, [], '700'); const L = []; kho.tx(() => { for (let i = 0; i < 3200; i++) { const u = String(700000 + i % 120); L.push([cu(kho, 'z1:1:700', u, ''), u]); } for (let i = 0; i < 60; i++) { const u = String(800000 + i); L.push([cu(kho, G, u, ''), u]); } cu(kho, G, '', ''); cu(kho, G, '55555', '', 'của mình', 1); });
  kho.setTen('z1', '800003', 'Đã Biết'); kho.tinhLai('z1'); kho.q('UPDATE conv SET n=(SELECT count(*) FROM msg WHERE conv=conv.id)').run();
  const nick = () => Object.assign(Object.create(NickZalo.prototype), { kho, acc: 'z1', uid: '55555', log: x => log.push(x), nghiAnh: 1, nghiHoi: 1, nghiCu: 15, api: { getUserInfo: async b => { goi.push(b); return { changed_profiles: Object.fromEntries(b.filter(u => u !== '800005').map(u => [u, { userId: u, displayName: `Tên ${u}`, zaloName: `Tên ${u}`, avatar: '' }])) }; } } });
  const a = nick(); a.nghiCu = 150; /* đủ lâu để lần nào cũng dừng được đúng giữa hai lượt */ a.hoiNguoiCu(); await doi(() => goi.length >= 2 && kho.get('z1.nguoiCu')?.r); a.tat = true; clearTimeout(a.henCu); const giua = goi.length; assert.ok(goi.slice(0, 2).flat().every((u, i) => (i < 59 ? u.startsWith('8') : u.startsWith('7'))), 'nhóm ít tin đi trước'); await ngu(60); assert.ok(goi.length <= giua + 1, 'tắt rồi thì thôi');
  const b = nick(); b.hoiNguoiCu(); await doi(() => kho.get('z1.nguoiCu')?.xong); assert.ok(goi.every(x => x.length <= 50)); const dem = {}; for (const u of goi.flat()) dem[u] = (dem[u] || 0) + 1; assert.equal(Object.keys(dem).length, 179); assert.ok(!dem['800003'] && !dem['55555']); assert.ok(Object.values(dem).every(n => n <= 2), 'chỉ lượt đang dở lúc tắt mới bị hỏi lại');
  await doi(() => L.every(([r, u]) => ai(kho, r) === (u === '800005' ? '' : u === '800003' ? 'Đã Biết' : `Tên ${u}`))); const n = goi.length; await b.hoiNguoiCu(); await ngu(40); assert.equal(goi.length, n, 'xong rồi thì không hỏi nữa');
});
test('tắt giữa chừng thì lần sau đổi nốt', async t => {
  const kho = moKho(t); nhom(kho, ['11111']); kho.setTen('z1', '11111', 'Tên Cũ'); const r = tin(kho, G, '11111', 'Tên Cũ'); kho.ng.nghiHen = 9e5; kho.setTen('z1', '11111', 'Tên Mới'); assert.equal(ai(kho, r), 'Tên Cũ'); assert.deepEqual(kho.get('ten.cho'), ['z1:11111']); kho.ng.cho = null; assert.equal(await kho.ng.chay(), 1); assert.equal(ai(kho, r), 'Tên Mới'); assert.deepEqual(kho.get('ten.cho'), []);
});
test('tag: Zalo đổi tên chủ đặt thành tên gốc sau khi gửi thì vẫn tô đủ tên, đúng người, hiện tên chủ đặt', t => {
  const kho = moKho(t), { ng } = kho; nhom(kho, ['11111', '22222', '55555']); kho.setTen('z1', '22222', 'Lan'); kho.setTen('z1', '11111', 'Chú Gốc'); const tag = (text, tg, o = {}) => { const r = tin(kho, G, '22222', 'Lan', text, { x: tg ? { tag: tg } : {}, ...o }); return kho.tin(G, { motTin: r })[0].x.tag; }, s = 'đi chú @Đinh Tấn Gốc';
  assert.deepEqual(tag(s, [[7, 8]]), [[7, 9]], 'chưa biết tên gốc của ai: ít nhất cũng tô hết chữ đang dở');
  assert.deepEqual(tag(s, [[7, 8, '11111']])?.[0].slice(0, 1), [7]); ng.dat('z1', '11111', 'Chú Gốc', 'Đinh Tấn Gốc');
  assert.deepEqual(tag(s, [[7, 8]]), [[7, 13, '11111', 'Chú Gốc']]); assert.deepEqual(tag(s, [[7, 8, '11111']]), [[7, 13, '11111', 'Chú Gốc']]); assert.deepEqual(tag(s), [[7, 13, '11111', 'Chú Gốc']], 'bot không cất vị trí thì dò theo tên');
  assert.deepEqual(tag('@Chú Gốc ơi', [[0, 8]]), [[0, 8, '11111']]); assert.deepEqual(tag('@All họp', [[0, 4]]), [[0, 4]]); assert.deepEqual(tag('@Chủ Nick xem'), [[0, 9, '55555']]); assert.deepEqual(tag('@Lan với @Đinh Tấn Gốc, a@Lan.vn', null), [[0, 4, '22222'], [9, 13, '11111', 'Chú Gốc']]); assert.equal(tag('mail: x@y.vn'), undefined); assert.equal(tag('@Người Lạ đâu'), undefined);
  assert.equal(ng.chuHien(G, 'nhờ @Đinh Tấn Gốc và @Đinh Tấn Gốcx'), 'nhờ @Chú Gốc và @Đinh Tấn Gốcx'); assert.equal(ng.chuHien('z1:0:11111', '@Đinh Tấn Gốc'), '@Đinh Tấn Gốc');
});
test('chữ gửi ra ngoài: tên chủ đặt đổi về tên gốc, kiểu chữ dời theo, hai người trùng tên gốc không lẫn', t => {
  const kho = moKho(t), { ng } = kho; ng.dat('z1', '11111', 'Chú A', 'Minh'); ng.dat('z1', '22222', 'Thằng Em Lười', 'Minh'); ng.dat('z1', '33333', 'Bà Chằn', 'Trương Thị Mềm Mỏng'); const s = 'a @Thằng Em Lười với @Chú A và @Bà Chằn xem', x = i => s.indexOf(i);
  const g = ng.raNgoai('z1', s, [[x('với'), 3, 'b'], [x('@Bà'), 12, 'i']], [{ uid: '11111', ten: 'Chú A' }, { uid: '22222', ten: 'Thằng Em Lười' }, { uid: '33333', ten: 'Bà Chằn' }]);
  assert.equal(g.text, 'a @Minh với @Minh và @Trương Thị Mềm Mỏng xem'); assert.deepEqual(g.st.map(([p, n]) => g.text.substr(p, n)), ['với', '@Trương Thị Mềm Mỏng xem']); assert.deepEqual(viTri(g.text, g.tag).map(([a, b, t]) => [g.text.slice(a, b), t.uid]), [['@Minh', '22222'], ['@Minh', '11111'], ['@Trương Thị Mềm Mỏng', '33333']]);
  assert.deepEqual(ng.raNgoai('z1', 'nói về Chú A thôi', undefined, undefined), { text: 'nói về Chú A thôi', st: undefined, tag: undefined }, 'chữ thường thì không đụng'); const lai = ng.raNgoai('z1', g.text, g.st, g.tag); assert.equal(lai.text, g.text, 'gửi lại phần còn dở thì không đổi lần nữa');
});
test('trích dẫn, cảm xúc, việc của bot, tên hỏi lại đều theo tên chủ đặt', async t => {
  const kho = moKho(t), { ng } = kho; nhom(kho, ['11111', '22222']); kho.setTen('z1', '22222', 'Lan'); kho.setTen('z1', '11111', 'Đinh Tấn Gốc'); const goc = tin(kho, G, '11111', 'Đinh Tấn Gốc', 'gửi báo giá ống thép cho anh nhé'); ng.dat('z1', '11111', 'Chú Gốc', 'Đinh Tấn Gốc'); await doi(() => ai(kho, goc) === 'Chú Gốc');
  const id = kho.q('SELECT id FROM msg WHERE r=?').get(goc).id.slice(3), a = tin(kho, G, '22222', 'Lan', 'dạ', { reply: { who: 'Đinh Tấn Gốc', text: 'gửi báo giá', g: id } }), b = tin(kho, G, '22222', 'Lan', 'dạ', { reply: { who: 'Đinh Tấn Gốc', text: '@Đinh Tấn Gốc đâu', g: '1' } }), xem = r => kho.tin(G, { motTin: r })[0];
  assert.equal(xem(a).reply.who, 'Chú Gốc'); assert.deepEqual([xem(b).reply.who, xem(b).reply.text], ['Chú Gốc', '@Chú Gốc đâu']); kho.setCx(goc, '11111', '/-heart', 'Đinh Tấn Gốc', T); assert.deepEqual(xem(goc).cx[0].ai, ['Chú Gốc']);
  assert.equal(ng.hien(G, 'Đinh Tấn Gốc'), 'Chú Gốc'); assert.equal(ng.hien(G, 'Ai Đó'), 'Ai Đó'); assert.equal(ng.hien('z1:1:999', 'Đinh Tấn Gốc'), 'Đinh Tấn Gốc', 'người đó không ở nhóm này'); kho.setTen('z1', '22222', 'Đinh Tấn Gốc'); assert.equal(ng.hien(G, 'Đinh Tấn Gốc'), 'Đinh Tấn Gốc', 'trong nhóm có người khác đang mang đúng tên này');
  kho.setConv({ acc: 'z1', zid: '11111', type: 0, name: 'Chú Gốc' }); const v = new GocViec(kho, 'z1').nap().mot({ id: 1, conv: 'Đinh Tấn Gốc', from: 'Đinh Tấn Gốc', quote: 'gửi báo giá ống thép cho anh nhé', createdAt: Date.now() }); assert.equal(v.r, goc);
});

let A, B, C, U, ck, data, z1, z2; const H = { 'content-type': 'application/json', 'x-mm': '1' }, goi = async (k, b) => { const r = await fetch(`${U}/api/${k}`, { method: b === undefined ? 'GET' : 'POST', headers: { cookie: ck, ...(b === undefined ? {} : H) }, body: b === undefined ? undefined : JSON.stringify(b) }); return { st: r.status, j: await r.json().catch(() => null), r }; };
const xong = id => doi(() => { const g = A.kho.q('SELECT * FROM gui WHERE id=?').get(id); return ['xong', 'loi', 'huy'].includes(g?.st) && g; }), GUI = /\/(sms|sendmsg|mention|quote)$/, cuoi = z => z.lenh.filter(l => GUI.test(l[0])).at(-1)[1];
before(async () => {
  B = botGia(); data = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-')); const tb = thuVienBot ? { thuVien: thuVienBot } : {};
  z1 = await zaloGia({ toi: '555', ten: 'Chủ Nick Thử', nguoi: { 900: 'Chú Hoà' }, nhom: { 901: { ten: 'Sông Xanh', truong: '555', tv: ['555', '900'], cai: {} } }, ...tb }); z1.S.goc[900] = 'Hoà';
  z2 = await zaloGia({ nguoi: { 40001: 'Sếp An', 40002: 'Bình Kho' }, nhom: { 88001: { ten: 'Nhóm Kho', truong: '40001', tv: ['40001', '40002', '70000'], cai: {} } } }); z2.S.goc[40001] = 'Nguyễn Văn An';
  A = await dung({ data, bot: B.dir, port: 0, tele: null, claude: { co: false }, log: process.env.LOG ? console.log : () => {}, hoan: 0, nhip: 40, cong: { cho: 40, xa: 80 }, tep: { fetchFn: async () => new Response(PNG) }, zalo: vaoGia(z2) }); U = `http://127.0.0.1:${A.port}`; await A.xong;
  ck = (await goi('vao', { mk: 'mat-khau-thu' })).r.headers.get('set-cookie').split(';')[0]; C = await moCong(B.dir, z1); await goi('zalo/qr', { acc: 'z2', hieu: true }); await goi('set', { gui: true }); await doi(() => A.nick.z2.tt.st === 'ok' && A.kho.conv('z2:1:88001') && A.nick.z1?.muc?.mb === 1024 && A.kho.get('z1.lucBan'));
});
after(async () => { await A.tat(); await C.tat(); fs.rmSync(data, { recursive: true, force: true }); fs.rmSync(B.dir, { recursive: true, force: true }); });

for (const [ten, z, acc, nhomId, uid, dat, goc] of [['nick QR', () => z2, 'z2', 'z2:1:88001', '40001', 'Sếp An', 'Nguyễn Văn An'], ['nick do bot giữ', () => z1, 'z1', 'z1:1:901', '900', 'Chú Hoà', 'Hoà']]) test(`${ten}: tag bằng tên chủ đặt thì Zalo nhận tên gốc, trong app vẫn hiện tên chủ đặt và bấm vào đúng người`, async () => {
  assert.equal(A.kho.tenOf(acc, uid), dat); assert.equal(A.kho.ng.gocCua(acc, uid), goc); const g = await xong((await goi('gui', { id: nhomId, text: `nhờ @${dat} xem gấp`, tag: [{ uid, ten: dat }], st: [[nhomId.length < 99 ? `nhờ @${dat} `.length : 0, 3, 'b']] })).j.id); assert.equal(g.st, 'xong', g.err);
  const l = cuoi(z()), nh = JSON.parse(l.mentionInfo), k = JSON.parse(l.textProperties).styles[0]; assert.equal(l.message, `nhờ @${goc} xem gấp`); assert.deepEqual([l.message.substr(nh[0].pos, nh[0].len), nh[0].uid], [`@${goc}`, uid]); assert.equal(l.message.substr(k.start, k.len), 'xem');
  const m = (await goi(`conv?id=${encodeURIComponent(nhomId)}`)).j.tin.at(-1); assert.deepEqual(m.x.tag, [[4, goc.length + 1, uid, dat]]); assert.equal((await goi(`convs?acc=${acc}`)).j.convs.find(c => c.id === nhomId).last, `nhờ @${dat} xem gấp`);
});
test('ghim tin của người khác vào nhóm: nhóm thấy tên gốc, app thấy tên chủ đặt', async () => {
  z2.L.emit('message', { type: 1, threadId: '88001', isSelf: false, data: { msgId: '777001', cliMsgId: '1', uidFrom: '40001', dName: 'Nguyễn Văn An', ts: String(Date.now()), msgType: 'webchat', content: 'lịch họp thứ hai' } }); const m = await doi(() => A.kho.q("SELECT r,who FROM msg WHERE id='z2:777001'").get()); assert.equal(m.who, 'Sếp An');
  await A.nick.z2.ghimTin(m.r); const g = z2.S.ghimNhom[88001][0]; assert.equal(JSON.parse(g.params).senderName, 'Nguyễn Văn An'); assert.equal((await A.nick.z2.dsGhim('z2:1:88001', true)).ds[0].ai, 'Sếp An');
});
test('chủ đặt tên trên điện thoại: app tự biết khi hỏi lại danh bạ, khi mở thông tin người, khi người đó nhắn tới', async () => {
  const { kho, nick: { z2: n } } = A; z2.S.nguoi[40002] = 'Em Bình'; z2.S.goc[40002] = 'Bình Kho'; kho.set('z2.lucBan', 1); await n.hoiBan(); assert.equal(kho.tenOf('z2', '40002'), 'Em Bình'); assert.equal(kho.ng.gocCua('z2', '40002'), 'Bình Kho');
  // Người chưa kết bạn đổi tên Zalo: tin mới mang tên khác, app hỏi Zalo một lần rồi theo tên mới
  const nhan = (id, dName, uid = '40009') => z2.L.emit('message', { type: 1, threadId: '88001', isSelf: false, data: { msgId: id, cliMsgId: '1', uidFrom: uid, dName, ts: String(Date.now()), msgType: 'webchat', content: `tin ${id}` } }), hoi = () => z2.lenh.filter(l => /getprofiles/.test(l[0]) && JSON.stringify(l[1]).includes('40009')).length; kho.setAnh('z2', 'u', '40009', 'https://x/a.jpg');
  nhan('777010', 'Tên Đầu'); z2.S.nguoi[40009] = 'Tên Sau'; z2.S.trang[40009] = { zaloName: 'Tên Sau' }; const h = hoi(); nhan('777011', 'Tên Sau'); await doi(() => kho.tenOf('z2', '40009') === 'Tên Sau'); await doi(() => ['z2:777010', 'z2:777011'].every(i => kho.q('SELECT who FROM msg WHERE id=?').get(i).who === 'Tên Sau')); assert.ok(hoi() > h);
  // Đặt tên cho người đó trên điện thoại, mở thông tin ra là thấy; hồ sơ không kèm tên gợi nhớ thì không xoá tên đã đặt
  z2.S.nguoi[40009] = 'Thợ Sơn'; assert.equal((await n.xemNguoi('40009')).ten, 'Thợ Sơn'); await doi(() => kho.q("SELECT who FROM msg WHERE id='z2:777010'").get().who === 'Thợ Sơn'); z2.S.nguoi[40009] = 'Tên Sau'; assert.equal((await n.xemNguoi('40009')).ten, 'Thợ Sơn'); const k = hoi(); nhan('777012', 'Tên Sau'); await ngu(150); assert.equal(kho.q("SELECT who FROM msg WHERE id='z2:777012'").get().who, 'Thợ Sơn'); assert.equal(hoi(), k, 'biết rồi thì không hỏi nữa');
  await n.doiTenNguoi('40009', 'Thợ Sơn Nhà'); assert.equal(kho.ng.gocCua('z2', '40009'), 'Tên Sau'); await doi(() => kho.q("SELECT who FROM msg WHERE id='z2:777012'").get().who === 'Thợ Sơn Nhà');
});
test('kho ảnh, tệp và ô tìm người gửi: mỗi người một dòng, gõ tên nào cũng ra; tên trong tin không kèm mã thì dò đúng người', async () => {
  const { kho } = A, c = 'z2:1:88001'; for (const [i, w] of [['40001', 'Nguyễn Văn An'], ['40001', 'Sếp An'], ['', 'Người Đã Rời']].entries()) kho.add({ id: `z2:88${i}00`, conv: c, ts: Date.now() + i, uid: w[0], who: w[1], self: false, kind: 'file', text: `a${i}.pdf`, x: { name: `a${i}.pdf`, size: 9, href: 'https://x/a' } });
  const q = o => `id=${encodeURIComponent(c)}&${new URLSearchParams(o)}`, l = (await goi(`suu/loc?${q({ loai: 'tep', can: 'nguoi' })}`)).j.ds; assert.deepEqual(l.map(x => [x.k, x.ten, x.gz, x.n]).sort(), [['40001', 'Sếp An', 'Nguyễn Văn An', 2], ['=Người Đã Rời', 'Người Đã Rời', undefined, 1]].sort()); assert.equal((await goi(`suu?${q({ loai: 'tep', nguoi: '40001' })}`)).j.ds.length, 2); assert.deepEqual((await goi(`suu?${q({ loai: 'tep', nguoi: '=Người Đã Rời' })}`)).j.ds.map(m => m.nk), ['=Người Đã Rời']); assert.equal((await goi(`suu?${q({ loai: 'tep', q: 'nguyễn văn an' })}`)).j.ds.length, 2);
  const t = (await goi(`suu/loc?${q({ loai: 'tin', can: 'nguoi' })}`)).j.ds; assert.equal(t.filter(x => x.k === '40001').length, 1); assert.equal(new Set(t.map(x => x.k)).size, t.length); assert.ok((await goi(`search?conv=${encodeURIComponent(c)}&nguoi=40001`)).j.tin.every(m => m.who === 'Sếp An'));
  const d = async ten => (await goi(`nguoi/do?${q({ ten })}`)).j; assert.equal((await d('Nguyễn Văn An')).uid, '40001'); assert.equal((await d('Sếp An')).uid, '40001'); assert.equal((await d('Không Có')).uid, ''); z2.S.nhom[88001].tv.push('40010'); kho.setTV(c, ['40001', '40002', '40010', '70000'], '40001', []); kho.setTen('z2', '40010', 'Nguyễn Văn An'); const h = await d('Nguyễn Văn An'); assert.equal(h.uid, ''); assert.deepEqual(h.ds.map(x => [x.uid, x.ten, x.gz]).sort(), [['40001', 'Sếp An', 'Nguyễn Văn An'], ['40010', 'Nguyễn Văn An', undefined]]);
  const tv = (await goi(`tt?id=${encodeURIComponent(c)}`)).j.tv.ds.find(v => v.uid === '40001'); assert.deepEqual([tv.name, tv.gz], ['Sếp An', 'Nguyễn Văn An']);
});
