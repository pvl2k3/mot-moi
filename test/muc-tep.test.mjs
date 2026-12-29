// Chưa có kho Telegram: phần app tự tải ảnh, tệp có mức dừng; mở bằng tay thì luôn tải; không tự xoá gì. Có kho thì không đổi gì.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { dung } from '../server.mjs';
import { claudeGia, PNG } from './gia.mjs';
import { MayTg } from './gia-tg.mjs';

const MB = 1048576, GB = 1024 * MB, M = new MayTg(), doi = async (f, ms = 8000) => { const h = Date.now() + ms; for (;;) { const v = await f(); if (v) return v; if (Date.now() > h) assert.fail(`đợi quá lâu: ${f}`); await new Promise(r => setTimeout(r, 10)); } };
let A, U, D, kho, ck = '', so = 0, G = []; const LOG = [];
const goi = async (k, b) => { const q = await fetch(`${U}/api/${k}`, { method: b === undefined ? 'GET' : 'POST', headers: { cookie: ck, 'content-type': 'application/json', 'x-mm': '1' }, body: b === undefined ? undefined : JSON.stringify(b) }); if (q.headers.get('set-cookie')) ck = q.headers.get('set-cookie').split(';')[0]; return { st: q.status, j: await q.json().catch(() => null) }; };
const tin = (kind, x) => kho.add({ id: `z2:${++so}`, conv: kho.setConv({ acc: 'z2', zid: '9', type: 0, name: 'Khách' }), ts: Date.now() - 36e5 + so, uid: '9', who: 'Khách', kind, text: x.name || '', x }), anh = () => tin('photo', { href: `https://z/${so}.png` });
const dong = r => kho.q('SELECT st,path,size FROM tep WHERE r=? AND i=0').get(r), nen = async () => { A.tep.lanQuet = 0; G = []; const n = await A.tep.nen({ nghi: 0 }); return [n, G.length]; };
/** Giả như trên máy chủ đang có sẵn một tệp nặng chừng này */
const nang = b => { const r = tin('file', { name: `nang-${so}.bin` }), p = A.tep.duong(r, Date.now(), 'a.bin'); fs.writeFileSync(p, 'x'); A.tep.ghi(r, 0, { path: p, name: 'a.bin', size: b, st: 'ok' }); return { r, p }; };
before(async () => {
  D = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-muctep-')); A = await dung({ data: D, bot: '', port: 0, claude: claudeGia, log: s => LOG.push(s), nen: false, hoan: 0, nhipLuu: 3e6, nhipDoc: 3e6, luu: { nhipNk: 1e9, nghiGoi: 0 }, tg: { tao: M.tao, nghi: 0, env: { TG_API_ID: '1', TG_API_HASH: 'x'.repeat(32), TG_GROUP_ID: '-1001' } }, tep: { choPhepFn: u => u.startsWith('https://z/'), fetchFn: async u => { G.push(u); const b = u.endsWith('.zip') ? Buffer.alloc(70 * MB, 1) : PNG; return new Response(b, { headers: { 'content-type': u.endsWith('.zip') ? 'application/zip' : 'image/png', 'content-length': String(b.length) } }); } } });
  await A.xong; U = `http://127.0.0.1:${A.port}`; kho = A.kho; A.tep.trong = () => 200 * GB; await goi('vao', { mk: 'mat-khau-thu' });
});
after(async () => { await A.tat(); fs.rmSync(D, { recursive: true, force: true }); });

test('tới mức thì thôi tự tải, mở bằng tay vẫn tải, không xoá gì; nới mức thì tải tiếp phần đã bỏ qua', async () => {
  kho.set('tep.tran', 1); const cu = nang(GB - 2.5 * PNG.length), R = Array.from({ length: 6 }, anh); assert.deepEqual(await nen(), [3, 3], 'tải cho tới khi chạm mức'); assert.equal(R.filter(r => dong(r)).length, 3); assert.deepEqual(await nen(), [0, 0]);
  const con = R.find(r => !dong(r)), q = await fetch(`${U}/f/${con}`, { headers: { cookie: ck } }); assert.equal(q.status, 200); assert.ok(PNG.equals(Buffer.from(await q.arrayBuffer())), 'mở bằng tay vẫn tải'); assert.ok(fs.existsSync(cu.p)); assert.equal(kho.q("SELECT count(*) n FROM tep WHERE path IS NULL").get().n, 0);
  const m = (await goi('state')).j.tep.muc; assert.deepEqual([m.tran, m.dat, m.qua, m.b > GB], [GB, 1, true, true]); assert.equal(LOG.filter(s => /thôi tự tải/.test(s)).length, 1, 'chỉ báo một lần');
  assert.equal((await goi('set', { tranTep: 5 })).j.tep.muc.qua, false); assert.equal((await nen())[1], 2); assert.ok(R.every(r => dong(r).st === 'ok'));
});
test('tệp to chỉ lấy khi còn lọt trong mức', async () => {
  kho.set('tep.tran', 6); const r = tin('file', { name: 'ban ve.zip', size: 70 * MB, href: 'https://z/a.zip' }); A.tep.ghi(r, 0, { name: 'ban ve.zip', size: 70 * MB, st: 'lon' }); const n = nang(5 * GB - 50 * MB); await goi('state'); G = []; assert.equal(await A.tep.nenTo({ nghi: 0 }), 0); assert.equal(G.length, 0); assert.equal(dong(r).st, 'lon');
  kho.q('DELETE FROM tep WHERE r=?').run(n.r); await goi('state'); assert.equal(await A.tep.nenTo({ nghi: 0 }), 1); assert.equal(dong(r).size, 70 * MB);
});
test('chọn mức: chỉ nhận mức có sẵn, 0 là không giới hạn, bỏ chọn thì về mặc định theo cỡ ổ đĩa', async () => {
  await goi('set', { tranTep: 7 }); assert.equal(kho.get('tep.tran'), 6, 'số lạ thì bỏ qua'); nang(700 * GB); let m = (await goi('set', { tranTep: 0 })).j.tep.muc; assert.deepEqual([m.tran, m.qua], [0, false]); const r = anh(); await nen(); assert.equal(dong(r).st, 'ok');
  m = (await goi('set', { tranTep: null })).j.tep.muc; const s = fs.statfsSync(D); assert.equal(m.tran, Math.min(20 * GB, Math.floor(s.blocks * s.bsize / 5))); assert.equal(m.san, m.tran); assert.equal(m.dat, null); assert.equal(m.qua, true);
});
test('biết đang chiếm bao nhiêu mà không phải cộng lại mỗi lần hỏi', async () => {
  await goi('state'); const goc = kho.q; let cong = 0; kho.q = function (s) { if (/sum\(/i.test(s)) cong++; return goc.apply(this, arguments); }; try { const t = A.tep.chiem(); for (let i = 0; i < 500; i++) A.tep.quaMuc(); assert.equal(A.tep.chiem(), t); assert.equal(cong, 0); } finally { delete kho.q; }
  assert.equal((await goi('state')).j.tep.muc.b, kho.q("SELECT sum(size) b FROM tep WHERE st='ok' AND path IS NOT NULL").get().b);
});
test('có kho Telegram thì không có mức; kho cũ còn mã hoá đang tạm dừng thì tính như chưa có kho', async () => {
  await goi('tele/vao', {}); await doi(() => M.quet); M.quet(); await doi(async () => (await goi('state')).j.luu.timXong); A.luu.chayTep = async () => {}; assert.equal((await goi('luu/tao', {})).st, 200); await doi(async () => (await goi('state')).j.luu.st === 'ok'); assert.equal((await goi('state')).j.tep.muc, undefined); const r = anh(); A.tep.lucChiem = 0; await nen(); assert.equal(dong(r).st, 'ok'); assert.equal(A.tep.lucChiem, 0, 'có kho thì khỏi cộng'); assert.equal(!!A.tep.dayMuc, false);
  kho.set('luu.k', 'x'); kho.set('luu.ro', null); assert.equal((await goi('state')).j.tep.muc.qua, true); const r2 = anh(); await nen(); assert.equal(dong(r2), undefined); kho.set('luu.ro', true); kho.set('luu.k', null); await nen(); assert.equal(dong(r2).st, 'ok');
});
