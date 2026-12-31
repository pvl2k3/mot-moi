// Đăng nhập lại Claude sửa lỗi trên máy chủ: chỉ hiện khi máy chủ có phần đó, phải có mật khẩu, link và mã chỉ đi qua đúng máy đã mở, không ghi nhật ký.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { dung } from '../server.mjs';
import { ClaudeVps, linkDung } from '../lib/clvps.mjs';

const MK = 'mat-khau-thu', LINK = 'https://claude.ai/oauth/authorize?z-thu123'; let A, U, tam, dir, c1, c2; const LOG = [];
const goi = (k, b, ck) => new Promise((ok, ko) => { const s = b === undefined ? null : JSON.stringify(b), q = http.request(`${U}/api/${k}`, { method: s === null ? 'GET' : 'POST', headers: { 'x-mm': '1', ...(ck ? { cookie: ck } : {}), ...(s === null ? {} : { 'content-type': 'application/json', 'content-length': Buffer.byteLength(s) }) } }, r => { const c = []; r.on('data', d => c.push(d)).on('end', () => { let j = null; const t = Buffer.concat(c).toString(); try { j = JSON.parse(t); } catch { /* không phải JSON */ } ok({ st: r.statusCode, h: r.headers, j, t }); }); }); q.on('error', ko); if (s !== null) q.write(s); q.end(); });
const viet = (dau, sau = '') => fs.writeFileSync(path.join(dir, 'dang-nhap-lai.sh'), `if [ "$1" = xem ]; then echo x >> dem; echo '{"co":true,"het":'$(cat het)',"chay":true}'; exit 0; fi\necho $$ > pid\n${dau}\n${sau}\n`), HOI = `echo "Opening browser"; echo "${LINK}"; printf "Paste code here if prompted > "`;
const vao = async () => (await goi('vao', { mk: MK })).h['set-cookie'][0].split(';')[0], song = pid => { try { process.kill(pid, 0); return true; } catch { return false; } }, doi = async (f, n = 100) => { for (let i = 0; i < n; i++) { if (f()) return true; await new Promise(r => setTimeout(r, 30)); } return false; };
before(async () => { tam = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-clv-')); dir = path.join(tam, 'cl'); A = await dung({ data: path.join(tam, 'd'), bot: '', port: 0, tele: null, claude: { co: false }, log: (...a) => LOG.push(a.join(' ')), nen: false, nhip: 60, clvps: { dir, lenh: ['bash'], doiLink: 1500, doiMa: 1500 } }); await A.xong; U = `http://127.0.0.1:${A.port}`; c1 = await vao(); c2 = await vao(); });
after(async () => { await A.tat(); fs.rmSync(tam, { recursive: true, force: true }); });

test('chỉ nhận link đăng nhập của Claude', () => { assert.equal(linkDung(LINK), LINK); for (const u of ['http://claude.ai/oauth/authorize?x', 'https://claude.ai.la.example/oauth/authorize?x', 'https://xclaude.ai/oauth/authorize', 'https://claude.ai/khac', 'https://a@claude.ai/oauth/authorize', '', undefined]) assert.equal(linkDung(u), '', String(u)); assert.ok(linkDung('https://platform.claude.com/oauth/authorize?a=1')); });
test('máy chủ không có phần này: không hiện, không mở được', async () => { assert.equal((await goi('state', undefined, c1)).j.clvps, false); assert.deepEqual((await goi('clvps', undefined, c1)).j, { co: false }); assert.equal((await goi('clvps/bat', { mk: MK }, c1)).st, 404); });
test('đủ một lần: mật khẩu, link, mã thiếu, mã đúng, máy khác không chen vào được', async () => {
  fs.mkdirSync(dir); fs.writeFileSync(path.join(dir, 'het'), '1000'); viet(HOI, 'read a; [ "$a" = "thieu###day" ] && echo "That doesn\'t look like the full code. Copy all of it" && read a; echo "$a" > ma; echo 2000 > het; exit 0'); A.clVps.lanCo = 0;
  assert.equal((await goi('state', undefined, c1)).j.clvps, true); assert.deepEqual((await goi('clvps', undefined, c1)).j, { co: true, doc: true, con: true, het: 1000, chay: true }); await goi('clvps', undefined, c2); assert.equal(fs.readFileSync(path.join(dir, 'dem'), 'utf8'), 'x\n', 'hỏi lại trong 10 phút thì không mở chương trình nữa');
  for (const k of ['clvps/bat', 'clvps/ma']) assert.equal((await goi(k, {})).st, 401, k); assert.equal((await goi('clvps')).st, 401); assert.equal((await goi('clvps/bat', { mk: 'sai' }, c1)).st, 400); assert.equal(fs.existsSync(path.join(dir, 'pid')), false, 'sai mật khẩu thì chưa chạy gì');
  const r = await goi('clvps/bat', { mk: MK }, c1); assert.equal(r.st, 200, r.t); assert.equal(r.j.link, LINK); assert.equal((await goi('clvps', undefined, c1)).j.dang.link, LINK, 'mở lại app thì còn làm tiếp được'); assert.equal((await goi('clvps', undefined, c2)).j.dang, undefined); assert.equal((await goi('clvps/ma', { ma: 'aaaa#bbbb' }, c2)).st, 410);
  for (const m of ['', 'aaaabbbb', 'aaaa bbbb#c', 'aaaa#bbbb\nrm']) assert.equal((await goi('clvps/ma', { ma: m }, c1)).st, 400, m); assert.equal(fs.existsSync(path.join(dir, 'ma')), false);
  const t = await goi('clvps/ma', { ma: 'thieu###day' }, c1); assert.equal(t.st, 400, t.t); const t2 = await goi('clvps/ma', { ma: ' thieu#day1 ' }, c1); assert.equal(t2.st, 200, t2.t); assert.equal(fs.readFileSync(path.join(dir, 'ma'), 'utf8'), 'thieu#day1\n'); assert.equal(t2.j.het, 2000); assert.equal(t2.j.dang, undefined); assert.equal((await goi('clvps/ma', { ma: 'aaaa#bbbb' }, c1)).st, 410);
});
test('nói đúng lý do khi không thay được', async () => {
  for (const [ma, chu] of [[4, /không phải tài khoản đang dùng/], [5, /vẫn còn nguyên/], [1, /không nhận mã/]]) { viet(HOI, `read a; exit ${ma}`); await goi('clvps/bat', { mk: MK }, c1); const r = await goi('clvps/ma', { ma: 'aaaa#bbbb' }, c1); assert.equal(r.st, 400); assert.match(r.t, chu); }
  viet('exit 3'); assert.match((await goi('clvps/bat', { mk: MK }, c1)).t, /Lần đầu/); viet('echo "https://la.example/oauth/authorize?x "; sleep 30'); const r = await goi('clvps/bat', { mk: MK }, c1); assert.equal(r.st, 502); assert.doesNotMatch(r.t, /la\.example/);
});
test('mở lần mới, hết giờ hay tắt app thì chương trình cũ bị dừng hẳn, cả tiến trình con', async () => {
  const pid = () => Number(fs.readFileSync(path.join(dir, 'pid'), 'utf8')), con = () => Number(fs.readFileSync(path.join(dir, 'con'), 'utf8')); viet('sleep 50 & echo $! > con', `${HOI}; read a; sleep 50`);
  await goi('clvps/bat', { mk: MK }, c1); const a = pid(), ac = con(); await goi('clvps/bat', { mk: MK }, c1); assert.ok(await doi(() => !song(a) && !song(ac))); const b = pid(), r = await goi('clvps/ma', { ma: 'aaaa#bbbb' }, c1); assert.equal(r.st, 504); assert.ok(await doi(() => !song(b)));
  const V = new ClaudeVps({ dir, lenh: ['bash'], doiLink: 1500, song: 300 }); await V.bat('s'); const c = pid(); assert.ok(await doi(() => !song(c))); assert.equal(V.v, null);
});
test('không ghi link và mã vào nhật ký', () => { assert.ok(LOG.some(x => x.includes('[claude vps]'))); assert.doesNotMatch(LOG.join('\n'), /oauth|thieu#day1|aaaa#bbbb/); });
