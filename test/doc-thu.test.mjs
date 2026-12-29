// Đọc thư như Gmail: lọc bản gốc cho an toàn, rút chữ, tách thư cũ, hình đi qua máy chủ, lấy lại bản gốc cho thư đã có từ trước.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import { simpleParser } from 'mailparser';
import { dung } from '../server.mjs';
import { chuThu, locThu, sachChu } from '../lib/loc-thu.mjs';
import { ipRieng, loaiHinh, taiHinh } from '../lib/goc-thu.mjs';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'), T0 = Date.parse('2026-12-20T02:00:00Z');
let A, U, ck, data, dem = 0; const xin = [], doi = async (f, ms = 6000) => { for (const h = Date.now() + ms; Date.now() < h;) { if (await f()) return; await new Promise(r => setTimeout(r, 25)); } throw new Error(`Đợi không thấy: ${f}`); };
const lay = (d, co = true) => fetch(`${U}${d}`, { headers: co ? { cookie: ck } : {}, redirect: 'manual' }), goi = async (k, b) => { const r = await fetch(`${U}/api/${k}`, { method: b === undefined ? 'GET' : 'POST', headers: { cookie: ck || '', ...(b === undefined ? {} : { 'content-type': 'application/json', 'x-mm': '1' }) }, body: b === undefined ? undefined : JSON.stringify(b) }); return { st: r.status, j: await r.json().catch(() => null), r }; };
const T = (id, dau, kieu, than) => Buffer.from([...dau, 'To: toi@gmail.com', `Message-ID: <${id}@ban>`, 'MIME-Version: 1.0', `Content-Type: ${kieu}`, '', ...than].join('\r\n'));
const HTML = '<html><head><style>.a{color:red}</style></head><body bgcolor="#eeeeee"><p class="a">Đơn hàng 5781 đã giao</p><img src="https://hinh.example/a.png" width="60" height="40"><img src="cid:logo@x"><img src="https://dem.example/mo.gif" width="1" height="1"><script>alert(1)</script></body></html>';
const HOP = { INBOX: [
  [1, T('t1', ['From: Shop <shop@a.example>', 'Subject: Don hang'], 'multipart/related; boundary=R', ['--R', 'Content-Type: text/html; charset=utf-8', '', HTML, '--R', 'Content-Type: image/png', 'Content-ID: <logo@x>', 'Content-Disposition: inline', 'Content-Transfer-Encoding: base64', '', PNG.toString('base64'), '--R', 'Content-Type: image/png; name="hoa-don.png"', 'Content-ID: <khongdung@x>', 'Content-Transfer-Encoding: base64', '', PNG.toString('base64'), '--R--'])],
  [2, T('t2', ['From: Lan <lan@b.example>', 'Subject: Hop'], 'text/plain; charset=utf-8', ['Mai họp lúc 9 giờ.'])],
], Sent: [] };
const may = () => { let mo = 'INBOX', tim = f => HOP[mo].find(x => x[0] === Number(f))[1]; return Object.assign(new EventEmitter(), {
  usable: true, close() { this.usable = false; this.emit('close'); }, logout: async () => {}, list: async () => [{ path: 'INBOX' }, { path: 'Sent', specialUse: '\\Sent' }], mailboxOpen: async function (f) { mo = f; this.mailbox = { path: f }; return { uidValidity: 1n, exists: HOP[f].length, uidNext: (HOP[f].at(-1)?.[0] || 0) + 1 }; },
  search: async q => HOP[mo].filter(x => (!q.uid || x[0] >= Number(q.uid.split(':')[0])) && (!q.header || x[1].toString().includes(q.header['message-id']))).map(x => x[0]), fetchOne: async u => { dem++; const b = tim(u); return { uid: Number(u), size: b.length, source: b, internalDate: new Date(T0 + Number(u) * 1000), flags: new Set(['\\Seen']) }; },
  async *fetch(l) { for (const [u, b] of HOP[mo]) if (l.includes(':') || l.split(',').includes(String(u))) { const p = await simpleParser(b); yield { uid: u, size: b.length, envelope: { from: p.from.value, messageId: p.messageId } }; } },
}); };
const dongT = id => A.kho.q('SELECT r,conv,text,x FROM msg WHERE id=?').get(`m1:<${id}@ban>`);
before(async () => {
  data = fs.mkdtempSync(path.join(os.tmpdir(), 'mmdoc-'));
  A = await dung({ data, port: 0, bot: '', tele: null, claude: { co: false }, log: () => {}, mail: { tao: async () => may(), choCat: 20, nghiBu: 1 }, gocThu: { xin: async u => { xin.push(u); if (/hong/.test(u)) throw new Error('x'); return u.includes('svg') ? Buffer.from('<svg onload="alert(1)"/>') : PNG; } } });
  U = `http://127.0.0.1:${A.port}`; const r = await goi('vao', { mk: 'mat-khau-thu' }); ck = r.r.headers.get('set-cookie').split(';')[0]; assert.equal((await goi('mail', { acc: 'm1', hang: 'google', user: 'toi@gmail.com', pass: 'a' })).st, 200); await doi(() => A.kho.q("SELECT count(*) n FROM msg WHERE kind='mail'").get().n === 2 && A.hop.m1.buXong);
});
after(async () => { await A.tat(); fs.rmSync(data, { recursive: true, force: true }); });

test('lọc thư: mọi thứ chạy được mã đều mất, bố cục và màu còn nguyên', () => {
  const t = locThu(`<html><head><base href="https://x.example/"><meta http-equiv="refresh" content="0;url=https://x.example"><link rel=stylesheet href="https://x.example/a.css"><style>@import url(https://x.example/b.css);.k{color:red;background:url(https://x.example/n.png)}</style></head><body onload="a()" bgcolor="#ffeecc"><table width="600" style="border:1px solid #ccc"><tr><td onclick="a()">Chào</td></tr></table>
    <img src=x onerror=a()><svg onload=a()><a href="x">s</a></svg><iframe src="https://x.example"></iframe><form action="https://x.example"><input name=mk type=password><button>Gửi</button></form><object data=x></object><a href="java&#115;cript:a()">bẫy</a><a href=" JaVaScRiPt:a()">b2</a><a href="data:text/html,x">b3</a><a href="https://y.example/?a=1&amp;b=2">thật</a><style></style><scr<script>ipt>a()</script></body></html>`, { r: 7 });
  assert.doesNotMatch(t.html, /<script|<svg|<iframe|<form|<input|<object|<base|<meta http|<link|onerror|onclick|onload|javascript:|data:text|x\.example/i); assert.match(t.html, /bgcolor="#ffeecc"/); assert.match(t.html, /<table width="600"/); assert.match(t.html, /Chào/); assert.match(t.html, /color:red/);
  assert.match(t.html, /<a href="https:\/\/y\.example\/\?a=1&amp;b=2"[^>]*target="_blank"[^>]*>thật/); assert.match(t.html, /rel="noopener noreferrer"/); assert.deepEqual(t.anh.map(x => x.u), ['https://x.example/n.png']); assert.match(t.html, /url\("?\/m\/7\/0"?\)/);
});
test('mã nằm trong thẻ in nguyên văn (xmp, plaintext) ra trang là chữ, không thành thẻ thật', () => {
  for (const t of ['xmp', 'plaintext', 'listing', 'noembed', 'noframes', 'noscript', 'iframe', 'textarea', 'title']) for (const h of [`<${t}>MA</${t}>`, `<div><${t}>MA`, `<${t.toUpperCase()}/>MA`]) { const k = locThu(h.replace('MA', '<img src=x onerror=a()><a href="https://a.example/" target="_top">bấm</a>'), { r: 1 }).html; assert.doesNotMatch(k, /<img[^>]*onerror|<a [^>]*_top/i, h); }
  assert.match(locThu('<xmp><b>x</b> & y</xmp>', { r: 1 }).html, /<body>&lt;b&gt;x&lt;\/b&gt; &amp; y<\/body>/);
});
test('hình đếm người mở thư bị bỏ, hình thật đi qua máy chủ', () => { const t = locThu(HTML, { r: 3 }); assert.deepEqual(t.anh, [{ u: 'https://hinh.example/a.png' }, { c: 'logo@x' }]); assert.match(t.html, /src="\/m\/3\/0"/); assert.match(t.html, /src="\/m\/3\/1"/); assert.ok(!t.html.includes('dem.example')); });
test('thư cũ chép lại được đánh dấu để gập: Gmail, Outlook, Apple; thư chuyển tiếp thì không', () => {
  const cu = (h, sub) => locThu(h, { r: 1, sub }).cu; assert.equal(cu('<div>Dạ được</div><br><div class="gmail_quote"><div>Vào Th 3 Lan đã viết:</div><blockquote>Cũ</blockquote></div>'), true); assert.equal(cu('<div class="WordSection1"><p>Em gửi</p><div style="border:none;border-top:solid #E1E1E1 1.0pt"><p><b>From:</b> Lan &lt;a@b.example&gt;<br><b>Sent:</b> Monday<br><b>To:</b> x</p></div><p>Cũ</p></div>'), true);
  const w = locThu('<body><p>Em nhận được rồi.<br><br>On Tuesday, Dec 22, 2026 10:00 +07, "Lan | NCC" &lt;a@b.example&gt; wrote:<br><br>&nbsp;</p><blockquote type="cite"><p>Cũ</p></blockquote></body>', { r: 1 }); assert.equal(w.cu, true); assert.match(w.html, /Em nhận được rồi\./); assert.match(w.html, /<span class="mm-cu">On Tuesday/); assert.match(w.html, /<blockquote[^>]*class="mm-cu"/);
  assert.equal(cu('<div>Ok</div><blockquote type="cite"><div>On Dec 1, 2026, at 9:00, Lan wrote:</div>Cũ</blockquote>'), true); assert.equal(cu('<div class="gmail_quote"><div>Chỉ có trích</div></div>'), false); assert.equal(cu('<div>Xem giúp</div><div class="gmail_quote">---------- Forwarded message ---------<br>Từ: Lan</div>', 'Fwd: Báo giá'), false); assert.equal(cu('<p>Thư thường</p>'), false);
});
test('phần chữ: bỏ chữ tàng hình và địa chỉ hình, thư chỉ có HTML hoặc bản chữ toàn liên kết thì lấy từ HTML', () => {
  assert.equal(sachChu('Ưu đãi&zwnj;&nbsp;&zwnj;\u200c\u034f\n\n\n\n[https://a.example/x.png]\n\nHết 👨‍👩‍👧'), 'Ưu đãi\n\nHết 👨‍👩‍👧'); const dai = `https://a.example/${'q'.repeat(120)}`; assert.equal(chuThu('', '<p>Đơn hàng <b>đã giao</b></p><p>Cảm ơn</p>'), 'Đơn hàng đã giao\nCảm ơn');
  assert.equal(chuThu(`Giảm giá\n${dai}\n${dai}\n${dai}`, `<p>Giảm giá 50%</p><a href="${dai}">Xem ngay</a>`), 'Giảm giá 50%\nXem ngay'); assert.equal(chuThu('Chào anh', '<p>Chào anh</p>'), 'Chào anh'); assert.equal(chuThu('Xem bản web', `<div>${'Nội dung dài. '.repeat(60)}</div>`).length > 500, true); assert.equal(chuThu('', '<img src=x alt="Thiệp mời">'), 'Thiệp mời');
});
test('liên kết trong thư không tự đổi được trang chính của app: ô target và hash giả đều bị thay', () => {
  const h = locThu('<a href="https://a.example/" target="_top">1</a><a href="mailto:a@b.example" target="_parent">2</a><a href="/#thumoi-x" target="_top">3</a><map><area href="https://c.example/" target="_top"></map><form action="https://d.example/" target="_top"><button formtarget="_top">4</button></form><base target="_top">', 1).html;
  assert.doesNotMatch(h, /_top|_parent|thumoi-|<form|<button|<base/i); assert.equal(h.match(/target="_blank"/g).length, 3);
});
test('thẻ in chữ nguyên văn (xmp, plaintext): thẻ viết bên trong chỉ là chữ, không thành thẻ thật trong trang', () => {
  for (const h of ['<plaintext>chữ <a target=_top href="https://bay.example">bấm</a><script>a()</script>', '<xmp>chữ <a target=_top href="https://bay.example">bấm</a><script>a()</script></xmp>', '<xmp/>chữ <a target=_top href="https://bay.example">bấm</a><script>a()</script></xmp>']) { const t = locThu(h, { r: 1 }).html; assert.doesNotMatch(t, /<script|<a [^>]*_top/); assert.match(t, /chữ &lt;a target/); }
});
test('không bao giờ tải hình ở mạng riêng hoặc ở chính máy chủ', async () => {
  for (const ip of ['127.0.0.1', '10.1.2.3', '192.168.1.1', '172.20.0.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '::1', 'fe80::1', 'fc00::1', '::ffff:127.0.0.1', '::ffff:7f00:1', '64:ff9b::7f00:1', '2002:7f00:1::']) assert.equal(ipRieng(ip), true, ip); for (const ip of ['8.8.8.8', '142.250.1.1', '2404:6800:4005::1']) assert.equal(ipRieng(ip), false, ip);
  for (const u of ['http://127.0.0.1/a.png', 'http://[::1]/a.png', 'http://localhost/a.png', 'http://2130706433/a.png', 'http://0x7f.1/a.png', 'http://a.example:8787/x', 'file:///etc/passwd', 'ftp://a.example/x', 'http://u:p@a.example/x', 'http://169.254.169.254/latest']) await assert.rejects(taiHinh(u), u);
  assert.equal(loaiHinh(PNG), 'image/png'); assert.equal(loaiHinh(Buffer.from('<svg xmlns="x"/>')), ''); assert.equal(loaiHinh(Buffer.from('<html>')), '');
});
test('mở thư: trang riêng không chạy được mã, hình lấy từ thư và từ mạng, chưa đăng nhập thì không xem được', async () => {
  const m = dongT('t1'); assert.match(m.text, /^Đơn hàng 5781 đã giao$/); assert.deepEqual(JSON.parse(m.x).files.map(f => f.name), ['hoa-don.png'], 'hình đính kèm mà thư không dùng tới là tệp thật'); const c = (await goi(`conv?id=${encodeURIComponent(m.conv)}`)).j; assert.equal(c.tin[0].h, 1);
  const r = await lay(`/m/${m.r}`), t = await r.text(), csp = r.headers.get('content-security-policy'); assert.equal(r.status, 200); assert.match(r.headers.get('content-type'), /text\/html/); assert.match(csp, /default-src 'none'/); assert.match(csp, /sandbox/); assert.doesNotMatch(csp, /allow-scripts|script-src(?! 'none')/); assert.match(csp, /frame-ancestors 'self'/); assert.equal(r.headers.get('x-content-type-options'), 'nosniff'); assert.match(t, /Đơn hàng 5781/); assert.doesNotMatch(t, /alert\(1\)/);
  const a = await lay(`/m/${m.r}/0`); assert.equal(a.headers.get('content-type'), 'image/png'); assert.deepEqual(Buffer.from(await a.arrayBuffer()), PNG); await lay(`/m/${m.r}/0`); assert.deepEqual(xin, ['https://hinh.example/a.png'], 'hình đã tải thì giữ lại'); const b = await lay(`/m/${m.r}/1`); assert.deepEqual(Buffer.from(await b.arrayBuffer()), PNG);
  assert.equal((await lay(`/m/${m.r}/9`)).status, 404); assert.equal((await lay('/m/99999')).status, 404); for (const d of [`/m/${m.r}`, `/m/${m.r}/0`]) assert.ok([401, 302, 303].includes((await lay(d, false)).status), d);
  const n = dongT('t2'); assert.equal((await goi(`conv?id=${encodeURIComponent(n.conv)}`)).j.tin[0].h, 0); assert.equal((await lay(`/m/${n.r}`)).status, 404);
});
test('hình hỏng hoặc không phải hình: báo không có, không hỏi lại liên tục', async () => { for (const u of ['https://a.example/hong.png', 'https://a.example/x.svg']) { const n = xin.length; await assert.rejects(A.gocThu.mang(u)); await assert.rejects(A.gocThu.mang(u)); assert.equal(xin.length, n + 1, u); } });
test('thư có từ trước: mở ra là lấy bản gốc từ hộp thư, chữ trống được điền lại, hình mất thì lấy lại', async () => {
  const m = dongT('t1'), x = { ...JSON.parse(m.x), files: [] }; A.kho.thay(m.r, { id: 'm1:<t1@ban>', ts: T0 + 1000, kind: 'mail', text: '', x }); A.kho.q('DELETE FROM thug WHERE r=?').run(m.r); A.gocThu.san.clear(); assert.equal((await goi(`conv?id=${encodeURIComponent(m.conv)}`)).j.tin[0].h, undefined);
  assert.deepEqual((await goi(`thugoc?r=${m.r}`)).j, { h: 1 }); const s = dongT('t1'); assert.equal(s.text, 'Đơn hàng 5781 đã giao'); assert.deepEqual(JSON.parse(s.x).files.map(f => f.name), ['hoa-don.png']); assert.equal(A.kho.q('SELECT count(*) n FROM tep WHERE r=? AND st=?').get(m.r, 'ok').n >= 1, true); assert.equal((await lay(`/m/${m.r}`)).status, 200);
  fs.rmSync(A.gocThu.dir, { recursive: true, force: true }); const b = await lay(`/m/${m.r}/1`); assert.equal(b.status, 200); assert.deepEqual(Buffer.from(await b.arrayBuffer()), PNG);
});
test('chạy nền: đi hết thư cũ một lượt rồi thôi, thư đã có bản gốc không tải lại', async () => {
  const h = A.hop.m1; A.kho.q('DELETE FROM thug').run(); A.gocThu.san.clear(); for (const f of ['INBOX', 'Sent']) A.kho.set(`mailg:m1:${f}`, null); h.buXong = false; await h.buGoc(h.lan, 'Sent'); assert.equal(h.buXong, true); assert.equal(A.kho.q('SELECT count(*) n FROM thug').get().n, 2); assert.equal(A.kho.q('SELECT count(*) n FROM thug WHERE h IS NOT NULL').get().n, 1); assert.equal(A.kho.get('mailg:m1:INBOX').xong, true);
  const n = dem; for (const f of ['INBOX', 'Sent']) A.kho.set(`mailg:m1:${f}`, null); h.buXong = false; await h.buGoc(h.lan, 'Sent'); assert.equal(dem, n);
});
test('cuộc đang ẩn: chưa mở khoá thì không xem được thư lẫn hình', async () => {
  const m = dongT('t1'); A.kho.q('UPDATE conv SET kin=1 WHERE id=?').run(m.conv); try { for (const d of [`/m/${m.r}`, `/m/${m.r}/1`]) assert.notEqual((await lay(d)).status, 200, d); assert.notEqual((await goi(`thugoc?r=${m.r}`)).st, 200); } finally { A.kho.q('UPDATE conv SET kin=0 WHERE id=?').run(m.conv); }
});
test('kho hình tạm đầy thì bỏ bớt', async () => { A.gocThu.dir = path.join(data, 'thu-day'); for (let i = 0; i < 10; i++) A.gocThu.giuHinh(`${i}`.repeat(40), Buffer.alloc(1000)); const cu = A.gocThu.day; A.gocThu.day = 5000; assert.equal(await A.gocThu.don(), 6); A.gocThu.day = cu; });
