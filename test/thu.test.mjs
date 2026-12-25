// Soạn thư: lọc chữ dán vào, gợi ý địa chỉ, thư nháp, gửi thư mới, trả lời tất cả, chuyển tiếp, huỷ gửi, cất vào mục Đã gửi.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import { simpleParser } from 'mailparser';
import { dung } from '../server.mjs';
import { locHtml, raChu, tachDc, sachDc, goiHtml } from '../lib/thu.mjs';

let A, U, ck, data, sai = null; const T0 = Date.parse('2026-12-20T02:00:00Z'), gui = [], them = [];
const goi = async (k, b) => { const r = await fetch(`${U}/api/${k}`, { method: b === undefined ? 'GET' : 'POST', headers: { cookie: ck || '', ...(b === undefined ? {} : { 'content-type': 'application/json', 'x-mm': '1' }) }, body: b === undefined ? undefined : JSON.stringify(b) }); return { st: r.status, j: await r.json().catch(() => null), r }; };
const tai = async (ten, chu) => (await (await fetch(`${U}/api/tailen?ten=${encodeURIComponent(ten)}`, { method: 'POST', headers: { cookie: ck, 'content-type': 'application/octet-stream', 'x-mm': '1' }, body: chu })).json()).id;
const doi = async (f, ms = 5000) => { for (const h = Date.now() + ms; Date.now() < h;) { if (await f()) return; await new Promise(r => setTimeout(r, 25)); } throw new Error(`Đợi không thấy: ${f}`); };
const T = (id, dau, than, tep) => Buffer.from([...dau, `Message-ID: <${id}@ban>`, 'MIME-Version: 1.0', ...(tep ? ['Content-Type: multipart/mixed; boundary=X', '', '--X', 'Content-Type: text/plain; charset=utf-8', '', than, '--X', `Content-Type: application/pdf; name="${tep}"`, `Content-Disposition: attachment; filename="${tep}"`, '', '%PDF-1.4 thu', '--X--'] : ['Content-Type: text/plain; charset=utf-8', '', than])].join('\r\n'));
/** Hai hộp thư giả: m1 kiểu Google tự cất thư đã gửi, m2 máy chủ riêng thì không */
const HOP = {
  m1: { INBOX: [[1, T('a1', ['From: Lan Mua Hang <lan@ncc.vn>', 'To: toi@gmail.com, hung@ncc.vn', 'Cc: Ke Toan <kt@ncc.vn>', 'Subject: Bao gia cap'], 'Anh xem giúp em báo giá nhé.', 'Bao gia.pdf')], [2, T('a2', ['From: noreply@quangcao.vn', 'To: toi@gmail.com', 'Subject: Khuyen mai'], 'Giảm giá')]], Sent: [[1, T('s1', ['From: Kỹ sư Tôi <toi@gmail.com>', 'To: sep@congty.vn', 'Subject: Ho so'], 'Em gửi hồ sơ.')]] },
  m2: { INBOX: [[1, T('b1', ['From: Lam <lam@congty.vn>', 'To: viec@congty.vn', 'Subject: Hop'], 'Mai họp lúc 9 giờ.')]], Sent: [] },
};
const may = acc => { const H = HOP[acc]; let mo = 'INBOX'; return Object.assign(new EventEmitter(), {
  usable: true, close() { this.usable = false; this.emit('close'); }, logout: async () => {}, list: async () => [{ path: 'INBOX' }, { path: 'Sent', specialUse: '\\Sent' }], mailboxOpen: async f => { mo = f; return { uidValidity: 1n, exists: H[f].length, uidNext: (H[f].at(-1)?.[0] || 0) + 1 }; },
  search: async q => H[mo].filter(x => (!q.uid || x[0] >= Number(q.uid.split(':')[0])) && (!q.header || x[1].toString().includes(q.header['message-id']))).map(x => x[0]), fetchOne: async u => ({ source: H[mo].find(x => x[0] === Number(u))[1], internalDate: new Date(T0 + Number(u) * 1000), flags: new Set(['\\Seen']) }),
  async *fetch() { for (const [, b] of H[mo]) yield { envelope: { from: (await simpleParser(b)).from.value } }; }, append: async (f, b, co) => { them.push({ acc, f, co }); H[f].push([H[f].length + 1, b]); },
}); };
before(async () => {
  data = fs.mkdtempSync(path.join(os.tmpdir(), 'mmthu-'));
  A = await dung({ data, port: 0, bot: '', tele: null, claude: { co: false }, log: () => {}, hoan: 120, nhip: 60, mail: { tao: async c => may(c.user === 'toi@gmail.com' ? 'm1' : 'm2'), choCat: 20, taoGui: m => ({ sendMail: async o => { if (sai) throw new Error(sai); gui.push({ ...o, host: m.host }); if (m.host === 'smtp.gmail.com') HOP.m1.Sent.push([HOP.m1.Sent.length + 1, o.raw]); } }) } });
  U = `http://127.0.0.1:${A.port}`; const r = await goi('vao', { mk: 'mat-khau-thu' }); ck = r.r.headers.get('set-cookie').split(';')[0];
  assert.equal((await goi('mail', { acc: 'm1', hang: 'google', user: 'toi@gmail.com', pass: 'a' })).st, 200); assert.equal((await goi('mail', { acc: 'm2', hang: 'khac', user: 'viec@congty.vn', pass: 'b', host: 'mail.congty.vn', smtp: 'mail.congty.vn' })).st, 200);
  await doi(() => A.kho.q("SELECT count(*) n FROM msg WHERE kind='mail'").get().n === 4 && A.hop.m1.tt.st === 'ok' && A.hop.m2.tt.st === 'ok' && A.kho.get('thu.ten.m1') != null); await goi('set', { gui: true });
});
after(async () => { await A.tat(); fs.rmSync(data, { recursive: true, force: true }); });
const nhapMoi = o => ({ acc: 'm1', toi: [], cc: [], bcc: [], sub: '', html: '', tep: [], ...o }), xong = id => doi(() => A.kho.q('SELECT st FROM gui WHERE id=?').get(id).st === 'xong');

test('chữ dán vào: giữ bảng, danh sách, đậm, liên kết; bỏ mã chạy, kiểu lạ và thẻ mở dở', () => {
  assert.equal(locHtml('<p onclick="x()">Chào <b style="color:red">anh</b><script>alert(1)</script></p>'), '<p>Chào <b>anh</b></p>');
  assert.equal(locHtml('<a href="javascript:alert(1)">x</a><a href="https://a.vn/?a=1&amp;b=2" target=_blank>y</a>'), '<a>x</a><a href="https://a.vn/?a=1&amp;b=2">y</a>');
  assert.equal(locHtml('<a href="java&#115;cript:alert(1)">x</a><img src=x onerror=alert(1)><svg><a href="x">k</a></svg>'), '<a>x</a>'); assert.equal(locHtml('<table><tr><td colspan="2" style="x">1<b>2</table>3'), '<table><tr><td colspan="2">1<b>2</b></td></tr></table>3');
  assert.equal(locHtml('a < b & c &amp; d <!-- <b> --> </div><style>p{}'), 'a &lt; b &amp; c &amp; d  '); assert.equal(raChu('a<div>b</div><div><br></div><div>c&nbsp;d</div><ul><li>1</li><li>2</li></ul><ol><li>x</li><li>y</li></ol>'), 'a\nb\n\nc d\n- 1\n- 2\n1. x\n2. y');
  assert.equal(raChu('<table><tr><td>A</td><td>B</td></tr><tr><td>1</td><td>2</td></tr></table>'), 'A\tB\n1\t2'); assert.match(goiHtml('<table><tr><td>1</td></tr></table>'), /<td style="border:1px solid/);
});
test('tách địa chỉ dán vào, địa chỉ sai thì nói rõ cái nào', () => {
  assert.deepEqual(tachDc('Lan <lan@a.vn>; "Hùng, NCC" <h@b.vn>, c@d.vn'), [{ ten: 'Lan', dc: 'lan@a.vn' }, { ten: 'Hùng, NCC', dc: 'h@b.vn' }, { ten: '', dc: 'c@d.vn' }]); assert.equal(sachDc([{ dc: 'a@b.vn' }, { dc: 'A@B.vn' }]).length, 1); assert.throws(() => sachDc([{ dc: 'sai địa chỉ' }]), /"sai địa chỉ" chưa đúng/); assert.throws(() => sachDc([{ dc: 'a@b.vn\r\nBcc: x@y.vn' }]), /chưa đúng/);
});
test('gợi ý người nhận theo tên không dấu hay địa chỉ, người mình hay gửi đứng trước, thư máy đứng sau', async () => {
  const g = async q => (await goi(`thu/goiy?acc=m1&q=${encodeURIComponent(q)}`)).j.ds.map(x => x.dc); assert.deepEqual(await g('lan'), ['lan@ncc.vn']); assert.deepEqual(await g('ncc'), ['lan@ncc.vn', 'hung@ncc.vn', 'kt@ncc.vn']); assert.equal((await g('congty'))[0], 'sep@congty.vn'); assert.deepEqual(await g(''), []);
});
test('gửi thư mới: đúng người nhận, bcc không lộ, có tên người gửi, hiện ngay trong app, nháp tự mất', async () => {
  const tep = await tai('Bảng khối lượng.xlsx', 'abc'), r = await goi('thu/gui', nhapMoi({ toi: [{ ten: 'Lan', dc: 'lan@ncc.vn' }], cc: [{ dc: 'kt@ncc.vn' }], bcc: [{ dc: 'sep@congty.vn' }], sub: 'Đặt hàng tháng 12', html: '<div>Chào <b>chị Lan</b></div>', tep: [{ id: tep }] })); assert.equal(r.st, 200, JSON.stringify(r.j));
  assert.equal((await goi('thu')).j.ds[0].st, 'cho'); await xong(r.j.id); const o = gui.at(-1), p = await simpleParser(o.raw); assert.deepEqual(o.envelope.to, ['lan@ncc.vn', 'kt@ncc.vn', 'sep@congty.vn']); assert.equal(p.from.value[0].name, 'Kỹ sư Tôi'); assert.equal(p.to.value[0].name, 'Lan'); assert.equal(p.bcc, undefined); assert.ok(!o.raw.includes('sep@congty.vn'), 'người nhận không thấy bcc'); assert.equal(p.subject, 'Đặt hàng tháng 12'); assert.equal(p.text.trim(), 'Chào chị Lan'); assert.match(p.html, /<b>chị Lan<\/b>/); assert.equal(p.attachments[0].filename, 'Bảng khối lượng.xlsx');
  const c = (await goi(`conv?id=${encodeURIComponent(r.j.conv)}`)).j; assert.equal(c.conv.name, 'Đặt hàng tháng 12'); assert.equal(c.tin.length, 1); assert.equal(c.tin[0].self, 1); assert.deepEqual(c.tin[0].x.bcc, ['sep@congty.vn']); assert.equal((await goi('thu')).j.ds.length, 0);
  A.hop.m1.x.emit('exists'); await new Promise(r => setTimeout(r, 700)); assert.equal(A.kho.q('SELECT count(*) n FROM msg WHERE conv=?').get(r.j.conv).n, 1, 'bản Google tự cất không thành tin thứ hai'); assert.equal(them.length, 0);
});
test('máy chủ riêng không tự cất thư đã gửi thì app cất hộ, đã có thì thôi', async () => {
  const r = await goi('thu/gui', nhapMoi({ acc: 'm2', toi: [{ dc: 'lam@congty.vn' }], sub: 'Biên bản', html: 'Gửi anh' })); await xong(r.j.id); await doi(() => them.length === 1); assert.deepEqual(them[0], { acc: 'm2', f: 'Sent', co: ['\\Seen'] }); await A.hop.m2.catDaGui(A.hop.m2.cfg, HOP.m2.Sent[0][1], /Message-ID: (.+)/.exec(HOP.m2.Sent[0][1].toString())[1].trim()); assert.equal(them.length, 1);
});
test('trả lời tất cả: người gửi ở Tới, người cùng nhận ở Cc, bỏ mình ra, nối đúng cuộc cũ và kèm thư cũ', async () => {
  const r0 = A.kho.q("SELECT r,conv FROM msg WHERE id='m1:<a1@ban>'").get(), c = (await goi(`conv?id=${encodeURIComponent(r0.conv)}`)).j; assert.deepEqual(c.nhan.toi, [{ ten: 'Lan Mua Hang', dc: 'lan@ncc.vn' }]); assert.deepEqual(c.nhan.cc.map(x => x.dc), ['hung@ncc.vn', 'kt@ncc.vn']);
  const d = (await goi('thu/moi', { r: r0.r, kieu: 'tca' })).j; assert.equal(d.sub, 'Re: Bao gia cap'); assert.deepEqual(d.cc.map(x => x.dc), ['hung@ncc.vn', 'kt@ncc.vn']); const g = await goi('thu/gui', { ...d, html: 'Đồng ý' }); assert.equal(g.j.conv, r0.conv); await xong(g.j.id);
  const p = await simpleParser(gui.at(-1).raw); assert.equal(p.inReplyTo, '<a1@ban>'); assert.match(p.text, /^Đồng ý\n\nVào 09:00 20\/12\/2026, Lan Mua Hang <lan@ncc.vn> đã viết:\n> Anh xem giúp em/); assert.match(p.html, /<blockquote/);
  const n = await goi('gui', { id: r0.conv, text: 'Thêm một ý', tca: true }); assert.equal(n.st, 200); await xong(n.j.id); const q = await simpleParser(gui.at(-1).raw); assert.deepEqual(gui.at(-1).envelope.to, ['lan@ncc.vn', 'hung@ncc.vn', 'kt@ncc.vn']); assert.match(q.text, /^Thêm một ý/);
  const h = await goi('gui', { id: r0.conv, text: 'Riêng chị' }); await xong(h.j.id); assert.deepEqual(gui.at(-1).envelope.to, ['lan@ncc.vn'], 'không chọn tất cả thì chỉ một người');
});
test('chuyển tiếp: kèm tệp cũ, đủ đầu thư, người nhận để trống', async () => {
  const { r } = A.kho.q("SELECT r FROM msg WHERE id='m1:<a1@ban>'").get(), d = (await goi('thu/moi', { r, kieu: 'ct' })).j; assert.equal(d.sub, 'Fwd: Bao gia cap'); assert.deepEqual(d.toi, []); assert.equal(d.tep[0].name, 'Bao gia.pdf'); assert.equal((await goi('thu/gui', d)).j.loi, 'Chưa có người nhận');
  const g = await goi('thu/gui', { ...d, toi: [{ dc: 'sep@congty.vn' }] }); await xong(g.j.id); const p = await simpleParser(gui.at(-1).raw); assert.equal(p.attachments.length, 1); assert.match(p.text, /Thư được chuyển tiếp[\s\S]*Từ: Lan Mua Hang <lan@ncc.vn>[\s\S]*Tiêu đề: Bao gia cap[\s\S]*Anh xem giúp em/);
});
test('nháp: lưu, mở lại, huỷ gửi thì về nháp, gửi hỏng thì nháp còn và báo lý do', async () => {
  const a = await goi('thu/luu', nhapMoi({ sub: 'Dở dang', toi: [{ dc: 'chua xong' }], html: '<i>viết dở</i>' })), id = a.j.id; assert.equal(a.st, 200, 'nháp thì địa chỉ gõ dở vẫn lưu'); assert.equal((await goi('state')).j.thu.m1, 1); assert.equal((await goi(`thu/mo?nhap=${id}`)).j.html, '<i>viết dở</i>'); assert.match((await goi('thu/gui', { ...nhapMoi({ sub: 'Dở dang', toi: [{ dc: 'chua xong' }] }), id })).j.loi, /"chua xong" chưa đúng/);
  A.hang.hoan = 3000; const tep = await tai('a.txt', 'x'), n = gui.length, g = await goi('thu/gui', { ...nhapMoi({ sub: 'Huỷ', toi: [{ dc: 'lan@ncc.vn' }], html: 'x', tep: [{ id: tep }] }), id }); assert.equal((await goi('thu/luu', { ...nhapMoi({}), id })).st, 409, 'đang gửi thì không sửa'); assert.equal((await goi('convs?acc=m1&tab=danhba')).j.convs.length, 0, 'thư chưa đi không lẫn vào danh bạ');
  const h = await goi('gui/huy', { id: g.j.id }); assert.equal(h.j.thu, id); assert.equal(gui.length, n); assert.equal(A.kho.conv(g.j.conv), undefined, 'cuộc trống bỏ luôn'); const m = (await goi(`thu/mo?nhap=${id}`)).j; assert.equal(m.sub, 'Huỷ'); assert.equal(m.tep.length, 1, 'tệp vẫn còn'); A.hang.don(); assert.equal(m.st, undefined);
  A.hang.hoan = 60; sai = 'ECONNREFUSED'; const k = await goi('thu/gui', { ...m, id }); await doi(() => A.kho.q('SELECT st FROM gui WHERE id=?').get(k.j.id).st === 'loi'); const l = (await goi('thu?acc=m1')).j.ds[0]; assert.equal(l.st, 'loi'); assert.match(l.loi, /tới máy chủ gửi thư/); sai = null; assert.equal((await goi('gui/lai', { id: k.j.id })).st, 200); await xong(k.j.id); assert.equal((await goi('thu')).j.ds.length, 0); assert.equal((await simpleParser(gui.at(-1).raw)).attachments.length, 1);
});
test('hẹn giờ gửi thư, tệp quá mức thì chặn ngay, xoá nháp dọn luôn tệp', async () => {
  const g = await goi('thu/gui', { ...nhapMoi({ toi: [{ dc: 'lan@ncc.vn' }], sub: 'Hẹn', html: 'x' }), at: Date.now() + 36e5 }); assert.equal(g.j.hen, true); assert.equal((await goi('thu')).j.ds[0].st, 'hen'); assert.equal((await goi('thu/bo', { nhap: g.j.nhap })).st, 409); await goi('gui/huy', { id: g.j.id });
  const tep = await tai('b.txt', 'xyz'); await goi('thu/luu', { ...nhapMoi({ sub: 'Hẹn', tep: [{ id: tep }] }), id: g.j.nhap }); assert.equal((await goi('thu/bo', { nhap: g.j.nhap })).st, 200); assert.equal(A.hang.tep(tep), null); assert.equal((await goi('thu')).j.ds.length, 0);
});
test('chữ ký, tên người gửi, ảnh của hộp thư; tên tài khoản không đánh số', async () => {
  assert.equal((await goi('thu/cai?acc=m1')).j.ten, 'Kỹ sư Tôi'); await goi('thu/cai', { acc: 'm1', ten: 'Tôi\r\nBcc: x', ky: '<b>Tôi</b><script>1</script>' }); const k = (await goi('thu/cai?acc=m1')).j; assert.deepEqual(k, { ten: 'Tôi Bcc: x', ky: '<b>Tôi</b>' }); assert.equal((await goi('thu/moi', { acc: 'm1' })).j.ky, '<b>Tôi</b>');
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'), tep = await tai('a.png', png); assert.equal((await goi('thu/anh', { acc: 'm1', tep })).st, 200); const a = (await goi('state')).j.accs.find(x => x.id === 'm1'); assert.equal(a.name, 'Gmail toi@gmail.com'); assert.equal(a.tu, 'Gmail'); const f = await fetch(`${U}/a/${a.anh}`, { headers: { cookie: ck } }); assert.equal(f.status, 200); assert.equal(f.headers.get('content-type'), 'image/png');
  await goi('thu/anh', { acc: 'm1' }); const S = (await goi('state')).j; assert.equal(S.accs.find(x => x.id === 'm1').anh, ''); assert.equal(S.accs.find(x => x.id === 'm2').name, 'Mail viec@congty.vn'); for (const x of S.accs) assert.doesNotMatch(x.name, /(Zalo|Mail) \d/); assert.equal(S.accs.find(x => x.id === 'z1').name, 'Zalo chưa nối');
});
