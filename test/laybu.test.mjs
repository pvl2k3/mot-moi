// Hỏi bù tin tới lúc mất kết nối, đi qua bộ nghe thật của zca-js: máy chủ giả bỏ bớt lệnh khi lệnh tới dồn, như Zalo thật.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { latToi } from '../lib/bu.mjs';
import { doi, mayWs, ngu } from './gia-ws.mjs';

const PH = 6e4, NG = 864e5, AN = 'z2:0:40001', BINH = 'z2:0:40002', KHO = 'z2:1:88001', LENH = new Set([510, 511, 563, 610, 611]);
const tuNoi = { retries: { 1006: { times: [100], max: 99 } }, close_and_retry_codes: [1006] };
/** Máy chủ chỉ nhận hai lệnh trong 300 ms, lệnh sau nữa thì bỏ mà không báo */
const boDon = () => { let gan = []; return cmd => { const t = Date.now(); gan = gan.filter(x => t - x < 300); if (!LENH.has(cmd)) return true; gan.push(t); return gan.length <= 2; }; };
const dem = M => M.A.kho.q('SELECT count(*) n FROM msg').get().n, chua = (M, c) => M.A.kho.conv(c)?.unread, hoi = (M, day) => M.lenh.filter(l => l.day === day && (l.cmd === 510 || l.cmd === 511)).map(l => [l.cmd, l.d.lastId]);
/** Đứt rồi chờ zca-js tự nối lại và hỏi bù xong. giua(): việc xảy ra lúc đang đứt. */
const dut = async (M, giua = () => {}) => { const n = M.nk.length; M.cat(); giua(); await doi(() => M.nk.slice(n).some(x => /xin bù sau khi nối/.test(x)), 20_000); return M.nk.slice(n); };

test('nối lại: các lệnh đi cách nhau nên không bị bỏ, tin riêng và tin nhóm tới lúc đứt đều về, nhật ký nói rõ loại nào', async () => {
  const M = await mayWs({ socket: tuNoi, nghe: boDon(), nick: { tuyBu: { han: 1500, nghi: 5 }, tuyKin: { nghi: 0 } } }), t = Date.now() - 30 * PH;
  try {
    await M.noi(); await doi(() => M.lenh.some(l => l.cmd === 611)); const dau = M.lenh.filter(l => LENH.has(l.cmd)); assert.deepEqual(hoi(M, 1), [[510, null], [511, null]], 'nick mới: hỏi tin gần đây');
    for (let i = 1; i < dau.length; i++) assert.ok(dau[i].luc - dau[i - 1].luc > 450, `lệnh ${dau[i].cmd} đi ngay sau ${dau[i - 1].cmd}, cách ${dau[i].luc - dau[i - 1].luc} ms`);
    M.them(1001, 'trước khi đứt', t, { song: true }); M.them(2001, 'nhóm trước khi đứt', t + 1, { nhom: '88001', song: true }); await doi(() => M.co(1001) && M.co(2001)); M.A.kho.q('UPDATE conv SET unread=0').run(); let bao = 0; M.A.kho.on('tin', () => bao++);
    const nk = await dut(M, () => { M.them(1002, 'sót 1', t + PH); M.them(1003, 'sót 2', t + 2 * PH); M.them(2002, 'sót nhóm', t + 3 * PH, { nhom: '88001' }); });
    assert.ok(M.co(1002) && M.co(1003) && M.co(2002)); assert.deepEqual([chua(M, AN), chua(M, KHO), bao], [2, 1, 3]); assert.deepEqual(hoi(M, 2)[0], [510, '1001'], 'hỏi tin riêng trước, từ tin cuối đã có'); assert.ok(hoi(M, 2).some(h => h[0] === 511 && h[1] === '2001'));
    assert.ok(nk.some(x => /Zalo gửi lại 2 tin riêng, thêm mới 2/.test(x)), nk.join('\n')); assert.ok(nk.some(x => /Zalo gửi lại 1 tin nhóm, thêm mới 1/.test(x))); assert.ok(nk.some(x => /xin bù sau khi nối: tin riêng đủ, 2 tin, hỏi \d lần\. tin nhóm đủ, 1 tin/.test(x))); assert.equal(M.A.kho.get('z2.buno'), null);
    const l = M.lenh.filter(l => l.day === 2 && LENH.has(l.cmd)); for (let i = 1; i < l.length; i++) assert.ok(l[i].luc - l[i - 1].luc > 450, `lệnh ${l[i].cmd} đi ngay sau ${l[i - 1].cmd}`);
  } finally { await M.tat(); }
});

test('Zalo im câu hỏi tin riêng: hỏi ba lần, ghi rõ vào nhật ký, lần nối sau hỏi lại từ mốc cũ dù đã có tin mới hơn', async () => {
  let im = false; const M = await mayWs({ socket: tuNoi, nghe: cmd => !(im && cmd === 510), nick: { tuyBu: { han: 80, nghi: 5, cach: 5 } } }), t = Date.now() - 30 * PH, kho = M.A.kho;
  try {
    await M.noi(); await doi(() => kho.get('z2.nhinlai')); M.them(1001, 'trước khi đứt', t, { song: true }); M.them(3001, 'Bình trước khi đứt', t + 1, { ai: '40002', song: true }); await doi(() => M.co(3001)); kho.q('UPDATE conv SET unread=0').run(); im = true;
    const nk = await dut(M, () => { M.them(1002, 'An sót', t + PH); M.them(3002, 'Bình sót', t + 2 * PH, { ai: '40002' }); M.them(3003, 'mình nói với Bình từ điện thoại', t + 3 * PH, { ai: '0', toi: '40002' }); });
    assert.deepEqual(hoi(M, 2).filter(h => h[0] === 510), [[510, '3001'], [510, '3001'], [510, '3001'], [510, null]]); assert.ok(nk.some(x => /tin riêng CHƯA kiểm được, Zalo không trả lời sau 3 lần hỏi, lần nối sau hỏi tiếp từ tin lúc .*hỏi không kèm mốc cũng im\. tin nhóm đủ/.test(x) || /tin riêng CHƯA kiểm được, Zalo không trả lời sau 3 lần hỏi, lần nối sau hỏi tiếp từ tin lúc .*hỏi không kèm mốc cũng im$/.test(x)), nk.join('\n')); assert.ok(!M.co(1002)); assert.equal(kho.get('z2.buno')[0].id, '3001');
    // giữa hai lần đứt có tin mới hơn về: Bình thì đã đọc rồi, An thì chưa có gì thêm
    M.them(3004, 'Bình nhắn tiếp', t + 10 * PH, { ai: '40002', song: true }); await doi(() => M.co(3004)); kho.q('UPDATE conv SET unread=0 WHERE id=?').run(BINH); im = false; let bao = []; kho.on('tin', e => bao.push(e.conv)); await dut(M);
    assert.deepEqual(hoi(M, 3)[0], [510, '3001'], 'phải hỏi từ mốc cũ, không phải từ tin mới nhất'); assert.ok(M.co(1002) && M.co(3002) && M.co(3003)); assert.equal(kho.get('z2.buno'), null);
    assert.deepEqual([chua(M, AN), chua(M, BINH)], [1, 0], 'An chưa ai đọc thì tính chưa đọc; Bình đã nói và đã đọc tin sau đó thì thôi'); assert.deepEqual(bao, [AN]); assert.equal(kho.conv(BINH).last, 'Bình nhắn tiếp'); assert.equal(kho.conv(AN).last, 'An sót');
    assert.deepEqual(kho.q('SELECT text FROM msg WHERE conv=? ORDER BY ts,r').all(BINH).map(m => m.text), ['Bình trước khi đứt', 'Bình sót', 'mình nói với Bình từ điện thoại', 'Bình nhắn tiếp']);
    const n = dem(M); await dut(M); assert.equal(dem(M), n); assert.deepEqual(hoi(M, 4)[0], [510, '3004'], 'xong rồi thì hỏi từ tin mới nhất');
  } finally { await M.tat(); }
});

test('chỉ im câu hỏi có mốc: hỏi thêm một câu không mốc để vớt tin gần đây; mốc cũ quá 14 ngày hay của nick khác thì bỏ', async () => {
  const M = await mayWs({ socket: tuNoi, nick: { tuyBu: { han: 80, nghi: 5, cach: 5 } } }), t = Date.now() - 30 * PH, kho = M.A.kho;
  try {
    await M.noi(); await doi(() => kho.get('z2.nhinlai')); M.them(1001, 'trước khi đứt', t, { song: true }); await doi(() => M.co(1001));
    M.nghe = (cmd, d, w) => { if (cmd !== 510) return true; if (d.lastId === null) w.send(Buffer.concat([Buffer.from([1, 510 & 255, 510 >> 8, 1]), Buffer.from(JSON.stringify({ encrypt: 0, data: JSON.stringify({ data: { msgs: M.tin } }) }))])); return false; };
    const nk = await dut(M, () => M.them(1002, 'sót', t + PH)); assert.ok(M.co(1002)); assert.ok(nk.some(x => /tin riêng CHƯA kiểm được.*hỏi không kèm mốc thì có 2 tin/.test(x)), nk.join('\n')); assert.equal(kho.get('z2.buno')[0].id, '1001', 'không chắc đủ nên vẫn giữ mốc');
    M.nghe = () => true; const b = kho.get('z2.buno'); kho.set('z2.buno', { ...b, 0: { ...b[0], luc: Date.now() - 15 * NG } }); await dut(M); assert.deepEqual(hoi(M, 3)[0], [510, '1002']);
    kho.set('z2.buno', { u: '71111', 0: { id: '55', ts: t - NG, luc: Date.now() } }); await dut(M); assert.deepEqual(hoi(M, 4)[0], [510, '1002']);
    kho.set('z2.buno', b); await M.goi('ngat', { acc: 'z2' }); assert.equal(kho.get('z2.buno'), null, 'ngắt nick thì quên mốc');
  } finally { await M.tat(); }
});

test('dài quá số trang thì lần nối sau hỏi tiếp chỗ đang dở; tin nhóm cũng vậy', async () => {
  const M = await mayWs({ socket: tuNoi, trang: 2, nick: { tuyBu: { han: 80, nghi: 1, cach: 2, toiDa: 3 } } }), t = Date.now() - 300 * PH, kho = M.A.kho;
  try {
    await M.noi(); await doi(() => kho.get('z2.nhinlai')); M.them(2000, 'nhóm trước khi đứt', t, { nhom: '88001', song: true }); await doi(() => M.co(2000)); kho.q('UPDATE conv SET unread=0').run();
    const nk = await dut(M, () => { for (let i = 1; i <= 9; i++) M.them(2000 + i, `nhóm sót ${i}`, t + i * PH, { nhom: '88001' }); }); assert.ok(nk.some(x => /tin nhóm chưa hết sau 3 trang, lần nối sau hỏi tiếp/.test(x)), nk.join('\n')); assert.ok(M.co(2006) && !M.co(2007)); assert.equal(chua(M, KHO), 6);
    M.them(2020, 'nhóm mới', t + 200 * PH, { nhom: '88001', song: true }); await doi(() => M.co(2020)); assert.equal(chua(M, KHO), 7); await dut(M); assert.deepEqual(hoi(M, 3).filter(h => h[0] === 511)[0], [511, '2006']); assert.ok(M.co(2007) && M.co(2008) && M.co(2009)); assert.equal(chua(M, KHO), 10, 'tin sau đó còn chưa đọc thì tin về muộn cũng là chưa đọc'); assert.equal(kho.get('z2.buno'), null);
  } finally { await M.tat(); }
});

test('nhìn lại một lần: tin sót từ mấy hôm trước về đủ, không báo, chỉ cuộc chưa ai nói gì sau đó mới tăng chưa đọc, đứt giữa chừng thì làm tiếp', async () => {
  const M = await mayWs({ socket: tuNoi, trang: 3, nick: { tuyBu: { han: 150, nghi: 60, cach: 2 } } }), kho = M.A.kho, nay = Date.now(), t = nay - 9 * NG;
  try {
    await M.noi(); await doi(() => kho.get('z2.nhinlai')?.xong); kho.set('z2.nhinlai', null); // nick mới tinh thì không có gì để nhìn lại; từ đây coi như kho đã có tin từ bản trước
    const cu = [[101, 'An 1', t], [102, 'An 2', t + NG], [301, 'Bình 1', t + 1.5 * NG, { ai: '40002' }]], sot = [[103, 'An sót', t + 4 * NG], [302, 'Bình sót 1', t + 5 * NG, { ai: '40002' }], [303, 'mình đáp Bình trên điện thoại', t + 5 * NG + PH, { ai: '0', toi: '40002' }], [304, 'Bình sót 2', t + 5.2 * NG, { ai: '40002' }], [104, 'Mai anh có qua kho được không?', t + 6 * NG], [502, 'Cường sót', t + 6.5 * NG, { ai: '40003' }]], moi = [[305, 'Bình mới', t + 7 * NG, { ai: '40002' }], [501, 'Cường mới', nay - 2 * 36e5, { ai: '40003' }], [201, 'nhóm', nay - 36e5, { nhom: '88001' }]];
    M.n.tuyBu.han = 1; for (const x of [...cu, ...moi]) M.them(...x.slice(0, 3), { ...x[3], song: true }); await doi(() => M.co(201)); for (const x of sot) M.them(...x); M.n.tuyBu.han = 150; kho.q('UPDATE conv SET unread=0').run(); let bao = 0; kho.on('tin', () => bao++);
    const n0 = M.nk.length; let k = 0; M.nghe = (cmd, d, w) => { if (cmd === 510 && d.lastId !== '501' && ++k === 2) { w.terminate(); return false; } return true; }; M.cat(); await doi(() => kho.get('z2.nhinlai')?.xong, 20_000); const nk = M.nk.slice(n0);
    assert.ok(k >= 3); const h = M.lenh.filter(l => l.cmd === 510).map(l => l.d.lastId).slice(2); assert.ok(h.includes('301'), `phải hỏi từ tin mới nhất đã quá 7 ngày: ${h}`); assert.ok(!h.includes('0') && !h.includes(null));
    assert.equal(h.filter(x => x === '301').length, 1, `đứt rồi thì làm tiếp chỗ dở, không làm lại từ đầu: ${h}`); for (const [id] of sot) assert.ok(M.co(id), `thiếu tin ${id}`); assert.equal(bao, 0, 'nhìn lại thì không báo');
    assert.deepEqual([AN, BINH, 'z2:0:40003', KHO].map(c => chua(M, c)), [2, 0, 0, 0]); assert.equal(kho.conv(AN).last, 'Mai anh có qua kho được không?'); assert.equal(kho.conv(BINH).last, 'Bình mới'); assert.equal(kho.conv(BINH).n, 5); assert.ok(kho.convs({ tab: 'cho' }).some(c => c.id === AN), 'cuộc có tin sót chưa đáp thì vào mục chờ trả lời');
    assert.ok(nk.some(x => /nhìn lại xong, thêm 6 tin sót/.test(x)), nk.join('\n')); const so = M.lenh.length; await dut(M); await ngu(250); assert.ok(!M.lenh.slice(so).some(l => l.d.lastId === '301'), 'chỉ nhìn lại một lần');
  } finally { await M.tat(); }
});

test('nhìn lại: Zalo im trong ba lần nối thì thôi; tối đa 20 trang; tin trước lúc xoá cuộc trò chuyện thì không đưa về', async () => {
  const M = await mayWs({ socket: tuNoi, trang: 1, nick: { tuyBu: { han: 60, nghi: 1, cach: 1 } } }), kho = M.A.kho, nay = Date.now();
  try {
    await M.noi(); await doi(() => kho.get('z2.nhinlai')?.xong); M.them(100, 'An cũ', nay - 9 * NG, { song: true }); M.them(150, 'An mới', nay - PH, { song: true }); await doi(() => M.co(150)); for (let i = 1; i <= 30; i++) M.them(100 + i, `sót ${i}`, nay - 5 * NG + i * PH);
    kho.set('z2.nhinlai', null); M.nghe = (cmd, d) => !(cmd === 510 && d.lastId === '100'); for (let i = 1; i <= 3; i++) { const n = M.nk.length; await dut(M); await doi(() => kho.get('z2.nhinlai')?.lan === i || kho.get('z2.nhinlai')?.xong); if (i < 3) assert.ok(!kho.get('z2.nhinlai').xong); else assert.ok(M.nk.slice(n).some(x => /nhìn lại xong, thêm 0 tin sót, nhưng Zalo không trả lời phần tin riêng/.test(x))); } assert.ok(kho.get('z2.nhinlai').xong);
    kho.set(`cu:${AN}`, { het: true, xoa: nay - 5 * NG + 5.5 * PH }); kho.set('z2.nhinlai', null); M.nghe = () => true; const n = M.nk.length; await dut(M); await doi(() => kho.get('z2.nhinlai')?.xong, 20_000); assert.ok(!M.co(105) && M.co(106) && M.co(120) && !M.co(121)); assert.ok(M.nk.slice(n).some(x => /tin riêng còn nữa nhưng dừng sau 20 trang/.test(x)));
  } finally { await M.tat(); }
});

test('nhìn lại: câu trả lời muộn của lượt hỏi trước không bị nhận nhầm là lượt này đã hết tin', async () => {
  const M = await mayWs({ socket: tuNoi, nick: { tuyBu: { han: 60, nghi: 1, cach: 1 } } }), kho = M.A.kho, nay = Date.now(), rong = w => w.send(Buffer.concat([Buffer.from([1, 510 & 255, 510 >> 8, 1]), Buffer.from(JSON.stringify({ encrypt: 0, data: JSON.stringify({ data: { msgs: [] } }) }))]));
  try {
    await M.noi(); await doi(() => kho.get('z2.nhinlai')?.xong); M.them(100, 'An cũ', nay - 9 * NG, { song: true }); M.them(150, 'An mới', nay - PH, { song: true }); await doi(() => M.co(150)); M.them(120, 'sót', nay - 5 * NG); kho.set('z2.nhinlai', null);
    let k = 0, tre = 0; M.nghe = (cmd, d, w) => { if (cmd !== 510 || d.lastId === '100' || k > 3) return true; if (++k === 4) for (let i = 1; i <= 6; i++) setTimeout(() => { tre++; rong(w); }, 75 + i * 10); return false; };
    await dut(M); await doi(() => kho.get('z2.nhinlai')?.xong); assert.ok(tre >= 5); assert.ok(M.co(120));
  } finally { await M.tat(); }
});

test('họ thu hồi tin lúc app đang đứt: tin đó gạch đi, không báo, không tính chưa đọc', async () => {
  const M = await mayWs({ socket: tuNoi, nick: { tuyBu: { han: 1500, nghi: 5 } } }), t = Date.now() - 30 * PH, kho = M.A.kho, del = id => kho.q('SELECT del FROM msg WHERE id=?').get(`z2:${id}`)?.del, thu = (id, cua, ts) => { M.them(id, { globalMsgId: cua, cliMsgId: Number(`17${cua}`), deleteMsg: 1, srcId: 0, destId: 0 }, ts).msgType = 'chat.undo'; };
  try {
    await M.noi(); await doi(() => kho.get('z2.nhinlai')); for (const i of [1001, 1002, 1003]) M.them(i, `tin ${i}`, t + i, { song: true }); await doi(() => M.co(1003)); kho.q('UPDATE conv SET unread=0').run(); const bao = []; kho.on('tin', e => bao.push(kho.q('SELECT text FROM msg WHERE r=?').get(e.r).text));
    await dut(M, () => { M.them(1004, 'gửi nhầm', t + PH); M.them(1005, 'tin thật', t + 2 * PH); thu(1006, 1002, t + 3 * PH); thu(1007, 1004, t + 4 * PH); });
    assert.deepEqual([1001, 1002, 1003, 1004, 1005].map(del), [0, 1, 0, 1, 0]); assert.deepEqual(bao, ['tin thật']); assert.equal(chua(M, AN), 1); assert.ok(!M.co(1006) && !M.co(1007));
  } finally { await M.tat(); }
});

test('tin chủ đã xoá hẳn trong app: Zalo gửi lại tin đó thì chữ, ảnh, khung trích dẫn cũng không về lại kho', async () => {
  const M = await mayWs({ socket: tuNoi, nick: { tuyBu: { han: 1500, nghi: 5 } } }), t = Date.now() - 30 * PH, kho = M.A.kho;
  try {
    await M.noi(); await doi(() => kho.get('z2.nhinlai')); M.them(1001, 'mốc', t - 8 * NG, { song: true }); await doi(() => M.co(1001));
    M.them(1010, { title: 'ảnh riêng', href: 'https://x.zdn.vn/rieng.jpg', params: '' }, t, { song: true }).msgType = 'chat.photo'; M.tin.at(-1).quote = { ownerId: '40001', msg: 'lời riêng', globalMsgId: 1001, cliMsgId: 171001, ts: t - 8 * NG, cliMsgType: 1 }; await doi(() => M.co(1010)); const { r } = kho.q('SELECT r FROM msg WHERE id=?').get('z2:1010'); assert.ok(kho.q('SELECT c FROM goc WHERE r=?').get(r).c); kho.xoaHan(r);
    kho.set('z2.nhinlai', null); await dut(M); await doi(() => kho.get('z2.nhinlai')?.xong); assert.ok(M.nk.some(x => /nhìn lại: Zalo gửi lại [1-9]\d* tin riêng/.test(x)));
    const m = kho.q('SELECT kind,text,x,reply,del,(SELECT c FROM goc WHERE r=msg.r) c FROM msg WHERE r=?').get(r); assert.deepEqual([m.kind, m.text, m.del, m.reply, m.c ?? null], ['undo', '', 1, null, null]); assert.doesNotMatch(JSON.stringify(m), /riêng|rieng/);
  } finally { await M.tat(); }
});

test('Zalo không bao giờ đáp câu hỏi từ mốc cũ: tin tới trong các lần đứt sau vẫn về, vì hỏi thêm từ tin mới nhất', async () => {
  const M = await mayWs({ socket: tuNoi, nick: { tuyBu: { han: 80, nghi: 5, cach: 5 } } }), t = Date.now() - 300 * PH, kho = M.A.kho;
  try {
    await M.noi(); await doi(() => kho.get('z2.nhinlai')); M.them(1001, 'mốc Zalo không đáp', t, { song: true }); await doi(() => M.co(1001)); M.nghe = (cmd, d) => !(cmd === 510 && d.lastId === '1001');
    await dut(M, () => M.them(1002, 'sót lần một', t + PH)); assert.ok(!M.co(1002)); assert.deepEqual(hoi(M, 2).filter(h => h[0] === 510), [[510, '1001'], [510, '1001'], [510, '1001'], [510, null]], 'mốc cũ cũng là tin mới nhất thì không hỏi thêm');
    M.them(1010, 'tin tới lúc đang nối', t + 60 * PH, { song: true }); await doi(() => M.co(1010)); const nk = await dut(M, () => { M.them(1011, 'sót lần hai', t + 61 * PH); M.them(1012, 'sót lần hai nữa', t + 62 * PH); });
    assert.ok(M.co(1011) && M.co(1012), nk.join('\n')); assert.equal(kho.get('z2.buno')[0].id, '1001', 'khúc trước đó chưa kiểm được nên vẫn giữ mốc cũ'); assert.ok(nk.some(x => /tin riêng CHƯA kiểm được.*hỏi từ tin mới nhất thì có 2 tin/.test(x)), nk.join('\n'));
  } finally { await M.tat(); }
});

test('một tin dạng lạ nằm giữa trang: các tin khác vẫn về đủ, mốc vẫn đi tiếp', async () => {
  const M = await mayWs({ socket: tuNoi, nick: { tuyBu: { han: 150, nghi: 5, cach: 5 } } }), t = Date.now() - 30 * PH, kho = M.A.kho;
  try {
    await M.noi(); await doi(() => kho.get('z2.nhinlai')); M.them(1001, 'trước khi đứt', t, { song: true }); await doi(() => M.co(1001));
    const nk = await dut(M, () => { M.them(1002, 'sót 1', t + PH); M.them(1003, 'lạ 1', t + 2 * PH).mentions = [null]; delete M.them(1004, 'lạ 2', t + 3 * PH).ts; M.them(1005, 'sót 2', t + 4 * PH); });
    assert.ok(M.co(1002) && M.co(1005), nk.join('\n')); assert.ok(nk.some(x => /bỏ qua một tin không đọc được/.test(x))); assert.ok(nk.some(x => /tin riêng đủ/.test(x)), nk.join('\n')); assert.equal(kho.get('z2.buno'), null);
  } finally { await M.tat(); }
});

test('câu trả lời tới muộn rơi vào câu hỏi sau thì không nhận nhầm là đã hết tin', async () => {
  const L = new EventEmitter(), tin = i => ({ type: 0, threadId: '1', data: { msgId: String(i), ts: String(1000 + i) } }), trang = id => [1, 2].map(k => tin(Number(id) + k)).filter(m => Number(m.data.msgId) <= 7), ra = [], hoi = []; let lan = 0;
  L.requestOldMessages = (t, id) => { hoi.push(id); setTimeout(() => L.emit('old_messages', trang(id), 0), ++lan === 1 ? 60 : 5); }; L.on('old_messages', ms => ra.push(...ms.map(m => m.data.msgId)));
  const xong = []; await latToi(L, { 0: { id: '1', ts: 1001 } }, { han: 40, nghi: 1, xong: (t, s) => xong.push(s.trang), hong: (t, ly) => xong.push(ly) }); assert.ok(ra.includes('7'), `hỏi: ${hoi}`); assert.equal(xong.length, 1); assert.notEqual(xong[0], 'im'); assert.equal(L.listenerCount('old_messages'), 1); assert.equal(L.listenerCount('error'), 0);
});
