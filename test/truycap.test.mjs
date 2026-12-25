// Trạng thái hoạt động của người bên kia: chỉ hỏi bạn bè, hỏi thưa, người tắt thì không hiện, bị chê hỏi nhiều thì nghỉ.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Kho } from '../lib/kho.mjs';
import { TruyCap } from '../lib/truycap.mjs';

const NGU = ms => new Promise(r => setTimeout(r, ms)), PHUT = 6e4;
const dung = (tra, o = {}) => {
  const hoi = [], bao = [], C = Object.fromEntries(['11', '12', '13', '99'].map(z => [`z1:0:${z}`, { id: `z1:0:${z}`, acc: 'z1', type: 0, zid: z }])); C['z1:1:5'] = { id: 'z1:1:5', acc: 'z1', type: 1, zid: '5' }; C['t1:0:7'] = { id: 't1:0:7', acc: 't1', type: 0, zid: '7' };
  const kho = { conv: id => C[id], get: k => ({ 'z1.ban': ['11', '12', '13'], 'z1.uid': '1' }[k] ?? null) }, n = { api: {}, tt: { st: 'ok' }, xemTruyCap: async z => { hoi.push(z); return tra(z); } };
  return { hoi, bao, C, n, x: new TruyCap({ kho, nick: { z1: n, t1: n }, bao: (t, d) => bao.push([t, d]), gian: 10, log: () => {}, ...o }) };
};
test('đang mở thì hỏi trước, nhóm và người lạ thì không hỏi, còn mới thì không hỏi lại', async () => {
  const nay = Date.now(), { x, hoi, bao } = dung(z => ({ t: nay - Number(z) * PHUT })); assert.deepEqual(x.can('z1:0:12', ['z1:0:11', 'z1:1:5', 'z1:0:99', 'z1:0:13', 'khong:0:1']), { 'z1:0:12': 0, 'z1:0:11': 0, 'z1:0:13': 0 });
  await NGU(80); assert.deepEqual(hoi, ['12', '11', '13']); assert.deepEqual(bao[0], ['truycap', { 'z1:0:12': nay - 12 * PHUT }]); assert.equal(x.can('z1:0:12', ['z1:0:11'])['z1:0:11'], nay - 11 * PHUT); await NGU(40); assert.equal(hoi.length, 3);
});
test('người tắt trạng thái thì không hiện, kể cả khi vừa nhắn; người mở thì nhắn là thành đang hoạt động', async () => {
  const cu = Date.now() - 60 * PHUT, { x, bao } = dung(z => ({ t: cu, an: z === '11' })); x.can('z1:0:11', ['z1:0:12']); await NGU(50); assert.equal(x.ra('z1:0:11'), 0); x.vua('z1:0:11'); assert.equal(x.ra('z1:0:11'), 0); x.vua('z1:0:12'); assert.ok(x.ra('z1:0:12') > Date.now() - 1000); assert.equal(bao.at(-1)[1]['z1:0:12'], x.ra('z1:0:12')); const n = bao.length; x.vua('z1:0:12', Date.now() + 1); assert.equal(bao.length, n, 'nhắn liên tục thì không báo dồn'); x.vua('z1:0:13'); assert.equal(x.ra('z1:0:13'), 0, 'chưa hỏi lần nào thì chưa biết người đó có tắt không');
});
test('Zalo chê hỏi nhiều thì nghỉ cả nick, nick khác vẫn hỏi; hỏng lặt vặt thì bỏ qua', async () => {
  let chan = true; const { x, hoi } = dung(z => { if (z === '7') return { t: 5 }; if (chan) throw new Error('Vượt quá số request cho phép'); return { t: 9 }; }, { nghi: 150 }); x.can('z1:0:11', ['z1:0:12', 'z1:0:13', 't1:0:7']); await NGU(60); assert.deepEqual(hoi.filter(z => z !== '7'), ['11']); assert.equal(x.ra('t1:0:7'), 5); x.can('z1:0:11'); await NGU(30); assert.equal(hoi.filter(z => z === '11').length, 1); chan = false; await NGU(120); x.can('z1:0:11'); await NGU(30); assert.equal(x.ra('z1:0:11'), 9);
});
test('Telegram không có danh sách bạn bè để xét thì vẫn hỏi, mất kết nối thì thôi', async () => { const { x, hoi, n } = dung(() => ({ t: 1 })); n.tt.st = 'dut'; assert.deepEqual(x.can('t1:0:7'), {}); n.tt.st = 'ok'; x.can('t1:0:7'); await NGU(20); assert.deepEqual(hoi, ['7']); });
test('danh sách bạn bè về muộn thì lần sau vẫn hỏi, không nhớ mãi là chưa có ai', async () => { let ban = null; const { x, hoi } = dung(() => ({ t: 1 })), get = x.kho.get; x.kho.get = k => (k === 'z1.ban' ? ban : get(k)); assert.deepEqual(x.can('z1:0:11'), {}); ban = ['11']; x.can('z1:0:11'); await NGU(20); assert.deepEqual(hoi, ['11']); });
test('đã xem: đếm đúng người đã xem và người mới nhận, tin mới của người khác thì thôi', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-')), k = new Kho(d), c = 'z1:1:9', tin = (id, self, ts) => k.add({ id: `z1:${id}`, conv: c, uid: self ? '1' : '2', who: self ? '' : 'Bình', self, ts, kind: 'text', text: id, x: {} });
  k.setConv({ id: c, acc: 'z1', type: 1, zid: '9', name: 'Nhóm' }); tin('a', 1, 1000); for (let i = 0; i < 10; i++) k.setDen(c, `10${i}`, 'xem', 1000 + i); k.setDen(c, '200', 'nhan', 1000); k.setDen(c, '300', 'xem', 500);
  const v = k.denCua('z1', c), h = k.denCua('z1', c, true); assert.equal(v.xem, 10); assert.equal(v.nhan, 11); assert.equal(v.ng.length, 8); assert.equal(v.ng[0].u, '109', 'người xem sau cùng đứng trước'); assert.equal(v.toi, undefined); assert.equal(h.ng.length, 10); assert.deepEqual(h.toi.map(x => x.u), ['200']);
  tin('b', 0, 2000); assert.equal(k.denCua('z1', c), null); k.db.close(); fs.rmSync(d, { recursive: true, force: true });
});
