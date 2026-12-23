// Telegram là kho chính: gửi, tải ngược về so, xoá bản tạm; tệp to; đường tải bị treo; trình xem PDF.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { dung } from '../server.mjs';
import { chongTreo, conChay, noiLai, quaGio } from '../lib/noi-tg.mjs';
import { claudeGia, PNG } from './gia.mjs';
import { MayTg } from './gia-tg.mjs';

const MB = 1048576, MK = 'mat-khau-thu', M = new MayTg(), doi = async (f, ms = 8000) => { const h = Date.now() + ms; for (;;) { const v = await f(); if (v) return v; if (Date.now() > h) assert.fail(`đợi quá lâu: ${f}`); await new Promise(r => setTimeout(r, 10)); } };
let A, U, ck = '', kho, D, zalo = async () => new Response('', { status: 404 }), so = 0;
const goi = async (k, b) => { const q = await fetch(`${U}/api/${k}`, { method: b === undefined ? 'GET' : 'POST', headers: { cookie: ck, 'content-type': 'application/json', 'x-mm': '1' }, body: b === undefined ? undefined : JSON.stringify(b) }); if (q.headers.get('set-cookie')) ck = q.headers.get('set-cookie').split(';')[0]; return { st: q.status, j: await q.json().catch(() => null) }; };
const lay = (p, h = {}) => fetch(U + p, { headers: { cookie: ck, ...h } });
/** Thêm một tin có tệp. b: nội dung đã nằm trên máy chủ */
const tin = (kind, x = {}, b = null, them = {}) => { const id = ++so, r = kho.add({ id: `z2:${id}`, conv: kho.setConv({ acc: 'z2', zid: '9', type: 0, name: 'Khách' }), ts: Date.now() - id * 1000, uid: '9', who: 'Khách', kind, text: x.name || '', x, ...them }); if (b) { const p = A.tep.duong(r, Date.now(), x.name || 'a.png'); fs.writeFileSync(p, b); A.tep.ghi(r, 0, { path: p, name: x.name, mime: kind === 'photo' ? 'image/png' : '', size: b.length, st: 'ok' }); } return r; };
const dong = r => ({ ...kho.q('SELECT st,path,size,tries FROM tep WHERE r=? AND i=0').get(r) }), cat = r => kho.q('SELECT * FROM luu WHERE r=?').get(r), chay = async () => { A.luu.doi = A.luu.doiTep = 0; await A.luu.chayTep(); };
before(async () => {
  D = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-luu-')); A = await dung({ data: D, bot: '', port: 0, claude: claudeGia, log: () => {}, nen: false, hoan: 0, nhipLuu: 3e6, choTep: 40, luu: { nhipNk: 1e9, nghiGoi: 0 }, tg: { tao: M.tao, nghi: 0, env: { TG_API_ID: '1', TG_API_HASH: 'x'.repeat(32), TG_GROUP_ID: '-1001' } }, tep: { fetchFn: (...a) => zalo(...a), choPhepFn: u => u.startsWith('https://z/') } });
  await A.xong; U = `http://127.0.0.1:${A.port}`; kho = A.kho; A.tep.trong = () => 100 * 1024 * MB; await goi('vao', { mk: MK }); await goi('tele/vao', {}); await doi(() => M.quet); M.quet(); await doi(async () => (await goi('state')).j.luu.timXong); assert.equal((await goi('luu/tao', { mk: MK })).st, 200); await doi(async () => { const l = (await goi('state')).j.luu; return l.st === 'ok' && l.anh && !l.hang; }); await doi(() => !A.luu.dangTep);
});
after(async () => { await A.tat(); fs.rmSync(D, { recursive: true, force: true }); });

test('đường tải treo: nối quá giờ thì bỏ, tải đứng yên thì nối lại rồi làm tiếp', async () => {
  let n = 0, cat = 0, don = 0; const c = chongTreo({ _connectSender: async (s, dc) => { n++; if (n === 1) return new Promise(() => {}); return `đường ${dc}`; }, _media: { purge: async () => { don++; } }, _network: { purge: async () => { don++; } } }, 30), s = { disconnect: () => { cat++; } };
  await assert.rejects(c._connectSender(s, 5, undefined, true), e => quaGio(e)); assert.equal(await c._connectSender(s, 5, undefined, true), 'đường 5'); await doi(() => cat === 1);
  assert.equal(await noiLai(c), true); assert.equal(don, 2); assert.equal(await noiLai(c), false); assert.equal(await noiLai({}), false);
  await assert.rejects(conChay(() => new Promise(() => {}), 30), e => quaGio(e)); assert.equal(await conChay(async cham => { for (let i = 0; i < 8; i++) { await new Promise(r => setTimeout(r, 15)); cham(); } return 'xong'; }, 60), 'xong'); let tat = false; await assert.rejects(conChay((_, s) => { s.addEventListener('abort', () => { tat = true; }); return new Promise(() => {}); }, 20, 'đứng')); assert.equal(tat, true);
  const k = A.nick.t1; let lan = 0; assert.equal(await k.tai(async () => { if (++lan === 1) throw Object.assign(new Error('Media request deadline exceeded'), { errorMessage: 'TIMEOUT' }); return lan; }), 2); lan = 0; await assert.rejects(k.tai(async () => { lan++; throw new Error('PEER_ID_INVALID'); })); assert.equal(lan, 1);
});

test('gửi nhiều gói liền, gói nào cũng tải ngược về so; gói hỏng thì gửi lại và không xoá bản gốc', async () => {
  const T = [0, 1, 2, 3, 4].map(i => { const b = crypto.randomBytes(i === 4 ? 40 * MB : 12 * MB + i * 1000); return { b, r: tin('file', { name: `t${i}.bin` }, b) }; }), goc = A.luu.mang.tep; let gui = 0;
  A.luu.mang.tep = async function (...a) { const id = await goc.apply(this, a); if (++gui === 2) { const b = M.tepB.get(`${this.id}/${id}`); b[b.length >> 1] ^= 1; } return id; };
  await chay(); assert.equal(gui, 4); /* ba gói, cộng một lần gửi lại tệp bị hỏng */ for (const t of T) assert.ok(fs.existsSync(dong(t.r).path));
  gui = 1; const mot = tin('file', { name: 'mot.bin' }, crypto.randomBytes(9000)); await chay(); assert.equal(cat(mot), undefined); assert.ok(fs.existsSync(dong(mot).path)); assert.match((await goi('state')).j.luu.loi, /không khớp/); await chay(); assert.ok(cat(mot).chac > 0);
  assert.ok(T.every(t => cat(t.r).chac > 0)); assert.equal((await goi('state')).j.luu.con, 0); assert.equal((await goi('state')).j.luu.loi, undefined); assert.equal(cat(T[4].r).off, 0); // tệp to đi một gói riêng
  await A.tep.bocNen({ nghi: 0 }); A.luu.giu = 0; assert.equal(await A.luu.don(), 6); A.luu.giu = 72e5; for (const t of T) { assert.equal(dong(t.r).path, null); const q = await lay(`/f/${t.r}`); assert.ok(t.b.equals(Buffer.from(await q.arrayBuffer()))); } delete A.luu.mang.tep;
});

test('bản tạm: giữ hai giờ sau lần mở cuối, quá mức thì bỏ cái cũ trước, không đụng tệp ngoài kho riêng', async () => {
  const R = [1, 2, 3].map(i => tin('file', { name: `g${i}.bin` }, Buffer.alloc(1000 * i, i))); await chay(); await A.tep.bocNen({ nghi: 0 }); const luc = (r, p) => { kho.q('UPDATE tep SET ts=? WHERE r=?').run(Date.now() - p * 6e4, r); A.tep.mo.delete(`${r}:0`); };
  for (const x of kho.q('SELECT r FROM tep WHERE path IS NOT NULL').all()) luc(x.r, 1); luc(R[0], 180); luc(R[1], 30); assert.equal(await A.luu.don(), 1); assert.equal(dong(R[0]).path, null); assert.ok(dong(R[1]).path); luc(R[2], 180); await lay(`/f/${R[2]}`); assert.equal(await A.luu.don(), 0); // vừa mở thì giữ
  A.luu.tran = 0; assert.equal(await A.luu.don(), 1); assert.equal(dong(R[1]).path, null); assert.ok(dong(R[2]).path); A.luu.tran = 2048 * MB; A.tep.trong = () => 1e9; A.tep.mo.set(`${R[2]}:0`, Date.now() - 12 * 6e4); luc(R[2], 12); assert.equal(await A.luu.don(), 1); A.tep.trong = () => 100 * 1024 * MB;
  const ngoai = path.join(D, 'cua-bot.bin'), r = tin('file', { name: 'n.bin' }); fs.writeFileSync(ngoai, 'của bot'); A.tep.ghi(r, 0, { path: ngoai, name: 'n.bin', size: 8, st: 'ok' }); await chay(); await A.tep.bocNen({ nghi: 0 }); assert.ok(cat(r).chac); luc(r, 999); assert.equal(await A.luu.don(), 0); assert.ok(fs.existsSync(ngoai)); fs.rmSync(ngoai); A.tep.ghi(r, 0, { name: 'n.bin', st: 'het' });
});

test('Telegram đứt thì báo tạm thời, không ghi là mất; hỏi tới đâu thì trả lời tới đó', async () => {
  const b = crypto.randomBytes(3 * MB), r = tin('file', { name: 'bao gia.pdf' }, b); await chay(); await A.tep.bocNen({ nghi: 0 }); A.luu.giu = 0; await A.luu.don(); A.luu.giu = 72e5; const m = A.luu.mang; A.luu.mang = null; const q = await lay(`/f/${r}`); assert.equal(q.status, 503); assert.match((await q.json()).loi, /Tệp vẫn còn trên đó/); assert.deepEqual(dong(r), { st: 'ok', path: null, size: 3 * MB, tries: 0 }); A.luu.mang = m;
  const c1 = await lay(`/f/${r}?co=1`); assert.equal(c1.status, 503); // lần hỏi tiếp nhận luôn lỗi vừa rồi
  const goc = m.khoi; m.khoi = async function (...a) { await new Promise(x => setTimeout(x, 80)); return goc.apply(this, a); }; const d = await lay(`/f/${r}?co`); assert.equal(d.status, 202); assert.equal((await d.json()).dang, true); let cuoi = null, thay = 0; for (;;) { const q = await lay(`/f/${r}?co=1`), j = await q.json(); if (q.status !== 202) { cuoi = [q.status, j]; break; } thay = Math.max(thay, j.n); assert.ok(!j.tong || j.tu === 'Telegram'); } delete m.khoi;
  assert.ok(thay > 0); assert.deepEqual(cuoi, [200, { ok: true, xem: 'pdf', ten: 'bao gia.pdf', size: 3 * MB }]); assert.ok(b.equals(Buffer.from(await (await lay(`/f/${r}`)).arrayBuffer())));
  const x = await lay(`/f/${r}?x`, { range: 'bytes=10-19' }); assert.equal(x.status, 206); assert.equal(x.headers.get('content-type'), 'application/octet-stream'); assert.equal(x.headers.get('content-disposition'), null); assert.ok(b.subarray(10, 20).equals(Buffer.from(await x.arrayBuffer()))); assert.match((await lay(`/f/${r}?dl`)).headers.get('content-disposition'), /^attachment/);
});

test('tệp to của Zalo: tải nền bỏ qua, rồi tải riêng từng tệp khi ổ đĩa đủ chỗ', async () => {
  const to = Buffer.alloc(70 * MB, 7), G = []; zalo = async u => { G.push(u); return u.endsWith('chet') ? new Response('', { status: 404 }) : new Response(to, { headers: { 'content-length': u.endsWith('qua') ? String(1901 * MB) : String(to.length) } }); };
  const a = tin('file', { name: 'ban ve.zip', size: to.length, href: 'https://z/to' }), q = tin('file', { name: 'phim.mkv', size: 1901 * MB, href: 'https://z/qua' }), c = tin('file', { name: 'cu.zip', size: 5, href: 'https://z/chet' }); await A.tep.nen({ nghi: 0 }); assert.equal(dong(a).st, 'lon'); assert.equal(dong(q).st, 'lon'); assert.equal(dong(c).st, 'het');
  A.tep.trong = () => 12 * 1024 * MB + 100 * MB; assert.equal(await A.tep.nenTo({ nghi: 0 }), 0); assert.equal(dong(a).st, 'lon'); A.tep.trong = () => 13 * 1024 * MB; A.luu.so1.conB = 3 * 1024 * MB; assert.equal(await A.tep.nenTo({ nghi: 0 }), 0); A.luu.so1.conB = 0; assert.equal(await A.tep.nenTo({ nghi: 0 }), 1); assert.equal(dong(a).st, 'ok'); assert.equal(dong(a).size, to.length); assert.equal(dong(q).st, 'lon'); A.tep.trong = () => 100 * 1024 * MB;
  await chay(); assert.ok(cat(a).chac > 0); const l = await lay(`/f/${q}`); assert.equal(l.status, 404); assert.match((await l.json()).loi, /1,9 GB/); assert.match((await (await lay(`/f/${c}`)).json()).loi, /Link của Zalo đã hết hạn/);
  const b = tin('file', { name: 'ban ve.zip', size: to.length, href: 'https://z/chet' }), n = await lay(`/f/${b}?co`), v = n.status === 202 ? await doi(async () => { const k = await lay(`/f/${b}?co=1`); return k.status === 200 && k.json(); }) : await n.json(); assert.equal(v.ban, kho.q('SELECT ts FROM msg WHERE r=?').get(a).ts); assert.equal(dong(b).size, to.length); // link chết thì dùng bản cùng tên, cùng dung lượng
  let dut = 0; zalo = async () => { dut++; throw new Error('đứt mạng'); }; const e = tin('file', { name: 'e.bin', size: 9, href: 'https://z/e' }), k = await lay(`/f/${e}`); assert.equal(k.status, 503); assert.match((await k.json()).loi, /mạng trục trặc/); assert.equal(dong(e).st, 'loi'); assert.equal(dut, 1); zalo = async () => new Response('', { status: 404 });
});

test('ảnh cỡ vừa cho khung chat; tin tự xoá thì không cất; thư nói đúng nguồn', async () => {
  const { createCanvas } = await import('@napi-rs/canvas'), k = createCanvas(2000, 1000); k.getContext('2d').fillRect(0, 0, 900, 900); const anh = await k.encode('png'), r = tin('photo', { name: 'a.png' }, anh), v = await lay(`/v/${r}`); assert.equal(v.headers.get('content-type'), 'image/jpeg'); const { loadImage } = await import('@napi-rs/canvas'), im = await loadImage(Buffer.from(await v.arrayBuffer())); assert.deepEqual([im.width, im.height], [720, 360]);
  const t = tin('photo', { name: 'b.png' }, PNG); kho.q('INSERT INTO tan(r,at) VALUES(?,?)').run(t, Date.now() + 1e7); await chay(); assert.ok(cat(r)); assert.equal(cat(t), undefined);
  const m = kho.add({ id: 'm1:a', conv: kho.setConv({ acc: 'm1', zid: 'x', type: 2, name: 'Thư' }), ts: Date.now(), uid: 'a@b.vn', who: 'A', kind: 'mail', text: '', x: { sub: 'S', files: [{ name: 'to.pdf', size: 9 }] } }); A.tep.ghi(m, 0, { name: 'to.pdf', size: 9, st: 'lon' }); assert.match((await (await lay(`/f/${m}/0`)).json()).loi, /hộp thư/); assert.equal(dong(m).st, 'lon');
  const p = A.tep.duong(`${m}-0`, Date.now(), 'to.pdf'); fs.writeFileSync(p, '%PDF-1.4'); A.tep.ghi(m, 0, { path: p, name: 'to.pdf', mime: 'application/octet-stream', size: 8, st: 'ok' }); assert.equal((await (await lay(`/f/${m}/0?co`)).json()).xem, 'pdf'); const pd = await lay(`/f/${m}/0`); assert.equal(pd.headers.get('content-type'), 'application/pdf'); await pd.arrayBuffer(); for (const [ten, d, xem] of [['hoa don.xml', '<?xml version="1.0"?>', ''], ['Bao gia 22.12', '%PDF-1.4', 'pdf'], ['hong.pdf', '<html>', 'pdf']]) { fs.writeFileSync(p, d); A.tep.ghi(m, 0, { path: p, name: ten, mime: 'application/pdf', size: d.length, st: 'ok' }); assert.equal((await (await lay(`/f/${m}/0?co`)).json()).xem, xem, ten); } fs.writeFileSync(p, '%PDF-1.4'); A.tep.ghi(m, 0, { path: p, name: 'to.pdf', mime: 'application/octet-stream', size: 8, st: 'ok' });
});

test('trình xem PDF chỉ đưa ra đúng tệp cần, luồng giải mã được chạy WebAssembly', async () => {
  const w = await lay('/pdfjs/legacy/build/pdf.worker.min.mjs'); assert.equal(w.status, 200); assert.match(w.headers.get('content-type'), /javascript/); assert.match(w.headers.get('content-security-policy'), /script-src 'self' 'wasm-unsafe-eval'/); await w.arrayBuffer(); const m = await lay('/pdfjs/legacy/web/pdf_viewer.css'); assert.match(m.headers.get('content-type'), /css/); assert.ok(!m.headers.get('content-security-policy').includes('wasm')); await m.arrayBuffer(); assert.equal((await lay('/pdfjs/wasm/openjpeg.wasm')).headers.get('content-type'), 'application/wasm'); assert.equal((await lay('/pdfjs/cmaps/UniGB-UCS2-H.bcmap')).status, 200);
  for (const p of ['/pdfjs/package.json', '/pdfjs/legacy/build/..%2f..%2fpackage.json', '/pdfjs/build/pdf.mjs', '/pdfjs/legacy/web/', '/pdfjs/wasm/.x']) assert.equal((await lay(p)).status, 404, p);
});
