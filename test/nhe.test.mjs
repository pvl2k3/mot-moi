// App phải nhẹ khi kho có hàng triệu tin: không hỏi Zalo dồn dập, không quét cả bảng tin ở những chỗ chạy liên tục
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Kho } from '../lib/kho.mjs';
import { NickZalo } from '../lib/zalo.mjs';
import { BanDoc } from '../lib/bandoc.mjs';
import { Soi } from '../lib/soi.mjs';
import { TheZalo } from '../lib/the-zalo.mjs';
import { TuXong } from '../lib/tu-xong.mjs';
import { Muc } from '../lib/muc.mjs';
import { Luu } from '../lib/luu.mjs';
import { Khoa } from '../lib/khoa.mjs';
import zlib from 'node:zlib';
import { backup, DatabaseSync } from 'node:sqlite';

const T = 1.78e12, cho = ms => new Promise(r => setTimeout(r, ms)), doi = async (f, ms = 3000) => { const h = Date.now() + ms; while (!f()) { if (Date.now() > h) throw new Error(`đợi quá lâu: ${f}`); await cho(5); } };
const moKho = t => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'mmnhe-')), kho = new Kho(path.join(d, 'k.db')); t.after(() => { kho.close(); fs.rmSync(d, { recursive: true, force: true }); }); kho.q("INSERT OR IGNORE INTO acc(id,kind,name) VALUES('z1','zalo','Zalo 1'),('z2','zalo','Zalo 2')").run(); return kho; };
let so = 0; const tin = (kho, acc, type, zid, uid, ts, o = {}) => { const conv = kho.setConv({ acc, zid, type, name: `Cuộc ${zid}` }); return kho.add({ id: `${acc}:${++so + 1e6}`, conv, ts, uid, who: uid ? `Người ${uid}` : '', self: !uid, kind: 'text', text: `tin ${so}`, ...o }); };

test('Zalo báo hỏi nhiều quá thì nghỉ, không hỏi dồn, hết giờ nghỉ mới hỏi tiếp và không bỏ sót ai', async t => {
  const kho = moKho(t), log = [], goi = []; let chan = 2; const n = Object.assign(Object.create(NickZalo.prototype), { kho, acc: 'z1', uid: '1', log: x => log.push(x), nghiAnh: 1, nghiHoi: 1, nghiNghen: 60 });
  n.api = { getUserInfo: async b => { goi.push({ luc: Date.now(), n: b.length }); if (chan-- > 0) throw new Error('Vượt quá số request cho phép'); return { changed_profiles: Object.fromEntries(b.map(u => [u, { userId: u, displayName: `Tên ${u}`, avatar: `https://x/${u}.jpg` }])) }; } };
  const L = Array.from({ length: 120 }, (_, i) => String(500000 + i)); n.xinAnh(L); await doi(() => goi.length === 1 && !n.dangAnh); for (let i = 0; i < 20; i++) n.xinAnh([L[i], String(900000 + i)]); await cho(40); assert.equal(goi.length, 1, 'đang nghỉ mà vẫn hỏi');
  await doi(() => goi.length === 2); assert.ok(goi[1].luc - goi[0].luc >= 115, 'nghỉ chưa đủ'); await doi(() => goi.length >= 5 && !n.canAnh.size && !n.dangAnh, 5000); assert.ok(goi[2].luc - goi[1].luc >= 230, 'bị lần nữa phải nghỉ lâu hơn');
  for (const u of L) assert.equal(kho.coAnh('z1', 'u', u), true, u); assert.equal(kho.tenOf('z1', L[7]), `Tên ${L[7]}`); assert.equal(log.filter(x => /hỏi nhiều quá/.test(x)).length, 2); assert.equal(n.luiAnh, 0);
});

test('Sau khi lấy tin cũ chỉ hỏi ảnh những người nhắn gần đây', t => {
  const kho = moKho(t), n = Object.assign(Object.create(NickZalo.prototype), { kho, acc: 'z1', uid: '1' });
  kho.tx(() => { for (let g = 0; g < 200; g++) for (let i = 0; i < 80; i++) tin(kho, 'z1', 1, `g${g}`, String(1e6 + g * 100 + i), T - g * 1e6 - i); tin(kho, 'z1', 1, 'g0', '', T + 1); }); kho.tinhLai('z1'); kho.setAnh('z1', 'u', String(1e6), '');
  const L = n.nguoiGan(); assert.equal(L.length, 400); assert.ok(!L.includes(String(1e6)), 'đã có rồi'); assert.ok(L.includes(String(1e6 + 5))); assert.ok(!L.includes(String(1e6 + 70)), 'chỉ 60 tin cuối'); assert.ok(L.every(u => Number(u) < 1e6 + 700), 'cuộc mới nhất trước');
});

test('Bản đọc trên Telegram: tin mới của nick khác không làm quét lại, tin mới của nick này không sót', t => {
  const kho = moKho(t), d = new BanDoc({ kho, tele: () => null, cua: () => true, log() {} }); kho.tx(() => { for (let i = 0; i < 50; i++) tin(kho, 'z1', 0, '700', '700', T + i); for (let i = 0; i < 9; i++) tin(kho, 'z2', 0, '800', '800', T + i); });
  const het = d.chuaChep('z2', 0); assert.equal(het.length, 9); assert.deepEqual(het.map(m => m.ts), Array.from({ length: 9 }, (_, i) => T + i)); d.ghi(het, 5); assert.equal(d.chuaChep('z2', 0).length, 0);
  const dinh = kho.q('SELECT max(r) r FROM msg').get().r; kho.tx(() => { for (let i = 0; i < 30; i++) tin(kho, 'z1', 0, '700', '700', T + 100 + i); tin(kho, 'z2', 0, '800', '800', T + 200); }); assert.equal(d.chuaChep('z2', dinh).length, 1); assert.equal(d.chuaChep('z2', 0).length, 1); assert.deepEqual([d.tt('z2').n, d.tt('z2').xong], [10, 9]);
  const kh = s => kho.db.prepare(`EXPLAIN QUERY PLAN ${s}`); for (const [s] of kho.c) if (/FROM (msg m CROSS|conv c CROSS)/.test(s)) assert.ok(!kh(s).all(...Array(s.split('?').length - 1).fill(0)).some(x => /SCAN (m|msg)\b/.test(x.detail)), s);
});

test('Số ảnh đã đọc chữ đếm ở nền, hỏi thì trả ngay', async t => {
  const kho = moKho(t), s = new Soi({ kho, may: { coAnh: true, coTieng: true }, log() {} }); kho.tx(() => { for (let i = 0; i < 30; i++) { const r = tin(kho, 'z1', 0, '700', '700', T + i, { kind: i % 3 ? 'photo' : 'voice', x: {} }); kho.q("INSERT INTO tep(r,i,st) VALUES(?,0,?)").run(r, i % 10 ? 'ok' : 'cho'); if (i < 15) kho.q("INSERT INTO ocr(r,i,st,kq,ts) VALUES(?,0,'ok','{}',1)").run(r); } });
  const g = s.demAnh.bind(s); s.demAnh = () => g(7); assert.equal(s.thongKe().tong, undefined, 'chưa đếm xong thì không bắt trang đợi'); await doi(() => s.thongKe().tong >= 0); const q = (d, w) => kho.q(`SELECT count(*) n FROM msg m JOIN tep t ON t.r=m.r WHERE m.kind='photo' AND t.st='ok'${w}`).get().n; assert.equal(s.thongKe().tong, q(0, '')); assert.equal(s.thongKe().doc, q(0, ' AND m.r IN (SELECT r FROM ocr)')); await g(400); assert.equal(s.soAnh.tong, q(0, ''));
});

test('Đọc chữ trong ảnh cũ ban đêm: đi từ bảng tệp, lùi dần, không bỏ sót, hết thì nghỉ', async t => {
  const kho = moKho(t), soi = Object.assign(Object.create(Soi.prototype), { kho }), co = [], nay = Date.now();
  for (let i = 0; i < 3000; i++) { const r = tin(kho, 'z1', 1, 'g1', '7', nay - 40 * 864e5 - i * 1000, { kind: 'photo', text: '' }); if (i % 30 === 0) { kho.q("INSERT INTO tep(r,i,st) VALUES(?,0,'ok')").run(r); co.push(r); } }
  const moi = tin(kho, 'z1', 1, 'g1', '7', nay - 1000, { kind: 'photo', text: '' }); kho.q("INSERT INTO tep(r,i,st) VALUES(?,0,'ok')").run(moi);
  assert.deepEqual(await soi.anhCho(false, 40), [moi], 'ban ngày chỉ ảnh hai ngày gần đây');
  const xong = r => kho.q("INSERT OR REPLACE INTO ocr(r,i,st,ts) VALUES(?,0,'ok',1)").run(r), thay = []; let lan = 0; for (;;) { const l = await soi.anhCho(true, 40); if (!l.length && soi.hetCu > 0) break; assert.ok(++lan < 12); assert.ok(l.length <= 40); l.forEach((r, i) => { if (lan === 1 && i > 30) return; xong(r); thay.push(r); }); }
  assert.deepEqual([...new Set(thay)].sort((a, b) => a - b), [...co, moi].sort((a, b) => a - b), 'lượt đầu dừng giữa chừng, lượt sau vẫn quay lại lấy đủ'); assert.equal(thay[0], moi);
  const lenh = []; const q = kho.q; kho.q = s => { lenh.push(s); return q.call(kho, s); }; await soi.anhCho(true, 40); delete kho.q; assert.ok(lenh.length && !lenh.some(s => /FROM tep WHERE r</.test(s)), 'đã hết ảnh cũ thì không dò lại');
});

test('Nhập lại tin đã có: thiếu gì bù nấy, đủ rồi thì không ghi gì', t => {
  const kho = moKho(t), conv = kho.setConv({ acc: 'z1', zid: 'g9', type: 1, name: 'Nhóm' }), m = { id: 'z1:9', conv, ts: T, uid: '5', kind: 'photo', text: '', x: { url: 'https://x/a.jpg' } }, doi = () => kho.q('SELECT total_changes() n').get().n, xem = () => { const { tg, reply, who } = kho.q("SELECT tg,reply,who FROM msg WHERE id='z1:9'").get(); return [tg, reply && JSON.parse(reply), who]; };
  assert.ok(kho.add(m)); assert.deepEqual(xem(), [null, null, '']); kho.add({ ...m, tg: 77 }); assert.deepEqual(xem(), [77, null, '']); kho.add({ ...m, who: 'An', reply: { who: 'B', text: 'c' } }); assert.deepEqual(xem(), [77, { who: 'B', text: 'c' }, 'An']);
  const n = doi(); assert.equal(kho.add({ ...m, tg: 78, who: 'Khác', reply: { who: 'D', text: 'e' } }), null); assert.equal(doi(), n, 'vẫn ghi'); assert.deepEqual(xem(), [77, { who: 'B', text: 'c' }, 'An']);
});

test('Thẻ Zalo: mở lại app thì dò tiếp từ chỗ cũ, thẻ đang chờ đọc không bị quên', async t => {
  const kho = moKho(t), the = o => tin(kho, 'z1', 1, 'g1', '7', T + so, { kind: 'other', text: 'Thẻ', x: { zi: 'https://zalo.me/x', ...o } }), mo = () => { const X = new TheZalo({ kho, log() {} }); X.doc = async (r, d) => { hoi.push(r); if (hong.has(r)) { d.at = Infinity; return false; } X.doi.delete(r); return true; }; return X; };
  const hoi = [], hong = new Set(); for (let i = 0; i < 300; i++) tin(kho, 'z1', 1, 'g1', '7', T + i); const a = the(); hong.add(a); for (let i = 0; i < 500; i++) tin(kho, 'z1', 1, 'g1', '7', T + i); const b = the(); for (let i = 0; i < 300; i++) tin(kho, 'z1', 1, 'g1', '7', T + i);
  await mo().nen(); assert.deepEqual(hoi, [a, b]); assert.equal(kho.get('thezalo.moc'), a - 1, 'còn thẻ chờ thì mốc dừng ngay trước nó');
  hoi.length = 0; hong.clear(); const Y = mo(); assert.equal(Y.moc, a - 1); await Y.nen(); assert.ok(hoi.includes(a), 'mở lại phải đọc nốt thẻ đang chờ'); assert.equal(kho.get('thezalo.moc'), kho.q('SELECT max(r) r FROM msg').get().r);
  hoi.length = 0; const c = the(); await mo().nen(); assert.deepEqual(hoi, [c]);
});

test('Dò việc đã xong: tìm tin mới nhất đã yên bằng cách đi ngược từ cuối, không xếp lại cả bảng', async t => {
  const kho = moKho(t); let r = 0; for (let i = 0; i < 400; i++) r = tin(kho, 'z1', 1, 'g1', '', T + i * 1000); for (let i = 0; i < 5; i++) tin(kho, 'z1', 1, 'g1', '7', T + 9e6 + i); kho.db.exec('UPDATE conv SET quiet=1'); const L = []; const q = kho.q; kho.q = s => { L.push(s); return q.call(kho, s); };
  const x = Object.assign(Object.create(TuXong.prototype), { kho, nay: () => T + 9e6 + 1000, viec: { mo: () => [{ id: 'a', src: [] }] }, claude: { co: true }, log: m => assert.fail(m), lan: 0, han: 0, hoan: new Map(), yen: 6e5 }); assert.equal(x.bat, true); assert.equal(await x.quet(0), 0); delete kho.q; assert.equal(kho.get('xong.r'), r);
  const S = L.filter(s => /SELECT (r|min\()/.test(s) && /FROM msg/.test(s)); assert.equal(S.length, 2); for (const s of S) assert.ok(!kho.db.prepare(`EXPLAIN QUERY PLAN ${s}`).all(1).some(p => /TEMP B-TREE/.test(p.detail) || p.detail === 'SEARCH msg'), s);
});

test('Soát hồ sơ nhiều việc: nhường máy giữa các lượt tìm, app không đứng một mạch', async t => {
  const kho = moKho(t); for (let i = 0; i < 50; i++) tin(kho, 'z1', 1, 'g1', '', T + i * 1000); let tim = 0, lien = 0, dai = 0; const g = kho.timTin; kho.timTin = o => { tim++; dai = Math.max(dai, ++lien); return g.call(kho, o); };
  const V = Array.from({ length: 12 }, (_, i) => ({ id: `bot:${i}`, title: `Chốt giá Sao Xanh và hoá đơn Mộc Trà đợt ${i}, mã KHU7.${10 + i}`, st: 'mo', src: [], due: '', created: T })), x = Object.assign(Object.create(TuXong.prototype), { kho, nay: () => T + 9e6, viec: { mo: () => V, dong: () => [], mot: id => V.find(v => v.id === id) }, claude: { hoi: async () => { throw new Error('không có gì để hỏi'); } } });
  let chay = true; (async () => { while (chay) { lien = 0; await new Promise(r => setImmediate(r)); } })(); await x.xet(V.map(v => v.id)).catch(() => {}); chay = false; assert.ok(tim >= 14 && tim < 24, `tên trùng nhau thì tìm một lần: ${tim}`); assert.ok(dai <= 2, `nhiều nhất hai lượt tìm liền nhau: ${dai}`);
});

test('Ảnh gửi chung một lượt có cùng mã bộ, ảnh gửi lẻ thì không; tin quá cũ thì để trống', t => {
  const kho = moKho(t), p = o => ({ href: 'https://x/a.jpg', params: JSON.stringify(o) }), anh = (goc, x = {}) => { const r = tin(kho, 'z1', 0, '5', '5', T + so, { kind: 'photo', text: '', x }); if (goc) kho.setGoc(r, { cli: '1', type: 'chat.photo', c: goc }); return r; };
  const L = [[p({ width: 9, group_layout_id: 17, id_in_group: 0, total_item_in_group: 2 }), '17'], [p({ group_layout_id: 17, id_in_group: 1, total_item_in_group: 2 }), '17'], [p({ width: 9 }), 0], [{ params: '{hỏng' }, undefined], [null, undefined], [p({ width: 9 }), 'a123', { bo: 'a123' }], [null, 0, { bo: 0 }], [{ href: 'x', params: '' }, 0], [{ params: { group_layout_id: 'k9' } }, 'k9']];
  const rs = L.map(([goc, , x]) => anh(goc, x)), by = Object.fromEntries(kho.tin('z1:0:5').map(m => [m.r, m.bo])); assert.deepEqual(rs.map(r => by[r]), L.map(x => x[1]));
});

test('Hàng đợi đọc chữ trong ảnh: vạn ảnh hai ngày qua chỉ xem một lần, ảnh mới tải xong hay vừa đổi vẫn vào hàng', async t => {
  const kho = moKho(t), soi = new Soi({ kho, may: {}, log() {} }), nay = Date.now(), anh = (i, st, doc) => { const r = tin(kho, 'z1', 1, 'g1', '7', nay - i * 1000, { kind: 'photo', text: '' }); if (st) kho.q('INSERT INTO tep(r,i,st) VALUES(?,0,?)').run(r, st); if (doc) kho.q("INSERT INTO ocr(r,i,st,ts) VALUES(?,0,'ok',1)").run(r); return r; };
  let cu; kho.tx(() => { for (let i = 0; i < 4000; i++) { const r = anh(i + 10, 'ok', true); if (i === 3999) cu = r; } }); const cho1 = anh(5, 'cho');
  let lien = 0, dai = 0, chay = true; const q = kho.q; (async () => { while (chay) { lien = 0; await new Promise(r => setImmediate(r)); } })(); kho.q = s => { const c = q.call(kho, s); return { get: (...a) => { dai = Math.max(dai, ++lien); return c.get(...a); }, all: (...a) => c.all(...a), run: (...a) => c.run(...a) }; };
  assert.deepEqual(await soi.anhCho(false, 40), []); assert.ok(dai <= 260, `xem liền ${dai} ảnh không nhường máy`); let dem = 0; const dq = kho.q; kho.q = s => { const c = dq(s); return { ...c, get: (...a) => { dem++; return c.get(...a); } }; };
  assert.deepEqual(await soi.anhCho(false, 40), []); assert.ok(dem <= 4, `lượt sau vẫn hỏi lại ${dem} lần`); chay = false; delete kho.q;
  kho.q("UPDATE tep SET st='ok' WHERE r=?").run(cho1); const moi = anh(1, 'ok'); assert.deepEqual(await soi.anhCho(false, 40), [moi, cho1]); assert.deepEqual(await soi.anhCho(false, 1), [moi]);
  kho.q('DELETE FROM ocr WHERE r=?').run(cu); assert.deepEqual(await soi.anhCho(false, 40), [moi, cho1]); kho.emit('quen', cu); assert.deepEqual(await soi.anhCho(false, 40), [moi, cho1, cu], 'ảnh bot vừa đổi thì đọc lại');
  soi.daSoi = new Set([...soi.daSoi, ...Array.from({ length: 9000 }, (_, i) => 1e9 + i)]); await soi.anhCho(false, 40); assert.ok(soi.daSoi.size < 4100, 'ảnh quá hai ngày thì quên đi');
});

test('Thả cảm xúc vào tin chỉ biết mã phụ: tìm đúng tin trong đúng cuộc, không dò cả kho', t => {
  const kho = moKho(t), n = Object.assign(Object.create(NickZalo.prototype), { kho, acc: 'z1', uid: '1' }), cx = r => kho.q('SELECT uid,icon FROM cx WHERE r=?').all(r).map(x => ({ ...x })), nay = 1.7e12;
  const dat = (acc, type, zid, ts, cli) => { const r = tin(kho, acc, type, zid, '700', ts); kho.setGoc(r, { cli: String(cli), type: 'webchat' }); return r; };
  const a = dat('z1', 1, 'g1', nay + 900, nay), khac = dat('z1', 1, 'g2', nay + 900, nay), nick2 = dat('z2', 1, 'g1', nay + 900, nay), rieng = dat('z1', 0, '700', nay + 40_000, nay + 7), chep = kho.add({ id: `z1:c${nay + 9}`, conv: 'z1:0:700', ts: nay + 5, uid: '', self: true, who: '', kind: 'text', text: 'chép từ điện thoại' });
  const bao = (nhom, zid, cli, o = {}) => n.nhanCx({ data: { uidFrom: '700', dName: 'Hoa', ts: String(nay + 1e5), content: { rIcon: '/-heart', rType: 5, rMsg: [{ gMsgID: '55', cMsgID: cli }] } }, isGroup: nhom, threadId: zid, isSelf: false, ...o }, true);
  const nghe = []; kho.on('sua', e => nghe.push(e.r)); bao(true, 'g1', nay); assert.equal(cx(a).length, 1); assert.equal(cx(khac).length, 0); assert.equal(cx(nick2).length, 0); bao(false, '700', String(nay + 7)); assert.equal(cx(rieng).length, 1); bao(false, '700', nay + 9); assert.equal(cx(chep).length, 1); assert.deepEqual(nghe, [a, rieng, chep]);
  const truoc = kho.q('SELECT count(*) n FROM cx').get().n; for (const c of [nay + 1, '0', 'abc', '', null, 12, '99999999999999999']) bao(true, 'g1', c); assert.equal(kho.q('SELECT count(*) n FROM cx').get().n, truoc); assert.equal(nghe.length, 3);
  const kh = [...kho.c.keys()].filter(s => /g\.cli=/.test(s)); assert.ok(kh.length); for (const s of kh) { const p = kho.db.prepare(`EXPLAIN QUERY PLAN ${s}`).all('z1:1:g1', 1, 2, 'x').map(x => x.detail).join('|'); assert.ok(!/SCAN/.test(p), p); assert.match(p, /ts>\? AND ts<\?/); }
});

test('Lọc người gửi trong kho ảnh của một cuộc: đi thẳng theo cuộc, không đọc ảnh của mọi cuộc', t => {
  const kho = moKho(t); new Muc({ kho }); const p = s => kho.db.prepare(`EXPLAIN QUERY PLAN ${s}`).all(...Array(s.replace("'?'", '').split('?').length - 1).fill(0)).map(x => x.detail).join('|');
  for (const s of ["SELECT CASE WHEN self=1 THEN '~' WHEN who='' THEN '?' ELSE who END k,count(*) n,max(r) r FROM timmon m WHERE m.loai=? AND m.conv=? AND m.kieu<>'gif' GROUP BY 1 ORDER BY n DESC LIMIT 300", 'SELECT (m.ts+25200000)/86400000 k,count(*) n FROM timmon m WHERE m.loai=? AND m.conv=? GROUP BY 1']) assert.match(p(s), /COVERING INDEX timmon_cn \(conv=\? AND loai=\?\)/);
  assert.ok(!kho.q("SELECT 1 FROM sqlite_master WHERE name='timmon_c'").get());
});

test('Nhật ký lúc app đứng: đếm được kho chạy mấy câu, câu nào lâu nhất, kể cả lệnh chốt giao dịch', t => {
  const kho = moKho(t); kho.layNhip(); assert.deepEqual(kho.layNhip(), { n: 0, ms: 0, lau: 0, sql: '' }); kho.tx(() => { kho.q('SELECT 1').get(); }); const h = kho.layNhip(); assert.equal(h.n, 3); assert.ok(h.ms >= h.lau && h.lau > 0 && h.sql);
  const bao = []; kho.on('cham', e => bao.push(e.sql)); kho.nguongCham = -1; kho.db.exec('SELECT 2'); kho.nguongCham = 250; assert.deepEqual(bao, ['SELECT 2']);
});

test('Bản mới thêm bảng sau khi phần lưu trữ đã mở: vẫn chụp lại cả kho ngay lần đầu, không đợi tới lần khởi động sau', async t => {
  const kho = moKho(t), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mmcot-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true })); kho.set('luu.kenh', 'x'); kho.set('luu.ai', 'x'); kho.set('luu.ro', true); const mo = () => new Luu({ kho, khoa: new Khoa(dir), dir, log() {} }), chup = L => L.hang().filter(x => x.loai === 'db').length;
  const L1 = mo(); await L1.nhip(); assert.equal(chup(L1), 1); for (const x of L1.hang()) fs.rmSync(x.path); L1.tat(); for (const x of L1.hang()) fs.rmSync(x.path);
  const L2 = mo(); await L2.nhip(); assert.equal(chup(L2), 0, 'không có gì mới thì không chụp lại'); L2.tat(); for (const x of L2.hang()) fs.rmSync(x.path);
  const L3 = mo(); kho.db.exec('CREATE TABLE bangmoi(k TEXT PRIMARY KEY)'); await L3.nhip(); assert.equal(chup(L3), 1); for (const x of L3.hang()) fs.rmSync(x.path); await L3.nhip(); assert.equal(chup(L3), 0, 'chỉ chụp lại một lần'); L3.tat();
});

test('Kho bị ghi dồn thì nhật ký lấy ra từng khúc, ghép lại vẫn dựng đúng như thật, sắp tắt cũng không mất', async t => {
  const kho = moKho(t), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mmnk-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true })); kho.q("INSERT INTO acc(id,kind,name) VALUES('f1','mess','Mess')").run(); kho.set('luu.kenh', 'x'); kho.set('luu.ai', 'x');
  kho.tx(() => { for (let i = 0; i < 400; i++) tin(kho, 'z1', 1, 'g1', '700', T + i); for (let i = 0; i < 20; i++) tin(kho, 'f1', 0, '901', '901', T + i, { text: 'chuyện nhà' }); });
  const L = new Luu({ kho, khoa: new Khoa(dir), dir, log() {} }), f = path.join(dir, 'x.db3'); L.canAnh = false; await backup(kho.db, f); L.batPhien(); const d = new DatabaseSync(f); t.after(() => { try { d.close(); } catch { /* đã đóng */ } });
  const ap = () => { for (const h of L.hang()) { const J = JSON.parse(zlib.gunzipSync(fs.readFileSync(h.path))); assert.ok(!/chuyện nhà/.test(Object.values(J.cs).map(x => Buffer.from(x, 'base64').toString('utf8')).join())); for (const cs of Object.values(J.cs)) d.applyChangeset(Buffer.from(cs, 'base64')); fs.rmSync(h.path); } }, khop = ten => { for (const b of ['msg', 'conv']) { const c = `SELECT * FROM ${b} WHERE ${b === 'msg' ? 'conv' : 'id'} NOT GLOB 'f*' ORDER BY 1`; assert.deepEqual(d.prepare(c).all(), kho.db.prepare(c).all(), `${ten}: ${b}`); } };
  L.gomNk(1e6); assert.equal(L.gom.size, 0, 'ít thay đổi thì để đó'); let k = 0; for (let v = 0; v < 6; v++) { kho.tx(() => { for (const { r } of kho.q("SELECT r FROM msg WHERE conv='z1:1:g1' ORDER BY r").all()) kho.q('UPDATE msg SET text=? WHERE r=?').run(`sửa ${v}`, r); for (let i = 0; i < 30; i++) { tin(kho, 'z1', 1, 'g1', '700', T + 1000 + v * 100 + i); tin(kho, 'f1', 0, '901', '901', T + 500 + v * 100 + i, { text: 'chuyện nhà' }); } kho.q("DELETE FROM msg WHERE r=(SELECT min(r) FROM msg WHERE conv='z1:1:g1')").run(); }); L.gomNk(300); if (L.gom.get('msg')?.length > k) k = L.gom.get('msg').length; }
  assert.ok(k >= 5, `chỉ có ${k} khúc`); assert.equal(await L.ghiNk(false), true); assert.equal(L.gomTo, 0); assert.equal(L.hang().length, 1); ap(); khop('nhiều khúc');
  kho.q("UPDATE msg SET text='trước khi tắt' WHERE conv='z1:1:g1' AND ts%2=0").run(); const p = L.ghiNk(false); kho.q("UPDATE msg SET text='sát lúc tắt' WHERE conv='z1:1:g1' AND ts%3=0").run(); L.tat(); assert.equal(kho.get('luu.sach'), true); assert.equal(L.hang().length, 2, 'khúc đang nén cũng phải nằm trên đĩa'); await p; ap(); khop('lúc tắt');
});

test('Đồng bộ Telegram định kỳ chỉ tính lại cuộc có tin mới; tìm tệp trùng thì đi từ bảng tệp', () => {
  const tg = fs.readFileSync(new URL('../lib/tg.mjs', import.meta.url), 'utf8'), ds = tg.slice(tg.indexOf('async napDS('), tg.indexOf('async napMoi(')); assert.ok(!/tinhLai\(acc\)/.test(ds)); assert.match(fs.readFileSync(new URL('../lib/tep.mjs', import.meta.url), 'utf8'), /FROM tep t CROSS JOIN msg m ON m\.r=t\.r WHERE t\.st='ok' AND t\.i=0 AND t\.size=\?/);
});
