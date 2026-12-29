// Mở nhầm bản app thứ hai trên cùng thư mục dữ liệu: bản đang chạy không được hỏng gì, bản sau đợi rồi tự thôi, bản trước chết thì bản sau vào thay.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { dung } from '../server.mjs';
import { giuKho } from '../lib/giu-kho.mjs';
import { vaoGia, zaloGia } from './gia-zalo.mjs';

const GOC = path.join(import.meta.dirname, '..'), ngu = ms => new Promise(r => setTimeout(r, ms)), doi = async (f, ms = 15_000) => { const t = Date.now(); for (;;) { const r = await f(); if (r) return r; if (Date.now() - t > ms) throw new Error('đợi quá lâu: ' + f); await ngu(30); } };
const thuMuc = t => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-giu-')); t.after(() => fs.rmSync(d, { recursive: true, force: true })); return d; };
/** Mở app thật bằng một tiến trình riêng, đúng như máy chủ chạy */
const mo = (t, data, them = {}) => { const p = spawn(process.execPath, ['--no-warnings', 'server.mjs'], { cwd: GOC, env: { PATH: process.env.PATH, HOME: data, TMPDIR: process.env.TMPDIR || os.tmpdir(), MM_DATA: data, MM_PORT: '0', MM_TELE: '0', ...them } }), k = { p, ra: '', loi: '', ma: null, xong: null }; p.stdout.on('data', d => { k.ra += d; }); p.stderr.on('data', d => { k.loi += d; }); k.xong = new Promise(r => p.on('exit', (ma, tin) => { k.ma = ma ?? tin; r(k.ma); })); t.after(async () => { if (k.ma === null) { p.kill('SIGKILL'); await k.xong; } }); return k; };

test('bản thứ hai không đụng tới việc bản đầu đang làm, đợi 20 giây rồi thoát với một câu rõ ràng', async t => {
  const data = thuMuc(t), z = await zaloGia({ nguoi: { 40001: 'An Vật Tư' } }), A = await dung({ data, bot: '', port: 0, tele: null, claude: { co: false }, log: () => {}, nhip: 200, nen: false, zalo: vaoGia(z) }); t.after(() => A.tat()); let ck = '';
  const goi = async (k, b) => { const r = await fetch(`http://127.0.0.1:${A.port}/api/${k}`, { method: b ? 'POST' : 'GET', headers: { cookie: ck, ...(b ? { 'content-type': 'application/json', 'x-mm': '1' } : {}) }, body: b && JSON.stringify(b) }); if (r.headers.get('set-cookie')) ck = r.headers.get('set-cookie').split(';')[0]; return { st: r.status, j: await r.json().catch(() => null) }; };
  await goi('vao', { mk: 'mat-khau-thu' }); await goi('zalo/qr', { acc: 'z2', hieu: true }); await doi(() => A.nick.z2.tt.st === 'ok' && A.kho.conv('z2:0:40001')); await goi('set', { gui: true }); A.kho.set('gui.cho', 6);
  const dd = path.join(data, 'tep', 'thu', '9-0.part'), wav = path.join(data, 'ghi', 'x.wav'); fs.mkdirSync(path.dirname(dd), { recursive: true }); fs.writeFileSync(dd, 'tải dở'); fs.writeFileSync(wav, Buffer.alloc(5000));
  A.kho.q("INSERT INTO ghi(id,st,nguon,path,ts,dur,size,luc) VALUES('00000000-0000-0000-0000-000000000001','nhan','app',?,?,0,0,0)").run(wav, Date.now());
  const g = (await goi('gui', { id: 'z2:0:40001', text: 'Chiều nay giao cáp' })).j, tin = () => A.kho.q('SELECT st,err FROM gui WHERE id=?').get(g.id); assert.equal(tin().st, 'cho');
  const t0 = Date.now(), B = mo(t, data, { MM_PORT: String(A.port) }); await doi(() => /đợi bản đó tắt/.test(B.ra) || B.ma !== null); assert.equal(B.ma, null, `bản hai phải đợi, không phải thoát ngay: ${B.loi.slice(0, 300)}`); assert.equal(tin().st, 'cho');
  await doi(() => tin().st !== 'cho'); await doi(() => tin().st !== 'dang'); assert.deepEqual({ ...tin() }, { st: 'xong', err: null }); assert.equal(z.lenh.filter(l => JSON.stringify(l[1] ?? '').includes('Chiều nay giao cáp')).length, 1);
  await doi(() => B.ma !== null, 30_000); assert.equal(B.ma, 1); const lau = Date.now() - t0; assert.ok(lau > 19_000 && lau < 29_000, `đợi ${lau} ms`);
  assert.match(B.loi, /^Dữ liệu ở .+ đang có một bản Một mối khác dùng\. Tắt bản kia rồi mở lại.*\n$/); assert.doesNotMatch(B.loi, /\n\s+at /);
  assert.equal(fs.readFileSync(dd, 'utf8'), 'tải dở'); assert.equal(A.kho.q("SELECT st FROM ghi WHERE nguon='app'").get().st, 'nhan'); assert.equal((await goi('state')).st, 200);
});

test('bản đầu bị giết ngang thì khoá tự nhả, bản đang đợi vào thay được', async t => {
  const data = thuMuc(t), A = mo(t, data); await doi(() => /chạy ở/.test(A.ra)); const B = mo(t, data); await doi(() => /đợi bản đó tắt/.test(B.ra)); assert.doesNotMatch(B.ra, /chạy ở/);
  A.p.kill('SIGKILL'); await A.xong; await doi(() => /chạy ở/.test(B.ra), 8000); assert.deepEqual(fs.readdirSync(data).filter(f => f.startsWith('dang-chay')), ['dang-chay.db']);
  B.p.kill('SIGTERM'); assert.equal(await B.xong, 0); const C = mo(t, data); await doi(() => /chạy ở/.test(C.ra)); assert.doesNotMatch(C.ra, /đợi bản đó tắt/); // tắt đàng hoàng rồi mở lại thì vào ngay
});

test('công cụ mở motmoi.db lúc app đang chạy vẫn được, app đang chạy vẫn giữ thư mục', async t => {
  const data = thuMuc(t), A = await dung({ data, bot: '', port: 0, tele: null, claude: { co: false }, log: () => {}, nhip: 200, nen: false }); t.after(() => A.tat()); A.kho.set('mk', 'cu');
  const p = spawn(process.execPath, ['--no-warnings', path.join(GOC, 'cai-dat/dat-lai-mat-khau.mjs')], { env: { PATH: process.env.PATH, HOME: data, MM_DATA: data } }); assert.equal(await new Promise(r => p.on('exit', r)), 0); assert.equal(A.kho.get('mk'), null);
  await assert.rejects(giuKho(data, { doi: 0 }), e => e.banKhac && /khác dùng/.test(e.message));
});

test('khoá: tiến trình con không giữ theo, không khoá được vì lý do khác thì ghi nhật ký và chạy tiếp, mở hỏng thì trả khoá', async t => {
  const data = thuMuc(t), a = await giuKho(data), c = spawn(process.execPath, ['-e', 'setTimeout(()=>{},30000)'], { stdio: 'ignore' }); t.after(() => c.kill('SIGKILL')); await ngu(200); await assert.rejects(giuKho(data, { doi: 300, nhip: 50 }), /khác dùng/);
  a.nha(); a.nha(); (await giuKho(data, { doi: 0 })).nha(); assert.equal(c.exitCode, null);
  const la = path.join(data, 'la'), L = []; fs.mkdirSync(path.join(la, 'dang-chay.db'), { recursive: true }); (await giuKho(la, { log: x => L.push(x) })).nha(); assert.equal(L.length, 1); assert.match(L[0], /không khoá được thư mục .*vẫn chạy tiếp/);
  const s = (await import('node:http')).createServer().listen(0, '127.0.0.1'); await new Promise(r => s.on('listening', r)); t.after(() => s.close()); const d2 = path.join(data, 'd2');
  const C = mo(t, d2, { MM_PORT: String(s.address().port) }); assert.equal(await C.xong, 1); assert.match(C.loi, /EADDRINUSE/); (await giuKho(d2, { doi: 0 })).nha();
});
