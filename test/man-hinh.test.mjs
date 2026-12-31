// Mở app bằng trình duyệt thật (Chromium) trên dữ liệu giả, so những gì hiện ra với số của máy chủ. Máy không có playwright thì bỏ qua cả tệp.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { isDeepStrictEqual } from 'node:util';
import { dung } from '../server.mjs';
import { MayTg } from './gia-tg.mjs';

let A, U, ck, data, K; const br = await (async () => { try { return await createRequire(import.meta.url)('playwright').chromium.launch(); } catch { return null; } })(), skip = br ? false : 'máy này không có playwright hoặc chưa tải Chromium cho nó';
const ngu = ms => new Promise(r => setTimeout(r, ms)), doi = async (f, ms = 15_000) => { const t = Date.now(); for (;;) { const r = await f(); if (r) return r; if (Date.now() - t > ms) throw new Error(`đợi quá lâu: ${f}`); await ngu(30); } };
const goi = async (k, b) => { const r = await fetch(`${U}/api/${k}`, { method: b === undefined ? 'GET' : 'POST', headers: { cookie: ck || '', ...(b === undefined ? {} : { 'content-type': 'application/json', 'x-mm': '1' }) }, body: b === undefined ? undefined : JSON.stringify(b) }); return { st: r.status, j: await r.json().catch(() => null), r }; };
let so = 0; const tin = (conv, ten) => { const [acc, type, zid] = conv.split(':'); K.setConv({ acc, zid, type: Number(type), name: ten }); K.add({ id: `${acc}:gia${++so}`, conv, ts: Date.now() - 6e4 + so, uid: zid, who: ten, self: 0, kind: 'text', text: `Tin ${so}`, x: {} }, true); };
const nick = (id, kind, who) => K.q('INSERT INTO acc(id,kind,name,src,who) VALUES(?1,?2,?3,?4,?3) ON CONFLICT(id) DO UPDATE SET src=?4,who=?3').run(id, kind, who, 'gia');
const trang = async (w, h = 780, cham = w < 900, them = {}) => { const c = await br.newContext({ viewport: { width: w, height: h }, hasTouch: cham, isMobile: cham, serviceWorkers: 'block', ...them }), [n, v] = ck.split('='); await c.addCookies([{ name: n, value: v, url: U }]); const p = await c.newPage(); p.loi = []; p.on('pageerror', e => p.loi.push(e.message)); return p; };
const mo = async (...a) => { const p = await trang(...a); await p.goto(`${U}/#hopthu`); await p.waitForSelector('#rows .it'); await p.evaluate(() => document.fonts.ready); return p; };
/** Gọi một việc của app như khi bấm nút */
const lenh = (p, a, v) => p.evaluate(async ([a, v]) => (await import('/chung.js')).H.lenh(a, v), [a, v]);
before(async () => {
  if (!br) return; data = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-man-')); A = await dung({ data, bot: '', port: 0, tele: null, batTele: false, claude: { co: false }, log: () => {}, nen: false }); K = A.kho; U = `http://127.0.0.1:${A.port}`; ck = (await goi('vao', { mk: 'mat-khau-thu' })).r.headers.get('set-cookie').split(';')[0];
  nick('z2', 'zalo', 'Zalo thử'); nick('f1', 'mess', 'Mess thử');
});
after(async () => { await br?.close(); await A?.tat(); if (data) fs.rmSync(data, { recursive: true, force: true }); });

const AN = 'z2:0:40001', BINH = 'z2:0:40002', TAT = 'z2:0:40003', HAN = 'f1:0:900', nap = () => { tin(AN, 'An'); tin(BINH, 'Bình'); tin(TAT, 'Cường'); K.q('UPDATE conv SET tat=-1 WHERE id=?').run(TAT); tin(HAN, 'Hân'); };
/** Các con số đang hiện: hàng mục, số đỏ ở Hộp thư, tiêu đề, từng tài khoản, và số dòng còn dấu chưa đọc */
const hien = p => p.evaluate(() => { const s = e => Number(/\d+/.exec(e?.textContent || '0')?.[0] || 0), L = [...document.querySelectorAll(innerWidth < 900 ? '#srcs [data-v]' : '.ntk [data-v]')].filter(b => b.dataset.v); return { chuadoc: s(document.querySelector('#tabs [data-v=chuadoc]')), bao: s(document.querySelector('#nav-hopthu b')), tieu: s({ textContent: /^\(\d+\)/.exec(document.title)?.[0] }), tk: Object.fromEntries(L.map(b => [b.dataset.v, s(b.querySelector('b'))]).filter(x => x[1])), dong: document.querySelectorAll('#rows .it.new').length }; });
/** Đợi tới khi mọi con số trên trang bằng số máy chủ đếm cho đúng danh sách này */
const khop = async (p, ds, ten) => { const can = async () => { const { dem } = (await goi(`convs?${ds}`)).j, { dem: d } = (await goi('state')).j; return { chuadoc: dem.chuadoc, bao: d.bao, tieu: d.bao, tk: { ...d.tk }, dong: dem.chuadoc }; }; let a, c; await doi(async () => { a = await hien(p); c = await can(); return isDeepStrictEqual(a, c); }, 4000).catch(() => assert.deepEqual(a, c, ten)); return c.chuadoc; };

test('số Chưa đọc theo kịp máy chủ ngay sau khi đọc, trên máy tính và điện thoại', { skip }, async () => {
  for (const w of [1280, 390]) {
    await goi('dochet', {}); nap(); const p = await mo(w), ve = async () => { if (w < 900) { await p.locator('.dh .back').click(); await p.waitForSelector('#inbox:not(.open)'); } }, doc = async (ten, id, ds, viec) => { await p.locator('#rows .it', { hasText: ten }).first().click(); await doi(() => K.conv(id).unread === 0); await khop(p, ds, `${w} ${viec}`); await ve(); };
    assert.equal(await khop(p, '', `${w} lúc mở`), 4); await doc('Cường', TAT, '', 'đọc cuộc tắt báo'); await doc('Bình', BINH, '', 'đọc một cuộc'); await lenh(p, 'src', 'z2'); await khop(p, 'acc=z2', `${w} chọn tài khoản`); await p.evaluate(async id => (await import('/chung.js')).H.go(`tin-${id}`), HAN); await doi(() => K.conv(HAN).unread === 0); await khop(p, 'acc=z2', `${w} đọc cuộc của tài khoản khác`); await ve();
    await doc('An', AN, 'acc=z2', 'đọc cuộc cuối cùng'); await lenh(p, 'src', ''); await khop(p, '', `${w} hết chưa đọc`); nap(); await doi(async () => (await hien(p)).dong >= 2); await khop(p, '', `${w} tin mới tới`);
    await lenh(p, 'dochet', ''); assert.equal(await khop(p, '', `${w} đánh dấu tất cả đã đọc`), 0); await lenh(p, 'chuadoc', BINH); assert.equal(await khop(p, '', `${w} đánh dấu chưa đọc`), 1); assert.deepEqual(p.loi, []); await p.context().close();
  }
});
test('danh sách tính trước lúc đọc mà về sau thì không đè số cũ lên', { skip }, async () => {
  for (const muon of ['tab=all', 'tab=danhba']) { // câu trả lời nào của lượt tải lại về muộn hơn câu trả lời đã đọc
    await goi('dochet', {}); nap(); await ngu(400); const p = await mo(1280); await ngu(700); /* đợt báo tin mới đã qua, khỏi lẫn */ let cham = false, dang = false, tha; const cho = new Promise(r => { tha = r; });
    await p.route('**/api/conv', async r => { dang = true; await cho; await r.continue(); }); await p.route('**/api/convs?*', async r => { const x = await r.fetch(); if (cham && r.request().url().includes(muon)) { cham = false; tha(); await doi(() => K.conv(BINH).unread === 0); await ngu(300); } await r.fulfill({ response: x }); });
    await p.locator('#rows .it', { hasText: 'Bình' }).first().click(); await doi(() => dang); cham = true; await p.evaluate(async () => { (await import('/app.js')).rows(true); }); await doi(() => K.conv(BINH).unread === 0); await ngu(600); await khop(p, '', `về muộn: ${muon}`); assert.deepEqual(p.loi, []); await p.context().close();
  }
});
test('đọc một cuộc Telegram thì số trên từng thư mục cũng xuống ngay', { skip }, async () => {
  nick('t1', 'tele', 'Tôi'); K.set('t1.tm', [{ id: 0 }, { id: 2, ten: 'Riêng', co: ['contacts', 'nonContacts'], ghim: [], gom: [], bo: [] }, { id: 3, ten: 'Chưa xem', co: ['nonContacts', 'groups', 'excludeRead'], ghim: [], gom: [], bo: [] }, { id: 4, ten: 'Công trình ngoài tỉnh', co: ['groups'], ghim: [], gom: [], bo: [] }]); const TG = 't1:0:801', TG2 = 't1:0:802', NHOM = 't1:1:-100901', so = p => p.$$eval('#tabs .tmb button', L => L.map(b => Number(b.querySelector('b')?.textContent || 0)));
  for (const w of [1280, 390]) {
    await goi('dochet', {}); tin(TG, 'Dũng'); tin(TG2, 'Giang'); tin(NHOM, 'Nhóm giàn giáo'); await ngu(400); const p = await mo(w), ve = async () => { if (w < 900) { await p.locator('.dh .back').click(); await p.waitForSelector('#inbox:not(.open)'); } }; await ngu(400); await lenh(p, 'src', 't1'); await p.waitForSelector('#tabs .tmb'); await doi(async () => isDeepStrictEqual((await so(p)).slice(0, 4), [3, 2, 3, 1])); const keo = () => p.$eval('#tabs .tmb', e => e.scrollLeft); await p.$eval('#tabs .tmb', e => { e.scrollLeft = 40; });
    await p.locator('#rows .it', { hasText: 'Dũng' }).first().click(); await doi(() => K.conv(TG).unread === 0); await ngu(200); assert.deepEqual((await so(p)).slice(0, 4), [2, 1, 2, 1], `${w} đọc ở mục Tất cả`); await ve(); assert.equal(await keo(), 40, `${w}: thanh thư mục đang kéo tới đâu thì đọc xong quay ra vẫn ở đó`);
    await lenh(p, 'tab', 'tm:3'); await p.locator('#rows .it', { hasText: 'Nhóm giàn giáo' }).first().click(); await doi(() => K.conv(NHOM).unread === 0); await ngu(200); assert.deepEqual((await so(p)).slice(0, 4), [1, 1, 1, 0], `${w} đọc trong thư mục Chưa xem`); assert.deepEqual(p.loi, []); await p.context().close();
  } await goi('dochet', {}); K.q("DELETE FROM acc WHERE id='t1'").run(); K.set('t1.tm', []);
});
test('đọc hết Tất cả thì mọi số về 0 dù mục Khác còn tin mới; chấm đỏ hoặc số nhỏ chỉ chỗ, mở mục Khác là thấy', { skip }, async () => {
  const KHAC = 'z2:0:40005', KTAT = 'z2:0:40006'; for (const w of [1700, 390]) {
    await goi('dochet', {}); K.q('UPDATE conv SET khac=0'); tin(AN, 'An'); for (const [c, t] of [[KHAC, 'Tin quảng cáo'], [KTAT, 'Nhóm gấp']]) { tin(c, t); K.q('UPDATE conv SET khac=1,tat=? WHERE id=?').run(c === KTAT ? -1 : 0, c); }
    const p = await mo(w), dau = () => p.evaluate(() => { const L = e => !!e && !!e.offsetWidth; return { cham: getComputedStyle(document.querySelector('#tabs [data-a=loc]'), '::after').content !== 'none', nut: L(document.querySelector('#tabs [data-v=khac] .cd')) && document.querySelector('#tabs [data-v=khac] .cd').textContent }; });
    await p.locator('#rows .it', { hasText: 'An' }).first().click(); await doi(() => K.conv(AN).unread === 0); assert.equal(await khop(p, '', `${w} đọc hết`), 0); assert.deepEqual(await hien(p), { chuadoc: 0, bao: 0, tieu: 0, tk: {}, dong: 0 }); if (w < 900) { await p.locator('.dh .back').click(); await p.waitForSelector('#inbox:not(.open)'); }
    const d = await dau(); assert.ok(d.cham !== (d.nut === '1'), `${w}: đúng một dấu, ${JSON.stringify(d)}`); await p.click('#tabs [data-a=loc]'); await p.locator('#menu button', { hasText: 'Mục Khác (2), 1 chưa đọc' }).click(); await doi(async () => (await hien(p)).dong === 2);
    await p.locator('#rows .it', { hasText: 'Tin quảng cáo' }).first().click(); await doi(() => K.conv(KHAC).unread === 0); if (w < 900) await p.locator('.dh .back').click(); await lenh(p, 'tab', 'all'); await doi(async () => { const x = await dau(); return !x.cham && !x.nut; }); assert.deepEqual(p.loi, []); await p.context().close();
  } K.q('UPDATE conv SET khac=0 WHERE khac=1');
});
/** Chỗ nào trên hàng mục và dải tài khoản đang bị cắt chữ, và cỡ chữ nhỏ nhất */
const khuat = p => p.evaluate(async () => { await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); const T = document.querySelector('#tabs .tbs'), R = T.getBoundingClientRect(), L = [], hien = e => e.offsetWidth > 0; let nho = 99; for (const b of T.querySelectorAll('button')) { if (!hien(b)) continue; nho = Math.min(nho, parseFloat(getComputedStyle(b).fontSize)); const g = document.createRange(); g.selectNodeContents(b); for (const c of g.getClientRects()) if (c.width && (c.right > R.right + .6 || c.left < R.left - .6)) L.push(b.textContent); } for (const s of document.querySelectorAll('#srcs button>span:nth-child(2),#nav .ntk button>span:nth-child(2)')) if (hien(s)) { nho = Math.min(nho, parseFloat(getComputedStyle(s).fontSize)); if (s.scrollWidth > s.clientWidth || s.scrollHeight > s.clientHeight + 2) L.push(s.textContent); } return { khuat: [...new Set(L)], nho: nho >= 12.5 }; });
const VUA = { khuat: [], nho: true }, SO = [[0, 0, 0, 0], [5, 3, 2, 1], [128, 23, 14, 3], [412, 137, 14, 0], [1284, 137, 140, 30], [9999, 9999, 9999, 9999]].map(([chuadoc, cho, khac, khacMoi]) => ({ chuadoc, cho, khac, khacMoi }));
test('hàng mục và tên tài khoản không bị cắt chữ ở mọi bề rộng, số tới 9999, 1 tới 9 tài khoản', { skip }, async () => {
  const them = [['m1', 'mail', 'a@gmail.com'], ['m2', 'mail', 'b@congty.example'], ['t1', 'tele', 'Tôi'], ['wx1', 'wx', 'Tôi'], ['z3', 'zalo', 'Cửa Hàng'], ['z4', 'zalo', 'Nick Phụ'], ['z5', 'zalo', 'Kho']]; tin(AN, 'An'); for (const a of them) nick(...a);
  for (const [cham, W] of [[true, [340, 360, 375, 390, 412, 430, 600, 899]], [false, [900, 1240, 1280, 1366, 1440, 1599, 1600, 1799, 1800, 1920]]]) {
    const p = await mo(W[0], 780, cham); await doi(() => p.evaluate(async () => (await import('/chung.js')).ST.accs.length >= 9)); await ngu(500);
    for (const w of W) { await p.setViewportSize({ width: w, height: 780 }); const cao = new Set(); for (const d of SO) for (const tab of ['all', 'khac']) { await p.evaluate(async ([d, tab]) => { const { S } = await import('/chung.js'); S.dem = d; S.tab = tab; (await import('/app.js')).veRows(); }, [d, tab]); assert.deepEqual(await khuat(p), VUA, `rộng ${w}, số ${d.chuadoc}/${d.cho}, mục ${tab}`); cao.add(await p.$eval('#list .top', e => e.offsetHeight)); } assert.equal(cao.size, 1, `rộng ${w}: thu gọn mà đầu danh sách cao lên, ${[...cao]}`); }
    // đang mở sẵn mà khung hẹp lại hay rộng ra thì tự đo lại, không chờ vẽ lại danh sách
    await p.evaluate(async d => { const { S } = await import('/chung.js'); S.dem = d; S.tab = 'all'; (await import('/app.js')).veRows(); }, SO[4]); for (const w of [W.at(-1), W[1], W.at(-2), W[0]]) { await p.setViewportSize({ width: w, height: 780 }); assert.deepEqual(await khuat(p), VUA, `đổi khung sang ${w}`); }
    for (let n = 1; n <= 9; n++) for (const chon of ['', 'f1']) { await p.evaluate(async ([n, chon]) => { const { S, ST } = await import('/chung.js'), A = await import('/app.js'), goc = ST.accs; S.acc = chon; ST.accs = goc.slice().sort((a, b) => (b.id === 'f1') - (a.id === 'f1')).slice(0, n); ST.dem.tk = Object.fromEntries(goc.map((a, i) => [a.id, [3, 28, 120][i % 3]])); A.veRows(); A.nav(); ST.accs = goc; }, [n, chon]); for (const w of [W[1], W.at(-1)]) { await p.setViewportSize({ width: w, height: 780 }); assert.deepEqual(await khuat(p), VUA, `rộng ${w}, ${n} tài khoản, chọn ${chon}`); } }
    assert.deepEqual(p.loi, []); await p.context().close();
  }
  K.q("DELETE FROM acc WHERE id IN ('m1','m2','t1','wx1','z3','z4','z5')").run();
});
test('vừa mở app, phông chữ về sau: hàng mục tự đo lại, không khuất số', { skip }, async () => {
  tin(AN, 'An'); for (const [w, het] of [[430, 340], [1500, 1240]]) {
    const p = await trang(w), lop = () => p.evaluate(() => document.querySelector('#tabs').className); let tha; const cho = new Promise(r => { tha = r; }); await p.route('**/font/**', async r => { await cho; await r.continue(); }); await p.route('**/api/convs?*', async r => { const x = await r.fetch(), j = await x.json(); if (j.dem) Object.assign(j.dem, SO[4]); await r.fulfill({ response: x, json: j }); });
    await p.goto(`${U}/#hopthu`); await p.waitForSelector('#rows .it'); assert.deepEqual((await khuat(p)).khuat, [], `${w} trước khi có phông`);
    const V = [], nhay = w > 899 ? 4 : 1; let cuoi = w; for (let k = w, cu = await lop(); k >= het; k -= nhay) { await p.setViewportSize({ width: k, height: 780 }); if ((await khuat(p)).khuat.length) break; const x = await lop(); if (x !== cu) V.push(k + nhay); cu = x; cuoi = k; } V.push(cuoi); // những bề rộng vừa khít với phông tạm
    await ngu(500); await p.setViewportSize({ width: V[0], height: 780 }); await khuat(p); tha(); await doi(() => p.evaluate(() => document.fonts.status === 'loaded' && [...document.fonts].some(f => f.status === 'loaded'))); await ngu(200); assert.deepEqual((await khuat(p)).khuat, [], `phông về lúc rộng ${V[0]}`);
    for (const k of V) { await p.setViewportSize({ width: k, height: 780 }); assert.deepEqual((await khuat(p)).khuat, [], `có phông, rộng ${k}`); } assert.deepEqual(p.loi, []); await p.context().close();
  }
});
test('chưa nối Telegram vẫn vào app được, máy chủ nhớ lựa chọn, nối sau trong Cài đặt', { skip }, async () => {
  const M = new MayTg({ mk2: 'hai lớp' }), D = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-sau-')), B = await dung({ data: D, bot: '', port: 0, claude: { co: false }, log: () => {}, nen: false, hoan: 0, nhip: 60, nhipLuu: 3e6, luu: { nhipNk: 0, nghiGoi: 0 }, tg: { tao: M.tao, nghi: 0, env: { TG_API_ID: '1', TG_API_HASH: 'x'.repeat(32), TG_GROUP_ID: '-1001' } } }), giu = [U, ck];
  try {
    U = `http://127.0.0.1:${B.port}`; ck = ''; ck = (await goi('vao', { mk: 'mat-khau-thu' })).r.headers.get('set-cookie').split(';')[0]; const st = async () => (await goi('state')).j; assert.equal((await st()).teleSau, false); assert.equal((await fetch(`${U}/api/set`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-mm': '1' }, body: '{"teleSau":true}' })).status, 401); assert.equal((await goi('set', { teleSau: 'x' })).j.teleSau, false);
    const loiVao = p => p.locator('#gate [data-a=teletam]'), o = async (p, buoc) => { await p.locator(buoc).first().waitFor(); assert.ok(await loiVao(p).isVisible(), `có lối vào ở bước ${buoc}`); assert.match(await p.locator('#gate').innerText(), /chỉ nằm trên máy chủ này/); };
    // đi hết các bước đăng nhập, bước nào cũng có lối vào app
    const p = await trang(390); await p.goto(`${U}/`); await o(p, '#gate [data-f=televao]'); await p.click('#gate [data-a=telekieu][data-v=qr]'); await p.fill('#gate [name=id]', '1234567'); await p.fill('#gate [name=hash]', 'a'.repeat(32)); await p.click('#gate [data-f=televao] .b.p'); await o(p, '#gate svg'); await p.click('#gate [data-a=telehuy]'); await p.click('#gate [data-a=telekieu][data-v=sdt]'); await p.fill('#gate [name=sdt]', '+15550100200'); await p.click('#gate [data-f=televao] .b.p');
    await o(p, '#gate [name=v][inputmode=numeric]'); await p.fill('#gate [name=v]', '12345'); await p.click('#gate [data-f=telema] .b.p'); await o(p, '#gate [name=v][type=password]'); await p.fill('#gate [name=v]', 'hai lớp'); await p.click('#gate [data-f=telema] .b.p'); await o(p, '#gate [data-f=teletao]');
    await loiVao(p).click(); await p.waitForSelector('#app:not([hidden])'); assert.equal((await st()).teleSau, true); assert.ok(B.kho.get('tele.sau') > 0); assert.equal((await st()).luu.st, 'chua'); assert.deepEqual(p.loi, []); await p.context().close();
    // máy khác mở app: vào thẳng, không nhắc lại, trang nào cũng mở được dù chưa có kho
    for (const w of [390, 1280]) {
      const q = await trang(w); await q.goto(`${U}/#hopthu`); await q.waitForSelector('#app:not([hidden]) #rows'); assert.ok(await q.locator('#gate').isHidden()); for (const [t, cho] of [['homnay', 'h1'], ['viec', 'h1'], ['kho', 'h1'], ['danhba', 'h1,input'], ['troly', 'h1,p'], ['hopthu', '#rows']]) { await q.evaluate(t => { location.hash = t; }, t); await q.locator(cho.split(',').map(x => `#app ${x}`).join(',')).first().waitFor(); assert.equal(await q.locator('#app [data-a=telemo]').count(), 0, t); }
      await q.evaluate(() => { location.hash = 'caidat-kho'; }); const n = q.locator('#app [data-a=telemo]'); await n.waitFor(); const muc = q.locator('#cdv section', { has: q.locator('[data-a=telemo]') }); assert.match(await muc.innerText(), /Chưa có kho[^]*chỉ nằm trên máy chủ này/); await n.click(); await q.locator('#dlg [data-f=teletao]').waitFor(); assert.equal(await q.locator('#dlg [data-a=teletam]').count(), 0);
      if (w > 900) { await q.click('#dlg [data-f=teletao] .b.p'); await doi(async () => (await st()).luu.st === 'ok'); await doi(() => q.evaluate(() => !document.querySelector('#dlg').open)); await n.waitFor({ state: 'detached' }); } assert.deepEqual(q.loi, []); await q.context().close();
    }
  } finally { [U, ck] = giu; await B.tat(); fs.rmSync(D, { recursive: true, force: true }); }
});
test('máy chủ khởi động lại mà đồng hồ bị lùi: nối lại rồi đọc thì số vẫn xuống ngay', { skip }, async () => {
  await goi('dochet', {}); K.q('UPDATE conv SET khac=0').run(); tin(AN, 'An'); tin(BINH, 'Bình'); const p = await mo(1280); await doi(async () => (await hien(p)).tieu === 2);
  const { port } = A; await A.tat(); await p.locator('#matnoi', { hasText: 'Mất kết nối' }).waitFor(); A = await dung({ data, bot: '', port, tele: null, batTele: false, claude: { co: false }, log: () => {}, nen: false }); K = A.kho; const dem = K.dem; K.dem = (...a) => { const d = dem.apply(K, a); return { ...d, t: d.t - 3e4 }; };
  await p.waitForResponse(r => r.url().endsWith('/api/state') && r.ok()); await ngu(500); await p.locator('#rows .it', { hasText: 'Bình' }).first().click(); await doi(() => K.conv(BINH).unread === 0); assert.equal(await khop(p, '', 'sau khi khởi động lại'), K.conv(AN).unread ? 1 : 0); assert.deepEqual(p.loi, []); await p.context().close();
});
