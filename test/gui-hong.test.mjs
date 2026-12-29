// Tin gửi hỏng và ghi âm: rớt mạng thì không mất tin, bấm gửi lại không thành hai tin, ghi âm nằm đúng cuộc của nó, tin hỏng thấy được từ ngoài danh sách.
// Phần màn hình chạy bằng Chromium thật, máy không có playwright thì bỏ qua các bài đó.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { dung } from '../server.mjs';
import { Thu } from '../lib/thu.mjs';
import { vaoGia, zaloGia } from './gia-zalo.mjs';

const br = await (async () => { try { return await createRequire(import.meta.url)('playwright').chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] }); } catch { return null; } })(), skip = br ? false : 'máy này không có playwright hoặc chưa tải Chromium cho nó';
const ngu = ms => new Promise(r => setTimeout(r, ms)), doi = async (f, ms = 8000) => { const t = Date.now(); for (;;) { const r = await f(); if (r) return r; if (Date.now() - t > ms) throw new Error(`đợi quá lâu: ${f}`); await ngu(25); } };
const AN = 'z2:0:40001', NHUNG = 'z2:0:40002', BINH = 'z2:0:40003', KIN = 'z2:0:40004', NHOM = 'z2:1:88001', TEN = { 40001: 'An Vật Tư', 40002: 'Hồng Nhung', 40003: 'Bình Minh', 40004: 'Người Trong Ẩn' };
let A, U, ck, data, z, K, may; const daDay = [], daNhan = [];
const goi = async (k, b) => { const r = await fetch(`${U}/api/${k}`, { method: b === undefined ? 'GET' : 'POST', headers: { cookie: ck || '', ...(b === undefined ? {} : { 'content-type': 'application/json', 'x-mm': '1' }) }, body: b === undefined ? undefined : JSON.stringify(b) }); return { st: r.status, j: await r.json().catch(() => null), r }; };
const len = async (ten, b) => (await (await fetch(`${U}/api/tailen?ten=${encodeURIComponent(ten)}`, { method: 'POST', headers: { cookie: ck, 'content-type': 'application/octet-stream', 'x-mm': '1' }, body: b })).json()).id;
/** Chữ đã thật sự sang tới Zalo, theo thứ tự */
const daToi = (tu = 0) => z.lenh.slice(tu).filter(l => /\/(sms|sendmsg|mention|quote)$/.test(l[0])).map(([, p]) => p.message ?? p.msg);
const yen = () => doi(() => !K.q("SELECT 1 FROM gui WHERE st IN ('cho','dang')").get()), cho = async conv => (await goi(`conv?id=${encodeURIComponent(conv)}`)).j.cho;
/** Zalo giả từ chối gửi cho người này */
const tuChoi = (...ids) => { z.S.truocGui = t => (ids.includes(String(t.toid || t.grid)) ? 119 : 0); };
let so = 0; const den = (conv, chu = 'Chào', them = {}) => { const uid = conv === NHOM ? '40001' : conv.split(':')[2], r = K.add({ id: `z2:den${++so}`, conv, ts: Date.now() - 1000 + so, uid, who: TEN[uid], self: 0, kind: 'text', text: chu, x: {}, ...them }, true); K.setGoc(r, { cli: `17900${so}`, type: 'webchat' }); return r; };
/** Điện thoại giả nhận thông báo đẩy: có khoá riêng nên mở ra đọc được như trình duyệt */
const mayDay = () => { const e = crypto.createECDH('prime256v1'), un = s => Buffer.from(s, 'base64url'), hk = (m, g, t, n) => Buffer.from(crypto.hkdfSync('sha256', g, m, t, n)); e.generateKeys(); const auth = crypto.randomBytes(16); void un; return { sub: { endpoint: 'https://fcm.googleapis.com/fcm/send/thu', keys: { p256dh: e.getPublicKey('base64url'), auth: auth.toString('base64url') } }, mo(b) { const muoi = b.subarray(0, 16), kia = b.subarray(21, 86), goc = hk(auth, e.computeSecret(kia), Buffer.concat([Buffer.from('WebPush: info\0'), e.getPublicKey(), kia]), 32), d = crypto.createDecipheriv('aes-128-gcm', hk(muoi, goc, 'Content-Encoding: aes128gcm\0', 16), hk(muoi, goc, 'Content-Encoding: nonce\0', 12)); d.setAuthTag(b.subarray(-16)); return JSON.parse(Buffer.concat([d.update(b.subarray(86, -16)), d.final()]).subarray(0, -1)); } }; };

before(async () => {
  data = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-hong-')); const bot = path.join(data, 'bot'); fs.mkdirSync(path.join(bot, 'data'), { recursive: true }); fs.writeFileSync(path.join(bot, '.env'), 'TG_TOKEN=123456:AA-gia\n'); fs.writeFileSync(path.join(bot, 'data', 'todos.json'), JSON.stringify({ ownerChatId: 987654, todos: [] }));
  z = await zaloGia({ nguoi: TEN, nhom: { 88001: { ten: 'Nhóm Kho', truong: '40001', tv: ['40001', '40002', '70000'], cai: {} } } }); z.S.ma = 'x'; z.S.an.push({ thread_id: '40004', is_group: 0 });
  A = await dung({ data: path.join(data, 'd'), bot: '', port: 0, tele: null, batTele: false, claude: { co: false }, log: () => {}, hoan: 0, nhip: 40, zalo: vaoGia(z), day: { nghi: [], goi: async (u, o) => { daDay.push(o.body); return { ok: true, status: 201 }; } }, nhan: { dir: bot, doi: 0, goi: async (u, o) => { daNhan.push(JSON.parse(o.body).text); return { json: async () => ({ ok: true }) }; } } });
  K = A.kho; U = `http://127.0.0.1:${A.port}`; ck = (await goi('vao', { mk: 'mat-khau-thu' })).r.headers.get('set-cookie').split(';')[0]; await goi('zalo/qr', { acc: 'z2', hieu: true }); await goi('set', { gui: true });
  await doi(() => A.nick.z2?.tt.st === 'ok' && K.conv(NHOM)); for (const [id, ten] of Object.entries(TEN)) { K.setConv({ acc: 'z2', zid: id, type: 0, name: ten }); den(`z2:0:${id}`); } den(NHOM); K.q('UPDATE conv SET kin=1 WHERE id=?').run(KIN);
  may = mayDay(); for (const [k, b] of [['day', { may: may.sub }], ['nhan', { k: 'viec', on: true }]]) { const r = await goi(k, b); assert.equal(r.st, 200, `${k}: ${r.j?.loi}`); } daDay.length = daNhan.length = 0;
});
after(async () => { await br?.close(); if (A) sach(); await A?.tat(); if (data) fs.rmSync(data, { recursive: true, force: true }); });

/* ---------- máy chủ ---------- */
test('gửi lại đúng mã cũ thì trả kết quả lần đầu, không thành hai tin; trang cũ không có mã vẫn gửi như trước', async () => {
  const n = z.lenh.length, ma = 'thu-ma-0001', a = await goi('gui', { id: AN, text: 'Báo giá đợt 2', ma }); assert.equal(a.st, 200); await yen();
  const b = await goi('gui', { id: AN, text: 'Báo giá đợt 2', ma }); assert.equal(b.st, 200); assert.equal(b.j.id, a.j.id); await yen(); assert.deepEqual(daToi(n), ['Báo giá đợt 2']);
  assert.deepEqual((await goi('gui/co', { ds: [{ conv: AN, ma }, { conv: NHUNG, ma }, { conv: AN, ma: 'thu-ma-khac' }] })).j.co, { [ma]: { id: a.j.id, at: a.j.at, cu: 'xong' } });
  // cùng mã mà khác người nhận là hai lần gửi khác nhau
  await goi('gui', { id: NHUNG, text: 'Gửi chị', ma }); await yen(); assert.deepEqual(daToi(n), ['Báo giá đợt 2', 'Gửi chị']);
  for (const x of [undefined, '', 'ngan', '"; DROP', 'a'.repeat(80)]) await goi('gui', { id: AN, text: 'Không mã', ma: x }); await yen(); assert.equal(daToi(n).filter(t => t === 'Không mã').length, 5, 'không có mã hợp lệ thì mỗi lần bấm là một tin');
});
test('hai lần gọi cùng lúc với một mã, tin có tệp đã đi rồi, và tin hẹn giờ: vẫn chỉ một tin', async () => {
  const n = z.lenh.length, ma = 'thu-ma-0002', l = await Promise.all(Array.from({ length: 5 }, () => goi('gui', { id: AN, text: 'Một lần thôi', ma }))); assert.equal(new Set(l.map(x => x.j.id)).size, 1); await yen(); assert.deepEqual(daToi(n), ['Một lần thôi']);
  // gửi xong là tệp bị dọn: gửi lại mà xét tệp trước thì thành câu "đính kèm lại" dù tin đã đi
  const t = await len('bang-gia.txt', 'bảng giá'), o = { id: AN, tep: [t], ma: 'thu-ma-0003' }, a = await goi('gui', o); await yen(); const b = await goi('gui', o); assert.equal(b.st, 200, b.j?.loi); assert.equal(b.j.id, a.j.id);
  const h = { id: AN, text: 'Hẹn', at: Date.now() + 9e6, ma: 'thu-ma-0004' }, c = await goi('gui', h), d = await goi('gui', h); assert.equal(c.j.id, d.j.id); assert.equal(K.q("SELECT count(*) n FROM gui WHERE st='hen'").get().n, 1); await goi('gui/huy', { id: c.j.id });
});
test('chuyển tiếp bấm lại sau khi rớt mạng: nơi đã nhận không nhận lần hai, nơi mới thêm vẫn nhận', async () => {
  const goc = K.q('SELECT r FROM msg WHERE conv=? ORDER BY r DESC LIMIT 1').get(den(BINH, 'Địa chỉ kho số 7') && BINH).r, n = z.lenh.length, ma = 'chuyen-0001'; assert.equal((await goi('chuyen', { r: [goc], toi: [AN], chu: 'Xem giúp', ma })).st, 200); await yen();
  assert.deepEqual((await goi('chuyen', { r: [goc], toi: [AN, NHUNG], chu: 'Xem giúp', ma })).j, { ok: true, n: 4 }); await yen(); assert.deepEqual(daToi(n).sort(), ['Xem giúp', 'Xem giúp', 'Địa chỉ kho số 7', 'Địa chỉ kho số 7']);
});
test('tin hỏng: danh sách có dấu, trong cuộc còn hiện lâu đúng bằng dấu đó, gửi lại hay bỏ thì hết', async () => {
  const dau = async (q = '') => (await goi(`convs?${q}`)).j.convs.filter(c => c.hong).map(c => c.id); assert.deepEqual(await dau(), []);
  tuChoi('40002'); const { id } = (await goi('gui', { id: NHUNG, text: 'Chiều chị qua nhé' })).j; await doi(() => A.hang.dong(id).st === 'loi'); assert.deepEqual(await dau(), [NHUNG]); assert.deepEqual(await dau('acc=z2&q=nhung'), [NHUNG]);
  for (const ngay of [4, 20]) { K.q('UPDATE gui SET at=? WHERE id=?').run(Date.now() - ngay * 864e5, id); assert.deepEqual([await dau(), (await cho(NHUNG)).map(g => g.id)], [[NHUNG], [id]], `${ngay} ngày`); }
  K.q('UPDATE gui SET at=? WHERE id=?').run(Date.now() - 40 * 864e5, id); assert.deepEqual([await dau(), await cho(NHUNG)], [[], []]); K.q('UPDATE gui SET at=? WHERE id=?').run(Date.now(), id);
  tuChoi(); await goi('gui/lai', { id }); await yen(); assert.deepEqual(await dau(), []); tuChoi('40002'); const b = (await goi('gui', { id: NHUNG, text: 'Lần nữa' })).j.id; await doi(() => A.hang.dong(b).st === 'loi'); assert.deepEqual(await dau(), [NHUNG]); await goi('gui/bo', { id: b }); assert.deepEqual(await dau(), []); tuChoi();
});
test('trò chuyện đang ẩn: thông báo đẩy và tin Telegram không nói tên, không chép chữ; cuộc thường thì gọi đúng tên', async () => {
  const doc = b => may.mo(b), nghe = []; const D = new AbortController(), r = await fetch(`${U}/api/nghe`, { headers: { cookie: ck }, signal: D.signal }); (async () => { const d = r.body.pipeThrough(new TextDecoderStream()).getReader(); let b = ''; for (;;) { const x = await d.read(); if (x.done) return; b += x.value; for (let i; (i = b.indexOf('\n\n')) >= 0; b = b.slice(i + 2)) { const [e, t] = b.slice(0, i).split('\n'); if (e === 'event: gui') nghe.push(JSON.parse(t.slice(6))); } } })().catch(() => {});
  await ngu(100); daDay.length = daNhan.length = 0; tuChoi('40002', '40004'); const loi = c => doi(() => nghe.find(d => d.st === 'loi' && d.conv === c)); A.hang.xep(KIN, { text: 'Chuyện riêng số 9' }); const a = await loi(KIN); assert.equal(a.kin, 1); assert.equal(a.ten, undefined); await goi('gui', { id: NHUNG, text: 'Tin thường' }); const b = await loi(NHUNG); assert.equal(b.ten, 'Hồng Nhung'); D.abort(); await ngu(100);
  // không ai mở app thì đẩy ra điện thoại và nhắn Telegram
  daDay.length = 0; const g = A.hang.xep(KIN, { text: 'Chuyện riêng số 10' }).id; await doi(() => daDay.length === 1 && A.hang.dong(g).tele); const t = doc(daDay[0]), het = JSON.stringify([t, daNhan.filter(x => !/Hồng Nhung/.test(x))]); assert.equal(t.t, 'Có tin chưa gửi được'); assert.equal(t.u, 'hopthu'); assert.doesNotMatch(het, /Người Trong Ẩn|Chuyện riêng|40004/); assert.match(het, /đã ẩn/); assert.ok(daNhan.some(x => /Tin gửi cho Hồng Nhung chưa đi được\nNội dung: Tin thường/.test(x)));
  daDay.length = 0; await goi('gui', { id: NHUNG, text: 'Tin thường' }); await doi(() => daDay.length === 1); assert.equal(doc(daDay[0]).t, 'Tin gửi cho Hồng Nhung chưa đi được'); assert.equal(doc(daDay[0]).u, `tin-${NHUNG}`);
  // nhắc hẹn gắn với cuộc đang ẩn cũng vậy
  daDay.length = daNhan.length = 0; const m = K.q('SELECT r FROM msg WHERE conv=? LIMIT 1').get(KIN).r; A.so.them({ chu: 'Trả lời câu chuyện riêng', conv: KIN, r: m, at: Date.now() + 60 }); await doi(() => daDay.length && daNhan.length); assert.doesNotMatch(JSON.stringify([doc(daDay[0]), daNhan]), /Người Trong Ẩn|chuyện riêng|Chào|40004/); assert.match(daNhan[0], /Tới giờ/); K.q('DELETE FROM nv').run(); K.q("DELETE FROM gui WHERE st='loi'").run(); tuChoi();
});

/* ---------- màn hình ---------- */
/** Mở app. Micro và thông báo của máy là đồ thật của trình duyệt, chỉ bọc lại để soi: self.MIC các micro đã bật, self.TB các thông báo đã hiện */
const mo = async ({ w = 1280, dt = w < 900, gio } = {}) => {
  const c = await br.newContext({ viewport: { width: w, height: dt ? 844 : 768 }, hasTouch: dt, isMobile: dt, serviceWorkers: 'block', permissions: ['microphone'], acceptDownloads: false }), [n, v] = ck.split('='); await c.addCookies([{ name: n, value: v, url: U }]);
  await c.addInitScript(() => { self.MIC = []; self.TB = []; const g = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices); navigator.mediaDevices.getUserMedia = async o => { await self.doiMic; const s = await g(o); self.MIC.push(...s.getTracks()); return s; }; localStorage['mm.bao'] = '1'; self.Notification = class { static permission = 'granted'; constructor(t, o) { self.TB.push({ t, b: o.body, u: o.data?.u }); } close() {} }; const E = self.EventSource; self.EventSource = class extends E { constructor(...a) { super(...a); this.addEventListener('open', () => { self.NGHE = true; }); } }; });
  const p = await c.newPage(); if (gio) await p.clock.install(); p.setDefaultTimeout(8000); p.loi = []; p.on('pageerror', e => p.loi.push(e.message)); p.hoi = []; p.on('dialog', d => { p.hoi.push(d.type()); d.accept(); }); await p.goto(`${U}/#hopthu`); await p.waitForSelector('#rows .it'); return p;
};
const dong = async p => { assert.deepEqual(p.loi, []); await p.context().close(); }, dong2 = (p, ten) => p.locator('#rows .it', { has: p.locator('h3', { hasText: ten }) }), vao = async (p, ten) => { await Promise.all([p.waitForResponse(/api\/conv\?/, { timeout: 2000 }).catch(() => {}), dong2(p, ten).click()]); await ngu(60); await p.locator('.dh', { hasText: ten }).waitFor(); await p.waitForSelector('#draft'); };
/** Các tin chưa đi đang hiện trong cuộc đang mở, và dòng của một người ngoài danh sách */
const cuoi = p => p.$$eval('.ms>.cho', L => L.map(e => e.innerText.replace(/\s+/g, ' ').trim())), dong1 = (p, ten) => dong2(p, ten).locator('.s').innerText(), nhu = (f, re) => doi(async () => re.test(await f())), soan = async (p, chu) => { await p.fill('#draft', chu); await p.click('#nutgui'); };
const DUT = '**/api/gui', dut = r => r.abort(), hang = conv => K.q('SELECT id,text,st,x FROM gui WHERE conv=? ORDER BY id DESC LIMIT 1').get(conv), sach = () => { for (const h of A.hang.hen.values()) clearTimeout(h); A.hang.hen.clear(); K.q('DELETE FROM gui').run(); K.q('DELETE FROM nhapd').run(); tuChoi(); A.hang.hoan = 0; };

test('rớt mạng lúc gửi: tin nằm lại trong cuộc, không đè câu đang gõ, giữ trích dẫn và tên được nhắc, tải lại trang vẫn còn, gửi lại chỉ thành một tin', { skip }, async () => {
  sach(); const goc = K.q('SELECT r FROM msg WHERE conv=? ORDER BY r DESC LIMIT 1').get(NHOM).r, p = await mo(); await vao(p, 'Nhóm Kho'); const n = z.lenh.length;
  await p.evaluate(async r => { (await import('/chung.js')).H.lenh('traloi', String(r)); }, goc); await p.waitForSelector('#trich .tl'); await p.locator('#draft').pressSequentially('Nhờ @Hồng'); await p.locator('#goiten button', { hasText: 'Hồng Nhung' }).click(); await p.locator('#draft').pressSequentially('xem giúp');
  await p.route(DUT, dut); await p.press('#draft', 'Enter'); await p.locator('#draft').pressSequentially('câu đang gõ dở'); await p.locator('.ms>.hong').waitFor(); const [t] = await cuoi(p); assert.match(t, /An Vật Tư: Chào.*Nhờ @Hồng Nhung xem giúp Chưa gửi được: Không nối được máy chủ Gửi lại Bỏ/); assert.equal(await p.inputValue('#draft'), 'câu đang gõ dở'); assert.equal(await p.locator('#trich .tl').count(), 0);
  assert.match(await dong1(p, 'Nhóm Kho'), /^Chưa gửi được: Nhờ @Hồng Nhung xem giúp/); await vao(p, 'An Vật Tư'); assert.deepEqual(await cuoi(p), []); await doi(() => JSON.parse(K.q('SELECT x FROM nhapd WHERE conv=?').get(NHOM)?.x || '{}').chu === 'câu đang gõ dở');
  await p.reload(); await p.waitForSelector('#rows .it'); assert.deepEqual(p.hoi, [], 'tin đã cất trong trình duyệt nên đóng trang không phải hỏi'); await nhu(() => dong1(p, 'Nhóm Kho'), /^Chưa gửi được/); await vao(p, 'Nhóm Kho'); assert.deepEqual(await cuoi(p), [t]); assert.equal(await p.inputValue('#draft'), 'câu đang gõ dở');
  await p.unroute(DUT); A.hang.hoan = 1000; await p.locator('.ms>.hong [data-a=doilai]').dblclick(); const x = JSON.parse((await doi(() => hang(NHOM))).x); await yen(); await doi(async () => !(await cuoi(p)).length); assert.deepEqual(daToi(n), ['Nhờ @Hồng Nhung xem giúp']); assert.equal(x.trich, goc); assert.deepEqual(x.tag, [{ uid: '40002', ten: 'Hồng Nhung' }]); assert.doesNotMatch(await dong1(p, 'Nhóm Kho'), /Chưa gửi được/); assert.equal(await p.inputValue('#draft'), 'câu đang gõ dở');
  assert.equal(await p.evaluate(() => localStorage['mm.guido']), undefined); await dong(p);
});
test('tin đã tới máy chủ mà mất câu trả lời thì không báo hỏng, cũng không gửi thêm; máy chủ lỗi 502 thì báo bằng câu dễ hiểu', { skip }, async () => {
  sach(); const p = await mo({ w: 390 }); await vao(p, 'An Vật Tư'); const n = z.lenh.length; let vong = 0; await p.route(DUT, async r => { vong++; await r.fetch(); await r.abort(); }); await soan(p, 'Tới rồi mà không biết'); await doi(() => vong === 1); await yen(); await doi(async () => !(await cuoi(p)).length && await p.locator('.ms>.me', { hasText: 'Tới rồi mà không biết' }).count() === 1); assert.deepEqual(daToi(n), ['Tới rồi mà không biết']);
  await p.unroute(DUT); await p.route(DUT, r => r.fulfill({ status: 502, contentType: 'text/html', body: '<html>Bad Gateway</html>' })); await soan(p, 'Máy chủ đang bật lại'); await p.locator('.ms>.hong').waitFor(); assert.match((await cuoi(p))[0], /Máy chủ chưa trả lời, có thể đang khởi động lại/); const vung = await p.evaluate(() => { const c = document.querySelector('#cuon').getBoundingClientRect(), b = [...document.querySelectorAll('.ms>.hong .lk')].map(x => x.getBoundingClientRect()); return b.every(x => x.bottom <= c.bottom && x.right <= innerWidth); }); assert.ok(vung, 'nút Gửi lại nằm trong khung nhìn');
  // Bỏ nhầm thì còn Hoàn tác
  await p.locator('.ms>.hong [data-a=doihuy]').click(); await doi(async () => !(await cuoi(p)).length); assert.equal(await p.evaluate(() => localStorage['mm.guido']), undefined); await p.locator('#toast [data-a=undo]').click(); assert.match((await cuoi(p))[0], /^Máy chủ đang bật lại/); await p.locator('.ms>.hong [data-a=doihuy]').click(); assert.deepEqual(daToi(n), ['Tới rồi mà không biết']);
  // Bỏ lúc còn chưa biết máy chủ đã nhận chưa thì không được nói chắc là chưa gửi
  await p.route('**/api/gui/co', dut); await p.unroute(DUT); await p.route(DUT, dut); await soan(p, 'Chưa rõ đi chưa'); await p.locator('.ms>.hong').waitFor(); await p.locator('.ms>.hong [data-a=doihuy]').click(); assert.match(await p.locator('#toast').innerText(), /^Đã bỏ\. Nếu tin đã kịp tới máy chủ trước lúc rớt mạng thì vẫn đi\./); await dong(p);
});
test('tải lại trang đúng lúc đang gửi: tin đã tới máy chủ thì không báo hỏng, chưa tới thì nằm lại trong cuộc kèm Gửi lại; hai tab cùng thấy một sổ', { skip }, async () => {
  sach(); const p = await mo(), n = z.lenh.length; await vao(p, 'An Vật Tư'); let toi = true, vong = 0; await p.route(DUT, async r => { vong++; if (toi) await r.fetch(); }); await soan(p, 'Vừa gửi vừa tải lại'); await doi(() => vong === 1); await yen(); await p.reload(); await vao(p, 'An Vật Tư'); await doi(async () => await p.evaluate(() => localStorage['mm.guido']) === undefined); assert.deepEqual(await cuoi(p), []); assert.deepEqual(daToi(n), ['Vừa gửi vừa tải lại']);
  toi = false; await soan(p, 'Chưa kịp đi'); await doi(() => vong === 2); await p.reload(); await vao(p, 'An Vật Tư'); await nhu(async () => (await cuoi(p)).join(), /^Chưa kịp đi Chưa gửi được: .+ Gửi lại Bỏ$/); assert.equal(daToi(n).length, 1);
  const q = await p.context().newPage(); await q.goto(`${U}/#hopthu`); await q.waitForSelector('#rows .it'); await vao(q, 'An Vật Tư'); await nhu(async () => (await cuoi(q)).join(), /^Chưa kịp đi Chưa gửi được/); await q.locator('.ms>.hong [data-a=doilai]').click(); await yen(); await doi(async () => !(await cuoi(q)).length && !(await cuoi(p)).length); assert.deepEqual(daToi(n), ['Vừa gửi vừa tải lại', 'Chưa kịp đi']); await dong(p);
});
test('gửi hỏng kèm tệp và tin hẹn giờ: tải lại trang rồi gửi lại vẫn đủ tệp, đúng giờ; máy chủ từ chối thì chữ về ô soạn nếu ô còn trống', { skip }, async () => {
  sach(); const p = await mo(), n = z.lenh.length; await vao(p, 'An Vật Tư'); await p.setInputFiles('#ftep', { name: 'bang-khoi-luong.txt', mimeType: 'text/plain', buffer: Buffer.from('khối lượng') }); await doi(() => p.evaluate(() => !/%/.test(document.querySelector('#kem').innerText) && !!document.querySelector('#kem .kt'))); await p.route(DUT, dut); await soan(p, 'Gửi anh bảng này'); await p.locator('.ms>.hong').waitFor(); assert.match((await cuoi(p))[0], /Gửi anh bảng này .*bang-khoi-luong\.txt/); assert.equal(await p.locator('#kem .kt').count(), 0);
  await p.reload(); await vao(p, 'An Vật Tư'); await p.unroute(DUT); await p.locator('.ms>.hong [data-a=doilai]').click(); await doi(() => hang(AN)?.st === 'xong'); assert.deepEqual(z.lenh.slice(n).filter(l => /asyncfile\/msg$/.test(l[0])).map(l => l[1].fileName), ['bang-khoi-luong.txt']);
  // hẹn giờ
  await p.route(DUT, dut); await p.fill('#draft', 'Nhắc lịch giao hàng'); await p.evaluate(async () => (await import('/chung.js')).H.lenh('hengio', '')); await p.locator('#dlg [data-a=chongio]', { hasText: '1 giờ nữa' }).click(); await p.locator('#dlg form[data-f=hengio] .b.p').click(); await p.locator('.ms>.hong').waitFor(); assert.match((await cuoi(p))[0], /Nhắc lịch giao hàng Chưa hẹn gửi được/); assert.equal(await p.locator('#dlg[open]').count(), 0); assert.doesNotMatch(await p.locator('#toast').innerText(), /Sẽ gửi/); await p.unroute(DUT); await p.locator('.ms>.hong [data-a=doilai]').click(); await doi(() => hang(AN)?.st === 'hen'); await goi('gui/huy', { id: hang(AN).id });
  // từ chối hẳn: ô soạn trống thì chữ về đó, đang gõ câu khác thì nằm trong cuộc, bấm Sửa mới về
  let cham = 0; await p.route(DUT, async r => { await ngu(cham); await r.fulfill({ status: 400, json: { loi: 'Tin này chưa gửi được.' } }); }); await soan(p, 'Câu bị từ chối'); await nhu(() => p.inputValue('#draft'), /^Câu bị từ chối$/); assert.deepEqual(await cuoi(p), []);
  cham = 300; await p.press('#draft', 'Enter'); await p.locator('#draft').pressSequentially('câu mới'); await p.locator('.ms>.hong').waitFor(); assert.equal(await p.inputValue('#draft'), 'câu mới'); await p.locator('.ms>.hong [data-a=doisua]').click(); assert.equal(await p.inputValue('#draft'), 'Câu bị từ chối\ncâu mới'); assert.deepEqual(await cuoi(p), []); await dong(p);
});

test('đang sửa một tin cũ mà bấm Sửa ở tin hỏng, hay Huỷ tin đang chờ: thôi sửa tin cũ, câu gõ dở còn nguyên, bấm Gửi là gửi tin mới', { skip }, async () => {
  sach(); const cu = K.add({ id: 'z2:cu-de-sua', conv: AN, ts: Date.now(), uid: '1', who: '', self: 1, kind: 'text', text: 'Giá cũ là 5', x: {} }, true), p = await mo(), n = z.lenh.length, sua = [], batSua = () => p.evaluate(async r => { (await import('/chung.js')).H.lenh('suatin', String(r)); }, cu); await vao(p, 'An Vật Tư'); await p.route('**/api/suatin', r => { sua.push(r.request().postDataJSON().text); return r.fulfill({ json: { ok: true } }); });
  await p.route(DUT, async r => { await ngu(300); await r.fulfill({ status: 400, json: { loi: 'Tin này chưa gửi được.' } }); }); await soan(p, 'Câu bị từ chối'); await p.locator('#draft').pressSequentially('câu gõ dở'); await p.locator('.ms>.hong').waitFor(); await batSua(); await nhu(() => p.inputValue('#draft'), /^Giá cũ là 5$/);
  await p.locator('.ms>.hong [data-a=doisua]').click(); assert.equal(await p.inputValue('#draft'), 'Câu bị từ chối\ncâu gõ dở'); assert.equal(await p.locator('#trich .tl').count(), 0, 'không còn ở chế độ sửa tin cũ');
  await p.unroute(DUT); A.hang.hoan = 9000; await p.click('#nutgui'); await p.locator('.ms>.cho [data-a=guihuy]').waitFor(); await batSua(); await nhu(() => p.inputValue('#draft'), /^Giá cũ là 5$/); await p.locator('.ms>.cho [data-a=guihuy]').click(); await nhu(() => p.inputValue('#draft'), /^Câu bị từ chối\ncâu gõ dở$/);
  A.hang.hoan = 0; await p.click('#nutgui'); await doi(() => hang(AN)?.st === 'xong'); assert.deepEqual([daToi(n), sua], [['Câu bị từ chối\ncâu gõ dở'], []]); await dong(p);
});
test('tin hẹn giờ đã tới máy chủ mà mất câu trả lời, quá giờ hẹn mới có mạng: Gửi lại không đưa tin đã đi về ô soạn', { skip }, async () => {
  sach(); const p = await mo({ gio: true }), nut = () => p.locator('.ms>.hong [data-a=doilai]').click(), hen = async chu => { await p.fill('#draft', chu); await p.evaluate(async () => (await import('/chung.js')).H.lenh('hengio', '')); await p.locator('#dlg [data-a=chongio]', { hasText: '1 giờ nữa' }).click(); await p.locator('#dlg form[data-f=hengio] .b.p').click(); await p.locator('.ms>.hong').waitFor(); }; await vao(p, 'An Vật Tư'); for (const u of ['**/api/gui/co', '**/api/conv?*']) await p.route(u, dut);
  await p.route(DUT, async r => { await r.fetch(); await r.abort(); }); await hen('Nhắc lịch giao hàng'); assert.equal(hang(AN).st, 'hen'); await p.clock.fastForward(3_660_000); await p.unroute(DUT); await nut(); await doi(async () => !(await cuoi(p)).length); assert.equal(await p.inputValue('#draft'), '', 'tin đang nằm ở máy chủ, đưa về ô soạn là gửi thành hai'); assert.equal(K.q('SELECT count(*) n FROM gui').get().n, 1); sach();
  // chưa tới máy chủ thật thì nói rõ, có Sửa để đưa về ô soạn
  await p.route(DUT, dut); await hen('Nhắc lịch nhận hàng'); await p.clock.fastForward(3_660_000); await p.unroute(DUT); K.q('DELETE FROM gui').run(); await p.route(DUT, r => r.fulfill({ status: 400, json: { loi: 'Giờ hẹn phải sau lúc này' } })); await nut(); await nhu(async () => (await cuoi(p)).join(), /Chưa hẹn gửi được: Giờ hẹn phải sau lúc này Gửi lại Sửa Bỏ$/); await nut(); assert.equal(await p.inputValue('#draft'), 'Nhắc lịch nhận hàng'); await p.unrouteAll({ behavior: 'ignoreErrors' }); await dong(p);
});

test('mạng chập chờn: tưởng hỏng mà máy chủ đã nhận thì tin hiện lại như tin đã gửi, không biến khỏi khung', { skip }, async () => {
  sach(); const p = await mo(); await vao(p, 'An Vật Tư'); await ngu(400); const U3 = ['**/api/gui/co', '**/api/conv?*']; for (const u of U3) await p.route(u, dut); await p.route(DUT, async r => { await r.fetch(); await ngu(300); await r.abort(); }); await soan(p, 'Tin đã đi lúc mạng chập chờn'); await p.locator('.ms>.hong').waitFor(); await yen(); await ngu(500); for (const u of U3) await p.unroute(u);
  await doi(async () => !(await cuoi(p)).length); await p.locator('.ms>.me:not(.cho)', { hasText: 'Tin đã đi lúc mạng chập chờn' }).waitFor({ timeout: 3000 }); await dong(p);
});

/* ---------- ghi âm ---------- */
const ghi = async (p, ms = 1150) => { await p.click('.soan [data-a=ghiam]'); await p.waitForSelector('#ghiam'); await ngu(ms); }, micTat = p => p.evaluate(() => self.MIC.length > 0 && self.MIC.every(t => t.readyState === 'ended')), CHUA = /^0:00 0:01 Ghi âm chưa gửi Gửi Bỏ$/;
test('đang ghi âm mà rời cuộc: micro tắt ngay, đoạn ghi nằm lại đúng cuộc của nó chờ bấm Gửi, không gửi cho ai', { skip }, async () => {
  sach(); const p = await mo(), an = () => dong2(p, 'An Vật Tư').click(); await vao(p, 'An Vật Tư');
  const roi = { 'sang cuộc khác': () => dong2(p, 'Hồng Nhung').click(), 'bấm lại đúng dòng đang mở': an, 'sang mục khác': () => p.click('#nav [data-v=viec]'), 'lùi lại': () => p.goBack() };
  for (const [ten, f] of Object.entries(roi)) {
    if (ten === 'lùi lại') { await vao(p, 'Hồng Nhung'); await vao(p, 'An Vật Tư'); } await ghi(p); await f(); await doi(() => micTat(p), 1500).catch(() => assert.fail(`${ten}: micro còn bật`)); await doi(async () => !await p.locator('#ghiam').count());
    if (ten !== 'bấm lại đúng dòng đang mở') { await ngu(150); assert.deepEqual(await cuoi(p), [], ten); } if (ten === 'sang mục khác') await p.click('#nav [data-v=hopthu]'); assert.match(await dong1(p, 'An Vật Tư'), /^Chưa gửi: Ghi âm 0:01/, ten); assert.doesNotMatch(await dong1(p, 'Hồng Nhung'), /Chưa gửi/, ten);
    await vao(p, 'An Vật Tư'); const [t, ...them] = await cuoi(p); assert.match(t, CHUA, ten); assert.deepEqual(them, []); if (ten !== 'lùi lại') { await p.locator('.ms>.hg [data-a=doihuy]').click(); assert.deepEqual(await cuoi(p), []); assert.doesNotMatch(await dong1(p, 'An Vật Tư'), /Chưa gửi/); }
  }
  assert.equal(K.q('SELECT count(*) n FROM gui').get().n, 0, 'chưa bấm Gửi thì không có gì đi');
  // đang ở cuộc khác thì bản ghi vẫn là của An; bấm Gửi mới đi, tới đúng An và vẫn là tin thoại
  A.hang.hoan = 30_000; await p.locator('.ms>.hg [data-a=doilai]').click(); const g = await doi(() => hang(AN)); assert.equal(JSON.parse(g.x).thoai, 1); assert.match(JSON.parse(g.x).tep[0].name, /^ghiam\./); assert.equal(hang(NHUNG), undefined); await doi(async () => /^Tin thoại 0:01 Gửi sau/.test((await cuoi(p))[0])); assert.equal((await cuoi(p)).length, 1); assert.doesNotMatch(await dong1(p, 'An Vật Tư'), /Chưa gửi/); await dong(p);
});
test('ghi âm trên điện thoại: bấm mũi tên về là tắt micro; hỏi quyền micro lâu mà đã rời đi thì không bật; bấm hai lần chỉ một bản ghi; đóng trang thì hỏi', { skip }, async () => {
  sach(); const p = await mo({ w: 390 }); await vao(p, 'An Vật Tư'); await ghi(p); await p.click('.dh .back'); await doi(() => micTat(p), 1500); await p.waitForSelector('#rows .it'); await nhu(() => dong1(p, 'An Vật Tư'), /^Chưa gửi: Ghi âm 0:01/);
  // còn đang hỏi quyền thì sang người khác: cho phép xong cũng không được ghi
  await p.evaluate(() => { self.MIC = []; self.doiMic = new Promise(ok => { self.cho = ok; }); }); await vao(p, 'Hồng Nhung'); await p.click('.soan [data-a=ghiam]'); await p.click('.soan [data-a=ghiam]'); await p.click('.dh .back'); await vao(p, 'Bình Minh'); await p.evaluate(() => self.cho()); await doi(() => micTat(p)); assert.equal(await p.evaluate(() => self.MIC.length), 1); assert.equal(await p.locator('#ghiam').count(), 0); assert.deepEqual(await cuoi(p), []);
  // Bỏ ngay trên thanh ghi thì không để lại gì; ghi chưa tới một giây cũng vậy
  await ghi(p); await p.click('#ghiam [data-a=ghibo]'); await doi(() => micTat(p)); assert.deepEqual(await cuoi(p), []); await ghi(p, 200); await p.click('#ghiam [data-a=ghigui]'); await nhu(() => p.locator('#toast').innerText(), /ngắn quá/); assert.deepEqual(await cuoi(p), []); assert.equal(K.q('SELECT count(*) n FROM gui').get().n, 0);
  assert.deepEqual(p.hoi, []); await p.reload(); assert.deepEqual(p.hoi, ['beforeunload'], 'còn ghi âm chưa gửi thì đóng trang phải hỏi'); await dong(p);
});
test('ghi đủ 5 phút thì dừng và đợi bấm Gửi; còn ghi âm chưa gửi thì trang không tự tải lại để lên bản mới', { skip }, async () => {
  sach(); const p = await mo({ gio: true }); await vao(p, 'An Vật Tư'); await ghi(p, 700); await p.clock.fastForward(301_000); await doi(() => micTat(p)); await p.locator('.ms>.hg').waitFor(); assert.match((await cuoi(p))[0], /Ghi âm chưa gửi Gửi Bỏ$/); assert.match(await dong1(p, 'An Vật Tư'), /^Chưa gửi: Ghi âm 5:0\d/); await nhu(() => p.locator('#toast').innerText(), /Đã đủ 5 phút/); await ngu(200); assert.equal(hang(AN), undefined);
  await p.evaluate(async () => { self.CU = 1; (await import('/chung.js')).H.xetBan('ban-moi-hon'); }); await p.clock.fastForward(90_000); await ngu(150); await p.clock.fastForward(6000); await ngu(300); assert.equal(await p.evaluate(() => self.CU), 1, 'không tự tải lại');
  await p.locator('.ms>.hg [data-a=doihuy]').click(); await p.evaluate(() => document.activeElement.blur()); await p.clock.fastForward(60_000); await ngu(100); await p.clock.fastForward(6000); await doi(() => p.evaluate(() => !self.CU).catch(() => false)); assert.deepEqual(p.hoi, []); await dong(p);
});
test('ghi âm gửi hỏng: tải lên lỗi, rớt mạng lúc gửi, hay huỷ lúc còn chờ đều nằm lại trong cuộc là tin thoại, không mất, không thành tệp trong ô soạn', { skip }, async () => {
  sach(); const p = await mo(), LEN = '**/api/tailen?*', kem = () => p.locator('#kem .kt').count(), nut = a => p.locator(`.ms>.cho [data-a=${a}]`).click(), thoai = async () => JSON.parse((await doi(() => hang(AN))).x); await vao(p, 'An Vật Tư');
  // máy chủ không nhận tệp
  await p.route(LEN, r => r.fulfill({ status: 500, json: { loi: 'Ổ đĩa máy chủ đã đầy' } })); await ghi(p); await p.click('#ghiam [data-a=ghigui]'); await p.fill('#draft', 'câu đang gõ'); await p.locator('.ms>.hong').waitFor(); assert.deepEqual(await cuoi(p), ['0:00 0:01 Chưa gửi được: Ổ đĩa máy chủ đã đầy Gửi lại Bỏ']); assert.equal(await kem(), 0); assert.match(await dong1(p, 'An Vật Tư'), /^Chưa gửi được: Tin thoại/); await p.evaluate(() => { document.querySelector('.ms>.hong audio').preload = 'auto'; }); await doi(() => p.evaluate(() => document.querySelector('.ms>.hong audio').readyState > 0)); // còn nghe lại được
  // gửi lại: rớt mạng một nhịp thì tự thử tiếp như tệp khác, tệp lên rồi mà lệnh gửi hỏng thì tải lại trang vẫn còn
  await p.unroute(LEN); let lan = 0; await p.route(LEN, r => (lan++ ? r.continue() : r.abort())); await p.route(DUT, dut); await nut('doilai'); await nhu(async () => (await cuoi(p)).join(), /Mất mạng, đang thử lại/); await nhu(async () => (await cuoi(p)).join(), /^0:00 0:01 Chưa gửi được: Không nối được máy chủ/); assert.equal(lan, 2); assert.equal(await p.inputValue('#draft'), 'câu đang gõ');
  await ngu(800); await p.reload(); assert.deepEqual(p.hoi, []); await vao(p, 'An Vật Tư'); assert.match((await cuoi(p))[0], /^Tin thoại 0:01 Chưa gửi được: Không nối được máy chủ.* Gửi lại Bỏ$/); await p.unroute(DUT); A.hang.hoan = 30_000; await nut('doilai'); assert.equal((await thoai()).thoai, 1);
  // còn chờ mà bấm Huỷ: về lại thành ghi âm chưa gửi, bấm Gửi thì vẫn là tin thoại
  await nhu(async () => (await cuoi(p)).join(), /Gửi sau/); await nut('guihuy'); await nhu(async () => (await cuoi(p)).join(), /^Tin thoại 0:01 Ghi âm chưa gửi Gửi Bỏ$/); assert.equal(await kem(), 0); assert.equal(await p.inputValue('#draft'), 'câu đang gõ'); assert.match(await dong1(p, 'An Vật Tư'), /^Chưa gửi: Ghi âm 0:01/); K.q('DELETE FROM gui').run(); await nut('doilai'); assert.equal((await thoai()).thoai, 1);
  // bấm đúp Huỷ lúc đang tải lên: nút Bỏ hiện đúng chỗ vừa bấm, cú bấm thứ hai không được xoá mất đoạn ghi
  sach(); await vao(p, 'Bình Minh'); await p.route(LEN, () => {}); await ghi(p); await p.click('#ghiam [data-a=ghigui]'); await nhu(async () => (await cuoi(p)).join(), /Đang gửi Huỷ$/); await p.locator('.ms>.cho [data-a=doihuy]').dblclick(); await ngu(200); assert.match((await cuoi(p)).join(), CHUA); await ngu(700); await nut('doihuy'); assert.deepEqual(await cuoi(p), []); await p.unrouteAll({ behavior: 'ignoreErrors' });
  // máy chủ từ chối hẳn cũng không đưa ghi âm vào ô soạn
  sach(); await vao(p, 'Hồng Nhung'); await p.route(DUT, r => r.fulfill({ status: 400, json: { loi: 'Tin này chưa gửi được.' } })); await ghi(p); await p.click('#ghiam [data-a=ghigui]'); await nhu(async () => (await cuoi(p)).join(), /Chưa gửi được: Tin này chưa gửi được\. Gửi lại Bỏ$/); assert.equal(await kem(), 0); await dong(p);
});

test('mạng chậm: bấm ghi âm cho người vừa mở khi tin còn đang tải thì ghi tiếp, không bị cắt giữa câu', { skip }, async () => {
  sach(); const p = await mo(); await vao(p, 'An Vật Tư'); let cham = null; await p.route('**/api/conv?*', async r => { await cham; await r.continue(); }); let tha; cham = new Promise(ok => { tha = ok; });
  await dong2(p, 'Hồng Nhung').click(); await doi(() => p.evaluate(() => document.querySelector('#rows .it[aria-current]') && /40002/.test(location.hash))); await ghi(p, 300); tha(); await p.locator('.dh', { hasText: 'Hồng Nhung' }).waitFor(); await ngu(900); assert.equal(await micTat(p), false, 'đang nói mà micro tắt'); assert.equal(await p.locator('#ghiam').count(), 1); assert.deepEqual(await cuoi(p), []);
  A.hang.hoan = 30_000; await p.click('#ghiam [data-a=ghigui]'); assert.equal(JSON.parse((await doi(() => hang(NHUNG))).x).thoai, 1); assert.equal(hang(AN), undefined); await doi(() => micTat(p)); await dong(p);
});

test('bấm đúp Gửi trên thanh ghi âm: chỉ ghi âm đi, không gửi kèm 👍 hay câu đang gõ dở nằm ngay dưới nút đó', { skip }, async () => {
  sach(); for (const [w, nhap] of [[1366, ''], [390, 'câu gõ dở']]) {
    const p = await mo({ w }); await vao(p, 'An Vật Tư'); await p.fill('#draft', nhap); await ghi(p); const b = await p.locator('#ghiam [data-a=ghigui]').boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2, n = K.q('SELECT count(*) n FROM gui').get().n; await p.mouse.click(x, y); await ngu(150); await p.mouse.click(x, y); await doi(() => K.q('SELECT count(*) n FROM gui').get().n > n); await yen(); await ngu(200);
    assert.deepEqual([K.q('SELECT count(*) n FROM gui').get().n - n, await p.inputValue('#draft')], [1, nhap], `rộng ${w}`); await ngu(400); await p.click('#nutgui'); await doi(() => K.q('SELECT count(*) n FROM gui').get().n === n + 2); await dong(p); sach();
  }
});
test('bấm đúp nút Gửi của ô soạn: một tin, không kèm 👍 vì nút vừa đổi hình; bấm 👍 riêng thì vẫn đi', { skip }, async () => {
  sach(); const n = z.lenh.length; for (const w of [1366, 390]) {
    const p = await mo({ w }); await vao(p, 'An Vật Tư'); await p.fill('#draft', `Chào anh ${w}`); const b = await p.locator('#nutgui').boundingBox(), bam = () => p.mouse.click(b.x + b.width / 2, b.y + b.height / 2), dem = () => K.q('SELECT count(*) n FROM gui WHERE conv=?').get(AN).n, c = dem();
    await bam(); await ngu(200); await bam(); await doi(() => dem() > c); await ngu(300); assert.equal(dem(), c + 1, `rộng ${w}`); await ngu(500); await p.locator('#nutgui[data-a=like]').click(); await doi(() => dem() === c + 2); await yen(); await dong(p);
  } assert.deepEqual(daToi(n), ['Chào anh 1366', '/-strong', 'Chào anh 390', '/-strong']);
});
test('cất chữ gõ dở mà rớt mạng thì cất lại: tải lại trang không mất chữ, câu đã gửi không nằm lại trong ô soạn như chưa gửi', { skip }, async () => {
  sach(); const p = await mo({ gio: true }), n = z.lenh.length, trongKho = () => JSON.parse(K.q('SELECT x FROM nhapd WHERE conv=?').get(AN)?.x || '{}').chu || ''; await vao(p, 'An Vật Tư'); let hong = 1, vong = 0; await p.route('**/api/nhap', r => { vong++; return hong-- > 0 ? r.abort() : r.continue(); });
  await p.fill('#draft', 'Giá đợt này'); await doi(() => vong === 1); await ngu(150); await p.clock.fastForward(4100); await doi(trongKho); assert.deepEqual([vong, trongKho()], [2, 'Giá đợt này']);
  hong = 1; await p.click('#nutgui'); await doi(() => vong === 3); await ngu(150); await p.clock.fastForward(4100); await doi(() => !trongKho()); await yen(); assert.deepEqual(daToi(n), ['Giá đợt này']); await p.reload(); await vao(p, 'An Vật Tư'); assert.equal(await p.inputValue('#draft'), ''); await dong(p);
});
test('đồ chia sẻ từ app khác mà mất câu trả lời: sửa chữ rồi gửi thì câu mới vẫn đi; gửi nhiều nơi thì nơi sau vẫn nhận tệp, nơi đầu không nhận hai lần', { skip }, async () => {
  sach(); const p = await mo({ w: 390 }); let mat = 0; await p.route(DUT, async r => { if (mat-- > 0) { await r.fetch(); return r.abort(); } return r.continue(); });
  const bang = async (chu, tep, noi) => { await p.evaluate(async ([chu, tep]) => { const { guiMoi } = await import('/chuyen.js'), { dayLen } = await import('/tailen.js'), F = tep.map(t => new File(['bảng giá'], t)); let L; guiMoi({ chu, tep: F.map(f => ({ ten: f.name, size: f.size })), len: async () => L ??= await Promise.all(F.map(f => dayLen(f, { name: f.name }, () => {}))), dong: () => {} }); }, [chu, tep]); for (const t of noi) await p.locator('#ctds .chon', { hasText: t }).click(); }, bam = () => p.click('[data-a=ctgui]'), bao = re => nhu(() => p.locator('#toast').innerText(), re);
  mat = 1; const n = z.lenh.length; await bang('Giá 5 triệu', [], ['An Vật Tư']); await bam(); await bao(/^Chưa gửi được tới An Vật Tư/); await p.fill('#ctchu', 'Giá 6 triệu'); await bam(); await bao(/^Đang gửi tới An Vật Tư/); await yen(); assert.deepEqual(daToi(n), ['Giá 5 triệu', 'Giá 6 triệu']);
  mat = 1; await bang('', ['bang-gia.txt'], ['An Vật Tư', 'Bình Minh']); await bam(); await bao(/^Chưa gửi được tới An Vật Tư/); await bam(); await bao(/^Đang gửi tới An Vật Tư và Bình Minh/); await yen();
  assert.deepEqual(z.lenh.slice(n).filter(l => /\/msg$/.test(l[0])).map(l => `${l[1].fileName} tới ${l[1].toid}`), ['bang-gia.txt tới 40001', 'bang-gia.txt tới 40003']); await dong(p);
});
test('đăng xuất khi còn tin chưa gửi: hỏi trước, đồng ý thì mới bỏ', { skip }, async () => {
  sach(); const cu = ck; try {
    ck = (await goi('vao', { mk: 'mat-khau-thu' })).r.headers.get('set-cookie').split(';')[0]; const p = await mo(), ra = () => p.evaluate(async () => { (await import('/chung.js')).H.lenh('ra', ''); }); await vao(p, 'An Vật Tư'); await p.route(DUT, dut); await soan(p, 'Chưa đi được'); await p.locator('.ms>.hong').waitFor();
    await ra(); await nhu(() => p.locator('#toast').innerText(), /^Còn 1 tin chưa gửi ở máy này, đăng xuất là mất\./); assert.equal((await goi('state')).st, 200); assert.match((await cuoi(p))[0], /^Chưa đi được Chưa gửi được/);
    await p.locator('#toast button', { hasText: 'Vẫn đăng xuất' }).click(); await p.locator('#gate input[name=mk]').waitFor(); assert.equal(await p.evaluate(() => localStorage['mm.guido']), undefined); assert.equal((await goi('state')).st, 401); await dong(p);
  } finally { ck = cu; }
});

/* ---------- báo tin hỏng ---------- */
test('tin hỏng trong lúc đang ở cuộc khác: gọi đúng tên người nhận, bấm Mở là tới, dòng ngoài danh sách đỏ tới khi gửi lại được hay bấm Bỏ', { skip }, async () => {
  sach(); const p = await mo(), bang = () => p.locator('#toast').innerText(), tb = () => p.evaluate(() => self.TB); await vao(p, 'Hồng Nhung'); tuChoi('40002'); A.hang.hoan = 500; await soan(p, 'Chiều chị ghé kho nhé'); await vao(p, 'An Vật Tư'); await nhu(bang, /^Chưa gửi được tới Hồng Nhung: /); assert.deepEqual(await tb(), [], 'đang nhìn app thì khỏi hiện thông báo của máy'); await nhu(() => dong1(p, 'Hồng Nhung'), /^Chưa gửi được: Chiều chị ghé kho nhé/); assert.doesNotMatch(await dong1(p, 'An Vật Tư'), /Chưa gửi/);
  await p.locator('#toast button').click(); await p.locator('.dh', { hasText: 'Hồng Nhung' }).waitFor(); await nhu(async () => (await cuoi(p)).join(), /Chiều chị ghé kho nhé Chưa gửi được: .*Gửi lại Bỏ$/);
  // gửi lại mà vẫn hỏng thì vẫn đỏ, gửi lại được thì hết
  A.hang.hoan = 0; await p.locator('.ms>.hong [data-a=guilai]').click(); await ngu(500); await nhu(() => dong1(p, 'Hồng Nhung'), /^Chưa gửi được:/); tuChoi(); await p.locator('.ms>.hong [data-a=guilai]').click(); await yen(); await doi(async () => !/Chưa gửi/.test(await dong1(p, 'Hồng Nhung')));
  // app đang khuất: hiện thông báo của máy, bấm vào là mở đúng cuộc đó; máy chủ không nhận hay rớt mạng cũng báo như nhau
  await p.evaluate(() => { document.hasFocus = () => false; }); tuChoi('40002'); await soan(p, 'Lần hai'); await doi(async () => (await tb()).length === 1); await p.route(DUT, dut); await soan(p, 'Lần ba'); await doi(async () => (await tb()).length === 2); for (const t of await tb()) { assert.equal(t.t, 'Chưa gửi được tới Hồng Nhung'); assert.equal(t.u, `tin-${NHUNG}`); assert.ok(t.b); }
  // hai tin hỏng, bỏ một thì dòng còn đỏ, bỏ hết mới thôi
  assert.equal((await cuoi(p)).length, 2); await p.locator('.ms>.hong [data-a=doihuy]').click(); await ngu(400); assert.match(await dong1(p, 'Hồng Nhung'), /^Chưa gửi được: Lần hai/); await p.locator('.ms>.hong [data-a=guibo]').click(); await doi(async () => !/Chưa gửi/.test(await dong1(p, 'Hồng Nhung'))); assert.deepEqual(await cuoi(p), []); await dong(p);
});
test('tin hỏng là tệp hay ảnh cũng có viền đỏ như tin chữ; tin đã đi thì không', { skip }, async () => {
  sach(); den(BINH, 'Gửi giúp bảng giá'); const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFUlEQVR42mNk+M9Qz0AEYBxVSF+FABJADveWkH6oAAAAAElFTkSuQmCC', 'base64'), p = await mo({ w: 390 }); await vao(p, 'Bình Minh'); await p.route(DUT, dut); await soan(p, 'Tin chữ'); await doi(async () => (await p.locator('.ms>.hong').count()) === 1);
  for (const [n, L] of [[2, [{ name: 'bang-gia.txt', mimeType: 'text/plain', buffer: Buffer.from('bảng giá') }]], [3, ['a.png', 'b.png'].map(name => ({ name, mimeType: 'image/png', buffer: png }))]]) { await p.setInputFiles('#ftep', L); await doi(() => p.evaluate(k => !/%/.test(document.querySelector('#kem').innerText) && document.querySelectorAll('#kem .kt').length === k, L.length)); await p.click('#nutgui'); await doi(async () => (await p.locator('.ms>.hong').count()) === n); }
  const vien = o => o.evaluateAll(L => L.map(e => getComputedStyle(e).outlineStyle)); assert.deepEqual(await vien(p.locator('.ms>.hong .hang>:is(.bub,.file,.pics)')), ['solid', 'solid', 'solid']); const con = await vien(p.locator('.ms>.t:not(.hong) .bub')); assert.ok(con.length && con.every(v => v === 'none')); await dong(p); sach();
});
test('tin hỏng trong trò chuyện đang ẩn: màn hình và thông báo của máy không nói tên, không chép chữ', { skip }, async () => {
  sach(); const p = await mo(); await vao(p, 'An Vật Tư'); await p.evaluate(() => { document.hasFocus = () => false; }); tuChoi('40004'); A.hang.xep(KIN, { text: 'Chuyện riêng số 11' }); await nhu(() => p.locator('#toast').innerText(), /^Có tin chưa gửi được trong một trò chuyện đã ẩn\.$/); await doi(() => p.evaluate(() => self.TB.length === 1)); assert.deepEqual(await p.evaluate(() => self.TB), [{ t: 'Có tin chưa gửi được', b: 'Tin nằm trong một trò chuyện đã ẩn.', u: 'hopthu' }]); assert.doesNotMatch(await p.evaluate(() => document.body.innerText), /Người Trong Ẩn|Chuyện riêng/); await dong(p);
});
test('nhắc hẹn trong trò chuyện đang ẩn: thông báo của máy không nói tên, không chép lời trong tin, việc tự ghi thì vẫn đọc được', { skip }, async () => {
  sach(); const p = await mo(), r = K.q('SELECT r FROM msg WHERE conv=? ORDER BY r DESC LIMIT 1').get(KIN).r, them = (chu, conv, r) => K.q('INSERT INTO nv(chu,at,conv,r,ts) VALUES(?,?,?,?,1)').run(chu, Date.now() - 1000, conv, r); await doi(() => p.evaluate(() => self.NGHE)); /* đường báo tin chưa mở mà việc đã tới giờ thì trang không nhận được */ await p.evaluate(() => { document.hasFocus = () => false; }); them('Chuyện riêng số 12', KIN, r); them('Gọi lại lúc rảnh', KIN, null); them('Hỏi An giá cáp', AN, null);
  try { const viec = () => p.evaluate(() => self.TB.filter(t => /^Nhắc việc/.test(t.t))); /* thông báo tin mới của lúc dựng bài có khi tới sau */ await doi(async () => (await viec()).length === 3); const xep = l => l.sort((a, b) => (a.t < b.t ? -1 : 1)); /* ba thông báo hiện ra không theo thứ tự nào */ assert.deepEqual(xep(await viec()), xep([{ t: 'Nhắc việc: nhắc hẹn trong một trò chuyện đã ẩn', b: '', u: 'viec' }, { t: 'Nhắc việc: Gọi lại lúc rảnh', b: '', u: 'viec' }, { t: 'Nhắc việc: Hỏi An giá cáp', b: 'An Vật Tư', u: `tin-${AN}` }])); } finally { K.q('DELETE FROM nv').run(); await dong(p); }
});
/** Hộp thư giả: chỉ cần chỗ gửi, tuThu là câu từ chối */
let tuThu = ''; const coThu = async f => {
  K.q("INSERT INTO acc(id,kind,name,src,who) VALUES('m7','mail','kho@vidu.example','gia','kho@vidu.example')").run(); A.hop.m7 = { cfg: { user: 'kho@vidu.example', smtp: 'smtp.vidu.example' }, tt: { st: 'ok' }, gui: async (c, o) => { if (tuThu) throw new Error(tuThu); thuDi.push(o.thu?.sub || o.text); } };
  K.setConv({ acc: 'm7', zid: 'thu1', type: 2, name: 'Báo giá cáp' }); const r = K.add({ id: 'm7:thu1', conv: 'm7:2:thu1', ts: Date.now(), uid: 'lan@vidu.example', who: 'Lan Thiết Kế', self: 0, kind: 'mail', text: 'Xem giúp', x: { sub: 'Báo giá cáp', from: 'lan@vidu.example', mid: '<thu1@vidu.example>' } }, true);
  try { await f(r); } finally { tuThu = ''; delete A.hop.m7; for (const t of ['gui', 'msg']) K.q(`DELETE FROM ${t} WHERE conv LIKE 'm7:%'`).run(); K.q("DELETE FROM conv WHERE acc='m7'").run(); K.q('DELETE FROM thunhap').run(); K.q("DELETE FROM acc WHERE id='m7'").run(); }
}, thuDi = [];
test('thư trả lời gửi hỏng cũng có dấu ngoài danh sách; sửa rồi gửi lại thì hết đỏ, không còn bản cũ để gửi thành hai thư', async () => {
  await coThu(async r => {
    const CONV = 'm7:2:thu1', dau = async () => (await goi('convs?acc=m7')).j.convs.map(c => c.hong), doiSt = (id, st) => doi(() => A.hang.dong(id)?.st === st), thu = { acc: 'm7', toi: [{ ten: 'Lan Thiết Kế', dc: 'lan@vidu.example' }], sub: 'Re: Báo giá cáp', html: 'Em gửi chị bảng giá', tl: { r, kieu: 'tl' }, trich: false }; sach(); tuThu = 'Hộp thư từ chối';
    const nhanh = await goi('gui', { id: CONV, text: 'Đã nhận' }); assert.equal(nhanh.st, 200, nhanh.j.loi); await doiSt(nhanh.j.id, 'loi'); assert.deepEqual(await dau(), ['Đã nhận']); await goi('gui/bo', { id: nhanh.j.id }); assert.deepEqual(await dau(), [undefined]);
    const a = await goi('thu/gui', thu); assert.equal(a.st, 200, a.j.loi); await doiSt(a.j.id, 'loi'); assert.match((await dau())[0], /^Em gửi chị bảng giá/);
    // sửa mà chưa gửi thì còn đỏ, vì thư vẫn chưa đi
    await goi('thu/luu', { ...thu, id: a.j.nhap, html: 'Em gửi chị bảng giá mới' }); assert.match((await dau())[0], /^Em gửi chị bảng giá/); tuThu = ''; const b = await goi('thu/gui', { ...thu, id: a.j.nhap, html: 'Em gửi chị bảng giá mới' }); assert.equal(b.st, 200, b.j.loi); await doiSt(b.j.id, 'xong'); assert.deepEqual(await dau(), [undefined]); assert.equal((await goi('gui/lai', { id: a.j.id })).st, 400); assert.equal(thuDi.length, 1);
    // bấm Gửi lần nữa cho đúng bản nháp đã đi: máy chủ biết là thư cũ
    assert.equal((await goi('thu/gui', { ...thu, id: a.j.nhap })).st, 410); assert.equal(thuDi.length, 1);
  });
});
test('kho của bản cũ: thư hỏng đã gửi lại được từ Thư nháp thì khởi động lên không đỏ, thư còn nháp thì vẫn đỏ', async () => {
  await coThu(async () => {
    sach(); const them = (nhap, x = {}) => Number(K.q("INSERT INTO gui(conv,text,at,st,x,err) VALUES('m7:2:thu1',?,?,'loi',?,'mất mạng')").run(`Thư ${nhap}`, Date.now() - 6 * 864e5, JSON.stringify({ thu: { nhap, toi: [], ...x } })).lastInsertRowid), nhap = (id, gui) => K.q("INSERT INTO thunhap(id,acc,luc,gui,x) VALUES(?,'m7',1,?,'{\"tep\":[]}')").run(id, gui);
    const daDi = them('a'), con = them('b'), dangSua = them('c'), hong1 = them('d'), hong2 = them('d'); nhap('b', con); nhap('c', 0); nhap('d', hong2); const chu = Number(K.q("INSERT INTO gui(conv,text,at,st,err) VALUES('m7:2:thu1','Trả lời nhanh',?,'loi','mất mạng')").run(Date.now()).lastInsertRowid);
    new Thu({ kho: K, hang: A.hang, hop: A.hop }); assert.deepEqual([daDi, con, dangSua, hong1, hong2, chu].map(i => A.hang.dong(i).st), ['huy', 'loi', 'loi', 'huy', 'loi', 'loi']); assert.equal((await goi('gui/lai', { id: daDi })).st, 400);
  });
});
test('thư mới soạn, bấm Gửi thì tới máy chủ mà mất câu trả lời: bấm Gửi lần nữa cũng chỉ một thư đi', { skip }, async () => {
  await coThu(async () => {
    sach(); await goi('set', { gui: true }); const n = thuDi.length, p = await mo(); let vong = 0; await p.route('**/api/thu/gui', async r => { if (vong++) return r.continue(); await r.fetch(); await r.abort(); });
    await p.evaluate(async () => (await import('/chung.js')).H.lenh('thumoi', '')); await p.locator('#thtoi').fill('lan@vidu.example'); await p.keyboard.press('Enter'); await p.fill('#thsub', 'Bảng khối lượng'); await p.locator('#thn').click(); await p.keyboard.type('Em gửi chị'); await p.click('[data-a=thgui]'); await nhu(() => p.locator('#toast').innerText(), /Không nối được máy chủ/); await doi(() => thuDi.length === n + 1); await yen();
    await p.click('[data-a=thgui]'); await nhu(() => p.locator('#toast').innerText(), /đã gửi/); assert.equal(vong, 2); await yen(); assert.deepEqual(thuDi.slice(n), ['Bảng khối lượng']);
    // viết thêm sau lần đó: bản nháp không còn nên thư đang viết là thư khác, phải hỏi rồi mới gửi thành thư thứ hai
    await Promise.all([p.waitForResponse(r => /thu\/luu/.test(r.url()) && r.status() === 410), p.locator('#thn').click().then(() => p.keyboard.type(' nhé'))]); await p.click('[data-a=thgui]'); await nhu(() => p.locator('#toast').innerText(), /^Thư này đã gửi được trước lúc rớt mạng/); await yen(); assert.equal(thuDi.length, n + 1, 'chưa hỏi mà đã gửi thành thư thứ hai'); await p.locator('#toast button', { hasText: 'Vẫn gửi' }).click(); await doi(() => thuDi.length === n + 2); await yen();
    await p.evaluate(async () => (await import('/chung.js')).H.lenh('thumoi', '')); await p.locator('#thtoi').fill('lan@vidu.example'); await p.keyboard.press('Enter'); await p.locator('#thn').click(); await p.keyboard.type('Em gửi chị');
    // thư bị từ chối lúc app đang khuất: câu báo trong trang có nút mở lại thư, máy cũng hiện thông báo
    await p.evaluate(() => { document.hasFocus = () => false; }); tuThu = 'Hộp thư từ chối'; A.hang.hoan = 400; await Promise.all([p.waitForResponse(/thu\/luu/), p.fill('#thsub', 'Bảng khối lượng 2')]); await ngu(100); await p.click('[data-a=thgui]'); await nhu(() => p.locator('#toast').innerText(), /^Chưa gửi được thư tới lan@vidu.example: Hộp thư từ chối/); assert.deepEqual(await p.evaluate(() => self.TB.map(t => t.t)), ['Chưa gửi được tới lan@vidu.example']); await dong(p);
  });
});
