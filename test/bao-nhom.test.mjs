// Dòng báo ai vào, ra nhóm: Zalo chỉ gửi sự kiện, app tự viết câu. Báo lại, nối lại, hay điện thoại đưa sang câu tương tự thì vẫn một dòng.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Kho } from '../lib/kho.mjs';
import { NickZaloHet } from '../lib/zalo-het.mjs';
import { cauNhom, laRaVao } from '../lib/bao-nhom.mjs';

const ten = (u, n) => ({ 501: 'Anh Tư (thợ)' }[u] || n), c = (loai, d, o = {}) => cauNhom(loai, d, { ten, toi: '900', cu: 'Nhóm cũ', ...o }), ng = (id, dName) => ({ id, dName });
test('câu báo đúng người làm, đúng người được thêm, dùng tên mình đặt', () => {
  assert.equal(c('join', { sourceId: '501', creatorId: '1', updateMembers: [ng('502', 'Bảy')] }), 'Bảy được Anh Tư (thợ) thêm vào nhóm'); assert.equal(c('join', { sourceId: '502', creatorId: '1', updateMembers: [ng('502', 'Bảy')] }), 'Bảy đã tham gia nhóm'); assert.equal(c('join', { sourceId: '501', creatorId: '1', updateMembers: [ng('502', 'Bảy'), ng('900', 'Tôi')] }), 'Bạn, Bảy được Anh Tư (thợ) thêm vào nhóm');
  assert.equal(c('join', { sourceId: '900', updateMembers: [ng('502', 'Bảy')] }), 'Bảy được bạn thêm vào nhóm'); assert.equal(c('join', { sourceId: '501', updateMembers: ['A', 'B', 'C', 'D', 'E'].map((x, i) => ng(String(600 + i), x)) }), 'A, B, C và 2 người khác được Anh Tư (thợ) thêm vào nhóm'); assert.equal(c('join', { sourceId: '501', creatorId: '501', updateMembers: [ng('501', 'Tư')] }), '', 'trưởng nhóm vào nhóm vừa lập thì không ghi');
  assert.equal(c('leave', { sourceId: '502', updateMembers: [ng('502', 'Bảy')] }), 'Bảy đã rời nhóm'); assert.equal(c('remove_member', { sourceId: '501', updateMembers: [ng('502', 'Bảy')] }), 'Bảy bị Anh Tư (thợ) mời ra khỏi nhóm'); assert.equal(c('join', { sourceId: '502', groupType: 2, updateMembers: [ng('502', 'Bảy')] }), 'Bảy đã tham gia cộng đồng'); assert.equal(c('join', { sourceId: '0', updateMembers: [ng('503', '')] }), 'Người chưa rõ tên đã tham gia nhóm');
  assert.equal(c('update', { sourceId: '501', groupName: 'Nhóm mới' }), 'Anh Tư (thợ) đã đổi tên nhóm thành Nhóm mới'); assert.equal(c('update', { sourceId: '501', groupName: 'Nhóm cũ' }), '', 'tên không đổi thì thôi'); assert.equal(c('add_admin', { updateMembers: [ng('502', 'Bảy')] }), 'Bảy trở thành phó nhóm'); assert.equal(c('pin_topic', {}), ''); assert.equal(c('join', {}), '');
});
test('nhận ra câu ra vào nhóm của Zalo, không nhầm với ghim, bình chọn', () => { for (const s of ['Bảy được Tư thêm vào nhóm', 'Bảy đã rời nhóm', 'Tư đã đổi tên nhóm thành X']) assert.ok(laRaVao(s), s); for (const s of ['Tư đã ghim tin nhắn vào nhóm', 'Tư tạo bình chọn trong nhóm', 'Chào nhóm', '']) assert.ok(!laRaVao(s), s); });

const mo = t => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'mmbn-')), kho = new Kho(d); kho.q("INSERT INTO acc(id,kind,name) VALUES('z1','zalo','Zalo 1')").run(); kho.setConv({ acc: 'z1', zid: '80001', type: 1, name: 'Tổ điện' }); t.after(() => { kho.close(); fs.rmSync(d, { recursive: true, force: true }); }); return { kho, n: Object.assign(Object.create(NickZaloHet.prototype), { kho, acc: 'z1', uid: '900', log() {}, xinAnh() {}, hoiTen() {} }), ds: () => kho.q("SELECT id,text,x,self FROM msg WHERE conv='z1:1:80001' ORDER BY ts,r").all() }; };
test('một sự kiện một dòng: Zalo báo lại sau khi nối lại thì không thêm dòng', t => {
  const { kho, n, ds } = mo(t), g = Date.now() - 6e4, e = { type: 'join', data: { sourceId: '501', creatorId: '1', time: String(g), updateMembers: [ng('502', 'Bảy')] } }; assert.ok(n.baoNhom('80001', e)); for (let i = 0; i < 3; i++) assert.equal(n.baoNhom('80001', e), null); assert.deepEqual(ds().map(m => [m.text, m.self, JSON.parse(m.x).ht]), [['Bảy được 501 thêm vào nhóm'.replace('501', 'Người chưa rõ tên'), 0, 1]]); assert.equal(kho.conv('z1:1:80001').unread || 0, 0, 'dòng báo không tính là tin chưa đọc');
  n.baoNhom('80001', { type: 'leave', data: { sourceId: '502', time: String(g + 9000), updateMembers: [ng('502', 'Bảy')] } }); assert.equal(ds().length, 2);
});
test('mình được thêm vào nhóm chưa có trong app thì nhóm hiện ra; sự kiện khác của nhóm lạ thì bỏ', t => {
  const { kho, n } = mo(t), g = String(Date.now() - 5000); assert.equal(n.baoNhom('80009', { type: 'leave', data: { sourceId: '502', time: g, updateMembers: [ng('502', 'Bảy')] } }), null); assert.equal(kho.conv('z1:1:80009'), undefined); assert.ok(n.baoNhom('80009', { type: 'join', data: { sourceId: '502', time: g, groupName: 'Tổ nước', updateMembers: [ng('900', 'Tôi')] } })); assert.equal(kho.conv('z1:1:80009').name, 'Tổ nước');
});

const cau = (vi, ...ng) => ({ title: ng.reduce((s, [, t], i) => s.replace(`%${i + 1}$s`, t), vi), action: 'msginfo.actionlist', params: JSON.stringify({ msg: { vi }, highLightsV2: ng.map(([uid, dpn]) => ({ uid, dpn, type: 0 })) }) });
test('nhiều người vào ra sát nhau thì đủ từng dòng, kể cả khi lấy lại tin cũ', t => {
  const g = Date.now() - 864e5, M = [[0, cau('%1$s đã tham gia nhóm', ['50001', 'An'])], [1500, cau('%1$s đã tham gia nhóm', ['50002', 'Bình'])], [3000, cau('%1$s đã tham gia nhóm', ['50003', 'Chi'])], [4500, cau('%1$s đã rời nhóm', ['50001', 'An'])]], MUON = ['An đã tham gia nhóm', 'Bình đã tham gia nhóm', 'Chi đã tham gia nhóm', 'An đã rời nhóm'];
  const cu = { type: 1, threadId: '80001', messages: M.map(([d, a], i) => ({ msgId: String(7000000001 + i), cliMsgId: String(9000000001 + i), uidFrom: '50001', ts: g + d, msgType: 1, content: '', meta: { attachs: [a] } })) };
  const live = n => M.forEach(([d, a], i) => n.nhan({ type: 1, threadId: '80001', isSelf: false, data: { msgId: String(7000000001 + i), cliMsgId: String(9000000001 + i), uidFrom: '50001', dName: 'An', ts: String(g + d), msgType: 'webchat', content: a } }, true)), sk = (n, d, type, id, dName) => n.baoNhom('80001', { type, data: { sourceId: id, creatorId: '1', time: String(g + d), updateMembers: [ng(id, dName)] } });
  { const { n, ds } = mo(t); n.catCu(cu); n.catCu(cu); assert.deepEqual(ds().map(m => m.text), MUON); } { const { n, ds } = mo(t); live(n); assert.deepEqual(ds().map(m => m.text), MUON); }
  // App đã tự viết đủ bốn dòng rồi điện thoại mới đưa sang câu của Zalo, và ngược lại: vẫn bốn dòng
  { const { n, ds } = mo(t); sk(n, 300, 'join', '50001', 'An'); sk(n, 1700, 'join', '50002', 'Bình'); sk(n, 3100, 'join', '50003', 'Chi'); sk(n, 4600, 'leave', '50001', 'An'); assert.equal(ds().length, 4); n.catCu(cu); live(n); assert.deepEqual(ds().map(m => m.text), MUON); }
  { const { n, ds } = mo(t); live(n); sk(n, 300, 'join', '50001', 'An'); sk(n, 4600, 'leave', '50001', 'An'); assert.equal(ds().length, 4); assert.ok(sk(n, 2000, 'join', '50009', 'Dũng'), 'người khác thì vẫn ghi'); }
});
test('thẻ nhắc hẹn có chữ "tham gia" tới sát lúc có người vào nhóm thì vẫn còn', t => {
  const { n, ds } = mo(t), g = Date.now() - 6e4; n.baoNhom('80001', { type: 'join', data: { sourceId: '502', creatorId: '1', time: String(g), updateMembers: [ng('502', 'Bình')] } });
  n.nhan({ type: 1, threadId: '80001', isSelf: false, data: { msgId: '7000000009', cliMsgId: '9000000009', uidFrom: '502', dName: 'Bình', ts: String(g + 3000), msgType: 'chat.ecard', content: { title: 'Mời cả tổ tham gia nhóm họp 14h chiều nay', description: 'Tại kho B' } } }, true); assert.equal(ds().length, 2); assert.match(ds()[1].text, /họp 14h/);
});
