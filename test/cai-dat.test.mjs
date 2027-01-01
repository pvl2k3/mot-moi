// Trang Cài đặt chia mục: đủ nút, đi lại giữa các mục, ô tìm, mở thẳng tới một dòng, đổi hỏng thì nút về như cũ, không nút nào bị che hay tràn. Trạng thái giả đầy đủ, tên đều bịa.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { dung } from '../server.mjs';

const br = await (async () => { try { return await createRequire(import.meta.url)('playwright').chromium.launch(); } catch { return null; } })(), skip = br ? false : 'máy này không có playwright hoặc chưa tải Chromium cho nó';
const ngu = ms => new Promise(r => setTimeout(r, ms)), doi = async (f, ms = 6000) => { const t = Date.now(); for (;;) { const r = await f(); if (r) return r; if (Date.now() - t > ms) throw new Error(`đợi quá lâu: ${f}`); await ngu(25); } };
let A, U, ck, data;
before(async () => {
  data = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-cd-')); A = await dung({ data, bot: '', port: 0, tele: null, batTele: false, claude: { co: false }, log: () => {}, nen: false }); U = `http://127.0.0.1:${A.port}`; await A.xong;
  ck = (await fetch(`${U}/api/vao`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-mm': '1' }, body: '{"mk":"mat-khau-thu"}' })).headers.get('set-cookie').split(';')[0];
});
after(async () => { await br?.close(); await A?.tat(); if (data) fs.rmSync(data, { recursive: true, force: true }); });

const MUC = ['taikhoan', 'thongbao', 'giaodien', 'nhantin', 'goi', 'dich', 'troly', 'claude', 'kho', 'baomat', 'may'], N = Date.now(), NG = 864e5;
/** Hai Zalo, hai mail, Telegram giữ kho, Messenger, WeChat, bảy máy đang đăng nhập: thứ gì trang vẽ được thì có đủ */
const day = st => {
  const L = (id, kind, tu, who, n, x = {}) => ({ id, kind, name: `${tu} ${who}`, src: 'x', who, ai: 1, tu, tt: { st: 'ok' }, gui: true, muc: { mb: 100, cam: [] }, anh: '', n, ...x });
  st.accs = [L('z1', 'zalo', 'Zalo', 'Minh Điện', 812345, { src: 'bot', e2e: { duoc: true, nghi: false, thieu: 0, cuoc: 3, muc: 1 } }), L('z2', 'zalo', 'Zalo', 'Minh Phụ', 45210, { cu: true, goi: true, e2e: { duoc: true, nghi: false, thieu: 2, cuoc: 4, muc: 1 }, doc: { bat: true, n: 45210, xong: 45100, link: 'https://t.me/c/1/1' }, dabo: { n: 32100, ts: N - 9 * NG } }), L('m1', 'mail', 'Gmail', 'minh@example.com', 8123), L('m2', 'mail', 'Mail', 'duan@congty.example', 15230, { tt: { st: 'dut', loi: 'Máy chủ mail không trả lời, app đang thử lại.' } }), L('t1', 'tele', 'Telegram', 'Minh', 650120, { ai: 0, giu: true }), L('t2', 'tele', 'Telegram', 'Minh Hai', 10, { ai: 0 }), L('f1', 'mess', 'Messenger', 'Minh Nguyễn', 5230, { ai: 0 }), L('w1', 'wx', 'WeChat', 'minh_dien', 320, { ai: 0 })];
  st.cat = [{ id: 'm3', kind: 'mail', ten: 'cu@example.com', n: 1200 }]; st.wx = { may: 'PC', taiCho: true }; st.mess = {}; st.bat = true; st.teleSau = true;
  st.luu = { ...st.luu, st: 'ok', luc: N - 6e4, n: 48210, b: 96e9, con: 12, conB: 3.1e8, chac: 48190, vps: 320, vpsB: 1.9e9, xa: 47890, hang: 0, xoa: false, conCu: 5, conCuB: 1e6, ma: '' }; st.tep = { ...st.tep, n: 48222, b: 97e9, trong: 27e9, muc: { b: 1e9, tran: 2e10, san: 2e10, qua: false } }; st.cu = N - 900 * NG;
  st.set = { ...st.set, gui: true, guiCho: 5, baoxem: true, nhacGio: '07:00' }; st.nhan = { co: true, viec: true, sang: false, loi: '' }; st.soi = { ...st.soi, coAnh: true, coTieng: true, doc: 38120, tong: 40211 }; st.the = [{ id: 1, ten: 'Khách' }]; st.ai = { ...st.ai, co: true };
  st.cua = { mien: 'app.example.com', lop2: true, du: 7, qr: { n: 21, d: '' } }; st.man = { ...st.man, phut: 15, co: true, hien: true }; st.ghi = { ...st.ghi, giu: 90, cho: 2, may: [{ id: 'p1', ten: 'Máy ở công ty', acc: 'z1', luc: N - 36e5 }] }; st.clvps = true;
  st.mcp = { bat: true, viec: true, nguon: ['z1', 'z2', 'm1'], cua: 0, dc: 'https://app.example.com/mcp', mien: true, lop2: true, noi: [{ id: 1, ten: 'Claude', ve: 'claude.ai', ts: N - 5 * NG, lan: 42, dung: N - 36e5 }] };
  st.phien = [...'abcdef'].map((c, i) => ({ id: c.repeat(16), may: ['Windows, Edge', 'iPhone, Safari', 'Android, app Một mối'][i % 3], ts: N, last: N - i * NG, ngoai: 1 })).toSpliced(4, 0, { id: '0'.repeat(16), may: 'Máy đang thử', ts: N, last: N, ngoai: 0, day: true }); return st;
};
/** sua: đổi trạng thái giả trước khi trang nhận. May: trang giữ lại để bài thử đổi tiếp */
const mo = async (hash, { w = 1280, h = 800, sua, co = '', dau = null } = {}) => {
  const dt = w < 900, c = await br.newContext({ viewport: { width: w, height: h }, hasTouch: dt, isMobile: dt, serviceWorkers: 'block', locale: 'vi-VN', timezoneId: 'Asia/Ho_Chi_Minh' }), [n, v] = ck.split('='); await c.addInitScript(co => { if (co) localStorage['mm.co'] = co; }, co); if (dau) await c.addInitScript(dau); await c.addCookies([{ name: n, value: v, url: U }]);
  const p = await c.newPage(); p.setDefaultTimeout(6000); p.loi = []; p.sua = sua; p.on('pageerror', e => p.loi.push(e.message)); let goc = null; p.lan = 0;
  await p.route('**/api/state', async r => { goc ??= await (await r.fetch()).json(); p.lan++; const j = day(structuredClone(goc)); p.sua?.(j); await r.fulfill({ json: j }); }); await p.route('**/api/clvps', r => r.fulfill({ json: { co: true, doc: true, con: true, chay: true, het: N + 26 * NG } }));
  await p.goto(`${U}/#${hash}`); await p.waitForSelector('#app:not([hidden]) #nav button'); return p;
};
const dong = async p => { assert.deepEqual(p.loi, []); await p.context().close(); }, bam = p => p.evaluate(() => decodeURIComponent(location.hash.slice(1))), ten = p => p.locator('.cdh h1').innerText(), sang = async (p, m) => { await p.evaluate(m => { location.hash = `caidat-${m}`; }, m); await p.waitForFunction(m => document.querySelector(`#cdl [data-v="${m}"]`)?.getAttribute('aria-current'), m); };
const veLai = p => p.evaluate(async () => { const c = await import('/chung.js'); await c.napST(); await c.H.caidat(true); });
const nut = p => p.$$eval('#cdv [data-c],#cdv [data-a]', L => L.map(e => `${e.dataset.c || e.dataset.a}${e.dataset.v ? `:${e.dataset.v}` : ''}`));

test('mỗi nút cài đặt nằm đúng một chỗ, không sót nút nào', { skip }, async () => {
  const p = await mo('caidat'), het = []; for (const m of MUC) { await sang(p, m); const l = await nut(p); assert.ok(l.length > 1, `${m} có nội dung`); het.push(...l.filter(x => !/^cd/.test(x)).map(x => [x, m])); }
  const co = m => het.filter(x => x[1] === m).map(x => x[0]), trung = het.map(x => x[0]).filter((x, i, l) => l.indexOf(x) !== i); assert.deepEqual(trung, [], 'không nút nào có hai chỗ');
  const CAN = { taikhoan: ['dbtoi:z1', 'laycu:z2', 'ngat:z2', 'thucai:m1', 'botk:z2', 'themtk:zalo', 'themtk:mail', 'themtk:tele', 'themtk:mess', 'themtk:wx', 'duatk:m3', 'xoahan:m3', 'messcu:f1', 'thieu:z2'], thongbao: ['baomay', 'nhanviec', 'nhansang', 'sinhnhat'], giaodien: ['mau', 'cochu', 'phimtat'], nhantin: ['gui', 'guiCho', 'qlmau', 'goidan', 'danbang', 'baoxem', 'baogo', 'daxem', 'qlthe'], goi: ['ghichuong', 'ghiapp', 'ghibomay:p1', 'ghithemmay', 'ghids', 'ghichu', 'ghigiu', 'ghitele'], dich: ['sang', 'docanh', 'docthoai'], troly: ['goi', 'ky', 'nhacGio', 'tuXong', 'loccho', 'ai:z1', 'ai:t1', 'ai:w1'], claude: ['mcpnoi', 'mcpma', 'mcptat', 'mcpng:z1', 'mcpviec', 'mcpbo:1', 'mcpnk', 'clvps'], kho: ['telengay', 'doc:z2', 'xoakho', 'telechuyen:t2', 'tranTep'], baomat: ['khoaphut', 'khoama', 'khoamabo', 'khoahien', 'khoangay', 'lop2tao', 'lop2tat', 'doimk', 'ra', `bophien:${'f'.repeat(16)}`], may: ['diachi'] };
  for (const [m, l] of Object.entries(CAN)) for (const x of l) assert.ok(co(m).includes(x), `${x} ở mục ${m}: ${co(m)}`); await dong(p);
});

test('chưa nối gì, chưa có kho, máy chủ không có cổng Claude thì mục nào cũng mở được', { skip }, async () => {
  const p = await mo('caidat', { sua: j => { j.accs = j.accs.map(a => ({ ...a, src: '', tt: { st: 'chua' }, n: 0, doc: null, giu: false })); j.cat = []; j.luu = { st: '' }; delete j.mcp; delete j.clvps; j.nhan = { co: false }; j.cua = { lop2: false, mien: '' }; j.man = { phut: 0 }; j.set.nhacGio = ''; } });
  await p.waitForSelector('#cdl [data-v=may]'); assert.equal(await p.locator('#cdl [data-v=claude]').count(), 0, 'không có gì thì không bày mục trống'); for (const m of MUC.filter(m => m !== 'claude')) { await sang(p, m); assert.ok((await p.locator('#cdv').innerText()).length > 40, m); }
  await p.locator('[data-a=cdmuc][data-v="baomat~lop2"]').click(); await p.waitForSelector('#lop2.cdsang'); assert.equal(await ten(p), 'Khoá và bảo mật'); await dong(p);
});

test('máy tính: đổi mục tại chỗ, nút lùi ra khỏi Cài đặt luôn, địa chỉ lạ thì về mục đầu', { skip }, async () => {
  const p = await mo('viec'); await p.click('#nav-caidat'); await p.waitForSelector('#cdat'); assert.equal(await ten(p), 'Tài khoản'); assert.ok(await p.locator('#cdl').isVisible() && await p.locator('#cdp').isVisible());
  for (const m of ['troly', 'kho', 'baomat']) { await p.click(`#cdl [data-v=${m}]`); await doi(async () => await bam(p) === `caidat-${m}`); await p.waitForSelector(`#cdl [data-v=${m}][aria-current]`); assert.equal(await p.locator('#cdl [aria-current]').count(), 1); assert.equal(await p.evaluate(() => document.querySelector('#cdp').scrollTop), 0, 'sang mục mới thì từ đầu'); await p.evaluate(() => { document.querySelector('#cdp').scrollTop = 200; }); }
  assert.equal(await p.locator('#nav-caidat').getAttribute('aria-current'), 'page'); await p.reload(); await p.waitForSelector('.cdh h1'); assert.equal(await ten(p), 'Khoá và bảo mật', 'tải lại vẫn ở mục đó'); await p.click('#nav-caidat'); await doi(async () => await ten(p) === 'Tài khoản');
  await p.goBack(); await doi(async () => await bam(p) === 'viec'); await p.evaluate(() => { location.hash = 'caidat-khongco'; }); await p.waitForSelector('#cdat'); assert.equal(await ten(p), 'Tài khoản'); await dong(p);
});

test('điện thoại: danh sách mục, mở mục, về bằng nút trên trang, nút lùi của máy và nút Cài đặt', { skip }, async () => {
  const p = await mo('viec', { w: 390, h: 640 }), ds = () => p.locator('#cdl [data-v=may]').isVisible(); await p.click('#nav-caidat'); await p.waitForSelector('#cdl [data-v=kho]'); assert.equal(await p.locator('#cdp').isVisible(), false); assert.match(await p.locator('#cdl [data-v=nhantin]').innerText(), /Được gửi, chờ 5 giây/); assert.match(await p.locator('#cdl [data-v=taikhoan]').innerText(), /1 trên 8 tài khoản đang mất kết nối[^]*!/);
  await p.locator('#cdl [data-v=kho]').scrollIntoViewIfNeeded(); await p.evaluate(() => { document.querySelector('#cdn').scrollTop = 1e4; }); const y = await p.evaluate(() => document.querySelector('#cdn').scrollTop); assert.ok(y > 60, `${y}`);
  await p.click('#cdl [data-v=kho]'); await p.waitForSelector('.cdh [data-a=cdlui]'); assert.equal(await ten(p), 'Kho và dung lượng'); assert.equal(await p.locator('#cdn').isVisible(), false); const n = await p.evaluate(() => history.length); await p.click('.cdh [data-a=cdlui]'); await doi(ds); await doi(async () => await p.evaluate(() => document.querySelector('#cdn').scrollTop) === y); assert.equal(await p.evaluate(() => history.length), n, 'về là lùi thật, không chồng thêm bước');
  await p.click('#cdl [data-v=baomat]'); await doi(async () => !(await ds())); await p.goBack(); await doi(ds); assert.equal(await bam(p), 'caidat'); await p.click('#cdl [data-v=troly]'); await doi(async () => !(await ds())); await p.click('#nav-caidat'); await doi(ds); await p.goBack(); await doi(async () => await bam(p) === 'viec', 6000);
  await p.goto(`${U}/#caidat-dich`); await p.reload(); await p.waitForSelector('.cdh [data-a=cdlui]'); await p.click('.cdh [data-a=cdlui]'); await doi(ds); assert.equal(await bam(p), 'caidat', 'vào thẳng một mục thì nút về vẫn ra danh sách'); await dong(p);
});

test('ô tìm: không dấu, có dấu, chữ gọi khác, bấm được ngay trong kết quả', { skip }, async () => {
  const p = await mo('caidat'); await p.waitForSelector('#cdq'); const tim = async q => { await p.fill('#cdq', q); return p.$$eval('#cdv>section .opt,#cdv>section .themtk', L => L.map(e => { const x = e.querySelector('[data-c],[data-a]:not(.lk)'); return x?.dataset.c || x?.dataset.a; })); };
  assert.ok((await tim('mau nen')).includes('mau')); assert.deepEqual(await tim('dark mode'), ['mau']); assert.deepEqual(await tim('2fa'), ['lop2tao']); assert.ok((await tim('mẫu')).includes('qlmau')); assert.equal((await tim('mẫu')).includes('mau'), false, 'gõ có dấu thì phải đúng dấu'); assert.ok((await tim('Dung Lượng')).includes('tranTep')); assert.ok((await tim('facebook')).every(x => ['noi', 'messcu', 'ngat', 'ai', 'mcpng', 'themtk'].includes(x)) && (await tim('facebook')).length); assert.equal((await tim('telegram')).includes(undefined), true, 'dòng chỉ có chữ cũng tìm ra');
  assert.deepEqual(await tim('khongcogica'), []); assert.match(await p.locator('#cdv').innerText(), /Không có cài đặt nào khớp “khongcogica”/); for (const q of ['a.b*c(d)[e]\\f/g', '#$%^&-_"', '<img src=x onerror=1>']) await tim(q); assert.equal(await p.locator('#cdv img').count(), 0);
  await tim('nhãn dán khi gõ'); const o = p.locator('#goidan'); assert.equal(await o.isChecked(), true); const goi = p.waitForRequest(r => r.url().endsWith('/api/set')); p.sua = j => { j.set.goidan = false; }; await o.click(); assert.deepEqual((await goi).postDataJSON(), { goidan: false }); await ngu(100); assert.equal(await p.inputValue('#cdq'), 'nhãn dán khi gõ', 'đổi trong kết quả tìm thì vẫn ở kết quả tìm');
  assert.equal(await p.locator('#cdl [aria-current]').count(), 0); await p.click('#cdv .cdd[data-v=nhantin]'); await doi(async () => await bam(p) === 'caidat-nhantin'); assert.equal(await p.inputValue('#cdq'), ''); assert.equal(await ten(p), 'Nhắn tin'); await p.fill('#cdq', 'pin'); await p.waitForSelector('#khoaphut'); await p.press('#cdq', 'Escape'); await doi(async () => await ten(p).catch(() => '') === 'Nhắn tin'); assert.equal(await p.locator('#cdn .qx').isVisible(), false);
  await fetch(`${U}/api/set`, { method: 'POST', headers: { cookie: ck, 'content-type': 'application/json', 'x-mm': '1' }, body: '{"goidan":true}' }); await dong(p);
});

test('điện thoại: nút lùi đóng kết quả tìm trước, không ra khỏi Cài đặt', { skip }, async () => {
  const p = await mo('viec', { w: 390, h: 700 }); await p.click('#nav-caidat'); await p.fill('#cdq', 'mật khẩu'); await p.waitForSelector('#cdv [data-a=doimk]'); assert.equal(await p.locator('#cdl').isVisible(), false); assert.equal(await p.locator('#cdq').isVisible(), true); await ngu(150); await p.goBack(); await p.waitForSelector('#cdl [data-v=kho]'); assert.equal(await p.inputValue('#cdq'), ''); assert.equal(await bam(p), 'caidat');
  await p.fill('#cdq', 'mật khẩu'); await p.click('#cdv .cdd'); await doi(async () => await bam(p) === 'caidat-baomat'); assert.equal(await ten(p), 'Khoá và bảo mật'); await ngu(200); await p.click('.cdh [data-a=cdlui]'); await p.waitForSelector('#cdl [data-v=kho]'); assert.equal(await p.inputValue('#cdq'), ''); await ngu(200); await p.goBack(); await doi(async () => await bam(p) === 'viec'); await dong(p);
});

test('chỗ khác trong app mở thẳng tới đúng dòng', { skip }, async () => {
  for (const w of [1280, 390]) { const p = await mo('viec', { w }); await p.route('**/api/set', r => r.fulfill({ status: 403, json: { loi: 'x', error: 'Đang tắt gửi tin. Bật trong Cài đặt nếu muốn gửi từ app.' } }));
    await p.evaluate(async () => { const c = await import('/chung.js'); c.lam(() => { throw Object.assign(new Error('Đang tắt gửi tin. Bật trong Cài đặt nếu muốn gửi từ app.'), { st: 403 }); })(); }); await p.locator('#toast button', { hasText: 'Cài đặt' }).click(); await p.waitForSelector('.opt.cdsang #gui'); assert.equal(await ten(p), 'Nhắn tin');
    for (const [h, o] of [['kho~tranTep', '#tranTep'], ['nhantin~danbang', '#danbang'], ['troly~nhacGio', '#nhacGio'], ['baomat~maydn', '#maydn']]) { await p.evaluate(h => { location.hash = `caidat-${h}`; }, h); await p.waitForSelector(`.cdsang${o === '#maydn' ? o : ` ${o}`}`); await ngu(60); assert.equal(await p.evaluate(o => { const e = document.querySelector(o), r = e.getBoundingClientRect(), c = document.querySelector('#cdp').getBoundingClientRect(); return r.top >= c.top - 1 && r.top < c.bottom - 30; }, o), true, `${w} ${h}`); }
    await dong(p); }
});

test('đổi không được thì ô về như cũ, đổi được thì chỗ khác nói theo', { skip }, async () => {
  const p = await mo('caidat-nhantin'); await p.waitForSelector('#gui'); let hong = true; await p.route('**/api/set', r => (hong ? r.fulfill({ status: 500, json: { error: 'Máy chủ đang bận' } }) : r.fulfill({ json: { set: { ...SET, guiCho: 10 } } }))); const SET = await p.evaluate(async () => (await import('/chung.js')).ST.set);
  await p.click('#gui'); await doi(async () => await p.locator('#gui').isChecked()); await p.selectOption('#guiCho', '0'); await doi(async () => await p.inputValue('#guiCho') === '5'); await p.locator('#toast').waitFor();
  hong = false; await p.focus('#guiCho'); await p.selectOption('#guiCho', '10'); await doi(async () => /chờ 10 giây/.test(await p.locator('#cdl [data-v=nhantin] small').textContent())); assert.equal(await p.inputValue('#guiCho'), '10'); assert.equal(await p.evaluate(() => document.activeElement.id), 'guiCho', 'vẽ lại thì con trỏ vẫn ở ô vừa đổi'); await dong(p);
});

test('số mới về: đang chọn thì để yên, phần đang mở vẫn mở, đang bấm dở thì cú bấm không mất', { skip }, async () => {
  const p = await mo('caidat-baomat'); await p.waitForSelector('#maydn details'); assert.match(await p.locator('#maydn .opt').first().innerText(), /Máy đang thử[^]*Máy này/, 'máy đang ngồi đứng đầu'); assert.equal(await p.locator('#maydn>.opt').count(), 4); assert.match(await p.locator('#maydn summary').innerText(), /Xem thêm 3 máy/); await p.click('#maydn summary'); assert.equal(await p.locator('#maydn .opt:visible').count(), 7);
  p.sua = j => { j.cua.du = 3; }; await veLai(p); assert.match(await p.locator('#lop2').innerText(), /Còn 3 mã/); assert.equal(await p.locator('#maydn details').evaluate(e => e.open), true);
  await p.focus('#khoaphut'); p.sua = j => { j.cua.du = 2; }; await veLai(p); assert.match(await p.locator('#lop2').innerText(), /Còn 3 mã/, 'đang mở ô chọn thì khoan vẽ'); await p.evaluate(() => document.activeElement.blur()); await veLai(p); assert.match(await p.locator('#lop2').innerText(), /Còn 2 mã/);
  const b = await p.locator('[data-a=doimk]').boundingBox(); await p.mouse.move(b.x + 20, b.y + 15); await p.mouse.down(); p.sua = j => { j.cua.du = 1; }; await veLai(p); assert.match(await p.locator('#lop2').innerText(), /Còn 2 mã/); await p.mouse.up(); await p.waitForSelector('#dlg[open] form[data-f=mk]'); await doi(async () => /Còn 1 mã/.test(await p.locator('#lop2').innerText())); await dong(p);
});

test('app Android: Thông báo có lối vào tiếng báo và bong bóng, ô tìm không lặp hai dòng', { skip }, async () => {
  const p = await mo('caidat-thongbao', { w: 390, dau: () => { window.MotMoi = { may: 'android', ban: '1.0.6', bongMo() {}, bongCai() { window.DA = 1; }, quyen() {}, capNhat: { xem() {}, cai() {}, nghe(f) { f({ ban: '1.0.6', st: 'nghi', loi: '', n: 0, quyen: true, im: true, moi: null }); } } }; } });
  await p.locator('#cdv [data-a=dtbong]').click(); assert.equal(await p.evaluate(() => window.DA), 1); assert.equal(await p.locator('#baomay').isVisible(), false); await p.click('.cdh [data-a=cdlui]'); assert.match(await p.locator('#cdl [data-v=may]').innerText(), /App Android bản 1\.0\.6/); await p.fill('#cdq', 'bong bong'); await p.waitForSelector('#cdv [data-a=dtbong]'); assert.equal(await p.locator('#cdv [data-a=dtbong]').count(), 1); await dong(p);
});

test('không nút nào bị che, bị cắt hay tràn ngang ở mọi cỡ màn và cỡ chữ', { skip }, async () => {
  const soat = () => {
    const P = document.querySelector('#cdp'), loi = [], nhin = e => e.checkVisibility() && e.getClientRects().length; if (document.documentElement.scrollWidth > innerWidth) loi.push(`trang rộng ${document.documentElement.scrollWidth}`);
    for (const o of ['#cdp', '#cdn']) { const e = document.querySelector(o); if (nhin(e) && e.scrollWidth > e.clientWidth + 1) loi.push(`${o} tràn ngang ${e.scrollWidth}/${e.clientWidth}`); }
    const L = [...document.querySelectorAll('#cdv :is(button,select,input,summary,a),#cdn :is(button,input)')].filter(nhin), noi = e => `${e.dataset.a || e.dataset.c || e.id || e.tagName}:${e.dataset.v || ''}`;
    for (const e of L) { e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, t = document.elementFromPoint(x, y); if (r.left < -1 || r.right > innerWidth + 1) loi.push(`${noi(e)} ra ngoài màn`); if (!t || !(e.contains(t) || t.closest('label')?.contains(e) || t === e)) loi.push(`${noi(e)} bị ${t?.id || t?.className || t?.tagName} che`); if (e.matches('button') && e.scrollWidth > e.clientWidth + 1 && !e.closest('#cdl')) loi.push(`${noi(e)} chữ bị cắt`); }
    for (const o of document.querySelectorAll('#cdv .opt')) { if (!nhin(o)) continue; const [a, b] = [o.firstElementChild, o.lastElementChild].map(e => e.getBoundingClientRect()); if (o.childElementCount > 1 && a.right > b.left + 1 && a.bottom > b.top + 1 && b.bottom > a.top + 1) loi.push(`chữ và nút chồng nhau: ${o.innerText.slice(0, 40)}`); const s = o.firstElementChild; if (s.querySelector('small') && s.getBoundingClientRect().width < 120) loi.push(`chữ bị ép còn ${Math.round(s.getBoundingClientRect().width)}: ${o.innerText.slice(0, 40)}`); }
    if (innerWidth >= 1360) for (const o of document.querySelectorAll('#cdv .opt')) if (nhin(o) && o.childElementCount === 2 && o.lastElementChild.getBoundingClientRect().top >= o.firstElementChild.getBoundingClientRect().bottom) loi.push(`màn rộng mà nút rớt xuống dòng: ${o.innerText.slice(0, 40)}`);
    P.scrollTop = 0; return loi;
  };
  const loi = []; await Promise.all([[320, 640], [380, 760, '1.3'], [600, 700], [740, 360], [899, 700], [900, 640, '1.3'], [1024, 700], [1360, 768], [1920, 1080, '1.3']].map(async ([w, h, co = '']) => { const p = await mo('caidat', { w, h, co }); await p.waitForSelector('#cdl [data-v=kho]'); const xem = async t => loi.push(...(await p.evaluate(soat)).map(x => `${w}${co ? ' chữ lớn' : ''}, ${t}: ${x}`)); await xem('danh sách'); for (const m of MUC) { await sang(p, m); await p.evaluate(() => { for (const d of document.querySelectorAll('#cdv details')) d.open = true; }); await xem(m); } await p.evaluate(() => { location.hash = 'caidat'; }); await p.waitForFunction(() => document.querySelector('#cdat').className === 'ds'); await p.fill('#cdq', 'tin'); await xem('tìm'); await dong(p); })); assert.deepEqual(loi, []);
});
