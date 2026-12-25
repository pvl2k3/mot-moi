// Tin Zalo gửi ở dạng thẻ vẽ sẵn hoặc không ghi loại: nhận ra loại, tải thẻ về đọc, sửa tin cũ.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Kho } from '../lib/kho.mjs';
import { docTin } from '../lib/norm.mjs';
import { docTg } from '../lib/tg.mjs';
import { TheZalo, docNganHang, docQR, dongChu } from '../lib/the-zalo.mjs';

const J = JSON.stringify, crc = s => { let c = 0xffff; for (const b of Buffer.from(s)) { c ^= b << 8; for (let i = 0; i < 8; i++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xffff : (c << 1) & 0xffff; } return c.toString(16).toUpperCase().padStart(4, '0'); };
const M = (k, v) => k + String(v.length).padStart(2, '0') + v, ma = (bin, stk) => { const s = M('00', '01') + M('01', '11') + M('38', M('00', 'A000000727') + M('01', M('00', bin) + M('01', stk)) + M('02', 'QRIBFTTA')) + M('53', '704') + M('58', 'VN') + M('62', M('01', 'ZABANKCARD')) + '6304'; return s + crc(s); };
const the = (nh, stk, chu, qr = ma('970436', stk)) => `<html><head><style>.a{b:c}</style></head><body class="x"><div><p id="bank_bin">970436</p></div><div class="bank_info"><p class="t">Ngân hàng ${nh}</p></div><p class="number_text">${stk}</p>${chu ? `<p class="t pc">${chu}\n </p><p class="t mb">${chu}</p>` : ''}<p>Quét để chuyển khoản nhanh<i18n>Scan to transfer money</i18n></p><div href="https://bankcard-action.zalo.me?action=transfer&amp;content=${encodeURIComponent(qr)}">Lưu tài khoản<i18n>Save bank account</i18n></div></body></html>`;
const Z = 'https://zinst-stc.zadn.vn/zinst/3m/', goiThe = (u, vi, action = '') => ({ title: '', action, params: J({ item: { data_url: `${Z}nho` }, pcItem: { data_url: u }, customMsg: { msg: { vi, en: 'x' } } }) });

test('nhận ra loại tin theo nội dung khi Zalo không ghi loại', () => {
  assert.deepEqual(docTin(goiThe(`${Z}a?data=html`, '[Tài khoản ngân hàng]', 'zinstant.bankcard'), 'chat.webcontent'), { kind: 'other', text: 'Tài khoản ngân hàng', x: { zi: `${Z}a?data=html`, the: 'nh' } });
  const t = docTin({ params: J({ pcItem: J({ data_url: 'https://la.example.com/x' }), item: J({ data_url: `${Z}b` }), customMsg: J({ msg: 'Nhóm đã lên cộng đồng' }) }) }, ''); assert.deepEqual([t.text, t.x.zi], ['Nhóm đã lên cộng đồng', `${Z}b`], 'địa chỉ lạ thì không tải');
  assert.deepEqual(docTin({ href: 'https://photo-stal-3.zdn.vn/v.jpg', thumb: 'https://t.zdn.vn/v', params: '{"width":300,"height":200}' }, 'chat.doodle').kind, 'photo'); assert.equal(docTin({ params: J({ rawUrl: 'https://p.zdn.vn/a.jpg', hd: 'https://p.zdn.vn/b.jpg', width: 1, height: 2 }) }, '').x.href, 'https://p.zdn.vn/b.jpg');
  assert.deepEqual(docTin({ id: 21, catId: 5, type: 3 }, '').x, { sid: 21, cat: 5, st: 3 }); assert.equal(docTin('', 'chat.sticker').kind, 'sticker'); assert.equal(docTin('chào', '').kind, 'text'); assert.equal(docTin({ title: 'chào', params: '{"styles":[]}' }, 'webchat').kind, 'text'); assert.equal(docTin({ href: 'https://a.vn/x.jpg', title: 'xem ảnh' }, '').kind, 'text'); assert.equal(docTin({}, 'chat.la').kind, 'other');
});
test('thẻ ngân hàng: số, tên, mã QR; mã sai thì không đưa ra', () => {
  assert.deepEqual(docNganHang(the('Vietcombank', '0071001234567', 'PHAM VAN THỬ &amp; CON')), { ten: 'Vietcombank', stk: '0071001234567', chu: 'PHAM VAN THỬ & CON', qr: ma('970436', '0071001234567') });
  const k = docNganHang(the('MB Bank', 'abc2k3', '')); assert.deepEqual([k.ten, k.stk, k.chu, !!k.qr], ['MB Bank', 'abc2k3', '', true]); assert.equal(docNganHang(the('MB Bank', '0123456789', 'A B', ma('970422', '9999999999'))).qr, '', 'mã QR trỏ sang số khác');
  const q = ma('970436', '0071001234567'); assert.deepEqual(docQR(q), { bin: '970436', stk: '0071001234567' }); assert.equal(docQR(q.replace('71001', '71002')), null); assert.equal(docQR('abc'), null); assert.equal(docNganHang('<body><p>Có gì đó</p></body>'), null); assert.deepEqual(dongChu('<body><p>Một<i18n>One</i18n></p><p> hai&nbsp;ba </p></body>'), ['Một', 'hai ba']);
});

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-the-')), K = new Kho(dir); after(() => { K.close(); fs.rmSync(dir, { recursive: true }); });
K.q("INSERT INTO acc(id,kind,name,who,src) VALUES('z1','zalo','Zalo 1','Phát','bot'),('z2','zalo','Zalo 2','Phát','qr')").run(); let N = 0, T = Date.now() - 36e5;
const them = (a, o) => K.add({ id: `${a}:${++N}`, conv: K.setConv({ acc: a, zid: '9', type: 0, name: 'Tài' }), ts: T += 1000, uid: '9', who: 'Tài', ...o }), xem = r => { const m = K.q('SELECT kind,text,x FROM msg WHERE r=?').get(r); return { ...m, x: JSON.parse(m.x) }; }, khongLog = () => {};
test('tải thẻ về đọc: hiện số, tìm được theo số, thẻ đã bị Zalo xoá thì ghi rõ, mạng hỏng thì thử lại', async () => {
  const dai = Array.from({ length: 6 }, (_, i) => `<p>Dòng thông báo số ${i} dài thêm một chút nữa</p>`).join(''), tra = { a: the('Vietcombank', '0071001234567', 'TRAN THU HA'), tb: `<body>${dai}</body>`, kb: '<body><p>Bạn và</p><p>Tài</p></body>' }, G = []; let hong = 1, t = Date.now();
  const X = new TheZalo({ kho: K, log: khongLog, nay: () => t, fetchFn: async u => { G.push(u); const k = new URL(u).pathname.split('/').pop(); if (k === 'loi' && hong-- > 0) throw new Error('mạng'); return tra[k] || k === 'loi' ? new Response(tra[k] || tra.a) : new Response('', { status: 410 }); } }), sua = []; K.on('sua', e => sua.push(e.r));
  const nh = k => ({ ...docTin(goiThe(Z + k, 'x', 'zinstant.bankcard'), 'chat.webcontent') }), tb = (k, vi) => docTin(goiThe(Z + k, vi), ''), r = { a: them('z1', nh('a')), het: them('z1', nh('het')), loi: them('z1', nh('loi')), tb: them('z2', tb('tb', 'Tin mới từ Zalo')), kb: them('z2', tb('kb', 'Tài đã đồng ý kết bạn')) };
  assert.equal(await X.nen(), 3); assert.ok(G.every(u => new URL(u).searchParams.get('data') === 'html')); const a = xem(r.a); assert.equal(a.text, 'Tài khoản ngân hàng Vietcombank: 0071001234567, TRAN THU HA'); assert.deepEqual([a.x.nh.stk, a.x.zi, a.x.the], ['0071001234567', undefined, 'nh']); assert.equal(K.timTin({ q: '0071001234567' })[0]?.r, r.a); assert.ok(sua.includes(r.a));
  assert.deepEqual([xem(r.het).x.mat, xem(r.het).x.zi, xem(r.het).text], [1, undefined, 'Tài khoản ngân hàng']); assert.match(xem(r.tb).text, /^Dòng thông báo số 0/); assert.equal(xem(r.kb).text, 'Tài đã đồng ý kết bạn', 'chữ trên thẻ ngắn thì giữ tên thẻ'); assert.equal(K.conv('z2:0:9').last, 'Tài đã đồng ý kết bạn');
  assert.ok(xem(r.loi).x.zi); assert.equal(await X.nen(), 0, 'chưa tới giờ thử lại'); t += 3 * 6e4; assert.equal(await X.nen(), 1); assert.ok(xem(r.loi).x.nh); const n = G.length; await X.nen(); assert.equal(G.length, n, 'đọc rồi thì thôi');
});
test('sửa tin cũ một lần: thẻ lấy từ kho của bot, ảnh và nhãn dán không ghi loại, chữ trơn từ Telegram', () => {
  const r = { nh: them('z1', { kind: 'other', text: '', x: { type: 'chat.webcontent' } }), ve: them('z1', { kind: 'other', text: '', x: { type: 'chat.doodle' } }), the: them('z1', { kind: 'text', text: '[chat.ecard]' }), xoa: them('z1', { kind: 'text', text: '[chat.delete]' }), dan: them('z2', { kind: 'text', text: '' }), anh: them('z2', { kind: 'other', text: '' }), url: them('z2', { kind: 'other', text: '', x: { url: 'https://photo-stal-1.zdn.vn/q.jpg' } }), chiu: them('z2', { kind: 'other', text: '' }), thuong: them('z1', { kind: 'text', text: 'nói về [chat.ecard]' }) };
  K.setGoc(r.dan, { cli: 1, type: 'chat.sticker', c: '' }); K.setGoc(r.anh, { cli: 2, type: '', c: { params: J({ rawUrl: 'https://p.zdn.vn/a.jpg', width: 5, height: 6 }) } }); const goc = id => ({ [K.q('SELECT id FROM msg WHERE r=?').get(r.nh).id]: { c: goiThe(`${Z}a`, 'x', 'zinstant.bankcard'), t: 'chat.webcontent' }, [K.q('SELECT id FROM msg WHERE r=?').get(r.ve).id]: { c: { href: 'https://photo-stal-1.zdn.vn/d.png', params: '{"width":9,"height":8}' }, t: 'chat.doodle' } })[id] || null;
  const X = new TheZalo({ kho: K, log: khongLog }); assert.equal(X.va(goc), 7); assert.ok(xem(r.nh).x.zi); assert.deepEqual([r.ve, r.dan, r.anh, r.url, r.the, r.xoa, r.chiu, r.thuong].map(k => xem(k).kind), ['photo', 'sticker', 'photo', 'photo', 'note', 'undo', 'other', 'text']); assert.equal(X.va(goc), 0, 'chỉ một lần');
});
test('Telegram: danh sách việc, trò chơi, loại lạ', () => {
  const tg = media => docTg({ className: 'Message', message: '', media }); assert.equal(tg({ className: 'MessageMediaToDo', todo: { title: { text: 'Mua đồ' }, list: [{ id: 1, title: { text: 'Cáp' } }, { id: 2, title: { text: 'Ống' } }] }, completions: [{ id: 1 }] }).text, 'Mua đồ\n☑ Cáp\n☐ Ống');
  assert.deepEqual([tg({ className: 'MessageMediaStory' }).kind, tg({ className: 'MessageMediaLa' }).x.loai, tg(undefined)], ['text', 'MessageMediaLa', null]); assert.equal(docTg({ className: 'Message', message: 'có chữ', media: { className: 'MessageMediaLa' } }).kind, 'text');
});
