// Thư lạ cố ý viết cho nặng hoặc hỏng: app không được đứng, không được mất thư, và mỗi thư chỉ tính một lần.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import { dung } from '../server.mjs';
import { chuThu, locThu, sachChu } from '../lib/loc-thu.mjs';
import { docThu } from '../lib/tho-thu.mjs';
import { tachCu } from '../public/trichcu.js';

const day = (n, s) => s.repeat(Math.ceil(n / s.length)), dau = (n, sub, kieu = 'text/html; charset=utf-8') => `From: "Người Lạ" <la@b.example>\r\nTo: toi@a.example\r\nSubject: ${sub}\r\nMessage-ID: <n${n}@b.example>\r\nDate: Sun, 20 Dec 2026 02:00:00 +0000\r\nMIME-Version: 1.0\r\nContent-Type: ${kieu}\r\n`;
const thu = (n, sub, html) => Buffer.from(`${dau(n, sub)}Content-Transfer-Encoding: base64\r\n\r\n${Buffer.from(html).toString('base64').replace(/.{76}/g, '$&\r\n')}\r\n`);
const doi = async (f, ms = 30000) => { for (const h = Date.now() + ms; Date.now() < h;) { if (await f()) return; await new Promise(r => setTimeout(r, 20)); } throw new Error(`Đợi không thấy: ${f}`); };
const HOP = [[1, thu(1, 'Thu thuong', '<p>Chào anh</p>')]], NHAT = [], MAY = []; let A, U, ck, data;
const may = () => { const m = Object.assign(new EventEmitter(), { usable: true, close() { this.usable = false; this.emit('close'); }, logout: async () => {}, list: async () => [{ path: 'INBOX' }], async *fetch(l) { for (const [u, b] of HOP) if (l.split(',').includes(String(u))) yield { uid: u, size: b.length, envelope: { messageId: `<n${u}@b.example>` }, flags: new Set() }; }, mailboxOpen: async function (f) { this.mailbox = { path: f }; return { uidValidity: 1n, exists: HOP.length, uidNext: HOP.at(-1)[0] + 1 }; }, search: async q => HOP.map(x => x[0]).filter(u => !q.uid || u >= Number(q.uid.split(':')[0])), fetchOne: async u => { const b = HOP.find(x => x[0] === Number(u))[1]; return { uid: Number(u), size: b.length, source: b, internalDate: new Date(Date.parse('2026-12-20T02:00:00Z') + Number(u) * 1000), flags: new Set() }; } }); MAY.push(m); return m; };
const dong = n => A.kho.q('SELECT m.r,m.conv,m.ts,m.uid,m.who,m.text,m.x,c.name,c.unread FROM msg m JOIN conv c ON c.id=m.conv WHERE m.id=?').get(`m1:<n${n}@b.example>`), den = async (...L) => { HOP.push(...L); for (const m of MAY) m.emit('exists'); await doi(() => A.kho.get('mail:m1:INBOX')?.hi >= HOP.at(-1)[0]); };
/** Luồng chính bị giữ lâu nhất bao nhiêu mili giây trong lúc làm việc f */
const dung1 = async f => { let lau = 0, t = performance.now(); const h = setInterval(() => { const n = performance.now(); lau = Math.max(lau, n - t); t = n; }, 5); try { await f(); await new Promise(r => setTimeout(r, 30)); return lau; } finally { clearInterval(h); } };
before(async () => {
  data = fs.mkdtempSync(path.join(os.tmpdir(), 'mmnang-')); A = await dung({ data, port: 0, bot: '', tele: null, claude: { co: false }, log: (...a) => NHAT.push(a.join(' ')), mail: { tao: async () => may(), choCat: 20, nghiBu: 1 } }); U = `http://127.0.0.1:${A.port}`;
  const goi = (k, b) => fetch(`${U}/api/${k}`, { method: 'POST', headers: { cookie: ck || '', 'content-type': 'application/json', 'x-mm': '1' }, body: JSON.stringify(b) }); ck = (await goi('vao', { mk: 'mat-khau-thu' })).headers.get('set-cookie').split(';')[0]; await goi('mail', { acc: 'm1', hang: 'google', user: 'toi@a.example', pass: 'a' }); await doi(() => dong(1));
});
after(async () => { await A.tat(); fs.rmSync(data, { recursive: true, force: true }); });

const NANG = {
  'link lồng link': n => day(n / 2, '<div><a href="https://x.example/1"><b>x</b>') + day(n / 4, '</a></div>'), 'khung lồng khung': n => day(n / 2, '<div>') + 'x' + day(n / 2, '</div>'), 'bảng lồng bảng': n => `${day(n, '<table><tr><td>')}x`, 'trích lồng trích': n => day(n, '<blockquote type="cite"><div>a'), 'thẻ không đóng': n => day(n, '<p>a'), 'nhiều dòng trống rồi trích': n => `a${day(n, '<br>')}<blockquote>b</blockquote>`,
  'mã kiểu mở mà không đóng': n => `<style>${day(n, 'url( ')}</style>x`, 'chú thích mở mà không đóng': n => `<style>${day(n, '/*')}</style>x`, 'phông chữ mở mà không đóng': n => `<style>${day(n, '@font-face{')}</style>x`, 'thuộc tính khổng lồ': n => `<p style="${day(n, 'a:url(')}">x</p>`, 'thẻ hỏng': n => day(n, '<a <b "\''), 'gmail lồng gmail': n => `a${day(n, '<div class="gmail_quote">b')}`,
};
for (const [ten, tao] of Object.entries(NANG)) test(`400 KB ${ten}: lọc và rút chữ đều nhanh, không tràn`, () => { const h = tao(4e5), t = performance.now(); const c = chuThu('', h), k = locThu(h, { r: 1 }), het = performance.now() - t; assert.equal(typeof c, 'string'); assert.match(k.html, /<\/html>$/); assert.ok(het < 2000, `${Math.round(het)} ms`); });
test('chữ khó: khoảng trắng dài, ngoặc mở không đóng, dòng trích dài đều nhanh', () => { const t = performance.now(); sachChu(`a${' '.repeat(3e5)}b`); sachChu(day(3e5, '[http://')); sachChu(day(3e5, ' \n')); chuThu('', `<p>${'\t'.repeat(3e5)}x</p>`); for (const s of ['>\n', '>a\n', '> \n\n']) tachCu(`${day(1e5, s)}x`); tachCu(`From: a${'\n'.repeat(1e5)}b`); assert.ok(performance.now() - t < 1500, `${Math.round(performance.now() - t)} ms`); });
test('phần trích ở cuối thư chữ trơn vẫn tách như cũ', () => {
  assert.deepEqual(tachCu('Ok em\n\n> cũ\n>\n\n > cũ nữa\n\n'), ['Ok em', '> cũ\n>\n\n > cũ nữa']); assert.deepEqual(tachCu('> hỏi\nTrả lời'), ['> hỏi\nTrả lời', '']); assert.deepEqual(tachCu('> chỉ có trích'), ['> chỉ có trích', '']); assert.deepEqual(tachCu('Ok\n> a\nchen\n> b'), ['Ok\n> a\nchen', '> b']);
  assert.deepEqual(tachCu('Ok\n\nFrom: Lan\n\nSent: hôm qua\nTo: ai'), ['Ok', 'From: Lan\n\nSent: hôm qua\nTo: ai']);
});
test('thẻ lồng quá sâu thì chữ vẫn còn đủ, thẻ sau đó vẫn đúng chỗ', () => { const h = `<div>${'<div><b>'.repeat(3000)}giữa${'</b></div>'.repeat(3000)}</div><table><tr><td>sau</td></tr></table>`, k = locThu(h, { r: 1 }).html; assert.match(chuThu('', h), /giữa\nsau/); assert.match(k, /giữa(<\/b>|<\/div>)+<table><tbody><tr><td>sau|giữa(<\/b>|<\/div>)+<table><tr><td>sau/); });
test('đầu thư có dòng lạc (tiêu đề bẻ dòng sai, dấu >From của hộp thư cũ): thư và tệp kèm vẫn đủ như thư thường', async () => {
  const than = `--b\r\nContent-Type: text/html; charset=utf-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${Buffer.from('<p>Giá đợt hai</p>').toString('base64')}\r\n--b\r\nContent-Type: application/pdf; name="gia.pdf"\r\nContent-Transfer-Encoding: base64\r\nContent-Disposition: attachment; filename="gia.pdf"\r\n\r\nJVBERg==\r\n--b--\r\n`, D = dau(70, 'Bao gia', 'multipart/mixed; boundary="b"');
  for (const d of [`>From la@b.example Sat Dec 19 02:00:00 2026\r\n${D}`, D.replace('Bao gia\r\n', 'Bao gia\r\ncap dien dot hai\r\n'), D.replace('MIME-Version', 'đợt hai không có dấu hai chấm\r\nMIME-Version').replaceAll('\r\n', '\n')]) { const p = await docThu(Buffer.from(`${d}\r\n${than}`)); assert.equal(p.chu, 'Giá đợt hai', d); assert.deepEqual(p.attachments.map(a => [a.filename, a.size]), [['gia.pdf', 4]]); assert.equal(p.subject, 'Bao gia'); assert.equal(p.messageId, '<n70@b.example>'); assert.equal(p.from.value[0].address, 'la@b.example'); }
  const p = await docThu(Buffer.from('From: la@b.example\r\nSubject: Thieu dong trong\r\nCâu đầu\r\n\r\nCâu sau')); assert.match(p.chu, /Câu đầu\n+Câu sau/, 'thư quên dòng trống thì câu đầu vẫn là lời thư');
});
test('tên người gửi viết sai khuôn thì địa chỉ vẫn lấy được để trả lời', async () => {
  for (const [f, name, address] of [['An @ Vat Tu <an@b.example>', 'An @ Vat Tu', 'an@b.example'], ['"An" <an@b.example> kho 2', 'An kho 2', 'an@b.example'], ['An <mailto:an@b.example>', 'An', 'an@b.example']]) { const p = await docThu(Buffer.from(`From: ${f}\r\nTo: ${f}, c@d.example\r\n\r\nx`)); assert.deepEqual(p.from.value, [{ name, address }]); assert.deepEqual(p.to.value.map(v => v.address), [address, 'c@d.example']); }
});
test('thư nặng đi vào app: có đủ trong kho, mở xem được, app không đứng, thư tới sau vẫn vào', async () => {
  const nang = day(15e5, '<div><a href="https://xx.example/1"><b>chữ</b>') + day(5e5, '</a></div>');
  const l = await dung1(() => den([2, thu(2, 'Long 6000 lop', `${'<div>'.repeat(6000)}nội dung quan trọng${'</div>'.repeat(6000)}`)], [3, thu(3, 'Nang', nang)], [4, thu(4, 'Toi sau', '<p>vẫn tới</p>')]));
  assert.equal(dong(2).text, 'nội dung quan trọng'); assert.match(dong(3).text, /^chữ/); assert.equal(dong(4).text, 'vẫn tới'); assert.ok(l < 900, `lúc nhận app đứng ${Math.round(l)} ms`);
  const x = await dung1(async () => { const r = await fetch(`${U}/m/${dong(3).r}`, { headers: { cookie: ck } }); assert.equal(r.status, 200); assert.match(await r.text(), /chữ/); }); assert.ok(x < 900, `lúc mở app đứng ${Math.round(x)} ms`);
});
test('thư đọc không nổi vẫn vào app: đủ người gửi, tiêu đề, ngày, đúng mã, tính một lần và không đọc lại mãi', async () => {
  const phan = `${dau(5, '=?utf-8?B?VGjGsCBo4buPbmc=?=', 'multipart/mixed; boundary="b"')}\r\n${'--b\r\nContent-Type: text/plain\r\n\r\na\r\n'.repeat(1500)}--b--\r\n`, to = dau(6, 'Dau thu qua dai').replace('To: ', `References: <n1@b.example>\r\nX-Rac: ${'r'.repeat(25e5)}\r\nTo: `); await den([5, Buffer.from(phan)], [6, Buffer.from(`${to}\r\n<p>x</p>`)]);
  const m = dong(5), x = JSON.parse(m.x); assert.match(m.text, /^Không đọc được nội dung thư này/); assert.equal(m.who, 'Người Lạ'); assert.equal(m.uid, 'la@b.example'); assert.equal(x.sub, 'Thư hỏng'); assert.equal(m.name, 'Thư hỏng'); assert.deepEqual(x.to, ['toi@a.example']); assert.equal(x.mid, '<n5@b.example>', 'giữ đúng mã thư thì mới tìm lại, dời hay đánh dấu được ở hộp mail gốc'); assert.equal(m.ts, Date.parse('2026-12-20T02:00:05Z')); assert.equal(m.unread, 1);
  assert.deepEqual({ ...A.kho.q('SELECT h,f,u FROM thug WHERE r=?').get(m.r) }, { h: null, f: 'INBOX', u: 5 }); assert.equal((await fetch(`${U}/m/${m.r}`, { headers: { cookie: ck } })).status, 404, 'không có bản gốc thì màn hình hiện phần chữ'); assert.match(dong(6).text, /^Không đọc được/); assert.equal(JSON.parse(dong(6).x).sub, 'Dau thu qua dai');
  assert.equal(NHAT.filter(l => /thư 5: không đọc được/.test(l)).length, 1); const c = { user: 'toi@a.example' }, b = HOP.find(h => h[0] === 5)[1]; await A.hop.m1.nhan({ source: b, size: b.length, internalDate: new Date(), flags: new Set() }, c, true, false, 'INBOX', 5); assert.equal(dong(5).unread, 1); assert.equal(A.kho.q("SELECT count(*) n FROM msg WHERE kind='mail'").get().n, 6);
});
test('đọc ở luồng riêng giống hệt đọc tại chỗ; quá giờ thì trả phần đầu thư, lần sau vẫn đọc được', async () => {
  const thu = n => Buffer.from(`${dau(7, 'Kem tep', 'multipart/mixed; boundary="b"')}\r\n--b\r\nContent-Type: text/html; charset=utf-8\r\nContent-Transfer-Encoding: 8bit\r\n\r\n<p>Gửi <b>tệp</b></p>\r\n--b\r\nContent-Type: application/pdf; name="a.pdf"\r\nContent-Disposition: attachment\r\nContent-Transfer-Encoding: base64\r\n\r\n${Buffer.alloc(n, 65).toString('base64')}\r\n--b--\r\n`), b = thu(9000), a = await docThu(b, { nho: Infinity });
  assert.equal(a.chu, 'Gửi tệp'); assert.deepEqual(a.attachments.map(t => [t.filename, t.that, t.content.length]), [['a.pdf', true, 9000]]); assert.deepEqual(await docThu(b, { nho: 0 }), a); const h = await docThu(thu(6e6), { nho: 0, han: 0 }); /* thư đủ to để luồng riêng không thể đọc xong ngay */ assert.equal(h.hong, true); assert.match(h.vi, /chưa đọc xong/); assert.deepEqual([h.messageId, h.subject, h.from.value[0].name, h.attachments.length], [a.messageId, 'Kem tep', 'Người Lạ', 0]); assert.deepEqual(await docThu(b, { nho: 0 }), a);
});
