import test from 'node:test';
import assert from 'node:assert/strict';
import dgram from 'node:dgram';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import WebSocket from 'ws';
import { DuongRieng, DuongTieng, GhiHai, HZ, KHUNG, mayTieng } from '../lib/goi-noi.mjs';
import { mayGia, not, song } from './goi/gia-may.mjs';

const ngu = ms => new Promise(r => setTimeout(r, ms)), PHIEN = 'phien-thu-cua-cuoc-goi-0123456789-abcdefghij', D = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-goi-')); test.after(() => fs.rmSync(D, { recursive: true, force: true }));
const o = (m, x = {}) => ({ goi: true, so: 1234567890, minh: 111222333, ho: 444555666, phien: PHIEN, may: m.map(y => y.dc), noiBo: true, moc: { doiThem: 80, thuLai: 60 }, ...x });
const thu = d => { const l = []; d.on('pcm', p => l.push(...p)); return l; };
const docWav = p => { const b = fs.readFileSync(p); assert.equal(b.toString('latin1', 0, 4), 'RIFF'); const n = b.readUInt32LE(40) / 4; assert.equal(b.length, 44 + n * 4); const k = [new Int16Array(n), new Int16Array(n)]; for (let i = 0; i < n; i++) { k[0][i] = b.readInt16LE(44 + i * 4); k[1][i] = b.readInt16LE(46 + i * 4); } return k; };

test('chỉ nhận máy chủ chuyển tiếng có địa chỉ công khai', () => { assert.equal(mayTieng('49.213.118.10:4200').k, '49.213.118.10:4200'); for (const x of ['127.0.0.1:4200', '10.0.0.1:4200', '192.168.1.1:4200', '172.16.0.1:1', '169.254.1.1:9', '100.64.0.1:4200', '192.0.0.8:4200', '198.18.0.1:4200', '240.0.0.1:4200', '49.213.118.10:0', '49.213.118.999:42', 'zalo.me:4200', '', null, '[2001:db8::1]:4200']) assert.equal(mayTieng(x), null, String(x)); assert.throws(() => new DuongTieng(o([], { may: ['127.0.0.1:4200'], noiBo: false }))); assert.throws(() => new DuongTieng(o([], { may: ['127.0.0.1:4200'], phien: 'ngắn' }))); });

test('chọn máy trả lời nhanh, tiếng hai chiều nghe đúng nốt, gói báo đều đặn', async () => {
  const a = await mayGia({ phien: PHIEN, uidKia: 444555666, ve: 77, tre: 40 }), b = await mayGia({ phien: PHIEN, uidKia: 444555666, ve: 88 }), c = await mayGia({ phien: PHIEN, uidKia: 1, im: true }), d = new DuongTieng(o([a, b, c], { moc: { doiThem: 120, thuLai: 500, ping: 300, bao: 200, dau8: 50 } })), nghe = thu(d);
  const m = await d.mo(); assert.equal(m.may, b.dc); assert.equal(m.duoc, 2); assert.match(m.diaChi, /^127\.0\.0\.1\|\d+$/); assert.deepEqual(a.xin[0], { lenh: 11, uid: 111222333, so: 1234567890, ho: 444555666, phien: PHIEN }); await ngu(400); assert.ok(a.ping >= 1 && b.ping >= 1, 'giữ đường trong lúc đổ chuông');
  assert.equal(d.chay(a.dc), a.dc); await ngu(30); assert.deepEqual(b.het, [1234567890]); a.noi(440); for (let i = 0; i < 60; i++) { d.noi(song(700, i)); await ngu(20); } a.thoi();
  assert.ok(nghe.length > HZ * 0.9, String(nghe.length)); assert.ok(not(nghe, 440, 6400) > 0.3); assert.ok(not(nghe, 700, 6400) < 0.02); assert.ok(a.nghe.length >= 59 * KHUNG); assert.ok(not(a.nghe, 700, 6400) > 0.3); assert.equal(a.la, 0);
  assert.ok(a.chuyen.some(([p]) => p === 8)); assert.ok(a.chuyen.some(([p, t]) => p === 10 && t.readUInt32LE(16) > 0)); assert.ok(a.bao.some(x => x[1] === 205)); const sr = a.bao.findLast(x => x[1] === 200); assert.equal(sr.length, 64); assert.equal(sr.readUInt32BE(28), 444555666); assert.equal(sr[32], 0, 'không mất gói'); assert.notEqual(sr.readUInt32BE(44), 0, 'nhớ giờ gói báo của bên kia');
  const tk = d.dong(); assert.equal(tk.gui, 60); assert.equal(tk.xau, 0); assert.equal(tk.mat, 0); await ngu(30); assert.deepEqual(a.het, [1234567890]); for (const x of [a, b, c]) x.dong();
});
test('không máy nào trả lời, bị từ chối, tắt giữa chừng', async () => {
  const a = await mayGia({ phien: PHIEN, uidKia: 1, im: true }), b = await mayGia({ phien: PHIEN, uidKia: 1, tuChoi: 5 }); let d = new DuongTieng(o([a])); let m = await d.mo(); assert.equal(m.may, null); assert.equal(a.xin.length, 3); assert.throws(() => d.chay()); d.dong(); d = new DuongTieng(o([b])); m = await d.mo(); assert.deepEqual([m.may, m.tuChoi], [null, 1]); d.dong();
  d = new DuongTieng(o([a], { moc: { thuLai: 5000 } })); const p = d.mo(); await ngu(50); d.dong(); assert.equal((await p).may, null); d.dong(); a.dong(); b.dong();
});
test('Zalo cấp khoá riêng: dùng khoá riêng trước, bên kia dùng khoá phiên thì tự đổi theo cả hai chiều', async () => {
  const CHIA = 'khoa-rieng-zalo-cap-0123456789-xyz', a = await mayGia({ phien: CHIA, uidKia: 4 }), d = new DuongTieng(o([a], { chia: CHIA })), l = thu(d); await d.mo(); d.chay(); a.noi(500); for (let i = 0; i < 30; i++) { d.noi(song(900, i)); await ngu(20); } assert.ok(not(l, 500, 3200) > 0.3); assert.equal(a.la, 0); assert.ok(not(a.nghe, 900, 3200) > 0.3); d.dong(); a.dong();
  const b = await mayGia({ phien: PHIEN, uidKia: 4 }), e = new DuongTieng(o([b], { chia: CHIA })), n = thu(e); await e.mo(); e.chay(); b.noi(500); await ngu(200); b.la = 0; for (let i = 0; i < 30; i++) { e.noi(song(900, i)); await ngu(20); } assert.ok(not(n, 500, 3200) > 0.3); assert.equal(b.la, 0); assert.ok(not(b.nghe, 900, 3200) > 0.3); assert.equal(e.tk.xau, 0); e.dong(); b.dong();
});
test('mất gói và gói lộn thứ tự: tiếng vẫn liền, đủ độ dài', async () => {
  const a = await mayGia({ phien: PHIEN, uidKia: 4, mat: i => i % 10 === 6, dao: true }), d = new DuongTieng(o([a])), l = thu(d); await d.mo(); d.chay(); d.noi(song(100, 0)); a.noi(440); await ngu(2500); a.thoi(); await ngu(200); const n = a.T && d.tk; assert.ok(n.mat >= 8, String(n.mat)); assert.ok(Math.abs(l.length / KHUNG - (n.nhan + n.mat)) <= 1, `${l.length / KHUNG} ${n.nhan} ${n.mat}`); assert.ok(not(l, 440, 3200, l.length - 3200) > 0.25);
  // đứt một đoạn dài: không dồn tiếng đoán cho cả đoạn đứt
  const truoc = l.length; for (let i = 0; i < 60; i++) a.mat = null; d.den(a.dc, Buffer.from([4])); d.den(a.dc, Buffer.alloc(3)); d.den('1.2.3.4:5', Buffer.alloc(30)); d.den(a.dc, Buffer.concat([Buffer.from([4]), Buffer.alloc(60)])); assert.equal(l.length, truoc); assert.ok(d.tk.xau >= 1 && d.tk.la === 1); d.dong(); a.dong();
});
test('bên kia im gói quá lâu thì báo, có lại thì báo lại', async () => { const a = await mayGia({ phien: PHIEN, uidKia: 4 }), d = new DuongTieng(o([a], { moc: { doiThem: 50, thuLai: 50, bao: 50, im: 200 } })), l = []; for (const e of ['im', 'lai', 'dau']) d.on(e, () => l.push(e)); await d.mo(); d.chay(); d.noi(song(100, 0)); await ngu(350); a.gui(song(300, 0)); await ngu(120); assert.deepEqual(l, ['im', 'dau', 'lai']); d.dong(); a.dong(); });

test('bản ghi hai kênh: hai bên đứng đúng giờ, lúc im là khoảng trắng', () => {
  let t = 0; const p = path.join(D, 'a.wav'), g = new GhiHai(p, { nay: () => t }), k = (n, hz, f) => { for (let i = 0; i < n; i++) { t += 20; f(song(hz, i)); if (i % 25 === 24) g.xa(); } };
  k(50, 500, x => g.ghi(0, x)); t += 1000; g.xa(); k(50, 900, x => g.ghi(1, x)); t += 12_000; k(25, 700, x => { g.ghi(0, x); g.ghi(1, x); }); g.dong(); g.dong(); g.ghi(0, song(1, 1)); const [a, b] = docWav(p); assert.equal(a.length, 15.5 * HZ);
  assert.ok(not(a, 500, 800, 15000) > 0.38); assert.ok(not(b, 900, 2 * HZ + 800, 3 * HZ - 800) > 0.38); assert.ok(b.subarray(0, 2 * HZ - 320).every(x => !x)); assert.ok(a.subarray(HZ + 320, 15 * HZ - 320).every(x => !x)); assert.ok(not(a, 700, 15 * HZ + 800, 15.5 * HZ) > 0.35 && not(b, 700, 15 * HZ + 800, 15.5 * HZ) > 0.35);
});

test('câu báo ghi âm nhỏ hơn giọng nói, không vào đột ngột, tự ghi thì đợi rồi mới đọc', async () => {
  const { PhongTieng } = await import('../lib/goi-noi.mjs'), W = fileURLToPath(new URL('../public/tieng/ghi-am.wav', import.meta.url)), b = fs.readFileSync(W), c = new Int16Array(b.readUInt32LE(40) >> 1); for (let i = 0; i < c.length; i++) c[i] = b.readInt16LE(44 + i * 2); assert.equal(b.toString('latin1', 36, 40), 'data'); assert.equal(b.readUInt32LE(24), HZ);
  const cao = p => p.reduce((a, v) => Math.max(a, Math.abs(v)), 0); assert.ok(cao(c) < 32768 * 0.17, 'đỉnh dưới -15 dB'); assert.ok(cao(c) > 32768 * 0.1, 'vẫn nghe được'); assert.ok(cao(c.subarray(0, 1600)) < 300);
  const W2 = path.join(D, 'co-duoi.wav'); fs.writeFileSync(W2, Buffer.concat([b.subarray(0, 44 + c.length * 2), Buffer.alloc(6000, 0x7f)])); const t = new PhongTieng({ loi: W2 }), gui = [], chu = [], chay = n => { for (let i = 0; i < n; i++) { t.nhip -= 20; t.tich(); } }; t.d = { noi: p => gui.push(p), dong: () => ({}) }; t.ws = { readyState: 1, send: x => chu.push(x), close() {} }; t.nhip = performance.now(); t.dem = 0;
  const ghi = [0, 0], G = () => t.g.ghi = (c, p) => { ghi[c] = Math.max(ghi[c], cao(p)); }; t.ghi(path.join(D, 'bao2.wav'), 2000); G(); for (let i = 0; i < 99; i++) { t.kia(song(440, i)); chay(1); } assert.ok(gui.every(p => cao(p) === 0), 'hai giây đầu không có gì'); assert.deepEqual(chu, []); assert.deepEqual(ghi, [0, 0], 'chưa báo thì chưa ghi tiếng của ai'); chay(90); t.kia(song(440, 0)); assert.ok(ghi[0] > 3000 && ghi[1] > 3000, 'báo rồi mới ghi'); assert.deepEqual(chu, ['{"t":"bao"}']); assert.ok(Math.max(...gui.slice(100).map(cao)) > 3000); assert.ok(Math.max(...gui.map(cao)) < 32768 * 0.17, 'phần gắn thêm ở cuối tệp không thành tiếng'); assert.equal(t.bao, null);
  t.ngung(true); t.ngung(false); chay(2); assert.equal(chu.length, 2, 'ghi tiếp thì đọc lại ngay'); chay(90); t.phatBao(2000); t.ngung(true); assert.equal(t.bao, null, 'thôi ghi trước khi kịp đọc thì khỏi đọc'); t.dong();
});
test('tiến trình tiếng riêng: trình duyệt nói và nghe, câu báo ghi âm tới hai bên, ghi đúng hai kênh, trình duyệt rớt rồi nối lại', async () => {
  const bao = path.join(D, 'bao.wav'), wav = path.join(D, 'cuoc.wav'), g = new GhiHai(path.join(D, 'x.wav')); g.dong(); { const n = 50 * KHUNG, b = Buffer.alloc(44 + n * 2); b.writeUInt32LE(n * 2, 40); for (let i = 0; i < 50; i++) Buffer.from(song(1500, i, 0.3).buffer).copy(b, 44 + i * KHUNG * 2); fs.writeFileSync(bao, b); }
  const a = await mayGia({ phien: PHIEN, uidKia: 4 }), d = new DuongRieng({ loi: bao }), sk = []; for (const e of ['co', 'roi', 'dau', 'ke', 'chet']) d.on(e, () => sk.push(e));
  const sv = http.createServer(); sv.on('upgrade', (q, s, h) => { d.noiWs(q, s, h).catch(() => s.destroy()); }); await new Promise(r => sv.listen(0, '127.0.0.1', r)); const noi = async () => { const w = new WebSocket(`ws://127.0.0.1:${sv.address().port}/`); w.nghe = []; w.chu = []; w.on('message', (b, nhi) => { if (nhi) for (let i = 0; i < b.length; i += 2) w.nghe.push(b.readInt16LE(i)); else w.chu.push(String(b)); }); await new Promise((ok, ko) => { w.on('open', ok); w.on('error', ko); }); return w; };
  let w = await noi(); assert.equal((await d.mo(o([a]))).may, a.dc); await d.chay(); await d.ghi(wav); a.noi(440); let i = 0; const mic = hz => { const t0 = performance.now(); let n = 0; return setInterval(() => { for (const c = Math.floor((performance.now() - t0) / 20); n < c; n++) if (w.readyState === 1) w.send(Buffer.from(song(hz, i++).buffer)); }, 5); }; let h = mic(700); await ngu(2500);
  assert.ok(not(a.nghe, 1500, 8000, 14000) > 0.2, 'bên kia nghe câu báo'); assert.ok(not(a.nghe, 700, 28000, 34000) > 0.3, 'rồi nghe tiếng mình'); assert.ok(not(w.nghe, 440, 16000, 32000) > 0.3); assert.deepEqual(w.chu, ['{"t":"bao"}']); assert.ok(a.tieng >= 118 && a.tieng <= 135, String(a.tieng));
  await d.camMic(true); await ngu(300); const im = a.nghe.length; await ngu(400); assert.ok(not(a.nghe, 700, im) < 0.01, 'tắt mic là im thật'); await d.camMic(false);
  w.terminate(); await ngu(300); assert.ok(sk.includes('roi')); const giua = a.tieng; await ngu(300); assert.ok(a.tieng > giua + 10, 'trình duyệt rớt thì vẫn giữ đường'); w = await noi(); await ngu(600); assert.ok(not(a.nghe, 700, a.nghe.length - 3200) > 0.3); assert.ok(not(w.nghe, 440, 1600) > 0.3); clearInterval(h);
  const kq = await d.dong(); assert.ok(kq.giay > 4 && kq.gui > 200 && kq.nhan > 200, JSON.stringify(kq)); assert.equal(await d.dong(), null); const [t, p] = docWav(wav); assert.ok(not(p, 440, 16000, 48000) > 0.3); assert.ok(not(t, 440, 16000, 48000) < 0.02); assert.ok(not(t, 700, 28000, 34000) > 0.3); assert.ok(not(p, 700, 16000, 48000) < 0.02); await ngu(100); assert.equal(w.readyState, 3); assert.ok(!sk.includes('chet')); assert.deepEqual(a.het, [1234567890]); a.dong(); sv.close();
});
test('tiến trình tiếng chết giữa chừng thì báo, không treo', async () => { const a = await mayGia({ phien: PHIEN, uidKia: 4 }), d = new DuongRieng(); await d.mo(o([a])); const c = new Promise(r => d.on('chet', r)); d.p.kill('SIGKILL'); await c; await assert.rejects(d.chay()); assert.equal(await d.dong(), null); const e = new DuongRieng(); await assert.rejects(e.mo(o([], { may: ['10.0.0.1:1'], noiBo: false })), /máy chủ chuyển tiếng/); await e.dong(); a.dong(); });
