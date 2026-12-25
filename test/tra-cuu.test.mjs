// Trợ lý tìm và đọc kho tin: nhận đúng người dù tên na ná, đọc cả đoạn chat chứ không chỉ tin có từ khoá, tự ra lệnh đọc thêm, không mở đầu bằng "không tìm thấy".
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Kho } from '../lib/kho.mjs';
import { TroLy, Claude, CuaChu } from '../lib/ai.mjs';
import { Viec } from '../lib/viec.mjs';
import { TraCuu, giongChu, khopTen, tachLenh } from '../lib/tra-cuu.mjs';
import { ngay } from '../lib/norm.mjs';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-tracuu-')), khos = []; let D = 0; after(() => { for (const k of khos) k.close(); fs.rmSync(dir, { recursive: true }); });
const NGAY = 864e5, PH = 6e4;
const dung = (claude = { co: true }) => {
  const kho = new Kho(path.join(dir, String(++D))); khos.push(kho); for (const [id, ai] of [['z1', 1], ['z2', 0]]) kho.q("INSERT INTO acc(id,kind,name,who,src,ai) VALUES(?,'zalo',?,'Phát','bot',?)").run(id, id === 'z1' ? 'Zalo 1' : 'Zalo 2', ai); let n = 0; const t = Date.now();
  const conv = (zid, name, type = 0, acc = 'z1') => kho.setConv({ acc, zid, type, name }), tin = (c, text, ts, o = {}) => kho.add({ id: `${c}:${++n}`, conv: c, ts, uid: c.split(':')[2], who: o.self ? 'Phát' : 'Khách', kind: 'text', text, ...o });
  const tro = new TroLy({ kho, viec: new Viec({ kho }), claude, log: () => {} }), tc = (chi = '') => new TraCuu({ kho, than: (m, u, d) => tro.loi(m, u, d), tenNguon: a => tro.tenNguon(a), chi }); return { kho, t, conv, tin, tro, tc };
};
/** Hai anh Hùng, một anh Hưng. Chuyện xi măng nói với anh Hùng thứ nhất, câu cần tìm không có chữ nào trùng với câu hỏi. */
const kichBan = x => {
  const { conv, tin, t, kho } = x, hung = conv('1001', 'Đỗ Hùng - Thu mua'), hung2 = conv('1002', 'Hùng Rèm Cửa'), hungKhac = conv('1003', 'Lý Hưng'), nhom = conv('2001', 'Kho Bình An', 1), t0 = t - 30 * NGAY, R = {};
  for (let i = 0; i < 80; i++) tin(hung, `chuyện vặt số ${i} trong tuần`, t0 - 20 * NGAY + i * 3 * 36e5); for (let i = 0; i < 90; i++) tin(hungKhac, `xi măng của bên khác lô ${i}`, t0 + i * PH);
  tin(hung2, 'rèm phòng họp xong rồi nha', t - 2 * NGAY); R.hd = tin(hung, 'gửi anh xem hợp đồng xi măng Cát Vàng', t0, { self: 1 }); R.xin = tin(hung, 'cho anh xin số mấy bạn bán hàng để anh nói chuyện', t0 + 18 * PH); R.dap = tin(hung, 'anh đang nói chuyện với mấy nhà, mai anh báo', t0 + 30 * 60 * PH, {});
  for (let i = 0; i < 60; i++) tin(hung, `việc khác hẳn ${i}`, t0 + 6 * NGAY + i * 36e5); R.moi = tin(hung, 'chỗ đó sao rồi anh', t - 5 * PH, { self: 1 }); R.nhom = tin(nhom, 'xi măng Cát Vàng mai giao 20 tấn', t0 + 2 * NGAY, { uid: '1001', who: 'Đỗ Hùng' }); for (const c of [hung, hung2, hungKhac, nhom]) kho.tinhLai1(c); return { hung, hung2, hungKhac, nhom, t0, R };
};
const KH = { loai: 'tim', tu_khoa: ['xi măng', 'giá xi măng'], cach_noi: ['chốt giá xi măng', 'xi măng cát vàng'], hoi_thoai: ['Hùng', 'Cát Vàng'] }, HOI = 'anh Hùng có kêu để ảnh chốt giá xi măng với cát vàng, tin nhắn đó đâu';

test('tên người: đúng dấu hơn khác dấu, không gõ dấu vẫn nhận, dấu đặt đâu cũng vậy', () => {
  assert.equal(giongChu('Hùng', 'hùng'), 1); assert.equal(giongChu('hoà', 'hòa'), 1); assert.equal(giongChu('hung', 'Hùng'), .85); assert.equal(giongChu('Hùng', 'Hưng'), .25); assert.equal(giongChu('Hùng', 'Tùng'), 0);
  assert.ok(khopTen('anh Hùng', 'Đỗ Hùng - Thu mua') > khopTen('anh Hùng', 'Lý Hưng') + 1); assert.ok(khopTen('Tiến', 'Đặng Tiến') > khopTen('Tiến', 'Đặng Tiền') + 1); assert.ok(khopTen('hung', 'Đỗ Hùng') > 1.5); assert.equal(khopTen('nhóm công ty', 'Công ty A'), 0); assert.ok(khopTen('binhandien', 'Bình An Điện (tủ điện)') > 1.5);
});
test('đúng người theo chuyện đang hỏi, và đọc cả đoạn chat quanh đó dù câu cần tìm không có từ khoá', async () => {
  const x = dung(), k = kichBan(x), tc = x.tc(); await tc.dau(KH, HOI); assert.equal(tc.ung[0].L[0].id, k.hung, 'hỏi chuyện xi măng thì là anh Hùng thu mua'); assert.ok(tc.ung[0].L.findIndex(c => c.id === k.hungKhac) !== 0);
  const o = tc.in(), r = new Set(tc.so.map(m => m.r)); for (const n of ['hd', 'xin', 'dap', 'moi', 'nhom']) assert.ok(r.has(k.R[n]), `phải đọc tới tin ${n}`); assert.match(o.chu, /=== @1 Chat riêng Đỗ Hùng - Thu mua \(Zalo Phát\), \d+ tin/); assert.match(o.chu, /\(… còn \d+ tin ở giữa chưa đưa …\)/); assert.match(o.chu, /CHÍNH CHỦ: chỗ đó sao rồi anh/); assert.match(tc.inTen(), /"Hùng":\n- @1 Chat riêng Đỗ Hùng/);
  const so = [...o.chu.matchAll(/^\[(\d+)\]/gm)].map(m => +m[1]); assert.deepEqual(so, so.map((_, i) => i + 1), 'số thứ tự liền nhau');
});
test('lệnh đọc thêm: đọc theo ngày, tìm theo chữ, dò tên; số nối tiếp và không đưa lại tin đã đọc', async () => {
  const x = dung(), k = kichBan(x), tc = x.tc(); assert.deepEqual(tachLenh('DOC: @1 | 2026-12-01 | 2026-12-03\n- TIM: xi măng | @2\nnói chen vào\nNGUOI: Hưng'), [{ l: 'DOC', a: ['@1', '2026-12-01', '2026-12-03'] }, { l: 'TIM', a: ['xi măng', '@2'] }, { l: 'NGUOI', a: ['Hưng'] }]); await tc.dau(KH, HOI); const n1 = tc.in(4000).n, d = tc.so.length; assert.equal(n1, d);
  const a = await tc.chay({ l: 'DOC', a: ['@1', ngay(k.t0 - 18 * NGAY), ngay(k.t0 - 16 * NGAY)] }), o = tc.in(); assert.match(a.tt, /Em đọc thêm Đỗ Hùng - Thu mua ngày/); assert.ok(o.n > 5); assert.equal(+/^\[(\d+)\]/m.exec(o.chu)[1], d + 1); assert.equal(new Set(tc.so.map(m => m.r)).size, tc.so.length, 'không tin nào đưa hai lần');
  const b = await tc.chay({ l: 'TIM', a: ['rèm phòng họp'] }); assert.equal(b.ke, ''); assert.match(tc.in().chu, /rèm phòng họp xong rồi nha/); assert.match((await tc.chay({ l: 'TIM', a: ['chữ không ai nhắn zzz'] })).ke, /không có tin nào thêm/); assert.match((await tc.chay({ l: 'NGUOI', a: ['Hưng'] })).ke, /Lý Hưng/); assert.match((await tc.chay({ l: 'DOC', a: ['@99'] })).ke, /không thấy cuộc trò chuyện/); assert.match((await tc.chay({ l: 'TEP', a: ['9999'] })).ke, /không có tin mang số đó/);
});
test('dài quá thì giữ tin đáng đọc nhất, một nơi không chiếm hết chỗ', async () => {
  const x = dung(), k = kichBan(x), tc = x.tc(); await tc.dau(KH, HOI); const o = tc.in(3500); assert.ok(o.chu.length < 5200, `${o.chu.length} chữ`); assert.ok(tc.so.some(m => m.r === k.R.hd)); assert.ok(o.noi > 1);
});
test('cuộc ẩn, cuộc không cho đọc, nick không cho đọc thì không bao giờ tới tay trợ lý', async () => {
  const x = dung(), k = kichBan(x), kin = x.conv('1005', 'Hùng Kín'), nick2 = x.conv('1006', 'Hùng Nick Hai', 0, 'z2'); x.tin(kin, 'giá xi măng Cát Vàng bí mật một', x.t - PH); x.tin(nick2, 'giá xi măng Cát Vàng bí mật hai', x.t - PH); for (const c of [kin, nick2]) x.kho.tinhLai1(c); x.kho.q('UPDATE conv SET kin=1 WHERE id=?').run(kin); x.kho.q('UPDATE conv SET ai=0 WHERE id=?').run(k.nhom);
  const tc = x.tc(); await tc.dau(KH, HOI); let s = tc.in().chu + tc.inTen(); for (const l of [{ l: 'TIM', a: ['bí mật'] }, { l: 'NGUOI', a: ['Hùng'] }, { l: 'DOC', a: ['Hùng Kín'] }, { l: 'DOC', a: ['Hùng Nick Hai'] }, { l: 'DOC', a: ['Kho Bình An'] }]) s += (await tc.chay(l)).ke; await tc.rong(); s += tc.in().chu; assert.doesNotMatch(s, /bí mật (một|hai)|Hùng Kín"?,|Nick Hai \(|giao 20 tấn/);
});
test('hỏi trong một cuộc thì chỉ đọc cuộc đó, kể cả khi ra lệnh đọc nơi khác', async () => {
  const x = dung(), k = kichBan(x), tc = x.tc(k.hung); await tc.dau(KH, HOI); tc.in(); for (const l of [{ l: 'TIM', a: ['rèm phòng họp'] }, { l: 'DOC', a: ['Lý Hưng'] }, { l: 'TIM', a: ['xi măng', 'Lý Hưng'] }]) await tc.chay(l); await tc.rong(); tc.in(); assert.ok(tc.so.length > 20); assert.deepEqual([...new Set(tc.so.map(m => m.conv))], [k.hung]);
});
test('câu lệnh theo mã người luôn đi được bằng chỉ mục', () => { const s = fs.readFileSync(new URL('../lib/tra-cuu.mjs', import.meta.url), 'utf8'); for (const m of s.matchAll(/uid=\?.{0,30}/g)) assert.match(m[0], /uid<>''/); });

/** Claude giả nói theo kịch bản, có phiên nhiều lượt */
const giaPhien = (noi, o = {}) => { const c = { co: true, hoi_: [], dong_: 0, async hoi({ prompt }) { return { text: JSON.stringify(KH) }; } }; if (!o.khongPhien) c.phien = () => ({ hoi: async (p, { moiChu }) => { c.hoi_.push(p); const s = noi(p, c.hoi_.length); for (const x of s.match(/[^]{1,7}/g)) moiChu(x); return { text: s }; }, dong: () => { c.dong_++; } }); else { const h = c.hoi; c.hoi = async a => { if (/lập kế hoạch tìm/.test(a.system)) return h(a); c.hoi_.push(a.prompt); const s = noi(a.prompt, c.hoi_.length); a.moiChu?.(s); return { text: s }; }; } return c; };
const chay = async (x, q = HOI, o = {}) => { const E = []; const r = await x.tro.tra(q, { ra: (t, d) => E.push([t, d]), ...o }); let man = ''; for (const [t, d] of E) { if (t === 'chu') man += d; if (t === 'xoa') man = ''; } return { r, E, man }; };
test('trợ lý tự đọc thêm mấy lượt rồi mới trả lời; màn hình không hiện lệnh; nguồn đúng số', async () => {
  let so; const c = giaPhien((p, n) => { if (n === 1) return 'Để em xem thêm.\nDOC: @1 | 2020-01-01 | 2020-01-02\nTIM: rèm phòng họp'; so = /\[(\d+)\][^\n]*rèm phòng họp xong/.exec(p)[1]; return `Rèm phòng họp xong rồi [${so}].`; }), x = dung(c); kichBan(x);
  const { r, E, man } = await chay(x); assert.equal(c.hoi_.length, 2); assert.match(c.hoi_[0], /TIN TÌM ĐƯỢC \(\d+\)/); assert.match(c.hoi_[0], /TIM: /); assert.match(c.hoi_[1], /KẾT QUẢ ĐỌC THÊM/); assert.equal(man, r.text); assert.equal(r.text, `Rèm phòng họp xong rồi [${so}].`); assert.equal(r.src.length, 1); assert.equal(r.src[0].ten, 'Hùng Rèm Cửa'); assert.ok(E.some(e => e[0] === 'tt' && /Em tìm thêm "rèm phòng họp"/.test(e[1]))); assert.equal(c.dong_, 1);
});
test('định mở đầu bằng "không tìm thấy" thì đọc rộng ra và viết lại, người hỏi không thấy bản đầu', async () => {
  const c = giaPhien((p, n) => n === 1 ? 'Em không tìm thấy tin nào anh Hùng nhắn như vậy.' : 'Tin gần nhất là "mai anh báo" của anh Hùng.'), x = dung(c); kichBan(x); const { r, man } = await chay(x); assert.equal(c.hoi_.length, 2); assert.match(c.hoi_[1], /Viết lại từ đầu/); assert.equal(r.text, 'Tin gần nhất là "mai anh báo" của anh Hùng.'); assert.equal(man, r.text); assert.equal(x.kho.q("SELECT count(*) n FROM chat WHERE role='a' AND text LIKE '%không tìm thấy%'").get().n, 0);
  for (const s of ['Em không tìm thấy tin này.', 'Em chưa thấy tin nào khớp', 'Dạ không có tin nào như vậy']) assert.ok(CuaChu.chiu(s), s); for (const s of ['Chưa, 2 bill vẫn đang chờ lệnh chi [3].', 'Anh Hùng nhắn "không có hàng" lúc 9:00.', 'Giao sáng thứ Ba 29/12.']) assert.ok(!CuaChu.chiu(s), s);
});
test('viết lại rồi vẫn không có thì vẫn trả lời, không hỏi mãi; ra lệnh mãi thì có điểm dừng', async () => {
  let c = giaPhien(() => 'Em không tìm thấy tin nào về chuyện này.'), x = dung(c); kichBan(x); let k = await chay(x); assert.equal(c.hoi_.length, 2); assert.equal(k.man, 'Em không tìm thấy tin nào về chuyện này.'); assert.equal(k.r.text, k.man);
  c = giaPhien((p, n) => `TIM: chữ ${n}`); x = dung(c); kichBan(x); k = await chay(x); assert.ok(c.hoi_.length <= 8, `${c.hoi_.length} lượt`); assert.equal(k.r.text, 'Em chưa trả lời được câu này, hỏi lại giúp em.'); assert.equal(k.man, k.r.text); assert.doesNotMatch(k.E.filter(e => e[0] === 'chu').map(e => e[1]).join(''), /TIM/);
});
test('bản Claude không mở được phiên nhiều lượt thì vẫn hỏi từng lượt, có đưa lại các lượt trước', async () => {
  const c = giaPhien((p, n) => n === 1 ? 'TIM: rèm phòng họp' : 'Rèm xong rồi.', { khongPhien: 1 }), x = dung(c); kichBan(x); const { r } = await chay(x); assert.equal(r.text, 'Rèm xong rồi.'); assert.equal(c.hoi_.length, 2); assert.match(c.hoi_[1], /TIN TÌM ĐƯỢC/); assert.match(c.hoi_[1], /KẾT QUẢ ĐỌC THÊM/);
});
test('hạn mức Claude: lấy khung đầy nhất, đọc được cả hai kiểu số', () => {
  const den = Math.floor(Date.now() / 1000) + 3600; for (const h of [1, 100]) { const r = Claude.hanMuc({ status: 'allowed', unifiedWindows: { five_hour: { utilization: .2 * h, resetsAt: den }, seven_day: { utilization: .93 * h, resetsAt: den + 9 } } }); assert.equal(r.tuan, true); assert.ok(Math.abs(r.dung - .93) < 1e-9, `${r.dung}`); }
});
