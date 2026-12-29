// Thư đọc, xoá, báo rác ở app thì hộp mail thật cũng vậy, và ngược lại
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { simpleParser } from 'mailparser';
import { dung } from '../server.mjs';

const T0 = Date.parse('2026-12-20T02:00:00Z'), S = '\\Seen', doi = async (f, ms = 6000) => { for (const h = Date.now() + ms; Date.now() < h;) { if (await f()) return; await new Promise(r => setTimeout(r, 25)); } throw new Error(`Đợi không thấy: ${f}`); };
const T = (id, tu, sub, them = []) => Buffer.from([`From: ${tu}`, `Subject: ${sub}`, 'To: toi@gmail.com', `Message-ID: <${id}@ban>`, ...them, 'MIME-Version: 1.0', 'Content-Type: text/plain; charset=utf-8', '', `Nội dung ${id}`].join('\r\n'));
/** Máy chủ mail giả: mỗi mục giữ [số, thư, cờ], dời thì sang số mới như thật */
const HOP = { INBOX: [[1, T('a1', 'Lan <lan@b.example>', 'Bao gia'), new Set()], [2, T('b1', 'Hung <hung@c.example>', 'Hop'), new Set()], [3, T('c1', 'Shop <shop@d.example>', 'Khuyen mai'), new Set()]], Sent: [[1, T('a2', 'toi@gmail.com', 'Re: Bao gia', ['In-Reply-To: <a1@ban>', 'References: <a1@ban>']), new Set([S])]], Trash: [], Spam: [] };
const so = { INBOX: 3, Sent: 1, Trash: 0, Spam: 0 }, noi = new Set(), ghi = []; let hong = 0;
const may = () => { let mo = 'INBOX', chiDoc = true; const lay = f => { const u = new Set(String(f).split(',').map(Number)); return HOP[mo].filter(x => u.has(x[0])); }; const x = Object.assign(new EventEmitter(), {
  usable: true, close() { this.usable = false; noi.delete(this); this.emit('close'); }, logout: async () => {}, list: async () => [{ path: 'INBOX' }, { path: 'Sent', specialUse: '\\Sent' }, { path: 'Trash', specialUse: '\\Trash' }, { path: 'Spam', specialUse: '\\Junk' }],
  mailboxOpen: async function (f, o) { mo = f; chiDoc = !!o?.readOnly; return this.mailbox = { path: f, uidValidity: 1n, exists: HOP[f].length, uidNext: so[f] + 1 }; },
  search: async q => HOP[mo].filter(m => (!q.uid || m[0] >= Number(q.uid.split(':')[0])) && (!q.header || m[1].toString().includes(q.header['message-id']))).map(m => m[0]),
  fetchOne: async u => { const m = lay(u)[0]; return m && { uid: m[0], size: m[1].length, source: m[1], internalDate: new Date(T0 + m[0] * 1000), flags: new Set(m[2]) }; },
  async *fetch(l) { for (const m of l.includes(':') ? HOP[mo] : lay(l)) { const p = await simpleParser(m[1]); yield { uid: m[0], size: m[1].length, flags: new Set(m[2]), envelope: { from: p.from.value, messageId: p.messageId } }; } },
  messageFlagsAdd: async (l, c) => { assert.equal(chiDoc, false); if (hong) { hong--; throw new Error('rớt mạng'); } for (const m of lay(l)) for (const k of c) m[2].add(k); ghi.push(['+', mo, l]); return true; },
  messageFlagsRemove: async (l, c) => { assert.equal(chiDoc, false); for (const m of lay(l)) for (const k of c) m[2].delete(k); ghi.push(['-', mo, l]); return true; },
  messageMove: async (l, d) => { assert.equal(chiDoc, false); const uidMap = new Map(); for (const m of lay(l)) { const u = ++so[d]; uidMap.set(m[0], u); HOP[d].push([u, m[1], m[2]]); HOP[mo].splice(HOP[mo].indexOf(m), 1); } ghi.push(['>', mo, d, l]); return { path: mo, destination: d, uidMap }; },
}); noi.add(x); return x; };
const danh = () => { for (const x of noi) x.emit('flags', {}); };
let A, U, ck, data; const goi = async (k, b) => { const r = await fetch(`${U}/api/${k}`, { method: b === undefined ? 'GET' : 'POST', headers: { cookie: ck || '', ...(b === undefined ? {} : { 'content-type': 'application/json', 'x-mm': '1' }) }, body: b === undefined ? undefined : JSON.stringify(b) }); return { st: r.status, j: await r.json().catch(() => null), r }; };
const cuoc = id => A.kho.q('SELECT c.* FROM conv c JOIN msg m ON m.conv=c.id WHERE m.id=?').get(`m1:<${id}@ban>`), coS = (f, id) => { const m = HOP[f].find(m => m[1].includes(`<${id}@ban>`)); return m ? m[2].has(S) : null; };
before(async () => {
  data = fs.mkdtempSync(path.join(os.tmpdir(), 'mmdoi-')); A = await dung({ data, port: 0, bot: '', tele: null, claude: { co: false }, log: () => {}, mail: { tao: async () => may(), choCat: 20, nghiBu: 1 } }); U = `http://127.0.0.1:${A.port}`; const r = await goi('vao', { mk: 'mat-khau-thu' }); ck = r.r.headers.get('set-cookie').split(';')[0]; await goi('set', { gui: true });
  assert.equal((await goi('mail', { acc: 'm1', hang: 'google', user: 'toi@gmail.com', pass: 'a' })).st, 200); await doi(() => A.kho.q("SELECT count(*) n FROM msg WHERE kind='mail'").get().n === 4 && A.hop.m1.buXong); A.kho.q('UPDATE conv SET unread=1').run();
});
after(async () => { await A.tat(); fs.rmSync(data, { recursive: true, force: true }); });

test('đọc ở app thì hộp mail cũng thành đã đọc; đánh dấu chưa đọc thì ngược lại; rớt mạng thì làm lại', async () => {
  const c = cuoc('a1'); assert.equal((await goi('conv', { id: c.id, doc: true })).st, 200); await doi(() => coS('INBOX', 'a1') === true); assert.equal(coS('INBOX', 'b1'), false);
  await doi(() => !Object.keys(A.kho.get('mail.cx:m1') || {}).length); await goi('conv', { id: c.id, chuadoc: true }); await doi(() => coS('INBOX', 'a1') === false); assert.equal(cuoc('a1').unread, 1);
  hong = 1; await goi('conv', { id: c.id, doc: true }); await doi(() => hong === 0); await new Promise(r => setTimeout(r, 60)); assert.equal(coS('INBOX', 'a1'), false); assert.ok(A.kho.get('mail.cx:m1')[c.id]); danh(); await doi(() => coS('INBOX', 'a1') === true);
});
test('đọc ở Gmail thì app thôi báo chưa đọc, thư khác giữ nguyên', async () => {
  assert.equal(cuoc('b1').unread, 1); HOP.INBOX.find(m => m[0] === 2)[2].add(S); danh(); await doi(() => cuoc('b1').unread === 0); assert.equal(cuoc('c1').unread, 1);
});
test('xoá thư: cả thư đến lẫn thư đi vào Thùng rác, app cất vào Lưu trữ; hoàn tác thì về đúng chỗ', async () => {
  const c = cuoc('a1'), r = await goi('maildoi', { id: c.id, toi: 'rac' }); assert.equal(r.st, 200); assert.equal(r.j.n, 2); assert.equal(coS('INBOX', 'a1'), null); assert.equal(coS('Sent', 'a2'), null); assert.equal(HOP.Trash.length, 2); assert.ok(cuoc('a1').an > 0);
  assert.equal((await goi(`conv?id=${encodeURIComponent(c.id)}`)).j.conv.rac, 'rac'); const v = await goi('maildoi', { id: c.id, toi: 've' }); assert.equal(v.j.n, 2); assert.notEqual(coS('INBOX', 'a1'), null); assert.notEqual(coS('Sent', 'a2'), null); assert.equal(HOP.Trash.length, 0); assert.equal(cuoc('a1').an, 0);
  danh(); await new Promise(r => setTimeout(r, 300)); assert.equal(A.kho.q("SELECT count(*) n FROM msg WHERE kind='mail'").get().n, 4); await goi('conv', { id: c.id, chuadoc: true }); await doi(() => coS('INBOX', 'a1') === false);
});
test('báo thư rác vào mục Thư rác; thư đã bị xoá hẳn thì báo rõ, không giả vờ đã làm', async () => {
  const c = cuoc('c1'); assert.equal((await goi('maildoi', { id: c.id, toi: 'spam' })).j.n, 1); assert.equal(HOP.Spam.length, 1); HOP.Spam.length = 0; const v = await goi('maildoi', { id: c.id, toi: 've' }); assert.equal(v.st, 200); assert.equal(v.j.n, 0); assert.equal(cuoc('c1').an, 0);
  assert.equal((await goi('maildoi', { id: c.id, toi: 'rac' })).st, 409); assert.equal((await goi('maildoi', { id: c.id, toi: 'x' })).st, 400); assert.equal((await goi('maildoi', { id: 'm1:2:khongco', toi: 'rac' })).st, 400);
});
test('đánh dấu đã đọc hết cả hộp mail rồi hoàn tác', async () => {
  A.kho.q("UPDATE conv SET unread=1 WHERE id=?").run(cuoc('b1').id); HOP.INBOX.find(m => m[0] === 2)[2].delete(S); const r = await goi('dochet', { acc: 'm1' }); assert.ok(r.j.n >= 2); await doi(() => coS('INBOX', 'b1') && coS('INBOX', 'a1')); await goi('dochet', { lai: r.j.cu }); await doi(() => coS('INBOX', 'b1') === false); assert.equal(cuoc('b1').unread, 1);
});
test('tắt gửi: đọc, đánh dấu, dời thư không đụng vào hộp mail thật; dấu chưa đọc giữ tới lúc bật lại', async () => {
  const c = cuoc('b1'), id = c.id; await doi(() => !Object.keys(A.kho.get('mail.cx:m1') || {}).length); HOP.INBOX.find(m => m[1].includes('<a1@ban>'))[2].add(S); A.kho.q('UPDATE conv SET unread=0 WHERE id=?').run(cuoc('a1').id); await goi('set', { gui: false }); const cu = JSON.stringify(Object.entries(HOP).map(([k, l]) => [k, l.map(m => [m[0], [...m[2]]])])), nguyen = () => JSON.stringify(Object.entries(HOP).map(([k, l]) => [k, l.map(m => [m[0], [...m[2]]])])) === cu;
  assert.equal(coS('INBOX', 'b1'), false); assert.equal((await goi('conv', { id, doc: true })).st, 200); assert.equal(cuoc('b1').unread, 0); assert.equal((await goi('dochet', { acc: 'm1' })).st, 200); const r = await goi('maildoi', { id, toi: 'rac' }); assert.equal(r.st, 403); assert.match(r.j.loi, /^Đang tắt gửi tin/); assert.equal(cuoc('b1').an, 0); danh(); await new Promise(r => setTimeout(r, 200)); assert.ok(nguyen()); assert.equal(cuoc('b1').unread, 0);
  assert.equal((await goi('conv', { id: cuoc('a1').id, chuadoc: true })).st, 200); danh(); await new Promise(r => setTimeout(r, 200)); assert.ok(nguyen()); assert.equal(cuoc('a1').unread, 1, 'lần đồng bộ sau không gỡ dấu vừa đánh'); assert.equal(coS('INBOX', 'a1'), true); await goi('set', { gui: true }); danh(); await doi(() => coS('INBOX', 'a1') === false);
});
