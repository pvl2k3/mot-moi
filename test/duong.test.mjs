// Đường nối Zalo đã bỏ thì không được sống lại và không được báo gì nữa. zca-js tự hẹn mở lại sau khi đứt, bấm Nối lại hay Ngắt đúng lúc đó thì đường cũ và đường mới đá nhau.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { giuDuong } from '../lib/bu.mjs';
import { doi, mayWs, ngu } from './gia-ws.mjs';

const tuNoi = { retries: { 1006: { times: [500], max: 9 }, 1000: { times: [300], max: 9 } }, close_and_retry_codes: [1006, 1000] };

test('bấm Nối lại lúc zca-js đang hẹn nối: chỉ có đường mới, đường cũ không mở lại', async () => {
  const M = await mayWs({ socket: tuNoi, motDay: true });
  try {
    await M.noi(); assert.equal(M.day.length, 1); M.cat(); await ngu(60); // đứt, zca-js hẹn nửa giây nữa mở lại
    assert.equal((await M.goi('zalo/lai', { acc: 'z2' })).st, 200); await doi(() => M.day.length >= 2 && M.n.tt.st === 'ok'); await ngu(1500);
    assert.deepEqual(M.day.map(w => w.vao), [1, 2], 'đường của lần đăng nhập đầu không được mở thêm'); assert.equal(M.mo().length, 1); assert.equal(M.mo()[0].vao, 2); assert.equal(M.n.tt.st, 'ok'); assert.equal(M.n.tt.loi, undefined);
    M.them(701, 'tin sau khi nối lại', Date.now(), { song: true }); await doi(() => M.co(701)); assert.equal(M.A.kho.conv('z2:0:40001').unread, 1);
  } finally { await M.tat(); }
});

test('bấm Ngắt lúc zca-js đang hẹn nối: không mở lại nữa, app không nhận tin nào', async () => {
  const M = await mayWs({ socket: tuNoi });
  try {
    await M.noi(); M.cat(); await ngu(60); assert.equal((await M.goi('ngat', { acc: 'z2' })).st, 200); await ngu(1200);
    assert.equal(M.day.length, 1); assert.equal(M.mo().length, 0); assert.equal(M.n.tt.st, 'chua'); assert.equal(M.n.api, null);
    // Ngắt lúc đang nối tốt: Zalo xếp mã 1000 vào loại được nối lại thì cũng không nối lại
    await M.noi(); assert.equal(M.day.length, 2); await M.goi('ngat', { acc: 'z2' }); await ngu(900); assert.equal(M.day.length, 2); assert.equal(M.mo().length, 0); assert.equal(M.n.tt.st, 'chua');
  } finally { await M.tat(); }
});

test('bấm Ngắt lúc app đang đăng nhập lại, hay lúc vừa vào xong còn hỏi hồ sơ: không tự nối nữa', async () => {
  const M = await mayWs({ socket: tuNoi }); let mo;
  try {
    await M.noi(); M.choVao = new Promise(r => { mo = r; }); await M.goi('zalo/lai', { acc: 'z2' }); await ngu(50); await M.goi('ngat', { acc: 'z2' }); mo(); await ngu(300); assert.equal(M.day.length, 1); assert.equal(M.n.api, null); assert.equal(M.n.tt.st, 'chua');
    M.choVao = null; let hoSo; const vao = M.n.vao; M.n.vao = function (api) { const f = api.fetchAccountInfo; api.fetchAccountInfo = async () => { await new Promise(r => { hoSo = r; }); return f.call(api); }; return vao.call(this, api); };
    M.goi('zalo/qr', { acc: 'z2', hieu: true }); await doi(() => hoSo); await M.goi('ngat', { acc: 'z2' }); hoSo(); await ngu(300); assert.equal(M.day.length, 1); assert.equal(M.n.api, null); assert.equal(M.n.tt.st, 'chua');
  } finally { await M.tat(); }
});

test('đường nối cũ báo gì cũng bỏ qua: tin, cảm xúc, đã nối, đứt, đóng', async () => {
  const M = await mayWs();
  try {
    await M.noi(); const cu = M.L[0]; await M.goi('zalo/lai', { acc: 'z2' }); await doi(() => M.day.length === 2 && M.n.tt.st === 'ok'); await ngu(80); const n = M.A.kho.q('SELECT count(*) n FROM msg').get().n, lenh = M.lenh.length, luc = M.n.tt.luc;
    const tin = { type: 0, threadId: '40001', isSelf: false, data: { msgId: '801', cliMsgId: '1', uidFrom: '40001', dName: 'An Vật Tư', ts: String(Date.now()), msgType: 'webchat', content: 'từ đường cũ' } };
    for (const [k, ...a] of [['message', tin], ['old_messages', [tin], 0], ['group_event', { threadId: '88001', type: 'leave', data: {} }], ['friend_event', { type: 0, threadId: '40009' }], ['connected'], ['disconnected', 1006, ''], ['closed', 1006, ''], ['closed', 3000, ''], ['error', new Error('x')]]) cu.emit(k, ...a);
    await ngu(150); assert.equal(M.A.kho.q('SELECT count(*) n FROM msg').get().n, n); assert.equal(M.lenh.length, lenh, 'không hỏi bù theo đường cũ'); assert.equal(M.n.tt.st, 'ok'); assert.equal(M.n.tt.luc, luc); assert.equal(M.mo().length, 1);
  } finally { await M.tat(); }
});

test('giữ cửa đường nối: bỏ rồi thì không mở, không báo; đang dùng thì như cũ', () => {
  const L = new EventEmitter(), ra = []; let mo = 0, dung = true; L.start = () => { mo++; }; L.on('message', x => ra.push(x)); giuDuong(L, () => dung); L.start(); L.emit('message', 1); assert.deepEqual([mo, ra], [1, [1]]);
  dung = false; L.start(); L.emit('message', 2); assert.equal(L.emit('error', new Error('không ai nghe')), false); assert.deepEqual([mo, ra], [1, [1]]);
});
