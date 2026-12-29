// Ô tìm như Zalo: bấm vào ô thì cả cột thành trang tìm có người vừa tìm và hai nút lọc tin nhắn, không có gì đè lên danh sách trò chuyện. Chạy app bằng trình duyệt thật trên dữ liệu giả, máy không có playwright thì bỏ qua phần màn hình.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { dung } from '../server.mjs';
import { nhacToi } from '../lib/bo-tim.mjs';

let A, U, ck, data, K; const br = await (async () => { try { return await createRequire(import.meta.url)('playwright').chromium.launch(); } catch { return null; } })(), skip = br ? false : 'máy này không có playwright hoặc chưa tải Chromium cho nó';
const ngu = ms => new Promise(r => setTimeout(r, ms)), doi = async (f, ms = 5000) => { const t = Date.now(); for (;;) { const r = await f(); if (r) return r; if (Date.now() - t > ms) throw new Error(`đợi quá lâu: ${f}`); await ngu(20); } };
const AN = 'z1:0:900', NHUNG = 'z1:0:903', LAN = 'z2:0:904', KIN = 'z1:0:905', NHOM = 'z1:1:500', NHOM2 = 'z2:1:501', THU = 'm1:2:8', LX = [NHUNG, NHOM, LAN, { dc: 'cap@ncc.vn', ten: 'Cáp Sao', acc: 'm1' }, THU];
let so = 0; const tin = (conv, ten, chu = `Tin ${++so}`, truoc = 6e4, them = {}) => { const [acc, type, zid] = conv.split(':'); K.setConv({ acc, zid, type: Number(type), name: ten }); return K.add({ id: `${acc}:gia${++so}`, conv, ts: Date.now() - truoc + so, uid: zid, who: ten, self: 0, kind: type === '2' ? 'mail' : 'text', text: chu, x: {}, ...them }, true); };
before(async () => {
  data = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-tz-')); A = await dung({ data, bot: '', port: 0, tele: null, batTele: false, claude: { co: false }, log: () => {}, nen: false, hoan: 0 }); K = A.kho; U = `http://127.0.0.1:${A.port}`;
  const r = await fetch(`${U}/api/vao`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-mm': '1' }, body: JSON.stringify({ mk: 'mat-khau-thu' }) }); ck = r.headers.get('set-cookie').split(';')[0];
  for (const [id, kind, ten, who] of [['z1', 'zalo', 'Zalo Một', 'Bảo An'], ['z2', 'zalo', 'Zalo Hai', 'An'], ['m1', 'mail', 'Mail thử', 'an@congty.vn']]) K.q('INSERT INTO acc(id,kind,name,src,who) VALUES(?1,?2,?3,?4,?5) ON CONFLICT(id) DO UPDATE SET src=?4,who=?5,name=?3').run(id, kind, ten, 'gia', who);
  const gia = () => ({ tt: { st: 'ok' }, muc: { mb: 100, cam: [] }, xinAnh() {}, den: () => null, dungLai() {}, gui: async () => ({}) }); A.nick.z1 = gia(); A.nick.z2 = gia(); A.hop.m1 = { ...gia(), cfg: {} }; K.set('gui', true); K.set('z1.uid', '1000001'); K.set('z2.uid', '1000002'); K.q("INSERT INTO ten(acc,uid,name) VALUES('z2','900','An Vật Tư')").run();
  for (let i = 0; i < 90; i++) tin(`z1:0:${5000 + i}`, `Khách ${String(i).padStart(2, '0')}`, 'chào', 9e6 + i * 6e4);
  tin(AN, 'An Vật Tư', 'Em gửi đề nghị thanh toán', 2e5); tin(NHUNG, 'Hồng Nhung', 'dạ ok anh', 3e5); tin(LAN, 'Lan Thiết Kế', 'bản vẽ đây anh', 4e5); tin(KIN, 'Người Giấu Tên', 'chuyện riêng', 5e5); K.q('UPDATE conv SET kin=1 WHERE id=?').run(KIN);
  tin(THU, 'Báo giá cáp tháng chạp', 'Kính gửi', 6e5, { uid: 'cap@ncc.vn', who: 'Cáp Sao', x: { sub: 'Báo giá cáp tháng chạp', from: 'cap@ncc.vn', to: ['an@congty.vn'] } });
  const nh = (c, ten, chu, truoc, x = {}, them = {}) => tin(c, ten, chu, truoc, { uid: '903', who: 'Hồng Nhung', x, ...them });
  nh(NHOM, 'Công trường Hoa Mai', 'sáng nay anh Bảo An có ghé', 7e6); nh(NHOM, 'Công trường Hoa Mai', 'anh @Bảo An xem giúp em', 6e6); nh(NHOM, 'Công trường Hoa Mai', '@Sếp ơi duyệt giúp', 5e6, { tag: [[0, 4, '1000001']] }); nh(NHOM2, 'Nhóm dự thầu', '@An Vật Tư gửi giá chưa', 45e5, { tag: [[0, 10, '900']] }); nh(NHOM2, 'Nhóm dự thầu', 'nhờ @An nhé', 4e6);
  tin(KIN.replace(':0:905', ':1:906'), 'Nhóm kín', '@Bảo An chuyện kín', 1e6, { uid: '903', who: 'Hồng Nhung' }); K.q('UPDATE conv SET kin=1 WHERE id=?').run('z1:1:906');
  const minh = (c, ten, chu, truoc) => tin(c, ten, chu, truoc, { self: 1, uid: '', who: 'Bảo An' }); const a = minh(NHOM, 'Công trường Hoa Mai', 'Mai đổ bê tông', 3e6), b = minh(NHUNG, 'Hồng Nhung', 'Cảm ơn em', 35e5), c = minh(LAN, 'Lan Thiết Kế', 'Tự thả cho mình', 36e5), d = nh(NHOM, 'Công trường Hoa Mai', 'tin người khác', 37e5);
  K.setCx(a, '903', '/-heart', 'Hồng Nhung'); K.setCx(a, '900', '/-strong', 'An Vật Tư'); K.setCx(b, '903', '/-heart', 'Hồng Nhung'); K.setCx(c, '1000002', '/-heart', 'An'); K.setCx(d, '900', '/-heart', 'An Vật Tư');
});
after(async () => { await br?.close(); await A?.tat(); if (data) fs.rmSync(data, { recursive: true, force: true }); });
const goi = async k => { const r = await fetch(`${U}/api/${k}`, { headers: { cookie: ck } }); return { st: r.status, ...(await r.json()) }; };
const mo = async ({ dt = false, gan = null, cu = null, h = 'hopthu' } = {}) => {
  K.q('DELETE FROM nhapd').run(); const c = await br.newContext({ viewport: { width: dt ? 390 : 1366, height: dt ? 844 : 768 }, hasTouch: dt, isMobile: dt, serviceWorkers: 'block' }), [n, v] = ck.split('='); await c.addCookies([{ name: n, value: v, url: U }]); const p = await c.newPage(); Object.assign(p, { loi: [], dt }); p.setDefaultTimeout(5000); p.on('pageerror', e => p.loi.push(e.message));
  if (gan || cu) await p.addInitScript(([g, w]) => { if (sessionStorage.da) return; sessionStorage.da = 1; if (g) localStorage['mm.vuatim'] = g; if (w) localStorage['mm.timgan'] = w; }, [gan && JSON.stringify(gan), cu && JSON.stringify(cu)]);
  await p.goto(`${U}/#${h}`); await p.waitForSelector(h === 'hopthu' ? '#rows .it' : '#app:not([hidden])'); return p;
};
const het = async p => { assert.deepEqual(p.loi, []); await p.context().close(); }, bam = (p, s) => (p.dt ? p.locator(s).first().tap() : p.locator(s).first().click()), chu = p => p.locator('#rows').innerText(), ten = p => p.locator('#rows .gan1 h3').allInnerTexts();
const nho = p => p.evaluate(() => JSON.parse(localStorage['mm.vuatim'] || '[]')), dangMo = p => p.evaluate(() => !!document.querySelector('#inbox')?.classList.contains('tim')), S = (p, k) => p.evaluate(async k => (await import('/chung.js')).S[k], k);
const veDs = async p => { await doi(async () => !(await dangMo(p)) && await p.locator('#rows .it').count() >= 60); assert.ok(await p.locator('#tabs').isVisible()); assert.ok(await p.locator('.dongtim').isHidden()); assert.equal(await p.inputValue('#q'), ''); };

test('nhận ra tin nhắc tên mình: theo mã người, theo đúng tên, không nhầm người có tên dài hơn', () => {
  const a = { uid: '1000001', ten: ['An', 'phat_an'] }; assert.deepEqual(nhacToi('nhờ @An xem', {}, a), { nh: 'An' }); assert.deepEqual(nhacToi('hỏi @PHAT_AN nhé', {}, a), { nh: 'phat_an' }); assert.deepEqual(nhacToi('@Sếp duyệt', { tag: [[0, 4, '1000001']] }, a), { nh: 'Sếp' });
  for (const [t, x] of [['anh An ghé', {}], ['@Anh Tư ơi', {}], ['@An Vật Tư', { tag: [[0, 10, '900']] }], ['an@congty.vn', {}], ['', {}]]) assert.equal(nhacToi(t, x, a), null, t); assert.deepEqual(nhacToi('@An Vật Tư với @An', { tag: [[0, 10, '900']] }, a), { nh: 'An' });
  const b = { uid: '1000001', ten: ['An', 'phat_an'], dai: ['an vật tư', 'phat_an 2'] }; for (const t of ['@An Vật Tư gửi giá', 'nhờ @an vật tư', 'hỏi @an_dien nhé', 'gửi vào kho@an nhé', '@phat_an_2', '@Phat_An 2 ơi']) assert.equal(nhacToi(t, {}, b), null, t); for (const t of ['@An Vật Tưởng', '@An vật liệu tới chưa', '你好@An', '@An Vật Tư và @An']) assert.deepEqual(nhacToi(t, {}, b), { nh: 'An' }, t);
});
test('máy chủ: lọc tin nhắc tên, tin được thả cảm xúc, tên người vừa tìm; cuộc đang ẩn không lọt ra ở đâu', async () => {
  const nh = await goi('tim?q=&acc=&muc=nhac'); assert.deepEqual(nh.ds.map(m => m.text), ['nhờ @An nhé', '@Sếp ơi duyệt giúp', 'anh @Bảo An xem giúp em']); assert.deepEqual(nh.ds.map(m => m.nh), ['An', 'Sếp', 'Bảo An']); assert.equal(nh.het, true); assert.deepEqual((await goi('tim?q=&acc=z1&muc=nhac')).ds.map(m => m.conv), [NHOM, NHOM]); assert.deepEqual((await goi('tim?q=&acc=m1&muc=nhac')).ds, []);
  const cx = await goi('tim?q=&acc=&muc=cam'); assert.deepEqual(cx.ds.map(m => m.text), ['Mai đổ bê tông', 'Cảm ơn em']); assert.deepEqual(cx.ds[0].cx.map(c => c.n), [1, 1]);
  const g = await goi(`tim/gan?ids=${encodeURIComponent(JSON.stringify([KIN, NHUNG, 'z1:0:khongco', 5]))}`); assert.deepEqual(g.ds.map(c => c.name), ['Hồng Nhung']); assert.equal((await goi('tim/gan?ids=hong')).st, 400); assert.deepEqual((await goi('tim/gan?ids=[]')).ds, []);
});
test('lọc nhắc tên: tin không ghi mã người, tên chữ Hán, tin sửa sau khi đã lọc', async () => {
  const lan = async a => (await goi(`tim?q=&acc=${a}&muc=nhac`)).ds.map(m => m.text), n0 = await lan('z2');
  const x = { uid: '903', who: 'Hồng Nhung' }; tin(NHOM2, 'Nhóm dự thầu', '@An Vật Tư xem ảnh này', 39e5, x); tin(NHOM2, 'Nhóm dự thầu', '@An xem ảnh này', 38e5, x); const r = tin(NHOM2, 'Nhóm dự thầu', 'xem giúp', 385e4, x); assert.deepEqual(await lan('z2'), ['@An xem ảnh này', ...n0]);
  const ma = K.q('SELECT r FROM msg WHERE conv=? AND text=?').get(NHOM2, 'xem giúp').r; K.q("UPDATE msg SET text='@Sếp xem giúp',x=? WHERE r=?").run(JSON.stringify({ tag: [[0, 4, '1000002']] }), ma); assert.deepEqual(await lan('z2'), ['@An xem ảnh này', '@Sếp xem giúp', ...n0]); K.q("DELETE FROM msg WHERE text IN ('@Sếp xem giúp','@An xem ảnh này','@An Vật Tư xem ảnh này')").run(); assert.deepEqual(await lan('z2'), n0);
  K.q("INSERT INTO acc(id,kind,name,src,who) VALUES('w1','wx','WeChat','gia','李雷')").run(); tin('w1:1:77', 'Nhóm Tàu', '@李雷 明天开会', 5e6, { uid: '5', who: 'Lý', x: { hz: 1 } }); assert.deepEqual(await lan('w1'), ['@李雷 明天开会']); K.q("UPDATE conv SET kin=1 WHERE id='w1:1:77'").run(); K.q("DELETE FROM acc WHERE id='w1'").run();
});
test('lọc tin nhắc tên lật được nhiều trang, không sót, không lặp', async () => {
  for (let i = 0; i < 95; i++) tin('z2:1:777', 'Nhóm đông', i % 2 ? `việc ${i} nhờ @An` : `việc ${i} của An`, 9e7 + i * 6e4, { uid: '903', who: 'Hồng Nhung' }); const L = []; let q = '', n = 0; for (;;) { const d = await goi(`tim?q=&acc=z2&muc=nhac${q}`); L.push(...d.ds); n++; if (d.het) break; const c = d.ds.at(-1); q = `&truoc=${c.ts}&r=${c.r}`; assert.ok(n < 9); }
  assert.equal(L.length, 48); assert.equal(new Set(L.map(m => m.r)).size, 48); assert.equal(n, 2); assert.ok(L.every((m, i) => !i || m.ts <= L[i - 1].ts)); K.q("UPDATE conv SET kin=1 WHERE id='z2:1:777'").run();
});
test('bấm vào ô tìm: cả cột là trang tìm, đủ người vừa tìm và hai nút lọc, không còn khung nổi, không còn Đi tới nhanh', { skip }, async () => {
  for (const dt of [false, true]) {
    const p = await mo({ dt, gan: [KIN, ...LX] }); assert.equal(await p.locator('#timgan,[data-a=mok]').count(), 0); assert.ok(await p.locator('.dongtim').isHidden()); await bam(p, '#q'); await doi(async () => (await ten(p)).length === 5); assert.deepEqual(await ten(p), ['Hồng Nhung', 'Công trường Hoa Mai', 'Lan Thiết Kế', 'Cáp Sao', 'Cáp Sao']); assert.ok(!/Giấu/.test(await p.content()));
    assert.equal(await p.locator('#rows .it').count(), 5, 'danh sách trò chuyện nhường chỗ hẳn, không nằm lẫn bên dưới'); for (const s of ['#tabs', '.top [data-a=themmoi]', '.top [data-a=go]', '#lnh', '#tlh']) assert.ok(await p.locator(s).isHidden(), s); assert.ok(await p.locator('.dongtim').isVisible()); assert.match(await chu(p), /Tìm gần đây[^]*Lọc tin nhắn\s*@?\s*Nhắc tên\s*Cảm xúc/);
    assert.ok(await p.evaluate(() => { const l = document.querySelector('#list').getBoundingClientRect(); return [...document.querySelectorAll('#rows .gan1,#rows .lcn')].every(e => { const r = e.getBoundingClientRect(); return r.left >= l.left && r.right <= l.right + 1; }) && document.querySelector('#list').scrollWidth <= document.querySelector('#list').clientWidth; })); await p.keyboard.press('Control+k'); await ngu(150); assert.equal(await p.locator('dialog[open]').count(), 0); await het(p);
  }
});
test('đóng bằng nút Đóng, Esc, nút lùi, bấm chỗ khác, bấm Hộp thư: đều về danh sách, đúng chỗ đang xem lúc nãy', { skip }, async () => {
  for (const dt of [false, true]) {
    const p = await mo({ dt, gan: LX }), trang = await p.evaluate(() => location.hash); const top = () => p.evaluate(() => Math.round(document.querySelector('#list').scrollTop)); await p.evaluate(() => { document.querySelector('#list').scrollTop = 900; });
    for (const [k, f] of [['Đóng', () => bam(p, '.dongtim')], ['Esc', () => p.keyboard.press('Escape')], ['nút lùi', () => p.goBack()], ['bấm chỗ khác', () => (dt ? null : p.mouse.click(700, 300))], ['Hộp thư', () => bam(p, '#nav-hopthu')]]) {
      if (k === 'bấm chỗ khác' && dt) continue; const y = await top(); await p.evaluate(() => document.querySelector('#q').focus({ preventScroll: true })); await doi(async () => await dangMo(p) && (await ten(p)).length === 5); await ngu(120); await f(); await veDs(p).catch(e => assert.fail(`${k}: ${e.message}`)); await ngu(250); assert.equal(await p.evaluate(() => location.hash), trang, k); assert.notEqual(await p.evaluate(() => document.activeElement.id), 'q', k); if (k !== 'Hộp thư') assert.ok(Math.abs(await top() - y) < 3, `${k}: ${y} thành ${await top()}`);
    } await het(p);
  }
});
test('Safari: con trỏ còn nằm trong ô tìm lúc trang tìm đã đóng thì chạm lại vẫn mở', { skip }, async () => {
  const p = await mo({ dt: true, gan: LX }); await bam(p, '#q'); await doi(async () => (await ten(p)).length === 5); await p.evaluate(() => document.querySelector('#nav-hopthu').click()); await veDs(p); assert.notEqual(await p.evaluate(() => document.activeElement.id), 'q'); await p.evaluate(() => document.querySelector('#q').dispatchEvent(new MouseEvent('click', { bubbles: true }))); await doi(async () => (await ten(p)).length === 5); await het(p);
});
test('gõ chữ rồi đóng: chữ và kết quả mất hẳn; bấm đúp nút Đóng không mở nhầm nút + nằm cùng chỗ', { skip }, async () => {
  for (const dt of [false, true]) { const p = await mo({ dt }); await p.fill('#q', 'nhung'); await doi(async () => /Hồng Nhung/.test(await chu(p)) && !/Khách 05/.test(await chu(p))); assert.ok(await p.locator('#tabs').isVisible()); const b = await p.locator('.dongtim').boundingBox(); await p.mouse.dblclick(b.x + b.width / 2, b.y + b.height / 2); await veDs(p); await ngu(150); assert.ok(!(await p.locator('#menu').evaluate(e => e.matches(':popover-open')))); await p.fill('#q', 'nhung'); await ngu(200); await p.keyboard.press('Escape'); await veDs(p); await het(p); }
});
test('mở người, nhóm, thư, người viết mail từ kết quả thì được nhớ, mới nhất đứng đầu, không lặp; mở từ danh sách thường thì không', { skip }, async () => {
  const p = await mo(); await p.locator('#rows .it', { hasText: 'An Vật Tư' }).click(); await ngu(200); assert.deepEqual(await nho(p), []); const tim = async (q, t) => { await p.fill('#q', q); await doi(async () => (await chu(p)).includes(t)); await p.locator('#rows .it', { hasText: t }).first().click(); await ngu(150); };
  await tim('lan', 'Lan Thiết Kế'); await tim('hoa mai', 'Công trường Hoa Mai'); assert.ok(await dangMo(p), 'mở kết quả xong thì kết quả còn nguyên'); await tim('lan', 'Lan Thiết Kế'); assert.deepEqual(await nho(p), [LAN, NHOM]); await tim('cap sao', 'Cáp Sao'); assert.deepEqual((await nho(p))[0], { dc: 'cap@ncc.vn', ten: 'Cáp Sao', acc: 'm1' });
  await p.locator('.qx').click(); await doi(async () => (await ten(p)).length === 3, 1500); assert.deepEqual(await ten(p), ['Cáp Sao', 'Lan Thiết Kế', 'Công trường Hoa Mai']); await p.reload(); await p.waitForSelector('#rows .it'); await p.click('#q'); await doi(async () => (await ten(p)).length === 3); await het(p);
});
test('bấm một người vừa tìm: mở đúng người, trang tìm đóng lại, người đó lên đầu; bỏ từng người bằng nút x', { skip }, async () => {
  for (const dt of [false, true]) {
    const p = await mo({ dt, gan: LX }); await bam(p, '#q'); await doi(async () => (await ten(p)).length === 5); await bam(p, '#rows .gan1:nth-of-type(3) .it'); await doi(async () => await S(p, 'conv') === LAN && !(await dangMo(p))); assert.equal((await nho(p))[0], LAN); if (dt) { await ngu(200); await p.goBack(); await doi(async () => await S(p, 'conv') === null); } await veDs(p);
    await bam(p, '#q'); await doi(async () => (await ten(p))[0] === 'Lan Thiết Kế'); if (!dt) { const x = p.locator('#rows .gan1 .ib').first(); assert.equal(await x.evaluate(e => getComputedStyle(e).opacity), '0'); await p.locator('#rows .gan1').first().hover(); assert.equal(await x.evaluate(e => getComputedStyle(e).opacity), '1'); } await bam(p, '#rows .gan1 .ib'); await doi(async () => (await ten(p)).length === 4); assert.ok(!(await nho(p)).includes(LAN)); assert.ok(await dangMo(p));
    await bam(p, '#rows .gan1 .it[data-v^=mail]'); await doi(async () => await p.inputValue('#q') === 'Cáp Sao' && /Báo giá cáp/.test(await chu(p))); await het(p);
  }
});
test('đang xem một tài khoản thì chỉ hiện người của tài khoản đó; đổi tài khoản ngay trên trang tìm được', { skip }, async () => {
  const p = await mo({ dt: true, gan: LX }); await p.locator('#srcs [data-v=z2]').tap(); await bam(p, '#q'); await doi(async () => (await ten(p)).join() === 'Lan Thiết Kế'); assert.equal(await p.locator('#rows .tkr').count(), 0); await p.locator('#srcs [data-v=z1]').tap(); await doi(async () => (await ten(p)).length === 2); assert.ok(await dangMo(p)); await p.locator('#srcs [data-v=m1]').tap(); await doi(async () => (await ten(p)).length === 2 && (await ten(p))[0] === 'Cáp Sao'); assert.equal(await p.locator('#rows .lcn').count(), 0, 'mail không có nhắc tên và cảm xúc');
  await p.locator('#srcs [data-v=z1]').tap(); await bam(p, '[data-v=cam]'); await doi(async () => await p.locator('#rows .cx1').count() === 2); await p.locator('#srcs [data-v=m1]').tap(); await doi(async () => (await ten(p)).length === 2 && await p.locator('#rows .trong2').count() === 0); await het(p);
});
test('mạng hỏng lúc hỏi tên: nói là chưa tải được, người viết mail vẫn hiện; có mạng lại mở ra là đủ', { skip }, async () => {
  const p = await mo({ dt: true }); await ngu(1000); await p.evaluate(l => { localStorage['mm.vuatim'] = JSON.stringify(l); }, LX); await p.route('**/api/tim/gan**', x => x.abort()); await p.reload(); await p.waitForSelector('#rows .it'); await bam(p, '#q'); await doi(async () => /Chưa tải được danh sách/.test(await chu(p))); assert.deepEqual(await ten(p), ['Cáp Sao']); await bam(p, '.dongtim'); await veDs(p); await p.unroute('**/api/tim/gan**'); await ngu(400); await bam(p, '#q'); await doi(async () => (await ten(p)).length === 5 && !/Chưa tải/.test(await chu(p))); await het(p);
});
test('Nhắc tên, Cảm xúc: ra đúng tin, bấm vào tới đúng tin, quay lại còn nguyên, bấm lần nữa thì thôi lọc, gõ chữ thì sang tìm', { skip }, async () => {
  for (const dt of [false, true]) {
    const p = await mo({ dt, gan: LX }); await bam(p, '#q'); await bam(p, '[data-v=nhac]'); await doi(async () => await p.locator('#rows .tmk .it').count() === 3); assert.match(await p.locator('#rows .tmk .it b').first().innerText(), /An/); await bam(p, '#rows .tmk .it >> nth=1'); await doi(async () => await S(p, 'conv') === NHOM); await doi(async () => /@Sếp ơi duyệt giúp/.test(await p.locator('#cuon').innerText())); assert.deepEqual(await nho(p), LX, 'mở từ bộ lọc thì không tính là người vừa tìm');
    if (dt) { await ngu(200); await p.goBack(); await doi(async () => await S(p, 'conv') === null); } await ngu(200); assert.ok(await dangMo(p)); assert.equal(await p.locator('#rows .tmk .it').count(), 3); assert.equal(await p.locator('[data-v=nhac]').getAttribute('aria-pressed'), 'true');
    await bam(p, '[data-v=cam]'); await doi(async () => await p.locator('#rows .cx1').count() === 2); assert.match(await p.locator('#rows .cx1').first().innerText(), /2$/); await bam(p, '[data-v=cam]'); await doi(async () => (await ten(p)).length === 5); await bam(p, '[data-v=cam]'); await doi(async () => await p.locator('#rows .cx1').count() === 2); await p.fill('#q', 'lan'); await doi(async () => /Người và nhóm[^]*Lan Thiết Kế/.test(await chu(p))); assert.equal(await p.locator('#rows .cx1,#rows .lcn').count(), 0); await p.fill('#q', ''); await doi(async () => (await ten(p)).length === 5, 3000); await het(p);
  }
});
test('mở một kết quả trên điện thoại rồi lùi: về kết quả, lùi nữa thì đóng trang tìm, vẫn ở Hộp thư', { skip }, async () => {
  const p = await mo({ dt: true }); await p.fill('#q', 'nhung'); await doi(async () => /Hồng Nhung/.test(await chu(p))); await p.locator('#rows .it', { hasText: 'Hồng Nhung' }).first().tap(); await doi(async () => await S(p, 'conv') === NHUNG); await ngu(250); await p.goBack(); await doi(async () => await S(p, 'conv') === null); await ngu(300); assert.equal(await p.inputValue('#q'), 'nhung'); assert.ok(await dangMo(p)); await p.goBack(); await veDs(p); assert.equal(await p.evaluate(() => location.hash), '#hopthu'); await het(p);
});
test('phím: mũi tên xuống từng người, Enter mở; tin mới tới lúc đang mở trang tìm thì trang không đổi', { skip }, async () => {
  const p = await mo({ gan: LX }); await p.click('#q'); await doi(async () => (await ten(p)).length === 5); await p.evaluate(() => { document.querySelector('#rows').firstElementChild.dau = 1; }); tin(AN, 'An Vật Tư', 'tin vừa tới', 0); await ngu(700); assert.ok(await dangMo(p)); assert.equal(await p.evaluate(() => document.querySelector('#rows').firstElementChild.dau), 1, 'không vẽ lại'); assert.equal(await p.evaluate(() => document.activeElement.id), 'q');
  await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowUp'); await p.keyboard.press('ArrowDown'); assert.match(await p.evaluate(() => document.activeElement.innerText), /Hoa Mai/); await p.keyboard.press('Enter'); await doi(async () => await S(p, 'conv') === NHOM); await veDs(p); await het(p);
});
test('trò chuyện ẩn: vừa ẩn là mất khỏi người vừa tìm, gõ mã 4 số thì mở mục ẩn và không để lại dấu', { skip }, async () => {
  const p = await mo({ gan: [LAN, NHUNG] }); await p.click('#q'); await doi(async () => (await ten(p)).length === 2); K.q('UPDATE conv SET kin=1 WHERE id=?').run(LAN); K.emit('nap'); await doi(async () => (await ten(p)).join() === 'Hồng Nhung'); K.q('UPDATE conv SET kin=0 WHERE id=?').run(LAN);
  await p.evaluate(async id => { (await import('/timmuc.js')).boCuoc(id); }, NHUNG); assert.ok(!(await nho(p)).includes(NHUNG)); await p.fill('#q', '4821'); await p.keyboard.press('Enter'); await ngu(300); assert.ok(!(await p.evaluate(() => JSON.stringify(localStorage))).includes('4821')); await het(p);
});
test('chữ đã gõ ở bản trước: chữ chỉ đúng một người thì đổi thành người đó, còn lại bỏ, làm một lần', { skip }, async () => {
  const p = await mo({ cu: ['nhung', 'khách', 'xyz', 'lan'] }); await doi(async () => (await nho(p)).length === 2); assert.deepEqual(await nho(p), [NHUNG, LAN]); assert.equal(await p.evaluate(() => localStorage['mm.timgan']), undefined); await het(p);
});
test('sang mục khác lúc trang tìm còn trống rồi về: thấy danh sách; đang có chữ thì còn kết quả', { skip }, async () => {
  const p = await mo({ dt: true, gan: LX }); await bam(p, '#q'); await doi(async () => (await ten(p)).length === 5); await bam(p, '#nav-viec'); await ngu(300); await bam(p, '#nav-hopthu'); await veDs(p); await p.fill('#q', 'nhung'); await doi(async () => /Hồng Nhung/.test(await chu(p))); await bam(p, '#nav-viec'); await ngu(300); await bam(p, '#nav-hopthu'); await doi(async () => await dangMo(p) && /Hồng Nhung/.test(await chu(p)) && !/Khách 05/.test(await chu(p))); await het(p);
});
const top = p => p.evaluate(() => Math.round(document.querySelector('#list').scrollTop)), cuon = async (p, y) => { await p.evaluate(y => { document.querySelector('#list').scrollTop = y; }, y); await ngu(80); }, cham = (p, k, ms) => p.route(`**/api/${k}**`, async r => { await ngu(ms); await r.continue().catch(() => {}); });
/** bấm như tay người: nhấn, giữ một chút rồi mới nhả */
const nhan = async (p, s) => { const b = await p.locator(s).first().boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2; if (p.dt) return p.touchscreen.tap(x, y); await p.mouse.move(x, y); await p.mouse.down(); await ngu(70); await p.mouse.up(); };
test('bấm đúp vào một người vừa tìm: mở đúng người đó, không rơi sang cuộc vừa hiện ra bên dưới', { skip }, async () => {
  for (const ms of [120, 420]) { const p = await mo({ gan: LX }); await p.click('#q'); await doi(async () => (await ten(p)).length === 5); const b = await p.locator('#rows .gan1 .it').nth(2).boundingBox(); await p.mouse.move(b.x + 60, b.y + 20); await p.mouse.down(); await p.mouse.up(); await ngu(ms); await p.mouse.down({ clickCount: 2 }); await p.mouse.up({ clickCount: 2 }); await ngu(400); assert.equal(await S(p, 'conv'), LAN, `${ms} ms`); await p.locator('#rows .it', { hasText: 'Khách 01' }).first().click(); await doi(async () => await S(p, 'conv') === 'z1:0:5001'); await het(p); }
});
test('đóng trang tìm thì danh sách về đúng chỗ: mở người bằng tay, chưa nhớ ai, máy chủ vừa báo đổi; bấm Hộp thư thì lên đầu', { skip }, async () => {
  for (const dt of [false, true]) {
    let p = await mo({ dt, gan: LX }); await ngu(900); await cuon(p, 900); await nhan(p, '#q'); await doi(async () => (await ten(p)).length === 5); await nhan(p, '#rows .gan1:nth-of-type(3) .it'); await doi(async () => await S(p, 'conv') === LAN); await ngu(400); if (dt) { await p.goBack(); await doi(async () => await S(p, 'conv') === null); await ngu(200); } assert.ok(Math.abs(await top(p) - 900) < 3, `mở người: ${await top(p)}`);
    await bam(p, '#q'); await doi(async () => (await ten(p)).length === 5); K.emit('nap'); await ngu(600); await bam(p, '.dongtim'); await veDs(p); await ngu(300); assert.ok(Math.abs(await top(p) - 900) < 3, `máy chủ báo đổi: ${await top(p)}`); await p.fill('#q', 'nhung'); await doi(async () => /Hồng Nhung/.test(await chu(p))); await bam(p, '#nav-hopthu'); await veDs(p); await ngu(250); assert.equal(await top(p), 0, 'bấm Hộp thư'); await het(p);
    for (const gan of [null, [LX[3]]]) { p = await mo({ dt, gan }); await ngu(900); await cuon(p, 900); await bam(p, '#q'); await doi(() => dangMo(p)); await ngu(150); await bam(p, '.dongtim'); await veDs(p); await ngu(200); assert.ok(Math.abs(await top(p) - 900) < 3, `chưa nhớ ai: ${await top(p)}`); await het(p); }
  }
});
test('mạng chậm: đóng là trang tìm mất ngay dù danh sách chưa về; lùi hai lần chỉ đóng trang tìm hai lần, không ra khỏi Hộp thư', { skip }, async () => {
  for (const dt of [false, true]) {
    const p = await mo({ dt, gan: LX, h: 'viec' }); await bam(p, '#nav-hopthu'); await p.waitForSelector('#rows .it'); await bam(p, '#q'); await doi(async () => (await ten(p)).length === 5); await cham(p, 'convs', 1500); K.emit('nap'); await ngu(500); await bam(p, '.dongtim'); await ngu(80); assert.ok(!/Tìm gần đây/.test(await chu(p))); assert.match(await chu(p), /Đang tải danh sách/); await veDs(p);
    await bam(p, '#q'); await doi(async () => (await ten(p)).length === 5); await p.goBack(); await ngu(100); assert.ok(!(await dangMo(p))); await bam(p, '#q'); await doi(() => dangMo(p)); await ngu(100); await p.goBack(); await ngu(300); assert.equal(await p.evaluate(() => location.hash), '#hopthu'); assert.ok(!(await dangMo(p))); await het(p);
  }
});
test('bỏ lọc giữa chừng: câu trả lời về trễ không xoá danh sách, ô tìm mở lại là người vừa tìm, không để trang mờ', { skip }, async () => {
  const p = await mo({ gan: LX }); await cham(p, 'tim?', 900); await p.click('#q'); await p.click('[data-v=nhac]'); await ngu(400); await p.click('[data-v=nhac]'); await ngu(1200); assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector('#rows')).opacity), '1'); assert.equal((await ten(p)).length, 5);
  await p.click('[data-v=nhac]'); await ngu(100); await p.click('#nav-viec'); await ngu(200); await p.click('#nav-hopthu'); await veDs(p); await ngu(1200); assert.ok(await p.evaluate(async () => (await import('/chung.js')).S.ds.length) >= 60); await p.click('#q'); await doi(async () => (await ten(p)).length === 5); await het(p);
});
test('lọc rồi cuộn xuống, mở một tin rồi quay lại: đứng nguyên chỗ dù một nhóm có nhiều dòng', { skip }, async () => {
  K.q("UPDATE conv SET kin=0 WHERE id='z2:1:777'").run(); const p = await mo({ dt: true }); await bam(p, '#q'); await bam(p, '[data-v=nhac]'); await doi(async () => await p.locator('#rows .tmk .it').count() >= 40); await cuon(p, 1000); await ngu(400); const y = await top(p), i = await p.evaluate(() => [...document.querySelectorAll('#rows .tmk .it')].findIndex(e => e.getBoundingClientRect().top > 300)); await p.locator('#rows .tmk .it').nth(i).tap(); await doi(async () => await S(p, 'conv') === 'z2:1:777'); await ngu(400); await p.goBack(); await doi(async () => await S(p, 'conv') === null); await ngu(700); assert.ok(Math.abs(await top(p) - y) < 4, `${y} thành ${await top(p)}`); await het(p); K.q("UPDATE conv SET kin=1 WHERE id='z2:1:777'").run();
});
test('từ một cuộc trò chuyện đi tìm mọi tin của một người: lùi một lần là về cuộc đó, lùi nữa là danh sách', { skip }, async () => {
  const p = await mo({ dt: true }); await p.locator('#rows .it', { hasText: 'Hồng Nhung' }).first().tap(); await doi(async () => await S(p, 'conv') === NHUNG); await ngu(200); await p.evaluate(async () => { (await import('/timmuc.js')).H1.tim('nhung', true); }); await doi(async () => await dangMo(p) && /Hồng Nhung/.test(await chu(p)) && !/Khách 05/.test(await chu(p))); await ngu(250); await p.goBack(); await doi(async () => await S(p, 'conv') === NHUNG); await ngu(250); await p.goBack(); await doi(async () => await S(p, 'conv') === null); await veDs(p); assert.equal(await p.evaluate(() => location.hash), '#hopthu'); await het(p);
});
test('máy chủ chưa trả lời lúc đổi chữ cũ thành người: giữ chữ lại, lần sau làm tiếp', { skip }, async () => {
  const p = await mo({ dt: true, cu: ['nhung', 'lan'] }); await p.evaluate(() => { delete localStorage['mm.vuatim']; localStorage['mm.timgan'] = '["nhung","lan"]'; }); await p.route('**/api/tim?**', r => r.fulfill({ status: 502, body: '' })); await p.reload(); await p.waitForSelector('#rows .it'); await ngu(1300); assert.equal(await p.evaluate(() => localStorage['mm.timgan']), '["nhung","lan"]'); await p.unroute('**/api/tim?**'); await p.reload(); await p.waitForSelector('#rows .it'); await doi(async () => (await nho(p)).length === 2); await p.context().close();
});
test('người viết mail có thư ở hai hộp: xem hộp nào cũng thấy, hộp không có thư của họ thì không', { skip }, async () => {
  K.q("INSERT INTO acc(id,kind,name,src,who) VALUES('m8','mail','Mail hai','gia','b@congty.vn'),('m9','mail','Mail ba','gia','c@congty.vn')").run(); tin('m8:2:1', 'Hỏi hàng', 'Kính gửi', 8e7, { uid: 'cap@ncc.vn', who: 'Cáp Sao', x: { sub: 'Hỏi hàng', from: 'cap@ncc.vn', to: ['b@congty.vn'] } }); const p = await mo({ dt: true }); await p.fill('#q', 'cap sao'); await doi(async () => await p.locator('#rows [data-a=timng]').count() > 0); await p.locator('#rows [data-a=timng]').first().tap(); await ngu(200); assert.deepEqual((await nho(p))[0].accs, ['m1', 'm8']); await p.locator('.qx').tap();
  for (const [a, n] of [['m1', 1], ['m8', 1], ['m9', 0]]) { await p.evaluate(async a => { const { S } = await import('/chung.js'); S.acc = a; (await import('/app.js')).veRows(); }, a); assert.equal((await ten(p)).length, n, a); } await het(p); K.q("UPDATE conv SET kin=1 WHERE id='m8:2:1'").run(); K.q("DELETE FROM acc WHERE id IN ('m8','m9')").run();
});
