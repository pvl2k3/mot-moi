// Thư nháp và khung chung: thư gửi hỏng để lại dấu đỏ, trả lời viết dở mở lại được, thư đang hẹn giờ mở ra rồi đóng thì nhắc hẹn lại, nhắc quên kèm tệp cả khi trả lời, đọc thư trên điện thoại, cột trái và hàng nguồn ở Kho.
// Phần màn hình mở bằng trình duyệt thật (Chromium), máy không có playwright thì bỏ qua các bài đó.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import { createRequire } from 'node:module';
import { simpleParser } from 'mailparser';
import { dung } from '../server.mjs';

let A, U, ck, data, sai = null; const GUI = [], T0 = Date.now() - 5 * 36e5;
const br = await (async () => { try { return await createRequire(import.meta.url)('playwright').chromium.launch(); } catch { return null; } })(), skip = br ? false : 'máy này không có playwright hoặc chưa tải Chromium cho nó';
const ngu = ms => new Promise(r => setTimeout(r, ms)), doi = async (f, ms = 8000) => { for (const h = Date.now() + ms; Date.now() < h;) { const r = await f(); if (r) return r; await ngu(25); } throw new Error(`Đợi không thấy: ${f}`); };
const goi = async (k, b) => { const r = await fetch(`${U}/api/${k}`, { method: b === undefined ? 'GET' : 'POST', headers: { cookie: ck || '', ...(b === undefined ? {} : { 'content-type': 'application/json', 'x-mm': '1' }) }, body: b === undefined ? undefined : JSON.stringify(b) }); return { st: r.status, j: await r.json().catch(() => null), r }; };
const b64 = s => `=?utf-8?B?${Buffer.from(s).toString('base64')}?=`, HOP = { INBOX: [], Sent: [] };
const vao = (id, ten, dc, sub, chu, html) => HOP.INBOX.push([HOP.INBOX.length + 1, Buffer.from([`From: ${b64(ten)} <${dc}>`, 'To: toi@gmail.com, kho@ncc.example', `Subject: ${b64(sub)}`, `Message-ID: <${id}@ban>`, 'MIME-Version: 1.0', `Content-Type: text/${html ? 'html' : 'plain'}; charset=utf-8`, '', html || chu].join('\r\n')), T0 + HOP.INBOX.length * 6e4]);
const may = () => { let mo = 'INBOX'; return Object.assign(new EventEmitter(), {
  usable: true, close() { this.usable = false; this.emit('close'); }, logout: async () => {}, list: async () => [{ path: 'INBOX' }, { path: 'Sent', specialUse: '\\Sent' }], mailboxOpen: async function (f) { mo = f; this.mailbox = { path: f }; return { uidValidity: 1n, exists: HOP[f].length, uidNext: (HOP[f].at(-1)?.[0] || 0) + 1 }; },
  search: async q => HOP[mo].filter(x => (!q.uid || x[0] >= Number(q.uid.split(':')[0])) && (!q.header || x[1].toString().includes(q.header['message-id']))).map(x => x[0]),
  fetchOne: async u => { const x = HOP[mo].find(x => x[0] === Number(u)); return x && { uid: x[0], size: x[1].length, source: x[1], internalDate: new Date(x[2]), flags: new Set(['\\Seen']) }; },
  async *fetch(l) { for (const [u, b] of [...HOP[mo]]) if (l.includes(':') || l.split(',').includes(String(u))) { const p = await simpleParser(b); yield { uid: u, size: b.length, flags: new Set(['\\Seen']), envelope: { from: p.from.value, messageId: p.messageId } }; } },
}); };
const dongT = id => A.kho.q('SELECT r,conv FROM msg WHERE id=?').get(`m1:<${id}@ban>`), nhung = { ten: 'Hồng Nhung', dc: 'nhung@khac.example' };
const dau = async () => (await goi('state')).j.thuDau, luu = async (id, chu, them = {}) => { const { j, st } = await goi('thu/luu', { acc: 'm1', toi: [nhung], sub: 'Re: thu', html: `<div>${chu}</div>`, tep: [], ...(id ? { tl: { r: dongT(id).r, kieu: 'tl' } } : {}), ...them }); assert.equal(st, 200, JSON.stringify(j)); return j.id; };
const BANG = `<table border="1" style="font-size:13px"><tr>${Array.from({ length: 13 }, (_, i) => `<th nowrap style="min-width:70px">Cột ${i + 1}</th>`).join('')}</tr>${Array.from({ length: 60 }, () => `<tr>${'<td><img src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" width="38" height="8">350</td>'.repeat(13)}</tr>`).join('')}</table>`;
before(async () => {
  for (let i = 1; i <= 9; i++) vao(`t${i}`, 'Hồng Nhung', 'nhung@khac.example', `Hồ sơ tầng ${i}`, 'Anh xem giúp em nhé.'); vao('bang', 'An Vật Tư', 'an@ncc.example', 'Bảng khối lượng', '', BANG);
  data = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-tn-')); A = await dung({ data, port: 0, bot: '', tele: null, batTele: false, claude: { co: false }, log: () => {}, hoan: 60, nhip: 60, nen: false, mail: { tao: async () => may(), choCat: 20, nghiBu: 1, taoGui: () => ({ sendMail: async o => { if (sai) throw new Error(sai); GUI.push(await simpleParser(o.raw)); HOP.Sent.push([HOP.Sent.length + 1, Buffer.from(o.raw), Date.now()]); } }) } });
  U = `http://127.0.0.1:${A.port}`; ck = (await goi('vao', { mk: 'mat-khau-thu' })).r.headers.get('set-cookie').split(';')[0]; assert.equal((await goi('mail', { acc: 'm1', hang: 'google', user: 'toi@gmail.com', pass: 'a' })).st, 200);
  await doi(() => A.hop.m1.tt.st === 'ok' && A.hop.m1.buXong && dongT('bang') && dongT('t9')); await goi('set', { gui: true });
});
after(async () => { await br?.close(); await A?.tat(); if (data) fs.rmSync(data, { recursive: true, force: true }); });
const trang = async (w, h = w < 900 ? 844 : 768) => { const c = await br.newContext({ viewport: { width: w, height: h }, hasTouch: w < 900, isMobile: w < 900, serviceWorkers: 'block' }), [n, v] = ck.split('='); await c.addCookies([{ name: n, value: v, url: U }]); const p = await c.newPage(); p.setDefaultTimeout(6000); p.loi = []; p.on('pageerror', e => p.loi.push(e.message)); return p; };
const mo = (p, id) => p.goto(`${U}/#${encodeURIComponent(`tin-${dongT(id).conv}`)}`), dong = async p => { assert.deepEqual(p.loi, []); await p.context().close(); };
const hangCua = (p, id) => p.locator(`.it[data-v="${dongT(id).conv}"]`), soNhap = () => A.kho.q('SELECT count(*) n FROM thunhap').get().n, xoaHet = async () => { sai = null; for (const d of A.kho.q('SELECT id,gui FROM thunhap').all()) { if (d.gui) await goi('gui/huy', { id: d.gui }); await goi('thu/bo', { nhap: d.id }); } assert.equal(soNhap(), 0); };

/* ---------- thư gửi hỏng ---------- */
test('máy chủ đếm thư gửi hỏng theo hộp, bấm Gửi lại hay xoá nháp thì hết; trả lời nhanh hỏng không đếm vào đây', async () => {
  sai = 'Hộp thư từ chối'; const g = (await goi('thu/gui', { acc: 'm1', toi: [nhung], sub: 'Hồ sơ', html: '<div>Gửi em</div>', tep: [] })).j; await doi(async () => (await dau()).hong.m1 === 1);
  const q = (await goi('gui', { id: dongT('t9').conv, text: 'Trả lời nhanh', tl: dongT('t9').r })).j; await doi(() => A.kho.q('SELECT st FROM gui WHERE id=?').get(q.id).st === 'loi'); assert.equal((await dau()).hong.m1, 1); await goi('gui/bo', { id: q.id });
  sai = null; await goi('gui/lai', { id: g.id }); await doi(async () => !(await dau()).hong.m1); await doi(() => soNhap() === 0);
  sai = 'Hộp thư từ chối'; const h = (await goi('thu/gui', { acc: 'm1', toi: [nhung], sub: 'Hồ sơ', html: '<div>Gửi em</div>', tep: [] })).j; await doi(async () => (await dau()).hong.m1 === 1); await goi('thu/bo', { nhap: h.nhap }); assert.deepEqual((await dau()).hong, {}); sai = null;
});
test('thư gửi hỏng đã sửa trong Thư nháp: bấm Gửi lại ở dòng đỏ cũ không gửi bản chưa sửa, gửi từ nháp thì đi đúng một thư', async () => {
  const n0 = GUI.length, x = { acc: 'm1', toi: [nhung], sub: 'Báo giá tầng 9', tep: [] }; sai = 'Hộp thư từ chối'; const g = (await goi('thu/gui', { ...x, html: '<div>Bản cũ</div>' })).j; await doi(async () => (await dau()).hong.m1 === 1); sai = null;
  await luu('', 'x', { ...x, id: g.nhap, html: '<div>Bản đã sửa</div>' }); const r = await goi('gui/lai', { id: g.id }); assert.equal(r.st, 409); assert.match(r.j.err || r.j.loi || JSON.stringify(r.j), /Thư nháp/); await ngu(200); assert.equal(GUI.length, n0);
  const h = await goi('thu/gui', { ...x, id: g.nhap, html: '<div>Bản đã sửa</div>' }); assert.equal(h.st, 200, JSON.stringify(h.j)); await doi(() => GUI.length === n0 + 1); assert.match(GUI.at(-1).text, /Bản đã sửa/); assert.equal((await goi('gui/lai', { id: g.id })).st, 400); await doi(() => soNhap() === 0); assert.equal(GUI.length, n0 + 1);
});
test('màn hình: dòng đỏ hiện ở Tất cả, Hôm nay và hộp thư, bấm vào mở bảng nháp, xoá nháp thì tự mất', { skip }, async () => {
  await luu('', 'nháp thường'); sai = 'Hộp thư từ chối'; await goi('thu/gui', { acc: 'm1', toi: [nhung], sub: 'Hồ sơ gửi hỏng', html: '<div>Gửi em</div>', tep: [] }); await luu('', 'nháp sau'); const p = await trang(1366); await p.goto(`${U}/#homnay`);
  await p.locator('#hns', { hasText: '1 thư chưa gửi được' }).waitFor(); await p.goto(`${U}/#hopthu`); const d = p.locator('.nhapt.hong'); await d.waitFor(); assert.equal((await d.textContent()).trim(), '1 thư chưa gửi được');
  await d.click(); const l = p.locator('.nhds li'); await l.first().waitFor(); assert.match(await l.first().textContent(), /Hồ sơ gửi hỏng.*Chưa gửi được/s, 'thư hỏng đứng đầu bảng'); await l.first().locator('[data-a=thxoanhap]').click(); await d.waitFor({ state: 'detached' }); await dong(p); await xoaHet();
});

/* ---------- trả lời viết dở ---------- */
test('nháp trả lời gắn với đúng thư, bỏ chữ ký, không lẫn nháp chuyển tiếp, cuộc đang ẩn thì không chép chữ', async () => {
  const id = await luu('t1', 'Anh ký rồi nhé</div><div data-ky>Chữ ký của tôi'), { r, conv } = dongT('t1'); await luu('t2', 'xem giúp', { tl: { r: dongT('t2').r, kieu: 'ct' } });
  assert.deepEqual((await dau()).tl, [{ id, r, conv, chu: 'Anh ký rồi nhé' }]); assert.equal((await goi('thu/moi', { r, kieu: 'tl' })).j.cu.id, id); assert.equal((await goi('thu/moi', { r: dongT('t2').r, kieu: 'tl' })).j.cu, undefined);
  A.kho.q('UPDATE conv SET kin=1 WHERE id=?').run(conv); assert.equal((await dau()).tl[0].chu, ''); A.kho.q('UPDATE conv SET kin=0 WHERE id=?').run(conv); await xoaHet();
});
for (const [ten, w] of [['máy tính', 1366], ['điện thoại', 390]]) test(`${ten}: viết trả lời dở rồi đóng ngay thì có chữ Nháp, trong thư có Mở tiếp, bấm Trả lời mở lại đúng nháp đó`, { skip }, async () => {
  const p = await trang(w); await mo(p, 't3'); await p.locator('.thu1 [data-a=thtl]').click(); await p.locator('#thn').click(); await p.keyboard.type('Chiều nay tôi ký'); await p.locator('[data-a=thdong]:visible').click();
  await p.locator('#toast button', { hasText: 'Mở lại' }).click(); await p.locator('#thn', { hasText: 'Chiều nay tôi ký' }).waitFor(); await p.waitForTimeout(600); assert.equal(await p.locator('.thnt').count(), 0, 'đang viết thì không báo viết dở'); await p.locator('[data-a=thdong]:visible').click();
  const n = p.locator('.thnt'); await n.waitFor(); assert.match(await n.textContent(), /Thư trả lời đang viết dở: Chiều nay tôi ký/); await n.locator('button').click(); await p.locator('#thn', { hasText: 'Chiều nay tôi ký' }).waitFor(); await p.locator('[data-a=thdong]:visible').click();
  await n.waitFor(); await p.locator('.thu1 [data-a=thtl]').click(); await p.locator('#thn', { hasText: 'Chiều nay tôi ký' }).waitFor(); await p.keyboard.type('Xin lỗi, '); await p.locator('[data-a=thdong]:visible').click(); await n.filter({ hasText: 'Xin lỗi' }).waitFor(); assert.equal(soNhap(), 1);
  await p.locator('.thu1 [data-a=thtl]').click(); await p.locator('#toast button', { hasText: 'Viết thư khác' }).click(); await doi(async () => (await p.locator('#thn').innerText()).trim() === ''); await p.locator('[data-a=thdong]:visible').click(); assert.equal(soNhap(), 1, 'thư trống không để lại nháp');
  await p.goto(`${U}/#hopthu`); await hangCua(p, 't3').filter({ hasText: /Nháp: ?Xin lỗi, Chiều nay tôi ký/ }).waitFor(); await dong(p); await xoaHet();
});
test('màn hình: trả lời đang hẹn giờ thì bấm Trả lời ra khung mới, nói giờ hẹn, lịch còn nguyên', { skip }, async () => {
  const at = Date.now() + 2 * 36e5, g = (await goi('thu/gui', { acc: 'm1', toi: [nhung], sub: 'Re: x', html: '<div>Bản hẹn giờ</div>', tep: [], tl: { r: dongT('t4').r, kieu: 'tl' }, at })).j; const p = await trang(1366); await mo(p, 't4'); await p.locator('.t.cho', { hasText: 'Bản hẹn giờ' }).waitFor(); assert.equal(await p.locator('.thnt').count(), 0);
  await p.locator('.thu1 [data-a=thtl]').click(); await p.locator('#toast', { hasText: 'Đã có một thư trả lời hẹn gửi lúc' }).waitFor(); assert.doesNotMatch(await p.locator('#thn').innerText(), /Bản hẹn giờ/); assert.equal(A.kho.q('SELECT st FROM gui WHERE id=?').get(g.id).st, 'hen'); await dong(p); await xoaHet();
});

/* ---------- mở thư đang hẹn giờ ra rồi đóng ---------- */
test('màn hình: mở thư hẹn giờ rồi đóng thì nhắc không còn hẹn, một cú bấm là hẹn lại đúng giờ cũ; không tự hẹn ngầm', { skip }, async () => {
  const at = Date.now() + 3 * 36e5, g = (await goi('thu/gui', { acc: 'm1', toi: [nhung], sub: 'Thư hẹn', html: '<div>Nội dung hẹn</div>', tep: [], at })).j, p = await trang(1366), henCon = () => A.kho.q("SELECT at,x FROM gui WHERE st='hen'").all(); await p.goto(`${U}/#hopthu`); await p.locator('#rows .it').first().waitFor();
  const moRa = async () => { await p.evaluate(() => { const b = document.createElement('button'); b.dataset.a = 'thunhap'; b.dataset.v = ''; document.body.append(b); b.click(); b.remove(); }); await p.locator('.nhds [data-a=thmo]').click(); await p.locator('#thn', { hasText: 'Nội dung hẹn' }).waitFor(); };
  await moRa(); await p.locator('[data-a=thdong]:visible').click(); const t = p.locator('#toast', { hasText: 'Thư này không còn hẹn giờ' }); await t.waitFor(); assert.equal(henCon().length, 0); await t.locator('button', { hasText: 'Hẹn lại' }).click(); await doi(() => henCon().length === 1);
  assert.equal(henCon()[0].at, at); assert.equal(JSON.parse(henCon()[0].x).thu.nhap, g.nhap, 'vẫn là nháp cũ, không thành hai thư'); assert.equal(soNhap(), 1);
  A.kho.q("UPDATE gui SET at=? WHERE st='hen'").run(Date.now() + 4000); await moRa(); await p.locator('[data-a=thdong]:visible').click(); await t.waitFor(); assert.equal(await t.locator('button', { hasText: 'Hẹn lại' }).count(), 0, 'giờ cũ sắp qua thì không mời hẹn lại'); await dong(p); await xoaHet();
});

test('điện thoại: bấm Hẹn lại lúc mất mạng thì còn nút để bấm tiếp; tới nơi rồi mà mất câu trả lời thì không báo nhầm; câu báo không che người nhận và chữ đang viết', { skip }, async () => {
  const at = Date.now() + 3 * 36e5; await goi('thu/gui', { acc: 'm1', toi: [nhung], sub: 'Thư hẹn', html: '<div>Nội dung hẹn</div>', tep: [], at }); const p = await trang(390), t = p.locator('#toast button', { hasText: 'Hẹn lại' }); await p.goto(`${U}/#hopthu`); await p.locator('#rows .it').first().waitFor();
  await p.evaluate(() => { const b = document.createElement('button'); b.dataset.a = 'thunhap'; b.dataset.v = ''; document.body.append(b); b.click(); b.remove(); }); await p.locator('.nhds [data-a=thmo]').click(); await p.locator('#thn', { hasText: 'Nội dung hẹn' }).waitFor(); await p.locator('#toast', { hasText: 'Đã ngưng lịch' }).waitFor(); assert.ok((await p.locator('#toast').boundingBox()).y > (await p.locator('#thn').boundingBox()).y + 60);
  let n = 0; await p.route('**/api/thu/gui', async r => { if (n++) await r.fetch(); await r.abort(); }); await p.locator('[data-a=thdong]:visible').click(); await t.click(); await p.locator('#toast', { hasText: 'Chưa hẹn lại được' }).waitFor(); await t.click(); await p.locator('#toast', { hasText: 'Đã hẹn lại, thư tự gửi lúc' }).waitFor(); assert.equal(A.kho.q("SELECT count(*) n FROM gui WHERE st='hen'").get().n, 1); assert.equal(n, 2); await dong(p); await xoaHet();
});

/* ---------- quên kèm tệp ---------- */
test('màn hình: trả lời ở khung lớn và ô trả lời nhanh cũng nhắc quên kèm tệp, chữ ký thì không tính', { skip }, async () => {
  await goi('thu/cai', { acc: 'm1', ten: 'Tôi', ky: '<div>Any attachments are confidential</div>' }); const p = await trang(1366), n = GUI.length, hoi = p.locator('#toast', { hasText: 'chưa kèm tệp nào' }); await mo(p, 't5');
  await p.locator('.thu1 [data-a=thtl]').click(); await p.locator('#thn').click(); await p.keyboard.press('Control+Home'); await p.keyboard.type('Em gửi kèm bản vẽ'); await p.locator('[data-a=thgui]').click(); await hoi.waitFor(); assert.equal(GUI.length, n); await hoi.locator('button', { hasText: 'Vẫn gửi' }).click(); await doi(() => GUI.length === n + 1);
  await p.locator('.thu1 [data-a=thtl]').first().click(); await p.locator('#thn').click(); await p.keyboard.press('Control+Home'); await p.keyboard.type('Mấy giờ họp'); await p.locator('[data-a=thgui]').click(); await doi(() => GUI.length === n + 2);
  await p.locator('#draft').fill('Em gửi, xem file đính kèm'); await p.locator('.soan [data-a=gui]').click(); await hoi.waitFor(); await ngu(300); assert.equal(GUI.length, n + 2); assert.equal(await p.locator('#draft').inputValue(), 'Em gửi, xem file đính kèm', 'chữ còn nguyên trong ô');
  await hoi.locator('button', { hasText: 'Vẫn gửi' }).click(); await doi(() => GUI.length === n + 3); await p.locator('#draft').fill('Ok nhé'); await p.locator('.soan [data-a=gui]').click(); await doi(() => GUI.length === n + 4); await goi('thu/cai', { acc: 'm1', ten: 'Tôi', ky: '' }); await dong(p); await xoaHet();
});

test('màn hình: nói về tệp người kia gửi thì không hỏi, câu mình gửi kèm thì vẫn hỏi', { skip }, async () => {
  const p = await trang(1366); await p.goto(`${U}/#hopthu`); await p.locator('#rows .it').first().waitFor(); const hoi = L => p.evaluate(async L => { const { nhacTep } = await import('/thu.js'); return L.map(x => nhacTep(x)); }, L);
  assert.deepEqual(await hoi(['Em đã xem file đính kèm rồi', 'Anh đã nhận được tệp đính kèm, cảm ơn em', 'Anh chưa mở được file đính kèm', 'Chưa thấy tệp đính kèm em ơi']), [false, false, false, false]);
  assert.deepEqual(await hoi(['Anh xem file đính kèm nhé', 'Em đã nhận file, em gửi kèm bản sửa', 'Anh đã xem rồi, em đính kèm bản cuối', 'Đã xem lại bản vẽ và gửi kèm']), [true, true, true, true]); await dong(p);
});

/* ---------- đọc thư trên điện thoại ---------- */
test('điện thoại: thư có bảng rộng thì nút Phóng to đứng trên thư, chụm hai ngón phóng được', { skip }, async () => {
  const p = await trang(390); await mo(p, 'bang'); const b = p.locator('[data-a=thuto]'); await b.waitFor(); await p.waitForTimeout(700); const y = async s => (await p.locator(s).first().boundingBox()).y; assert.ok(await y('[data-a=thuto]') < await y('.tgoc iframe'), 'nút đứng trên thư'); assert.equal(await b.count(), 1);
  const c = await p.context().newCDPSession(p), ngon = (type, r) => c.send('Input.dispatchTouchEvent', { type, touchPoints: r ? [{ x: 190 - r, y: 400, id: 1 }, { x: 190 + r, y: 400, id: 2 }] : [] }), chum = async (tu, den) => { await ngon('touchStart', tu); for (let i = 1; i <= 20; i++) { await ngon('touchMove', tu + (den - tu) * i / 20); await ngu(10); } await ngon('touchEnd'); await ngu(350); return p.evaluate(() => visualViewport.scale); };
  assert.ok(await chum(20, 120) > 1.3, 'chụm trên thư phóng được'); assert.ok(await chum(150, 10) < 1.05, 'chụm lại thì về cỡ cũ'); await b.click(); await p.locator('[data-a=thuto]', { hasText: 'Thu vừa màn hình' }).waitFor(); assert.ok(await p.locator('.tkw.keo').count()); await dong(p);
});

test('điện thoại: thư dài đang có bản trả lời dở thì mở ra thấy ngay dòng Mở tiếp; mở tiếp thì câu báo không đè lên thư; ba nút dưới thư không bị cắt chữ', { skip }, async () => {
  await luu('bang', 'Khối lượng cột 3 sai'); const p = await trang(360, 740); await mo(p, 'bang'); await p.locator('[data-a=thuto]').waitFor(); await p.waitForTimeout(900); const o = async s => p.locator(s).boundingBox(), n = await o('.thnt'); assert.ok(n.y >= (await o('.dh')).height, `dòng nháp nằm khuất ở ${n.y}`);
  assert.deepEqual(await p.locator('#thnut .b').evaluateAll(L => L.filter(b => b.scrollWidth > b.clientWidth).map(b => b.textContent)), []);
  await p.locator('.thu1 [data-a=thtl]').click(); await p.locator('#toast', { hasText: 'đang viết dở' }).waitFor(); assert.ok((await o('#toast')).y > (await o('#thn')).y + 40); await dong(p); await xoaHet();
});

/* ---------- cột trái, hàng nguồn ở Kho ---------- */
const themTk = (p, n) => p.route('**/api/state', async r => { const x = await r.fetch(), j = await x.json(), m = j.accs.find(a => a.id === 'm1'); j.accs = [...['z1 zalo', 'z2 zalo', 't1 tele', 'f1 mess', 'w1 wx', 'm1 mail', 'm2 mail', 'm3 mail', 'm4 mail'].slice(0, n)].map(s => { const [id, kind] = s.split(' '); return { ...m, id, kind, name: { zalo: 'Zalo', tele: 'Telegram', mess: 'Messenger', wx: 'WeChat', mail: 'Mail' }[kind], n: 5, src: 'app' }; }); j.dem = { ...j.dem, tk: { z1: 3, m4: 2 } }; return r.fulfill({ response: x, json: j }); });
test('máy tính: nhiều tài khoản, cửa sổ thấp thì Cài đặt và nút đổi nền vẫn thấy, chỉ dải tài khoản cuộn, có mờ mép, vẽ lại giữ chỗ', { skip }, async () => {
  for (const [w, h, n] of [[1366, 657, 8], [1366, 580, 6], [1366, 816, 9], [1920, 700, 9], [1366, 768, 2]]) {
    const p = await trang(w, h); await themTk(p, n); await p.goto(`${U}/#hopthu`); await p.locator('#rows .it').first().waitFor(); const day = async s => { const b = await p.locator(s).boundingBox(); return b.y + b.height; };
    assert.ok(await day('#nav-caidat') <= h && await day('#nav .doimau') <= h, `${w}x${h}, ${n} tài khoản: Cài đặt nằm trong màn`); assert.equal(await p.evaluate(() => document.querySelector('#nav').scrollHeight <= document.querySelector('#nav').clientHeight), true);
    assert.ok(await p.evaluate(() => [...document.querySelectorAll('.ntk button')].every(b => b.scrollHeight <= b.clientHeight + 1 && b.children[1].clientHeight >= 14)), 'tên tài khoản không bị cắt');
    const e = p.locator('.ntk'); if (n < 3) { assert.ok(!/duoi/.test(await e.getAttribute('class')), 'đủ chỗ thì không mờ'); await dong(p); continue; }
    if (h === 657) { assert.match(await e.getAttribute('class'), /duoi/); const y = await e.evaluate(x => { x.scrollTop = 90; return x.scrollTop; }); await p.locator('#nav .doimau').click(); await p.waitForTimeout(100); assert.equal(await e.evaluate(x => x.scrollTop), y); assert.match(await e.getAttribute('class'), /tren/); }
    await dong(p);
  }
});
test('điện thoại: Kho có bốn, năm nguồn thì chỉ để chữ, không chữ nào đè lên nhau', { skip }, async () => {
  for (const w of [360, 390]) for (const n of [4, 5, 6]) {
    const p = await trang(w); await themTk(p, n); await p.goto(`${U}/#kho`); await p.locator('.ngk button').first().waitFor();
    const k = await p.evaluate(() => { const L = [...document.querySelectorAll('.ngk button')], x = document.querySelector('.ngk'); return { tran: L.some(b => b.scrollWidth > b.clientWidth + 1), hinh: L.filter(b => b.querySelector('svg')?.getBoundingClientRect().width).length, n: L.length, cuon: x.scrollWidth > x.clientWidth + 1 }; });
    assert.deepEqual([k.tran, k.cuon, k.hinh], [false, false, k.n >= 4 ? 0 : k.n], `${w}, ${k.n} nguồn`); await dong(p);
  }
});
