// Lấy tin cũ từ điện thoại khi đường nối tới Zalo không yên: lệnh dài quá thì Zalo cắt, đang lấy thì đứt, bấm Bắt đầu lúc chưa nối xong.
// Bộ nghe thật của zca-js nối vào máy chủ WebSocket giả, xem gia-ws.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { dung } from '../server.mjs';
import { botGia } from './gia.mjs';
import { moCong } from './gia-cong.mjs';
import { dienThoai } from './gia-dt.mjs';
import { zaloGia } from './gia-zalo.mjs';
import { mayWs, ngu, doi } from './gia-ws.mjs';

const G = Date.now() - 864e5, CHO = { im: 4000, tra: 6000, hoi: 6000, goi: 3000, lai: 30, nghi: 0 }, NHANH = { tuyBu: { cach: 2, nghi: 5, han: 100 } };
/** n cuộc trò chuyện, mỗi cuộc 3 tin. dai: mã che dài bao nhiêu chữ */
const nhieuCuoc = (n, dai = 20) => { const cuoc = [], that = { CHEAN: '40001' }; for (let i = 0; i < n; i++) { const id = `C${String(i).padStart(4, '0')}${'x'.repeat(dai - 5)}`; that[id] = String(500_000 + i); cuoc.push({ id, nhom: false, tin: [0, 1, 2].map(k => ({ id: 10_000 + i * 3 + k, cli: 170_000_000 + i * 3 + k, ai: 'CHEAN', ts: G - i * 60_000 + k, chu: `Tin ${i}.${k}` })) }); } return { cuoc, that }; };
const hoiTin = M => M.lenh.filter(l => l.cmd === 590 && l.d.data.req.type === 'message'), dem = M => M.A.kho.q("SELECT count(*) n FROM msg WHERE conv GLOB 'z2:0:5*'").get().n, lay = (M, o = {}) => M.goi('zalo/cu', { acc: 'z2', ngay: 3650, ...o }), xong = (M, ms = 20_000) => doi(() => !M.n.tt.chay && M.n.tt.db, ms);
const mo = async (o, cho = {}) => { const M = await mayWs({ nick: NHANH, ...o }); M.n.keoTuy = { ...M.D.tuy, cho: { ...CHO, ...cho } }; await M.noi(); return M; };

test('mỗi lần hỏi không quá 30 cuộc và chừng 3.500 byte, nên Zalo không cắt đường nối; đủ 100 cuộc, 300 tin', async () => {
  // Zalo thật đóng đường nối, mã 1009, khi một lệnh dài hơn khoảng 4 nghìn byte
  const M = await mo({ ...nhieuCuoc(100), socket: { max_msg_size: 4096 }, nghe: (cmd, d, w, byte) => (byte > 4096 ? 1009 : true) });
  try {
    assert.equal((await lay(M)).st, 200); await xong(M); assert.match(M.n.tt.db, /Đã lấy thêm 300 tin/); assert.equal(dem(M), 300); assert.equal(M.day.length, 1, 'không đứt lần nào');
    const l = hoiTin(M); assert.deepEqual(l.map(x => x.d.data.req.queries.length), [30, 30, 30, 10]); assert.ok(l.every(x => x.byte < 3900), String(l.map(x => x.byte)));
    assert.equal(M.nk.filter(x => /mỗi lệnh dài tối đa 4\.?096 byte/.test(x)).length, 1, 'cỡ lệnh tối đa Zalo cho biết lúc đăng nhập thì ghi một lần'); assert.match(M.nk.join('\n'), /100 cuộc trò chuyện, 300 tin, thêm mới 300/);
  } finally { await M.tat(); }
});
test('mã cuộc trò chuyện dài thì mỗi lần hỏi ít cuộc hơn, một mã quá dài vẫn được hỏi riêng', async () => {
  const x = nhieuCuoc(40, 150), a = nhieuCuoc(1, 5000), dai = { ...a.cuoc[0], id: 'D'.repeat(3600) }; x.cuoc.splice(20, 0, { ...dai, tin: [{ id: 9001, cli: 9001, ai: 'CHEAN', ts: G - 20 * 60_000 + 30, chu: 'Tin mã dài' }] }); x.that[dai.id] = '599999';
  const M = await mo({ ...x, nghe: (cmd, d, w, byte) => (byte > 4096 ? 1009 : true) }); try {
    await lay(M); await xong(M); assert.match(M.n.tt.db, /Đã lấy thêm 121 tin/); assert.equal(dem(M), 121); const l = hoiTin(M).map(y => [y.d.data.req.queries.length, y.byte]); assert.ok(l.every(([n, b]) => n === 1 || b < 3900), JSON.stringify(l)); assert.ok(l.some(([n]) => n > 10)); assert.equal(l.reduce((s, [n]) => s + n, 0), 41, 'mỗi cuộc hỏi đúng một lần');
  } finally { await M.tat(); }
});
test('Zalo vẫn cắt vì lệnh dài thì lần sau hỏi ít đi một nửa, không lặp lại đúng cỡ cũ', async () => {
  const { keo } = await import('../lib/dongbo.mjs'), chay = async cat => { const D = dienThoai(nhieuCuoc(60)), gui = D.L.sendRequest, co = [], tin = new Set(); let n = 0; D.L.sendRequest = async (cmd, sub, d, ...a) => { if (cmd === 590 && d.req.type === 'message') { const k = d.req.queries.length; co.push(k); const ma = cat(k, n++); if (ma) { D.L.emit('disconnected', ma, ''); D.L.emit('closed', ma, ''); throw new Error('Connection closed before the response arrived'); } } return gui(cmd, sub, d, ...a); }; const r = await keo({ api: D.api, ngay: 3650, ...D.tuy, nhan: l => { for (const c of l) for (const m of c.messages) { assert.ok(!tin.has(m.msgId)); tin.add(m.msgId); } }, cho: { ...CHO, lai: 1 } }).catch(e => e); return { r, co, tin: tin.size }; };
  const a = await chay(k => k > 8 && 1009); assert.equal(a.r.tin, 180); assert.equal(a.tin, 180); assert.deepEqual(a.co, [30, 15, 7, 7, 7, 7, 7, 7, 7, 7, 4], 'Zalo nói là lệnh dài quá thì giữ luôn cỡ nhỏ');
  const b = await chay((k, n) => n === 1 && 1006); assert.equal(b.tin, 180); assert.deepEqual(b.co, [30, 30, 15, 15], 'đứt vì mạng một lần thì chỉ đợt đó nhỏ lại'); const c = await chay(() => 1009); assert.equal(c.r.code, 'mang'); assert.deepEqual(c.co, [30, 15, 7]);
});
test('hỏng giữa chừng thì nói đúng việc phải làm: phần đã lấy vẫn còn, bấm lại là hỏi từ đầu và không bị lặp', async () => {
  let ban = true; const M = await mo({ ...nhieuCuoc(50), dt: { kich: async (n, o, D) => { D.tt(o, 5); if (ban && n === 2) return D.tt(o, 8); await D.gui(o); } } }); try {
    await lay(M); await xong(M); assert.equal(M.n.tt.hong, true); assert.match(M.n.tt.db, /Điện thoại đang bận.*Đã lấy được 90 tin trước đó và vẫn giữ trong app\. Bấm Lấy tin cũ lần nữa thì app hỏi lại từ đầu, tin đã có không bị lặp\.$/); assert.doesNotMatch(M.n.tt.db, /phần còn lại/); assert.equal(dem(M), 90);
    ban = false; await lay(M); await doi(() => /thêm 60 tin/.test(M.n.tt.db)); assert.equal(dem(M), 150);
  } finally { await M.tat(); }
});

/* ---------- đứt nối giữa chừng ---------- */
const TU = { close_and_retry_codes: [1006], retries: { 1006: { times: [60], max: 9 } } }; // zca-js tự mở lại sau 60 ms
/** Chạy tới lúc câu hỏi tin thứ mấy (dem từ 1) thì gọi cat(ws). Trả về các dòng tiến độ đã hiện. */
const dutLuc = (M, luc, cat) => { let k = 0; M.nghe = (cmd, d, w) => { if (cmd !== 590 || d.data.req.type !== 'message') return true; return ++k >= luc[0] && k <= luc.at(-1) ? (cat(w), false) : true; }; const db = [], dat = M.n.dat; M.n.dat = function (t) { dat.call(this, t); const s = `${this.tt.chay ? '+' : '-'}${this.tt.db || ''}`; if (s !== db.at(-1)) db.push(s); }; return db; };
const cuocDaHoi = M => { const d = {}; for (const l of hoiTin(M)) for (const q of l.d.data.req.queries) d[q.partition] = (d[q.partition] || 0) + 1; return Object.values(d).sort(); }, NOI = { ...NHANH, nghiDut: 20 };

test('đứt nối giữa chừng, zca-js tự mở lại: lấy tiếp trong cùng lượt, đợt đã xong không hỏi lại', async () => {
  const M = await mo({ ...nhieuCuoc(100), socket: TU, nick: NOI }); try {
    const db = dutLuc(M, [2], w => w.terminate()); await lay(M); await xong(M); assert.match(M.n.tt.db, /Đã lấy thêm 300 tin/); assert.equal(dem(M), 300); assert.equal(M.L.length, 1, 'không đăng nhập thêm'); assert.equal(M.day.length, 2);
    const h = cuocDaHoi(M); assert.equal(h.length, 100); assert.deepEqual([h.filter(n => n === 1).length, h.filter(n => n === 2).length], [70, 30], 'chỉ đợt đang dở phải hỏi lại');
    const i = db.findIndex(x => /đang đợi nối lại/.test(x)); assert.ok(i > 0, 'phải nói là đang đợi nối lại'); assert.ok(db.slice(0, -1).every((x, k) => k < 1 || x[0] === '+'), `dòng tiến độ không được mất giữa chừng: ${db}`); assert.match(db[i - 1], /90 tin, 30\/100 cuộc/); assert.match(db[i + 1], /90 tin, 30\/100 cuộc/);
    assert.equal(M.lenh.filter(l => l.cmd === 590 && l.d.data.req.type === 'conversation').length, 1);
  } finally { await M.tat(); }
});
test('đứt hẳn, app phải đăng nhập lại: vẫn cùng một lượt, bằng đường nối mới; điện thoại mới gửi được một phần thì đợt đó hỏi lại đủ', async () => {
  let M; M = await mo({ ...nhieuCuoc(100), nick: NOI, dt: { kich: async (n, o, D) => { D.tt(o, 5); if (n === 2) { await D.gui(o, { ngung: 3 }); await ngu(30); return M.cat(1011); } await D.gui(o); } } }); try {
    const db = dutLuc(M, [99], () => {}); await lay(M); await doi(() => M.n.tt.st === 'dut'); assert.equal(M.n.tt.chay, true); assert.match(M.n.tt.db, /đang đợi nối lại/); assert.match(M.n.tt.loi, /App tự thử lại/); await ngu(150); assert.equal(M.L.length, 1, 'đợi đúng lịch nối lại của app, không đăng nhập dồn');
    await M.n.khoiDong(); /* hẹn 60 giây của app */ await xong(M); assert.match(M.n.tt.db, /Đã lấy thêm 300 tin/); assert.equal(M.n.tt.st, 'ok'); assert.equal(dem(M), 300); assert.equal(M.L.length, 2); assert.equal(cuocDaHoi(M).filter(n => n === 1).length, 70); assert.ok(hoiTin(M).slice(2).every(l => l.day === 2)); assert.ok(db.length);
  } finally { await M.tat(); }
});
test('đang hỏi danh sách cuộc trò chuyện mà đứt thì nối lại cũng hỏi tiếp được', async () => {
  const M = await mo({ ...nhieuCuoc(10), socket: TU, nick: NOI }); try {
    let k = 0; M.nghe = (cmd, d, w) => (cmd === 590 && !k++ ? (w.terminate(), false) : true); await lay(M); await xong(M); assert.match(M.n.tt.db, /Đã lấy thêm 30 tin/); assert.equal(M.L.length, 1);
  } finally { await M.tat(); }
});
test('đường nối chết ngầm, không báo đứt: hỏi không ai đáp thì gọi thử, vẫn im thì cắt để nối lại rồi lấy tiếp', async () => {
  const M = await mo({ ...nhieuCuoc(60), socket: TU, nick: { ...NOI, choPong: 100, tuyCanh: { nhip: 30 } } }, { dap: 300 }); try {
    await doi(() => M.nk.some(x => /có trả lời khi gọi thử/.test(x))); M.n.thoiCanh(); dutLuc(M, [2], w => w._socket.pause()); await lay(M); await xong(M); assert.match(M.n.tt.db, /Đã lấy thêm 180 tin/); assert.equal(M.day.length, 2); assert.equal(M.L.length, 1); assert.equal(M.nk.filter(x => /không trả lời lúc đang lấy tin cũ/.test(x)).length, 1);
    let k = 0; M.nghe = cmd => !(cmd === 590 && ++k === 2); await lay(M); await xong(M); assert.match(M.n.tt.db, /thêm 0 tin/); assert.equal(M.day.length, 2, 'đường còn sống, chỉ mất một câu thì hỏi lại chứ không cắt');
  } finally { await M.tat(); }
});
test('có nơi khác mở Zalo Web: thôi ngay, nói đúng lý do, không giành lại', async () => {
  const M = await mo({ ...nhieuCuoc(100), socket: TU, nick: NOI }); try {
    dutLuc(M, [2], w => w.close(3000)); await lay(M); const t = Date.now(); await xong(M, 3000); assert.ok(Date.now() - t < 2500); assert.equal(M.n.tt.hong, true); assert.match(M.n.tt.db, /Có nơi khác vừa mở Zalo Web.*Bấm Nối lại.*Đã lấy được 90 tin trước đó/); assert.equal(dem(M), 90); const n = M.lenh.length; await ngu(200); assert.equal(M.lenh.length, n); assert.equal(M.L.length, 1); assert.equal(M.day.length, 1); assert.equal(M.n.dangDB, null);
  } finally { await M.tat(); }
});
test('đang đợi nối lại mà bấm Dừng hay Ngắt thì thôi ngay; ngắt rồi nối lại từ đầu vẫn lấy được', async () => {
  const M = await mo({ ...nhieuCuoc(60), nick: { ...NHANH, nghiDut: 3000 } }); try {
    dutLuc(M, [2], w => w.close(1011)); await lay(M); await doi(() => /đang đợi nối lại/.test(M.n.tt.db)); let t = Date.now(); assert.equal((await M.goi('zalo/cu', { acc: 'z2', thoi: true })).st, 200); await xong(M); assert.ok(Date.now() - t < 1500, 'không đợi hết giờ'); assert.match(M.n.tt.db, /^Đã dừng lấy tin cũ\. Đã lấy được 90 tin/); assert.equal(M.n.tt.hong, false);
    M.n.nghiDut = 5; await M.n.khoiDong(); await doi(() => M.n.tt.st === 'ok'); assert.match(M.n.tt.db, /^Đã dừng/, 'nối lại rồi vẫn còn thấy kết quả'); const n = M.lenh.filter(l => l.cmd === 590).length; await ngu(200); assert.equal(M.lenh.filter(l => l.cmd === 590).length, n, 'đã dừng thì không tự chạy lại');
    M.n.nghiDut = 3000; dutLuc(M, [1], w => w.close(1011)); await lay(M); await doi(() => /đang đợi nối lại/.test(M.n.tt.db)); await M.goi('ngat', { acc: 'z2' }); await ngu(100); assert.deepEqual([M.n.tt.st, M.n.tt.chay, M.n.tt.db, M.n.dangDB], ['chua', undefined, undefined, null]);
    M.nghe = () => true; M.n.nghiDut = 20; await M.noi(); await lay(M); await xong(M); assert.match(M.n.tt.db, /Đã lấy thêm 90 tin/); assert.equal(dem(M), 180);
  } finally { await M.tat(); }
});
test('đang đợi nối lại mà bấm Nối lại thì nối ngay và lấy tiếp, không bỏ lượt đang dở', async () => {
  const M = await mo({ ...nhieuCuoc(60), nick: NOI }); try {
    dutLuc(M, [2], w => w.close(1011)); await lay(M); await doi(() => M.n.tt.st === 'dut'); const l = await Promise.all([M.goi('zalo/lai', { acc: 'z2' }), M.goi('zalo/lai', { acc: 'z2' })]); assert.deepEqual(l.map(x => x.st), [200, 200], 'bấm hai lần cũng không bỏ lượt, không đăng nhập hai lần'); await xong(M); assert.match(M.n.tt.db, /Đã lấy thêm 180 tin/); assert.equal(M.L.length, 2); assert.equal(M.day.length, 2);
  } finally { await M.tat(); }
});
test('đứt hoài thì đợi tối đa ba lần trong một lượt rồi báo, phần đã lấy vẫn giữ', async () => {
  const M = await mo({ ...nhieuCuoc(100), socket: TU, nick: NOI }); try {
    dutLuc(M, [2, 99], w => w.terminate()); await lay(M); await xong(M); assert.equal(M.n.tt.hong, true); assert.match(M.n.tt.db, /^Mất kết nối với Zalo giữa chừng.*Đã lấy được 90 tin/); assert.equal(M.L.length, 1); assert.deepEqual(hoiTin(M).map(l => l.d.data.req.queries.length), [30, 30, 15, 7, 3], 'mỗi lần hỏi lại thì hỏi ít đi');
  } finally { await M.tat(); }
});
test('vừa nối lại mà điện thoại còn báo bận vì lượt cũ: báo thôi lượt cũ, đợi một chút rồi hỏi lại', async () => {
  let ban = 0; const M = await mo({ ...nhieuCuoc(40), socket: TU, nick: NOI, dt: { kich: async (n, o, D) => { D.tt(o, 5); if (n === 1 && !ban++) { await ngu(20); return M.mo()[0].terminate(); } if (n === 2) return D.tt(o, 8); await D.gui(o); } } }); try {
    await lay(M); await xong(M); assert.match(M.n.tt.db, /Đã lấy thêm 120 tin/); const l = hoiTin(M); assert.deepEqual(l.map(x => x.d.data.req.queries.length), [30, 15, 15, 25]); const thoi = M.lenh.find(x => x.cmd === 591 && x.day === 2); assert.equal(thoi.d.data.syncId, l[0].d.data.syncId, 'lượt cũ được báo thôi qua đường nối mới'); assert.ok(thoi.luc <= l[1].luc);
  } finally { await M.tat(); }
});

/* ---------- bấm Bắt đầu lúc chưa nối xong, và kết quả của lượt ---------- */
const DANGNOI = 'Zalo đang nối lại, đợi khoảng một phút rồi bấm lại.', ttZ2 = async M => (await M.goi('state')).j.accs.find(a => a.id === 'z2').tt;
test('chưa nối xong mà bấm Bắt đầu thì báo rõ để giữ nguyên hộp thoại, không nhận rồi bỏ đó', async () => {
  const M = await mo({ ...nhieuCuoc(5), socket: { close_and_retry_codes: [1006], retries: { 1006: { times: [700], max: 9 } } }, nick: NOI }); try {
    M.cat(); await doi(() => !M.L[0].ws); assert.equal(M.n.tt.st, 'ok', 'zca-js đang tự mở lại'); let r = await lay(M); assert.deepEqual([r.st, r.j.loi], [409, DANGNOI]); assert.equal(M.n.tt.chay, undefined); await doi(() => M.day.length === 2 && M.L[0].ws?.readyState === 1);
    M.cat(1011); await doi(() => M.n.tt.st === 'dut'); r = await lay(M); assert.deepEqual([r.st, r.j.loi], [409, DANGNOI]); let mo; M.choVao = new Promise(k => { mo = k; }); const p = M.n.khoiDong(); await doi(() => M.n.tt.st === 'noi'); r = await lay(M); assert.deepEqual([r.st, r.j.loi], [409, DANGNOI]); mo(); await p; await doi(() => M.n.tt.st === 'ok');
    M.cat(3000); await doi(() => M.n.tt.st === 'dut'); r = await lay(M); assert.equal(r.st, 409); assert.match(r.j.loi, /Có nơi khác vừa mở Zalo Web.*bấm Nối lại/); await M.goi('zalo/lai', { acc: 'z2' }); await doi(() => M.n.tt.st === 'ok');
    r = await lay(M); assert.equal(r.st, 200); await xong(M); assert.match(M.n.tt.db, /thêm 15 tin/); await M.goi('ngat', { acc: 'z2' }); r = await lay(M); assert.equal(r.st, 400);
  } finally { await M.tat(); }
});
test('kết quả của lượt còn đó sau khi đứt rồi nối lại; mỗi lượt có số riêng để trang đang mở khỏi nhầm với lượt trước', async () => {
  let tu = true; const M = await mo({ ...nhieuCuoc(5), socket: TU, nick: NOI, dt: { kich: async (n, o, D) => { D.tt(o, tu ? 6 : 5); if (!tu) await D.gui(o); } } }); try {
    const a = await lay(M); assert.ok(a.j.luot > 0); await xong(M); let t = await ttZ2(M); assert.deepEqual([t.hong, t.luot, t.chay], [true, a.j.luot, undefined]); assert.match(t.db, /từ chối/); M.cat(); await doi(() => M.day.length === 2 && M.n.thong); t = await ttZ2(M); assert.deepEqual([t.st, t.hong, t.luot], ['ok', true, a.j.luot]); assert.match(t.db, /từ chối/);
    tu = false; const b = await lay(M); assert.ok(b.j.luot > a.j.luot); const c = await lay(M); assert.deepEqual([c.st, c.j.luot], [200, b.j.luot], 'đang chạy thì bấm nữa cũng theo đúng lượt đó'); await xong(M); t = await ttZ2(M); assert.deepEqual([t.luot, t.hong], [b.j.luot, undefined]); assert.match(t.db, /thêm 15 tin/);
    M.n.ttDB.luc -= 9e7; M.cat(); await doi(() => M.day.length === 3 && M.n.thong); assert.equal((await ttZ2(M)).db, undefined, 'quá một ngày thì thôi hiện');
  } finally { await M.tat(); }
});

/* ---------- Zalo 1, đi qua cổng của bot ---------- */
/** Bot giả có đường ống cho lệnh của điện thoại: câu trả lời và tín hiệu ghi vào data/ong.jsonl như bot thật */
const moBot = async (x, hong = () => false) => {
  const B = botGia(), data = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-')), z = await zaloGia({ toi: '555', ten: 'Chủ Nick Thử', nguoi: { 40001: 'An Vật Tư' } }), D = dienThoai(x), hoi = [], nk = []; let C, dut = false;
  const ghi = (cmd, d) => { fs.appendFileSync(path.join(B.dir, 'data', 'ong.jsonl'), JSON.stringify({ cmd, d, t: Date.now() }) + '\n'); C?.day({ k: 'mm_ong' }); };
  D.L.on('sync_event', e => dut || ghi(601, { data: { controls: [{ content: { act: e.act, data: e.data } }] } })); z.api.mmGid = ({ ds }) => D.api.decryptGlobalID(ds);
  z.api.mmOngGui = async ({ cmd, data }) => { if (cmd < 590 || cmd > 592) return; if (dut) throw new Error('Listener is not connected'); if (cmd === 590) { hoi.push(data.data.req); const y = hong(hoi.length, data.data.req); if (y) { dut = true; return y(); } } setTimeout(() => dut || ghi(cmd, { error_code: 0, data: { reqId: data.reqId } }), 2); D.L.sendRequest(cmd, 0, data.data).catch(() => {}); };
  C = await moCong(B.dir, z); const A = await dung({ data, bot: B.dir, port: 0, tele: null, claude: { co: false }, log: s => nk.push(String(s)), hoan: 0, nhip: 40, cong: { cho: 40, xa: 80 }, kin: { nghi: 1e8 } }), U = `http://127.0.0.1:${A.port}`; await A.xong; let ck = '';
  const goi = async (k, b) => { const r = await fetch(`${U}/api/${k}`, { method: b ? 'POST' : 'GET', headers: { cookie: ck, ...(b ? { 'content-type': 'application/json', 'x-mm': '1' } : {}) }, body: b && JSON.stringify(b) }); return { st: r.status, j: await r.json(), r }; }; ck = (await goi('vao', { mk: 'mat-khau-thu' })).r.headers.get('set-cookie').split(';')[0];
  await doi(() => A.nick.z1?.tt.st === 'ok'); const n = A.nick.z1; n.keoTuy = { ...D.tuy, cho: { ...CHO } }; n.nghiDut = 20; return { A, n, D, hoi, nk, goi, z, lay: () => goi('zalo/cu', { acc: 'z1', ngay: 3650 }), dem: () => A.kho.q("SELECT count(*) n FROM msg WHERE conv GLOB 'z1:0:50*'").get().n, cong: () => C, co: () => { dut = false; }, moLai: async () => { C = await moCong(B.dir, z); }, tat: async () => { await A.tat(); await C.tat(); fs.rmSync(data, { recursive: true, force: true }); fs.rmSync(B.dir, { recursive: true, force: true }); } };
};
test('Zalo 1: bot đứt nối với Zalo giữa chừng thì đợi bot nối lại rồi lấy tiếp trong cùng lượt', async () => {
  const M = await moBot(nhieuCuoc(70), k => k === 3 && (() => { M.cong().dut(); })); try {
    assert.equal((await M.lay()).st, 200); await doi(() => /đang đợi nối lại/.test(M.n.tt.db)); assert.equal(M.n.tt.chay, true); const st = (await M.goi('state')).j.accs.find(a => a.id === 'z1'); assert.match(st.tt.db, /đang đợi nối lại/); assert.equal(st.tt.chay, true); await ngu(100); assert.equal(M.hoi.length, 3, 'chưa nối lại thì không hỏi');
    M.co(); M.cong().noi(); await doi(() => !M.n.tt.chay); assert.match(M.n.tt.db, /Đã lấy thêm 210 tin/); assert.equal(M.dem(), 210); assert.deepEqual(M.hoi.map(r => r.queries.length), [1, 30, 30, 15, 25]); assert.ok(M.hoi.every(r => Buffer.byteLength(JSON.stringify(r.queries)) <= 3500));
  } finally { await M.tat(); }
});
test('Zalo 1: bot khởi động lại giữa chừng, mất cả cổng, thì cổng mở lại là lấy tiếp; đợi quá lâu thì báo', async () => {
  const M = await moBot(nhieuCuoc(40), (k, r) => (k === 2 || r.queries.length === 11) && (() => { M.cong().tat(); })); try {
    await M.lay(); await doi(() => /đang đợi nối lại/.test(M.n.tt.db)); await ngu(60); M.co(); await M.moLai(); await doi(() => !M.n.tt.chay); assert.match(M.n.tt.db, /Đã lấy thêm 120 tin/); assert.equal(M.dem(), 120);
    M.cong().dut(); await doi(() => M.n.tt.st === 'dut'); let r = await M.lay(); assert.deepEqual([r.st, r.j.loi], [409, DANGNOI]); M.cong().noi(); await doi(() => M.n.tt.st === 'ok'); r = (await M.goi('state')).j.accs.find(a => a.id === 'z1').tt; assert.match(r.db, /thêm 120 tin/); assert.ok(r.luot > 0);
    M.n.choDut = 300; M.hoi.length = 0; const t = Date.now(); await M.lay(); await doi(() => !M.n.tt.chay && M.n.tt.hong); assert.ok(Date.now() - t < 3000); assert.match(M.n.tt.db, /^Mất kết nối với Zalo giữa chừng/); assert.equal(M.n.dangDB, null); await M.moLai();
  } finally { await M.tat(); }
});
