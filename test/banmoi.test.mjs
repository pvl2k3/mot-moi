import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { dung } from '../server.mjs';

let A, tam, ck;
const goi = (p, { b, h = {} } = {}) => new Promise((ok, ko) => { const q = http.request({ port: A.port, host: '127.0.0.1', path: p, method: b ? 'POST' : 'GET', headers: { host: 'localhost', 'content-type': 'application/json', 'x-mm': '1', ...(ck ? { cookie: ck } : {}), ...h } }, s => { let t = ''; s.on('data', x => (t += x)).on('end', () => ok({ st: s.statusCode, h: s.headers, t })); }); q.on('error', ko); q.end(b && JSON.stringify(b)); });
/** Nghe đường báo tin một lát rồi trả lại chữ đã nhận */
const nghe = (p, ms = 250) => new Promise((ok, ko) => { http.get({ port: A.port, host: '127.0.0.1', path: p, headers: { host: 'localhost', cookie: ck } }, s => { let t = ''; s.on('data', x => (t += x)); setTimeout(() => { s.destroy(); ok(t); }, ms); }).on('error', ko); });
before(async () => { tam = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-ban-')); A = await dung({ data: tam, bot: '', port: 0, tele: null, claude: { co: false }, log: () => {}, nen: false }); ck = (await goi('/api/vao', { b: { mk: 'mat-khau-thu' } })).h['set-cookie'][0].split(';')[0]; });
after(async () => { await A.tat(); fs.rmSync(tam, { recursive: true, force: true }); });

test('trang mang đúng mã bản mà máy chủ báo, mã nằm trong etag nên không bị giữ bản cũ', async () => {
  const r = await goi('/'), ban = /<html lang="vi" data-ban="([0-9a-f]{12})">/.exec(r.t)?.[1], tt = JSON.parse((await goi('/api/state')).t); assert.ok(ban); assert.equal(tt.ban, ban); assert.ok(r.h.etag.includes(ban)); assert.equal(Number(r.h['content-length']), Buffer.byteLength(r.t));
  assert.equal((await goi('/', { h: { 'if-none-match': r.h.etag } })).st, 304); assert.equal((await goi('/', { h: { 'if-none-match': r.h.etag.replace(ban, '000000000000') } })).st, 200); assert.equal((await goi('/index.html')).t, r.t);
});
test('trang cũ không khai mã bản thì được nhắc tải lại, trang mới và đường chạy nền thì không', async () => {
  const [cu, moi, nen] = await Promise.all([nghe('/api/nghe'), nghe('/api/nghe?b=abc'), nghe('/api/nghe?nen=1')]); assert.match(cu, /event: cua\ndata: \{"t":"App có bản mới\."/); assert.doesNotMatch(moi, /bản mới/); assert.doesNotMatch(nen, /bản mới/);
});
