// Dịch hai chiều: máy dịch nằm chờ và quên sau mỗi lượt, mỗi cuộc nhớ tiếng của bên kia, tin tới là có bản dịch, đổi tin đang soạn, so con số, quyền riêng tư, hạn mức.
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { dung } from '../server.mjs';
import { chuDich, tenTieng, tiengGi, tiengO } from '../public/tieng.js';

const ngu = ms => new Promise(r => setTimeout(r, ms)), doi = async (f, ms = 4000) => { const t = Date.now(); for (;;) { const r = await f(); if (r) return r; if (Date.now() - t > ms) throw new Error(`đợi quá lâu: ${f}`); await ngu(10); } };
const LI = 'z2:0:900', AN = 'z2:0:901', NHOM = 'z2:1:902', KIN = 'z2:0:903', LA = 'z2:0:904'; let A, K, U, ck, data, so = 0;
/** Claude giả: mỗi phiên nhớ các câu đã nghe tới khi bị bảo quên */
const C = { co: true, mo: 0, dong: 0, cau: [], lai: 0, tra: null, tre: 0, phien(o) { C.mo++; C.o = o; let nho = 0, chet = false; return { async hoi(s) { if (chet) throw new Error('đã đóng'); if (s === '/clear') { if (C.khongQuen) return { text: 'lệnh lạ' }; nho = 0; return { text: '' }; } if (nho++) C.lai++; C.cau.push(s); if (C.tre) await ngu(C.tre); if (C.loi) throw C.loi; const L = JSON.parse(s.slice(s.lastIndexOf('\n') + 1)); return { text: JSON.stringify({ d: C.tra ? C.tra(L, s) : L.map(x => `VI(${x})`) }) }; }, dong() { chet = true; C.dong++; } }; } };
const goi = async (k, b) => { const r = await fetch(`${U}/api/${k}`, { method: b ? 'POST' : 'GET', headers: { cookie: ck, 'content-type': 'application/json', 'x-mm': '1' }, body: b && JSON.stringify(b) }); return { st: r.status, j: await r.json().catch(() => null) }; };
const tin = (conv, chu, o = {}) => { const [acc, type, zid] = conv.split(':'), id = `${acc}:g${++so}`; K.setConv({ acc, zid, type: Number(type), name: `Cuộc ${zid}` }); K.add({ id, conv, ts: Date.now() - 1e6 + so * 1000, uid: zid, who: 'Người Thử', self: 0, kind: 'text', text: chu, x: {}, ...o }, true); return K.q('SELECT r FROM msg WHERE id=?').get(id).r; };
const nho = id => K.get(`dich:${id}`), cuoi = () => C.cau.at(-1);
before(async () => {
  data = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-dich-')); A = await dung({ data, bot: '', port: 0, tele: null, batTele: false, claude: C, log: () => {}, nen: false, hoan: 0, dich: { cho: 10, ram: () => 1e12, nghi: 300 } }); K = A.kho; U = `http://127.0.0.1:${A.port}`;
  const r = await fetch(`${U}/api/vao`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-mm': '1' }, body: JSON.stringify({ mk: 'mat-khau-thu' }) }); ck = r.headers.get('set-cookie').split(';')[0]; K.q("INSERT INTO acc(id,kind,name,src,ai) VALUES('z2','zalo','Zalo thử','gia',1) ON CONFLICT(id) DO UPDATE SET src='gia',ai=1").run();
  for (const id of [LI, AN, NHOM, KIN, LA]) tin(id, 'mở đầu'); K.q('UPDATE conv SET ai=1').run(); K.q('UPDATE conv SET ai=0 WHERE id=?').run(LA); K.q('UPDATE conv SET kin=1 WHERE id=?').run(KIN);
});
beforeEach(() => { Object.assign(C, { cau: [], tra: null, loi: null, tre: 0, khongQuen: false }); });
after(async () => { await A.tat(); fs.rmSync(data, { recursive: true, force: true }); });

test('đoán tiếng: mã hàng thì bỏ qua, tiếng Việt chen vài chữ Hán vẫn là tiếng Việt', () => {
  for (const [s, k] of [['你好', 'zh'], ['こんにちは', 'ja'], ['안녕하세요', 'ko'], ['Please send the drawing', 'en'], ['Bao giờ giao hàng', 'vi'], ['anh gui bao gia cho em nha', 'vi'], ['DN200', ''], ['200', ''], ['https://a.vn/x', ''], ['Hãng 海康威视 báo giá chưa em', 'vi'], ['DN200 的阀门', 'zh'], ['请发给Nguyễn Văn Tuấn', 'zh'], ['Please send the quotation to Ms. Hương before Friday', 'en'], ['I will meet Mr. Tuấn at 9am tomorrow', 'en'], ['Ok tomorrow', 'en'], ['May I?', 'en'], ['ok anh', 'vi'], ['Send báo giá cho anh', 'vi'], ['Dạ anh Tuấn', 'vi']]) assert.equal(tiengGi(s), k, s); assert.equal(tenTieng('zh'), 'tiếng Trung');
  assert.equal(tiengO('了解', ['ja']), 'ja', 'người Nhật nhắn toàn chữ Hán'); assert.equal(tiengO('了解', ['ja', 'zh']), 'zh'); assert.equal(tiengO('了解', undefined), 'zh');
  assert.equal(chuDich({ text: 'a', del: 1 }), ''); assert.equal(chuDich({ kind: 'voice', chu: 'nghe được' }), 'nghe được');
});
test('bấm Dịch lần đầu thì cuộc đó nhớ tiếng, lần sau mở ra đã có sẵn bản dịch', async () => {
  const a = tin(LI, '你好，价格多少？'), b = tin(LI, 'DN200'), r = await goi('dich/tin', { id: LI, r: [a] }); assert.equal(r.st, 200); assert.deepEqual(r.j.ds, [{ r: a, sang: 'vi', d: 'VI(你好，价格多少？)' }]); assert.equal(r.j.moi, 'zh'); assert.deepEqual(r.j.nho, { ho: ['zh'], viet: 'zh', toi: 'vi' });
  assert.match(C.o.system, /phiên dịch/); assert.equal(C.o.nghi, 0); assert.match(cuoi(), /KHÔNG dịch:\n\["Họ: mở đầu"\]/, 'kèm tin ngay trước để hiểu ngữ cảnh');
  const n = C.cau.length, d = (await goi(`conv?id=${LI}`)).j; assert.equal(d.tin.find(m => m.r === a).dich, 'VI(你好，价格多少？)'); assert.equal(d.tin.find(m => m.r === b).dich, undefined); assert.deepEqual(d.conv.dich, r.j.nho); await goi('dich/tin', { id: LI, r: [a] }); assert.equal(C.cau.length, n, 'đã dịch rồi thì lấy lại, không hỏi nữa'); assert.equal((await goi('dich/tin', { id: LI, r: [a] })).j.moi, undefined, 'chỉ báo một lần');
});
test('tin mới của cuộc đã nhớ tiếng tự có bản dịch, đúng tiếng đó thôi', async () => {
  const nghe = new AbortController(), s = await fetch(`${U}/api/nghe`, { headers: { cookie: ck }, signal: nghe.signal }); let dong = ''; (async () => { try { for await (const c of s.body) dong += Buffer.from(c); } catch { /* đã đóng */ } })();
  const a = tin(LI, '好的，明天见'), v = tin(LI, 'Em chào anh'), m = tin(LI, '我自己写的', { self: 1 }); await doi(() => A.dichTin.co(LI, 'vi', '好的，明天见')); await doi(() => dong.includes(`"r":${a}`) && /event: sua/.test(dong)); nghe.abort(); assert.equal(C.cau.length, 1); assert.doesNotMatch(cuoi().split('\n').at(-1), /Em chào|自己/); assert.ok(v && m);
  tin(AN, '你好 An'); await ngu(80); assert.equal(C.cau.length, 1, 'cuộc chưa bấm Dịch bao giờ thì không tự dịch'); C.cau = []; await goi('dich/nho', { id: NHOM, bat: true, ho: 'zh' }); tin(NHOM, '大家好'); await ngu(80); assert.equal(C.cau.length, 0, 'nhóm thì đợi mở ra xem mới dịch');
});
test('mỗi lượt xong là quên, chữ của cuộc này không nằm lại khi dịch cuộc khác', async () => {
  C.lai = 0; const m = C.mo; for (const [c, s] of [[LI, '一'], [NHOM, '二号楼'], [LI, '三号楼']]) await goi('dich/tin', { id: c, r: [tin(c, s)] }); await doi(() => A.dichTin.co(LI, 'vi', '三号楼')); assert.equal(C.lai, 0); assert.ok(C.mo - m <= 1, 'không mở chương trình mới mỗi lần');
  C.khongQuen = true; await goi('dich', { ds: ['第一'], conv: LI }); const x = C.mo; await ngu(30); await goi('dich', { ds: ['第二'], conv: LI }); assert.equal(C.lai, 0, 'bản Claude không biết quên thì đóng, mở cái khác'); assert.ok(C.mo > x || C.dong > 0); C.khongQuen = false;
  await doi(() => !A.dichTin.P, 2000); assert.ok(C.dong > 0, 'để yên một lúc thì tự đóng cho đỡ tốn bộ nhớ');
});
test('đổi tin đang soạn sang tiếng của bên kia, gửi xong vẫn thấy câu mình đã viết', async () => {
  C.tra = () => ['单价1,520,000越南盾']; const r = await goi('dich/soan', { id: LI, chu: ' Giá 1.250.000 đồng ', sang: 'zh' }); assert.equal(r.st, 200); assert.equal(r.j.d, '单价1,520,000越南盾'); assert.match(cuoi(), /lời của MÌNH/); assert.match(cuoi(), /tiếng Trung/);
  const m = tin(LI, '单价1,520,000越南盾', { self: 1 }), n = C.cau.length; assert.equal((await goi(`conv?id=${LI}`)).j.tin.find(x => x.r === m).dich, 'Giá 1.250.000 đồng'); assert.equal(C.cau.length, n); assert.equal(K.q('SELECT COUNT(*) n FROM gui').get().n, 0, 'app không tự gửi gì');
  for (const [b, st] of [[{ id: LI, chu: ' ', sang: 'zh' }, 400], [{ id: LI, chu: 'a', sang: 'xx' }, 400], [{ id: LI, chu: 'x'.repeat(7000), sang: 'zh' }, 400], [{ id: 'z2:0:khongco', chu: 'a', sang: 'zh' }, 404]]) assert.equal((await goi('dich/soan', b)).st, st, JSON.stringify(b).slice(0, 60));
  C.tra = () => ['Hello']; await goi('dich/soan', { id: AN, chu: 'Chào bạn', sang: 'en' }); assert.equal(nho(AN).viet, 'en', 'soạn rồi dịch cũng là một lần chọn tiếng');
});
test('khách nhắn lại đúng câu mình vừa gửi thì vẫn hiện bản dịch, không hiện nhầm câu mình viết; bấm đổi tiếng lần nữa thì hỏi lại chứ không lấy bản cũ', async () => {
  C.tra = L => L.map(x => (x === 'Ok em' ? '好的' : `VI(${x})`)); await goi('dich/soan', { id: LI, chu: 'Ok em', sang: 'zh' }); const a = tin(LI, '好的', { self: 1 }), b = tin(LI, '好的'); await doi(() => A.dichTin.co(LI, 'vi', '好的')); const T = (await goi(`conv?id=${LI}`)).j.tin; assert.equal(T.find(x => x.r === a).dich, 'Ok em'); assert.equal(T.find(x => x.r === b).dich, 'VI(好的)');
  assert.equal((await goi('dich/tin', { id: LI, r: [a] })).j.ds[0].d, 'Ok em', 'bấm Dịch vào tin mình gửi thì ra lại câu mình viết'); const n = C.cau.length; C.tra = () => ['行']; assert.equal((await goi('dich/soan', { id: LI, chu: 'Ok em', sang: 'zh' })).j.d, '行'); assert.equal(C.cau.length, n + 1); assert.equal(A.dichTin.co(LI, 'zh', 'Ok em'), undefined, 'câu nháp có khi không gửi, không cất bản dịch của nó');
  C.tra = () => ['删这句吧']; await goi('dich/soan', { id: LI, chu: 'Xoá câu này đi', sang: 'zh' }); const x = tin(LI, '删这句吧', { self: 1 }); assert.equal(A.dichTin.coMinh(LI, 'vi', '删这句吧'), 'Xoá câu này đi'); K.xoaHan(x); assert.equal(A.dichTin.coMinh(LI, 'vi', '删这句吧'), undefined);
});
test('bấm Dịch một tin lẻ tiếng khác thì nút đổi tin đang soạn vẫn giữ tiếng cũ; chọn hẳn tiếng khác để soạn thì đổi theo', async () => {
  const id = 'z2:0:905'; await goi('dich/tin', { id, r: [tin(id, '你好')] }); const r = await goi('dich/tin', { id, r: [tin(id, 'Please check the drawing')] }); assert.equal(r.j.moi, 'en'); assert.deepEqual(r.j.nho, { ho: ['zh', 'en'], viet: 'zh', toi: 'vi' }); C.tra = () => ['Hi']; assert.equal((await goi('dich/soan', { id, chu: 'Chào', sang: 'en' })).j.moi, undefined); assert.equal(nho(id).viet, 'en');
  const ja = 'z2:0:906'; await goi('dich/tin', { id: ja, r: [tin(ja, 'こんにちは')] }); C.tra = null; tin(ja, '了解'); await doi(() => A.dichTin.co(ja, 'vi', '了解')); assert.deepEqual(nho(ja).ho, ['ja']); assert.deepEqual((await goi('dich/nho', { id: ja, them: 'ko' })).j, { nho: { ho: ['ja', 'ko'], viet: 'ja', toi: 'vi' }, moi: 'ko' });
});
test('mới đồng ý cho dịch mà chưa nhớ tiếng nào thì mọi thứ vẫn chạy', async () => { const id = 'z2:0:907'; tin(id, 'x'); K.q('UPDATE conv SET ai=0 WHERE id=?').run(id); assert.deepEqual((await goi('dich/nho', { id, cho: true })).j.nho, { cho: 1, ho: [], toi: 'vi' }); tin(id, '新消息'); await ngu(60); assert.equal(C.cau.length, 0); assert.deepEqual((await goi('dich/tin', { id, r: [tin(id, '又一条')], tu: true })).j.ds, []); assert.equal((await goi(`conv?id=${id}`)).st, 200); assert.equal((await goi('dich/tin', { id, r: [tin(id, '第三条')] })).j.moi, 'zh'); });
test('một tin hỏng không kéo hỏng cả loạt, và app không tự dịch lại tin hỏng liên tục', async () => {
  const id = 'z2:0:908', rs = ['第一条', '坏消息', '第三条'].map(x => tin(id, x)); C.tra = L => (L.length > 1 ? ['thiếu'] : [L[0] === '坏消息' ? '' : `VI(${L[0]})`]); const r = await goi('dich/tin', { id, r: rs }); assert.equal(r.st, 200); assert.deepEqual(r.j.ds.sort((a, b) => a.r - b.r).map(x => x.d || !!x.loi), ['VI(第一条)', true, 'VI(第三条)']); assert.equal(A.dichTin.co(id, 'vi', '坏消息'), undefined);
  const t = tin(id, '坏消息'); await doi(() => A.dichTin.hong.size); const n = C.cau.length; const x = (await goi('dich/tin', { id, r: [t], tu: true })).j.ds; assert.ok(x[0].loi); assert.equal(C.cau.length, n, 'vừa hỏng thì chưa tự hỏi lại'); C.tra = null; assert.equal((await goi('dich/tin', { id, r: [t] })).j.ds[0].d, 'VI(坏消息)', 'người dùng bấm thì thử lại ngay'); assert.equal(A.dichTin.hong.size, 0);
  let lan = 0; C.tra = L => { if (++lan > 1) throw new Error('đứt'); return [...L.slice(0, 2).map(x => `VI(${x})`), '']; }; const m = await goi('dich/tin', { id, r: ['一号', '二号', '三号'].map(x => tin(id, x)) }); assert.equal(m.st, 502, 'cả lượt trả sai dạng, thử lại từng tin cũng đứt'); assert.ok(lan <= 4, 'đứt rồi thì thôi, không thử tiếp từng tin');
  C.loi = new Error('mất mạng'); const v = tin(id, '四号'); assert.equal((await goi('dich/tin', { id, r: [v], tu: true })).st, 502); C.loi = null; C.tra = null; assert.equal((await goi('dich/tin', { id, r: [v], tu: true })).j.ds[0].d, 'VI(四号)', 'mất mạng thoáng qua thì có mạng là tự dịch lại');
});
test('tin rất dài thì cắt ra dịch đủ, không cụt giữa chừng; app không tự dịch tin dài như vậy', async () => {
  const id = 'z2:0:909', L = [...Array(320)].map((_, i) => `第${i}条：请确认这批货的数量和交货时间。`), s = L.join('\n'); assert.ok(s.length > 6000); const r = tin(id, s), k = await goi('dich/tin', { id, r: [r] }); assert.equal(k.st, 200); const d = k.j.ds[0].d; for (const i of [0, 100, 200, 319]) assert.ok(d.includes(`第${i}条`), `mất đoạn ${i}`); assert.ok(C.cau.every(c => c.length < 6000)); assert.equal(A.dichTin.co(id, 'vi', s), d, 'cất lại cả tin'); await goi('dich/tin', { id, r: [r] }); assert.equal(C.cau.filter(c => c.includes('第0条')).length, 1);
  assert.deepEqual((await goi('dich/tin', { id, r: [tin(id, s + '尾')], tu: true })).j.ds, []); assert.equal((await goi('dich/tin', { id, r: [tin(id, '长'.repeat(31000))] })).st, 400);
});
test('tin bị sửa hay thu hồi trong lúc đang dịch thì bản dịch của câu cũ không nằm lại trong kho', async () => { C.tre = 80; const id = 'z2:0:910', r = tin(id, '改之前'), p = goi('dich/tin', { id, r: [r] }); await ngu(30); K.q("UPDATE msg SET text='改之后' WHERE r=?").run(r); await p; assert.equal(A.dichTin.co(id, 'vi', '改之前'), undefined); });
test('nháp đã đổi tiếng thì cất kèm câu gốc, mở lại vẫn lấy lại được', async () => { const dich = { cu: 'Giá 5 triệu', ra: '500万', sang: 'zh', st: [[0, 3, 'b']] }; await goi('nhap', { id: LI, chu: '500万越南盾', dich: { ...dich, la: 1 } }); assert.deepEqual((await goi(`nhap?id=${LI}`)).j.nhap.dich, dich); for (const d of [{ ...dich, sang: 'xx' }, { ...dich, cu: '' }, 'a', null]) { await goi('nhap', { id: LI, chu: 'b', dich: d }); assert.equal((await goi(`nhap?id=${LI}`)).j.nhap.dich, undefined); } await goi('nhap', { id: LI, chu: '' }); });
test('bấm Dịch vào tin mình đã viết bằng tiếng Việt thì ra tiếng của bên kia', async () => { const r = await goi('dich/tin', { id: LI, r: [tin(LI, 'Mai anh qua xem nhé', { self: 1 })] }); assert.equal(r.j.ds[0].sang, 'zh'); assert.equal(r.j.moi, undefined); });
test('tắt tự dịch thì thôi hẳn, bấm Dịch từng tin không tự bật lại', async () => {
  await goi('dich/nho', { id: LI, bat: false }); assert.equal(nho(LI).tat, 1); C.cau = []; const a = tin(LI, '收到了'); await ngu(80); assert.equal(C.cau.length, 0); assert.deepEqual((await goi('dich/tin', { id: LI, r: [a], tu: true })).j.ds, []); const r = await goi('dich/tin', { id: LI, r: [a] }); assert.equal(r.j.ds[0].d, 'VI(收到了)'); assert.equal(r.j.moi, undefined); assert.equal(nho(LI).tat, 1); assert.equal((await goi(`conv?id=${LI}`)).j.tin.find(m => m.r === a).dich, undefined);
  assert.equal((await goi('dich/nho', { id: LI, bat: true })).j.nho.viet, 'zh'); assert.equal((await goi(`conv?id=${LI}`)).j.tin.find(m => m.r === a).dich, 'VI(收到了)'); assert.equal((await goi('dich/nho', { id: LI, ho: 'vi' })).st, 400); assert.deepEqual((await goi('dich/nho', { id: LI, ho: 'ja' })).j.nho.ho, ['ja']); await goi('dich/nho', { id: LI, ho: 'zh' });
});
test('cuộc không cho trợ lý đọc: chưa đồng ý thì không chữ nào đi, đồng ý rồi mới dịch', async () => {
  const a = tin(LA, '保密的内容'); for (const [k, b] of [['dich/tin', { r: [a] }], ['dich/tin', { r: [a], tu: true }], ['dich/soan', { chu: 'Chào', sang: 'zh' }]]) assert.equal((await goi(k, { id: LA, ...b })).st, 403, k); assert.equal((await goi('dich', { ds: ['保密'], conv: LA })).st, 403); await goi('dich/nho', { id: LA, bat: true }); tin(LA, '还是保密'); await ngu(80); assert.equal(C.cau.length, 0);
  await goi('dich/nho', { id: LA, cho: true }); assert.equal((await goi('dich/tin', { id: LA, r: [a] })).j.ds[0].d, 'VI(保密的内容)'); assert.equal(K.conv(LA).ai, 0, 'trợ lý vẫn không được đọc'); K.q("UPDATE acc SET ai=0 WHERE id='z2'").run(); assert.equal((await goi('dich', { ds: ['新的'], conv: LI })).st, 403, 'tắt trợ lý ở cả tài khoản cũng vậy'); K.q("UPDATE acc SET ai=1 WHERE id='z2'").run();
});
test('trò chuyện đang ẩn: chỉ chữ cần dịch được đưa đi, tin tới không tự dịch ngầm', async () => { const a = tin(KIN, '秘密'); await goi('dich/nho', { id: KIN, ho: 'zh' }); C.cau = []; A.dichTin.chon(K.conv(KIN), { ho: 'zh' }); tin(KIN, '另一个秘密'); await ngu(80); assert.equal(C.cau.length, 0); await A.dichTin.tin(K.conv(KIN), [a]); assert.equal(C.cau.length, 1); assert.doesNotMatch(cuoi(), /mở đầu|ngữ cảnh/); });
test('sắp hết hạn mức hoặc hôm nay dịch quá nhiều: ngưng tự dịch, bấm tay vẫn được', async () => {
  const a = tin(LI, '第十一条'); await doi(() => A.dichTin.co(LI, 'vi', '第十一条')); const han = A.dichTin.han; A.dichTin.han = () => ({ den: 5 }); const b = tin(LI, '第十二条'); await ngu(80); assert.equal(A.dichTin.co(LI, 'vi', '第十二条'), undefined); assert.deepEqual((await goi('dich/tin', { id: LI, r: [b], tu: true })).j.nghi, { han: 1, den: 5 }); assert.equal((await goi('dich/tin', { id: LI, r: [b] })).j.ds[0].d, 'VI(第十二条)'); A.dichTin.han = han; assert.ok(a);
  const d = K.get('dich.ngay'); K.set('dich.ngay', { ...d, n: 1e6 }); assert.deepEqual((await goi('dich/tin', { id: LI, r: [tin(LI, '第十三条')], tu: true })).j.nghi, { nhieu: 1 }); K.set('dich.ngay', { d: '2020-01-01', n: 1e6 }); assert.equal(A.dichTin.tam(), null, 'sang ngày mới thì tính lại'); tin(LI, '第十四条'); await doi(() => A.dichTin.co(LI, 'vi', '第十四条'));
});
test('trả thiếu đoạn hay lẫn số giữa các đoạn thì dịch lại riêng; hỏng hẳn thì báo lỗi, không cất bản sai', async () => {
  C.tra = L => (L.length > 1 ? ['chỉ một'] : [`VI(${L[0]})`]); assert.deepEqual((await goi('dich', { ds: ['甲方', '乙方'], conv: LI })).j.ds, ['VI(甲方)', 'VI(乙方)']); C.tra = L => (L.length > 1 ? ['cần 300 cái', 'cần 200 cái'] : [`VI(${L[0]})`]); assert.deepEqual((await goi('dich', { ds: ['需要200个', '需要300个'], conv: LI })).j.ds, ['VI(需要200个)', 'VI(需要300个)']);
  C.tra = () => ['']; const r = await goi('dich', { ds: ['坏的'], conv: LI }); assert.equal(r.st, 502); assert.equal(A.dichTin.co(LI, 'vi', '坏的'), undefined); C.tra = null; C.loi = Object.assign(new Error('limit'), { han: true }); const h = await goi('dich', { ds: ['限额'], conv: LI }); assert.equal(h.st, 502); assert.match(h.j.loi, /hạn mức/); C.loi = null; assert.deepEqual((await goi('dich', { ds: ['限额'], conv: LI })).j.ds, ['VI(限额)'], 'hỏng một lần không kẹt lần sau');
});
test('hai nơi cùng hỏi một tin thì chỉ dịch một lần, người dùng bấm đi trước phần tự dịch', async () => {
  C.tre = 60; const a = tin(NHOM, '同一条消息'), n = C.cau.length; await Promise.all([goi('dich/tin', { id: NHOM, r: [a] }), goi('dich/tin', { id: NHOM, r: [a] })]); assert.equal(C.cau.length, n + 1); const c = K.conv(NHOM), rs = [...Array(24)].map((_, i) => tin(NHOM, `第${i}号自动消息`)); C.cau = [];
  const tu = A.dichTin.tin(c, rs, { tu: true }); await ngu(20); const tay = A.dichTin.soan(c, 'Chào cả nhà', 'zh'); await Promise.all([tu, tay]); assert.match(C.cau[1], /Chào cả nhà/); assert.equal(C.cau.length, 4, '24 tin gom thành 3 lượt');
});
test('tin hẹn giờ tự xoá không để bản dịch lại, xoá cuộc thì bản dịch và tiếng đã nhớ đi theo', async () => {
  const a = tin(AN, '阅后即焚'); K.q('INSERT INTO tan(r,at) VALUES(?,?)').run(a, Date.now() + 1e6); assert.equal((await goi('dich/tin', { id: AN, r: [a] })).j.ds[0].d, 'VI(阅后即焚)'); assert.equal(A.dichTin.co(AN, 'vi', '阅后即焚'), undefined);
  const b = tin(LI, '删掉这条'); await doi(() => A.dichTin.co(LI, 'vi', '删掉这条')); K.xoaHan(b); assert.equal(A.dichTin.co(LI, 'vi', '删掉这条'), undefined, 'xoá hẳn một tin thì bản dịch của nó cũng mất'); tin(LI, '还在的'); await doi(() => A.dichTin.co(LI, 'vi', '还在的'));
  A.dichTin.xoa(LI); assert.equal(nho(LI), null); assert.equal(A.dichTin.co(LI, 'vi', '还在的'), undefined); assert.ok(A.dichTin.co(NHOM, 'vi', '同一条消息'), 'cuộc khác còn nguyên');
});
