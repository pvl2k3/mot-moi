// Tài khoản và đăng nhập: đăng nhập lại Zalo và mail, quét nhầm nick, mã ứng dụng Telegram, chọn nick, lời mời kết bạn, đổi mật khẩu, đăng xuất.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { dung } from '../server.mjs';

const br = await (async () => { try { return await createRequire(import.meta.url)('playwright').chromium.launch(); } catch { return null; } })(), skip = br ? false : 'máy này không có playwright hoặc chưa tải Chromium cho nó';
const ngu = ms => new Promise(r => setTimeout(r, ms)), doi = async (f, ms = 6000) => { const t = Date.now(); for (;;) { const r = await f(); if (r) return r; if (Date.now() - t > ms) throw new Error(`đợi quá lâu: ${f}`); await ngu(25); } };
let A, U, ck, data, K; const N1 = '70001', N2 = '70002', N3 = '70003', ANH = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64').toString('base64');
const goi = async (k, b) => { const r = await fetch(`${U}/api/${k}`, { method: b === undefined ? 'GET' : 'POST', headers: { cookie: ck || '', ...(b === undefined ? {} : { 'content-type': 'application/json', 'x-mm': '1' }) }, body: b === undefined ? undefined : JSON.stringify(b) }); return { st: r.status, j: await r.json().catch(() => null), r }; };
const acc = async id => (await goi('state')).j.accs.find(a => a.id === id), tt = async id => (await acc(id))?.tt || {};

/* ---- Zalo giả: Z.quet là lần quét kế tiếp, Z.vao là câu trả lời khi đăng nhập bằng phiên cũ ---- */
const TEN = { [N1]: 'Nam Công Trình', [N2]: 'Nam Văn Phòng', [N3]: 'Hồng Nhung' }, Z = { quet: { uid: N1 }, vao: null, lanVao: 0, hoi: [], moi: {}, api: {} };
const nickGia = uid => { const L = new EventEmitter(); Object.assign(L, { start: () => { L.emit('connected'); }, stop() {}, requestOldMessages() {}, requestOldReactions() {} }); return (Z.api[uid] = {
  getOwnId: () => uid, listener: L, fetchAccountInfo: async () => ({ profile: { displayName: TEN[uid] } }), getAllFriends: async () => [{ userId: `${uid}1`, displayName: `Bạn của ${TEN[uid]}` }, { userId: `${uid}2`, displayName: `Khách của ${TEN[uid]}` }], getAllGroups: async () => ({ gridVerMap: {} }), mmToi: async () => `${uid}9`,
  getFriendRecommendations: async () => { Z.hoi.push(uid); return { recommItems: (Z.moi[uid] || []).map(u => ({ dataInfo: { recommType: 2, userId: u, displayName: `Người ${u}`, recommInfo: { message: 'Kết bạn nhé' }, recommTime: Date.now() } })) }; }, getSentFriendRequest: async () => ({}), getUserInfo: async () => ({ changed_profiles: {} }) }); };
const huyLoi = () => Object.assign(new Error('Aborted'), { name: 'ZaloApiLoginQRAborted' });
const zalo = async () => ({ LoginQRCallbackEventType: { QRCodeGenerated: 0, QRCodeExpired: 1, QRCodeScanned: 2, QRCodeDeclined: 3, GotLoginInfo: 4 }, Zalo: class {
  loginQR(_, cb) { const q = Z.quet; return new Promise((ok, ko) => {
    const abort = () => ko(huyLoi()), a = { abort }; cb({ type: 0, data: { image: ANH }, actions: a });
    if (q.kieu === 'han') return void setTimeout(() => cb({ type: 1, data: null, actions: a }), 20); if (q.kieu === 'tc') return void setTimeout(() => cb({ type: 3, data: {}, actions: a }), 20); if (q.kieu === 'im') return;
    setTimeout(() => { cb({ type: 2, data: { display_name: TEN[q.uid] }, actions: a }); cb({ type: 4, data: { cookie: [{ key: `c${q.uid}` }], imei: 'i', userAgent: 'u' } }); ok(nickGia(q.uid)); }, 20);
  }); }
  async login({ cookie }) { Z.lanVao++; if (Z.vao === 'tc') throw Object.assign(new Error('Đăng nhập thất bại'), { name: 'ZcaApiError' }); return nickGia(cookie[0].key.slice(1)); }
} });
const quet = async (id, q) => { Z.quet = q; return goi('zalo/qr', { acc: id, hieu: true }); };
const noi = async (id, uid) => { await quet(id, { uid }); await doi(async () => (await tt(id)).st === 'ok'); await doi(() => K.conv(`${id}:0:${uid}1`)); };
/** Hai Zalo đang chạy, để bài nào cũng thử riêng được */
const caHai = async () => { for (const [id, uid] of [['z1', N1], ['z2', N2]]) { Z.vao = null; if ((await tt(id)).st !== 'ok') await noi(id, uid); } };

/* ---- mail giả ---- */
const M = { mk: 'mat-khau-moi', lan: 0, tamTu: 0 };
const taoMail = async c => { M.lan++; if (M.tamTu > 0) { M.tamTu--; throw Object.assign(new Error('x'), { authenticationFailed: true }); } if (c.pass !== M.mk) throw Object.assign(new Error('x'), { authenticationFailed: true }); const m = new EventEmitter(); return Object.assign(m, { usable: true, close() { this.usable = false; this.emit('close'); }, logout: async () => {}, list: async () => [{ path: 'INBOX' }], mailboxOpen: async () => ({ uidValidity: 1n, exists: 0, uidNext: 1 }), search: async () => [], fetchOne: async () => null }); };

/* ---- Telegram giả: chỉ nhận mã ứng dụng 111222 ---- */
let mangHong = false; const tgGia = (_, u) => ({ connect: async () => { if (mangHong) throw new Error('TIMEOUT'); }, disconnect: async () => {}, destroy: async () => {}, checkAuthorization: async () => false, addEventHandler() {},
  async signInUser(ma, { onError, phoneCode }) { if (ma.apiId !== 111222) { await onError(Object.assign(new Error('API_ID_INVALID'), { errorMessage: 'API_ID_INVALID' })); throw new Error('AUTH_USER_CANCEL'); } await phoneCode(true); },
  async signInUserWithQrCode(ma, o) { return this.signInUser(ma, { ...o, phoneCode: async () => { await o.qrCode({ token: Buffer.from('ab'), expires: Date.now() / 1000 + 30 }); await new Promise(() => {}); } }); } });

before(async () => {
  data = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-tk-')); A = await dung({ data, bot: '', port: 0, tele: null, batTele: false, claude: { co: false }, log: () => {}, nen: false, zalo, mail: { tao: taoMail }, tg: { tao: tgGia, nghi: 0, env: {} } }); K = A.kho; U = `http://127.0.0.1:${A.port}`; await A.xong;
  ck = (await goi('vao', { mk: 'mat-khau-thu' })).r.headers.get('set-cookie').split(';')[0]; await goi('set', { gui: true }); for (const n of Object.values(A.nick)) Object.assign(n, { nghiAnh: 5, nghiNhom: 5, nghiVao: [10, 10, 10, 10] });
});
after(async () => { await br?.close(); await A?.tat(); if (data) fs.rmSync(data, { recursive: true, force: true }); });

const trang = async (w = 1280, h = 780, them = {}, truoc = null) => { const cham = w < 900, c = await br.newContext({ viewport: { width: w, height: h }, hasTouch: cham, isMobile: cham, serviceWorkers: 'block', locale: 'vi-VN', timezoneId: 'Asia/Ho_Chi_Minh', ...them }), [n, v] = ck.split('='); if (truoc) await c.addInitScript(truoc); await c.addCookies([{ name: n, value: v, url: U }]); const p = await c.newPage(); p.setDefaultTimeout(6000); p.loi = []; p.on('pageerror', e => p.loi.push(e.message)); return p; };
const mo = async (muc, cho, ...a) => { const p = await trang(...a); await p.goto(`${U}/#${muc}`); await p.waitForSelector(cho); return p; };
const lenh = (p, a, v) => p.evaluate(async ([a, v]) => (await import('/chung.js')).H.lenh(a, v), [a, v]);
const dong = async p => { assert.deepEqual(p.loi, []); await p.context().close(); };

test('47: đóng bảng mã QR là về như cũ, hết hạn thì nói hết hạn, từ chối thật mới nói từ chối', async () => {
  await quet('z1', { kieu: 'im' }); await doi(async () => (await tt('z1')).anh); await goi('zalo/huy', { acc: 'z1' }); await doi(async () => (await tt('z1')).st === 'chua'); assert.equal((await tt('z1')).loi, undefined);
  await quet('z1', { kieu: 'han' }); await doi(async () => (await tt('z1')).st === 'loi'); assert.match((await tt('z1')).loi, /hết hạn/); await goi('zalo/huy', { acc: 'z1' }); assert.equal((await tt('z1')).st, 'chua', 'đóng bảng báo hết hạn thì không để lại dòng đỏ');
  await quet('z1', { kieu: 'tc' }); await doi(async () => (await tt('z1')).st === 'loi'); assert.match((await tt('z1')).loi, /từ chối/); await goi('zalo/huy', { acc: 'z1' });
  A.nick.z1.nghiQR = 40; await quet('z1', { kieu: 'han' }); await doi(async () => (await tt('z1')).st === 'loi'); await doi(async () => (await tt('z1')).st === 'chua'); delete A.nick.z1.nghiQR;
  assert.equal(typeof A.nick.z1.tuChoi, 'function', 'tên trùng thì chuyển tiếp ghi âm hỏng theo'); assert.equal(A.nick.z1.tuChoi({ code: 1, message: 'x' }, 'ghi âm'), null);
  await quet('z1', { kieu: 'im' }); await doi(async () => (await tt('z1')).anh); goi('zalo/huy', { acc: 'z1' }); await goi('zalo/qr', { acc: 'z1', hieu: true }); await doi(async () => (await tt('z1')).anh, 7000); await goi('zalo/huy', { acc: 'z1' }); await doi(async () => (await tt('z1')).st === 'chua');
});

test('12: quét nhầm nick khác thì dừng trước khi ghi, thôi thì phiên cũ chạy tiếp, hoặc nối vào ô riêng', async () => {
  await noi('z1', N1); const cfg = K.q("SELECT cfg FROM acc WHERE id='z1'").get().cfg, so = () => K.q("SELECT count(*) n FROM conv WHERE acc='z1'").get().n; await ngu(60); const n = so();
  Z.vao = 'tc'; await goi('zalo/lai', { acc: 'z1' }); await doi(async () => (await tt('z1')).can === 'qr'); assert.match((await tt('z1')).loi, /quét mã QR lại/);
  await quet('z1', { uid: N2 }); const t = await doi(async () => { const t = await tt('z1'); return t.khac && t; }); assert.deepEqual(t.khac, { ten: TEN[N2], cu: TEN[N1] }); assert.equal(t.st, 'loi'); assert.equal(K.get('z1.uid'), N1); assert.equal(K.q("SELECT cfg FROM acc WHERE id='z1'").get().cfg, cfg, 'phiên cũ còn nguyên'); assert.equal(so(), n);
  await goi('zalo/huy', { acc: 'z1' }); const s = await tt('z1'); assert.equal(s.can, 'qr'); assert.equal(s.khac, undefined); assert.equal((await goi('zalo/khac', { acc: 'z1' })).st, 409);
  Z.vao = null; await goi('zalo/lai', { acc: 'z1' }); await doi(async () => (await tt('z1')).st === 'ok');
  // Phiên cũ đang tự nối lại dở mà mở mã rồi đóng: phải nối tiếp
  const L = Z.api[N1].listener; L.emit('disconnected'); L.emit('closed', 1006, ''); assert.equal((await tt('z1')).st, 'dut'); await quet('z1', { kieu: 'im' }); await doi(async () => (await tt('z1')).anh); await goi('zalo/huy', { acc: 'z1' }); await doi(async () => (await tt('z1')).st === 'ok');
  await quet('z1', { uid: N2 }); await doi(async () => (await tt('z1')).khac); const r = await goi('zalo/khac', { acc: 'z1' }); assert.equal(r.j.acc, 'z2'); await doi(async () => (await tt('z2')).st === 'ok'); assert.equal((await tt('z1')).st, 'ok', 'phiên nick cũ vẫn chạy'); assert.equal(K.get('z2.uid'), N2); assert.equal(K.get('z1.uid'), N1); assert.equal(K.conv(`z1:0:${N2}1`), undefined);
  await quet('z1', { uid: N1 }); await doi(async () => (await tt('z1')).st === 'ok');
});

test('75: máy chủ mail từ chối tạm thì tự thử lại; sai mật khẩu thật thì thử vài lần rồi dừng, có Nối lại', async () => {
  const h = A.hop.m1; h.nghiTC = [20, 20, 20]; assert.equal((await goi('mail', { acc: 'm1', hang: 'khac', user: 'toi@vidu.example', pass: M.mk, host: 'imap.vidu.example', smtp: 'smtp.vidu.example', sport: '587', thang: '36' })).st, 200); await doi(async () => (await tt('m1')).st === 'ok');
  M.tamTu = 2; h.x.close(); h.dungLai(); h.chay(); await doi(async () => (await tt('m1')).st === 'dut'); await doi(async () => (await tt('m1')).st === 'ok'); assert.equal(M.tamTu, 0);
  M.mk = 'mat-khau-khac'; M.lan = 0; h.dungLai(); h.chay(); await doi(async () => (await tt('m1')).st === 'loi'); assert.equal(M.lan, 4); assert.equal((await tt('m1')).can, 'mk'); await ngu(120); assert.equal(M.lan, 4, 'dừng hẳn, không gõ hoài');
  await goi('zalo/lai', { acc: 'm1' }); await doi(() => M.lan === 5); await doi(async () => (await tt('m1')).st === 'loi'); await ngu(100); assert.equal(M.lan, 5, 'mỗi lần bấm chỉ thử một lượt');
  const c = (await goi('mail/cu?acc=m1')).j; assert.deepEqual(c, { hang: 'khac', user: 'toi@vidu.example', thang: 36, host: 'imap.vidu.example', smtp: 'smtp.vidu.example', sport: 587 }); assert.equal((await goi('mail', { acc: 'm1', hang: 'khac', user: 'nguoikhac@vidu.example', pass: M.mk, host: 'imap.vidu.example' })).st, 400);
});

test('12: nút Đăng nhập lại ở Hôm nay, Cài đặt, khung chat; mail điền sẵn địa chỉ', { skip }, async () => {
  if ((await tt('z1')).st === 'ok') { Z.vao = 'tc'; await goi('zalo/lai', { acc: 'z1' }); await doi(async () => (await tt('z1')).can === 'qr'); }
  K.setConv({ acc: 'm1', zid: 'thu1', type: 2, name: 'Báo giá cáp' }); K.add({ id: 'm1:a', conv: 'm1:2:thu1', ts: Date.now() - 6e4, uid: 'an@vidu.example', who: 'An Vật Tư', self: 0, kind: 'mail', text: 'Gửi báo giá', x: { sub: 'Báo giá cáp', from: 'an@vidu.example', to: [] } }, true);
  for (const w of [390, 1280]) { const q = await mo('tin-m1:2:thu1', '#tts .lk', w); assert.deepEqual(await q.locator('#tts .lk').allInnerTexts(), ['Đăng nhập lại', 'Nối lại'], `khung thư ${w}`); await dong(q); }
  const p = await mo('homnay', '#td button'); for (const id of ['z1', 'm1']) assert.deepEqual(await p.locator(`#td [data-v=${id}]`).allInnerTexts(), ['Đăng nhập lại', 'Nối lại'], id);
  const cu = p.viewportSize(); await p.setViewportSize({ width: 360, height: 740 }); assert.ok(await p.evaluate(() => [...document.querySelectorAll('#td p:has(.b)')].every(e => e.querySelector('.b').getBoundingClientRect().top >= e.querySelector('.warn').getBoundingClientRect().bottom)), 'màn hẹp: nút đứng hàng dưới câu báo'); await p.setViewportSize(cu);
  await p.locator('#td [data-a=noi][data-v=m1]').click(); await p.waitForSelector('#dlgh'); const f = p.locator('form[data-f=mail]'); await doi(async () => await f.locator('[name=user]').inputValue() === 'toi@vidu.example'); assert.equal(await f.locator('[name=host]').inputValue(), 'imap.vidu.example'); assert.equal(await f.locator('[name=thang]').inputValue(), '36'); assert.equal(await p.evaluate(() => document.activeElement.name), 'pass');
  await f.locator('[name=pass]').fill(M.mk); await f.locator('button.p').click(); await doi(async () => (await tt('m1')).st === 'ok'); await doi(async () => !await p.locator('#td [data-v=m1]').count()); assert.equal(await p.locator('#dlg[open]').count(), 0);
  await p.evaluate(() => { location.hash = 'caidat'; }); await p.waitForSelector('.set .opt.tk'); assert.deepEqual(await p.locator('.set .opt.tk button[data-v=z1]').allInnerTexts().then(l => l.slice(0, 3)), ['Đăng nhập lại', 'Nối lại', 'Ngắt']);
  await p.evaluate(h => { location.hash = h; }, `tin-z1:0:${N1}1`); await p.waitForSelector('#tts .lk'); assert.deepEqual(await p.locator('#tts .lk').allInnerTexts(), ['Đăng nhập lại', 'Nối lại']); await p.locator('#tts [data-a=noi]').click(); assert.match(await p.locator('#dlg').innerText(), /Đăng nhập lại Zalo Nam Công Trình[\s\S]*đúng nick Nam Công Trình/);
  Z.quet = { uid: N3 }; await p.locator('#dlg [data-a=qr]').click(); await p.waitForSelector('#dlg [data-a=nickkhac]'); assert.match(await p.locator('#dlg').innerText(), /Hồng Nhung[\s\S]*Nam Công Trình/); await p.locator('#dlg .row.wrap [data-a=dong]').click(); await doi(async () => !(await tt('z1')).khac); assert.equal(K.get('z1.uid'), N1);
  Z.vao = null; await p.locator('#tts [data-a=noilai]').click(); await doi(async () => (await tt('z1')).st === 'ok'); await doi(async () => !await p.locator('#tts .lk').count()); await dong(p);
});

test('12: đã ngắt thì nút dưới khung chat mở bảng nối, không phải nút bấm không ra gì', { skip }, async () => {
  await caHai(); await goi('ngat', { acc: 'z2' }); const p = await mo(`tin-z2:0:${N2}1`, '#tts .lk'); assert.match(await p.locator('#tts').innerText(), /đang ngắt/); await p.locator('#tts .lk').click(); await p.waitForSelector('#dlg [data-a=qr]'); await dong(p); await noi('z2', N2);
});

test('13: mã ứng dụng Telegram chỉ cất khi Telegram nhận, sai thì gõ lại được', { skip }, async () => {
  const p = await mo('caidat', '[data-a=themtk][data-v=tele]'); await p.locator('[data-a=themtk][data-v=tele]').click(); await p.locator('[data-a=telekieu][data-v=sdt]').click(); const f = p.locator('form[data-f=televao]');
  const dien = async (id, sdt) => { await f.locator('[name=id]').fill(id); await f.locator('[name=hash]').fill('a'.repeat(32)); await f.locator('[name=sdt]').fill(sdt); await f.locator('button.p').click(); };
  await dien('999888', '0901234567'); await p.waitForSelector('#dlg p.warn:not([hidden])'); assert.match(await p.locator('#dlg').innerText(), /không đúng/); assert.equal(await f.locator('[name=id]').inputValue(), '999888'); assert.equal(await f.locator('[name=sdt]').inputValue(), '0901234567', 'số điện thoại không bị xoá trắng'); assert.equal(K.get('tg.api') ?? null, null);
  mangHong = true; await dien('111222', '0901234567'); await doi(async () => /kết nối/.test((await goi('state')).j.accs.find(a => a.kind === 'tele')?.tt.loi || '')); await doi(async () => await f.locator('[name=id]').inputValue().catch(() => '') === '111222'); assert.equal(K.get('tg.api') ?? null, null); mangHong = false;
  await f.locator('button.p').click(); await p.waitForSelector('form[data-f=telema]'); assert.equal(K.get('tg.api').id, '111222'); assert.equal((await goi('state')).j.ung, true); await p.locator('[data-a=telehuy]').click(); await p.waitForSelector('form[data-f=televao]'); assert.equal(await f.locator('[name=id]').count(), 0, 'mã đúng rồi thì khỏi hỏi lại'); await dong(p);
});

test('44: có hai Zalo thì bảng ghi rõ nick đang dùng và đổi được, giữ chữ đã gõ', { skip }, async () => {
  await caHai(); const p = await mo(`tin-z1:0:${N1}1`, '#draft'), chon = () => p.locator('#dlg .nick1 [aria-pressed=true]>span:nth-child(2)').innerText(), kia = () => p.locator('#dlg .nick1 [aria-pressed=false]');
  await lenh(p, 'vaonhom'); assert.equal(await chon(), 'Nam Công Trình'); await p.locator('#dlg [name=link]').fill('https://zalo.me/g/abc123'); await kia().click(); assert.equal(await chon(), 'Nam Văn Phòng'); assert.equal(await p.locator('#dlg form').getAttribute('data-v'), 'z2'); assert.equal(await p.locator('#dlg [name=link]').inputValue(), 'https://zalo.me/g/abc123');
  await lenh(p, 'themban'); assert.equal(await p.locator('#dlg .nick1 button').count(), 2);
  await lenh(p, 'taonhom'); await p.waitForSelector('#ctds .chon'); assert.ok(!/Cloud/.test(await p.locator('#ctds').innerText()), 'Cloud của tôi không phải là người'); await p.locator('#cnten').fill('Nhóm Kho'); await p.locator('#ctds .chon', { hasText: 'Bạn của Nam Công Trình' }).click(); assert.match(await p.locator('#cnn').innerText(), /1 người/);
  await kia().click(); await p.waitForSelector('#ctds .chon'); assert.match(await p.locator('#ctds').innerText(), /Bạn của Nam Văn Phòng/); assert.equal(await p.locator('#cnten').inputValue(), 'Nhóm Kho'); assert.equal(await p.locator('#cnn').innerText(), '', 'người của nick kia thì bỏ'); await dong(p);
});

test('45, 46: lời mời thật mới báo, máy chủ nhớ số chưa xem, mở đúng nick, không hỏi thêm Zalo', { skip }, async () => {
  await caHai(); const L1 = Z.api[N1].listener, L2 = Z.api[N2].listener, bao = (L, type, data, isSelf = false) => L.emit('friend_event', { type, data, threadId: typeof data === 'string' ? data : data.toUid, isSelf }), so = async id => (await acc(id)).lmoi; Z.hoi.length = 0;
  const p = await mo('homnay', '#nav-danhba'), nghe = () => p.locator('#toast').innerText().catch(() => ''); await ngu(300);
  bao(L1, 0, `${N1}5`); bao(L1, 1, `${N1}5`); bao(L1, 2, { fromUid: N1, toUid: `${N1}5` }, true); bao(L1, 3, { fromUid: N1, toUid: `${N1}5` }, true); bao(L1, 4, { fromUid: `${N1}5`, toUid: N1 }); bao(L1, 6, `${N1}5`, true); bao(L1, 7, `${N1}5`, true); await ngu(400); assert.ok(!/kết bạn/.test(await nghe()), await nghe()); assert.equal(await so('z1'), undefined);
  Z.moi[N2] = ['880011', '880022']; bao(L2, 2, { fromUid: '880011', toUid: N2, message: 'chào' }); bao(L2, 2, { fromUid: '880022', toUid: N2 }); bao(L2, 2, { fromUid: '880022', toUid: N2 }); bao(L2, 2, { fromUid: '880033', toUid: N2 }); bao(L2, 3, { fromUid: '880033', toUid: N2 }); await doi(async () => /mời kết bạn/.test(await nghe())); assert.equal(await so('z2'), 2); assert.equal(Z.hoi.length, 0, 'chưa ai mở thì không hỏi Zalo');
  const q = await mo('hopthu', '#rows .it', 390); await doi(async () => await q.locator('.top [data-a=themmoi]').getAttribute('data-n') === '2'); await q.locator('.top [data-a=themmoi]').click(); assert.match(await q.locator('#menu').innerText(), /Lời mời kết bạn \(2\)/); await q.locator('#menu [data-a=loimoi]').click(); await q.waitForSelector('#dlg [data-a=bannhan]'); assert.match(await q.locator('#dlg .nick1 [aria-pressed=true]').innerText(), /Nam Văn Phòng/); assert.equal(await q.locator('#dlg [data-a=bannhan]').count(), 2); assert.equal(await so('z2'), undefined, 'xem rồi thì thôi nhắc'); await doi(async () => !await p.locator('#nav-danhba b').count()); await dong(q);
  bao(L2, 2, { fromUid: '880022', toUid: N2 }); await doi(async () => await p.locator('#nav-danhba b').innerText().catch(() => '') === '1'); await p.locator('#nav-danhba').click(); await p.waitForSelector('.dbl .dem'); assert.match(await p.locator('.dbm [data-a=dbacc][aria-pressed=true]').innerText(), /Nam Công Trình/); await p.locator('.dbl [data-v=loimoi]').click(); await p.waitForSelector('.dbc [data-a=dbviec]'); assert.match(await p.locator('.dbm [data-a=dbacc][aria-pressed=true]').innerText(), /Nam Văn Phòng/); await doi(async () => !await p.locator('.dbl .dem').count());
  bao(L1, 2, { fromUid: '880044', toUid: N1 }); assert.equal(await so('z1'), 1); bao(L1, 5, {}, true); assert.equal(await so('z1'), undefined, 'xem trên điện thoại rồi'); await dong(p);
});

test('53: trên điện thoại nói trước là phải quét từ máy khác', { skip }, async () => {
  for (const [w, co] of [[390, true], [1280, false]]) { const p = await mo('caidat-taikhoan', '.set', w); await lenh(p, 'noi', 'z2'); await p.waitForSelector('#dlg [data-a=qr]'); assert.equal(/mở app này trên máy tính hay máy khác/.test(await p.locator('#dlg').innerText()), co, `${w}`); await dong(p); }
});

test('68: lời mời vào nhóm và tắt thông báo ghi cả ngày', { skip }, async () => {
  await caHai(); const N = 864e5; Z.api[N1].getGroupInviteBoxList = async () => ({ invitations: [5, 1, -1].map((n, i) => ({ groupInfo: { groupId: `9900${i}`, name: `Nhóm ${n}`, totalMember: 3 }, inviterInfo: { dName: 'An' }, expiredTs: Date.now() + n * N })) });
  K.q('UPDATE conv SET tat=? WHERE id=?').run(Date.now() + 5 * N, `z1:0:${N1}1`); const p = await mo('danhba', '.dbl'); await lenh(p, 'dbacc', 'z1'); await lenh(p, 'dbmuc', 'moinhom'); await p.waitForSelector('.dbc .moi'); const l = await p.locator('.dbc .moi .sm').allInnerTexts(); assert.match(l[0], /, hết hạn \d\d:\d\d (Thứ|Chủ).* \d+\/\d+/); assert.match(l[1], /hết hạn \d\d:\d\d ngày mai/); assert.match(l[2], /đã hết hạn Hôm qua/);
  await p.evaluate(h => { location.hash = h; }, `tin-z1:0:${N1}1`); await p.waitForSelector('#cot .n4'); assert.match(await p.locator('#cot').innerText(), /Tắt thông báo tới \d\d:\d\d (Thứ|Chủ)/); await dong(p);
});

test('71: đăng xuất máy khác thì trang Cài đặt đứng yên', { skip }, async () => {
  for (let i = 0; i < 7; i++) await fetch(`${U}/api/vao`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-mm': '1' }, body: JSON.stringify({ mk: 'mat-khau-thu' }) });
  const p = await mo('caidat-baomat', '[data-a=bophien]'), n = await p.locator('[data-a=bophien]').count(); await p.locator('#maydn summary').click(); await p.evaluate(() => [...document.querySelectorAll('[data-a=bophien]')].at(-1).scrollIntoView({ block: 'center' })); const cu = await p.evaluate(() => document.querySelector('#cdp').scrollTop); assert.ok(cu > 100, `${cu}`); await p.locator('[data-a=bophien]').last().click(); await doi(async () => await p.locator('[data-a=bophien]').count() === n - 1); await ngu(150); assert.equal(await p.locator('#maydn details').evaluate(e => e.open), true, 'phần đang mở vẫn mở'); const moi = await p.evaluate(() => document.querySelector('#cdp').scrollTop); assert.ok(Math.abs(moi - cu) < 120, `${cu} -> ${moi}`); await dong(p);
});

test('52: đổi mật khẩu phải gõ hai lần giống nhau, xem được chữ', { skip }, async () => {
  const p = await mo('caidat-baomat', '[data-a=doimk]'); await p.locator('[data-a=doimk]').click(); const f = p.locator('form[data-f=mk]'); await f.locator('[name=cu]').fill('mat-khau-thu'); await f.locator('[name=moi]').fill('mat-khau-thu-2'); await f.locator('[name=moi2]').fill('mat-khau-thu-22'); await f.locator('button.p').click(); await f.locator('.warn:not([hidden])').waitFor(); assert.match(await f.locator('.warn').innerText(), /chưa giống nhau/);
  assert.equal(await f.locator('[name=moi]').getAttribute('type'), 'password'); await f.locator('[data-a=xemmk]').click(); assert.equal(await f.locator('[name=moi]').getAttribute('type'), 'text'); assert.equal(await f.locator('[name=moi2]').getAttribute('type'), 'text');
  await f.locator('[name=moi2]').fill('mat-khau-thu-2'); await f.locator('button.p').click(); await doi(async () => !await p.locator('#dlg[open]').count()); assert.equal((await goi('vao', { mk: 'mat-khau-thu-2' })).st, 200); assert.equal((await goi('vao', { mk: 'mat-khau-thu' })).st, 401); await dong(p);
});

test('70: đăng xuất không báo mất kết nối, hỏng mạng thì ở lại, vào lại thì đăng ký thông báo lại', { skip }, async () => {
  const dk = () => { // trình duyệt giả có sẵn đường đẩy
    localStorage['mm.bao'] = localStorage['mm.day'] = '1'; Object.defineProperty(Notification, 'permission', { get: () => 'granted' }); const sub = { endpoint: 'https://fcm.googleapis.com/x', options: { applicationServerKey: new Uint8Array() }, toJSON: () => ({ endpoint: 'https://fcm.googleapis.com/x' }), unsubscribe: async () => {} }, r = { pushManager: { getSubscription: async () => null, subscribe: async () => sub } };
    Object.defineProperty(navigator, 'serviceWorker', { value: { register: async () => r, ready: Promise.resolve(r), getRegistration: async () => r, addEventListener() {} } }); self.PushManager ??= function () {};
    new MutationObserver(() => { const t = document.querySelector('#toast')?.innerText; if (t) (self.CAU ??= []).push(t); }).observe(document, { subtree: true, childList: true, characterData: true });
  };
  const moi = (await fetch(`${U}/api/vao`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-mm': '1' }, body: JSON.stringify({ mk: (await goi('vao', { mk: 'mat-khau-thu-2' })).st === 200 ? 'mat-khau-thu-2' : 'mat-khau-thu' }) })).headers.get('set-cookie').split(';')[0], giu = ck; ck = moi;
  const p = await trang(1280, 780, {}, dk); let day = 0, chan = false; await p.route('**/api/day', r => (r.request().method() === 'POST' ? (day++, r.fulfill({ json: { ok: true } })) : r.continue())); await p.route('**/api/ra', async r => { if (chan) return r.abort(); await ngu(200); await r.continue(); }); await p.goto(`${U}/#caidat-baomat`); await p.waitForSelector('[data-a=ra]'); await doi(() => day === 1);
  chan = true; await p.locator('.set [data-a=ra]').click(); await ngu(300); assert.equal(await p.locator('#app').isVisible(), true); assert.equal((await goi('nv', { chu: 'Việc thử đường báo' })).st, 200); chan = false; await p.evaluate(() => { self.CAU = []; });
  await p.locator('.set [data-a=ra]').click(); await p.waitForSelector('#gate form[data-f=vao]'); await ngu(400); assert.ok(!(await p.evaluate(() => self.CAU || [])).some(x => /Mất kết nối/.test(x))); assert.equal(day, 1);
  ck = giu; const mk = (await goi('vao', { mk: 'mat-khau-thu-2' })).st === 200 ? 'mat-khau-thu-2' : 'mat-khau-thu'; await p.locator('#gate [name=mk]').fill(mk); await p.locator('#gate button.p').click(); await p.waitForSelector('#app:not([hidden])'); await doi(() => day === 2); await dong(p);
});

test('47: đang mở mã QR mà đường cũ đổi tình trạng thì đóng bảng mã là theo tình trạng mới', async () => {
  const im = async () => { await quet('z1', { kieu: 'im' }); await doi(async () => (await tt('z1')).anh); }, L = () => Z.api[N1].listener; await caHai(); await goi('zalo/lai', { acc: 'z1' }); await doi(async () => (await tt('z1')).st === 'ok');
  // Nơi khác mở Zalo Web giành mất phiên: không được tự giành lại
  let n = Z.lanVao; await im(); L().emit('disconnected', 3000); L().emit('closed', 3000, ''); await goi('zalo/huy', { acc: 'z1' }); await ngu(80); let t = await tt('z1'); assert.equal(t.st, 'dut'); assert.equal(t.tay, true); assert.match(t.loi, /không tự giành lại/); assert.equal(Z.lanVao, n);
  await goi('zalo/lai', { acc: 'z1' }); await doi(async () => (await tt('z1')).st === 'ok');
  // Đường cũ tự thông lại: giữ nguyên đường đó, không đăng nhập thêm lần nữa
  n = Z.lanVao; const l = L(); l.emit('disconnected', 1006); l.emit('closed', 1006, ''); await im(); l.emit('connected'); await goi('zalo/huy', { acc: 'z1' }); await ngu(80); assert.equal((await tt('z1')).st, 'ok'); assert.equal(Z.lanVao, n); assert.equal(A.nick.z1.api.listener, l);
  // Máy khác bấm Nối lại, hay ngắt, trong lúc bảng mã còn mở
  await im(); await goi('zalo/lai', { acc: 'z1' }); await goi('zalo/huy', { acc: 'z1' }); await doi(async () => (await tt('z1')).st === 'ok');
  A.nick.z1.nghiQR = 40; L().emit('disconnected', 1006); L().emit('closed', 1006, ''); await quet('z1', { uid: N2 }); await doi(async () => /đang nối trong app/.test((await tt('z1')).loi)); await doi(async () => (await tt('z1')).st === 'ok'); delete A.nick.z1.nghiQR;
  await im(); await goi('ngat', { acc: 'z1' }); await goi('zalo/huy', { acc: 'z1' }); await doi(async () => (await tt('z1')).st === 'chua');
});

test('75: mật khẩu mail đang sai thì mở thư cũ không gõ thêm lần nào nữa', async () => {
  const h = A.hop.m1; h.nghiTC = [5, 5, 5]; h.ngat(); M.mk = 'mk-1'; assert.equal((await goi('mail', { acc: 'm1', hang: 'khac', user: 'toi@vidu.example', pass: 'mk-1', host: 'imap.vidu.example', smtp: 'smtp.vidu.example', sport: '587' })).st, 200); await doi(async () => (await tt('m1')).st === 'ok'); assert.equal(await h.phu(async () => 1), 1); h.dongPhu();
  await ngu(80); M.mk = 'mk-2'; h.dungLai(); h.chay(); await doi(async () => (await tt('m1')).st === 'loi'); const n = M.lan; for (let i = 0; i < 3; i++) await assert.rejects(h.phu(async () => 1), /từ chối đăng nhập/); assert.equal(M.lan, n);
  M.mk = 'mk-1'; await goi('zalo/lai', { acc: 'm1' }); await doi(async () => (await tt('m1')).st === 'ok'); assert.equal(await h.phu(async () => 1), 1);
});

test('12: việc lấy tin cũ kết thúc sau khi Zalo đòi quét lại thì nút Đăng nhập lại vẫn còn', async () => {
  await caHai(); Z.vao = 'tc'; await goi('zalo/lai', { acc: 'z1' }); await doi(async () => (await tt('z1')).can === 'qr'); A.nick.z1.datDB({ hong: true, db: 'Đứt giữa chừng.' }); const t = await tt('z1'); assert.equal(t.can, 'qr'); assert.equal(t.st, 'loi'); assert.equal(t.db, 'Đứt giữa chừng.'); A.nick.z1.ttDB = null; await caHai();
});

test('12: Microsoft 365 đăng nhập lại: mã hiện yên, nhận mã thì chạy, bỏ dở thì phiên cũ tự nối tiếp', async () => {
  const h = A.hop.m1, F = h.fetchFn, MS = { rt: false, ma: 'authorization_pending', rs: 0 }, ma = '11111111-2222-3333-4444-555555555555'; h.ngat(); h.nghiTC = [60, 60, 60, 60, 60, 60, 60, 60]; const mk = M.mk; M.mk = undefined;
  h.fetchFn = async (u, o) => { const b = o.body; if (/devicecode/.test(u)) return Response.json({ device_code: 'd', user_code: 'ABCD-1234', verification_uri: 'https://vidu.example/ma', interval: 0.02, expires_in: MS.het ?? 60 }); if (b.get('grant_type') === 'refresh_token') { MS.rs++; return Response.json(MS.rt ? { access_token: 'a', refresh_token: 'r1', expires_in: 3600 } : { error: 'invalid_grant' }); } return Response.json(MS.ma ? { error: MS.ma } : { access_token: 'a', refresh_token: 'r0', expires_in: 3600 }); };
  const lay = () => goi('mail', { acc: 'm1', hang: 'microsoft', user: 'toi@vidu.example', client: ma, tenant: '' });
  assert.equal((await lay()).st, 200); assert.equal((await tt('m1')).ma, 'ABCD-1234'); MS.ma = ''; await doi(async () => (await tt('m1')).st === 'ok');
  // Phiên cũ bị từ chối tạm, đang tự thử lại: hiện mã thì mã phải nằm yên, bỏ dở thì phiên cũ nối tiếp
  await ngu(80); h.at = null; h.dungLai(); h.chay(); await doi(async () => (await tt('m1')).st === 'dut'); MS.ma = 'authorization_pending'; MS.het = 0.4; await lay(); const n = MS.rs; await ngu(200); assert.equal((await tt('m1')).st, 'ma'); assert.equal(MS.rs, n); MS.rt = true; await doi(async () => (await tt('m1')).st === 'ok');
  await ngu(80); h.ngat(); h.fetchFn = F; M.mk = mk;
});

test('47: hai máy cùng mở bảng mã QR, máy này đóng thì máy kia không nằm lại với mã đã chết', { skip }, async () => {
  await goi('ngat', { acc: 'z1' }); Z.quet = { kieu: 'im' }; const p = await mo('caidat', '#app'), q = await mo('caidat', '#app', 390, 844); await lenh(p, 'qr', 'z1'); await p.waitForSelector('#qri'); await lenh(q, 'qr', 'z1'); await q.waitForSelector('#qri');
  await p.keyboard.press('Escape'); await doi(async () => (await tt('z1')).st === 'chua'); await q.locator('dialog', { hasText: 'thôi ở máy khác' }).waitFor(); assert.equal(await q.locator('#qri').count(), 0);
  await q.locator('dialog [data-a=noi]').click(); await q.locator('dialog [data-a=qr]').click(); await q.waitForSelector('#qri'); await dong(p); await dong(q); await goi('zalo/huy', { acc: 'z1' }); await caHai();
});
