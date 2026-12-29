// Khoá app không được làm mất chữ đang gõ, và đăng xuất ở màn khoá phải hỏi khi còn thứ chỉ nằm trong trang.
// Chạy bằng trình duyệt thật (Chromium), máy không có playwright thì bỏ qua cả tệp.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import { createRequire } from 'node:module';
import { dung } from '../server.mjs';
import { vaoGia, zaloGia } from './gia-zalo.mjs';

let A, U, ck, data, z; const br = await (async () => { try { return await createRequire(import.meta.url)('playwright').chromium.launch(); } catch { return null; } })(), skip = br ? false : 'máy này không có playwright hoặc chưa tải Chromium cho nó';
const ngu = ms => new Promise(r => setTimeout(r, ms)), doi = async (f, ms = 8000) => { const t = Date.now(); for (;;) { const r = await f(); if (r) return r; if (Date.now() - t > ms) throw new Error(`đợi quá lâu: ${f}`); await ngu(25); } };
const goi = async (k, b) => { const r = await fetch(`${U}/api/${k}`, { method: b === undefined ? 'GET' : 'POST', headers: { cookie: ck || '', ...(b === undefined ? {} : { 'content-type': 'application/json', 'x-mm': '1' }) }, body: b === undefined ? undefined : JSON.stringify(b) }); return { st: r.status, j: await r.json().catch(() => null), r }; };
const AN = 'z2:0:40001', MK = 'mat-khau-thu', hop = () => Object.assign(new EventEmitter(), { usable: true, close() { this.usable = false; this.emit('close'); }, logout: async () => {}, list: async () => [{ path: 'INBOX' }], mailboxOpen: async () => ({ uidValidity: 1n, exists: 0, uidNext: 1 }), search: async () => [], async *fetch() {} });
/** Trang của một máy đăng nhập riêng. hoi: những câu trình duyệt hỏi lúc rời trang. */
const trang = async () => {
  ck = (await goi('vao', { mk: MK })).r.headers.get('set-cookie').split(';')[0]; const c = await br.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' }), [name, value] = ck.split('='); await c.addCookies([{ name, value, url: U }]);
  const p = await c.newPage(); p.loi = []; p.hoi = []; p.on('pageerror', e => p.loi.push(e.message)); p.on('dialog', d => { p.hoi.push(d.type()); d.dismiss().catch(() => {}); }); await p.goto(`${U}/#tin-${AN}`); await p.waitForSelector('#draft'); return p;
};
const xong = async p => { assert.deepEqual(p.loi, []); await p.context().close(); };
/** Cửa sổ khác của cùng máy bấm Khoá ngay: máy chủ khoá trước, trang này biết sau */
const khoaKia = async () => assert.equal((await goi('khoaman/khoa', {})).st, 200);
const moKhoa = async p => { await p.waitForSelector('#khoam[open]'); await p.fill('#khoam [name=mk]', MK); await p.keyboard.press('Enter'); await p.waitForFunction(() => !document.querySelector('#khoam').open); };
const nhap = async () => (await goi(`conv?id=${AN}`)).j.nhap?.chu || '', ra = p => p.click('#khoam [data-k=ra]'), cau = p => p.textContent('#khoam .warn');

before(async () => {
  if (!br) return; data = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-khtr-')); z = await zaloGia({ nguoi: { 40001: 'An Vật Tư' }, nhom: {} });
  A = await dung({ data, bot: '', port: 0, tele: null, batTele: false, claude: { co: false }, log: () => {}, hoan: 0, nhip: 40, zalo: vaoGia(z), mail: { tao: async () => hop(), taoGui: () => ({ sendMail: async () => {} }) } }); U = `http://127.0.0.1:${A.port}`; ck = (await goi('vao', { mk: MK })).r.headers.get('set-cookie').split(';')[0];
  await goi('mail', { acc: 'm1', hang: 'google', user: 'toi@gmail.com', pass: 'a' }); await goi('zalo/qr', { acc: 'z2', hieu: true }); await goi('set', { gui: true }); await doi(() => A.nick.z2?.tt.st === 'ok'); z.tin('40001', 'Chào anh', {}); await doi(() => A.kho.conv(AN));
});
after(async () => { await br?.close(); await A?.tat(); if (data) fs.rmSync(data, { recursive: true, force: true }); });

test('gõ xong chưa kịp cất nháp thì app khoá: mở khoá là nháp được cất, câu đã gửi không sống lại', { skip }, async () => {
  const p = await trang(), f = p.waitForResponse(r => r.url().endsWith('/api/nhap')); await p.fill('#draft', 'câu gõ sát lúc khoá'); await khoaKia(); assert.equal((await f).status(), 423);
  await moKhoa(p); await doi(async () => (await nhap()) === 'câu gõ sát lúc khoá'); assert.equal(await p.inputValue('#draft'), 'câu gõ sát lúc khoá');
  const g = p.waitForResponse(r => r.url().endsWith('/api/gui')); /* tin đi rồi mới khoá. Khoá trước thì tin bị từ chối, chữ quay lại ô soạn là đúng */ await p.route('**/api/nhap', async r => { await g; await khoaKia(); await r.continue(); }, { times: 1 }); await p.click('[data-a=gui]'); assert.equal((await g).status(), 200); await moKhoa(p); await doi(async () => (await nhap()) === ''); assert.equal(await p.inputValue('#draft'), ''); await xong(p);
});
test('câu từ chối về trễ, lúc đã mở khoá rồi: không bắt gõ mã lần nữa, nháp vẫn được cất', { skip }, async () => {
  const p = await trang(); let tha; const cho = new Promise(r => { tha = r; }); await p.route('**/api/nhap', async r => { await khoaKia(); const x = await r.fetch(); assert.equal(x.status(), 423); await cho; await r.fulfill({ response: x }); }, { times: 1 });
  await p.fill('#draft', 'nháp bị từ chối trễ'); await moKhoa(p); const f = p.waitForResponse(r => r.url().endsWith('/api/nhap') && r.ok()); tha(); await f; await p.waitForFunction(() => !document.querySelector('#khoam').open); assert.equal(await nhap(), 'nháp bị từ chối trễ'); assert.equal(await p.inputValue('#draft'), 'nháp bị từ chối trễ'); await p.fill('#draft', ''); await doi(async () => (await nhap()) === ''); await xong(p);
});
test('thư chưa kịp lưu thì app khoá: đăng xuất phải hỏi, mở khoá thì thư được lưu', { skip }, async () => {
  const p = await trang(); await p.click('[data-a=themmoi]'); await p.click('[role=menuitem][data-a=thumoi]'); await p.click('#thn'); await p.keyboard.type('Thư gõ sát lúc khoá'); await khoaKia(); await p.waitForSelector('#khoam[open]'); await ngu(1400);
  await ra(p); assert.match(await cau(p), /^Còn 1 tin, thư hay tệp/); assert.equal((await goi('state')).st, 423, 'mới hỏi thôi, chưa đăng xuất'); const f = p.waitForResponse(r => r.url().endsWith('/api/thu/luu')); await moKhoa(p); assert.equal((await f).status(), 200); await xong(p);
});
test('tệp chưa lên được máy chủ: đăng xuất ở màn khoá hỏi một lần, bấm lần nữa thì ra hẳn, trình duyệt không hỏi thêm', { skip }, async () => {
  const p = await trang(); await p.route('**/api/tailen*', r => r.abort()); await p.evaluate(() => { const d = new DataTransfer(); d.items.add(new File(['x'], 'gia.txt', { type: 'text/plain' })); document.querySelector('#draft').dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); }); await p.waitForSelector('#kem [data-k]');
  await khoaKia(); await p.waitForSelector('#khoam[open]'); await ra(p); assert.match(await cau(p), /đăng xuất là mất/); assert.equal((await goi('state')).st, 423);
  // mở nhầm mã rồi bấm Đăng xuất thì hỏi lại từ đầu
  await p.fill('#khoam [name=mk]', 'sai-mat-khau'); await p.keyboard.press('Enter'); await p.waitForFunction(() => /không đúng/.test(document.querySelector('#khoam .warn').textContent)); await ra(p); assert.match(await cau(p), /đăng xuất là mất/); assert.equal((await goi('state')).st, 423);
  await ra(p); await p.waitForSelector('#gate form[data-f=vao]'); assert.equal((await goi('state')).st, 401); assert.deepEqual(p.hoi, []); await xong(p);
});
test('không còn gì dở thì đăng xuất ở màn khoá đi luôn', { skip }, async () => { const p = await trang(); await ngu(300); await khoaKia(); await p.waitForSelector('#khoam[open]'); await ra(p); await p.waitForSelector('#gate form[data-f=vao]'); assert.equal((await goi('state')).st, 401); await xong(p); });
