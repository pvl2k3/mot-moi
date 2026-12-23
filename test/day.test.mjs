import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { goiKin } from '../lib/day.mjs';
import { dung } from '../server.mjs';

const un = s => Buffer.from(s, 'base64url'), hk = (m, g, t, n) => Buffer.from(crypto.hkdfSync('sha256', g, m, t, n)), ngu = ms => new Promise(r => setTimeout(r, ms));
/** Máy nhận giả: có khoá riêng nên mở được tin, giống trình duyệt */
const may = (n, host = 'fcm.googleapis.com') => { const e = crypto.createECDH('prime256v1'); e.generateKeys(); const auth = crypto.randomBytes(16); return { sub: { endpoint: `https://${host}/fcm/send/${n}`, keys: { p256dh: e.getPublicKey('base64url'), auth: auth.toString('base64url') } }, mo(b) { const muoi = b.subarray(0, 16), kia = b.subarray(21, 86), goc = hk(auth, e.computeSecret(kia), Buffer.concat([Buffer.from('WebPush: info\0'), e.getPublicKey(), kia]), 32), d = crypto.createDecipheriv('aes-128-gcm', hk(muoi, goc, 'Content-Encoding: aes128gcm\0', 16), hk(muoi, goc, 'Content-Encoding: nonce\0', 12)); d.setAuthTag(b.subarray(-16)); const t = Buffer.concat([d.update(b.subarray(86, -16)), d.final()]); assert.equal(t.at(-1), 2); return JSON.parse(t.subarray(0, -1)); } }; };
let A, U, tam, st = 201; const gui = [];
const P = (k, b, ck) => fetch(`${U}/api/${k}`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-mm': '1', ...(ck ? { cookie: ck } : {}) }, body: JSON.stringify(b) }), vao = async h => (await fetch(`${U}/api/vao`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-mm': '1', ...h }, body: '{"mk":"mat-khau-thu"}' })).headers.get('set-cookie'), doi = async f => { const t = Date.now(); while (!f()) { if (Date.now() - t > 4000) throw new Error('đợi quá lâu: ' + f); await ngu(15); } };
before(async () => { tam = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-day-')); A = await dung({ data: tam, bot: '', port: 0, tele: null, claude: { co: false }, log: () => {}, nen: false, nhip: 40, day: { nghi: [20, 20], goi: async (u, o) => { gui.push([u, o]); const s = typeof st === 'function' ? st(u) : st; return { ok: s < 300, status: s }; } } }); U = `http://127.0.0.1:${A.port}`; });
after(async () => { await A.tat(); fs.rmSync(tam, { recursive: true, force: true }); });

test('mã hoá đúng theo ví dụ trong RFC 8291', () => {
  const b = goiKin('When I grow up, I want to be a watermelon', { p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', auth: 'BTBZMqHH6r4Tts7J_aSIgg' }, { rieng: un('yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw'), muoi: un('DGv6ra1nlYgDCS1FRnbzlw') });
  assert.equal(b.toString('base64url'), 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');
});
test('bật, nhận việc tới giờ, đang mở app thì không đẩy, đăng xuất thì thôi', async () => {
  const ck = (await vao()).split(';')[0], m = may('a'), khoa = (await (await fetch(`${U}/api/day`, { headers: { cookie: ck } })).json()).khoa; assert.equal(un(khoa).length, 65); assert.equal((await P('day', { may: m.sub })).status, 401);
  for (const x of [{ ...m.sub, endpoint: 'https://127.0.0.1/a' }, { ...m.sub, endpoint: 'https://evil.com/fcm.googleapis.com/' }, { ...m.sub, endpoint: 'https://fcm.googleapis.com.evil.com/a' }, { ...m.sub, endpoint: 'http://fcm.googleapis.com/a' }, { ...m.sub, keys: { p256dh: 'aa', auth: 'bb' } }, null]) assert.equal((await P('day', { may: x }, ck)).status, 400); assert.equal(gui.length, 0);
  st = 500; assert.equal((await P('day', { may: m.sub }, ck)).status, 502); st = 201; gui.length = 0; assert.equal((await P('day', { may: m.sub }, ck)).status, 200); assert.equal(m.mo(gui[0][1].body).t, 'Đã bật thông báo');
  const [, t, k] = /^vapid t=([^,]+), k=(.+)$/.exec(gui[0][1].headers.authorization), [h, c, s] = t.split('.'), nd = JSON.parse(un(c)); assert.equal(k, khoa); assert.equal(nd.aud, 'https://fcm.googleapis.com'); assert.ok(nd.exp - Date.now() / 1000 < 86400); const x = un(khoa); assert.ok(crypto.verify('sha256', Buffer.from(`${h}.${c}`), { key: crypto.createPublicKey({ key: { kty: 'EC', crv: 'P-256', x: x.subarray(1, 33).toString('base64url'), y: x.subarray(33).toString('base64url') }, format: 'jwk' }), dsaEncoding: 'ieee-p1363' }, un(s)));
  gui.length = 0; const v = await (await P('nv', { chu: 'Gọi Kho Cáp', ghi: 'Hỏi giá cáp', at: Date.now() + 120 }, ck)).json(); await doi(() => gui.length); assert.deepEqual(m.mo(gui[0][1].body), { t: 'Tới giờ: Gọi Kho Cáp', b: 'Hỏi giá cáp', u: 'viec', k: `nv${v.id}`, nv: v.id }); assert.ok(!gui[0][1].body.includes('Kho Cáp'));
  gui.length = 0; const dong = new AbortController(), r = await fetch(`${U}/api/nghe`, { headers: { cookie: ck }, signal: dong.signal }); await P('nv', { chu: 'Đang mở', at: Date.now() + 80 }, ck); await ngu(300); assert.equal(gui.length, 0); dong.abort(); await r.body?.cancel().catch(() => {}); await ngu(50);
  st = u => (gui.length < 2 ? 503 : 201); await P('nv', { chu: 'Mạng chập chờn', at: Date.now() + 80 }, ck); await doi(() => gui.length === 2); await ngu(80); assert.equal(gui.length, 2); st = 201;
  gui.length = 0; await P('ra', {}, ck); assert.equal(await A.day.gui({ t: 'x' }), 0); assert.equal(gui.length, 0); assert.equal(A.kho.q('SELECT count(*) n FROM day').get().n, 0);
});
test('máy đã gỡ thì bỏ, dịch vụ chê thì giữ mà không gửi dồn; đăng nhập lại thì theo phiên mới', async () => {
  const c1 = (await vao()).split(';')[0], c2 = (await vao()).split(';')[0], a = may('b'), b = may('c', 'web.push.apple.com'); await P('day', { may: a.sub }, c1); await P('day', { may: b.sub }, c2); gui.length = 0; st = u => (u.includes('apple') ? 403 : 410); await A.day.gui({ t: 'x' }); assert.equal(gui.length, 2); assert.deepEqual(A.kho.q('SELECT ep FROM day').all().map(d => d.ep), [b.sub.endpoint]); st = 201;
  gui.length = 0; await P('day', { may: b.sub, thu: false }, c1); assert.equal(gui.length, 0); await P('ra', {}, c2); assert.equal(await A.day.gui({ t: 'y' }), 1); await P('day/bo', { ep: b.sub.endpoint }, c1); assert.equal(await A.day.gui({ t: 'z' }), 0);
});
