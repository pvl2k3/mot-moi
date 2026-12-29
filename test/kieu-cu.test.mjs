// Tin cũ lấy từ điện thoại: nhìn phần kèm mà ra đúng kiểu, dòng đã cất sai thì sửa khi lấy lại hoặc khi app đọc lại bản gốc, dòng đã đúng thì không đụng.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Kho } from '../lib/kho.mjs';
import { docTin } from '../lib/norm.mjs';
import { NickZaloHet } from '../lib/zalo-het.mjs';
import { TheZalo } from '../lib/the-zalo.mjs';

const J = JSON.stringify, T = Date.now() - 9e7, TOI = '50000', KIA = '70001', C = `z1:0:${KIA}`, ANH = 'https://photo-stal-1.zdn.vn/1234567890ab', VID = 'https://video-stal-1.zdn.vn/1/a', GHI = 'https://voice-aac-dl.zdn.vn/1/a', NHO = 'https://photo-stal-1.zdn.vn/t.jpg';
const mo = t => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'mmkieu-')), kho = new Kho(d), log = []; kho.q("INSERT INTO acc(id,kind,name) VALUES('z1','zalo','Zalo 1')").run(); kho.setConv({ acc: 'z1', zid: KIA, type: 0, name: 'Khách An' }); t.after(() => { try { kho.close(); } catch { /* đóng rồi */ } fs.rmSync(d, { recursive: true, force: true }); });
  const n = Object.assign(Object.create(NickZaloHet.prototype), { kho, acc: 'z1', uid: TOI, log() {}, xinAnh() {}, hoiTen() {} }), lay = (id, so, a, o = {}) => n.catCu({ type: 0, threadId: KIA, messages: [{ msgId: String(id), cliMsgId: String(T + 1), uidFrom: KIA, ts: T, msgType: so, content: '', meta: { attachs: [a] }, ...o }] });
  const dong = id => { const m = kho.q('SELECT * FROM msg WHERE id=?').get(`z1:${id}`); return m && { ...m, x: JSON.parse(m.x) }; }, them = (id, o) => kho.add({ id: `z1:${id}`, conv: C, ts: T, uid: KIA, who: 'An', kind: 'text', text: '', x: {}, ...o }, false); return { kho, n, lay, dong, them, log };
};
const MAU = [
  ['ảnh có chú thích, không ghi cỡ, có ảnh nhỏ', 2, { title: 'tủ điện tầng 3', href: 'https://f9-zpc.zdn.vn/jpg/123456789012.jpg', thumb: 'https://f9-zpc.zdn.vn/t/123456789012.jpg', params: '{}' }, 'photo', 'tủ điện tầng 3'],
  ['ảnh có chú thích, không ghi cỡ, không ảnh nhỏ', 2, { title: 'tủ điện tầng 3', href: `${ANH}.jpg`, params: '{}' }, 'photo', 'tủ điện tầng 3'],
  ['ảnh động', 49, { href: 'https://zalo-gif.zadn.vn/abc/1.gif', thumb: 'https://zalo-gif.zadn.vn/abc/1t.gif', params: J({ width: 9, height: 9 }) }, 'photo', ''],
  ['tệp chỉ ghi đuôi', 6, { title: 'thong-so.pdf', href: 'https://f9-zpc.dlfl.vn/aa/123456789012.pdf', params: J({ fileExt: 'pdf' }) }, 'file', 'thong-so.pdf'],
  ['tệp không ghi gì ngoài chỗ cất', 6, { title: 'ban-ve.dwg', href: 'https://f9-zpc.dlfl.me/aa/123456789012', params: '' }, 'file', 'ban-ve.dwg'],
  ['tệp là một tấm ảnh', 6, { title: 'mat-bang.jpg', href: 'https://f9-zpc.dlfl.vn/aa/123456789012.jpg', params: J({ fileExt: 'jpg', fileSize: '900' }) }, 'file', 'mat-bang.jpg'],
  ['ghi âm chỉ có địa chỉ m4a', 3, { href: 'https://f12-voice.zdn.vn/1/a', params: J({ m4a: `${GHI}.m4a` }) }, 'voice', ''],
  ['ghi âm có cả thời lượng và số byte', 3, { href: 'https://f12-voice.zdn.vn/1/a', params: J({ m4a: `${GHI}.m4a`, duration: 4000, fileSize: 9000 }) }, 'voice', ''],
  ['video chỉ ghi thời lượng', 4, { href: VID, thumb: NHO, params: J({ duration: 5000 }) }, 'video', ''],
  ['video ghi rộng và cao như ảnh', 4, { title: 'chạy thử máy', href: VID, thumb: NHO, params: J({ duration: 5000, fileSize: 900000, width: 720, height: 1280 }) }, 'video', 'chạy thử máy'],
  ['vị trí', 8, { title: '', params: J({ latitude: 10.7, longitude: 106.6 }) }, 'loc', 'Vị trí'],
  ['vị trí trực tiếp mà ghi số của ảnh', 32, { title: 'Vị trí trực tiếp', params: J({ latitude: 10.7, longitude: 106.6 }) }, 'loc', 'Vị trí trực tiếp'],
  ['bình chọn', 9, { title: 'Đi đâu?', params: J({ pollId: 77, question: 'Đi đâu?' }) }, 'poll', 'Đi đâu?'],
  ['link không ghi việc', 1, { title: 'Bảng giá', href: 'https://example.com/a', params: '{}' }, 'link', 'Bảng giá'],
];

test('nhìn phần kèm mà ra đúng kiểu, tin đã thu hồi thì không hiện', t => {
  const { kho, lay, dong } = mo(t); MAU.forEach(([ten, so, a, kieu, chu], i) => { lay(7000 + i, so, a); const m = dong(7000 + i); assert.deepEqual([m?.kind, m?.text], [kieu, chu], ten); });
  assert.equal(dong(7006).x.href, `${GHI}.m4a`); assert.deepEqual([dong(7009).x.href, dong(7009).x.thumb, dong(7009).x.dur], [VID, NHO, 5000]); assert.equal(dong(7012).x.pid, 77); assert.match(dong(7011).x.url, /maps\?q=10\.7,106\.6$/);
  for (const [i, so] of [36, 2].entries()) { lay(7100 + i, so, { title: '', params: J({ is_deleted: 1 }) }); assert.equal(dong(7100 + i), undefined, `đã thu hồi, số ${so}`); } assert.equal(kho.q('SELECT count(*) n FROM msg').get().n, MAU.length);
});
test('số loại điện thoại ghi mà dùng được thì theo số đó, chữ thường vẫn là chữ', t => {
  const { lay, dong } = mo(t); lay(1, 46, { title: 'mat-bang.jpg', href: `${ANH}.jpg`, params: '{}' }); lay(2, 32, { title: '', href: 'https://f9.zdn.vn/khong-duoi', params: '{}' }); lay(3, 1, { action: 'rtf', params: '{"styles":[]}' }, { content: 'xem https://example.com/a nhé' }); lay(4, 1, { title: 'Khách An', action: 'recommened.calltime', params: J({ duration: 65, isCaller: 1 }) });
  assert.deepEqual([1, 2, 3, 4].map(i => dong(i).kind), ['file', 'photo', 'text', 'call']); assert.equal(dong(3).text, 'xem https://example.com/a nhé');
  assert.equal(docTin({ title: 'kế hoạch.xlsx', href: 'https://f9-zpc.zdn.vn/aa/1' }, '').kind, 'file', 'tên tệp nói rõ là tệp dù nằm chỗ cất ảnh'); assert.equal(docTin({ title: 'xem bên này', href: 'https://example.com/a', action: 'mo.gi.do' }, '').kind, 'text'); assert.equal(docTin({ title: 'x', href: 'https://example.com/a' }, 'chat.la').kind, 'text', 'có ghi loại lạ thì không đoán là link');
});
test('lấy lại từ điện thoại: dòng cất sai kiểu được thay, chữ, cảm xúc, trích dẫn, chưa đọc còn nguyên', t => {
  const { kho, lay, dong, them } = mo(t), [, so, video] = MAU[9], r = them(1, { kind: 'photo', text: 'chạy thử máy', x: { href: VID, alt: VID, thumb: NHO, w: 720, h: 1280, tag: [{ u: '9' }] }, reply: { who: 'An', text: 'gửi clip', g: '5', t: T } }); kho.setCx(r, '9', '/-heart', 'An'); kho.tinhLai('z1'); kho.q('UPDATE conv SET unread=1').run(); kho.q("INSERT INTO tep(r,i,path,name,mime,size,st) VALUES(?,0,'/x/1.mp4','photo.mp4','image/jpeg',9,'ok')").run(r);
  assert.equal(lay(1, so, video), 1); const m = dong(1); assert.deepEqual([m.r, m.kind, m.text, m.ts, m.who, m.x.dur, m.x.w, m.x.tag], [r, 'video', 'chạy thử máy', T, 'An', 5000, undefined, [{ u: '9' }]]); assert.equal(JSON.parse(m.reply).text, 'gửi clip'); assert.equal(kho.q('SELECT count(*) n FROM cx').get().n, 1); assert.equal(kho.q('SELECT unread FROM conv').get().unread, 1); assert.deepEqual({ ...kho.q('SELECT mime,st FROM tep').get() }, { mime: 'video/mp4', st: 'ok' }); assert.equal(lay(1, so, video), 0, 'lần sau thì thôi');
  them(2, { kind: 'text', text: 'thong-so.pdf', x: { url: 'https://f9-zpc.dlfl.vn/aa/123456789012.pdf' } }); them(3, { kind: 'photo', x: {} }); them(4, { kind: 'sticker', x: {} }); them(5, { kind: 'other', x: {} }); them(6, { kind: 'photo', x: {} }); lay(2, 6, MAU[3][2]); lay(3, 32, MAU[11][2]); lay(4, 36, { title: '', params: J({ is_deleted: 1 }) }); lay(5, 3, MAU[6][2]); lay(6, 5, { id: 21, catId: 10, type: '7' });
  assert.deepEqual([2, 3, 4, 5, 6].map(i => dong(i).kind), ['file', 'loc', 'undo', 'voice', 'sticker']); assert.equal(dong(4).del, 1); kho.db.exec("INSERT INTO tim(tim) VALUES('integrity-check')");
});
test('tin của mình, điện thoại không gửi mã chính: dòng chỉ có mã phụ và dòng đã có mã chính đều được sửa, không thêm dòng', t => {
  const { kho, n, dong, them } = mo(t), tin = (cli, a) => n.catCu({ type: 0, threadId: KIA, messages: [{ msgId: '0', cliMsgId: String(cli), uidFrom: TOI, ts: T, msgType: 2, content: '', meta: { attachs: [a] } }] });
  them('c111', { uid: TOI, self: 1, who: '', text: 'tủ điện tầng 3', x: { url: `${ANH}.jpg` } }); assert.equal(tin(111, MAU[1][2]), 1); assert.equal(dong('c111').kind, 'photo'); const r = them('900', { uid: TOI, self: 1, who: '', text: 'ban-ve.dwg' }); kho.setGoc(r, { cli: '222', type: '' }); assert.equal(tin(222, MAU[4][2]), 1); assert.deepEqual([dong('900').kind, dong('900').self, dong('c222')], ['file', 1, undefined]); assert.equal(tin(222, MAU[4][2]), 0);
});
test('dòng đã đúng thì không đụng: chữ người ta viết, ảnh có địa chỉ, thẻ đã đọc, tin đã sửa', t => {
  const { lay, dong, them } = mo(t), GIU = [['text', 'mai em ghé nhé', {}], ['photo', '', { href: `${ANH}.jpg` }], ['file', 'a.pdf', { href: 'https://f9-zpc.dlfl.vn/a.pdf', name: 'a.pdf' }], ['other', 'Tài khoản ngân hàng', { nh: { stk: '1' }, the: 'nh' }], ['other', 'An đã ghim tin nhắn', { ht: 1 }], ['text', '', { sua: 1 }], ['voice', '', { href: `${GHI}.aac` }], ['link', 'Bảng giá', { url: 'https://example.com/b' }], ['video', 'x', { href: VID }]];
  let i = 0; for (const [kind, text, x] of GIU) for (const [, so, a, kieu] of [...MAU, ['đã thu hồi', 36, { params: J({ is_deleted: 1 }) }, 'undo']]) { them(++i, { kind, text, x }); lay(i, so, a); const m = dong(i); assert.deepEqual([m.kind, m.text, m.x, m.del], [kind, text, x, 0], `${kind} ${text} gặp ${kieu}`); }
});
test('app đọc lại bản gốc một lần nữa ở phía sau: sửa dòng sai, dở dang thì làm tiếp, xong thì thôi', async t => {
  const { kho, dong, them } = mo(t), goc = (id, o, type, c) => { const r = them(id, o); kho.setGoc(r, { cli: String(id), type, c }); return r; };
  goc(1, { text: 'ban-ve.dwg' }, '', MAU[4][2]); goc(2, { text: 'đang bàn dở', x: { url: 'https://example.com/a' } }, '', { title: 'đang bàn dở', href: 'https://example.com/a', action: 'rtf' }); goc(3, { kind: 'photo', x: {} }, 'chat.photo', MAU[10][2]); const v = goc(4, { kind: 'photo', x: { href: VID, alt: VID, thumb: NHO, w: 720, h: 1280 } }, '', { ...MAU[9][2], title: '' }); goc(5, { kind: 'sticker', x: {} }, 'chat.sticker', { params: J({ is_deleted: 1 }) }); goc(6, { kind: 'photo', x: { href: `${ANH}.jpg` } }, '', { href: `${ANH}.jpg`, params: '{}' }); goc(7, { text: 'chị ơi', x: {} }, 'webchat', { title: 'chị ơi' }); goc(8, { text: 'Bảng giá', x: { url: 'https://example.com/b' } }, '', { title: 'Bảng giá', href: 'https://example.com/b', params: '{}' });
  kho.q("INSERT INTO tep(r,i,st,tries) VALUES(?,0,'het',3)").run(v); kho.tinhLai('z1'); assert.equal(kho.conv(C).last, 'Bảng giá'); kho.set('va.kieu', { r: 9, n: 0, xong: 1 }); const log = [], nap = []; kho.on('nap', () => nap.push(1)); const cu = Array.from({ length: 8 }, (_, i) => dong(i + 1));
  const X = new TheZalo({ kho, log: s => log.push(s) }); X.dung = true; await X.vaKieu2(2, 0); X.dung = false; assert.equal(dong(1).kind, 'file'); assert.equal(dong(8).kind, 'text', 'mới làm được một khúc'); await X.vaKieu2(3, 0);
  assert.deepEqual(Array.from({ length: 8 }, (_, i) => dong(i + 1).kind), ['file', 'text', 'loc', 'video', 'undo', 'photo', 'text', 'link']); for (const i of [2, 6, 7]) assert.deepEqual(dong(i), cu[i - 1]); assert.equal(dong(5).del, 1); assert.equal(kho.q('SELECT count(*) n FROM tep').get().n, 0, 'lần trước tải hỏng thì cho tải lại'); assert.notEqual(kho.conv(C).last, undefined); assert.equal(kho.conv(C).n, 7);
  assert.equal(nap.length, 1); assert.match(log.join('\n'), /đọc lại \d+ tin cũ theo cách nhận kiểu mới/); assert.equal(await X.vaKieu2(3, 0), 0); assert.ok(kho.get('va.kieu2').xong); kho.db.exec("INSERT INTO tim(tim) VALUES('integrity-check')");
});
test('app tắt giữa lúc đọc lại thì số tin của cuộc trò chuyện vẫn đúng khi làm tiếp', async t => {
  const { kho, dong, them } = mo(t), goc = (id, o, type, c) => kho.setGoc(them(id, o), { cli: String(id), type, c }), BO = { params: J({ is_deleted: 1 }) }; for (const i of [1, 2]) goc(i, { kind: 'sticker', x: {} }, 'chat.sticker', BO); for (const i of [3, 4]) goc(i, { ts: T + i, text: 'chị ơi', x: {} }, 'webchat', { title: 'chị ơi' }); kho.tinhLai('z1'); assert.equal(kho.conv(C).n, 4);
  const X = new TheZalo({ kho, log: () => {} }); X.dung = true; await X.vaKieu2(2, 0); X.dung = false; assert.equal(dong(1).kind, 'undo'); await X.vaKieu2(2, 0); assert.deepEqual([1, 2, 3, 4].map(i => dong(i).kind), ['undo', 'undo', 'text', 'text']); assert.equal(kho.conv(C).n, 2); assert.equal(kho.conv(C).last, 'chị ơi');
});
