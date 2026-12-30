// Chọn nhiều tin: giữ chuột ở khoảng trống rồi kéo như Zalo PC, và nút tải về cho mọi tệp trong các tin đang chọn. Chạy app bằng trình duyệt thật trên dữ liệu giả, máy không có playwright thì bỏ qua.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { dung } from '../server.mjs';

let A, U, ck, data, K; const br = await (async () => { try { return await createRequire(import.meta.url)('playwright').chromium.launch(); } catch { return null; } })(), skip = br ? false : 'máy này không có playwright hoặc chưa tải Chromium cho nó';
const ngu = ms => new Promise(r => setTimeout(r, ms)), doi = async (f, ms = 5000) => { const t = Date.now(); for (;;) { const r = await f(); if (r) return r; if (Date.now() - t > ms) throw new Error(`đợi quá lâu: ${f}`); await ngu(20); } };
const AN = 'z2:0:900', DAI = 'z2:0:901', ANH = 'z2:0:902', THU = 'm1:2:8', R = {};
let so = 0; const tin = (conv, ten, chu, truoc = 6e4, them = {}) => { const [acc, type, zid] = conv.split(':'); K.setConv({ acc, zid, type: Number(type), name: ten }); return K.add({ id: `${acc}:gia${++so}`, conv, ts: Date.now() - truoc + so, uid: zid, who: ten, self: 0, kind: type === '2' ? 'mail' : 'text', text: chu, x: {}, ...them }, true); };
const tep = (r, ten, b = Buffer.from(`ruột ${ten}`), mime = '') => { const p = A.tep.duong(r, Date.now(), ten); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, b); A.tep.ghi(r, 0, { path: p, name: ten, mime, size: b.length, st: 'ok' }); return r; };
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
before(async () => {
  if (!br) return; data = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-chon-')); A = await dung({ data, bot: '', port: 0, tele: null, batTele: false, claude: { co: false }, log: () => {}, nen: false, hoan: 0 }); K = A.kho; U = `http://127.0.0.1:${A.port}`;
  const r = await fetch(`${U}/api/vao`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-mm': '1' }, body: JSON.stringify({ mk: 'mat-khau-thu' }) }); ck = r.headers.get('set-cookie').split(';')[0];
  for (const [id, kind, ten] of [['z2', 'zalo', 'Zalo thử'], ['m1', 'mail', 'Mail thử']]) K.q('INSERT INTO acc(id,kind,name,src,who) VALUES(?1,?2,?3,?4,?3) ON CONFLICT(id) DO UPDATE SET src=?4,who=?3').run(id, kind, ten, 'gia');
  const gia = () => ({ tt: { st: 'ok' }, muc: { mb: 100, cam: [] }, xinAnh() {}, den: () => null, dungLai() {}, gui: async () => ({}) }); A.nick.z2 = gia(); A.hop.m1 = { ...gia(), cfg: {} }; K.set('gui', true);
  const f = (ten, truoc) => ({ kind: 'file', x: { name: ten, size: 3 } }), T = 'An Vật Tư';
  R.chao = tin(AN, T, 'gửi anh catalogue nhé', 9e5); R.a = tep(tin(AN, T, 'Catalogue van.pdf', 8e5, f('Catalogue van.pdf')), 'Catalogue van.pdf'); R.b = tep(tin(AN, T, 'Catalogue công tắc.pdf', 79e4, f('Catalogue công tắc.pdf')), 'Catalogue công tắc.pdf');
  R.chu = tin(AN, T, 'đây là catalogue công tắc', 78e4); R.c = tep(tin(AN, T, 'Bảng giá.xlsx', 77e4, f('Bảng giá.xlsx')), 'Bảng giá.xlsx'); R.mat = tin(AN, T, 'Tệp cũ.pdf', 76e4, f('Tệp cũ.pdf')); A.tep.ghi(R.mat, 0, { name: 'Tệp cũ.pdf', st: 'het', tries: 3 }); R.cuoi = tin(AN, T, 'anh xem giúp em', 75e4);
  for (let i = 0; i < 260; i++) tin(DAI, 'Bình Thi Công', `Câu ${i + 1}`, 9e6 - i * 1000);
  R.anh = [3, 1, 2].map(i => tep(tin(ANH, 'Minh Điện Lạnh', '', 6e5 - i, { kind: 'photo', bo: 'bo1', x: { w: 60, h: 60, bo: 'bo1' } }), `photo.png`, Buffer.concat([PNG, Buffer.from(String(i))]), 'image/png')); R.sau = tin(ANH, 'Minh Điện Lạnh', 'ba tấm đó anh', 5e5);
  tin(THU, 'Báo giá cáp', 'Kính gửi anh', 6e5);
});
after(async () => { await br?.close(); await A?.tat(); if (data) fs.rmSync(data, { recursive: true, force: true }); });

/** dt: điện thoại. js: chạy trước trang, để dựng cầu nối giả của app cài trên máy */
const mo = async (id, { dt = false, k = dt ? [390, 844] : [1366, 768], js, arg } = {}) => {
  const c = await br.newContext({ viewport: { width: k[0], height: k[1] }, hasTouch: dt, isMobile: dt, serviceWorkers: 'block', reducedMotion: 'reduce', acceptDownloads: true }), [n, v] = ck.split('='); await c.addCookies([{ name: n, value: v, url: U }]); if (js) await c.addInitScript(js, arg); const p = await c.newPage(); Object.assign(p, { loi: [], ve: [] }); p.setDefaultTimeout(5000); p.on('pageerror', e => p.loi.push(e.message)); p.on('download', d => p.ve.push(d));
  await p.goto(`${U}/#${encodeURIComponent(`tin-${id}`)}`); await doi(() => p.evaluate(async id => { const { S } = await import('/chung.js'); return S.conv === id && S.c?.id === id && !S.tai && !!document.querySelector('.ms>li'); }, id)); await p.evaluate(() => document.fonts.ready); await ngu(150); return p;
};
const het = async p => { assert.deepEqual(p.loi, []); await p.context().close(); };
const chon = p => p.evaluate(async () => { const { S } = await import('/chung.js'), { CN } = await import('/nhanh.js'); return S.chon ? [...CN.keys()].sort((a, b) => a - b) : []; });
/** Số của tin mà lượt tải này lấy tệp. Tên tệp thì trình duyệt thử trên máy không đặt tiếng Việt ghi thành "download". */
const so1 = d => Number(new URL(d.url()).pathname.split('/')[2]);
/** Khoảng trống bên phải các tin nhận được, ngang với dòng của tin r */
const o = (p, r, le = .5) => p.evaluate(([r, le]) => { const t = [...document.querySelectorAll('#cuon .t[data-r]')].find(e => e.dataset.r.split(' ').includes(String(r))).getBoundingClientRect(), c = document.querySelector('#cuon').getBoundingClientRect(); return [c.left + c.width * .9, t.top + t.height * le]; }, [r, le]);
const xuong = async (p, r, le) => { const [x, y] = await o(p, r, le); await p.mouse.move(x, y); await p.mouse.down(); return [x, y]; }, toi = async (p, r, le) => { const [x, y] = await o(p, r, le); await p.mouse.move(x, y, { steps: 6 }); await ngu(60); };

test('giữ chuột ở khoảng trống kéo qua các dòng là chọn, kéo ngược lại thì bớt, nhả ra vẫn giữ nguyên', { skip }, async () => {
  const p = await mo(AN); await xuong(p, R.a); assert.deepEqual(await chon(p), [], 'mới bấm xuống thì chưa chọn gì'); await toi(p, R.c); assert.deepEqual(await chon(p), [R.a, R.b, R.chu, R.c]); await toi(p, R.b); assert.deepEqual(await chon(p), [R.a, R.b]);
  await p.mouse.up(); await ngu(100); assert.deepEqual(await chon(p), [R.a, R.b], 'nhả chuột không làm mất dòng cuối'); assert.equal(await p.evaluate(() => String(getSelection())), '', 'không bôi đen chữ'); assert.match(await p.locator('#thanhchon b').innerText(), /^2 tin$/);
  // Kéo thêm một lần nữa thì cộng vào, bắt đầu từ dòng đã chọn thì bỏ chọn
  await xuong(p, R.cuoi); await toi(p, R.mat); await p.mouse.up(); assert.deepEqual(await chon(p), [R.a, R.b, R.mat, R.cuoi]); await xuong(p, R.b); await toi(p, R.a); await p.mouse.up(); assert.deepEqual(await chon(p), [R.mat, R.cuoi]);
  // Đang chọn thì bấm một cái vào đâu trên dòng vẫn bật tắt như trước, và kéo bắt đầu ngay trên tin cũng được
  const [x, y] = await o(p, R.mat); await p.mouse.click(x, y); assert.deepEqual(await chon(p), [R.cuoi]); const h = await p.locator(`#cuon .t[data-r="${R.a}"] .hang`).boundingBox(); await p.mouse.move(h.x + 60, h.y + 20); await p.mouse.down(); await toi(p, R.b); await p.mouse.up(); assert.deepEqual(await chon(p), [R.a, R.b, R.cuoi]);
  await p.keyboard.press('Escape'); assert.deepEqual(await chon(p), []); assert.equal(await p.locator('#thanhchon').count(), 0); await het(p);
});
test('giữ yên một chỗ cũng chọn, bấm nhanh thì không, bắt đầu trên chữ thì vẫn bôi đen', { skip }, async () => {
  const p = await mo(AN); await xuong(p, R.chu); await ngu(550); assert.deepEqual(await chon(p), [R.chu]); await p.mouse.up(); await ngu(60); assert.deepEqual(await chon(p), [R.chu]); await p.keyboard.press('Escape');
  const [x, y] = await o(p, R.chu); await p.mouse.click(x, y); assert.deepEqual(await chon(p), []); await p.mouse.click(x, y, { button: 'right' }); await ngu(500); assert.deepEqual(await chon(p), []);
  const b = await p.locator(`#cuon .t[data-r="${R.chu}"] .bub`).boundingBox(); await p.mouse.move(b.x + 16, b.y + 16); await p.mouse.down(); await p.mouse.move(b.x + 120, b.y + 16, { steps: 5 }); await ngu(500); assert.notEqual(await p.evaluate(() => String(getSelection())), ''); assert.deepEqual(await chon(p), []); await p.mouse.up();
  // Bấm vào khoảng trống thì chữ đang bôi đen được bỏ như thường, chữ đang gõ trong ô soạn còn nguyên
  await p.locator('#draft').fill('đang gõ dở'); await p.mouse.move(b.x + 16, b.y + 16); await p.mouse.down(); await p.mouse.move(b.x + 120, b.y + 16, { steps: 5 }); await p.mouse.up(); await p.mouse.click(x, y); assert.equal(await p.evaluate(() => String(getSelection())), ''); await xuong(p, R.a); await toi(p, R.b); await p.mouse.up(); assert.equal(await p.locator('#draft').inputValue(), 'đang gõ dở'); await het(p);
});
test('kéo tới mép thì khung tự cuộn, tin cũ nạp thêm vẫn tính đúng từ chỗ bấm, quá 100 tin thì giữ phần gần chỗ bấm', { skip }, async () => {
  const p = await mo(DAI), dau = await p.evaluate(() => [...document.querySelectorAll('#cuon .t[data-r]')].at(-3).dataset.r), n0 = await p.locator('#cuon .t[data-r]').count(), k = await p.locator('#cuon').boundingBox(); await xuong(p, Number(dau)); await p.mouse.move(k.x + k.width * .7, k.y - 40, { steps: 8 });
  await doi(async () => (await chon(p)).length === 100, 15_000); await doi(() => p.locator('#toast', { hasText: 'tối đa 100 tin' }).isVisible()); await doi(async () => await p.locator('#cuon .t[data-r]').count() > n0, 15_000); await ngu(400); const c = await chon(p), L = await p.evaluate(() => [...document.querySelectorAll('#cuon .t[data-r]')].map(e => Number(e.dataset.r))), i = L.indexOf(Number(dau)); assert.deepEqual(c, L.slice(i - 99, i + 1).sort((a, b) => a - b));
  // Kéo ngược xuống thì bớt dần, về lại chỗ cũ còn đúng dòng đầu
  await p.mouse.move(k.x + k.width * .7, k.y + k.height + 60, { steps: 5 }); const cuoi = L.slice(i).sort((a, b) => a - b).join(); await doi(async () => (await chon(p)).join() === cuoi, 15_000); await p.mouse.up(); await ngu(60); assert.equal((await chon(p)).length, 3); await het(p);
});
test('Esc giữa chừng, đổi cuộc giữa chừng, thả chuột ngoài cửa sổ', { skip }, async () => {
  const p = await mo(AN); await xuong(p, R.a); await toi(p, R.b); await p.keyboard.press('Escape'); assert.deepEqual(await chon(p), []); await toi(p, R.c); assert.deepEqual(await chon(p), [], 'Esc rồi thì thôi theo con chuột'); await p.mouse.up(); await ngu(60); assert.deepEqual(await chon(p), []);
  await xuong(p, R.a); await toi(p, R.b); await p.evaluate(async id => (await import('/chung.js')).H.go(`tin-${id}`), ANH); await doi(() => p.evaluate(async id => { const { S } = await import('/chung.js'); return S.conv === id && !S.tai && !!document.querySelector('.ms>li.t'); }, ANH)); await p.mouse.move(600, 300, { steps: 4 }); await ngu(80); assert.deepEqual(await chon(p), []); await p.mouse.up(); await het(p);
  const q = await mo(AN); await xuong(q, R.a); await toi(q, R.b); await q.evaluate(() => dispatchEvent(new Event('blur'))); await toi(q, R.cuoi); assert.deepEqual(await chon(q), [R.a, R.b]); await q.mouse.up(); await het(q);
});
test('thư và màn hình cảm ứng không bị ảnh hưởng', { skip }, async () => {
  const p = await mo(THU), k = await p.locator('#cuon').boundingBox(); await p.mouse.move(k.x + k.width / 2, k.y + k.height - 20); await p.mouse.down(); await p.mouse.move(k.x + k.width / 2, k.y + 40, { steps: 5 }); await ngu(450); await p.mouse.up(); assert.deepEqual(await chon(p), []); await het(p);
  const q = await mo(AN, { dt: true }), [x, y] = await o(q, R.a), g = await q.context().newCDPSession(q); await g.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await ngu(480); await g.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y + 90 }] }); await g.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); assert.deepEqual(await chon(q), []); await het(q);
});

test('nút tải về: có khi trong các tin đang chọn có tệp, mỗi tệp một file riêng, tệp hỏng không chặn tệp khác', { skip }, async () => {
  const p = await mo(AN), nut = p.locator('#thanhchon [data-a=cntai]'); await xuong(p, R.chu); await ngu(450); await p.mouse.up(); assert.equal(await nut.count(), 0, 'chỉ có chữ thì không có nút'); await p.keyboard.press('Escape');
  await xuong(p, R.chao); await toi(p, R.cuoi); await p.mouse.up(); assert.equal(await nut.getAttribute('title'), 'Tải 4 tệp về máy'); await nut.click(); assert.deepEqual(await chon(p), [], 'bấm xong thì thôi chọn'); await doi(() => p.ve.length === 3, 9000); assert.deepEqual(p.ve.map(so1).sort(), [R.a, R.b, R.c]); for (const d of p.ve) assert.equal(fs.readFileSync(await d.path(), 'utf8'), `ruột ${{ [R.a]: 'Catalogue van.pdf', [R.b]: 'Catalogue công tắc.pdf', [R.c]: 'Bảng giá.xlsx' }[so1(d)]}`);
  await doi(() => p.locator('#toast', { hasText: 'Đang tải về 3 tệp. Chưa tải được Tệp cũ.pdf. ' }).isVisible()); assert.equal(await p.locator('.ntp .ptr').count(), 0, 'không còn vòng xoay nào'); await ngu(300); assert.equal(p.ve.length, 3); await het(p);
  // Một tệp thì tải thẳng
  const q = await mo(AN); await xuong(q, R.b); await toi(q, R.chu); await q.mouse.up(); const n1 = q.locator('#thanhchon [data-a=cntai]'); assert.equal(await n1.getAttribute('title'), 'Tải về máy'); await n1.click(); await doi(() => q.ve.length === 1); assert.equal(so1(q.ve[0]), R.b); await het(q);
});
/** Cầu nối giả của app máy tính: ghi lại đã hỏi gì, tệp nào bấm tải thì báo xong */
const CAU = huy => { const H = window.HOI = [], T = window.TAI = []; let f = null; window.HUY = huy; window.MotMoiPC = { tep: async () => ({}), moThuMuc: async k => { H.push(['mo', k]); return true; }, nghe: g => { f = g; }, luuO: async ds => { H.push(['luu', ds.map(d => d.k)]); return !window.HUY; }, mo: async () => '', taiMo: async () => true }; document.addEventListener('click', e => { const a = e.target.closest?.('a[download]'); if (!a) return; e.preventDefault(); const k = a.getAttribute('href').replace(/^\/f\/|\?dl$/g, ''); T.push(k); setTimeout(() => f({ k, st: 'tai', n: 1, tong: 2 }), 5); setTimeout(() => f({ k, st: window.RUNG === k ? 'hong' : 'xong' }), 30); }, true); };
test('trong app máy tính: hỏi thư mục một lần cho cả loạt, bấm Huỷ thì còn nguyên đang chọn, xong cả loạt mới báo một câu', { skip }, async () => {
  const p = await mo(AN, { js: CAU, arg: true }), nut = p.locator('#thanhchon [data-a=cntai]'); await p.evaluate(() => { window.CHU = []; new MutationObserver(() => { const t = document.querySelector('#toast span')?.textContent; if (t && window.CHU.at(-1) !== t) window.CHU.push(t); }).observe(document.querySelector('#toast'), { childList: true, subtree: true }); });
  await xuong(p, R.a); await toi(p, R.c); await p.mouse.up(); await nut.click(); await ngu(80); assert.equal((await chon(p)).length, 4, 'Huỷ thì vẫn đang chọn'); assert.deepEqual(await p.evaluate(() => window.TAI), []); await p.evaluate(() => { window.HUY = false; }); await nut.click(); await doi(() => p.locator('#toast', { hasText: 'Đã tải xong 3 tệp.' }).isVisible(), 8000);
  const L = [R.a, R.b, R.c].map(r => `${r}/0`); assert.deepEqual(await p.evaluate(() => window.HOI), [['luu', L], ['luu', L]]); assert.deepEqual((await p.evaluate(() => window.TAI)).sort(), L); assert.deepEqual(await p.evaluate(() => window.CHU), ['Đang tải về 3 tệp.', 'Đã tải xong 3 tệp.'], 'không báo lần lượt từng tệp'); await p.locator('#toast button', { hasText: 'Mở thư mục' }).click(); assert.equal((await p.evaluate(() => window.HOI)).at(-1)[0], 'mo'); assert.equal(await p.locator('#cuon .ntp [data-a=tepmuc]').count(), 3);
  // App báo hỏng một tệp thì nói rõ tệp nào
  await p.evaluate(k => { window.RUNG = k; }, L[1]); await xuong(p, R.a); await toi(p, R.b); await p.mouse.up(); await nut.click(); await doi(() => p.locator('#toast', { hasText: 'Đã tải xong 1 tệp. Chưa tải được Catalogue công tắc.pdf.' }).isVisible(), 8000); await het(p);
});
test('bộ ảnh: kéo qua là chọn cả bộ, tải về đúng thứ tự người gửi xếp', { skip }, async () => {
  const p = await mo(ANH); await xuong(p, R.anh[0]); await ngu(450); await p.mouse.up(); assert.deepEqual(await chon(p), [...R.anh].sort((a, b) => a - b)); assert.equal(await p.locator('#thanhchon [data-a=cntai]').getAttribute('title'), 'Tải 3 ảnh về máy'); const thu = await p.evaluate(() => [...document.querySelectorAll('#cuon .pics [data-v]')].map(e => Number(e.dataset.v)));
  const cham = async r => { const b = await p.locator(`#cuon .pics [data-v="${r}"]`).boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2; await p.mouse.move(x, y); await p.mouse.down(); await ngu(500); await p.mouse.move(x + 7, y + 6); await p.mouse.up(); await ngu(80); }; // bấm chậm, run tay trên một tấm: chỉ bật tắt đúng tấm đó
  await cham(R.anh[1]); assert.deepEqual(await chon(p), R.anh.filter(r => r !== R.anh[1]).sort((a, b) => a - b)); await cham(R.anh[1]); assert.equal((await chon(p)).length, 3);
  await p.locator('#thanhchon [data-a=cntai]').click(); await doi(() => p.ve.length === 3, 9000); assert.deepEqual(p.ve.map(so1), thu); await het(p);
});
test('điện thoại: thanh đang chọn đủ chỗ cho mọi nút, kể cả máy hẹp', { skip }, async () => {
  for (const w of [390, 360, 320]) {
    const p = await mo(AN, { dt: true, k: [w, 740] }); await p.evaluate(async L => { (await import('/nhanh.js')).chonTin(L, true); }, [R.a, R.b, R.c, R.chu, R.chao]); const b = p.locator('#thanhchon'), L = await b.locator('button').evaluateAll(x => x.map(e => { const r = e.getBoundingClientRect(); return [r.left, r.right, r.width]; })); assert.ok(L.length >= 6); for (const [t, f, rong] of L) assert.ok(t >= 0 && f <= w && rong >= 36, `${w}: ${JSON.stringify(L)}`); assert.equal(await b.evaluate(e => e.scrollWidth > e.clientWidth), false, `${w} không tràn`); await p.locator('#thanhchon [data-a=cntai]').click(); await doi(() => p.ve.length === 3, 9000); await het(p);
  }
});
