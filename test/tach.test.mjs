// Tin dài tự tách ra rồi gửi: chỗ cắt, thứ tự, kiểu chữ, tên được nhắc, trích dẫn, ảnh kèm; gửi dở mà hỏng thì chỉ gửi tiếp phần còn lại.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { dung } from '../server.mjs';
import { MUC, byte, chia, tach, vua } from '../public/tach.js';
import { botGia, PNG } from './gia.mjs';
import { vaoGia, zaloGia } from './gia-zalo.mjs';
import { moCong, thuVienBot } from './gia-cong.mjs';

const ngu = ms => new Promise(r => setTimeout(r, ms)), doi = async (f, ms = 15000) => { const t = Date.now(); for (;;) { const r = await f(); if (r) return r; if (Date.now() - t > ms) throw new Error('đợi quá lâu: ' + f); await ngu(20); } };
const H = { 'content-type': 'application/json', 'x-mm': '1' }; let A, B, C, U, ck, data, z1, z2;
const goi = async (k, b) => { const r = await fetch(`${U}/api/${k}`, { method: b === undefined ? 'GET' : 'POST', headers: { cookie: ck, ...(b === undefined ? {} : H) }, body: b === undefined ? undefined : JSON.stringify(b) }); return { st: r.status, j: await r.json().catch(() => null), r }; };
const gon = s => s.replace(/\s+/g, ' ').trim(), DONG = i => `Mục ${i}: kiểm khối lượng ống thép D${20 + i % 9}, đối chiếu bản vẽ rồi báo lại trước giờ nghỉ trưa.`, BAI = n => Array.from({ length: n }, (_, i) => DONG(i + 1)).join('\n');
const NICK = [['nick QR', () => z2, 'z2:0:40001', 'z2:1:88001', '40001'], ['nick do bot giữ', () => z1, 'z1:0:900', 'z1:1:901', '900']];
const GUI = /\/(sms|sendmsg|mention|quote)$/, tin = (z, tu) => z.lenh.slice(tu).filter(l => GUI.test(l[0])).map(([k, p]) => ({ k, ...p })), xong = id => doi(() => { const g = A.kho.q('SELECT * FROM gui WHERE id=?').get(id); return ['xong', 'loi', 'huy'].includes(g?.st) && g; });

test('cắt đúng mức, ưu tiên chỗ xuống dòng, không mất chữ nào', () => {
  const s = BAI(120), L = tach(s, MUC.z).map(([a, b]) => s.slice(a, b)); assert.ok(L.length > 3); for (const x of L) { assert.ok(byte(x) <= 3000, `${byte(x)}`); assert.match(x, /^Mục \d+:/); assert.match(x, /trưa\.$/); } assert.equal(L.join('\n'), s); assert.equal(byte(s), Buffer.byteLength(s));
  assert.ok(L.slice(0, -1).every(x => byte(x) > 2500), 'không vụn'); const mot = s.replace(/\n/g, ' '), M = tach(mot, MUC.z).map(([a, b]) => mot.slice(a, b)); assert.equal(M.join(' '), mot); for (const x of M) assert.match(x, /\.$/);
});
test('chuỗi không có chỗ nghỉ, dấu rời, biểu cảm ghép: vẫn vừa mức và không vỡ chữ', () => {
  for (const s of ['x'.repeat(10000), '😀'.repeat(3000), 'e\u0302\u0301'.repeat(3000), '👨‍👩‍👧'.repeat(900), ' '.repeat(9000) + 'cuối']) { const L = tach(s, MUC.z).map(([a, b]) => s.slice(a, b)); assert.equal(L.join(''), s.trim() === s ? s : s.trim()); for (const x of L) { assert.ok(byte(x) <= 3000); assert.ok(x.isWellFormed()); assert.doesNotMatch(x, /^[\p{M}\u200d]/u); assert.doesNotMatch(x, /\u200d$/); } }
  assert.deepEqual(tach('', MUC.z), []); assert.deepEqual(tach('chào', MUC.z), [[0, 4]]); assert.ok(vua('dài'.repeat(9999), null)); const mail = 'a'.repeat(50000); assert.deepEqual(tach(mail, null), [[0, 50000]]);
});
test('thụt đầu dòng của phần sau còn nguyên, dòng trống ở chỗ cắt thì bỏ', () => {
  const s = `${'a'.repeat(2990)}\n\n   - gạch đầu dòng\n   - nữa`, L = tach(s, MUC.z).map(([a, b]) => s.slice(a, b)); assert.deepEqual(L, ['a'.repeat(2990), '   - gạch đầu dòng\n   - nữa']);
});
test('kiểu chữ và tên được nhắc đi đúng phần, tên không bị cắt ngang', () => {
  const s = `${'a'.repeat(2985)} @Nguyễn Văn An xem giúp ${'b '.repeat(1500)}@Nguyễn Văn An nhé`, tag = [{ uid: '1', ten: 'Nguyễn Văn An' }, { uid: '2', ten: 'Nguyễn Văn An' }], dam = s.indexOf('xem'), L = chia(s, [[2980, dam - 2980 + 8, 'b']], tag, MUC.z);
  assert.equal(L.length, 3); for (const p of L) for (const n of p.nhac) assert.equal(p.text.substr(n.pos, n.len), '@Nguyễn Văn An'); assert.deepEqual(L.map(p => p.nhac.map(n => n.uid)), [[], ['1'], ['2']]); assert.deepEqual(L[0].st, [[2980, 5, 'b']]); assert.equal(L[1].text.substr(...L[1].st[0].slice(0, 2)), '@Nguyễn Văn An xem giúp');
  assert.deepEqual(L[0].con.tag.map(t => t.uid), ['1', '2']); assert.deepEqual(L[1].con.tag.map(t => t.uid), ['2']); assert.equal(L[2].con.text, ''); assert.equal(L[0].con.text, s.slice(2986)); const lai = chia(L[0].con.text, L[0].con.st, L[0].con.tag, MUC.z); assert.deepEqual(lai.map(p => [p.text, p.st, p.nhac]), L.slice(1).map(p => [p.text, p.st, p.nhac]));
});

before(async () => {
  B = botGia(); data = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-')); z1 = await zaloGia({ toi: '555', ten: 'Chủ Nick Thử', nguoi: { 900: 'Hoà' }, nhom: { 901: { ten: 'Sông Xanh', truong: '555', tv: ['555', '900'], cai: {} } }, ...(thuVienBot ? { thuVien: thuVienBot } : {}) }); z2 = await zaloGia({ nguoi: { 40001: 'An Vật Tư' }, nhom: { 88001: { ten: 'Nhóm Kho', truong: '40001', tv: ['40001', '70000'], cai: {} } } });
  A = await dung({ data, bot: B.dir, port: 0, tele: null, claude: { co: false }, log: process.env.LOG ? console.log : () => {}, hoan: 0, nhip: 40, cong: { cho: 40, xa: 80 }, tep: { fetchFn: async () => new Response(PNG) }, zalo: vaoGia(z2) }); U = `http://127.0.0.1:${A.port}`; await A.xong;
  ck = (await goi('vao', { mk: 'mat-khau-thu' })).r.headers.get('set-cookie').split(';')[0]; C = await moCong(B.dir, z1); await goi('zalo/qr', { acc: 'z2', hieu: true }); await goi('set', { gui: true });
  await doi(() => A.nick.z2.tt.st === 'ok' && A.kho.conv('z2:1:88001') && A.nick.z1?.muc?.mb === 1024 && A.nick.z2.muc?.mb === 1024);
});
after(async () => { await A.tat(); await C.tat(); fs.rmSync(data, { recursive: true, force: true }); fs.rmSync(B.dir, { recursive: true, force: true }); });

for (const [ten, z, nguoi, nhom, uid] of NICK) test(`${ten}: tin dài đi thành nhiều tin đúng thứ tự, chỉ tin đầu trích dẫn`, async () => {
  const chu = BAI(100), n = z().lenh.length, id = (await goi('gui', { id: nguoi, text: chu })).j.id; assert.equal((await xong(id)).st, 'xong'); const l = tin(z(), n); assert.ok(l.length >= 3); assert.equal(l.map(x => x.message).join('\n'), chu); assert.ok(l.every(x => byte(x.message) <= 3000));
  const cua = A.kho.q('SELECT text FROM msg WHERE conv=? AND self=1 ORDER BY r DESC LIMIT ?').all(nguoi, l.length).reverse().map(m => m.text); assert.deepEqual(cua, l.map(x => x.message)); assert.equal((await goi(`conv?id=${encodeURIComponent(nguoi)}`)).j.cho.length, 0);
  const goc = A.kho.add({ id: `${nhom.slice(0, 2)}:99${uid}`, conv: nhom, ts: Date.now(), uid, who: 'An', kind: 'text', text: 'gửi danh sách giúp em', x: {} }), k = z().lenh.length, tenN = 'An Vật Tư', s = `@${tenN} đây nha\n${chu}\n@${tenN} xem xong báo lại`; const g = (await goi('gui', { id: nhom, text: s, trich: goc, khan: 1, tag: [{ uid, ten: tenN }, { uid, ten: tenN }], st: [[0, 5, 'b'], [s.length - 7, 7, 'i']] })).j; assert.equal((await xong(g.id)).st, 'xong');
  const m = tin(z(), k); assert.equal(m.map(x => x.message).join('\n'), s); assert.match(m[0].k, /\/quote$/); assert.ok(m.slice(1).every(x => !/quote/.test(x.k) && !x.qmsgId)); assert.deepEqual(m.map(x => !!x.metaData), m.map((_, i) => i === 0));
  const cuoi = m.at(-1), nh = JSON.parse(cuoi.mentionInfo), kieu = JSON.parse(cuoi.textProperties).styles; assert.equal(cuoi.message.substr(nh[0].pos, nh[0].len), `@${tenN}`); assert.equal(nh.length, 1); assert.deepEqual([cuoi.message.substr(kieu[0].start, kieu[0].len), kieu[0].st], ['báo lại', 'i']); assert.equal(JSON.parse(m[0].mentionInfo).length, 1);
});
for (const [ten, z, nguoi] of NICK) test(`${ten}: đang gửi dở mà hỏng thì giữ phần còn lại, Gửi lại không trùng tin nào`, async () => {
  const chu = BAI(110), n = z().lenh.length; let dem = 0; z().S.truocGui = () => (++dem === 3 ? 999 : 0); const id = (await goi('gui', { id: nguoi, text: chu })).j.id, g = await xong(id); z().S.truocGui = null; assert.equal(g.st, 'loi'); const di = tin(z(), n).slice(0, 2).map(x => x.message); assert.equal(`${di.join('\n')}\n${g.text}`, chu);
  const k = z().lenh.length; await goi('gui/lai', { id }); assert.equal((await xong(id)).st, 'xong'); assert.equal([...di, ...tin(z(), k).map(x => x.message)].join('\n'), chu);
});
for (const [ten, z, nguoi] of NICK) test(`${ten}: Zalo hạ mức xuống mà app chưa biết thì tự tách nhỏ hơn`, async () => {
  const chu = BAI(60), n = z().lenh.length; z().S.mucChu = 2000; const id = (await goi('gui', { id: nguoi, text: chu })).j.id, g = await xong(id); z().S.mucChu = 0; assert.equal(g.st, 'xong', g.err); const l = tin(z(), n).filter(x => byte(x.message) <= 2000); assert.equal(l.map(x => x.message).join('\n'), chu);
});
for (const [ten, z, nguoi] of NICK) test(`${ten}: một ảnh kèm chữ dài thì chữ tách riêng, chữ vừa thì vẫn là chú thích`, async () => {
  const tep = async () => (await (await fetch(`${U}/api/tailen?ten=a.png`, { method: 'POST', headers: { cookie: ck, 'content-type': 'application/octet-stream', 'x-mm': '1' }, body: PNG })).json()).id, chu = BAI(60), n = z().lenh.length; const id = (await goi('gui', { id: nguoi, text: chu, tep: [await tep()] })).j.id; assert.equal((await xong(id)).st, 'xong'); assert.equal(tin(z(), n).map(x => x.message).join('\n'), chu);
  const anh = z().lenh.slice(n).filter(l => /photo/.test(l[0]) && l[1].desc !== undefined); assert.ok(anh.every(l => !l[1].desc)); const hai = A.kho.q('SELECT kind,text FROM msg WHERE conv=? AND self=1 ORDER BY r DESC LIMIT 1').get(nguoi); assert.deepEqual({ ...hai }, { kind: 'photo', text: '' });
  const i2 = (await goi('gui', { id: nguoi, text: BAI(5), tep: [await tep()] })).j.id; assert.equal((await xong(i2)).st, 'xong'); assert.deepEqual({ ...A.kho.q('SELECT kind,text FROM msg WHERE conv=? AND self=1 ORDER BY r DESC LIMIT 1').get(nguoi) }, { kind: 'photo', text: BAI(5) });
});
test('bấm Dừng giữa chừng: phần chưa gửi trả lại ô soạn, kèm tên được nhắc', async () => {
  const s = `${BAI(200)}\n@An Vật Tư nhé`, n = z2.lenh.length, id = (await goi('gui', { id: 'z2:1:88001', text: s, tag: [{ uid: '40001', ten: 'An Vật Tư' }] })).j.id; await doi(() => tin(z2, n).length === 2); const c = (await goi(`conv?id=${encodeURIComponent('z2:1:88001')}`)).j.cho[0]; assert.equal(c.tien[2], true); assert.ok(c.tien[1] >= 5);
  const h = (await goi('gui/huy', { id })).j; assert.equal(h.ok, true); const di = tin(z2, n).map(x => x.message); assert.equal(h.da, di.length, 'báo đúng số tin đã đi'); assert.equal(`${di.join('\n')}\n${h.text}`, s); assert.deepEqual(h.tag, [{ uid: '40001', ten: 'An Vật Tư' }]); await ngu(700); assert.equal(tin(z2, n).length, di.length, 'không gửi thêm');
});
test('huỷ trong lúc còn đợi: trả lại cả trích dẫn, tên được nhắc và dấu quan trọng', async () => {
  const goc = A.kho.add({ id: 'z2:9912345', conv: 'z2:1:88001', ts: Date.now(), uid: '40001', who: 'An', kind: 'text', text: 'xong chưa: em chờ', x: {} }), id = (await goi('gui', { id: 'z2:1:88001', text: '@An chờ chút', trich: goc, khan: 2, tag: [{ uid: '40001', ten: 'An' }], at: Date.now() + 60_000 })).j.id, h = (await goi('gui/huy', { id })).j;
  assert.deepEqual(h, { ok: true, text: '@An chờ chút', tag: [{ uid: '40001', ten: 'An' }], khan: 2, trich: { r: goc, ai: 'An Vật Tư', chu: 'xong chưa: em chờ' }, tep: [] });
});
test('bản nháp dài lưu đủ, quá 150.000 chữ thì nói rõ', async () => {
  const chu = 'Chữ có dấu tiếng Việt. '.repeat(4000).trim(); assert.equal((await goi('nhap', { id: 'z2:0:40001', chu })).st, 200); assert.equal((await goi(`conv?id=${encodeURIComponent('z2:0:40001')}`)).j.nhap.chu, chu); await goi('nhap', { id: 'z2:0:40001', chu: '' });
  const r = await goi('gui', { id: 'z2:0:40001', text: 'dài '.repeat(40000) }); assert.equal(r.st, 400); assert.match(r.j.loi, /150\.000/);
});
