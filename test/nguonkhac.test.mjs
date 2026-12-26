// Gửi tệp từ nguồn này sang nguồn khác ngay trong app: Zalo, Telegram, mail, tệp đã đưa cho trợ lý. Tệp phải tới nơi đúng từng byte, đúng tên.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import { simpleParser } from 'mailparser';
import { dung } from '../server.mjs';
import { botGia } from './gia.mjs';
import { vaoGia, zaloGia } from './gia-zalo.mjs';
import { MayTg, nguoi } from './gia-tg.mjs';

const MB = 1048576, md5 = b => crypto.createHash('md5').update(b).digest('hex'), ngu = ms => new Promise(r => setTimeout(r, ms)), doi = async (f, ms = 15000) => { for (const h = Date.now() + ms; ;) { const r = await f(); if (r) return r; if (Date.now() > h) throw new Error(`đợi quá lâu: ${f}`); await ngu(20); } };
const PDF = Buffer.concat([Buffer.from('%PDF-1.4 hoá đơn '), crypto.randomBytes(5000)]), PTHU = Buffer.concat([Buffer.from('%PDF-1.4 thư '), crypto.randomBytes(3000)]), JPG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), crypto.randomBytes(900)]); let A, B, M, z2, U, ck, data, so = 0, xin = []; const thu = [];
const goi = async (k, b) => { const r = await fetch(`${U}/api/${k}`, { method: b === undefined ? 'GET' : 'POST', headers: { cookie: ck || '', ...(b === undefined ? {} : { 'content-type': 'application/json', 'x-mm': '1' }) }, body: b === undefined ? undefined : JSON.stringify(b) }); return { st: r.status, j: await r.json().catch(() => null), r }; };
const them = (conv, m) => A.kho.add({ id: `${conv.slice(0, 2)}:55${++so}`, conv, ts: Date.parse('2026-12-25T03:32:00Z'), uid: '40001', who: 'An', text: '', ...m }), tepZ = (ten, b = PDF, size = b.length) => them('z2:0:40001', { kind: 'file', text: ten, x: { name: ten, size, href: `https://f1.zdn.vn/tep-${++so}` } });
const xep = () => A.kho.q('SELECT COALESCE(max(id),0) n FROM gui').get().n, xong = async (k, n) => { await doi(() => A.kho.q("SELECT count(*) n FROM gui WHERE id>? AND st IN ('xong','loi')").get(k).n === n); assert.deepEqual(A.kho.q("SELECT err FROM gui WHERE id>? AND st='loi'").all(k), []); }, cho = async (r, acc = 'm1') => (await goi('keptu', { acc, r })).j;
const LA = (id, dau, than, tep) => Buffer.from([...dau, `Message-ID: <${id}@ban>`, 'MIME-Version: 1.0', 'Content-Type: multipart/mixed; boundary=X', '', '--X', 'Content-Type: text/plain; charset=utf-8', '', than, '--X', `Content-Type: application/pdf; name="${tep}"`, `Content-Disposition: attachment; filename="${tep}"`, 'Content-Transfer-Encoding: base64', '', PTHU.toString('base64').replace(/.{76}/g, '$&\r\n'), '--X--'].join('\r\n'));
const H = { INBOX: [[1, LA('a1', ['From: Lan Mua Hang <lan@ncc.example>', 'To: toi@gmail.com', 'Subject: Bao gia cap'], 'Anh xem giúp em.', 'Bao gia.pdf')]], Sent: [] };
const mayThu = () => { let mo = 'INBOX'; return Object.assign(new EventEmitter(), { usable: true, close() { this.usable = false; this.emit('close'); }, logout: async () => {}, list: async () => [{ path: 'INBOX' }, { path: 'Sent', specialUse: '\\Sent' }], mailboxOpen: async f => { mo = f; return { uidValidity: 1n, exists: H[f].length, uidNext: (H[f].at(-1)?.[0] || 0) + 1 }; },
  search: async q => H[mo].filter(x => (!q.uid || x[0] >= Number(q.uid.split(':')[0])) && (!q.header || x[1].toString().includes(q.header['message-id']))).map(x => x[0]), fetchOne: async u => ({ source: H[mo].find(x => x[0] === Number(u))[1], internalDate: new Date(), flags: new Set(['\\Seen']) }), async *fetch() { for (const [, b] of H[mo]) yield { envelope: { from: (await simpleParser(b)).from.value } }; }, append: async () => {} }); };

before(async () => {
  B = botGia(); data = fs.mkdtempSync(path.join(os.tmpdir(), 'mmng-')); z2 = await zaloGia({ nguoi: { 40001: 'An Vật Tư', 40002: 'Bình Kho' }, nhom: { 88001: { ten: 'Nhóm Kho', truong: '40001', tv: ['40001', '70000'], cai: {} } } }); M = new MayTg(); M.them(nguoi('611', 'Hùng Thi Công'));
  const fetchFn = async (u, o = {}) => { xin.push(String(u)); const b = /hinh/.test(u) ? JPG : PDF; return new Response(o.method === 'HEAD' ? null : b, { headers: { 'content-type': b === JPG ? 'image/jpeg' : 'application/pdf', 'content-length': String(b.length) } }); };
  A = await dung({ data, bot: B.dir, port: 0, tele: null, claude: { co: false }, log: () => {}, hoan: 0, nhip: 40, tep: { fetchFn }, zalo: vaoGia(z2), tg: { tao: M.tao, nghi: 0, env: { TG_API_ID: '1', TG_API_HASH: 'x'.repeat(32), TG_BOT_ID: '99' } }, mail: { tao: async () => mayThu(), choCat: 20, taoGui: () => ({ sendMail: async o => { thu.push(o); } }) } }); U = `http://127.0.0.1:${A.port}`; await A.xong;
  ck = (await goi('vao', { mk: 'mat-khau-thu' })).r.headers.get('set-cookie').split(';')[0]; await goi('zalo/qr', { acc: 'z2', hieu: true }); assert.equal((await goi('mail', { acc: 'm1', hang: 'google', user: 'toi@gmail.com', pass: 'a' })).st, 200); await goi('set', { gui: true });
  await goi('tele/vao', {}); const tt = async a => (await goi('state')).j.accs.find(x => x.id === a)?.tt?.st; await doi(async () => (await tt('t1')) === 'qr'); M.quet(); await doi(async () => (await tt('t1')) === 'ok'); await A.nick.t1.dangNap; M.toi('611', { message: 'Chào anh', tu: '611' });
  await doi(() => A.nick.z2.tt.st === 'ok' && A.kho.conv('z2:1:88001') && A.kho.conv('t1:0:611') && A.kho.q("SELECT count(*) n FROM msg WHERE kind='mail'").get().n === 1 && A.nick.z2.muc?.mb);
});
after(async () => { await A.tat(); fs.rmSync(data, { recursive: true, force: true }); fs.rmSync(B.dir, { recursive: true, force: true }); });
const thuDi = async tep => { const n = thu.length; assert.equal((await goi('thu/gui', { acc: 'm1', toi: [{ dc: 'lan@ncc.example' }], sub: 'Gửi tệp', html: '<p>Em gửi</p>', tep: tep.map(t => t.id) })).st, 200); await doi(() => thu.length > n); return (await simpleParser(thu.at(-1).raw)).attachments.map(a => [a.filename, md5(a.content)]); };
const tele = () => M.tin.get('611').filter(m => m.out && m.media).map(m => [m.media.document?.attributes?.find(a => a.fileName)?.fileName, md5(M.tepB.get(`611/${m.id}`))]);

test('Tệp của Zalo gắn vào thư: đúng tên, đúng từng byte, không phải tải lên lại', async () => {
  const d = await cho([tepZ('Hoá đơn đợt 2.pdf')]); assert.deepEqual(d.tep.map(t => [t.name, t.size]), [['Hoá đơn đợt 2.pdf', PDF.length]]); assert.equal(d.chu, ''); assert.deepEqual(await thuDi(d.tep), [['Hoá đơn đợt 2.pdf', md5(PDF)]]);
});
test('Tệp đính kèm trong thư chuyển một lượt sang Zalo và Telegram', async () => {
  const r = A.kho.q("SELECT r FROM msg WHERE kind='mail'").get().r, k = xep(), n = z2.lenh.length; assert.deepEqual((await goi('chuyen', { r: [`${r}/0`], toi: ['z2:1:88001', 't1:0:611'], chu: 'Báo giá nè' })).j, { ok: true, n: 4 }); await xong(k, 4);
  const p = z2.lenh.slice(n).find(l => /group\/asyncfile\/msg$/.test(l[0]))[1]; assert.equal(p.fileName, 'Bao gia.pdf'); assert.equal(Number(p.totalSize), PTHU.length); assert.deepEqual(tele().at(-1), ['Bao gia.pdf', md5(PTHU)]); assert.equal(M.tin.get('611').at(-1).message, 'Báo giá nè');
});
test('Tệp nhận trên Telegram sang Zalo và sang thư', async () => {
  const TT = Buffer.concat([Buffer.from('%PDF tele '), crypto.randomBytes(2000)]); M.toi('611', { message: '', tu: '611', media: MayTg.tep(TT, 'Bản vẽ tủ.pdf') }, TT); const m = await doi(() => A.kho.q("SELECT r FROM msg WHERE conv='t1:0:611' AND kind='file' AND self=0").get());
  const k = xep(), n = z2.lenh.length; await goi('chuyen', { r: [m.r], toi: ['z2:0:40002'] }); await xong(k, 1); const p = z2.lenh.slice(n).find(l => /asyncfile\/msg$/.test(l[0]))[1]; assert.equal(p.fileName, 'Bản vẽ tủ.pdf'); assert.equal(Number(p.totalSize), TT.length);
  const d = await cho([m.r]); assert.deepEqual(await thuDi(d.tep), [['Bản vẽ tủ.pdf', md5(TT)]]);
});
test('Tệp đã đưa cho trợ lý cũng chuyển và gắn vào thư được', async () => {
  const ma = 'ab12'.repeat(6), X = crypto.randomBytes(700), d = path.join(data, 'hoi', ma); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'Phiếu giao.pdf'), X); const k = xep(); assert.equal((await goi('chuyen', { r: [`k${ma}/0`], toi: ['t1:0:611'] })).st, 200); await xong(k, 1); assert.deepEqual(tele().at(-1), ['Phiếu giao.pdf', md5(X)]);
  const e = await cho([`k${ma}`]); assert.ok(e.tep, e.loi); assert.deepEqual(e.tep.map(t => t.name), ['Phiếu giao.pdf']); assert.equal((await goi('keptu', { acc: 'm1', r: [`k${'0'.repeat(24)}`] })).st, 410);
});
test('Ảnh không có tên thì đặt theo ngày giờ, trùng tên thì đánh số, chữ của tin đi theo vào thư', async () => {
  const a = () => them('z2:0:40001', { kind: 'photo', x: { href: `https://f1.zdn.vn/hinh-${++so}.jpg` } }), d = await cho([a(), a(), tepZ('Bản kê.pdf'), tepZ('Bản kê.pdf'), them('z2:0:40001', { kind: 'text', text: 'Anh xem giúp em' })]);
  assert.deepEqual(d.tep.map(t => t.name), ['Ảnh 25-12-2026 10.32.jpg', 'Ảnh 25-12-2026 10.32 (2).jpg', 'Bản kê.pdf', 'Bản kê (2).pdf']); assert.equal(d.chu, 'Anh xem giúp em');
});
test('Nặng quá mức của thư thì báo ngay, chưa tải gì về và chưa gửi gì', async () => {
  const to = tepZ('Bộ bản vẽ.pdf', PDF, 60 * MB), nho = tepZ('Nhỏ.pdf'), n = xin.length, k = xep(); let r = await goi('keptu', { acc: 'm1', r: [to] }); assert.equal(r.st, 400); assert.equal(r.j.loi, 'Tệp này nặng 60 MB, mỗi thư chỉ kèm được tới 25 MB. Gửi qua Zalo, Telegram thì được.');
  r = await goi('keptu', { acc: 'm1', r: [nho, to] }); assert.match(r.j.loi, /^Các tệp này nặng tổng cộng 60 MB/); const cua = [to, nho].map(r => JSON.parse(A.kho.q('SELECT x FROM msg WHERE r=?').get(r).x).href); assert.deepEqual(xin.slice(n).filter(u => cua.includes(u)), [], 'tệp của các bài trước còn đang tải nền thì không tính'); assert.equal(xep(), k);
});
test('Cuộc trò chuyện đang ẩn: không lấy tệp ra và không gửi vào được khi chưa mở khoá', async () => {
  const r = them('z2:0:40002', { uid: '40002', kind: 'file', text: 'Kín.pdf', x: { name: 'Kín.pdf', size: PDF.length, href: 'https://f1.zdn.vn/tep-kin' } }), khac = tepZ('Thường.pdf'), k = xep(); A.kho.q("UPDATE conv SET kin=1 WHERE id='z2:0:40002'").run();
  try { for (const [d, b] of [['keptu', { acc: 'm1', r: [r] }], ['chuyen', { r: [r], toi: ['t1:0:611'] }], ['chuyen', { r: [khac], toi: ['z2:0:40002'] }]]) assert.equal((await goi(d, b)).st, 403, d); assert.equal(xep(), k); } finally { A.kho.q("UPDATE conv SET kin=0 WHERE id='z2:0:40002'").run(); }
});
test('Tắt gửi tin từ app thì không lấy tệp để gửi; không chọn gì thì báo rõ', async () => {
  const r = tepZ('Gì đó.pdf'); assert.equal((await goi('keptu', { acc: 'm1', r: [] })).st, 400); await goi('set', { gui: false }); try { assert.ok((await goi('keptu', { acc: 'm1', r: [r] })).st >= 400); } finally { await goi('set', { gui: true }); }
});
test('Bảng chọn nơi gửi: gợi ý địa chỉ mail ngay khi chưa gõ gì, và tìm được theo tên', async () => {
  assert.ok((await goi('thu/goiy?acc=m1&q=&n=6')).j.ds.some(x => x.dc === 'lan@ncc.example')); assert.ok((await goi('thu/goiy?acc=&q=lan&n=6')).j.ds.some(x => x.dc === 'lan@ncc.example'));
});
test('Tệp chia sẻ từ app khác vào: tải lên một lần, gửi tới nhiều nơi, nơi nào cũng đủ từng byte', async () => {
  const X = crypto.randomBytes(4000), j = await (await fetch(`${U}/api/tailen?ten=${encodeURIComponent('Biên bản nghiệm thu.pdf')}`, { method: 'POST', headers: { cookie: ck, 'content-type': 'application/octet-stream', 'x-mm': '1' }, body: X })).json();
  const d = (await goi('tailen/them', { id: [j.id], n: 2 })).j.tep; assert.equal(d.length, 2); assert.equal(new Set([j.id, d[0][0].id, d[1][0].id]).size, 3); assert.deepEqual(d.map(l => l.map(t => [t.name, t.size])), [[['Biên bản nghiệm thu.pdf', 4000]], [['Biên bản nghiệm thu.pdf', 4000]]]);
  const k = xep(), n = z2.lenh.length; for (const [id, t] of [['z2:1:88001', j.id], ['t1:0:611', d[0][0].id]]) assert.equal((await goi('gui', { id, text: 'Anh xem', tep: [t] })).st, 200); await xong(k, 2);
  assert.equal(Number(z2.lenh.slice(n).find(l => /asyncfile\/msg$/.test(l[0]))[1].totalSize), 4000); assert.deepEqual(tele().at(-1), ['Biên bản nghiệm thu.pdf', md5(X)]); assert.deepEqual(await thuDi(d[1]), [['Biên bản nghiệm thu.pdf', md5(X)]]);
  assert.equal((await goi('tailen/them', { id: ['0'.repeat(24)], n: 1 })).st, 400); assert.equal((await goi('tailen/them', { id: [], n: 1 })).st, 400); assert.equal((await goi('tailen/them', { id: ['../../x'], n: 1 })).st, 400);
});
