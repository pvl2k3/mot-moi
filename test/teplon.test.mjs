import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { themRieng } from '../lib/rieng.mjs';
import { CHO } from '../lib/rieng-tep.mjs';
import { zaloGia } from './gia-zalo.mjs';

const MB = 1048576; let z, dir; const tao = (ten, n) => { const p = path.join(dir, ten), f = fs.openSync(p, 'w'); for (let i = 0; i < n; i += 4 * MB) fs.writeSync(f, crypto.randomBytes(Math.min(4 * MB, n - i))); fs.closeSync(f); return p; };
before(async () => { dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-')); z = await zaloGia({ nguoi: { 40001: 'An' }, nhom: { 88001: { ten: 'N', truong: '40001', tv: ['40001', '70000'], cai: {} } } }); themRieng(z.api); Object.assign(CHO, { ghep: [40, 60, 80], nghi: 5 }); });
after(() => fs.rmSync(dir, { recursive: true, force: true }));
const tepCuoi = () => [...z.S.tepLen.values()].at(-1);

test('mức tệp lấy từ cài đặt của nick, không có thì coi là 100 MB', async () => {
  assert.deepEqual(await z.api.mmMucTep(), { mb: 1024, cam: ['exe', 'bat'] }); const c = z.api.mmMucTep; assert.ok(c);
  const { mucTep } = await import('../lib/rieng-tep.mjs'); assert.deepEqual(mucTep({}), { mb: 100, cam: [] });
});
test('gửi từng khúc cho người và cho nhóm: đủ khúc, đúng mã md5, có báo tiến độ', async () => {
  const p = tao('Bản vẽ tầng 1.zip', 7 * MB + 123), l = [], nghe = d => l.push(d); z.L.on('mm_tep', nghe); const r = await z.api.mmTepLon({ duong: p, id: '40001', nhom: false, ma: 'a1' }); z.L.off('mm_tep', nghe);
  assert.ok(r.msgId); const f = tepCuoi(); assert.equal(f.p.totalChunk, 8); assert.equal(f.p.fileName, 'Bản vẽ tầng 1.zip'); assert.equal(f.p.toid, '40001'); assert.equal(f.msg.extention, 'zip'); assert.equal(f.msg.fileUrl.includes('dlfl.vn'), true); assert.ok(l.every(x => x.ma === 'a1' && x.tong === 7 * MB + 123)); assert.equal(l.at(-1).n, l.at(-1).tong); assert.deepEqual(l.map(x => x.n), l.map(x => x.n).toSorted((a, b) => a - b));
  await z.api.mmTepLon({ duong: p, ten: 'Tên khác.zip', id: '88001', nhom: true }); assert.equal(tepCuoi().msg.grid, '88001'); assert.equal(tepCuoi().p.fileName, 'Tên khác.zip'); assert.equal(z.L.listenerCount('upload_attachment'), 0);
});
test('khúc rớt mạng thì gửi lại đúng khúc đó; Zalo báo đã nhận rồi thì coi như xong', async () => {
  const p = tao('rot.bin', 6 * MB); z.S.hong = (k, lan) => (k === 3 && lan < 4 ? 'mang' : k === 5 && lan < 2 ? 500 : undefined); await z.api.mmTepLon({ duong: p, id: '40001' }); assert.deepEqual(tepCuoi().lan, { 1: 1, 2: 1, 3: 4, 4: 1, 5: 2, 6: 1 });
  z.S.hong = () => 'trung'; await z.api.mmTepLon({ duong: p, id: '40001' }); z.S.hong = null;
});
test('không thấy báo ghép xong thì gửi lại khúc cuối để hỏi link', async () => {
  const p = tao('im.bin', 3 * MB); z.S.im = true; await z.api.mmTepLon({ duong: p, id: '40001' }); assert.equal(tepCuoi().lan[3], 2); z.S.im = false;
});
test('Zalo từ chối hẳn thì dừng sớm, báo đúng lời; không gửi tin', async () => {
  const p = tao('tuchoi.bin', 5 * MB); z.S.hong = k => (k === 2 ? 221 : undefined); await assert.rejects(z.api.mmTepLon({ duong: p, id: '40001' }), e => e.code === 221 && /hỏng thử/.test(e.message)); assert.equal(tepCuoi().msg, undefined); assert.equal(tepCuoi().lan[2], 2); z.S.hong = null;
});
test('huỷ giữa chừng: dừng ngay, không gửi tin; huỷ sau khi xong thì báo không kịp', async () => {
  const p = tao('huy.bin', 12 * MB); z.S.nghen = 30; const g = z.api.mmTepLon({ duong: p, id: '40001', ma: 'h1' }); setTimeout(() => z.api.mmThoiTep({ ma: 'h1' }).then(v => assert.equal(v, true)), 50); await assert.rejects(g, e => e.code === 'huy'); z.S.nghen = 0; assert.ok(tepCuoi().co.size < 12); assert.equal(tepCuoi().msg, undefined); assert.equal(await z.api.mmThoiTep({ ma: 'h1' }), false);
});
test('quá mức, đuôi bị cấm, tệp trống: báo ngay, chưa tải gì', async () => {
  const n = z.S.tepLen.size, p = tao('to.zip', 3 * MB), s = z.api.mmMucTep; assert.ok(s); await assert.rejects(z.api.mmTepLon({ duong: tao('chay.exe', 10), id: '40001' }), /not allowed/); await assert.rejects(z.api.mmTepLon({ duong: tao('trong.zip', 0), id: '40001' }), /trống/);
  const { guiTepLon } = await import('../lib/rieng-tep.mjs'); await assert.rejects(guiTepLon(z.api, { settings: { features: { sharefile: { max_size_share_file_v3: 2 } } } }, {}, { duong: p, id: '1' }), /maximum size of 2MB/); assert.equal(z.S.tepLen.size, n);
});
