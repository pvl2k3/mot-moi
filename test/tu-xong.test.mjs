// App tự nhận ra việc đã xong từ tin mới: đọc tin gì, hỏi trợ lý ra sao, kết luận nào thì đóng, đóng rồi mở lại được.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Kho } from '../lib/kho.mjs';
import { Viec } from '../lib/viec.mjs';
import { TuXong, gioTrong, nhatK, tenRieng } from '../lib/tu-xong.mjs';
import { ngay } from '../lib/norm.mjs';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-xong-')), khos = []; let D = 0; after(() => { for (const k of khos) k.close(); fs.rmSync(dir, { recursive: true }); });
/** Một kho nhỏ: Zalo 1 có Diệu Mai (kế toán), chị Trà bên Sao Xanh, nhóm Mộc Trà; trợ lý giả trả lời theo hàm */
const dung = () => {
  const kho = new Kho(path.join(dir, String(++D))); khos.push(kho); kho.q("INSERT INTO acc(id,kind,name,who,src,ai) VALUES('z1','zalo','Zalo 1','Phát','bot',1),('t1','tele','Telegram','Phát','tg',1)").run(); const viec = new Viec({ kho }), hoi = [], S = { t: Date.now(), quet: () => [], soat: () => [] }; let n = 0;
  const conv = (zid, name, type = 0, acc = 'z1') => kho.setConv({ acc, zid, type, name }), tin = (c, text, phut, o = {}) => kho.add({ id: `${c}:${++n}`, conv: c, ts: S.t - phut * 6e4, uid: '9', who: o.self ? 'Phát' : 'Tài', kind: 'text', text, ...o });
  const claude = { co: true, async hoi(x) { hoi.push(x); if (S.loi) throw S.loi; const nho = x.system.includes('dò xem'), k = (nho ? S.quet : S.soat)(x.prompt); return { text: typeof k === 'string' ? k : JSON.stringify({ k }), usage: {} }; } }, X = new TuXong({ kho, viec, claude, tro: { goi: 'anh', nhanh: 'nho', ky: 'to' }, log: () => {}, nay: () => S.t });
  const so = (p, chu) => Number(new RegExp(`\\[(\\d+)\\][^\\n]*${chu}`).exec(p)?.[1]); return { kho, viec, hoi, S, conv, tin, X, so };
};
const botV = (kho, id, title, o = {}) => kho.q('INSERT INTO viec(id,title,st,due,conv,convname,created,updated,dong,ly,dongboi) VALUES(?,?,?,?,?,?,?,?,?,?,?)').run(`bot:${id}`, title, o.st || 'mo', o.due || null, o.conv || null, o.convname || null, o.created || Date.now() - 864e5, Date.now(), o.dong || 0, o.ly || '', o.dong ? 'ai' : '');

test('tên riêng trong tên việc', () => {
  assert.deepEqual(tenRieng('Chốt Sao Xanh và hoá đơn nháp Mộc Trà'), ['Sao Xanh', 'Mộc Trà']); assert.deepEqual(tenRieng('Thanh toán NCC Ánh Trăng 230.990.400'), ['Ánh Trăng', '230.990.400']); assert.deepEqual(tenRieng('Kiểm tra đơn cáp'), []); assert.ok(tenRieng('Gửi BBGH đơn KHU7.12 cho ABC Engineering').some(x => x.includes('KHU7.12')));
});
test('việc gộp hai chuyện: hai tin ở hai cuộc khác nhau, cả hai xong thì tự bỏ, có tin làm căn cứ', async () => {
  const { kho, viec, hoi, S, conv, tin, X, so } = dung(), anh = conv('1', 'Diệu Mai'), tl = conv('2', 'Mộc Trà, vật tư', 1), giang = conv('3', 'Nguyễn Thu Trà'), r = tin(anh, 'e chuyển Sao Xanh rồi nha', 2000); tin(tl, 'bên em gửi hoá đơn nháp', 1900);
  const v = viec.them({ title: 'Chốt Sao Xanh và hoá đơn nháp Mộc Trà', src: [{ r, conv: anh, ts: S.t - 2000 * 6e4 }, { r: r + 1, conv: tl, ts: S.t - 1900 * 6e4 }] }); kho.set('nhac', { ts: 1, tom: '', quyet: [{ id: v.id, viec: v.title, src: [] }], biet: [] }); kho.q('UPDATE viec SET created=? WHERE id=?').run(S.t - 1800 * 6e4, v.id);
  tin(tl, 'hoá đơn nháp oke chưa anh', 40); const ok = tin(tl, 'oke rồi em', 39, { self: 1 }); const nhan = tin(giang, 'dạ bên e Sao Xanh nhận đc tt rồi nhé a', 10); tin(giang, 'mới nhắn', 0);
  S.quet = p => { assert.match(p, /TL1 \| Chốt Sao Xanh/); assert.ok(!p.includes('mới nhắn'), 'tin vừa tới thì đợi họ nhắn hết'); return [['TL1', [so(p, 'nhận đc tt')]]]; };
  S.soat = p => { assert.ok(p.includes('oke rồi em') && p.includes('nhận đc tt rồi'), 'hồ sơ có tin ở cả hai nơi'); return [{ v: 1, phan: [{ y: 'Sao Xanh', xong: 1, chac: 95, so: [so(p, 'nhận đc tt')], ly: 'Chị Trà báo đã nhận tiền' }, { y: 'Hoá đơn nháp Mộc Trà', xong: 1, chac: 92, so: [so(p, 'oke rồi em')], ly: 'CHỦ trả lời oke' }] }]; };
  assert.equal(await X.quet(0), 1); const k = viec.mot(v.id); assert.deepEqual([k.st, k.dongboi, k.ly], ['xong', 'may', 'Chị Trà báo đã nhận tiền; anh trả lời oke']); assert.deepEqual(k.bc.map(b => b.r).sort(), [ok, nhan].sort()); assert.ok(viec.xongNay().some(x => x.id === v.id)); assert.deepEqual(hoi.map(h => h.model), ['nho', 'to']);
  const n = hoi.length; await X.quet(0); assert.equal(hoi.length, n, 'không có tin mới thì không hỏi'); assert.ok(kho.get('xong.lan'));
  // bấm Mở lại: việc trở về, tin cũ không còn làm căn cứ được, tin mới thì được
  viec.dat(v.id, 'mo'); assert.deepEqual([viec.mot(v.id).st, viec.mot(v.id).ly], ['mo', '']); S.t = Date.now() + 5 * 6e4; const cu = S.soat; S.quet = () => [['TL1', [1]]]; tin(giang, 'gì đó', 3); S.soat = p => { assert.match(p, /CHỦ đã mở lại việc này/); return cu(p); }; await X.quet(0); assert.equal(viec.mot(v.id).st, 'mo');
  S.t += 60 * 6e4; tin(giang, 'xong hẳn rồi anh', 5); S.soat = p => [{ v: 1, phan: [{ y: 'cả hai', xong: 1, chac: 95, so: [so(p, 'xong hẳn rồi')], ly: 'Chị Trà báo xong hẳn' }] }]; await X.quet(0); assert.equal(viec.mot(v.id).st, 'xong');
});
test('xong một phần thì tách ra; chưa chắc thì chỉ hỏi lại; không dẫn được tin thì thôi', async () => {
  const { kho, viec, S, conv, tin, X, so } = dung(), c = conv('1', 'Quang Bách'), r = tin(c, 'bơm với bill nha anh', 300), v = viec.them({ title: 'Chốt bơm và gửi bill', src: [{ r, conv: c, ts: S.t - 300 * 6e4 }] }); kho.set('nhac', { ts: 1, tom: '', quyet: [{ id: v.id, viec: v.title }], biet: [] }); tin(c, 'bill em nhận rồi', 20); S.quet = () => [['TL1', [2]]];
  S.soat = p => [{ v: 1, con: 'Chốt bơm với Quang Bách', phan: [{ y: 'Gửi bill cho Quang Bách', xong: 1, chac: 95, so: [so(p, 'bill em nhận')], ly: 'Quang Bách báo đã nhận bill' }, { y: 'Chốt bơm', xong: 0, chac: 90, so: [] }] }]; await X.quet(0);
  assert.deepEqual([viec.mot(v.id).st, viec.mot(v.id).title, viec.nhac().quyet[0].viec], ['mo', 'Chốt bơm với Quang Bách', 'Chốt bơm với Quang Bách']); const con = viec.dong()[0]; assert.deepEqual([con.title, con.dongboi, con.bc.length], ['Gửi bill cho Quang Bách', 'may', 1]);
  botV(kho, 7, 'Gửi bản vẽ cho Quang Bách', { conv: c }); botV(kho, 8, 'Gọi Quang Bách', { conv: c }); S.t += 20 * 6e4; tin(c, 'hình như đủ rồi', 5); S.quet = () => [['7', [1]], ['#8', [1]], ['999', [1]], ['7', ['x']]];
  S.soat = p => { const i = p.indexOf('VIỆC 1 (#7)') >= 0 ? [1, 2] : [2, 1]; return [{ v: i[0], phan: [{ y: 'a', xong: 1, chac: 70, so: [so(p, 'hình như đủ')], ly: 'Bên kia nói hình như đủ' }] }, { v: i[1], phan: [{ y: 'b', xong: 1, chac: 99, so: [9999, 'V9'], ly: 'bịa' }] }]; }; await X.quet(0);
  assert.equal(viec.mot('bot:7').st, 'mo'); assert.equal(viec.mot('bot:7').ngo.ly, 'Bên kia nói hình như đủ'); assert.equal(viec.mot('bot:7').ngo.bc.length, 1); assert.deepEqual([viec.mot('bot:8').st, viec.mot('bot:8').ngo], ['mo', undefined], 'không có tin làm căn cứ'); viec.chua('bot:7'); assert.equal(viec.mot('bot:7').ngo, undefined);
});
test('việc của bot: dấu app tự bỏ còn nguyên khi bot nạp lại, mở lại được; họp qua ngày, trùng việc, việc đã đóng ở Sheet', async () => {
  const { kho, viec, S, conv, tin, X } = dung(), c = conv('1', 'Nam Sao'), qua = ngay(S.t - 4 * 864e5); botV(kho, 1, 'Họp chào hàng Nam Sao', { conv: c, due: qua }); botV(kho, 2, 'Trả giá đơn cáp Nam Sao', { conv: c }); botV(kho, 3, 'Thanh toán Sao Xanh', { st: 'xong', dong: S.t - 36e5, ly: 'NCC báo nhận tiền' }); tin(c, 'chào anh', 9000);
  const a = viec.them({ title: 'Trả giá Nam Sao đơn cáp', src: [] }), b = viec.them({ title: 'Theo dõi thanh toán Sao Xanh', src: [] }); kho.set('nhac', { ts: 1, tom: '', quyet: [{ id: a.id, viec: a.title }, { id: b.id, viec: b.title }], biet: [] });
  S.soat = p => { const i = t => Number(new RegExp(`### VIỆC (\\d+) \\([^)]*\\): ${t}`).exec(p)[1]); assert.match(p, /V\d việc đã đóng [^\n]*Thanh toán Sao Xanh\. Lý do đóng: NCC báo nhận tiền/); assert.match(p, /M\d việc khác đang mở: Trả giá đơn cáp Nam Sao/); const m = /(M\d) việc khác đang mở: Trả giá đơn cáp/.exec(p)[1], v = /(V\d) việc đã đóng [^\n]*Thanh toán Sao Xanh/.exec(p)[1];
    return [{ v: i('Họp'), phan: [{ y: 'họp', xong: 1, chac: 95, qua: 1, so: [], ly: 'Cuộc họp đã qua' }] }, { v: i('Trả giá Nam'), phan: [{ y: 'giá', xong: 0, chac: 90, so: [], trung: m }] }, { v: i('Theo dõi'), phan: [{ y: 'tt', xong: 1, chac: 96, so: [v], ly: 'NCC đã báo nhận tiền' }] }]; };
  await X.soat(); assert.deepEqual(['bot:1', 'bot:2', a.id, b.id].map(i => viec.mot(i).st), ['xong', 'mo', 'bo', 'xong']); assert.match(viec.mot(a.id).ly, /Trùng với việc #2/); assert.match(viec.mot(b.id).ly, /Đã đóng ở việc #3/); assert.equal(viec.nhac().quyet[0].id, 'bot:2', 'bản nhắc chuyển sang việc còn giữ');
  assert.deepEqual({ ...kho.q('SELECT st,boi,ly FROM viecd WHERE id=?').get('bot:1') }, { st: 'xong', boi: 'may', ly: 'Cuộc họp đã qua' }); viec.dat('bot:1', 'mo'); assert.equal(kho.q('SELECT count(*) n FROM viecd').get().n, 0); assert.equal(viec.mot('bot:1').st, 'mo');
});
test('chỉ đọc nơi đáng đọc: bỏ nhóm rao vặt Telegram, cuộc đang ẩn, nguồn đã tắt', async () => {
  const { kho, viec, S, conv, tin, X } = dung(), a = conv('1', 'Tài'), rao = conv('9', 'Săn deal', 1, 't1'), an = conv('4', 'Kín'), nhomLa = conv('5', 'Nhóm lạ', 1), nhom = conv('6', 'Nhóm làm việc', 1); viec.them({ title: 'Việc gì đó', src: [] }); kho.q('UPDATE conv SET kin=1 WHERE id=?').run(an); let P = ''; S.quet = p => { P = p; return []; };
  tin(a, 'tin riêng', 30); tin(rao, 'giảm giá sốc', 30); tin(an, 'chuyện kín', 30); tin(nhomLa, 'nhóm không nói', 30); tin(nhom, 'mình nói', 4000, { self: 1 }); tin(nhom, 'tin nhóm', 30); await X.quet(0); assert.ok(P.includes('tin riêng') && P.includes('tin nhóm')); for (const t of ['giảm giá', 'chuyện kín', 'nhóm không nói']) assert.ok(!P.includes(t), t);
});
test('hết hạn mức thì nghỉ, không mất tin; tắt công tắc thì thôi', async () => {
  const { kho, viec, hoi, S, conv, tin, X } = dung(), a = conv('1', 'Tài'); viec.them({ title: 'Việc gì đó', src: [] }); tin(a, 'tin đầu', 30); S.loi = Object.assign(new Error('chạm hạn mức'), { han: true }); assert.equal(await X.quet(0), 0); assert.equal(kho.get('xong.r'), null); S.loi = null; S.t += 10 * 6e4; await X.quet(0); assert.equal(hoi.length, 1, 'đang nghỉ'); S.t += 25 * 6e4; await X.quet(0); assert.equal(hoi.length, 2); assert.match(hoi[1].prompt, /tin đầu/);
  kho.set('xong.ai', false); S.t += 60 * 6e4; tin(a, 'tin nữa', 5); await X.quet(0); await X.soat(); assert.equal(hoi.length, 2); kho.set('xong.ai', true); S.quet = () => 'không phải json'; await X.quet(0); assert.equal(hoi.length, 3); S.quet = () => []; S.t += 6 * 6e4; await X.quet(0); assert.match(hoi[3].prompt, /tin nữa/, 'sai dạng thì lần sau đọc lại');
});
test('soát lại: hồ sơ không đổi thì khỏi hỏi lần nữa', async () => {
  const { viec, hoi, S, conv, tin, X } = dung(), a = conv('1', 'Tài'), r = tin(a, 'nhờ anh gửi bản vẽ', 300); viec.them({ title: 'Gửi bản vẽ cho Tài', src: [{ r, conv: a, ts: S.t - 300 * 6e4 }] }); S.soat = () => [{ v: 1, phan: [{ y: 'gửi', xong: 0, chac: 90, so: [] }] }]; await X.soat(); await X.soat(); assert.equal(hoi.length, 1); tin(a, 'em nhận bản vẽ rồi', 1); await X.soat(); assert.equal(hoi.length, 2);
});
test('trợ lý trả JSON thừa ngoặc giữa chừng thì vẫn nhặt được từng việc', () => {
  const p = '"phan":[{"y":"a ] } b","xong":1,"chac":90,"so":[1],"ly":"nói \\"oke\\""}],"con":""'; assert.deepEqual(nhatK(`{"k":[{"v":1,${p}}]\n,"v_note":""},{"v":2,${p}}]}`).map(x => [x.v, x.phan[0].y]), [[1, 'a ] } b'], [2, 'a ] } b']]); assert.equal(nhatK(`{"k":[{"v":3,${p}}]}`)[0].v, 3); assert.equal(nhatK('không có gì'), null); assert.equal(nhatK('{"k":[{"v":1,"phan":['), null);
});
test('lý do trợ lý ghi ký hiệu nội bộ M1, V1 thì đổi thành số việc thật', async () => {
  const { kho, viec, S, conv, tin, X, so } = dung(), a = conv('1', 'Hùng'), r = tin(a, 'gửi bill Quang Bách', 300); botV(kho, 77, 'Theo dõi thanh toán bơm chìm Quang Bách', { conv: a }); const v = viec.them({ title: 'Trình bill bơm chìm Quang Bách', src: [{ r, conv: a, ts: S.t - 300 * 6e4 }] }); kho.q('UPDATE viec SET created=? WHERE id=?').run(S.t - 290 * 6e4, v.id); const x = tin(a, 'e gửi bill Quang Bách rồi nha', 50, { self: 1 }); assert.ok(x);
  S.soat = p => { const k = [...p.matchAll(/### VIỆC (\d+) \((\S+)\)/g)]; return k.map(([, i, id]) => ({ v: Number(i), phan: [id.startsWith('TL') ? { y: 'Trình bill', xong: 1, chac: 95, so: [so(p, 'e gửi bill')], ly: 'CHỦ gửi bill rồi, phần tiền nằm ở M1, bu lông M20' } : { y: 'x', xong: 0, chac: 90, so: [] }] })); };
  await X.soat(); const c = kho.q('SELECT st,ly FROM viec WHERE id=?').get(v.id); assert.equal(c.st, 'xong'); assert.equal(c.ly, 'anh gửi bill rồi, phần tiền nằm ở việc #77, bu lông M20');
});
test('phần mình xong rồi: bước trong bản nhắc tự đóng, việc chuyển sang chờ người khác, họ hỏi lại thì quay về', async () => {
  const { kho, viec, S, conv, tin, X, so } = dung(), kt = conv('1', 'Nhóm kế toán', 1), r0 = tin(kt, 'gửi bill đội Cát Vàng đợt 2 nha anh', 3000), T = '2026-01-01'; botV(kho, 5, 'Thanh toán đội Cát Vàng đợt 2', { conv: kt, due: T, created: S.t - 2900 * 6e4 }); botV(kho, 6, 'Thanh toán đội Rồng Con', { conv: kt, due: T, created: S.t - 2900 * 6e4 }); kho.q("UPDATE viec SET nhom='tien',r=? WHERE id='bot:5'").run(r0);
  const buoc = [{ id: 'bot:5', viec: 'Ký bill Cát Vàng rồi chuyển kế toán', nen: 'gửi nhóm', src: [{ r: r0, conv: kt }] }, { id: 'bot:6', viec: 'Trình ký bill Rồng Con', src: [] }]; kho.set('nhac', { ts: 1, tom: '', quyet: buoc, biet: [] }); assert.equal(viec.dem().tre, 2);
  const g = tin(kt, 'em gửi bill Cát Vàng ạ', 60, { self: 1 }); tin(kt, 'Rồng Con ký rồi, còn thiếu biên bản nha anh', 50); S.quet = p => [['5', [so(p, 'em gửi bill')]], ['6', [so(p, 'thiếu biên bản')]]];
  S.soat = p => { assert.match(p, /BƯỚC CHỦ phải làm theo bản nhắc: Ký bill Cát Vàng/); assert.match(p, /\[\d+\] (CN|T[2-7]) \d\d\/\d\d \d\d:\d\d /, 'có thứ trong tuần để tính "thứ 3 tuần sau"'); const i = m => Number(new RegExp(`### VIỆC (\\d+) \\(#${m}\\)`).exec(p)[1]);
    return [{ v: i(5), phan: [{ y: 'thanh toán', xong: 0, chac: 90, so: [] }], buoc: { xong: 1, chac: 95, so: [so(p, 'em gửi bill')], ly: 'CHỦ đã gửi bill vào nhóm kế toán' }, luot: { ai: 'Kế toán', gi: 'chuyển tiền', chac: 90, so: [so(p, 'em gửi bill')], ly: 'CHỦ đã gửi bill' }, ngay: null }, { v: i(6), phan: [{ y: 'thanh toán', xong: 0, chac: 90, so: [] }], buoc: { xong: 1, chac: 90, so: [so(p, 'thiếu biên bản')], ly: 'Đã ký' }, luot: { ai: 'CHỦ', gi: 'Bổ sung biên bản Rồng Con', chac: 90, so: [so(p, 'thiếu biên bản')], ly: 'Kế toán báo thiếu' } }]; };
  await X.quet(0); let a = viec.mot('bot:5'); assert.equal(a.st, 'mo'); assert.deepEqual([a.cho.ai, a.cho.gi, a.cho.ly, a.cho.bc[0].r], ['Kế toán', 'chuyển tiền', 'anh đã gửi bill', g]); assert.equal(a.ngo, undefined);
  const k = viec.nhac(); assert.deepEqual(k.quyet.map(q => [q.id, q.viec]), [['bot:6', 'Bổ sung biên bản Rồng Con']], 'bước mới thay bước cũ'); assert.deepEqual(k.buoc.map(b => b.id).sort(), ['bot:5', 'bot:6']); assert.deepEqual([viec.dem().tre, viec.dem().cho, viec.dem().mo], [1, 1, 2], 'đang chờ người khác thì không tính là trễ của mình');
  // kế toán hối lại: việc quay về phần phải làm
  S.t += 40 * 6e4; tin(kt, 'bill Cát Vàng sai số tiền, anh sửa lại giúp em', 5); S.quet = p => [['5', [so(p, 'sai số tiền')]]]; S.soat = p => [{ v: 1, phan: [{ y: 'tt', xong: 0, chac: 90, so: [] }], buoc: null, luot: { ai: 'CHỦ', gi: 'Sửa bill', chac: 95, so: [so(p, 'sai số tiền')], ly: 'bị trả về' } }]; await X.quet(0); a = viec.mot('bot:5'); assert.equal(a.cho, undefined); assert.equal(viec.dem().tre, 2);
  // bấm "tới lượt mình": bước vừa đóng trở lại bản nhắc, tin cũ không còn làm căn cứ
  viec.chua('bot:5'); assert.deepEqual(viec.nhac().quyet.map(q => q.viec), ['Ký bill Cát Vàng rồi chuyển kế toán', 'Bổ sung biên bản Rồng Con']); assert.equal(viec.nhac().buoc.length, 1);
});
test('chờ người khác phải có tin làm căn cứ; hạn đổi theo tin mới nhất nhưng không đè hạn người dùng tự dời', async () => {
  const { kho, viec, S, conv, tin, X, so } = dung(), c = conv('1', 'Đông Phong Điện', 1), d1 = ngay(S.t + 3 * 864e5), d2 = ngay(S.t + 5 * 864e5), d3 = ngay(S.t + 9 * 864e5); tin(c, 'bên em giao hàng chiều kia', 500); botV(kho, 1, 'Nhận tủ điện Đông Phong', { conv: c, due: d1, created: S.t - 490 * 6e4 }); const m = tin(c, 'chốt giao ngày mới nha anh', 60);
  S.soat = p => [{ v: 1, phan: [{ y: 'nhận', xong: 0, chac: 90, so: [] }], luot: { ai: 'Đông Phong', gi: 'giao hàng', chac: 95, so: [], ly: 'không dẫn tin' }, ngay: { moi: d2, chac: 95, so: [so(p, 'chốt giao')], ly: 'Tài chốt ngày mới' } }]; await X.soat(); let v = viec.mot('bot:1'); assert.equal(v.cho, undefined, 'không dẫn được tin thì thôi'); assert.deepEqual([v.due, v.ngay.cu, v.ngay.moi, v.ngay.bc[0].r], [d2, d1, d2, m]);
  // lần sau không nhắc gì tới ngày thì ghi chú hạn vẫn còn; ngày không có thật, ngày đã qua thì bỏ
  S.t += 30 * 6e4; tin(c, 'dạ', 1); S.soat = p => [{ v: 1, phan: [{ y: 'nhận', xong: 0, chac: 90, so: [] }], luot: null, ngay: { moi: '2020-02-31', chac: 99, so: [so(p, 'dạ')], ly: 'x' } }]; await X.soat(); assert.deepEqual([viec.mot('bot:1').due, viec.mot('bot:1').ngay?.moi], [d2, d2]);
  viec.han([{ id: 'bot:1', due: d3 }]); assert.equal(viec.mot('bot:1').ngay, undefined, 'người dùng dời thì bỏ ghi chú của app'); S.t = Date.now() + 60 * 6e4; tin(c, 'dạ vâng', 61); S.soat = p => [{ v: 1, phan: [{ y: 'nhận', xong: 0, chac: 90, so: [] }], ngay: { moi: d2, chac: 99, so: [so(p, 'chốt giao')], ly: 'tin cũ hơn lúc dời' } }]; await X.soat(); assert.equal(viec.mot('bot:1').due, d3);
});
test('giờ ghi trong tên việc: lấy đúng tin lúc đó làm căn cứ, không có tin thì vẫn biết đang chờ ai', async () => {
  const N = Date.parse('2026-01-05T10:00:00+07:00'), g = (s, n = N) => gioTrong(s, n).map(t => new Date(t + 7 * 36e5).toISOString().slice(0, 16)); assert.deepEqual(g('31/12 07:52 gửi bill, 4/1 9h05 hỏi lại, hạn 25/12, 1/2 bộ'), ['2026-01-04T09:05', '2025-12-31T07:52']); assert.deepEqual(g('40/13 99:99'), []);
  const { kho, viec, S, conv, tin, X, so } = dung(), kt = conv('5', 'Kế toán', 1), vy = conv('6', 'Vy'), luc = Math.floor((S.t - 3 * 864e5) / 6e4) * 6e4, d = new Date(luc + 7 * 36e5).toISOString(), chu = `${d.slice(8, 10)}/${d.slice(5, 7)} ${d.slice(11, 16)}`; for (let i = 0; i < 20; i++) tin(vy, `chuyện khác ${i}`, 100 - i); const m = kho.add({ id: 'x1', conv: kt, ts: luc + 2e4, uid: '1', who: 'Phát', self: 1, kind: 'file', text: 'bill.pdf', x: { name: 'bill.pdf' } });
  botV(kho, 1, `Theo dõi thanh toán Rồng Con, ${chu} gửi bill kế toán`, { conv: vy }); botV(kho, 2, 'Theo dõi thanh toán Cát Vàng, 01/11 08:00 gửi bill kế toán', { conv: vy }); botV(kho, 3, 'Theo dõi thanh toán Bình An', { conv: vy });
  S.soat = p => { const i = m => Number(new RegExp(`### VIỆC (\\d+) \\(#${m}\\)`).exec(p)[1]); return [1, 2, 3].map(k => ({ v: i(k), phan: [{ y: 'tt', xong: 0, chac: 90, so: [] }], luot: { ai: 'Kế toán', gi: 'chuyển tiền', chac: 85, so: k === 1 ? [so(p, 'bill\\.pdf')] : [], ly: 'theo ghi chú' } })); };
  await X.soat(); assert.equal(viec.mot('bot:1').cho.bc[0].r, m); assert.deepEqual([viec.mot('bot:2').cho.ai, viec.mot('bot:2').cho.bc], ['Kế toán', []]); assert.equal(viec.mot('bot:3').cho, undefined, 'không tin, không ghi chú thì không coi là chờ');
});
test('việc im lâu: chuyện thường quá 10 ngày thì tự đóng, chuyện tiền thì không', async () => {
  const { kho, viec, S, conv, tin, X, so } = dung(), c = conv('1', 'Bảo Trì'), t0 = S.t - 14 * 864e5; tin(c, 'em gửi catalogue rồi nha', 13 * 1440, { self: 1 }); botV(kho, 1, 'Gửi catalogue cho Bảo Trì', { conv: c, created: t0 }); botV(kho, 2, 'Thanh toán Bảo Trì', { conv: c, created: t0 }); kho.q("UPDATE viec SET nhom='tien' WHERE id='bot:2'").run();
  S.soat = p => [1, 2].map(v => ({ v, phan: [{ y: 'x', xong: 1, im: 1, chac: 90, so: [so(p, 'em gửi catalogue')], ly: 'Hơn 10 ngày không ai nhắc lại' }] })); await X.soat(); assert.deepEqual([viec.mot('bot:1').st, viec.mot('bot:2').st], ['xong', 'mo']);
});
test('một việc bị nhắc liên tục thì gom lại, không xét liền mấy lần; bản xét đổi thì soát lại hết', async () => {
  const { kho, viec, hoi, S, conv, tin, X } = dung(), c = conv('1', 'Tài'); tin(c, 'nhờ anh gửi bản vẽ', 300); botV(kho, 1, 'Gửi bản vẽ cho Tài', { conv: c }); S.quet = () => [['1', [1]]]; S.soat = () => [{ v: 1, phan: [{ y: 'gửi', xong: 0, chac: 90, so: [] }] }]; const to = () => hoi.filter(h => h.model === 'to').length;
  await X.quet(0); assert.equal(to(), 1); S.t += 5 * 6e4; tin(c, 'gấp nha', 2); await X.quet(0); assert.equal(to(), 1, 'mới xét 5 phút trước'); S.t += 25 * 6e4; await X.quet(0); assert.equal(to(), 2, 'hết hạn chờ thì xét dù không có tin mới'); assert.match(hoi.at(-1).prompt, /gấp nha/);
  await X.soat(); assert.ok(kho.get('xong.ban') >= 2);
});
