// Trang Việc, trợ lý, lịch chọn ngày, mất mạng. Phần màn hình chạy Chromium thật, máy không có playwright thì bỏ qua phần đó.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { dung } from '../server.mjs';
import * as Gio from '../public/gio.js';

process.env.TZ = 'Asia/Ho_Chi_Minh'; const ngayThat = Gio.ngayThat || (x => x); const ngu = ms => new Promise(r => setTimeout(r, ms)), doi = async (f, ms = 8000) => { const t = Date.now(); for (;;) { const r = await f(); if (r) return r; if (Date.now() - t > ms) throw new Error(`đợi quá lâu: ${f}`); await ngu(40); } }, nhu = (f, re, ms) => doi(async () => re.test((await f().catch(() => '')) || ''), ms);
const br = await (async () => { try { return await createRequire(import.meta.url)('playwright').chromium.launch(); } catch { return null; } })(), skip = br ? false : 'máy này không có playwright hoặc chưa tải Chromium cho nó', N = 864e5;
/** Claude giả: trả lời từng chữ, đang nói thì dừng được */
const C = { co: true, cham: 40, truoc: 0, dai: 50, han: false, async hoi({ system, moiChu = () => {}, signal }) { if (/lập kế hoạch tìm/.test(system)) return { text: '{"loai":"tro_chuyen","tu_khoa":[]}' }; let t = ''; await ngu(C.truoc); for (let i = 1; i <= C.dai; i++) { if (signal?.aborted) throw new Error('đã dừng'); const c = `chữ${i} `; t += c; moiChu(c); await ngu(C.cham); } return { text: t }; } };
let A, K, U, ck, data; const goi = async (k, b, u = U) => { const r = await fetch(`${u}/api/${k}`, { method: b === undefined ? 'GET' : 'POST', headers: { cookie: ck || '', ...(b === undefined ? {} : { 'content-type': 'application/json', 'x-mm': '1' }) }, body: b === undefined ? undefined : JSON.stringify(b) }); return { st: r.status, j: await r.json().catch(() => null), r }; };
/** Đường nối đi qua một chỗ ngắt được: cắt hẳn, hay treo (vẫn nối mà không có gì chạy qua) */
const duong = { s: new Set(), st: 'thong', cong: 0, dat(st) { this.st = st; if (st === 'cat') for (const s of this.s) s.destroy(); } }, congNoi = net.createServer(a => { if (duong.st === 'cat') return a.destroy(); const b = net.connect(A.port, '127.0.0.1'); for (const [x, y] of [[a, b], [b, a]]) { duong.s.add(x); x.on('data', d => { if (duong.st === 'thong') y.write(d); }); x.on('error', () => {}); x.on('close', () => { duong.s.delete(x); y.destroy(); }); } });
before(async () => {
  data = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-viec-')); A = await dung({ data, bot: '', port: 0, tele: null, batTele: false, claude: C, log: () => {}, nen: false, nhipNghe: 400 }); K = A.kho; U = `http://127.0.0.1:${A.port}`; ck = (await goi('vao', { mk: 'mat-khau-thu' })).r.headers.get('set-cookie').split(';')[0];
  K.q("INSERT INTO acc(id,kind,name,src,who) VALUES('z2','zalo','Nam','gia','Nam') ON CONFLICT(id) DO UPDATE SET src='gia'").run(); const conv = K.setConv({ acc: 'z2', zid: '40001', type: 0, name: 'An Vật Tư' }); K.add({ id: 'z2:1', conv, ts: Date.now() - 6e4, uid: '40001', self: 0, who: 'An Vật Tư', kind: 'text', text: 'Tin một', x: {} });
  await new Promise(r => congNoi.listen(0, '127.0.0.1', r)); duong.cong = congNoi.address().port;
});
after(async () => { await br?.close(); duong.dat('cat'); congNoi.close(); await A.tat(); fs.rmSync(data, { recursive: true, force: true }); });
const trang = async (w = 1366, { h = w < 900 ? 844 : 768, u = U, luc, muc = 'hopthu' } = {}) => { const c = await br.newContext({ viewport: { width: w, height: h }, hasTouch: w < 900, isMobile: w < 900, serviceWorkers: 'block', timezoneId: 'Asia/Ho_Chi_Minh', locale: 'vi-VN' }), [n, v] = ck.split('='); await c.addCookies([{ name: n, value: v, url: u }]); const p = await c.newPage(); p.setDefaultTimeout(6000); p.loi = []; p.on('pageerror', e => p.loi.push(e.message)); if (luc) await p.clock.setFixedTime(luc); await p.goto(`${u}/#${muc}`); await p.locator('#app').waitFor(); return p; };
const dong = p => { assert.deepEqual(p.loi, []); return p.context().close(); }, them = (chu, at = 0) => Number(K.q("INSERT INTO nv(chu,ghi,at,lap,ng,cho,bao,ts) VALUES(?,'',?,'',0,0,?,?)").run(chu, at, at, Date.now()).lastInsertRowid), dem = b => K.q(`SELECT count(*) n FROM ${b}`).get().n, xoaNv = () => K.q('DELETE FROM nv').run();
const the = (p, t) => p.locator('.vtab button', { hasText: t }), boBao = async p => { const b = p.locator('#baov [data-a=bvdong]'); await b.first().waitFor(); while (await b.count()) { const n = await b.count(); await b.first().click(); await doi(async () => (await b.count()) < n); } };

/* ---------- trang Việc ---------- */
test('việc tự thêm: thẻ Nhắc hẹn có số, danh sách trống chỉ sang Nhắc hẹn, ô tìm thấy và bấm Xong được', { skip }, async () => {
  them('Mua sữa cho con'); them('Gọi thợ điện', Date.now() + N); const p = await trang(); await p.click('#nav-viec'); await nhu(() => the(p, 'Nhắc hẹn').innerText(), /Nhắc hẹn 2/); assert.equal(await p.locator('.vtab .qg').count(), 0); assert.match(await p.locator('.trong2').innerText(), /2 việc tự thêm nằm ở Nhắc hẹn/); assert.ok((await p.locator('.trong2 .b svg').boundingBox()).width < 22, 'hình trong nút cỡ thường');
  await p.fill('#vq', 'sua cho'); await p.locator('.vv .nv', { hasText: 'Mua sữa cho con' }).waitFor(); assert.equal(await p.locator('.vv .nv').count(), 1); assert.equal(await p.locator('.trong2').count(), 0); assert.ok(await p.evaluate(() => document.activeElement.id === 'vq'));
  await p.locator('.vv .nv .tron').click(); await nhu(() => p.locator('.trong2').innerText(), /Không có việc nào khớp/); await nhu(() => the(p, 'Nhắc hẹn').innerText(), /Nhắc hẹn 1/);
  await p.click('[data-a=vxoaloc]'); await p.locator('.trong2 [data-a=nhachen]').click(); await p.locator('.vv .nv', { hasText: 'Gọi thợ điện' }).waitFor(); xoaNv(); await dong(p);
});
for (const w of [390, 1366]) test(`màn ${w}: có việc quá giờ thì nút Việc mở thẳng Nhắc hẹn, số đỏ; hết quá giờ thì mở lại thẻ cũ`, { skip }, async () => {
  const id = them('Nộp hồ sơ', Date.now() - 6e4), p = await trang(w); await p.locator('#baov .bv').waitFor(); await boBao(p); await p.click('#nav-viec'); await p.locator('.vv .nv.qua', { hasText: 'Nộp hồ sơ' }).waitFor(); assert.equal(await the(p, 'Nhắc hẹn').getAttribute('aria-pressed'), 'true'); assert.equal((await p.locator('.vtab .qg').innerText()).trim(), '1');
  const o = await p.locator('.vtab').evaluate(e => [e.scrollWidth - e.clientWidth, ...[...e.children].map(b => b.offsetHeight)]); assert.ok(o[0] <= 0 && o.slice(1).every(h => h < 50), `các thẻ nằm gọn một hàng: ${o}`);
  await p.locator(`[data-a=nvxong][data-v="${id}"]`).click(); await doi(async () => !(await p.locator('.vtab .qg').count())); await p.click('#nav-hopthu'); await p.waitForSelector('#rows .it'); await p.click('#nav-viec'); await p.waitForSelector('#vq'); xoaNv(); await dong(p);
});

/* ---------- thêm việc lúc mạng chậm ---------- */
for (const [ten, w, muc] of [['Hôm nay', 390, 'homnay'], ['Nhắc hẹn', 1366, 'viec']]) test(`thêm việc ở ${ten} lúc mạng chậm: chữ còn trong ô tới khi máy chủ nhận, Enter hai lần chỉ thành một việc`, { skip }, async () => {
  const p = await trang(w, { muc }); if (muc === 'viec') await the(p, 'Nhắc hẹn').click(); else await p.click('[data-a=hnthemv]'); const o = p.locator('#nvq'), nut = p.locator('.nvf button'); await p.route('**/api/nv', async r => { if (r.request().method() === 'POST') await ngu(700); await r.continue(); });
  await o.fill('Mua xi măng'); await o.press('Enter'); await ngu(100); assert.equal(await o.inputValue(), 'Mua xi măng'); assert.ok(await nut.isDisabled()); await A.so.bao('nv'); await ngu(250); assert.ok(await nut.isDisabled(), 'trang vẽ lại giữa chừng thì nút vẫn khoá'); await o.press('Enter'); await doi(async () => (await o.inputValue()) === ''); await ngu(900); assert.equal(dem('nv'), 1); assert.ok(!(await nut.isDisabled())); xoaNv(); await dong(p);
});
test('lần thêm việc mang cùng một mã thì chỉ thành một việc; trang bản cũ không gửi mã vẫn thêm được', async () => {
  const b = { chu: 'Đặt cáp', ma: 'ma-thu-1' }, x = (await goi('nv', b)).j, y = (await goi('nv', b)).j; assert.equal(x.id, y.id); assert.equal(dem('nv'), 1); await goi('nv', { chu: 'Đặt cáp' }); await goi('nv', { chu: 'Đặt cáp' }); assert.equal(dem('nv'), 3); xoaNv();
});

/* ---------- trợ lý ---------- */
const HD = () => K.q('SELECT role,text FROM chat ORDER BY id').all().map(c => ({ ...c })), hoi = async (p, q) => { await p.fill('#ask2', q); await p.press('#ask2', 'Enter'); }, noi = p => p.locator('#talk .a').last().innerText(), nutHoi = p => p.locator('.askbox form .p').getAttribute('aria-label');
test('trợ lý: tải lại trang giữa chừng thì xem tiếp, máy khác cũng thấy, bấm Dừng ở máy nào cũng giữ phần chữ đã có', { skip }, async () => {
  C.dai = 400; const p = await trang(1366, { muc: 'troly' }), q = await trang(390, { muc: 'troly' }); await hoi(p, 'Có gì mới?'); await nhu(() => noi(p), /chữ9/); await nhu(() => noi(q), /chữ9/); assert.equal(await nutHoi(p), 'Dừng'); assert.equal(await nutHoi(q), 'Dừng');
  await p.reload(); await nhu(() => noi(p), /^chữ1 .*chữ25/s); assert.equal(HD().length, 1, 'chưa trả lời xong thì chưa cất'); await hoi(p, 'câu khác'); await nhu(() => p.locator('#toast').innerText(), /bấm Dừng/); assert.equal(await p.inputValue('#ask2'), 'câu khác');
  await q.click('[data-a=hoidung]'); for (const w of [p, q]) { await nhu(() => noi(w), /^chữ1 .*\(Đã dừng\.\)$/s); await doi(async () => (await nutHoi(w)) === 'Hỏi'); } const h = HD(); assert.deepEqual(h.map(c => c.role), ['u', 'a']); assert.match(h[1].text, /^chữ1 [^]*\(Đã dừng\.\)$/);
  await ngu(300); assert.equal(HD().length, 2, 'dừng rồi thì không cất thêm câu nào'); await dong(q); C.dai = 3; await p.press('#ask2', 'Enter'); await nhu(() => noi(p), /chữ3$/); await doi(() => HD().length === 4); await dong(p);
});
test('trợ lý: đứt mạng giữa chừng thì có mạng lại là hiện tiếp; câu chưa kịp tới máy chủ thì còn nguyên và có Hỏi lại', { skip }, async () => {
  K.q('DELETE FROM chat').run(); C.dai = 60; const p = await trang(1366, { muc: 'troly', u: `http://127.0.0.1:${duong.cong}` }); await hoi(p, 'Đứt giữa chừng'); await nhu(() => noi(p), /chữ5/); duong.dat('cat'); await nhu(() => noi(p), /Có mạng lại là em hiện tiếp/); await hoi(p, 'Chưa tới nơi').catch(() => {});
  duong.dat('thong'); await nhu(() => noi(p), /chữ60$|Hỏi lại/, 15_000); assert.deepEqual(HD().filter(c => c.text === 'Đứt giữa chừng').length, 1); await doi(() => HD().some(c => c.role === 'a' && /chữ60$/.test(c.text)));
  await nhu(() => p.locator('#talk').innerText(), /Đứt giữa chừng[^]*chữ60[^]*Chưa tới nơi[^]*Hỏi lại/, 15_000); C.dai = 2; await p.locator('[data-a=hoilai]').last().click(); await nhu(() => noi(p), /chữ2$/); await doi(() => HD().map(c => c.role).join() === ['u', 'a', 'u', 'a'].join()); await dong(p);
});
test('trợ lý: câu cuối không còn ai trả lời thì hiện Hỏi lại ngay; dừng lúc chưa có chữ nào cũng vậy', { skip }, async () => {
  K.q('DELETE FROM chat').run(); K.q("INSERT INTO chat(ts,role,text) VALUES(?,'u','Câu dở dang')").run(Date.now() - 2000); C.dai = 2; const p = await trang(390, { muc: 'troly' }); await nhu(() => noi(p), /chưa có trả lời/); await p.click('[data-a=hoilai]'); await nhu(() => noi(p), /chữ2$/); await doi(() => HD().map(c => c.role).join() === ['u', 'a'].join());
  C.truoc = 1500; await hoi(p, 'Hỏi nhầm'); await doi(async () => (await nutHoi(p)) === 'Dừng'); await p.click('[data-a=hoidung]'); await nhu(() => noi(p), /^Đã dừng\.\s+Hỏi lại$/); C.truoc = 0; assert.equal(await nutHoi(p), 'Hỏi'); await p.reload(); await nhu(() => noi(p), /chưa có trả lời/); await ngu(1500); assert.equal(HD().length, 3); K.q("DELETE FROM chat WHERE text='Hỏi nhầm'").run(); await dong(p);
});
test('trợ lý: trang bản cũ vẫn đọc được câu trả lời, đóng trang thì máy chủ vẫn trả lời xong', async () => {
  K.q('DELETE FROM chat').run(); C.dai = 12; const X = new AbortController(), r = await fetch(`${U}/api/hoi`, { method: 'POST', headers: { cookie: ck, 'content-type': 'application/json', 'x-mm': '1' }, body: JSON.stringify({ q: 'Hỏi rồi đóng' }), signal: X.signal }); await r.body.getReader().read(); assert.ok((await goi('chat')).j.dang.so); X.abort(); await doi(() => HD().length === 2); assert.match(HD()[1].text, /chữ12$/); assert.ok(!(await goi('chat')).j.dang);
});
test('hỏi trợ lý ngay trong cột thông tin: thấy được câu trả lời, có nút Dừng, dừng rồi thì phần chữ còn đó', { skip }, async () => {
  C.dai = 200; const cu = K.q('SELECT ifnull(max(id),0) n FROM chat').get().n, p = await trang(1920); await p.locator('#rows .it').first().click(); const o = p.locator('#cot [data-f=hoirieng] input'); await p.locator('#cuon').waitFor(); if (!(await o.count())) await p.locator('[data-a=cot]').first().click(); await o.fill('Họ cần gì?'); await o.press('Enter'); await nhu(() => p.locator('#hdap').innerText(), /chữ5/);
  assert.ok((await p.locator('#hdap .hd').last().boundingBox()).height > 40, 'câu trả lời không bị thu thành một chấm'); await p.click('[data-a=tomdung]'); await nhu(() => p.locator('#hdap').innerText(), /chữ5 [^]*\(Đã dừng\.\)$/); await o.waitFor(); K.q('DELETE FROM chat WHERE id>?').run(cu); await dong(p);
});
test('xoá cuộc hỏi đáp: hỏi lại một câu, Thôi và bấm ra ngoài thì còn nguyên; xoá lúc đang trả lời thì không còn câu trả lời lạc', { skip }, async () => {
  const p = await trang(1366, { muc: 'troly' }); await p.click('[data-a=xoachat]'); await p.locator('dialog [data-a=xoachat2]').waitFor(); assert.equal(HD().length, 2); await p.click('dialog .row.wrap [data-a=dong]'); await ngu(500); await p.click('[data-a=xoachat]'); await ngu(500); await p.mouse.click(1300, 700); await doi(async () => !(await p.locator('dialog[open]').count())); assert.equal(HD().length, 2);
  C.dai = 60; await hoi(p, 'Đang trả lời thì xoá'); await nhu(() => noi(p), /chữ4/); await ngu(300); await p.click('[data-a=xoachat]'); await p.click('[data-a=xoachat2]'); await doi(() => HD().length === 0); await doi(async () => (await nutHoi(p)) === 'Hỏi'); await ngu(400); assert.equal(HD().length, 0); assert.match(await p.locator('#talk').innerText(), /^Hỏi gì cũng được/); await dong(p);
});

/* ---------- lịch chọn ngày ---------- */
for (const [w, h] of [[1366, 768], [390, 664], [844, 390]]) test(`lịch chọn ngày ở màn ${w}x${h}: ngày nằm đúng cột thứ ngay lúc mở, bảng không tràn đáy, đổi tháng không nhảy`, { skip }, async () => {
  const p = await trang(w, { h, luc: Date.parse('2026-12-26T10:00+07:00'), muc: 'kho' }); await p.locator('button', { hasText: 'Thời gian' }).first().click(); const o = p.locator('.ln [data-v="2026-12-26"]'), do1 = () => p.evaluate(() => { const m = document.querySelector('#menu'), r = m.getBoundingClientRect(), g = document.querySelector('.ln'); return { tran: r.bottom > innerHeight || r.top < 0, cao: m.scrollHeight, o: g.children.length, cuon: m.scrollHeight <= m.clientHeight || getComputedStyle(m).overflowY === 'auto' }; });
  await p.waitForSelector('#lich'); for (let i = 0; i < 24 && !(await o.count()); i++) await p.locator('[data-a=lithang][data-v="1"]').click(); assert.equal(await o.evaluate(b => { const g = b.parentElement; return g.children[[...g.children].indexOf(b) % 7].textContent; }), 'T7');
  const a = await do1(); assert.deepEqual([a.tran, a.cuon, a.o], [false, true, 49]); for (let i = 0; i < 3; i++) { await p.locator('[data-a=lithang][data-v="-1"]').click(); assert.equal((await do1()).cao, a.cao); } const g = p.locator('#liden'); await g.scrollIntoViewIfNeeded(); assert.ok((await g.boundingBox()).y + 30 <= h, 'thấy được ô Đến'); await dong(p);
});

/* ---------- mất mạng ---------- */
const qua = () => `http://127.0.0.1:${duong.cong}`, dai = p => p.locator('#matnoi').isVisible(), hien = (p, co, ms = 15_000) => doi(async () => (await dai(p)) === co, ms);
for (const w of [390, 1366]) test(`màn ${w}: mất mạng quá 3 giây thì có dải báo, chớp một cái thì không; trang đang mở dở có nút Thử lại, có mạng là tự lên`, { skip }, async () => {
  duong.dat('thong'); const p = await trang(w, { u: qua() }); await p.waitForSelector('#rows .it'); await ngu(400); if (w < 900) { duong.dat('cat'); await ngu(900); duong.dat('thong'); for (let i = 0; i < 35; i++) { assert.equal(await dai(p), false); await ngu(100); } }
  duong.dat('cat'); const t = Date.now(); await hien(p, true); assert.ok(Date.now() - t > 2500); const o = await p.evaluate(() => { const b = document.querySelector('#matnoi').getBoundingClientRect(), a = document.querySelector('#app').getBoundingClientRect(); return [b.height < 32, a.top >= b.bottom - 1, Math.abs(a.bottom - innerHeight) < 1]; }); assert.deepEqual(o, [true, true, true], 'dải mỏng, không che gì, trang không dài ra');
  for (const m of ['homnay', 'viec', 'kho']) { await p.evaluate(m => { location.hash = m; }, m); await p.locator('#main .hongt [data-a=thulai]').waitFor(); } await p.click('[data-a=thulai]'); await p.locator('#main .hongt').waitFor(); assert.ok(await dai(p));
  duong.dat('thong'); await hien(p, false); await p.locator('#suuq').waitFor(); await doi(async () => !(await p.locator('.hongt').count()) && !/Đang mở/.test(await p.locator('#main').innerText())); await dong(p);
});
test('mạng treo, trình duyệt không báo gì: thiếu nhịp của máy chủ thì vẫn biết là mất; thông lại thì nối đường mới và tin mới hiện ra', { skip }, async () => {
  const p = await trang(1366, { u: qua() }); await p.waitForSelector('#rows .it'); await ngu(900); duong.dat('treo'); await hien(p, true); K.add({ id: 'z2:treo', conv: 'z2:0:40001', ts: Date.now(), uid: '40001', self: 0, who: 'An Vật Tư', kind: 'text', text: 'Tin lúc mạng treo', x: {} }, true); duong.dat('thong'); await hien(p, false, 20_000); await nhu(() => p.locator('#rows').innerText(), /Tin lúc mạng treo/); await dong(p);
});
test('vừa quay lại app thì không chớp dải; đăng xuất hay đang ở màn đăng nhập cũng không có dải', { skip }, async () => {
  const p = await trang(390, { u: qua() }); await p.waitForSelector('#rows .it'); await ngu(500); const an = v => p.evaluate(v => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => v }); document.dispatchEvent(new Event('visibilitychange')); }, v);
  duong.dat('cat'); await hien(p, true); await an(true); assert.equal(await dai(p), false); await ngu(300); duong.dat('thong'); await an(false); for (let i = 0; i < 35; i++) { assert.equal(await dai(p), false); await ngu(100); }
  await p.context().clearCookies(); await p.evaluate(() => { location.hash = 'homnay'; }); await p.locator('#gate input').first().waitFor(); duong.dat('cat'); await ngu(3300); assert.equal(await dai(p), false); duong.dat('thong'); await dong(p);
});
test('đường báo tin: nhịp có tên cho trang mới, vẫn là dòng mà trang bản cũ bỏ qua; đường chạy nền giữ như trước', async () => {
  const doc = async k => { const C = new AbortController(), r = await fetch(`${U}/api/${k}`, { headers: { cookie: ck }, signal: C.signal }), d = r.body.getReader(); let t = ''; const h = Date.now() + 1000; setTimeout(() => C.abort(), 1000); try { while (Date.now() < h) t += Buffer.from((await d.read()).value || []).toString(); } catch { /* tự cắt */ } return t; };
  assert.ok((await doc('nghe?b=1')).match(/event: nhip\ndata: \{"ms":400\}\n\n/g).length >= 2); assert.doesNotMatch(await doc('nghe?nen=1'), /nhip/);
});

/* ---------- "hôm nay" trong hạn của việc ---------- */
test('"hôm nay", "ngày mai" trong câu hạn thành ngày thật; tên người và câu lạ thì để nguyên', () => {
  const T = Date.parse('2026-12-26T10:00+07:00'); for (const [a, b] of [['Trước 17:00 hôm nay', 'Trước 17:00 ngày 26/12'], ['Hôm nay', 'Ngày 26/12'], ['chiều nay', 'chiều 26/12'], ['trước 9h sáng mai', 'trước 9h sáng 27/12'], ['trước 9h mai', 'trước 9h ngày 27/12'], ['trong ngày hôm nay', 'trong ngày 26/12'], ['Hôm nay (26/12), 17:00', 'Ngày 26/12, 17:00'], ['ngày kia', 'ngày 28/12'], ...['chị Mai gọi 9h', 'Tối Mai rảnh', '9h Mai gọi', 'chiều qua kho lấy hàng', 'trước thứ Sáu tuần này', 'trước 28/12', ''].map(x => [x, x])]) assert.equal(ngayThat(a, T), b, a);
  assert.equal(ngayThat('ngày mai', Date.parse('2026-12-31T23:30+07:00')), 'ngày 1/1'); assert.equal(ngayThat('ngày mai', Date.parse('2026-12-31T00:30+07:00')), 'ngày 1/1'); assert.equal(ngayThat('hôm nay', null), 'hôm nay');
});
test('trợ lý soạn bản nhắc: hạn cất vào việc và vào bản nhắc là ngày thật', async () => {
  const cu = C.hoi; C.hoi = async () => ({ text: JSON.stringify({ tom: 'Một việc.', quyet: [{ viec: 'Duyệt báo giá cáp', han: 'Trước 17:00 hôm nay', ngay: '', nhom: 'khac', vi: 'x', nen: 'y', so: [1] }], biet: [] }) }); await A.tro.nhac(); C.hoi = cu;
  const d = new Date(Date.now() + 7 * 36e5), chu = `Trước 17:00 ngày ${d.getUTCDate()}/${d.getUTCMonth() + 1}`; assert.equal(K.q("SELECT note FROM viec WHERE title='Duyệt báo giá cáp'").get().note, chu); assert.equal(K.get('nhac').quyet[0].han, chu); K.q('DELETE FROM viec').run(); K.set('nhac', null);
});
test('việc cũ đã cất "hôm nay" thì hiện theo ngày việc được thêm, ở trang Việc và Hôm nay', { skip }, async () => {
  const t = Date.now() - 2 * N, d = new Date(t + 7 * 36e5), ng = d.toISOString().slice(0, 10), chu = `ngày ${d.getUTCDate()}/${d.getUTCMonth() + 1}`; K.q("INSERT INTO viec(id,title,st,due,note,nhom,created,updated) VALUES('tl:900','Nộp hồ sơ thầu','mo',?,'Trước 17:00 hôm nay','khac',?,?)").run(ng, t, t); K.set('nhac', { ts: t, ngay: ng, buoc: [], tom: 'Tóm.', quyet: [{ id: 'tl:900', viec: 'Nộp hồ sơ thầu', han: 'Trước 17:00 hôm nay', src: [] }], biet: [], tin: 1, bo: 0 });
  const p = await trang(1366, { muc: 'viec' }); await nhu(() => p.locator('.vc .v2').last().innerText(), /trễ 2 ngày/); const s = await p.locator('.vc .v2').last().innerText(); assert.ok(s.includes(chu) && !/hôm nay/.test(s), s); await p.evaluate(() => { location.hash = 'homnay'; }); await p.locator('.hnn').first().click(); await nhu(() => p.locator('.hnk1').innerText(), new RegExp(chu)); assert.doesNotMatch(await p.locator('.hnk1').innerText(), /hôm nay/); K.q('DELETE FROM viec').run(); K.set('nhac', null); await dong(p);
});
test('trợ lý: hai máy hỏi hai câu, một máy bấm Hỏi lại thì câu của máy kia vẫn được trả lời', async () => {
  const cu = C.dai; C.dai = 12; await goi('chat/xoa', {}); const hoi = async b => (await fetch(`${U}/api/hoi`, { method: 'POST', headers: { cookie: ck, 'content-type': 'application/json', 'x-mm': '1' }, body: JSON.stringify(b) })).text();
  const a = hoi({ q: 'Câu thứ nhất' }), b = hoi({ q: 'Câu thứ hai' }); await ngu(150); const c = hoi({ q: 'Câu thứ nhất', lai: true }); const [x, y, z] = await Promise.all([a, b, c]); C.dai = cu;
  assert.match(x, /"t":"loi"/); assert.match(y, /"t":"xong"/); assert.match(z, /"t":"xong"/); assert.deepEqual(K.q('SELECT role,text FROM chat ORDER BY id').all().filter(v => v.role === 'u').map(v => v.text), ['Câu thứ hai', 'Câu thứ nhất']); await goi('chat/xoa', {});
});
