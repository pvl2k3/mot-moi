// Đổi sang người khác: chữ gõ liền sau đó phải vào đúng người vừa chọn, dù máy chủ trả lời chậm hay mất mạng. Chạy app bằng trình duyệt thật trên dữ liệu giả, máy không có playwright thì bỏ qua.
import { test, before, after } from 'node:test';
import { createCanvas } from '@napi-rs/canvas';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { dung } from '../server.mjs';

let A, U, ck, data, K; const br = await (async () => { try { return await createRequire(import.meta.url)('playwright').chromium.launch(); } catch { return null; } })(), skip = br ? false : 'máy này không có playwright hoặc chưa tải Chromium cho nó';
const ngu = ms => new Promise(r => setTimeout(r, ms)), doi = async (f, ms = 5000) => { const t = Date.now(); for (;;) { const r = await f(); if (r) return r; if (Date.now() - t > ms) throw new Error(`đợi quá lâu: ${f}`); await ngu(20); } };
const AN = 'z2:0:900', NHUNG = 'z2:0:903', MINH = 'z2:0:902', LAN = 'z2:0:905', ROI = 'z2:1:906', BOT = 't1:0:77', THU = 'm1:2:8', LA = 'z2:0:999';
let so = 0; const tin = (conv, ten, chu = `Tin ${++so}`, truoc = 6e4) => { const [acc, type, zid] = conv.split(':'); K.setConv({ acc, zid, type: Number(type), name: ten }); K.add({ id: `${acc}:gia${++so}`, conv, ts: Date.now() - truoc + so, uid: zid, who: ten, self: 0, kind: type === '2' ? 'mail' : 'text', text: chu, x: {} }, true); };
before(async () => {
  if (!br) return; data = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-doi-')); A = await dung({ data, bot: '', port: 0, tele: null, batTele: false, claude: { co: false }, log: () => {}, nen: false, hoan: 20_000 }); K = A.kho; U = `http://127.0.0.1:${A.port}`;
  const r = await fetch(`${U}/api/vao`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-mm': '1' }, body: JSON.stringify({ mk: 'mat-khau-thu' }) }); ck = r.headers.get('set-cookie').split(';')[0];
  for (const [id, kind, ten] of [['z2', 'zalo', 'Zalo thử'], ['t1', 'tele', 'Tele thử'], ['m1', 'mail', 'Mail thử']]) K.q('INSERT INTO acc(id,kind,name,src,who) VALUES(?1,?2,?3,?4,?3) ON CONFLICT(id) DO UPDATE SET src=?4,who=?3').run(id, kind, ten, 'gia');
  const gia = () => ({ tt: { st: 'ok' }, muc: { mb: 100, cam: [] }, xinAnh() {}, den: () => null, dungLai() {}, gui: async () => ({}) }); A.nick.z2 = gia(); A.nick.t1 = { ...gia(), ttChat: () => ({ bot: { un: 'khobot' } }) }; A.hop.m1 = { ...gia(), cfg: {} }; K.set('gui', true);
  tin(LA, 'Kho Cáp', 'Báo giá', 9e8); for (let i = 0; i < 64; i++) tin(`z2:0:${5000 + i}`, `Khách ${i}`, 'chào', 8e7 + i * 1000); // đẩy Kho Cáp khỏi trang đầu của danh sách
  tin(LAN, 'Lan Thiết Kế', 'Em gửi phối cảnh', 7e7); tin(MINH, 'Minh Điện Lạnh', 'Máy lạnh tầng 2', 9e5); tin(ROI, 'Tổ thi công số 2', 'Đủ quân', 8e5); K.set(`roi:${ROI}`, { ts: 1, ly: 'roi' }); tin(BOT, 'Kho Bot', 'Chào', 7e5); K.set(`bot:${BOT}`, true); tin(THU, 'Báo giá cáp', 'Kính gửi', 6e5); tin(NHUNG, 'Hồng Nhung', 'dạ ok anh', 3e5); tin(AN, 'An Vật Tư', 'Em gửi đề nghị thanh toán', 2e5);
});
after(async () => { await br?.close(); await A?.tat(); if (data) fs.rmSync(data, { recursive: true, force: true }); });

/** p.tre: câu hỏi nào của app cũng về chậm chừng đó. p.hong: tải tin thì mất mạng. p.gui: những gì trang nhờ máy chủ gửi đi. */
const mo = async (dt = false, h = 'hopthu') => {
  K.q('DELETE FROM nhapd').run(); K.q('DELETE FROM gui').run(); const c = await br.newContext({ viewport: dt ? { width: 390, height: 844 } : { width: 1366, height: 768 }, hasTouch: dt, isMobile: dt, serviceWorkers: 'block' }), [n, v] = ck.split('='); await c.addCookies([{ name: n, value: v, url: U }]); const p = await c.newPage(); Object.assign(p, { loi: [], gui: [], tre: 0, hong: false }); p.setDefaultTimeout(5000); p.on('pageerror', e => p.loi.push(e.message));
  await p.route('**/api/**', async r => { const u = r.request().url(); if (u.includes('/api/nghe')) return r.continue(); if (u.endsWith('/api/gui')) { const b = r.request().postDataJSON(); p.gui.push([b.id, b.text]); } if (p.tre) await ngu(p.tre); if (p.hong && /\/api\/conv\?/.test(u)) return r.abort('connectionreset'); await r.continue().catch(() => {}); });
  await p.goto(`${U}/#${encodeURIComponent(h)}`); if (h === 'hopthu') await p.waitForSelector('#rows .it'); return p;
};
const vao = async (p, id) => { await p.evaluate(async id => (await import('/chung.js')).H.go(`tin-${id}`), id); await xong(p, id); }, xong = (p, id) => doi(() => p.evaluate(async id => { const { S } = await import('/chung.js'), e = document.querySelector('.ms .t'); return S.conv === id && S.c?.id === id && S.tin.length > 0 && !S.tai && !!e; }, id));
const dong = (p, ten) => p.locator('#rows .it', { hasText: ten }).first(), hien = p => p.evaluate(() => { const d = document.querySelector('#detail'), x = d.querySelector('#draft'); return { ten: d.querySelector('h1')?.innerText, o: x ? x.value : null, dang: document.activeElement === x && !!x, tin: d.querySelector('.ms')?.innerText || '', lui: !!d.querySelector('.back') }; });
const het = async p => { assert.deepEqual(p.loi, []); await p.context().close(); };

test('bấm sang người khác lúc máy chủ chậm: tên và ô soạn đổi ngay, chữ gõ liền vào người mới, nháp ở lại với người cũ', { skip }, async () => {
  for (const tre of [50, 400]) {
    const p = await mo(); await vao(p, AN); await p.locator('#draft').click(); await p.keyboard.type('Giá này anh chốt 186'); p.tre = tre; await dong(p, 'Hồng Nhung').click(); const h = await hien(p); assert.equal(h.ten, 'Hồng Nhung'); assert.equal(h.o, ''); assert.ok(h.dang);
    await p.keyboard.type('chào em'); await p.keyboard.press('Enter'); await doi(() => p.gui.length); assert.deepEqual(p.gui, [[NHUNG, 'chào em']]); await xong(p, NHUNG); await doi(async () => /dạ ok anh[^]*chào em/.test((await hien(p)).tin)); assert.equal((await hien(p)).tin.match(/chào em/g).length, 1, 'tin vừa gửi hiện đúng một lần'); assert.equal((await hien(p)).o, '');
    await dong(p, 'An Vật Tư').click(); assert.equal((await hien(p)).o, 'Giá này anh chốt 186'); assert.equal(p.gui.length, 1); await doi(() => A.so.nhap(AN)?.chu === 'Giá này anh chốt 186'); await het(p);
  }
});
test('phím còn dư sau khi mở người từ ô tìm không gửi gì: hai lần Enter cách nhau 0 tới 300 ms, hay giữ Enter', { skip }, async () => {
  const p = await mo(); for (const tre of [0, 60, 250]) for (const cach of [0, 110, 200, 300, -1]) {
    p.tre = 0; await vao(p, AN); await p.locator('#draft').fill('Chưa viết xong'); K.q("INSERT INTO nhapd(conv,x,ts) VALUES(?,?,1) ON CONFLICT(conv) DO UPDATE SET x=excluded.x").run(NHUNG, JSON.stringify({ chu: 'Nháp viết hôm qua' })); await p.evaluate(async () => { (await import('/chat.js')).xoaNhap(); await (await import('/app.js')).rows(true); }); await p.locator('#draft').fill('Chưa viết xong');
    await p.locator('#q').fill('hong nhung'); await p.waitForFunction(() => /Hồng Nhung/.test(document.querySelector('#rows .tmk .it')?.innerText)); await p.locator('#q').press('ArrowDown'); p.tre = tre; if (cach < 0) { await p.keyboard.down('Enter'); for (let i = 0; i < 12; i++) { await ngu(50); await p.keyboard.down('Enter'); } await p.keyboard.up('Enter'); } else { await p.keyboard.press('Enter'); if (cach) await ngu(cach); await p.keyboard.press('Enter'); }
    await xong(p, NHUNG); assert.deepEqual(p.gui, [], `trễ ${tre}, cách ${cach}`); const h = await hien(p); assert.equal(h.ten, 'Hồng Nhung'); assert.equal(h.o, 'Nháp viết hôm qua');
  } await p.keyboard.type(' thêm'); await p.keyboard.press('Enter'); await doi(() => p.gui.length); assert.deepEqual(p.gui, [[NHUNG, 'Nháp viết hôm qua thêm']]); await het(p);
});
test('tin về giữa lúc đang bỏ dấu: ô soạn, con trỏ và chữ đang gõ dở còn nguyên', { skip }, async () => {
  const p = await mo(), c = await p.context().newCDPSession(p); await vao(p, AN); p.tre = 500; await dong(p, 'Hồng Nhung').click(); await p.keyboard.type('Em oi '); await p.evaluate(() => { document.querySelector('#draft').setSelectionRange(0, 0); window.oCu = document.querySelector('#draft'); });
  await c.send('Input.imeSetComposition', { text: 'thưa', selectionStart: 4, selectionEnd: 4 }); await xong(p, NHUNG); const h = () => p.evaluate(() => { const x = document.querySelector('#draft'); return [x === window.oCu, document.activeElement === x, x.value, x.selectionStart]; }); assert.deepEqual(await h(), [true, true, 'thưaEm oi ', 4]); await c.send('Input.insertText', { text: 'Thưa ' }); assert.deepEqual(await h(), [true, true, 'Thưa Em oi ', 5]);
  p.tre = 0; await p.evaluate(async () => { const { H } = await import('/chung.js'); H.veLai(); H.go(location.hash.slice(1) && decodeURIComponent(location.hash.slice(1))); }); await ngu(400); assert.deepEqual(await h(), [true, true, 'Thưa Em oi ', 5], 'tải lại đúng cuộc đang gõ cũng không dựng lại ô soạn'); assert.deepEqual(p.gui, []); await het(p);
});
test('nháp trên máy chủ về muộn không đè chữ đang gõ, chưa gõ gì thì được điền', { skip }, async () => {
  const p = await mo(), nhap = (id, x) => K.q('INSERT INTO nhapd(conv,x,ts) VALUES(?,?,1) ON CONFLICT(conv) DO UPDATE SET x=excluded.x').run(id, JSON.stringify(x)); await vao(p, AN); await ngu(400); /* danh sách tải xong rồi máy khác mới viết */ nhap(NHUNG, { chu: 'Viết ở máy khác' }); nhap(MINH, { chu: 'Viết dở' }); p.tre = 400;
  await dong(p, 'Hồng Nhung').click(); assert.equal((await hien(p)).o, ''); await p.keyboard.type('gõ ở đây'); await xong(p, NHUNG); assert.equal((await hien(p)).o, 'gõ ở đây'); await p.locator('#toast button', { hasText: 'Chèn vào' }).click(); assert.equal((await hien(p)).o, 'Viết ở máy khác\ngõ ở đây');
  await dong(p, 'Minh Điện Lạnh').click(); await xong(p, MINH); assert.equal((await hien(p)).o, 'Viết dở'); await het(p);
  const q = await mo(); nhap(NHUNG, { chu: 'Đậm nhạt', st: [[0, 3, 'b']], trich: { r: 1, ai: 'Hồng Nhung', chu: 'dạ ok anh' } }); await q.reload(); await q.waitForSelector('#rows .it'); await xong(q, AN).catch(() => {}); q.tre = 400; await dong(q, 'Hồng Nhung').click(); assert.equal((await hien(q)).o, 'Đậm nhạt', 'nháp có trong danh sách thì hiện liền'); await q.keyboard.press('End'); await q.keyboard.type(' thêm'); await ngu(600 - 400); await q.keyboard.press('Enter'); await xong(q, NHUNG);
  const n = await q.evaluate(() => [document.querySelector('#draft').value, document.querySelector('#trich').innerText, document.querySelector('#xemkieu').innerHTML]); assert.equal(n[0], 'Đậm nhạt thêm'); assert.match(n[1], /dạ ok anh/); assert.match(n[2], />Đậm</); assert.deepEqual(q.gui, [], 'chưa đủ trích dẫn thì chưa gửi'); await het(q);
});
test('chưa biết ô soạn có dạng gì thì chỉ hiện tên, nút lui và dòng đang tải, không có ô nào để gõ nhầm', { skip }, async () => {
  const p = await mo(); for (const [id, ten, co] of [[THU, 'Báo giá cáp', true], [BOT, 'Kho Bot', true], [ROI, 'Tổ thi công số 2', false], [LA, '', true]]) {
    p.tre = 0; await vao(p, AN); await p.locator('#draft').fill('Của An'); p.tre = 400; await p.evaluate(async id => (await import('/chung.js')).H.go(`tin-${id}`), id); let h = await hien(p); assert.equal(h.o, null, id); assert.equal(h.ten, ten || 'Cuộc trò chuyện'); assert.ok(h.lui); assert.match(h.tin, /Đang tải/); await p.keyboard.type('abc'); await p.keyboard.press('Enter'); await xong(p, id); h = await hien(p); assert.equal(h.o, co ? '' : null, id); assert.ok(h.ten); if (id === LA) assert.equal(h.ten, 'Kho Cáp');
  } assert.deepEqual(p.gui, []); await het(p);
});
test('tin tới cuộc vừa mở trong lúc câu hỏi của cuộc trước còn treo: vẫn hiện ra', { skip }, async () => {
  const p = await mo(); await vao(p, AN); await p.route('**/api/conv?*', async r => { if (decodeURIComponent(r.request().url()).includes(AN)) await ngu(2500); await r.fallback(); });
  tin(AN, 'An Vật Tư', 'Tin tới cuộc cũ', 0); await doi(() => p.evaluate(async () => (await import('/chung.js')).S.dangMoi)); await dong(p, 'Hồng Nhung').click(); await xong(p, NHUNG); await ngu(200); tin(NHUNG, 'Hồng Nhung', 'Tin tới cuộc mới', 0); await doi(async () => /Tin tới cuộc mới/.test((await hien(p)).tin)); await het(p);
});
test('gõ lúc tin chưa tải được rồi cất trang đi, đúng lúc app có bản mới: đợi cất xong nháp mới tự tải lại trang', { skip }, async () => {
  const p = await mo(); await vao(p, AN); p.hong = true; await dong(p, 'Lan Thiết Kế').click(); await doi(async () => /Chưa tải được tin/.test((await hien(p)).tin)); await p.keyboard.type('chữ chưa cất'); await ngu(800);
  await p.evaluate(async () => { window.cu = 1; Object.defineProperty(document, 'hidden', { get: () => window.an !== 0 }); (await import('/banmoi.js')).xetBan('bản khác'); }); await ngu(500); assert.equal(await p.evaluate(() => window.cu), 1, 'chưa cất nháp thì chưa tải lại trang');
  p.hong = false; await p.evaluate(() => { window.an = 0; document.dispatchEvent(new Event('visibilitychange')); window.an = 1; }); await doi(() => A.so.nhap(LAN)?.chu === 'chữ chưa cất'); await p.evaluate(async () => { (await import('/banmoi.js')).xetBan('bản khác'); }).catch(() => {}); await doi(() => p.evaluate(() => !window.cu).catch(() => false)); await doi(async () => (await hien(p).catch(() => ({}))).o === 'chữ chưa cất'); await het(p);
});
test('cuộc vừa ẩn mà bấm lùi về, kể cả lúc mất mạng: không lộ tên, ảnh hay nháp', { skip }, async () => {
  const p = await mo(); try {
    await vao(p, MINH); await p.locator('#draft').fill('Chuyện riêng'); await p.route('**/api/an', async r => { K.q('UPDATE conv SET kin=1 WHERE id=?').run(MINH); await r.fulfill({ json: { ok: true } }); }); await p.evaluate(async id => (await import('/chung.js')).H.lenh('htan', `1 ${id}`), MINH); await doi(async () => (await hien(p)).ten !== 'Minh Điện Lạnh'); await vao(p, AN);
    for (const hong of [false, true]) { p.tre = 400; p.hong = hong; await p.evaluate(id => { location.hash = encodeURIComponent(`tin-${id}`); }, MINH); await doi(async () => (await hien(p)).ten !== 'An Vật Tư'); const h = await hien(p); assert.equal(h.ten, 'Cuộc trò chuyện'); assert.equal(h.o, null); p.hong = false; await vao(p, AN); }
  } finally { K.q('UPDATE conv SET kin=0 WHERE id=?').run(MINH); } await het(p);
});
test('khung không phải của cuộc đang mở thì Enter, 👍 và nhãn dán đều không gửi', { skip }, async () => {
  const p = await mo(); await vao(p, AN); await p.locator('#draft').fill('Của An'); const thu = await p.evaluate(async () => { const { S } = await import('/chung.js'), { day, AC } = await import('/chat.js'), L = []; S.conv = 'z2:0:903'; for (const f of [() => day({ text: 'x' }), () => day({ dan: { id: 1 } }), () => AC.gui(), () => AC.like()]) L.push(await Promise.resolve().then(f).then(() => 'gửi', e => e.message)); S.conv = null; L.push(await Promise.resolve().then(() => AC.gui()).then(() => 'gửi', e => e.message)); return L; }); for (const x of thu) assert.match(x, /Đang chuyển/); assert.deepEqual(p.gui, []);
  await p.evaluate(async id => { const { S } = await import('/chung.js'); S.conv = id; }, AN); await p.locator('#draft').fill(''); p.tre = 400; await dong(p, 'Hồng Nhung').click(); await p.locator('#nutgui').click(); await doi(() => p.gui.length); assert.deepEqual(p.gui, [[NHUNG, '/-strong']], '👍 bấm trong lúc đợi thì sang người mới'); await het(p);
});
test('bảng hẹn giờ mở từ một người mà phía sau đã sang người khác thì không gửi', { skip }, async () => {
  const p = await mo(); await vao(p, NHUNG); await p.locator('#draft').fill('Của Nhung'); await vao(p, AN); await p.locator('#draft').fill('Mai em ghé'); await p.evaluate(async () => (await import('/chung.js')).H.lenh('hengio')); await p.waitForSelector('dialog [data-f=hengio]'); const gio = p.locator('dialog [name=at]').first(), t = new Date(Date.now() + 864e5), hai = n => String(n).padStart(2, '0'); await gio.fill(`${t.getFullYear()}-${hai(t.getMonth() + 1)}-${hai(t.getDate())}T08:00`).catch(() => {});
  await p.evaluate(async id => (await import('/chung.js')).denBao(`tin-${id}`), NHUNG); if (await p.locator('dialog [data-f=hengio]').count()) { await p.locator('dialog [data-f=hengio] button.p').click(); await ngu(300); assert.match(await p.locator('dialog .warn').innerText(), /cuộc trò chuyện khác/); } assert.deepEqual(p.gui, []); await het(p);
});
test('việc làm ở nhóm này không rơi sang nhóm khác: nút trong bảng, đổi ảnh nhóm, nhắc tên', { skip }, async () => {
  const N1 = 'z2:1:907', N2 = 'z2:1:908', goi = []; tin(N1, 'Nhóm Thợ Sơn', 'Đủ sơn', 9.6e5); tin(N2, 'Nhóm Thợ Hồ', 'Đủ cát', 9.7e5); const p = await mo(), lenh = (a, v = '') => p.evaluate(async ([a, v]) => { const { H } = await import('/chung.js'); H.lenh(a, v); }, [a, v]);
  await p.route('**/api/tt?*', async r => { await ngu(600); await r.fallback(); }); await vao(p, N1); await lenh('tvtag', '900'); await vao(p, N2); await ngu(900); assert.equal((await hien(p)).o, '', 'tên người của nhóm kia không vào ô soạn này'); await p.unroute('**/api/tt?*');
  await p.route('**/api/nhom/**', r => { const q = r.request(); if (q.method() === 'POST') goi.push([new URL(q.url()).pathname.slice(5), q.postDataJSON().id]); return r.fulfill({ json: { bat: true, vai: 2, link: 'https://vidu.vn/g/thu', ds: [{ uid: '71', name: 'Người Xin Vào' }] } }); });
  for (const [mo, nut] of [['nhomlink', 'nhomlink'], ['nhomcho', 'nhomduyet']]) {
    await vao(p, N1); await lenh(mo); const b = p.locator(`dialog [data-a=${nut}]`).first(); await b.waitFor(); await vao(p, N2); await b.click(); await doi(async () => /cuộc trò chuyện khác/.test(await p.locator('#toast').innerText())); assert.deepEqual(goi, [], nut);
    await p.evaluate(async () => { (await import('/chung.js')).D.close(); }); await vao(p, N1); await lenh(mo); await b.waitFor(); await b.click(); await doi(() => goi.length); assert.equal(goi.pop()[1], N1); await p.evaluate(async () => { const { D, toast } = await import('/chung.js'); D.close(); toast(' '); }); await vao(p, N2);
  }
  await vao(p, N1); await p.route('**/api/tailen?*', async r => { await ngu(400); await r.fulfill({ json: { id: 'thu' } }); }); const [f] = await Promise.all([p.waitForEvent('filechooser'), lenh('nhomanh')]); await f.setFiles({ name: 'son.png', mimeType: 'image/png', buffer: createCanvas(200, 160).toBuffer('image/png') }); await p.locator('#cat [data-k=luu]').click(); await vao(p, N2); await doi(() => goi.length); assert.deepEqual(goi, [['nhom/anh', N1]], 'ảnh tải lên xong khi đã mở nhóm khác'); await het(p);
});
test('sửa tin xong gõ liền câu kế tiếp, hay bấm sửa luôn tin khác: máy chủ trả lời muộn không xoá mất', { skip }, async () => {
  const [r1, r2] = [1, 2].map(i => { K.add({ id: `z2:sua${i}`, conv: LAN, ts: Date.now() - 6e7 + i, uid: '1', self: 1, kind: 'text', text: `Tin mình ${i}` }); return K.q('SELECT r FROM msg WHERE id=?').get(`z2:sua${i}`).r; }), p = await mo(), L = [], sua = r => p.evaluate(async r => { (await import('/chung.js')).H.lenh('suatin', String(r)); }, r); await p.route('**/api/suatin', async r => { await ngu(400); L.push(r.request().postDataJSON().text); await r.fulfill({ json: { ok: true } }); });
  await vao(p, LAN); await p.locator('#draft').fill('Đang viết dở'); await sua(r1); await p.locator('#draft').fill('Bản sửa'); await p.keyboard.press('Enter'); await p.keyboard.type(' câu kế tiếp'); await doi(() => L.length); await doi(async () => (await hien(p)).o === 'câu kế tiếp\nĐang viết dở'); await p.locator('#draft').fill('Đang viết dở');
  await sua(r1); await p.locator('#draft').fill('Bản sửa hai'); await p.keyboard.press('Enter'); await sua(r2); await p.keyboard.type(' thêm'); await doi(() => L.length > 1); await ngu(200); assert.equal((await hien(p)).o, 'Tin mình 2 thêm'); await p.evaluate(async () => { (await import('/chung.js')).H.lenh('thoisua'); }); await doi(async () => (await hien(p)).o === 'Đang viết dở'); assert.deepEqual(L, ['Bản sửa', 'Bản sửa hai']); assert.deepEqual(p.gui, []); await het(p);
});
test('điện thoại: rời Hộp thư lúc danh sách còn đang tải thì không hiện dòng báo lỗi lạ', { skip }, async () => {
  const p = await mo(true), di = h => p.evaluate(async h => { (await import('/chung.js')).H.go(h); }, h); await di('homnay'); await p.waitForFunction(() => !document.querySelector('#inbox')); await p.evaluate(() => { const e = document.querySelector('#toast'); window.bao = []; new MutationObserver(() => e.innerText.trim() && window.bao.push(e.innerText)).observe(e, { childList: true, subtree: true }); });
  await p.route('**/api/convs*', async r => { await ngu(500); await r.fallback(); }); await di('hopthu'); await p.waitForSelector('#inbox'); await di('caidat'); await p.waitForFunction(() => !document.querySelector('#inbox')); await ngu(700); assert.deepEqual(await p.evaluate(() => window.bao), []); await het(p);
});
test('điện thoại: bấm một dòng là có tên, ảnh, nút lui ngay; tải hỏng thì có nút Thử lại và tự lên khi có mạng', { skip }, async () => {
  const p = await mo(true); p.tre = 500; await dong(p, 'Hồng Nhung').tap(); let h = await hien(p); assert.equal(h.ten, 'Hồng Nhung'); assert.ok(h.lui); assert.match(h.tin, /Đang tải tin/); assert.ok(await p.locator('.dh .av').isVisible()); assert.ok(await p.locator('.dh .back').isVisible()); await xong(p, NHUNG); await p.locator('.dh .back').tap(); await p.waitForSelector('#inbox:not(.open)');
  p.tre = 0; p.hong = true; await dong(p, 'Minh Điện Lạnh').tap(); await doi(async () => /Chưa tải được tin/.test((await hien(p)).tin)); h = await hien(p); assert.equal(h.ten, 'Minh Điện Lạnh'); assert.ok(await p.getByRole('button', { name: 'Thử lại' }).isVisible()); p.hong = false; await xong(p, MINH); await p.locator('.dh .back').tap(); await p.waitForSelector('#inbox:not(.open)');
  p.hong = true; await dong(p, 'An Vật Tư').tap(); await doi(async () => /Chưa tải được tin/.test((await hien(p)).tin)); p.hong = false; await p.getByRole('button', { name: 'Thử lại' }).tap(); await xong(p, AN); await het(p);
  const q = await mo(true, `tin-${LA}`); await xong(q, LA); assert.equal((await hien(q)).ten, 'Kho Cáp', 'mở thẳng từ thông báo'); await het(q);
});
test('điện thoại: nháp mấy dòng hiện đủ dòng ngay lúc tin còn đang tải, không bị cắt còn một dòng', { skip }, async () => {
  const p = await mo(true); K.q('INSERT INTO nhapd(conv,x,ts) VALUES(?,?,1)').run(NHUNG, JSON.stringify({ chu: 'Chiều em ghé kho\nmang phiếu giao hàng\nchụp ảnh gửi nhóm' })); await p.reload(); await p.waitForSelector('#rows .it'); p.tre = 600; await dong(p, 'Hồng Nhung').tap();
  const cao = () => p.evaluate(() => { const x = document.querySelector('#draft'); return [x.clientHeight, x.scrollHeight]; }), [co, can] = await cao(); assert.match((await hien(p)).tin, /Đang tải tin/); assert.ok(can > 60); assert.equal(co, can); await xong(p, NHUNG); assert.deepEqual(await cao(), [co, can], 'tải xong thì ô soạn không nhảy'); await het(p);
});
test('bấm đúp vào một dòng: cú thứ hai rơi trúng 👍 của khung vừa hiện thì không gửi', { skip }, async () => {
  const p = await mo(true); await vao(p, NHUNG); const b = await p.locator('#nutgui').boundingBox(); assert.equal(await p.locator('#nutgui').getAttribute('data-a'), 'like'); await p.locator('.dh .back').tap(); await p.waitForSelector('#inbox:not(.open)'); const x = b.x + b.width / 2, y = b.y + b.height / 2; await p.mouse.move(x, y); await ngu(450);
  await p.evaluate(([x, y, id]) => { const o = document.createElement('button'); o.className = 'it'; o.dataset.a = 'mo'; o.dataset.v = id; o.style.cssText = `position:fixed;left:${x - 20}px;top:${y - 20}px;width:40px;height:40px;z-index:99`; document.querySelector('#rows').append(o); }, [x, y, MINH]); await p.mouse.dblclick(x, y); await xong(p, MINH); await ngu(200); assert.deepEqual(p.gui, []); await ngu(300); await p.mouse.click(x, y); await doi(() => p.gui.length); assert.deepEqual(p.gui, [[MINH, '/-strong']]); await het(p);
});

test('tìm theo tên: nguyên từ trước, khúc đầu của từ sau, lọt trong từ sau cùng, và người khớp hẳn không bị 60 người mới nhắn đẩy ra ngoài', { skip: skip && 'chung dữ liệu giả với các bài trên' }, () => {
  for (let i = 0; i < 70; i++) tin(`z2:0:${7000 + i}`, `Bình Lạnh ${i}`, 'chào', 1000); const L = K.convs({ q: 'lan' }).map(c => c.name); assert.equal(L[0], 'Lan Thiết Kế'); assert.equal(L.length, 60); tin('z2:0:7100', 'Hoàng Cẩm Tú'); tin('z2:0:7101', 'Hoa Sen', 'chào', 5e8); tin('z2:0:7102', 'Thoại Mỹ', 'chào', 500); tin('z2:0:7103', 'Anh Hoa', 'chào', 6e8); assert.deepEqual(K.convs({ q: 'hoa' }).map(c => c.name), ['Hoa Sen', 'Anh Hoa', 'Hoàng Cẩm Tú', 'Thoại Mỹ']); assert.deepEqual(K.convs({ q: 'hoa', before: Date.now() - 1e8 }).map(c => c.name), ['Hoa Sen', 'Anh Hoa']); assert.deepEqual(K.convs({ q: 'sen hoa' }).map(c => c.name), ['Hoa Sen']);
});
