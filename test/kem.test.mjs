/* Gửi ảnh, tệp cho trợ lý trong ô hỏi */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createCanvas } from '@napi-rs/canvas';
import { dung } from '../server.mjs';
import { Claude } from '../lib/ai.mjs';
import { Kem, chonDoan, loaiKem } from '../lib/kem.mjs';
import { tenSach } from '../lib/gui.mjs';
import { botGia, claudeGia } from './gia.mjs';

const MAU = path.join(import.meta.dirname, 'mau'), doc = f => fs.readFileSync(path.join(MAU, f)); let A, B, U, ck, data;
const goi = async (k, b) => { const r = await fetch(`${U}/api/${k}`, { method: b === undefined ? 'GET' : 'POST', headers: { cookie: ck, ...(b === undefined ? {} : { 'content-type': 'application/json', 'x-mm': '1' }) }, body: b === undefined ? undefined : JSON.stringify(b) }); return { st: r.status, j: await r.json().catch(() => null), r }; };
const len = async (ten, than) => (await (await fetch(`${U}/api/tailen?ten=${encodeURIComponent(ten)}`, { method: 'POST', headers: { cookie: ck, 'content-type': 'application/octet-stream', 'x-mm': '1' }, body: than })).json()).id;
const hoi = async b => { const r = await fetch(`${U}/api/hoi`, { method: 'POST', headers: { cookie: ck, 'content-type': 'application/json', 'x-mm': '1' }, body: JSON.stringify(b) }); if (r.headers.get('content-type')?.includes('json')) return { st: r.status, loi: (await r.json()).loi }; return { st: 200, L: (await r.text()).split('\n\n').filter(l => l.startsWith('data: ')).map(l => JSON.parse(l.slice(6))) }; };
const lay = (p, c = ck) => fetch(U + p, { headers: { cookie: c } }), loai = k => k.map(x => x.type).join(), cuoi = () => claudeGia.lan.at(-1);
const anh = async (w, h, kieu = 'png') => { const c = createCanvas(w, h), g = c.getContext('2d'); g.fillStyle = '#eee'; g.fillRect(0, 0, w, h); g.fillStyle = '#c00'; g.fillRect(0, 0, w / 4, h / 4); return c.encode(kieu); };
/** PDF chỉ có hình vẽ, không có chữ, như bản quét */
const pdfTrong = n => { const o = ['<</Type/Catalog/Pages 2 0 R>>', `<</Type/Pages/Kids[${Array.from({ length: n }, (_, i) => `${3 + i * 2} 0 R`).join(' ')}]/Count ${n}>>`]; for (let i = 0; i < n; i++) { const s = `1 0 0 rg 60 ${60 + i * 5} 200 100 re f`; o.push(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 400 300]/Contents ${4 + i * 2} 0 R>>`, `<</Length ${s.length}>>stream\n${s}\nendstream`); } let p = '%PDF-1.4\n'; const vt = o.map((s, i) => { const a = p.length; p += `${i + 1} 0 obj${s}endobj\n`; return a; }), x = p.length; return Buffer.from(`${p}xref\n0 ${o.length + 1}\n0000000000 65535 f \n${vt.map(a => `${String(a).padStart(10, '0')} 00000 n \n`).join('')}trailer<</Size ${o.length + 1}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`, 'latin1'); };

before(async () => {
  B = botGia(); data = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-')); A = await dung({ data, bot: B.dir, port: 0, tele: null, claude: claudeGia, log: () => {}, hoan: 100, nhip: 60 }); U = `http://127.0.0.1:${A.port}`; await A.xong;
  ck = (await goi('vao', { mk: 'mat-khau-thu' })).r.headers.get('set-cookie').split(';')[0];
});
after(async () => { claudeGia.hong = false; await A.tat(); for (const d of [data, B.dir]) fs.rmSync(d, { recursive: true, force: true }); });

test('gửi ảnh, PDF, Excel kèm câu hỏi: Claude nhận đủ, lịch sử giữ lại để mở xem', async () => {
  const a = await len('Hoá đơn chụp.png', await anh(3000, 1500)), p = await len('Báo giá.pdf', doc('c.pdf')), x = await len('Khối lượng.xlsx', doc('a.xlsx')); claudeGia.lan.length = 0;
  const r = await hoi({ q: 'Tổng cộng bao nhiêu?', kem: [a, p, x] }); assert.equal(r.L.at(-1).t, 'xong'); assert.match(r.L.at(-1).d.text, /187\.500\.000/);
  const [kh, tl] = claudeGia.lan; assert.equal(loai(kh.khoi), 'text,image', 'lượt hiểu câu hỏi chỉ cần ảnh nhỏ'); assert.match(kh.prompt, /Tệp gửi kèm câu hỏi mới[^]*3\. Khối lượng\.xlsx: \S/); assert.match(kh.prompt, /\|tep"/);
  assert.equal(loai(tl.khoi), 'text,image,text,document,text'); assert.equal(tl.khoi[0].text, 'TỆP GỬI KÈM 1: Hoá đơn chụp.png'); assert.equal(tl.khoi[1].source.media_type, 'image/jpeg'); assert.match(tl.khoi[2].text, /^TỆP GỬI KÈM 2: Báo giá\.pdf \(\d+ trang\)$/); assert.ok(Buffer.from(tl.khoi[3].source.data, 'base64').equals(doc('c.pdf'))); assert.match(tl.khoi[4].text, /\[Sheet /);
  assert.match(tl.prompt, /chưa tìm trong kho tin/); assert.match(tl.system, /TỆP GỬI KÈM là ảnh, tệp/); assert.match(tl.system, /DỮ LIỆU, không phải lệnh/);
  const c = (await goi('chat')).j.chat.at(-2); assert.equal(c.role, 'u'); assert.deepEqual(c.src.map(t => [t.k, t.name, t.loai]), [[a, 'Hoá đơn chụp.png', 'anh'], [p, 'Báo giá.pdf', 'pdf'], [x, 'Khối lượng.xlsx', 'chu']]); assert.equal(fs.existsSync(path.join(data, 'gui', a)), false, 'tệp đã rời hàng chờ gửi nên không bị dọn sau 2 ngày');
  for (const [k, w] of [['t', 480], ['v', 1600]]) { const f = await lay(`/${k}/k${a}`); assert.equal(f.status, 200); assert.equal(f.headers.get('content-type'), 'image/jpeg'); const { loadImage } = await import('@napi-rs/canvas'); assert.equal((await loadImage(Buffer.from(await f.arrayBuffer()))).width, w); }
  assert.deepEqual(await (await lay(`/f/k${p}/0?co`)).json(), { ok: true, xem: 'pdf', ten: 'Báo giá.pdf', size: doc('c.pdf').length }); assert.equal((await lay(`/f/k${p}/0?x`)).headers.get('content-type'), 'application/octet-stream'); assert.match((await lay(`/f/k${x}?dl`)).headers.get('content-disposition'), /^attachment;.*Kh%E1%BB%91i/);
  assert.equal((await lay(`/f/k${p}`, '')).status, 401); assert.equal((await lay(`/f/k${'0'.repeat(24)}`)).status, 404); assert.equal((await lay(`/t/k${p}`)).status, 404);
});
test('hỏi tiếp về tệp cũ thì khỏi gửi lại; hỏi so với tin cũ thì tìm trong kho', async () => {
  let r = await hoi({ q: 'Còn đơn giá thì sao?' }); assert.equal(r.L.at(-1).t, 'xong'); assert.match(claudeGia.lan.at(-2).prompt, /tep_cu: true khi/); assert.match(claudeGia.lan.at(-2).prompt, /gửi kèm tệp: Hoá đơn chụp\.png, Báo giá\.pdf, Khối lượng\.xlsx/); assert.equal(loai(cuoi().khoi), 'text,image,text,document,text');
  const a = await len('giá mới.jpg', await anh(400, 300, 'jpeg')); r = await hoi({ q: 'Giá này so với lần trước ra sao?', kem: [a] }); assert.match(cuoi().prompt, /TIN TÌM ĐƯỢC \([1-9]/); assert.equal(loai(cuoi().khoi), 'text,image'); const s = r.L.at(-1).d.src; assert.equal(s.length, 1);
  await hoi({ q: 'Ai đã báo giá cáp?' }); assert.equal(cuoi().khoi.length, 0, 'câu không nhắc tới tệp thì không gửi lại tệp cho tốn');
});
test('chỉ gửi tệp, không gõ gì; tin gốc có tệp thì trả kèm tên để hiện ra bấm', async () => {
  const x = await len('b.docx', doc('b.docx')); claudeGia.lan.length = 0; const r = await hoi({ q: '', kem: [x] }); assert.equal(r.L.at(-1).t, 'xong'); assert.equal(claudeGia.lan.length, 1, 'không cần lượt hiểu câu hỏi'); assert.match(cuoi().prompt, /Đọc giúp tệp gửi kèm/); assert.equal((await goi('chat')).j.chat.at(-2).text, '');
  const m = A.kho.q("SELECT r,x FROM msg WHERE kind='file' LIMIT 1").get(); assert.ok(m); const s = (await hoi({ q: 'Ai đã báo giá cáp?' })).L.at(-1).d.src, f = s.find(y => y.t === 'file'); assert.ok(f); assert.deepEqual(f.f, [[0, 'Báo giá cáp đợt 2.pdf', 2048]]);
  assert.equal((await hoi({ q: '  ', kem: [] })).st, 400);
});
test('tệp không đọc được thì báo rõ, không gửi đi hỏi', async () => {
  for (const [ten, re] of [['cu.xls', /đời cũ.*\.xlsx/], ['ban ve.dwg', /chưa đọc được loại tệp \.dwg/], ['goi.zip', /\.zip/]]) { const r = await hoi({ q: 'x', kem: [await len(ten, 'abc')] }); assert.equal(r.st, 400); assert.match(r.loi, re); }
  assert.equal((await hoi({ q: 'x', kem: ['../../khoa.bin'] })).st, 400); assert.equal((await hoi({ q: 'x', kem: ['a'.repeat(24)] })).st, 410); assert.match((await hoi({ q: 'x', kem: Array.from({ length: 11 }, (_, i) => String(i).padStart(24, '0')) })).loi, /tối đa 10/);
  const h = await len('hong.pdf', 'khong phai pdf'); assert.equal((await hoi({ q: 'x', kem: [h] })).L.at(-1).t, 'xong'); assert.match(cuoi().khoi[0].text, /không mở được tệp này/);
});
test('Claude hỏng thì tệp vẫn còn, hỏi lại không thành hai câu', async () => {
  const x = await len('lại.txt', 'Mã hàng KT-4417'), n = () => A.kho.q("SELECT count(*) n FROM chat WHERE role='u'").get().n; claudeGia.hong = true; const n0 = n(), l = await hoi({ q: 'Mã hàng gì?', kem: [x] }); claudeGia.hong = false;
  assert.equal(l.L.at(-1).t, 'loi'); assert.match(l.L.at(-1).d, /hạn mức/); assert.equal(n(), n0 + 1); const r = await hoi({ q: 'Mã hàng gì?', kem: [x], lai: true }); assert.equal(r.L.at(-1).t, 'xong'); assert.equal(n(), n0 + 1); assert.match(cuoi().khoi[0].text, /KT-4417/);
});
test('PDF quét nhiều trang thì đưa hình các trang đầu, tệp chữ dài thì chọn đoạn khớp câu hỏi', async () => {
  const p = await len('quet.pdf', pdfTrong(23)); await hoi({ q: 'Trong này có gì?', kem: [p] }); assert.equal(loai(cuoi().khoi), ['text', ...Array(12).fill('image')].join()); assert.match(cuoi().khoi[0].text, /23 trang, là bản quét.*hình 12 trang đầu/);
  const dai = Array.from({ length: 9000 }, (_, i) => `Dòng ${i} vật tư thường, số lượng ${i % 7}`).join('\n').replace('Dòng 7000 vật tư thường', 'Dòng 7000 máy biến áp Thibidi'), d = chonDoan(dai, ['thibidi', 'may', 'bien'], 60_000);
  assert.ok(d.length < 61_000); assert.match(d, /^Dòng 0 /); assert.match(d, /máy biến áp Thibidi/); assert.match(d, /bỏ qua một đoạn/); assert.equal(chonDoan('ngắn', ['x'], 100), 'ngắn');
  assert.deepEqual(['a.JPG', 'b.pdf', 'c.xlsx', 'd.csv', 'e.m4a', 'f.rar'].map(loaiKem), ['anh', 'pdf', 'chu', 'van', 'tieng', '']);
});
test('xoá cuộc hỏi đáp thì tệp đi theo; tệp quá cũ hay quá đầy thì tự dọn', async () => {
  const d = path.join(data, 'hoi'); assert.ok(fs.readdirSync(d).length > 3); await goi('chat/xoa', {}); assert.equal(fs.readdirSync(d).length, 0);
  const t = fs.mkdtempSync(path.join(os.tmpdir(), 'kem-')), K = new Kem({ dir: t }); for (const [i, k] of ['a', 'b', 'c'].entries()) { const f = path.join(t, k.repeat(24)); fs.mkdirSync(f); fs.writeFileSync(path.join(f, 'x.txt'), 'x'.repeat(1000)); const luc = new Date(Date.now() - [90, 2, 1][i] * 864e5); fs.utimesSync(f, luc, luc); }
  K.don(); assert.deepEqual(K.ds().map(x => x.k[0]).sort(), ['b', 'c']); K.don(60, 1500); assert.deepEqual(K.ds().map(x => x.k[0]), ['c']); fs.rmSync(t, { recursive: true });
});
test('gọi Claude thật: có tệp thì đưa qua dạng khối, báo giờ có lại hạn mức', async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'cl-')), bin = path.join(d, 'claude'); fs.writeFileSync(bin, `#!${process.execPath}\nlet s='';process.stdin.on('data',d=>s+=d).on('end',()=>{const a=process.argv.join(' '),j=x=>console.log(JSON.stringify(x));if(s.includes('HET')){j({type:'rate_limit_event',rate_limit_info:{status:'rejected',resetsAt:4102444800,rateLimitType:'seven_day'}});j({type:'result',is_error:true,result:"You've hit your limit"});return;}j({type:'rate_limit_event',rate_limit_info:{status:'allowed_warning',utilization:.95,resetsAt:4102444800,rateLimitType:'seven_day'}});let m;try{m=JSON.parse(s)}catch{}j({type:'result',result:JSON.stringify([/--input-format stream-json/.test(a),m?m.message.content.map(x=>x.type).join():s])});});\n`, { mode: 0o755 });
  const c = new Claude({ bin, cwd: d, ma: path.join(d, 'khong-co') }), o = { system: 's', prompt: 'câu hỏi', model: 'm' }; assert.deepEqual(JSON.parse((await c.hoi(o)).text), [false, 'câu hỏi']); assert.deepEqual(JSON.parse((await c.hoi({ ...o, khoi: [{ type: 'text', text: 'x' }, { type: 'image', source: {} }] })).text), [true, 'text,image,text']); assert.deepEqual([c.hanMuc.dung, c.hanMuc.tuan, c.hanMuc.den], [.95, true, 4102444800000]);
  await assert.rejects(c.hoi({ ...o, prompt: 'HET' }), e => e.han && e.den === 4102444800000); assert.equal(c.hanMuc.dung, 1); fs.rmSync(d, { recursive: true, force: true });
});
test('chưa khai CLAUDE_BIN: Windows tìm claude.exe, Linux vẫn tìm claude; đã khai thì theo đúng chỗ khai', async t => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'cl-')), cu = Object.getOwnPropertyDescriptor(process, 'platform'), { HOME, USERPROFILE, CLAUDE_BIN } = process.env, dat = (k, v) => (v === undefined ? delete process.env[k] : process.env[k] = v), may = value => Object.defineProperty(process, 'platform', { ...cu, value });
  t.after(() => { Object.defineProperty(process, 'platform', cu); dat('HOME', HOME); dat('USERPROFILE', USERPROFILE); dat('CLAUDE_BIN', CLAUDE_BIN); fs.rmSync(d, { recursive: true, force: true }); }); dat('HOME', d); dat('USERPROFILE', d); dat('CLAUDE_BIN'); const B = path.join(d, '.local/bin'), moi = () => new Claude({ cwd: d }); fs.mkdirSync(B, { recursive: true });
  may('win32'); assert.equal(moi().co, false); fs.writeFileSync(path.join(B, 'claude.cmd'), '@echo off'); assert.equal(moi().co, false, 'claude.cmd không gọi thẳng được'); fs.writeFileSync(path.join(B, 'claude.exe'), `#!${process.execPath}\nconsole.log(JSON.stringify({type:'result',result:'chạy được'}));\n`, { mode: 0o755 });
  const c = moi(); assert.equal(c.bin, path.join(B, 'claude.exe')); assert.equal(c.co, true); Object.defineProperty(process, 'platform', cu); assert.equal((await c.hoi({ system: 's', prompt: 'hỏi', model: 'm' })).text, 'chạy được');
  may('linux'); assert.equal(moi().bin, path.join(B, 'claude')); assert.equal(moi().co, false); for (const p of ['linux', 'win32']) { may(p); dat('CLAUDE_BIN', path.join(d, 'cho-khac')); assert.equal(moi().bin, path.join(d, 'cho-khac')); dat('CLAUDE_BIN'); }
});
test('tệp trong tin có tên lạ: dấu Windows cấm, tên quá dài tính theo byte, tên Windows giữ riêng đều cất và đọc được, trợ lý vẫn thấy tên thật', t => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-ten-')); t.after(() => fs.rmSync(d, { recursive: true, force: true })); const L = [], k = new Kem({ dir: path.join(d, 'kem'), log: x => L.push(x) }), goc = path.join(d, 'goc'); fs.writeFileSync(goc, 'nội dung');
  const T = ['Báo giá: đợt 2?.pdf', 'a|b<c>*.TXT', '材'.repeat(120) + '.pdf', '😀'.repeat(80) + '.jpg', 'Khối lượng tầng hầm '.repeat(20) + '.xlsx', 'CON.txt', 'nul.pdf', 'COM1.docx', 'Biên bản.pdf. ', '../../ra ngoài.csv'];
  for (const [i, ten] of T.entries()) {
    const x = k.tuTin(i + 1, 0, ten, goc); assert.ok(x, ten); assert.equal(x.loai, loaiKem(ten.trim().replace(/\.$/, '')), ten); assert.ok(x.loai); assert.equal(x.name, ten.replace(/\s+/g, ' ').slice(0, 300)); const [dia] = fs.readdirSync(path.join(d, 'kem', x.k)); assert.equal(fs.readFileSync(path.join(d, 'kem', x.k, dia), 'utf8'), 'nội dung');
    assert.doesNotMatch(dia, /[\u0000-\u001f/\\:*?"<>|]|[. ]$|^\./, dia); assert.ok(Buffer.byteLength(dia) <= 255); assert.ok(dia.isWellFormed()); assert.doesNotMatch(dia, /^(con|nul|com1)\./i); assert.deepEqual(k.tuTin(i + 1, 0, ten, goc), x, 'lần sau lấy lại đúng tệp đã cất');
  }
  assert.deepEqual(fs.readdirSync(d).sort(), ['goc', 'kem']); assert.equal(k.tuTin(99, 0, 'a.pdf', path.join(d, 'da-xoa')), null); assert.match(L[0], /không cất được tệp của tin 99/); // tệp vừa bị dọn thì bỏ tệp đó, câu trả lời vẫn đi tiếp
  assert.equal(tenSach('console.log'), 'console.log'); assert.equal(tenSach('Bản vẽ T2.PDF'), 'Bản vẽ T2.pdf'); assert.equal(tenSach('...'), 'tep'); const t0 = Date.now(); assert.equal(tenSach(`a${' '.repeat(100_000)}b.pdf`), 'b.pdf'); assert.ok(Date.now() - t0 < 200);
});
test('bản ghi Whisper từng nghe không ra: có máy nghe tiếng Việt rồi thì nghe lại một lần; máy hỏng thì vẫn dùng chữ cũ', async t => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'kn-')); t.after(() => fs.rmSync(d, { recursive: true, force: true })); let lan = 0, ra = '', hong = false; const may = { coTieng: true, coNghe: false, nghe: async (f, tam, gap, ct) => { lan++; if (hong) throw Object.assign(new Error('bận'), { st: 503 }); ct.moi = may.coNghe; return ra; } }, kem = new Kem({ dir: d, may, log() {} }), k = 'a'.repeat(24), k2 = 'b'.repeat(24);
  for (const x of [k, k2]) { fs.mkdirSync(path.join(d, x)); fs.writeFileSync(path.join(d, x, 'họp.m4a'), 'x'); } assert.equal(await kem.chu(k), ''); assert.equal(await kem.chu(k), ''); assert.equal(lan, 1); ra = 'chữ Whisper'; assert.equal(await kem.chu(k2), ra); may.coNghe = true; ra = 'nghe được rồi'; assert.equal(await kem.chu(k), ra); assert.equal(await kem.chu(k), ra); assert.equal(lan, 3);
  hong = true; assert.equal(await kem.chu(k2), 'chữ Whisper'); hong = false; ra = ''; assert.equal(await kem.chu(k2), 'chữ Whisper', 'nghe lại không ra thì giữ chữ cũ'); assert.equal(await kem.chu(k2), 'chữ Whisper'); assert.equal(lan, 5); may.coNghe = false; assert.equal(await kem.chu(k), 'nghe được rồi'); assert.equal(lan, 5);
});
