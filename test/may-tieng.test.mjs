// Phần đổi tần số lấy mẫu và đệm tiếng của trình duyệt (public/may-tieng.js), chạy thẳng trong Node.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Dem, Doi } from '../public/may-tieng.js';

const song = (hz, sr, n, a = 0.5) => Float32Array.from({ length: n }, (_, i) => a * Math.sin(2 * Math.PI * hz * i / sr));
/** Độ lớn của một tần số trong đoạn tiếng */
const co = (x, hz, sr) => { let a = 0, b = 0; for (let i = 0; i < x.length; i++) { a += x[i] * Math.cos(2 * Math.PI * hz * i / sr); b += x[i] * Math.sin(2 * Math.PI * hz * i / sr); } return 2 * Math.hypot(a, b) / x.length; };
const manh = x => Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length);
const chay = (vao, ra, x, khuc = 128) => { const d = new Doi(vao, ra), o = [], t = new Float32Array(1024); for (let i = 0; i < x.length; i += khuc) { assert.ok(d.nap(x.subarray(i, i + khuc)) !== false); let n; while ((n = d.lay(t, 0, 1024))) o.push(...t.subarray(0, n)); } return Float32Array.from(o); };

test('micro mọi loại tần số về 16 kHz: đúng độ dài, đúng tiếng, phần cao bị lọc sạch', () => {
  for (const sr of [8000, 16000, 22050, 32000, 44100, 48000, 96000, 192000]) {
    const o = chay(sr, 16000, song(1000, sr, sr)); assert.ok(Math.abs(o.length - 16000) < 60, `${sr}: ${o.length}`); const g = o.slice(800, 15200), c = co(g, 1000, 16000); assert.ok(Math.abs(c - 0.5) < 0.01, `${sr}: ${c}`); assert.ok(Math.abs(manh(g) - 0.5 / Math.SQRT2) < 0.005);
    if (sr >= 44100) { const l = chay(sr, 16000, song(11000, sr, sr)).slice(800, 15200); assert.ok(manh(l) < 0.002, `${sr}: tiếng 11 kHz lọt ${manh(l)}`); }
  }
});
test('tiếng 16 kHz ra loa: không có bóng tần số cao', () => {
  for (const sr of [16000, 44100, 48000]) { const o = chay(16000, sr, song(1000, 16000, 16000), 64).slice(4000, sr - 4000); assert.ok(Math.abs(co(o, 1000, sr) - 0.5) < 0.01); const d = manh(o.map((v, i) => v)) ** 2 - co(o, 1000, sr) ** 2 / 2; assert.ok(Math.abs(d) < 1e-3, `${sr}: ${d}`); }
});
test('đệm: phát đều khi mạng đều, bù thêm khi mạng giật, bỏ bớt khi dồn', () => {
  const ngau = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  const chay2 = (giay, tre) => { const d = new Dem(), o = new Float32Array(43), g = []; let to = 0, rong = 0, dai = 0; for (let k = 0; k < giay * 50; k++) g.push(k * 320 + tre(k)); g.sort((a, b) => a - b); let i = 0; for (let t = 0; t < giay * 16000; t += 43) { while (i < g.length && g[i] <= t) { d.nap(new Int16Array(320).fill(8000)); i++; } d.lay(o, 43); if (t > 16000) { to = Math.max(to, d.n); dai++; if (o[20] === 0) rong++; } } return { d, to, rong: rong / dai }; };
  let r = chay2(20, () => 0); assert.equal(r.d.hut, 0); assert.ok(r.to <= 1200, `đệm ${r.to}`); r = chay2(60, () => ngau() * 1600); assert.ok(r.rong < 0.02, `hụt ${r.rong}`); assert.ok(r.to < 5000, `đệm ${r.to}`);
  r = chay2(30, k => (k >= 500 && k < 550 ? (550 - k) * 320 : 0)); assert.ok(r.d.n < 2400, `sau khi nghẽn 1 giây còn trễ ${r.d.n / 16} ms`); assert.ok(r.d.hut >= 1 && r.d.hut <= 2);
});
test('đệm: bỏ bớt không gây tiếng nổ, dồn quá nhiều không hỏng', () => {
  const d = new Dem(), o = new Float32Array(320); for (let k = 0; k < 200; k++) d.nap(Int16Array.from({ length: 320 }, (_, i) => 16000 * Math.sin(2 * Math.PI * 200 * (k * 320 + i) / 16000))); assert.ok(d.n <= 9600); let truoc = 0, nhay = 0; for (let k = 0; k < 10; k++) { d.lay(o, 320); if (d.phat) for (const v of o) { nhay = Math.max(nhay, Math.abs(v - truoc)); truoc = v; } } assert.ok(nhay < 0.08, `bước nhảy ${nhay}`);
});
test('cả máy tiếng như khi chạy trong trình duyệt: micro ra khung 20 mili giây, tiếng bên kia ra loa, tắt micro là im', async () => {
  let K; const gui = []; Object.assign(globalThis, { sampleRate: 48000, currentTime: 0, registerProcessor: (n, k) => { K = k; }, AudioWorkletProcessor: class { constructor() { this.port = { postMessage: x => gui.push(x) }; } } }); await import('../public/may-tieng.js?may'); const m = new K(), khung = [], loa = [], cong = { postMessage: b => khung.push(new Int16Array(b)) }; m.port.onmessage({ data: { cong } });
  const mic = song(1000, 48000, 48000), chay = (tu, den) => { for (let i = tu; i < den; i += 128) { globalThis.currentTime = i / 48000; if (i % 960 < 128) { const k = Math.floor(i / 960); cong.onmessage({ data: Int16Array.from({ length: 320 }, (_, j) => 16000 * Math.sin(2 * Math.PI * 500 * (k * 320 + j) / 16000)).buffer }); } const o = new Float32Array(128); assert.equal(m.process([[mic.subarray(i % 47872, i % 47872 + 128)]], [[o]]), true); loa.push(...o); } };
  chay(0, 47872); assert.ok(Math.abs(khung.length - 49) <= 1, `${khung.length} khung`); assert.ok(khung.every(k => k.length === 320)); const x = Float32Array.from(khung.slice(5).flatMap(k => [...k]), v => v / 32768); assert.ok(Math.abs(co(x, 1000, 16000) - 0.5) < 0.01); assert.ok(Math.abs(co(loa.slice(-24000), 500, 48000) - 16000 / 32768) < 0.02, `loa ${co(loa.slice(-24000), 500, 48000)}`); assert.ok(gui[0].mic > 0.45 && 'nghe' in gui[0]);
  m.port.onmessage({ data: { cam: true } }); khung.length = 0; chay(47872, 95744); assert.ok(khung.length > 40 && khung.slice(1).every(k => k.every(v => !v))); assert.equal(m.process([[]], [[new Float32Array(128)]]), true, 'chưa có micro vẫn chạy'); m.port.onmessage({ data: { thoi: true } }); assert.equal(m.process([[]], [[new Float32Array(128)]]), false);
});
