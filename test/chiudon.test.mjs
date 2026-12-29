// Người lạ chưa đăng nhập gửi yêu cầu méo mó thì app vẫn sống. Chạy đúng "node server.mjs" ở tiến trình riêng, vì có lỗi chỉ làm tắt tiến trình thật.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

const GOC = path.join(import.meta.dirname, '..'), TEN = 'thu.example.org', NGOAI = { host: TEN, 'x-forwarded-for': '203.0.113.9', 'x-forwarded-proto': 'https' }; let tam, p, port, ra = '', loi = '';
const ngu = ms => new Promise(r => setTimeout(r, ms)), song = () => assert.equal(p.exitCode ?? p.signalCode, null, `app đã tắt: ${loi.slice(0, 600)}`);
before(async () => {
  tam = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-don-')); fs.writeFileSync(path.join(tam, 'mien.txt'), TEN); p = spawn(process.execPath, ['--no-warnings', 'server.mjs'], { cwd: GOC, env: { ...process.env, MM_DATA: tam, MM_PORT: '0', MM_TELE: '0', MM_BOT: '' } }); p.stdout.on('data', d => (ra += d)); p.stderr.on('data', d => (loi += d));
  for (let i = 0; i < 300 && !port; i++) { await ngu(50); port = Number(/127\.0\.0\.1:(\d+)/.exec(ra)?.[1]); } assert.ok(port, loi);
});
after(async () => { if (p.exitCode === null) { const x = new Promise(r => p.once('exit', r)); p.kill('SIGKILL'); await x; } fs.rmSync(tam, { recursive: true, force: true }); });
/** Một yêu cầu như Caddy chuyển vào. Trả mã trạng thái, hoặc mã lỗi mạng */
const goi = (u, { m = 'GET', h = {}, b } = {}) => new Promise(ok => { const q = http.request({ port, host: '127.0.0.1', path: u, method: m, headers: { ...NGOAI, ...h }, agent: false, timeout: 8000 }, s => { let n = 0; s.on('data', d => (n += d.length)).on('end', () => ok({ st: s.statusCode, n })).on('error', e => ok({ st: e.code })); }); q.on('timeout', () => q.destroy()).on('error', e => ok({ st: e.code })); q.end(b); });
/** Gửi nguyên từng byte rồi bỏ ngang */
const tho = (s, ms = 40) => new Promise(ok => { const k = net.connect(port, '127.0.0.1'); let t = ''; k.on('data', d => { if (t.length < 200) t += d.toString('latin1'); }).on('error', () => {}).on('close', () => ok(t)); k.write(s); setTimeout(() => k.destroy(), ms); });
const DAU = `Host: ${TEN}\r\nx-forwarded-for: 203.0.113.9\r\n`, JS = { 'x-mm': '1', 'content-type': 'application/json' };

test('địa chỉ là thư mục hay không phải tệp thì trả 404, tệp thật vẫn đủ', async () => {
  for (const u of ['/pdfjs/legacy/web/images', '/pdfjs/legacy/web', '/pdfjs/legacy/build', '/pdfjs/cmaps', '/pdfjs/wasm', '/pdfjs/legacy/web/images/', '/font', '/tai', '/tieng', '/tieng/', `/pdfjs/wasm/${'a'.repeat(5000)}`]) { assert.equal((await goi(u)).st, 404, u.slice(0, 40)); song(); }
  const css = await goi('/pdfjs/legacy/web/pdf_viewer.css'); assert.equal(css.st, 200); assert.equal(css.n, fs.statSync(path.join(GOC, 'node_modules/pdfjs-dist/legacy/web/pdf_viewer.css')).size); assert.equal((await goi('/app.js')).n, fs.statSync(path.join(GOC, 'public/app.js')).size); assert.equal((await goi('/')).st, 200);
});
test('địa chỉ sai dạng là lỗi của người gọi (400), không ghi cả đống lỗi vào nhật ký', async () => {
  const cu = ra.length; for (const u of ['/%', '//', '/%E0%A4%A', '/api/%ff', '/%c0%ae%c0%ae/']) assert.equal((await goi(u)).st, 400, u); for (const b of ['null', '5', '"x"', '{', '[1', '\u0000']) assert.equal((await goi('/api/vao', { m: 'POST', h: JS, b })).st, 400, b); song(); assert.doesNotMatch(ra.slice(cu), /\[lỗi\]/);
});
test('mọi kiểu gọi, mọi địa chỉ lạ: app vẫn sống', async () => {
  const L = ['/%00', '/%2e%2e/', '/%2e%2e%2fserver.mjs', '/..%2f..%2fetc%2fpasswd', '/pdfjs/', '/pdfjs/..%2f..%2fserver.mjs', '/pdfjs/legacy/web/images/x.svg', '/index.html/', '/app.js/x', '/api/', '/api/nghe', '/api/nghe?nen=1', '/api/vao?x', '/api/hoi', '/api/goi?r=1', '/api/tailen?ten=x', '/f/1', '/a/z1:u:1', '/m/1', '/s/1/d', '/n/r1', '/g/x', '/h/00000000-0000-0000-0000-000000000000', '/f/k000000000000000000000000', '/api/maytinh/x', '/api/maytinh/khuc?id=x&tu=y', '/api/constructor', '/api/__proto__', '/api/toString', '/tieng?ma=x', '/pdfjs/legacy/build/pdf.worker.min.mjs'];
  for (const u of L) for (const m of ['GET', 'HEAD', 'POST', 'PUT', 'OPTIONS', 'DELETE']) { const r = await goi(u, { m, h: { range: 'bytes=5-1', cookie: 'mm=%%%; mm=; ;;', ...(m === 'POST' ? JS : {}) }, b: m === 'POST' ? '{"mk":{"a":1}}' : undefined }); song(); assert.ok(typeof r.st === 'number' || m !== 'GET', `${m} ${u}: ${r.st}`); }
  for (const r of ['bytes=-1', 'bytes=0-0', 'bytes=99999999999-', 'bytes=0-1,3-4', 'bytes=a-b', '-']) assert.equal((await goi('/app.js', { h: { range: r } })).st, 200); song();
});
test('đầu thư quá to, gói tin méo, bỏ ngang giữa chừng: app vẫn sống', async () => {
  assert.equal((await goi('/', { h: { 'x-to': 'a'.repeat(30_000) } })).st, 431); assert.equal((await goi('/', { h: { cookie: `mm=${'a'.repeat(9000)}` } })).st, 200); song();
  for (const s of [`GET /tieng HTTP/1.1\r\n${DAU}Upgrade: websocket\r\nConnection: Upgrade\r\nOrigin: :::\r\n\r\n`, `GET /tieng HTTP/1.1\r\n${DAU}Upgrade: websocket\r\nConnection: Upgrade\r\nOrigin: https://${TEN}\r\n\r\n`, `GET http://[ HTTP/1.1\r\n${DAU}Upgrade: x\r\nConnection: Upgrade\r\n\r\n`, `GET /% HTTP/1.1\r\n${DAU}Upgrade: x\r\nConnection: Upgrade\r\n\r\n`, 'GET / HTTP/1.1\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n\r\n', 'GET /\x00 HTTP/1.1\r\n\r\n', 'GET / HTTP/1.1\r\n\r\n', 'GET / HTTP/9.9\r\n\r\n', '\x16\x03\x01\x02\x00\x01\x00', `CONNECT a:1 HTTP/1.1\r\n${DAU}\r\n`, `OPTIONS * HTTP/1.1\r\n${DAU}\r\n`, `POST /api/vao HTTP/1.1\r\n${DAU}x-mm: 1\r\nContent-Type: application/json\r\nContent-Length: 999\r\n\r\n{"mk"`, `POST /api/vao HTTP/1.1\r\n${DAU}x-mm: 1\r\nContent-Type: application/json\r\nTransfer-Encoding: chunked\r\n\r\nzz\r\n`, `POST /api/vao HTTP/1.1\r\n${DAU}Expect: 200-ok\r\nContent-Length: 9\r\n\r\n`, `POST /api/maytinh/khuc?id=a HTTP/1.1\r\n${DAU}x-mm: 1\r\nContent-Type: application/octet-stream\r\nAuthorization: Bearer x\r\nContent-Length: 999\r\n\r\nabc`, `GET / HTTP/1.1\r\n${DAU}\r\n`.repeat(50)]) { await tho(s); song(); }
  for (const b of [`{"mk":${'['.repeat(45_000)}${']'.repeat(45_000)}}`, '{"mk":{"toString":1}}', '{"__proto__":{"mk":"x"},"mk":null}', 'x'.repeat(200_000)]) { await goi('/api/vao', { m: 'POST', h: JS, b }); song(); } assert.equal((await goi('/api/vao')).st, 200);
});
test('bấm tải rồi ngắt giữa chừng nhiều lần: tệp được đóng lại', { skip: process.platform !== 'linux' }, async () => {
  const dem = () => fs.readdirSync(`/proc/${p.pid}/fd`).filter(f => { try { return fs.readlinkSync(`/proc/${p.pid}/fd/${f}`).includes('pdfjs-dist'); } catch { return false; } }).length; // tệp của trình xem PDF đang mở
  for (let i = 0; i < 8; i++) await Promise.all(Array.from({ length: 10 }, () => new Promise(ok => { const k = net.connect(port, '127.0.0.1'); k.on('error', () => {}).on('close', ok).once('data', () => k.destroy()); k.write(`GET /pdfjs/legacy/build/pdf.worker.mjs.map HTTP/1.1\r\n${DAU}\r\n`); })));
  let n = dem(); for (let i = 0; i < 60 && n; i++) { await ngu(50); n = dem(); } assert.equal(n, 0); song();
});
test('địa chỉ dài 15.000 chữ không làm app đứng', async () => { const t = performance.now(); for (let i = 0; i < 20; i++) assert.equal((await goi(`/${'a'.repeat(15_000)}`)).st, 404); assert.ok(performance.now() - t < 1200, `hết ${Math.round(performance.now() - t)} ms`); song(); });
