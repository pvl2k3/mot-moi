// Bấm vào khung trích dẫn phải tới đúng tin gốc: ảnh, tệp, nhãn dán không có chữ thì phải dựa vào mã và giờ của tin gốc.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Kho } from '../lib/kho.mjs';
import { khungTrich } from '../lib/norm.mjs';

const C = 'z1:1:9', T = Date.parse('2026-12-23T01:00:00Z');
const mo = t => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-')), k = new Kho(d); t.after(() => { k.close(); fs.rmSync(d, { recursive: true, force: true }); }); k.q("INSERT OR IGNORE INTO acc(id,kind,name) VALUES('z1','zalo','Zalo 1')").run(); k.setConv({ acc: 'z1', zid: '9', type: 1, name: 'Nhóm' });
  const tin = (id, kind, text, ts, o = {}) => k.add({ id: `z1:${id}`, conv: C, uid: o.self ? '1' : '2', who: o.self ? '' : 'Hiền', self: o.self || 0, ts, kind, text, x: {}, reply: o.reply }) ?? k.q('SELECT r FROM msg WHERE id=?').get(`z1:${id}`).r; return { k, tin };
};

test('khung trích dẫn: giữ mã, giờ, tên tệp; mã 0 của Zalo coi như không có', () => {
  assert.deepEqual(khungTrich({ uid: '2', name: 'Hiền', msgId: '7001', ts: T }, false), { who: 'Hiền', text: '', g: '7001', t: T });
  assert.deepEqual(khungTrich({ uid: '1', name: 'Tôi', title: 'Báo giá.xlsx', msgId: '0', ts: T }, true), { who: 'Bạn', text: 'Báo giá.xlsx', t: T });
  assert.deepEqual(khungTrich({ ownerId: '2', fromD: 'Hiền', msg: '', attach: '{"title":"HĐ.docx","href":""}', globalMsgId: 88, ts: T, cliMsgType: 46 }, false), { who: 'Hiền', text: 'HĐ.docx', g: '88', t: T, k: 'file' });
  for (const attach of ['', '{hỏng', 'null', '[]', null]) assert.equal(khungTrich({ ownerId: '2', fromD: 'Hiền', msg: 'chào', attach, globalMsgId: 0 }, false).text, 'chào');
});
test('trích ảnh, tệp: theo mã thì tới đúng tin, kèm loại và tên để hiện', t => {
  const { k, tin } = mo(t), anh = tin('100', 'photo', '', T), tep = tin('101', 'file', 'Hợp đồng.docx', T + 60_000), a = tin('102', 'text', 'đơn này nè chị', T + 2e5, { self: 1, reply: { who: 'Hiền', text: '', g: '100', t: T } }), b = tin('103', 'text', 'ok', T + 3e5, { reply: { who: 'Hiền', text: '', g: '101' } });
  assert.deepEqual(k.tinGoc(C, a), { r: anh }); assert.deepEqual(k.tinGoc(C, b), { r: tep }); const v = new Map(k.tin(C).map(m => [m.r, m.reply]));
  assert.deepEqual(v.get(a), { who: 'Hiền', text: '', g: '100', k: 'photo', r: anh }); assert.deepEqual(v.get(b), { who: 'Hiền', text: 'Hợp đồng.docx', g: '101', k: 'file', r: tep }); assert.equal(v.get(anh), undefined);
});
test('không có mã thì theo giờ gửi, đúng người, đúng loại, không vớ nhầm tin bên cạnh', t => {
  const { k, tin } = mo(t); tin('200', 'text', 'gửi chị', T - 900); const anh = tin('201', 'photo', '', T + 700); tin('202', 'photo', '', T + 100, { self: 1 }); const chu = tin('203', 'text', 'Mai  giao\nhàng nha', T + 1500);
  const a = tin('204', 'text', 'ok', T + 9e4, { reply: { who: 'Hiền', text: '', t: T } }), b = tin('205', 'text', 'ừ', T + 9e4, { reply: { who: 'Hiền', text: 'Mai giao hàng', t: T } }), c = tin('206', 'text', 'gì', T + 9e4, { reply: { who: 'Hiền', text: '', t: T - 864e5 } });
  assert.deepEqual(k.tinGoc(C, a), { r: anh }); assert.deepEqual(k.tinGoc(C, b), { r: chu }); assert.deepEqual(k.tinGoc(C, c), { r: 0, t: T - 864e5, gan: undefined });
});
test('tin gốc đã thu hồi thì nói đã thu hồi; trích dẫn cũ không mã không giờ thì dò theo chữ', t => {
  const { k, tin } = mo(t), g = tin('300', 'photo', '', T), cu = tin('301', 'text', 'Báo giá đợt 2 đây anh', T + 1000), a = tin('302', 'text', 'đẹp', T + 9e4, { reply: { who: 'Hiền', text: '', g: '300' } }), b = tin('303', 'text', 'cảm ơn', T + 9e4, { reply: { who: 'Hiền', text: 'Báo giá đợt 2' } }), c = tin('304', 'text', 'x', T + 9e4, { reply: { who: 'Hiền', text: '' } });
  k.q("UPDATE msg SET kind='undo',text='' WHERE r=?").run(g); assert.deepEqual(k.tinGoc(C, a), { r: 0, thu: 1 }); assert.equal(k.tin(C).find(m => m.r === a).reply.k, 'undo'); assert.deepEqual(k.tinGoc(C, b), { r: cu }); assert.equal(k.tinGoc(C, c).r, 0); assert.deepEqual(k.tinGoc(C, cu), { r: 0 });
});
test('nhập lại tin cũ: khung thiếu mã được thay bằng khung có mã, khung đã có mã thì giữ nguyên', t => {
  const { k, tin } = mo(t), doc = r => JSON.parse(k.q('SELECT reply FROM msg WHERE r=?').get(r).reply); tin('400', 'photo', '', T); const a = tin('401', 'text', 'nè', T + 9e4, { reply: { who: 'Hiền', text: '' } });
  tin('401', 'text', 'nè', T + 9e4); assert.deepEqual(doc(a), { who: 'Hiền', text: '' }); tin('401', 'text', 'nè', T + 9e4, { reply: { who: 'Hiền', text: '', g: '400', t: T } }); assert.equal(doc(a).g, '400');
  tin('401', 'text', 'nè', T + 9e4, { reply: { who: 'Khác', text: '', g: '999', t: T } }); assert.equal(doc(a).g, '400'); tin('401', 'text', 'nè', T + 9e4, { reply: { who: 'Khác', text: '' } }); assert.equal(doc(a).g, '400');
});
