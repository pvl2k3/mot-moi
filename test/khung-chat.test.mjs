// Khung chat và cuộc gọi: dọn mục Chờ trả lời từ menu của dòng, tin chưa đọc ở xa, nháp giữa hai máy, khung đang mở không bị dựng lại, thanh cuộc gọi trên điện thoại, đầu khung chat, bảng chuyển tiếp.
// Chạy app bằng trình duyệt thật trên dữ liệu giả, máy không có playwright thì bỏ qua.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { dung } from '../server.mjs';

let A, U, ck, ck2, data, K; const br = await (async () => { try { return await createRequire(import.meta.url)('playwright').chromium.launch(); } catch { return null; } })(), skip = br ? false : 'máy này không có playwright hoặc chưa tải Chromium cho nó';
const ngu = ms => new Promise(r => setTimeout(r, ms)), doi = async (f, ms = 5000) => { const t = Date.now(); for (;;) { const r = await f(); if (r) return r; if (Date.now() - t > ms) throw new Error(`đợi quá lâu: ${f}`); await ngu(20); } };
const AN = 'z2:0:900', NHUNG = 'z2:0:903', MINH = 'z2:0:902', LAN = 'z2:0:905', NHOM = 'z2:1:906', MOI = 'z2:0:950';
let so = 0; const tin = (conv, ten, chu = `Tin ${++so}`, truoc = 6e4, o = {}) => { const [acc, type, zid] = conv.split(':'); K.setConv({ acc, zid, type: Number(type), name: ten }); K.add({ id: `${acc}:gia${++so}`, conv, ts: Date.now() - truoc + so, uid: type === '1' ? '777' : zid, who: type === '1' ? 'Tâm Đội Trưởng' : ten, self: 0, kind: 'text', text: chu, x: {}, ...o }, true); };
const goi = (duong, b, c = ck) => fetch(`${U}/api/${duong}`, { ...(b ? { method: 'POST', body: JSON.stringify(b) } : {}), headers: { cookie: c, 'content-type': 'application/json', 'x-mm': '1' } }).then(r => r.json());
before(async () => {
  if (!br) return; data = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-khung-')); A = await dung({ data, bot: '', port: 0, tele: null, batTele: false, claude: { co: false }, log: () => {}, nen: false, hoan: 20_000 }); K = A.kho; U = `http://127.0.0.1:${A.port}`;
  const vao = async () => { const r = await fetch(`${U}/api/vao`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-mm': '1' }, body: JSON.stringify({ mk: 'mat-khau-thu' }) }); return r.headers.get('set-cookie').split(';')[0]; }; ck = await vao(); ck2 = await vao();
  for (const [id, ten] of [['z2', 'Zalo thử'], ['z3', 'Zalo hai']]) { K.q('INSERT INTO acc(id,kind,name,src,who) VALUES(?1,?2,?3,?4,?3) ON CONFLICT(id) DO UPDATE SET src=?4,who=?3').run(id, 'zalo', ten, 'gia'); A.nick[id] = { tt: { st: 'ok' }, muc: { mb: 100, cam: [] }, xinAnh() {}, den: () => null, dungLai() {}, gui: async () => ({}) }; } K.set('gui', true);
  tin(LAN, 'Lan Thiết Kế', 'Em gửi phối cảnh', 7e7); tin(MINH, 'Minh Điện Lạnh', 'Máy lạnh tầng 2 thiếu dàn nóng, anh xem giúp?', 9e5); tin(NHOM, 'Tổ thi công số 2', 'Đủ quân', 8e5); tin(NHUNG, 'Hồng Nhung', 'Anh duyệt giúp em báo giá nhé?', 3e5); tin(AN, 'An Vật Tư', 'Anh ký giúp em đề nghị thanh toán nhé?', 2e5);
});
after(async () => { await br?.close(); await A?.tat(); if (data) fs.rmSync(data, { recursive: true, force: true }); });

/** p.hoi: các câu trang hỏi máy chủ. p.tre: câu nào cũng về chậm chừng đó. k: khổ máy [rộng, cao]; dt là điện thoại */
const mo = async (h = 'hopthu', { dt = false, k = dt ? [390, 844] : [1366, 768], c = ck, js } = {}) => {
  const x = await br.newContext({ viewport: { width: k[0], height: k[1] }, hasTouch: dt, isMobile: dt, serviceWorkers: 'block', reducedMotion: 'reduce' }), [n, v] = c.split('='); await x.addCookies([{ name: n, value: v, url: U }]); await x.addInitScript(() => { window.EventSource = class extends EventSource { constructor(u) { super(u); window.DN = this; } }; }); if (js) await x.addInitScript(js); const p = await x.newPage(); Object.assign(p, { loi: [], hoi: [], tre: 0 }); p.setDefaultTimeout(5000); p.on('pageerror', e => p.loi.push(e.message));
  await p.route('**/api/**', async r => { const u = r.request().url(); if (u.includes('/api/nghe')) return r.continue(); p.hoi.push([u.split('/api/')[1], r.request().postDataJSON?.() || null]); if (p.tre) await ngu(p.tre); await r.continue().catch(() => {}); });
  for (const g of ['**/v/*', '**/t/*']) await p.route(g, r => r.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="#789"/></svg>' }));
  await p.goto(`${U}/#${encodeURIComponent(h)}`); if (h === 'hopthu') await p.waitForSelector('#rows .it'); else if (h.startsWith('tin-')) await xong(p, h.slice(4).split('~')[0]); return p;
};
const xong = (p, id) => doi(() => p.evaluate(async id => { const { S } = await import('/chung.js'); return S.conv === id && S.c?.id === id && !S.tai && !!document.querySelector('.ms'); }, id)), vao = async (p, id) => { await p.evaluate(async id => (await import('/chung.js')).H.go(`tin-${id}`), id); await xong(p, id); };
/** Như máy chủ báo một việc xuống trang; k 'nap' là vừa nhập xong tin cũ, 'open' là vừa nối lại đường báo tin */
const bao = (p, k, d = {}) => p.evaluate(([k, d]) => (k === 'open' ? (window.DN.onerror(), window.DN.onopen()) : window.DN.dispatchEvent(new MessageEvent(k, { data: JSON.stringify(d) }))), [k, d]);
const dong = (p, ten) => p.locator('#rows .it', { hasText: ten }).first(), het = async p => { assert.deepEqual(p.loi, []); await p.context().close(); };

test('Không cần trả lời có trong menu của dòng, làm đúng dòng vừa bấm chứ không phải cuộc đang mở', { skip }, async () => {
  const x = id => K.conv(id).xong; const p = await mo(); await vao(p, AN); await dong(p, 'Hồng Nhung').click({ button: 'right' }); const nut = p.locator('[role=menu] button', { hasText: 'Không cần trả lời' }); await nut.click(); await doi(() => x(NHUNG)); assert.equal(x(AN), 0, 'cuộc đang mở còn nguyên');
  await p.locator('#toast button', { hasText: 'Hoàn tác' }).click(); await doi(() => !x(NHUNG)); await dong(p, 'Hồng Nhung').click({ button: 'right' }); await nut.click(); await doi(() => x(NHUNG)); await ngu(200); await dong(p, 'Hồng Nhung').click({ button: 'right' }); await p.locator('[role=menu] button', { hasText: 'Đưa lại vào Chờ trả lời' }).click(); await doi(() => !x(NHUNG));
  // Đang ở mục Chờ trả lời thì đứng đầu menu; nút ba chấm ở đầu khung làm cho cuộc đang mở
  await p.evaluate(async () => { const { S } = await import('/chung.js'); S.tab = 'cho'; await (await import('/app.js')).rows(); }); await dong(p, 'Minh Điện Lạnh').click({ button: 'right' }); assert.equal((await p.locator('[role=menu] button').first().innerText()).trim(), 'Không cần trả lời'); await p.keyboard.press('Escape');
  await p.locator('.dh [data-a=htmenu]').click(); await nut.click(); await doi(() => x(AN)); await doi(async () => !(await dong(p, 'An Vật Tư').count())); assert.equal(x(MINH), 0); K.q('UPDATE conv SET xong=0').run(); await het(p);
  const q = await mo('hopthu', { dt: true }); await dong(q, 'Minh Điện Lạnh').dispatchEvent('contextmenu'); await q.locator('[role=menu] button', { hasText: 'Không cần trả lời' }).click(); await doi(() => x(MINH)); K.q('UPDATE conv SET xong=0').run(); await het(q);
});
/** Chỗ đang đọc: tin đầu tiên nhìn thấy và nó cách mép trên bao nhiêu */
const cho = p => p.evaluate(() => { const e = document.querySelector('#cuon'), y = e.getBoundingClientRect().top, m = [...e.querySelectorAll('.ms>[data-r]')].find(x => x.getBoundingClientRect().bottom > y); return { r: m?.dataset.r, y: Math.round(m?.getBoundingClientRect().top - y), cuoi: e.scrollHeight - e.scrollTop - e.clientHeight < 90 }; });
const nhom = (id, ten, n, doc, truoc = 5e6) => { for (let i = 0; i < n; i++) tin(id, ten, `${ten} câu ${i + 1}`, truoc - i * 6e3); K.q('UPDATE conv SET unread=? WHERE id=?').run(doc, id); };

test('nhóm nhiều tin chưa đọc: mở ra vẫn ở cuối, có nút nhảy tới tin chưa đọc đầu tiên kèm vạch, đọc xuống không bị nhảy cóc', { skip }, async () => {
  const N1 = 'z2:1:801', N2 = 'z2:1:802', N3 = 'z2:1:803'; nhom(N1, 'Nhóm công trường', 140, 95); nhom(N2, 'Nhóm kho', 100, 35); nhom(N3, 'Nhóm mới', 70, 61);
  for (const dt of [false, true]) {
    K.q('UPDATE conv SET unread=95 WHERE id=?').run(N1); const p = await mo('hopthu', { dt }); await dong(p, 'Nhóm công trường').click(); await xong(p, N1); const nut = p.locator('.chuad'); await nut.waitFor(); assert.equal((await nut.innerText()).trim(), '95 tin chưa đọc'); assert.ok((await cho(p)).cuoi, 'không tự nhảy'); await doi(() => K.conv(N1).unread === 0);
    await nut.click(); const v = p.locator('.ms .vach'); await v.waitFor(); const sau = await doi(() => p.evaluate(() => { const v = document.querySelector('.ms .vach'); return !v?.nextElementSibling ? '' : { t: v.nextElementSibling.innerText, y: v.getBoundingClientRect().top - document.querySelector('#cuon').getBoundingClientRect().top }; })); assert.match(sau.t, /câu 46\b/); assert.ok(sau.y >= 0 && sau.y < 60, `vạch ở đầu khung: ${sau.y}`); assert.ok(await nut.isHidden()); assert.equal(await p.locator('.hit').count(), 0);
    // Kéo hẳn xuống đáy phần đã lấy: tin sau nối vào dưới, chỗ đang đọc đứng yên
    await p.waitForTimeout(150); await p.evaluate(() => { const e = document.querySelector('#cuon'); e.scrollTop = e.scrollHeight; }); await doi(() => p.evaluate(async () => Number((await import('/chung.js')).S.tin.at(-1).text.split(' ').at(-1)) > 100)); assert.ok(!(await cho(p)).cuoi, 'không bị kéo xuống cuối'); assert.ok(!/mới/.test(await p.locator('.xuong').innerText())); await het(p);
  }
  const p = await mo(); await dong(p, 'Nhóm kho').click(); await xong(p, N2); await p.locator('.ms .vach').waitFor(); assert.ok(await p.locator('.chuad').isHidden()); await het(p);
  // Tự cuộn lên tới nơi thì nút mất, vạch vẫn có
  const q = await mo(); await dong(q, 'Nhóm mới').click(); await xong(q, N3); await q.locator('.chuad').waitFor(); await doi(async () => { await q.evaluate(() => { const e = document.querySelector('#cuon'); e.scrollTop -= 1500; }); return q.locator('.chuad').isHidden(); }); assert.match(await q.locator('.ms .vach + li').innerText(), /câu 10\b/); await het(q);
});
test('khung đang mở mà nối lại mạng: không dựng lại, không mất con trỏ, không bị kéo khỏi chỗ đang đọc; tin cũ vừa nhập xong thì hiện ra', { skip }, async () => {
  const noi = p => p.evaluate(() => { document.querySelector('#cuon').dau = 1; }), con = p => p.evaluate(() => document.querySelector('#cuon').dau === 1);
  K.setConv({ acc: 'z2', zid: '950', type: 0, name: 'Người mới' }); const p = await mo(`tin-${MOI}`); await noi(p); await p.locator('#draft').click(); await p.keyboard.type('Chào chị'); await bao(p, 'open'); await ngu(500); await p.keyboard.type(', em gửi giá'); assert.ok(await con(p), 'khung cũ còn nguyên'); assert.equal(await p.locator('#draft').inputValue(), 'Chào chị, em gửi giá');
  tin(MOI, 'Người mới', 'tin cũ vừa nhập', 9e8); await bao(p, 'nap'); await p.locator('.ms', { hasText: 'tin cũ vừa nhập' }).waitFor(); assert.ok(await con(p)); await het(p); K.q('DELETE FROM nhapd').run();
  // Mở quanh một tin cũ, đọc sang chỗ khác rồi app nối lại
  const X = 'z2:1:811'; nhom(X, 'Nhóm tìm', 200, 0); const r = K.q("SELECT r FROM msg WHERE conv=? AND text LIKE '%câu 60'").get(X).r, q = await mo(`tin-${X}~${r}`); await noi(q); await q.waitForTimeout(300); await q.mouse.move(700, 400); await q.mouse.wheel(0, -350); await q.waitForTimeout(400); const a = await cho(q); await bao(q, 'open'); await ngu(500); assert.deepEqual(await cho(q), a, 'nối lại không kéo về tin đã mở');
  tin(X, 'Nhóm tìm', 'tin rất cũ vừa nhập', 5e6 - 55 * 6e3 + 100); await bao(q, 'nap'); await doi(() => q.evaluate(() => /tin rất cũ vừa nhập/.test(document.querySelector('.ms').innerText))); await ngu(300); const b = await cho(q); assert.equal(b.r, a.r); assert.ok(Math.abs(b.y - a.y) < 3, `${a.y} → ${b.y}`); assert.ok(await con(q)); await het(q);
});
test('nháp trên máy chủ: gửi câu khác không xoá nháp máy kia, xoá đúng bản đang cầm, lưu tới ngược thứ tự và trang bản cũ', { skip }, async () => {
  const id = LAN, luu = b => goi('nhap', { id, ...b }), xem = async () => (await goi(`nhap?id=${id}`)).nhap; const dt = await luu({ chu: 'nháp dài của điện thoại', may: 'dt', so: 1, ts: 0 }); assert.ok(dt.ts > 0);
  const pc = await luu({ chu: 'ok', may: 'pc', so: 1, ts: 0 }); assert.equal((await xem()).chu, 'ok'); assert.equal((await xem()).kia.ts, dt.ts); assert.equal((await xem()).kia.chu, undefined); await luu({ chu: 'ok em', may: 'pc', so: 2, ts: pc.ts }); await luu({ chu: '', may: 'pc', so: 3, ts: pc.ts }); assert.equal((await xem()).chu, 'nháp dài của điện thoại'); assert.equal((await xem()).ts, dt.ts);
  await luu({ chu: 'ok em', may: 'pc', so: 2, ts: 0 }); assert.equal((await xem()).chu, 'nháp dài của điện thoại', 'lần lưu tới trễ không sống lại'); await luu({ chu: '', may: 'pc', so: 4, ts: 0 }); assert.equal((await xem()).chu, 'nháp dài của điện thoại');
  await luu({ chu: '', may: 'pc', so: 5, ts: dt.ts }); assert.equal(await xem(), null, 'mở ra rồi gửi thì xoá đúng bản đó'); await luu({ chu: 'trang cũ' }); assert.equal((await xem()).chu, 'trang cũ'); await luu({ chu: '' }); assert.equal(await xem(), null);
  // Máy tính có nháp, điện thoại chưa thấy nên viết câu khác; máy tính mở ra gửi giúp câu đó rồi gõ tiếp: nháp đầu của máy tính vẫn còn
  await luu({ chu: 'nháp đầu của máy tính', may: 'pc', so: 6, ts: 0 }); const d2 = await luu({ chu: 'câu của điện thoại', may: 'dt', so: 2, ts: 0 }); await luu({ chu: '', may: 'pc', so: 7, ts: d2.ts }); assert.equal((await xem()).chu, 'nháp đầu của máy tính'); await luu({ chu: 'ok', may: 'pc', so: 8, ts: 0 }); await luu({ chu: '', may: 'pc', so: 9, ts: 0 }); const cuoi = await xem(); assert.equal(cuoi?.chu, 'nháp đầu của máy tính'); await luu({ chu: '', may: 'pc', so: 10, ts: cuoi.ts }); assert.equal(await xem(), null);
  // Ba câu khác nhau chồng lên nhau: không câu nào mất, xong câu trên thì câu dưới trở lại
  for (const [chu, may] of [['câu một', 'pc'], ['câu hai', 'dt'], ['câu ba', 'ipad']]) await luu({ chu, may, so: 20, ts: 0 }); for (const chu of ['câu ba', 'câu hai', 'câu một']) { const n = await xem(); assert.equal(n?.chu, chu); await luu({ chu: '', may: 'may' + chu, so: 1, ts: n.ts }); } assert.equal(await xem(), null);
});
test('nháp giữa hai máy: mở ra thấy bản mới hơn, gửi ở máy này thì máy kia dọn đúng câu đó, ô đang gõ không bị đụng', { skip }, async () => {
  K.q('DELETE FROM nhapd').run(); const pc = await mo(), dt = await mo('hopthu', { dt: true, c: ck2 }), o = p => p.locator('#draft').inputValue(), nut = p => p.locator('#nutgui').getAttribute('data-a'), thoi = p => p.evaluate(() => document.activeElement.blur()), luu = chu => doi(() => A.so.nhap(AN)?.chu === chu);
  // Máy tính đã mở cuộc đó từ trước rồi sang người khác, sau đó điện thoại viết dở
  await vao(pc, AN); await vao(pc, MINH); await vao(dt, AN); await dt.locator('#draft').tap(); await dt.keyboard.type('Em gửi lại bảng khối lượng tầng 4'); await luu('Em gửi lại bảng khối lượng tầng 4'); await vao(pc, AN); await doi(async () => (await o(pc)) === 'Em gửi lại bảng khối lượng tầng 4');
  // Gửi từ máy tính: điện thoại đang để yên thì ô soạn sạch, không gửi được lần hai
  await thoi(dt); await pc.locator('#nutgui').click(); await doi(async () => (await o(dt)) === ''); assert.equal(await nut(dt), 'like'); assert.equal(A.so.nhap(AN), null);
  // Điện thoại viết dở, máy tính gõ và gửi một câu khác: nháp điện thoại còn nguyên ở cả hai nơi
  await dt.locator('#draft').tap(); await dt.keyboard.type('Báo giá này anh xem'); await luu('Báo giá này anh xem'); await ngu(500); assert.equal(await o(pc), '', 'con trỏ đang ở ô soạn máy tính thì không đổ chữ vào'); await pc.locator('#draft').click(); await pc.keyboard.type('ok'); await luu('ok'); await ngu(500); assert.equal(await o(dt), 'Báo giá này anh xem'); await pc.keyboard.press('Enter'); await luu('Báo giá này anh xem'); await ngu(400); assert.equal(await o(dt), 'Báo giá này anh xem'); assert.equal(await o(pc), '');
  // Mở lại trên máy tính thì thấy; đang gõ thêm mà điện thoại gửi câu đó thì chữ ở đây vẫn còn
  await vao(pc, MINH); await vao(pc, AN); await doi(async () => (await o(pc)) === 'Báo giá này anh xem'); pc.tre = 600; await pc.locator('#draft').press('End'); await pc.keyboard.type(' giúp em'); await dt.locator('#nutgui').click(); await ngu(1800); assert.equal(await o(pc), 'Báo giá này anh xem giúp em'); assert.equal(await o(dt), ''); pc.tre = 0;
  // Rời cuộc rồi máy kia gửi: mở lại không thấy câu cũ dù chỉ một thoáng
  await vao(pc, MINH); await luu('Báo giá này anh xem giúp em'); await vao(dt, MINH); await vao(dt, AN); await doi(async () => (await o(dt)) === 'Báo giá này anh xem giúp em'); await dt.locator('#nutgui').click(); await doi(() => !A.so.nhap(AN)); await doi(() => pc.evaluate(async id => !(await import('/chung.js')).S.ds.find(c => c.id === id).nhap, AN)); pc.tre = 500; await dong(pc, 'An Vật Tư').click(); assert.equal(await o(pc), ''); await ngu(700); assert.equal(await o(pc), ''); await het(pc); await het(dt);
});
test('con trỏ đang nằm yên trong ô soạn: máy khác xoá nháp thì chữ ở đây giữ nguyên, máy khác đã gửi đúng câu đó thì mới dọn', { skip }, async () => {
  K.q('DELETE FROM nhapd').run(); const pc = await mo(), dt = await mo('hopthu', { dt: true, c: ck2 }), o = p => p.locator('#draft').inputValue(), yen = () => pc.evaluate(() => { const n = Date.now; Date.now = () => n() + 25_000; }), chu = 'Mai anh qua công trình lúc 9h';
  await vao(pc, LAN); await pc.locator('#draft').click(); await pc.keyboard.type(chu); await doi(() => A.so.nhap(LAN)?.chu === chu); await ngu(300); await yen(); await vao(dt, LAN); await doi(async () => (await o(dt)) === chu); await dt.locator('#draft').fill(''); await doi(() => !A.so.nhap(LAN)); await ngu(700); assert.equal(await o(pc), chu, 'chỉ xoá nháp ở máy kia');
  await pc.keyboard.type(' nha'); await doi(() => A.so.nhap(LAN)?.chu === `${chu} nha`); await ngu(300); await yen(); await vao(dt, MINH); await vao(dt, LAN); await doi(async () => (await o(dt)) === `${chu} nha`); await dt.locator('#nutgui').tap(); await doi(async () => (await o(pc)) === ''); await het(pc); await het(dt);
});
test('mạng chậm: danh sách hỏi từ trước lúc nháp lưu xong không làm mất câu đang viết dở', { skip }, async () => {
  K.q('DELETE FROM nhapd').run(); const KIA = 'z2:0:955'; tin(KIA, 'Bảo Trì Thang Máy', 'Mai gặp nhé', 7e6, { self: 1 }); const p = await mo(), chu = 'Câu này còn viết dở'; await vao(p, NHUNG); await ngu(600); let cham = 0; await p.route('**/api/convs*', async r => { if (!cham) return r.fallback(); if (cham++ > 1) while (cham) await ngu(50); const q = await r.fetch(); await ngu(1700); await r.fulfill({ response: q }).catch(() => {}); });
  await p.locator('#draft').click(); await p.keyboard.type(chu); cham = 1; await vao(p, KIA); await doi(() => A.so.nhap(NHUNG)?.chu === chu); await ngu(1800); cham = 0; p.tre = 400; await p.evaluate(async id => (await import('/chung.js')).H.go(`tin-${id}`), NHUNG); await ngu(60); await p.locator('#draft').focus(); await p.keyboard.type(' thêm'); await ngu(1600); assert.match(await p.locator('#draft').inputValue(), /Câu này còn viết dở/); await het(p);
});
test('viết tiếp câu của máy kia, lần lưu đầu rớt mạng: lưu lại vẫn là một câu, câu cũ không hiện lại sau khi gửi', { skip }, async () => {
  K.q('DELETE FROM nhapd').run(); const KIA = 'z2:0:956'; tin(KIA, 'Cẩu Tháp', 'Mai lắp nhé', 7e6, { self: 1 }); await goi('nhap', { id: KIA, chu: 'Anh gửi bản vẽ', may: 'dt', so: 1, ts: 0 }); const p = await mo(); let rot = 0; await p.route('**/api/nhap', r => (rot++ ? r.fallback() : r.abort())); p.tre = 1500;
  await p.evaluate(async id => (await import('/chung.js')).H.go(`tin-${id}`), KIA); await p.locator('#draft').focus(); await p.keyboard.press('Control+End'); await p.keyboard.type(' chiều nay'); await p.evaluate(async id => (await import('/chung.js')).H.go(`tin-${id}`), MINH); p.tre = 0;
  await doi(() => A.so.nhap(KIA)?.chu === 'Anh gửi bản vẽ chiều nay', 9000); assert.ok(rot > 1); assert.equal(A.so.dongNhap(KIA).kia, undefined); await het(p);
});
test('điện thoại đang gọi: thu nhỏ thành thanh mỏng, trang và khung xem lùi xuống dưới, không nút nào bị che, nút tắt máy luôn bấm được', { skip }, async () => {
  tin(LAN, 'Lan Thiết Kế', '', 5e4, { kind: 'photo', x: { w: 400, h: 300 } }); const ten = 'Công ty Lan Thiết Kế Nội Thất Miền Nam';
  for (const k of [[390, 844], [360, 640]]) {
    const p = await mo(`tin-${LAN}`, { dt: true, k }), cuoc = o => p.evaluate(async o => (await import('/goi.js')).nhanGoi(o && { so: 7, st: 'noi', acc: 'z2', giay: 65, ...o }), o);
    /** Nút nào bị che (bấm vào giữa nút lại trúng thứ khác), và nút tắt máy có bấm được không */
    const che = kh => p.evaluate(kh => { const E = [...document.querySelectorAll(`${kh} button`)].filter(b => { const r = b.getBoundingClientRect(); return b.checkVisibility({ visibilityProperty: true }) && r.width && r.top < 160; }), trung = b => { const r = b.getBoundingClientRect(); return b.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); }, t = document.querySelector('#goiv [data-a=goitat]'), g = document.querySelector('#goiv').getBoundingClientRect(); return { n: E.length, che: E.filter(b => !trung(b)).map(b => b.dataset.a), tat: trung(t), cao: g.height, tran: t.getBoundingClientRect().right > innerWidth }; }, kh);
    const ok = (r, ch) => { assert.ok(r.n > 0, ch); assert.deepEqual(r.che, [], ch); assert.ok(r.tat, ch); assert.ok(!r.tran, ch); };
    await cuoc({ ten }); await p.locator('[data-a=goinho]').click(); let r = await che('.dh'); ok(r, 'đầu khung chat'); assert.ok(r.cao < 56, `thanh mỏng: ${r.cao}`); assert.ok(await p.evaluate(() => document.querySelector('.soan').getBoundingClientRect().bottom <= innerHeight + 1));
    await cuoc({ ten, im: true }); await ngu(100); ok(await che('.dh'), 'có thêm dòng cảnh báo'); await cuoc({ ten });
    await p.locator('.ms [data-a=pic]').click(); await p.waitForSelector('dialog.pic[open]'); await ngu(100); ok(await che('dialog.pic'), 'xem ảnh'); await p.evaluate(() => document.querySelector('dialog.pic').close()); await ngu(300);
    await p.evaluate(async () => (await import('/chung.js')).dlg('Bản vẽ', '<div class="row"><button class="b">Phóng to</button></div>', 'pdf')); ok(await che('dialog.pdf'), 'xem PDF'); await p.evaluate(() => document.querySelector('dialog.pdf').close());
    await p.locator('.dh .back').click(); await p.waitForSelector('#rows .it'); ok(await che('#list'), 'Hộp thư');
    await cuoc({ ten, st: 'het', ly: 'Đã kết thúc' }); assert.ok(await p.locator('#goiv [data-a=goidong]').isVisible()); await p.locator('#goiv [data-a=goidong]').click(); assert.equal(await p.evaluate(() => getComputedStyle(document.body).paddingTop + document.documentElement.className.includes('goinho')), '0pxfalse'); await het(p);
  }
  const q = await mo(`tin-${LAN}`); await q.evaluate(async () => (await import('/goi.js')).nhanGoi({ so: 7, st: 'noi', acc: 'z2', giay: 5, ten: 'Lan' })); await q.locator('[data-a=goinho]').click(); await ngu(100); const m = await q.evaluate(() => { const g = document.querySelector('#goiv').getBoundingClientRect(), d = document.querySelector('.dh').getBoundingClientRect(), s = document.querySelector('.soan').getBoundingClientRect(); return { mong: g.height < 64, ngang: Math.round(g.width) === innerWidth, duoi: d.top >= g.bottom - 1, du: s.bottom <= innerHeight + 1 }; }); assert.deepEqual(m, { mong: true, ngang: true, duoi: true, du: true }, 'máy tính: thanh mỏng trên cùng, trang lùi xuống dưới nó'); await het(q);
});
test('đầu khung chat: hình tài khoản luôn thấy trên điện thoại dù người kia vừa truy cập, chữ không cụt', { skip }, async () => {
  for (const w of [360, 390, 430, 1366]) {
    const p = await mo(`tin-${AN}`, { dt: w < 900, k: [w, 700] }); for (const goiDuoc of [false, true]) for (const phut of [0, 35, 600]) {
      const r = await p.evaluate(async ([id, phut, g]) => { const { S, ST } = await import('/chung.js'); ST.accs.find(a => a.id === S.c.acc).goi = g; (await import('/chat.js')).veDau(); (await import('/truycap.js')).nhanTC({ [id]: Date.now() - phut * 6e4 }); const d = document.querySelector('.dh .dim.row'), D = d.getBoundingClientRect(), trong = e => { const r = e?.getBoundingClientRect(); return !!r?.width && r.left >= D.left - 1 && r.right <= D.right + 1 && r.top >= D.top - 1 && r.bottom <= D.bottom + 3; }, t = d.querySelector('.tct') || d.querySelector('.tcap'); return { tk: trong(d.querySelector('.tkc')), chu: t.innerText.trim(), thay: trong(t), cham: trong(d.querySelector('#tcap')) }; }, [AN, phut, goiDuoc]);
      const ghi = `${w} ${phut} ${goiDuoc} ${JSON.stringify(r)}`; assert.ok(r.tk, ghi); assert.ok(r.cham && (r.thay || (w < 400 && (goiDuoc || (w < 380 && !phut)))), ghi); if (w === 390 && !phut) assert.equal(r.chu, 'Vừa truy cập'); if (w === 1366) assert.equal(r.chu, ['Vừa mới truy cập', 'Truy cập 35 phút trước', 'Truy cập 10 giờ trước'][[0, 35, 600].indexOf(phut)]);
    } await het(p);
  }
});
test('chuyển tiếp cho nhiều người: hàng người đã chọn luôn thấy khi đang tìm người khác, bấm × là bỏ, câu báo có tên', { skip }, async () => {
  for (const dt of [false, true]) {
    const p = await mo(`tin-${AN}`, { dt }), r = K.q('SELECT r FROM msg WHERE conv=? LIMIT 1').get(AN).r; let toi = null; await p.route('**/api/chuyen', x => { toi = x.request().postDataJSON().toi; return x.fulfill({ json: { ok: true } }); });
    await p.evaluate(async r => (await import('/chuyen.js')).chuyenTiep([r]), r); const hang = p.locator('#ctdc'), chon = async (q, ten) => { await p.locator('#ctq').fill(q); await doi(async () => (await p.locator('#ctds .chon:not(.ctm)').count()) === 1); await p.locator('#ctds .chon', { hasText: ten }).first().click(); }; assert.ok(await hang.isHidden());
    await chon('nhung', 'Hồng Nhung'); await chon('minh', 'Minh Điện Lạnh'); await chon('lan', 'Lan Thiết Kế'); await chon('tổ thi', 'Tổ thi công số 2'); assert.deepEqual((await hang.locator('button').allInnerTexts()).map(x => x.split('\n').at(-1).trim()), ['Hồng Nhung', 'Minh Điện Lạnh', 'Lan Thiết Kế', 'Tổ thi công số 2']); assert.equal(await hang.locator('.av').count(), 4);
    await hang.locator('button', { hasText: 'Tổ thi công' }).click(); assert.equal(await p.locator('#ctds input:checked').count(), 0, 'dấu tích trong danh sách cũng bỏ'); assert.equal(await hang.locator('button').count(), 3);
    const cao = await p.evaluate(() => { const D = document.querySelector('dialog.ctd').getBoundingClientRect(), g = document.querySelector('[data-a=ctgui]').getBoundingClientRect(); return g.bottom <= D.bottom && D.bottom <= innerHeight; }); assert.ok(cao); await p.locator('[data-a=ctgui]').click(); await doi(() => toi); assert.deepEqual(toi, [NHUNG, MINH, LAN]); await p.locator('#toast', { hasText: 'tới Hồng Nhung, Minh Điện Lạnh và 1 nơi khác' }).waitFor(); await het(p);
  }
});
test('hẹn giờ gửi mà tệp chưa tải lên được: nói đúng lý do, không báo là sẽ gửi', { skip }, async () => {
  const p = await mo(`tin-${MINH}`); await p.route('**/api/tailen**', r => r.fulfill({ status: 500, json: { loi: 'Đầy đĩa' } })); await p.locator('#draft').fill('Gửi em bản vẽ'); const n = K.q('SELECT count(*) n FROM gui').get().n;
  await p.evaluate(() => { const d = new DataTransfer(); d.items.add(new File(['x'], 'ban-ve.pdf')); document.querySelector('#draft').dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: d })); }); await p.locator('.soan [title="ban-ve.pdf"], .soan', { hasText: 'ban-ve.pdf' }).first().waitFor(); await ngu(1500);
  await p.evaluate(async () => { const t = new Date(Date.now() + 864e5 + 7 * 36e5).toISOString().slice(0, 16); await (await import('/chat.js')).formSoan('hengio', { at: t }); }); await ngu(200); const t = await p.locator('#toast').innerText(); assert.match(t, /chưa tải lên được/); assert.doesNotMatch(t, /Sẽ gửi/); assert.equal(K.q('SELECT count(*) n FROM gui').get().n, n); await p.context().close();
});
