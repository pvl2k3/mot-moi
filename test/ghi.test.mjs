// Bản ghi âm cuộc gọi: máy tính gửi lên, ghép vào dòng cuộc gọi, chuyển thành chữ hai bên. Nick giả, tiếng giả.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { EventEmitter } from 'node:events';
import { dung } from '../server.mjs';
import { May } from '../lib/may.mjs';
import { KHUC, boVong, dauWav, docWav, dungChu } from '../lib/ghi.mjs';

const HZ = 16000, PH = 6e4, ngu = ms => new Promise(r => setTimeout(r, ms));
const doi = async (f, ms = 8000) => { const t = Date.now(); for (;;) { const r = await f(); if (r) return r; if (Date.now() - t > ms) throw new Error('đợi quá lâu: ' + f); await ngu(20); } };
const AN = 'z2:0:40001', BINH = 'z2:0:40002'; let A, U, ck, data, L, mid = 100, noi;
/** Máy nghe giả: đoạn nào có tiếng thì thành một câu, tần số cho biết ai nói. Nén tiếng thì dùng ffmpeg thật. */
class MayGia extends May {
  constructor() { super({ mau: '', whisper: '' }); this.lan = 0; this.nghi = 0; } get coTieng() { return true; } get coAnh() { return false; } async nghe() { return ''; }
  async cau(f) {
    this.lan++; if (this.loiThu) throw this.loiThu; if (this.cham) await ngu(this.cham); const b = fs.readFileSync(f), w = docWav(b), n = (b.length - w.tu) / 2, W = HZ / 10, o = []; let c = null;
    for (let i = 0; i + W <= n; i += W) { let s = 0, z = 0, t = 0; for (let j = i; j < i + W; j++) { const v = b.readInt16LE(w.tu + j * 2); s += v * v; if ((v > 0) !== (t > 0)) z++; t = v; } const to = Math.sqrt(s / W) > 1500, a = i / HZ * 1000; if (to) { if (!c) o.push(c = { a, b: a + 100, z: [] }); c.b = a + 100; c.z.push(z * 5); } else c = null; }
    return o.map(({ a, b, z }) => { z.sort((x, y) => x - y); const hz = z[z.length >> 1]; return { a, b, s: hz < 600 ? 'giọng tôi hẹn thứ hai' : hz < 1500 ? 'giọng khách chốt giá cáp' : 'giọng lạ' }; });
  }
}
const may = new MayGia();
/** nói: [[kênh, từ giây, tới giây, tần số]] */
const wav = (giay, noi, loa = 0) => { const n = Math.round(giay * HZ), d = Buffer.alloc(n * 4); for (const [k, a, b, hz] of noi) for (let i = Math.round(a * HZ); i < b * HZ && i < n; i++) { const v = Math.sin(2 * Math.PI * hz * i / HZ) * 9000; d.writeInt16LE(Math.round(v), i * 4 + k * 2); if (loa && k === 1) d.writeInt16LE(Math.round(v * loa), i * 4); } return Buffer.concat([dauWav(HZ, 2, d.length), d]); };
const goi = async (k, b, h = { cookie: ck }) => { const r = await fetch(`${U}/api/${k}`, { method: b === undefined ? 'GET' : 'POST', headers: { ...h, ...(b === undefined ? {} : { 'content-type': 'application/json', 'x-mm': '1' }) }, body: b === undefined ? undefined : JSON.stringify(b) }); return { st: r.status, j: await r.json().catch(() => null), r }; };
const khuc = async (id, tu, b, ma = noi.m) => { const r = await fetch(`${U}/api/maytinh/khuc?id=${id}&tu=${tu}`, { method: 'POST', headers: { authorization: `Bearer ${ma}`, 'content-type': 'application/octet-stream', 'x-mm': '1' }, body: b }); return { st: r.status, j: await r.json().catch(() => null) }; };
const H = () => ({ authorization: `Bearer ${noi.m}` });
const guiLen = async (b, ts, o = {}) => { const id = randomUUID(), r = await goi('maytinh/mo', { id, ts, nay: Date.now(), dur: (b.length - 44) / 64, size: b.length, sha: createHash('sha256').update(b).digest('hex'), ...o }, H()); assert.equal(r.st, 200, JSON.stringify(r.j)); let k; for (let i = 0; i < b.length; i += KHUC) k = await khuc(id, i, b.subarray(i, i + KHUC)); assert.deepEqual(k.j, { co: b.length, xong: true }); return id; };
const dongGoi = (uid, giay, { di = 0, ts = Date.now() } = {}) => { const id = String(++mid); L.emit('message', { type: 0, threadId: uid, isSelf: !!di, data: { msgId: id, cliMsgId: `c${id}`, uidFrom: di ? '70000' : uid, dName: `Người ${uid}`, ts: String(ts), msgType: 'chat.recommended', content: { title: '', description: '', href: '', thumb: '', action: giay ? 'recommened.calltime' : 'recommened.misscall', params: JSON.stringify({ duration: giay, isCaller: di, calltype: 0 }) } } }); return doi(() => A.kho.q('SELECT r FROM msg WHERE id=?').get(`z2:${id}`)?.r); };
const xem = async (conv, r) => (await goi(`tin?id=${conv}&r=${r}`)).j.tin[0];

before(async () => {
  data = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-')); L = new EventEmitter(); L.start = () => L.emit('connected'); L.stop = () => {}; L.requestOldMessages = () => {};
  const san = { getOwnId: () => '70000', listener: L, fetchAccountInfo: async () => ({ profile: { displayName: 'Nick Phụ' } }), getAllFriends: async () => [{ userId: '40001', displayName: 'An Vật Tư' }, { userId: '40002', displayName: 'Bình Thầu Phụ' }], getAllGroups: async () => ({ gridVerMap: {} }), getGroupInfo: async () => ({ gridInfoMap: {} }), getCloudMessage: async () => ({ groupMsgs: [], hasMore: 0 }), getUserInfo: async () => ({ changed_profiles: {} }) };
  const api = new Proxy(san, { get: (o, k) => o[k] || (typeof k === 'string' && k !== 'then' ? async () => ({}) : undefined) });
  A = await dung({ data, bot: '', port: 0, tele: null, claude: { co: false }, may, log: () => {}, hoan: 0, nhip: 40, ghi: { tai: () => 0 }, zalo: async () => ({ LoginQRCallbackEventType: { QRCodeGenerated: 0, GotLoginInfo: 4 }, Zalo: class { async loginQR(o, cb) { cb({ type: 4, data: { cookie: [], imei: 'i', userAgent: 'u' } }); return api; } } }) });
  U = `http://127.0.0.1:${A.port}`; const z = A.nick.z2; z.nghiNhom = z.nghiAnh = 5; ck = (await goi('vao', { mk: 'mat-khau-thu' })).r.headers.get('set-cookie').split(';')[0];
  await goi('zalo/qr', { acc: 'z2', hieu: true }); await doi(() => z.tt.st === 'ok'); await doi(() => A.kho.conv(AN)); await doi(() => A.kho.conv(BINH));
});
after(async () => { await A.tat(); fs.rmSync(data, { recursive: true, force: true }); });

test('đọc đầu tệp wav, dựng chữ hai bên, bỏ tiếng vọng từ loa', () => {
  assert.deepEqual(docWav(dauWav(16000, 2, 10)), { hz: 16000, kenh: 2, tu: 44 }); assert.equal(docWav(Buffer.alloc(60)), null); assert.equal(docWav(Buffer.from('RIFF')), null);
  assert.equal(dungChu([[1, 5200, 6000, 'chào anh'], [0, 1000, 2000, 'alo'], [1, 6500, 7000, 'em nghe'], [0, 3_661_000, 3_662_000, 'vậy nha']]), '[0:01] Tôi: alo\n[0:05] Bên kia: chào anh em nghe\n[1:01:01] Tôi: vậy nha');
  const kia = [[1, 1000, 4000, 'mai anh giao cáp cho em lúc hai giờ']]; assert.deepEqual(boVong([[0, 1200, 4100, 'mai anh giao cáp cho em lúc 2 giờ'], [0, 1500, 3000, 'dạ được anh'], [0, 60_000, 62_000, 'mai anh giao cáp cho em']], kia).map(x => x[3]), ['dạ được anh', 'mai anh giao cáp cho em'], 'chỉ bỏ câu trùng trong cùng lúc');
});
test('thêm máy phải có mật khẩu, mã chỉ dùng để gửi bản ghi', async () => {
  assert.equal((await goi('ghi/may', { ten: 'PC', acc: 'z2', mk: 'sai-mat-khau' })).st, 400); const { st, j } = await goi('ghi/may', { ten: 'Máy ở nhà', acc: 'z2', mk: 'mat-khau-thu' }); assert.equal(st, 200); noi = JSON.parse(Buffer.from(j.noi, 'base64url')); assert.equal(noi.u, 'http://localhost:8787'); assert.match(noi.m, /^[\w-]{43}$/);
  assert.ok(!JSON.stringify(A.kho.q('SELECT v FROM kv').all()).includes(noi.m), 'máy chủ không giữ mã'); assert.ok(!JSON.stringify((await goi('state')).j).includes(noi.m));
  assert.equal((await goi('maytinh/chao', { ban: '1' }, {})).st, 401); assert.equal((await goi('maytinh/chao', { ban: '1' }, { authorization: `Bearer ${'x'.repeat(43)}` })).st, 401);
  assert.equal((await goi('maytinh/chao', { ban: '1.0', dang: true, cho: 2 }, H())).j.ten, 'Máy ở nhà'); const m = (await goi('state')).j.ghi.may[0]; assert.equal(m.dang, true); assert.equal(m.tre, 2); assert.equal(m.h, undefined);
  for (const k of ['state', 'ghi', `conv?id=${AN}`]) assert.equal((await goi(k, undefined, H())).st, 401, 'mã máy tính không đọc được gì'); assert.equal((await goi('maytinh/gi-do', {}, H())).st, 404);
});
test('bản ghi tự gắn vào cuộc gọi, chuyển thành chữ hai bên, tìm được', async () => {
  const ts = Date.now() - 60_000, b = wav(20, [[0, 1, 4, 440], [1, 6, 9, 880], [0, 12, 14, 440]]), id = await guiLen(b, ts); await doi(() => A.ghi.dong(id).st === 'cho'); assert.equal((await goi('state')).j.ghi.cho, 0, 'mới về thì chưa kêu');
  const r = await dongGoi('40001', 16, { ts: ts + 19_000 }); await doi(() => A.ghi.dong(id).st === 'ghep'); assert.equal(A.ghi.dong(id).r, r); await doi(() => A.ghi.dong(id).doc === 'ok');
  const m = await xem(AN, r); assert.deepEqual(m.ghi, [{ i: 0, dur: 20000, doc: 'ok', pt: 100 }]); assert.equal(m.chu, '[0:01] Tôi: giọng tôi hẹn thứ hai\n[0:06] Bên kia: giọng khách chốt giá cáp\n[0:12] Tôi: giọng tôi hẹn thứ hai', 'hai bên tách đúng dù bản cất đã trộn');
  const f = await fetch(`${U}/f/${r}/0`, { headers: { cookie: ck, range: 'bytes=0-99' } }); assert.equal(f.status, 206); assert.equal(f.headers.get('content-type'), 'audio/mp4'); assert.equal((await f.arrayBuffer()).byteLength, 100);
  assert.equal((await goi('search?q=chốt giá cáp')).j.tin[0].r, r); assert.ok(A.tep.dong(r, 0).size < b.length / 5, 'đã nén'); assert.deepEqual(fs.readdirSync(path.join(data, 'ghi')), [], 'không để lại bản gốc');
  assert.match(A.tro.than({ ...A.kho.q('SELECT m.*,c.name conv_name,c.acc,c.type FROM msg m JOIN conv c ON c.id=m.conv WHERE m.r=?').get(r) }), /lời trong cuộc gọi.*Bên kia: giọng khách chốt giá cáp/s);
});
test('dòng cuộc gọi về trước bản ghi, và chọn đúng giữa nhiều cuộc gọi', async () => {
  const t = Date.now() - 30 * PH, r1 = await dongGoi('40001', 60, { ts: t }), r2 = await dongGoi('40002', 45, { ts: t + 5 * PH, di: 1 }), nho = await dongGoi('40001', 0, { ts: t + 5 * PH - 10_000 }), ngan = await dongGoi('40001', 3, { ts: t + 5 * PH + 8000 });
  const id = await guiLen(wav(55, [[1, 20, 22, 880]]), t + 5 * PH - 55_000); await doi(() => A.ghi.dong(id).st === 'ghep'); assert.equal(A.ghi.dong(id).r, r2); for (const r of [r1, nho, ngan]) assert.equal((await xem(AN, r)).ghi, undefined);
  // Zalo ghi giờ lúc bắt đầu
  const r3 = await dongGoi('40002', 40, { ts: t + 12 * PH }), id3 = await guiLen(wav(50, []), t + 12 * PH - 8000); await doi(() => A.ghi.dong(id3).st === 'ghep'); assert.equal(A.ghi.dong(id3).r, r3); await doi(() => A.ghi.dong(id3).doc === 'khong'); assert.equal((await xem(BINH, r3)).chu, undefined);
});
test('tải lên từng khúc, đứt giữa chừng, sai nội dung, gửi lại lần hai', async () => {
  const b = wav(5, [[0, 1, 2, 440]]), id = randomUUID(), sha = createHash('sha256').update(b).digest('hex'), o = { id, ts: Date.now() - 9 * PH, nay: Date.now(), dur: 5000, size: b.length, sha }; assert.deepEqual((await goi('maytinh/mo', o, H())).j, { co: 0 });
  assert.deepEqual((await khuc(id, 0, b.subarray(0, 1000))).j, { co: 1000 }); assert.deepEqual((await khuc(id, 0, b.subarray(0, 1000))).j, { co: 1000 }, 'gửi trùng khúc thì máy chủ chỉ chỗ đúng'); assert.deepEqual((await goi('maytinh/mo', o, H())).j, { co: 1000 });
  assert.equal((await khuc(id, 1000, Buffer.concat([b.subarray(1000), Buffer.alloc(5)]))).st, 413); const co = (await goi('maytinh/mo', o, H())).j.co; assert.ok(co <= b.length); if (co < b.length) await khuc(id, co, b.subarray(co)); else await khuc(id, co, Buffer.alloc(0)); assert.deepEqual((await goi('maytinh/mo', o, H())).j, { co: b.length, xong: true });
  const id2 = randomUUID(); await goi('maytinh/mo', { ...o, id: id2, sha: 'a'.repeat(64) }, H()); assert.deepEqual((await khuc(id2, 0, b)).j, { co: 0 }, 'không khớp thì nhận lại từ đầu'); assert.ok(!fs.existsSync(path.join(data, 'ghi', `${id2}.wav`)));
  const x = Buffer.from('không phải tiếng '.repeat(20)), id3 = randomUUID(); await goi('maytinh/mo', { ...o, id: id3, size: x.length, sha: createHash('sha256').update(x).digest('hex') }, H()); assert.equal((await khuc(id3, 0, x)).st, 422);
  for (const sai of [{ size: 5e9 }, { sha: 'x' }, { id: '../../x' }, { ts: 0 }, { size: 10 }]) assert.equal((await goi('maytinh/mo', { ...o, id: randomUUID(), ...sai }, H())).st, 400, JSON.stringify(sai));
});
test('bản ghi không khớp cuộc gọi nào thì hiện trong danh sách, gắn tay, gỡ, xoá', async () => {
  const g = await doi(async () => (await goi('ghi')).j.ds[0]), r = await dongGoi('40002', 200, { ts: Date.now() - 200 * PH }); assert.equal(g.may, 'Máy ở nhà'); await ngu(150); assert.equal(A.ghi.dong(g.g).st, 'cho'); await doi(() => A.ghi.dong(g.g).doc === 'ok'); assert.match((await goi('ghi')).j.ds[0].chu, /Tôi: giọng tôi/);
  const nghe = await fetch(`${U}/h/${g.g}`, { headers: { cookie: ck } }); assert.equal(nghe.status, 200); assert.equal((await fetch(`${U}/h/${g.g}`)).status, 401); const gan = (await goi(`ghi/gan?g=${g.g}`)).j.ds; assert.ok(gan.some(m => m.r === r && m.ten === 'Bình Thầu Phụ'));
  assert.equal((await goi('ghi/ghep', { g: g.g, r })).st, 200); assert.match((await xem(BINH, r)).chu, /giọng tôi/); assert.equal((await goi('ghi/ghep', { g: g.g, r })).st, 409); assert.equal((await fetch(`${U}/h/${g.g}`, { headers: { cookie: ck } })).status, 404);
  assert.equal((await goi('ghi/go', { r, i: 0 })).st, 200); const m = await xem(BINH, r); assert.equal(m.ghi, undefined); assert.equal(m.chu, undefined); assert.equal(A.tep.dong(r, 0), undefined); assert.equal((await goi('search?q=giọng tôi hẹn')).j.tin.filter(x => x.r === r).length, 0, 'chữ cũng gỡ khỏi chỗ tìm');
  await ngu(150); assert.equal(A.ghi.dong(g.g).st, 'cho', 'đã gỡ bằng tay thì không tự gắn lại'); assert.equal((await goi('ghi/xoa', { g: g.g })).st, 200); assert.equal((await goi('ghi')).j.ds.length, 0); assert.deepEqual((await goi('maytinh/mo', { id: g.g }, H())).j.xong, true, 'xoá rồi thì máy tính không gửi lại');
});
test('gọi đi không ai nghe thì bỏ bản ghi', async () => {
  const t = Date.now() - 400 * PH; await dongGoi('40001', 0, { ts: t + 31_000, di: 1 }); const id = await guiLen(wav(30, []), t); await doi(() => A.ghi.dong(id).st === 'xoa'); assert.ok(!fs.existsSync(path.join(data, 'ghi', `${id}.m4a`)));
});
test('cuộc gọi dài: nghe từng đoạn, cắt ở chỗ im, không mất câu nào, tắt giữa chừng nghe tiếp được', async () => {
  const noi = []; for (let s = 5; s < 640; s += 20) noi.push([s % 40 === 5 ? 0 : 1, s, s + 12, s % 40 === 5 ? 440 : 880]); const t = Date.now() - 600 * PH, r = await dongGoi('40001', 645, { ts: t + 650_000 }), lan = may.lan;
  const id = await guiLen(wav(650, noi), t); await doi(() => A.ghi.dong(id).doc === 'ok', 60_000); assert.equal(may.lan - lan, 6, 'ba đoạn, mỗi đoạn hai bên'); const c = (await xem(AN, r)).chu.split('\n'); assert.equal(c.length, noi.length); c.forEach((l, i) => { const [k, a] = noi[i], [, p, s, ai] = /^\[(\d+):(\d+)\] (.+?):/.exec(l); assert.ok(Math.abs(p * 60 + Number(s) - a) <= 1, l); assert.equal(ai, k ? 'Bên kia' : 'Tôi'); });
});
test('máy nghe bận thì đợi, hỏng ba lần thì báo và cho bấm lại', async () => {
  may.loiThu = Object.assign(new Error('bận'), { st: 503 }); const t = Date.now() - 900 * PH, r = await dongGoi('40002', 9, { ts: t + 10_000 }), id = await guiLen(wav(10, [[1, 2, 5, 880]]), t); await ngu(300); assert.equal(A.ghi.dong(id).doc, ''); may.loiThu = new Error('hỏng'); await doi(() => A.ghi.dong(id).doc === 'loi'); assert.equal((await xem(BINH, r)).ghi[0].doc, 'loi');
  may.loiThu = null; assert.equal((await goi('ghi/chu', { r })).st, 200); await doi(() => A.ghi.dong(id).doc === 'ok'); assert.match((await xem(BINH, r)).chu, /Bên kia: giọng khách/);
});
test('máy nghe đang trục trặc thì bản ghi được để lại chứ không bị bỏ hẳn; đang nghe mà xoá thì không ghi lại chữ', async () => {
  let nghi = true; Object.defineProperty(may, 'nghiTieng', { get: () => nghi, configurable: true }); try {
    may.loiThu = new Error('máy nghe dừng'); const t = Date.now() - 950 * PH, lan = may.lan, a = await guiLen(wav(10, [[1, 2, 5, 880]]), t), b = await guiLen(wav(10, [[0, 2, 5, 440]]), t + 30 * PH); await doi(() => A.ghi.dong(b).st === 'cho'); await ngu(200); assert.equal(may.lan, lan, 'máy đang nghỉ thì không hỏi dồn');
    nghi = false; may.cau = async f => { nghi = true; return MayGia.prototype.cau.call(may, f); }; for (let i = 0; i < 4; i++) { const cu = may.lan; await doi(() => may.lan > cu); await doi(() => !A.ghi.dangNen); nghi = false; } delete may.cau; for (const x of [a, b]) assert.equal(A.ghi.dong(x).doc, '', 'không bị đánh dấu hỏng'); nghi = true; await ngu(100); assert.equal(A.ghi.hoan.size, 2, 'mỗi bản hai lần rồi nhường bản khác');
    may.loiThu = null; nghi = false; A.ghi.hoan.clear(); await doi(() => A.ghi.dong(a).doc === 'ok' && A.ghi.dong(b).doc === 'ok');
    may.cham = 250; const cu = may.lan, c = await guiLen(wav(10, [[1, 2, 5, 880]]), t - 60 * PH); await doi(() => may.lan > cu); assert.equal((await goi('ghi/xoa', { g: c })).st, 200); await doi(() => !A.ghi.dangNen); await ngu(100); const x = A.ghi.dong(c); assert.equal(x.st, 'xoa'); assert.equal(x.chu, null); assert.equal(x.doc, '');
  } finally { may.cham = 0; may.loiThu = null; delete may.cau; delete may.nghiTieng; }
});
test('tắt tự chuyển chữ, hẹn xoá tiếng, xoá tin thì bản ghi mất theo', async () => {
  await goi('ghi/set', { chu: false, giu: 30 }); const t = Date.now() - 40 * 864e5, r = await dongGoi('40001', 9, { ts: t + 10_000 }); const id = await guiLen(wav(10, [[1, 2, 5, 880]]), t); A.kho.q('UPDATE ghi SET ts=? WHERE id=?').run(t, id); await A.ghi.ghepHet(); await ngu(200); if (A.ghi.dong(id).st !== 'ghep') A.ghi.gan(A.ghi.dong(id), r); assert.equal(A.ghi.dong(id).doc, '');
  await A.ghi.don(); assert.equal(A.ghi.dong(id).st, 'ghep', 'chưa có chữ thì chưa xoá tiếng'); await goi('ghi/chu', { r }); await doi(() => A.ghi.dong(id).doc === 'ok'); const p = A.tep.dong(r, 0).path; await A.ghi.don(); assert.ok(!fs.existsSync(p)); const m = await xem(AN, r); assert.equal(m.ghi[0].het, 1); assert.match(m.chu, /giọng khách/); await goi('ghi/set', { chu: true, giu: 0 });
  const r2 = await dongGoi('40002', 9, { ts: Date.now() - 1000 * PH + 10_000 }), id2 = await guiLen(wav(10, [[0, 2, 5, 440]]), Date.now() - 1000 * PH); await doi(() => A.ghi.dong(id2).doc === 'ok'); const p2 = A.tep.dong(r2, 0).path; for (const f of A.kho.xoaHan(r2)) fs.rmSync(f); assert.equal(A.ghi.dong(id2), undefined); assert.ok(!fs.existsSync(p2));
});
test('bỏ máy thì mã hết dùng', async () => { const m = (await goi('state')).j.ghi.may[0]; assert.equal((await goi('ghi/may/bo', { id: m.id })).st, 200); assert.equal((await goi('maytinh/chao', {}, H())).st, 401); });
