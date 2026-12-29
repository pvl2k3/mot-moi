// Lùi trang và chỗ đang đứng: nút lùi đóng lớp trên cùng trước, nút < về đúng trang vừa đi ra, danh sách không nhảy khi mở cuộc hay khi có tin mới, tìm lại không mất chữ. Chạy app bằng trình duyệt thật trên dữ liệu giả, máy không có playwright thì bỏ qua.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { dung } from '../server.mjs';

let A, U, ck, data, K; const br = await (async () => { try { return await createRequire(import.meta.url)('playwright').chromium.launch(); } catch { return null; } })(), skip = br ? false : 'máy này không có playwright hoặc chưa tải Chromium cho nó';
const ngu = ms => new Promise(r => setTimeout(r, ms)), doi = async (f, ms = 5000) => { const t = Date.now(); for (;;) { const r = await f(); if (r) return r; if (Date.now() - t > ms) throw new Error(`đợi quá lâu: ${f}`); await ngu(20); } };
const AN = 'z2:0:900', NHUNG = 'z2:0:903', MINH = 'z2:0:902', THU = 'm1:2:8', khach = i => `z2:0:${5000 + i}`, tenK = i => `Khách ${String(i).padStart(3, '0')}`; let rAnh = 0;
let so = 0; const tin = (conv, ten, chu = `Tin ${++so}`, truoc = 6e4, them = {}) => { const [acc, type, zid] = conv.split(':'); K.setConv({ acc, zid, type: Number(type), name: ten }); return K.add({ id: `${acc}:gia${++so}`, conv, ts: Date.now() - truoc + so, uid: zid, who: ten, self: 0, kind: type === '2' ? 'mail' : 'text', text: chu, x: {}, ...them }, true); };
const tep = (r, ten, b, mime = '') => { const p = A.tep.duong(r, Date.now(), ten); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, b); A.tep.ghi(r, 0, { path: p, name: ten, mime, size: b.length, st: 'ok' }); };
before(async () => {
  if (!br) return; data = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-lui-')); A = await dung({ data, bot: '', port: 0, tele: null, batTele: false, claude: { co: false }, log: () => {}, nen: false, hoan: 0 }); K = A.kho; U = `http://127.0.0.1:${A.port}`;
  const r = await fetch(`${U}/api/vao`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-mm': '1' }, body: JSON.stringify({ mk: 'mat-khau-thu' }) }); ck = r.headers.get('set-cookie').split(';')[0];
  for (const [id, kind, ten] of [['z2', 'zalo', 'Zalo thử'], ['m1', 'mail', 'Mail thử']]) K.q('INSERT INTO acc(id,kind,name,src,who) VALUES(?1,?2,?3,?4,?3) ON CONFLICT(id) DO UPDATE SET src=?4,who=?3').run(id, kind, ten, 'gia');
  const gia = () => ({ tt: { st: 'ok' }, muc: { mb: 100, cam: [] }, xinAnh() {}, den: () => null, dungLai() {}, gui: async () => ({}) }); A.nick.z2 = gia(); A.hop.m1 = { ...gia(), cfg: {} }; K.set('gui', true);
  for (let i = 0; i < 150; i++) tin(khach(i), tenK(i), 'chào', 9e6 + i * 6e4);
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  for (let i = 0; i < 90; i++) tin(MINH, 'Minh Điện Lạnh', i % 9 ? `Báo giá đợt ${i}` : `Dàn nóng tầng ${i}`, 8e6 - i * 1000);
  for (let i = 0; i < 160; i++) tep(tin(NHUNG, 'Hồng Nhung', '', 7e6 - i * 1000, { kind: 'file', x: { name: i % 8 ? `cap-${i}.xlsx` : `son-${i}.xlsx` } }), i % 8 ? `cap-${i}.xlsx` : `son-${i}.xlsx`, Buffer.from('x'));
  tep(rAnh = tin(AN, 'An Vật Tư', '', 3e5, { kind: 'photo', x: { w: 60, h: 60 } }), 'a.png', png, 'image/png'); tin(AN, 'An Vật Tư', 'Em gửi đề nghị thanh toán', 2e5); tin(THU, 'Báo giá cáp', 'Kính gửi', 6e5);
  for (let i = 0; i < 40; i++) K.q("INSERT INTO viec(id,title,st,due,convname,conv,nhom,created,updated) VALUES(?,?,'mo',?,?,?,'',?,?)").run(`v${i}`, `Việc thử số ${i}`, '2020-01-01', tenK(i), khach(i), Date.now() - i, Date.now());
});
after(async () => { await br?.close(); await A?.tat(); if (data) fs.rmSync(data, { recursive: true, force: true }); });

const mo = async (dt = false, h = 'hopthu', w = dt ? 390 : 1366) => {
  K.q('DELETE FROM nhapd').run(); const c = await br.newContext({ viewport: { width: w, height: dt ? 844 : 768 }, hasTouch: dt, isMobile: dt, serviceWorkers: 'block' }), [n, v] = ck.split('='); await c.addCookies([{ name: n, value: v, url: U }]); const p = await c.newPage(); Object.assign(p, { loi: [], tre: 0 }); p.setDefaultTimeout(5000); p.on('pageerror', e => p.loi.push(e.message));
  await p.route('**/api/**', async r => { if (r.request().url().includes('/api/nghe')) return r.continue(); if (p.tre) await ngu(p.tre); await r.continue().catch(() => {}); });
  await p.goto(`${U}/#${encodeURIComponent(h)}`); if (h === 'hopthu') await p.waitForSelector('#rows .it'); else await p.waitForSelector('#app:not([hidden])'); return p;
};
const het = async p => { assert.deepEqual(p.loi, []); await p.context().close(); };
const o = p => p.evaluate(async () => { const { D, S } = await import('/chung.js'); return { trang: decodeURIComponent(location.hash.slice(1)), conv: S.conv, bang: D.open ? D.className || 'bang' : '', cot: !!document.querySelector('#inbox.cotmo'), thu: !!document.querySelector('#soanthu:not([hidden])'), menu: !!document.querySelector('#menu')?.matches(':popover-open'), dai: history.length }; });
const o1 = async (p, mong, ten = '') => { let c; await doi(async () => { c = await o(p); return Object.entries(mong).every(([k, v]) => c[k] === v); }, 3000).catch(() => assert.fail(`${ten} mong ${JSON.stringify(mong)}, thấy ${JSON.stringify(c)}`)); await ngu(160); c = await o(p); for (const k in mong) assert.equal(c[k], mong[k], `${ten} rồi vẫn phải thế: ${k}`); };
const cuoc = async (p, id) => { await o1(p, { conv: id }); await doi(() => p.evaluate(async () => { const { S } = await import('/chung.js'); return S.tin.length > 0 && !S.tai; })); }, lenh = (p, a, v = '') => p.evaluate(async ([a, v]) => { (await import('/chung.js')).H.lenh(a, v); }, [a, v]);
const dong = (p, ten) => p.locator('#rows .it', { hasText: ten }).first(), LUI = p => p.locator('.dh .back').click(), NAV = (p, k) => p.click(`#nav-${k}`), AN1 = { trang: `tin-${AN}`, conv: AN };
/** Chỗ của một phần tử trên màn hình */
const y = (p, s, ten) => p.evaluate(([s, ten]) => { const e = [...document.querySelectorAll(s)].find(e => e.innerText.includes(ten)); return e ? Math.round(e.getBoundingClientRect().top) : null; }, [s, ten]), cuon = (p, s, y) => p.evaluate(([s, y]) => { document.querySelector(s).scrollTop = y; }, [s, y]), top = (p, s) => p.evaluate(s => Math.round(document.querySelector(s)?.scrollTop ?? -1), s);

test('mở ba cuộc rồi bấm < mỗi lần: nút lùi của máy không đi ngược lại từng cuộc cũ', { skip }, async () => {
  const p = await mo(true, 'homnay'); await p.waitForSelector('.hn'); await NAV(p, 'hopthu'); await p.waitForSelector('#rows .it'); const dai = (await o(p)).dai;
  for (const [id, ten] of [[AN, 'An Vật Tư'], [NHUNG, 'Hồng Nhung'], [MINH, 'Minh Điện Lạnh']]) { await dong(p, ten).tap(); await cuoc(p, id); await LUI(p); await o1(p, { trang: 'hopthu', conv: null }); }
  assert.ok((await o(p)).dai <= dai + 1); await p.goBack(); await o1(p, { trang: 'homnay' }); await het(p);
});
test('nút < về đúng trang vừa đi ra, kể cả sau khi nhảy tới mấy tin trong cùng cuộc; vào thẳng từ thông báo thì về Hộp thư', { skip }, async () => {
  const p = await mo(true, `tin-${AN}`); await cuoc(p, AN); await LUI(p); await o1(p, { trang: 'hopthu', conv: null }, 'vào thẳng'); assert.equal((await o(p)).dai, 2, 'thay trang chứ không thêm (trang trống lúc đầu là một)');
  await lenh(p, 'go', 'danhba'); await o1(p, { trang: 'danhba' }); await p.evaluate(async id => { (await import('/chung.js')).denBao(`tin-${id}`); }, AN); await cuoc(p, AN); const r = K.q('SELECT r FROM msg WHERE conv=? ORDER BY r LIMIT 1').get(AN).r; for (const x of [r, r + 1]) await p.evaluate(async ([c, r]) => (await import('/chung.js')).moTin(c, r), [AN, x]); await ngu(200); await LUI(p); await o1(p, { trang: 'danhba', conv: null });
  // từ cuộc này mở thẳng cuộc khác bằng thông báo: không quay lại cuộc trước, về Hộp thư
  await p.evaluate(async id => { (await import('/chung.js')).H.go(`tin-${id}`); }, AN); await cuoc(p, AN); await p.evaluate(async id => { (await import('/chung.js')).denBao(`tin-${id}`); }, NHUNG); await cuoc(p, NHUNG); await LUI(p); await o1(p, { trang: 'hopthu', conv: null }); await p.goBack(); await o1(p, AN1); await p.goBack(); await o1(p, { trang: 'danhba' }); await het(p);
});
const LOP = { ảnh: [p => lenh(p, 'pic', String(rAnh)), 'bang', 'pic'], bảng: [p => lenh(p, 'denngay'), 'bang', 'bang'], 'cột thông tin': [p => lenh(p, 'cot'), 'cot', true] };
test('điện thoại: lùi thì đóng lớp trên cùng, trang phía sau đứng yên; đóng bằng nút thì không để lại bước thừa', { skip }, async () => {
  const p = await mo(true); await dong(p, 'An Vật Tư').tap(); await cuoc(p, AN); const dai = (await o(p)).dai;
  for (const [ten, [mo, k, v]] of Object.entries(LOP)) { await mo(p); await o1(p, { ...AN1, [k]: v }, ten); await p.goBack(); await o1(p, { ...AN1, bang: '', cot: false }, `lùi ở ${ten}`); }
  // ba lớp chồng nhau: cột, ảnh mở từ cột, menu trên ảnh
  await lenh(p, 'cot'); await o1(p, { cot: true }); await lenh(p, 'pic', String(rAnh)); await o1(p, { bang: 'pic' }); await p.evaluate(async () => { (await import('/chuot.js')).menu([['dong', 'x', 'Thử']], 50, 300); }); await o1(p, { menu: true });
  await p.goBack(); await o1(p, { ...AN1, menu: false, bang: 'pic', cot: true }); await p.goBack(); await o1(p, { ...AN1, bang: '', cot: true }); await p.goBack(); await o1(p, { ...AN1, cot: false });
  // mở rồi đóng bằng nút 50 lần: lịch sử không dài ra, lùi một cái là về danh sách
  for (let i = 0; i < 50; i++) await p.evaluate(async i => { const { D, H, dlg } = await import('/chung.js'), n = ms => new Promise(r => setTimeout(r, ms)); if (i % 3) dlg('Thử', '<p>Thử</p>'); else H.lenh('cot'); await n(i % 5 ? 20 : 130); if (i % 3) D.close(); else H.lenh('cot'); await n(i % 4 ? 5 : 130); }, i);
  await ngu(300); assert.ok((await o(p)).dai <= dai + 3, `dài ra từ ${dai} tới ${(await o(p)).dai}`); assert.deepEqual((({ bang, cot }) => ({ bang, cot }))(await o(p)), { bang: '', cot: false }); await p.goBack(); await o1(p, { trang: 'hopthu', conv: null }); await het(p);
});
test('trang con trong cột thông tin: lùi về trang đầu của cột rồi mới đóng cột; màn rộng cột nằm cạnh khung chat thì lùi là lùi trang', { skip }, async () => {
  const p = await mo(true); await dong(p, 'An Vật Tư').tap(); await cuoc(p, AN); await lenh(p, 'mocot'); await o1(p, { cot: true }); await lenh(p, 'xemkho', 'anh'); await p.waitForSelector('#khoc'); await ngu(120); await p.goBack(); await o1(p, { ...AN1, cot: true }); assert.equal(await p.locator('#khoc').count(), 0); await p.goBack(); await o1(p, { ...AN1, cot: false }); await p.goBack(); await o1(p, { trang: 'hopthu' }); await het(p);
  const q = await mo(false, 'hopthu', 1366); await dong(q, 'An Vật Tư').click(); await cuoc(q, AN); if (!(await o(q)).cot) await lenh(q, 'cot'); await o1(q, { cot: true }); await dong(q, 'Hồng Nhung').click(); await cuoc(q, NHUNG); await q.goBack(); await o1(q, { ...AN1, cot: true }); await q.goBack(); await o1(q, { trang: 'hopthu' }); await het(q);
});
test('khung soạn thư trên điện thoại: lùi thì cất vào Thư nháp, không mất chữ; máy tính khung nổi thì lùi trang, khung còn nguyên', { skip }, async () => {
  const p = await mo(true); await p.evaluate(async () => { await (await import('/thu.js')).soanMoi(['lan@vidu.vn']); }); await o1(p, { thu: true }); await p.fill('#thsub', 'Báo giá thang máng cáp'); await ngu(100); await p.goBack(); await o1(p, { trang: 'hopthu', thu: false }); assert.match(await p.locator('#toast').innerText(), /Thư nháp/); assert.match(JSON.stringify(K.q('SELECT * FROM thunhap').all()), /thang máng cáp/); await het(p);
  const q = await mo(false); await NAV(q, 'danhba'); await o1(q, { trang: 'danhba' }); await q.evaluate(async () => { localStorage['mm.thuto'] = '0'; await (await import('/thu.js')).soanMoi(['lan@vidu.vn']); }); await o1(q, { thu: true }); await q.fill('#thsub', 'Đang viết'); await q.goBack(); await o1(q, { trang: 'hopthu', thu: true }); assert.equal(await q.inputValue('#thsub'), 'Đang viết'); await het(q);
});
test('mạng chậm: đang cất thư vào nháp mà lùi thêm mấy lần thì không tuột khỏi app, thư vẫn vào Thư nháp', { skip }, async () => {
  const p = await mo(true); await dong(p, 'An Vật Tư').tap(); await cuoc(p, AN); await p.evaluate(async () => { await (await import('/thu.js')).soanMoi(['lan@vidu.vn']); }); await o1(p, { thu: true }); await p.fill('#thsub', 'Thư lúc mạng chậm'); await ngu(150); p.tre = 1500;
  for (let i = 0; i < 4; i++) { await p.evaluate(() => history.back()); await ngu(200); assert.equal((await o(p)).conv, AN, `lùi lần ${i + 1}`); } p.tre = 0; await o1(p, { ...AN1, thu: false }); assert.match(JSON.stringify(K.q('SELECT * FROM thunhap').all()), /Thư lúc mạng chậm/); await p.goBack(); await o1(p, { trang: 'hopthu', conv: null }); await het(p);
});
test('bảng còn chữ chưa lưu: lùi lần đầu giữ lại và báo, lùi lần nữa thì đóng; không ai bị kẹt', { skip }, async () => {
  const p = await mo(true); await dong(p, 'An Vật Tư').tap(); await cuoc(p, AN); await lenh(p, 'doiten', AN); await o1(p, { bang: 'bang' }); await p.fill('dialog input[name=ten]', 'Tên mới'); await p.goBack(); await o1(p, { ...AN1, bang: 'bang' }); assert.match(await p.locator('#toast').innerText(), /Lùi lần nữa/); assert.equal(await p.inputValue('dialog input[name=ten]'), 'Tên mới'); await p.goBack(); await o1(p, { ...AN1, bang: '' }); await p.goBack(); await o1(p, { trang: 'hopthu' }); await het(p);
});
test('đang mở lớp mà sang trang khác, tải lại trang: không có bước chết', { skip }, async () => {
  const p = await mo(true); await dong(p, 'An Vật Tư').tap(); await cuoc(p, AN);
  // đóng bảng rồi mở cuộc khác ngay trong một nhịp, và cả khi bước cũ đang rút
  for (const cho of [0, 60, 82, 86, 95]) { await p.evaluate(async ([id, cho]) => { const { D, H, dlg } = await import('/chung.js'); dlg('Thử', '<p>Thử</p>'); await new Promise(r => setTimeout(r, 60)); D.close(); if (cho) await new Promise(r => setTimeout(r, cho)); H.go(`tin-${id}`); }, [NHUNG, cho]); await cuoc(p, NHUNG); await o1(p, { trang: `tin-${NHUNG}` }); await p.goBack(); await o1(p, AN1, `đợi ${cho}`); }
  await lenh(p, 'pic', String(rAnh)); await o1(p, { bang: 'pic' }); await p.reload(); await cuoc(p, AN); await o1(p, { ...AN1, bang: '' }); await p.goBack(); await o1(p, { trang: 'hopthu', conv: null }); await het(p);
});
test('lùi về trang cũ thì về đúng chỗ đang cuộn, bấm tên trang thì mở như mới', { skip }, async () => {
  for (const dt of [true, false]) {
    const p = await mo(dt, 'viec'); await p.waitForSelector('.vc:not(.vdau)'); await ngu(200); await cuon(p, '#main', 900); const t = await top(p, '#main'); assert.ok(t > 300); await p.evaluate(async id => (await import('/chung.js')).moTin(id), AN); await cuoc(p, AN); if (dt) await LUI(p); else await p.goBack(); await o1(p, { trang: 'viec' }); await doi(async () => Math.abs(await top(p, '#main') - t) < 3);
    await NAV(p, 'homnay'); await p.waitForSelector('.hn'); await NAV(p, 'viec'); await p.waitForSelector('.vc:not(.vdau)'); await ngu(300); assert.equal(await top(p, '#main'), 0);
    await het(p);
  }
});
test('Kho: lùi về thì còn đúng thẻ, chữ tìm, chỗ cuộn và thấy rõ là đang lọc; bấm Kho thì mở mới', { skip }, async () => {
  const p = await mo(true, 'kho'); await p.locator('[data-a=suutab][data-v=tep]').click(); await p.fill('#suuq', 'cap'); await doi(async () => /khớp/.test(await p.locator('.skc').innerText())); for (let i = 0; i < 5; i++) { await cuon(p, '.skc', 99999); await ngu(200); } await cuon(p, '.skc', 5200); await ngu(100); const t = await top(p, '.skc'); assert.ok(t > 4000, `cuộn được tới ${t}`);
  p.tre = 150; await p.evaluate(async id => (await import('/chung.js')).moTin(id), NHUNG); await cuoc(p, NHUNG); await LUI(p); await o1(p, { trang: 'kho' }); await doi(async () => Math.abs(await top(p, '.skc') - t) < 3); assert.equal(await p.inputValue('#suuq'), 'cap'); assert.equal(await p.locator('[data-a=suutab][aria-pressed=true]').getAttribute('data-v'), 'tep'); assert.ok(await p.locator('.skl [data-a=suuxoa]').isVisible(), 'nút xoá lọc luôn thấy được');
  await NAV(p, 'homnay'); await p.waitForSelector('.hn'); await lenh(p, 'go', 'kho'); await p.waitForSelector('#suuq'); assert.equal(await p.inputValue('#suuq'), ''); assert.equal(await p.locator('.skl [data-a=suuxoa]').count(), 0); await het(p);
});
/** Kéo danh sách cho tới khi thấy người này */
const keo = async (p, ten) => { await doi(async () => { if (await y(p, '#rows .it', ten) !== null) return true; await cuon(p, '#list', 1e6); await ngu(60); return false; }, 9000); await p.evaluate(ten => { const e = [...document.querySelectorAll('#rows .it')].find(e => e.innerText.includes(ten)); document.querySelector('#list').scrollTop += e.getBoundingClientRect().top - 400; }, ten); await ngu(120); };
test('mở một cuộc ở xa phía dưới danh sách rồi quay lại: danh sách đứng yên, đổi mục thì lấy lại từ đầu', { skip }, async () => {
  for (const [dt, w] of [[true, 390], [false, 1366], [false, 1920]]) {
    const p = await mo(dt, 'hopthu', w); await keo(p, tenK(112)); const t = await y(p, '#rows .it', tenK(112)); assert.ok(t > 150 && t < 740, `${t}`); p.tre = 80; await dong(p, tenK(112)).click(); await cuoc(p, khach(112)); await ngu(300);
    if (dt) { await LUI(p); await o1(p, { trang: 'hopthu', conv: null }); } await doi(async () => Math.abs(await y(p, '#rows .it', tenK(112)) - t) < 3).catch(async () => assert.fail(`${w}: từ ${t} tới ${await y(p, '#rows .it', tenK(112))}`)); await ngu(300); assert.ok(Math.abs(await y(p, '#rows .it', tenK(112)) - t) < 3);
    if (!dt) { await p.goBack(); await ngu(500); assert.ok(Math.abs(await y(p, '#rows .it', tenK(112)) - t) < 3); } else { await lenh(p, 'go', 'danhba'); await o1(p, { trang: 'danhba' }); await p.goBack(); await doi(async () => Math.abs(await y(p, '#rows .it', tenK(112)) - t) < 3); }
    p.tre = 0; await p.locator('[data-a=tab][data-v=chuadoc]').click(); await doi(async () => await p.locator('#rows .it').count() === 60 && await top(p, '#list') === 0); await p.locator('[data-a=tab][data-v=all]').click(); await ngu(200); assert.equal(await p.locator('#rows .it').count(), 60);
    await keo(p, tenK(90)); await NAV(p, 'hopthu'); await doi(async () => await p.locator('#rows .it').count() === 60 && await top(p, '#list') === 0); await het(p);
  }
});
test('đang xem giữa danh sách mà người phía dưới nhắn tới: các dòng đứng yên, cú bấm đang nhấn không mất; ở đầu danh sách thì người mới lên trên cùng', { skip }, async () => {
  for (const dt of [true, false]) {
    const p = await mo(dt); await keo(p, tenK(20)); const t = await y(p, '#rows .it', tenK(20)); tin(khach(149), tenK(149), 'Có tin mới', 0); await p.evaluate(async () => { await (await import('/app.js')).rows(true); }); await doi(() => p.evaluate(ten => document.querySelector('#rows .it').innerText.includes(ten), tenK(149))); assert.ok(Math.abs(await y(p, '#rows .it', tenK(20)) - t) < 3);
    // chính dòng đầu tiên đang thấy nhảy lên đầu thì các dòng còn lại vẫn đứng yên
    const dau = await p.evaluate(() => { const l = document.querySelector('#list'), h = l.getBoundingClientRect().top + l.firstElementChild.offsetHeight; return [...document.querySelectorAll('#rows .it')].find(e => e.getBoundingClientRect().bottom > h).dataset.v; }); tin(dau, tenK(Number(dau.split(':')[2]) - 5000), 'Nhắn tiếp', 0); await p.evaluate(async () => { await (await import('/app.js')).rows(true); }); assert.ok(Math.abs(await y(p, '#rows .it', tenK(20)) - t) < 3);
    if (!dt) { const b = await dong(p, tenK(20)).boundingBox(); await p.mouse.move(b.x + 80, b.y + 20); await p.mouse.down(); tin(khach(148), tenK(148), 'Có tin mới', 0); await p.evaluate(async () => { await (await import('/app.js')).rows(true); }); await p.mouse.up(); await cuoc(p, khach(20)); await doi(() => p.evaluate(ten => document.querySelector('#rows .it').innerText.includes(ten), tenK(148))); }
    else { await cuon(p, '#list', 0); tin(khach(147), tenK(147), 'Có tin mới', 0); await p.evaluate(async () => { await (await import('/app.js')).rows(true); }); assert.equal(await top(p, '#list'), 0); }
    await het(p);
  }
});
test('tìm trong một cuộc rồi mở lại kính lúp: còn chữ cũ được bôi sẵn và kết quả; cuộc khác thì trống', { skip }, async () => {
  const p = await mo(true); await dong(p, 'Minh Điện Lạnh').tap(); await cuoc(p, MINH); await lenh(p, 'timtrong'); await p.fill('#timq', 'dan nong'); await doi(async () => await p.locator('#timkq .kq').count() === 10); await p.locator('#timkq .kq').nth(4).tap(); await o1(p, { cot: false, conv: MINH }); assert.match((await o(p)).trang, /~\d+$/);
  await lenh(p, 'timtrong'); await o1(p, { cot: true }); assert.equal(await p.inputValue('#timq'), 'dan nong'); assert.equal(await p.locator('#timkq .kq').count(), 10); assert.deepEqual(await p.evaluate(() => [document.activeElement.id, document.activeElement.selectionStart, document.activeElement.selectionEnd]), ['timq', 0, 8]);
  await p.goBack(); await o1(p, { cot: false, conv: MINH }); await LUI(p); await o1(p, { trang: 'hopthu', conv: null }); await dong(p, 'An Vật Tư').tap(); await cuoc(p, AN); await lenh(p, 'timtrong'); assert.equal(await p.inputValue('#timq'), ''); await het(p);
});
test('ô tìm của Hộp thư: còn chữ là còn dấu x, quay lại từ một kết quả vẫn giữ kết quả, bấm Hộp thư lần nữa thì về danh sách', { skip }, async () => {
  for (const dt of [true, false]) {
    const p = await mo(dt), x = p.locator('.qx'); assert.ok(await x.isHidden()); assert.ok(await p.locator('#q').evaluate(e => parseFloat(getComputedStyle(e).paddingRight)) < 30, 'ô trống thì chữ mờ dùng hết bề ngang'); await p.fill('#q', 'nhung'); assert.ok(await x.isVisible()); assert.ok(await p.locator('#q').evaluate(e => parseFloat(getComputedStyle(e).paddingRight)) >= 39); await doi(() => p.evaluate(() => !!document.querySelector('#rows').innerText.includes('Hồng Nhung') && document.querySelectorAll('#rows .itw,#rows .it').length < 20)); await p.locator('#rows [data-a=mo], #rows .it', { hasText: 'Hồng Nhung' }).first().click(); await cuoc(p, NHUNG);
    if (dt) { await LUI(p); await o1(p, { trang: 'hopthu', conv: null }); } assert.equal(await p.inputValue('#q'), 'nhung'); assert.ok(await x.isVisible()); await NAV(p, 'hopthu'); await doi(async () => await p.inputValue('#q') === '' && await p.locator('#rows .it').count() >= 60); assert.ok(await x.isHidden());
    await p.fill('#q', 'nhung'); await ngu(400); await x.click(); await doi(async () => await p.inputValue('#q') === '' && await p.locator('#rows .gan1 .it').count() === 1); assert.equal(await p.evaluate(() => document.activeElement.id), 'q'); await p.click('.dongtim'); await doi(async () => await p.locator('#rows .it').count() >= 60); await het(p);
  }
});
test('bảng chuyển tiếp mở trên ảnh: lùi về ảnh rồi mới về cuộc; cuộc vừa ẩn mất thì lùi không bị kẹt; trang mở từ bản cũ vẫn lùi được', { skip }, async () => {
  const p = await mo(true); await dong(p, 'An Vật Tư').tap(); await cuoc(p, AN); await lenh(p, 'pic', String(rAnh)); await o1(p, { bang: 'pic' }); await lenh(p, 'chuyentiep', String(rAnh)); await doi(async () => { const b = (await o(p)).bang; return b && b !== 'pic'; }); await ngu(150); await p.goBack(); await o1(p, { ...AN1, bang: 'pic' }); await p.goBack(); await o1(p, { ...AN1, bang: '' }); await p.goBack(); await o1(p, { trang: 'hopthu', conv: null });
  // cuộc không còn mở được: về Hộp thư, lùi tiếp thì đi qua chứ không quay vòng
  await lenh(p, 'go', 'danhba'); await o1(p, { trang: 'danhba' }); await p.evaluate(async () => { (await import('/chung.js')).H.go('tin-z2:0:404404'); }); await o1(p, { trang: 'hopthu', conv: null }); await p.goBack(); await o1(p, { trang: 'danhba' });
  // trạng thái lịch sử của bản cũ để trống: nút < về Hộp thư, bảng vẫn đóng bằng nút lùi
  await p.evaluate(id => { location.hash = encodeURIComponent(`tin-${id}`); }, AN); await cuoc(p, AN); await p.evaluate(() => history.replaceState(null, '')); await p.reload(); await cuoc(p, AN); await lenh(p, 'denngay'); await o1(p, { bang: 'bang' }); await p.goBack(); await o1(p, { ...AN1, bang: '' }); await LUI(p); await o1(p, { trang: 'hopthu', conv: null }); await p.goBack(); await o1(p, { trang: 'danhba' }); await het(p);
});
test('kết quả tìm đã tải thêm nhiều dòng: mở một kết quả rồi quay lại vẫn đủ dòng và đúng chỗ', { skip }, async () => {
  const p = await mo(true); await p.fill('#q', 'bao gia dot'); await ngu(400); await p.locator('#tabs [data-a=timmuc][data-v=tin]').click(); const n = () => p.locator('#rows [data-a=mo]').count(); await doi(async () => await n() > 20); for (let i = 0; i < 6; i++) { await cuon(p, '#list', 1e6); await ngu(150); } const n0 = await n(); assert.ok(n0 > 60, `${n0}`); const b = p.locator('#rows [data-a=mo]').nth(n0 - 8); await b.scrollIntoViewIfNeeded(); await ngu(80); const t = await top(p, '#list'); await b.tap(); await o1(p, { conv: MINH }); await LUI(p); await o1(p, { trang: 'hopthu', conv: null }); await ngu(300); assert.equal(await n(), n0); assert.ok(Math.abs(await top(p, '#list') - t) < 3, `${t} ${await top(p, '#list')}`); await het(p);
});
