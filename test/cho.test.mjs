// Ai thật sự đang chờ trả lời: luật xét nhanh, phần nhờ trợ lý, và cách kho giữ kết quả qua từng tin mới.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Kho } from '../lib/kho.mjs';
import { CAN, ChoTraLoi, THOI, XEM, xetLuat } from '../lib/cho.mjs';

let R = 0; const m = (text, o = {}) => ({ r: ++R, ts: 1e12 + R * 1000, uid: '9', who: 'Tài', self: 0, kind: 'text', text, x: {}, del: 0, ...o }), toi = (t, o) => m(t, { self: 1, ...o });
const xet = (L, T = [], o = {}) => xetLuat({ type: 0, L: L.map(x => (typeof x === 'string' ? m(x) : x)), T: T.map(x => (typeof x === 'string' ? toi(x) : x)), tenMinh: 'Nam', ...o });

test('luật: câu hỏi và lời nhờ là cần trả lời', () => {
  for (const t of ['tủ điện mình có bản vẽ không a, gửi giùm e luôn nha', 'em gửi anh bảng giá nháp anh xem giúp em ạ', 'e check hộ c', 'sao em', 'có ra không Nam', 'vậy được chưa anh Nam', 'giá này được chưa anh', 'mai mấy giờ họp vậy anh', 'anh gửi em bản vẽ tầng 3 nhé, em xin số lượng', 'Anh ơi', 'Em chờ ạ', 'e đang đợi a duyệt', 'Anh ký chưa ạ', 'alo a', 'A xác nhận giúp em đơn này', 'chuyển khoản giúp chị nha', 'gọi lại cho em']) assert.equal(xet([t]).loai, CAN, t);
});
test('luật: dạ, ok, cảm ơn, nhãn dán, tin tự động là khỏi trả lời và chắc luôn', () => {
  for (const t of ['dạ', 'Dạ vâng anh', 'ok', 'Ok em', 'oke nha', 'Dạ em cảm ơn anh nhiều ạ', 'vâng ạ 😀', '👍', 'ừ', 'dạ rồi anh', 'Được em', 'ok Nam']) { const k = xet([t]); assert.deepEqual([k.loai, k.chac], [THOI, true], t); }
  assert.equal(xet([m('', { kind: 'sticker' })]).y, 'Chỉ gửi nhãn dán'); assert.equal(xet([m('Hôm nay là sinh nhật của Tài', { kind: 'note' })]).y, 'Báo sinh nhật'); assert.deepEqual([xet(['[Tin nhắn tự động] Shop sẽ trả lời bạn sau']).loai, xet(['[Tin nhắn tự động] Shop sẽ trả lời bạn sau']).chac], [THOI, true]);
  for (const t of ['ok?', 'dạ được không anh', 'ok chưa']) assert.equal(xet([t]).loai, CAN, t);
  for (const type of [0, 1]) { const k = xet([m('', { kind: 'other', x: { type: 'webchat' } }), m('', { kind: 'other' })], [], { type }); assert.deepEqual([k.loai, k.chac], [THOI, true], 'tin Zalo không kèm nội dung nào thì không có gì để trả lời'); } assert.equal(xet(['gửi em báo giá nhé', m('', { kind: 'other' })]).loai, CAN);
});
test('luật: trả lời cụt câu mình vừa hỏi thì chuyện đã xong', () => {
  for (const [hoi, dap] of [['bên em còn hàng không', 'hết hàng anh'], ['có nhận chưa', 'có anh'], ['đi được không', 'dạ được']]) { const k = xet([dap], [hoi]); assert.deepEqual([k.loai, k.chac], [THOI, true], dap); }
  assert.equal(xet(['không', 'mà sao anh hỏi vậy'], ['có đi không']).loai, CAN);
});
test('luật: cuộc gọi', () => {
  const nho = m('Cuộc gọi nhỡ', { kind: 'call' }), nghe = m('Cuộc gọi đến 2 phút 5 giây', { kind: 'call' }); assert.deepEqual([xet([nho]).loai, xet([nho]).chac, xet([nho, nho]).y], [CAN, true, 'Gọi nhỡ 2 lần']);
  assert.deepEqual([xet(['anh gọi em với', nghe]).loai, xet(['anh gọi em với', nghe]).y], [THOI, 'Đã nghe máy 2 phút 5 giây']); assert.equal(xet([nghe, 'anh gửi em cái địa chỉ nhé']).loai, CAN); assert.equal(xet([nho, nghe]).loai, THOI);
});
test('luật: tệp, ảnh thì nên xem; nhóm nhắc tên để báo tin thì nên xem', () => {
  assert.deepEqual([xet([m('BG cáp.pdf', { kind: 'file', x: { name: 'BG cáp.pdf' } })]).loai, xet([m('BG cáp.pdf', { kind: 'file', x: { name: 'BG cáp.pdf' } })]).y], [XEM, 'Gửi tệp BG cáp.pdf']); assert.equal(xet([m('', { kind: 'photo' }), 'dạ']).loai, XEM);
  assert.equal(xet(['@Nam hôm nay đội nghỉ'], [], { type: 1 }).loai, XEM); assert.equal(xet(['@Nam xem bảng này chưa, biết sai ở đâu không'], [], { type: 1 }).loai, CAN);
});
test('luật: thư tự động khỏi để ý, chỉ được cc thì nên xem', () => {
  const t = (text, thu) => xetLuat({ type: 2, L: [m(text, { kind: 'mail' })], thu }); assert.deepEqual([t('Your receipt', { tu: 'no-reply@x.com' }).loai, t('Your receipt', { tu: 'no-reply@x.com' }).chac], [THOI, true]); assert.equal(t('Khuyến mãi lớn. Unsubscribe', { tu: 'a@b.vn' }).loai, THOI);
  assert.equal(t('Anh xem và phản hồi giúp em', { tu: 'a@b.vn' }).loai, CAN); assert.equal(t('Anh xem và phản hồi giúp em', { tu: 'a@b.vn', cc: true }).loai, XEM);
});

/* ---------- kho ---------- */
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-cho-')), K = new Kho(dir); after(() => { K.close(); fs.rmSync(dir, { recursive: true }); });
K.q("INSERT INTO acc(id,kind,name,who,src) VALUES('z1','zalo','Zalo 1','Nam','qr'),('m1','mail','Mail 1','phat@congty.vn','qr')").run(); K.set('z1.uid', '1');
let T = Date.now() - 36e5, N = 0; const tin = (z, text, o = {}) => { return K.add({ id: `z1:${++N}`, conv: K.setConv({ acc: 'z1', zid: z, type: 0, name: `Người ${z}` }), ts: T += 6e4, uid: o.self ? '1' : z, who: o.self ? 'Nam' : `Người ${z}`, kind: 'text', text, ...o }, true); }, ds = t => K.convs({ tab: t }).map(c => c.zid || c.id.split(':')[2]).sort(), dong = z => K.q('SELECT loai,y,nguon FROM cho WHERE conv=?').get(`z1:0:${z}`);
test('kho: chia ba loại, đếm khớp danh sách, mình trả lời là hết chờ', () => {
  tin('11', 'anh gửi em bản vẽ được không'); tin('12', 'dạ'); tin('13', '', { kind: 'photo' }); assert.deepEqual([ds('cho'), ds('cho2'), ds('cho3')], [['11'], ['13'], ['12']]); const d = K.dem(); assert.deepEqual([d.cho, d.cho2, d.cho3], [1, 1, 1]);
  assert.equal(K.convs({ tab: 'cho' })[0].y, 'anh gửi em bản vẽ được không'); tin('11', 'có em', { self: 1 }); assert.deepEqual(ds('cho'), []); tin('11', 'em cảm ơn anh'); assert.deepEqual([ds('cho'), ds('cho3')], [[], ['11', '12']]);
});
test('kho: đang chờ mà họ nhắn thêm "dạ" thì vẫn còn chờ, giữ câu trợ lý đã viết', () => {
  tin('21', 'anh duyệt giúp em báo giá cáp'); K.dem(); const moc = K.conv('z1:0:21').last_ts; assert.equal(K.choGhi('z1:0:21', moc, CAN, 'Xin duyệt báo giá cáp', 'ai'), 1); tin('21', 'dạ'); K.dem(); assert.deepEqual({ ...dong('21') }, { loai: CAN, y: 'Xin duyệt báo giá cáp', nguon: 'ai' });
  tin('21', 'thôi em làm được rồi anh, không cần nữa'); K.dem(); assert.equal(dong('21').nguon, 'doan'); assert.equal(K.choGhi('z1:0:21', moc, THOI, '', 'ai'), 0, 'kết quả xét cho tin cũ thì bỏ');
});
test('kho: bấm đã xử lý thì ra khỏi danh sách tới khi có tin mới; tự xếp lại thì trợ lý không đè', () => {
  const c = K.conv('z1:0:21'); K.q('UPDATE conv SET xong=last_ts WHERE id=?').run(c.id); assert.ok(![...ds('cho'), ...ds('cho2'), ...ds('cho3')].includes('21')); tin('21', 'dạ'); assert.ok(ds('cho3').includes('21'), 'chỉ xét tin sau lúc bấm');
  tin('31', 'mai em qua công trình'); K.dem(); assert.equal(K.choTay('z1:0:31', CAN), 1); assert.ok(ds('cho').includes('31')); assert.equal(K.choGhi('z1:0:31', K.conv('z1:0:31').last_ts, THOI, '', 'ai'), 0); assert.deepEqual(K.get('cho.day').at(-1), { chu: 'mai em qua công trình', loai: CAN });
});
test('kho: mình thả cảm xúc là đã đáp lại', () => { tin('41', 'anh xem giúp em nha'); K.dem(); const r = K.q("SELECT r FROM msg WHERE conv='z1:0:41'").get().r; assert.ok(ds('cho').includes('41')); K.setCx(r, '9', '❤️'); assert.ok(ds('cho').includes('41')); K.setCx(r, '1', '👍'); assert.ok(ds('cho3').includes('41')); });

/* ---------- trợ lý ---------- */
const luotAi = tl => { const G = []; return { G, co: true, hoi: async o => { G.push(o); const r = tl(o, G.length); if (r instanceof Error) throw r; return { text: r }; } }; };
test('trợ lý: chỉ hỏi cuộc còn đoán, ghi kết quả, không hỏi lại khi chưa có tin mới', async () => {
  tin('51', 'cáp CV 50 còn 2 cuộn, 45tr/cuộn'); tin('52', 'dạ ok anh'); K.dem(); let t = Date.now() + 36e5, nBao = 0; const C = luotAi(o => { const ids = [...o.prompt.matchAll(/^#(\d+) Riêng (.+?),/gm)]; return `xin gửi {"k":[${ids.map(([, i, n]) => `[${i},${n === 'Người 51' ? 2 : 3},"${n === 'Người 51' ? 'Còn 2 cuộn CV 50, 45tr/cuộn' : ''}"]`)}]}`; }), X = new ChoTraLoi({ kho: K, claude: C, log: () => {}, bao: () => nBao++, nay: () => t, nghiLuot: 1 });
  assert.ok(await X.xet(0) > 0); assert.equal(C.G.length, 1); assert.equal(nBao, 1); assert.match(C.G[0].prompt, /> HỌ: cáp CV 50/); assert.doesNotMatch(C.G[0].prompt, /Người 52/, 'luật đã chắc thì không tốn lượt'); assert.match(C.G[0].prompt, /"mai em qua công trình" là loại 1/); assert.deepEqual({ ...dong('51') }, { loai: XEM, y: 'Còn 2 cuộn CV 50, 45tr/cuộn', nguon: 'ai' });
  t += 36e5; assert.equal(await X.xet(0), 0); assert.equal(C.G.length, 1); K.q('UPDATE conv SET ai=0 WHERE id=?').run('z1:0:51'); tin('51', 'anh lấy không?'); assert.equal(await X.xet(0), 0, 'cuộc cấm trợ lý đọc thì không gửi đi'); assert.equal(C.G.length, 1);
});
test('trợ lý: nghỉ giữa hai lần, hết hạn mức thì ngưng 30 phút, trả lời hỏng thì giữ kết quả đoán', async () => {
  tin('61', 'giá bao nhiêu anh'); K.dem(); let t = Date.now() + 36e5; const C = luotAi((o, n) => (n === 1 ? Object.assign(new Error('usage limit'), { han: true }) : n === 2 ? 'không rõ' : '{"k":[[1,1,"Hỏi giá"],[99,1,"bịa"],[1,7,"sai loại"]]}')), X = new ChoTraLoi({ kho: K, claude: C, log: () => {}, nay: () => t });
  assert.equal(await X.xet(10), 0); t += 20 * 6e4; await X.xet(10); assert.equal(C.G.length, 1); t += 11 * 6e4; await X.xet(10); assert.equal(C.G.length, 2); assert.deepEqual([dong('61').loai, dong('61').nguon], [CAN, 'doan']); t += 6 * 6e4; assert.equal(await X.xet(10), 0, 'chưa đủ 10 phút'); t += 5 * 6e4; assert.equal(await X.xet(10), 1); assert.deepEqual({ ...dong('61') }, { loai: CAN, y: 'Hỏi giá', nguon: 'ai' });
  K.set('cho.ai', false); tin('61', 'sao anh'); t += 36e5; assert.equal(await X.xet(0), 0); assert.equal(C.G.length, 3);
});
