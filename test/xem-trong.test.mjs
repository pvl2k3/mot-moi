// Mục "Xem trong cuộc trò chuyện": từ cột Ảnh, tệp, link, trang Kho, ô tìm hay khung xem PDF phải luôn có đường về đúng chỗ của tin, kể cả khi tin đó đang nằm sẵn trong khung chat bên cạnh. Chạy app bằng trình duyệt thật trên dữ liệu giả, máy không có playwright thì bỏ qua.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { dung } from '../server.mjs';

let A, U, ck, data, K; const br = await (async () => { try { return await createRequire(import.meta.url)('playwright').chromium.launch(); } catch { return null; } })(), skip = br ? false : 'máy này không có playwright hoặc chưa tải Chromium cho nó';
const ngu = ms => new Promise(r => setTimeout(r, ms)), doi = async (f, ms = 6000) => { const t = Date.now(); for (;;) { const r = await f(); if (r) return r; if (Date.now() - t > ms) throw new Error(`đợi quá lâu: ${f}`); await ngu(20); } };
const AN = 'z2:0:900', THU = 'm1:2:8', XEM = 'Xem trong cuộc trò chuyện', R = { tep: [], pdf: [], anh: [], link: [] };
let so = 0; const tin = (conv, ten, chu, truoc = 6e4, them = {}) => { const [acc, type, zid] = conv.split(':'); K.setConv({ acc, zid, type: Number(type), name: ten }); return K.add({ id: `${acc}:gia${++so}`, conv, ts: Date.now() - truoc + so, uid: zid, who: ten, self: 0, kind: type === '2' ? 'mail' : 'text', text: chu, x: {}, ...them }, true); };
const tep = (r, ten, b = Buffer.from(`ruột ${ten}`), mime = '', i = 0) => { const p = A.tep.duong(r, Date.now(), `${i}-${ten}`); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, b); A.tep.ghi(r, i, { path: p, name: ten, mime, size: b.length, st: 'ok' }); return r; };
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'), PDF = Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>');
before(async () => {
  if (!br) return; data = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-xemtrong-')); A = await dung({ data, bot: '', port: 0, tele: null, batTele: false, claude: { co: false }, log: () => {}, nen: false, hoan: 0 }); K = A.kho; U = `http://127.0.0.1:${A.port}`;
  const r = await fetch(`${U}/api/vao`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-mm': '1' }, body: JSON.stringify({ mk: 'mat-khau-thu' }) }); ck = r.headers.get('set-cookie').split(';')[0];
  for (const [id, kind, ten] of [['z2', 'zalo', 'Zalo thử'], ['m1', 'mail', 'Mail thử']]) K.q('INSERT INTO acc(id,kind,name,src,who) VALUES(?1,?2,?3,?4,?3) ON CONFLICT(id) DO UPDATE SET src=?4,who=?3').run(id, kind, ten, 'gia');
  const gia = () => ({ tt: { st: 'ok' }, muc: { mb: 100, cam: [] }, xinAnh() {}, den: () => null, dungLai() {}, gui: async () => ({}) }); A.nick.z2 = gia(); A.hop.m1 = { ...gia(), cfg: {} }; K.set('gui', true);
  // 20 ngày, mỗi ngày 10 tin: mở cuộc chỉ có 60 tin cuối nằm trong khung
  const T = 'An Vật Tư', N = 864e5; for (let d = 20; d; d--) { for (let i = 0; i < 6; i++) tin(AN, T, `Câu ${i + 1}, ngày ${d}`, d * N + (9 - i) * 6e4); R.tep.push(tep(tin(AN, T, `Bảng giá ${d}.xlsx`, d * N + 3e4, { kind: 'file', x: { name: `Bảng giá ${d}.xlsx`, size: 9 } }), `Bảng giá ${d}.xlsx`)); R.pdf.push(tep(tin(AN, T, `Bản vẽ ${d}.pdf`, d * N + 2e4, { kind: 'file', x: { name: `Bản vẽ ${d}.pdf`, size: 9 } }), `Bản vẽ ${d}.pdf`, PDF, 'application/pdf')); R.anh.push(tep(tin(AN, T, '', d * N + 1e4, { kind: 'photo', x: { w: 60, h: 60 } }), 'photo.png', PNG, 'image/png')); R.link.push(tin(AN, T, `xem https://example.com/van-${d}`, d * N)); }
  R.hai = tin(AN, T, 'hai trang https://example.com/mot và https://example.com/hai', 5e4); R.an = tep(tin(AN, T, 'Tệp đã xoá.xlsx', 4e4, { kind: 'file', x: { name: 'Tệp đã xoá.xlsx', size: 9, an: 1 } }), 'Tệp đã xoá.xlsx');
  R.thu = tin(THU, 'Báo giá cáp', 'Kính gửi anh', 6e5, { x: { files: [{ name: 'Bao gia.pdf', size: 9 }, { name: 'Bang.xlsx', size: 9 }] } }); tep(R.thu, 'Bao gia.pdf', PDF, 'application/pdf', 0); tep(R.thu, 'Bang.xlsx', Buffer.from('x'), '', 1);
});
after(async () => { await br?.close(); await A?.tat(); if (data) fs.rmSync(data, { recursive: true, force: true }); });

const mo = async (h, { dt = false, k = dt ? [390, 844] : [1440, 900] } = {}) => { const c = await br.newContext({ viewport: { width: k[0], height: k[1] }, hasTouch: dt, isMobile: dt, serviceWorkers: 'block', reducedMotion: 'reduce' }), [n, v] = ck.split('='); await c.addCookies([{ name: n, value: v, url: U }]); const p = await c.newPage(); p.loi = []; p.setDefaultTimeout(6000); p.on('pageerror', e => p.loi.push(e.message)); await p.goto(`${U}/#${encodeURIComponent(h)}`); await doi(() => p.evaluate(async () => { const { S } = await import('/chung.js'); return document.querySelector('.ms>li') ? !S.tai : !!document.querySelector('.suu .oa'); })); await p.evaluate(() => document.fonts.ready); return p; };
const het = async p => { assert.deepEqual(p.loi, []); await p.context().close(); };
const cot = async (p, loai = 'tep') => { await p.evaluate(async l => (await import('/cot.js')).cot('kho', { loai: l }), loai); await doi(() => p.locator('#cot .suu .ot,#cot .suu .oa').count()); };
/** Cuộn cột cho tới khi thấy món k */
const tim = async (p, k) => { const e = p.locator(`.suu .ot[data-k="${k}"],.suu .oa[data-v="${k}"]`); await doi(async () => await e.count() || void await p.evaluate(() => { const c = document.querySelector('.suu .skc'); c.scrollTop = c.scrollHeight; }) || void await ngu(80)); return e; };
const muc = async p => { await doi(() => p.locator('#menu:popover-open').count()); return p.locator('#menu button').allInnerTexts(); };
/** Khung chat đã đứng đúng ở tin r: tin có viền và nằm trong phần nhìn thấy */
const toi = async (p, r) => { await doi(() => p.evaluate(r => { const h = [...document.querySelectorAll('#cuon .hit')].find(e => e.dataset.r.split(' ').includes(String(r))), b = h?.getBoundingClientRect(), k = document.querySelector('#cuon')?.getBoundingClientRect(); return !!b && b.top >= k.top - 1 && b.bottom <= k.bottom + 1 && !document.querySelector('dialog').open; }, r)); assert.equal(await p.locator('#menu:popover-open').count(), 0, 'menu đã đóng'); };
const trong = (p, r) => p.evaluate(async r => (await import('/chung.js')).S.tin.some(m => m.r === r), r);

test('cột Tệp: tệp mới nằm sẵn trong khung chat và tệp cũ đều có mục này, đứng đầu menu, bấm là tới đúng chỗ, cột vẫn đứng yên', { skip }, async () => {
  const p = await mo(`tin-${AN}`), moi = R.tep.at(-1), cu = R.tep[1]; await cot(p); assert.equal(await trong(p, moi), true); assert.equal(await trong(p, cu), false);
  let l; for (const r of [moi, cu, moi]) { const e = await tim(p, r); await e.locator('[data-a=suumenu]').click(); l = await muc(p); assert.equal(l[0], XEM, `tin ${r}: ${l}`); assert.equal(l.filter(t => t === XEM).length, 1); assert.ok(l.includes('Chọn nhiều') && !l.includes('Chọn nhiều tin'), 'chỉ còn một mục chọn nhiều'); const y = await p.evaluate(() => document.querySelector('.suu .skc').scrollTop); await p.locator('#menu button').first().click(); await toi(p, r); assert.equal(await p.evaluate(() => document.querySelector('.suu .skc')?.scrollTop), y, 'cột không nhảy đi đâu'); }
  // Cuộn khung chat đi chỗ khác rồi bấm lại đúng tệp đó thì vẫn đưa về
  await p.evaluate(() => { document.querySelector('#cuon').scrollTop = 0; }); await ngu(100); await (await tim(p, moi)).click({ button: 'right' }); assert.equal((await muc(p))[0], XEM); await p.locator('#menu button').first().click(); await toi(p, moi); await het(p);
});
test('ảnh, link và phần Tệp ở trang đầu của cột cũng vậy; menu của tin ngay trong khung chat thì không thừa mục này', { skip }, async () => {
  const p = await mo(`tin-${AN}`); for (const loai of ['anh', 'link']) { const r = R[loai].at(-1); await cot(p, loai); await (await tim(p, r)).click({ button: 'right' }); assert.equal((await muc(p))[0], XEM); await p.locator('#menu button').first().click(); await toi(p, r); }
  await p.evaluate(async () => { const m = await import('/cot.js'); m.cot('chinh'); m.napCot(); }); await doi(() => p.locator('#cot .ots .ot').count()); await p.locator(`#cot .ot[data-k="${R.pdf.at(-1)}"]`).click({ button: 'right' }); assert.equal((await muc(p))[0], XEM); await p.keyboard.press('Escape');
  await p.locator(`#cuon .t[data-r="${R.tep.at(-1)}"] .hang`).click({ button: 'right' }); const l = await muc(p); assert.ok(!l.includes(XEM) && l.includes('Chọn nhiều tin'), String(l)); await het(p);
});
test('khung xem PDF có nút về tin; tệp của trợ lý không thuộc tin nào thì không có; màn hẹp thì nút nhường chỗ cho tên tệp', { skip }, async () => {
  const p = await mo(`tin-${AN}`), nut = p.locator('dialog.pdf [data-a=xemtin]'), xem = (q, r, m = {}) => q.evaluate(async ([r, m]) => (await import('/xem.js')).moTep(r, 0, m), [r, m]); await xem(p, R.pdf[2]); assert.equal(await nut.getAttribute('title'), XEM); await nut.click(); await toi(p, R.pdf[2]); assert.equal(await p.locator('dialog[open]').count(), 0);
  await p.evaluate(async () => { const j = { ten: 'a.pdf', size: 9 }; await (await import('/xem.js')).xemPdf('k0123456789abcdef01234567', 0, j).catch(() => {}); }); await p.locator('dialog.pdf .pd').waitFor(); assert.equal(await nut.count(), 0); await het(p);
  const q = await mo(`tin-${AN}`, { dt: true }); await xem(q, R.pdf.at(-1)); assert.equal(await q.locator('dialog.pdf .pd').isVisible(), true); assert.equal(await q.locator('dialog.pdf [data-a=xemtin]').isVisible(), false); await het(q);
});
test('nút trong khung PDF khi mạng chậm: đã đóng tệp hay sang bảng khác rồi thì không kéo người dùng đi, không làm mất chữ đang gõ', { skip }, async () => {
  const p = await mo(`tin-${AN}`), h = await p.evaluate(() => location.hash); await p.route('**/api/tin?*', async r => { await ngu(500); await r.continue(); });
  for (const bang of [false, true]) { await p.evaluate(async r => (await import('/xem.js')).moTep(r, 0, {}), R.pdf[2]); await p.locator('dialog.pdf [data-a=xemtin]').click(); await p.keyboard.press('Escape'); if (bang) await p.evaluate(async () => { (await import('/chung.js')).dlg('Ghi chú', '<textarea id="gc">đang gõ dở</textarea>'); }); await ngu(900); assert.equal(await p.evaluate(() => location.hash), h); assert.equal(await p.locator('#gc').count(), bang ? 1 : 0); }
  await het(p);
});
test('link thứ hai của một tin, ảnh trong bảng thông tin một người cũng có mục này; tin đã xoá ở phía mình thì nói rõ', { skip }, async () => {
  const p = await mo(`tin-${AN}`); await cot(p, 'link'); await (await tim(p, R.hai)).locator('.lks a').click({ button: 'right' }); const l = await muc(p); assert.deepEqual(l.slice(0, 3), [XEM, 'Mở link', 'Sao chép link']); await p.locator('#menu button').first().click(); await toi(p, R.hai);
  await p.evaluate(async () => (await import('/chung.js')).H.lenh('xemng', 'z2 900')); await doi(() => p.locator('dialog.hs .hsm .oa').count()); const a = p.locator('dialog.hs .hsm .oa').first(), r = Number(await a.getAttribute('data-v')); await a.click({ button: 'right' }); assert.equal((await muc(p))[0], XEM); await p.locator('#menu button').first().click(); await toi(p, r);
  await cot(p); await (await tim(p, R.an)).click({ button: 'right' }); assert.equal((await muc(p))[0], XEM); await p.locator('#menu button').first().click(); await doi(() => p.locator('#toast', { hasText: 'đã xoá ở phía mình' }).isVisible()); await het(p);
});
test('thư: mục ghi là Xem trong thư; trang Kho mở đúng cuộc', { skip }, async () => {
  const p = await mo(`tin-${THU}`); await p.evaluate(async () => { const m = await import('/cot.js'); m.cot('chinh'); m.napCot(); }); await doi(() => p.locator('#cot .ot').count()); await p.locator('#cot .ot').last().click({ button: 'right' }); const l = await muc(p); assert.equal(l[0], 'Xem trong thư'); assert.ok(!l.includes(XEM)); await p.locator('#menu button').first().click(); await doi(() => p.evaluate(r => document.querySelector('#cuon .hit')?.dataset.r === String(r), R.thu)); await p.evaluate(async r => (await import('/xem.js')).moTep(r, 0, { thu: true }), R.thu); assert.equal(await p.locator('dialog.pdf [data-a=xemtin]').getAttribute('title'), 'Xem trong thư'); await het(p);
  const q = await mo('kho'); await q.locator('.suu [data-a=suutab][data-v=tep]').click(); await doi(() => q.locator('.suu .ot').count()); await (await tim(q, R.tep[5])).click({ button: 'right' }); const k = await muc(q); assert.equal(k[0], XEM); assert.equal(k.filter(t => t === XEM).length, 1); await q.locator('#menu button').first().click(); await toi(q, R.tep[5]); await het(q);
});
test('ô tìm: tệp và tin tìm ra mà đang nằm sẵn trong khung chat cũng có mục này đứng đầu', { skip }, async () => {
  const p = await mo(`tin-${AN}`), r = R.tep.at(-1); await p.locator('#q').fill('Bảng giá 1.xlsx'); await doi(() => p.locator(`#rows [data-a=tmmenu][data-v="${r}"]`).count()); assert.equal(await trong(p, r), true); await p.locator(`#rows [data-a=tmtep][data-v="${r}"]`).first().click({ button: 'right' }); assert.equal((await muc(p))[0], XEM); await p.locator('#menu button').first().click(); await toi(p, r); await het(p);
});
test('điện thoại: cột che kín khung chat nên bấm xong cột tự đóng, bấm lùi thì về chỗ đang đọc trước đó', { skip }, async () => {
  const p = await mo(`tin-${AN}`, { dt: true }), cotMo = () => p.evaluate(() => document.querySelector('#inbox').classList.contains('cotmo')); for (const r of [R.tep.at(-1), R.tep[1], R.tep[1]]) { await cot(p); assert.equal(await cotMo(), true); await (await tim(p, r)).locator('[data-a=suumenu]').tap(); assert.equal((await muc(p))[0], XEM); await p.locator('#menu button').first().tap(); await doi(async () => !await cotMo()); await toi(p, r); }
  await doi(() => p.evaluate(() => history.state.lop === 0)); await ngu(200); await p.goBack(); await toi(p, R.tep.at(-1)); assert.equal(await cotMo(), false); await het(p);
});
