// Nhóm chung với một người: hiện ngay phần app biết, rồi điền đủ theo Zalo, kể cả nhóm đông mà Zalo chỉ đưa một phần thành viên.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { dung } from '../server.mjs';
import { botGia, PNG } from './gia.mjs';
import { vaoGia, zaloGia } from './gia-zalo.mjs';
import { moCong } from './gia-cong.mjs';

const ngu = ms => new Promise(r => setTimeout(r, ms)), doi = async (f, ms = 15000) => { const t = Date.now(); for (;;) { const r = await f(); if (r) return r; if (Date.now() - t > ms) throw new Error('đợi quá lâu: ' + f); await ngu(20); } }, D = '/api/friend/group/related';
let A, B, C, U, ck, data, z1, z2; const nk = [], goi = async k => { const r = await fetch(`${U}/api/${k}`, { headers: { cookie: ck } }); return { st: r.status, j: await r.json() }; }, gui = async (k, b) => (await fetch(`${U}/api/${k}`, { method: 'POST', headers: { cookie: ck || '', 'content-type': 'application/json', 'x-mm': '1' }, body: JSON.stringify(b) }));
const DONG = Array.from({ length: 104 }, (_, i) => String(60000 + i)), hoi = z => z.lenh.filter(l => l[0] === D).length, ten = l => l.map(g => g.name).sort(), tt = async u => ten((await goi(`tt?id=z2:0:${u}`)).j.chung), them = async (u, a = 'z2') => (await goi(`nguoi/chung?acc=${a}&uid=${u}`)).j;
/** Nhóm đông thì Zalo chỉ đưa vài người đầu */
const dong = z => { const g = z.api.getGroupInfo; z.api.getGroupInfo = async (...a) => { const r = await g(...a); for (const x of Object.values(r.gridInfoMap)) if (x.memberIds.length > 100) for (const k of ['memberIds', 'memVerList', 'currentMems']) x[k] = x[k].slice(0, 6); return r; }; };
before(async () => {
  B = botGia(); data = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-')); z1 = await zaloGia({ toi: '55500', ten: 'Chủ Nick Thử', nguoi: { 90000: 'Chú Hoà' }, nhom: { 901: { ten: 'Sông Xanh', truong: '55500', tv: ['55500', ...DONG, '90000'], cai: {} } } }); dong(z1);
  z2 = await zaloGia({ nguoi: { 40001: 'An', 40002: 'Bình', 40003: 'Cường' }, nhom: { 88001: { ten: 'Nhóm nhỏ', truong: '40001', tv: ['40001', '40002', '70000'], cai: {} }, 88002: { ten: 'Nhóm đông', truong: '60000', tv: [...DONG, '40001', '40002', '40003', '70000'], cai: {} }, 88003: { ten: 'Nhóm đã rời', truong: '40001', tv: ['40001', '70000'], cai: {} }, 88004: { ten: 'Nhóm giấu', truong: '40001', tv: ['40001', '70000'], cai: {} } } }); dong(z2); z2.S.an.push({ thread_id: '88004', is_group: 1 }); // giấu ngay trên Zalo giả: app đối lại danh sách giấu sau khi nối, tự đặt kin trong kho thì lúc còn lúc mất
  A = await dung({ data, bot: B.dir, port: 0, tele: null, claude: { co: false }, log: s => nk.push(s), hoan: 0, nhip: 40, cong: { cho: 40, xa: 80 }, tep: { fetchFn: async () => new Response(PNG, { headers: { 'content-type': 'image/png' } }) }, zalo: vaoGia(z2) }); U = `http://127.0.0.1:${A.port}`; await A.xong;
  ck = (await gui('vao', { mk: 'mat-khau-thu' })).headers.get('set-cookie').split(';')[0]; C = await moCong(B.dir, z1); const n = A.nick.z2; n.nghiNhom = n.nghiAnh = 5; await gui('zalo/qr', { acc: 'z2', hieu: true }); await doi(() => n.tt.st === 'ok' && [1, 2, 3, 4].every(i => A.kho.conv(`z2:1:8800${i}`)) && A.nick.z1?.tt.st === 'ok' && A.kho.conv('z2:1:88004').kin); A.kho.set('roi:z2:1:88003', { ts: Date.now() });
});
after(async () => { await A.tat(); await C?.tat(); fs.rmSync(data, { recursive: true, force: true }); fs.rmSync(B.dir, { recursive: true, force: true }); });

test('Zalo trả lời chậm: phần app biết hiện ngay, đủ nhóm thì điền sau, không kể nhóm đã rời và nhóm đang giấu', async () => {
  const f = z2.api.getRelatedFriendGroup; z2.api.getRelatedFriendGroup = async (...a) => { await ngu(700); return f(...a); }; let t = Date.now(); assert.deepEqual(await tt('40001'), ['Nhóm nhỏ']); assert.ok(Date.now() - t < 600, 'không đợi Zalo'); assert.equal(hoi(z2), 0);
  t = Date.now(); const [a, b] = await Promise.all([them('40001'), them('40001')]); assert.ok(Date.now() - t >= 650); assert.deepEqual([a.them, ten(a.chung), ten(b.chung)], [true, ['Nhóm nhỏ', 'Nhóm đông'], ['Nhóm nhỏ', 'Nhóm đông']]); assert.equal(hoi(z2), 1, 'hai nơi cùng hỏi thì chỉ hỏi Zalo một lần');
  assert.deepEqual(await tt('40001'), ['Nhóm nhỏ', 'Nhóm đông']); assert.deepEqual(ten((await goi('nguoi?acc=z2&uid=40001')).j.chung), ['Nhóm nhỏ', 'Nhóm đông']); await them('40001'); assert.equal(hoi(z2), 1, 'trong 10 phút thì không hỏi lại'); z2.api.getRelatedFriendGroup = f;
});
test('Zalo không cho hỏi: im lặng giữ phần app biết, ghi nhật ký một dòng, tạm thôi hỏi', async () => {
  z2.S.loi[D] = { ma: 112, m: 'Không có quyền' }; const n = hoi(z2); assert.deepEqual(await them('40002'), { them: false }); assert.equal(hoi(z2), n + 1); assert.deepEqual(await tt('40002'), ['Nhóm nhỏ']); assert.deepEqual(await them('40003'), { them: false }); assert.equal(hoi(z2), n + 1); assert.equal(nk.filter(x => /nhóm chung: /.test(x)).length, 1); assert.ok(!nk.some(x => /nhóm chung.*4000/.test(x)));
  // Người từng nhắn trong nhóm đông thì vẫn biết là ở chung, dù không có trong phần danh sách Zalo đưa
  z2.tin('40003', 'mai đổ bê tông', { nhom: '88002' }); await doi(async () => (await tt('40003')).length); assert.deepEqual(await tt('40003'), ['Nhóm đông']); delete z2.S.loi[D]; A.nick.z2.nghiChung = 0; for (const la of [null, { groupRelateds: 5 }, { groupRelateds: { 40002: 'x' } }]) { const f = z2.api.getRelatedFriendGroup; z2.api.getRelatedFriendGroup = async () => la; assert.deepEqual(await them('40002'), { them: false }, JSON.stringify(la)); z2.api.getRelatedFriendGroup = f; A.nick.z2.nghiChung = 0; }
  assert.deepEqual(ten((await them('40002')).chung), ['Nhóm nhỏ', 'Nhóm đông']); assert.equal((await goi('nguoi/chung?acc=z2&uid=abc')).j.them, false); assert.equal((await goi('nguoi/chung?acc=z9&uid=40001')).st, 404);
});
test('nick do bot giữ: bot chưa có đường này thì thôi, có rồi thì dùng', async () => {
  assert.deepEqual(await them('90000', 'z1'), { them: false }); assert.equal(hoi(z1), 0); assert.ok(!nk.some(x => /\[z1\] nhóm chung/.test(x))); await C.tat(); await doi(() => A.nick.z1.tt.st === 'dut'); C = await moCong(B.dir, z1, ['getRelatedFriendGroup']); await doi(() => A.nick.z1.tt.st === 'ok'); assert.deepEqual(ten((await them('90000', 'z1')).chung), ['Sông Xanh']);
});
